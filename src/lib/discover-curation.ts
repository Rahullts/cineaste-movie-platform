import { filterSafePublicMovies } from "@/lib/content-safety";
import { getCompositeKey, isTvSeries } from "@/lib/media-identity";
import type { Movie } from "@/types";

export const SOUTH_INDIAN_LANGS = new Set(["ta", "te", "ml", "kn"]);
export const OTHER_INDIAN_LANGS = new Set(["hi", "bn", "mr", "pa", "gu", "ur", "as", "or"]);
export const ALL_INDIAN_LANGS = new Set([...SOUTH_INDIAN_LANGS, ...OTHER_INDIAN_LANGS]);
export const NON_EN_INTL_LANGS = new Set([
  "ko",
  "ja",
  "fr",
  "es",
  "de",
  "it",
  "zh",
  "cn",
  "pt",
  "fa",
  "tr",
  "sv",
  "da",
  "no",
  "nl",
  "pl",
  "ru",
  "th",
  "id",
]);

function langOf(m: Partial<Movie> | null | undefined): string {
  return String(m?.original_language || "").toLowerCase().trim();
}

function originCountriesOf(m: Partial<Movie> | null | undefined): string[] {
  const raw = (m as any)?.origin_country;
  if (!Array.isArray(raw)) return [];
  return raw.map((c) => String(c || "").toUpperCase().trim()).filter(Boolean);
}

export function isSouthIndianMedia(m: Partial<Movie> | null | undefined): boolean {
  if (!m) return false;
  return SOUTH_INDIAN_LANGS.has(langOf(m));
}

export function isOtherIndianMedia(m: Partial<Movie> | null | undefined): boolean {
  if (!m) return false;
  const lang = langOf(m);
  if (OTHER_INDIAN_LANGS.has(lang)) return true;
  if (lang === "en") {
    const countries = originCountriesOf(m);
    if (countries.includes("IN") && !countries.some((c) => c === "US" || c === "GB" || c === "CA" || c === "AU")) {
      return true;
    }
  }
  return false;
}

export function isIndianMedia(m: Partial<Movie> | null | undefined): boolean {
  return isSouthIndianMedia(m) || isOtherIndianMedia(m);
}

export function isInternationalMedia(m: Partial<Movie> | null | undefined): boolean {
  if (!m) return false;
  return !isIndianMedia(m);
}

export function isNonEnglishInternational(m: Partial<Movie> | null | undefined): boolean {
  return isInternationalMedia(m) && NON_EN_INTL_LANGS.has(langOf(m));
}

/**
 * Returns strict YYYY-MM-DD release / first-air date string, or "" when missing.
 * Distinguishes TV series `first_air_date` from movie theatrical `release_date`.
 */
export function getStrictDate(m: Partial<Movie> | null | undefined): string {
  if (!m) return "";
  const raw = isTvSeries(m)
    ? String(m.first_air_date || m.release_date || "").trim()
    : String(m.release_date || m.first_air_date || "").trim();
  const iso = raw.slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(iso) ? iso : "";
}

