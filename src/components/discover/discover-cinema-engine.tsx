"use client";

import * as React from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Film,
  Flame,
  Globe,
  Shuffle,
  Sparkles,
  Star,
  Zap,
} from "lucide-react";
import {
  BEST_TABS,
  CINEMA_REGIONS,
  DiscoverActionIcons,
  DiscoverArtwork,
  EXPLORE_COLLECTIONS,
  FRESH_TABS,
  GENRE_OPTIONS,
  INDIAN_TABS,
  MOODS,
  TV_GENRE_OPTIONS,
  WORLD_TABS,
  blendGlobalAndIndian,
  dedupeSafe,
  fetchDiscoverQuery,
  fetchMovieTrending,
  fetchTvQuery,
  formatReleaseLabel,
  getGenres,
  getLangLabel,
  mixMovieAndTv,
} from "@/components/discover/discover-cinema-shared";
import { DoubleFeatureSection } from "@/components/discover/discover-cinema-spotlights";
import { DiscoverCinemaStage } from "@/components/discover/discover-cinema-stage";
import { DiscoverRecommendationBand } from "@/components/discover/discover-recommendation-band";
import { UpdatedRewatchShowcase } from "@/components/shared/updated-rewatch-showcase";
import {
  fetchUpdatedAndRewatchPools,
  type UpdatedAndRewatchPools,
} from "@/lib/updated-rewatch-service";
import { getCompositeKey, isTvSeries } from "@/lib/media-identity";
import { getVerifiedExternalRatings } from "@/lib/external-ratings";
import { useExternalRatingsMap } from "@/lib/use-external-ratings";
import { cn, formatYear } from "@/lib/utils";
import type { Movie } from "@/types";

export interface DiscoverCinemaEngineProps {
  contentType?: "everything" | "movie" | "tv";
  onChangeContentType?: (type: "everything" | "movie" | "tv") => void;
  tvSupported?: boolean;
  tvUnavailableMessage?: string | null;
  personalizedAnchor?: Movie | null;
  personalizedRecs?: Movie[];
  trendingMovies: Movie[];
  acclaimedMovies: Movie[];
  hiddenGemsMovies: Movie[];
  indianMovies: Movie[];
  indianLang: string;
  onSelectIndianLang: (code: string) => void;
  beyondMovies: Movie[];
  beyondSubtitle?: string;
  sciFiMovies: Movie[];
  adrenalineMovies: Movie[];
  comingSoonMovies: Movie[];
  isLoading: boolean;
  isLoadingIndian: boolean;
  watchlistMap: Record<string, Movie>;
  libraryMap: Record<string, Movie>;
  onOpenDetail: (movie: Movie) => void;
  onToggleWatchlist: (movie: Movie) => void;
  onToggleFavorite: (movie: Movie) => void;
  onSelectCategory?: (id: string) => void;
}

function formatDurationMeta(movie: Movie): string {
  if (isTvSeries(movie)) {
    const s = (movie as any).number_of_seasons;
    const e = (movie as any).number_of_episodes;
    if (s && e) return `${s}S · ${e} Eps`;
    if (s) return `${s} Season${s > 1 ? "s" : ""}`;
    return "Series";
  }
  if (typeof movie.runtime === "number" && movie.runtime > 0) {
    return `${movie.runtime} min`;
  }
  return "Feature";
}

function fillDistinct(primary: Movie[], fallback: Movie[], count: number): Movie[] {
  const seen = new Set<string>();
  const out: Movie[] = [];
  for (const list of [primary, fallback]) {
    for (const m of list) {
      if (!m) continue;
      const ck = getCompositeKey(m);
      if (seen.has(ck)) continue;
      seen.add(ck);
      out.push(m);
      if (out.length >= count) return out;
    }
  }
  return out;
}

function renderImdbInline(movie: Movie, className?: string) {
  const { imdb } = getVerifiedExternalRatings(movie);
  if (!imdb) return null;
  return (
    <span className={cn("shrink-0 inline-flex items-center gap-1 font-bold text-[#F4F5F7] tabular-nums", className)}>
      <Star className="h-3 w-3 text-[#F5B942]" fill="currentColor" />
      <span>{imdb.scoreText}</span>
    </span>
  );
}

