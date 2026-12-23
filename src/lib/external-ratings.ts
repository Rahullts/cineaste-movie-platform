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

const clientRatingCache = new Map<string, ExternalRatingPayload>();
const inflightBatchKeys = new Set<string>();

export function getCachedExternalRating(key: string): ExternalRatingPayload | null {
  return clientRatingCache.get(key) ?? null;
}

export function seedCachedExternalRating(key: string, payload: ExternalRatingPayload) {
  clientRatingCache.set(key, payload);
}

/**
 * Fetches verified IMDb & Letterboxd ratings in safe deduplicated batches via /api/ratings.
 * Never exposes API keys in frontend code and never substitutes TMDB vote_average.
 */
export async function fetchExternalRatingsBatch(
  items: ExternalRatingBatchItem[]
): Promise<Record<string, ExternalRatingPayload>> {
  const out: Record<string, ExternalRatingPayload> = {};
  const missing: ExternalRatingBatchItem[] = [];

  for (const item of items) {
    if (!item.key || !item.tmdb_id) continue;
    const hit = clientRatingCache.get(item.key);
    if (hit) {
      out[item.key] = hit;
      continue;
    }
    if (!inflightBatchKeys.has(item.key)) {
      missing.push(item);
    }
  }

  if (missing.length === 0) return out;

  // Chunk into batches of 20 to keep request payloads small and respectful of upstream APIs
  const chunks: ExternalRatingBatchItem[][] = [];
  for (let i = 0; i < missing.length; i += 20) {
    chunks.push(missing.slice(i, i + 20));
  }

  for (const chunk of chunks) {
    chunk.forEach((c) => inflightBatchKeys.add(c.key));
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
          const entry: ExternalRatingPayload = ratings[c.key] ?? {
            imdb_rating: null,
            letterboxd_rating: null,
            letterboxd_scale: null,
            imdb_id: c.imdb_id ?? null,
            source_imdb: null,
            source_letterboxd: null,
            rating_updated_at: null,
          };
          clientRatingCache.set(c.key, entry);
          out[c.key] = entry;
        }
      }
    } catch {
      // Leave uncached so a later view can retry gracefully without fabricating ratings
    } finally {
      chunk.forEach((c) => inflightBatchKeys.delete(c.key));
    }
  }

  return out;
}