export function shiftDaysIso(baseIso: string, deltaDays: number): string {
  const d = new Date(`${baseIso}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return baseIso;
  d.setUTCDate(d.getUTCDate() + deltaDays);
  return d.toISOString().slice(0, 10);
}

export function isStrictlyReleased(m: Partial<Movie> | null | undefined, todayIso: string): boolean {
  const rd = getStrictDate(m);
  return Boolean(rd) && rd <= todayIso;
}

export function isStrictlyUpcoming(m: Partial<Movie> | null | undefined, todayIso: string): boolean {
  const rd = getStrictDate(m);
  return Boolean(rd) && rd > todayIso;
}

export function isStrictlyRecentRelease(
  m: Partial<Movie> | null | undefined,
  todayIso: string,
  maxAgeDays = 180
): boolean {
  const rd = getStrictDate(m);
  if (!rd || rd > todayIso) return false;
  const floorIso = shiftDaysIso(todayIso, -maxAgeDays);
  return rd >= floorIso;
}

/**
 * Maps TMDB movie genre IDs to equivalent TMDB TV genre IDs for cross-media
 * discovery controls (Mood, Genre, Surprise, Quick Pick).
 */
export function mapMovieGenresToTv(movieGenreParam: string): string {
  const map: Record<string, string[]> = {
    "28": ["10759"], // Action -> Action & Adventure
    "12": ["10759"], // Adventure -> Action & Adventure
    "878": ["10765"], // Sci-Fi -> Sci-Fi & Fantasy
    "14": ["10765"], // Fantasy -> Sci-Fi & Fantasy
    "53": ["9648", "80"], // Thriller -> Mystery, Crime
    "27": ["9648", "10765"], // Horror -> Mystery, Sci-Fi & Fantasy
    "10749": ["18"], // Romance -> Drama
    "36": ["10768", "18"], // History -> War & Politics, Drama
    "10752": ["10768"], // War -> War & Politics
  };
  const out = new Set<string>();
  for (const token of movieGenreParam.split(/[|,]/).map((s) => s.trim()).filter(Boolean)) {
    const mapped = map[token];
    if (mapped) mapped.forEach((id) => out.add(id));
    else out.add(token);
  }
  return Array.from(out).join("|");
}

export function dedupeComposite(items: Movie[]): Movie[] {
  const safe = filterSafePublicMovies(items || []);
  const seen = new Set<string>();
  const out: Movie[] = [];
  for (const m of safe) {
    const id = Number(m?.tmdb_id || m?.id);
    if (!id) continue;
    const ck = getCompositeKey(m);
    if (seen.has(ck)) continue;
    seen.add(ck);
    out.push(m);
  }
  return out;
}

export interface SelectDiverseOptions {
  /** Shared composite-key ledger across Discover sections (media_type:tmdb_id). */
  usedKeys?: Set<string>;
  /** When true, selected items are recorded inside usedKeys so lower sections never duplicate them. */
  claim?: boolean;
  /** Target media composition: mixed aims for ~60% movies / 40% TV series. */
  mediaMix?: "mixed" | "movie" | "tv";
  /** Target geographic composition independent of mediaMix. */
  geoPolicy?: "balanced_5" | "indian_only" | "intl_only" | "any";
  /** Optional movie ratio override (default 0.6). */
  movieRatio?: number;
  /** Fallback pool appended after primary candidates when exact slots need backfilling. */
  fallback?: Movie[];
}

/**
 * Selects a non-duplicate row balancing BOTH:
 *  - Media ratio (~60% movies / 40% TV series in mixed mode)
 *  - Geographic diversity (1 South Indian + 1 Hindi/other Indian + 3 international per 5 items
 *    in general discovery rows, prioritizing non-English world cinema inside the 3 international slots).
 *
 * Strictly enforces hard boundaries for `indian_only` and `intl_only` (zero cross-region leaks).
 * Never fabricates items; backfills honestly from eligible unused candidates when a bucket runs thin.
 */
export function selectDiverseRow(
  primary: Movie[],
  count: number,
  options: SelectDiverseOptions = {}
): Movie[] {
  const {
    usedKeys,
    claim = false,
    mediaMix = "mixed",
    geoPolicy = "any",
    movieRatio = 0.6,
    fallback = [],
  } = options;

  const eligibleGeo = (m: Movie): boolean => {
    if (geoPolicy === "indian_only") return isIndianMedia(m);
    if (geoPolicy === "intl_only") return isInternationalMedia(m);
    return true;
  };

  const eligibleMedia = (m: Movie): boolean => {
    if (mediaMix === "movie") return !isTvSeries(m);
    if (mediaMix === "tv") return isTvSeries(m);
    return true;
  };

  const combined = dedupeComposite([...primary, ...fallback]).filter(
    (m) => eligibleGeo(m) && eligibleMedia(m) && (!usedKeys || !usedKeys.has(getCompositeKey(m)))
  );

  if (combined.length === 0 || count <= 0) return [];

  const targetMovies =
    mediaMix === "movie"
      ? count
      : mediaMix === "tv"
        ? 0
        : Math.round(count * movieRatio);
  const targetTv = mediaMix === "mixed" ? count - targetMovies : count - targetMovies;

  const picked: Movie[] = [];
  const localSeen = new Set<string>();
  let movieCount = 0;
  let tvCount = 0;

  const take = (predicate: (m: Movie) => boolean): Movie | null => {
    const found = combined.find((m) => !localSeen.has(getCompositeKey(m)) && predicate(m));
    if (!found) return null;
    const ck = getCompositeKey(found);
    localSeen.add(ck);
    picked.push(found);
    if (isTvSeries(found)) tvCount += 1;
    else movieCount += 1;
    return found;
  };

  const wantTvForSlot = (slotIdx: number): boolean => {
    if (mediaMix === "tv") return true;
    if (mediaMix === "movie") return false;
    if (tvCount >= targetTv) return false;
    if (movieCount >= targetMovies) return true;
    // Spread TV slots evenly (e.g. for 5: slots 1 & 3 -> 3M + 2T; for 10: 6M + 4T; for 6: 4M + 2T)
    const desiredTvSoFar = Math.round(((slotIdx + 1) * targetTv) / count);
    return tvCount < desiredTvSoFar;
  };

  const geoSlotOrder = (slotIdx: number): Array<(m: Movie) => boolean> => {
    if (geoPolicy === "balanced_5") {
      const mod = slotIdx % 5;
      // 1 South Indian + 1 Hindi/other Indian + 3 International (prioritizing non-English world cinema on slot 4)
      if (mod === 1) return [isSouthIndianMedia, isIndianMedia, () => true];
      if (mod === 3) return [isOtherIndianMedia, isIndianMedia, () => true];
      if (mod === 4) return [isNonEnglishInternational, isInternationalMedia, () => true];
      return [isInternationalMedia, isNonEnglishInternational, () => true];
    }
    if (geoPolicy === "intl_only") {
      // Interleave non-English world cinema with global/English so World Cinema is never Hollywood-only
      return slotIdx % 2 === 0
        ? [isNonEnglishInternational, isInternationalMedia]
        : [isInternationalMedia];
    }
    if (geoPolicy === "indian_only") {
      return slotIdx % 2 === 0
        ? [isSouthIndianMedia, isIndianMedia]
        : [isOtherIndianMedia, isIndianMedia];
    }
    return [() => true];
  };

  for (let slot = 0; slot < count && picked.length < count; slot++) {
    const wantTv = wantTvForSlot(slot);
    const mediaPred = (m: Movie) => (wantTv ? isTvSeries(m) : !isTvSeries(m));
    const geoPreds = geoSlotOrder(slot);

    let chosen: Movie | null = null;
    // 1. Exact media + geo slot match
    for (const gp of geoPreds) {
      chosen = take((m) => mediaPred(m) && gp(m));
      if (chosen) break;
    }
    // 2. Relax media first so geographic diversity holds if media bucket is exhausted
    if (!chosen) {
      for (const gp of geoPreds) {
        chosen = take((m) => gp(m));
        if (chosen) break;
      }
    }
    // 3. Relax geo (still within hard indian_only / intl_only boundary already applied to `combined`)
    if (!chosen) {
      chosen = take((m) => mediaPred(m)) || take(() => true);
    }
    if (!chosen) break;
  }

  if (claim && usedKeys) {
    for (const m of picked) usedKeys.add(getCompositeKey(m));
  }
  return picked;
}

/**
 * Simple title normalization used to verify external TMDB details belong to the
 * same title before overlaying logos/backdrops onto locally stored library rows.
 */
export function isCompatibleTitle(a?: string | null, b?: string | null): boolean {
  const norm = (s?: string | null) =>
    String(s || "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, " ")
      .trim();
  const na = norm(a);
  const nb = norm(b);
  if (!na || !nb) return false;
  if (na === nb || na.includes(nb) || nb.includes(na)) return true;
  const toksA = new Set(na.split(" ").filter((t) => t.length >= 2));
  const toksB = new Set(nb.split(" ").filter((t) => t.length >= 2));
  if (toksA.size === 0 || toksB.size === 0) return false;
  let overlap = 0;
  for (const t of toksA) if (toksB.has(t)) overlap += 1;
  return overlap / Math.min(toksA.size, toksB.size) >= 0.5;
}
