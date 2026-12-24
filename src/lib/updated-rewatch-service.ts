"use client";

import { tmdbFetch } from "@/lib/tmdb-service";
import { filterSafePublicMovies } from "@/lib/content-safety";
import { getCompositeKey, isTvSeries } from "@/lib/media-identity";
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

export interface LoomGene {
  id: string;
  genreId: number;
  label: string;
  pct: number;
  seedKeys: string[];
  recKeys: string[];
}

export interface LoomRecommendation {
  key: string;
  item: Movie;
  matchPct: number;
  geneIds: string[];
  seedKeys: string[];
  attribution: string;
  isFresh: boolean;
}

export interface TasteLoomData {
  seeds: Movie[];
  genes: LoomGene[];
  recs: LoomRecommendation[];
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

/**
 * Generates genuinely fresh, unowned Movie & TV recommendations connected via
 * Resonance Genes to the user's real watched seeds (no stale hardcoded repeats).
 */
export async function fetchTasteLoomRecommendations(
  libraryMovies: Movie[],
  taste: UserTasteProfile,
  updatedFallback: Movie[] = []
): Promise<TasteLoomData> {
  const ownedKeys = new Set(libraryMovies.map((m) => getCompositeKey(m)));
  const ownedTitles = new Set(
    libraryMovies.map((m) => m.title?.toLowerCase().trim()).filter(Boolean)
  );

  // Up to 4 real seed signals from Recently Watched (or highest-rated library items)
  const watchedSeeds = [...libraryMovies]
    .filter((m) => m.status === "watched")
    .sort((a, b) => {
      const tA = new Date(a.watched_at || a.watched_date || a.updated_date || a.created_date || 0).getTime();
      const tB = new Date(b.watched_at || b.watched_date || b.updated_date || b.created_date || 0).getTime();
      return tB - tA;
    })
    .slice(0, 4);

  const activeSeeds =
    watchedSeeds.length > 0
      ? watchedSeeds
      : [...libraryMovies].slice(0, 3);

  const primaryMovieSeed = activeSeeds.find((m) => !isTvSeries(m)) || null;
  const primaryTvSeed = activeSeeds.find((m) => isTvSeries(m)) || null;
  const topGenreIds = taste.topGenres.slice(0, 2).map((g) => g.id);
  const topLang =
    taste.topLanguages.find((l) => l.code !== "en")?.code || "";
  const recentFloor = `${new Date().getFullYear() - 3}-01-01`;
  const now = todayIso();

  // Build dynamic Resonance Genes from actual seeds
  const geneMap = new Map<number, { label: string; weight: number; seedKeys: Set<string> }>();
  for (const s of activeSeeds) {
    const sk = getCompositeKey(s);
    const w = s.is_favorite ? 3 : typeof s.rating === "number" && s.rating > 0 ? s.rating / 3.5 : 2;
    for (const gid of resolveGenreIds(s)) {
      const prev = geneMap.get(gid) || {
        label: GENRE_GENE_LABEL[gid] || GENRE_ID_TO_NAME.get(gid) || "Cinema",
        weight: 0,
        seedKeys: new Set<string>(),
      };
      prev.weight += w;
      prev.seedKeys.add(sk);
      geneMap.set(gid, prev);
    }
  }

  // Fallback genes from taste profile if seeds lacked genre metadata
  if (geneMap.size === 0) {
    for (const tg of taste.topGenres.slice(0, 4)) {
      geneMap.set(tg.id, {
        label: GENRE_GENE_LABEL[tg.id] || tg.name,
        weight: tg.weight,
        seedKeys: new Set(activeSeeds.slice(0, 1).map(getCompositeKey)),
      });
    }
  }

  const maxWeight = Math.max(1, ...Array.from(geneMap.values()).map((g) => g.weight));
  const genes: LoomGene[] = Array.from(geneMap.entries())
    .sort((a, b) => b[1].weight - a[1].weight)
    .slice(0, 5)
    .map(([genreId, g]) => ({
      id: `g-${genreId}`,
      genreId,
      label: g.label,
      pct: Math.min(99, Math.max(58, Math.round(52 + (g.weight / maxWeight) * 44))),
      seedKeys: Array.from(g.seedKeys),
      recKeys: [],
    }));

  // Parallel multi-signal LIVE queries prioritizing fresh 2023–2026 Movies AND TV Series
  const jobs: Promise<{ res: any; isTv?: boolean; tag: string }>[] = [];
  if (primaryMovieSeed) {
    jobs.push(
      tmdbFetch({ action: "recommendations", id: Number(primaryMovieSeed.tmdb_id || primaryMovieSeed.id) }).then(
        (res) => ({ res, tag: "rec-movie" })
      )
    );
  }
  if (primaryTvSeed) {
    jobs.push(
      tmdbFetch({ action: "tv_recommendations", id: Number(primaryTvSeed.tmdb_id || primaryTvSeed.id) }).then(
        (res) => ({ res, isTv: true, tag: "rec-tv" })
      )
    );
  }
  if (topGenreIds.length > 0) {
    // Fresh genre-matched Movies (2023–2026)
    jobs.push(
      tmdbFetch({
        action: "discover",
        with_genres: topGenreIds.join("|"),
        "primary_release_date.gte": recentFloor,
        "primary_release_date.lte": now,
        sort_by: "popularity.desc",
        min_votes: 60,
        page: 1,
      }).then((res) => ({ res, tag: "fresh-movie-genre" }))
    );
    // Fresh genre-matched TV Series (2023–2026)
    jobs.push(
      tmdbFetch({
        action: "tv_discover",
        with_genres: topGenreIds[0],
        first_air_date_gte: recentFloor,
        sort_by: "popularity.desc",
        min_votes: 30,
        without_genres: "10767|10763",
        page: 1,
      }).then((res) => ({ res, isTv: true, tag: "fresh-tv-genre" }))
    );
  }
  if (topLang) {
    jobs.push(
      tmdbFetch({
        action: "discover",
        language: topLang,
        "primary_release_date.gte": `${new Date().getFullYear() - 4}-01-01`,
        "primary_release_date.lte": now,
        sort_by: "popularity.desc",
        min_votes: 25,
        page: 1,
      }).then((res) => ({ res, tag: "fresh-lang" }))
    );
  }
  // Always include live trending movies & TV so recommendations stay current
  jobs.push(tmdbFetch({ action: "trending", window: "week", page: 1 }).then((res) => ({ res, tag: "trending-movie" })));
  jobs.push(tmdbFetch({ action: "tv_trending", time_window: "week", page: 1 }).then((res) => ({ res, isTv: true, tag: "trending-tv" })));

  const settled = await Promise.allSettled(jobs);
  const candidates: Movie[] = [];
  const seenCand = new Set<string>();

  for (const s of settled) {
    if (s.status !== "fulfilled") continue;
    const raw = Array.isArray(s.value.res?.results) ? s.value.res.results : [];
    for (const item of filterSafePublicMovies(raw as Movie[]) as Movie[]) {
      const m: Movie = s.value.isTv ? { ...item, media_type: "tv" } : item;
      const id = Number(m.tmdb_id || m.id);
      const ck = getCompositeKey(m);
      const title = m.title?.toLowerCase().trim();
      const rd = String(m.release_date || m.first_air_date || "").slice(0, 10);
      if (!id || !m.poster_path || seenCand.has(ck)) continue;
      if (ownedKeys.has(ck)) continue;
      if (title && ownedTitles.has(title)) continue;
      if (rd && rd > now) continue;
      seenCand.add(ck);
      candidates.push(m);
    }
  }

  // Fallback to updated pool if queries returned few unowned items
  for (const m of updatedFallback) {
    const ck = getCompositeKey(m);
    if (!seenCand.has(ck) && !ownedKeys.has(ck)) {
      seenCand.add(ck);
      candidates.push(m);
    }
  }

  // Score favoring freshness (2024–2026), gene resonance, consensus votes, and TV/Movie balance
  const currentYr = new Date().getFullYear();
  const scored = candidates.map((cand) => {
    const cGenres = resolveGenreIds(cand);
    const matchingGenes = genes.filter((g) => cGenres.includes(g.genreId));
    const yr = getYear(cand);
    const freshnessBoost = yr >= currentYr ? 38 : yr >= currentYr - 1 ? 30 : yr >= currentYr - 2 ? 20 : yr >= 2020 ? 10 : 0;
    const voteScore = Math.min(18, Math.log10(Math.max(10, Number(cand.vote_count) || 10)) * 5);
    const ratingWeight = (Number(cand.vote_average) || 6.5) * 3.5;
    const geneBoost = matchingGenes.length * 22;
    const langBoost = topLang && cand.original_language === topLang ? 18 : 0;
    const total = freshnessBoost + voteScore + ratingWeight + geneBoost + langBoost;

    const connectedSeeds = new Set<string>();
    for (const g of matchingGenes) {
      g.seedKeys.forEach((sk) => connectedSeeds.add(sk));
    }
    if (connectedSeeds.size === 0 && activeSeeds[0]) {
      connectedSeeds.add(getCompositeKey(activeSeeds[0]));
    }
    const seedTitles = activeSeeds
      .filter((s) => connectedSeeds.has(getCompositeKey(s)))
      .slice(0, 2)
      .map((s) => s.title);

    const geneIds =
      matchingGenes.length > 0
        ? matchingGenes.map((g) => g.id)
        : genes.slice(0, 1).map((g) => g.id);

    return {
      key: getCompositeKey(cand),
      item: cand,
      total,
      matchPct: Math.min(98, Math.max(74, Math.round(62 + (total / 145) * 34))),
      geneIds,
      seedKeys: Array.from(connectedSeeds),
      attribution:
        seedTitles.length > 0
          ? `Driven by ${seedTitles.join(" & ")}`
          : yr >= currentYr - 1
            ? `New ${yr} release matching your taste`
            : "Aligned with your archive signals",
      isFresh: yr >= currentYr - 1,
    };
  });

  scored.sort((a, b) => b.total - a.total);

  // Pick 3 diverse top recommendations (aim for at least 1 TV series + 1–2 recent movies when available)
  const topMovies = scored.filter((s) => !isTvSeries(s.item));
  const topTv = scored.filter((s) => isTvSeries(s.item));
  const chosen: typeof scored = [];
  const chosenKeys = new Set<string>();
  const addPick = (pick?: (typeof scored)[number]) => {
    if (!pick || chosenKeys.has(pick.key) || chosen.length >= 3) return;
    chosenKeys.add(pick.key);
    chosen.push(pick);
  };
  addPick(topMovies[0]);
  addPick(topTv[0]);
  addPick(topMovies[1]);
  for (const s of scored) addPick(s);

  // Populate reverse links from genes -> recs
  for (const rec of chosen) {
    for (const gid of rec.geneIds) {
      const g = genes.find((x) => x.id === gid);
      if (g && !g.recKeys.includes(rec.key)) g.recKeys.push(rec.key);
    }
  }

  return {
    seeds: activeSeeds,
    genes,
    recs: chosen.map(({ total: _t, ...rest }) => rest),
  };
}
