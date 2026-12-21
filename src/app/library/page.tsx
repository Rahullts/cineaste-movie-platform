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
  Compass,
  Eye,
  Film,
  FolderHeart,
  FolderPlus,
  Heart,
  History,
  Layers,
  LayoutGrid,
  List,
  Plus,
  Shuffle,
  Sparkles,
  Star,
  Upload,
  X,
} from "lucide-react";
import {
  CinematicSearchEmblem,
  CinematicFilterPrismIcon,
} from "@/components/icons/cinematic-icons";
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
import { formatYear, formatRuntime, cn } from "@/lib/utils";
import type { Collection, Movie } from "@/types";

export type LibraryTabKey =
  | "overview"
  | "watchlist"
  | "watched"
  | "favorites"
  | "collections"
  | "timeline"
  | "all-films"
  | "import";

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

const LIBRARY_TABS: {
  key: LibraryTabKey;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { key: "overview", label: "Overview", icon: Sparkles },
  { key: "watchlist", label: "Watchlist", icon: Bookmark },
  { key: "watched", label: "Watched", icon: Eye },
  { key: "favorites", label: "Favorites", icon: Heart },
  { key: "collections", label: "Collections", icon: FolderHeart },
  { key: "timeline", label: "Movie Diary", icon: History },
  { key: "all-films", label: "All Films", icon: Layers },
  { key: "import", label: "Import", icon: Upload },
];

function normalizeTabParam(raw: string | null): LibraryTabKey {
  if (!raw || raw === "overview") return "overview";
  if (raw === "activity" || raw === "diary") return "timeline";
  if (
    raw === "watchlist" ||
    raw === "watched" ||
    raw === "favorites" ||
    raw === "collections" ||
    raw === "timeline" ||
    raw === "all-films" ||
    raw === "import"
  ) {
    return raw;
  }
  return "overview";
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

function DirectLibraryImg({
  path,
  size,
  alt,
  loading = "eager",
  className,
  fallback,
}: {
  path?: string | null;
  size: "w185" | "w342" | "w780" | "w1280";
  alt: string;
  loading?: "eager" | "lazy";
  className?: string;
  fallback?: React.ReactNode;
}) {
  const isAbs = Boolean(path && path.startsWith("http"));
  const directSrc = path ? (isAbs ? path : `https://image.tmdb.org/t/p/${size}${path}`) : null;
  const proxySrc =
    path && !isAbs ? `/api/image?path=${encodeURIComponent(path)}&w=${size.replace(/^w/, "")}` : null;
  const [src, setSrc] = React.useState<string | null>(directSrc);
  const [triedProxy, setTriedProxy] = React.useState(false);

  React.useEffect(() => {
    setSrc(directSrc);
    setTriedProxy(false);
  }, [directSrc]);

  if (!src) return <>{fallback ?? null}</>;

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      loading={loading}
      decoding="async"
      onError={() => {
        if (!triedProxy && proxySrc) {
          setTriedProxy(true);
          setSrc(proxySrc);
        } else {
          setSrc(null);
        }
      }}
      className={className}
    />
  );
}

function LibraryContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const library = useLibrary();

  const tabParam = searchParams.get("tab");
  const [activeTab, setActiveTab] = React.useState<LibraryTabKey>(() =>
    normalizeTabParam(tabParam)
  );

  React.useEffect(() => {
    setActiveTab(normalizeTabParam(tabParam));
  }, [tabParam]);

  const handleTabChange = React.useCallback((tab: LibraryTabKey) => {
    setActiveTab(tab);
    const url = new URL(window.location.href);
    if (tab === "overview") {
      url.searchParams.delete("tab");
    } else {
      url.searchParams.set("tab", tab === "timeline" ? "activity" : tab);
    }
    window.history.replaceState({}, "", url.toString());
  }, []);

  // Shared Archive Filter, Sort & View State
  const [viewMode, setViewMode] = React.useState<ViewMode>("grid");
  const [sortBy, setSortBy] = React.useState<SortOption>("recent");
  const [sortDirection, setSortDirection] = React.useState<SortDirection>("desc");
  const [statusFilter, setStatusFilter] = React.useState<string>("all");
  const [isFiltersOpen, setIsFiltersOpen] = React.useState<boolean>(false);
  const [searchTerm, setSearchTerm] = React.useState<string>("");
  const [filters, setFilters] = React.useState<FilterState>(INITIAL_FILTER_STATE);
  const [upNextCursor, setUpNextCursor] = React.useState<number>(0);

  // Default Watched tab sorting to Recently Watched cleanly
  React.useEffect(() => {
    if (activeTab === "watched" && sortBy === "recent") {
      setSortBy("recent_watched");
    } else if (activeTab !== "watched" && sortBy === "recent_watched") {
      setSortBy("recent");
    }
  }, [activeTab]);

  // Collections modals state
  const [isCreateOpen, setIsCreateOpen] = React.useState(false);
  const [editingCollection, setEditingCollection] = React.useState<Collection | null>(null);
  const [detailCollection, setDetailCollection] = React.useState<Collection | null>(null);
  const [movieForAddDialog, setMovieForAddDialog] = React.useState<Movie | null>(null);

  // Non-destructive TMDB metadata hydration for legacy records lacking original_language/runtime/genres
  const hydratedIdsRef = React.useRef<Set<number>>(new Set());
  const inFlightHydrationRef = React.useRef<Set<number>>(new Set());
  const { enrichMoviesMetadata } = library;

  const hydrationQueueIds = React.useMemo(() => {
    if (!library.isLoaded || library.movies.length === 0) return [];
    const ids: number[] = [];
    for (const m of library.movies) {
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

  const stats = React.useMemo(
    () => computeLibraryStats(library.movies, library.collections),
    [library.movies, library.collections]
  );

  const totalWatchDurationLabel = React.useMemo(
    () => formatWatchDuration(stats.totalWatchMinutes),
    [stats.totalWatchMinutes]
  );

  const watchedSummaryStats = React.useMemo(() => {
    const rated = watchedMovies.filter(
      (m) => typeof m.rating === "number" && Number.isFinite(m.rating) && m.rating > 0
    );
    const avgRating =
      rated.length > 0
        ? Math.round(
            (rated.reduce((sum, m) => sum + Number(m.rating || 0), 0) / rated.length) *
              10
          ) / 10
        : null;
    const runtimeMinutes = watchedMovies.reduce(
      (sum, m) =>
        typeof m.runtime === "number" && Number.isFinite(m.runtime) && m.runtime > 0
          ? sum + m.runtime
          : sum,
      0
    );
    return {
      avgRating,
      watchTimeLabel: formatWatchDuration(runtimeMinutes > 0 ? runtimeMinutes : null),
    };
  }, [watchedMovies]);

  const activeTabSourceMovies = React.useMemo(() => {
    if (activeTab === "watchlist") return watchlistMovies;
    if (activeTab === "watched") return watchedMovies;
    if (activeTab === "favorites") return favoriteMovies;
    return library.movies;
  }, [activeTab, watchlistMovies, watchedMovies, favoriteMovies, library.movies]);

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
    [searchTerm, statusFilter, filters, sortBy, sortDirection]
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

  const overviewRecentWatched = React.useMemo(() => {
    return [...watchedMovies]
      .sort((a, b) => {
        const wa = new Date(a.watched_date || a.watched_at || a.updated_date || 0).getTime();
        const wb = new Date(b.watched_date || b.watched_at || b.updated_date || 0).getTime();
        return wb - wa;
      })
      .slice(0, 6);
  }, [watchedMovies]);

  const tasteDna = React.useMemo(() => {
    const genreCounts = new Map<string, number>();
    const langCounts = new Map<string, number>();
    let totalGenreHits = 0;
    let totalLangHits = 0;

    for (const m of library.movies) {
      for (const g of getMovieGenreNames(m)) {
        if (!g) continue;
        genreCounts.set(g, (genreCounts.get(g) || 0) + 1);
        totalGenreHits += 1;
      }
      const code = getMovieLanguageCode(m);
      const label = code ? getMovieLanguageLabel(code) : null;
      if (label) {
        langCounts.set(label, (langCounts.get(label) || 0) + 1);
        totalLangHits += 1;
      }
    }

    const topGenres = Array.from(genreCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4)
      .map(([name, count]) => ({
        name,
        count,
        pct: totalGenreHits > 0 ? Math.round((count / totalGenreHits) * 100) : 0,
      }));

    const topLanguages = Array.from(langCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([label, count]) => ({
        label,
        count,
        pct: totalLangHits > 0 ? Math.round((count / totalLangHits) * 100) : 0,
      }));

    const hasIndianFocus = library.movies.some((m) => {
      const code = getMovieLanguageCode(m);
      return Boolean(code && INDIAN_LANGUAGE_SET.has(code));
    });

    const vibeBadge =
      library.movies.length === 0
        ? "Act I · Ready to Roll"
        : stats.watchedCount >= 5
          ? "Certified Cinephile"
          : topGenres[0]?.name === "Science Fiction"
            ? "Cosmic Explorer"
            : hasIndianFocus && topLanguages[0]?.label !== "English"
              ? "Regional Curator"
              : favoriteMovies.length >= 2
                ? "Taste Maker"
                : "Curator in Motion";

    return { topGenres, topLanguages, vibeBadge };
  }, [library.movies, stats.watchedCount, favoriteMovies.length]);

  const handleOpenMovieDetail = React.useCallback(
    (movie: Movie) => {
      const mId = movie.tmdb_id || movie.id;
      if (mId) router.push(`/movie/${mId}`);
    },
    [router]
  );

  const handleToggleWatched = React.useCallback(
    (movie: Movie) => {
      const mId = movie.tmdb_id || movie.id;
      if (!mId) return;
      if (movie.status === "watched") {
        library.updateStatus(mId, "want");
      } else {
        library.markWatched(movie);
      }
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

  const getTabCount = (key: LibraryTabKey): number | null => {
    if (key === "watchlist") return watchlistMovies.length;
    if (key === "watched") return watchedMovies.length;
    if (key === "favorites") return favoriteMovies.length;
    if (key === "collections") return library.collections.length;
    if (key === "all-films") return library.movies.length;
    return null;
  };

  const resolveCollectionThumbnails = (col: Collection) => {
    const colIds = new Set(col.movie_ids || []);
    const fromLibrary = library.movies.filter((m) => colIds.has(m.tmdb_id || m.id));
    const fallback = col.movies || [];
    const merged = fromLibrary.length >= fallback.length ? fromLibrary : fallback;
    return merged.slice(0, 4);
  };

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
          {/* Left: Quick Status / Genre / Language selectors */}
          <div className="flex flex-wrap items-center gap-2 min-w-0">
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
                className="min-h-[44px] min-w-[44px] md:min-h-0 md:min-w-0 md:h-9 md:w-9 rounded-full bg-elevated border-0 hover:bg-accent text-muted-foreground hover:text-primary grid place-items-center transition-colors cursor-pointer"
              >
                <ArrowUpDown className="w-3.5 h-3.5" />
              </button>
            </div>

            <button
              type="button"
              aria-expanded={isFiltersOpen}
              onClick={() => setIsFiltersOpen((prev) => !prev)}
              className={cn(
                "min-h-[44px] md:min-h-0 md:h-9 px-3.5 rounded-full border-0 text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer",
                isFiltersOpen || hasAdvancedTrayFilters
                  ? "bg-primary text-primary-foreground font-semibold shadow-sm"
                  : "bg-elevated text-muted-foreground hover:text-foreground hover:bg-accent"
              )}
            >
              <CinematicFilterPrismIcon size={14} />
              <span>Filters</span>
            </button>

            <div
              role="group"
              aria-label="Archive View Mode"
              className="flex items-center rounded-full bg-elevated border-0 p-1 gap-0.5"
            >
              <button
                type="button"
                onClick={() => setViewMode("grid")}
                title="Poster Grid"
                aria-label="Poster Grid View"
                aria-pressed={viewMode === "grid"}
                className="min-w-[44px] min-h-[44px] md:min-w-0 md:min-h-0 md:w-8 md:h-8 rounded-full grid place-items-center transition cursor-pointer group/vgrid"
              >
                <span
                  className={cn(
                    "w-8 h-8 md:w-7 md:h-7 rounded-full grid place-items-center transition-colors",
                    viewMode === "grid"
                      ? "bg-primary text-primary-foreground shadow-sm"
                      : "text-muted-foreground group-hover/vgrid:text-foreground"
                  )}
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                </span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode("list")}
                title="List View"
                aria-label="List View"
                aria-pressed={viewMode === "list"}
                className="min-w-[44px] min-h-[44px] md:min-w-0 md:min-h-0 md:w-8 md:h-8 rounded-full grid place-items-center transition cursor-pointer group/vlist"
              >
                <span
                  className={cn(
                    "w-8 h-8 md:w-7 md:h-7 rounded-full grid place-items-center transition-colors",
                    viewMode === "list"
                      ? "bg-primary text-primary-foreground shadow-sm"
                      : "text-muted-foreground group-hover/vlist:text-foreground"
                  )}
                >
                  <List className="w-3.5 h-3.5" />
                </span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode("compact")}
                title="Compact Index"
                aria-label="Compact Index View"
                aria-pressed={viewMode === "compact"}
                className="min-w-[44px] min-h-[44px] md:min-w-0 md:min-h-0 md:w-8 md:h-8 rounded-full grid place-items-center transition cursor-pointer group/vcmp"
              >
                <span
                  className={cn(
                    "w-8 h-8 md:w-7 md:h-7 rounded-full grid place-items-center transition-colors",
                    viewMode === "compact"
                      ? "bg-primary text-primary-foreground shadow-sm"
                      : "text-muted-foreground group-hover/vcmp:text-foreground"
                  )}
                >
                  <AlignJustify className="w-3.5 h-3.5" />
                </span>
              </button>
            </div>
          </div>
        </div>

        {/* Authentic Regional Indian Cinema Quick Pills (shown only when real regional titles exist) */}
        {hasIndianCinema && (
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="text-[11px] uppercase tracking-[0.12em] text-muted-foreground font-medium mr-1">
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
                "px-2.5 py-1 rounded-full transition cursor-pointer",
                filters.language === "indian"
                  ? "bg-primary text-primary-foreground font-semibold"
                  : "bg-secondary/70 text-muted-foreground hover:text-foreground"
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
                    "px-2.5 py-1 rounded-full transition cursor-pointer",
                    filters.language === l.code
                      ? "bg-primary text-primary-foreground font-semibold"
                      : "bg-secondary/70 text-muted-foreground hover:text-foreground"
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
      {items.map((movie, idx) => {
        const mId = movie.tmdb_id || movie.id;
        return (
          <MoviePosterCard
            key={mId}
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
            onRemove={(id) => library.removeFromWatchlist(id)}
          />
        );
      })}
    </div>
  );

  const renderCollectionView = (items: Movie[]) => {
    if (viewMode === "list") {
      return (
        <WatchlistListView
          items={items}
          onOpenDetail={handleOpenMovieDetail}
          onToggleWatched={handleToggleWatched}
          onToggleFavorite={(m) => library.toggleFavorite(m)}
          onAddToCollection={(m) => setMovieForAddDialog(m)}
          onRemove={(id) => library.removeFromWatchlist(id)}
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
          onRemove={(id) => library.removeFromWatchlist(id)}
        />
      );
    }
    return renderPosterGrid(items);
  };

  const renderEmptyArchive = (
    kind: "overview" | "watchlist" | "watched" | "all",
    isFiltered: boolean
  ) => {
    if (isFiltered) {
      return (
        <div className="py-10 px-4 text-center space-y-3">
          <Film className="w-8 h-8 text-muted-foreground mx-auto stroke-[1.5]" />
          <div className="space-y-1">
            <h3 className="font-heading text-base font-semibold text-foreground">
              No films match these filters
            </h3>
            <p className="text-xs sm:text-sm text-muted-foreground max-w-md mx-auto">
              Reset active search terms or filters to inspect the rest of your archive.
            </p>
          </div>
          <button
            type="button"
            onClick={handleResetFilters}
            className="h-9 px-5 rounded-full bg-primary text-primary-foreground text-xs font-semibold cursor-pointer shadow-sm"
          >
            Reset Filters
          </button>
        </div>
      );
    }

    const copy =
      kind === "watched"
        ? "Mark any film as Watched on its page or quick controls to build your screening history."
        : kind === "all" || kind === "overview"
          ? "Save titles from Discover, add films manually, or import your Letterboxd history to bring your private cinema to life."
          : "Queue films to screen next from Discover or Quick Add, and track every impression.";

    if (kind === "overview") {
      return (
        <section
          aria-label="Start Your Library"
          className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-0 py-8 sm:py-12 border-b border-border"
        >
          <div className="lg:col-span-6 lg:pr-12 space-y-5 flex flex-col justify-center">
            <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-muted-foreground">
              Personal Film Archive
            </p>
            <h2 className="font-heading text-3xl sm:text-4xl font-bold tracking-[-0.03em] text-foreground leading-[1.1]">
              Build your permanent film shelf.
            </h2>
            <p className="text-sm text-muted-foreground leading-relaxed max-w-md">
              {copy}
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                href="/discover"
                className="h-10 px-5 rounded-md bg-primary text-primary-foreground text-xs sm:text-sm font-semibold inline-flex items-center gap-2 hover:brightness-105 transition-all"
              >
                <span>Browse Discover</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <button
                type="button"
                onClick={() => window.dispatchEvent(new Event("open-quick-add"))}
                className="h-10 px-5 rounded-md border border-border hover:border-foreground/40 text-foreground text-xs sm:text-sm font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Add First Film</span>
              </button>
            </div>
          </div>

          <div className="lg:col-span-6 lg:border-l lg:border-border lg:pl-12 divide-y divide-border flex flex-col justify-center">
            <Link
              href="/discover"
              className="group flex items-start gap-5 py-5 hover:opacity-100 transition-opacity"
            >
              <span className="font-mono text-xs text-muted-foreground tabular-nums pt-0.5">01</span>
              <div className="flex-1 min-w-0 space-y-1">
                <h3 className="text-sm sm:text-base font-semibold text-foreground group-hover:text-primary transition-colors">
                  Discover global &amp; regional films
                </h3>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Explore trending rankings, critically acclaimed lists, hidden gems, and Indian cinema across eight languages.
                </p>
              </div>
              <ArrowRight className="w-4 h-4 text-muted-foreground group-hover:text-primary shrink-0 mt-0.5 transition-colors" />
            </Link>

            <button
              type="button"
              onClick={() => window.dispatchEvent(new Event("open-quick-add"))}
              className="group flex items-start gap-5 py-5 text-left cursor-pointer w-full"
            >
              <span className="font-mono text-xs text-muted-foreground tabular-nums pt-0.5">02</span>
              <div className="flex-1 min-w-0 space-y-1">
                <h3 className="text-sm sm:text-base font-semibold text-foreground group-hover:text-primary transition-colors">
                  Log films you have already watched
                </h3>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Record dates, personal scores, and brief screening notes to populate your watch history and genre breakdown.
                </p>
              </div>
              <ArrowRight className="w-4 h-4 text-muted-foreground group-hover:text-primary shrink-0 mt-0.5 transition-colors" />
            </button>

            <button
              type="button"
              onClick={() => handleTabChange("import")}
              className="group flex items-start gap-5 py-5 text-left cursor-pointer w-full"
            >
              <span className="font-mono text-xs text-muted-foreground tabular-nums pt-0.5">03</span>
              <div className="flex-1 min-w-0 space-y-1">
                <h3 className="text-sm sm:text-base font-semibold text-foreground group-hover:text-primary transition-colors">
                  Import a Letterboxd CSV export
                </h3>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Bring over your watched diary, watchlist, ratings, and reviews in a single import step.
                </p>
              </div>
              <ArrowRight className="w-4 h-4 text-muted-foreground group-hover:text-primary shrink-0 mt-0.5 transition-colors" />
            </button>
          </div>
        </section>
      );
    }

    return (
      <div className="py-12 px-4 rounded-3xl bg-card/85 glass-rim border border-border/60 dark:border-white/[0.06] text-center space-y-4">
        <span className="w-12 h-12 rounded-2xl bg-primary/15 text-primary ring-1 ring-primary/25 grid place-items-center mx-auto">
          <Bookmark className="w-6 h-6 stroke-[1.75]" />
        </span>
        <div className="space-y-1.5 max-w-md mx-auto">
          <h3 className="font-heading text-lg sm:text-xl font-semibold tracking-tight text-foreground">
            Your Cinema Archive Starts Here
          </h3>
          <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">{copy}</p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
          <Link
            href="/discover"
            className="h-9 px-5 rounded-full bg-primary text-primary-foreground text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 hover:brightness-110 transition shadow-sm"
          >
            <Compass className="w-4 h-4" />
            <span>Explore Discover</span>
          </Link>
          <button
            type="button"
            onClick={() => window.dispatchEvent(new Event("open-quick-add"))}
            className="h-9 px-5 rounded-full bg-elevated hover:bg-accent text-foreground text-xs sm:text-sm font-medium inline-flex items-center gap-1.5 transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Quick Add Film</span>
          </button>
        </div>
      </div>
    );
  };

  return (
    <AppShell>
      <div className="relative space-y-4 sm:space-y-5 pb-6 pt-0">
        {/* Editorial Cinema Vault Header with Ambient Backdrop + 5-Cell KPI Strip */}
        <header className="relative overflow-hidden rounded-2xl bg-card border border-border/80 dark:border-white/[0.08] pt-6 sm:pt-7 px-5 sm:px-7 pb-0 flex flex-col gap-6">
          {/* Subtle ambient film still behind header — posters/stills supply the only color */}
          {(() => {
            const heroBg =
              favoriteMovies[0]?.backdrop_path ||
              watchedMovies[0]?.backdrop_path ||
              watchlistMovies[0]?.backdrop_path ||
              null;
            if (!heroBg) return null;
            return (
              <div aria-hidden="true" className="pointer-events-none absolute inset-0">
                <DirectLibraryImg
                  path={heroBg}
                  size="w1280"
                  alt=""
                  loading="eager"
                  className="absolute inset-0 w-full h-full object-cover object-center opacity-[0.16] dark:opacity-[0.22] blur-[2px] scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-card via-card/85 to-card/55" />
                <div className="absolute inset-0 bg-gradient-to-r from-card/90 via-card/55 to-card/80" />
              </div>
            );
          })()}

          <div className="relative z-10 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-1.5 min-w-0">
              <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
                Personal Film Archive
              </p>
              <h1 className="font-heading text-3xl sm:text-4xl font-bold tracking-[-0.035em] text-foreground leading-none">
                My Library
              </h1>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => handleTabChange("import")}
                className="h-9 px-3.5 rounded-full bg-elevated/90 hover:bg-accent border border-border text-xs font-medium text-foreground inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Upload className="w-3.5 h-3.5 text-muted-foreground" />
                <span>Import CSV</span>
              </button>
              <button
                type="button"
                onClick={() => window.dispatchEvent(new Event("open-quick-add"))}
                className="h-9 px-4 rounded-full bg-primary text-primary-foreground text-xs font-semibold inline-flex items-center gap-1.5 hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                <span>Add Film</span>
              </button>
            </div>
          </div>

          {/* 5-Cell Architectural KPI Strip */}
          {library.movies.length > 0 && (
            <div
              aria-label="Library Statistics"
              className="relative z-10 grid grid-cols-2 sm:grid-cols-5 border-t border-border/80 dark:border-white/[0.08] -mx-5 sm:-mx-7 divide-y sm:divide-y-0 sm:divide-x divide-border/80 dark:divide-white/[0.08]"
            >
              <button
                type="button"
                onClick={() => handleTabChange("watched")}
                className="px-5 py-3.5 text-left hover:bg-white/[0.03] transition-colors cursor-pointer"
              >
                <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">Watched</p>
                <p className="font-heading text-xl sm:text-2xl font-bold text-foreground tabular-nums leading-tight mt-0.5">
                  {stats.watchedCount}
                </p>
              </button>
              <button
                type="button"
                onClick={() => handleTabChange("watchlist")}
                className="px-5 py-3.5 text-left hover:bg-white/[0.03] transition-colors cursor-pointer"
              >
                <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">Watchlist</p>
                <p className="font-heading text-xl sm:text-2xl font-bold text-foreground tabular-nums leading-tight mt-0.5">
                  {stats.watchlistCount}
                </p>
              </button>
              <button
                type="button"
                onClick={() => handleTabChange("favorites")}
                className="px-5 py-3.5 text-left hover:bg-white/[0.03] transition-colors cursor-pointer"
              >
                <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">Favorites</p>
                <p className="font-heading text-xl sm:text-2xl font-bold text-foreground tabular-nums leading-tight mt-0.5">
                  {favoriteMovies.length}
                </p>
              </button>
              <div className="px-5 py-3.5 text-left">
                <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">Runtime</p>
                <p className="font-heading text-xl sm:text-2xl font-bold text-foreground tabular-nums leading-tight mt-0.5">
                  {totalWatchDurationLabel || "0m"}
                </p>
              </div>
              <div className="col-span-2 sm:col-span-1 px-5 py-3.5 text-left">
                <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">Avg Rating</p>
                <p className="font-heading text-xl sm:text-2xl font-bold text-foreground tabular-nums leading-tight mt-0.5">
                  {stats.averagePersonalRating !== null ? `${stats.averagePersonalRating}/10` : "—"}
                </p>
              </div>
            </div>
          )}

          {library.syncError && (
            <div
              role="alert"
              className="relative z-10 rounded-md bg-rose-500/10 border border-rose-500/25 px-3.5 py-2.5 flex items-center gap-2 text-xs text-rose-600 dark:text-rose-300"
            >
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{library.syncError}</span>
            </div>
          )}

          {/* Bottom-Bordered Monochrome Underline Navigation Tabs */}
          <nav
            aria-label="Library Sections"
            className="relative z-10 flex flex-nowrap items-center gap-5 sm:gap-6 overflow-x-auto no-scrollbar border-t border-border/80 dark:border-white/[0.08] -mx-5 sm:-mx-7 px-5 sm:px-7 pt-3"
          >
            {LIBRARY_TABS.map((tab) => {
              const isActive = activeTab === tab.key;
              const count = getTabCount(tab.key);
              return (
                <button
                  key={tab.key}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => handleTabChange(tab.key)}
                  data-testid={`library-tab-${tab.key}`}
                  className={cn(
                    "relative pb-3 pt-1 text-xs sm:text-[13px] whitespace-nowrap transition-colors cursor-pointer shrink-0 border-b-2 -mb-px inline-flex items-center gap-1.5",
                    isActive
                      ? "border-primary text-foreground font-semibold"
                      : "border-transparent text-muted-foreground hover:text-foreground font-medium"
                  )}
                >
                  <span>{tab.label}</span>
                  {count !== null && (
                    <span
                      className={cn(
                        "font-mono text-[10.5px] tabular-nums",
                        isActive ? "text-primary" : "text-muted-foreground/75"
                      )}
                    >
                      {count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </header>

        {/* OVERVIEW HUB (Decision-First OLED Cinema Layout) */}
        {activeTab === "overview" && (
          <div className="space-y-9">
            {/* Show compact command toolbar on Overview only when filtering/searching */}
            {hasActiveFilters &&
              library.movies.length > 0 &&
              renderCommandToolbar(processedAllMovies.length, {
                allowStatusFilter: true,
                hideTrayStatusFilter: false,
              })}

            {/* When user searches or filters from Overview, show matching films across archive immediately */}
            {hasActiveFilters ? (
              <section className="space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="font-heading text-lg font-semibold text-foreground">
                    Matching Archive Films ({processedAllMovies.length})
                  </h2>
                  <button
                    type="button"
                    onClick={handleResetFilters}
                    className="text-xs font-medium text-primary hover:underline cursor-pointer"
                  >
                    Reset Filters
                  </button>
                </div>
                {processedAllMovies.length === 0
                  ? renderEmptyArchive("overview", true)
                  : renderCollectionView(processedAllMovies)}
              </section>
            ) : library.movies.length === 0 && library.collections.length === 0 ? (
              renderEmptyArchive("overview", false)
            ) : (
              <>
                {/* 0. Balanced Editorial Split: Up Next Tonight (7) + Taste & Favorites Triptych (5) */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
                  <div className="lg:col-span-7 flex">
                    {processedWatchlistMovies.length > 0 ? (() => {
                      const pick = processedWatchlistMovies[upNextCursor % processedWatchlistMovies.length];
                      const pickArt = pick.backdrop_path || pick.poster_path;
                      const pickYear = formatYear(pick.release_date);
                      return (
                        <section
                          aria-label="Up Next Tonight"
                          className="relative w-full min-h-[290px] sm:min-h-[340px] rounded-2xl overflow-hidden bg-[#15181C] border border-border/80 dark:border-white/[0.08] flex items-end"
                        >
                          {pickArt && (
                            <DirectLibraryImg
                              path={pickArt}
                              size="w1280"
                              alt=""
                              loading="eager"
                              className="absolute inset-0 pointer-events-none w-full h-full object-cover object-[center_22%] opacity-80"
                              fallback={
                                pick.backdrop_path && pick.poster_path ? (
                                  <DirectLibraryImg
                                    path={pick.poster_path}
                                    size="w780"
                                    alt=""
                                    loading="eager"
                                    className="absolute inset-0 pointer-events-none w-full h-full object-cover object-[center_20%] opacity-50"
                                  />
                                ) : null
                              }
                            />
                          )}
                          <div className="absolute inset-0 bg-gradient-to-t from-[#0C0E11] via-[#0C0E11]/45 to-transparent" />
                          <div className="absolute inset-0 bg-gradient-to-r from-[#0C0E11]/88 via-[#0C0E11]/35 to-transparent" />

                          <div className="relative z-10 w-full p-5 sm:p-7 flex flex-col gap-2.5 max-w-xl">
                            <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-white/75">
                              Up Next Tonight
                            </span>
                            <h2 className="font-heading text-2xl sm:text-4xl font-bold text-white tracking-[-0.03em] leading-[1.06]">
                              {pick.title}
                            </h2>
                            <p className="text-xs text-white/75 tabular-nums">
                              {[
                                pickYear && pickYear !== "--" ? pickYear : null,
                                pick.runtime ? formatRuntime(pick.runtime) : null,
                                getMovieLanguageLabel(getMovieLanguageCode(pick)),
                              ]
                                .filter(Boolean)
                                .join(" · ")}
                            </p>
                            {pick.overview && (
                              <p className="text-xs text-white/70 line-clamp-2 max-w-md leading-relaxed">
                                {pick.overview}
                              </p>
                            )}
                            <div className="flex flex-wrap items-center gap-2 pt-2">
                              <button
                                type="button"
                                onClick={() => handleOpenMovieDetail(pick)}
                                className="h-9 px-4.5 rounded-full bg-white text-[#111316] hover:bg-white/90 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                              >
                                <span>Open Film</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleToggleWatched(pick)}
                                className="h-9 px-3.5 rounded-full bg-black/45 border border-white/20 hover:bg-white/15 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors backdrop-blur-md"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                <span>Mark Watched</span>
                              </button>
                              {processedWatchlistMovies.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() => setUpNextCursor((c) => (c + 1) % processedWatchlistMovies.length)}
                                  className="h-9 px-3 rounded-full text-white/80 hover:text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                                >
                                  <Shuffle className="w-3.5 h-3.5" />
                                  <span>Next pick</span>
                                </button>
                              )}
                            </div>
                          </div>
                        </section>
                      );
                    })() : (
                      <section
                        aria-label="Queue Empty"
                        className="w-full min-h-[260px] rounded-2xl border border-dashed border-border bg-card p-6 sm:p-8 flex flex-col justify-center gap-3"
                      >
                        <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
                          Up Next Tonight
                        </p>
                        <h2 className="font-heading text-2xl font-bold text-foreground tracking-[-0.02em]">
                          Your watchlist queue is empty.
                        </h2>
                        <p className="text-xs sm:text-sm text-muted-foreground max-w-sm leading-relaxed">
                          Queue films from Discover or add one by title to keep tonight&apos;s pick staged here.
                        </p>
                        <div className="pt-1">
                          <Link
                            href="/discover"
                            className="h-9 px-4 rounded-full bg-primary text-primary-foreground text-xs font-semibold inline-flex items-center gap-1.5 hover:opacity-90 transition-opacity"
                          >
                            <span>Browse Discover</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </Link>
                        </div>
                      </section>
                    )}
                  </div>

                  {/* Right: Taste Profile + Favorite Films Mini-Triptych Fan */}
                  <aside
                    aria-label="Your Taste DNA"
                    className="lg:col-span-5 rounded-2xl bg-card border border-border/80 dark:border-white/[0.08] p-5 sm:p-6 flex flex-col justify-between gap-5"
                  >
                    {/* Favorite Films Mini-Triptych */}
                    <div className="flex items-start justify-between gap-4">
                      <div className="space-y-1 min-w-0">
                        <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
                          Taste Profile
                        </p>
                        <h2 className="font-heading text-lg font-bold text-foreground leading-tight">
                          {tasteDna.vibeBadge}
                        </h2>
                        {favoriteMovies.length > 0 && (
                          <button
                            type="button"
                            onClick={() => handleTabChange("favorites")}
                            className="text-[11.5px] text-muted-foreground hover:text-foreground inline-flex items-center gap-1 cursor-pointer transition-colors pt-0.5"
                          >
                            <span>{favoriteMovies.length} favorite{favoriteMovies.length === 1 ? "" : "s"}</span>
                            <ArrowRight className="w-3 h-3" />
                          </button>
                        )}
                      </div>

                      {favoriteMovies.length > 0 && (
                        <button
                          type="button"
                          onClick={() => handleTabChange("favorites")}
                          aria-label="Open Favorites"
                          className="flex items-center -space-x-5 shrink-0 cursor-pointer group"
                        >
                          {favoriteMovies.slice(0, 3).map((fav, i) => (
                            <div
                              key={fav.tmdb_id || fav.id}
                              className={cn(
                                "w-11 h-16 rounded-md overflow-hidden bg-elevated border border-white/20 shadow-lg",
                                i === 0 ? "-rotate-3" : i === 2 ? "rotate-3" : "z-10 -translate-y-0.5"
                              )}
                            >
                              <DirectLibraryImg
                                path={fav.poster_path}
                                size="w185"
                                alt={fav.title}
                                loading="eager"
                                className="w-full h-full object-cover"
                              />
                            </div>
                          ))}
                        </button>
                      )}
                    </div>

                    {/* Monochrome Hairline Genre Bars */}
                    <div className="space-y-3 border-t border-border/70 pt-4">
                      {tasteDna.topGenres.length > 0 ? (
                        tasteDna.topGenres.map((g, idx) => (
                          <div key={g.name} className="space-y-1.5">
                            <div className="flex items-baseline justify-between text-xs">
                              <span className="font-medium text-foreground">{g.name}</span>
                              <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
                                {g.pct}%
                              </span>
                            </div>
                            <div className="h-[3px] w-full rounded-full bg-elevated overflow-hidden">
                              <div
                                className={cn("h-full rounded-full", idx === 0 ? "bg-foreground" : "bg-foreground/35")}
                                style={{ width: `${Math.max(g.pct, 6)}%` }}
                              />
                            </div>
                          </div>
                        ))
                      ) : (
                        <p className="text-xs text-muted-foreground leading-relaxed">
                          Genre distribution fills in automatically as you save films.
                        </p>
                      )}
                    </div>

                    {/* Language Chips */}
                    {tasteDna.topLanguages.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
                        {tasteDna.topLanguages.map((lang) => (
                          <span
                            key={lang.label}
                            className="px-2.5 py-1 rounded-full bg-elevated border border-border/70 text-[11px] text-foreground tabular-nums"
                          >
                            {lang.label}{" "}
                            <span className="text-muted-foreground font-mono">{lang.pct}%</span>
                          </span>
                        ))}
                      </div>
                    )}
                  </aside>
                </div>

                {/* 1. More in Watchlist (Excludes Up Next Tonight; adapts cleanly when only 1 film remains!) */}
                {(() => {
                  const featuredId =
                    processedWatchlistMovies.length > 0
                      ? Number(
                          processedWatchlistMovies[upNextCursor % processedWatchlistMovies.length]?.tmdb_id ||
                            processedWatchlistMovies[upNextCursor % processedWatchlistMovies.length]?.id
                        )
                      : null;
                  const remainingWatchlist = processedWatchlistMovies.filter(
                    (m) => Number(m.tmdb_id || m.id) !== featuredId
                  );
                  if (remainingWatchlist.length === 0) return null;
                  return (
                    <section aria-label="More in Watchlist" className="space-y-4">
                      <div className="flex items-end justify-between gap-3 border-b border-border pb-3">
                        <div>
                          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground mb-1">
                            Saved Queue
                          </p>
                          <h2 className="font-heading text-xl font-bold tracking-[-0.025em] text-foreground leading-none">
                            More in Watchlist
                          </h2>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleTabChange("watchlist")}
                          className="text-xs font-medium text-muted-foreground hover:text-foreground inline-flex items-center gap-1 cursor-pointer shrink-0 transition-colors"
                        >
                          <span>All {watchlistMovies.length} queued</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      {remainingWatchlist.length === 1 ? (() => {
                        const solo = remainingWatchlist[0];
                        const soloYear = formatYear(solo.release_date);
                        const soloGenres = getMovieGenreNames(solo).slice(0, 2);
                        return (
                          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                            <article
                              onClick={() => handleOpenMovieDetail(solo)}
                              className="lg:col-span-8 group relative rounded-2xl bg-card border border-border/80 dark:border-white/[0.08] overflow-hidden p-4 sm:p-5 flex flex-col sm:flex-row gap-5 cursor-pointer hover:border-foreground/25 transition-colors"
                            >
                              <div className="w-24 sm:w-28 aspect-[2/3] rounded-xl overflow-hidden bg-elevated shrink-0 border border-border/60">
                                <DirectLibraryImg
                                  path={solo.poster_path}
                                  size="w342"
                                  alt={solo.title}
                                  loading="eager"
                                  className="w-full h-full object-cover"
                                  fallback={
                                    <div className="w-full h-full grid place-items-center text-muted-foreground">
                                      <Film className="w-5 h-5 opacity-40" />
                                    </div>
                                  }
                                />
                              </div>
                              <div className="flex-1 min-w-0 flex flex-col justify-between gap-3">
                                <div className="space-y-1.5">
                                  <p className="font-mono text-[10.5px] tracking-[0.06em] text-muted-foreground tabular-nums">
                                    <span className="uppercase tracking-[0.16em]">Next in Line</span>
                                    {soloYear && soloYear !== "--" ? ` · ${soloYear}` : ""}
                                    {solo.runtime ? ` · ${formatRuntime(solo.runtime)}` : ""}
                                    {soloGenres.length > 0 ? ` · ${soloGenres.join(" / ")}` : ""}
                                  </p>
                                  <h3 className="font-heading text-xl sm:text-2xl font-bold text-foreground tracking-[-0.02em] leading-tight">
                                    {solo.title}
                                  </h3>
                                  {solo.overview && (
                                    <p className="text-xs sm:text-sm text-muted-foreground line-clamp-2 leading-relaxed">
                                      {solo.overview}
                                    </p>
                                  )}
                                </div>
                                <div className="flex flex-wrap items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleOpenMovieDetail(solo);
                                    }}
                                    className="h-8 px-4 rounded-full bg-primary text-primary-foreground text-xs font-semibold cursor-pointer hover:opacity-90 transition-opacity"
                                  >
                                    Open Film
                                  </button>
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleToggleWatched(solo);
                                    }}
                                    className="h-8 px-3.5 rounded-full bg-elevated hover:bg-accent text-foreground border border-border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                                  >
                                    <Eye className="w-3.5 h-3.5" />
                                    <span>Mark Watched</span>
                                  </button>
                                </div>
                              </div>
                            </article>

                            <Link
                              href="/discover"
                              className="lg:col-span-4 rounded-2xl border border-dashed border-border bg-card/60 hover:bg-card p-5 flex flex-col justify-between gap-4 transition-colors group"
                            >
                              <div className="space-y-1.5">
                                <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
                                  Expand Queue
                                </p>
                                <h3 className="font-heading text-lg font-bold text-foreground leading-tight">
                                  Find your next weekend double feature
                                </h3>
                                <p className="text-xs text-muted-foreground leading-relaxed">
                                  Browse curated spotlights, regional Indian cinema, and hidden gems in Discover.
                                </p>
                              </div>
                              <span className="text-xs font-semibold text-foreground inline-flex items-center gap-1.5 group-hover:translate-x-0.5 transition-transform">
                                <span>Explore Discover</span>
                                <ArrowRight className="w-3.5 h-3.5" />
                              </span>
                            </Link>
                          </div>
                        );
                      })() : (
                        renderCollectionView(remainingWatchlist)
                      )}
                    </section>
                  );
                })()}

                {/* 2. Recent Screenings — 35mm Editorial Filmstrip Cards */}
                {overviewRecentWatched.length > 0 && (
                  <section aria-label="Recent Screenings" className="space-y-4">
                    <div className="flex items-end justify-between gap-3 border-b border-border pb-3">
                      <div>
                        <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground mb-1">
                          Screening Log
                        </p>
                        <h2 className="font-heading text-xl font-bold tracking-[-0.025em] text-foreground leading-none">
                          Recent Screenings
                        </h2>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleTabChange("timeline")}
                        className="text-xs font-medium text-muted-foreground hover:text-foreground inline-flex items-center gap-1 cursor-pointer shrink-0 transition-colors"
                      >
                        <span>Open Movie Diary</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                      {overviewRecentWatched.slice(0, 6).map((movie) => {
                        const mId = movie.tmdb_id || movie.id;
                        const watchedLabel = formatShortDate(
                          movie.watched_date || movie.watched_at
                        );
                        const yr = formatYear(movie.release_date);
                        return (
                          <button
                            key={mId}
                            type="button"
                            onClick={() => handleOpenMovieDetail(movie)}
                            className="group rounded-2xl bg-card border border-border/80 dark:border-white/[0.08] hover:border-foreground/25 p-3.5 flex items-start gap-3.5 text-left transition-colors cursor-pointer"
                          >
                            <div className="w-16 aspect-[2/3] rounded-lg overflow-hidden bg-elevated border border-border/60 shrink-0">
                              <DirectLibraryImg
                                path={movie.poster_path}
                                size="w185"
                                alt={movie.title}
                                loading="eager"
                                className="w-full h-full object-cover"
                                fallback={
                                  <div className="w-full h-full grid place-items-center text-muted-foreground">
                                    <Film className="w-4 h-4 opacity-40" />
                                  </div>
                                }
                              />
                            </div>
                            <div className="flex-1 min-w-0 flex flex-col justify-between min-h-[96px] gap-1.5">
                              <div className="space-y-1">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground truncate">
                                    {watchedLabel || "Watched"}
                                  </span>
                                  {movie.is_favorite && (
                                    <Heart className="w-3 h-3 text-rose-500 fill-rose-500 shrink-0" />
                                  )}
                                </div>
                                <p className="text-sm font-semibold text-foreground truncate group-hover:opacity-80 transition-opacity">
                                  {movie.title}
                                </p>
                                <p className="text-[11px] text-muted-foreground tabular-nums">
                                  {[yr && yr !== "--" ? yr : null, movie.runtime ? formatRuntime(movie.runtime) : null]
                                    .filter(Boolean)
                                    .join(" · ") || "Film"}
                                </p>
                              </div>

                              <div className="space-y-1">
                                {typeof movie.rating === "number" && movie.rating > 0 && (
                                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-foreground tabular-nums">
                                    <Star className="w-3 h-3 fill-foreground text-foreground" />
                                    {movie.rating}/10
                                  </span>
                                )}
                                {movie.review && (
                                  <p className="text-[11.5px] text-muted-foreground italic line-clamp-1 leading-snug">
                                    &ldquo;{movie.review}&rdquo;
                                  </p>
                                )}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </section>
                )}

                {/* 3. Curated Collections — Stacked Poster Decks */}
                <section aria-label="Curated Collections" className="space-y-4">
                  <div className="flex items-end justify-between gap-3 border-b border-border pb-3">
                    <div>
                      <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground mb-1">
                        Themed Shelves
                      </p>
                      <h2 className="font-heading text-xl font-bold tracking-[-0.025em] text-foreground leading-none">
                        Collections
                      </h2>
                    </div>
                    <button
                      type="button"
                      onClick={() => (library.collections.length > 0 ? handleTabChange("collections") : setIsCreateOpen(true))}
                      className="text-xs font-medium text-muted-foreground hover:text-foreground inline-flex items-center gap-1 cursor-pointer shrink-0 transition-colors"
                    >
                      <span>
                        {library.collections.length > 0
                          ? `Manage (${library.collections.length})`
                          : "New collection"}
                      </span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {library.collections.length === 0 ? (
                    <button
                      type="button"
                      onClick={() => setIsCreateOpen(true)}
                      className="w-full rounded-2xl border border-dashed border-border bg-card/50 hover:bg-card p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-left transition-colors cursor-pointer group"
                    >
                      <div className="space-y-1">
                        <h3 className="font-heading text-base font-bold text-foreground">
                          Build your first themed collection
                        </h3>
                        <p className="text-xs text-muted-foreground max-w-md leading-relaxed">
                          Group films into custom editorial decks like &ldquo;Tamil Classics&rdquo;, &ldquo;Midnight Sci-Fi&rdquo;, or &ldquo;Rewatch Comfort&rdquo;.
                        </p>
                      </div>
                      <span className="h-9 px-4 rounded-full bg-primary text-primary-foreground text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 self-start sm:self-auto">
                        <Plus className="w-3.5 h-3.5" />
                        <span>Create Collection</span>
                      </span>
                    </button>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                      {library.collections.slice(0, 3).map((col) => {
                        const thumbs = resolveCollectionThumbnails(col);
                        const itemCount =
                          col.movie_ids?.length || col.movies?.length || thumbs.length;
                        return (
                          <button
                            key={col.id}
                            type="button"
                            onClick={() => setDetailCollection(col)}
                            className="group rounded-2xl bg-card border border-border/80 dark:border-white/[0.08] hover:border-foreground/25 p-3.5 text-left space-y-3 cursor-pointer transition-colors"
                          >
                            <div className="relative h-36 w-full rounded-xl bg-elevated overflow-hidden">
                              {thumbs.length > 0 ? (
                                <div className="grid grid-cols-3 h-full w-full gap-1 bg-card">
                                  {[0, 1, 2].map((slot) => {
                                    const film = thumbs[slot];
                                    return (
                                      <div key={slot} className="relative h-full bg-elevated overflow-hidden rounded-lg">
                                        {film?.poster_path ? (
                                          <DirectLibraryImg
                                            path={film.poster_path}
                                            size="w342"
                                            alt={film.title}
                                            loading="eager"
                                            className="w-full h-full object-cover"
                                            fallback={<div className="w-full h-full bg-elevated" />}
                                          />
                                        ) : null}
                                      </div>
                                    );
                                  })}
                                </div>
                              ) : (
                                <div className="w-full h-full flex items-center justify-center text-xs text-muted-foreground">
                                  Empty deck
                                </div>
                              )}
                            </div>
                            <div className="flex items-baseline justify-between gap-2 px-0.5">
                              <div className="min-w-0">
                                <h3 className="text-sm font-semibold text-foreground truncate group-hover:opacity-80 transition-opacity">
                                  {col.title}
                                </h3>
                                {col.description && (
                                  <p className="text-[11.5px] text-muted-foreground line-clamp-1">
                                    {col.description}
                                  </p>
                                )}
                              </div>
                              <span className="font-mono text-[11px] text-muted-foreground tabular-nums shrink-0">
                                {itemCount} {itemCount === 1 ? "film" : "films"}
                              </span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </section>

              </>
            )}
          </div>
        )}

        {/* WATCHLIST TAB */}
        {activeTab === "watchlist" && (
          <section className="space-y-5">
            {watchlistMovies.length > 0 &&
              renderCommandToolbar(processedWatchlistMovies.length, {
                hideTrayStatusFilter: true,
              })}

            {processedWatchlistMovies.length === 0
              ? renderEmptyArchive(
                  "watchlist",
                  watchlistMovies.length > 0 && hasActiveFilters
                )
              : renderCollectionView(processedWatchlistMovies)}
          </section>
        )}

        {/* WATCHED TAB */}
        {activeTab === "watched" && (
          <section className="space-y-5">
            {watchedMovies.length > 0 && (
              <div className="rounded-2xl bg-card cinema-surface-soft border-0 px-4 py-3 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs sm:text-sm tabular-nums">
                <div>
                  <span className="font-semibold text-foreground">
                    {watchedMovies.length}
                  </span>{" "}
                  <span className="text-muted-foreground">
                    {watchedMovies.length === 1 ? "Screening Logged" : "Screenings Logged"}
                  </span>
                </div>
                {watchedSummaryStats.watchTimeLabel && (
                  <div>
                    <span className="font-semibold text-primary">
                      {watchedSummaryStats.watchTimeLabel}
                    </span>{" "}
                    <span className="text-muted-foreground">Total Runtime</span>
                  </div>
                )}
                {watchedSummaryStats.avgRating !== null && (
                  <div>
                    <span className="font-semibold text-foreground">
                      {watchedSummaryStats.avgRating}/10
                    </span>{" "}
                    <span className="text-muted-foreground">Average Rating</span>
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
              ? renderEmptyArchive(
                  "watched",
                  watchedMovies.length > 0 && hasActiveFilters
                )
              : renderCollectionView(processedWatchedMovies)}
          </section>
        )}

        {/* FAVORITES TAB */}
        {activeTab === "favorites" && (
          <FavoritesSection
            favoriteMovies={favoriteMovies}
            externalSearch={searchTerm}
            onToggleFavorite={(m) => library.toggleFavorite(m)}
            onOpenDetail={handleOpenMovieDetail}
            onOpenAddToCollection={(m) => setMovieForAddDialog(m)}
          />
        )}

        {/* COLLECTIONS TAB */}
        {activeTab === "collections" && (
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

        {/* MOVIE DIARY / TIMELINE TAB */}
        {activeTab === "timeline" && (
          <TimelineSection
            movies={library.movies}
            activities={library.activities}
            collections={library.collections}
            showInsights={false}
            onOpenDetail={handleOpenMovieDetail}
            onNavigateToImport={() => handleTabChange("import")}
          />
        )}

        {/* ALL FILMS TAB */}
        {activeTab === "all-films" && (
          <section className="space-y-5">
            {library.movies.length > 0 &&
              renderCommandToolbar(processedAllMovies.length, {
                allowStatusFilter: true,
              })}

            {processedAllMovies.length === 0
              ? renderEmptyArchive(
                  "all",
                  library.movies.length > 0 && hasActiveFilters
                )
              : renderCollectionView(processedAllMovies)}
          </section>
        )}

        {/* IMPORT TAB */}
        {activeTab === "import" && (
          <ImportSection
            existingMovies={library.movies}
            onBatchImport={(movies, acts) => library.batchImportMovies(movies, acts)}
            onCreateCollection={(title, color, desc, initial) =>
              library.createCollection(title, color, desc, initial)
            }
          />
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
    </AppShell>
  );
}

export default function LibraryPage() {
  return (
    <React.Suspense fallback={<div className="min-h-screen bg-background" />}>
      <LibraryContent />
    </React.Suspense>
  );
}
