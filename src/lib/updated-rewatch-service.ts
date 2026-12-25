"use client";

import { tmdbFetch } from "@/lib/tmdb-service";
import { filterSafePublicMovies } from "@/lib/content-safety";
import { getCompositeKey, isTvSeries } from "@/lib/media-identity";
import { isUnwatchedStatus, isWatchedStatus } from "@/lib/status-utils";
import { getMovieLanguageLabel } from "@/lib/library-metadata";
import { TMDB_GENRES } from "@/lib/constants/tmdb-genres";
import type { ScoredRecommendation } from "@/lib/recommendation-engine";
import type {
  DiscoverRecommendationsResponse,
  MovieRecommendationsResponse,
} from "@/lib/recommendation-server";
import type { UserTasteProfile } from "@/lib/taste-engine";
import type { Movie } from "@/types";

const GENRE_ID_TO_NAME = new Map<number, string>(TMDB_GENRES.map((g) => [g.id, g.name]));

const GENRE_GENE_LABEL: Record<number, string> = {
  878: "Atmospheric Sci-Fi",
  53: "Slow-Burn Tension",
  9648: "Forensic Mystery",
  80: "Crime & Noir",
  18: "Human Drama",
  35: "Satire & Wit",
  28: "Kinetic Action",
  27: "Psychological Dread",
  10749: "Intimate Romance",
  12: "Grand Adventure",
  14: "Mythic Fantasy",
  16: "Craft Animation",
  36: "Historical Sweep",
  10765: "Speculative Worlds",
  10759: "Action & Stakes",
};

const INDIAN_LANG_SET = new Set<string>(["ta", "ml", "te", "kn", "hi", "bn", "mr", "pa", "gu", "ur"]);

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function getYear(m: Movie): number {
  const raw = String(m.release_date || m.first_air_date || "");
  const match = raw.match(/\b(19|20)\d{2}\b/);
  return match ? Number(match[0]) : 0;
}

function dedupeReleased(list: Movie[], limit = 16, requireReleased = true): Movie[] {
  const now = todayIso();
  const safe = filterSafePublicMovies(list || []);
  const seen = new Set<string>();
  const out: Movie[] = [];
  for (const m of safe) {
    const id = Number(m.tmdb_id || m.id);
    if (!id || !m.poster_path) continue;
    const ck = getCompositeKey(m);
    if (seen.has(ck)) continue;
    const rd = String(m.release_date || m.first_air_date || "").slice(0, 10);
    if (requireReleased && rd && rd > now) continue;
    seen.add(ck);
    out.push(m);
    if (out.length >= limit) break;
  }
  return out;
}

export interface UpdatedAndRewatchPools {
  updatedMovies: Movie[];
  updatedSeries: Movie[];
  rewatchMovies: Movie[];
  rewatchSeries: Movie[];
}

/**
 * Fetches live updated movies, new TV series, and crowd-loved rewatchables via
 * /api/tmdb (zero hardcoded stale lists, zero exposed API keys).
 */
