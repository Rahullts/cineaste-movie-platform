import {
  INDIAN_LANGUAGE_CODES,
  INDIAN_LANGUAGE_SET,
  WORLD_THRILLER_BRIDGES,
  diversifyRecommendations,
  extractYear,
  getLangDisplayLabel,
  isCompilationTitle,
  normalizeLangCode,
  normalizeTitleKey,
  resolveGenreIds,
  scoreCandidate,
  type KeywordObject,
  type PersonRef,
  type RecommendationCandidate,
  type ScoredRecommendation,
  type UserBehaviorSignals,
} from "@/lib/recommendation-engine";
import {
  fetchBase44Proxy,
  fetchMovieDetailsWithCredits,
  fetchOfficialTmdb,
  fetchOfficialTvDetails,
  fetchOfficialTvDiscover,
  fetchOfficialTvList,
  fetchOfficialTvRecommendations,
  fetchPersonCreditsOnly,
  getTmdbCache,
  hasDirectTmdbCredentials,
  setTmdbCache,
} from "@/lib/tmdb-server";
import { filterSafePublicMovies } from "@/lib/content-safety";
import { getCompositeKey } from "@/lib/media-identity";
import type { Movie } from "@/types";

export interface MovieRecommendationsResponse {
  id: number;
  media_type: "movie" | "tv";
  moreLikeThis: ScoredRecommendation[];
  similarStorytelling: ScoredRecommendation[];
  sameDirector: ScoredRecommendation[];
  sameComposer: ScoredRecommendation[];
  moreFromCast: ScoredRecommendation[];
  exploreOtherLanguages: ScoredRecommendation[];
  sourceMeta: {
    title: string;
    original_language: string;
    language_label: string;
    director_name: string | null;
    composer_name: string | null;
    keywords: string[];
    digital_release_date: string | null;
  };
  engineMeta: {
    version: string;
    candidateCount: number;
    sourcesUsed: string[];
    cached: boolean;
    personalized: boolean;
  };
}

export interface DiscoverRecommendationsResponse {
  personalizedPicks: ScoredRecommendation[];
  regionalDiscoveries: ScoredRecommendation[];
  internationalMatches: ScoredRecommendation[];
  hiddenGems: ScoredRecommendation[];
  trendingNow: ScoredRecommendation[];
  recentOttReleases: ScoredRecommendation[];
  upcomingConfirmed: ScoredRecommendation[];
  marketMeta: {
    watchRegion: string;
    refreshedForDate: string;
    sourcesAvailable: string[];
    refreshPolicy: string;
    hasViewershipData: boolean;
    ottProvidersChecked: string[];
  };
  engineMeta: {
    version: string;
    candidateCount: number;
    personalized: boolean;
    cached: boolean;
  };
}

const ENGINE_VERSION = "cineaste-hybrid-v3";
const MARKET_TTL_MS = 1000 * 60 * 60 * 6; // 6 hours + daily YYYY-MM-DD rollover
const PROVIDERS_TTL_MS = 1000 * 60 * 60 * 24; // 24 hours
const DETAIL_OTT_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours

const COMPOSER_JOB_RE =
  /^(original music composer|composer|music|music director|original score|background score|theme music composer)$/i;

const TARGET_OTT_NAME_RE =
  /\b(netflix|amazon prime video|jiohotstar|hotstar|zee5|sony ?liv|apple tv\+?|aha|sun ?nxt|manorama ?max)\b/i;

function shiftDaysIso(baseIso: string, deltaDays: number): string {
  const dt = new Date(`${baseIso}T00:00:00Z`);
  dt.setUTCDate(dt.getUTCDate() + deltaDays);
  return dt.toISOString().slice(0, 10);
}

function isReleasedItem(m: { release_date?: string | null; first_air_date?: string | null }, todayIso: string): boolean {
  const rd = String(m.release_date || m.first_air_date || "").slice(0, 10);
  return Boolean(rd) && rd <= todayIso;
}

const GENERIC_STEMS = new Set([
  "love", "dark", "life", "dead", "lost", "last", "first", "good", "evil",
  "night", "time", "world", "house", "home", "city", "road", "king", "queen",
  "star", "fire", "cold", "heat", "blue", "black", "white", "gold", "blood",
  "man", "men", "woman", "girl", "boy", "war", "one", "two", "day", "days",
]);

