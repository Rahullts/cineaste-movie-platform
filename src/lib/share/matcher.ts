import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { filterSafePublicMovies } from "@/lib/content-safety";
import { getCompositeKey, getMediaType } from "@/lib/media-identity";
import {
  fetchBase44Proxy,
  fetchMovieCredits,
  fetchMovieDetailsWithCredits,
  fetchOfficialMultiSearch,
  fetchOfficialTmdb,
  fetchOfficialTvDetails,
  fetchOfficialTvSearch,
  hasDirectTmdbCredentials,
  normalizeTmdbTvItem,
  searchOfficialTmdbPeople,
  fetchPersonCreditsOnly,
} from "@/lib/tmdb-server";
import type { MediaType, Movie } from "@/types";
import type {
  ExtractedTitleQuery,
  MultiTitleMatchGroup,
  RecognitionConfidence,
  RecognizedCandidate,
} from "./types";

const TMDB_GENRE_HINTS: Array<{ match: RegExp; genreId: number; label: string }> = [
  { match: /\baction\b/i, genreId: 28, label: "Action" },
  { match: /\badventure\b/i, genreId: 12, label: "Adventure" },
  { match: /\banimation|anime\b/i, genreId: 16, label: "Animation" },
  { match: /\bcomedy|dark comedy\b/i, genreId: 35, label: "Comedy" },
  { match: /\bcrime|heist|gangster|mafia\b/i, genreId: 80, label: "Crime" },
  { match: /\bdocumentary\b/i, genreId: 99, label: "Documentary" },
  { match: /\bdrama|emotional\b/i, genreId: 18, label: "Drama" },
  { match: /\bfamily\b/i, genreId: 10751, label: "Family" },
  { match: /\bfantasy\b/i, genreId: 14, label: "Fantasy" },
  { match: /\bhistory|historical|period\b/i, genreId: 36, label: "History" },
  { match: /\bhorror|slasher|supernatural\b/i, genreId: 27, label: "Horror" },
  { match: /\bmystery|whodunit|detective\b/i, genreId: 9648, label: "Mystery" },
  { match: /\bromance|romantic|love story\b/i, genreId: 10749, label: "Romance" },
  { match: /\bsci-?fi|science fiction|space|time travel|alien|dystopian|cyberpunk\b/i, genreId: 878, label: "Sci-Fi" },
  { match: /\bthriller|psychological|suspense|nonlinear|non-linear\b/i, genreId: 53, label: "Thriller" },
  { match: /\bwar\b/i, genreId: 10752, label: "War" },
];

const LANGUAGE_LABELS: Record<string, string> = {
  ta: "Tamil",
  ml: "Malayalam",
  te: "Telugu",
  kn: "Kannada",
  hi: "Hindi",
  bn: "Bengali",
  mr: "Marathi",
  pa: "Punjabi",
  ko: "Korean",
  ja: "Japanese",
  fr: "French",
  es: "Spanish",
  de: "German",
  it: "Italian",
  en: "English",
};