export async function fetchUpdatedAndRewatchPools(): Promise<UpdatedAndRewatchPools> {
  const now = todayIso();
  const twoYearsAgo = `${new Date().getFullYear() - 1}-01-01`;

  const [newMovPop, newMovTrend, newTvPop, newTvTrend, rewatchMovVotes, rewatchMovModern, rewatchTvVotes, rewatchTvTop] =
    await Promise.allSettled([
      tmdbFetch({
        action: "discover",
        sort_by: "popularity.desc",
        "primary_release_date.gte": twoYearsAgo,
        "primary_release_date.lte": now,
        min_votes: 120,
        page: 1,
      }),
      tmdbFetch({ action: "trending", window: "week", page: 1 }),
      tmdbFetch({
        action: "tv_discover",
        sort_by: "popularity.desc",
        first_air_date_gte: twoYearsAgo,
        min_votes: 45,
        without_genres: "10767|10763",
        page: 1,
      }),
      tmdbFetch({ action: "tv_trending", time_window: "week", page: 1 }),
      tmdbFetch({
        action: "discover",
        sort_by: "vote_count.desc",
        min_votes: 4500,
        page: 1,
      }),
      tmdbFetch({
        action: "discover",
        sort_by: "vote_average.desc",
        "primary_release_date.gte": "2018-01-01",
        min_votes: 2500,
        page: 1,
      }),
      tmdbFetch({
        action: "tv_discover",
        sort_by: "vote_count.desc",
        min_votes: 1200,
        without_genres: "10767|10763",
        page: 1,
      }),
      tmdbFetch({
        action: "tv_top_rated",
        page: 1,
      }),
    ]);

  const rawNewMov = [
    ...(newMovPop.status === "fulfilled" ? newMovPop.value.results || [] : []),
    ...(newMovTrend.status === "fulfilled" ? newMovTrend.value.results || [] : []),
  ].filter((m) => !isTvSeries(m) && getYear(m) >= new Date().getFullYear() - 1);

  const rawNewTv = [
    ...(newTvPop.status === "fulfilled" ? newTvPop.value.results || [] : []),
    ...(newTvTrend.status === "fulfilled" ? newTvTrend.value.results || [] : []),
  ].map((t) => ({ ...t, media_type: "tv" as const }));

  const modernVotes =
    rewatchMovModern.status === "fulfilled" ? rewatchMovModern.value.results || [] : [];
  const classicVotes =
    rewatchMovVotes.status === "fulfilled" ? rewatchMovVotes.value.results || [] : [];

  const blendedRewatchMov: Movie[] = [];
  const maxMov = Math.max(modernVotes.length, classicVotes.length);
  for (let i = 0; i < maxMov; i++) {
    if (modernVotes[i]) blendedRewatchMov.push(modernVotes[i]);
    if (classicVotes[i]) blendedRewatchMov.push(classicVotes[i]);
  }

  const rawRewatchTv = [
    ...(rewatchTvVotes.status === "fulfilled" ? rewatchTvVotes.value.results || [] : []),
    ...(rewatchTvTop.status === "fulfilled" ? rewatchTvTop.value.results || [] : []),
  ].map((t) => ({ ...t, media_type: "tv" as const }));

  return {
    updatedMovies: dedupeReleased(
      rawNewMov.length >= 6
        ? rawNewMov
        : newMovTrend.status === "fulfilled"
          ? newMovTrend.value.results || []
          : [],
      16,
      true
    ),
    updatedSeries: dedupeReleased(rawNewTv, 16, true),
    rewatchMovies: dedupeReleased(blendedRewatchMov, 16, true),
    rewatchSeries: dedupeReleased(rawRewatchTv, 16, true),
  };
}

export type LoomSeedSource = "watched" | "watchlist" | "library" | "public";

export interface LoomSeed {
  key: string;
  item: Movie;
  source: LoomSeedSource;
  genres: string[];
}

export interface LoomGene {
  id: string;
  genreId: number;
  label: string;
  seedKeys: string[];
  seedTitles: string[];
  seedCount: number;
  recKeys: string[];
  recCount: number;
}

export interface LoomRecommendation {
  key: string;
  item: Movie;
  primarySeedKey: string;
  primaryGeneId: string;
  geneIds: string[];
  sharedGenes: string[];
  seedKeys: string[];
  seedTitles: string[];
  reason: string;
  isFresh: boolean;
  isCrossLanguage: boolean;
  languageCode: string;
  marketBadges?: string[];
  ottProviders?: string[];
  digitalReleaseDate?: string | null;
  matchedDirector?: string | null;
  matchedComposer?: string | null;
}

export interface TasteLoomData {
  seedMode: "watched" | "watchlist" | "mixed" | "public";
  seeds: LoomSeed[];
  genes: LoomGene[];
  recs: LoomRecommendation[];
  dominantLanguage: string;
  crossLanguageLabel: string | null;
  engineVersion: string;
}

function normalizeTitleKey(title?: string | null): string {
  return String(title || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "")
    .trim();
}

function slugifyGene(label: string): string {
  return `gene-${label.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}`;
}

function resolveGenreIds(m: Movie): number[] {
  const ids = new Set<number>();
  if (Array.isArray(m.genre_ids)) {
    for (const g of m.genre_ids) {
      if (typeof g === "number" && GENRE_ID_TO_NAME.has(g)) ids.add(g);
    }
  }
  if (Array.isArray(m.genres)) {
    for (const g of m.genres) {
      if (typeof g === "object" && g?.id && GENRE_ID_TO_NAME.has(g.id)) ids.add(g.id);
    }
  }
  return Array.from(ids);
}

function resolveGenreNames(m: Movie): string[] {
  return resolveGenreIds(m)
    .map((id) => GENRE_GENE_LABEL[id] || GENRE_ID_TO_NAME.get(id) || "")
    .filter(Boolean);
}

