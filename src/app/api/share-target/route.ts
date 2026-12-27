import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { resolvePublicOrigin } from "@/lib/supabase/profile-bootstrap";
import {
  computeShareFingerprint,
  sanitizeControlChars,
  validateAndNormalizeShareUrl,
} from "@/lib/share/url-utils";
import type { IncomingSharePayload, SharedMediaMeta } from "@/lib/share/types";

const PENDING_COOKIE_NAME = "cima_pending_share";
const COOKIE_MAX_AGE_SEC = 15 * 60; // 15 minutes
const DEDUPE_WINDOW_MS = 15 * 1000;
const MAX_COOKIE_BYTES = 3400; // safely below 4 KB browser cookie ceiling
const MAX_MEDIA_ITEMS = 6;

interface CookieEnvelope {
  payload: IncomingSharePayload;
  createdAt: number;
}

function encodeEnvelope(envelope: CookieEnvelope): string {
  // Trim text cleanly if URL-encoded JSON would exceed browser cookie limits
  const working: CookieEnvelope = {
    createdAt: envelope.createdAt,
    payload: { ...envelope.payload },
  };
  let encoded = encodeURIComponent(JSON.stringify(working));
  if (encoded.length <= MAX_COOKIE_BYTES) return encoded;

  const trimmedText = (working.payload.text || "").slice(0, 1200);
  working.payload.text = trimmedText;
  encoded = encodeURIComponent(JSON.stringify(working));
  if (encoded.length <= MAX_COOKIE_BYTES) return encoded;

  working.payload.text = trimmedText.slice(0, 400);
  working.payload.title = (working.payload.title || "").slice(0, 180);
  working.payload.mediaMeta = (working.payload.mediaMeta || []).slice(0, 2);
  encoded = encodeURIComponent(JSON.stringify(working));
  if (encoded.length <= MAX_COOKIE_BYTES) return encoded;

  working.payload.text = "";
  return encodeURIComponent(JSON.stringify(working));
}

function decodeEnvelope(raw: string | undefined): CookieEnvelope | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(decodeURIComponent(raw)) as CookieEnvelope;
    if (!parsed?.payload || typeof parsed.createdAt !== "number") return null;
    if (Date.now() - parsed.createdAt > COOKIE_MAX_AGE_SEC * 1000) return null;
    return parsed;
  } catch {
    return null;
  }
}

function isSecureRequest(request: Request): boolean {
  const proto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
  if (proto) return proto === "https";
  try {
    return new URL(request.url).protocol === "https:";
  } catch {
    return process.env.NODE_ENV === "production";
  }
}

/**
 * Server-side fallback receiver for `POST /share-target` (rewritten via middleware)
 * when the Service Worker is not yet active (first install or direct HTTP POST testing).
 *
 * Security guarantees:
 * - Never persists video binaries or unbounded payloads
 * - Never mutates Watchlist/DB state on POST (read-only preview cookie only)
 * - Uses 303 See Other redirect so page refresh never re-submits POST data
 * - Never logs private shared text or URLs
 */
