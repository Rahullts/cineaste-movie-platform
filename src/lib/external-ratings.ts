export type RatingSource = "IMDb" | "Letterboxd";

export interface NormalizedRatingEntry {
  source: RatingSource;
  shortLabel: "IMDb" | "LB";
  rawScore: number;
  originalScale: 5 | 10;
  normalizedScore: number;
  formatted: string; // e.g. "8.5/10"
  scoreText: string; // e.g. "8.5"
  updatedAt?: string | null;
}

export interface VerifiedExternalRatings {
  imdb: NormalizedRatingEntry | null;
  letterboxd: NormalizedRatingEntry | null;
  primary: NormalizedRatingEntry | null;
  all: NormalizedRatingEntry[];
  hasAny: boolean;
}

export interface ExternalRatingSourceInput {
  imdb_rating?: number | null;
  letterboxd_rating?: number | null;
  letterboxd_scale?: 5 | 10 | null;
  rating_updated_at?: string | null;
}

/**
 * Converts a Letterboxd 5-star rating explicitly to the shared 10-point scale.
 * Example: 4.5 / 5 -> 9.0 / 10.
 */
export function normalizeLetterboxdToTen(
  rawScore: number,
  originalScale: 5 | 10 = 5
): number {
  const scaled = originalScale === 5 ? rawScore * 2 : rawScore;
  return Math.round(scaled * 10) / 10;
}

function isValidRatingNumber(val: unknown, maxScale: number): val is number {
  return (
    typeof val === "number" &&
    Number.isFinite(val) &&
    val > 0 &&
    val <= maxScale
  );
}

/**
 * Extracts verified IMDb and Letterboxd ratings on a unified 10-point scale.
 * Never invents, estimates, combines sources, or falls back to TMDB vote_average.
 */
export function getVerifiedExternalRatings(
  movie?: ExternalRatingSourceInput | null
): VerifiedExternalRatings {
  const updatedAt = movie?.rating_updated_at ?? null;

  const rawImdb = movie?.imdb_rating;
  const imdb: NormalizedRatingEntry | null = isValidRatingNumber(rawImdb, 10)
    ? {
        source: "IMDb",
        shortLabel: "IMDb",
        rawScore: rawImdb,
        originalScale: 10,
        normalizedScore: Math.round(rawImdb * 10) / 10,
        scoreText: (Math.round(rawImdb * 10) / 10).toFixed(1),
        formatted: `${(Math.round(rawImdb * 10) / 10).toFixed(1)}/10`,
        updatedAt,
      }
    : null;

  const rawLb = movie?.letterboxd_rating;
  let letterboxd: NormalizedRatingEntry | null = null;
  if (isValidRatingNumber(rawLb, 10)) {
    // Letterboxd native average scale is 5 stars; convert explicitly (x2) to 10-point scale
    // unless caller explicitly marks it as already normalized to 10.
    const originalScale: 5 | 10 =
      movie?.letterboxd_scale === 10
        ? 10
        : movie?.letterboxd_scale === 5 || rawLb <= 5
          ? 5
          : 10;
    const normalizedScore = normalizeLetterboxdToTen(rawLb, originalScale);
    if (normalizedScore > 0 && normalizedScore <= 10) {
      letterboxd = {
        source: "Letterboxd",
        shortLabel: "LB",
        rawScore: rawLb,
        originalScale,
        normalizedScore,
        scoreText: normalizedScore.toFixed(1),
        formatted: `${normalizedScore.toFixed(1)}/10`,
        updatedAt,
      };
    }
  }

  const all: NormalizedRatingEntry[] = [];
  if (imdb) all.push(imdb);
  if (letterboxd) all.push(letterboxd);

  return {
    imdb,
    letterboxd,
    primary: all[0] ?? null,
    all,
    hasAny: all.length > 0,
  };
}

export interface ExternalRatingBatchItem {
  key: string;
  tmdb_id: number;
  media_type: "movie" | "tv";
  title?: string;
  release_date?: string;
  imdb_id?: string | null;
}