function getLangCode(m: Movie): string {
  return String(m.original_language || "").toLowerCase().trim();
}

function ratingOf(m: Movie): number {
  const r = Number((m as any).user_rating ?? (m as any).rating ?? 0);
  return Number.isFinite(r) ? r : 0;
}

/**
 * Derives the Resonance Gene label directly from the authoritative
 * `cineaste-hybrid-v3` recommendation's REAL matching metadata so the gene pill
 * NEVER contradicts the displayed reason string!
 */
function deriveGeneFromRec(rec: ScoredRecommendation): { label: string; genreId: number } {
  if (rec.signalTags?.includes("Franchise")) {
    return { label: "Same Universe", genreId: 0 };
  }
  if (rec.matchedDirector) {
    return { label: "Director Match", genreId: 0 };
  }
  if (rec.matchedComposer) {
    return { label: "Music & Score", genreId: 0 };
  }
  if (Array.isArray(rec.sharedSubgenres) && rec.sharedSubgenres.length > 0) {
    return { label: rec.sharedSubgenres[0], genreId: 0 };
  }
  if (Array.isArray(rec.sharedKeywords) && rec.sharedKeywords.length > 0) {
    const kw = rec.sharedKeywords[0]
      .replace(/\b\w/g, (c) => c.toUpperCase())
      .slice(0, 22);
    if (kw.length >= 4) return { label: kw, genreId: 0 };
  }
  if (Array.isArray(rec.sharedGenres) && rec.sharedGenres.length > 0) {
    const gName = rec.sharedGenres[0];
    for (const [id, name] of GENRE_ID_TO_NAME.entries()) {
      if (name.toLowerCase() === gName.toLowerCase()) {
        return { label: GENRE_GENE_LABEL[id] || name, genreId: id };
      }
    }
    return { label: gName, genreId: 0 };
  }
  if (Array.isArray(rec.marketBadges) && rec.marketBadges.length > 0) {
    const badge = rec.marketBadges[0];
    if (/streaming|digital/i.test(badge)) return { label: "New on OTT", genreId: 0 };
    if (/trending/i.test(badge)) return { label: "Trending Now", genreId: 0 };
    if (/theatres/i.test(badge)) return { label: "In Theatres", genreId: 0 };
  }
  const firstGid = resolveGenreIds(rec.item)[0];
  if (firstGid) {
    return {
      label: GENRE_GENE_LABEL[firstGid] || GENRE_ID_TO_NAME.get(firstGid) || "Cinema",
      genreId: firstGid,
    };
  }
  return { label: "Editorial Match", genreId: 0 };
}

function buildUserSignalsPayload(
  libraryMovies: Movie[],
  extra?: LoomUserSignalsInput
) {
  const watchedKeys: string[] = [];
  const watchlistKeys: string[] = [];
  const favoriteKeys: string[] = [];
  const ratingMap: Record<string, number> = {};
  const genreAffinities: Record<number, number> = {};
  const languageAffinities: Record<string, number> = {};

  for (const m of libraryMovies) {
    const ck = getCompositeKey(m);
    const r = ratingOf(m);
    if (r > 0 && r <= 10) ratingMap[ck] = r;
    if (m.is_favorite) favoriteKeys.push(ck);
    if (isWatchedStatus(m.status)) watchedKeys.push(ck);
    else if (isUnwatchedStatus(m.status)) watchlistKeys.push(ck);

    // Sentiment-aware weights: never treat low explicit rating as positive interest
    const w = m.is_favorite
      ? 3.0
      : r >= 8.0
        ? 2.8
        : r > 0 && r < 5.5
          ? -1.2
          : isWatchedStatus(m.status)
            ? 1.0
            : 0.65;
    for (const gid of resolveGenreIds(m)) {
      genreAffinities[gid] = (genreAffinities[gid] || 0) + w;
    }
    const lc = getLangCode(m);
    if (lc) languageAffinities[lc] = (languageAffinities[lc] || 0) + w;
  }

  return {
    preferredLanguages: extra?.preferredLanguages || [],
    preferredGenres: extra?.preferredGenres || [],
    watchedKeys: watchedKeys.slice(0, 120),
    watchlistKeys: watchlistKeys.slice(0, 120),
    favoriteKeys: favoriteKeys.slice(0, 80),
    ratingMap,
    genreAffinities,
    languageAffinities,
    dismissedKeys: extra?.dismissedKeys || [],
    detailVisitCounts: extra?.detailVisitCounts || {},
    trailerKeys: extra?.trailerKeys || [],
    searchTerms: extra?.searchTerms || [],
    watchRegion: extra?.watchRegion || "IN",
  };
}