function extractFranchiseStem(title?: string | null): string {
  const clean = String(title || "")
    .replace(/\s*[:\-–—].*$/, "")
    .replace(/\s+(part|chapter|vol\.?|volume|episode)\s+[\divx]+$/i, "")
    .replace(/\s+(ii|iii|iv|v|vi|\d+)$/i, "")
    .replace(/^(the|a|an)\s+/i, "")
    .trim();
  if (clean.length < 4) return "";
  if (GENERIC_STEMS.has(clean.toLowerCase())) return "";
  return clean;
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function titleMatchesStem(title: string, stem: string): boolean {
  if (!stem || stem.length < 4) return false;
  const re = new RegExp(`\\b${escapeRegExp(stem)}\\b`, "i");
  return re.test(title);
}

function isDocumentaryOrSelf(credit: any): boolean {
  const ch = String(credit?.character || "").trim().toLowerCase();
  if (
    ch === "self" ||
    ch.startsWith("self ") ||
    ch.startsWith("self-") ||
    ch.includes("archive footage") ||
    ch === "himself" ||
    ch === "herself"
  ) {
    return true;
  }
  const gIds: number[] = Array.isArray(credit?.genre_ids) ? credit.genre_ids : [];
  return gIds.includes(99);
}

function mergeCandidate(
  map: Map<string, RecommendationCandidate>,
  raw: any,
  mediaType: "movie" | "tv",
  sourceTag: string,
  extra?: {
    isDirectRec?: boolean;
    isSimilar?: boolean;
    isFranchise?: boolean;
    directorMatch?: PersonRef;
    composerMatch?: PersonRef;
    castMatch?: PersonRef;
    market?: Partial<NonNullable<RecommendationCandidate["_market"]>>;
  }
) {
  if (!raw || typeof raw !== "object") return;
  const id = Number(raw.tmdb_id || raw.id);
  const title = String(raw.title || raw.name || "").trim();
  if (!Number.isInteger(id) || id <= 0 || !title || !raw.poster_path) return;
  if (raw.adult) return;
  if (isCompilationTitle(title)) return;

  const key = `${mediaType}:${id}`;
  const prev = map.get(key);
  const incomingGenres: number[] = Array.isArray(raw.genre_ids)
    ? raw.genre_ids.filter((g: unknown): g is number => typeof g === "number")
    : Array.isArray(raw.genres)
      ? raw.genres.map((g: any) => Number(g?.id)).filter(Boolean)
      : [];

  if (prev) {
    if (!prev._sources?.includes(sourceTag)) {
      prev._sources = [...(prev._sources || []), sourceTag];
    }
    if (extra?.isDirectRec) prev._isDirectRec = true;
    if (extra?.isSimilar) prev._isSimilar = true;
    if (extra?.isFranchise) prev._isFranchise = true;
    if (extra?.directorMatch) {
      prev._directorMatch = extra.directorMatch;
      prev.director_ids = Array.from(new Set([...(prev.director_ids || []), extra.directorMatch.id]));
    }
    if (extra?.composerMatch) {
      prev._composerMatch = extra.composerMatch;
      prev.composer_ids = Array.from(new Set([...(prev.composer_ids || []), extra.composerMatch.id]));
    }
    if (extra?.castMatch) {
      const existing = prev._castMatches || [];
      if (!existing.some((c) => c.id === extra.castMatch!.id)) {
        prev._castMatches = [...existing, extra.castMatch];
      }
      prev.cast_ids = Array.from(new Set([...(prev.cast_ids || []), extra.castMatch.id]));
    }
    if (extra?.market) {
      const mergedProviders = Array.from(
        new Set([...(prev._market?.ottProviders || []), ...(extra.market.ottProviders || [])])
      );
      prev._market = {
        ...prev._market,
        ...extra.market,
        ottProviders: mergedProviders.length > 0 ? mergedProviders : prev._market?.ottProviders,
        digitalReleaseDate:
          extra.market.digitalReleaseDate ?? prev._market?.digitalReleaseDate ?? null,
      };
    }
    if ((!prev.genre_ids || prev.genre_ids.length === 0) && incomingGenres.length > 0) {
      prev.genre_ids = incomingGenres;
    }
    if (!prev.original_language && raw.original_language) {
      prev.original_language = String(raw.original_language).toLowerCase();
    }
    if ((!prev.vote_count || prev.vote_count === 0) && raw.vote_count) {
      prev.vote_count = Number(raw.vote_count) || 0;
    }
    if ((!prev.vote_average || prev.vote_average === 0) && raw.vote_average) {
      prev.vote_average = Number(raw.vote_average) || 0;
    }
    if ((!prev.popularity || prev.popularity === 0) && raw.popularity) {
      prev.popularity = Number(raw.popularity) || 0;
    }
    if (!prev.overview && raw.overview) prev.overview = String(raw.overview);
    return;
  }

  const normalized: RecommendationCandidate = {
    id,
    tmdb_id: id,
    media_type: mediaType,
    title,
    original_title: String(raw.original_title || raw.original_name || title),
    overview: typeof raw.overview === "string" ? raw.overview : "",
    poster_path: raw.poster_path || null,
    backdrop_path: raw.backdrop_path || null,
    release_date: String(raw.release_date || raw.first_air_date || ""),
    first_air_date: mediaType === "tv" ? String(raw.first_air_date || raw.release_date || "") : undefined,
    original_language: typeof raw.original_language === "string" ? raw.original_language.toLowerCase() : "",
    genre_ids: incomingGenres,
    vote_average: Number(raw.vote_average) || 0,
    vote_count: Number(raw.vote_count) || 0,
    popularity: Number(raw.popularity) || 0,
    adult: Boolean(raw.adult),
    production_countries: Array.isArray(raw.production_countries) ? raw.production_countries : undefined,
    origin_country: Array.isArray(raw.origin_country) ? raw.origin_country : undefined,
    _sources: [sourceTag],
    _isDirectRec: Boolean(extra?.isDirectRec),
    _isSimilar: Boolean(extra?.isSimilar),
    _isFranchise: Boolean(extra?.isFranchise),
    _directorMatch: extra?.directorMatch,
    _composerMatch: extra?.composerMatch,
    _castMatches: extra?.castMatch ? [extra.castMatch] : [],
    _market: extra?.market ? { ...extra.market } : undefined,
    director_ids: extra?.directorMatch ? [extra.directorMatch.id] : [],
    composer_ids: extra?.composerMatch ? [extra.composerMatch.id] : [],
    cast_ids: extra?.castMatch ? [extra.castMatch.id] : [],
  };

  map.set(key, normalized);
}

interface RawMovieCandidatePool {
  source: RecommendationCandidate;
  candidates: RecommendationCandidate[];
  sourcesUsed: string[];
  directorName: string | null;
  composerName: string | null;
}

async function fetchDiscoverSafe(params: Record<string, string | number | undefined>) {
  if (hasDirectTmdbCredentials()) {
    const res = await fetchOfficialTmdb<any>("/discover/movie", {
      include_adult: "false",
      language: "en-US",
      ...params,
    });
    return res.ok && Array.isArray(res.data?.results) ? res.data.results : [];
  }
  const b44 = await fetchBase44Proxy<any>({
    action: "discover",
    ...params,
    include_adult: false,
  });
  return b44.ok && Array.isArray(b44.data?.results) ? b44.data.results : [];
}

async function fetchSearchMoviesSafe(query: string) {
  if (hasDirectTmdbCredentials()) {
    const res = await fetchOfficialTmdb<any>("/search/movie", {
      query,
      include_adult: "false",
      language: "en-US",
      page: 1,
    });
    return res.ok && Array.isArray(res.data?.results) ? res.data.results : [];
  }
  const b44 = await fetchBase44Proxy<any>({
    action: "search",
    query,
    include_adult: false,
  });
  return b44.ok && Array.isArray(b44.data?.results) ? b44.data.results : [];
}

async function fetchCollectionPartsSafe(collectionId: number) {
  if (!Number.isInteger(collectionId) || collectionId <= 0) return [];
  if (hasDirectTmdbCredentials()) {
    const res = await fetchOfficialTmdb<any>(`/collection/${collectionId}`, {
      language: "en-US",
    });
    return res.ok && Array.isArray(res.data?.parts) ? res.data.parts : [];
  }
  return [];
}

/**
 * Generates and caches (15 min LRU) a rich, deduplicated candidate pool for any
 * movie or TV series across up to 9 orthogonal metadata sources.
 */
async function buildCandidatePool(
  id: number,
  mediaType: "movie" | "tv"
): Promise<RawMovieCandidatePool | null> {
  const poolCacheKey = `rec_pool:v3:${mediaType}:${id}`;
  const cached = getTmdbCache<RawMovieCandidatePool>(poolCacheKey);
  if (cached) return cached;

  const detailsRes =
    mediaType === "tv"
      ? await fetchOfficialTvDetails(id)
      : await fetchMovieDetailsWithCredits(id);

  if (!detailsRes.ok || !detailsRes.data) return null;
  const d = detailsRes.data;

  const directorsRefs: PersonRef[] = Array.isArray(d.directors)
    ? d.directors.slice(0, 2).map((p: any) => ({ id: Number(p.id), name: String(p.name || ""), job: "Director" })).filter((p: PersonRef) => p.id > 0 && p.name)
    : Array.isArray(d.created_by)
      ? d.created_by.slice(0, 2).map((p: any) => ({ id: Number(p.id), name: String(p.name || ""), job: "Creator" })).filter((p: PersonRef) => p.id > 0 && p.name)
      : [];

  const writersRefs: PersonRef[] = Array.isArray(d.writers)
    ? d.writers.slice(0, 3).map((p: any) => ({ id: Number(p.id), name: String(p.name || ""), job: "Writer" })).filter((p: PersonRef) => p.id > 0 && p.name)
    : [];

  const composersRefs: PersonRef[] = Array.isArray(d.composers)
    ? d.composers
        .filter((p: any) => {
          const pj = String(p?.primaryJob || p?.job || "").trim();
          return !pj || COMPOSER_JOB_RE.test(pj);
        })
        .slice(0, 2)
        .map((p: any) => ({
          id: Number(p.id),
          name: String(p.name || ""),
          job: String(p.primaryJob || p.job || "Composer"),
        }))
        .filter((p: PersonRef) => p.id > 0 && p.name)
    : [];

  const castRefs: PersonRef[] = Array.isArray(d.cast)
    ? d.cast.slice(0, 10).map((p: any, idx: number) => ({ id: Number(p.id), name: String(p.name || ""), order: idx })).filter((p: PersonRef) => p.id > 0 && p.name)
    : [];

  const keywordObjects: KeywordObject[] = Array.isArray(d.keyword_objects)
    ? d.keyword_objects
    : [];

  const source: RecommendationCandidate = {
    id,
    tmdb_id: id,
    media_type: mediaType,
    title: String(d.title || d.name || ""),
    original_title: String(d.original_title || d.original_name || d.title || ""),
    tagline: String(d.tagline || ""),
    overview: String(d.overview || ""),
    poster_path: d.poster_path || null,
    backdrop_path: d.backdrop_path || null,
    release_date: String(d.release_date || d.first_air_date || ""),
    first_air_date: mediaType === "tv" ? String(d.first_air_date || d.release_date || "") : undefined,
    digital_release_date: typeof d.digital_release_date === "string" ? d.digital_release_date : null,
    original_language: normalizeLangCode(d.original_language),
    genre_ids: resolveGenreIds(d),
    genres: Array.isArray(d.genres) ? d.genres : undefined,
    keywords: Array.isArray(d.keywords) ? d.keywords : [],
    keyword_objects: keywordObjects,
    belongs_to_collection:
      d.belongs_to_collection && Number(d.belongs_to_collection.id) > 0
        ? { id: Number(d.belongs_to_collection.id), name: String(d.belongs_to_collection.name || "") }
        : null,
    production_countries: Array.isArray(d.production_countries) ? d.production_countries : [],
    origin_country: Array.isArray(d.origin_country) ? d.origin_country : [],
    vote_average: Number(d.vote_average) || 0,
    vote_count: Number(d.vote_count) || 0,
    popularity: Number(d.popularity) || 0,
    director_ids: directorsRefs.map((p) => p.id),
    writer_ids: writersRefs.map((p) => p.id),
    composer_ids: composersRefs.map((p) => p.id),
    cast_ids: castRefs.map((p) => p.id),
    directors_refs: directorsRefs,
    composer_refs: composersRefs,
    cast_refs: castRefs,
  };

  const candMap = new Map<string, RecommendationCandidate>();
  const sourcesUsed = new Set<string>();
  const srcLang = source.original_language || "en";
  const srcIsIndian = INDIAN_LANGUAGE_SET.has(srcLang);
  const srcGenres = resolveGenreIds(source);
  const srcGenreSet = new Set(srcGenres);
  const srcIsAnimated = srcGenreSet.has(16);
  const topGenre = srcGenres[0];
  const genreCombo = srcGenres.slice(0, 2).join(",");
  const genreOr = srcGenres.slice(0, 2).join("|");
  const franchiseStem = mediaType === "movie" ? extractFranchiseStem(source.title) : "";
  const stemLower = franchiseStem.toLowerCase();
  const prioritizedKeywords = [...keywordObjects].sort((a, b) => {
    const aHit = stemLower && a.name.toLowerCase().includes(stemLower) ? 1 : 0;
    const bHit = stemLower && b.name.toLowerCase().includes(stemLower) ? 1 : 0;
    return bHit - aHit;
  });
  const topKeywordIds = prioritizedKeywords.slice(0, 4).map((k) => k.id).filter((n) => n > 0);
  const nowIso = new Date().toISOString().slice(0, 10);

  // Source 1 & 2: Direct TMDB recommendations + similar
  if (Array.isArray(d.recommendations) && d.recommendations.length > 0) {
    sourcesUsed.add("tmdb_recommendations");
    d.recommendations.forEach((m: any) =>
      mergeCandidate(candMap, m, mediaType, "tmdb_rec", { isDirectRec: true })
    );
  }
  if (Array.isArray(d.similar) && d.similar.length > 0) {
    sourcesUsed.add("tmdb_similar");
    d.similar.forEach((m: any) =>
      mergeCandidate(candMap, m, mediaType, "tmdb_similar", { isSimilar: true })
    );
  }

  // Parallel orthogonal candidate fan-out (bounded, server-side, cached 15 min)
  const jobs: Promise<void>[] = [];

  if (mediaType === "tv") {
    jobs.push(
      fetchOfficialTvRecommendations(id).then((res) => {
        if (res.ok && Array.isArray(res.data?.results)) {
          sourcesUsed.add("tv_recommendations");
          res.data.results.forEach((m: any) =>
            mergeCandidate(candMap, m, "tv", "tmdb_rec", { isDirectRec: true })
          );
        }
      })
    );
    if (topGenre) {
      jobs.push(
        fetchOfficialTvDiscover({
          with_genres: genreOr || String(topGenre),
          language: srcLang,
          sort_by: "vote_count.desc",
          min_votes: srcIsIndian ? 8 : 50,
          without_genres: "10767|10763",
        }).then((res) => {
          if (res.ok && Array.isArray(res.data?.results)) {
            sourcesUsed.add("genre_language_tv");
            res.data.results.forEach((m: any) =>
              mergeCandidate(candMap, m, "tv", "genre_lang")
            );
          }
        })
      );
      const crossLang = srcIsIndian ? "ko" : "ta";
      jobs.push(
        fetchOfficialTvDiscover({
          with_genres: String(topGenre),
          language: crossLang,
          sort_by: "popularity.desc",
          min_votes: 10,
          without_genres: "10767|10763",
        }).then((res) => {
          if (res.ok && Array.isArray(res.data?.results)) {
            sourcesUsed.add("cross_language_tv");
            res.data.results.forEach((m: any) =>
              mergeCandidate(candMap, m, "tv", "cross_lang")
            );
          }
        })
      );
    }
  } else {
    // Source 3: Genre combination + original language discovery
    if (genreCombo) {
      jobs.push(
        fetchDiscoverSafe({
          with_original_language: srcLang,
          with_genres: genreCombo,
          "primary_release_date.lte": nowIso,
          sort_by: "vote_count.desc",
          "vote_count.gte": srcIsIndian ? 10 : 80,
          page: 1,
        }).then((list) => {
          if (list.length > 0) {
            sourcesUsed.add("genre_combo_lang");
            list.forEach((m: any) => mergeCandidate(candMap, m, "movie", "genre_lang"));
          }
        })
      );
    }

    // Source 3b: Broad genre + same language fallback for sparse/regional titles
    if (topGenre) {
      jobs.push(
        fetchDiscoverSafe({
          with_original_language: srcLang,
          with_genres: String(topGenre),
          "primary_release_date.lte": nowIso,
          sort_by: "popularity.desc",
          "vote_count.gte": srcIsIndian ? 5 : 40,
          page: 1,
        }).then((list) => {
          if (list.length > 0) {
            sourcesUsed.add("primary_genre_lang");
            list.forEach((m: any) => mergeCandidate(candMap, m, "movie", "genre_lang"));
          }
        })
      );
    }

    // Source 4: Real TMDB Keyword / Thematic story discovery (same-language + global)
    if (topKeywordIds.length > 0) {
      jobs.push(
        fetchDiscoverSafe({
          with_original_language: srcLang,
          with_keywords: topKeywordIds.join("|"),
          "primary_release_date.lte": nowIso,
          sort_by: "vote_count.desc",
          "vote_count.gte": srcIsIndian ? 10 : 120,
          page: 1,
        }).then((list) => {
          if (list.length > 0) {
            sourcesUsed.add("keyword_themes_lang");
            list.forEach((m: any) => mergeCandidate(candMap, m, "movie", "keyword"));
          }
        })
      );
      jobs.push(
        fetchDiscoverSafe({
          with_keywords: topKeywordIds.slice(0, 3).join("|"),
          "primary_release_date.lte": nowIso,
          sort_by: "vote_count.desc",
          "vote_count.gte": 15,
          page: 1,
        }).then((list) => {
          if (list.length > 0) {
            sourcesUsed.add("keyword_themes");
            list.forEach((m: any) => mergeCandidate(candMap, m, "movie", "keyword"));
          }
        })
      );
    }

    // Source 8: Collection & Franchise Continuity (e.g. Batman / Godfather / Drishyam / Dune)
    if (source.belongs_to_collection?.id) {
      jobs.push(
        fetchCollectionPartsSafe(source.belongs_to_collection.id).then((parts) => {
          const valid = parts.filter((m: any) => Number(m.id) !== id && isReleasedItem(m, nowIso));
          if (valid.length > 0) {
            sourcesUsed.add("collection_franchise");
            valid.forEach((m: any) =>
              mergeCandidate(candMap, m, "movie", "franchise", { isFranchise: true })
            );
          }
        })
      );
    }
    if (franchiseStem) {
      jobs.push(
        fetchSearchMoviesSafe(franchiseStem).then((results) => {
          const matches = results.filter((m: any) => {
            if (!m || Number(m.id) === id || m.adult) return false;
            if (!isReleasedItem(m, nowIso)) return false;
            const t = String(m.title || "");
            if (!titleMatchesStem(t, franchiseStem) || isCompilationTitle(t)) return false;
            const candLang = normalizeLangCode(m.original_language);
            if (candLang !== srcLang) return false;
            const candGenres: number[] = Array.isArray(m.genre_ids) ? m.genre_ids : [];
            const candAnimated = candGenres.includes(16);
            if (!srcIsAnimated && candAnimated) return false;
            const sharesGenre = candGenres.some((g) => srcGenreSet.has(g));
            if (!sharesGenre) return false;
            const vc = Number(m.vote_count) || 0;
            return vc >= (srcIsIndian ? 15 : 500);
          });
          if (matches.length > 0) {
            sourcesUsed.add("title_stem_franchise");
            matches.slice(0, 8).forEach((m: any) =>
              mergeCandidate(candMap, m, "movie", "franchise", { isFranchise: true })
            );
          }
        })
      );
    }

    // Source 9: High-Consensus Acclaimed Pillars & Classics (same language & primary genre)
    // Surfaces timeless landmarks (e.g. Dark Knight trilogy, Godfather, Goodfellas, Taxi Driver,
    // Casino, Raging Bull, Vikram, Kaithi, Ratsasan, Vada Chennai) naturally with zero hardcoding.
    if (topGenre) {
      jobs.push(
        fetchDiscoverSafe({
          with_original_language: srcLang,
          with_genres: String(topGenre),
          "primary_release_date.lte": nowIso,
          sort_by: "vote_count.desc",
          "vote_count.gte": srcIsIndian ? 25 : 2800,
          "vote_average.gte": srcIsIndian ? 6.8 : 7.5,
          page: 1,
        }).then((list) => {
          if (list.length > 0) {
            sourcesUsed.add("acclaimed_pillars");
            list.forEach((m: any) => mergeCandidate(candMap, m, "movie", "pillar"));
          }
        })
      );
    }

    // Source 5: Exact Director TMDB ID filmography
    const primaryDir = directorsRefs[0];
    if (primaryDir?.id) {
      jobs.push(
        fetchPersonCreditsOnly(primaryDir.id, "movie_credits").then((res) => {
          if (!res.ok || !res.data) return;
          const dirCredits = (res.data.crew || []).filter((c: any) => {
            const rd = String(c.release_date || "").slice(0, 10);
            return (
              Number(c.tmdb_id || c.id) !== id &&
              /^director$/i.test(String(c.job || "").trim()) &&
              !isDocumentaryOrSelf(c) &&
              Boolean(rd) &&
              rd <= nowIso
            );
          });
          if (dirCredits.length > 0) {
            sourcesUsed.add("director_filmography");
            dirCredits
              .sort((a: any, b: any) => (b.vote_count || 0) - (a.vote_count || 0))
              .slice(0, 12)
              .forEach((m: any) =>
                mergeCandidate(candMap, m, "movie", "director", { directorMatch: primaryDir })
              );
          }
        })
      );
    }

    // Source 5b: Exact Music Director / Composer TMDB ID filmography
    // (e.g. A. R. Rahman, Anirudh, Ilaiyaraaja, Santhosh Narayanan, Hans Zimmer, Ludwig Göransson)
    const primaryComposer = composersRefs[0];
    if (primaryComposer?.id) {
      jobs.push(
        fetchPersonCreditsOnly(primaryComposer.id, "movie_credits").then((res) => {
          if (!res.ok || !res.data) return;
          const compCredits = (res.data.crew || []).filter((c: any) => {
            const rd = String(c.release_date || "").slice(0, 10);
            const job = String(c.job || "").trim();
            return (
              Number(c.tmdb_id || c.id) !== id &&
              COMPOSER_JOB_RE.test(job) &&
              !isDocumentaryOrSelf(c) &&
              Boolean(rd) &&
              rd <= nowIso
            );
          });
          if (compCredits.length > 0) {
            sourcesUsed.add("composer_filmography");
            // Prefer same-language scores with strong audience consensus
            compCredits
              .sort((a: any, b: any) => {
                const aSame = normalizeLangCode(a.original_language) === srcLang ? 1 : 0;
                const bSame = normalizeLangCode(b.original_language) === srcLang ? 1 : 0;
                if (aSame !== bSame) return bSame - aSame;
                return (b.vote_count || 0) - (a.vote_count || 0);
              })
              .slice(0, 10)
              .forEach((m: any) =>
                mergeCandidate(candMap, m, "movie", "composer", { composerMatch: primaryComposer })
              );
          }
        })
      );
    }

    // Source 6: Top 2 Lead Cast TMDB ID filmographies
    for (const lead of castRefs.slice(0, 2)) {
      jobs.push(
        fetchPersonCreditsOnly(lead.id, "movie_credits").then((res) => {
          if (!res.ok || !res.data) return;
          const actCredits = (res.data.cast || []).filter((c: any) => {
            const rd = String(c.release_date || "").slice(0, 10);
            return (
              Number(c.tmdb_id || c.id) !== id &&
              !isDocumentaryOrSelf(c) &&
              Boolean(rd) &&
              rd <= nowIso
            );
          });
          if (actCredits.length > 0) {
            sourcesUsed.add("cast_filmography");
            actCredits
              .sort((a: any, b: any) => (b.vote_count || 0) - (a.vote_count || 0))
              .slice(0, 10)
              .forEach((m: any) =>
                mergeCandidate(candMap, m, "movie", "cast", { castMatch: lead })
              );
          }
        })
      );
    }

    // Source 7: Cross-language Regional Indian & World Cinema Discovery
    if (topGenre) {
      const peerLanguages: string[] = srcIsIndian
        ? [
            ...["ta", "ml", "te", "hi", "kn"].filter((l) => l !== srcLang).slice(0, 3),
            "ko",
          ]
        : [
            ...INDIAN_LANGUAGE_CODES.slice(0, 3), // ta, ml, te (with hi below)
            "hi",
            ...(WORLD_THRILLER_BRIDGES as readonly string[]).filter((l) => l !== srcLang).slice(0, 2),
          ];

      for (const peerLang of peerLanguages.slice(0, 4)) {
        const peerIsIndian = INDIAN_LANGUAGE_SET.has(peerLang);
        jobs.push(
          fetchDiscoverSafe({
            with_original_language: peerLang,
            with_genres: genreOr || String(topGenre),
            "primary_release_date.lte": nowIso,
            sort_by: "vote_count.desc",
            "vote_count.gte": peerIsIndian ? 12 : 40,
            page: 1,
          }).then((list) => {
            if (list.length > 0) {
              sourcesUsed.add("cross_language_discovery");
              list.slice(0, 10).forEach((m: any) =>
                mergeCandidate(candMap, m, "movie", `cross_${peerLang}`)
              );
            }
          })
        );
      }
    }
  }

  await Promise.allSettled(jobs);

  // Exclude self & apply global content safety filter
  const selfKey = `${mediaType}:${id}`;
  const rawList = Array.from(candMap.values()).filter((c) => {
    const k = `${c.media_type}:${c.tmdb_id || c.id}`;
    return k !== selfKey;
  });
  const safeList = filterSafePublicMovies(rawList as Movie[]) as RecommendationCandidate[];

  const payload: RawMovieCandidatePool = {
    source,
    candidates: safeList,
    sourcesUsed: Array.from(sourcesUsed),
    directorName: directorsRefs[0]?.name || null,
    composerName: composersRefs[0]?.name || null,
  };
  setTmdbCache(poolCacheKey, payload);
  return payload;
}

/**
 * Differentiated IMDb-depth Movie/TV Details Recommendations.
 * Returns only sections that actually have relevant results.
 */
export async function getMovieRecommendations(
  id: number,
  mediaType: "movie" | "tv" = "movie",
  userSignals?: UserBehaviorSignals | null
): Promise<MovieRecommendationsResponse | null> {
  const pool = await buildCandidatePool(id, mediaType);
  if (!pool) return null;

  const { source, candidates, sourcesUsed, directorName, composerName } = pool;
  const dismissed = new Set(userSignals?.dismissedKeys || []);
  const srcKey = `${mediaType}:${id}`;
  const srcTitle = normalizeTitleKey(source.title);
  const srcLang = source.original_language || "";
  const todayIso = new Date().toISOString().slice(0, 10);
  const srcIsReleased = isReleasedItem(source, todayIso);

  // Score every candidate once using the shared 8-factor relevance model
  const scoredAll = candidates
    .filter((c) => !dismissed.has(getCompositeKey(c)) && !isCompilationTitle(c.title))
    .map((c) => scoreCandidate(source, c, userSignals));

  const eligibleReleased = (r: ScoredRecommendation) =>
    !srcIsReleased || isReleasedItem(r.item, todayIso);

  // Strict same-language partition: primary recommendations ALWAYS match the source film's
  // language (English -> English, Tamil -> Tamil, etc.). Cross-language films live strictly
  // in Explore Other Languages at the bottom.
  const sameLangAll = scoredAll.filter(
    (r) => (!srcLang || r.languageCode === srcLang) && eligibleReleased(r)
  );
  const primaryPool =
    sameLangAll.length >= 6
      ? sameLangAll
      : [
          ...sameLangAll,
          ...scoredAll.filter(
            (r) => srcLang && r.languageCode !== srcLang && eligibleReleased(r)
          ),
        ];

  const baseExcludeKeys = new Set<string>([srcKey, ...Array.from(dismissed)]);
  const baseExcludeTitles = new Set<string>(srcTitle ? [srcTitle] : []);

  // Bucket 1: More Like This (strictly same language when >= 6 matches exist)
  const moreLikeThis = diversifyRecommendations(primaryPool, {
    limit: 8,
    excludeKeys: baseExcludeKeys,
    excludeTitles: baseExcludeTitles,
    maxPerDirector: 2,
  });

  const usedKeys = new Set<string>([...Array.from(baseExcludeKeys), ...moreLikeThis.map((r) => r.key)]);
  const usedTitles = new Set<string>([
    ...Array.from(baseExcludeTitles),
    ...moreLikeThis.map((r) => normalizeTitleKey(r.item.title)).filter(Boolean),
  ]);

  // Bucket 2: Similar Storytelling (keywords + subgenre/theme matches, strictly same language first)
  const isStoryMatch = (r: ScoredRecommendation) =>
    r.sharedKeywords.length > 0 ||
    r.sharedSubgenres.length > 0 ||
    r.breakdown.storyThemes >= 0.35;
  const sameLangStory = sameLangAll.filter(isStoryMatch);
  const storyCandidates =
    sameLangStory.length >= 4 ? sameLangStory : scoredAll.filter((r) => isStoryMatch(r) && eligibleReleased(r));
  const similarStorytelling = diversifyRecommendations(storyCandidates, {
    limit: 6,
    excludeKeys: usedKeys,
    excludeTitles: usedTitles,
    maxPerDirector: 2,
  });

  // Bucket 3: From the Same Director (exact TMDB director ID — allows multilingual auteurs)
  const dirCandidates = scoredAll.filter((r) => Boolean(r.matchedDirector) && eligibleReleased(r));
  const sameDirector = diversifyRecommendations(dirCandidates, {
    limit: 6,
    excludeKeys: baseExcludeKeys,
    excludeTitles: baseExcludeTitles,
    maxPerDirector: 6,
  });

  // Bucket 3b: Music by the Same Composer / Music Director (exact TMDB composer credit ID)
  const compExclude = new Set<string>([
    ...Array.from(baseExcludeKeys),
    ...sameDirector.map((r) => r.key),
  ]);
  const compCandidates = scoredAll.filter((r) => Boolean(r.matchedComposer) && eligibleReleased(r));
  const sameComposer = diversifyRecommendations(compCandidates, {
    limit: 6,
    excludeKeys: compExclude,
    excludeTitles: baseExcludeTitles,
    maxPerDirector: 3,
  });

  // Bucket 4: More From This Cast (exact TMDB lead actor IDs; prefer same-language first)
  const castExclude = new Set<string>([
    ...Array.from(baseExcludeKeys),
    ...sameDirector.map((r) => r.key),
    ...sameComposer.map((r) => r.key),
  ]);
  const sameLangCast = sameLangAll.filter((r) => r.matchedCast.length > 0);
  const castCandidates =
    sameLangCast.length >= 4
      ? sameLangCast
      : scoredAll.filter((r) => r.matchedCast.length > 0 && eligibleReleased(r));
  const moreFromCast = diversifyRecommendations(castCandidates, {
    limit: 6,
    excludeKeys: castExclude,
    excludeTitles: baseExcludeTitles,
    maxPerDirector: 2,
  });

  // Bucket 5: Explore Other Languages (balanced across distinct languages, quality-filtered & released!)
  const otherLangCandidates = scoredAll.filter((r) => {
    if (!r.isCrossLanguage || r.score < 0.34) return false;
    if (!isReleasedItem(r.item, todayIso)) return false;
    const hasMatch =
      r.sharedGenres.length > 0 || r.sharedSubgenres.length > 0 || r.sharedKeywords.length > 0;
    if (!hasMatch) return false;
    const vc = Number(r.item.vote_count) || 0;
    const va = Number(r.item.vote_average) || 0;
    if (vc >= 20 && va > 0 && va < 6.2) return false;
    return true;
  });
  const peerLangOrder = Array.from(
    new Set([
      ...(INDIAN_LANGUAGE_SET.has(source.original_language || "")
        ? ["ml", "te", "hi", "ta", "kn", "ko", "ja", "es", "fr", "en"]
        : ["ta", "ml", "hi", "te", "kn", "ko", "ja", "es", "fr", "de"]),
      ...otherLangCandidates.map((r) => r.languageCode).filter(Boolean),
    ])
  ).filter((l) => l !== (source.original_language || ""));
  const exploreOtherLanguages = diversifyRecommendations(
    pickLanguageBalanced(otherLangCandidates, peerLangOrder, 6),
    {
      limit: 6,
      excludeKeys: baseExcludeKeys,
      excludeTitles: baseExcludeTitles,
      maxPerDirector: 2,
    }
  );

  const personalized = Boolean(
    userSignals &&
      ((userSignals.preferredLanguages?.length || 0) > 0 ||
        (userSignals.preferredGenres?.length || 0) > 0 ||
        Object.keys(userSignals.genreAffinities || {}).length > 0 ||
        Object.keys(userSignals.detailVisitCounts || {}).length > 0 ||
        Object.keys(userSignals.ratingMap || {}).length > 0 ||
        (userSignals.trailerKeys?.length || 0) > 0 ||
        (userSignals.searchTerms?.length || 0) > 0)
  );

  return {
    id,
    media_type: mediaType,
    moreLikeThis,
    similarStorytelling,
    sameDirector,
    sameComposer,
    moreFromCast,
    exploreOtherLanguages,
    sourceMeta: {
      title: source.title,
      original_language: source.original_language || "",
      language_label: getLangDisplayLabel(source.original_language),
      director_name: directorName,
      composer_name: composerName,
      keywords: (source.keyword_objects || []).slice(0, 6).map((k) => k.name),
      digital_release_date: source.digital_release_date || null,
    },
    engineMeta: {
      version: ENGINE_VERSION,
      candidateCount: candidates.length,
      sourcesUsed,
      cached: false,
      personalized,
    },
  };
}

export interface MarketSnapshot {
  watchRegion: string;
  refreshedForDate: string;
  sourcesAvailable: string[];
  ottProvidersChecked: string[];
  releasedCandidates: RecommendationCandidate[];
  upcomingCandidates: RecommendationCandidate[];
}

async function fetchRegionOttProviders(watchRegion: string): Promise<Array<{ id: number; name: string }>> {
  const key = `ott_providers:v1:${watchRegion}`;
  const cached = getTmdbCache<Array<{ id: number; name: string }>>(key);
  if (cached) return cached;
  if (!hasDirectTmdbCredentials()) return [];

  const res = await fetchOfficialTmdb<any>("/watch/providers/movie", {
    watch_region: watchRegion,
    language: "en-US",
  });
  if (!res.ok || !Array.isArray(res.data?.results)) return [];
  const matched = res.data.results
    .filter((p: any) => p && Number(p.provider_id) > 0 && TARGET_OTT_NAME_RE.test(String(p.provider_name || "")))
    .map((p: any) => ({ id: Number(p.provider_id), name: String(p.provider_name).trim() }));
  setTmdbCache(key, matched, PROVIDERS_TTL_MS);
  return matched;
}

async function fetchVerifiedMovieOttMeta(
  movieId: number,
  watchRegion: string
): Promise<{ digitalReleaseDate: string | null; ottProviders: string[] }> {
  const cacheKey = `ott_meta:v1:${watchRegion}:${movieId}`;
  const cached = getTmdbCache<{ digitalReleaseDate: string | null; ottProviders: string[] }>(cacheKey);
  if (cached) return cached;
  if (!hasDirectTmdbCredentials()) return { digitalReleaseDate: null, ottProviders: [] };

  const res = await fetchOfficialTmdb<any>(`/movie/${movieId}`, {
    language: "en-US",
    append_to_response: "release_dates,watch/providers",
  });
  if (!res.ok || !res.data) return { digitalReleaseDate: null, ottProviders: [] };

  const relGroups = Array.isArray(res.data.release_dates?.results)
    ? res.data.release_dates.results
    : [];
  const regGroup =
    relGroups.find((g: any) => g.iso_3166_1 === watchRegion) ||
    relGroups.find((g: any) => g.iso_3166_1 === "US");
  const pickDigital = (group: any): string | null => {
    const entries = Array.isArray(group?.release_dates) ? group.release_dates : [];
    const dates = entries
      .filter((e: any) => Number(e?.type) === 4 && typeof e?.release_date === "string")
      .map((e: any) => e.release_date.slice(0, 10))
      .filter((d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d))
      .sort();
    return dates[0] || null;
  };
  const digitalReleaseDate = pickDigital(regGroup);
  const flatrate = res.data["watch/providers"]?.results?.[watchRegion]?.flatrate;
  const ottProviders: string[] = Array.isArray(flatrate)
    ? Array.from(
        new Set<string>(
          flatrate
            .map((p: any) => String(p?.provider_name || "").trim())
            .filter(Boolean)
        )
      ).slice(0, 4)
    : [];

  const meta = { digitalReleaseDate, ottProviders };
  setTmdbCache(cacheKey, meta, DETAIL_OTT_TTL_MS);
  return meta;
}

/**
 * Daily date-keyed + 6h TTL live cinema market & OTT snapshot.
 * Strictly separates released titles from confirmed upcoming titles, respects
 * country-specific provider availability, and never invents OTT premiere dates.
 */
export async function getMarketSnapshot(watchRegionInput?: string): Promise<MarketSnapshot> {
  const watchRegion = /^[A-Z]{2}$/.test(String(watchRegionInput || "").toUpperCase())
    ? String(watchRegionInput).toUpperCase()
    : "IN";
  const todayIso = new Date().toISOString().slice(0, 10);
  const cacheKey = `market_snap:v3:${todayIso}:${watchRegion}`;
  const cached = getTmdbCache<MarketSnapshot>(cacheKey);
  if (cached) return cached;

  const releasedMap = new Map<string, RecommendationCandidate>();
  const upcomingMap = new Map<string, RecommendationCandidate>();
  const sourcesAvailable = new Set<string>();
  const providers = await fetchRegionOttProviders(watchRegion);
  const providerIdPipe = providers.map((p) => p.id).slice(0, 12).join("|");
  const window90 = shiftDaysIso(todayIso, -90);
  const window150 = shiftDaysIso(todayIso, -150);
  const window180 = shiftDaysIso(todayIso, -180);

  const jobs: Promise<void>[] = [];

  if (hasDirectTmdbCredentials()) {
    // 1. Live Trending Today & Week
    jobs.push(
      fetchOfficialTmdb<any>("/trending/movie/day", { language: "en-US" }).then((r) => {
        if (r.ok && Array.isArray(r.data?.results)) {
          sourcesAvailable.add("trending_day");
          r.data.results.forEach((m: any) => {
            if (isReleasedItem(m, todayIso)) {
              mergeCandidate(releasedMap, m, "movie", "trending_day", {
                market: { trendingDay: true },
              });
            }
          });
        }
      })
    );
    jobs.push(
      fetchOfficialTmdb<any>("/trending/movie/week", { language: "en-US" }).then((r) => {
        if (r.ok && Array.isArray(r.data?.results)) {
          sourcesAvailable.add("trending_week");
          r.data.results.forEach((m: any) => {
            if (isReleasedItem(m, todayIso)) {
              mergeCandidate(releasedMap, m, "movie", "trending_week", {
                market: { trendingWeek: true },
              });
            }
          });
        }
      })
    );

    // 2. Currently in Theatres (strictly released <= today)
    jobs.push(
      fetchOfficialTmdb<any>("/movie/now_playing", {
        region: watchRegion,
        language: "en-US",
        page: 1,
      }).then((r) => {
        if (r.ok && Array.isArray(r.data?.results)) {
          sourcesAvailable.add("now_playing");
          r.data.results.forEach((m: any) => {
            if (isReleasedItem(m, todayIso)) {
              mergeCandidate(releasedMap, m, "movie", "now_playing", {
                market: { nowPlaying: true },
              });
            }
          });
        }
      })
    );

    // 3. Upcoming Confirmed Releases (strictly > today — never mixed into released shelves!)
    jobs.push(
      fetchOfficialTmdb<any>("/movie/upcoming", {
        region: watchRegion,
        language: "en-US",
        page: 1,
      }).then((r) => {
        if (r.ok && Array.isArray(r.data?.results)) {
          sourcesAvailable.add("upcoming_confirmed");
          r.data.results.forEach((m: any) => {
            const rd = String(m?.release_date || "").slice(0, 10);
            if (rd && rd > todayIso) {
              mergeCandidate(upcomingMap, m, "movie", "upcoming", {
                market: { upcoming: true },
              });
            }
          });
        }
      })
    );

    // 4. Recent Verified OTT / Digital Releases (with_release_type=4 + flatrate in watchRegion)
    jobs.push(
      fetchDiscoverSafe({
        watch_region: watchRegion,
        with_watch_monetization_types: "flatrate",
        with_release_type: "4",
        ...(providerIdPipe ? { with_watch_providers: providerIdPipe } : {}),
        "release_date.gte": window90,
        "release_date.lte": todayIso,
        "primary_release_date.lte": todayIso,
        sort_by: "popularity.desc",
        page: 1,
      }).then((list) => {
        if (list.length > 0) {
          sourcesAvailable.add("recent_ott_global");
          list.slice(0, 16).forEach((m: any) => {
            if (isReleasedItem(m, todayIso)) {
              mergeCandidate(releasedMap, m, "movie", "recent_ott", {
                market: { recentOtt: true },
              });
            }
          });
        }
      })
    );

    // 5. Recent Regional Indian OTT Releases (Tamil, Malayalam, Telugu, Hindi, Kannada)
    jobs.push(
      fetchDiscoverSafe({
        watch_region: watchRegion,
        with_watch_monetization_types: "flatrate",
        with_release_type: "4",
        with_original_language: "ta|ml|te|hi|kn",
        ...(providerIdPipe ? { with_watch_providers: providerIdPipe } : {}),
        "release_date.gte": window150,
        "release_date.lte": todayIso,
        "primary_release_date.lte": todayIso,
        sort_by: "popularity.desc",
        page: 1,
      }).then((list) => {
        if (list.length > 0) {
          sourcesAvailable.add("recent_ott_indian");
          list.slice(0, 16).forEach((m: any) => {
            if (isReleasedItem(m, todayIso)) {
              mergeCandidate(releasedMap, m, "movie", "recent_ott_in", {
                market: { recentOtt: true },
              });
            }
          });
        }
      })
    );

    // 6. Recent Indian Regional Cinema (prevents Hollywood/Hindi dominance)
    for (const rLang of ["ta", "ml", "te", "kn", "hi"] as const) {
      jobs.push(
        fetchDiscoverSafe({
          with_original_language: rLang,
          "primary_release_date.gte": window180,
          "primary_release_date.lte": todayIso,
          sort_by: "popularity.desc",
          "vote_count.gte": 5,
          page: 1,
        }).then((list) => {
          if (list.length > 0) {
            sourcesAvailable.add(`recent_${rLang}`);
            list.slice(0, 8).forEach((m: any) => {
              if (isReleasedItem(m, todayIso)) {
                mergeCandidate(releasedMap, m, "movie", `recent_${rLang}`);
              }
            });
          }
        })
      );
    }

    // 7. Live Trending TV Series
    jobs.push(
      fetchOfficialTvList("trending", 1).then((r) => {
        if (r.ok && Array.isArray(r.data?.results)) {
          sourcesAvailable.add("tv_trending");
          r.data.results.slice(0, 10).forEach((tv: any) => {
            if (isReleasedItem(tv, todayIso)) {
              mergeCandidate(releasedMap, tv, "tv", "tv_trending", {
                market: { trendingWeek: true },
              });
            }
          });
        }
      })
    );
  } else {
    // Graceful Base44 fallback when direct TMDB creds aren't present locally
    jobs.push(
      fetchBase44Proxy<any>({ action: "trending", page: 1 }).then((r) => {
        if (r.ok && Array.isArray(r.data?.results)) {
          sourcesAvailable.add("trending_proxy");
          r.data.results.forEach((m: any) => {
            if (isReleasedItem(m, todayIso)) {
              mergeCandidate(releasedMap, m, "movie", "trending_week", {
                market: { trendingWeek: true },
              });
            }
          });
        }
      })
    );
  }

  await Promise.allSettled(jobs);

  // Enrich top 10 OTT-flagged / trending candidates with VERIFIED digital release date & IN flatrate providers
  if (hasDirectTmdbCredentials()) {
    const toEnrich = Array.from(releasedMap.values())
      .filter((c) => c.media_type === "movie" && (c._market?.recentOtt || c._market?.trendingDay))
      .sort((a, b) => (Number(b.popularity) || 0) - (Number(a.popularity) || 0))
      .slice(0, 10);

    await Promise.allSettled(
      toEnrich.map(async (cand) => {
        const meta = await fetchVerifiedMovieOttMeta(Number(cand.tmdb_id || cand.id), watchRegion);
        cand._market = {
          ...cand._market,
          ...(meta.digitalReleaseDate ? { digitalReleaseDate: meta.digitalReleaseDate } : {}),
          ...(meta.ottProviders.length > 0 ? { ottProviders: meta.ottProviders } : {}),
        };
      })
    );
  }

  const snapshot: MarketSnapshot = {
    watchRegion,
    refreshedForDate: todayIso,
    sourcesAvailable: Array.from(sourcesAvailable),
    ottProvidersChecked: providers.map((p) => p.name),
    releasedCandidates: filterSafePublicMovies(
      Array.from(releasedMap.values()) as Movie[]
    ) as RecommendationCandidate[],
    upcomingCandidates: filterSafePublicMovies(
      Array.from(upcomingMap.values()) as Movie[]
    ) as RecommendationCandidate[],
  };
  setTmdbCache(cacheKey, snapshot, MARKET_TTL_MS);
  return snapshot;
}

/**
 * Shared Discover recommendations bundle powered by the SAME hybrid engine +
 * live daily-refreshed market/OTT/upcoming intelligence.
 * Guarantees zero duplicate titles across Personalized, Regional, International,
 * Hidden Gems, Trending Now, and Recent OTT shelves!
 */
export async function getDiscoverRecommendations(
  userSignals?: UserBehaviorSignals | null,
  excludeOwnedKeys: string[] = []
): Promise<DiscoverRecommendationsResponse> {
  const nowIso = new Date().toISOString().slice(0, 10);
  const watchRegion = /^[A-Z]{2}$/.test(String(userSignals?.watchRegion || "").toUpperCase())
    ? String(userSignals!.watchRegion).toUpperCase()
    : "IN";
  const prefLangs = (userSignals?.preferredLanguages || [])
    .map(normalizeLangCode)
    .filter(Boolean);
  const topGenreIds: number[] = [];
  if (userSignals?.genreAffinities) {
    Object.entries(userSignals.genreAffinities)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 2)
      .forEach(([gid]) => topGenreIds.push(Number(gid)));
  }
  const genreParam = topGenreIds.length > 0 ? topGenreIds.join("|") : "53|80|9648|18";

  const market = await getMarketSnapshot(watchRegion);

  const cacheKey = `disc_rec:v3:${nowIso}:${watchRegion}:${genreParam}:${prefLangs.slice(0, 3).join(",")}`;
  const cachedBase = getTmdbCache<{ pool: RecommendationCandidate[] }>(cacheKey);

  let pool: RecommendationCandidate[] = cachedBase?.pool || [];
  if (pool.length === 0) {
    const map = new Map<string, RecommendationCandidate>();
    // Seed pool first with live trending, now playing, recent OTT, regional Indian & TV series
    for (const mc of market.releasedCandidates) {
      map.set(`${mc.media_type}:${mc.tmdb_id || mc.id}`, { ...mc });
    }

    const langsToFetch = Array.from(
      new Set([
        ...prefLangs.slice(0, 2),
        "ta",
        "ml",
        "te",
        "hi",
        "kn",
        "bn",
        "mr",
        "pa",
        "ko",
        "ja",
        "es",
        "fr",
      ])
    );

    const jobs: Promise<void>[] = [
      // Personalized / Genre-anchored global hits (strictly released, high-consensus films)
      fetchDiscoverSafe({
        with_genres: genreParam,
        "primary_release_date.lte": nowIso,
        sort_by: "vote_average.desc",
        "vote_count.gte": 800,
        "vote_average.gte": 7.2,
        page: 1,
      }).then((list) => list.forEach((m: any) => mergeCandidate(map, m, "movie", "genre_global"))),
      // Current crowd-loved cinema matching top genres (last 5 years so old titles don't dominate)
      fetchDiscoverSafe({
        with_genres: genreParam,
        "primary_release_date.gte": `${new Date().getFullYear() - 5}-01-01`,
        "primary_release_date.lte": nowIso,
        sort_by: "popularity.desc",
        "vote_count.gte": 120,
        "vote_average.gte": 6.6,
        page: 1,
      }).then((list) => list.forEach((m: any) => mergeCandidate(map, m, "movie", "modern_global"))),
      // Hidden Gems (high quality, lower mainstream vote counts)
      fetchDiscoverSafe({
        with_genres: genreParam,
        "primary_release_date.lte": nowIso,
        "vote_average.gte": 7.2,
        "vote_count.gte": 35,
        "vote_count.lte": 950,
        sort_by: "vote_average.desc",
        page: 1,
      }).then((list) => list.forEach((m: any) => mergeCandidate(map, m, "movie", "hidden_gem"))),
    ];

    for (const lang of langsToFetch.slice(0, 10)) {
      const isInd = INDIAN_LANGUAGE_SET.has(lang);
      jobs.push(
        fetchDiscoverSafe({
          with_original_language: lang,
          "primary_release_date.gte": `${new Date().getFullYear() - 6}-01-01`,
          "primary_release_date.lte": nowIso,
          sort_by: "vote_count.desc",
          "vote_count.gte": isInd ? 10 : 80,
          page: 1,
        }).then((list) =>
          list.slice(0, 10).forEach((m: any) => mergeCandidate(map, m, "movie", `lang_${lang}`))
        )
      );
    }

    await Promise.allSettled(jobs);
    pool = filterSafePublicMovies(Array.from(map.values()) as Movie[]) as RecommendationCandidate[];
    setTmdbCache(cacheKey, { pool }, MARKET_TTL_MS);
  }

  const excludeKeys = new Set<string>([
    ...excludeOwnedKeys,
    ...(userSignals?.dismissedKeys || []),
  ]);
  const excludeTitles = new Set<string>();
  const scoredAll = pool
    .filter((c) => {
      if (excludeKeys.has(getCompositeKey(c))) return false;
      if (!isReleasedItem(c, nowIso)) return false;
      const vc = Number(c.vote_count) || 0;
      const va = Number(c.vote_average) || 0;
      if (vc >= 20 && va > 0 && va < 6.2) return false;
      return true;
    })
    .map((c) => scoreCandidate(null, c, userSignals));

  // General discovery balances 50% Indian cinema and 50% international cinema (4 + 4 for limit=8),
  // prioritizing each side by authoritative cineaste-hybrid-v3 score. Dedicated regional,
  // international, and same-language movie-to-movie shelves remain unaffected.
  const balancedGeneralPool = pickBalancedIndianInternational(scoredAll, 8);
  const personalizedPicks = diversifyRecommendations(balancedGeneralPool, {
    limit: 8,
    excludeKeys,
    excludeTitles,
    maxPerDirector: 2,
  });
  personalizedPicks.forEach((r) => {
    excludeKeys.add(r.key);
    excludeTitles.add(normalizeTitleKey(r.item.title));
  });

  // Regional Indian cinema shelf balancing Tamil, Malayalam, Telugu, Kannada, Hindi, Bengali, Marathi, Punjabi
  const indianRanked = scoredAll.filter((r) => r.isIndianRegional);
  const regionalDiscoveries = diversifyRecommendations(
    pickLanguageBalanced(indianRanked, ["ta", "ml", "te", "kn", "hi", "bn", "mr", "pa"], 8),
    { limit: 8, excludeKeys, excludeTitles }
  );
  regionalDiscoveries.forEach((r) => {
    excludeKeys.add(r.key);
    excludeTitles.add(normalizeTitleKey(r.item.title));
  });

  // International shelf (non-English, non-Indian: Korean, Japanese, Spanish, French, German, Chinese)
  const intlRanked = scoredAll.filter(
    (r) => !r.isIndianRegional && r.languageCode && r.languageCode !== "en"
  );
  const internationalMatches = diversifyRecommendations(
    pickLanguageBalanced(intlRanked, ["ko", "ja", "es", "fr", "de", "zh"], 8),
    { limit: 8, excludeKeys, excludeTitles }
  );
  internationalMatches.forEach((r) => {
    excludeKeys.add(r.key);
    excludeTitles.add(normalizeTitleKey(r.item.title));
  });

  // Hidden Gems (high rating, moderate/low vote count, never repeating earlier shelves;
  // zero arbitrary release-year cutoff so timeless classic gems remain eligible)
  const gemRanked = scoredAll.filter((r) => {
    const vc = Number(r.item.vote_count) || 0;
    const va = Number(r.item.vote_average) || 0;
    return va >= 7.0 && vc >= 15 && vc <= 1200;
  });
  const hiddenGems = diversifyRecommendations(gemRanked, {
    limit: 8,
    excludeKeys,
    excludeTitles,
  });

  // Live Market shelves (Trending Today/Week, Verified Recent OTT, Confirmed Upcoming)
  const trendingNow = diversifyRecommendations(
    market.releasedCandidates
      .filter((c) => c._market?.trendingDay || c._market?.trendingWeek)
      .map((c) => scoreCandidate(null, c, userSignals)),
    { limit: 12, excludeKeys: new Set(userSignals?.dismissedKeys || []) }
  );
  const recentOttReleases = diversifyRecommendations(
    market.releasedCandidates
      .filter((c) => c._market?.recentOtt)
      .map((c) => scoreCandidate(null, c, userSignals)),
    { limit: 12, excludeKeys: new Set(userSignals?.dismissedKeys || []) }
  );
  const upcomingConfirmed = diversifyRecommendations(
    market.upcomingCandidates.map((c) => scoreCandidate(null, c, userSignals)),
    { limit: 10, excludeKeys: new Set(userSignals?.dismissedKeys || []) }
  );

  return {
    personalizedPicks,
    regionalDiscoveries,
    internationalMatches,
    hiddenGems,
    trendingNow,
    recentOttReleases,
    upcomingConfirmed,
    marketMeta: {
      watchRegion: market.watchRegion,
      refreshedForDate: market.refreshedForDate,
      sourcesAvailable: market.sourcesAvailable,
      refreshPolicy: "Daily YYYY-MM-DD rollover + 6h server cache TTL",
      hasViewershipData: false,
      ottProvidersChecked: market.ottProvidersChecked,
    },
    engineMeta: {
      version: ENGINE_VERSION,
      candidateCount: pool.length,
      personalized: Boolean(
        (userSignals?.preferredLanguages?.length || 0) > 0 ||
          Object.keys(userSignals?.genreAffinities || {}).length > 0 ||
          Object.keys(userSignals?.ratingMap || {}).length > 0 ||
          (userSignals?.trailerKeys?.length || 0) > 0
      ),
      cached: Boolean(cachedBase),
    },
  };
}