function normalizeUnicode(raw: string | null | undefined): string {
  return String(raw || "")
    .toLowerCase()
    .normalize("NFKC")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function diceSimilarity(a: string, b: string): number {
  const na = normalizeUnicode(a).replace(/\s+/g, "");
  const nb = normalizeUnicode(b).replace(/\s+/g, "");
  if (!na || !nb) return 0;
  if (na === nb) return 1;
  if (na.length < 2 || nb.length < 2) return 0;
  const bigrams = new Map<string, number>();
  for (let i = 0; i < na.length - 1; i += 1) {
    const bg = na.slice(i, i + 2);
    bigrams.set(bg, (bigrams.get(bg) || 0) + 1);
  }
  let overlap = 0;
  for (let i = 0; i < nb.length - 1; i += 1) {
    const bg = nb.slice(i, i + 2);
    const count = bigrams.get(bg) || 0;
    if (count > 0) {
      bigrams.set(bg, count - 1);
      overlap += 1;
    }
  }
  return (2 * overlap) / (na.length - 1 + (nb.length - 1));
}

function toNormalizedMovie(raw: any, forcedType?: MediaType): Movie | null {
  if (!raw || typeof raw !== "object") return null;
  const mediaType: MediaType = forcedType || (raw.media_type === "tv" ? "tv" : "movie");
  if (mediaType === "tv" && !raw.title && raw.name) {
    return normalizeTmdbTvItem(raw) as Movie | null;
  }
  const id = Number(raw.tmdb_id ?? raw.id);
  if (!Number.isInteger(id) || id <= 0) return null;
  const title = String(raw.title || raw.name || raw.original_title || raw.original_name || "").trim();
  if (!title) return null;
  const dateStr =
    mediaType === "tv"
      ? String(raw.first_air_date || raw.release_date || "")
      : String(raw.release_date || raw.first_air_date || "");
  return {
    id,
    tmdb_id: id,
    media_type: mediaType,
    title,
    original_title: raw.original_title || raw.original_name || title,
    overview: typeof raw.overview === "string" ? raw.overview : "",
    poster_path: raw.poster_path || undefined,
    backdrop_path: raw.backdrop_path || undefined,
    release_date: dateStr || undefined,
    ...(mediaType === "tv" && dateStr ? { first_air_date: dateStr } : {}),
    runtime: typeof raw.runtime === "number" ? raw.runtime : undefined,
    vote_average: typeof raw.vote_average === "number" ? raw.vote_average : undefined,
    vote_count: typeof raw.vote_count === "number" ? raw.vote_count : undefined,
    genre_ids: Array.isArray(raw.genre_ids)
      ? raw.genre_ids
      : Array.isArray(raw.genres)
        ? raw.genres.map((g: any) => Number(g?.id)).filter(Boolean)
        : undefined,
    genres: Array.isArray(raw.genres) ? raw.genres : undefined,
    original_language:
      typeof raw.original_language === "string" ? raw.original_language.toLowerCase() : undefined,
    director: typeof raw.director === "string" ? raw.director : undefined,
    adult: Boolean(raw.adult),
  } as Movie;
}

function getReleaseYear(movie: Movie): number | null {
  const dateStr = movie.media_type === "tv" ? movie.first_air_date || movie.release_date : movie.release_date || movie.first_air_date;
  if (!dateStr) return null;
  const y = Number(String(dateStr).slice(0, 4));
  return Number.isInteger(y) && y >= 1880 && y <= 2100 ? y : null;
}

function hasNonLatinScript(text: string): boolean {
  return /[^\p{Script=Latin}\p{N}\p{P}\p{S}\s]/u.test(text);
}

function scoreCandidate(opts: {
  movie: Movie;
  queryObj: ExtractedTitleQuery;
  source: RecognizedCandidate["source"];
  providerRank?: number;
  creditPeopleNames?: string[];
  directorName?: string | null;
}): { score: number; reasons: string[] } {
  const { movie, queryObj, source, providerRank, creditPeopleNames = [], directorName } = opts;
  const reasons: string[] = [];

  if (source === "tmdb_direct" || source === "tmdb_find") {
    reasons.push(source === "tmdb_direct" ? "Direct TMDB identifier match" : "Direct IMDb identifier match");
    return { score: 99, reasons };
  }

  let score = 0;
  const qNorm = normalizeUnicode(queryObj.query);
  const titleNorm = normalizeUnicode(movie.title);
  const origNorm = normalizeUnicode(movie.original_title);
  const overviewNorm = normalizeUnicode(movie.overview);

  if (queryObj.fromDescriptor) {
    // Descriptor mode scores strictly on semantic overlap, genres, language, people & popularity
    const kws = queryObj.keywords || [];
    let overlapHits = 0;
    for (const kw of kws) {
      const kNorm = normalizeUnicode(kw);
      if (kNorm && (overviewNorm.includes(kNorm) || titleNorm.includes(kNorm))) {
        overlapHits += 1;
      }
    }
    if (overlapHits > 0) {
      score += Math.min(34, overlapHits * 10);
      reasons.push(`Matches ${overlapHits} plot/context clue${overlapHits > 1 ? "s" : ""}`);
    }
    const desiredGenres = TMDB_GENRE_HINTS.filter((g) => g.match.test(queryObj.raw || queryObj.query)).map((g) => g.genreId);
    const movieGenres = new Set(movie.genre_ids || []);
    const matchedGenreCount = desiredGenres.filter((gid) => movieGenres.has(gid)).length;
    if (matchedGenreCount > 0) {
      score += Math.min(20, matchedGenreCount * 8);
      reasons.push("Matches described genre/tone");
    }
  } else {
    // Title similarity (checks both localized English title & native original title)
    const exactTitle = qNorm && (titleNorm === qNorm || origNorm === qNorm);
    const prefixMatch = qNorm && (titleNorm.startsWith(qNorm) || origNorm.startsWith(qNorm));
    const containsMatch =
      qNorm && qNorm.length >= 3 && (titleNorm.includes(qNorm) || origNorm.includes(qNorm));
    const sim = Math.max(diceSimilarity(queryObj.query, movie.title), diceSimilarity(queryObj.query, movie.original_title || ""));

    if (exactTitle) {
      score += 62;
      reasons.push(origNorm === qNorm && titleNorm !== qNorm ? "Exact original-title match" : "Exact title match");
    } else if (prefixMatch) {
      score += 46;
      reasons.push("Strong title prefix match");
    } else if (containsMatch) {
      score += 34;
      reasons.push("Title phrase match");
    } else if (sim >= 0.72) {
      score += Math.round(sim * 44);
      reasons.push("Close title similarity");
    } else {
      const qTokens = qNorm.split(" ").filter((t) => t.length >= 2);
      const tTokens = new Set(`${titleNorm} ${origNorm}`.split(" ").filter(Boolean));
      const matchedTokens = qTokens.filter((t) => tTokens.has(t)).length;
      if (qTokens.length > 0 && matchedTokens > 0) {
        score += Math.round((matchedTokens / qTokens.length) * 32);
        reasons.push("Partial title token match");
      } else if (hasNonLatinScript(queryObj.query) && typeof providerRank === "number" && providerRank <= 2) {
        // TMDB natively indexes Tamil/Malayalam/Telugu/Hindi/Korean/Japanese titles even when
        // the upstream proxy returns the localized English title without the native original_title.
        score += providerRank === 0 ? 46 : providerRank === 1 ? 28 : 18;
        reasons.push("Matched native-script title via catalogue index");
      }
    }

    if (queryObj.fromHashtag) {
      score -= 10;
      reasons.push("Derived from hashtag clue");
    }
  }

  // Release year signal (distinguishes remakes & originals!)
  const movieYear = getReleaseYear(movie);
  if (queryObj.year && movieYear) {
    if (movieYear === queryObj.year) {
      score += 22;
      reasons.push(`Exact release year (${movieYear})`);
    } else if (Math.abs(movieYear - queryObj.year) === 1) {
      score += 10;
      reasons.push(`Release year near ${queryObj.year}`);
    } else {
      score -= 18;
    }
  }

  // Language signal (distinguishes regional originals vs remakes!)
  if (queryObj.language && movie.original_language) {
    if (movie.original_language.toLowerCase() === queryObj.language.toLowerCase()) {
      score += 18;
      reasons.push(`Original language: ${LANGUAGE_LABELS[queryObj.language] || queryObj.language.toUpperCase()}`);
    } else {
      score -= 16;
    }
  }

  // Media type signal (movie vs TV series)
  if (queryObj.mediaTypeHint) {
    if (getMediaType(movie) === queryObj.mediaTypeHint) {
      score += 12;
      reasons.push(queryObj.mediaTypeHint === "tv" ? "TV series match" : "Feature film match");
    } else {
      score -= 14;
    }
  }

  // Verified cast / director match
  if (queryObj.peopleHints && queryObj.peopleHints.length > 0) {
    const normalizedCredits = creditPeopleNames.map((n) => normalizeUnicode(n));
    const normalizedDir = normalizeUnicode(directorName);
    for (const hint of queryObj.peopleHints) {
      const hNorm = normalizeUnicode(hint);
      if (!hNorm) continue;
      if (normalizedDir && (normalizedDir === hNorm || normalizedDir.includes(hNorm))) {
        score += 26;
        reasons.push(`Director match: ${directorName || hint}`);
        break;
      }
      if (normalizedCredits.some((c) => c === hNorm || c.includes(hNorm))) {
        score += 24;
        reasons.push(`Cast/crew match: ${hint}`);
        break;
      }
    }
  }

  // Existing CIMA catalogue presence gives gentle tie-break continuity
  if (source === "cima_catalogue") {
    score += 4;
    reasons.push("Found in CIMA catalogue");
  }

  // Modest popularity/votes & artwork tiebreaker (never lets unrelated blockbusters beat exact matches)
  const votes = Number(movie.vote_count || 0);
  if (votes >= 25) {
    score += Math.min(9, Math.log10(votes) * 2.2);
  }
  if (movie.poster_path) score += 3;

  const clamped = Math.max(0, Math.min(98, Math.round(score)));
  // Descriptor-only queries must never auto-save blindly — cap at 68 ("medium")
  return {
    score: queryObj.fromDescriptor ? Math.min(68, clamped) : clamped,
    reasons: reasons.slice(0, 4),
  };
}

function classifyConfidence(
  ranked: RecognizedCandidate[],
  queryObj?: ExtractedTitleQuery
): RecognitionConfidence {
  if (ranked.length === 0) return "none";
  const top = ranked[0];
  if (top.source === "tmdb_direct" || top.source === "tmdb_find") return "exact";
  if (queryObj?.fromDescriptor) {
    return top.score >= 18 ? "medium" : "none";
  }
  if (queryObj?.fromHashtag) {
    return top.score >= 42 ? "medium" : "none";
  }
  const second = ranked[1];
  const gap = second ? top.score - second.score : 100;

  if (top.score >= 86 && gap >= 12) return "exact";
  if (top.score >= 70 && gap >= 10) return "high";
  if (top.score >= 44) return "medium";
  return "none";
}

/**
 * Checks CIMA's existing Supabase `public.movies` catalogue FIRST (Step 6).
 */
export async function searchCimaCatalogue(
  supabase: SupabaseClient<Database> | null,
  queries: ExtractedTitleQuery[]
): Promise<RecognizedCandidate[]> {
  if (!supabase || queries.length === 0) return [];
  const candidates: RecognizedCandidate[] = [];
  const seen = new Set<string>();

  for (const qObj of queries.slice(0, 5)) {
    if (qObj.fromDescriptor || qObj.query.length < 2) continue;
    const safePattern = qObj.query.replace(/[%_,()]/g, " ").trim();
    if (!safePattern) continue;

    try {
      const { data, error } = await supabase
        .from("movies")
        .select(
          "tmdb_id, media_type, title, original_title, overview, poster_path, backdrop_path, release_date, runtime, vote_average, vote_count, genres"
        )
        .or(`title.ilike.%${safePattern}%,original_title.ilike.%${safePattern}%`)
        .limit(6);

      if (error || !Array.isArray(data)) continue;
      for (const row of data) {
        const movie = toNormalizedMovie(row, row.media_type === "tv" ? "tv" : "movie");
        if (!movie) continue;
        const key = getCompositeKey(movie);
        if (seen.has(key)) continue;
        seen.add(key);
        const { score, reasons } = scoreCandidate({
          movie,
          queryObj: qObj,
          source: "cima_catalogue",
        });
        candidates.push({
          movie,
          mediaType: getMediaType(movie),
          score,
          confidence: score >= 84 ? "exact" : score >= 68 ? "high" : score >= 44 ? "medium" : "none",
          matchedQuery: qObj.query,
          source: "cima_catalogue",
          reasons,
          originalLanguage: movie.original_language || null,
          releaseYear: getReleaseYear(movie)?.toString() || null,
        });
      }
    } catch {
      // Non-fatal: continue to live TMDB lookup
    }
  }

  return candidates.sort((a, b) => b.score - a.score);
}

/**
 * Direct lookup for TMDB movie/TV URLs.
 */
export async function lookupDirectTmdb(
  tmdbId: number,
  mediaType: MediaType = "movie"
): Promise<{ candidate: RecognizedCandidate | null; tvLimited: boolean }> {
  if (mediaType === "tv") {
    if (!hasDirectTmdbCredentials()) {
      return { candidate: null, tvLimited: true };
    }
    const res = await fetchOfficialTvDetails(tmdbId);
    if (!res.ok || !res.data) return { candidate: null, tvLimited: false };
    const movie = toNormalizedMovie(res.data, "tv");
    if (!movie) return { candidate: null, tvLimited: false };
    return {
      tvLimited: false,
      candidate: {
        movie,
        mediaType: "tv",
        score: 99,
        confidence: "exact",
        matchedQuery: movie.title,
        source: "tmdb_direct",
        reasons: ["Direct TMDB TV series link match"],
        director: res.data.director || null,
        castPreview: Array.isArray(res.data.cast)
          ? res.data.cast.slice(0, 3).map((c: any) => String(c.name || "")).filter(Boolean)
          : [],
        originalLanguage: movie.original_language || null,
        releaseYear: getReleaseYear(movie)?.toString() || null,
      },
    };
  }

  const res = await fetchMovieDetailsWithCredits(tmdbId);
  if (!res.ok || !res.data) return { candidate: null, tvLimited: false };
  const movie = toNormalizedMovie(res.data, "movie");
  if (!movie) return { candidate: null, tvLimited: false };
  return {
    tvLimited: false,
    candidate: {
      movie,
      mediaType: "movie",
      score: 99,
      confidence: "exact",
      matchedQuery: movie.title,
      source: "tmdb_direct",
      reasons: ["Direct TMDB movie link match"],
      director: res.data.director || null,
      castPreview: Array.isArray(res.data.cast)
        ? res.data.cast.slice(0, 3).map((c: any) => String(c.name || "")).filter(Boolean)
        : [],
      originalLanguage: movie.original_language || null,
      releaseYear: getReleaseYear(movie)?.toString() || null,
    },
  };
}

/**
 * Direct lookup for IMDb `tt...` IDs via TMDB `/find` (when direct credentials exist)
 * or public Cinemeta metadata -> TMDB verification fallback.
 */
export async function lookupByImdbId(
  imdbId: string
): Promise<{ candidate: RecognizedCandidate | null; tvLimited: boolean }> {
  const safeId = imdbId.trim().toLowerCase();
  if (!/^tt\d{5,12}$/.test(safeId)) return { candidate: null, tvLimited: false };

  if (hasDirectTmdbCredentials()) {
    const res = await fetchOfficialTmdb<any>(`/find/${safeId}`, {
      external_source: "imdb_id",
      language: "en-US",
    });
    if (res.ok && res.data) {
      const firstMovie = Array.isArray(res.data.movie_results) ? res.data.movie_results[0] : null;
      const firstTv = Array.isArray(res.data.tv_results) ? res.data.tv_results[0] : null;
      const raw = firstMovie || firstTv;
      const mediaType: MediaType = firstMovie ? "movie" : "tv";
      const movie = toNormalizedMovie(raw, mediaType);
      if (movie) {
        return {
          tvLimited: false,
          candidate: {
            movie,
            mediaType,
            score: 99,
            confidence: "exact",
            matchedQuery: movie.title,
            source: "tmdb_find",
            reasons: [`Verified IMDb identifier (${safeId})`],
            originalLanguage: movie.original_language || null,
            releaseYear: getReleaseYear(movie)?.toString() || null,
          },
        };
      }
    }
  }

  // Fallback via public Cinemeta endpoint (no scraping, read-only metadata JSON)
  for (const kind of ["movie", "series"] as const) {
    try {
      const res = await fetch(`https://v3-cinemeta.strem.io/meta/${kind}/${safeId}.json`, {
        signal: AbortSignal.timeout(4000),
      });
      if (!res.ok) continue;
      const json = await res.json().catch(() => null);
      const name = typeof json?.meta?.name === "string" ? json.meta.name.trim() : "";
      const yearStr = String(json?.meta?.releaseInfo || json?.meta?.year || "").slice(0, 4);
      const year = /^\d{4}$/.test(yearStr) ? Number(yearStr) : undefined;
      if (name) {
        const resSearch = await searchCandidatesForQuery({
          raw: name,
          query: name,
          year,
          mediaTypeHint: kind === "series" ? "tv" : "movie",
        });
        if (resSearch.candidates[0]) {
          const top = {
            ...resSearch.candidates[0],
            score: 96,
            confidence: "exact" as const,
            source: "tmdb_find" as const,
            reasons: [`Resolved via IMDb (${safeId}) metadata`, ...resSearch.candidates[0].reasons.slice(0, 2)],
          };
          return { candidate: top, tvLimited: resSearch.tvLimited };
        }
      }
    } catch {
      // Try next kind
    }
  }

  return { candidate: null, tvLimited: false };
}

/**
 * Searches TMDB (multi-search with direct credentials, movie proxy fallback otherwise)
 * and applies multi-signal ranking + optional cast/director credit verification.
 */
export async function searchCandidatesForQuery(
  queryObj: ExtractedTitleQuery,
  catalogueSeed: RecognizedCandidate[] = []
): Promise<{
  candidates: RecognizedCandidate[];
  confidence: RecognitionConfidence;
  tvLimited: boolean;
}> {
  let tvLimited = false;
  const collected: Array<{ movie: Movie; source: RecognizedCandidate["source"]; providerRank?: number }> = [];
  const indexByKey = new Map<string, number>();

  const pushRaw = (
    raw: any,
    source: RecognizedCandidate["source"],
    forcedType?: MediaType,
    providerRank?: number
  ) => {
    const movie = toNormalizedMovie(raw, forcedType);
    if (!movie) return;
    const key = getCompositeKey(movie);
    const existingIdx = indexByKey.get(key);
    if (existingIdx !== undefined) {
      // Enrich incomplete CIMA catalogue seed rows with live TMDB metadata (release_date,
      // original_language, vote_count, overview) so live scoring is never starved!
      const prev = collected[existingIdx];
      collected[existingIdx] = {
        source: prev.source === "cima_catalogue" ? "cima_catalogue" : source,
        providerRank: prev.providerRank ?? providerRank,
        movie: {
          ...prev.movie,
          ...movie,
          original_title: movie.original_title || prev.movie.original_title,
          overview: movie.overview || prev.movie.overview,
          poster_path: movie.poster_path || prev.movie.poster_path,
          backdrop_path: movie.backdrop_path || prev.movie.backdrop_path,
          release_date: movie.release_date || prev.movie.release_date,
          first_air_date: movie.first_air_date || prev.movie.first_air_date,
          original_language: movie.original_language || prev.movie.original_language,
          vote_count: Math.max(Number(movie.vote_count || 0), Number(prev.movie.vote_count || 0)) || undefined,
          vote_average: movie.vote_average ?? prev.movie.vote_average,
          genre_ids: (movie.genre_ids && movie.genre_ids.length > 0 ? movie.genre_ids : prev.movie.genre_ids),
        },
      };
      return;
    }
    indexByKey.set(key, collected.length);
    collected.push({ movie, source, providerRank });
  };

  // Seed matching items from CIMA's existing catalogue first
  for (const c of catalogueSeed) {
    if (normalizeUnicode(c.movie.title).includes(normalizeUnicode(queryObj.query)) || queryObj.fromDescriptor) {
      pushRaw(c.movie, "cima_catalogue", c.mediaType);
    }
  }

  const direct = hasDirectTmdbCredentials();

  if (queryObj.fromDescriptor) {
    // Descriptor-based genuine discovery (no hardcoded film names!)
    const rawContext = queryObj.raw || queryObj.query;
    const genreIds = TMDB_GENRE_HINTS.filter((g) => g.match.test(rawContext)).map((g) => g.genreId);

    if (direct) {
      // 1. Discover by genres + language if present
      if (genreIds.length > 0 || queryObj.language) {
        const discRes = await fetchOfficialTmdb<any>("/discover/movie", {
          include_adult: "false",
          language: "en-US",
          sort_by: "vote_count.desc",
          ...(genreIds.length > 0 ? { with_genres: genreIds.slice(0, 3).join(",") } : {}),
          ...(queryObj.language ? { with_original_language: queryObj.language } : {}),
          ...(queryObj.year ? { primary_release_year: queryObj.year } : {}),
          page: 1,
        });
        if (discRes.ok && Array.isArray(discRes.data?.results)) {
          for (const r of discRes.data.results.slice(0, 10)) {
            pushRaw({ ...r, media_type: "movie" }, "tmdb_discover", "movie");
          }
        }
      }

      // 2. Also query TMDB keyword search for specific motifs (e.g. "nonlinear", "amnesia", "time loop")
      const motifList = (queryObj.keywords || []).slice(0, 2);
      for (const motif of motifList) {
        const kwRes = await fetchOfficialTmdb<any>("/search/keyword", { query: motif, page: 1 });
        const kwId = kwRes.ok && Array.isArray(kwRes.data?.results) ? kwRes.data.results[0]?.id : null;
        if (!kwId) continue;
        const discByKw = await fetchOfficialTmdb<any>("/discover/movie", {
          include_adult: "false",
          language: "en-US",
          with_keywords: String(kwId),
          ...(queryObj.language ? { with_original_language: queryObj.language } : {}),
          sort_by: "vote_count.desc",
          page: 1,
        });
        if (discByKw.ok && Array.isArray(discByKw.data?.results)) {
          for (const r of discByKw.data.results.slice(0, 8)) {
            pushRaw({ ...r, media_type: "movie" }, "tmdb_discover", "movie");
          }
        }
      }

      // 3. If a person (actor/director) was mentioned alongside a description, fetch their filmography
      for (const personName of (queryObj.peopleHints || []).slice(0, 1)) {
        const pRes = await searchOfficialTmdbPeople(personName);
        const topPerson = pRes.ok && pRes.data?.[0]?.id ? pRes.data[0] : null;
        if (!topPerson) continue;
        const credRes = await fetchPersonCreditsOnly(Number(topPerson.id), "combined_credits");
        if (credRes.ok && credRes.data) {
          for (const cr of [...credRes.data.crew, ...credRes.data.cast].slice(0, 12)) {
            pushRaw(
              {
                id: cr.tmdb_id,
                tmdb_id: cr.tmdb_id,
                media_type: cr.media_type === "tv" ? "tv" : "movie",
                title: cr.title,
                poster_path: cr.poster_path,
                release_date: cr.release_date,
                vote_count: cr.vote_count,
                vote_average: cr.vote_average,
                genre_ids: cr.genre_ids,
                original_language: cr.original_language,
              },
              "tmdb_discover",
              cr.media_type === "tv" ? "tv" : "movie"
            );
          }
        }
      }
    } else {
      if (queryObj.mediaTypeHint === "tv") tvLimited = true;
      // Base44 proxy fallback: use real TMDB `discover` by matched genres/language/year + keywords
      if (genreIds.length > 0 || queryObj.language) {
        const discRes = await fetchBase44Proxy<any>(
          {
            action: "discover",
            ...(genreIds.length > 0 ? { with_genres: genreIds.slice(0, 3).join(",") } : {}),
            ...(queryObj.language ? { language: queryObj.language } : {}),
            ...(queryObj.year ? { year: queryObj.year } : {}),
            min_votes: 150,
            sort_by: "vote_average.desc",
            page: 1,
          },
          7000
        );
        if (discRes.ok && Array.isArray(discRes.data?.results)) {
          for (const r of discRes.data.results.slice(0, 12)) {
            pushRaw(r, "tmdb_discover", "movie");
          }
        }
      }
      // Also try keyword search on concrete non-generic tokens (e.g. if a real noun appears)
      const fallbackTerms = (queryObj.keywords || []).slice(0, 2);
      for (const term of fallbackTerms) {
        if (/^(nonlinear|non-linear|thrillers?|psychological|movies?|films?|best)$/i.test(term)) continue;
        const sr = await fetchBase44Proxy<any>({ action: "search", query: term, page: 1 }, 6000);
        if (sr.ok && Array.isArray(sr.data?.results)) {
          for (const r of sr.data.results.slice(0, 6)) {
            pushRaw(r, "tmdb_discover", "movie");
          }
        }
      }
    }
  } else {
    // Direct title search
    if (direct) {
      const multi = await fetchOfficialMultiSearch(queryObj.query, 1);
      if (multi.ok && Array.isArray(multi.data?.results)) {
        multi.data.results.slice(0, 12).forEach((r: any, idx: number) => {
          pushRaw(r, "tmdb_live", r.media_type === "tv" ? "tv" : "movie", idx);
        });
      }
      if (queryObj.mediaTypeHint === "tv") {
        const tvOnly = await fetchOfficialTvSearch(queryObj.query, 1);
        if (tvOnly.ok && Array.isArray(tvOnly.data?.results)) {
          tvOnly.data.results.slice(0, 6).forEach((r: any, idx: number) => {
            pushRaw(r, "tmdb_live", "tv", idx);
          });
        }
      }
    } else {
      if (queryObj.mediaTypeHint === "tv") tvLimited = true;
      const sr = await fetchBase44Proxy<any>({ action: "search", query: queryObj.query, page: 1 }, 7000);
      if (sr.ok && Array.isArray(sr.data?.results)) {
        sr.data.results.slice(0, 10).forEach((r: any, idx: number) => {
          pushRaw(r, "tmdb_live", "movie", idx);
        });
      }
    }

    // Retry without year/subtitle if results are empty and query contains colon or hyphen
    if (collected.length === 0 && /[:\-–—]/.test(queryObj.query)) {
      const shortQ = queryObj.query.split(/[:\-–—]/)[0].trim();
      if (shortQ.length >= 2) {
        if (direct) {
          const retry = await fetchOfficialMultiSearch(shortQ, 1);
          if (retry.ok && Array.isArray(retry.data?.results)) {
            for (const r of retry.data.results.slice(0, 8)) {
              pushRaw(r, "tmdb_live", r.media_type === "tv" ? "tv" : "movie");
            }
          }
        } else {
          const retry = await fetchBase44Proxy<any>({ action: "search", query: shortQ, page: 1 }, 6000);
          if (retry.ok && Array.isArray(retry.data?.results)) {
            for (const r of retry.data.results.slice(0, 8)) {
              pushRaw(r, "tmdb_live", "movie");
            }
          }
        }
      }
    }
  }

  // Filter explicit unsafe items using existing Cineaste policy
  const safeCollected = collected.filter(
    (entry) => filterSafePublicMovies([entry.movie]).length > 0
  );

  // Initial pass scoring
  let scored: RecognizedCandidate[] = safeCollected
    .map(({ movie, source, providerRank }) => {
      const { score, reasons } = scoreCandidate({ movie, queryObj, source, providerRank });
      return {
        movie,
        mediaType: getMediaType(movie),
        score,
        confidence: "medium" as RecognitionConfidence,
        matchedQuery: queryObj.query,
        source,
        reasons,
        originalLanguage: movie.original_language || null,
        releaseYear: getReleaseYear(movie)?.toString() || null,
      };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 8);

  // Optional credit verification pass when actor/director hints are present!
  // Distinguishes homonyms/remakes and verifies "Tamil movie with <actor>".
  if (queryObj.peopleHints && queryObj.peopleHints.length > 0 && scored.length > 0) {
    const toEnrich = scored.slice(0, 4);
    const enrichedTop = await Promise.all(
      toEnrich.map(async (cand) => {
        try {
          if (cand.mediaType === "movie") {
            const cred = await fetchMovieCredits(Number(cand.movie.tmdb_id));
            if (cred.ok && cred.data) {
              const dir = cred.data.directors[0]?.name || null;
              const castNames = cred.data.cast.slice(0, 12).map((c) => c.name);
              const rescored = scoreCandidate({
                movie: cand.movie,
                queryObj,
                source: cand.source,
                creditPeopleNames: castNames,
                directorName: dir,
              });
              return {
                ...cand,
                director: dir,
                castPreview: castNames.slice(0, 3),
                score: rescored.score,
                reasons: rescored.reasons,
              };
            }
          } else if (hasDirectTmdbCredentials()) {
            const tv = await fetchOfficialTvDetails(Number(cand.movie.tmdb_id));
            if (tv.ok && tv.data) {
              const dir = tv.data.director || null;
              const castNames = Array.isArray(tv.data.cast)
                ? tv.data.cast.slice(0, 12).map((c: any) => String(c.name || ""))
                : [];
              const rescored = scoreCandidate({
                movie: cand.movie,
                queryObj,
                source: cand.source,
                creditPeopleNames: castNames,
                directorName: dir,
              });
              return {
                ...cand,
                director: dir,
                castPreview: castNames.slice(0, 3),
                score: rescored.score,
                reasons: rescored.reasons,
              };
            }
          }
        } catch {
          // Non-fatal credit verification error
        }
        return cand;
      })
    );
    scored = [...enrichedTop, ...scored.slice(4)].sort((a, b) => b.score - a.score);
  }

  // Assign final per-candidate confidence relative to the winner
  const overallConfidence = classifyConfidence(scored, queryObj);
  const finalized = scored.slice(0, 6).map((c, idx) => ({
    ...c,
    confidence:
      idx === 0
        ? overallConfidence
        : c.score >= 86
          ? ("exact" as const)
          : c.score >= 70
            ? ("high" as const)
            : c.score >= 44
              ? ("medium" as const)
              : ("none" as const),
  }));

  return { candidates: finalized, confidence: overallConfidence, tvLimited };
}

/**
 * Runs bounded-concurrency matching across a multi-movie list (e.g. 5–10 films in one Reel/message).
 */
export async function matchMultipleTitleQueries(
  queries: ExtractedTitleQuery[],
  catalogueSeed: RecognizedCandidate[]
): Promise<{ groups: MultiTitleMatchGroup[]; tvLimited: boolean }> {
  const capped = queries.slice(0, 10);
  const groups: MultiTitleMatchGroup[] = [];
  let anyTvLimited = false;
  const CHUNK_SIZE = 3;

  for (let i = 0; i < capped.length; i += CHUNK_SIZE) {
    const slice = capped.slice(i, i + CHUNK_SIZE);
    const batch = await Promise.all(
      slice.map(async (qObj) => {
        const res = await searchCandidatesForQuery(qObj, catalogueSeed);
        if (res.tvLimited) anyTvLimited = true;
        const best = res.candidates[0] && res.candidates[0].score >= 52 ? res.candidates[0] : null;
        return {
          query: qObj.query,
          yearHint: qObj.year,
          languageHint: qObj.language,
          mediaTypeHint: qObj.mediaTypeHint,
          bestMatch: best,
          alternatives: best ? res.candidates.slice(1, 3) : res.candidates.slice(0, 2),
          confidence: best ? res.confidence : ("none" as RecognitionConfidence),
        };
      })
    );
    groups.push(...batch);
  }

  // Deduplicate exact same movie matched twice by alias/duplicate line
  const seenBest = new Set<string>();
  const dedupedGroups = groups.filter((g) => {
    if (!g.bestMatch) return true;
    const k = getCompositeKey(g.bestMatch.movie);
    if (seenBest.has(k)) return false;
    seenBest.add(k);
    return true;
  });

  return { groups: dedupedGroups, tvLimited: anyTvLimited };
}