export interface LoomUserSignalsInput {
  preferredLanguages?: string[];
  preferredGenres?: string[];
  dismissedKeys?: string[];
  detailVisitCounts?: Record<string, number>;
  trailerKeys?: string[];
  searchTerms?: string[];
  watchRegion?: string;
}

/**
 * Interleaves up to ~12 genuinely ranked, deduplicated candidates per seed
 * directly from `cineaste-hybrid-v3` (zero competing client scorer, zero 1995 cutoff):
 * - Preserves authoritative server ordering while ensuring Refresh Picks cycles
 *   through moreLikeThis, similarStorytelling, sameDirector, sameComposer,
 *   trending/OTT, and cross-language recommendations instead of repeating 3 titles.
 */
function buildAuthoritativeSeedQueue(
  data: MovieRecommendationsResponse | null,
  marketPool: ScoredRecommendation[],
  seed: Movie,
  seedLang: string,
  ownedKeys: Set<string>,
  ownedTitles: Set<string>,
  nowIso: string
): ScoredRecommendation[] {
  const buckets: ScoredRecommendation[][] = [
    data?.moreLikeThis || [],
    data?.similarStorytelling || [],
    data?.sameDirector || [],
    data?.sameComposer || [],
    marketPool.filter((r) => {
      const mLang = r.languageCode || getLangCode(r.item);
      const seedGenres = new Set(resolveGenreIds(seed));
      const sharesGenre = resolveGenreIds(r.item).some((g) => seedGenres.has(g));
      return sharesGenre && (!seedLang || mLang === seedLang || INDIAN_LANG_SET.has(mLang));
    }),
    data?.exploreOtherLanguages || [],
  ];

  const seen = new Set<string>();
  const seenTitles = new Set<string>();
  const queue: ScoredRecommendation[] = [];

  const maxLen = Math.max(0, ...buckets.map((b) => b.length));
  for (let round = 0; round < maxLen && queue.length < 14; round++) {
    for (const bucket of buckets) {
      const rec = bucket[round];
      if (!rec || !rec.item || !rec.item.poster_path) continue;
      const tKey = normalizeTitleKey(rec.item.title);
      const rd = String(rec.item.release_date || rec.item.first_air_date || "").slice(0, 10);
      if (ownedKeys.has(rec.key) || (tKey && ownedTitles.has(tKey))) continue;
      if (seen.has(rec.key) || (tKey && seenTitles.has(tKey))) continue;
      if (rd && rd > nowIso) continue;
      // Preserve classics! Only skip established low-rated fillers (same floor as server).
      const va = Number(rec.item.vote_average) || 0;
      const vc = Number(rec.item.vote_count) || 0;
      if (vc >= 25 && va > 0 && va < 6.0) continue;

      seen.add(rec.key);
      if (tKey) seenTitles.add(tKey);
      queue.push(rec);
      if (queue.length >= 14) break;
    }
  }
  return queue;
}

/**
 * Hydrates missing genres/language on active seeds via /api/tmdb so no seed
 * card renders empty metadata.
 */
async function hydrateSeedMetadata(seeds: Movie[]): Promise<Movie[]> {
  return Promise.all(
    seeds.map(async (seed) => {
      const hasGenres = resolveGenreIds(seed).length > 0;
      const hasLang = Boolean(getLangCode(seed));
      if (hasGenres && hasLang) return seed;
      const id = Number(seed.tmdb_id || seed.id);
      if (!id) return seed;
      try {
        const res = await fetch("/api/tmdb", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: isTvSeries(seed) ? "tv_details" : "details", id }),
        });
        if (!res.ok) return seed;
        const data = await res.json();
        const detailGenres: number[] = Array.isArray(data?.genres)
          ? data.genres
              .map((g: { id?: number } | number) => (typeof g === "number" ? g : g?.id))
              .filter((gid: unknown): gid is number => typeof gid === "number" && GENRE_ID_TO_NAME.has(gid))
          : [];
        return {
          ...seed,
          genre_ids: resolveGenreIds(seed).length > 0 ? seed.genre_ids : detailGenres,
          genres: seed.genres || data?.genres,
          original_language:
            getLangCode(seed) || String(data?.original_language || "").toLowerCase().trim() || undefined,
          release_date: seed.release_date || data?.release_date || data?.first_air_date,
          first_air_date: seed.first_air_date || data?.first_air_date,
          backdrop_path: seed.backdrop_path || data?.backdrop_path || undefined,
        };
      } catch {
        return seed;
      }
    })
  );
}