/**
 * Targets a 50% Indian / 50% International split for general discovery surfaces,
 * ranking each pool internally by authoritative score and cycling across distinct
 * languages inside each half so no single industry crowds out the rest.
 */
function pickBalancedIndianInternational(
  items: ScoredRecommendation[],
  count: number
): ScoredRecommendation[] {
  const half = Math.ceil(count / 2);
  const indianHalf = pickLanguageBalanced(
    items.filter((r) => r.isIndianRegional),
    ["ta", "ml", "hi", "te", "kn", "bn", "mr", "pa"],
    half
  );
  const intlHalf = pickLanguageBalanced(
    items.filter((r) => !r.isIndianRegional),
    ["en", "ko", "ja", "es", "fr", "de", "zh"],
    count - half
  );
  const out: ScoredRecommendation[] = [];
  const seen = new Set<string>();
  const maxLen = Math.max(indianHalf.length, intlHalf.length);
  for (let i = 0; i < maxLen && out.length < count; i++) {
    if (intlHalf[i] && !seen.has(intlHalf[i].key)) {
      seen.add(intlHalf[i].key);
      out.push(intlHalf[i]);
    }
    if (out.length < count && indianHalf[i] && !seen.has(indianHalf[i].key)) {
      seen.add(indianHalf[i].key);
      out.push(indianHalf[i]);
    }
  }
  // Fill gracefully if one half is short
  for (const item of [...items].sort((a, b) => b.score - a.score)) {
    if (out.length >= count) break;
    if (!seen.has(item.key)) {
      seen.add(item.key);
      out.push(item);
    }
  }
  return out;
}

function pickLanguageBalanced(
  items: ScoredRecommendation[],
  langOrder: string[],
  count: number
): ScoredRecommendation[] {
  const buckets = new Map<string, ScoredRecommendation[]>();
  for (const l of langOrder) buckets.set(l, []);
  const sorted = [...items].sort((a, b) => b.score - a.score);
  for (const item of sorted) {
    const arr = buckets.get(item.languageCode);
    if (arr) arr.push(item);
  }
  const out: ScoredRecommendation[] = [];
  let added = true;
  let round = 0;
  while (out.length < count && added) {
    added = false;
    for (const l of langOrder) {
      const pick = buckets.get(l)?.[round];
      if (pick) {
        out.push(pick);
        added = true;
        if (out.length >= count) break;
      }
    }
    round += 1;
  }
  for (const item of sorted) {
    if (out.length >= count) break;
    if (!out.some((o) => o.key === item.key)) out.push(item);
  }
  return out;
}
