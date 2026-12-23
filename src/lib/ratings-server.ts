import type { ExternalRatingPayload } from "@/lib/external-ratings";

const POSITIVE_TTL_MS = 1000 * 60 * 60 * 24; // 24 hours
const NEGATIVE_TTL_MS = 1000 * 60 * 60 * 6; // 6 hours
const MAX_ENTRIES = 1200;

const ratingCache = new Map<string, { data: ExternalRatingPayload; expiry: number }>();

function getCached(key: string): ExternalRatingPayload | null {
  const hit = ratingCache.get(key);
  if (!hit) return null;
  if (hit.expiry <= Date.now()) {
    ratingCache.delete(key);
    return null;
  }
  ratingCache.delete(key);
  ratingCache.set(key, hit);
  return hit.data;
}

function setCached(key: string, data: ExternalRatingPayload) {
  if (ratingCache.size >= MAX_ENTRIES) {
    const oldest = ratingCache.keys().next().value;
    if (oldest) ratingCache.delete(oldest);
  }
  const hasScore = data.imdb_rating !== null || data.letterboxd_rating !== null;
  ratingCache.set(key, {
    data,
    expiry: Date.now() + (hasScore ? POSITIVE_TTL_MS : NEGATIVE_TTL_MS),
  });
}

function normalizeTitle(raw?: string | null): string {
  return String(raw || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function parseScore10(raw: unknown): number | null {
  if (raw === null || raw === undefined || raw === "" || raw === "N/A") return null;
  const num = Number(raw);
  if (!Number.isFinite(num) || num <= 0 || num > 10) return null;
  return Math.round(num * 10) / 10;
}

function parseYear(raw?: string | null): number {
  const m = String(raw || "").match(/\b(18|19|20)\d{2}\b/);
  return m ? Number(m[0]) : 0;
}

/**
 * Fetches IMDb rating via official OMDb API when OMDB_API_KEY is configured server-side.
 */
async function fetchFromOmdb(opts: {
  imdbId?: string | null;
  title?: string | null;
  releaseDate?: string | null;
  mediaType: "movie" | "tv";
}): Promise<{ rating: number | null; imdbId: string | null } | null> {
  const apiKey = (process.env.OMDB_API_KEY || "").trim();
  if (!apiKey) return null;

  try {
    const url = new URL("https://www.omdbapi.com/");
    url.searchParams.set("apikey", apiKey);
    if (opts.imdbId && /^tt\d+$/.test(opts.imdbId)) {
      url.searchParams.set("i", opts.imdbId);
    } else if (opts.title) {
      url.searchParams.set("t", opts.title);
      url.searchParams.set("type", opts.mediaType === "tv" ? "series" : "movie");
      const yr = parseYear(opts.releaseDate);
      if (yr > 1880) url.searchParams.set("y", String(yr));
    } else {
      return null;
    }

    const res = await fetch(url.toString(), { signal: AbortSignal.timeout(4000) });
    if (!res.ok) return null;
    const json = await res.json().catch(() => null);
    if (!json || json.Response !== "True") return null;

    const rating = parseScore10(json.imdbRating);
    const resolvedImdbId =
      typeof json.imdbID === "string" && /^tt\d+$/.test(json.imdbID)
        ? json.imdbID
        : opts.imdbId || null;
    return { rating, imdbId: resolvedImdbId };
  } catch {
    return null;
  }
}

/**
 * Resolves public Cinemeta metadata (already used by tmdb-server.ts for title logos)
 * to retrieve verified IMDb rating without exposing keys or scraping IMDb HTML.
 */
async function fetchFromCinemeta(opts: {
  imdbId?: string | null;
  title?: string | null;
  releaseDate?: string | null;
  mediaType: "movie" | "tv";
}): Promise<{ rating: number | null; imdbId: string | null } | null> {
  const typeSeg = opts.mediaType === "tv" ? "series" : "movie";
  let imdbId = opts.imdbId && /^tt\d+$/.test(opts.imdbId) ? opts.imdbId : null;

  try {
    if (!imdbId && opts.title) {
      const targetTitle = normalizeTitle(opts.title);
      const targetYear = parseYear(opts.releaseDate);
      const searchUrl = `https://v3-cinemeta.strem.io/catalog/${typeSeg}/top/search=${encodeURIComponent(
        opts.title
      )}.json`;
      const searchRes = await fetch(searchUrl, { signal: AbortSignal.timeout(3500) });
      if (searchRes.ok) {
        const searchJson = await searchRes.json().catch(() => null);
        const metas = Array.isArray(searchJson?.metas) ? searchJson.metas : [];
        const match = metas.find((m: any) => {
          if (!m?.id || !/^tt\d+$/.test(String(m.id))) return false;
          if (normalizeTitle(m.name) !== targetTitle) return false;
          const metaYear = parseYear(m.releaseInfo || m.year);
          if (targetYear > 1880 && metaYear > 1880 && Math.abs(metaYear - targetYear) > 1) {
            return false;
          }
          return true;
        });
        if (match?.id) imdbId = String(match.id);
      }
    }

    if (!imdbId) return null;

    const metaRes = await fetch(
      `https://v3-cinemeta.strem.io/meta/${typeSeg}/${imdbId}.json`,
      { signal: AbortSignal.timeout(3500) }
    );
    if (!metaRes.ok) return { rating: null, imdbId };
    const metaJson = await metaRes.json().catch(() => null);
    const rating = parseScore10(metaJson?.meta?.imdbRating);
    return { rating, imdbId };
  } catch {
    return null;
  }
}

/**
 * Resolves external IMDb and Letterboxd ratings server-side.
 *
 * Honesty & compliance note:
 * - IMDb ratings come from official OMDb API (when OMDB_API_KEY is set) or Cinemeta public meta JSON.
 * - Official Letterboxd API access is partner-only (OAuth 2.0) and scraping is prohibited by ToS;
 *   without official LETTERBOXD_API_KEY credentials, letterboxd_rating stays null.
 * - Never substitutes TMDB vote_average.
 */
export async function resolveExternalRatingsServer(opts: {
  tmdbId: number;
  mediaType: "movie" | "tv";
  title?: string | null;
  releaseDate?: string | null;
  imdbId?: string | null;
}): Promise<ExternalRatingPayload> {
  const cacheKey = `${opts.mediaType}:${opts.tmdbId}`;
  const cached = getCached(cacheKey);
  if (cached) return cached;

  let imdbRating: number | null = null;
  let resolvedImdbId: string | null =
    opts.imdbId && /^tt\d+$/.test(opts.imdbId) ? opts.imdbId : null;
  let sourceImdb: "omdb" | "cinemeta" | null = null;

  const omdbRes = await fetchFromOmdb({
    imdbId: resolvedImdbId,
    title: opts.title,
    releaseDate: opts.releaseDate,
    mediaType: opts.mediaType,
  });
  if (omdbRes?.rating !== null && omdbRes?.rating !== undefined) {
    imdbRating = omdbRes.rating;
    resolvedImdbId = omdbRes.imdbId ?? resolvedImdbId;
    sourceImdb = "omdb";
  } else {
    const cinemetaRes = await fetchFromCinemeta({
      imdbId: resolvedImdbId,
      title: opts.title,
      releaseDate: opts.releaseDate,
      mediaType: opts.mediaType,
    });
    if (cinemetaRes) {
      resolvedImdbId = cinemetaRes.imdbId ?? resolvedImdbId;
      if (cinemetaRes.rating !== null) {
        imdbRating = cinemetaRes.rating;
        sourceImdb = "cinemeta";
      }
    }
  }

  const payload: ExternalRatingPayload = {
    imdb_rating: imdbRating,
    letterboxd_rating: null,
    letterboxd_scale: null,
    imdb_id: resolvedImdbId,
    source_imdb: sourceImdb,
    source_letterboxd: null,
    rating_updated_at: imdbRating !== null ? new Date().toISOString() : null,
  };

  setCached(cacheKey, payload);
  return payload;
}
