"use client";

import * as React from "react";
import {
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
  DiscoverPosterCard,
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
  getLangLabel,
  mixMovieAndTv,
} from "@/components/discover/discover-cinema-shared";
import {
  BestActressesSection,
  DoubleFeatureSection,
} from "@/components/discover/discover-cinema-spotlights";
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

  // TV live feeds (fetched cleanly through /api/tmdb when direct credentials exist)
  const [tvTrendingWeek, setTvTrendingWeek] = React.useState<Movie[]>([]);
  const [tvTrendingDay, setTvTrendingDay] = React.useState<Movie[]>([]);
  const [tvTopRated, setTvTopRated] = React.useState<Movie[]>([]);
  const [tvOnTheAir, setTvOnTheAir] = React.useState<Movie[]>([]);
  const [tvPopular, setTvPopular] = React.useState<Movie[]>([]);

  // Live Trending window switcher (Today | This Week)
  const [trendingWindow, setTrendingWindow] = React.useState<"day" | "week">("week");
  const [movieTrendingDay, setMovieTrendingDay] = React.useState<Movie[]>([]);
  const trendingRailRef = React.useRef<HTMLDivElement>(null);
  const freshRailRef = React.useRef<HTMLDivElement>(null);

  // Center stage interactive mode state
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

  const todayIso = React.useMemo(() => new Date().toISOString().slice(0, 10), []);
  const onlyReleased = React.useCallback(
    (items: Movie[]) =>
      items.filter((m) => {
        const rd = String(m.release_date || m.first_air_date || "").slice(0, 10);
        return !rd || rd <= todayIso;
      }),
    [todayIso]
  );

  // Normalized safe pools (curated shelves exclude unreleased future titles; Coming Soon keeps them)
  const safeTrending = React.useMemo(() => dedupeSafe(trendingMovies, 18), [trendingMovies]);
  const safeAcclaimed = React.useMemo(() => dedupeSafe(onlyReleased(acclaimedMovies), 16), [acclaimedMovies, onlyReleased]);
  const safeGems = React.useMemo(() => dedupeSafe(onlyReleased(hiddenGemsMovies), 16), [hiddenGemsMovies, onlyReleased]);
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

  // Center Stage dynamic TMDB fetch
  React.useEffect(() => {
    if (showTvBlocked || mode === "surprise") return;
    let cancelled = false;
    const load = async () => {
      let key = "";
      let res: Movie[] = [];

      if (isTvMode) {
        if (mode === "mood") {
          key = `tv:mood:${selectedMood.id}`;
          if (cacheRef.current.has(key)) return setCanvasResults(cacheRef.current.get(key)!);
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
          if (cacheRef.current.has(key)) return setCanvasResults(cacheRef.current.get(key)!);
          setCanvasLoading(true);
          res = await fetchTvQuery("tv_discover", {
            with_genres: activeGenre.id,
            without_genres: "10767|10763",
            sort_by: "popularity.desc",
            min_votes: 60,
          });
        } else if (mode === "cinema") {
          key = `tv:cinema:${selectedCinema.id}`;
          if (cacheRef.current.has(key)) return setCanvasResults(cacheRef.current.get(key)!);
          setCanvasLoading(true);
          res = await fetchTvQuery("tv_discover", {
            language: selectedCinema.lang || undefined,
            without_genres: "10767|10763",
            sort_by: "popularity.desc",
            min_votes: selectedCinema.lang && selectedCinema.lang !== "en" ? 15 : 80,
          });
        } else {
          key = `tv:quick:${quickPrompt}`;
          if (cacheRef.current.has(key)) return setCanvasResults(cacheRef.current.get(key)!);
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
          if (safeGems.length >= 6) return setCanvasResults(safeGems.slice(0, 6));
          key = "m:quick:hidden_gem";
          params = { sort_by: "vote_average.desc", min_votes: 80, max_votes: 900 };
        } else if (quickPrompt === "under_2h") {
          key = "m:quick:under_2h";
          params = { max_runtime: 120, sort_by: "vote_average.desc", min_votes: 1200 };
        } else {
          key = "m:quick:unexpected";
          params = { with_genres: "9648|878|14", sort_by: "vote_average.desc", min_votes: 150, max_votes: 2500 };
        }
        if (cacheRef.current.has(key)) return setCanvasResults(cacheRef.current.get(key)!);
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
    if (isTvMode || bestTab !== "intl_masterpiece" || intlMasterpieces.length > 0) return;
    let cancelled = false;
    fetchDiscoverQuery({
      language: "ko|ja|fr|es|de|it|hi|ta|ml|bn",
      sort_by: "vote_average.desc",
      min_votes: 600,
    }).then((res) => {
      if (!cancelled && res.length > 0) setIntlMasterpieces(res);
    });
    return () => {
      cancelled = true;
    };
  }, [isTvMode, bestTab, intlMasterpieces.length]);

  // Lazy New Releases
  React.useEffect(() => {
    if (isTvMode || freshTab !== "new_release" || newReleases.length > 0) return;
    let cancelled = false;
    const today = new Date().toISOString().slice(0, 10);
    fetchDiscoverQuery({ sort_by: "primary_release_date.desc", min_votes: 40 }).then((res) => {
      if (!cancelled) {
        const released = res.filter((m) => !m.release_date || m.release_date <= today);
        setNewReleases(released.length >= 4 ? released.slice(0, 12) : res.slice(0, 12));
      }
    });
    return () => {
      cancelled = true;
    };
  }, [isTvMode, freshTab, newReleases.length]);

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

  // Lazy World Cinema regional tabs
  const [showcasePools, setShowcasePools] = React.useState<UpdatedAndRewatchPools | null>(null);
  const [showcaseLoading, setShowcaseLoading] = React.useState(true);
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
          // Filter out low-vote outliers and unreleased titles so recognized global masterpieces lead the diptych
          const nowIso = new Date().toISOString().slice(0, 10);
          const vetted = res.filter((m) => {
            const rd = String(m.release_date || m.first_air_date || "").slice(0, 10);
            if (rd && rd > nowIso) return false;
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
  }, [isTvMode, showTvBlocked, worldTab.id, worldTab.lang, worldCache]);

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

  // Distinct peripheral zigzag posters (avoiding preview duplication)
  const previewStrip = showTvBlocked
    ? []
    : canvasResults.length > 0
      ? canvasResults.slice(0, 6)
      : blendedPool.slice(0, 6);

  const { ambientLeft, ambientRight } = React.useMemo(() => {
    if (showTvBlocked) return { ambientLeft: [], ambientRight: [] };
    const previewKeys = new Set(previewStrip.map(getCompositeKey));
    const distinct = blendedPool.filter((m) => !previewKeys.has(getCompositeKey(m)));
    const source = distinct.length >= 8 ? distinct : blendedPool;
    return {
      ambientLeft: source.slice(0, 4),
      ambientRight: source.slice(4, 8),
    };
  }, [showTvBlocked, blendedPool, previewStrip]);

  // Trending Cinema feed (Today | This Week)
  const trendingItems = React.useMemo(() => {
    if (showTvBlocked) return [];
    const movieSrc = trendingWindow === "day" && movieTrendingDay.length > 0 ? movieTrendingDay : safeTrending;
    const tvSrc = trendingWindow === "day" && safeTvDay.length > 0 ? safeTvDay : safeTvWeek;
    if (isTvMode) return tvSrc.slice(0, 10);
    if (contentType === "everything" && tvSupported && tvSrc.length > 0) {
      return mixMovieAndTv(movieSrc, tvSrc, 10);
    }
    return movieSrc.slice(0, 10);
  }, [showTvBlocked, trendingWindow, movieTrendingDay, safeTrending, safeTvDay, safeTvWeek, isTvMode, contentType, tvSupported]);

  const trendingLead = trendingItems[0] || null;
  const trendingRest = trendingItems.slice(1, 10);
  const trendingRestKey = trendingRest.map(getCompositeKey).join("|");

  // Best Movies & TV Series ranked list
  const rankedFilms = React.useMemo(() => {
    const score = (m: Movie) => {
      const rating = Number(m.vote_average) || 0;
      const votes = Math.max(10, Number((m as any).vote_count) || 10);
      return rating * Math.log10(votes);
    };
    const sortByQuality = (list: Movie[], minVotes: number) => {
      const vetted = list.filter((m) => (Number((m as any).vote_count) || 0) >= minVotes);
      const pool = vetted.length >= 4 ? vetted : list;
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
      return sortByQuality(src, 200).slice(0, 8);
    }

    const movieSrc: Movie[] =
      bestTab === "top_rated"
        ? blendGlobalAndIndian(safeAcclaimed, safeIndian, 16)
        : bestTab === "acclaimed"
          ? blendGlobalAndIndian([...safeAcclaimed].reverse(), safeGems, 16)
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
      return mixMovieAndTv(sortedMovies, sortedTv, 8);
    }
    return sortedMovies.slice(0, 8);
  }, [isTvMode, contentType, tvSupported, bestTab, safeTvTop, safeTvAir, safeTvPop, safeAcclaimed, safeIndian, safeGems, intlMasterpieces]);

  // Fresh & Upcoming 16:9 stills row
  const freshItems = React.useMemo(() => {
    if (isTvMode) {
      if (!tvSupported) return [];
      return (freshTab === "trending" ? safeTvWeek : freshTab === "new_release" ? safeTvAir : safeTvPop).slice(0, 10);
    }
    const base =
      freshTab === "trending"
        ? blendGlobalAndIndian(safeTrending, safeIndian, 10)
        : freshTab === "new_release"
          ? (newReleases.length > 0 ? newReleases : safeTrending).slice(0, 10)
          : safeComingSoon.slice(0, 10);
    if (contentType === "everything" && tvSupported && safeTvWeek.length > 0) {
      return mixMovieAndTv(base, freshTab === "new_release" ? safeTvAir : safeTvWeek, 10);
    }
    return base;
  }, [isTvMode, contentType, tvSupported, freshTab, safeTvWeek, safeTvAir, safeTvPop, safeTrending, safeIndian, newReleases, safeComingSoon]);
  const freshKey = freshItems.map(getCompositeKey).join("|");

  // Keep horizontal snap rails pinned to start when async TV interleaving or tab changes reorder items.
  React.useEffect(() => {
    const el = trendingRailRef.current;
    if (!el) return;
    el.scrollLeft = 0;
    const raf = window.requestAnimationFrame(() => {
      if (trendingRailRef.current) trendingRailRef.current.scrollLeft = 0;
    });
    return () => window.cancelAnimationFrame(raf);
  }, [trendingRestKey, trendingWindow, contentType]);

  React.useEffect(() => {
    const el = freshRailRef.current;
    if (!el) return;
    el.scrollLeft = 0;
    const raf = window.requestAnimationFrame(() => {
      if (freshRailRef.current) freshRailRef.current.scrollLeft = 0;
    });
    return () => window.cancelAnimationFrame(raf);
  }, [freshKey, freshTab, contentType]);

  // World Cinema diptych + companion grid
  const worldKey = `${isTvMode ? "tv" : "m"}:${worldTab.id}`;
  const worldItems = React.useMemo(() => {
    const cached = worldCache[worldKey] || [];
    if (cached.length >= 4) return cached;
    return blendedPool.slice(0, 6);
  }, [worldCache, worldKey, blendedPool]);
  const worldDiptych = worldItems.slice(0, 2);
  const worldCompanions = worldItems.slice(2, 6);

  // More to Explore 6-poster row
  const exploreItems = React.useMemo(() => {
    if (isTvMode) {
      if (!tvSupported) return [];
      if (exploreCol.id === "scifi") {
        const s = safeTvPop.filter((i) => ((i as any).genre_ids || []).includes(10765));
        return (s.length >= 4 ? s : safeTvPop).slice(0, 6);
      }
      if (exploreCol.id === "decades") return [...safeTvTop].sort((a, b) => (a.release_date || "").localeCompare(b.release_date || "")).slice(0, 6);
      if (exploreCol.id === "intl") return safeTvTop.slice(0, 6);
      return safeTvWeek.slice(0, 6);
    }
    if (exploreCol.id === "global_mix") return blendGlobalAndIndian(safeBeyond, safeIndian, 6);
    if (exploreCol.id === "under_120") return (under120Films.length > 0 ? under120Films : safeGems).slice(0, 6);
    if (exploreCol.id === "scifi") return safeSciFi.slice(0, 6);
    if (exploreCol.id === "weekend") return blendGlobalAndIndian(safeAdrenaline, safeIndian, 6);
    if (exploreCol.id === "decades") {
      return [...safeAcclaimed].sort((a, b) => (a.release_date || "9999").localeCompare(b.release_date || "9999")).slice(0, 6);
    }
    return (intlMasterpieces.length > 0 ? intlMasterpieces : safeIndian).slice(0, 6);
  }, [isTvMode, tvSupported, exploreCol.id, safeTvPop, safeTvTop, safeTvWeek, safeBeyond, safeIndian, under120Films, safeGems, safeSciFi, safeAdrenaline, safeAcclaimed, intlMasterpieces]);

  const activeIndianTab = INDIAN_TABS.find((t) => t.code === indianLang) || INDIAN_TABS[0];
  const indianLeadRaw = safeIndian[0] || null;
  const indianGridRaw = safeIndian.slice(1, 5);

  const visibleForRatings = React.useMemo(
    () => [
      ...previewStrip,
      trendingLead,
      ...trendingRest,
      indianLeadRaw,
      ...indianGridRaw,
      ...rankedFilms,
      ...freshItems,
      ...worldDiptych,
      ...worldCompanions,
      ...exploreItems,
      surpriseFilm,
    ].filter((x): x is Movie => Boolean(x)),
    [previewStrip, trendingLead, trendingRest, indianLeadRaw, indianGridRaw, rankedFilms, freshItems, worldDiptych, worldCompanions, exploreItems, surpriseFilm]
  );
  const { enrichMovie: enrichDiscoverRating } = useExternalRatingsMap(visibleForRatings);
  const ratedPreviewStrip = React.useMemo(() => previewStrip.map(enrichDiscoverRating), [previewStrip, enrichDiscoverRating]);
  const ratedTrendingLead = trendingLead ? enrichDiscoverRating(trendingLead) : null;
  const ratedTrendingRest = React.useMemo(() => trendingRest.map(enrichDiscoverRating), [trendingRest, enrichDiscoverRating]);
  const indianLead = indianLeadRaw ? enrichDiscoverRating(indianLeadRaw) : null;
  const indianGrid = React.useMemo(() => indianGridRaw.map(enrichDiscoverRating), [indianGridRaw, enrichDiscoverRating]);
  const ratedRankedFilms = React.useMemo(() => rankedFilms.map(enrichDiscoverRating), [rankedFilms, enrichDiscoverRating]);
  const ratedFreshItems = React.useMemo(() => freshItems.map(enrichDiscoverRating), [freshItems, enrichDiscoverRating]);
  const ratedWorldDiptych = React.useMemo(() => worldDiptych.map(enrichDiscoverRating), [worldDiptych, enrichDiscoverRating]);
  const ratedWorldCompanions = React.useMemo(() => worldCompanions.map(enrichDiscoverRating), [worldCompanions, enrichDiscoverRating]);
  const ratedExploreItems = React.useMemo(() => exploreItems.map(enrichDiscoverRating), [exploreItems, enrichDiscoverRating]);
  const ratedSurpriseFilm = surpriseFilm ? enrichDiscoverRating(surpriseFilm) : null;

  const modes = [
    { id: "mood" as const, label: "Pick Your Mood", icon: Sparkles },
    { id: "surprise" as const, label: "Surprise Me", icon: Shuffle },
    { id: "genre" as const, label: "Explore by Genre", icon: Film },
    { id: "cinema" as const, label: isTvMode ? "Choose Your Origin" : "Choose Your Cinema", icon: Globe },
    { id: "quick" as const, label: "Quick Discovery", icon: Zap },
  ];

  // Mirrored Zigzag Peripheral Poster Column (preserves 0040fa4 brightness targets!)
  const renderZigzagColumn = (items: Movie[], side: "left" | "right") => (
    <div
      data-testid={side === "left" ? "ambient-posters-left" : "ambient-posters-right"}
      className="hidden min-[1360px]:flex flex-col justify-between h-full min-h-[580px] py-2 gap-4 select-none"
    >
      {items.map((m, idx) => {
        const yr = formatYear(m.release_date);
        const alignClass =
          side === "left"
            ? idx % 2 === 0
              ? "self-start"
              : "self-end"
            : idx % 2 === 0
              ? "self-end"
              : "self-start";
        return (
          <button
            key={getCompositeKey(m)}
            type="button"
            data-testid="ambient-poster-btn"
            onClick={() => onOpenDetail(m)}
            aria-label={`Open ${m.title}`}
            title={yr && yr !== "--" ? `${m.title} (${yr})` : m.title}
            className={cn(
              "group relative w-[108px] 2xl:w-[118px] shrink-0 rounded-xl overflow-hidden bg-elevated opacity-100 shadow-[0_22px_50px_-14px_rgba(0,0,0,0.88)] hover:shadow-[0_26px_54px_-12px_rgba(0,0,0,0.95)] transition-[transform,box-shadow] duration-300 ease-out hover:-translate-y-1 hover:scale-[1.03] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              alignClass
            )}
          >
            <DiscoverArtwork
              movie={m}
              aspect="poster"
              imageSize="w500"
              loading="eager"
              showOverlay={false}
              hoverScale={false}
              imgClassName="opacity-100 brightness-[1.15] contrast-[1.08] saturate-[1.05] duration-300 group-hover:brightness-[1.20]"
            />
          </button>
        );
      })}
    </div>
  );

  return (
    <div className="space-y-4 pb-14">
      {/* ================================================================= */}
      {/* STAGE 1 — MIRRORED ZIGZAG CENTER STAGE                           */}
      {/* ================================================================= */}
      <section aria-label="Interactive Discovery Canvas" className="relative pt-4 pb-8 md:pt-7 md:pb-12">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[420px]"
          style={{
            background: "radial-gradient(ellipse 56% 52% at 50% 18%, rgba(255,255,255,0.035), transparent 72%)",
          }}
        />

        <div
          data-testid="ambient-hero-posters"
          className="relative z-10 mx-auto max-w-[1520px] grid grid-cols-1 min-[1360px]:grid-cols-[232px_minmax(0,1fr)_232px] 2xl:grid-cols-[260px_minmax(0,1fr)_260px] min-[1360px]:gap-8 2xl:gap-12 items-stretch"
        >
          {ambientLeft.length >= 4 ? renderZigzagColumn(ambientLeft, "left") : <div className="hidden min-[1360px]:block" />}

          {/* Centered Editorial Console */}
          <div className="min-w-0 flex flex-col justify-center">
            <div className="text-center max-w-2xl mx-auto px-2">
              <p className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                Cineaste Discovery Engine
              </p>
              <h2 className="mt-2.5 font-heading text-3xl sm:text-4xl md:text-[42px] font-extrabold tracking-tight text-foreground leading-[1.08]">
                {isTvMode ? "YOUR NEXT SERIES STARTS HERE" : "YOUR NEXT MOVIE STARTS HERE"}
              </h2>

              {onChangeContentType && (
                <div
                  role="tablist"
                  aria-label="Content type"
                  className="mt-5 inline-flex items-center gap-1 rounded-full bg-card p-1 shadow-[0_8px_24px_-12px_rgba(0,0,0,0.8)]"
                >
                  {[
                    { id: "everything" as const, label: "Everything" },
                    { id: "movie" as const, label: "Movies" },
                    { id: "tv" as const, label: "TV Series" },
                  ].map((tab) => {
                    const active = contentType === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        data-testid={`content-type-${tab.id}`}
                        onClick={() => onChangeContentType(tab.id)}
                        className={cn(
                          "rounded-full px-4 py-1.5 text-xs font-semibold transition-colors cursor-pointer",
                          active
                            ? "bg-primary text-primary-foreground"
                            : "text-muted-foreground hover:text-foreground"
                        )}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {showTvBlocked ? (
              <div
                data-testid="tv-credentials-notice"
                className="mt-6 rounded-2xl bg-card p-7 sm:p-10 text-center max-w-2xl mx-auto space-y-3"
              >
                <p className="text-[11px] font-medium uppercase tracking-[0.22em] text-muted-foreground">
                  Live TV Series Data Unavailable
                </p>
                <h3 className="font-heading text-xl font-semibold text-foreground">
                  Direct TMDB Credentials Required
                </h3>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  {tvUnavailableMessage ||
                    "Live TV Series discovery requires TMDB_API_KEY or TMDB_READ_ACCESS_TOKEN on the server."}
                </p>
                {onChangeContentType && (
                  <button
                    type="button"
                    onClick={() => onChangeContentType("movie")}
                    className="mt-2 rounded-full bg-primary px-5 py-2 text-xs font-semibold text-primary-foreground hover:opacity-90 cursor-pointer"
                  >
                    Browse Movies
                  </button>
                )}
              </div>
            ) : (
              <>
                {/* 5 Discovery Mode Tabs */}
                <div className="mt-5 flex items-center justify-start sm:justify-center gap-2 overflow-x-auto pb-1 no-scrollbar">
                  {modes.map((m) => {
                    const Icon = m.icon;
                    const active = mode === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setMode(m.id)}
                        className={cn(
                          "flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-xs sm:text-[13px] font-medium transition-colors cursor-pointer",
                          active
                            ? "bg-foreground/[0.14] text-foreground font-semibold"
                            : "bg-card text-muted-foreground hover:bg-elevated hover:text-foreground"
                        )}
                      >
                        <Icon className="h-3.5 w-3.5" />
                        <span>{m.label}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Borderless Tonal Interactive Console + Live 6-Poster Preview */}
                <div className="mt-4 rounded-2xl bg-card/95 p-5 sm:p-6 shadow-[0_28px_72px_-24px_rgba(0,0,0,0.88)]">
                  {mode === "mood" && (
                    <div>
                      <div className="flex flex-wrap items-center justify-center gap-1.5">
                        {MOODS.map((m) => (
                          <button
                            key={m.id}
                            type="button"
                            aria-pressed={selectedMood.id === m.id}
                            onClick={() => setSelectedMood(m)}
                            className={cn(
                              "rounded-full px-3 py-1.5 text-[11.5px] font-medium whitespace-nowrap transition-colors cursor-pointer",
                              selectedMood.id === m.id
                                ? "bg-foreground/[0.16] text-foreground font-semibold"
                                : "bg-elevated text-muted-foreground hover:bg-accent hover:text-foreground"
                            )}
                          >
                            {m.id}
                          </button>
                        ))}
                      </div>
                      <p className="mt-3 text-center text-xs text-muted-foreground">{selectedMood.note}</p>
                    </div>
                  )}

                  {mode === "genre" && (
                    <div className="flex flex-wrap items-center justify-center gap-2">
                      {activeGenreOptions.map((g) => (
                        <button
                          key={g.id}
                          type="button"
                          aria-pressed={activeGenre.id === g.id}
                          onClick={() => setSelectedGenre(g)}
                          className={cn(
                            "rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                            activeGenre.id === g.id
                              ? "bg-foreground/[0.16] text-foreground font-semibold"
                              : "bg-elevated text-muted-foreground hover:bg-accent hover:text-foreground"
                          )}
                        >
                          {g.label}
                        </button>
                      ))}
                    </div>
                  )}

                  {mode === "cinema" && (
                    <div className="flex flex-wrap items-center justify-center gap-2">
                      {CINEMA_REGIONS.map((region) => (
                        <button
                          key={region.id}
                          type="button"
                          aria-pressed={selectedCinema.id === region.id}
                          onClick={() => setSelectedCinema(region)}
                          className={cn(
                            "rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                            selectedCinema.id === region.id
                              ? "bg-foreground/[0.16] text-foreground font-semibold"
                              : "bg-elevated text-muted-foreground hover:bg-accent hover:text-foreground"
                          )}
                        >
                          {region.label}
                        </button>
                      ))}
                    </div>
                  )}

                  {mode === "quick" && (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      {[
                        {
                          id: "unexpected" as const,
                          title: "Something Unexpected",
                          sub: isTvMode ? "Genre-bending mystery & sci-fi series" : "Genre-bending global & indie cinema",
                        },
                        {
                          id: "under_2h" as const,
                          title: isTvMode ? "Acclaimed Prestige TV" : "Masterpiece Under 2h",
                          sub: isTvMode ? "Consensus critical favorites" : "Tightly paced classics under 120m",
                        },
                        {
                          id: "hidden_gem" as const,
                          title: "Hidden Gem",
                          sub: "Acclaimed, under-the-radar picks",
                        },
                      ].map((q) => {
                        const active = quickPrompt === q.id;
                        return (
                          <button
                            key={q.id}
                            type="button"
                            aria-pressed={active}
                            onClick={() => setQuickPrompt(q.id)}
                            className={cn(
                              "rounded-xl p-3.5 text-left transition-colors cursor-pointer",
                              active
                                ? "bg-foreground/[0.15] text-foreground"
                                : "bg-elevated text-foreground/85 hover:bg-accent"
                            )}
                          >
                            <div className="text-xs font-bold">{q.title}</div>
                            <div className="mt-0.5 text-[11px] text-muted-foreground">{q.sub}</div>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {mode === "surprise" && (
                    <div>
                      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
                        <select
                          aria-label="Surprise Genre"
                          value={surpriseGenre}
                          onChange={(e) => setSurpriseGenre(e.target.value)}
                          className="rounded-xl bg-elevated px-3 py-2.5 text-xs text-foreground outline-none cursor-pointer"
                        >
                          <option value="">Any Genre</option>
                          {activeGenreOptions.map((g) => (
                            <option key={g.id} value={g.id}>{g.label}</option>
                          ))}
                        </select>
                        <select
                          aria-label="Surprise Language"
                          value={surpriseLang}
                          onChange={(e) => setSurpriseLang(e.target.value)}
                          className="rounded-xl bg-elevated px-3 py-2.5 text-xs text-foreground outline-none cursor-pointer"
                        >
                          <option value="">Any Language</option>
                          {CINEMA_REGIONS.filter((c) => c.lang).map((c) => (
                            <option key={c.id} value={c.lang}>{c.label}</option>
                          ))}
                        </select>
                        <select
                          aria-label="Surprise Min Rating"
                          value={surpriseMinRating}
                          onChange={(e) => setSurpriseMinRating(Number(e.target.value))}
                          className="rounded-xl bg-elevated px-3 py-2.5 text-xs text-foreground outline-none cursor-pointer"
                        >
                          <option value={6.5}>6.5+ Acclaimed</option>
                          <option value={7.5}>7.5+ High Score</option>
                          <option value={8.0}>8.0+ Masterworks</option>
                        </select>
                        <button
                          type="button"
                          onClick={handleSpinSurprise}
                          disabled={surpriseLoading}
                          className="flex items-center justify-center gap-2 rounded-full bg-primary px-4 py-2.5 text-xs font-bold text-primary-foreground hover:opacity-90 disabled:opacity-60 cursor-pointer"
                        >
                          <Shuffle className="h-3.5 w-3.5" />
                          <span>{surpriseLoading ? "Picking..." : "Surprise Me"}</span>
                        </button>
                      </div>

                      {ratedSurpriseFilm && (() => {
                        const sRatings = getVerifiedExternalRatings(ratedSurpriseFilm);
                        return (
                        <div className="mt-5 flex flex-col sm:flex-row gap-5 rounded-xl bg-elevated/80 p-4 sm:p-5">
                          <div className="w-28 sm:w-32 shrink-0 rounded-xl overflow-hidden">
                            <DiscoverArtwork movie={ratedSurpriseFilm} aspect="poster" loading="eager" showOverlay={false} />
                          </div>
                          <div className="flex flex-col justify-between min-w-0">
                            <div>
                              <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground tabular-nums">
                                <span>{formatYear(ratedSurpriseFilm.release_date) || "Cinema"}</span>
                                <span>·</span>
                                <span>{getLangLabel(ratedSurpriseFilm)}</span>
                                {sRatings.imdb && (
                                  <>
                                    <span>·</span>
                                    <span className="text-foreground font-semibold">
                                      IMDb {sRatings.imdb.formatted}
                                    </span>
                                  </>
                                )}
                                {sRatings.letterboxd && (
                                  <>
                                    <span>·</span>
                                    <span className="text-foreground font-semibold">
                                      Letterboxd {sRatings.letterboxd.formatted}
                                    </span>
                                  </>
                                )}
                              </div>
                              <h3 className="mt-1.5 font-heading text-xl font-bold text-foreground">
                                {ratedSurpriseFilm.title}
                              </h3>
                              {ratedSurpriseFilm.overview && (
                                <p className="mt-2 text-xs sm:text-sm text-muted-foreground leading-relaxed line-clamp-3">
                                  {ratedSurpriseFilm.overview}
                                </p>
                              )}
                            </div>
                            <div className="mt-4 flex flex-wrap items-center gap-2.5">
                              <button
                                type="button"
                                onClick={() => onOpenDetail(ratedSurpriseFilm)}
                                className="inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-xs font-bold text-primary-foreground hover:opacity-90 cursor-pointer"
                              >
                                <span>{isTvSeries(ratedSurpriseFilm) ? "Open Series" : "Open Film"}</span>
                                <ArrowUpRight className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onToggleWatchlist(ratedSurpriseFilm)}
                                className="inline-flex items-center gap-1.5 rounded-full bg-card px-4 py-2 text-xs font-medium text-foreground hover:bg-accent cursor-pointer"
                              >
                                <Bookmark
                                  className="h-3.5 w-3.5"
                                  fill={watchlistMap[getCompositeKey(ratedSurpriseFilm)] ? "currentColor" : "none"}
                                />
                                <span>
                                  {watchlistMap[getCompositeKey(ratedSurpriseFilm)] ? "In Watchlist" : "Watchlist"}
                                </span>
                              </button>
                            </div>
                          </div>
                        </div>
                        );
                      })()}
                    </div>
                  )}

                  {mode !== "surprise" && (
                    <div className="mt-6 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6 gap-3.5 sm:gap-4">
                      {canvasLoading || (isLoading && ratedPreviewStrip.length === 0)
                        ? Array.from({ length: 6 }).map((_, i) => (
                            <div key={i} className="space-y-2 animate-pulse">
                              <div className="aspect-[2/3] rounded-xl bg-elevated" />
                              <div className="h-3 w-3/4 rounded bg-elevated" />
                            </div>
                          ))
                        : ratedPreviewStrip.map((m) => {
                            const ck = getCompositeKey(m);
                            return (
                              <DiscoverPosterCard
                                key={ck}
                                movie={m}
                                loading="eager"
                                inWatchlist={Boolean(watchlistMap[ck])}
                                inFavorite={Boolean(libraryMap[ck]?.is_favorite)}
                                onSelect={onOpenDetail}
                                onToggleWatchlist={onToggleWatchlist}
                                onToggleFavorite={onToggleFavorite}
                              />
                            );
                          })}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>

          {ambientRight.length >= 4 ? renderZigzagColumn(ambientRight, "right") : <div className="hidden min-[1360px]:block" />}
        </div>
      </section>

      {!showTvBlocked && (
        <>
          {/* ================================================================= */}
          {/* STAGE 2 — TRENDING CINEMA (#01 PANORAMIC + RANKED REEL #02–#10)   */}
          {/* ================================================================= */}
          {trendingLead && (
            <section aria-label="Trending Cinema" className="mx-auto max-w-[1380px] py-10 sm:py-14 cineaste-divider">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
                <div>
                  <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                    <Flame className="h-3.5 w-3.5 text-brand" />
                    <span>Global Momentum · Live Pulse</span>
                  </p>
                  <h2 className="mt-1 font-heading text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
                    {isTvMode ? "Trending Series" : "Trending Cinema"}
                  </h2>
                </div>

                <div className="flex items-center gap-3">
                  <div className="inline-flex rounded-full bg-card p-1">
                    {([
                      { id: "day" as const, label: "Today" },
                      { id: "week" as const, label: "This Week" },
                    ]).map((w) => (
                      <button
                        key={w.id}
                        type="button"
                        data-testid={`trending-window-${w.id}`}
                        onClick={() => setTrendingWindow(w.id)}
                        className={cn(
                          "rounded-full px-3.5 py-1 text-xs font-semibold transition-colors cursor-pointer",
                          trendingWindow === w.id
                            ? "bg-primary text-primary-foreground"
                            : "text-muted-foreground hover:text-foreground"
                        )}
                      >
                        {w.label}
                      </button>
                    ))}
                  </div>

                  <div className="hidden md:flex items-center gap-1.5">
                    <button
                      type="button"
                      aria-label="Scroll trending left"
                      onClick={() => trendingRailRef.current?.scrollBy({ left: -420, behavior: "smooth" })}
                      className="p-2 rounded-full bg-card text-muted-foreground hover:bg-elevated hover:text-foreground transition-colors cursor-pointer"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label="Scroll trending right"
                      onClick={() => trendingRailRef.current?.scrollBy({ left: 420, behavior: "smooth" })}
                      className="p-2 rounded-full bg-card text-muted-foreground hover:bg-elevated hover:text-foreground transition-colors cursor-pointer"
                    >
                      <ChevronRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>

              {/* #01 Trending Panoramic Banner */}
              <article
                role="button"
                tabIndex={0}
                onClick={(e) => {
                  if ((e.target as HTMLElement)?.closest("button, a")) return;
                  onOpenDetail(trendingLead);
                }}
                onKeyDown={(e) => {
                  if (e.target !== e.currentTarget) return;
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onOpenDetail(trendingLead);
                  }
                }}
                className="group relative mb-7 grid grid-cols-1 lg:grid-cols-12 rounded-2xl overflow-hidden bg-card shadow-[0_24px_64px_-22px_rgba(0,0,0,0.88)] cursor-pointer"
              >
                <div className="relative lg:col-span-7 overflow-hidden min-h-[240px] lg:min-h-[340px]">
                  <DiscoverArtwork movie={trendingLead} aspect="still" imageSize="w780" loading="eager" className="h-full w-full aspect-video lg:aspect-auto" />
                  <div className="absolute top-4 left-4 flex items-center gap-2 z-10">
                    <span className="rounded-md bg-primary px-2.5 py-1 text-[10.5px] font-extrabold text-primary-foreground">
                      #01 TRENDING
                    </span>
                    <span className="rounded-md bg-black/75 backdrop-blur-md px-2.5 py-1 text-[10.5px] font-semibold uppercase text-white">
                      {isTvSeries(trendingLead) ? "TV Series" : "Feature Film"}
                    </span>
                  </div>
                  <DiscoverActionIcons
                    movie={trendingLead}
                    inWatchlist={Boolean(watchlistMap[getCompositeKey(trendingLead)])}
                    inFavorite={Boolean(libraryMap[getCompositeKey(trendingLead)]?.is_favorite)}
                    onToggleWatchlist={onToggleWatchlist}
                    onToggleFavorite={onToggleFavorite}
                    className="absolute top-3.5 right-3.5 z-20"
                  />
                </div>
                <div className="lg:col-span-5 p-6 sm:p-8 flex flex-col justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground tabular-nums">
                      <span>{formatYear(trendingLead.release_date) || "Cinema"}</span>
                      <span>·</span>
                      <span>{getLangLabel(trendingLead)}</span>
                      {ratedTrendingLead && (() => {
                        const tr = getVerifiedExternalRatings(ratedTrendingLead);
                        return (
                          <>
                            {tr.imdb && (
                              <>
                                <span>·</span>
                                <span className="text-foreground font-semibold">
                                  IMDb {tr.imdb.formatted}
                                </span>
                              </>
                            )}
                            {tr.letterboxd && (
                              <>
                                <span>·</span>
                                <span className="text-foreground font-semibold">
                                  Letterboxd {tr.letterboxd.formatted}
                                </span>
                              </>
                            )}
                          </>
                        );
                      })()}
                    </div>
                    <h3 className="mt-2.5 font-heading text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
                      {trendingLead.title}
                    </h3>
                    {trendingLead.overview && (
                      <p className="mt-3 text-sm text-muted-foreground leading-relaxed line-clamp-3">
                        {trendingLead.overview}
                      </p>
                    )}
                  </div>
                  <div className="mt-6 flex items-center gap-3">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-xs font-bold text-primary-foreground">
                      <span>{isTvSeries(trendingLead) ? "Explore Series" : "Explore Title"}</span>
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </span>
                  </div>
                </div>
              </article>

              {/* #02–#10 Ranked Horizontal Reel */}
              <div ref={trendingRailRef} className="flex gap-4 overflow-x-auto no-scrollbar snap-x pb-2">
                {ratedTrendingRest.map((m, idx) => {
                  const ck = getCompositeKey(m);
                  return (
                    <div key={ck} className="w-[44vw] sm:w-[178px] md:w-[190px] shrink-0 snap-start">
                      <DiscoverPosterCard
                        movie={m}
                        rank={idx + 2}
                        inWatchlist={Boolean(watchlistMap[ck])}
                        inFavorite={Boolean(libraryMap[ck]?.is_favorite)}
                        onSelect={onOpenDetail}
                        onToggleWatchlist={onToggleWatchlist}
                        onToggleFavorite={onToggleFavorite}
                      />
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* ================================================================= */}
          {/* STAGE 3 — INDIAN CINEMA (7/5 ASYMMETRIC EDITORIAL SHOWCASE)       */}
          {/* ================================================================= */}
          {!isTvMode && (
            <section aria-label="Indian Cinema" className="mx-auto max-w-[1380px] py-10 sm:py-14 cineaste-divider">
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                    Featured Regional Showcase
                  </p>
                  <h2 className="mt-1 font-heading text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
                    Indian Cinema
                  </h2>
                  <p className="mt-1 text-sm text-text-secondary">{activeIndianTab.note}</p>
                </div>

                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
                  {INDIAN_TABS.map((tab) => (
                    <button
                      key={tab.code}
                      type="button"
                      onClick={() => onSelectIndianLang(tab.code)}
                      className={cn(
                        "shrink-0 rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                        indianLang === tab.code
                          ? "bg-primary text-primary-foreground font-semibold"
                          : "bg-card text-muted-foreground hover:text-foreground"
                      )}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              {isLoadingIndian && !indianLead ? (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 animate-pulse">
                  <div className="lg:col-span-7 aspect-video rounded-2xl bg-card" />
                  <div className="lg:col-span-5 grid grid-cols-2 gap-4">
                    {Array.from({ length: 4 }).map((_, i) => (
                      <div key={i} className="aspect-[2/3] rounded-xl bg-card" />
                    ))}
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:items-stretch">
                  {indianLead && (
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
                      className="group lg:col-span-7 h-full flex flex-col rounded-2xl bg-card shadow-[0_22px_54px_-22px_rgba(0,0,0,0.85)] overflow-hidden cursor-pointer"
                    >
                      <div className="relative flex-1 min-h-[260px] lg:min-h-[380px] overflow-hidden">
                        <DiscoverArtwork movie={indianLead} aspect="still" imageSize="w780" className="h-full" />
                        <DiscoverActionIcons
                          movie={indianLead}
                          inWatchlist={Boolean(watchlistMap[getCompositeKey(indianLead)])}
                          inFavorite={Boolean(libraryMap[getCompositeKey(indianLead)]?.is_favorite)}
                          onToggleWatchlist={onToggleWatchlist}
                          onToggleFavorite={onToggleFavorite}
                          className="absolute top-3.5 right-3.5 z-20"
                        />
                      </div>
                      <div className="p-6 sm:p-7">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground tabular-nums">
                          <span className="uppercase tracking-wider">{getLangLabel(indianLead)}</span>
                          <span>·</span>
                          <span>{formatYear(indianLead.release_date) || "Cinema"}</span>
                          {(() => {
                            const ir = getVerifiedExternalRatings(indianLead);
                            return (
                              <>
                                {ir.imdb && (
                                  <>
                                    <span>·</span>
                                    <span className="text-foreground font-semibold">
                                      IMDb {ir.imdb.formatted}
                                    </span>
                                  </>
                                )}
                                {ir.letterboxd && (
                                  <>
                                    <span>·</span>
                                    <span className="text-foreground font-semibold">
                                      Letterboxd {ir.letterboxd.formatted}
                                    </span>
                                  </>
                                )}
                              </>
                            );
                          })()}
                        </div>
                        <h3 className="mt-2 font-heading text-2xl font-bold text-foreground">
                          {indianLead.title}
                        </h3>
                        {indianLead.overview && (
                          <p className="mt-2 text-sm text-muted-foreground leading-relaxed line-clamp-2">
                            {indianLead.overview}
                          </p>
                        )}
                        <div className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-foreground">
                          <span>Explore Film</span>
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </div>
                      </div>
                    </article>
                  )}

                  <div className="lg:col-span-5 grid grid-cols-2 gap-4">
                    {indianGrid.map((m) => {
                      const ck = getCompositeKey(m);
                      return (
                        <DiscoverPosterCard
                          key={ck}
                          movie={m}
                          inWatchlist={Boolean(watchlistMap[ck])}
                          inFavorite={Boolean(libraryMap[ck]?.is_favorite)}
                          onSelect={onOpenDetail}
                          onToggleWatchlist={onToggleWatchlist}
                          onToggleFavorite={onToggleFavorite}
                        />
                      );
                    })}
                  </div>
                </div>
              )}
            </section>
          )}

          {/* ================================================================= */}
          {/* STAGE 4 — BEST MOVIES & TV SERIES (NUMBERED LEADERBOARD 01–08)    */}
          {/* ================================================================= */}
          <section aria-label="Best Movies and TV Series" className="mx-auto max-w-[1380px] py-10 sm:py-14 cineaste-divider">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-6">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                  Curated Rankings · IMDb Scores
                </p>
                <h2 className="mt-1 font-heading text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
                  {isTvMode ? "Best TV Series" : contentType === "movie" ? "Best Movies" : "Best Movies & TV Series"}
                </h2>
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
                {BEST_TABS.map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setBestTab(tab.id)}
                    className={cn(
                      "shrink-0 rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                      bestTab === tab.id
                        ? "bg-primary text-primary-foreground font-semibold"
                        : "bg-card text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {ratedRankedFilms.map((m, idx) => {
                const ck = getCompositeKey(m);
                return (
                  <article
                    key={ck}
                    role="button"
                    tabIndex={0}
                    onClick={(e) => {
                      if ((e.target as HTMLElement)?.closest("button, a")) return;
                      onOpenDetail(m);
                    }}
                    onKeyDown={(e) => {
                      if (e.target !== e.currentTarget) return;
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        onOpenDetail(m);
                      }
                    }}
                    className="group flex items-center gap-3.5 sm:gap-4 rounded-2xl bg-card hover:bg-elevated p-3.5 transition-colors cursor-pointer"
                  >
                    <span className="w-8 shrink-0 text-center text-lg font-bold tabular-nums text-muted-foreground/60 group-hover:text-foreground transition-colors">
                      {String(idx + 1).padStart(2, "0")}
                    </span>
                    <div className="w-12 shrink-0 rounded-lg overflow-hidden shadow-md bg-elevated">
                      <DiscoverArtwork movie={m} aspect="poster" showOverlay={false} loading="eager" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <h3 className="text-sm font-semibold text-foreground truncate">{m.title}</h3>
                      <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground tabular-nums">
                        <span>{formatYear(m.release_date) || "Cinema"}</span>
                        {isTvSeries(m) && (
                          <>
                            <span className="opacity-40">·</span>
                            <span className="text-foreground/90 font-semibold">TV</span>
                          </>
                        )}
                        <span className="opacity-40">·</span>
                        <span>{getLangLabel(m)}</span>
                      </div>
                    </div>

                    <DiscoverActionIcons
                      movie={m}
                      inWatchlist={Boolean(watchlistMap[ck])}
                      inFavorite={Boolean(libraryMap[ck]?.is_favorite)}
                      onToggleWatchlist={onToggleWatchlist}
                      onToggleFavorite={onToggleFavorite}
                      className="shrink-0"
                    />

                    <div className="shrink-0 pr-1 text-right tabular-nums">
                      {(() => {
                        const rr = getVerifiedExternalRatings(m);
                        if (rr.imdb) {
                          return (
                            <>
                              <div className="text-sm font-bold text-foreground">{rr.imdb.formatted}</div>
                              <div className="text-[9.5px] uppercase tracking-wider text-muted-foreground">IMDb</div>
                            </>
                          );
                        }
                        if (rr.letterboxd) {
                          return (
                            <>
                              <div className="text-sm font-bold text-foreground">{rr.letterboxd.formatted}</div>
                              <div className="text-[9.5px] uppercase tracking-wider text-muted-foreground">Letterboxd</div>
                            </>
                          );
                        }
                        return (
                          <>
                            <div className="text-sm font-semibold text-muted-foreground/70">—</div>
                            <div className="text-[9.5px] uppercase tracking-wider text-muted-foreground">IMDb</div>
                          </>
                        );
                      })()}
                    </div>
                  </article>
                );
              })}
            </div>
          </section>

          {/* ================================================================= */}
          {/* STAGE 5 — FRESH & UPCOMING (HORIZONTAL 16:9 WIDESCREEN STILLS)    */}
          {/* ================================================================= */}
          <section aria-label="Fresh and Upcoming" className="mx-auto max-w-[1380px] py-10 sm:py-14 cineaste-divider">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                  {isTvMode ? "On The Air & Returning" : "Now & Next in Cinema"}
                </p>
                <h2 className="mt-1 font-heading text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
                  Fresh &amp; Upcoming
                </h2>
              </div>

              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                  {FRESH_TABS.map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setFreshTab(tab.id)}
                      className={cn(
                        "shrink-0 rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                        freshTab === tab.id
                          ? "bg-primary text-primary-foreground font-semibold"
                          : "bg-card text-muted-foreground hover:text-foreground"
                      )}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <div className="hidden md:flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    aria-label="Scroll fresh left"
                    onClick={() => freshRailRef.current?.scrollBy({ left: -400, behavior: "smooth" })}
                    className="p-2 rounded-full bg-card text-muted-foreground hover:bg-elevated hover:text-foreground transition-colors cursor-pointer"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label="Scroll fresh right"
                    onClick={() => freshRailRef.current?.scrollBy({ left: 400, behavior: "smooth" })}
                    className="p-2 rounded-full bg-card text-muted-foreground hover:bg-elevated hover:text-foreground transition-colors cursor-pointer"
                  >
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>

            <div ref={freshRailRef} className="flex gap-5 overflow-x-auto no-scrollbar snap-x pb-1">
              {ratedFreshItems.map((m) => {
                const ck = getCompositeKey(m);
                return (
                  <article
                    key={ck}
                    role="button"
                    tabIndex={0}
                    onClick={(e) => {
                      if ((e.target as HTMLElement)?.closest("button, a")) return;
                      onOpenDetail(m);
                    }}
                    onKeyDown={(e) => {
                      if (e.target !== e.currentTarget) return;
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        onOpenDetail(m);
                      }
                    }}
                    className="group w-[82vw] sm:w-[336px] md:w-[372px] shrink-0 snap-start cursor-pointer"
                  >
                    <div className="relative overflow-hidden rounded-2xl bg-card shadow-[0_18px_42px_-18px_rgba(0,0,0,0.85)]">
                      <DiscoverArtwork movie={m} aspect="still" imageSize="w780" />
                      <DiscoverActionIcons
                        movie={m}
                        inWatchlist={Boolean(watchlistMap[ck])}
                        inFavorite={Boolean(libraryMap[ck]?.is_favorite)}
                        onToggleWatchlist={onToggleWatchlist}
                        onToggleFavorite={onToggleFavorite}
                        className="absolute top-2.5 right-2.5 z-20"
                      />
                      <div className="absolute bottom-3 left-3 flex items-center gap-2 z-10">
                        <span className="rounded-md bg-black/80 backdrop-blur-md px-2.5 py-1 text-[11px] font-semibold text-white">
                          {isTvSeries(m) ? (m as any).show_status || "Series" : formatReleaseLabel(m.release_date)}
                        </span>
                        <span className="rounded-md bg-black/70 backdrop-blur-md px-2 py-1 text-[11px] text-white/85">
                          {isTvSeries(m) ? `TV · ${getLangLabel(m)}` : getLangLabel(m)}
                        </span>
                      </div>
                    </div>
                    <div className="mt-2.5 flex items-baseline justify-between gap-2 px-0.5">
                      <h3 className="text-sm font-semibold text-foreground truncate">{m.title}</h3>
                      {(() => {
                        const fr = getVerifiedExternalRatings(m).primary;
                        return fr ? (
                          <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                            {fr.source} {fr.formatted}
                          </span>
                        ) : null;
                      })()}
                    </div>
                  </article>
                );
              })}
            </div>
          </section>

          {/* ================================================================= */}
          {/* STAGE 5B — UPDATED 2025–26 & HIGH REPEAT VALUE (IMDb + LB)        */}
          {/* ================================================================= */}
          <div className="mx-auto max-w-[1380px] py-10 sm:py-14 cineaste-divider">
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
          </div>

          {/* ================================================================= */}
          {/* STAGE 6 — WORLD CINEMA (2-CARD DIPTYCH + 4-COLUMN COMPANIONS)     */}
          {/* ================================================================= */}
          <section aria-label="World Cinema" className="mx-auto max-w-[1380px] py-10 sm:py-14 cineaste-divider">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                  Global Auteurs &amp; Masterworks
                </p>
                <h2 className="mt-1 font-heading text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
                  World Cinema
                </h2>
                <p className="mt-1 text-sm text-text-secondary">{worldTab.note}</p>
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
                {WORLD_TABS.map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setWorldTab(tab)}
                    className={cn(
                      "shrink-0 rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                      worldTab.id === tab.id
                        ? "bg-primary text-primary-foreground font-semibold"
                        : "bg-card text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {worldLoading && worldDiptych.length === 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 animate-pulse">
                <div className="aspect-video rounded-2xl bg-card" />
                <div className="aspect-video rounded-2xl bg-card" />
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-7">
                  {ratedWorldDiptych.map((m) => {
                    const ck = getCompositeKey(m);
                    return (
                      <article
                        key={ck}
                        role="button"
                        tabIndex={0}
                        onClick={(e) => {
                          if ((e.target as HTMLElement)?.closest("button, a")) return;
                          onOpenDetail(m);
                        }}
                        onKeyDown={(e) => {
                          if (e.target !== e.currentTarget) return;
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            onOpenDetail(m);
                          }
                        }}
                        className="group relative rounded-2xl overflow-hidden bg-card shadow-[0_22px_54px_-22px_rgba(0,0,0,0.85)] cursor-pointer"
                      >
                        <div className="relative overflow-hidden">
                          <DiscoverArtwork movie={m} aspect="still" imageSize="w780" />
                          <DiscoverActionIcons
                            movie={m}
                            inWatchlist={Boolean(watchlistMap[ck])}
                            inFavorite={Boolean(libraryMap[ck]?.is_favorite)}
                            onToggleWatchlist={onToggleWatchlist}
                            onToggleFavorite={onToggleFavorite}
                            className="absolute top-3 right-3 z-20"
                          />
                          <div className="absolute bottom-3.5 left-4 right-4 z-10">
                            <div className="flex items-center gap-2 text-[11px] font-medium text-white/80 tabular-nums">
                              <span className="uppercase tracking-wider">{getLangLabel(m)}</span>
                              <span>·</span>
                              <span>{formatYear(m.release_date) || "Cinema"}</span>
                              {isTvSeries(m) && (
                                <>
                                  <span>·</span>
                                  <span>TV</span>
                                </>
                              )}
                            </div>
                            <h3 className="mt-1 font-heading text-xl sm:text-2xl font-bold text-white truncate">
                              {m.title}
                            </h3>
                          </div>
                        </div>
                        <div className="px-5 py-4 flex items-center justify-between gap-4">
                          <p className="text-xs text-muted-foreground line-clamp-1">
                            {m.overview || "Acclaimed international cinema on Cineaste."}
                          </p>
                          {(() => {
                            const wr = getVerifiedExternalRatings(m).primary;
                            return wr ? (
                              <span className="shrink-0 text-xs font-semibold text-foreground tabular-nums">
                                {wr.source} {wr.formatted}
                              </span>
                            ) : null;
                          })()}
                        </div>
                      </article>
                    );
                  })}
                </div>

                {worldCompanions.length > 0 && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 sm:gap-5">
                    {ratedWorldCompanions.map((m) => {
                      const ck = getCompositeKey(m);
                      return (
                        <DiscoverPosterCard
                          key={ck}
                          movie={m}
                          inWatchlist={Boolean(watchlistMap[ck])}
                          inFavorite={Boolean(libraryMap[ck]?.is_favorite)}
                          onSelect={onOpenDetail}
                          onToggleWatchlist={onToggleWatchlist}
                          onToggleFavorite={onToggleFavorite}
                        />
                      );
                    })}
                  </div>
                )}
              </>
            )}
          </section>

          {/* ================================================================= */}
          {/* STAGE 7 — BEST ACTRESSES (8-PORTRAIT GALLERY + DOSSIER)           */}
          {/* ================================================================= */}
          <BestActressesSection
            fallbackPool={blendedPool}
            watchlistMap={watchlistMap}
            libraryMap={libraryMap}
            onOpenDetail={onOpenDetail}
            onToggleWatchlist={onToggleWatchlist}
            onToggleFavorite={onToggleFavorite}
          />

          {/* ================================================================= */}
          {/* STAGE 8 — CURATOR'S DOUBLE BILL (LIVE TMDB PAIRING SHUFFLE)       */}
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
          {/* STAGE 9 — MORE TO EXPLORE (CURATED PATHS + 6-COL POSTER GRID)     */}
          {/* ================================================================= */}
          <section aria-label="More to Explore" className="mx-auto max-w-[1380px] py-10 sm:py-14 pb-16 cineaste-divider">
            <div className="mb-5">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                Curated Paths
              </p>
              <h2 className="mt-1 font-heading text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
                More to Explore
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2 mb-3">
              {EXPLORE_COLLECTIONS.map((col) => (
                <button
                  key={col.id}
                  type="button"
                  onClick={() => setExploreCol(col)}
                  className={cn(
                    "rounded-full px-4 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                    exploreCol.id === col.id
                      ? "bg-primary text-primary-foreground font-semibold"
                      : "bg-card text-muted-foreground hover:text-foreground"
                  )}
                >
                  {col.label}
                </button>
              ))}
            </div>

            <p className="mb-6 text-sm text-muted-foreground">{exploreCol.note}</p>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-4">
              {ratedExploreItems.map((m) => {
                const ck = getCompositeKey(m);
                return (
                  <DiscoverPosterCard
                    key={ck}
                    movie={m}
                    inWatchlist={Boolean(watchlistMap[ck])}
                    inFavorite={Boolean(libraryMap[ck]?.is_favorite)}
                    onSelect={onOpenDetail}
                    onToggleWatchlist={onToggleWatchlist}
                    onToggleFavorite={onToggleFavorite}
                  />
                );
              })}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
