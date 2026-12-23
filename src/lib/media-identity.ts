import type { MediaType, Movie } from "@/types";

export interface MediaIdentityLike {
  id?: number | string | null;
  tmdb_id?: number | string | null;
  media_type?: string | null;
}

export function normalizeMediaType(value: unknown): MediaType {
  return value === "tv" ? "tv" : "movie";
}

export function getMediaType(item: MediaIdentityLike | null | undefined): MediaType {
  return item?.media_type === "tv" ? "tv" : "movie";
}

export function getNumericMediaId(item: MediaIdentityLike | null | undefined): number {
  const n = Number(item?.tmdb_id ?? item?.id ?? 0);
  return Number.isInteger(n) && n > 0 ? n : 0;
}

/**
 * Reliable composite key preventing TMDB ID collisions between Movies and TV Series.
 * Example: "movie:1396" (Mirror) vs "tv:1396" (Breaking Bad).
 */
export function getCompositeKey(
  itemOrType: MediaIdentityLike | MediaType,
  maybeId?: number | string | null
): string {
  if (itemOrType === "movie" || itemOrType === "tv") {
    const id = Number(maybeId ?? 0) || 0;
    return `${itemOrType}:${id}`;
  }
  const type = getMediaType(itemOrType);
  const id = getNumericMediaId(itemOrType);
  return `${type}:${id}`;
}

export function isSameMedia(
  a: MediaIdentityLike | null | undefined,
  b: MediaIdentityLike | null | undefined
): boolean {
  if (!a || !b) return false;
  const idA = getNumericMediaId(a);
  const idB = getNumericMediaId(b);
  if (!idA || !idB) return false;
  return idA === idB && getMediaType(a) === getMediaType(b);
}

export function isTvSeries(item: MediaIdentityLike | null | undefined): boolean {
  return getMediaType(item) === "tv";
}

export function getMediaDetailPath(item: MediaIdentityLike): string {
  const id = getNumericMediaId(item);
  return getMediaType(item) === "tv" ? `/tv/${id}` : `/movie/${id}`;
}

export function getMediaDisplayDate(item: Partial<Movie> | null | undefined): string {
  if (!item) return "";
  if (item.media_type === "tv") {
    return item.first_air_date || item.release_date || "";
  }
  return item.release_date || item.first_air_date || "";
}
