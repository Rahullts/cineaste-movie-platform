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

const CROSS_LANG_ROTATION = ["ko", "ja", "ta", "ml", "hi", "fr", "es"];

/**
 * Generates genuinely fresh, unowned Movie & TV recommendations connected via
 * Resonance Genes to the user's real library seeds.
 * - Strictly separates Watched seeds from Watchlist seeds (never mislabeled).
 * - Zero fabricated match percentages or fake similarity explanations.
 * - Supports cross-language discovery and rotating Refresh / Discover offsets.
 */
export async function fetchTasteLoomRecommendations(
  libraryMovies: Movie[],
  taste: UserTasteProfile,
  updatedFallback: Movie[] = [],
  refreshOffset = 0
): Promise<TasteLoomData> {
  const ownedKeys = new Set(libraryMovies.map((m) => getCompositeKey(m)));
  const ownedTitles = new Set(
    libraryMovies.map((m) => normalizeTitleKey(m.title)).filter(Boolean)
  );

  // Separate genuinely watched items from watchlist items
  const watchedSorted = [...libraryMovies]
    .filter((m) => isWatchedStatus(m.status))
    .sort((a, b) => {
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

  let activeSeedEntries: LoomSeed[] = [];
  let seedMode: "watched" | "watchlist" | "mixed" = "watched";

  if (watchedSorted.length >= 2) {
    seedMode = "watched";
    activeSeedEntries = watchedSorted.slice(0, 4).map((item) => ({
      key: getCompositeKey(item),
      item,
      source: "watched",
      genres: resolveGenreNames(item).slice(0, 2),
    }));
  } else if (watchedSorted.length === 1) {
    const extras = watchlistSorted.slice(0, 3);
    seedMode = extras.length > 0 ? "mixed" : "watched";
    activeSeedEntries = [
      {
        key: getCompositeKey(watchedSorted[0]),
        item: watchedSorted[0],
        source: "watched",
        genres: resolveGenreNames(watchedSorted[0]).slice(0, 2),
      },
      ...extras.map((item) => ({
        key: getCompositeKey(item),
        item,
        source: "watchlist" as const,
        genres: resolveGenreNames(item).slice(0, 2),
      })),
    ];
  } else if (watchlistSorted.length > 0) {
    seedMode = "watchlist";
    activeSeedEntries = watchlistSorted.slice(0, 4).map((item) => ({
      key: getCompositeKey(item),
      item,
      source: "watchlist",
      genres: resolveGenreNames(item).slice(0, 2),
    }));
  } else {
    seedMode = "watchlist";
    activeSeedEntries = [...libraryMovies].slice(0, 4).map((item) => ({
      key: getCompositeKey(item),
      item,
      source: "library",
      genres: resolveGenreNames(item).slice(0, 2),
    }));
  }

  const activeSeeds = activeSeedEntries.map((s) => s.item);
  const movieSeeds = activeSeeds.filter((m) => !isTvSeries(m));
  const tvSeeds = activeSeeds.filter((m) => isTvSeries(m));
  const primaryMovieSeed = movieSeeds.length
    ? movieSeeds[refreshOffset % movieSeeds.length]
    : null;
  const primaryTvSeed = tvSeeds.length
    ? tvSeeds[refreshOffset % tvSeeds.length]
    : null;

  // Determine dominant seed language to power real cross-language discovery
  const langCounts = new Map<string, number>();
  for (const s of activeSeeds) {
    const code = String(s.original_language || "").toLowerCase().trim();
    if (!code) continue;
    langCounts.set(code, (langCounts.get(code) || 0) + 1);
  }
  const dominantLanguage =
    Array.from(langCounts.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] || "en";

  const userAltLangs = taste.topLanguages
    .map((l) => l.code.toLowerCase())
    .filter((code) => code && code !== dominantLanguage);
  const crossLangCandidates = Array.from(
    new Set([...userAltLangs, ...CROSS_LANG_ROTATION.filter((c) => c !== dominantLanguage)])
  );
  const crossLangCode =
    crossLangCandidates[refreshOffset % Math.max(1, crossLangCandidates.length)] || "";
  const crossLanguageLabel = crossLangCode
    ? getMovieLanguageLabel(crossLangCode) || crossLangCode.toUpperCase()
    : null;

  // Build real Resonance Genes from active seeds (no fabricated %!)
  const geneMap = new Map<
    number,
    { label: string; weight: number; seedKeys: Set<string>; seedTitles: Set<string> }
  >();
  for (const seedEntry of activeSeedEntries) {
    const s = seedEntry.item;
    const sk = seedEntry.key;
    const baseWeight = seedEntry.source === "watched" ? 2.5 : 1.5;
    const w = s.is_favorite ? baseWeight + 1 : baseWeight;
    for (const gid of resolveGenreIds(s)) {
      const prev = geneMap.get(gid) || {
        label: GENRE_GENE_LABEL[gid] || GENRE_ID_TO_NAME.get(gid) || "Cinema",
        weight: 0,
        seedKeys: new Set<string>(),
        seedTitles: new Set<string>(),
      };
      prev.weight += w;
      prev.seedKeys.add(sk);
      if (s.title) prev.seedTitles.add(s.title);
      geneMap.set(gid, prev);
    }
  }

  // Fallback genes from taste profile if seeds lacked genre IDs
  if (geneMap.size === 0) {
    for (const tg of taste.topGenres.slice(0, 4)) {
      geneMap.set(tg.id, {
        label: GENRE_GENE_LABEL[tg.id] || tg.name,
        weight: tg.weight,
        seedKeys: new Set(activeSeedEntries.slice(0, 1).map((s) => s.key)),
        seedTitles: new Set(
          activeSeedEntries
            .slice(0, 1)
            .map((s) => s.item.title)
            .filter(Boolean)
        ),
      });
    }
  }

  const genes: LoomGene[] = Array.from(geneMap.entries())
    .sort((a, b) => {
      if (b[1].seedKeys.size !== a[1].seedKeys.size) {
        return b[1].seedKeys.size - a[1].seedKeys.size;
      }
      return b[1].weight - a[1].weight;
    })
    .slice(0, 5)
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

  const topGenreIds =
    genes.length > 0
      ? genes.slice(0, 3).map((g) => g.genreId)
      : taste.topGenres.slice(0, 2).map((g) => g.id);

  const page = 1 + (refreshOffset % 3);
  const recentFloor = `${new Date().getFullYear() - 4}-01-01`;
  const now = todayIso();

  // Parallel live TMDB queries tagged with provenance so explanations stay 100% factual
  type QueryTag = {
    res: { results?: Movie[] };
    isTv?: boolean;
    sourceSeedTitle?: string;
    sourceSeedKey?: string;
    tag: string;
  };
  const jobs: Promise<QueryTag>[] = [];

  if (primaryMovieSeed) {
    jobs.push(
      tmdbFetch({
        action: "recommendations",
        id: Number(primaryMovieSeed.tmdb_id || primaryMovieSeed.id),
      }).then((res) => ({
        res,
        isTv: false,
        sourceSeedTitle: primaryMovieSeed.title,
        sourceSeedKey: getCompositeKey(primaryMovieSeed),
        tag: "seed-rec-movie",
      }))
    );
  }
  if (primaryTvSeed) {
    jobs.push(
      tmdbFetch({
        action: "tv_recommendations",
        id: Number(primaryTvSeed.tmdb_id || primaryTvSeed.id),
      }).then((res) => ({
        res,
        isTv: true,
        sourceSeedTitle: primaryTvSeed.title,
        sourceSeedKey: getCompositeKey(primaryTvSeed),
        tag: "seed-rec-tv",
      }))
    );
  }
  if (topGenreIds.length > 0) {
    jobs.push(
      tmdbFetch({
        action: "discover",
        with_genres: topGenreIds.slice(0, 2).join("|"),
        "primary_release_date.gte": recentFloor,
        "primary_release_date.lte": now,
        sort_by: "popularity.desc",
        min_votes: 60,
        page,
      }).then((res) => ({ res, isTv: false, tag: "genre-movie" }))
    );
    jobs.push(
      tmdbFetch({
        action: "tv_discover",
        with_genres: topGenreIds[0],
        first_air_date_gte: recentFloor,
        sort_by: "popularity.desc",
        min_votes: 30,
        without_genres: "10767|10763",
        page,
      }).then((res) => ({ res, isTv: true, tag: "genre-tv" }))
    );
  }
  if (crossLangCode) {
    jobs.push(
      tmdbFetch({
        action: "discover",
        language: crossLangCode,
        ...(topGenreIds[0] ? { with_genres: String(topGenreIds[0]) } : {}),
        "primary_release_date.gte": `${new Date().getFullYear() - 8}-01-01`,
        "primary_release_date.lte": now,
        sort_by: "vote_count.desc",
        min_votes: 30,
        page: 1 + (refreshOffset % 2),
      }).then((res) => ({ res, isTv: false, tag: "cross-lang-genre" }))
    );
    jobs.push(
      tmdbFetch({
        action: "discover",
        language: crossLangCode,
        "primary_release_date.gte": `${new Date().getFullYear() - 6}-01-01`,
        "primary_release_date.lte": now,
        sort_by: "popularity.desc",
        min_votes: 30,
        page: 1,
      }).then((res) => ({ res, isTv: false, tag: "cross-lang-pop" }))
    );
  }
  jobs.push(
    tmdbFetch({ action: "trending", window: "week", page }).then((res) => ({
      res,
      isTv: false,
      tag: "trending-movie",
    }))
  );
  jobs.push(
    tmdbFetch({ action: "tv_trending", time_window: "week", page }).then((res) => ({
      res,
      isTv: true,
      tag: "trending-tv",
    }))
  );

  const settled = await Promise.allSettled(jobs);
  const candidates: Array<{
    item: Movie;
    directSeedTitle?: string;
    directSeedKey?: string;
    isCrossLangQuery: boolean;
  }> = [];
  const seenCand = new Set<string>();
  const seenTitles = new Set<string>();

  for (const s of settled) {
    if (s.status !== "fulfilled") continue;
    const raw = Array.isArray(s.value.res?.results) ? s.value.res.results : [];
    const safeList = filterSafePublicMovies(raw as Movie[]) as Movie[];
    for (const item of safeList) {
      const m: Movie = s.value.isTv
        ? { ...item, media_type: "tv" }
        : { ...item, media_type: item.media_type === "tv" ? "tv" : "movie" };
      const id = Number(m.tmdb_id || m.id);
      const ck = getCompositeKey(m);
      const tKey = normalizeTitleKey(m.title);
      const rd = String(m.release_date || m.first_air_date || "").slice(0, 10);
      if (!id || !m.poster_path) continue;
      if (seenCand.has(ck) || (tKey && seenTitles.has(tKey))) continue;
      if (ownedKeys.has(ck) || (tKey && ownedTitles.has(tKey))) continue;
      if (rd && rd > now) continue;
      seenCand.add(ck);
      if (tKey) seenTitles.add(tKey);
      candidates.push({
        item: m,
        directSeedTitle: s.value.sourceSeedTitle,
        directSeedKey: s.value.sourceSeedKey,
        isCrossLangQuery: s.value.tag.startsWith("cross-lang"),
      });
    }
  }

  for (const m of updatedFallback) {
    const ck = getCompositeKey(m);
    const tKey = normalizeTitleKey(m.title);
    if (seenCand.has(ck) || (tKey && seenTitles.has(tKey))) continue;
    if (ownedKeys.has(ck) || (tKey && ownedTitles.has(tKey))) continue;
    seenCand.add(ck);
    if (tKey) seenTitles.add(tKey);
    candidates.push({ item: m, isCrossLangQuery: false });
  }

  const currentYr = new Date().getFullYear();
  const scored = candidates.map((entry) => {
    const cand = entry.item;
    const cGenres = resolveGenreIds(cand);
    const matchingGenes = genes.filter((g) => cGenres.includes(g.genreId));
    const yr = getYear(cand);
    const candLang = String(cand.original_language || "").toLowerCase().trim();
    const isCrossLanguage = Boolean(candLang && candLang !== dominantLanguage);
    const langLabel = candLang ? getMovieLanguageLabel(candLang) || candLang.toUpperCase() : "";

    const freshnessBoost =
      yr >= currentYr ? 24 : yr >= currentYr - 1 ? 18 : yr >= currentYr - 2 ? 12 : yr >= 2020 ? 6 : 0;
    const voteScore = Math.min(18, Math.log10(Math.max(10, Number(cand.vote_count) || 10)) * 5);
    const ratingWeight = (Number(cand.vote_average) || 6.0) * 3;
    const geneBoost = matchingGenes.length * 26;
    const directBoost = entry.directSeedKey ? 28 : 0;
    const crossBoost = isCrossLanguage && matchingGenes.length > 0 ? 16 : entry.isCrossLangQuery ? 8 : 0;
    const total = freshnessBoost + voteScore + ratingWeight + geneBoost + directBoost + crossBoost;

    const connectedSeeds = new Set<string>();
    if (entry.directSeedKey) connectedSeeds.add(entry.directSeedKey);
    for (const g of matchingGenes) {
      g.seedKeys.forEach((sk) => connectedSeeds.add(sk));
    }

    const seedTitles = activeSeedEntries
      .filter((s) => connectedSeeds.has(s.key))
      .map((s) => s.item.title)
      .filter(Boolean)
      .slice(0, 2);

    const geneIds = matchingGenes.map((g) => g.id);
    const sharedGenes = matchingGenes.map((g) => g.label);

    // Pair displayed genes strictly with seeds that actually contain ALL displayed genes
    const topGeneObjs = matchingGenes.slice(0, 2);
    const exactSeedMatches = activeSeedEntries
      .filter(
        (s) =>
          topGeneObjs.length > 0 &&
          topGeneObjs.every((g) => g.seedKeys.includes(s.key))
      )
      .map((s) => s.item.title)
      .filter(Boolean)
      .slice(0, 2);
    const fallbackGene = matchingGenes[0];
    const primaryGeneSeeds = fallbackGene
      ? activeSeedEntries
          .filter((s) => fallbackGene.seedKeys.includes(s.key))
          .map((s) => s.item.title)
          .filter(Boolean)
          .slice(0, 2)
      : [];

    let reason = "";
    if (entry.directSeedTitle && sharedGenes.length > 0) {
      reason = isCrossLanguage && langLabel
        ? `${langLabel} pick related to ${entry.directSeedTitle} · ${sharedGenes.slice(0, 2).join(" + ")}`
        : `Related to ${entry.directSeedTitle} · shares ${sharedGenes.slice(0, 2).join(" + ")}`;
    } else if (entry.directSeedTitle) {
      reason = `TMDB recommendation based on ${entry.directSeedTitle}`;
    } else if (exactSeedMatches.length > 0 && topGeneObjs.length > 0) {
      reason = isCrossLanguage && langLabel
        ? `Cross-language ${langLabel} · shares ${topGeneObjs.map((g) => g.label).join(" + ")} with ${exactSeedMatches.join(" & ")}`
        : `Shares ${topGeneObjs.map((g) => g.label).join(" + ")} with ${exactSeedMatches.join(" & ")}`;
    } else if (fallbackGene && primaryGeneSeeds.length > 0) {
      reason = isCrossLanguage && langLabel
        ? `Cross-language ${langLabel} · shares ${fallbackGene.label} with ${primaryGeneSeeds.join(" & ")}`
        : `Shares ${fallbackGene.label} with ${primaryGeneSeeds.join(" & ")}`;
    } else if (isCrossLanguage && langLabel) {
      reason = `Cross-language ${langLabel} trending pick (${yr || "recent"})`;
    } else {
      reason = yr >= currentYr - 1 ? `Currently trending ${yr} release` : "Currently trending on TMDB";
    }

    return {
      key: getCompositeKey(cand),
      item: cand,
      total,
      geneIds,
      sharedGenes,
      seedKeys: Array.from(connectedSeeds),
      seedTitles,
      reason,
      isFresh: yr >= currentYr - 1,
      isCrossLanguage,
      languageCode: candLang,
    };
  });

  scored.sort((a, b) => b.total - a.total);

  // Rotate tie window slightly on Refresh so users get distinct picks
  const windowSkip = refreshOffset > 0 ? (refreshOffset * 2) % Math.max(1, Math.min(8, scored.length)) : 0;
  const rotatedPool = [...scored.slice(windowSkip), ...scored.slice(0, windowSkip)];

  const chosen: typeof scored = [];
  const chosenKeys = new Set<string>();
  const chosenTitleKeys = new Set<string>();
  const TARGET_RECS = 6;

  const addPick = (pick?: (typeof scored)[number]) => {
    if (!pick || chosen.length >= TARGET_RECS) return;
    const tKey = normalizeTitleKey(pick.item.title);
    if (chosenKeys.has(pick.key) || (tKey && chosenTitleKeys.has(tKey))) return;
    chosenKeys.add(pick.key);
    if (tKey) chosenTitleKeys.add(tKey);
    chosen.push(pick);
  };

  // Guarantee diversity: 1 TV pick, 1 cross-language pick, then gene coverage across top genes
  addPick(rotatedPool.find((s) => s.geneIds.length > 0 && !isTvSeries(s.item)));
  addPick(rotatedPool.find((s) => isTvSeries(s.item) && s.geneIds.length > 0) || rotatedPool.find((s) => isTvSeries(s.item)));
  addPick(rotatedPool.find((s) => s.isCrossLanguage && s.geneIds.length > 0) || rotatedPool.find((s) => s.isCrossLanguage));
  for (const g of genes) {
    if (chosen.some((c) => c.geneIds.includes(g.id))) continue;
    addPick(rotatedPool.find((s) => s.geneIds.includes(g.id)));
  }
  for (const s of rotatedPool) addPick(s);

  // Populate accurate reverse links & counts (only counting actual chosen recs!)
  for (const g of genes) {
    g.recKeys = [];
    g.recCount = 0;
  }
  for (const rec of chosen) {
    for (const gid of rec.geneIds) {
      const g = genes.find((x) => x.id === gid);
      if (g && !g.recKeys.includes(rec.key)) {
        g.recKeys.push(rec.key);
        g.recCount = g.recKeys.length;
      }
    }
  }

  return {
    seedMode,
    seeds: activeSeedEntries,
    genes,
    recs: chosen.map(({ total: _t, ...rest }) => rest),
    dominantLanguage,
    crossLanguageLabel,
  };
}