/**
 * Public / Guest & Empty-Account Dashboard Loom powered strictly by
 * `cineaste-hybrid-v3` live market, trending, and OTT discovery.
 * - ZERO fabricated personalization.
 * - Targets a 50% Indian / 50% International split (2 Indian + 2 International seeds & picks).
 */
export async function fetchGuestLoomRecommendations(
  refreshOffset = 0,
  userSignals?: LoomUserSignalsInput
): Promise<TasteLoomData | null> {
  const nowIso = todayIso();
  const res = await fetch("/api/recommendations", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      mode: "discover",
      userSignals: {
        dismissedKeys: userSignals?.dismissedKeys || [],
        watchRegion: userSignals?.watchRegion || "IN",
      },
    }),
  });
  if (!res.ok) return null;
  const disc: DiscoverRecommendationsResponse = await res.json();

  const dismissed = new Set(userSignals?.dismissedKeys || []);
  const releasedUnique = (list: ScoredRecommendation[]) => {
    const seen = new Set<string>();
    return list.filter((r) => {
      if (!r?.item?.poster_path || dismissed.has(r.key) || seen.has(r.key)) return false;
      const rd = String(r.item.release_date || r.item.first_air_date || "").slice(0, 10);
      if (rd && rd > nowIso) return false;
      seen.add(r.key);
      return true;
    });
  };

  const indianPool = releasedUnique([
    ...(disc.regionalDiscoveries || []),
    ...(disc.recentOttReleases || []).filter((r) => r.isIndianRegional),
    ...(disc.trendingNow || []).filter((r) => r.isIndianRegional),
    ...(disc.personalizedPicks || []).filter((r) => r.isIndianRegional),
  ]);
  const intlPool = releasedUnique([
    ...(disc.trendingNow || []).filter((r) => !r.isIndianRegional),
    ...(disc.recentOttReleases || []).filter((r) => !r.isIndianRegional),
    ...(disc.internationalMatches || []),
    ...(disc.personalizedPicks || []).filter((r) => !r.isIndianRegional),
  ]);

  // 50/50 split: 2 International + 2 Indian public spotlight seeds (rotating cleanly on Refresh)
  const pickAt = (arr: ScoredRecommendation[], offset: number): ScoredRecommendation | null =>
    arr.length > 0 ? arr[offset % arr.length] : null;
  const seedRecs: ScoredRecommendation[] = [];
  const usedKeys = new Set<string>();
  const addSeed = (arr: ScoredRecommendation[], idx: number) => {
    for (let tryN = 0; tryN < arr.length; tryN++) {
      const candidate = pickAt(arr, idx + tryN);
      if (candidate && !usedKeys.has(candidate.key)) {
        usedKeys.add(candidate.key);
        seedRecs.push(candidate);
        return;
      }
    }
  };
  addSeed(intlPool, refreshOffset * 2);
  addSeed(indianPool, refreshOffset * 2);
  addSeed(intlPool, refreshOffset * 2 + 1);
  addSeed(indianPool, refreshOffset * 2 + 1);

  if (seedRecs.length === 0) return null;

  const seeds: LoomSeed[] = seedRecs.map((sr) => ({
    key: sr.key,
    item: sr.item,
    source: "public",
    genres: resolveGenreNames(sr.item).slice(0, 2),
  }));

  // Fetch authoritative cineaste-hybrid-v3 match for each public seed (same-language first, zero fake personalization)
  const seedDetails = await Promise.all(
    seeds.map((s) => {
      const id = Number(s.item.tmdb_id || s.item.id);
      const isTv = isTvSeries(s.item);
      return fetch("/api/recommendations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: isTv ? "tv" : "movie",
          id,
          media_type: isTv ? "tv" : "movie",
          userSignals: { dismissedKeys: userSignals?.dismissedKeys || [], watchRegion: "IN" },
        }),
      })
        .then((r) => (r.ok ? (r.json() as Promise<MovieRecommendationsResponse>) : null))
        .catch(() => null);
    })
  );

  const marketBonusPool = [...(disc.trendingNow || []), ...(disc.recentOttReleases || [])];
  const chosenKeys = new Set<string>(seeds.map((s) => s.key));
  const chosenTitles = new Set<string>(seeds.map((s) => normalizeTitleKey(s.item.title)).filter(Boolean));
  const geneMap = new Map<string, LoomGene>();
  const recs: LoomRecommendation[] = [];

  for (let i = 0; i < seeds.length; i++) {
    const seed = seeds[i];
    const seedLang = getLangCode(seed.item);
    const queue = buildAuthoritativeSeedQueue(
      seedDetails[i],
      marketBonusPool,
      seed.item,
      seedLang,
      chosenKeys,
      chosenTitles,
      nowIso
    );
    const picked = queue.length > 0 ? queue[refreshOffset % queue.length] : null;
    if (!picked) continue;

    chosenKeys.add(picked.key);
    const tKey = normalizeTitleKey(picked.item.title);
    if (tKey) chosenTitles.add(tKey);

    const candLang = picked.languageCode || getLangCode(picked.item);
    const isCrossLanguage = Boolean(seedLang && candLang && candLang !== seedLang);
    const geneInfo = deriveGeneFromRec(picked);
    const geneId = slugifyGene(geneInfo.label);
    const existingGene = geneMap.get(geneId) || {
      id: geneId,
      genreId: geneInfo.genreId,
      label: geneInfo.label,
      seedKeys: [],
      seedTitles: [],
      seedCount: 0,
      recKeys: [],
      recCount: 0,
    };
    if (!existingGene.seedKeys.includes(seed.key)) {
      existingGene.seedKeys.push(seed.key);
      existingGene.seedTitles.push(seed.item.title);
      existingGene.seedCount = existingGene.seedKeys.length;
    }
    if (!existingGene.recKeys.includes(picked.key)) {
      existingGene.recKeys.push(picked.key);
      existingGene.recCount = existingGene.recKeys.length;
    }
    geneMap.set(geneId, existingGene);

    const yr = getYear(picked.item);
    recs.push({
      key: picked.key,
      item: picked.item,
      primarySeedKey: seed.key,
      primaryGeneId: geneId,
      geneIds: [geneId],
      sharedGenes: [geneInfo.label],
      seedKeys: [seed.key],
      seedTitles: [seed.item.title],
      reason: picked.reason,
      isFresh: yr >= new Date().getFullYear() - 1 || Boolean(picked.marketBadges?.length),
      isCrossLanguage,
      languageCode: candLang,
      marketBadges: picked.marketBadges,
      ottProviders: picked.ottProviders,
      digitalReleaseDate: picked.digitalReleaseDate,
      matchedDirector: picked.matchedDirector,
      matchedComposer: picked.matchedComposer,
    });
  }

  const crossLangs = Array.from(
    new Set(
      recs
        .filter((r) => r.isCrossLanguage && r.languageCode)
        .map((r) => getMovieLanguageLabel(r.languageCode) || r.languageCode.toUpperCase())
    )
  );

  return {
    seedMode: "public",
    seeds,
    genes: Array.from(geneMap.values()),
    recs,
    dominantLanguage: "mixed",
    crossLanguageLabel: crossLangs.length > 0 ? crossLangs.join(", ") : null,
    engineVersion: disc.engineMeta?.version || "cineaste-hybrid-v3",
  };
}

