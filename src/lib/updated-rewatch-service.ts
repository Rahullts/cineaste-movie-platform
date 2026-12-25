"use client";

import { tmdbFetch } from "@/lib/tmdb-service";
import { filterSafePublicMovies } from "@/lib/content-safety";
import { getCompositeKey, isTvSeries } from "@/lib/media-identity";
import { isUnwatchedStatus, isWatchedStatus } from "@/lib/status-utils";
import { getMovieLanguageLabel } from "@/lib/library-metadata";
import { TMDB_GENRES } from "@/lib/constants/tmdb-genres";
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
 * Fetches live 2025–2026 updated movies, new TV series, and high-repeat-value
 * crowd-loved rewatchables via our server-proxied /api/tmdb gateway.
 * Never exposes API keys and never returns hardcoded stale lists.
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

  // Interleave modern high-repeat hits (2018+) with universally rewatched staples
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

export type LoomSeedSource = "watched" | "watchlist" | "library";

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
}

export interface TasteLoomData {
  seedMode: "watched" | "watchlist" | "mixed";
  seeds: LoomSeed[];
  genes: LoomGene[];
  recs: LoomRecommendation[];
  dominantLanguage: string;
  crossLanguageLabel: string | null;
}

const INDIAN_LANG_LIST = ["ta", "te", "kn", "ml", "hi"] as const;
const INDIAN_LANG_SET = new Set<string>(INDIAN_LANG_LIST);

function normalizeTitleKey(title?: string | null): string {
  return String(title || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "")
    .trim();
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

/**
 * Hydrates missing genres and original_language on active seeds via /api/tmdb
 * so NO seed node (e.g. TV series or regional Indian films saved without metadata)
 * is ever left orphaned with zero genre connections.
 */
async function hydrateSeedMetadata(seeds: Movie[]): Promise<Movie[]> {
  const hydrated = await Promise.all(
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
          body: JSON.stringify({
            action: isTvSeries(seed) ? "tv_details" : "details",
            id,
          }),
        });
        if (!res.ok) return seed;
        const data = await res.json();
        const detailGenres: number[] = Array.isArray(data?.genres)
          ? data.genres
              .map((g: { id?: number } | number) => (typeof g === "number" ? g : g?.id))
              .filter((gid: unknown): gid is number => typeof gid === "number" && GENRE_ID_TO_NAME.has(gid))
          : Array.isArray(data?.genre_ids)
            ? data.genre_ids.filter((gid: unknown): gid is number => typeof gid === "number")
            : [];
        return {
          ...seed,
          genre_ids: resolveGenreIds(seed).length > 0 ? seed.genre_ids : detailGenres,
          genres: seed.genres || data?.genres,
          original_language: getLangCode(seed) || String(data?.original_language || "").toLowerCase().trim() || undefined,
          release_date: seed.release_date || data?.release_date || data?.first_air_date,
          first_air_date: seed.first_air_date || data?.first_air_date,
        };
      } catch {
        return seed;
      }
    })
  );
  return hydrated;
}

/**
 * Generates an organized, symmetrical 1-to-1 Taste Graph (up to 4 seeds -> up to 4
 * centered Resonance Genes -> strictly 1 matched unowned recommendation per seed).
 * - Hydrates missing genre/language metadata for every active seed.
 * - Full first-class support for Tamil, Telugu, Kannada, Malayalam & Hindi cinema.
 * - Zero fabricated match percentages and zero loose cross-language attributions.
 */