export async function POST(request: Request) {
  const publicOrigin = resolvePublicOrigin(request);

  try {
    const contentType = (request.headers.get("content-type") || "").toLowerCase();
    let title = "";
    let text = "";
    let rawUrl = "";
    const mediaMeta: SharedMediaMeta[] = [];

    if (
      contentType.includes("multipart/form-data") ||
      contentType.includes("application/x-www-form-urlencoded")
    ) {
      const formData = await request.formData();
      title = sanitizeControlChars(String(formData.get("title") || ""), 500);
      text = sanitizeControlChars(String(formData.get("text") || ""), 4000);
      rawUrl = sanitizeControlChars(String(formData.get("url") || ""), 2048);

      const rawFiles = [
        ...formData.getAll("media"),
        ...formData.getAll("files"),
        ...formData.getAll("file"),
      ].filter(
        (entry): entry is File =>
          typeof entry === "object" && entry !== null && "size" in entry && "type" in entry
      );

      for (const f of rawFiles.slice(0, MAX_MEDIA_ITEMS)) {
        const mime = sanitizeControlChars(String(f.type || "application/octet-stream"), 100).toLowerCase();
        const name = sanitizeControlChars(String(f.name || "shared-file"), 160);
        const size = Number.isFinite(Number(f.size)) ? Math.max(0, Number(f.size)) : 0;
        const kind = mime.startsWith("image/")
          ? "image"
          : mime.startsWith("video/")
            ? "video"
            : "other";
        // Metadata only — never store raw video/file binaries on the server
        mediaMeta.push({ name, type: mime, size, kind });
      }
    } else if (contentType.includes("application/json")) {
      const json = await request.json().catch(() => null);
      if (json && typeof json === "object") {
        title = sanitizeControlChars(String((json as any).title || ""), 500);
        text = sanitizeControlChars(String((json as any).text || ""), 4000);
        rawUrl = sanitizeControlChars(String((json as any).url || ""), 2048);
      }
    } else {
      const errUrl = new URL("/share-target?error=unsupported_content_type", publicOrigin);
      return NextResponse.redirect(errUrl.toString(), 303);
    }

    // Validate URL if provided while preserving raw invalid string? Only store normalized safe URLs or empty on blocked scheme
    let safeUrl = "";
    if (rawUrl) {
      const check = validateAndNormalizeShareUrl(rawUrl);
      safeUrl = check.ok && check.normalizedUrl ? check.normalizedUrl : rawUrl.slice(0, 300);
    }

    const fingerprint = computeShareFingerprint({ title, text, url: safeUrl, mediaMeta });
    const now = Date.now();

    // Reuse existing shareId if an identical intent arrived within the dedupe window
    const cookieStore = await cookies();
    const existing = decodeEnvelope(cookieStore.get(PENDING_COOKIE_NAME)?.value);
    if (
      existing &&
      existing.payload.fingerprint === fingerprint &&
      existing.payload.shareId &&
      now - existing.createdAt <= DEDUPE_WINDOW_MS
    ) {
      const dupUrl = new URL(
        `/share-target?shareId=${encodeURIComponent(existing.payload.shareId)}&src=server`,
        publicOrigin
      );
      const res = NextResponse.redirect(dupUrl.toString(), 303);
      res.headers.set("Cache-Control", "no-store, max-age=0");
      return res;
    }

    const rand = Math.random().toString(36).slice(2, 8);
    const shareId = `sh-${now.toString(36)}-${fingerprint.slice(0, 8)}-${rand}`;

    const payload: IncomingSharePayload = {
      shareId,
      fingerprint,
      title,
      text,
      url: safeUrl,
      mediaMeta,
      hasPreviewImage: false,
      receivedAt: new Date(now).toISOString(),
      source: "server",
    };

    const targetUrl = new URL(
      `/share-target?shareId=${encodeURIComponent(shareId)}&src=server`,
      publicOrigin
    );
    const response = NextResponse.redirect(targetUrl.toString(), 303);
    response.headers.set("Cache-Control", "no-store, max-age=0");
    response.cookies.set(PENDING_COOKIE_NAME, encodeEnvelope({ payload, createdAt: now }), {
      httpOnly: true,
      sameSite: "lax",
      secure: isSecureRequest(request),
      path: "/",
      maxAge: COOKIE_MAX_AGE_SEC,
    });
    return response;
  } catch {
    const errUrl = new URL("/share-target?error=share_read_failed", publicOrigin);
    return NextResponse.redirect(errUrl.toString(), 303);
  }
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const shareId = url.searchParams.get("shareId")?.trim() || "";
  const cookieStore = await cookies();
  const envelope = decodeEnvelope(cookieStore.get(PENDING_COOKIE_NAME)?.value);

  if (!envelope) {
    return NextResponse.json(
      { payload: null },
      { status: 404, headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  }

  if (shareId && envelope.payload.shareId !== shareId) {
    return NextResponse.json(
      { payload: null },
      { status: 404, headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  }

  return NextResponse.json(
    { payload: envelope.payload },
    { status: 200, headers: { "Cache-Control": "no-store, max-age=0" } }
  );
}

export async function DELETE() {
  const response = NextResponse.json(
    { ok: true },
    { status: 200, headers: { "Cache-Control": "no-store, max-age=0" } }
  );
  response.cookies.delete(PENDING_COOKIE_NAME);
  return response;
}
