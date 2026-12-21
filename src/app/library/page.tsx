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
  Calendar,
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

  const overviewFavoriteHighlights = React.useMemo(() => {
    return [...favoriteMovies]
      .sort((a, b) => {
        const ra = Number(a.rating) || 0;
        const rb = Number(b.rating) || 0;
        if (rb !== ra) return rb - ra;
        return (
          new Date(b.updated_date || b.created_date || 0).getTime() -
          new Date(a.updated_date || a.created_date || 0).getTime()
        );
      })
      .slice(0, 6);
  }, [favoriteMovies]);

  const overviewDiaryEntries = React.useMemo(() => {
    return library.activities.slice(0, 5);
  }, [library.activities]);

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
          aria-label="Start Your Cinema Vault"
          className="rounded-3xl bg-card/90 glass-rim border border-border/70 dark:border-white/[0.08] p-5 sm:p-8 space-y-6 shadow-[0_18px_46px_-22px_rgba(5,8,15,0.45)]"
        >
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="max-w-xl space-y-1.5">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-primary/15 text-primary ring-1 ring-primary/25 text-[10px] font-bold uppercase tracking-[0.16em]">
                <Sparkles className="w-3 h-3" />
                <span>Private Screening Vault</span>
              </span>
              <h3 className="font-heading text-2xl sm:text-3xl font-extrabold tracking-[-0.025em] text-foreground">
                Your Cinema Archive Starts Here
              </h3>
              <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">{copy}</p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-medium text-muted-foreground shrink-0">
              <span className="px-2.5 py-1 rounded-full bg-elevated border border-border/60 dark:border-white/[0.06]">
                Auto Taste DNA
              </span>
              <span className="px-2.5 py-1 rounded-full bg-elevated border border-border/60 dark:border-white/[0.06]">
                Watch Time Tracker
              </span>
              <span className="px-2.5 py-1 rounded-full bg-elevated border border-border/60 dark:border-white/[0.06]">
                Film Diary
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Link
              href="/discover"
              className="group relative rounded-2xl bg-gradient-to-br from-primary/15 via-card to-card border border-border/60 dark:border-white/[0.08] hover:border-primary/55 p-5 space-y-3 transition-all duration-200 hover:-translate-y-1 hover:shadow-[0_18px_34px_-14px_rgba(5,8,15,0.6),0_0_22px_-10px_rgba(0,220,104,0.35)]"
            >
              <div className="flex items-center justify-between">
                <span className="w-11 h-11 rounded-2xl bg-primary/15 text-primary ring-1 ring-primary/30 grid place-items-center group-hover:scale-105 transition-transform">
                  <Compass className="w-5 h-5" />
                </span>
                <span className="font-heading text-xs font-extrabold text-primary/70 tabular-nums">01</span>
              </div>
              <div className="space-y-1">
                <h4 className="font-heading text-base font-bold text-foreground group-hover:text-primary transition-colors">
                  Explore Discover
                </h4>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Browse trending spotlights, vibe decks, acclaimed stills, and Indian cinema waves.
                </p>
              </div>
              <span className="inline-flex items-center gap-1 text-xs font-bold text-primary pt-0.5">
                <span>Browse index</span>
                <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
              </span>
            </Link>

            <button
              type="button"
              onClick={() => window.dispatchEvent(new Event("open-quick-add"))}
              className="group relative text-left rounded-2xl bg-gradient-to-br from-sky-500/15 via-card to-card border border-border/60 dark:border-white/[0.08] hover:border-sky-400/55 p-5 space-y-3 transition-all duration-200 hover:-translate-y-1 hover:shadow-[0_18px_34px_-14px_rgba(5,8,15,0.6),0_0_22px_-10px_rgba(56,189,248,0.3)] cursor-pointer"
            >
              <div className="flex items-center justify-between">
                <span className="w-11 h-11 rounded-2xl bg-sky-500/15 text-sky-400 ring-1 ring-sky-400/30 grid place-items-center group-hover:scale-105 transition-transform">
                  <Plus className="w-5 h-5" />
                </span>
                <span className="font-heading text-xs font-extrabold text-sky-400/70 tabular-nums">02</span>
              </div>
              <div className="space-y-1">
                <h4 className="font-heading text-base font-bold text-foreground group-hover:text-sky-400 transition-colors">
                  Quick Add by Title
                </h4>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Search any film or paste a movie link to save ratings, dates, and watchlist notes instantly.
                </p>
              </div>
              <span className="inline-flex items-center gap-1 text-xs font-bold text-sky-400 pt-0.5">
                <span>Add a film</span>
                <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleTabChange("import")}
              className="group relative text-left rounded-2xl bg-gradient-to-br from-amber-500/15 via-card to-card border border-border/60 dark:border-white/[0.08] hover:border-amber-400/55 p-5 space-y-3 transition-all duration-200 hover:-translate-y-1 hover:shadow-[0_18px_34px_-14px_rgba(5,8,15,0.6),0_0_22px_-10px_rgba(251,191,36,0.28)] cursor-pointer"
            >
              <div className="flex items-center justify-between">
                <span className="w-11 h-11 rounded-2xl bg-amber-500/15 text-amber-400 ring-1 ring-amber-400/30 grid place-items-center group-hover:scale-105 transition-transform">
                  <Upload className="w-5 h-5" />
                </span>
                <span className="font-heading text-xs font-extrabold text-amber-400/70 tabular-nums">03</span>
              </div>
              <div className="space-y-1">
                <h4 className="font-heading text-base font-bold text-foreground group-hover:text-amber-400 transition-colors">
                  Import Letterboxd
                </h4>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Bring over your watched diary, ratings, and queued films via CSV export in seconds.
                </p>
              </div>
              <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-400 pt-0.5">
                <span>Open importer</span>
                <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
              </span>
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
        {/* Cinema Passport Bento Hero Header (7 + 5 Asymmetric Split) */}
        <header className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Left: Private Cinema Passport Card */}
          <div className="relative lg:col-span-7 rounded-3xl bg-gradient-to-br from-card via-card to-elevated/90 dark:from-[#20293B] dark:via-[#1B2231] dark:to-[#161C28] border border-border/70 dark:border-white/[0.08] p-5 sm:p-7 overflow-hidden shadow-[0_20px_50px_-24px_rgba(5,8,15,0.55)] flex flex-col justify-between gap-5">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-24 -right-20 w-72 h-72 rounded-full bg-primary/15 dark:bg-primary/10 blur-3xl"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-24 left-6 w-56 h-56 rounded-full bg-sky-500/10 dark:bg-sky-400/[0.06] blur-3xl"
            />

            <div className="relative z-10 space-y-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-primary/15 text-primary ring-1 ring-primary/25 text-[10px] font-bold uppercase tracking-[0.16em]">
                  <span className="w-1.5 h-1.5 rounded-full bg-primary" />
                  {tasteDna.vibeBadge}
                </span>
                <span className="text-[11px] font-medium text-muted-foreground">
                  Personal Film Passport
                </span>
              </div>

              <h1 className="font-heading text-3xl sm:text-4xl font-extrabold tracking-[-0.035em] text-foreground leading-none">
                My Cinema<span className="text-primary">.</span>
              </h1>
              <p className="text-xs sm:text-sm text-muted-foreground max-w-md">
                Your private screening vault, watchlist queue, diary &amp; taste DNA — organized automatically.
              </p>
            </div>

            <div className="relative z-10 flex flex-wrap items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={() => window.dispatchEvent(new Event("open-quick-add"))}
                className="min-h-[38px] sm:min-h-[40px] h-9 sm:h-10 px-3.5 sm:px-4 rounded-full bg-primary text-primary-foreground text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 hover:brightness-110 transition cursor-pointer shadow-[0_8px_24px_-8px_rgba(0,220,104,0.6)] whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5 sm:w-4 sm:h-4 stroke-[2.5]" />
                <span>Quick Add</span>
              </button>
              <Link
                href="/discover"
                className="min-h-[38px] sm:min-h-[40px] h-9 sm:h-10 px-3.5 sm:px-4 rounded-full bg-elevated/90 hover:bg-accent border border-border/60 dark:border-white/10 text-foreground text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition whitespace-nowrap"
              >
                <Compass className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-primary" />
                <span>Explore</span>
              </Link>
              <button
                type="button"
                onClick={() => handleTabChange("import")}
                className="min-h-[38px] sm:min-h-[40px] h-9 sm:h-10 px-3 sm:px-3.5 rounded-full bg-transparent hover:bg-elevated/70 border border-border/60 dark:border-white/10 text-muted-foreground hover:text-foreground text-xs sm:text-sm font-medium inline-flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Import</span>
              </button>
            </div>
          </div>

          {/* Right: 2×2 Tactile Bento Stat Tiles */}
          <section
            aria-label="Library Statistics"
            className="lg:col-span-5 grid grid-cols-2 gap-3 tabular-nums"
          >
            <button
              type="button"
              onClick={() => handleTabChange("watched")}
              className="group relative rounded-2xl bg-card/90 glass-rim border border-border/70 dark:border-white/[0.08] hover:border-primary/50 p-4 text-left overflow-hidden transition-all hover:-translate-y-0.5 cursor-pointer flex flex-col justify-between min-h-[104px]"
            >
              <div aria-hidden="true" className="pointer-events-none absolute -top-10 -right-10 w-24 h-24 rounded-full bg-primary/15 blur-2xl opacity-60 group-hover:opacity-100 transition-opacity" />
              <div className="relative z-10 flex items-center justify-between text-muted-foreground">
                <span className="text-[11px] font-semibold uppercase tracking-wider">Watched</span>
                <Eye className="w-4 h-4 text-primary" />
              </div>
              <div className="relative z-10">
                <span className="font-heading text-2xl sm:text-3xl font-extrabold text-foreground group-hover:text-primary transition-colors">
                  {stats.watchedCount}
                </span>
                <p className="text-[11px] text-muted-foreground truncate">Screenings logged</p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => handleTabChange("watchlist")}
              className="group relative rounded-2xl bg-card/90 glass-rim border border-border/70 dark:border-white/[0.08] hover:border-sky-400/50 p-4 text-left overflow-hidden transition-all hover:-translate-y-0.5 cursor-pointer flex flex-col justify-between min-h-[104px]"
            >
              <div aria-hidden="true" className="pointer-events-none absolute -top-10 -right-10 w-24 h-24 rounded-full bg-sky-500/15 blur-2xl opacity-60 group-hover:opacity-100 transition-opacity" />
              <div className="relative z-10 flex items-center justify-between text-muted-foreground">
                <span className="text-[11px] font-semibold uppercase tracking-wider">Watchlist</span>
                <Bookmark className="w-4 h-4 text-sky-400" />
              </div>
              <div className="relative z-10">
                <span className="font-heading text-2xl sm:text-3xl font-extrabold text-foreground group-hover:text-sky-400 transition-colors">
                  {stats.watchlistCount}
                </span>
                <p className="text-[11px] text-muted-foreground truncate">Queued next</p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => handleTabChange("favorites")}
              className="group relative rounded-2xl bg-card/90 glass-rim border border-border/70 dark:border-white/[0.08] hover:border-rose-400/50 p-4 text-left overflow-hidden transition-all hover:-translate-y-0.5 cursor-pointer flex flex-col justify-between min-h-[104px]"
            >
              <div aria-hidden="true" className="pointer-events-none absolute -top-10 -right-10 w-24 h-24 rounded-full bg-rose-500/15 blur-2xl opacity-60 group-hover:opacity-100 transition-opacity" />
              <div className="relative z-10 flex items-center justify-between text-muted-foreground">
                <span className="text-[11px] font-semibold uppercase tracking-wider">Favorites</span>
                <Heart className="w-4 h-4 text-rose-400" />
              </div>
              <div className="relative z-10">
                <span className="font-heading text-2xl sm:text-3xl font-extrabold text-foreground group-hover:text-rose-400 transition-colors">
                  {favoriteMovies.length}
                </span>
                <p className="text-[11px] text-muted-foreground truncate">All-time loved</p>
              </div>
            </button>

            <div className="relative rounded-2xl bg-card/90 glass-rim border border-border/70 dark:border-white/[0.08] p-4 overflow-hidden flex flex-col justify-between min-h-[104px]">
              <div aria-hidden="true" className="pointer-events-none absolute -top-10 -right-10 w-24 h-24 rounded-full bg-amber-400/15 blur-2xl opacity-75" />
              <div className="relative z-10 flex items-center justify-between text-muted-foreground">
                <span className="text-[11px] font-semibold uppercase tracking-wider">
                  {totalWatchDurationLabel || stats.averagePersonalRating === null ? "Watch Time" : "Avg Score"}
                </span>
                <Star className="w-4 h-4 text-amber-400 fill-amber-400" />
              </div>
              <div className="relative z-10">
                <span className="font-heading text-xl sm:text-2xl font-extrabold text-primary leading-tight">
                  {totalWatchDurationLabel || (stats.averagePersonalRating !== null ? `${stats.averagePersonalRating}/10` : "0h 0m")}
                </span>
                <p className="text-[11px] text-muted-foreground truncate">
                  {stats.averagePersonalRating !== null
                    ? `${stats.averagePersonalRating}/10 avg rating`
                    : "Log films to unlock"}
                </p>
              </div>
            </div>
          </section>
        </header>

        {library.syncError && (
          <div
            role="alert"
            className="rounded-2xl bg-rose-500/10 border-0 px-4 py-3 flex items-center gap-2.5 text-xs text-rose-600 dark:text-rose-300"
          >
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{library.syncError}</span>
          </div>
        )}

        {/* Frosted Glass Workspace Tab Rail */}
        <div className="relative">
          <nav
            aria-label="Library Sections"
            className="overflow-x-auto no-scrollbar pr-8 lg:pr-0"
          >
            <div className="inline-flex flex-nowrap items-center gap-1 p-1.5 rounded-2xl bg-card/90 border border-border/70 dark:border-white/[0.08] backdrop-blur-xl shadow-[0_10px_28px_-14px_rgba(5,8,15,0.45)] min-w-max">
            {LIBRARY_TABS.map((tab) => {
              const Icon = tab.icon;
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
                    "relative min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs sm:text-[13px] font-medium whitespace-nowrap transition-all cursor-pointer",
                    isActive
                      ? "bg-primary text-primary-foreground font-semibold shadow-sm"
                      : "text-muted-foreground hover:text-foreground hover:bg-elevated/80"
                  )}
                >
                  <Icon
                    className={cn(
                      "w-3.5 h-3.5 shrink-0",
                      isActive ? "text-primary-foreground" : "text-muted-foreground"
                    )}
                  />
                  <span>{tab.label}</span>
                  {count !== null && (
                    <span
                      className={cn(
                        "text-[10px] px-1.5 py-0.5 rounded-full tabular-nums",
                        isActive
                          ? "bg-black/15 text-primary-foreground font-bold"
                          : "bg-secondary text-muted-foreground"
                      )}
                    >
                      {count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </nav>
        <div
          aria-hidden="true"
          className="pointer-events-none lg:hidden absolute inset-y-0 right-0 w-8 bg-gradient-to-l from-background to-transparent"
        />
        </div>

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
                {/* 0. Asymmetric Split: Tonight's Feature Ticket + Real Taste DNA Bento */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
                  {processedWatchlistMovies.length > 0 ? (() => {
                    const pick = processedWatchlistMovies[upNextCursor % processedWatchlistMovies.length];
                    const pickArt = pick.backdrop_path || pick.poster_path;
                    const pickYear = formatYear(pick.release_date);
                    return (
                      <section
                        aria-label="Up Next Tonight"
                        className="relative lg:col-span-7 min-h-[260px] sm:min-h-[310px] rounded-3xl overflow-hidden bg-card glass-rim border border-border/70 dark:border-white/10 flex items-end shadow-[0_22px_54px_-20px_rgba(5,8,15,0.7)] group"
                      >
                        {pickArt && (
                          <DirectLibraryImg
                            path={pickArt}
                            size="w1280"
                            alt=""
                            loading="eager"
                            className="absolute inset-0 pointer-events-none w-full h-full object-cover object-[center_22%] opacity-70 sm:opacity-80 transition-transform duration-700 ease-out group-hover:scale-[1.03]"
                            fallback={
                              pick.backdrop_path && pick.poster_path ? (
                                <DirectLibraryImg
                                  path={pick.poster_path}
                                  size="w780"
                                  alt=""
                                  loading="eager"
                                  className="absolute inset-0 pointer-events-none w-full h-full object-cover object-[center_20%] opacity-45 blur-[1px]"
                                />
                              ) : null
                            }
                          />
                        )}
                        <div className="absolute inset-0 bg-gradient-to-r from-[#0D111A]/95 via-[#0D111A]/55 to-transparent" />
                        <div className="absolute inset-x-0 bottom-0 h-36 bg-gradient-to-t from-[#0D111A]/95 via-[#0D111A]/35 to-transparent" />

                        <div className="relative z-10 w-full p-6 sm:p-7 flex flex-col gap-3 max-w-xl">
                          <span className="inline-flex w-fit items-center gap-1.5 px-3 py-1 rounded-full bg-primary text-primary-foreground text-[10px] font-extrabold uppercase tracking-[0.16em] shadow-md">
                            <Sparkles className="w-3 h-3" />
                            Up Next Tonight
                          </span>
                          <h2 className="font-heading text-2xl sm:text-3xl font-extrabold text-white tracking-[-0.025em] leading-tight">
                            {pick.title}
                          </h2>
                          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs sm:text-sm text-white/80 tabular-nums">
                            {pickYear && pickYear !== "--" && <span>{pickYear}</span>}
                            {pick.runtime ? <span>· {formatRuntime(pick.runtime)}</span> : null}
                            {getMovieLanguageLabel(getMovieLanguageCode(pick)) ? (
                              <span>· {getMovieLanguageLabel(getMovieLanguageCode(pick))}</span>
                            ) : null}
                          </div>
                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => handleOpenMovieDetail(pick)}
                              className="h-10 px-5 rounded-full bg-white text-[#141923] hover:bg-white/90 text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer shadow-lg transition"
                            >
                              <span>Open Film</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleToggleWatched(pick)}
                              className="h-10 px-4 rounded-full bg-white/15 hover:bg-white/25 backdrop-blur-xl ring-1 ring-white/20 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer transition"
                            >
                              <Eye className="w-4 h-4" />
                              <span>Mark Watched</span>
                            </button>
                            {processedWatchlistMovies.length > 1 && (
                              <button
                                type="button"
                                onClick={() => setUpNextCursor((c) => (c + 1) % processedWatchlistMovies.length)}
                                className="h-10 px-4 rounded-full bg-white/10 hover:bg-white/20 backdrop-blur-xl text-white/85 hover:text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition"
                              >
                                <Shuffle className="w-3.5 h-3.5" />
                                <span>Pick Another</span>
                              </button>
                            )}
                          </div>
                        </div>
                      </section>
                    );
                  })() : (
                    <section
                      aria-label="Queue Empty"
                      className="lg:col-span-7 rounded-3xl bg-card/90 glass-rim border border-border/70 dark:border-white/[0.08] p-6 sm:p-7 flex flex-col justify-center gap-3"
                    >
                      <span className="inline-flex w-fit items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-sky-500/15 text-sky-400 text-[10px] font-bold uppercase tracking-[0.14em]">
                        Up Next Tonight
                      </span>
                      <h2 className="font-heading text-xl sm:text-2xl font-bold text-foreground">
                        Queue clear — pick tonight&apos;s feature
                      </h2>
                      <p className="text-xs sm:text-sm text-muted-foreground max-w-md">
                        Save a title from Discover or tap Quick Add to lock in your next screening.
                      </p>
                      <div className="flex flex-wrap gap-2 pt-1">
                        <Link
                          href="/discover"
                          className="h-9 px-4 rounded-full bg-primary text-primary-foreground text-xs font-bold inline-flex items-center gap-1.5"
                        >
                          <Compass className="w-3.5 h-3.5" />
                          <span>Browse Discover</span>
                        </Link>
                      </div>
                    </section>
                  )}

                  {/* Right: Real Taste DNA Snapshot Card */}
                  <aside
                    aria-label="Your Taste DNA"
                    className="lg:col-span-5 rounded-3xl bg-gradient-to-br from-card via-card to-elevated/80 glass-rim border border-border/70 dark:border-white/[0.08] p-5 sm:p-6 flex flex-col justify-between gap-4 shadow-[0_18px_44px_-22px_rgba(5,8,15,0.55)]"
                  >
                    <div className="space-y-1">
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-[0.14em] text-primary">
                        <Sparkles className="w-3 h-3" />
                        Taste DNA
                      </span>
                      <h2 className="font-heading text-lg sm:text-xl font-extrabold text-foreground tracking-[-0.02em]">
                        Your Screening Vibe
                      </h2>
                    </div>

                    {tasteDna.topGenres.length > 0 ? (
                      <div className="space-y-3">
                        {tasteDna.topGenres.map((g, idx) => {
                          const barColors = [
                            "bg-primary",
                            "bg-sky-400",
                            "bg-amber-400",
                            "bg-rose-400",
                          ];
                          return (
                            <div key={g.name} className="space-y-1">
                              <div className="flex items-center justify-between text-xs">
                                <span className="font-semibold text-foreground">{g.name}</span>
                                <span className="text-muted-foreground tabular-nums">{g.pct}%</span>
                              </div>
                              <div className="h-2 w-full rounded-full bg-elevated overflow-hidden">
                                <div
                                  className={cn("h-full rounded-full transition-all duration-500", barColors[idx % barColors.length])}
                                  style={{ width: `${Math.max(g.pct, 8)}%` }}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="text-xs text-muted-foreground leading-relaxed">
                        Add genres or log a few more screenings to map your genre spectrum here automatically.
                      </p>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-border/60 dark:border-white/[0.08]">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {tasteDna.topLanguages.map((lang) => (
                          <span
                            key={lang.label}
                            className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-elevated border border-border/60 dark:border-white/[0.06] text-[11px] font-semibold text-foreground tabular-nums"
                          >
                            {lang.label}
                            <span className="text-muted-foreground">{lang.pct}%</span>
                          </span>
                        ))}
                      </div>
                      <span className="text-[10.5px] text-muted-foreground">
                        From your archive
                      </span>
                    </div>
                  </aside>
                </div>

                {/* 1. Watchlist Queue */}
                <section aria-label="Up Next in Watchlist" className="space-y-4">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <span className="section-accent-bar" aria-hidden="true" />
                      <div>
                        <h2 className="font-heading text-lg sm:text-xl font-bold tracking-tight text-foreground">
                          Watchlist Queue
                        </h2>
                      </div>
                    </div>
                    {watchlistMovies.length > 0 && (
                      <button
                        type="button"
                        onClick={() => handleTabChange("watchlist")}
                        className="text-xs font-medium text-primary inline-flex items-center gap-1 hover:underline cursor-pointer shrink-0"
                      >
                        <span>All Watchlist ({watchlistMovies.length})</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {processedWatchlistMovies.length === 0 ? (
                    <div className="py-8 px-6 rounded-[24px] bg-card cinema-surface-soft border-0 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                      <div className="space-y-1">
                        <p className="text-sm font-semibold text-foreground">
                          Your watchlist queue is clear
                        </p>
                        <p className="text-xs text-muted-foreground">
                          Add films from Discover or Quick Add to line up your next screening.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => window.dispatchEvent(new Event("open-quick-add"))}
                        className="h-9 px-4 rounded-full bg-primary text-primary-foreground text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add Film</span>
                      </button>
                    </div>
                  ) : (
                    renderCollectionView(processedWatchlistMovies)
                  )}
                </section>

                {/* 2. Recent Screenings (Watched Preview) */}
                {overviewRecentWatched.length > 0 && (
                  <section aria-label="Recent Screenings" className="space-y-3.5">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <span className="section-accent-bar" aria-hidden="true" />
                        <h2 className="font-heading text-lg sm:text-xl font-bold tracking-tight text-foreground">
                          Recent Screenings
                        </h2>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleTabChange("watched")}
                        className="text-xs font-medium text-primary inline-flex items-center gap-1 hover:underline cursor-pointer shrink-0"
                      >
                        <span>Watch History ({watchedMovies.length})</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
                      {overviewRecentWatched.map((movie) => {
                        const mId = movie.tmdb_id || movie.id;
                        const watchedLabel = formatShortDate(
                          movie.watched_date || movie.watched_at
                        );
                        const langLabel = getMovieLanguageLabel(
                          getMovieLanguageCode(movie)
                        );
                        return (
                          <button
                            key={mId}
                            type="button"
                            onClick={() => handleOpenMovieDetail(movie)}
                            className="flex items-start gap-3.5 p-3.5 rounded-2xl bg-card/90 glass-rim border border-border/60 dark:border-white/[0.06] hover:border-primary/40 hover:-translate-y-0.5 hover:shadow-[0_14px_28px_-14px_rgba(5,8,15,0.5)] transition-all text-left cursor-pointer group"
                          >
                            <div className="relative w-12 sm:w-14 aspect-[2/3] rounded-xl overflow-hidden bg-elevated ring-1 ring-black/[0.05] dark:ring-white/[0.08] shrink-0">
                              <DirectLibraryImg
                                path={movie.poster_path}
                                size="w185"
                                alt={movie.title}
                                loading="lazy"
                                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                                fallback={
                                  <div className="w-full h-full grid place-items-center text-muted-foreground">
                                    <Film className="w-4 h-4 opacity-40" />
                                  </div>
                                }
                              />
                            </div>
                            <div className="min-w-0 flex-1 space-y-1">
                              <div className="flex items-center justify-between gap-2">
                                <p className="text-sm font-semibold text-foreground truncate group-hover:text-primary transition-colors">
                                  {movie.title}
                                </p>
                                {typeof movie.rating === "number" && movie.rating > 0 && (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-primary/15 text-primary text-[11px] font-semibold tabular-nums shrink-0">
                                    <Star className="w-3 h-3 fill-current" />
                                    {movie.rating}/10
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-muted-foreground tabular-nums truncate">
                                {formatYear(movie.release_date) || "Film"}
                                {langLabel ? ` • ${langLabel}` : ""}
                                {movie.runtime ? ` • ${formatRuntime(movie.runtime)}` : ""}
                              </p>
                              {watchedLabel && (
                                <p className="text-[11px] text-primary/90 inline-flex items-center gap-1 tabular-nums">
                                  <Calendar className="w-3 h-3" />
                                  <span>Watched {watchedLabel}</span>
                                </p>
                              )}
                              {movie.review && (
                                <p className="text-xs text-muted-foreground italic line-clamp-2 pt-0.5">
                                  &ldquo;{movie.review}&rdquo;
                                </p>
                              )}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </section>
                )}

                {/* 3. Favorite Highlights */}
                {overviewFavoriteHighlights.length > 0 && (
                  <section aria-label="Favorite Highlights" className="space-y-3.5">
                    <div className="flex items-center justify-between gap-3">
                      <div className="space-y-0.5">
                        <h2 className="font-heading text-lg sm:text-xl font-semibold tracking-tight text-foreground">
                          Favorite Highlights
                        </h2>
                        <p className="text-xs text-muted-foreground">
                          The films you treasure and revisit.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleTabChange("favorites")}
                        className="text-xs font-medium text-primary inline-flex items-center gap-1 hover:underline cursor-pointer shrink-0"
                      >
                        <span>All Favorites ({favoriteMovies.length})</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
                      {overviewFavoriteHighlights.map((movie, idx) => {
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
                            isFavorite={true}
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
                  </section>
                )}

                {/* 4. Curated Collections Shelves */}
                <section aria-label="Curated Collections" className="space-y-3.5">
                  <div className="flex items-center justify-between gap-3">
                    <div className="space-y-0.5">
                      <h2 className="font-heading text-lg sm:text-xl font-semibold tracking-tight text-foreground">
                        Curated Collections
                      </h2>
                      <p className="text-xs text-muted-foreground">
                        Custom lists grouped by director, mood, language, or season.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleTabChange("collections")}
                      className="text-xs font-medium text-primary inline-flex items-center gap-1 hover:underline cursor-pointer shrink-0"
                    >
                      <span>
                        {library.collections.length > 0
                          ? `All Collections (${library.collections.length})`
                          : "Manage Collections"}
                      </span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {library.collections.length === 0 ? (
                    <div className="py-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                      <p className="text-xs sm:text-sm text-muted-foreground">
                        Organize films into custom shelves like &ldquo;Tamil Classics&rdquo;, &ldquo;Midnight Sci-Fi&rdquo;, or &ldquo;Festival Picks&rdquo; from the Collections tab.
                      </p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                      {library.collections.slice(0, 3).map((col) => {
                        const thumbs = resolveCollectionThumbnails(col);
                        const itemCount =
                          col.movie_ids?.length || col.movies?.length || thumbs.length;
                        return (
                          <button
                            key={col.id}
                            type="button"
                            onClick={() => setDetailCollection(col)}
                            className="group rounded-[24px] bg-card/90 glass-rim border border-border/60 dark:border-white/[0.06] hover:border-primary/40 hover:-translate-y-0.5 hover:shadow-[0_16px_32px_-14px_rgba(5,8,15,0.5)] overflow-hidden text-left transition-all cursor-pointer flex flex-col"
                          >
                            <div className="relative h-36 w-full bg-elevated overflow-hidden">
                              {thumbs.length > 0 ? (
                                <div className="grid grid-cols-4 h-full w-full gap-0.5">
                                  {[0, 1, 2, 3].map((slot) => {
                                    const film = thumbs[slot];
                                    return (
                                      <div
                                        key={slot}
                                        className="relative h-full bg-muted overflow-hidden"
                                      >
                                        {film?.poster_path ? (
                                          <DirectLibraryImg
                                            path={film.poster_path}
                                            size="w342"
                                            alt={film.title}
                                            loading="lazy"
                                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                                            fallback={<div className="w-full h-full bg-muted" />}
                                          />
                                        ) : (
                                          <div className="w-full h-full bg-gradient-to-b from-black/[0.03] dark:from-white/[0.04] to-transparent" />
                                        )}
                                      </div>
                                    );
                                  })}
                                </div>
                              ) : (
                                <div className="w-full h-full flex items-center justify-center text-xs text-muted-foreground">
                                  Empty collection • Add films
                                </div>
                              )}
                              <div className="absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-black/75 to-transparent pointer-events-none" />
                              <span
                                aria-hidden="true"
                                className="absolute top-3 left-3 w-2.5 h-2.5 rounded-full"
                                style={{ backgroundColor: col.color || "#00D664" }}
                              />
                            </div>
                            <div className="p-4 space-y-1 flex-1 flex flex-col justify-between">
                              <div>
                                <h3 className="font-heading text-base font-semibold text-foreground group-hover:text-primary transition-colors truncate">
                                  {col.title}
                                </h3>
                                {col.description && (
                                  <p className="text-xs text-muted-foreground line-clamp-1 mt-0.5">
                                    {col.description}
                                  </p>
                                )}
                              </div>
                              <p className="text-xs text-muted-foreground pt-1 tabular-nums">
                                {itemCount} {itemCount === 1 ? "film" : "films"}
                              </p>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </section>

                {/* 5. Recent Movie Diary Preview */}
                {overviewDiaryEntries.length > 0 && (
                  <section aria-label="Recent Movie Diary" className="space-y-3">
                    <div className="flex items-center justify-between gap-3">
                      <h2 className="font-heading text-lg sm:text-xl font-semibold tracking-tight text-foreground">
                        Recent Movie Diary
                      </h2>
                      <button
                        type="button"
                        onClick={() => handleTabChange("timeline")}
                        className="text-xs font-medium text-primary inline-flex items-center gap-1 hover:underline cursor-pointer shrink-0"
                      >
                        <span>Open Full Diary</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="rounded-2xl bg-card cinema-surface-soft border-0 p-1.5 space-y-0.5">
                      {overviewDiaryEntries.map((act) => {
                        const dateStr = formatShortDate(act.occurred_at);
                        const actionLabel =
                          act.type === "watched"
                            ? "Screened"
                            : act.type === "rated"
                              ? `Rated${typeof act.rating === "number" ? ` ${act.rating}/10` : ""}`
                              : act.type === "reviewed"
                                ? "Wrote screening notes"
                                : act.type === "favorited"
                                  ? "Favorited"
                                  : act.type === "collected" || act.type === "collection_created" || act.type === "created_collection"
                                    ? "Collected"
                                    : act.type === "viewed"
                                      ? "Explored"
                                      : "Saved to Watchlist";
                        return (
                          <div
                            key={act.id}
                            onClick={() =>
                              act.tmdb_id && router.push(`/movie/${act.tmdb_id}`)
                            }
                            className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-muted/40 transition cursor-pointer"
                          >
                            <div className="min-w-0">
                              <p className="text-xs sm:text-sm text-foreground truncate">
                                <span className="font-semibold">{act.title}</span>{" "}
                                <span className="text-muted-foreground">
                                  &bull; {actionLabel}
                                </span>
                              </p>
                              {act.review && (
                                <p className="text-xs text-muted-foreground italic truncate mt-0.5">
                                  &ldquo;{act.review}&rdquo;
                                </p>
                              )}
                            </div>
                            {dateStr && (
                              <span className="text-[11px] text-muted-foreground shrink-0 tabular-nums">
                                {dateStr}
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </section>
                )}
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
                    <span className="font-semibold text-amber-400">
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
