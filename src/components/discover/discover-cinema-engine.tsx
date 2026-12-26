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
  getGenres,
  getLangLabel,
  mixMovieAndTv,
} from "@/components/discover/discover-cinema-shared";
import { DoubleFeatureSection } from "@/components/discover/discover-cinema-spotlights";
import { DiscoverCinemaStage } from "@/components/discover/discover-cinema-stage";
import { DiscoverIndianExhibition } from "@/components/discover/discover-indian-exhibition";
import { UpdatedRewatchShowcase } from "@/components/shared/updated-rewatch-showcase";
import {
  dedupeComposite,
  isIndianMedia,
  isInternationalMedia,
  isStrictlyRecentRelease,
  isStrictlyReleased,
  isStrictlyUpcoming,
  mapMovieGenresToTv,
  selectDiverseRow,
  shiftDaysIso,
} from "@/lib/discover-curation";
import {
  fetchUpdatedAndRewatchPools,
  type UpdatedAndRewatchPools,
} from "@/lib/updated-rewatch-service";
import { getCompositeKey, isTvSeries } from "@/lib/media-identity";
import { getVerifiedExternalRatings } from "@/lib/external-ratings";
import { useDragScroll } from "@/lib/use-drag-scroll";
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
  const [indianTv, setIndianTv] = React.useState<Movie[]>([]);
  const [indianTvLoading, setIndianTvLoading] = React.useState(false);
  const [newReleasesTv, setNewReleasesTv] = React.useState<Movie[]>([]);
  const [upcomingTv, setUpcomingTv] = React.useState<Movie[]>([]);
  const [upcomingMoviesLive, setUpcomingMoviesLive] = React.useState<Movie[]>([]);
  const [intlTvMasterpieces, setIntlTvMasterpieces] = React.useState<Movie[]>([]);

  // Interactive controls
  const [trendingWindow, setTrendingWindow] = React.useState<"day" | "week">("week");
  const [movieTrendingDay, setMovieTrendingDay] = React.useState<Movie[]>([]);
  const freshDrag = useDragScroll<HTMLDivElement>();
  const freshRailRef = freshDrag.ref;
  const worldMobileDrag = useDragScroll<HTMLDivElement>();
  const [freshBundle, setFreshBundle] = React.useState<{
    theaters: Movie[];
    ott: Movie[];
    comingSoon: Movie[];
  } | null>(null);
  const [freshBundleLoading, setFreshBundleLoading] = React.useState(true);

  // Interactive accordion index state
  const [worldExpandedIdx, setWorldExpandedIdx] = React.useState(0);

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

  // Initial TV & live regional/date-strict feeds
  React.useEffect(() => {
    const today = new Date().toISOString().slice(0, 10);
    const tomorrow = shiftDaysIso(today, 1);
    const sixMonthsAgo = shiftDaysIso(today, -180);
    let cancelled = false;

    fetchDiscoverQuery({
      sort_by: "popularity.desc",
      "primary_release_date.gte": tomorrow,
      page: 1,
    }).then((upM) => {
      if (!cancelled) setUpcomingMoviesLive(upM.filter((m) => isStrictlyUpcoming(m, today)));
    });

    if (!tvSupported || contentType === "movie") return;
    if (tvTrendingWeek.length > 0 && tvTopRated.length > 0 && newReleasesTv.length > 0) return;

    Promise.all([
      fetchTvQuery("tv_trending", { time_window: "week" }),
      fetchTvQuery("tv_top_rated"),
      fetchTvQuery("tv_on_the_air"),
      fetchTvQuery("tv_popular"),
      fetchTvQuery("tv_discover", {
        first_air_date_gte: sixMonthsAgo,
        first_air_date_lte: today,
        without_genres: "10767|10763|10764|10766",
        sort_by: "popularity.desc",
        min_votes: 5,
      }),
      fetchTvQuery("tv_discover", {
        first_air_date_gte: tomorrow,
        without_genres: "10767|10763|10764|10766",
        sort_by: "popularity.desc",
      }),
      fetchTvQuery("tv_discover", {
        language: "ko|ja|fr|es|de|it",
        without_genres: "10767|10763|10764|10766",
        sort_by: "vote_average.desc",
        min_votes: 200,
      }),
    ]).then(([tr, top, air, pop, nrTv, upTv, intlTv]) => {
      if (cancelled) return;
      setTvTrendingWeek(tr);
      setTvTopRated(top);
      setTvOnTheAir(air);
      setTvPopular(pop);
      setNewReleasesTv(nrTv.filter((m) => isStrictlyRecentRelease(m, today, 180)));
      setUpcomingTv(upTv.filter((m) => isStrictlyUpcoming(m, today)));
      setIntlTvMasterpieces(intlTv.filter(isInternationalMedia));
    });
    return () => {
      cancelled = true;
    };
  }, [tvSupported, contentType, tvTrendingWeek.length, tvTopRated.length, newReleasesTv.length]);

  // Dedicated Indian TV Series fetch (excludes daily soaps, talk, news, reality)
  React.useEffect(() => {
    if (!tvSupported || contentType === "movie") {
      setIndianTv([]);
      return;
    }
    let cancelled = false;
    setIndianTvLoading(true);
    const params: Record<string, any> = {
      with_origin_country: "IN",
      without_genres: "10767|10763|10764|10766",
      sort_by: indianLang === "all" ? "vote_count.desc" : "vote_average.desc",
      min_votes: indianLang === "all" ? 15 : 5,
    };
    if (indianLang !== "all") params.language = indianLang;
    fetchTvQuery("tv_discover", params)
      .then((res) => {
        if (!cancelled) {
          const clean = res.filter(isIndianMedia);
          if (clean.length >= 3 || indianLang === "all") {
            setIndianTv(clean);
          } else {
            // Broaden min_votes cleanly for smaller regional TV catalogs without fabricating data
            void fetchTvQuery("tv_discover", {
              with_origin_country: "IN",
              language: indianLang,
              without_genres: "10767|10763|10764|10766",
              sort_by: "popularity.desc",
            }).then((broader) => {
              if (!cancelled) setIndianTv(broader.filter(isIndianMedia));
            });
          }
        }
      })
      .finally(() => {
        if (!cancelled) setIndianTvLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [tvSupported, contentType, indianLang]);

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

  // Reset accordion index cleanly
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
            with_genres: mapMovieGenresToTv(selectedMood.genres),
            without_genres: "10767|10763|10764|10766",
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
            without_genres: "10767|10763|10764|10766",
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
            without_genres: "10767|10763|10764|10766",
            sort_by: "popularity.desc",
            min_votes: selectedCinema.lang && selectedCinema.lang !== "en" ? 10 : 80,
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
              ? await fetchTvQuery("tv_discover", { sort_by: "vote_average.desc", min_votes: 80, max_votes: 1000, without_genres: "10767|10763|10764|10766" })
              : quickPrompt === "under_2h"
                ? safeTvTop.slice(0, 6)
                : await fetchTvQuery("tv_discover", { with_genres: "9648|10765", sort_by: "vote_average.desc", min_votes: 120, without_genres: "10767|10763|10764|10766" });
        }
      } else {
        const wantMixedTv = contentType === "everything" && tvSupported;
        let movieParams: Record<string, any> = {};
        let tvParams: Record<string, any> = { without_genres: "10767|10763|10764|10766" };

        if (mode === "mood") {
          key = `${wantMixedTv ? "all" : "m"}:mood:${selectedMood.id}`;
          movieParams = { with_genres: selectedMood.genres, sort_by: "popularity.desc", min_votes: 200 };
          tvParams = { ...tvParams, with_genres: mapMovieGenresToTv(selectedMood.genres), sort_by: "popularity.desc", min_votes: 80 };
        } else if (mode === "genre") {
          key = `${wantMixedTv ? "all" : "m"}:genre:${activeGenre.id}`;
          movieParams = { with_genres: activeGenre.id, sort_by: "popularity.desc", min_votes: 200 };
          tvParams = { ...tvParams, with_genres: mapMovieGenresToTv(activeGenre.id), sort_by: "popularity.desc", min_votes: 60 };
        } else if (mode === "cinema") {
          key = `${wantMixedTv ? "all" : "m"}:cinema:${selectedCinema.id}`;
          movieParams = {
            language: selectedCinema.lang || undefined,
            sort_by: "popularity.desc",
            min_votes: selectedCinema.lang && selectedCinema.lang !== "en" ? 30 : 250,
          };
          tvParams = {
            ...tvParams,
            language: selectedCinema.lang || undefined,
            sort_by: "popularity.desc",
            min_votes: selectedCinema.lang && selectedCinema.lang !== "en" ? 8 : 80,
          };
        } else if (quickPrompt === "hidden_gem") {
          key = `${wantMixedTv ? "all" : "m"}:quick:hidden_gem`;
          movieParams = { sort_by: "vote_average.desc", min_votes: 80, max_votes: 900 };
          tvParams = { ...tvParams, sort_by: "vote_average.desc", min_votes: 80, max_votes: 1000 };
        } else if (quickPrompt === "under_2h") {
          key = `${wantMixedTv ? "all" : "m"}:quick:under_2h`;
          movieParams = { max_runtime: 120, sort_by: "vote_average.desc", min_votes: 1200 };
          tvParams = { ...tvParams, sort_by: "vote_average.desc", min_votes: 300 };
        } else {
          key = `${wantMixedTv ? "all" : "m"}:quick:unexpected`;
          movieParams = { with_genres: "9648|878|14", sort_by: "vote_average.desc", min_votes: 150, max_votes: 2500 };
          tvParams = { ...tvParams, with_genres: "9648|10765", sort_by: "vote_average.desc", min_votes: 120 };
        }

        if (cacheRef.current.has(key)) {
          setCanvasLoading(false);
          return setCanvasResults(cacheRef.current.get(key)!);
        }
        setCanvasLoading(true);

        const [rawMovies, rawTv] = await Promise.all([
          fetchDiscoverQuery(movieParams),
          wantMixedTv ? fetchTvQuery("tv_discover", tvParams) : Promise.resolve([] as Movie[]),
        ]);

        const indBonus =
          mode === "mood" || mode === "genre"
            ? safeIndian.filter((m) =>
                mode === "genre" ? ((m as any).genre_ids || []).includes(Number(activeGenre.id)) : true
              )
            : [];
        const indTvBonus = wantMixedTv && (mode === "mood" || mode === "genre") ? indianTv : [];

        res = selectDiverseRow(
          [...rawMovies, ...indBonus, ...rawTv, ...indTvBonus],
          6,
          {
            mediaMix: wantMixedTv ? "mixed" : "movie",
            geoPolicy: mode === "cinema" ? "any" : "balanced_5",
            fallback: wantMixedTv ? [...safeTvWeek, ...safeTrending] : safeTrending,
          }
        );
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

  // Dedicated 3-tab Fresh & Upcoming fetch:
  // (1) Theaters: 1 main popular film/language, (2) OTT: verified IN platforms ta->en, (3) Coming Soon: 1-2 months only
  React.useEffect(() => {
    let cancelled = false;
    setFreshBundleLoading(true);
    fetch("/api/tmdb", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "fresh_releases", region: "IN" }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!cancelled && data) {
          setFreshBundle({
            theaters: dedupeComposite(data.theaters || []),
            ott: dedupeComposite(data.ott || []),
            comingSoon: dedupeComposite(data.comingSoon || []),
          });
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setFreshBundleLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Strict fallback New Releases (strictly <= todayIso and within last 60 days)
  React.useEffect(() => {
    if (isTvMode || freshTab !== "theaters" || newReleases.length > 0) return;
    let cancelled = false;
    const floorIso = shiftDaysIso(todayIso, -60);
    fetchDiscoverQuery({
      "primary_release_date.gte": floorIso,
      "primary_release_date.lte": todayIso,
      sort_by: "popularity.desc",
      min_votes: 10,
    }).then((res) => {
      if (!cancelled) {
        const strictlyRecent = res.filter((m) => isStrictlyRecentRelease(m, todayIso, 60));
        setNewReleases(strictlyRecent);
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

  // Lazy World Cinema regional tabs (100% International — mixes Movies + TV in All mode)
  React.useEffect(() => {
    if (showTvBlocked) return;
    const wantMixedTv = contentType === "everything" && tvSupported;
    const cacheKey = `${isTvMode ? "tv" : wantMixedTv ? "all" : "m"}:${worldTab.id}`;
    if (worldCache[cacheKey]?.length) return;
    let cancelled = false;
    setWorldLoading(true);
    const sortByQuality = (list: Movie[], minVotes: number) => {
      const vetted = list.filter(
        (m) => isInternationalMedia(m) && isStrictlyReleased(m, todayIso) && (Number(m.vote_count) || 0) >= minVotes
      );
      return (vetted.length >= 4 ? vetted : list.filter((m) => isInternationalMedia(m) && isStrictlyReleased(m, todayIso)))
        .slice()
        .sort((a, b) => {
          const scoreA = (Number(a.vote_average) || 0) * Math.log10(Math.max(10, Number(a.vote_count) || 10));
          const scoreB = (Number(b.vote_average) || 0) * Math.log10(Math.max(10, Number(b.vote_count) || 10));
          return scoreB - scoreA;
        });
    };
    const movieReq = isTvMode
      ? Promise.resolve([] as Movie[])
      : fetchDiscoverQuery({
          language: worldTab.lang,
          sort_by: "vote_average.desc",
          min_votes: worldTab.id === "en" ? 4500 : 1200,
        });
    const tvReq =
      isTvMode || wantMixedTv
        ? fetchTvQuery("tv_discover", {
            language: worldTab.lang,
            sort_by: "vote_average.desc",
            min_votes: worldTab.id === "en" ? 600 : 200,
            without_genres: "10767|10763|10764|10766",
          })
        : Promise.resolve([] as Movie[]);
    Promise.all([movieReq, tvReq])
      .then(([mRes, tRes]) => {
        if (!cancelled) {
          const sortedM = sortByQuality(mRes, worldTab.id === "en" ? 600 : 300);
          const sortedT = sortByQuality(tRes, worldTab.id === "en" ? 200 : 100);
          const merged = dedupeComposite([...sortedM, ...sortedT]);
          if (merged.length > 0) {
            setWorldCache((prev) => ({ ...prev, [cacheKey]: merged }));
          }
        }
      })
      .finally(() => {
        if (!cancelled) setWorldLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isTvMode, contentType, tvSupported, showTvBlocked, worldTab.id, worldTab.lang, worldCache, todayIso]);

  const handleSpinSurprise = async () => {
    if (showTvBlocked) return;
    setSurpriseLoading(true);
    try {
      const wantMixedTv = contentType === "everything" && tvSupported;
      const movieParams: Record<string, any> = {
        sort_by: "vote_average.desc",
        min_rating: surpriseMinRating,
        min_votes: surpriseLang && surpriseLang !== "en" ? 20 : 250,
        page: Math.floor(Math.random() * 3) + 1,
      };
      const tvParams: Record<string, any> = {
        sort_by: "vote_average.desc",
        min_rating: surpriseMinRating,
        min_votes: surpriseLang && surpriseLang !== "en" ? 10 : 120,
        without_genres: "10767|10763|10764|10766",
        page: Math.floor(Math.random() * 3) + 1,
      };
      if (surpriseGenre) {
        movieParams.with_genres = surpriseGenre;
        tvParams.with_genres = mapMovieGenresToTv(surpriseGenre);
      }
      if (surpriseLang) {
        movieParams.language = surpriseLang;
        tvParams.language = surpriseLang;
      }
      const [mPool, tPool] = await Promise.all([
        isTvMode ? Promise.resolve([] as Movie[]) : fetchDiscoverQuery(movieParams),
        isTvMode || wantMixedTv ? fetchTvQuery("tv_discover", tvParams) : Promise.resolve([] as Movie[]),
      ]);
      const pool = dedupeComposite([...mPool, ...tPool]);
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

  // ========================================================================
  // UNIFIED CROSS-SECTION DEDUPLICATION & DIVERSITY COORDINATOR (9 SECTIONS)
  // Priority order ensures composite `media_type:tmdb_id` uniqueness across
  // all visible Discover sections, backfilling lower sections cleanly.
  // ========================================================================
  const worldKey = `${isTvMode ? "tv" : contentType === "everything" && tvSupported ? "all" : "m"}:${worldTab.id}`;

  const {
    stageItems,
    trendingItems,
    indianPool,
    rankedFilms,
    freshItems,
    showcaseExcludeKeys,
    worldItems,
    doubleBillExcludeKeys,
    collectionMap,
  } = React.useMemo(() => {
    const usedKeys = new Set<string>();
    const mediaMix: "mixed" | "movie" | "tv" = isTvMode
      ? "tv"
      : contentType === "everything" && tvSupported
        ? "mixed"
        : "movie";

    const scoreTitle = (m: Movie) => {
      const rating = Number(m.vote_average) || 0;
      const votes = Math.max(10, Number((m as any).vote_count) || 10);
      return rating * Math.log10(votes);
    };
    const sortByQuality = (list: Movie[], minVotes: number) => {
      const vetted = list.filter((m) => (Number((m as any).vote_count) || 0) >= minVotes);
      const pool = vetted.length >= 5 ? vetted : list;
      return [...pool].sort((a, b) => scoreTitle(b) - scoreTitle(a));
    };

    const allFallbackPool = isTvMode
      ? tvPool
      : mediaMix === "mixed"
        ? dedupeComposite([...safeTrending, ...safeTvWeek, ...safeIndian, ...indianTv, ...safeAcclaimed, ...safeTvTop, ...safeSciFi, ...safeAdrenaline, ...safeBeyond, ...safeTvPop, ...safeTvAir])
        : movieBlendedPool;

    // 1. Your Next Movie Starts Here (5 titles — ONLY hero-card section on Discover)
    const stagePrimary =
      mode === "surprise" && surpriseFilm
        ? [surpriseFilm, ...canvasResults]
        : canvasResults.length > 0
          ? canvasResults
          : blendedPool;
    const sItems = showTvBlocked
      ? []
      : selectDiverseRow(stagePrimary, 5, {
          usedKeys,
          claim: true,
          mediaMix,
          geoPolicy: mode === "cinema" ? "any" : "balanced_5",
          fallback: allFallbackPool,
        });

    // 2. Trending Cinema (10 titles — 2×5 compact poster grid, 1+1+3 per 5-item row)
    const movieTrendSrc = trendingWindow === "day" && movieTrendingDay.length > 0 ? movieTrendingDay : safeTrending;
    const tvTrendSrc = trendingWindow === "day" && safeTvDay.length > 0 ? safeTvDay : safeTvWeek;
    const trendPrimary = isTvMode
      ? tvTrendSrc
      : mediaMix === "mixed"
        ? [...movieTrendSrc, ...safeIndian, ...tvTrendSrc, ...indianTv]
        : [...movieTrendSrc, ...safeIndian];
    const tItems = showTvBlocked
      ? []
      : selectDiverseRow(trendPrimary, 10, {
          usedKeys,
          claim: true,
          mediaMix,
          geoPolicy: "balanced_5",
          fallback: allFallbackPool,
        });

    // 3. Indian Cinema (100% Indian — mixes Indian Movies + Indian TV Series!)
    const indRaw = isTvMode
      ? indianTv.filter(isIndianMedia)
      : mediaMix === "mixed"
        ? [...safeIndian.filter(isIndianMedia), ...indianTv.filter(isIndianMedia)]
        : safeIndian.filter(isIndianMedia);
    const iPool = showTvBlocked
      ? []
      : selectDiverseRow(indRaw, 18, {
          usedKeys,
          claim: false,
          mediaMix,
          geoPolicy: "indian_only",
        });
    // Claim the first 6 visible Indian cards so lower sections never duplicate them
    for (const m of iPool.slice(0, 6)) usedKeys.add(getCompositeKey(m));

    // 4. Best Movies & TV Series (10 titles — 60/40 media + 1+1+3 geo except International Masterpieces)
    const bestMovieSrc: Movie[] =
      bestTab === "top_rated"
        ? [...safeAcclaimed, ...safeIndian]
        : bestTab === "acclaimed"
          ? [...[...safeAcclaimed].reverse(), ...safeGems, ...safeIndian]
          : bestTab === "hidden_gem"
            ? safeGems
            : intlMasterpieces.length > 0
              ? intlMasterpieces.filter(isInternationalMedia)
              : safeAcclaimed.filter(isInternationalMedia);
    const bestTvSrc: Movie[] =
      bestTab === "top_rated"
        ? [...safeTvTop, ...indianTv]
        : bestTab === "acclaimed"
          ? [...[...safeTvTop].reverse(), ...indianTv]
          : bestTab === "hidden_gem"
            ? safeTvAir
            : intlTvMasterpieces.length > 0
              ? intlTvMasterpieces.filter(isInternationalMedia)
              : safeTvTop.filter(isInternationalMedia);
    const sortedBestM = sortByQuality(bestMovieSrc, bestTab === "hidden_gem" ? 120 : 500);
    const sortedBestT = sortByQuality(bestTvSrc, bestTab === "hidden_gem" ? 80 : 150);
    const bestPrimary = isTvMode ? sortedBestT : mediaMix === "mixed" ? [...sortedBestM, ...sortedBestT] : sortedBestM;
    const rFilms = showTvBlocked
      ? []
      : selectDiverseRow(bestPrimary, 10, {
          usedKeys,
          claim: true,
          mediaMix,
          geoPolicy: bestTab === "intl_masterpiece" ? "intl_only" : "balanced_5",
          fallback: bestTab === "intl_masterpiece"
            ? allFallbackPool.filter(isInternationalMedia)
            : allFallbackPool,
        });

    // 5. Fresh & Upcoming — STRICTLY 3 Tabs:
    //    - theaters: 1 main popular recent film per language (Tamil -> ... -> Japanese)
    //    - ott: verified IN flatrate OTT releases (Tamil -> ... -> Hollywood) with real provider badges
    //    - coming_soon: strictly within next 1-2 months (tomorrow .. today+62 days)
    const twoMonthsIso = shiftDaysIso(todayIso, 62);
    const fItems = showTvBlocked
      ? []
      : (() => {
          if (freshTab === "coming_soon") {
            const bundleUp = (freshBundle?.comingSoon || []).filter((m) => {
              const d = String(isTvSeries(m) ? m.first_air_date || m.release_date : m.release_date || "").slice(0, 10);
              return Boolean(d) && d > todayIso && d <= twoMonthsIso && (!isTvMode || isTvSeries(m));
            });
            if (bundleUp.length > 0) {
              for (const m of bundleUp) usedKeys.add(getCompositeKey(m));
              return bundleUp;
            }
            const upMovies = dedupeComposite([...upcomingMoviesLive, ...safeComingSoon]).filter((m) => {
              const d = String(m.release_date || "").slice(0, 10);
              return Boolean(d) && d > todayIso && d <= twoMonthsIso;
            });
            const upTv = upcomingTv.filter((m) => {
              const d = String(m.first_air_date || m.release_date || "").slice(0, 10);
              return Boolean(d) && d > todayIso && d <= twoMonthsIso;
            });
            const src = isTvMode ? upTv : mediaMix === "mixed" ? [...upMovies, ...upTv] : upMovies;
            return src
              .sort((a, b) =>
                String(a.release_date || a.first_air_date || "").localeCompare(
                  String(b.release_date || b.first_air_date || "")
                )
              )
              .slice(0, 12);
          }

          if (freshTab === "ott") {
            const ottList = (freshBundle?.ott || []).filter((m) => (isTvMode ? isTvSeries(m) : true));
            for (const m of ottList) usedKeys.add(getCompositeKey(m));
            return ottList;
          }

          // theaters: keep 1 main popular recent theatrical film per language
          if (freshBundle?.theaters && freshBundle.theaters.length > 0 && !isTvMode) {
            for (const m of freshBundle.theaters) usedKeys.add(getCompositeKey(m));
            return freshBundle.theaters;
          }
          const nrMovies = dedupeComposite([...newReleases, ...safeTrending, ...safeIndian]).filter((m) =>
            isStrictlyRecentRelease(m, todayIso, 60)
          );
          const nrTv = dedupeComposite([...newReleasesTv, ...safeTvAir, ...safeTvWeek]).filter((m) =>
            isStrictlyRecentRelease(m, todayIso, 90)
          );
          const src = isTvMode ? nrTv : mediaMix === "mixed" ? [...nrMovies, ...nrTv] : nrMovies;
          return selectDiverseRow(src, 8, {
            usedKeys,
            claim: true,
            mediaMix,
            geoPolicy: "balanced_5",
          });
        })();

    // Snapshot keys claimed by sections 1–5 so Top 10 showcase never repeats them
    const sExclude = new Set<string>(usedKeys);

    // 6. Top 10 reserve (avoid repeating visible default Updated Movies top 10 in World/More to Explore)
    if (showcasePools?.updatedMovies) {
      const top10Reserve = selectDiverseRow(showcasePools.updatedMovies, 10, {
        usedKeys: sExclude,
        mediaMix: "movie",
        geoPolicy: "balanced_5",
      });
      for (const m of top10Reserve) usedKeys.add(getCompositeKey(m));
    }

    // 7. World Cinema (100% International — ZERO Indian duplicates, mixes Movies + TV!)
    const cachedWorld = worldCache[worldKey] || [];
    const worldFallback = dedupeComposite([...safeAcclaimed, ...safeTvTop, ...intlMasterpieces, ...intlTvMasterpieces, ...safeTrending, ...safeTvWeek]).filter(
      (m) => isInternationalMedia(m) && isStrictlyReleased(m, todayIso)
    );
    const wItems = showTvBlocked
      ? []
      : selectDiverseRow(cachedWorld.filter(isInternationalMedia), 6, {
          usedKeys,
          claim: true,
          mediaMix,
          geoPolicy: "intl_only",
          fallback: worldFallback,
        });

    // Snapshot keys before Classics & Ambitious Cinema (`DoubleFeatureSection`)
    const dbExclude = new Set<string>(usedKeys);

    // 9. More to Explore (6 collections — mixed Movies + TV, unused items only)
    const getItemsFor = (id: string): Movie[] => {
      if (id === "director") {
        const src = [...safeAcclaimed, ...safeBeyond, ...safeTvTop, ...indianTv];
        return selectDiverseRow(src, 6, { usedKeys, mediaMix, geoPolicy: "balanced_5", fallback: allFallbackPool });
      }
      if (id === "under_120") {
        const src = [...(under120Films.length > 0 ? under120Films : safeGems), ...safeTvAir, ...indianTv];
        return selectDiverseRow(src, 6, { usedKeys, mediaMix, geoPolicy: "balanced_5", fallback: allFallbackPool });
      }
      if (id === "cult") {
        const src = [...safeGems, ...safeTvPop, ...safeBeyond, ...indianTv];
        return selectDiverseRow(src, 6, { usedKeys, mediaMix, geoPolicy: "balanced_5", fallback: allFallbackPool });
      }
      if (id === "weekend") {
        const src = [...safeAdrenaline, ...safeSciFi, ...safeTvWeek, ...safeIndian, ...indianTv];
        return selectDiverseRow(src, 6, { usedKeys, mediaMix, geoPolicy: "balanced_5", fallback: allFallbackPool });
      }
      if (id === "decades") {
        const olderMovies = [...safeAcclaimed, ...safeIndian].sort((a, b) => (a.release_date || "9999").localeCompare(b.release_date || "9999"));
        const olderTv = [...safeTvTop, ...indianTv].sort((a, b) => (a.first_air_date || a.release_date || "9999").localeCompare(b.first_air_date || b.release_date || "9999"));
        return selectDiverseRow([...olderMovies, ...olderTv], 6, { usedKeys, mediaMix, geoPolicy: "balanced_5", fallback: allFallbackPool });
      }
      const intlSrc = [...intlMasterpieces, ...intlTvMasterpieces, ...safeTvTop].filter(isInternationalMedia);
      return selectDiverseRow(intlSrc, 6, {
        usedKeys,
        mediaMix,
        geoPolicy: "intl_only",
        fallback: worldFallback,
      });
    };
    const cMap: Record<string, Movie[]> = {};
    for (const col of EXPLORE_COLLECTIONS) cMap[col.id] = getItemsFor(col.id);

    return {
      stageItems: sItems,
      trendingItems: tItems,
      indianPool: iPool,
      rankedFilms: rFilms,
      freshItems: fItems,
      showcaseExcludeKeys: sExclude,
      worldItems: wItems,
      doubleBillExcludeKeys: dbExclude,
      collectionMap: cMap,
    };
  }, [
    isTvMode,
    contentType,
    tvSupported,
    showTvBlocked,
    mode,
    surpriseFilm,
    canvasResults,
    blendedPool,
    trendingWindow,
    movieTrendingDay,
    safeTrending,
    safeTvDay,
    safeTvWeek,
    safeIndian,
    indianTv,
    bestTab,
    safeAcclaimed,
    safeGems,
    intlMasterpieces,
    intlTvMasterpieces,
    safeTvTop,
    safeTvAir,
    safeTvPop,
    freshTab,
    freshBundle,
    upcomingMoviesLive,
    safeComingSoon,
    upcomingTv,
    newReleases,
    newReleasesTv,
    todayIso,
    showcasePools,
    worldCache,
    worldKey,
    safeBeyond,
    under120Films,
    safeAdrenaline,
    safeSciFi,
    tvPool,
    movieBlendedPool,
  ]);

  const activeExploreItems = collectionMap[exploreCol.id] || [];

  // Hydrate verified IMDb ratings in one shared batch hook
  const visibleForRatings = React.useMemo(
    () => [
      ...stageItems,
      ...trendingItems,
      ...indianPool.slice(0, 10),
      ...rankedFilms,
      ...freshItems,
      ...worldItems,
      ...activeExploreItems,
    ],
    [stageItems, trendingItems, indianPool, rankedFilms, freshItems, worldItems, activeExploreItems]
  );
  const { enrichMovie: enrichRating } = useExternalRatingsMap(visibleForRatings);

  const ratedStage = React.useMemo(() => stageItems.map(enrichRating), [stageItems, enrichRating]);
  const ratedTrending = React.useMemo(() => trendingItems.map(enrichRating), [trendingItems, enrichRating]);
  const ratedIndianPool = React.useMemo(() => indianPool.map(enrichRating), [indianPool, enrichRating]);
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

  const enrichedShowcasePools = React.useMemo<UpdatedAndRewatchPools | null>(() => {
    if (!showcasePools) return null;
    const minYear = `${new Date().getFullYear() - 1}-01-01`;
    const recentIndianMov = safeIndian.filter((m) => {
      const rd = String(m.release_date || "").slice(0, 10);
      return rd >= minYear && rd <= todayIso;
    });
    const recentIndianTv = indianTv.filter((m) => {
      const rd = String(m.first_air_date || m.release_date || "").slice(0, 10);
      return rd >= minYear && rd <= todayIso;
    });
    return {
      updatedMovies: dedupeComposite([...showcasePools.updatedMovies, ...recentIndianMov]),
      updatedSeries: dedupeComposite([...showcasePools.updatedSeries, ...recentIndianTv]),
      rewatchMovies: dedupeComposite([...showcasePools.rewatchMovies, ...safeIndian]),
      rewatchSeries: dedupeComposite([...showcasePools.rewatchSeries, ...indianTv]),
    };
  }, [showcasePools, safeIndian, indianTv, todayIso]);

  const isTrendingEmpty = ratedTrending.length === 0;

  return (
    <div className="mx-auto max-w-[1400px] space-y-12 pb-16">
      {/* ================================================================= */}
      {/* 1. DISCOVERY CENTER STAGE — FULL-WIDTH SCREENING & POSTER FAN     */}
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
          {/* 2. TRENDING CINEMA — DISTINCT COMPACT 2×5 POSTER GRID             */}
          {/*    (Zero hero-card duplication with Section 1)                    */}
          {/* ================================================================= */}
          {!isTrendingEmpty && (
            <section aria-label="Trending Cinema" data-testid="trending-cinema-section">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-5">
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

              <div
                data-testid="trending-compact-grid"
                className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3.5 sm:gap-4"
              >
                {ratedTrending.map((item, idx) => {
                  const ck = getCompositeKey(item);
                  return (
                    <DiscoverPosterCard
                      key={ck}
                      movie={item}
                      rank={idx + 1}
                      inWatchlist={Boolean(watchlistMap[ck])}
                      inFavorite={Boolean(libraryMap[ck]?.is_favorite)}
                      onSelect={onOpenDetail}
                      onToggleWatchlist={onToggleWatchlist}
                      onToggleFavorite={onToggleFavorite}
                      loading={idx < 5 ? "eager" : "lazy"}
                    />
                  );
                })}
              </div>
            </section>
          )}

          {/* ================================================================= */}
          {/* 3. INDIAN CINEMA — COMPACT 6-COL GALLERY (MOVIES + TV SERIES)     */}
          {/* ================================================================= */}
          <DiscoverIndianExhibition
            movies={ratedIndianPool}
            indianLang={indianLang}
            onSelectIndianLang={onSelectIndianLang}
            contentType={contentType}
            isLoading={isLoadingIndian || indianTvLoading}
            watchlistMap={watchlistMap}
            libraryMap={libraryMap}
            onOpenDetail={onOpenDetail}
            onToggleWatchlist={onToggleWatchlist}
            onToggleFavorite={onToggleFavorite}
          />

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

            {freshBundleLoading && ratedFresh.length === 0 ? (
              <div className="flex gap-4 overflow-hidden pb-2">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div
                    key={i}
                    className="w-[82vw] sm:w-[340px] md:w-[376px] aspect-video shrink-0 rounded-xl bg-[#0D1119] animate-pulse"
                  />
                ))}
              </div>
            ) : ratedFresh.length === 0 ? (
              <div className="rounded-2xl bg-[#0D1119] p-6 text-center text-xs text-[#8B94A8]">
                {freshTab === "coming_soon"
                  ? "No confirmed premieres within the next 1–2 months matched right now."
                  : freshTab === "ott"
                    ? "No verified recent OTT flatrate releases found in this region right now."
                    : "No recent theatrical releases available right now."}
              </div>
            ) : (
            <div
              ref={freshRailRef}
              {...freshDrag.handlers}
              data-testid="fresh-drag-rail"
              className={cn(
                "flex gap-4 overflow-x-auto no-scrollbar snap-x pb-2",
                freshDrag.className
              )}
            >
              {ratedFresh.map((item) => {
                const ck = getCompositeKey(item);
                const genres = getGenres(item, 2);
                const ottProviders: string[] = Array.isArray((item as any).ott_providers)
                  ? (item as any).ott_providers
                  : [];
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
                        <div className="flex flex-wrap items-center gap-1.5">
                          {freshTab === "ott" && ottProviders.length > 0 && (
                            <span className="rounded-md bg-[#00C878] px-2.5 py-1 text-[10.5px] font-extrabold text-[#07090E]">
                              {ottProviders[0]}
                            </span>
                          )}
                          <span className="rounded-md bg-[#07090E]/85 backdrop-blur-md px-2.5 py-1 text-[10.5px] font-bold text-[#F4F5F7]">
                            {isTvSeries(item)
                              ? formatReleaseLabel(item.first_air_date || item.release_date)
                              : freshTab === "ott"
                                ? formatReleaseLabel((item as any).digital_release_date || item.release_date)
                                : formatReleaseLabel(item.release_date)}
                          </span>
                          <span className="rounded-md bg-[#07090E]/75 backdrop-blur-md px-2 py-1 text-[10.5px] text-[#D1D5DB]">
                            {isTvSeries(item)
                              ? `TV · ${getLangLabel(item)}`
                              : freshTab === "theaters"
                                ? `In Theaters · ${getLangLabel(item)}`
                                : getLangLabel(item)}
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
            )}
          </section>

          {/* ================================================================= */}
          {/* 6. UPDATED 2025–26 & HIGH REPEAT VALUE TOP 10 (COMPACT RAIL)      */}
          {/* ================================================================= */}
          <UpdatedRewatchShowcase
            pools={enrichedShowcasePools}
            isLoading={showcaseLoading}
            watchlistMap={watchlistMap}
            libraryMap={libraryMap}
            onOpenDetail={onOpenDetail}
            onToggleWatchlist={onToggleWatchlist}
            onToggleFavorite={onToggleFavorite}
            limit={10}
            compactRail={true}
            excludeKeys={showcaseExcludeKeys}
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
              <div className="h-[285px] rounded-2xl bg-[#0C1019] animate-pulse" />
            ) : (
              <>
                {/* Desktop Expandable Compact Accordion (Reduced Scale) */}
                <div className="hidden lg:flex gap-2.5 h-[285px]">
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
                <div
                  ref={worldMobileDrag.ref}
                  {...worldMobileDrag.handlers}
                  className={cn(
                    "flex lg:hidden gap-3.5 overflow-x-auto no-scrollbar snap-x pb-2",
                    worldMobileDrag.className
                  )}
                >
                  {ratedWorld.map((item) => {
                    const ck = getCompositeKey(item);
                    const genres = getGenres(item, 2);
                    return (
                      <article
                        key={ck}
                        role="button"
                        tabIndex={0}
                        onClick={() => onOpenDetail(item)}
                        className="group relative w-[168px] sm:w-[190px] aspect-[2/3] shrink-0 snap-start rounded-xl overflow-hidden bg-[#0D1119] cursor-pointer"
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
            fallbackPool={blendedPool.filter((m) => !doubleBillExcludeKeys.has(getCompositeKey(m)))}
            tvSupported={tvSupported}
            excludeKeys={doubleBillExcludeKeys}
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