/**
 * Authoritative Dashboard Taste Resonance Loom powered directly by `cineaste-hybrid-v3`.
 * - ZERO competing client-side scorer & ZERO arbitrary 1995 cutoff.
 * - Forwards ratings, favorites, watched, watchlist, trailer plays, search terms & dismissals.
 * - Rotates cleanly across ~10–14 ranked candidates per seed on Refresh Picks.
 * - Computes cross-language strictly against each recommendation's OWN seed movie!
 * - Generates Resonance Gene pills strictly from the engine's actual match evidence.
 */
export async function fetchTasteLoomRecommendations(
  libraryMovies: Movie[],
  _taste: UserTasteProfile,
  _updatedFallback: Movie[] = [],
  refreshOffset = 0,
  userSignals?: LoomUserSignalsInput
): Promise<TasteLoomData> {
  if (libraryMovies.length === 0) {
    const guest = await fetchGuestLoomRecommendations(refreshOffset, userSignals);
    if (guest) return guest;
    return {
      seedMode: "public",
      seeds: [],
      genes: [],
      recs: [],
      dominantLanguage: "en",
      crossLanguageLabel: null,
      engineVersion: "cineaste-hybrid-v3",
    };
  }

  const nowIso = todayIso();
  const payloadSignals = buildUserSignalsPayload(libraryMovies, userSignals);
  const dismissedKeys = new Set(payloadSignals.dismissedKeys);
  const ownedKeys = new Set([
    ...libraryMovies.map((m) => getCompositeKey(m)),
    ...Array.from(dismissedKeys),
  ]);
  const ownedTitles = new Set(
    libraryMovies.map((m) => normalizeTitleKey(m.title)).filter(Boolean)
  );

  // Separate watched from watchlist; prefer favorites & non-disliked films as seeds
  const allWatched = libraryMovies.filter((m) => isWatchedStatus(m.status));
  const nonDislikedWatched = allWatched.filter((m) => {
    const r = ratingOf(m);
    return r <= 0 || r >= 5.5;
  });
  const watchedPool = nonDislikedWatched.length >= 2 ? nonDislikedWatched : allWatched;
  const watchedSorted = [...watchedPool].sort((a, b) => {
    const favDiff = (b.is_favorite ? 1 : 0) - (a.is_favorite ? 1 : 0);
    if (favDiff !== 0) return favDiff;
    const tA = new Date(a.watched_at || a.watched_date || a.updated_date || a.created_date || 0).getTime();
    const tB = new Date(b.watched_at || b.watched_date || b.updated_date || b.created_date || 0).getTime();
    return tB - tA;
  });

  const watchlistSorted = [...libraryMovies]
    .filter((m) => isUnwatchedStatus(m.status))
    .sort((a, b) => {
      const tA = new Date(a.created_date || a.updated_date || 0).getTime();
      const tB = new Date(b.created_date || b.updated_date || 0).getTime();
      return tB - tA;
    });

  let rawSeedEntries: Array<{ item: Movie; source: LoomSeedSource }> = [];
  let seedMode: TasteLoomData["seedMode"] = "watched";

  if (watchedSorted.length >= 2) {
    seedMode = "watched";
    rawSeedEntries = watchedSorted.slice(0, 4).map((item) => ({ item, source: "watched" }));
  } else if (watchedSorted.length === 1) {
    const extras = watchlistSorted.slice(0, 3);
    seedMode = extras.length > 0 ? "mixed" : "watched";
    rawSeedEntries = [
      { item: watchedSorted[0], source: "watched" },
      ...extras.map((item) => ({ item, source: "watchlist" as const })),
    ];
  } else if (watchlistSorted.length > 0) {
    seedMode = "watchlist";
    rawSeedEntries = watchlistSorted.slice(0, 4).map((item) => ({ item, source: "watchlist" }));
  } else {
    seedMode = "watchlist";
    rawSeedEntries = [...libraryMovies].slice(0, 4).map((item) => ({ item, source: "library" }));
  }

  const hydratedItems = await hydrateSeedMetadata(rawSeedEntries.map((s) => s.item));
  const activeSeedEntries: LoomSeed[] = rawSeedEntries.map((entry, idx) => ({
    key: getCompositeKey(hydratedItems[idx]),
    item: hydratedItems[idx],
    source: entry.source,
    genres: resolveGenreNames(hydratedItems[idx]).slice(0, 2),
  }));

  const langCounts = new Map<string, number>();
  for (const s of activeSeedEntries) {
    const c = getLangCode(s.item);
    if (c) langCounts.set(c, (langCounts.get(c) || 0) + 1);
  }
  const dominantLanguage =
    Array.from(langCounts.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] || "en";

  // Fetch authoritative cineaste-hybrid-v3 results per seed + live trending/OTT market pool in parallel
  const [seedApiResponses, marketDiscover] = await Promise.all([
    Promise.all(
      activeSeedEntries.map((seedEntry) => {
        const seedId = Number(seedEntry.item.tmdb_id || seedEntry.item.id);
        const seedIsTv = isTvSeries(seedEntry.item);
        if (!seedId) return Promise.resolve(null);
        return fetch("/api/recommendations", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            mode: seedIsTv ? "tv" : "movie",
            id: seedId,
            media_type: seedIsTv ? "tv" : "movie",
            userSignals: payloadSignals,
          }),
        })
          .then((r) => (r.ok ? (r.json() as Promise<MovieRecommendationsResponse>) : null))
          .catch(() => null);
      })
    ),
    fetch("/api/recommendations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mode: "discover",
        excludeOwnedKeys: Array.from(ownedKeys).slice(0, 150),
        userSignals: payloadSignals,
      }),
    })
      .then((r) => (r.ok ? (r.json() as Promise<DiscoverRecommendationsResponse>) : null))
      .catch(() => null),
  ]);

  const marketPool: ScoredRecommendation[] = [
    ...(marketDiscover?.trendingNow || []),
    ...(marketDiscover?.recentOttReleases || []),
    ...(marketDiscover?.personalizedPicks || []),
  ];

  const chosenKeys = new Set<string>(ownedKeys);
  const chosenTitles = new Set<string>(ownedTitles);
  const geneMap = new Map<string, LoomGene>();
  const recs: LoomRecommendation[] = [];
  let engineVersion = "cineaste-hybrid-v3";

  for (let i = 0; i < activeSeedEntries.length; i++) {
    const seed = activeSeedEntries[i];
    const apiRes = seedApiResponses[i];
    if (apiRes?.engineMeta?.version) engineVersion = apiRes.engineMeta.version;
    const seedLang = getLangCode(seed.item);

    const queue = buildAuthoritativeSeedQueue(
      apiRes,
      marketPool,
      seed.item,
      seedLang,
      chosenKeys,
      chosenTitles,
      nowIso
    );
    // Rotate cleanly through the ENTIRE ~10–14 ranked candidate pool on Refresh Picks!
    const picked = queue.length > 0 ? queue[refreshOffset % queue.length] : null;
    if (!picked) continue;

    chosenKeys.add(picked.key);
    const tKey = normalizeTitleKey(picked.item.title);
    if (tKey) chosenTitles.add(tKey);

    // Strictly compare recommendation language against ITS OWN seed movie!
    // Tamil Vikram -> Tamil Maharaja is NEVER marked cross-language.
    const candLang = picked.languageCode || getLangCode(picked.item);
    const isCrossLanguage = Boolean(seedLang && candLang && candLang !== seedLang);

    // Derive Resonance Gene pill directly from the authoritative match evidence
    const geneInfo = deriveGeneFromRec(picked);
    const geneId = slugifyGene(geneInfo.label);
    const existingGene = geneMap.get(geneId) || {
      id: geneId,
      genreId: geneInfo.genreId,
      label: geneInfo.label,
      seedKeys: [],
      seedTitles: [],
      seedCount: 0,
      recKeys: [],
      recCount: 0,
    };
    if (!existingGene.seedKeys.includes(seed.key)) {
      existingGene.seedKeys.push(seed.key);
      existingGene.seedTitles.push(seed.item.title);
      existingGene.seedCount = existingGene.seedKeys.length;
    }
    if (!existingGene.recKeys.includes(picked.key)) {
      existingGene.recKeys.push(picked.key);
      existingGene.recCount = existingGene.recKeys.length;
    }
    geneMap.set(geneId, existingGene);

    const yr = getYear(picked.item);
    recs.push({
      key: picked.key,
      item: picked.item,
      primarySeedKey: seed.key,
      primaryGeneId: geneId,
      geneIds: [geneId],
      sharedGenes: [geneInfo.label],
      seedKeys: [seed.key],
      seedTitles: [seed.item.title],
      reason: picked.reason,
      isFresh: yr >= new Date().getFullYear() - 1 || Boolean(picked.marketBadges?.length),
      isCrossLanguage,
      languageCode: candLang,
      marketBadges: picked.marketBadges,
      ottProviders: picked.ottProviders,
      digitalReleaseDate: picked.digitalReleaseDate,
      matchedDirector: picked.matchedDirector,
      matchedComposer: picked.matchedComposer,
    });
  }

  const crossLangs = Array.from(
    new Set(
      recs
        .filter((r) => r.isCrossLanguage && r.languageCode)
        .map((r) => getMovieLanguageLabel(r.languageCode) || r.languageCode.toUpperCase())
    )
  );

  return {
    seedMode,
    seeds: activeSeedEntries,
    genes: Array.from(geneMap.values()),
    recs,
    dominantLanguage,
    crossLanguageLabel: crossLangs.length > 0 ? crossLangs.join(", ") : null,
    engineVersion,
  };
}
