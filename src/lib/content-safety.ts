/**
 * Shared public-feed content-safety policy for Cineaste.
 *
 * Design principles:
 * - Never blindly block mainstream mature/R-rated cinema (e.g. Oppenheimer, Blade Runner 2049,
 *   The Godfather, Dune, Fight Club, Maharaja).
 * - Filter explicit adult-only items (`adult: true`, explicit certifications like NC-17/X/XXX)
 *   and verified false-negative non-adult-flagged nudity/erotica artwork (e.g. TMDB 484133 "Nude" 2017)
 *   from public landing, Discover, and recommendation feeds.
 */

export interface SafetyInspectableMovie {
  id?: number | string;
  tmdb_id?: number | string;
  media_type?: string | null;
  title?: string | null;
  name?: string | null;
  original_title?: string | null;
  original_name?: string | null;
  overview?: string | null;
  adult?: boolean | null;
  certification?: string | null;
  genre_ids?: number[] | null;
  genres?: Array<string | { id?: number; name?: string }> | null;
  vote_count?: number | null;
}

/**
 * Verified false-negative TMDB records whose upstream proxy omits `adult: true`
 * despite explicit nudity-focused poster artwork on public browsing surfaces.
 */
const BLOCKED_EXPLICIT_MEDIA_IDS = new Set<number>([
  484133, // Nude (2017 documentary — explicit nudity poster surfaced in Hidden Gems)
]);

const EXPLICIT_CERTIFICATIONS = new Set<string>([
  "NC-17",
  "X",
  "XX",
  "XXX",
  "R18",
  "R18+",
  "AO",
]);

const EXPLICIT_TITLE_PATTERN =
  /\b(porn\w*|xxx|softcore|erotica|playboy|penthouse|hustler\s+magazine|onlyfans|sex\s+tape|nudist|nude\s+art|nude\s+model\w*|strip\s*club)\b/i;

const EXPLICIT_OVERVIEW_PATTERN =
  /\b(nude\s+photograph\w*|nudity\s+in\s+art|fine\s+art\s+calendar\s+of\s+nude|pornograph\w*|hardcore\s+sex|softcore|erotic\s+photo\w*|adult\s+film\s+star|strip\s*club\s+documentary|nude\s+model\w*|nudist\s+colony)\b/i;

const EXACT_NUDE_DOC_TITLE_PATTERN = /^(nude|naked|nudity|erotica)$/i;

function isDocumentary(movie: SafetyInspectableMovie): boolean {
  if (Array.isArray(movie.genre_ids) && movie.genre_ids.includes(99)) {
    return true;
  }
  if (Array.isArray(movie.genres)) {
    return movie.genres.some((g) => {
      if (typeof g === "string") return g.toLowerCase() === "documentary";
      return g?.id === 99 || g?.name?.toLowerCase() === "documentary";
    });
  }
  return false;
}

export function isExplicitOrUnsafeMedia(movie: SafetyInspectableMovie | null | undefined): boolean {
  if (!movie) return false;

  const numericId = Number(movie.tmdb_id ?? movie.id ?? 0);
  if (numericId && BLOCKED_EXPLICIT_MEDIA_IDS.has(numericId)) {
    return true;
  }

  if (movie.adult === true) {
    return true;
  }

  const cert = typeof movie.certification === "string" ? movie.certification.trim().toUpperCase() : "";
  if (cert && EXPLICIT_CERTIFICATIONS.has(cert)) {
    return true;
  }

  const title =
    typeof movie.title === "string"
      ? movie.title.trim()
      : typeof movie.name === "string"
        ? movie.name.trim()
        : "";
  const originalTitle =
    typeof movie.original_title === "string"
      ? movie.original_title.trim()
      : typeof movie.original_name === "string"
        ? movie.original_name.trim()
        : "";
  const overview = typeof movie.overview === "string" ? movie.overview.trim() : "";

  if (EXPLICIT_TITLE_PATTERN.test(title) || EXPLICIT_TITLE_PATTERN.test(originalTitle)) {
    return true;
  }

  if (
    EXPLICIT_OVERVIEW_PATTERN.test(overview) &&
    (isDocumentary(movie) || (Number(movie.vote_count) || 0) < 1500)
  ) {
    return true;
  }

  if (
    (EXACT_NUDE_DOC_TITLE_PATTERN.test(title) || EXACT_NUDE_DOC_TITLE_PATTERN.test(originalTitle)) &&
    (isDocumentary(movie) || (/^(nude|nudity|erotica)$/i.test(title) && (Number(movie.vote_count) || 0) < 500))
  ) {
    return true;
  }

  return false;
}

/**
 * Removes explicit/unsafe entries from public discovery, landing, and recommendation lists
 * while preserving mainstream mature/R-rated films intact.
 */
export function filterSafePublicMovies<T extends SafetyInspectableMovie>(items: T[]): T[] {
  if (!Array.isArray(items)) return [];
  return items.filter((item) => !isExplicitOrUnsafeMedia(item));
}
