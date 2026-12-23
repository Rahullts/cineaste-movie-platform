"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  AlignJustify,
  ArrowRight,
  ArrowUpDown,
  Bookmark,
  ChevronDown,
  Compass,
  Film,
  LayoutGrid,
  List,
  Plus,
  Search,
  Tv,
  X,
} from "lucide-react";
import { CinematicFilterPrismIcon } from "@/components/icons/cinematic-icons";
import { AppShell } from "@/components/layout/app-shell";
import { BrandedSelect } from "@/components/ui/branded-select";
import { MoviePosterCard } from "@/components/movie-poster-card";
import {
  WatchlistFilterTray,
  INITIAL_FILTER_STATE,
  type FilterState,
} from "@/components/watchlist/watchlist-filter-tray";
import { WatchlistFilterChips } from "@/components/watchlist/watchlist-filter-chips";
import { WatchlistListView } from "@/components/watchlist/watchlist-list-view";
import { WatchlistCompactView } from "@/components/watchlist/watchlist-compact-view";
import { FavoritesSection } from "@/components/library/favorites-section";
import { CollectionsSection } from "@/components/library/collections-section";
import { CreateCollectionDialog } from "@/components/library/create-collection-dialog";
import { AddToCollectionDialog } from "@/components/library/add-to-collection-dialog";
import { CollectionDetailSheet } from "@/components/library/collection-detail-sheet";
import { LibraryOverview } from "@/components/library/library-overview";
import { LibraryTvHub, type TvHubSub } from "@/components/library/library-tv-hub";
import { LibraryExportBar } from "@/components/library/library-export-bar";
import { TimelineSection } from "@/components/activity/timeline-section";
import { ImportSection } from "@/components/activity/import-section";
import { useLibrary } from "@/lib/library-store";
import {
  INDIAN_LANGUAGE_SET,
  computeLibraryStats,
  fetchMissingTmdbMovieMetadata,
  formatWatchDuration,
  getMovieGenreNames,
  getMovieLanguageCode,
  getMovieLanguageLabel,
} from "@/lib/library-metadata";
import { cn } from "@/lib/utils";
import {
  getCompositeKey,
  getMediaDetailPath,
  getMediaType,
  isTvSeries,
} from "@/lib/media-identity";
import type { Collection, Movie } from "@/types";

export type PrimaryPillar = "overview" | "library" | "tv" | "curated" | "import";
export type LibrarySubTab = "watching" | "watchlist" | "watched" | "all";
export type CuratedSubTab = "favorites" | "collections" | "diary";

export type ViewMode = "grid" | "list" | "compact";
export type SortOption =
  | "recent"
  | "oldest"
  | "recent_watched"
  | "oldest_watched"
  | "updated"
  | "title"
  | "year"
  | "rating"
  | "runtime"
  | "language";
export type SortDirection = "asc" | "desc";

function resolveRouteFromParam(raw: string | null): {
  pillar: PrimaryPillar;
  librarySub: LibrarySubTab;
  tvSub: TvHubSub;
  curatedSub: CuratedSubTab;
} {
  const clean = (raw || "").toLowerCase();
  if (clean === "watching") {
    return { pillar: "library", librarySub: "watching", tvSub: "watching", curatedSub: "favorites" };
  }
  if (clean === "watchlist") {
    return { pillar: "library", librarySub: "watchlist", tvSub: "watching", curatedSub: "favorites" };
  }
  if (clean === "watched") {
    return { pillar: "library", librarySub: "watched", tvSub: "watching", curatedSub: "favorites" };
  }
  if (clean === "all-films" || clean === "all") {
    return { pillar: "library", librarySub: "all", tvSub: "watching", curatedSub: "favorites" };
  }
  if (clean === "tv" || clean === "series") {
    return { pillar: "tv", librarySub: "watching", tvSub: "watching", curatedSub: "favorites" };
  }
  if (clean === "favorites") {
    return { pillar: "curated", librarySub: "watching", tvSub: "watching", curatedSub: "favorites" };
  }
  if (clean === "collections") {
    return { pillar: "curated", librarySub: "watching", tvSub: "watching", curatedSub: "collections" };
  }
  if (clean === "timeline" || clean === "activity" || clean === "diary") {
    return { pillar: "curated", librarySub: "watching", tvSub: "watching", curatedSub: "diary" };
  }
  if (clean === "import" || clean === "export") {
    return { pillar: "import", librarySub: "watching", tvSub: "watching", curatedSub: "favorites" };
  }
  return { pillar: "overview", librarySub: "watching", tvSub: "watching", curatedSub: "favorites" };
}

function getParamForLocation(
  pillar: PrimaryPillar,
  librarySub: LibrarySubTab,
  curatedSub: CuratedSubTab
): string | null {
  if (pillar === "overview") return null;
  if (pillar === "tv") return "tv";
  if (pillar === "import") return "import";
  if (pillar === "library") {
    if (librarySub === "all") return "all-films";
    return librarySub;
  }
  if (curatedSub === "diary") return "activity";
  return curatedSub;
}

function formatShortDate(dateStr?: string | null): string | undefined {
  if (!dateStr) return undefined;
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return undefined;
    return d.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  } catch {
    return undefined;
  }
}

function LibraryContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const library = useLibrary();

  const tabParam = searchParams.get("tab");
  const initialRoute = React.useMemo(() => resolveRouteFromParam(tabParam), [tabParam]);

  const [primaryPillar, setPrimaryPillar] = React.useState<PrimaryPillar>(initialRoute.pillar);
  const [librarySub, setLibrarySub] = React.useState<LibrarySubTab>(initialRoute.librarySub);
  const [tvSub, setTvSub] = React.useState<TvHubSub>(initialRoute.tvSub);
  const [curatedSub, setCuratedSub] = React.useState<CuratedSubTab>(initialRoute.curatedSub);

  const lastAppliedParamRef = React.useRef<string | null>(tabParam);

  React.useEffect(() => {
    if (lastAppliedParamRef.current === tabParam) return;
    lastAppliedParamRef.current = tabParam;
    const next = resolveRouteFromParam(tabParam);
    setPrimaryPillar(next.pillar);
    setLibrarySub(next.librarySub);
    setTvSub(next.tvSub);
    setCuratedSub(next.curatedSub);
  }, [tabParam]);

  const navigateLibrary = React.useCallback(
    (
      nextPillar: PrimaryPillar,
      nextLibSub?: LibrarySubTab,
      nextTvSub?: TvHubSub,
      nextCurSub?: CuratedSubTab
    ) => {
      const targetLib = nextLibSub ?? librarySub;
      const targetTv = nextTvSub ?? tvSub;
      const targetCur = nextCurSub ?? curatedSub;
      setPrimaryPillar(nextPillar);
      setLibrarySub(targetLib);
      setTvSub(targetTv);
      setCuratedSub(targetCur);

      const url = new URL(window.location.href);
      const param = getParamForLocation(nextPillar, targetLib, targetCur);
      lastAppliedParamRef.current = param;
      if (!param) {
        url.searchParams.delete("tab");
      } else {
        url.searchParams.set("tab", param);
      }
      window.history.replaceState({}, "", url.toString());
    },
    [librarySub, tvSub, curatedSub]
  );

  // Shared Archive Filter, Sort & View State
  const [viewMode, setViewMode] = React.useState<ViewMode>("grid");
  const [sortBy, setSortBy] = React.useState<SortOption>("recent");
  const [sortDirection, setSortDirection] = React.useState<SortDirection>("desc");
  const [statusFilter, setStatusFilter] = React.useState<string>("all");
  const [mediaTypeFilter, setMediaTypeFilter] = React.useState<"all" | "movie" | "tv">("all");
  const [isFiltersOpen, setIsFiltersOpen] = React.useState<boolean>(false);
  const [searchTerm, setSearchTerm] = React.useState<string>("");
  const [filters, setFilters] = React.useState<FilterState>(INITIAL_FILTER_STATE);

  // Default Watched tab sorting to Recently Watched
  React.useEffect(() => {
    const isWatched = primaryPillar === "library" && librarySub === "watched";
    if (isWatched && sortBy === "recent") {
      setSortBy("recent_watched");
    } else if (!isWatched && sortBy === "recent_watched") {
      setSortBy("recent");
    }
  }, [primaryPillar, librarySub]);

  // Collections modals state
  const [isCreateOpen, setIsCreateOpen] = React.useState(false);
  const [editingCollection, setEditingCollection] = React.useState<Collection | null>(null);
  const [detailCollection, setDetailCollection] = React.useState<Collection | null>(null);
  const [movieForAddDialog, setMovieForAddDialog] = React.useState<Movie | null>(null);

  // Non-destructive TMDB metadata hydration for legacy Movie records only (never overwrite TV rows)
  const hydratedIdsRef = React.useRef<Set<number>>(new Set());
  const inFlightHydrationRef = React.useRef<Set<number>>(new Set());
  const { enrichMoviesMetadata } = library;

  const hydrationQueueIds = React.useMemo(() => {
    if (!library.isLoaded || library.movies.length === 0) return [];
    const ids: number[] = [];
    for (const m of library.movies) {
      if (isTvSeries(m)) continue;
      const mId = Number(m.tmdb_id || m.id);
      if (!Number.isInteger(mId) || mId <= 0) continue;
      if (hydratedIdsRef.current.has(mId) || inFlightHydrationRef.current.has(mId)) {
        continue;
      }
      const missingLang = !getMovieLanguageCode(m);
      const missingRuntime = !m.runtime || m.runtime <= 0;
      const missingGenres = getMovieGenreNames(m).length === 0;
      if (missingLang || missingRuntime || missingGenres) {
        ids.push(mId);
        if (ids.length >= 12) break;
      }
    }
    return ids;
  }, [library.isLoaded, library.movies]);

  const hydrationKey = hydrationQueueIds.join(",");

  React.useEffect(() => {
    if (!library.isLoaded || hydrationQueueIds.length === 0) return;
    const batchIds = [...hydrationQueueIds];
    batchIds.forEach((id) => inFlightHydrationRef.current.add(id));

    async function hydrateBatch() {
      const patches: Record<number, Partial<Movie>> = {};
      try {
        for (let i = 0; i < batchIds.length; i += 2) {
          const pair = batchIds.slice(i, i + 2);
          const results = await Promise.all(
            pair.map(async (mId) => {
              const patch = await fetchMissingTmdbMovieMetadata(mId);
              hydratedIdsRef.current.add(mId);
              return patch ? { tmdbId: mId, patch } : null;
            })
          );
          results.forEach((item) => {
            if (item) patches[item.tmdbId] = item.patch;
          });
        }
        if (Object.keys(patches).length > 0) {
          enrichMoviesMetadata(patches);
        }
      } finally {
        batchIds.forEach((id) => inFlightHydrationRef.current.delete(id));
      }
    }

    void hydrateBatch();
  }, [library.isLoaded, hydrationKey, enrichMoviesMetadata]);

  const activeDetailCollection = React.useMemo(() => {
    if (!detailCollection) return null;
    const resolvedId = library.resolveCollectionId(detailCollection.id);
    return (
      library.collections.find(
        (c) => c.id === detailCollection.id || c.id === resolvedId
      ) || null
    );
  }, [detailCollection, library]);

  // Real dataset segmentation
  const movieRecords = React.useMemo(
    () => library.movies.filter((m) => getMediaType(m) === "movie"),
    [library.movies]
  );
  const tvRecords = React.useMemo(
    () => library.movies.filter((m) => isTvSeries(m)),
    [library.movies]
  );
  const watchingItems = React.useMemo(
    () => library.movies.filter((m) => m.status === "watching"),
    [library.movies]
  );
  const watchlistMovies = React.useMemo(
    () =>
      library.movies.filter(
        (m) => (m.status || "want") === "want" || m.status === "watching"
      ),
    [library.movies]
  );
  const watchedMovies = React.useMemo(
    () => library.movies.filter((m) => m.status === "watched"),
    [library.movies]
  );
  const favoriteMovies = React.useMemo(
    () => library.movies.filter((m) => Boolean(m.is_favorite)),
    [library.movies]
  );

  const tvWatchingCount = React.useMemo(
    () => tvRecords.filter((m) => m.status === "watching").length,
    [tvRecords]
  );
  const tvWatchlistCount = React.useMemo(
    () => tvRecords.filter((m) => (m.status || "want") === "want").length,
    [tvRecords]
  );
  const tvCompletedCount = React.useMemo(
    () => tvRecords.filter((m) => m.status === "watched").length,
    [tvRecords]
  );

  const stats = React.useMemo(
    () => computeLibraryStats(library.movies, library.collections),
    [library.movies, library.collections]
  );

  const watchedSummaryStats = React.useMemo(() => {
    const scoped = watchedMovies.filter(
      (m) => mediaTypeFilter === "all" || getMediaType(m) === mediaTypeFilter
    );
    const rated = scoped.filter(
      (m) => typeof m.rating === "number" && Number.isFinite(m.rating) && m.rating > 0
    );
    const avgRating =
      rated.length > 0
        ? Math.round(
            (rated.reduce((sum, m) => sum + Number(m.rating || 0), 0) / rated.length) * 10
          ) / 10
        : null;
    const runtimeMinutes = scoped.reduce(
      (sum, m) =>
        typeof m.runtime === "number" && Number.isFinite(m.runtime) && m.runtime > 0
          ? sum + m.runtime
          : sum,
      0
    );
    return {
      count: scoped.length,
      avgRating,
      watchTimeLabel: formatWatchDuration(runtimeMinutes > 0 ? runtimeMinutes : null),
    };
  }, [watchedMovies, mediaTypeFilter]);

  const activeTabSourceMovies = React.useMemo(() => {
    if (primaryPillar === "library") {
      if (librarySub === "watching") return watchingItems;
      if (librarySub === "watchlist") return watchlistMovies;
      if (librarySub === "watched") return watchedMovies;
    }
    if (primaryPillar === "curated" && curatedSub === "favorites") return favoriteMovies;
    return library.movies;
  }, [primaryPillar, librarySub, curatedSub, watchingItems, watchlistMovies, watchedMovies, favoriteMovies, library.movies]);

  const availableGenres = React.useMemo(() => {
    const set = new Set<string>();
    for (const m of activeTabSourceMovies) {
      for (const name of getMovieGenreNames(m)) set.add(name);
    }
    return Array.from(set).sort();
  }, [activeTabSourceMovies]);

  const availableYears = React.useMemo(() => {
    const set = new Set<string>();
    for (const m of activeTabSourceMovies) {
      if (m.release_date) {
        const yr = m.release_date.slice(0, 4);
        if (yr) set.add(yr);
      }
    }
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [activeTabSourceMovies]);

  const { availableLanguages, hasIndianCinema } = React.useMemo(() => {
    const counts = new Map<string, number>();
    let indian = false;
    for (const m of activeTabSourceMovies) {
      const code = getMovieLanguageCode(m);
      if (!code) continue;
      counts.set(code, (counts.get(code) || 0) + 1);
      if (INDIAN_LANGUAGE_SET.has(code)) indian = true;
    }
    const list = Array.from(counts.entries())
      .map(([code, count]) => ({
        code,
        label: getMovieLanguageLabel(code) || code.toUpperCase(),
        count,
        isIndian: INDIAN_LANGUAGE_SET.has(code),
      }))
      .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
    return { availableLanguages: list, hasIndianCinema: indian };
  }, [activeTabSourceMovies]);

  const hasActiveFilters = React.useMemo(
    () =>
      Boolean(
        searchTerm.trim() ||
          statusFilter !== "all" ||
          filters.genre ||
          filters.language ||
          filters.year ||
          filters.status ||
          filters.runtime ||
          filters.minRating ||
          filters.addedWindow
      ),
    [searchTerm, statusFilter, filters]
  );

  const filterAndSortMovies = React.useCallback(
    (source: Movie[], allowStatusFilter = false) => {
      const q = searchTerm.trim().toLowerCase();
      const now = new Date();
      const currentMonthPrefix = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
      const currentYearPrefix = `${now.getFullYear()}-`;

      const result = source.filter((m) => {
        if (mediaTypeFilter !== "all" && getMediaType(m) !== mediaTypeFilter) {
          return false;
        }
        if (allowStatusFilter && statusFilter !== "all") {
          const st = m.status || "want";
          if (statusFilter === "want" && st !== "want") return false;
          if (statusFilter === "watched" && st !== "watched") return false;
          if (statusFilter === "watching" && st !== "watching") return false;
          if (statusFilter === "dropped" && st !== "dropped") return false;
          if (statusFilter === "favorites" && !m.is_favorite) return false;
        }
        if (filters.status) {
          const st = m.status || "want";
          if (filters.status === "watchlist" && st !== "want" && st !== "watching") {
            return false;
          }
          if (filters.status === "watched" && st !== "watched") return false;
          if (filters.status === "favorites" && !m.is_favorite) return false;
        }
        if (q) {
          const inTitle = (m.title || "").toLowerCase().includes(q);
          const inDirector = (m.director || "").toLowerCase().includes(q);
          const inReview = (m.review || "").toLowerCase().includes(q);
          const inOriginalTitle = (m.original_title || "").toLowerCase().includes(q);
          if (!inTitle && !inDirector && !inReview && !inOriginalTitle) return false;
        }
        if (filters.genre) {
          if (!getMovieGenreNames(m).includes(filters.genre)) return false;
        }
        if (filters.language) {
          const code = getMovieLanguageCode(m);
          if (filters.language === "indian") {
            if (!code || !INDIAN_LANGUAGE_SET.has(code)) return false;
          } else if (code !== filters.language) {
            return false;
          }
        }
        if (filters.year) {
          if (!(m.release_date || "").startsWith(filters.year)) return false;
        }
        if (filters.runtime) {
          const rt = Number(m.runtime || 0);
          if (!rt) return false;
          if (filters.runtime === "short" && rt > 90) return false;
          if (filters.runtime === "medium" && (rt < 90 || rt > 150)) return false;
          if (filters.runtime === "long" && rt < 150) return false;
        }
        if (filters.minRating) {
          const threshold = Number(filters.minRating);
          const score = Number(m.rating || 0);
          if (score < threshold) return false;
        }
        if (filters.addedWindow) {
          const created = m.created_date || "";
          if (!created) return false;
          if (
            filters.addedWindow === "this_month" &&
            !created.startsWith(currentMonthPrefix)
          ) {
            return false;
          }
          if (
            filters.addedWindow === "this_year" &&
            !created.startsWith(currentYearPrefix)
          ) {
            return false;
          }
        }
        return true;
      });

      const dir = sortDirection === "asc" ? 1 : -1;
      result.sort((a, b) => {
        if (sortBy === "oldest") {
          const ca = new Date(a.created_date || a.updated_date || 0).getTime();
          const cb = new Date(b.created_date || b.updated_date || 0).getTime();
          return ca - cb;
        }
        if (sortBy === "recent_watched") {
          const wa = a.watched_date || a.watched_at ? new Date(a.watched_date || a.watched_at || 0).getTime() : 0;
          const wb = b.watched_date || b.watched_at ? new Date(b.watched_date || b.watched_at || 0).getTime() : 0;
          if (wa === 0 && wb === 0) return 0;
          if (wa === 0) return 1;
          if (wb === 0) return -1;
          return wb - wa;
        }
        if (sortBy === "oldest_watched") {
          const wa = a.watched_date || a.watched_at ? new Date(a.watched_date || a.watched_at || 0).getTime() : 0;
          const wb = b.watched_date || b.watched_at ? new Date(b.watched_date || b.watched_at || 0).getTime() : 0;
          if (wa === 0 && wb === 0) return 0;
          if (wa === 0) return 1;
          if (wb === 0) return -1;
          return wa - wb;
        }
        if (sortBy === "title") {
          return a.title.localeCompare(b.title) * dir;
        }
        if (sortBy === "language") {
          const la = getMovieLanguageLabel(getMovieLanguageCode(a)) || "zzz";
          const lb = getMovieLanguageLabel(getMovieLanguageCode(b)) || "zzz";
          return la.localeCompare(lb) * dir;
        }
        if (sortBy === "year") {
          const ya = Number((a.release_date || "").slice(0, 4)) || 0;
          const yb = Number((b.release_date || "").slice(0, 4)) || 0;
          return (ya - yb) * dir;
        }
        if (sortBy === "rating") {
          const ra = typeof a.rating === "number" && a.rating > 0 ? a.rating : -1;
          const rb = typeof b.rating === "number" && b.rating > 0 ? b.rating : -1;
          if (ra === -1 && rb === -1) return 0;
          if (ra === -1) return 1;
          if (rb === -1) return -1;
          return (ra - rb) * dir;
        }
        if (sortBy === "runtime") {
          return ((a.runtime || 0) - (b.runtime || 0)) * dir;
        }
        if (sortBy === "updated") {
          const da = new Date(a.updated_date || a.created_date || 0).getTime();
          const db = new Date(b.updated_date || b.created_date || 0).getTime();
          return (da - db) * dir;
        }
        const ca = new Date(a.created_date || a.updated_date || 0).getTime();
        const cb = new Date(b.created_date || b.updated_date || 0).getTime();
        return (ca - cb) * dir;
      });

      return result;
    },
    [searchTerm, statusFilter, mediaTypeFilter, filters, sortBy, sortDirection]
  );

  const processedWatching = React.useMemo(
    () => filterAndSortMovies(watchingItems, false),
    [filterAndSortMovies, watchingItems]
  );
  const processedWatchlistMovies = React.useMemo(
    () => filterAndSortMovies(watchlistMovies, false),
    [filterAndSortMovies, watchlistMovies]
  );
  const processedWatchedMovies = React.useMemo(
    () => filterAndSortMovies(watchedMovies, false),
    [filterAndSortMovies, watchedMovies]
  );
  const processedAllMovies = React.useMemo(
    () => filterAndSortMovies(library.movies, true),
    [filterAndSortMovies, library.movies]
  );
  const scopedFavorites = React.useMemo(
    () =>
      favoriteMovies.filter(
        (m) => mediaTypeFilter === "all" || getMediaType(m) === mediaTypeFilter
      ),
    [favoriteMovies, mediaTypeFilter]
  );
  const scopedTimelineMovies = React.useMemo(
    () =>
      library.movies.filter(
        (m) => mediaTypeFilter === "all" || getMediaType(m) === mediaTypeFilter
      ),
    [library.movies, mediaTypeFilter]
  );

  const vibeBadge = React.useMemo(() => {
    const hasIndianFocus = library.movies.some((m) => {
      const code = getMovieLanguageCode(m);
      return Boolean(code && INDIAN_LANGUAGE_SET.has(code));
    });
    if (library.movies.length === 0) return "Ready to Roll";
    if (stats.watchedCount >= 5) return "Certified Cinephile";
    if (hasIndianFocus) return "Regional Curator";
    if (favoriteMovies.length >= 2) return "Taste Maker";
    return "Curator in Motion";
  }, [library.movies, stats.watchedCount, favoriteMovies.length]);

  const handleOpenMovieDetail = React.useCallback(
    (movie: Movie) => {
      const mId = movie.tmdb_id || movie.id;
      if (mId) router.push(getMediaDetailPath(movie));
    },
    [router]
  );

  const handleToggleWatched = React.useCallback(
    (movie: Movie) => {
      const mId = movie.tmdb_id || movie.id;
      if (!mId) return;
      if (movie.status === "watched") {
        void library.updateStatus(mId, "want", undefined, getMediaType(movie));
      } else {
        void library.markWatched(movie);
      }
    },
    [library]
  );

  const handleUpdateStatus = React.useCallback(
    (movie: Movie, status: Movie["status"]) => {
      const mId = movie.tmdb_id || movie.id;
      if (!mId) return;
      void library.updateStatus(mId, status, undefined, getMediaType(movie));
    },
    [library]
  );

  const handleSaveCollection = React.useCallback(
    (title: string, color: string, description: string, selectedMovies: Movie[]) => {
      if (editingCollection) {
        library.updateCollection(editingCollection.id, {
          title,
          color,
          description,
          movies: selectedMovies,
          movie_ids: selectedMovies.map((m) => m.tmdb_id || m.id),
        });
      } else {
        library.createCollection(title, color, description, selectedMovies);
      }
      setIsCreateOpen(false);
      setEditingCollection(null);
    },
    [editingCollection, library]
  );

  const handleToggleInCollection = React.useCallback(
    (collectionId: string, movie: Movie) => {
      const resolvedId = library.resolveCollectionId(collectionId);
      const col = library.collections.find(
        (c) => c.id === collectionId || c.id === resolvedId
      );
      if (!col) return;
      const mId = movie.tmdb_id || movie.id;
      const currentIds =
        col.movie_ids || (col.movies || []).map((m) => m.tmdb_id || m.id);
      if (currentIds.includes(mId)) {
        void library.removeMovieFromCollection(col.id, mId);
      } else {
        void library.addMovieToCollection(col.id, movie);
      }
    },
    [library]
  );

  const handleResetFilters = React.useCallback(() => {
    setSearchTerm("");
    setStatusFilter("all");
    setFilters(INITIAL_FILTER_STATE);
  }, []);

  const renderCommandToolbar = (
    filteredCount: number,
    options?: { allowStatusFilter?: boolean; hideTrayStatusFilter?: boolean; watchedSortMode?: boolean }
  ) => {
    const sortOptions = [
      ...(options?.watchedSortMode
        ? [
            { value: "recent_watched", label: "Recently Watched" },
            { value: "oldest_watched", label: "Oldest Watched" },
          ]
        : []),
      { value: "recent", label: "Recently Added" },
      { value: "oldest", label: "Oldest Added" },
      ...(!options?.watchedSortMode
        ? [
            { value: "recent_watched", label: "Recently Watched" },
            { value: "oldest_watched", label: "Oldest Watched" },
          ]
        : []),
      { value: "updated", label: "Recently Updated" },
      { value: "rating", label: "Personal Rating" },
      { value: "year", label: "Release Year" },
      { value: "title", label: "Title (A–Z)" },
      { value: "runtime", label: "Runtime" },
      { value: "language", label: "Language" },
    ];

    const hasAdvancedTrayFilters = Boolean(
      filters.language ||
        filters.year ||
        filters.status ||
        filters.runtime ||
        filters.minRating ||
        filters.addedWindow
    );

    return (
      <div className="space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
          {/* Left: Inline Search + Status / Genre / Language selectors */}
          <div className="flex flex-wrap items-center gap-2 min-w-0 flex-1">
            <div className="flex items-center gap-2 rounded-full bg-[#11141C] px-3.5 h-9 min-w-[180px] flex-1 max-w-xs">
              <Search className="h-3.5 w-3.5 text-[#6E7787] shrink-0" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search titles, directors, notes..."
                className="w-full bg-transparent text-xs text-white placeholder-[#6E7787] focus:outline-none"
              />
              {searchTerm && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => setSearchTerm("")}
                  className="text-[#6E7787] hover:text-white cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {options?.allowStatusFilter && (
              <BrandedSelect
                label="Status"
                value={statusFilter}
                onChange={setStatusFilter}
                options={[
                  { value: "all", label: "All Statuses" },
                  { value: "want", label: "In Watchlist" },
                  { value: "watching", label: "Watching" },
                  { value: "watched", label: "Watched" },
                  { value: "favorites", label: "Favorites" },
                  { value: "dropped", label: "Dropped" },
                ]}
              />
            )}

            {availableGenres.length > 0 && (
              <BrandedSelect
                label="Genre"
                value={filters.genre}
                onChange={(val) => setFilters((prev) => ({ ...prev, genre: val }))}
                options={[
                  { value: "", label: "All Genres" },
                  ...availableGenres.map((g) => ({ value: g, label: g })),
                ]}
              />
            )}

            {availableLanguages.length > 0 && (
              <BrandedSelect
                label="Language"
                value={filters.language}
                onChange={(val) => setFilters((prev) => ({ ...prev, language: val }))}
                options={[
                  { value: "", label: "All Languages" },
                  ...(hasIndianCinema
                    ? [{ value: "indian", label: "Indian Regional Cinema" }]
                    : []),
                  ...availableLanguages.map((l) => ({
                    value: l.code,
                    label: `${l.label} (${l.count})`,
                  })),
                ]}
              />
            )}
          </div>

          {/* Right: Sort + Direction + Filter Tray + View Switcher */}
          <div className="flex flex-wrap items-center gap-2 justify-between lg:justify-end shrink-0">
            <div className="flex items-center gap-1.5">
              <BrandedSelect
                label="Sort Archive"
                value={sortBy}
                onChange={(val) => setSortBy(val as SortOption)}
                options={sortOptions}
              />
              <button
                type="button"
                onClick={() =>
                  setSortDirection((prev) => (prev === "desc" ? "asc" : "desc"))
                }
                title={
                  sortDirection === "desc"
                    ? "Descending order (click to flip)"
                    : "Ascending order (click to flip)"
                }
                aria-label="Flip sort order"
                aria-pressed={sortDirection === "asc"}
                className="min-h-[40px] min-w-[40px] md:min-h-0 md:min-w-0 md:h-9 md:w-9 rounded-full bg-[#11141C] hover:bg-[#1C212D] text-[#8A93A2] hover:text-white grid place-items-center transition-colors cursor-pointer"
              >
                <ArrowUpDown className="w-3.5 h-3.5" />
              </button>
            </div>

            <button
              type="button"
              aria-expanded={isFiltersOpen}
              onClick={() => setIsFiltersOpen((prev) => !prev)}
              className={cn(
                "min-h-[40px] md:min-h-0 md:h-9 px-3.5 rounded-full text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer",
                isFiltersOpen || hasAdvancedTrayFilters
                  ? "bg-white text-[#090B10] font-semibold"
                  : "bg-[#11141C] text-[#8A93A2] hover:text-white hover:bg-[#1C212D]"
              )}
            >
              <CinematicFilterPrismIcon size={14} />
              <span>Filters</span>
            </button>

            <div
              role="group"
              aria-label="Archive View Mode"
              className="flex items-center rounded-full bg-[#11141C] p-1 gap-0.5"
            >
              {[
                { mode: "grid" as const, label: "Poster Grid View", title: "Poster Grid", Icon: LayoutGrid },
                { mode: "list" as const, label: "List View", title: "List View", Icon: List },
                { mode: "compact" as const, label: "Compact Index View", title: "Compact Index", Icon: AlignJustify },
              ].map(({ mode, label, title, Icon }) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setViewMode(mode)}
                  title={title}
                  aria-label={label}
                  aria-pressed={viewMode === mode}
                  className="min-w-[38px] min-h-[38px] md:min-w-0 md:min-h-0 md:w-7 md:h-7 rounded-full grid place-items-center transition cursor-pointer"
                >
                  <span
                    className={cn(
                      "w-7 h-7 rounded-full grid place-items-center transition-colors",
                      viewMode === mode
                        ? "bg-white text-[#090B10]"
                        : "text-[#8A93A2] hover:text-white"
                    )}
                  >
                    <Icon className="w-3.5 h-3.5" />
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Regional Indian Cinema Quick Pills */}
        {hasIndianCinema && (
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="text-[10.5px] uppercase tracking-[0.14em] text-[#6E7787] font-semibold mr-1">
              Indian Cinema
            </span>
            <button
              type="button"
              onClick={() =>
                setFilters((prev) => ({
                  ...prev,
                  language: prev.language === "indian" ? "" : "indian",
                }))
              }
              className={cn(
                "px-2.5 py-1 rounded-full transition cursor-pointer text-[11px] font-medium",
                filters.language === "indian"
                  ? "bg-emerald-500/20 text-emerald-200 font-semibold"
                  : "bg-[#11141C] text-[#8A93A2] hover:text-white"
              )}
            >
              All Indian
            </button>
            {availableLanguages
              .filter((l) => l.isIndian)
              .map((l) => (
                <button
                  key={l.code}
                  type="button"
                  onClick={() =>
                    setFilters((prev) => ({
                      ...prev,
                      language: prev.language === l.code ? "" : l.code,
                    }))
                  }
                  className={cn(
                    "px-2.5 py-1 rounded-full transition cursor-pointer text-[11px] font-medium",
                    filters.language === l.code
                      ? "bg-emerald-500/20 text-emerald-200 font-semibold"
                      : "bg-[#11141C] text-[#8A93A2] hover:text-white"
                  )}
                >
                  {l.label} ({l.count})
                </button>
              ))}
          </div>
        )}

        <WatchlistFilterTray
          isOpen={isFiltersOpen}
          filters={filters}
          onChange={(updated) => setFilters((prev) => ({ ...prev, ...updated }))}
          onClear={handleResetFilters}
          hasActiveFilters={hasActiveFilters}
          availableGenres={availableGenres}
          availableYears={availableYears}
          availableLanguages={availableLanguages}
          hasIndianCinema={hasIndianCinema}
          hideStatusFilter={options?.hideTrayStatusFilter}
        />

        {hasActiveFilters && (
          <WatchlistFilterChips
            search={searchTerm}
            onClearSearch={() => setSearchTerm("")}
            filters={filters}
            onRemoveFilter={(key) => setFilters((prev) => ({ ...prev, [key]: "" }))}
            onClearAll={handleResetFilters}
            totalFilteredCount={filteredCount}
          />
        )}
      </div>
    );
  };

  const renderPosterGrid = (items: Movie[]) => (
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-7 gap-4 sm:gap-5">
      {items.map((movie, idx) => (
        <MoviePosterCard
          key={getCompositeKey(movie)}
          movie={movie}
          variant="grid"
          shape="poster"
          index={idx}
          isWatchlist={(movie.status || "want") === "want" || movie.status === "watching"}
          isWatched={movie.status === "watched"}
          isFavorite={Boolean(movie.is_favorite)}
          watchedDate={formatShortDate(movie.watched_date || movie.watched_at)}
          personalRating={typeof movie.rating === "number" ? movie.rating : undefined}
          enableWatchedAction={true}
          onOpenDetail={handleOpenMovieDetail}
          onToggleWatched={handleToggleWatched}
          onToggleFavorite={(m) => library.toggleFavorite(m)}
          onAddToCollection={(m) => setMovieForAddDialog(m)}
          onRemove={(id) => library.removeFromWatchlist(id, getMediaType(movie))}
        />
      ))}
    </div>
  );

  const renderCollectionView = (items: Movie[]) => {
    const removeScoped = (id: number, mediaType?: "movie" | "tv") => {
      const resolvedType =
        mediaType || getMediaType(items.find((m) => (m.tmdb_id || m.id) === id));
      void library.removeFromWatchlist(id, resolvedType);
    };
    if (viewMode === "list") {
      return (
        <WatchlistListView
          items={items}
          onOpenDetail={handleOpenMovieDetail}
          onToggleWatched={handleToggleWatched}
          onToggleFavorite={(m) => library.toggleFavorite(m)}
          onAddToCollection={(m) => setMovieForAddDialog(m)}
          onRemove={removeScoped}
        />
      );
    }
    if (viewMode === "compact") {
      return (
        <WatchlistCompactView
          items={items}
          onOpenDetail={handleOpenMovieDetail}
          onToggleFavorite={(m) => library.toggleFavorite(m)}
          onAddToCollection={(m) => setMovieForAddDialog(m)}
          onRemove={removeScoped}
        />
      );
    }
    return renderPosterGrid(items);
  };

  const renderEmptyArchive = (
    kind: "overview" | "watching" | "watchlist" | "watched" | "all",
    isFiltered: boolean
  ) => {
    if (isFiltered) {
      return (
        <div className="rounded-2xl bg-[#11141C] py-12 px-4 text-center space-y-3">
          <Film className="w-8 h-8 text-[#6E7787] mx-auto stroke-[1.5]" />
          <div className="space-y-1">
            <h3 className="font-heading text-base font-semibold text-white">
              No titles match these filters
            </h3>
            <p className="text-xs sm:text-sm text-[#8A93A2] max-w-md mx-auto">
              Reset active search terms or filters to inspect the rest of your archive.
            </p>
          </div>
          <button
            type="button"
            onClick={handleResetFilters}
            className="h-9 px-5 rounded-full bg-white text-[#090B10] text-xs font-bold cursor-pointer hover:bg-neutral-200 transition-colors"
          >
            Reset Filters
          </button>
        </div>
      );
    }

    if (kind === "overview") {
      return (
        <section
          aria-label="Start Your Library"
          className="grid grid-cols-1 lg:grid-cols-12 gap-8 py-8 sm:py-12"
        >
          <div className="lg:col-span-6 space-y-5 flex flex-col justify-center">
            <p className="text-[10.5px] font-bold uppercase tracking-[0.2em] text-emerald-400">
              Personal Film &amp; Series Archive
            </p>
            <h2 className="font-heading text-3xl sm:text-4xl font-extrabold tracking-tight text-white leading-[1.1]">
              Build your permanent cinema shelf.
            </h2>
            <p className="text-sm text-[#8A93A2] leading-relaxed max-w-md">
              Save movies and TV series from Discover, add titles manually, or import your Letterboxd history to bring your private archive to life.
            </p>
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <Link
                href="/discover"
                className="h-10 px-5 rounded-full bg-white text-[#090B10] text-xs sm:text-sm font-bold inline-flex items-center gap-2 hover:bg-neutral-200 transition-colors"
              >
                <span>Browse Discover</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <button
                type="button"
                onClick={() => window.dispatchEvent(new Event("open-quick-add"))}
                className="h-10 px-5 rounded-full bg-[#161A24] hover:bg-[#1E2432] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Add First Title</span>
              </button>
            </div>
          </div>

          <div className="lg:col-span-6 flex flex-col gap-3 justify-center">
            <Link
              href="/discover"
              className="group rounded-2xl bg-[#11141C] hover:bg-[#161A24] p-5 flex items-start gap-4 transition-colors"
            >
              <span className="font-mono text-xs text-emerald-400 pt-0.5">01</span>
              <div className="flex-1 min-w-0 space-y-1">
                <h3 className="text-sm sm:text-base font-semibold text-white">
                  Discover global cinema &amp; TV series
                </h3>
                <p className="text-xs text-[#8A93A2] leading-relaxed">
                  Explore trending films, acclaimed television, hidden gems, and Indian cinema across eight languages.
                </p>
              </div>
              <ArrowRight className="w-4 h-4 text-[#6E7787] group-hover:text-emerald-400 shrink-0 mt-0.5 transition-colors" />
            </Link>

            <button
              type="button"
              onClick={() => window.dispatchEvent(new Event("open-quick-add"))}
              className="group rounded-2xl bg-[#11141C] hover:bg-[#161A24] p-5 flex items-start gap-4 text-left cursor-pointer w-full transition-colors"
            >
              <span className="font-mono text-xs text-emerald-400 pt-0.5">02</span>
              <div className="flex-1 min-w-0 space-y-1">
                <h3 className="text-sm sm:text-base font-semibold text-white">
                  Log titles you&apos;ve already watched
                </h3>
                <p className="text-xs text-[#8A93A2] leading-relaxed">
                  Record watched dates, personal ratings, and notes to populate your screening diary and taste profile.
                </p>
              </div>
              <ArrowRight className="w-4 h-4 text-[#6E7787] group-hover:text-emerald-400 shrink-0 mt-0.5 transition-colors" />
            </button>

            <button
              type="button"
              onClick={() => navigateLibrary("import")}
              className="group rounded-2xl bg-[#11141C] hover:bg-[#161A24] p-5 flex items-start gap-4 text-left cursor-pointer w-full transition-colors"
            >
              <span className="font-mono text-xs text-emerald-400 pt-0.5">03</span>
              <div className="flex-1 min-w-0 space-y-1">
                <h3 className="text-sm sm:text-base font-semibold text-white">
                  Import a Letterboxd CSV export
                </h3>
                <p className="text-xs text-[#8A93A2] leading-relaxed">
                  Bring over your watched diary, watchlist, ratings, and custom lists with safe batch undo.
                </p>
              </div>
              <ArrowRight className="w-4 h-4 text-[#6E7787] group-hover:text-emerald-400 shrink-0 mt-0.5 transition-colors" />
            </button>
          </div>
        </section>
      );
    }

    const copy =
      kind === "watched"
        ? "Mark any film or series as Watched on its page or quick controls to build your screening history."
        : kind === "watching"
          ? "Set any saved film or TV series status to Watching to track what you're currently watching."
          : kind === "all"
            ? "Save titles from Discover, add manually, or import your Letterboxd history."
            : "Queue movies or TV series to watch next from Discover or Quick Add.";

    return (
      <div className="py-12 px-4 rounded-2xl bg-[#11141C] text-center space-y-4">
        <span className="w-12 h-12 rounded-2xl bg-emerald-500/15 text-emerald-300 grid place-items-center mx-auto">
          <Bookmark className="w-6 h-6 stroke-[1.75]" />
        </span>
        <div className="space-y-1.5 max-w-md mx-auto">
          <h3 className="font-heading text-lg sm:text-xl font-bold text-white">
            Your Cinema Archive Starts Here
          </h3>
          <p className="text-xs sm:text-sm text-[#8A93A2] leading-relaxed">{copy}</p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
          <Link
            href="/discover"
            className="h-9 px-5 rounded-full bg-white text-[#090B10] text-xs font-bold inline-flex items-center gap-1.5 hover:bg-neutral-200 transition-colors"
          >
            <Compass className="w-4 h-4" />
            <span>Explore Discover</span>
          </Link>
          <button
            type="button"
            onClick={() => window.dispatchEvent(new Event("open-quick-add"))}
            className="h-9 px-5 rounded-full bg-[#161A24] hover:bg-[#1E2432] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add Title</span>
          </button>
        </div>
      </div>
    );
  };

  const isViewingCollections = primaryPillar === "curated" && curatedSub === "collections";

  return (
    <AppShell>
      <div
        className="relative min-h-[calc(100vh-4rem)] pb-14"
        style={{
          backgroundImage:
            "radial-gradient(ellipse 75% 45% at 50% -8%, rgba(0, 214, 100, 0.06), transparent 65%), radial-gradient(ellipse 55% 35% at 88% 12%, rgba(56, 189, 248, 0.035), transparent 60%)",
        }}
      >
        <div className="mx-auto max-w-[1340px] pt-5 sm:pt-7 space-y-7">
          {/* SECTION 1 — HEADER ROW */}
          <header className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <p className="text-[10.5px] font-semibold uppercase tracking-[0.2em] text-emerald-400/85">
                Personal Film &amp; Series Archive
              </p>
              <h1 className="mt-1 font-heading text-3xl sm:text-4xl font-extrabold tracking-tight text-white leading-none">
                My Library
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* Compact Media-Type Filter Pill */}
              <div
                role="group"
                aria-label="Filter by content type"
                data-testid="library-media-type-filter"
                className="inline-flex items-center rounded-full bg-[#11141C]/95 p-1 shadow-[0_8px_24px_-12px_rgba(0,0,0,0.85)]"
              >
                {(
                  [
                    { id: "all" as const, label: "Everything", count: library.movies.length },
                    { id: "movie" as const, label: "Movies", count: movieRecords.length },
                    { id: "tv" as const, label: "TV Series", count: tvRecords.length },
                  ]
                ).map((f) => {
                  const active = mediaTypeFilter === f.id;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      aria-pressed={active}
                      data-testid={`library-type-${f.id}`}
                      onClick={() => setMediaTypeFilter(f.id)}
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11.5px] font-semibold transition-colors cursor-pointer",
                        active
                          ? "bg-white text-[#090B10]"
                          : "text-[#8A93A2] hover:text-white"
                      )}
                    >
                      <span>{f.label}</span>
                      <span
                        className={cn(
                          "text-[10px] font-medium tabular-nums",
                          active ? "text-[#090B10]/60" : "text-[#6E7787]"
                        )}
                      >
                        {f.count}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Compact Collections & Add Title Controls */}
              <div className="inline-flex items-center gap-1 rounded-full bg-[#11141C]/95 p-1 shadow-[0_8px_24px_-12px_rgba(0,0,0,0.85)]">
                <button
                  type="button"
                  onClick={() => navigateLibrary("curated", undefined, undefined, "collections")}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11.5px] font-semibold transition-colors cursor-pointer",
                    isViewingCollections
                      ? "bg-emerald-500/20 text-emerald-200"
                      : "text-[#9CA5B5] hover:text-white hover:bg-white/[0.05]"
                  )}
                >
                  <span>Collections</span>
                  <span className="text-[10px] font-semibold text-emerald-400 tabular-nums">
                    {library.collections.length}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => window.dispatchEvent(new Event("open-quick-add"))}
                  className="rounded-full bg-white px-3 py-1 text-[11.5px] font-bold text-[#090B10] hover:bg-neutral-200 transition-colors cursor-pointer"
                >
                  Add Title
                </button>
              </div>
            </div>
          </header>

          {library.syncError && (
            <div
              role="alert"
              className="rounded-xl bg-rose-500/10 px-4 py-3 flex items-center gap-2 text-xs text-rose-300"
            >
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{library.syncError}</span>
            </div>
          )}

          {/* CENTERED PRIMARY NAVIGATION DOCK + CONTEXTUAL SECONDARY PILLS */}
          <div className="flex flex-col items-center">
            <div
              role="tablist"
              aria-label="Library Primary Sections"
              className="inline-flex max-w-full items-center gap-1 overflow-x-auto no-scrollbar rounded-full bg-[#11141C]/95 p-1.5 shadow-[0_12px_32px_-16px_rgba(0,0,0,0.9)]"
            >
              <button
                role="tab"
                aria-selected={primaryPillar === "overview"}
                data-testid="library-tab-overview"
                type="button"
                onClick={() => navigateLibrary("overview")}
                className={cn(
                  "shrink-0 rounded-full px-4 sm:px-5 py-2 text-xs sm:text-[13px] font-semibold transition-colors cursor-pointer",
                  primaryPillar === "overview"
                    ? "bg-white text-[#090B10]"
                    : "text-[#8A93A2] hover:text-white"
                )}
              >
                Overview
              </button>

              <button
                role="tab"
                aria-selected={primaryPillar === "library"}
                data-testid="library-tab-library"
                type="button"
                onClick={() => navigateLibrary("library")}
                className={cn(
                  "shrink-0 inline-flex items-center gap-1.5 rounded-full px-4 sm:px-5 py-2 text-xs sm:text-[13px] font-semibold transition-colors cursor-pointer",
                  primaryPillar === "library"
                    ? "bg-white text-[#090B10]"
                    : "text-[#8A93A2] hover:text-white"
                )}
              >
                <span>Library</span>
                <span
                  className={cn(
                    "text-[11px] font-medium tabular-nums",
                    primaryPillar === "library" ? "text-[#090B10]/65" : "text-[#6E7787]"
                  )}
                >
                  {library.movies.length}
                </span>
                <ChevronDown
                  className={cn(
                    "h-3.5 w-3.5 transition-transform duration-200",
                    primaryPillar === "library" && "rotate-180"
                  )}
                />
              </button>

              <button
                role="tab"
                aria-selected={primaryPillar === "tv"}
                data-testid="library-tab-tv"
                type="button"
                onClick={() => navigateLibrary("tv")}
                className={cn(
                  "shrink-0 inline-flex items-center gap-1.5 rounded-full px-4 sm:px-5 py-2 text-xs sm:text-[13px] font-semibold transition-colors cursor-pointer",
                  primaryPillar === "tv"
                    ? "bg-white text-[#090B10]"
                    : "text-[#8A93A2] hover:text-white"
                )}
              >
                <Tv className="h-3.5 w-3.5" />
                <span>TV Series</span>
                <span
                  className={cn(
                    "text-[11px] font-medium tabular-nums",
                    primaryPillar === "tv" ? "text-[#090B10]/65" : "text-[#6E7787]"
                  )}
                >
                  {tvRecords.length}
                </span>
                <ChevronDown
                  className={cn(
                    "h-3.5 w-3.5 transition-transform duration-200",
                    primaryPillar === "tv" && "rotate-180"
                  )}
                />
              </button>

              <button
                role="tab"
                aria-selected={primaryPillar === "curated"}
                data-testid="library-tab-curated"
                type="button"
                onClick={() => navigateLibrary("curated")}
                className={cn(
                  "shrink-0 inline-flex items-center gap-1.5 rounded-full px-4 sm:px-5 py-2 text-xs sm:text-[13px] font-semibold transition-colors cursor-pointer",
                  primaryPillar === "curated"
                    ? "bg-white text-[#090B10]"
                    : "text-[#8A93A2] hover:text-white"
                )}
              >
                <span>Curated</span>
                <ChevronDown
                  className={cn(
                    "h-3.5 w-3.5 transition-transform duration-200",
                    primaryPillar === "curated" && "rotate-180"
                  )}
                />
              </button>

              <button
                role="tab"
                aria-selected={primaryPillar === "import"}
                data-testid="library-tab-import"
                type="button"
                onClick={() => navigateLibrary("import")}
                className={cn(
                  "shrink-0 rounded-full px-4 sm:px-5 py-2 text-xs sm:text-[13px] font-semibold transition-colors cursor-pointer",
                  primaryPillar === "import"
                    ? "bg-white text-[#090B10]"
                    : "text-[#8A93A2] hover:text-white"
                )}
              >
                Import &amp; Export
              </button>
            </div>

            {primaryPillar === "library" && (
              <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                {(
                  [
                    { id: "watching" as const, label: "Watching", count: watchingItems.length },
                    { id: "watchlist" as const, label: "Watchlist", count: watchlistMovies.length },
                    { id: "watched" as const, label: "Watched", count: watchedMovies.length },
                    { id: "all" as const, label: "All Titles", count: library.movies.length },
                  ]
                ).map((sub) => (
                  <button
                    key={sub.id}
                    type="button"
                    data-testid={`library-sub-${sub.id}`}
                    onClick={() => navigateLibrary("library", sub.id)}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold transition-colors cursor-pointer",
                      librarySub === sub.id
                        ? "bg-[#1C212D] text-white"
                        : "bg-[#11141C] text-[#8A93A2] hover:text-white"
                    )}
                  >
                    <span>{sub.label}</span>
                    <span className="text-[10.5px] text-[#6E7787] tabular-nums">{sub.count}</span>
                  </button>
                ))}
              </div>
            )}

            {primaryPillar === "tv" && (
              <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                {(
                  [
                    { id: "watching" as const, label: "Watching", count: tvWatchingCount },
                    { id: "watchlist" as const, label: "Plan to Watch", count: tvWatchlistCount },
                    { id: "completed" as const, label: "Completed", count: tvCompletedCount },
                    { id: "all" as const, label: "All Series", count: tvRecords.length },
                  ]
                ).map((sub) => (
                  <button
                    key={sub.id}
                    type="button"
                    data-testid={`library-tv-sub-${sub.id}`}
                    onClick={() => setTvSub(sub.id)}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold transition-colors cursor-pointer",
                      tvSub === sub.id
                        ? "bg-[#1C212D] text-white"
                        : "bg-[#11141C] text-[#8A93A2] hover:text-white"
                    )}
                  >
                    <span>{sub.label}</span>
                    <span className="text-[10.5px] text-[#6E7787] tabular-nums">{sub.count}</span>
                  </button>
                ))}
              </div>
            )}

            {primaryPillar === "curated" && (
              <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                {(
                  [
                    { id: "favorites" as const, label: "Favorites", count: favoriteMovies.length },
                    { id: "collections" as const, label: "Collections", count: library.collections.length },
                    { id: "diary" as const, label: "Viewing Diary", count: watchedMovies.length },
                  ]
                ).map((sub) => (
                  <button
                    key={sub.id}
                    type="button"
                    data-testid={`library-curated-sub-${sub.id}`}
                    onClick={() => navigateLibrary("curated", undefined, undefined, sub.id)}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold transition-colors cursor-pointer",
                      curatedSub === sub.id
                        ? "bg-[#1C212D] text-white"
                        : "bg-[#11141C] text-[#8A93A2] hover:text-white"
                    )}
                  >
                    <span>{sub.label}</span>
                    <span className="text-[10.5px] text-[#6E7787] tabular-nums">{sub.count}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* ACTIVE VIEW CONTENT */}
          {primaryPillar === "overview" && (
            library.movies.length === 0 && library.collections.length === 0 ? (
              renderEmptyArchive("overview", false)
            ) : (
              <LibraryOverview
                allMovies={library.movies}
                activities={library.activities}
                mediaFilter={mediaTypeFilter}
                vibeBadge={vibeBadge}
                onChangeMediaFilter={setMediaTypeFilter}
                onOpenDetail={handleOpenMovieDetail}
                onToggleWatched={handleToggleWatched}
                onToggleFavorite={(m) => library.toggleFavorite(m)}
                onAddToCollection={(m) => setMovieForAddDialog(m)}
                onRemove={(id, mt) => void library.removeFromWatchlist(id, mt)}
                onUpdateStatus={handleUpdateStatus}
                onJump={(pillar, sub) => {
                  if (pillar === "library") {
                    navigateLibrary("library", (sub as LibrarySubTab) || "watching");
                  } else if (pillar === "tv") {
                    navigateLibrary("tv", undefined, (sub as TvHubSub) || "all");
                  } else if (pillar === "curated") {
                    navigateLibrary("curated", undefined, undefined, (sub as CuratedSubTab) || "favorites");
                  } else {
                    navigateLibrary(pillar);
                  }
                }}
              />
            )
          )}

          {primaryPillar === "library" && librarySub === "watching" && (
            <section className="space-y-5">
              {watchingItems.length > 0 &&
                renderCommandToolbar(processedWatching.length, {
                  hideTrayStatusFilter: true,
                })}
              {processedWatching.length === 0
                ? renderEmptyArchive("watching", watchingItems.length > 0 && (hasActiveFilters || mediaTypeFilter !== "all"))
                : renderCollectionView(processedWatching)}
            </section>
          )}

          {primaryPillar === "library" && librarySub === "watchlist" && (
            <section className="space-y-5">
              {watchlistMovies.length > 0 &&
                renderCommandToolbar(processedWatchlistMovies.length, {
                  hideTrayStatusFilter: true,
                })}
              {processedWatchlistMovies.length === 0
                ? renderEmptyArchive("watchlist", watchlistMovies.length > 0 && (hasActiveFilters || mediaTypeFilter !== "all"))
                : renderCollectionView(processedWatchlistMovies)}
            </section>
          )}

          {primaryPillar === "library" && librarySub === "watched" && (
            <section className="space-y-5">
              {watchedMovies.length > 0 && (
                <div className="rounded-2xl bg-[#11141C] px-5 py-3.5 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs sm:text-sm tabular-nums">
                  <div>
                    <span className="font-semibold text-white">{watchedSummaryStats.count}</span>{" "}
                    <span className="text-[#8A93A2]">
                      {watchedSummaryStats.count === 1 ? "Title Completed" : "Titles Completed"}
                    </span>
                  </div>
                  {watchedSummaryStats.watchTimeLabel && (
                    <div>
                      <span className="font-semibold text-emerald-400">
                        {watchedSummaryStats.watchTimeLabel}
                      </span>{" "}
                      <span className="text-[#8A93A2]">Total Runtime</span>
                    </div>
                  )}
                  {watchedSummaryStats.avgRating !== null && (
                    <div>
                      <span className="font-semibold text-white">
                        {watchedSummaryStats.avgRating}/10
                      </span>{" "}
                      <span className="text-[#8A93A2]">Average Rating</span>
                    </div>
                  )}
                </div>
              )}

              {watchedMovies.length > 0 &&
                renderCommandToolbar(processedWatchedMovies.length, {
                  hideTrayStatusFilter: true,
                  watchedSortMode: true,
                })}

              {processedWatchedMovies.length === 0
                ? renderEmptyArchive("watched", watchedMovies.length > 0 && (hasActiveFilters || mediaTypeFilter !== "all"))
                : renderCollectionView(processedWatchedMovies)}
            </section>
          )}

          {primaryPillar === "library" && librarySub === "all" && (
            <section className="space-y-5">
              {library.movies.length > 0 &&
                renderCommandToolbar(processedAllMovies.length, {
                  allowStatusFilter: true,
                })}
              {processedAllMovies.length === 0
                ? renderEmptyArchive("all", library.movies.length > 0 && (hasActiveFilters || mediaTypeFilter !== "all"))
                : renderCollectionView(processedAllMovies)}
            </section>
          )}

          {primaryPillar === "tv" && (
            <LibraryTvHub
              sub={tvSub}
              allMovies={library.movies}
              onOpenDetail={handleOpenMovieDetail}
              onToggleWatched={handleToggleWatched}
              onToggleFavorite={(m) => library.toggleFavorite(m)}
              onAddToCollection={(m) => setMovieForAddDialog(m)}
              onRemove={(id, mt) => void library.removeFromWatchlist(id, mt)}
              onUpdateStatus={handleUpdateStatus}
            />
          )}

          {primaryPillar === "curated" && curatedSub === "favorites" && (
            <FavoritesSection
              favoriteMovies={scopedFavorites}
              externalSearch={searchTerm}
              onToggleFavorite={(m) => library.toggleFavorite(m)}
              onOpenDetail={handleOpenMovieDetail}
              onOpenAddToCollection={(m) => setMovieForAddDialog(m)}
            />
          )}

          {primaryPillar === "curated" && curatedSub === "collections" && (
            <CollectionsSection
              collections={library.collections}
              allMovies={library.movies}
              externalSearch={searchTerm}
              onOpenCreate={() => {
                setEditingCollection(null);
                setIsCreateOpen(true);
              }}
              onOpenEdit={(c) => {
                setEditingCollection(c);
                setIsCreateOpen(true);
              }}
              onDeleteCollection={(id) => library.deleteCollection(id)}
              onSelectCollection={(c) => setDetailCollection(c)}
            />
          )}

          {primaryPillar === "curated" && curatedSub === "diary" && (
            <TimelineSection
              movies={scopedTimelineMovies}
              activities={library.activities}
              collections={library.collections}
              showInsights={false}
              onOpenDetail={handleOpenMovieDetail}
              onNavigateToImport={() => navigateLibrary("import")}
            />
          )}

          {primaryPillar === "import" && (
            <div className="space-y-6">
              <LibraryExportBar
                movies={library.movies}
                collections={library.collections}
                activities={library.activities}
              />
              <ImportSection
                existingMovies={library.movies}
                onBatchImport={(movies, acts, batchMeta) =>
                  library.batchImportMovies(movies, acts, batchMeta)
                }
                onCreateCollection={(title, color, desc, initial) =>
                  library.createCollection(title, color, desc, initial)
                }
              />
            </div>
          )}

          {/* Collection Modals */}
          <CreateCollectionDialog
            isOpen={isCreateOpen}
            editCollection={editingCollection}
            availableMovies={library.movies}
            onClose={() => {
              setIsCreateOpen(false);
              setEditingCollection(null);
            }}
            onSave={handleSaveCollection}
          />

          <AddToCollectionDialog
            isOpen={Boolean(movieForAddDialog)}
            movie={movieForAddDialog}
            collections={library.collections}
            onClose={() => setMovieForAddDialog(null)}
            onCreateCollection={(title, color, desc, initial) =>
              library.createCollection(title, color, desc, initial)
            }
            onToggleInCollection={handleToggleInCollection}
          />

          <CollectionDetailSheet
            collection={activeDetailCollection}
            allLibraryMovies={library.movies}
            onClose={() => setDetailCollection(null)}
            onSelectMovieForDetail={handleOpenMovieDetail}
            onRemoveMovie={(colId, mId) => library.removeMovieFromCollection(colId, mId)}
            onAddMovie={(colId, movie) => library.addMovieToCollection(colId, movie)}
            onEdit={(c) => {
              setDetailCollection(null);
              setEditingCollection(c);
              setIsCreateOpen(true);
            }}
            onDelete={(colId) => {
              library.deleteCollection(colId);
              setDetailCollection(null);
            }}
          />
        </div>
      </div>
    </AppShell>
  );
}

export default function LibraryPage() {
  return (
    <React.Suspense fallback={<div className="min-h-screen bg-[#090B10]" />}>
      <LibraryContent />
    </React.Suspense>
  );
}