export function DiscoverCinemaEngine({
  contentType = "everything",
  onChangeContentType,
  tvSupported = false,
  tvUnavailableMessage = null,
  trendingMovies,
  acclaimedMovies,
  hiddenGemsMovies,
  indianMovies,
  indianLang,
  onSelectIndianLang,
  beyondMovies,
  sciFiMovies,
  adrenalineMovies,
  comingSoonMovies,
  isLoading,
  isLoadingIndian,
  watchlistMap,
  libraryMap,
  onOpenDetail,
  onToggleWatchlist,
  onToggleFavorite,
}: DiscoverCinemaEngineProps) {
  const isTvMode = contentType === "tv";
  const showTvBlocked = isTvMode && !tvSupported;

  // TV live feeds (fetched strictly via server /api/tmdb)
  const [tvTrendingWeek, setTvTrendingWeek] = React.useState<Movie[]>([]);
  const [tvTrendingDay, setTvTrendingDay] = React.useState<Movie[]>([]);
  const [tvTopRated, setTvTopRated] = React.useState<Movie[]>([]);
  const [tvOnTheAir, setTvOnTheAir] = React.useState<Movie[]>([]);
  const [tvPopular, setTvPopular] = React.useState<Movie[]>([]);

  // Interactive controls
  const [trendingWindow, setTrendingWindow] = React.useState<"day" | "week">("week");
  const [trendingIdx, setTrendingIdx] = React.useState(0);
  const [movieTrendingDay, setMovieTrendingDay] = React.useState<Movie[]>([]);
  const [indianOffset, setIndianOffset] = React.useState(0);
  const [worldExpandedIdx, setWorldExpandedIdx] = React.useState(0);
  const freshRailRef = React.useRef<HTMLDivElement>(null);

  // Center Stage 5-mode dock state
  const cacheRef = React.useRef<Map<string, Movie[]>>(new Map());
  const [mode, setMode] = React.useState<"mood" | "surprise" | "genre" | "cinema" | "quick">("mood");
  const [selectedMood, setSelectedMood] = React.useState(MOODS[0]);
  const [selectedGenre, setSelectedGenre] = React.useState(GENRE_OPTIONS[0]);
  const [selectedCinema, setSelectedCinema] = React.useState(CINEMA_REGIONS[0]);
  const [quickPrompt, setQuickPrompt] = React.useState<"unexpected" | "under_2h" | "hidden_gem">("under_2h");
  const [canvasResults, setCanvasResults] = React.useState<Movie[]>([]);
  const [canvasLoading, setCanvasLoading] = React.useState(false);

  // Surprise Me controls
  const [surpriseGenre, setSurpriseGenre] = React.useState("");
  const [surpriseLang, setSurpriseLang] = React.useState("");
  const [surpriseMinRating, setSurpriseMinRating] = React.useState(7.5);
  const [surpriseFilm, setSurpriseFilm] = React.useState<Movie | null>(null);
  const [surpriseLoading, setSurpriseLoading] = React.useState(false);

  // Section tabs
  const [bestTab, setBestTab] = React.useState(BEST_TABS[0].id);
  const [freshTab, setFreshTab] = React.useState(FRESH_TABS[0].id);
  const [worldTab, setWorldTab] = React.useState(WORLD_TABS[0]);
  const [exploreCol, setExploreCol] = React.useState(EXPLORE_COLLECTIONS[0]);

  // Lazy cached section feeds
  const [intlMasterpieces, setIntlMasterpieces] = React.useState<Movie[]>([]);
  const [newReleases, setNewReleases] = React.useState<Movie[]>([]);
  const [under120Films, setUnder120Films] = React.useState<Movie[]>([]);
  const [worldCache, setWorldCache] = React.useState<Record<string, Movie[]>>({});
  const [worldLoading, setWorldLoading] = React.useState(false);
  const [showcasePools, setShowcasePools] = React.useState<UpdatedAndRewatchPools | null>(null);
  const [showcaseLoading, setShowcaseLoading] = React.useState(true);

  // Initial TV loads
  React.useEffect(() => {
    if (!tvSupported || contentType === "movie") return;
    if (tvTrendingWeek.length > 0 && tvTopRated.length > 0) return;
    let cancelled = false;
    Promise.all([
      fetchTvQuery("tv_trending", { time_window: "week" }),
      fetchTvQuery("tv_top_rated"),
      fetchTvQuery("tv_on_the_air"),
      fetchTvQuery("tv_popular"),
    ]).then(([tr, top, air, pop]) => {
      if (cancelled) return;
      setTvTrendingWeek(tr);
      setTvTopRated(top);
      setTvOnTheAir(air);
      setTvPopular(pop);
    });
    return () => {
      cancelled = true;
    };
  }, [tvSupported, contentType, tvTrendingWeek.length, tvTopRated.length]);

  // Lazy Today trending fetch
  React.useEffect(() => {
    if (trendingWindow !== "day") return;
    let cancelled = false;
    const jobs: Promise<void>[] = [];
    if (!isTvMode && movieTrendingDay.length === 0) {
      jobs.push(
        fetchMovieTrending("day").then((res) => {
          if (!cancelled && res.length > 0) setMovieTrendingDay(res);
        })
      );
    }
    if (tvSupported && contentType !== "movie" && tvTrendingDay.length === 0) {
      jobs.push(
        fetchTvQuery("tv_trending", { time_window: "day" }).then((res) => {
          if (!cancelled && res.length > 0) setTvTrendingDay(res);
        })
      );
    }
    if (jobs.length) void Promise.all(jobs);
    return () => {
      cancelled = true;
    };
  }, [trendingWindow, isTvMode, contentType, tvSupported, movieTrendingDay.length, tvTrendingDay.length]);

  // Reset pagination indices cleanly
  React.useEffect(() => {
    setTrendingIdx(0);
  }, [trendingWindow, contentType]);

  React.useEffect(() => {
    setIndianOffset(0);
  }, [indianLang, contentType]);

  React.useEffect(() => {
    setWorldExpandedIdx(0);
  }, [worldTab.id, contentType]);

  const todayIso = React.useMemo(() => new Date().toISOString().slice(0, 10), []);
  const onlyReleased = React.useCallback(
    (items: Movie[]) =>
      items.filter((m) => {
        const rd = String(m.release_date || m.first_air_date || "").slice(0, 10);
        return !rd || rd <= todayIso;
      }),
    [todayIso]
  );

  // Normalized safe pools
  const safeTrending = React.useMemo(() => dedupeSafe(trendingMovies, 18), [trendingMovies]);
  const safeAcclaimed = React.useMemo(() => dedupeSafe(onlyReleased(acclaimedMovies), 18), [acclaimedMovies, onlyReleased]);
  const safeGems = React.useMemo(() => dedupeSafe(onlyReleased(hiddenGemsMovies), 18), [hiddenGemsMovies, onlyReleased]);
  const safeIndian = React.useMemo(() => dedupeSafe(onlyReleased(indianMovies), 16), [indianMovies, onlyReleased]);
  const safeBeyond = React.useMemo(() => dedupeSafe(beyondMovies, 16), [beyondMovies]);
  const safeSciFi = React.useMemo(() => dedupeSafe(sciFiMovies, 16), [sciFiMovies]);
  const safeAdrenaline = React.useMemo(() => dedupeSafe(adrenalineMovies, 16), [adrenalineMovies]);
  const safeComingSoon = React.useMemo(() => dedupeSafe(comingSoonMovies, 14), [comingSoonMovies]);

  const safeTvWeek = React.useMemo(() => dedupeSafe(tvTrendingWeek, 18), [tvTrendingWeek]);
  const safeTvDay = React.useMemo(() => dedupeSafe(tvTrendingDay, 18), [tvTrendingDay]);
  const safeTvTop = React.useMemo(() => dedupeSafe(tvTopRated, 18), [tvTopRated]);
  const safeTvAir = React.useMemo(() => dedupeSafe(tvOnTheAir, 18), [tvOnTheAir]);
  const safeTvPop = React.useMemo(() => dedupeSafe(tvPopular, 18), [tvPopular]);

  const tvPool = React.useMemo(
    () => dedupeSafe([...safeTvWeek, ...safeTvTop, ...safeTvPop, ...safeTvAir], 36),
    [safeTvWeek, safeTvTop, safeTvPop, safeTvAir]
  );

  const movieBlendedPool = React.useMemo(
    () => blendGlobalAndIndian([...safeTrending, ...safeAcclaimed, ...safeSciFi], safeIndian, 36),
    [safeTrending, safeAcclaimed, safeSciFi, safeIndian]
  );

  const blendedPool = React.useMemo(() => {
    if (isTvMode) return tvSupported ? tvPool : [];
    if (contentType === "everything" && tvSupported && tvPool.length > 0) {
      return mixMovieAndTv(movieBlendedPool, tvPool, 36);
    }
    return movieBlendedPool;
  }, [isTvMode, contentType, tvSupported, tvPool, movieBlendedPool]);

  const activeGenreOptions = isTvMode ? TV_GENRE_OPTIONS : GENRE_OPTIONS;
  const activeGenre =
    activeGenreOptions.find((g) => g.id === selectedGenre.id) || activeGenreOptions[0];

  // Center Stage dynamic TMDB fetch (fetches 6, displays 1 tall lead + 2x2 companion bento = 5 distinct titles)
  React.useEffect(() => {
    if (showTvBlocked || mode === "surprise") return;
    let cancelled = false;
    const load = async () => {
      let key = "";
      let res: Movie[] = [];

      if (isTvMode) {
        if (mode === "mood") {
          key = `tv:mood:${selectedMood.id}`;
          if (cacheRef.current.has(key)) {
            setCanvasLoading(false);
            return setCanvasResults(cacheRef.current.get(key)!);
          }
          setCanvasLoading(true);
          res = await fetchTvQuery("tv_discover", {
            with_genres: selectedMood.genres
              .replace(/\b28\b/g, "10759")
              .replace(/\b878\b/g, "10765")
              .replace(/\b14\b/g, "10765"),
            without_genres: "10767|10763",
            sort_by: "popularity.desc",
            min_votes: 80,
          });
        } else if (mode === "genre") {
          key = `tv:genre:${activeGenre.id}`;
          if (cacheRef.current.has(key)) {
            setCanvasLoading(false);
            return setCanvasResults(cacheRef.current.get(key)!);
          }
          setCanvasLoading(true);
          res = await fetchTvQuery("tv_discover", {
            with_genres: activeGenre.id,
            without_genres: "10767|10763",
            sort_by: "popularity.desc",
            min_votes: 60,
          });
        } else if (mode === "cinema") {
          key = `tv:cinema:${selectedCinema.id}`;
          if (cacheRef.current.has(key)) {
            setCanvasLoading(false);
            return setCanvasResults(cacheRef.current.get(key)!);
          }
          setCanvasLoading(true);
          res = await fetchTvQuery("tv_discover", {
            language: selectedCinema.lang || undefined,
            without_genres: "10767|10763",
            sort_by: "popularity.desc",
            min_votes: selectedCinema.lang && selectedCinema.lang !== "en" ? 15 : 80,
          });
        } else {
          key = `tv:quick:${quickPrompt}`;
          if (cacheRef.current.has(key)) {
            setCanvasLoading(false);
            return setCanvasResults(cacheRef.current.get(key)!);
          }
          setCanvasLoading(true);
          res =
            quickPrompt === "hidden_gem"
              ? await fetchTvQuery("tv_discover", { sort_by: "vote_average.desc", min_votes: 80, max_votes: 1000, without_genres: "10767|10763" })
              : quickPrompt === "under_2h"
                ? safeTvTop.slice(0, 6)
                : await fetchTvQuery("tv_discover", { with_genres: "9648|10765", sort_by: "vote_average.desc", min_votes: 120, without_genres: "10767|10763" });
        }
      } else {
        let params: Record<string, any> = {};
        if (mode === "mood") {
          key = `m:mood:${selectedMood.id}`;
          params = { with_genres: selectedMood.genres, sort_by: "popularity.desc", min_votes: 200 };
        } else if (mode === "genre") {
          key = `m:genre:${activeGenre.id}`;
          params = { with_genres: activeGenre.id, sort_by: "popularity.desc", min_votes: 200 };
        } else if (mode === "cinema") {
          key = `m:cinema:${selectedCinema.id}`;
          params = {
            language: selectedCinema.lang || undefined,
            sort_by: "popularity.desc",
            min_votes: selectedCinema.lang && selectedCinema.lang !== "en" ? 30 : 250,
          };
        } else if (quickPrompt === "hidden_gem") {
          if (safeGems.length >= 6) {
            setCanvasLoading(false);
            return setCanvasResults(safeGems.slice(0, 6));
          }
          key = "m:quick:hidden_gem";
          params = { sort_by: "vote_average.desc", min_votes: 80, max_votes: 900 };
        } else if (quickPrompt === "under_2h") {
          key = "m:quick:under_2h";
          params = { max_runtime: 120, sort_by: "vote_average.desc", min_votes: 1200 };
        } else {
          key = "m:quick:unexpected";
          params = { with_genres: "9648|878|14", sort_by: "vote_average.desc", min_votes: 150, max_votes: 2500 };
        }
        if (cacheRef.current.has(key)) {
          setCanvasLoading(false);
          return setCanvasResults(cacheRef.current.get(key)!);
        }
        setCanvasLoading(true);
        const raw = await fetchDiscoverQuery(params);
        res =
          mode === "mood" || mode === "genre"
            ? blendGlobalAndIndian(
                raw,
                safeIndian.filter((m) =>
                  mode === "genre" ? ((m as any).genre_ids || []).includes(Number(activeGenre.id)) : true
                ),
                6
              )
            : raw;
      }

      if (cancelled) return;
      const finalItems = res.slice(0, 6);
      if (finalItems.length > 0) {
        cacheRef.current.set(key, finalItems);
        setCanvasResults(finalItems);
      } else {
        setCanvasResults(blendedPool.slice(0, 6));
      }
      setCanvasLoading(false);
    };

    void load();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [contentType, tvSupported, mode, selectedMood.id, activeGenre.id, selectedCinema.id, quickPrompt]);

  // Lazy International Masterpieces
  React.useEffect(() => {
    if (isTvMode || (bestTab !== "intl_masterpiece" && exploreCol.id !== "intl") || intlMasterpieces.length > 0) return;
    let cancelled = false;
    fetchDiscoverQuery({
      language: "ko|ja|fr|es|de|it|hi|ta|ml|te",
      sort_by: "vote_average.desc",
      min_votes: 600,
    }).then((res) => {
      if (!cancelled && res.length > 0) setIntlMasterpieces(res);
    });
    return () => {
      cancelled = true;
    };
  }, [isTvMode, bestTab, exploreCol.id, intlMasterpieces.length]);

  // Lazy New Releases
  React.useEffect(() => {
    if (isTvMode || freshTab !== "new_release" || newReleases.length > 0) return;
    let cancelled = false;
    fetchDiscoverQuery({ sort_by: "primary_release_date.desc", min_votes: 40 }).then((res) => {
      if (!cancelled) {
        const released = res.filter((m) => !m.release_date || m.release_date <= todayIso);
        setNewReleases(released.length >= 4 ? released.slice(0, 12) : res.slice(0, 12));
      }
    });
    return () => {
      cancelled = true;
    };
  }, [isTvMode, freshTab, newReleases.length, todayIso]);

  // Lazy Under 120 Minutes
  React.useEffect(() => {
    if (isTvMode || exploreCol.id !== "under_120" || under120Films.length > 0) return;
    let cancelled = false;
    fetchDiscoverQuery({ max_runtime: 120, sort_by: "vote_average.desc", min_votes: 1200 }).then((res) => {
      if (!cancelled && res.length > 0) setUnder120Films(res);
    });
    return () => {
      cancelled = true;
    };
  }, [isTvMode, exploreCol.id, under120Films.length]);

  // Updated 2025-26 & High Repeat Value showcase pool (moved from Dashboard)
  React.useEffect(() => {
    let cancelled = false;
    setShowcaseLoading(true);
    fetchUpdatedAndRewatchPools()
      .then((res) => {
        if (!cancelled) setShowcasePools(res);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setShowcaseLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Lazy World Cinema regional tabs
  React.useEffect(() => {
    if (showTvBlocked) return;
    const cacheKey = `${isTvMode ? "tv" : "m"}:${worldTab.id}`;
    if (worldCache[cacheKey]?.length) return;
    let cancelled = false;
    setWorldLoading(true);
    const req = isTvMode
      ? fetchTvQuery("tv_discover", {
          language: worldTab.lang,
          sort_by: "vote_average.desc",
          min_votes: worldTab.id === "en" ? 600 : 250,
          without_genres: "10767|10763",
        })
      : fetchDiscoverQuery({
          language: worldTab.lang,
          sort_by: "vote_average.desc",
          min_votes: worldTab.id === "en" ? 4500 : 1200,
        });
    req
      .then((res) => {
        if (!cancelled && res.length > 0) {
          const vetted = res.filter((m) => {
            const rd = String(m.release_date || m.first_air_date || "").slice(0, 10);
            if (rd && rd > todayIso) return false;
            return (Number(m.vote_count) || 0) >= (isTvMode ? 150 : 600);
          });
          const sorted = (vetted.length >= 4 ? vetted : res)
            .slice()
            .sort((a, b) => {
              const scoreA = (Number(a.vote_average) || 0) * Math.log10(Math.max(10, Number(a.vote_count) || 10));
              const scoreB = (Number(b.vote_average) || 0) * Math.log10(Math.max(10, Number(b.vote_count) || 10));
              return scoreB - scoreA;
            });
          setWorldCache((prev) => ({ ...prev, [cacheKey]: sorted.slice(0, 8) }));
        }
      })
      .finally(() => {
        if (!cancelled) setWorldLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isTvMode, showTvBlocked, worldTab.id, worldTab.lang, worldCache, todayIso]);

  const handleSpinSurprise = async () => {
    if (showTvBlocked) return;
    setSurpriseLoading(true);
    try {
      const params: Record<string, any> = {
        sort_by: "vote_average.desc",
        min_rating: surpriseMinRating,
        min_votes: surpriseLang && surpriseLang !== "en" ? 20 : isTvMode ? 120 : 250,
        page: Math.floor(Math.random() * 3) + 1,
      };
      if (surpriseGenre) params.with_genres = surpriseGenre;
      if (surpriseLang) params.language = surpriseLang;
      const pool = isTvMode
        ? await fetchTvQuery("tv_discover", params)
        : await fetchDiscoverQuery(params);
      const candidates = pool.length > 0 ? pool : blendedPool;
      if (candidates.length > 0) {
        const currKey = surpriseFilm ? getCompositeKey(surpriseFilm) : "";
        const filtered = candidates.filter((m) => getCompositeKey(m) !== currKey);
        const pickFrom = filtered.length > 0 ? filtered : candidates;
        setSurpriseFilm(pickFrom[Math.floor(Math.random() * pickFrom.length)]);
      }
    } finally {
      setSurpriseLoading(false);
    }
  };

  // Stage 1: 5 distinct titles (1 tall spotlight + 2x2 generous visual bento cards)
  const stageItems = React.useMemo(() => {
    if (showTvBlocked) return [];
    const primary =
      mode === "surprise" && surpriseFilm
        ? [surpriseFilm, ...canvasResults, ...blendedPool]
        : canvasResults.length > 0
          ? canvasResults
          : blendedPool;
    return fillDistinct(primary, blendedPool, 5);
  }, [showTvBlocked, mode, surpriseFilm, canvasResults, blendedPool]);

  // Stage 2: Trending Cinema Top 10 (#01-#06 split-deck + #07-#10 rising strip)
  const trendingItems = React.useMemo(() => {
    if (showTvBlocked) return [];
    const movieSrc = trendingWindow === "day" && movieTrendingDay.length > 0 ? movieTrendingDay : safeTrending;
    const tvSrc = trendingWindow === "day" && safeTvDay.length > 0 ? safeTvDay : safeTvWeek;
    const combined = isTvMode
      ? tvSrc
      : contentType === "everything" && tvSupported && tvSrc.length > 0
        ? mixMovieAndTv(movieSrc, tvSrc, 12)
        : movieSrc;
    return fillDistinct(combined, blendedPool, 10);
  }, [showTvBlocked, trendingWindow, movieTrendingDay, safeTrending, safeTvDay, safeTvWeek, isTvMode, contentType, tvSupported, blendedPool]);

  // Stage 3: Indian Cinema (strictly 5 languages, paginated 4-item adaptive exhibition wall)
  const indianPool = React.useMemo(() => {
    if (isTvMode) return [];
    return safeIndian;
  }, [isTvMode, safeIndian]);

  const indianWindow = React.useMemo(() => {
    const total = indianPool.length;
    if (total === 0) return [];
    const count = Math.min(4, total);
    const start = indianOffset % total;
    const list: Movie[] = [];
    for (let i = 0; i < count; i += 1) {
      list.push(indianPool[(start + i) % total]);
    }
    return list;
  }, [indianPool, indianOffset]);

  // Stage 4: Best Movies & TV Series (STRICTLY 10 TOTAL: 5+5 in All mode)
  const rankedFilms = React.useMemo(() => {
    const score = (m: Movie) => {
      const rating = Number(m.vote_average) || 0;
      const votes = Math.max(10, Number((m as any).vote_count) || 10);
      return rating * Math.log10(votes);
    };
    const sortByQuality = (list: Movie[], minVotes: number) => {
      const vetted = list.filter((m) => (Number((m as any).vote_count) || 0) >= minVotes);
      const pool = vetted.length >= 5 ? vetted : list;
      return [...pool].sort((a, b) => score(b) - score(a));
    };

    if (isTvMode) {
      if (!tvSupported) return [];
      const src =
        bestTab === "top_rated"
          ? safeTvTop
          : bestTab === "acclaimed"
            ? [...safeTvTop].reverse()
            : bestTab === "hidden_gem"
              ? safeTvAir
              : safeTvPop;
      return fillDistinct(sortByQuality(src, 200), tvPool, 10);
    }

    const movieSrc: Movie[] =
      bestTab === "top_rated"
        ? blendGlobalAndIndian(safeAcclaimed, safeIndian, 18)
        : bestTab === "acclaimed"
          ? blendGlobalAndIndian([...safeAcclaimed].reverse(), safeGems, 18)
          : bestTab === "hidden_gem"
            ? safeGems
            : intlMasterpieces.length > 0
              ? intlMasterpieces
              : safeIndian;
    const sortedMovies = sortByQuality(movieSrc, bestTab === "hidden_gem" ? 150 : 600);

    if (contentType === "everything" && tvSupported && safeTvTop.length > 0) {
      const sortedTv = sortByQuality(
        bestTab === "hidden_gem" ? safeTvAir : safeTvTop,
        bestTab === "hidden_gem" ? 120 : 400
      );
      const top5M = fillDistinct(sortedMovies, movieBlendedPool, 5);
      const top5T = fillDistinct(sortedTv, tvPool, 5);
      return [...top5M, ...top5T].sort((a, b) => score(b) - score(a)).slice(0, 10);
    }
    return fillDistinct(sortedMovies, movieBlendedPool, 10);
  }, [isTvMode, contentType, tvSupported, bestTab, safeTvTop, safeTvAir, safeTvPop, safeAcclaimed, safeIndian, safeGems, intlMasterpieces, movieBlendedPool, tvPool]);

  // Stage 5: Fresh & Upcoming horizontal 16:9 stills
  const freshItems = React.useMemo(() => {
    if (isTvMode) {
      if (!tvSupported) return [];
      const src = freshTab === "trending" ? safeTvWeek : freshTab === "new_release" ? safeTvAir : safeTvPop;
      return fillDistinct(src, tvPool, 8);
    }
    const base =
      freshTab === "trending"
        ? blendGlobalAndIndian(safeTrending, safeIndian, 10)
        : freshTab === "new_release"
          ? (newReleases.length > 0 ? newReleases : safeTrending)
          : safeComingSoon;
    const combined =
      contentType === "everything" && tvSupported && safeTvWeek.length > 0
        ? mixMovieAndTv(base, freshTab === "new_release" ? safeTvAir : safeTvWeek, 10)
        : base;
    return fillDistinct(combined, blendedPool, 8);
  }, [isTvMode, contentType, tvSupported, freshTab, safeTvWeek, safeTvAir, safeTvPop, safeTrending, safeIndian, newReleases, safeComingSoon, blendedPool, tvPool]);

  // Stage 6: World Cinema 5-slice accordion
  const worldKey = `${isTvMode ? "tv" : "m"}:${worldTab.id}`;
  const worldItems = React.useMemo(() => {
    const cached = worldCache[worldKey] || [];
    return fillDistinct(cached, blendedPool, 5);
  }, [worldCache, worldKey, blendedPool]);

  // Stage 8: More to Explore (6 visual collection covers + 6-col poster shelf)
  const collectionMap = React.useMemo(() => {
    const getItemsFor = (id: string): Movie[] => {
      if (isTvMode) {
        if (!tvSupported) return [];
        if (id === "under_120") return fillDistinct(safeTvAir, tvPool, 6);
        if (id === "decades") return fillDistinct([...safeTvTop].sort((a, b) => (a.release_date || "").localeCompare(b.release_date || "")), tvPool, 6);
        if (id === "intl") return fillDistinct(safeTvTop, tvPool, 6);
        return fillDistinct(safeTvWeek, tvPool, 6);
      }
      if (id === "director") return fillDistinct(blendGlobalAndIndian(safeAcclaimed, safeBeyond, 12), blendedPool, 6);
      if (id === "under_120") return fillDistinct(under120Films.length > 0 ? under120Films : safeGems, blendedPool, 6);
      if (id === "cult") return fillDistinct(safeGems, blendedPool, 6);
      if (id === "weekend") return fillDistinct(blendGlobalAndIndian(safeAdrenaline, safeSciFi, 12), blendedPool, 6);
      if (id === "decades") return fillDistinct([...safeAcclaimed].sort((a, b) => (a.release_date || "9999").localeCompare(b.release_date || "9999")), blendedPool, 6);
      return fillDistinct(intlMasterpieces.length > 0 ? intlMasterpieces : safeIndian, blendedPool, 6);
    };
    const out: Record<string, Movie[]> = {};
    for (const col of EXPLORE_COLLECTIONS) out[col.id] = getItemsFor(col.id);
    return out;
  }, [isTvMode, tvSupported, safeTvAir, safeTvTop, safeTvWeek, tvPool, safeAcclaimed, safeBeyond, under120Films, safeGems, safeAdrenaline, safeSciFi, intlMasterpieces, safeIndian, blendedPool]);

  const activeExploreItems = collectionMap[exploreCol.id] || blendedPool.slice(0, 6);

  // Hydrate verified IMDb ratings in one shared batch hook
  const visibleForRatings = React.useMemo(
    () => [
      ...stageItems,
      ...trendingItems,
      ...indianWindow,
      ...rankedFilms,
      ...freshItems,
      ...worldItems,
      ...activeExploreItems,
    ],
    [stageItems, trendingItems, indianWindow, rankedFilms, freshItems, worldItems, activeExploreItems]
  );
  const { enrichMovie: enrichRating } = useExternalRatingsMap(visibleForRatings);

  const ratedStage = React.useMemo(() => stageItems.map(enrichRating), [stageItems, enrichRating]);
  const ratedTrending = React.useMemo(() => trendingItems.map(enrichRating), [trendingItems, enrichRating]);
  const ratedIndian = React.useMemo(() => indianWindow.map(enrichRating), [indianWindow, enrichRating]);
  const ratedRanked = React.useMemo(() => rankedFilms.map(enrichRating), [rankedFilms, enrichRating]);
  const ratedFresh = React.useMemo(() => freshItems.map(enrichRating), [freshItems, enrichRating]);
  const ratedWorld = React.useMemo(() => worldItems.map(enrichRating), [worldItems, enrichRating]);
  const ratedExplore = React.useMemo(() => activeExploreItems.map(enrichRating), [activeExploreItems, enrichRating]);

  const activeAccent =
    mode === "mood"
      ? selectedMood.accent
      : mode === "surprise"
        ? "#F5B942"
        : mode === "genre"
          ? "#38BDF8"
          : mode === "cinema"
            ? "#34D399"
            : "#C084FC";

  const contextEyebrow =
    mode === "mood"
      ? selectedMood.id
      : mode === "surprise"
        ? "Surprise Pick"
        : mode === "genre"
          ? activeGenre.label
          : mode === "cinema"
            ? selectedCinema.label
            : quickPrompt === "unexpected"
              ? "Something Unexpected"
              : quickPrompt === "under_2h"
                ? isTvMode
                  ? "Prestige Mini-Series"
                  : "Under 2 Hours"
                : "Hidden Gem";

  const contextNote =
    mode === "mood"
      ? selectedMood.note
      : mode === "surprise"
        ? "Hand-picked to your preferences — shuffle anytime for a fresh recommendation."
        : mode === "genre"
          ? `Essential ${activeGenre.label.toLowerCase()} cinema and television selected for impact.`
          : mode === "cinema"
            ? `Defining voices from ${selectedCinema.label} cinema.`
            : quickPrompt === "unexpected"
              ? "Genre-bending and surreal storytelling off the usual path."
              : quickPrompt === "under_2h"
                ? isTvMode
                  ? "Complete, tightly paced series built for one clean weekend."
                  : "Masterworks you can finish cleanly under two hours."
                : "Acclaimed under-the-radar titles worth seeking out.";

  const deckItems = ratedTrending.slice(0, 6);
  const risingItems = ratedTrending.slice(6, 10);
  const safeTrendingIdx = deckItems.length > 0 ? trendingIdx % deckItems.length : 0;
  const spotlightItem = deckItems[safeTrendingIdx] || null;

  const activeIndianTab = INDIAN_TABS.find((t) => t.code === indianLang) || INDIAN_TABS[0];
  const indianLead = ratedIndian[0] || null;
  const indianCompanions = ratedIndian.slice(1);
  const canStepIndian = indianPool.length > 4;

  return (
    <div className="mx-auto max-w-[1400px] space-y-12 pb-16">
      {/* ================================================================= */}
      {/* 1. DISCOVERY CENTER STAGE — KINETIC 5-SLICE CINEMA APERTURE       */}
      {/* ================================================================= */}
      <DiscoverCinemaStage
        items={ratedStage}
        isLoading={canvasLoading || isLoading}
        isTvMode={isTvMode}
        showTvBlocked={showTvBlocked}
        tvUnavailableMessage={tvUnavailableMessage}
        contentType={contentType}
        onChangeContentType={onChangeContentType}
        mode={mode}
        onChangeMode={setMode}
        selectedMood={selectedMood}
        onSelectMood={setSelectedMood}
        activeGenreOptions={activeGenreOptions}
        activeGenre={activeGenre}
        onSelectGenre={setSelectedGenre}
        selectedCinema={selectedCinema}
        onSelectCinema={setSelectedCinema}
        quickPrompt={quickPrompt}
        onSelectQuickPrompt={setQuickPrompt}
        surpriseGenre={surpriseGenre}
        onChangeSurpriseGenre={setSurpriseGenre}
        surpriseLang={surpriseLang}
        onChangeSurpriseLang={setSurpriseLang}
        surpriseMinRating={surpriseMinRating}
        onChangeSurpriseMinRating={setSurpriseMinRating}
        surpriseLoading={surpriseLoading}
        onSpinSurprise={handleSpinSurprise}
        contextEyebrow={contextEyebrow}
        contextNote={contextNote}
        watchlistMap={watchlistMap}
        libraryMap={libraryMap}
        onOpenDetail={onOpenDetail}
        onToggleWatchlist={onToggleWatchlist}
        onToggleFavorite={onToggleFavorite}
      />

      {!showTvBlocked && (
        <>
          {/* ================================================================= */}
          {/* 2. TRENDING CINEMA — SPLIT-DECK (#01–#06) + RISING STRIP (#07–#10) */}
          {/* ================================================================= */}
          {spotlightItem && (
            <section aria-label="Trending Cinema">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
                <div>
                  <p className="inline-flex items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-[0.22em] text-[#8B94A8]">
                    <Flame className="h-3.5 w-3.5 text-[#F5B942]" />
                    <span>Global Momentum</span>
                  </p>
                  <h2 className="mt-1 font-heading text-2xl sm:text-3xl font-extrabold tracking-tight text-[#F4F5F7]">
                    {isTvMode ? "Trending Series" : "Trending Cinema"}
                  </h2>
                </div>

                <div
                  role="tablist"
                  aria-label="Trending Time Window"
                  className="inline-flex self-start sm:self-auto rounded-full bg-[#0F1420] p-1"
                >
                  {[
                    { id: "day" as const, label: "Today" },
                    { id: "week" as const, label: "This Week" },
                  ].map((w) => {
                    const active = trendingWindow === w.id;
                    return (
                      <button
                        key={w.id}
                        role="tab"
                        aria-selected={active}
                        data-testid={`trending-window-${w.id}`}
                        type="button"
                        onClick={() => setTrendingWindow(w.id)}
                        className={cn(
                          "rounded-full px-4 py-1.5 text-xs font-semibold transition-colors cursor-pointer",
                          active ? "bg-[#F4F5F7] text-[#07090E]" : "text-[#8B94A8] hover:text-[#F4F5F7]"
                        )}
                      >
                        {w.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Height-Matched 12-Col Split-Deck (#01–#06) */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
                <div className="lg:col-span-5 flex flex-col justify-between gap-2">
                  {deckItems.map((item, idx) => {
                    const ck = getCompositeKey(item);
                    const isActive = idx === safeTrendingIdx;
                    const genres = getGenres(item, 2);
                    return (
                      <div
                        key={ck}
                        onMouseEnter={() => setTrendingIdx(idx)}
                        onFocus={() => setTrendingIdx(idx)}
                        onClick={(e) => {
                          if ((e.target as HTMLElement)?.closest("button, a")) return;
                          if (isActive) onOpenDetail(item);
                          else setTrendingIdx(idx);
                        }}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.target !== e.currentTarget) return;
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            if (isActive) onOpenDetail(item);
                            else setTrendingIdx(idx);
                          }
                        }}
                        className={cn(
                          "group relative overflow-hidden rounded-xl flex items-center gap-3.5 px-3.5 py-3 cursor-pointer transition-colors",
                          isActive ? "bg-[#151C2C]" : "bg-[#0B0F17] hover:bg-[#111726]"
                        )}
                      >
                        <span
                          className={cn(
                            "w-6 shrink-0 font-mono text-sm font-extrabold tabular-nums transition-colors",
                            isActive ? "text-[#F5B942]" : "text-[#5A6378] group-hover:text-[#CBD2E0]"
                          )}
                        >
                          {String(idx + 1).padStart(2, "0")}
                        </span>

                        <div className="w-10 h-14 shrink-0 rounded-md overflow-hidden bg-[#0E121B]">
                          <DiscoverArtwork movie={item} aspect="poster" showOverlay={false} className="h-full w-full aspect-auto" />
                        </div>

                        <div className="min-w-0 flex-1">
                          <h3 className={cn("text-sm font-bold truncate", isActive ? "text-[#F4F5F7]" : "text-[#DCE1EB] group-hover:text-[#F4F5F7]")}>
                            {item.title}
                          </h3>
                          <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-[#9BA4B8] truncate">
                            {genres.length > 0 && (
                              <>
                                <span className="font-semibold text-[#CBD2E0] truncate">
                                  {genres.join(", ")}
                                </span>
                                <span className="opacity-35">·</span>
                              </>
                            )}
                            <span className="shrink-0">{formatYear(item.release_date || item.first_air_date) || "Cinema"}</span>
                            <span className="opacity-35">·</span>
                            <span className="truncate">{getLangLabel(item)}</span>
                          </div>
                        </div>

                        <DiscoverActionIcons
                          movie={item}
                          inWatchlist={Boolean(watchlistMap[ck])}
                          inFavorite={Boolean(libraryMap[ck]?.is_favorite)}
                          onToggleWatchlist={onToggleWatchlist}
                          onToggleFavorite={onToggleFavorite}
                          className="hidden sm:flex shrink-0"
                        />

                        {renderImdbInline(item, "text-xs")}
                      </div>
                    );
                  })}
                </div>

                {/* Right 7 Cols: Theatrical Spotlight Canvas */}
                <article
                  role="button"
                  tabIndex={0}
                  onClick={(e) => {
                    if ((e.target as HTMLElement)?.closest("button, a")) return;
                    onOpenDetail(spotlightItem);
                  }}
                  onKeyDown={(e) => {
                    if (e.target !== e.currentTarget) return;
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      onOpenDetail(spotlightItem);
                    }
                  }}
                  className="group relative lg:col-span-7 min-h-[380px] lg:min-h-full rounded-2xl overflow-hidden bg-[#0B0F17] cursor-pointer shadow-[0_28px_72px_-26px_rgba(0,0,0,0.95)]"
                >
                  <div className="absolute inset-0">
                    <DiscoverArtwork movie={spotlightItem} aspect="still" imageSize="w780" loading="eager" showOverlay={false} className="h-full w-full aspect-auto" />
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0"
                      style={{
                        background:
                          "linear-gradient(180deg, rgba(7,9,14,0.22) 0%, rgba(7,9,14,0.45) 45%, rgba(7,9,14,0.95) 100%), linear-gradient(90deg, rgba(7,9,14,0.88) 0%, rgba(7,9,14,0.35) 55%, rgba(7,9,14,0.12) 100%)",
                      }}
                    />
                  </div>

                  <DiscoverActionIcons
                    movie={spotlightItem}
                    inWatchlist={Boolean(watchlistMap[getCompositeKey(spotlightItem)])}
                    inFavorite={Boolean(libraryMap[getCompositeKey(spotlightItem)]?.is_favorite)}
                    onToggleWatchlist={onToggleWatchlist}
                    onToggleFavorite={onToggleFavorite}
                    className="absolute top-3.5 right-3.5 z-20"
                  />

                  <div className="relative z-10 flex h-full flex-col justify-between p-6 sm:p-8">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center rounded-full bg-[#F5B942] px-3 py-1 text-[10.5px] font-extrabold uppercase tracking-[0.14em] text-[#07090E]">
                        #{String(safeTrendingIdx + 1).padStart(2, "0")} Trending
                      </span>
                      <span className="rounded-full bg-[#07090E]/70 backdrop-blur-md px-2.5 py-1 text-[10.5px] font-semibold uppercase text-[#E5E7EB]">
                        {isTvSeries(spotlightItem) ? "TV Series" : "Feature Film"}
                      </span>
                    </div>

                    <div className="flex items-end gap-5 sm:gap-6 mt-10">
                      <div className="hidden sm:block w-[132px] md:w-[150px] aspect-[2/3] shrink-0 rounded-xl overflow-hidden bg-[#0E121B] shadow-[0_22px_48px_-14px_rgba(0,0,0,0.95)]">
                        <DiscoverArtwork movie={spotlightItem} aspect="poster" loading="eager" showOverlay={false} />
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5 mb-2">
                          {getGenres(spotlightItem, 3).map((g) => (
                            <span
                              key={g}
                              className="rounded-md bg-white/[0.12] backdrop-blur-md px-2.5 py-0.5 text-[10.5px] font-semibold text-[#F4F5F7]"
                            >
                              {g}
                            </span>
                          ))}
                        </div>

                        <div className="flex flex-wrap items-center gap-2 text-xs text-[#CBD2E0]">
                          <span>{formatYear(spotlightItem.release_date || spotlightItem.first_air_date) || "Cinema"}</span>
                          <span className="opacity-40">·</span>
                          <span>{getLangLabel(spotlightItem)}</span>
                          <span className="opacity-40">·</span>
                          <span>{formatDurationMeta(spotlightItem)}</span>
                          {getVerifiedExternalRatings(spotlightItem).imdb && (
                            <>
                              <span className="opacity-40">·</span>
                              <span className="inline-flex items-center gap-1 font-bold text-[#F4F5F7]">
                                <Star className="h-3 w-3 text-[#F5B942]" fill="currentColor" />
                                IMDb {getVerifiedExternalRatings(spotlightItem).imdb!.formatted}
                              </span>
                            </>
                          )}
                        </div>

                        <h3 className="mt-2 font-heading text-2xl sm:text-4xl font-extrabold tracking-tight text-[#F4F5F7] leading-[1.08] line-clamp-2">
                          {spotlightItem.title}
                        </h3>

                        {spotlightItem.overview && (
                          <p className="mt-2.5 font-serif italic text-lg sm:text-xl text-[#E5E7EB] leading-snug line-clamp-2">
                            &ldquo;{spotlightItem.overview}&rdquo;
                          </p>
                        )}

                        <div className="mt-5 flex flex-wrap items-center gap-2.5">
                          <button
                            type="button"
                            onClick={() => onOpenDetail(spotlightItem)}
                            className="inline-flex items-center gap-2 rounded-full bg-[#F4F5F7] px-5 py-2 text-xs font-extrabold text-[#07090E] hover:bg-white transition-colors cursor-pointer"
                          >
                            <span>Explore {isTvSeries(spotlightItem) ? "Series" : "Film"}</span>
                            <ArrowUpRight className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onToggleWatchlist(spotlightItem)}
                            className={cn(
                              "inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold backdrop-blur-md transition-colors cursor-pointer",
                              watchlistMap[getCompositeKey(spotlightItem)]
                                ? "bg-[#F4F5F7] text-[#07090E]"
                                : "bg-white/[0.1] text-[#F4F5F7] hover:bg-white/[0.18]"
                            )}
                          >
                            <Bookmark
                              className="h-3.5 w-3.5"
                              fill={watchlistMap[getCompositeKey(spotlightItem)] ? "currentColor" : "none"}
                            />
                            <span>{watchlistMap[getCompositeKey(spotlightItem)] ? "Saved" : "Watchlist"}</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </article>
              </div>

              {/* Bottom 4-Column Rising Strip (#07–#10) */}
              {risingItems.length > 0 && (
                <div className="mt-4 grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                  {risingItems.map((item, idx) => {
                    const ck = getCompositeKey(item);
                    const g = getGenres(item, 2);
                    return (
                      <article
                        key={ck}
                        role="button"
                        tabIndex={0}
                        onClick={(e) => {
                          if ((e.target as HTMLElement)?.closest("button, a")) return;
                          onOpenDetail(item);
                        }}
                        onKeyDown={(e) => {
                          if (e.target !== e.currentTarget) return;
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            onOpenDetail(item);
                          }
                        }}
                        className="group relative aspect-[16/10] rounded-xl overflow-hidden bg-[#0D1119] cursor-pointer shadow-[0_18px_42px_-18px_rgba(0,0,0,0.92)]"
                      >
                        <div className="absolute inset-0">
                          <DiscoverArtwork movie={item} aspect="still" imageSize="w780" showOverlay={false} className="h-full w-full aspect-auto" />
                          <div
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-0"
                            style={{
                              background:
                                "linear-gradient(180deg, rgba(7,9,14,0.14) 0%, rgba(7,9,14,0.4) 48%, rgba(7,9,14,0.95) 100%)",
                            }}
                          />
                        </div>

                        <div className="absolute top-2.5 left-2.5 z-10 flex items-center gap-1.5">
                          <span className="rounded-md bg-[#07090E]/80 backdrop-blur-md px-2 py-0.5 font-mono text-[10px] font-bold text-[#F5B942]">
                            #{String(idx + 7).padStart(2, "0")}
                          </span>
                          {g[0] && (
                            <span className="rounded-md bg-[#07090E]/75 backdrop-blur-md px-2 py-0.5 text-[10px] font-semibold text-[#F4F5F7]">
                              {g[0]}
                            </span>
                          )}
                        </div>

                        <DiscoverActionIcons
                          movie={item}
                          inWatchlist={Boolean(watchlistMap[ck])}
                          inFavorite={Boolean(libraryMap[ck]?.is_favorite)}
                          onToggleWatchlist={onToggleWatchlist}
                          onToggleFavorite={onToggleFavorite}
                          className="absolute top-2 right-2 z-20"
                        />

                        <div className="absolute inset-x-3 bottom-2.5 z-10">
                          <div className="flex items-center justify-between gap-2 text-[10px] text-[#CBD2E0]">
                            <span className="truncate">
                              {[...g, formatYear(item.release_date || item.first_air_date)].filter(Boolean).join(" · ")}
                            </span>
                            {renderImdbInline(item, "text-[10.5px]")}
                          </div>
                          <h4 className="mt-0.5 text-[13px] font-bold text-[#F4F5F7] truncate group-hover:text-white">
                            {item.title}
                          </h4>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {/* ================================================================= */}
          {/* 3. INDIAN CINEMA — 5 LANGUAGES ONLY + ADAPTIVE EXHIBITION WALL    */}
          {/* ================================================================= */}
          {!isTvMode && (
            <section aria-label="Indian Cinema">
              <div className="flex flex-col gap-4 mb-6">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                      <h2 className="font-heading text-2xl sm:text-3xl font-extrabold tracking-tight text-[#F4F5F7]">
                        Indian Cinema
                      </h2>
                      <span
                        className="text-base sm:text-lg font-bold transition-colors"
                        style={{ color: activeIndianTab.accent }}
                      >
                        {activeIndianTab.script}
                      </span>
                    </div>
                    <p className="mt-1 text-xs sm:text-[13px] text-[#8B94A8]">
                      {activeIndianTab.note}
                    </p>
                  </div>

                  {canStepIndian && (
                    <div className="hidden sm:flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        aria-label={`Previous ${activeIndianTab.label} selection`}
                        onClick={() =>
                          setIndianOffset((prev) => (prev - 4 + indianPool.length * 4) % indianPool.length)
                        }
                        className="h-9 w-9 rounded-full bg-[#0F1420] text-[#CBD2E0] hover:bg-[#F4F5F7] hover:text-[#07090E] flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <ChevronLeft className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Next ${activeIndianTab.label} selection`}
                        onClick={() => setIndianOffset((prev) => (prev + 4) % indianPool.length)}
                        className="h-9 w-9 rounded-full bg-[#0F1420] text-[#CBD2E0] hover:bg-[#F4F5F7] hover:text-[#07090E] flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <ChevronRight className="h-4 w-4" />
                      </button>
                    </div>
                  )}
                </div>

                {/* 6-Button Seamless Pill Dock (All Indian + 5 Languages, Zero Borders) */}
                <nav
                  aria-label="Indian Cinema Languages"
                  className="rounded-2xl bg-[#0C1019] p-1.5 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-1.5"
                >
                  {INDIAN_TABS.map((tab) => {
                    const active = indianLang === tab.code;
                    return (
                      <button
                        key={tab.code}
                        type="button"
                        onClick={() => onSelectIndianLang(tab.code)}
                        className={cn(
                          "flex items-center justify-between gap-2 rounded-xl px-4 py-2.5 text-left transition-colors cursor-pointer",
                          active
                            ? "bg-[#F4F5F7] text-[#07090E]"
                            : "bg-transparent text-[#9BA4B8] hover:bg-[#141A29] hover:text-[#F4F5F7]"
                        )}
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-bold truncate">{tab.label}</div>
                          <div
                            className={cn(
                              "text-[10.5px] truncate mt-0.5",
                              active ? "text-[#07090E]/70 font-semibold" : "text-[#6C7589]"
                            )}
                          >
                            {tab.tag}
                          </div>
                        </div>
                        <span
                          className="text-sm font-bold shrink-0"
                          style={{ color: active ? "#07090E" : tab.accent, opacity: active ? 0.85 : 0.78 }}
                        >
                          {tab.script}
                        </span>
                      </button>
                    );
                  })}
                </nav>
              </div>

              {isLoadingIndian && !indianLead ? (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 animate-pulse">
                  <div className="lg:col-span-5 min-h-[360px] rounded-2xl bg-[#0C1019]" />
                  <div className="lg:col-span-7 grid grid-cols-3 gap-3.5">
                    {Array.from({ length: 3 }).map((_, i) => (
                      <div key={i} className="aspect-[2/3] rounded-xl bg-[#0C1019]" />
                    ))}
                  </div>
                </div>
              ) : indianLead ? (
                indianCompanions.length === 0 ? (
                  <article
                    role="button"
                    tabIndex={0}
                    onClick={() => onOpenDetail(indianLead)}
                    className="group relative rounded-2xl overflow-hidden bg-[#0B0F17] lg:h-[360px] cursor-pointer shadow-[0_24px_64px_-24px_rgba(0,0,0,0.95)]"
                  >
                    <div className="pointer-events-none absolute inset-y-0 right-0 w-full lg:w-[65%] overflow-hidden">
                      <DiscoverArtwork movie={indianLead} aspect="still" imageSize="w780" showOverlay={false} className="h-full w-full aspect-auto opacity-45 lg:opacity-90" />
                      <div
                        aria-hidden="true"
                        className="absolute inset-0 hidden lg:block"
                        style={{
                          background:
                            "linear-gradient(90deg, #0B0F17 0%, rgba(11,15,23,0.9) 24%, rgba(11,15,23,0.35) 60%, rgba(11,15,23,0.16) 100%)",
                        }}
                      />
                    </div>
                    <DiscoverActionIcons
                      movie={indianLead}
                      inWatchlist={Boolean(watchlistMap[getCompositeKey(indianLead)])}
                      inFavorite={Boolean(libraryMap[getCompositeKey(indianLead)]?.is_favorite)}
                      onToggleWatchlist={onToggleWatchlist}
                      onToggleFavorite={onToggleFavorite}
                      className="absolute top-4 right-4 z-20"
                    />
                    <div className="relative z-10 flex h-full items-center gap-6 p-6 sm:p-8 max-w-3xl">
                      <div className="hidden sm:block w-[184px] aspect-[2/3] shrink-0 rounded-xl overflow-hidden bg-[#0E121B] shadow-2xl">
                        <DiscoverArtwork movie={indianLead} aspect="poster" showOverlay={false} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5 mb-2">
                          <span className="rounded-md px-2 py-0.5 text-[10px] font-extrabold uppercase text-[#07090E]" style={{ backgroundColor: activeIndianTab.accent }}>
                            {getLangLabel(indianLead)}
                          </span>
                          {getGenres(indianLead, 3).map((g) => (
                            <span key={g} className="rounded-md bg-white/[0.1] px-2 py-0.5 text-[10px] font-semibold text-[#F4F5F7]">
                              {g}
                            </span>
                          ))}
                        </div>
                        <h3 className="font-heading text-3xl sm:text-4xl font-extrabold text-[#F4F5F7]">
                          {indianLead.title}
                        </h3>
                        <p className="mt-1.5 text-xs text-[#CBD2E0]">
                          {formatYear(indianLead.release_date) || "Cinema"} · {formatDurationMeta(indianLead)}
                          {getVerifiedExternalRatings(indianLead).imdb ? ` · IMDb ${getVerifiedExternalRatings(indianLead).imdb!.formatted}` : ""}
                        </p>
                        {indianLead.overview && (
                          <p className="mt-3 font-serif italic text-xl text-[#E5E7EB] leading-snug line-clamp-2">
                            &ldquo;{indianLead.overview}&rdquo;
                          </p>
                        )}
                      </div>
                    </div>
                  </article>
                ) : (
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
                    <article
                      role="button"
                      tabIndex={0}
                      onClick={(e) => {
                        if ((e.target as HTMLElement)?.closest("button, a")) return;
                        onOpenDetail(indianLead);
                      }}
                      onKeyDown={(e) => {
                        if (e.target !== e.currentTarget) return;
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          onOpenDetail(indianLead);
                        }
                      }}
                      className="group relative lg:col-span-5 min-h-[360px] lg:min-h-0 rounded-2xl overflow-hidden bg-[#0B0F17] cursor-pointer shadow-[0_24px_60px_-24px_rgba(0,0,0,0.95)]"
                    >
                      <div className="absolute inset-0">
                        <DiscoverArtwork movie={indianLead} aspect="still" imageSize="w780" showOverlay={false} className="h-full w-full aspect-auto" />
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-0"
                          style={{
                            background:
                              "linear-gradient(180deg, rgba(7,9,14,0.18) 0%, rgba(7,9,14,0.42) 40%, rgba(7,9,14,0.96) 100%)",
                          }}
                        />
                      </div>

                      <DiscoverActionIcons
                        movie={indianLead}
                        inWatchlist={Boolean(watchlistMap[getCompositeKey(indianLead)])}
                        inFavorite={Boolean(libraryMap[getCompositeKey(indianLead)]?.is_favorite)}
                        onToggleWatchlist={onToggleWatchlist}
                        onToggleFavorite={onToggleFavorite}
                        className="absolute top-3.5 right-3.5 z-20"
                      />

                      <div className="relative z-10 flex h-full flex-col justify-between p-6">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className="rounded-md px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#07090E]"
                            style={{ backgroundColor: activeIndianTab.accent }}
                          >
                            {getLangLabel(indianLead)}
                          </span>
                          {getGenres(indianLead, 2).map((g) => (
                            <span
                              key={g}
                              className="rounded-md bg-[#07090E]/75 backdrop-blur-md px-2 py-1 text-[10px] font-semibold text-[#F4F5F7]"
                            >
                              {g}
                            </span>
                          ))}
                        </div>

                        <div>
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#CBD2E0]">
                            <span>{formatYear(indianLead.release_date) || "Cinema"}</span>
                            <span className="opacity-40">·</span>
                            <span>{formatDurationMeta(indianLead)}</span>
                            {getVerifiedExternalRatings(indianLead).imdb && (
                              <>
                                <span className="opacity-40">·</span>
                                {renderImdbInline(indianLead)}
                              </>
                            )}
                          </div>
                          <h3 className="mt-2 font-heading text-2xl sm:text-3xl font-extrabold tracking-tight text-[#F4F5F7] leading-tight line-clamp-2">
                            {indianLead.title}
                          </h3>
                          {indianLead.overview && (
                            <p className="mt-3 font-serif italic text-[19px] text-[#E5E7EB] leading-snug line-clamp-2">
                              &ldquo;{indianLead.overview}&rdquo;
                            </p>
                          )}
                          <div className="mt-5 flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => onOpenDetail(indianLead)}
                              className="inline-flex items-center gap-1.5 rounded-full bg-[#F4F5F7] px-4 py-2 text-xs font-extrabold text-[#07090E] hover:bg-white transition-colors cursor-pointer"
                            >
                              <span>Explore Film</span>
                              <ArrowUpRight className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onToggleWatchlist(indianLead)}
                              className={cn(
                                "inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold backdrop-blur-md transition-colors cursor-pointer",
                                watchlistMap[getCompositeKey(indianLead)]
                                  ? "bg-[#F4F5F7] text-[#07090E]"
                                  : "bg-white/[0.1] text-[#F4F5F7] hover:bg-white/[0.18]"
                              )}
                            >
                              <Bookmark
                                className="h-3.5 w-3.5"
                                fill={watchlistMap[getCompositeKey(indianLead)] ? "currentColor" : "none"}
                              />
                              <span>{watchlistMap[getCompositeKey(indianLead)] ? "Saved" : "Watchlist"}</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    </article>

                    {/* Right 7 Cols: 3-Poster Natural 2:3 Trio */}
                    <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-3 gap-3.5 items-start">
                      {indianCompanions.slice(0, 3).map((item, idx) => {
                        const ck = getCompositeKey(item);
                        const genres = getGenres(item, 2);
                        return (
                          <article
                            key={ck}
                            role="button"
                            tabIndex={0}
                            onClick={(e) => {
                              if ((e.target as HTMLElement)?.closest("button, a")) return;
                              onOpenDetail(item);
                            }}
                            onKeyDown={(e) => {
                              if (e.target !== e.currentTarget) return;
                              if (e.key === "Enter" || e.key === " ") {
                                e.preventDefault();
                                onOpenDetail(item);
                              }
                            }}
                            className={cn("group flex flex-col cursor-pointer", idx === 2 && "col-span-2 sm:col-span-1")}
                          >
                            <div className="relative aspect-[2/3] w-full rounded-xl overflow-hidden bg-[#0E121B] shadow-[0_20px_44px_-16px_rgba(0,0,0,0.92)]">
                              <DiscoverArtwork movie={item} aspect="poster" showOverlay={false} />
                              {isTvSeries(item) && (
                                <span className="absolute top-2.5 left-2.5 z-10 rounded-md bg-[#07090E]/80 backdrop-blur-md px-1.5 py-0.5 text-[9.5px] font-bold uppercase text-[#F4F5F7]">
                                  TV
                                </span>
                              )}
                              <DiscoverActionIcons
                                movie={item}
                                inWatchlist={Boolean(watchlistMap[ck])}
                                inFavorite={Boolean(libraryMap[ck]?.is_favorite)}
                                onToggleWatchlist={onToggleWatchlist}
                                onToggleFavorite={onToggleFavorite}
                                className="absolute top-2 right-2 z-20"
                              />
                            </div>
                            <div className="mt-2.5 px-0.5">
                              <h4 className="text-[13.5px] font-bold text-[#F4F5F7] leading-snug truncate group-hover:text-white">
                                {item.title}
                              </h4>
                              <div className="mt-0.5 flex items-center justify-between gap-2 text-[11px] text-[#8B94A8]">
                                <span className="truncate">
                                  {[getLangLabel(item), genres.join(", ")].filter(Boolean).join(" · ")}
                                </span>
                                {renderImdbInline(item, "text-[11px]")}
                              </div>
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  </div>
                )
              ) : null}
            </section>
          )}

          {/* ================================================================= */}
          {/* 4. BEST MOVIES & TV SERIES — STRICTLY 10 COMBINED (2×5 GRID)      */}
          {/* ================================================================= */}
          <section aria-label="Best Movies and TV Series">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-5">
              <h2 className="font-heading text-2xl sm:text-3xl font-extrabold tracking-tight text-[#F4F5F7]">
                {isTvMode
                  ? "Best TV Series"
                  : contentType === "movie"
                    ? "Best Movies"
                    : "Best Movies & TV Series"}
              </h2>

              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
                {BEST_TABS.map((tab) => {
                  const active = bestTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setBestTab(tab.id)}
                      className={cn(
                        "shrink-0 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer",
                        active
                          ? "bg-[#F4F5F7] text-[#07090E]"
                          : "bg-[#0D1119] text-[#8B94A8] hover:bg-[#141A29] hover:text-[#F4F5F7]"
                      )}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {ratedRanked.map((item, idx) => {
                const ck = getCompositeKey(item);
                const { imdb } = getVerifiedExternalRatings(item);
                return (
                  <article
                    key={ck}
                    role="button"
                    tabIndex={0}
                    onClick={(e) => {
                      if ((e.target as HTMLElement)?.closest("button, a")) return;
                      onOpenDetail(item);
                    }}
                    onKeyDown={(e) => {
                      if (e.target !== e.currentTarget) return;
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        onOpenDetail(item);
                      }
                    }}
                    className="group relative flex items-center gap-4 rounded-xl bg-[#0D1119] p-3.5 hover:bg-[#141A29] transition-colors cursor-pointer"
                  >
                    <span className="w-8 shrink-0 text-center font-mono text-base font-extrabold tabular-nums text-[#5A6378] group-hover:text-[#F5B942] transition-colors">
                      {String(idx + 1).padStart(2, "0")}
                    </span>

                    <div className="w-12 h-16 shrink-0 rounded-md overflow-hidden shadow-md bg-[#0E121B]">
                      <DiscoverArtwork movie={item} aspect="poster" showOverlay={false} loading="eager" className="h-full w-full aspect-auto" />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm font-bold text-[#F4F5F7] truncate">{item.title}</h3>
                        <span className="shrink-0 rounded-sm bg-white/[0.06] px-1.5 py-0.5 text-[9px] font-bold uppercase text-[#CBD2E0]">
                          {isTvSeries(item) ? "TV" : "FILM"}
                        </span>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-[#8B94A8]">
                        <span>{formatYear(item.release_date || item.first_air_date) || "Cinema"}</span>
                        <span className="opacity-40">·</span>
                        <span>{getLangLabel(item)}</span>
                        {getGenres(item, 1)[0] && (
                          <>
                            <span className="opacity-40">·</span>
                            <span className="truncate">{getGenres(item, 1)[0]}</span>
                          </>
                        )}
                      </div>
                    </div>

                    <DiscoverActionIcons
                      movie={item}
                      inWatchlist={Boolean(watchlistMap[ck])}
                      inFavorite={Boolean(libraryMap[ck]?.is_favorite)}
                      onToggleWatchlist={onToggleWatchlist}
                      onToggleFavorite={onToggleFavorite}
                      className="hidden sm:flex shrink-0"
                    />

                    <div className="shrink-0 pr-1 text-right tabular-nums">
                      {imdb ? (
                        <div className="flex items-center gap-1 text-sm font-extrabold text-[#F4F5F7]">
                          <Star className="h-3.5 w-3.5 text-[#F5B942]" fill="currentColor" />
                          <span>{imdb.scoreText}</span>
                        </div>
                      ) : (
                        <div className="text-xs font-medium text-[#6B7489]">—</div>
                      )}
                      <div className="text-[9px] uppercase tracking-wider text-[#8B94A8]">IMDb</div>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>

          {/* ================================================================= */}
          {/* 5. FRESH & UPCOMING — HORIZONTAL 16:9 STILLS + HOVER MICRO-DETAIL */}
          {/* ================================================================= */}
          <section aria-label="Fresh and Upcoming">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-5">
              <h2 className="font-heading text-2xl sm:text-3xl font-extrabold tracking-tight text-[#F4F5F7]">
                Fresh &amp; Upcoming
              </h2>

              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                  {FRESH_TABS.map((tab) => {
                    const active = freshTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setFreshTab(tab.id)}
                        className={cn(
                          "shrink-0 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer",
                          active
                            ? "bg-[#F4F5F7] text-[#07090E]"
                            : "bg-[#0D1119] text-[#8B94A8] hover:bg-[#141A29] hover:text-[#F4F5F7]"
                        )}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>

                <div className="hidden md:flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    aria-label="Scroll left"
                    onClick={() => freshRailRef.current?.scrollBy({ left: -400, behavior: "smooth" })}
                    className="p-2 rounded-lg bg-[#0D1119] text-[#8B94A8] hover:bg-[#141A29] hover:text-[#F4F5F7] transition-colors cursor-pointer"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label="Scroll right"
                    onClick={() => freshRailRef.current?.scrollBy({ left: 400, behavior: "smooth" })}
                    className="p-2 rounded-lg bg-[#0D1119] text-[#8B94A8] hover:bg-[#141A29] hover:text-[#F4F5F7] transition-colors cursor-pointer"
                  >
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>

            <div ref={freshRailRef} className="flex gap-4 overflow-x-auto no-scrollbar snap-x pb-2">
              {ratedFresh.map((item) => {
                const ck = getCompositeKey(item);
                const genres = getGenres(item, 2);
                return (
                  <article
                    key={ck}
                    role="button"
                    tabIndex={0}
                    onClick={(e) => {
                      if ((e.target as HTMLElement)?.closest("button, a")) return;
                      onOpenDetail(item);
                    }}
                    onKeyDown={(e) => {
                      if (e.target !== e.currentTarget) return;
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        onOpenDetail(item);
                      }
                    }}
                    className="group w-[82vw] sm:w-[340px] md:w-[376px] shrink-0 snap-start cursor-pointer"
                  >
                    <div className="relative overflow-hidden rounded-xl bg-[#0D1119] shadow-[0_18px_42px_-18px_rgba(0,0,0,0.92)]">
                      <DiscoverArtwork movie={item} aspect="still" imageSize="w780" showOverlay={false} />
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0"
                        style={{
                          background:
                            "linear-gradient(180deg, rgba(7,9,14,0.08) 0%, rgba(7,9,14,0.34) 55%, rgba(7,9,14,0.92) 100%)",
                        }}
                      />

                      <DiscoverActionIcons
                        movie={item}
                        inWatchlist={Boolean(watchlistMap[ck])}
                        inFavorite={Boolean(libraryMap[ck]?.is_favorite)}
                        onToggleWatchlist={onToggleWatchlist}
                        onToggleFavorite={onToggleFavorite}
                        className="absolute top-2.5 right-2.5 z-20"
                      />

                      <div className="absolute bottom-3 left-3 right-3 z-10 transition-transform duration-300 group-hover:-translate-y-12">
                        <div className="flex items-center gap-1.5">
                          <span className="rounded-md bg-[#07090E]/85 backdrop-blur-md px-2.5 py-1 text-[10.5px] font-bold text-[#F4F5F7]">
                            {isTvSeries(item) ? (item as any).show_status || "Series" : formatReleaseLabel(item.release_date)}
                          </span>
                          <span className="rounded-md bg-[#07090E]/75 backdrop-blur-md px-2 py-1 text-[10.5px] text-[#D1D5DB]">
                            {isTvSeries(item) ? `TV · ${getLangLabel(item)}` : getLangLabel(item)}
                          </span>
                        </div>
                      </div>

                      <div
                        className="pointer-events-none absolute inset-x-0 bottom-0 z-10 px-3.5 pb-3 pt-12 translate-y-2 opacity-0 transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100"
                        style={{
                          background:
                            "linear-gradient(180deg, transparent 0%, rgba(7,9,14,0.88) 40%, rgba(7,9,14,0.98) 100%)",
                        }}
                      >
                        <div className="flex flex-wrap items-center gap-1.5 mb-1">
                          {genres.map((g) => (
                            <span
                              key={g}
                              className="rounded-sm bg-white/15 backdrop-blur-sm px-1.5 py-0.5 text-[9.5px] font-semibold text-[#F4F5F7]"
                            >
                              {g}
                            </span>
                          ))}
                          <span className="text-[10.5px] font-semibold text-[#F5B942]">
                            {formatDurationMeta(item)}
                          </span>
                        </div>
                        {item.overview && (
                          <p className="text-[11px] text-[#D1D5DB] line-clamp-1">{item.overview}</p>
                        )}
                      </div>
                    </div>

                    <div className="mt-2.5 flex items-baseline justify-between gap-2 px-0.5">
                      <h3 className="text-sm font-bold text-[#F4F5F7] truncate group-hover:text-white">
                        {item.title}
                      </h3>
                      {renderImdbInline(item, "text-xs")}
                    </div>
                  </article>
                );
              })}
            </div>
          </section>

          {/* ================================================================= */}
          {/* 5A. CINEASTE HYBRID MULTILINGUAL RECOMMENDATIONS (SHARED ENGINE)  */}
          {/* ================================================================= */}
          {!isTvMode && (
            <DiscoverRecommendationBand
              watchlistMap={watchlistMap}
              libraryMap={libraryMap}
              onOpenDetail={onOpenDetail}
              onToggleWatchlist={onToggleWatchlist}
              onToggleFavorite={onToggleFavorite}
            />
          )}

          {/* ================================================================= */}
          {/* 5B. UPDATED 2025–26 & HIGH REPEAT VALUE TOP 10 (IMDb ONLY)        */}
          {/* ================================================================= */}
          <UpdatedRewatchShowcase
            pools={showcasePools}
            isLoading={showcaseLoading}
            watchlistMap={watchlistMap}
            libraryMap={libraryMap}
            onOpenDetail={onOpenDetail}
            onToggleWatchlist={onToggleWatchlist}
            onToggleFavorite={onToggleFavorite}
            limit={10}
            gridCols="5"
            showRankBadge={true}
          />

          {/* ================================================================= */}
          {/* 6. WORLD CINEMA — 5-SLICE EXPANDABLE ACCORDION (DESCRIPTION-FREE) */}
          {/* ================================================================= */}
          <section aria-label="World Cinema">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-5">
              <h2 className="font-heading text-2xl sm:text-3xl font-extrabold tracking-tight text-[#F4F5F7]">
                World Cinema
              </h2>

              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
                {WORLD_TABS.map((tab) => {
                  const active = worldTab.id === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setWorldTab(tab)}
                      className={cn(
                        "shrink-0 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer",
                        active
                          ? "bg-[#F4F5F7] text-[#07090E]"
                          : "bg-[#0D1119] text-[#8B94A8] hover:bg-[#141A29] hover:text-[#F4F5F7]"
                      )}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {worldLoading && ratedWorld.length === 0 ? (
              <div className="h-[420px] rounded-2xl bg-[#0C1019] animate-pulse" />
            ) : (
              <>
                {/* Desktop Expandable 5-Slice Accordion */}
                <div className="hidden lg:flex gap-2.5 h-[420px]">
                  {ratedWorld.map((item, idx) => {
                    const ck = getCompositeKey(item);
                    const isExpanded = idx === worldExpandedIdx;
                    const genres = getGenres(item, 3);
                    return (
                      <article
                        key={ck}
                        onMouseEnter={() => setWorldExpandedIdx(idx)}
                        onFocus={() => setWorldExpandedIdx(idx)}
                        onClick={(e) => {
                          if ((e.target as HTMLElement)?.closest("button, a")) return;
                          if (isExpanded) onOpenDetail(item);
                          else setWorldExpandedIdx(idx);
                        }}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.target !== e.currentTarget) return;
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            if (isExpanded) onOpenDetail(item);
                            else setWorldExpandedIdx(idx);
                          }
                        }}
                        className={cn(
                          "group relative rounded-xl overflow-hidden bg-[#0D1119] cursor-pointer transition-all duration-500 ease-out shadow-[0_22px_54px_-22px_rgba(0,0,0,0.92)]",
                          isExpanded ? "flex-[3.2]" : "flex-1 brightness-75 hover:brightness-100"
                        )}
                      >
                        <div className="absolute inset-0">
                          <DiscoverArtwork
                            movie={item}
                            aspect={isExpanded ? "still" : "poster"}
                            imageSize="w780"
                            showOverlay={false}
                            className="h-full w-full aspect-auto"
                          />
                          <div
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-0"
                            style={{
                              background: isExpanded
                                ? "linear-gradient(180deg, rgba(7,9,14,0.12) 0%, rgba(7,9,14,0.38) 52%, rgba(7,9,14,0.94) 100%)"
                                : "linear-gradient(180deg, rgba(7,9,14,0.22) 0%, rgba(7,9,14,0.6) 60%, rgba(7,9,14,0.95) 100%)",
                            }}
                          />
                        </div>

                        {isExpanded && (
                          <DiscoverActionIcons
                            movie={item}
                            inWatchlist={Boolean(watchlistMap[ck])}
                            inFavorite={Boolean(libraryMap[ck]?.is_favorite)}
                            onToggleWatchlist={onToggleWatchlist}
                            onToggleFavorite={onToggleFavorite}
                            className="absolute top-3.5 right-3.5 z-20"
                          />
                        )}

                        <div className="relative z-10 flex h-full flex-col justify-between p-5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="rounded-md bg-[#07090E]/75 backdrop-blur-md px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#F4F5F7]">
                              {getLangLabel(item)}
                            </span>
                            {isExpanded &&
                              genres.slice(0, 2).map((g) => (
                                <span
                                  key={g}
                                  className="rounded-md bg-white/[0.14] backdrop-blur-md px-2 py-0.5 text-[10px] font-semibold text-[#F4F5F7]"
                                >
                                  {g}
                                </span>
                              ))}
                            {isTvSeries(item) && isExpanded && (
                              <span className="rounded-md bg-[#F5B942] px-2 py-0.5 text-[9.5px] font-extrabold uppercase text-[#07090E]">
                                TV
                              </span>
                            )}
                          </div>

                          {isExpanded ? (
                            <div className="flex items-end justify-between gap-4">
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-2 text-xs text-[#CBD2E0]">
                                  <span>{formatYear(item.release_date || item.first_air_date) || "Cinema"}</span>
                                  {genres.length > 0 && (
                                    <>
                                      <span>·</span>
                                      <span className="font-semibold text-[#F4F5F7]">
                                        {genres.join(" · ")}
                                      </span>
                                    </>
                                  )}
                                  {getVerifiedExternalRatings(item).imdb && (
                                    <>
                                      <span>·</span>
                                      {renderImdbInline(item, "text-xs")}
                                    </>
                                  )}
                                </div>
                                <h3 className="mt-1.5 font-heading text-2xl sm:text-3xl font-extrabold tracking-tight text-[#F4F5F7] truncate">
                                  {item.title}
                                </h3>
                              </div>
                              <span className="shrink-0 inline-flex items-center justify-center rounded-lg bg-[#F4F5F7] p-2.5 text-[#07090E]">
                                <ArrowUpRight className="h-4 w-4" />
                              </span>
                            </div>
                          ) : (
                            <div>
                              {genres[0] && (
                                <div className="text-[10px] font-semibold uppercase tracking-wider text-[#F5B942] truncate">
                                  {genres[0]}
                                </div>
                              )}
                              <h3 className="mt-0.5 text-sm font-bold text-[#F4F5F7] line-clamp-2 leading-snug">
                                {item.title}
                              </h3>
                              <div className="mt-1 text-[11px] text-[#B8C0D0]">
                                {formatYear(item.release_date || item.first_air_date) || "Cinema"}
                              </div>
                            </div>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>

                {/* Mobile & Tablet Horizontal Snap Gallery */}
                <div className="flex lg:hidden gap-3.5 overflow-x-auto no-scrollbar snap-x pb-2">
                  {ratedWorld.map((item) => {
                    const ck = getCompositeKey(item);
                    const genres = getGenres(item, 2);
                    return (
                      <article
                        key={ck}
                        role="button"
                        tabIndex={0}
                        onClick={() => onOpenDetail(item)}
                        className="group relative w-[76vw] sm:w-[280px] aspect-[3/4] shrink-0 snap-start rounded-xl overflow-hidden bg-[#0D1119] cursor-pointer"
                      >
                        <DiscoverArtwork movie={item} aspect="poster" showOverlay={false} className="h-full w-full aspect-auto" />
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-0"
                          style={{
                            background:
                              "linear-gradient(180deg, rgba(7,9,14,0.12) 0%, rgba(7,9,14,0.4) 55%, rgba(7,9,14,0.95) 100%)",
                          }}
                        />
                        <DiscoverActionIcons
                          movie={item}
                          inWatchlist={Boolean(watchlistMap[ck])}
                          inFavorite={Boolean(libraryMap[ck]?.is_favorite)}
                          onToggleWatchlist={onToggleWatchlist}
                          onToggleFavorite={onToggleFavorite}
                          className="absolute top-3 right-3 z-20"
                        />
                        <div className="absolute bottom-4 left-4 right-4 z-10">
                          <div className="flex flex-wrap items-center gap-1.5 mb-1.5">
                            {genres.map((g) => (
                              <span key={g} className="rounded-md bg-white/[0.14] backdrop-blur-md px-2 py-0.5 text-[10px] font-semibold text-[#F4F5F7]">
                                {g}
                              </span>
                            ))}
                          </div>
                          <div className="flex items-center gap-1.5 text-[11px] text-[#CBD2E0]">
                            <span>{getLangLabel(item)}</span>
                            <span>·</span>
                            <span>{formatYear(item.release_date || item.first_air_date) || "Cinema"}</span>
                            {renderImdbInline(item, "text-[11px]")}
                          </div>
                          <h3 className="mt-1 font-heading text-lg font-extrabold text-[#F4F5F7] truncate">{item.title}</h3>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </>
            )}
          </section>

          {/* ================================================================= */}
          {/* 7. CURATOR'S DOUBLE BILL — 1fr AUTO 1fr SYMMETRICAL PAIRING       */}
          {/* ================================================================= */}
          <DoubleFeatureSection
            fallbackPool={blendedPool}
            tvSupported={tvSupported}
            watchlistMap={watchlistMap}
            libraryMap={libraryMap}
            onOpenDetail={onOpenDetail}
            onToggleWatchlist={onToggleWatchlist}
            onToggleFavorite={onToggleFavorite}
          />

          {/* ================================================================= */}
          {/* 8. MORE TO EXPLORE — 6 VISUAL COVERS + 6-COL POSTER SHELF         */}
          {/* ================================================================= */}
          <section aria-label="More to Explore" className="pb-6">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-3 mb-5">
              <h2 className="font-heading text-2xl sm:text-3xl font-extrabold tracking-tight text-[#F4F5F7]">
                More to Explore
              </h2>
              <span className="font-serif italic text-base text-[#CBD2E0]">
                {exploreCol.note}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 mb-6">
              {(() => {
                const usedCoverKeys = new Set<string>();
                return EXPLORE_COLLECTIONS.map((col) => {
                  const active = exploreCol.id === col.id;
                  const candidates = [...(collectionMap[col.id] || []), ...blendedPool];
                  const cover =
                    candidates.find((m) => {
                      const k = m?.backdrop_path || m?.poster_path || "";
                      return Boolean(k) && !usedCoverKeys.has(k);
                    }) ||
                    candidates[0] ||
                    null;
                  const coverKey = cover?.backdrop_path || cover?.poster_path || "";
                  if (coverKey) usedCoverKeys.add(coverKey);
                  return (
                    <button
                      key={col.id}
                      type="button"
                      onClick={() => setExploreCol(col)}
                      className={cn(
                        "group relative h-[108px] rounded-xl overflow-hidden text-left p-3.5 flex flex-col justify-end transition-all cursor-pointer",
                        active
                          ? "bg-[#141A29] scale-[1.015] shadow-[0_20px_44px_-16px_rgba(0,0,0,0.95)]"
                          : "bg-[#0B0F17] opacity-75 hover:opacity-100 hover:-translate-y-0.5"
                      )}
                    >
                      {cover && (
                        <div className={cn("pointer-events-none absolute inset-0", active ? "opacity-70" : "opacity-40")}>
                          <DiscoverArtwork movie={cover} aspect="still" imageSize="w500" showOverlay={false} className="h-full w-full aspect-auto" />
                        </div>
                      )}
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0"
                        style={{
                          background: active
                            ? "linear-gradient(180deg, rgba(7,9,14,0.15) 0%, rgba(7,9,14,0.88) 100%)"
                            : "linear-gradient(180deg, rgba(7,9,14,0.28) 0%, rgba(7,9,14,0.92) 100%)",
                        }}
                      />
                      <div className="relative z-10 flex items-end justify-between gap-2">
                        <span
                          className={cn(
                            "text-xs sm:text-[13px] font-extrabold leading-snug line-clamp-2",
                            active ? "text-[#F4F5F7]" : "text-[#CBD2E0] group-hover:text-[#F4F5F7]"
                          )}
                        >
                          {col.label}
                        </span>
                        {active && <span className="h-2 w-2 rounded-full bg-[#F5B942] shrink-0 mb-1" />}
                      </div>
                    </button>
                  );
                });
              })()}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
              {ratedExplore.map((item) => {
                const ck = getCompositeKey(item);
                const genres = getGenres(item, 2);
                return (
                  <article
                    key={ck}
                    role="button"
                    tabIndex={0}
                    onClick={(e) => {
                      if ((e.target as HTMLElement)?.closest("button, a")) return;
                      onOpenDetail(item);
                    }}
                    onKeyDown={(e) => {
                      if (e.target !== e.currentTarget) return;
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        onOpenDetail(item);
                      }
                    }}
                    className="group cursor-pointer flex flex-col transition-transform duration-300 hover:-translate-y-1"
                  >
                    <div className="relative aspect-[2/3] rounded-xl overflow-hidden bg-[#0E121B] shadow-[0_18px_40px_-16px_rgba(0,0,0,0.92)]">
                      <DiscoverArtwork movie={item} aspect="poster" showOverlay={false} />
                      {isTvSeries(item) && (
                        <span className="absolute top-2.5 left-2.5 z-10 rounded-md bg-[#07090E]/80 backdrop-blur-md px-1.5 py-0.5 text-[9.5px] font-bold uppercase tracking-wider text-[#F4F5F7]">
                          TV
                        </span>
                      )}
                      <DiscoverActionIcons
                        movie={item}
                        inWatchlist={Boolean(watchlistMap[ck])}
                        inFavorite={Boolean(libraryMap[ck]?.is_favorite)}
                        onToggleWatchlist={onToggleWatchlist}
                        onToggleFavorite={onToggleFavorite}
                        className="absolute top-2 right-2 z-20"
                      />

                      <div
                        className="pointer-events-none absolute inset-x-0 bottom-0 z-10 pt-14 px-3 pb-3 translate-y-2 opacity-0 transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100"
                        style={{
                          background:
                            "linear-gradient(180deg, transparent 0%, rgba(7,9,14,0.78) 42%, rgba(7,9,14,0.96) 100%)",
                        }}
                      >
                        <div className="flex flex-wrap gap-1 mb-1">
                          {genres.map((g) => (
                            <span
                              key={g}
                              className="rounded-sm bg-white/15 backdrop-blur-sm px-1.5 py-0.5 text-[9.5px] font-semibold text-[#F4F5F7]"
                            >
                              {g}
                            </span>
                          ))}
                        </div>
                        <div className="text-[10.5px] font-semibold text-[#F5B942]">
                          {formatDurationMeta(item)}
                        </div>
                      </div>
                    </div>

                    <div className="mt-2.5 px-0.5">
                      <h4 className="text-[13px] font-bold text-[#F4F5F7] leading-snug line-clamp-1 group-hover:text-white">
                        {item.title}
                      </h4>
                      <div className="mt-0.5 flex items-center justify-between gap-1 text-[11px] text-[#8B94A8]">
                        <span className="truncate">
                          {formatYear(item.release_date || item.first_air_date) || "Cinema"} · {getLangLabel(item)}
                        </span>
                        {renderImdbInline(item, "text-[11px]")}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
