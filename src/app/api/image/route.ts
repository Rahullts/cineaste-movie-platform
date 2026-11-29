import { NextRequest, NextResponse } from "next/server";

interface CachedImageEntry {
  bytes: ArrayBuffer;
  contentType: string;
  expiresAt: number;
}

const IMAGE_CACHE_TTL_MS = 1000 * 60 * 60; // 60 minutes
const MAX_CACHE_ENTRIES = 400;
const MAX_CACHEABLE_BYTES = 1_500_000; // Keep LRU focused on posters, thumbs & web backdrops

const imageCache = new Map<string, CachedImageEntry>();
const inflightFetches = new Map<string, Promise<{ bytes: ArrayBuffer; contentType: string } | null>>();

function getCachedImage(key: string): CachedImageEntry | null {
  const hit = imageCache.get(key);
  if (!hit) return null;
  if (hit.expiresAt <= Date.now()) {
    imageCache.delete(key);
    return null;
  }
  // Refresh LRU order
  imageCache.delete(key);
  imageCache.set(key, hit);
  return hit;
}

function setCachedImage(key: string, entry: CachedImageEntry) {
  if (entry.bytes.byteLength > MAX_CACHEABLE_BYTES) return;
  if (imageCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = imageCache.keys().next().value;
    if (oldestKey) imageCache.delete(oldestKey);
  }
  imageCache.set(key, entry);
}

async function fetchUpstreamImage(url: string, timeoutMs: number) {
  const resp = await fetch(url, {
    headers: {
      "User-Agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
      Accept: "image/avif,image/webp,image/apng,image/*,*/*;q=0.8",
    },
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
  const contentType = resp.headers.get("content-type") || "image/jpeg";
  if (!contentType.startsWith("image/")) {
    throw new Error(`Unexpected content-type: ${contentType}`);
  }
  const bytes = await resp.arrayBuffer();
  if (!bytes || bytes.byteLength === 0) {
    throw new Error("Empty image response");
  }
  return { bytes, contentType };
}

/**
 * Fetches directly from TMDB first; only starts fallback upstream requests
 * if direct rejects early or takes longer than 1.2s, avoiding duplicate traffic
 * during healthy responses while cutting slow-network stall waits sharply.
 */
async function fetchWithHedgedFallback(
  primarySize: string,
  fallbackSize: string,
  cleanPath: string
): Promise<{ bytes: ArrayBuffer; contentType: string } | null> {
  const directUrl = `https://image.tmdb.org/t/p/${primarySize}${cleanPath}`;
  const proxyUrl = `https://wsrv.nl/?url=${encodeURIComponent(`image.tmdb.org/t/p/${primarySize}${cleanPath}`)}`;
  const altDirectUrl = `https://image.tmdb.org/t/p/${fallbackSize}${cleanPath}`;

  const directPromise = fetchUpstreamImage(directUrl, 4500);
  try {
    return await new Promise<{ bytes: ArrayBuffer; contentType: string }>((resolve, reject) => {
      let settled = false;
      let fallbackStarted = false;

      const triggerFallback = () => {
        if (fallbackStarted || settled) return;
        fallbackStarted = true;
        Promise.any([
          fetchUpstreamImage(proxyUrl, 5500),
          fetchUpstreamImage(altDirectUrl, 4500),
        ])
          .then((res) => {
            if (!settled) {
              settled = true;
              clearTimeout(hedgeTimer);
              resolve(res);
            }
          })
          .catch(() => {
            directPromise.catch(() => {
              if (!settled) {
                settled = true;
                reject(new Error("All image upstream sources failed"));
              }
            });
          });
      };

      const hedgeTimer = setTimeout(triggerFallback, 1200);

      directPromise
        .then((res) => {
          if (!settled) {
            settled = true;
            clearTimeout(hedgeTimer);
            resolve(res);
          }
        })
        .catch(() => {
          clearTimeout(hedgeTimer);
          triggerFallback();
        });
    });
  } catch {
    return null;
  }
}

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const path = searchParams.get("path");
    const rawW = searchParams.get("w") || "original";

    if (!path) {
      return new NextResponse("Missing image path", { status: 400 });
    }

    const cleanPath = path.startsWith("/") ? path : `/${path}`;
    if (!/^\/[A-Za-z0-9_-]{3,128}\.(jpg|jpeg|png|webp|svg|avif)$/i.test(cleanPath)) {
      return new NextResponse("Invalid image path", { status: 400 });
    }

    const normalized = rawW.toLowerCase().trim();
    const ALLOWED_WIDTHS = new Set([
      "original",
      "w45",
      "w92",
      "w154",
      "w185",
      "w300",
      "w342",
      "w500",
      "w780",
      "w1280",
      "h632",
    ]);

    let widthNum = "original";
    if (normalized !== "original") {
      const candidate = /^[hw]\d+$/.test(normalized)
        ? normalized
        : /^\d+$/.test(normalized)
        ? `w${normalized}`
        : "";
      if (!candidate || !ALLOWED_WIDTHS.has(candidate)) {
        return new NextResponse("Invalid image size parameter", { status: 400 });
      }
      widthNum = candidate;
    }

    const primarySize = widthNum;
    const fallbackSize =
      widthNum === "w1280" ? "original" : widthNum === "original" ? "w1280" : "w500";
    const cacheKey = `${primarySize}:${cleanPath}`;

    const cached = getCachedImage(cacheKey);
    if (cached) {
      return new NextResponse(cached.bytes, {
        headers: {
          "Content-Type": cached.contentType,
          "Cache-Control": "public, max-age=31536000, immutable",
        },
      });
    }

    let pending = inflightFetches.get(cacheKey);
    if (!pending) {
      pending = fetchWithHedgedFallback(primarySize, fallbackSize, cleanPath).finally(() => {
        inflightFetches.delete(cacheKey);
      });
      inflightFetches.set(cacheKey, pending);
    }

    const result = await pending;
    if (result) {
      setCachedImage(cacheKey, {
        bytes: result.bytes,
        contentType: result.contentType,
        expiresAt: Date.now() + IMAGE_CACHE_TTL_MS,
      });

      return new NextResponse(result.bytes, {
        headers: {
          "Content-Type": result.contentType,
          "Cache-Control": "public, max-age=31536000, immutable",
        },
      });
    }

    // Return HTTP 404 on upstream failure so client <Image onError> triggers fallback artwork cleanly
    return new NextResponse("Poster unavailable", {
      status: 404,
      headers: {
        "Cache-Control": "public, max-age=300",
      },
    });
  } catch (err) {
    console.error("Image proxy unexpected error:", err);
    return new NextResponse("Image proxy error", { status: 502 });
  }
}
