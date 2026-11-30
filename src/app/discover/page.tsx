"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  Award,
  Compass,
  Film,
  Ghost,
  Globe,
  Layers,
  Orbit,
  RotateCcw,
  Sparkles,
  Sun,
  Ticket,
  User,
  Zap,
} from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { MoviePosterCard } from "@/components/movie-poster-card";
import {
  AtlasHeroSearch,
  type CategoryDef,
} from "@/components/discover/atlas-hero-search";
import {
  AtlasPosterRail,
  ComingSoonStrip,
  CriticallyAcclaimedLedger,
  HiddenGemsIndex,
  IndianCinemaShowcase,
  TheCurrentConversation,
} from "@/components/discover/atlas-sections";
import type { PersonItem } from "@/components/discover/people-rail";
import {
  INITIAL_FILTER_STATE,
  MOOD_GENRE_MAP,
  type DiscoverFilterState,
} from "@/lib/constants/discover-filters";
import { TMDB_GENRES } from "@/lib/constants/tmdb-genres";
import { RECENT_SEARCHES_STORAGE_KEY } from "@/lib/constants";
import { useLibrary } from "@/lib/library-store";
import { tmdbAiSearch, tmdbFetch } from "@/lib/tmdb-service";
import { useVoiceSearch } from "@/lib/use-voice-search";
import type { Movie } from "@/types";

const CINEPHILE_CATEGORIES: CategoryDef[] = [
  {
    id: "all",
    label: "All Index",
    icon: Compass,
    description: "Editorial spotlight, global waves, hidden gems, and canonical cinema.",
  },
  {
    id: "indian_cinema",
    label: "Indian Cinema",
    icon: Globe,
    description: "Regional and national standout works in Tamil, Malayalam, Telugu, Hindi, and Kannada.",
    language: "hi|ta|ml|te|kn",
    sortBy: "popularity.desc",
    minVotes: 40,
  },
  {
    id: "critically_acclaimed",
    label: "Critically Acclaimed",
    icon: Award,
    description: "Consensus masterworks and enduring milestones backed by high audience volume.",
    sortBy: "vote_average.desc",
    minVotes: 4500,
  },
  {
    id: "hidden_gems",
    label: "Hidden Gems",
    icon: Sparkles,
    description: "Overlooked discoveries and festival circuit treasures ready to uncover.",
    sortBy: "vote_average.desc",
    minVotes: 80,
    maxVotes: 900,
  },
  {
    id: "adrenaline",
    label: "High Velocity",
    icon: Zap,
    description: "Kinetic action, heist craft, and taut set-piece cinema.",
    genres: "28|12|53",
    sortBy: "popularity.desc",
    minVotes: 300,
  },
  {
    id: "sci_fi",
    label: "Sci-Fi & Speculative",
    icon: Orbit,
    description: "Visionary worlds, philosophical futures, and cosmic mysteries.",
    genres: "878|14",
    sortBy: "popularity.desc",
    minVotes: 300,
  },
  {
    id: "mind_bending",
    label: "Noir & Labyrinth",
    icon: Layers,
    description: "Psychological puzzles, neon crime dramas, and twist-driven thrillers.",
    genres: "9648|80|53",
    sortBy: "vote_average.desc",
    minVotes: 500,
  },
  {
    id: "blockbusters",
    label: "Widescreen Epics",
    icon: Ticket,
    description: "Event cinema built for the biggest rooms and deepest soundstages.",
    sortBy: "revenue.desc",
    minVotes: 1500,
  },
  {
    id: "cozy",
    label: "Warm & Human",
    icon: Sun,
    description: "Humane comedies, tender romances, and slice-of-life comfort.",
    genres: "35|10749|10751",
    sortBy: "vote_average.desc",
    minVotes: 400,
  },
  {
    id: "horror",
    label: "Midnight & Horror",
    icon: Ghost,
    description: "Atmospheric dread, folk horror, and midnight boundary-pushers.",
    genres: "27",
    sortBy: "popularity.desc",
    minVotes: 250,
  },
];

function dedupeMovies(items: Movie[], limit?: number): Movie[] {
  const seen = new Set<number>();
  const out: Movie[] = [];
  for (const m of items) {
    const id = Number(m?.tmdb_id || m?.id);
    if (!id || seen.has(id) || !m.poster_path) continue;
    seen.add(id);
    out.push(m);
    if (limit && out.length >= limit) break;
  }
  return out;
}

function getRuntimeBounds(lengthKey: string): { min_runtime?: number; max_runtime?: number } {
  if (lengthKey === "short") return { max_runtime: 90 };
  if (lengthKey === "medium") return { min_runtime: 90, max_runtime: 150 };
  if (lengthKey === "long") return { min_runtime: 150 };
  return {};
}

function DiscoverContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const library = useLibrary();

  const searchInputRef = React.useRef<HTMLInputElement | null>(null);
  const queryRef = React.useRef("");
  const lastUrlSyncRef = React.useRef<string>("");

  // Search State
  const [searchQuery, setSearchQuery] = React.useState("");
  const [hasSubmittedSearch, setHasSubmittedSearch] = React.useState(false);
  const [isAiMode, setIsAiMode] = React.useState(false);
  const [searchResults, setSearchResults] = React.useState<Movie[]>([]);
  const [searchPeople, setSearchPeople] = React.useState<PersonItem[]>([]);
  const [aiInterpretation, setAiInterpretation] = React.useState<string | null>(null);
  const [searchError, setSearchError] = React.useState<string | null>(null);
  const [isSearching, setIsSearching] = React.useState(false);
  const [recentSearches, setRecentSearches] = React.useState<string[]>([]);

  React.useEffect(() => {
    try {
      const raw = localStorage.getItem(RECENT_SEARCHES_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          setRecentSearches(parsed.filter((s) => typeof s === "string").slice(0, 5));
        }
      }
    } catch {
      // Ignore storage read errors
    }
  }, []);

  const persistRecentSearch = React.useCallback((term: string) => {
    const clean = term.trim();
    if (!clean) return;
    setRecentSearches((prev) => {
      const next = [
        clean,
        ...prev.filter((s) => s.toLowerCase() !== clean.toLowerCase()),
      ].slice(0, 5);
      try {
        localStorage.setItem(RECENT_SEARCHES_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  const handleClearRecentSearches = React.useCallback(() => {
    setRecentSearches([]);
    try {
      localStorage.removeItem(RECENT_SEARCHES_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  }, []);

  // Filter State
  const [filters, setFilters] = React.useState<DiscoverFilterState>(INITIAL_FILTER_STATE);
  const [filteredMovies, setFilteredMovies] = React.useState<Movie[]>([]);
  const [isLoadingFilters, setIsLoadingFilters] = React.useState(false);
  const [filterError, setFilterError] = React.useState<string | null>(null);

  // Category State
  const [selectedCategory, setSelectedCategory] = React.useState("all");
  const [categoryMovies, setCategoryMovies] = React.useState<Movie[]>([]);
  const [categoryError, setCategoryError] = React.useState<string | null>(null);
  const [isLoadingCategory, setIsLoadingCategory] = React.useState(false);

  // Index Sections State
  const [trendingMovies, setTrendingMovies] = React.useState<Movie[]>([]);
  const [acclaimedMovies, setAcclaimedMovies] = React.useState<Movie[]>([]);
  const [indianMovies, setIndianMovies] = React.useState<Movie[]>([]);
  const [indianLang, setIndianLang] = React.useState<string>("all");
  const [isLoadingIndian, setIsLoadingIndian] = React.useState(false);
  const [hiddenGemsMovies, setHiddenGemsMovies] = React.useState<Movie[]>([]);
  const [beyondMovies, setBeyondMovies] = React.useState<Movie[]>([]);
  const [sciFiMovies, setSciFiMovies] = React.useState<Movie[]>([]);
  const [adrenalineMovies, setAdrenalineMovies] = React.useState<Movie[]>([]);
  const [comingSoonMovies, setComingSoonMovies] = React.useState<Movie[]>([]);
  const [personalizedRecs, setPersonalizedRecs] = React.useState<Movie[]>([]);
  const [sectionsError, setSectionsError] = React.useState<string | null>(null);
  const [isLoadingSections, setIsLoadingSections] = React.useState(true);

  React.useEffect(() => {
    queryRef.current = searchQuery;
  }, [searchQuery]);

  // Library quick-lookup maps
  const { libraryMap, watchlistMap } = React.useMemo(() => {
    const lib: Record<number, Movie> = {};
    const wl: Record<number, Movie> = {};
    for (const m of library.movies) {
      const id = m.tmdb_id || m.id;
      if (!id) continue;
      lib[id] = m;
      if (m.status === "want") wl[id] = m;
    }
    return { libraryMap: lib, watchlistMap: wl };
  }, [library.movies]);

  // Genuine user memory anchor (only when watched/highly rated exists)
  const personalizedAnchor = React.useMemo(() => {
    if (!library.isLoaded || library.movies.length === 0) return null;
    const ranked = library.movies
      .filter((m) => m.status === "watched" || (m.rating ?? 0) >= 7)
      .sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0));
    return ranked[0] || null;
  }, [library.isLoaded, library.movies]);

  // Outside-usual-genre contrast computation from user library
  const beyondConfig = React.useMemo(() => {
    const genreCounts = new Map<number, number>();
    const nameToId = new Map(TMDB_GENRES.map((g) => [g.name.toLowerCase(), g.id]));
    for (const m of library.movies) {
      for (const id of m.genre_ids || []) {
        genreCounts.set(id, (genreCounts.get(id) || 0) + 1);
      }
      for (const g of m.genres || []) {
        const gId = typeof g === "object" && g.id ? g.id : nameToId.get(String(g).toLowerCase());
        if (gId) genreCounts.set(gId, (genreCounts.get(gId) || 0) + 1);
      }
    }

    const usualIds = new Set(
      Array.from(genreCounts.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
        .map(([id]) => id)
    );
    if (usualIds.size === 0) {
      usualIds.add(18);
      usualIds.add(35);
    }

    const contrastPool = [
      { id: 99, label: "Documentary" },
      { id: 16, label: "Animation" },
      { id: 878, label: "Sci-Fi" },
      { id: 9648, label: "Mystery" },
      { id: 36, label: "History" },
      { id: 37, label: "Western" },
    ].filter((g) => !usualIds.has(g.id));

    const picked = (contrastPool.length >= 2 ? contrastPool : [{ id: 99, label: "Documentary" }, { id: 9648, label: "Mystery" }]).slice(0, 2);
    return {
      genreParam: picked.map((p) => p.id).join("|"),
      subtitle: `Stretching past your frequent genres into ${picked.map((p) => p.label).join(" & ")}.`,
    };
  }, [library.movies]);

  const handleOpenDetail = React.useCallback(
    (movie: Movie) => {
      const id = movie.tmdb_id || movie.id;
      if (id) router.push(`/movie/${id}`);
    },
    [router]
  );

  const handleToggleWatchlist = React.useCallback(
    (movie: Movie) => {
      const id = movie.tmdb_id || movie.id;
      if (!id) return;
      if (watchlistMap[id]) {
        library.removeFromWatchlist(id);
      } else {
        library.addToWatchlist(movie);
      }
    },
    [library, watchlistMap]
  );

  const loadSections = React.useCallback(async () => {
    setIsLoadingSections(true);
    setSectionsError(null);
    try {
      const [
        trendingRes,
        acclaimedRes,
        indianRes,
        gemsRes,
        sciFiRes,
        adrenalineRes,
        beyondRes,
        comingRes,
      ] = await Promise.all([
        tmdbFetch({ action: "trending", window: "week", page: 1 }),
        tmdbFetch({
          action: "discover",
          sort_by: "vote_average.desc",
          min_votes: 4500,
          page: 1,
        }),
        tmdbFetch({
          action: "discover",
          language: "hi|ta|ml|te|kn",
          sort_by: "popularity.desc",
          min_votes: 40,
          page: 1,
        }),
        tmdbFetch({
          action: "discover",
          sort_by: "vote_average.desc",
          min_votes: 80,
          max_votes: 900,
          page: 1,
        }),
        tmdbFetch({
          action: "discover",
          with_genres: "878|14",
          sort_by: "popularity.desc",
          min_votes: 300,
          page: 1,
        }),
        tmdbFetch({
          action: "discover",
          with_genres: "28|12|53",
          sort_by: "popularity.desc",
          min_votes: 300,
          page: 1,
        }),
        tmdbFetch({
          action: "discover",
          with_genres: beyondConfig.genreParam,
          sort_by: "vote_average.desc",
          min_votes: 400,
          page: 1,
        }),
        tmdbFetch({
          action: "discover",
          sort_by: "primary_release_date.desc",
          min_votes: 15,
          page: 1,
        }),
      ]);

      setTrendingMovies(dedupeMovies(trendingRes.results || [], 18));
      setAcclaimedMovies(dedupeMovies(acclaimedRes.results || [], 12));
      setIndianMovies(dedupeMovies(indianRes.results || [], 12));
      setHiddenGemsMovies(dedupeMovies(gemsRes.results || [], 12));
      setSciFiMovies(dedupeMovies(sciFiRes.results || [], 14));
      setAdrenalineMovies(dedupeMovies(adrenalineRes.results || [], 14));
      setBeyondMovies(dedupeMovies(beyondRes.results || [], 14));

      const todayIso = new Date().toISOString().slice(0, 10);
      const comingFiltered = dedupeMovies(
        (comingRes.results || []).filter((m) => m.release_date && m.release_date >= "2025-10-01"),
        12
      ).sort((a, b) => {
        const aUpcoming = (a.release_date || "") >= todayIso ? 1 : 0;
        const bUpcoming = (b.release_date || "") >= todayIso ? 1 : 0;
        if (aUpcoming !== bUpcoming) return bUpcoming - aUpcoming;
        return (b.release_date || "").localeCompare(a.release_date || "");
      });
      setComingSoonMovies(comingFiltered.length > 0 ? comingFiltered : dedupeMovies(comingRes.results || [], 8));

      if (trendingRes.error && acclaimedRes.error) {
        setSectionsError("Some catalog shelves are currently slow to respond.");
      }
    } catch {
      setSectionsError("Unable to load Discover sections right now.");
    } finally {
      setIsLoadingSections(false);
    }
  }, [beyondConfig.genreParam]);

  React.useEffect(() => {
    loadSections();
  }, [loadSections]);

  // Conditional user-history recommendations
  React.useEffect(() => {
    if (!personalizedAnchor) {
      setPersonalizedRecs([]);
      return;
    }
    const anchorId = personalizedAnchor.tmdb_id || personalizedAnchor.id;
    let cancelled = false;
    tmdbFetch({ action: "recommendations", id: anchorId }).then((res) => {
      if (!cancelled) {
        setPersonalizedRecs(dedupeMovies(res.results || [], 14));
      }
    });
    return () => {
      cancelled = true;
    };
  }, [personalizedAnchor]);

  // Interactive Indian language switch inside Spotlight
  const handleSelectIndianLang = React.useCallback(async (lang: string) => {
    setIndianLang(lang);
    setIsLoadingIndian(true);
    try {
      const langParam = lang === "all" ? "hi|ta|ml|te|kn" : lang;
      const res = await tmdbFetch({
        action: "discover",
        language: langParam,
        sort_by: "popularity.desc",
        min_votes: lang === "all" ? 40 : 15,
        page: 1,
      });
      setIndianMovies(dedupeMovies(res.results || [], 12));
    } finally {
      setIsLoadingIndian(false);
    }
  }, []);

  const hasActiveFilters = React.useMemo(
    () =>
      Object.values(filters).some((v) =>
        typeof v === "number" ? v > 0 : Boolean(String(v || "").trim())
      ),
    [filters]
  );

  const executeFilters = React.useCallback(async (nextFilters: DiscoverFilterState) => {
    const active = Object.values(nextFilters).some((v) =>
      typeof v === "number" ? v > 0 : Boolean(String(v || "").trim())
    );
    if (!active) {
      setFilteredMovies([]);
      setFilterError(null);
      return;
    }

    setIsLoadingFilters(true);
    setFilterError(null);
    try {
      const moodGenres = nextFilters.mood ? MOOD_GENRE_MAP[nextFilters.mood] : "";
      const combinedGenres = [nextFilters.genre, moodGenres].filter(Boolean).join("|") || undefined;
      const bounds = getRuntimeBounds(nextFilters.length);
      const res = await tmdbFetch({
        action: "discover",
        with_genres: combinedGenres,
        language: nextFilters.language || undefined,
        year: nextFilters.year ? Number(nextFilters.year) : undefined,
        min_rating: nextFilters.minRating ? Number(nextFilters.minRating) : undefined,
        ...bounds,
        sort_by: "popularity.desc",
        min_votes: 40,
        page: 1,
      });
      if (res.error) {
        setFilterError(res.error);
        setFilteredMovies([]);
      } else {
        setFilteredMovies(dedupeMovies(res.results || [], 30));
      }
    } catch {
      setFilterError("Failed to apply discovery filters.");
      setFilteredMovies([]);
    } finally {
      setIsLoadingFilters(false);
    }
  }, []);

  const handleUpdateFilters = React.useCallback(
    (updated: Partial<DiscoverFilterState>) => {
      setHasSubmittedSearch(false);
      setFilters((prev) => {
        const merged = { ...prev, ...updated };
        executeFilters(merged);
        return merged;
      });
    },
    [executeFilters]
  );

  const handleClearFilters = React.useCallback(() => {
    setFilters(INITIAL_FILTER_STATE);
    setFilteredMovies([]);
    setFilterError(null);
  }, []);

  const executeSearch = React.useCallback(async (queryText: string, ai: boolean) => {
    const clean = queryText.trim();
    if (!clean) {
      setHasSubmittedSearch(false);
      setSearchResults([]);
      setSearchPeople([]);
      setAiInterpretation(null);
      setSearchError(null);
      return;
    }

    setHasSubmittedSearch(true);
    setIsSearching(true);
    setSearchError(null);
    setAiInterpretation(null);
    persistRecentSearch(clean);

    try {
      const res = ai
        ? await tmdbAiSearch(clean)
        : await tmdbFetch({ action: "search", query: clean, page: 1 });

      if (res.error) {
        setSearchError(res.error);
        setSearchResults([]);
        setSearchPeople([]);
      } else {
        setSearchResults(dedupeMovies(res.results || [], 30));
        setSearchPeople(res.people || []);
        setAiInterpretation(res.interpretation || null);
      }
    } catch {
      setSearchError("Unable to search films right now. Please try again.");
      setSearchResults([]);
      setSearchPeople([]);
    } finally {
      setIsSearching(false);
    }
  }, []);

  const handleSearchSubmit = React.useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      executeSearch(searchQuery, isAiMode);
    },
    [executeSearch, isAiMode, searchQuery]
  );

  const handleQuickQuery = React.useCallback(
    (query: string, ai = false) => {
      setSearchQuery(query);
      setIsAiMode(ai);
      executeSearch(query, ai);
    },
    [executeSearch]
  );

  const handleClearSearch = React.useCallback(() => {
    setSearchQuery("");
    setHasSubmittedSearch(false);
    setSearchResults([]);
    setSearchPeople([]);
    setAiInterpretation(null);
    setSearchError(null);
  }, []);

  const handleSelectCategory = React.useCallback(async (catId: string) => {
    setSelectedCategory(catId);
    setHasSubmittedSearch(false);
    setCategoryError(null);

    if (catId === "all") {
      setCategoryMovies([]);
      return;
    }

    const cat = CINEPHILE_CATEGORIES.find((c) => c.id === catId);
    if (!cat) return;

    setIsLoadingCategory(true);
    try {
      const res = await tmdbFetch({
        action: "discover",
        with_genres: cat.genres,
        language: cat.language,
        sort_by: cat.sortBy || "popularity.desc",
        min_votes: cat.minVotes,
        max_votes: cat.maxVotes,
        page: 1,
      });
      if (res.error) {
        setCategoryError(res.error);
        setCategoryMovies([]);
      } else {
        setCategoryMovies(dedupeMovies(res.results || [], 30));
      }
    } catch {
      setCategoryError("Unable to load category selection right now.");
      setCategoryMovies([]);
    } finally {
      setIsLoadingCategory(false);
    }
  }, []);

  // Voice search hook
  const {
    isListening,
    voiceError,
    voiceStatusText,
    toggleVoice,
    clearVoiceFeedback,
  } = useVoiceSearch({
    onTranscript: (transcript) => {
      setSearchQuery(transcript);
    },
    onFinalTranscript: (transcript) => {
      setSearchQuery(transcript);
      executeSearch(transcript, isAiMode);
    },
  });

  // URL searchParams hydration (?q= / ?search= / ?ai=1 / ?category=)
  React.useEffect(() => {
    const qParam = searchParams.get("q") || searchParams.get("search") || "";
    const aiParam = searchParams.get("ai") === "1";
    const catParam = searchParams.get("category") || "";
    const sig = `${qParam}|${aiParam}|${catParam}`;
    if (sig === lastUrlSyncRef.current) return;
    lastUrlSyncRef.current = sig;

    if (qParam.trim()) {
      setSearchQuery(qParam);
      setIsAiMode(aiParam);
      executeSearch(qParam, aiParam);
      return;
    }
    if (catParam && CINEPHILE_CATEGORIES.some((c) => c.id === catParam)) {
      handleSelectCategory(catParam);
    }
  }, [searchParams, executeSearch, handleSelectCategory]);

  const activeCategoryDef = React.useMemo(
    () => CINEPHILE_CATEGORIES.find((c) => c.id === selectedCategory) || CINEPHILE_CATEGORIES[0],
    [selectedCategory]
  );

  // Determine which view branch is active
  const showSearchView = hasSubmittedSearch && searchQuery.trim().length > 0;
  const showFiltersView = !showSearchView && hasActiveFilters;
  const showCategoryView = !showSearchView && !showFiltersView && selectedCategory !== "all";

  return (
    <AppShell>
      <div className="space-y-8 pb-12">
        <AtlasHeroSearch
          artworkPool={trendingMovies}
          categories={CINEPHILE_CATEGORIES}
          selectedCategory={selectedCategory}
          onSelectCategory={handleSelectCategory}
          searchQuery={searchQuery}
          onSearchQueryChange={(val) => {
            setSearchQuery(val);
            if (!val.trim() && hasSubmittedSearch) {
              handleClearSearch();
            }
          }}
          onSearchSubmit={handleSearchSubmit}
          onQuickQuery={handleQuickQuery}
          isAiMode={isAiMode}
          onToggleAiMode={() => setIsAiMode((prev) => !prev)}
          searchInputRef={searchInputRef}
          isListeningVoice={isListening}
          voiceError={voiceError}
          voiceStatusText={voiceStatusText}
          onToggleVoice={toggleVoice}
          onClearVoice={clearVoiceFeedback}
          filters={filters}
          onUpdateFilters={handleUpdateFilters}
          onClearFilters={handleClearFilters}
          onOpenMovie={handleOpenDetail}
          recentSearches={recentSearches}
          onClearRecentSearches={handleClearRecentSearches}
        />

        {/* VIEW 1: Search Results (Films + Matching Actors/Directors) */}
        {showSearchView && (
          <section aria-label="Search Results" className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2">
              <div className="space-y-1">
                <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-primary">
                  {isAiMode ? "AI Mood Query" : "Atlas Search"}
                </p>
                <h2 className="font-heading text-xl font-semibold text-foreground">
                  Results for &ldquo;{searchQuery.trim()}&rdquo;
                </h2>
                {aiInterpretation && (
                  <p className="text-xs sm:text-sm text-muted-foreground">{aiInterpretation}</p>
                )}
              </div>
              <button
                type="button"
                onClick={handleClearSearch}
                className="inline-flex items-center gap-1.5 h-9 px-4 rounded-full bg-card cinema-surface-soft border-0 text-xs font-medium text-muted-foreground hover:text-foreground cursor-pointer self-start sm:self-auto"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to Atlas</span>
              </button>
            </div>

            {searchError && (
              <div className="rounded-2xl bg-rose-500/10 border-0 p-4 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs sm:text-sm text-rose-600 dark:text-rose-300">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{searchError}</span>
                </div>
                <button
                  type="button"
                  onClick={() => executeSearch(searchQuery, isAiMode)}
                  className="inline-flex items-center gap-1.5 h-8 px-3 rounded-full bg-rose-500/20 text-xs font-medium text-rose-600 dark:text-rose-200 hover:bg-rose-500/25 cursor-pointer shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Retry
                </button>
              </div>
            )}

            {/* Matching People */}
            {!isSearching && searchPeople.length > 0 && (
              <div className="space-y-3">
                <h3 className="text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground">
                  Filmmakers & Performers
                </h3>
                <div className="flex gap-3.5 overflow-x-auto no-scrollbar pb-1">
                  {searchPeople.map((person) => {
                    const img = person.profile_path
                      ? person.profile_path.startsWith("http")
                        ? person.profile_path
                        : `/api/image?path=${encodeURIComponent(person.profile_path)}&w=185`
                      : null;
                    return (
                      <Link
                        key={person.id}
                        href={`/person/${person.id}`}
                        className="shrink-0 flex items-center gap-3 px-4 py-2.5 rounded-full bg-card cinema-surface-soft border-0 hover:bg-secondary transition-colors min-w-[200px]"
                      >
                        <div className="w-11 h-11 rounded-full overflow-hidden bg-elevated shrink-0">
                          {img ? (
                            <img
                              src={img}
                              alt={person.name}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div className="w-full h-full grid place-items-center text-muted-foreground">
                              <User className="w-4 h-4" />
                            </div>
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-foreground truncate">
                            {person.name}
                          </p>
                          <p className="text-xs text-muted-foreground truncate">
                            {person.known_for_department || "Cinema Artist"}
                          </p>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              </div>
            )}

            {isSearching ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4 sm:gap-5">
                {Array.from({ length: 12 }).map((_, idx) => (
                  <div key={idx} className="aspect-[4/5] rounded-[26px] bg-elevated animate-pulse" />
                ))}
              </div>
            ) : searchResults.length === 0 ? (
              <div className="rounded-[28px] bg-card cinema-surface-soft border-0 p-10 text-center space-y-3">
                <Film className="w-8 h-8 text-muted-foreground mx-auto stroke-[1.5]" />
                <div className="space-y-1">
                  <h3 className="font-heading text-base font-semibold text-foreground">
                    No matching films found
                  </h3>
                  <p className="text-xs sm:text-sm text-muted-foreground max-w-md mx-auto">
                    Try a shorter title, a director&apos;s surname, or toggle AI Mood for atmospheric queries.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleClearSearch}
                  className="h-9 px-4 rounded-full bg-primary text-primary-foreground text-xs font-semibold cursor-pointer"
                >
                  Clear Search
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4 sm:gap-5">
                {searchResults.map((movie, idx) => {
                  const id = movie.tmdb_id || movie.id;
                  return (
                    <MoviePosterCard
                      key={id}
                      movie={movie}
                      variant="grid"
                      shape="squircle"
                      index={idx}
                      isWatchlist={Boolean(watchlistMap[id])}
                      isFavorite={Boolean(libraryMap[id]?.is_favorite)}
                      onOpenDetail={handleOpenDetail}
                      onToggleWatchlist={handleToggleWatchlist}
                      onToggleFavorite={(m) => library.toggleFavorite(m)}
                    />
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* VIEW 2: Active Discover Filters */}
        {showFiltersView && (
          <section aria-label="Filtered Films" className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2">
              <div className="space-y-1">
                <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-primary">
                  Filtered Selection
                </p>
                <h2 className="font-heading text-xl font-semibold text-foreground">
                  Matching Catalog ({filteredMovies.length})
                </h2>
              </div>
              <button
                type="button"
                onClick={handleClearFilters}
                className="inline-flex items-center gap-1.5 h-9 px-4 rounded-full bg-card cinema-surface-soft border-0 text-xs font-medium text-muted-foreground hover:text-foreground cursor-pointer self-start sm:self-auto"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset Filters
              </button>
            </div>

            {filterError && (
              <div className="rounded-2xl bg-rose-500/10 border-0 p-4 text-xs text-rose-600 dark:text-rose-300 flex items-center justify-between">
                <span>{filterError}</span>
                <button
                  type="button"
                  onClick={() => executeFilters(filters)}
                  className="underline cursor-pointer"
                >
                  Retry
                </button>
              </div>
            )}

            {isLoadingFilters ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4 sm:gap-5">
                {Array.from({ length: 12 }).map((_, idx) => (
                  <div key={idx} className="aspect-[4/5] rounded-[26px] bg-elevated animate-pulse" />
                ))}
              </div>
            ) : filteredMovies.length === 0 ? (
              <div className="rounded-[28px] bg-card cinema-surface-soft border-0 p-10 text-center space-y-3">
                <Film className="w-8 h-8 text-muted-foreground mx-auto stroke-[1.5]" />
                <p className="text-sm text-muted-foreground">
                  No films matched those combined filters. Try widening the year or rating floor.
                </p>
                <button
                  type="button"
                  onClick={handleClearFilters}
                  className="h-9 px-4 rounded-full bg-primary text-primary-foreground text-xs font-semibold cursor-pointer"
                >
                  Reset Filters
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4 sm:gap-5">
                {filteredMovies.map((movie, idx) => {
                  const id = movie.tmdb_id || movie.id;
                  return (
                    <MoviePosterCard
                      key={id}
                      movie={movie}
                      variant="grid"
                      shape="squircle"
                      index={idx}
                      isWatchlist={Boolean(watchlistMap[id])}
                      isFavorite={Boolean(libraryMap[id]?.is_favorite)}
                      onOpenDetail={handleOpenDetail}
                      onToggleWatchlist={handleToggleWatchlist}
                      onToggleFavorite={(m) => library.toggleFavorite(m)}
                    />
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* VIEW 3: Single Category Shelf */}
        {showCategoryView && (
          <section aria-label={activeCategoryDef.label} className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2">
              <div className="space-y-1">
                <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-primary">
                  Atlas Curation
                </p>
                <h2 className="font-heading text-xl font-semibold text-foreground">
                  {activeCategoryDef.label}
                </h2>
                <p className="text-xs sm:text-sm text-muted-foreground">
                  {activeCategoryDef.description}
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleSelectCategory("all")}
                className="inline-flex items-center gap-1.5 h-9 px-4 rounded-full bg-card cinema-surface-soft border-0 text-xs font-medium text-muted-foreground hover:text-foreground cursor-pointer self-start sm:self-auto"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>All Index</span>
              </button>
            </div>

            {categoryError && (
              <div className="rounded-2xl bg-rose-500/10 border-0 p-4 text-xs text-rose-600 dark:text-rose-300 flex items-center justify-between">
                <span>{categoryError}</span>
                <button
                  type="button"
                  onClick={() => handleSelectCategory(selectedCategory)}
                  className="underline cursor-pointer"
                >
                  Retry
                </button>
              </div>
            )}

            {isLoadingCategory ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4 sm:gap-5">
                {Array.from({ length: 12 }).map((_, idx) => (
                  <div key={idx} className="aspect-[4/5] rounded-[26px] bg-elevated animate-pulse" />
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4 sm:gap-5">
                {categoryMovies.map((movie, idx) => {
                  const id = movie.tmdb_id || movie.id;
                  return (
                    <MoviePosterCard
                      key={id}
                      movie={movie}
                      variant="grid"
                      shape="arch"
                      index={idx}
                      isWatchlist={Boolean(watchlistMap[id])}
                      isFavorite={Boolean(libraryMap[id]?.is_favorite)}
                      onOpenDetail={handleOpenDetail}
                      onToggleWatchlist={handleToggleWatchlist}
                      onToggleFavorite={(m) => library.toggleFavorite(m)}
                    />
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* DEFAULT DISCOVER ATLAS */}
        {!showSearchView && !showFiltersView && !showCategoryView && (
          <div className="space-y-12">
            {sectionsError && (
              <div className="rounded-2xl bg-amber-500/10 border-0 px-4 py-3 flex items-center justify-between gap-3 text-xs text-amber-700 dark:text-amber-200">
                <span>{sectionsError}</span>
                <button
                  type="button"
                  onClick={loadSections}
                  className="inline-flex items-center gap-1 underline cursor-pointer shrink-0"
                >
                  <RotateCcw className="w-3 h-3" />
                  Reload
                </button>
              </div>
            )}

            {/* 1. Editorial Conversation Spotlight */}
            <TheCurrentConversation
              movies={trendingMovies}
              onOpenDetail={handleOpenDetail}
              onToggleWatchlist={handleToggleWatchlist}
              onToggleFavorite={(m) => library.toggleFavorite(m)}
              watchlistMap={watchlistMap}
              libraryMap={libraryMap}
            />

            {/* 2. Conditional Personal Memory Rail (Never fabricated for guests) */}
            {personalizedAnchor && personalizedRecs.length > 0 && (
              <AtlasPosterRail
                kicker="From Your Film Memory"
                title={`Because You Watched ${personalizedAnchor.title}`}
                subtitle="Titles sharing emotional register, craft, or thematic DNA."
                movies={personalizedRecs}
                shape="arch"
                prioritize
                onOpenDetail={handleOpenDetail}
                onToggleWatchlist={handleToggleWatchlist}
                onToggleFavorite={(m) => library.toggleFavorite(m)}
                watchlistMap={watchlistMap}
                libraryMap={libraryMap}
              />
            )}

            {/* 3. Trending Across Cinema — Sculptural 3D Circular Discs */}
            <AtlasPosterRail
              kicker="Global Pulse"
              title="Trending Across Cinema"
              subtitle="The titles audiences and critics are revisiting this week."
              movies={trendingMovies.length > 6 ? trendingMovies.slice(3) : trendingMovies}
              shape="circle"
              isLoading={isLoadingSections}
              prioritize={!personalizedAnchor || personalizedRecs.length === 0}
              onOpenDetail={handleOpenDetail}
              onToggleWatchlist={handleToggleWatchlist}
              onToggleFavorite={(m) => library.toggleFavorite(m)}
              watchlistMap={watchlistMap}
              libraryMap={libraryMap}
            />

            {/* 4. Interactive Indian Cinema Spotlight */}
            <IndianCinemaShowcase
              movies={indianMovies}
              activeLang={indianLang}
              onSelectLang={handleSelectIndianLang}
              isLoading={isLoadingSections || isLoadingIndian}
              onSeeAll={() => handleSelectCategory("indian_cinema")}
              onOpenDetail={handleOpenDetail}
              onToggleWatchlist={handleToggleWatchlist}
              onToggleFavorite={(m) => library.toggleFavorite(m)}
              watchlistMap={watchlistMap}
              libraryMap={libraryMap}
            />

            {/* 5. Hidden Gems Editorial Cards */}
            <HiddenGemsIndex
              movies={hiddenGemsMovies}
              isLoading={isLoadingSections}
              onSeeAll={() => handleSelectCategory("hidden_gems")}
              onOpenDetail={handleOpenDetail}
              onToggleWatchlist={handleToggleWatchlist}
              onToggleFavorite={(m) => library.toggleFavorite(m)}
              watchlistMap={watchlistMap}
              libraryMap={libraryMap}
            />

            {/* 6. Critically Acclaimed Ledger */}
            <CriticallyAcclaimedLedger
              movies={acclaimedMovies}
              isLoading={isLoadingSections}
              onSeeAll={() => handleSelectCategory("critically_acclaimed")}
              onOpenDetail={handleOpenDetail}
              onToggleWatchlist={handleToggleWatchlist}
              onToggleFavorite={(m) => library.toggleFavorite(m)}
              watchlistMap={watchlistMap}
              libraryMap={libraryMap}
            />

            {/* 7. Beyond Your Usual Genres (Notched Collector Plates) */}
            <AtlasPosterRail
              kicker="Contrast Lens"
              title="Beyond Your Usual Genres"
              subtitle={beyondConfig.subtitle}
              movies={beyondMovies}
              shape="notched"
              isLoading={isLoadingSections}
              onOpenDetail={handleOpenDetail}
              onToggleWatchlist={handleToggleWatchlist}
              onToggleFavorite={(m) => library.toggleFavorite(m)}
              watchlistMap={watchlistMap}
              libraryMap={libraryMap}
            />

            {/* 8. Genre Pair (Squircle Collector Cards) */}
            <AtlasPosterRail
              kicker="Speculative & Mythic"
              title="Sci-Fi & Visionary Worlds"
              movies={sciFiMovies}
              shape="squircle"
              isLoading={isLoadingSections}
              onSeeAll={() => handleSelectCategory("sci_fi")}
              onOpenDetail={handleOpenDetail}
              onToggleWatchlist={handleToggleWatchlist}
              onToggleFavorite={(m) => library.toggleFavorite(m)}
              watchlistMap={watchlistMap}
              libraryMap={libraryMap}
            />

            <AtlasPosterRail
              kicker="High Velocity"
              title="The Adrenaline Rush"
              movies={adrenalineMovies}
              shape="arch"
              isLoading={isLoadingSections}
              onSeeAll={() => handleSelectCategory("adrenaline")}
              onOpenDetail={handleOpenDetail}
              onToggleWatchlist={handleToggleWatchlist}
              onToggleFavorite={(m) => library.toggleFavorite(m)}
              watchlistMap={watchlistMap}
              libraryMap={libraryMap}
            />

            {/* 9. Theatrical Release Calendar */}
            <ComingSoonStrip
              movies={comingSoonMovies}
              onOpenDetail={handleOpenDetail}
              onToggleWatchlist={handleToggleWatchlist}
              watchlistMap={watchlistMap}
            />
          </div>
        )}
      </div>
    </AppShell>
  );
}

export default function DiscoverPage() {
  return (
    <React.Suspense fallback={<div className="min-h-screen bg-background" />}>
      <DiscoverContent />
    </React.Suspense>
  );
}