export async function fetchTasteLoomRecommendations(
  libraryMovies: Movie[],
  taste: UserTasteProfile,
  updatedFallback: Movie[] = [],
  refreshOffset = 0,
  userSignals?: {
    preferredLanguages?: string[];
    preferredGenres?: string[];
    dismissedKeys?: string[];
    detailVisitCounts?: Record<string, number>;
    trailerKeys?: string[];
    searchTerms?: string[];
    watchRegion?: string;
  }
): Promise<TasteLoomData> {
  const dismissedKeys = new Set(userSignals?.dismissedKeys || []);
  const ownedKeys = new Set([
    ...libraryMovies.map((m) => getCompositeKey(m)),
    ...Array.from(dismissedKeys),
  ]);
  const ownedTitles = new Set(
    libraryMovies.map((m) => normalizeTitleKey(m.title)).filter(Boolean)
  );

  // Separate genuinely watched items from watchlist items; prioritize favorites / positively
  // rated films as Taste Loom seeds and avoid seeding from explicitly disliked (< 5.5) titles
  // when non-disliked watched movies are available. Unrated watched movies remain eligible!
  const allWatched = libraryMovies.filter((m) => isWatchedStatus(m.status));
  const ratingOf = (m: Movie): number => {
    const r = Number((m as any).user_rating ?? (m as any).rating ?? 0);
    return Number.isFinite(r) ? r : 0;
  };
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
  let seedMode: "watched" | "watchlist" | "mixed" = "watched";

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

  // Hydrate ALL active seeds so TV series & regional Indian films always have genres & language
  const hydratedItems = await hydrateSeedMetadata(rawSeedEntries.map((s) => s.item));
  const activeSeedEntries: LoomSeed[] = rawSeedEntries.map((entry, idx) => {
    const item = hydratedItems[idx];
    return {
      key: getCompositeKey(item),
      item,
      source: entry.source,
      genres: resolveGenreNames(item).slice(0, 2),
    };
  });

  // Determine dominant seed language
  const langCounts = new Map<string, number>();
  for (const s of activeSeedEntries) {
    const code = getLangCode(s.item);
    if (!code) continue;
    langCounts.set(code, (langCounts.get(code) || 0) + 1);
  }
  const dominantLanguage =
    Array.from(langCounts.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] || "en";

  // Pick 1 primary distinctive Resonance Gene per seed (max 4 clean centered genes!)
  const usedPrimaryGenreIds = new Set<number>();
  const seedPrimaryGenreId = new Map<string, number>();
  const geneRegistry = new Map<
    number,
    { label: string; seedKeys: Set<string>; seedTitles: Set<string> }
  >();

  for (const seedEntry of activeSeedEntries) {
    const gIds = resolveGenreIds(seedEntry.item);
    // Prefer an unclaimed genre so 4 seeds branch across up to 4 clean distinct genes
    const chosenGid =
      gIds.find((id) => !usedPrimaryGenreIds.has(id)) ??
      gIds[0] ??
      taste.topGenres[0]?.id ??
      18;
    usedPrimaryGenreIds.add(chosenGid);
    seedPrimaryGenreId.set(seedEntry.key, chosenGid);

    const prev = geneRegistry.get(chosenGid) || {
      label: GENRE_GENE_LABEL[chosenGid] || GENRE_ID_TO_NAME.get(chosenGid) || "Cinema",
      seedKeys: new Set<string>(),
      seedTitles: new Set<string>(),
    };
    prev.seedKeys.add(seedEntry.key);
    if (seedEntry.item.title) prev.seedTitles.add(seedEntry.item.title);
    geneRegistry.set(chosenGid, prev);
  }

  // Also link a seed into any existing registered gene it shares (for accurate gene filter counts)
  for (const seedEntry of activeSeedEntries) {
    for (const gid of resolveGenreIds(seedEntry.item)) {
      const reg = geneRegistry.get(gid);
      if (reg) {
        reg.seedKeys.add(seedEntry.key);
        if (seedEntry.item.title) reg.seedTitles.add(seedEntry.item.title);
      }
    }
  }

  const genes: LoomGene[] = Array.from(geneRegistry.entries())
    .slice(0, 4)
    .map(([genreId, g]) => ({
      id: `g-${genreId}`,
      genreId,
      label: g.label,
      seedKeys: Array.from(g.seedKeys),
      seedTitles: Array.from(g.seedTitles),
      seedCount: g.seedKeys.size,
      recKeys: [],
      recCount: 0,
    }));

  const currentYr = new Date().getFullYear();
  const now = todayIso();
  const page = 1 + (refreshOffset % 2);

  // Check if any seed is already an Indian language (ta, te, kn, ml, hi)
  const hasIndianSeed = activeSeedEntries.some((s) => INDIAN_LANG_SET.has(getLangCode(s.item)));
  // Preferred Indian spotlight language when all seeds are Hollywood
  const userIndianLang = taste.topLanguages
    .map((l) => l.code.toLowerCase())
    .find((c) => INDIAN_LANG_SET.has(c));
  const spotlightIndianLang =
    userIndianLang || INDIAN_LANG_LIST[refreshOffset % INDIAN_LANG_LIST.length];

  // Fetch dedicated candidate pools FOR EVERY SINGLE ACTIVE SEED (never top-2 only!)
  const seedPools = await Promise.all(
    activeSeedEntries.map(async (seedEntry, seedIdx) => {
      const seed = seedEntry.item;
      const seedId = Number(seed.tmdb_id || seed.id);
      const seedIsTv = isTvSeries(seed);
      const seedLang = getLangCode(seed) || "en";
      const seedIsIndian = INDIAN_LANG_SET.has(seedLang);
      const primaryGid = seedPrimaryGenreId.get(seedEntry.key) || 18;
      const seedYear = getYear(seed);
      const floorYear = seedIsIndian
        ? Math.max(2005, currentYr - 12)
        : Math.max(1998, currentYr - 8);
      const useIndianSpotlightForThisSlot =
        !hasIndianSeed &&
        activeSeedEntries.length >= 2 &&
        seedIdx === activeSeedEntries.length - 1;
      const targetLang = useIndianSpotlightForThisSlot ? spotlightIndianLang : seedLang;
      const targetIsIndian = INDIAN_LANG_SET.has(targetLang);

      type TagRes = { res: { results?: Movie[] }; isTv: boolean; isDirect: boolean; isLangDiscover: boolean };
      const jobs: Promise<TagRes>[] = [];

      // 0. Unified Hybrid Multilingual Engine (/api/recommendations: keywords, director, cast, subgenres & cross-language!)
      if (seedId) {
        jobs.push(
          fetch("/api/recommendations", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              mode: seedIsTv ? "tv" : "movie",
              id: seedId,
              media_type: seedIsTv ? "tv" : "movie",
              userSignals: userSignals || undefined,
            }),
          })
            .then((r) => (r.ok ? r.json() : null))
            .then((data) => {
              const bucket = [
                ...(Array.isArray(data?.moreLikeThis) ? data.moreLikeThis : []),
                ...(Array.isArray(data?.similarStorytelling) ? data.similarStorytelling : []),
                ...(Array.isArray(data?.exploreOtherLanguages) ? data.exploreOtherLanguages : []),
              ]
                .map((entry: any) =>
                  entry?.item ? { ...entry.item, _hybridReason: entry.reason } : null
                )
                .filter(Boolean) as Movie[];
              return { res: { results: bucket }, isTv: seedIsTv, isDirect: true, isLangDiscover: false };
            })
            .catch(() => ({ res: { results: [] }, isTv: seedIsTv, isDirect: true, isLangDiscover: false }))
        );
      }

      // 1. Direct TMDB recommendation fallback for this seed
      if (seedId && !useIndianSpotlightForThisSlot) {
        jobs.push(
          tmdbFetch({
            action: seedIsTv ? "tv_recommendations" : "recommendations",
            id: seedId,
          }).then((res) => ({ res, isTv: seedIsTv, isDirect: true, isLangDiscover: false }))
        );
      }

      // 2. Language + Genre targeted discovery (essential for Tamil, Telugu, Kannada, Malayalam, Hindi!)
      if (seedIsTv && !useIndianSpotlightForThisSlot) {
        jobs.push(
          tmdbFetch({
            action: "tv_discover",
            with_genres: primaryGid,
            ...(targetLang ? { language: targetLang } : {}),
            first_air_date_gte: `${Math.max(2006, currentYr - 12)}-01-01`,
            sort_by: "popularity.desc",
            min_votes: targetIsIndian ? 8 : 40,
            without_genres: "10767|10763",
            page,
          }).then((res) => ({ res, isTv: true, isDirect: false, isLangDiscover: true }))
        );
      } else {
        jobs.push(
          tmdbFetch({
            action: "discover",
            language: targetLang,
            with_genres: String(primaryGid),
            "primary_release_date.gte": `${floorYear}-01-01`,
            "primary_release_date.lte": now,
            sort_by: "popularity.desc",
            min_votes: targetIsIndian ? 10 : 60,
            page,
          }).then((res) => ({ res, isTv: false, isDirect: false, isLangDiscover: true }))
        );

        // Extra high-rated regional fallback for Indian languages (often lower vote_count on TMDB)
        if (targetIsIndian) {
          jobs.push(
            tmdbFetch({
              action: "discover",
              language: targetLang,
              "primary_release_date.gte": `${Math.max(2008, currentYr - 12)}-01-01`,
              "primary_release_date.lte": now,
              sort_by: "vote_average.desc",
              min_votes: 10,
              page: 1,
            }).then((res) => ({ res, isTv: false, isDirect: false, isLangDiscover: true }))
          );
          jobs.push(
            tmdbFetch({
              action: "discover",
              language: targetLang,
              "primary_release_date.gte": `${Math.max(2015, currentYr - 8)}-01-01`,
              "primary_release_date.lte": now,
              sort_by: "popularity.desc",
              min_votes: 5,
              page: 1,
            }).then((res) => ({ res, isTv: false, isDirect: false, isLangDiscover: true }))
          );
        }
      }

      const settled = await Promise.allSettled(jobs);
      const pool: Array<{ item: Movie; isDirect: boolean; isLangDiscover: boolean }> = [];
      for (const s of settled) {
        if (s.status !== "fulfilled") continue;
        const raw = Array.isArray(s.value.res?.results) ? s.value.res.results : [];
        const safeList = filterSafePublicMovies(raw as Movie[]) as Movie[];
        for (const item of safeList) {
          const normalized: Movie = s.value.isTv
            ? { ...item, media_type: "tv" }
            : { ...item, media_type: item.media_type === "tv" ? "tv" : "movie" };
          pool.push({
            item: normalized,
            isDirect: s.value.isDirect,
            isLangDiscover: s.value.isLangDiscover,
          });
        }
      }

      // Append updatedFallback only if seed pool was completely empty
      if (pool.length === 0) {
        for (const m of updatedFallback) {
          pool.push({ item: m, isDirect: false, isLangDiscover: false });
        }
      }

      return {
        seedEntry,
        seedLang,
        seedIsIndian,
        seedYear,
        targetLang,
        targetIsIndian,
        primaryGid,
        useIndianSpotlightForThisSlot,
        pool,
      };
    })
  );

  // Pick strictly 1 UNIQUE, BEST, QUALITY-GATED recommendation per seed in exact 1-to-1 order!
  const chosenKeys = new Set<string>();
  const chosenTitles = new Set<string>();
  const recs: LoomRecommendation[] = [];

  for (const ctx of seedPools) {
    const seed = ctx.seedEntry.item;
    const primaryGeneId = `g-${ctx.primaryGid}`;
    const primaryGeneLabel =
      GENRE_GENE_LABEL[ctx.primaryGid] || GENRE_ID_TO_NAME.get(ctx.primaryGid) || "Cinema";
    const seedGenres = new Set(resolveGenreIds(seed));

    // Score strictly for THIS seed slot (preserving Indian languages faithfully!)
    const candidateMap = new Map<
      string,
      { item: Movie; score: number; isDirect: boolean; matchingGenreIds: number[] }
    >();

    for (const rawEntry of ctx.pool) {
      const m = rawEntry.item;
      const id = Number(m.tmdb_id || m.id);
      const ck = getCompositeKey(m);
      const tKey = normalizeTitleKey(m.title);
      const rd = String(m.release_date || m.first_air_date || "").slice(0, 10);
      if (!id || !m.poster_path) continue;
      if (ownedKeys.has(ck) || (tKey && ownedTitles.has(tKey))) continue;
      if (chosenKeys.has(ck) || (tKey && chosenTitles.has(tKey))) continue;
      if (rd && rd > now) continue;

      const yr = getYear(m);
      // Avoid ancient obscure films (like 1954 classics) unless the seed itself is classic
      if (yr > 0 && yr < 1995 && (!ctx.seedYear || ctx.seedYear >= 1995)) continue;

      const candLang = getLangCode(m);
      const candGenres = resolveGenreIds(m);
      const matchingGenreIds = candGenres.filter((gid) => seedGenres.has(gid));
      const hasPrimaryGenre = candGenres.includes(ctx.primaryGid);
      const voteAvg = Number(m.vote_average) || 0;
      const voteCount = Number(m.vote_count) || 0;

      let score = 0;
      // 1. Language Fidelity (critical for Tamil, Telugu, Kannada, Malayalam, Hindi!)
      if (ctx.seedIsIndian) {
        if (candLang === ctx.seedLang) score += 95;
        else if (INDIAN_LANG_SET.has(candLang)) score += 50;
        else score -= 35;
      } else if (ctx.useIndianSpotlightForThisSlot) {
        if (candLang === ctx.targetLang) score += 95;
        else if (INDIAN_LANG_SET.has(candLang)) score += 60;
        else score -= 30;
      } else {
        if (candLang === ctx.seedLang) score += 45;
      }

      // 2. Genre & Direct TMDB relevance
      if (hasPrimaryGenre) score += 32;
      score += Math.min(28, matchingGenreIds.length * 14);
      if (rawEntry.isDirect && (!ctx.seedIsIndian || candLang === ctx.seedLang)) {
        score += 30;
      }

      // 3. Media type fidelity (TV seed -> TV rec preferred, Movie seed -> Movie rec preferred)
      if (isTvSeries(m) === isTvSeries(seed)) score += 16;

      // 4. Quality & Modernity (prevent 5.4/10 fillers from crowding out great picks!)
      if (voteAvg >= 7.2) score += 26;
      else if (voteAvg >= 6.4) score += 16;
      else if (voteAvg >= 5.8) score += 4;
      else if (voteAvg > 0) score -= 24;

      score += Math.min(14, Math.log10(Math.max(5, voteCount)) * 4.5);
      if (yr >= currentYr - 2) score += 14;
      else if (yr >= currentYr - 5) score += 8;
      else if (yr >= 2010) score += 4;

      const prev = candidateMap.get(ck);
      if (!prev || score > prev.score) {
        candidateMap.set(ck, {
          item: m,
          score,
          isDirect: rawEntry.isDirect,
          matchingGenreIds,
        });
      }
    }

    const ranked = Array.from(candidateMap.values()).sort((a, b) => b.score - a.score);
    const pickIdx = ranked.length > 1 ? refreshOffset % Math.min(3, ranked.length) : 0;
    const picked = ranked[pickIdx] || ranked[0];
    if (!picked) continue;

    const m = picked.item;
    const ck = getCompositeKey(m);
    const tKey = normalizeTitleKey(m.title);
    chosenKeys.add(ck);
    if (tKey) chosenTitles.add(tKey);

    const candLang = getLangCode(m);
    const langLabel = candLang ? getMovieLanguageLabel(candLang) || candLang.toUpperCase() : "";
    const isCrossLanguage = Boolean(candLang && candLang !== dominantLanguage);
    const matchedGeneObjs = genes.filter(
      (g) => g.id === primaryGeneId || picked.matchingGenreIds.includes(g.genreId)
    );
    const sharedGenes = matchedGeneObjs.map((g) => g.label);
    const yr = getYear(m);

    const hybridReason =
      typeof (m as any)._hybridReason === "string" && (m as any)._hybridReason.trim()
        ? String((m as any)._hybridReason).trim()
        : "";
    let reason = "";
    if (hybridReason && (!ctx.seedIsIndian || candLang === ctx.seedLang || INDIAN_LANG_SET.has(candLang))) {
      reason = hybridReason;
    } else if (ctx.seedIsIndian && candLang === ctx.seedLang && langLabel) {
      reason = `${langLabel} match for ${seed.title} · ${primaryGeneLabel}`;
    } else if (ctx.useIndianSpotlightForThisSlot && INDIAN_LANG_SET.has(candLang) && langLabel) {
      reason = `${langLabel} cinema pick matching ${seed.title} · ${primaryGeneLabel}`;
    } else if (picked.isDirect) {
      reason = `Recommended from ${seed.title} · ${primaryGeneLabel}`;
    } else if (isCrossLanguage && langLabel) {
      reason = `${langLabel} pick sharing ${primaryGeneLabel} with ${seed.title}`;
    } else {
      reason = `Matches ${seed.title} · ${primaryGeneLabel}`;
    }

    const { _hybridReason: _hr, ...cleanItem } = m as Movie & { _hybridReason?: string };
    recs.push({
      key: ck,
      item: cleanItem,
      primarySeedKey: ctx.seedEntry.key,
      primaryGeneId,
      geneIds: Array.from(new Set([primaryGeneId, ...matchedGeneObjs.map((g) => g.id)])),
      sharedGenes: sharedGenes.length > 0 ? sharedGenes : [primaryGeneLabel],
      seedKeys: [ctx.seedEntry.key],
      seedTitles: [seed.title],
      reason,
      isFresh: yr >= currentYr - 1,
      isCrossLanguage,
      languageCode: candLang,
    });
  }

  // Populate accurate reverse links & counts from actual chosen recs
  for (const g of genes) {
    g.recKeys = [];
    g.recCount = 0;
  }
  for (const rec of recs) {
    const g = genes.find((x) => x.id === rec.primaryGeneId);
    if (g && !g.recKeys.includes(rec.key)) {
      g.recKeys.push(rec.key);
      g.recCount = g.recKeys.length;
    }
  }

  // Set crossLanguageLabel strictly from ACTUAL rendered cross-language picks (never misleading!)
  const actualCrossRec = recs.find((r) => r.isCrossLanguage && r.languageCode);
  const crossLanguageLabel = actualCrossRec
    ? getMovieLanguageLabel(actualCrossRec.languageCode) ||
      actualCrossRec.languageCode.toUpperCase()
    : null;

  return {
    seedMode,
    seeds: activeSeedEntries,
    genes,
    recs,
    dominantLanguage,
    crossLanguageLabel,
  };
}