export interface ExternalRatingPayload {
  imdb_rating: number | null;
  letterboxd_rating: number | null;
  letterboxd_scale: 5 | 10 | null;
  imdb_id: string | null;
  source_imdb: "omdb" | "cinemeta" | null;
  source_letterboxd: "letterboxd_api" | null;
  rating_updated_at: string | null;
}

const POSITIVE_CLIENT_TTL_MS = 1000 * 60 * 60 * 24;
const NEGATIVE_CLIENT_TTL_MS = 1000 * 60 * 5;
const clientRatingCache = new Map<string, { data: ExternalRatingPayload; expiry: number }>();
const inflightPromises = new Map<string, Promise<ExternalRatingPayload | null>>();

export function getCachedExternalRating(key: string): ExternalRatingPayload | null {
  const hit = clientRatingCache.get(key);
  if (!hit) return null;
  if (hit.expiry <= Date.now()) {
    clientRatingCache.delete(key);
    return null;
  }
  return hit.data;
}

export function seedCachedExternalRating(key: string, payload: ExternalRatingPayload) {
  const hasScore = payload.imdb_rating !== null || payload.letterboxd_rating !== null;
  clientRatingCache.set(key, {
    data: payload,
    expiry: Date.now() + (hasScore ? POSITIVE_CLIENT_TTL_MS : NEGATIVE_CLIENT_TTL_MS),
  });
}

/**
 * Fetches verified IMDb & Letterboxd ratings in safe deduplicated batches via /api/ratings.
 * Re-renders awaiting callers even if an earlier React effect was superseded mid-flight.
 * Never exposes API keys in frontend code and never substitutes TMDB vote_average.
 */
export async function fetchExternalRatingsBatch(
  items: ExternalRatingBatchItem[]
): Promise<Record<string, ExternalRatingPayload>> {
  const out: Record<string, ExternalRatingPayload> = {};
  const missing: ExternalRatingBatchItem[] = [];
  const awaited: Array<{ key: string; promise: Promise<ExternalRatingPayload | null> }> = [];
  const seenKeys = new Set<string>();

  for (const item of items) {
    if (!item.key || !item.tmdb_id || seenKeys.has(item.key)) continue;
    seenKeys.add(item.key);
    const hit = getCachedExternalRating(item.key);
    if (hit) {
      out[item.key] = hit;
      continue;
    }
    const existing = inflightPromises.get(item.key);
    if (existing) {
      awaited.push({ key: item.key, promise: existing });
    } else {
      missing.push(item);
    }
  }

  // Chunk into batches of 20 to keep request payloads small and respectful of upstream APIs
  const chunks: ExternalRatingBatchItem[][] = [];
  for (let i = 0; i < missing.length; i += 20) {
    chunks.push(missing.slice(i, i + 20));
  }

  const chunkTasks = chunks.map(async (chunk) => {
    const resolvers = new Map<string, (val: ExternalRatingPayload | null) => void>();
    for (const c of chunk) {
      const promise = new Promise<ExternalRatingPayload | null>((resolve) => {
        resolvers.set(c.key, resolve);
      });
      inflightPromises.set(c.key, promise);
    }

    try {
      const res = await fetch("/api/ratings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items: chunk }),
      });
      if (res.ok) {
        const json = await res.json().catch(() => null);
        const ratings = json?.ratings || {};
        for (const c of chunk) {
          const entry: ExternalRatingPayload | null = ratings[c.key] ?? null;
          if (entry) {
            seedCachedExternalRating(c.key, entry);
            out[c.key] = entry;
          }
          resolvers.get(c.key)?.(entry);
        }
      } else {
        for (const c of chunk) resolvers.get(c.key)?.(null);
      }
    } catch {
      // Leave uncached so a later view can retry gracefully without fabricating ratings
      for (const c of chunk) resolvers.get(c.key)?.(null);
    } finally {
      for (const c of chunk) inflightPromises.delete(c.key);
    }
  });

  await Promise.all([
    ...chunkTasks,
    ...awaited.map(async ({ key, promise }) => {
      const resolved = await promise;
      if (resolved) out[key] = resolved;
    }),
  ]);

  return out;
}
