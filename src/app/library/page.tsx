"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  AlignJustify,
  ArrowUpDown,
  Bookmark,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Compass,
  Eye,
  Film,
  FolderHeart,
  Heart,
  Layers,
  LayoutGrid,
  List,
  Plus,
  Upload,
  X,
} from "lucide-react";
import {
  CinematicSearchEmblem,
  CinematicFilterPrismIcon,
} from "@/components/icons/cinematic-icons";
import { AppShell } from "@/components/layout/app-shell";
import { BrandedSelect } from "@/components/ui/branded-select";
import { MoviePosterCard, type MovieCardShape } from "@/components/movie-poster-card";
import { TiltCard3D } from "@/components/ui/tilt-card-3d";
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
import { ProxiedImage } from "@/components/ui/proxied-image";
import { getTmdbImageUrl } from "@/lib/image-util";
import { formatYear, cn } from "@/lib/utils";
import type { Collection, Movie } from "@/types";

export type LibraryTabKey =
  | "watchlist"
  | "watched"
  | "favorites"
  | "collections"
  | "timeline"
  | "all-films"
  | "import";

export type ViewMode = "grid" | "list" | "compact";
export type SortOption = "recent" | "updated" | "title" | "year" | "rating" | "runtime";
export type SortDirection = "asc" | "desc";

const LIBRARY_TABS: {
  key: LibraryTabKey;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { key: "watchlist", label: "Watchlist", icon: Bookmark },
  { key: "watched", label: "Watched", icon: Eye },
  { key: "favorites", label: "Favorites", icon: Heart },
  { key: "collections", label: "Collections", icon: FolderHeart },
  { key: "timeline", label: "Activity", icon: Clock },
  { key: "all-films", label: "All Films", icon: Layers },
  { key: "import", label: "Import", icon: Upload },
];

function normalizeTabParam(raw: string | null): LibraryTabKey {
  if (!raw) return "watchlist";
  if (raw === "activity") return "timeline";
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
  return "watchlist";
}

function formatWatchedDate(dateStr?: string): string | undefined {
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

function getMovieGenreNames(movie: Movie): string[] {
  return (movie.genres || [])
    .map((g) => (typeof g === "string" ? g : g?.name))
    .filter((n): n is string => Boolean(n));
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

  const handleTabChange = React.useCallback(
    (tab: LibraryTabKey) => {
      setActiveTab(tab);
      const url = new URL(window.location.href);
      url.searchParams.set("tab", tab === "timeline" ? "activity" : tab);
      window.history.replaceState({}, "", url.toString());
    },
    []
  );

  // Command / Toolbar state
  const [viewMode, setViewMode] = React.useState<ViewMode>("grid");
  const [sortBy, setSortBy] = React.useState<SortOption>("recent");
  const [sortDirection, setSortDirection] = React.useState<SortDirection>("desc");
  const [statusFilter, setStatusFilter] = React.useState<string>("all");
  const [isFiltersOpen, setIsFiltersOpen] = React.useState<boolean>(false);
  const [searchTerm, setSearchTerm] = React.useState<string>("");
  const [filters, setFilters] = React.useState<FilterState>(INITIAL_FILTER_STATE);
  const [showRecentStrip, setShowRecentStrip] = React.useState<boolean>(false);

  // Collections modals state
  const [isCreateOpen, setIsCreateOpen] = React.useState(false);
  const [editingCollection, setEditingCollection] = React.useState<Collection | null>(null);
  const [detailCollection, setDetailCollection] = React.useState<Collection | null>(null);
  const [movieForAddDialog, setMovieForAddDialog] = React.useState<Movie | null>(null);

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

  const recentlyAddedMovies = React.useMemo(() => {
    return [...library.movies]
      .sort((a, b) => {
        const da = new Date(a.created_date || a.updated_date || 0).getTime();
        const db = new Date(b.created_date || b.updated_date || 0).getTime();
        return db - da;
      })
      .slice(0, 8);
  }, [library.movies]);

  const availableGenres = React.useMemo(() => {
    const set = new Set<string>();
    for (const m of library.movies) {
      for (const name of getMovieGenreNames(m)) set.add(name);
    }
    return Array.from(set).sort();
  }, [library.movies]);

  const availableYears = React.useMemo(() => {
    const set = new Set<string>();
    for (const m of library.movies) {
      if (m.release_date) {
        const yr = m.release_date.slice(0, 4);
        if (yr) set.add(yr);
      }
    }
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [library.movies]);

  const hasActiveFilters = React.useMemo(
    () =>
      Boolean(
        searchTerm.trim() ||
          statusFilter !== "all" ||
          filters.genre ||
          filters.year ||
          filters.runtime ||
          filters.minRating
      ),
    [searchTerm, statusFilter, filters]
  );

  const filterAndSortMovies = React.useCallback(
    (source: Movie[], allowStatusFilter = false) => {
      const q = searchTerm.trim().toLowerCase();
      const result = source.filter((m) => {
        if (allowStatusFilter && statusFilter !== "all") {
          const st = m.status || "want";
          if (statusFilter === "want" && st !== "want") return false;
          if (statusFilter === "watched" && st !== "watched") return false;
          if (statusFilter === "watching" && st !== "watching") return false;
          if (statusFilter === "dropped" && st !== "dropped") return false;
        }
        if (q) {
          const inTitle = (m.title || "").toLowerCase().includes(q);
          const inDirector = (m.director || "").toLowerCase().includes(q);
          const inReview = (m.review || "").toLowerCase().includes(q);
          if (!inTitle && !inDirector && !inReview) return false;
        }
        if (filters.genre) {
          if (!getMovieGenreNames(m).includes(filters.genre)) return false;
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
        return true;
      });

      const dir = sortDirection === "asc" ? 1 : -1;
      result.sort((a, b) => {
        if (sortBy === "title") {
          return a.title.localeCompare(b.title) * dir;
        }
        if (sortBy === "year") {
          const ya = Number((a.release_date || "").slice(0, 4)) || 0;
          const yb = Number((b.release_date || "").slice(0, 4)) || 0;
          return (ya - yb) * dir;
        }
        if (sortBy === "rating") {
          // Sort strictly by user's Personal Cineaste Rating (unrated always last)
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

  const renderCommandToolbar = (
    filteredCount: number,
    options?: { allowStatusFilter?: boolean }
  ) => (
    <div className="space-y-3">
      <div className="p-3 sm:p-4 rounded-[24px] bg-card cinema-surface-soft border-0 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        {/* Left: Scoped Borderless Archive Search & Quick Filters */}
        <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-0">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <CinematicSearchEmblem
              size={15}
              className="text-primary absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Filter archive by title, director, notes..."
              className="w-full h-10 pl-9 pr-8 rounded-full bg-elevated border-0 focus:ring-2 focus:ring-primary/35 text-xs sm:text-sm text-foreground placeholder:text-muted-foreground outline-none transition-all"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm("")}
                aria-label="Clear filter search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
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
                { value: "want", label: "Watchlist" },
                { value: "watching", label: "Watching" },
                { value: "watched", label: "Watched" },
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
        </div>

        {/* Right: Sort + Direction + Filter Tray + View Switcher (Borderless Pills) */}
        <div className="flex flex-wrap items-center gap-2 justify-between lg:justify-end shrink-0">
          <div className="flex items-center gap-1.5">
            <BrandedSelect
              label="Sort Archive"
              value={sortBy}
              onChange={(val) => setSortBy(val as SortOption)}
              options={[
                { value: "recent", label: "Recently Added" },
                { value: "updated", label: "Recently Updated" },
                { value: "title", label: "Title (A–Z)" },
                { value: "year", label: "Release Year" },
                { value: "rating", label: "Personal Rating" },
                { value: "runtime", label: "Runtime" },
              ]}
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
              isFiltersOpen || filters.year || filters.runtime || filters.minRating
                ? "bg-primary text-primary-foreground font-semibold shadow-sm"
                : "bg-elevated text-muted-foreground hover:text-foreground hover:bg-accent"
            )}
          >
            <CinematicFilterPrismIcon size={14} />
            <span>More Filters</span>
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

      <WatchlistFilterTray
        isOpen={isFiltersOpen}
        filters={filters}
        onChange={(updated) => setFilters((prev) => ({ ...prev, ...updated }))}
        onClear={handleResetFilters}
        hasActiveFilters={hasActiveFilters}
        availableGenres={availableGenres}
        availableYears={availableYears}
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

  const renderPosterGrid = (items: Movie[], shape: MovieCardShape = "squircle") => (
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-7 gap-4 sm:gap-5">
      {items.map((movie, idx) => {
        const mId = movie.tmdb_id || movie.id;
        return (
          <MoviePosterCard
            key={mId}
            movie={movie}
            variant="grid"
            shape={shape}
            index={idx}
            isWatchlist={(movie.status || "want") === "want" || movie.status === "watching"}
            isWatched={movie.status === "watched"}
            isFavorite={Boolean(movie.is_favorite)}
            watchedDate={formatWatchedDate(movie.watched_date || movie.watched_at)}
            personalRating={typeof movie.rating === "number" ? movie.rating : undefined}
            enableWatchedAction={true}
            onOpenDetail={handleOpenMovieDetail}
            onToggleWatched={handleToggleWatched}
            onToggleFavorite={(m) => library.toggleFavorite(m)}
            onRemove={(id) => library.removeFromWatchlist(id)}
          />
        );
      })}
    </div>
  );

  const renderEmptyArchive = (kind: "watchlist" | "watched" | "all", isFiltered: boolean) => {
    if (isFiltered) {
      return (
        <div className="py-14 px-6 rounded-[30px] bg-card cinema-surface-soft border-0 text-center space-y-3">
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
        ? "Mark any film as Watched on its page or quick controls to log screenings here."
        : kind === "all"
          ? "Save titles from Discover, or tap Quick Add to start building your second brain for movies."
          : "Queue films to screen next from Discover or Quick Add, and track every impression.";

    return (
      <div className="py-16 px-6 rounded-[30px] bg-card cinema-surface-soft border-0 text-center space-y-4">
        <span className="w-12 h-12 rounded-full bg-primary/15 text-primary grid place-items-center mx-auto">
          <Bookmark className="w-6 h-6 stroke-[1.75]" />
        </span>
        <div className="space-y-1.5 max-w-md mx-auto">
          <h3 className="font-heading text-lg sm:text-xl font-semibold tracking-tight text-foreground">
            YOUR CINEMA ARCHIVE STARTS HERE.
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
      <div className="space-y-6 pb-12">
        {/* Editorial Archive Header (Borderless Warm Sunlit) */}
        <header className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-2">
          <div className="space-y-1.5">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-primary">
              Your Film Archive
            </p>
            <h1 className="font-heading text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
              My Library
            </h1>
            <p className="text-xs sm:text-sm text-muted-foreground">
              Every film you save, watch and remember.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 sm:gap-4">
            {/* Compact Real Stats */}
            <div className="flex items-center flex-wrap gap-3 text-xs text-muted-foreground tabular-nums">
              <span className="px-3 py-1 rounded-full bg-secondary/75">
                <strong className="text-foreground font-semibold">{watchlistMovies.length}</strong>{" "}
                Watchlist
              </span>
              <span className="px-3 py-1 rounded-full bg-secondary/75">
                <strong className="text-foreground font-semibold">{watchedMovies.length}</strong>{" "}
                Watched
              </span>
              <span className="px-3 py-1 rounded-full bg-secondary/75">
                <strong className="text-foreground font-semibold">{favoriteMovies.length}</strong>{" "}
                Favorites
              </span>
              <span className="px-3 py-1 rounded-full bg-secondary/75">
                <strong className="text-foreground font-semibold">{library.collections.length}</strong>{" "}
                Collections
              </span>
            </div>

            <button
              type="button"
              onClick={() => window.dispatchEvent(new Event("open-quick-add"))}
              className="min-h-[44px] sm:min-h-0 h-10 sm:h-9 px-4 rounded-full bg-primary text-primary-foreground text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 hover:brightness-110 transition cursor-pointer shrink-0 shadow-sm"
            >
              <Plus className="w-4 h-4 stroke-[2.25]" />
              <span>Quick Add</span>
            </button>
          </div>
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

        {/* Borderless Floating Pill Archive Tabs */}
        <nav aria-label="Library Sections" className="overflow-x-auto no-scrollbar py-1">
          <div className="flex items-center gap-2 min-w-max">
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
                    "relative min-h-[44px] sm:min-h-0 inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs sm:text-sm font-medium whitespace-nowrap transition-all cursor-pointer",
                    isActive
                      ? "bg-primary text-primary-foreground shadow-sm font-semibold"
                      : "bg-secondary/75 hover:bg-secondary text-muted-foreground hover:text-foreground"
                  )}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{tab.label}</span>
                  {count !== null && (
                    <span
                      className={cn(
                        "text-[11px] px-1.5 py-0.5 rounded-full tabular-nums",
                        isActive
                          ? "bg-white/20 text-primary-foreground"
                          : "bg-card text-muted-foreground"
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

        {/* TAB 1: WATCHLIST */}
        {activeTab === "watchlist" && (
          <section className="space-y-5">
            {watchlistMovies.length > 0 && recentlyAddedMovies.length > 0 && (
              <div className="rounded-[24px] bg-gradient-to-r from-secondary/80 via-card to-secondary/60 cinema-surface-soft border-0 overflow-hidden">
                <button
                  type="button"
                  aria-expanded={showRecentStrip}
                  onClick={() => setShowRecentStrip((prev) => !prev)}
                  className="w-full min-h-[44px] sm:min-h-0 px-5 py-3 flex items-center justify-between text-xs text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2.5 font-medium">
                    <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-primary">
                      Recent Activity
                    </span>
                    <span>
                      Latest additions across your library ({recentlyAddedMovies.length})
                    </span>
                  </span>
                  {showRecentStrip ? (
                    <ChevronUp className="w-4 h-4" />
                  ) : (
                    <ChevronDown className="w-4 h-4" />
                  )}
                </button>

                {showRecentStrip && (
                  <div className="px-5 pb-4 pt-1 flex gap-3 overflow-x-auto no-scrollbar">
                    {recentlyAddedMovies.map((m) => {
                      const id = m.tmdb_id || m.id;
                      const posterUrl = getTmdbImageUrl(m.poster_path, "w185");
                      return (
                        <TiltCard3D key={id} maxTilt={7} hoverScale={1.03} className="shrink-0">
                          <button
                            type="button"
                            onClick={() => handleOpenMovieDetail(m)}
                            className="flex items-center gap-2.5 px-3 py-2 rounded-2xl bg-card shadow-sm border-0 hover:bg-secondary transition-colors cursor-pointer text-left max-w-[220px]"
                          >
                            <div className="w-9 aspect-[3/4] cinema-arch-frame overflow-hidden bg-elevated shrink-0">
                              <ProxiedImage
                                src={posterUrl}
                                alt={m.title}
                                loading="lazy"
                                className="w-full h-full object-cover"
                                fallback={
                                  <div className="w-full h-full grid place-items-center text-muted-foreground">
                                    <Film className="w-3 h-3 opacity-50" />
                                  </div>
                                }
                              />
                            </div>
                            <div className="min-w-0">
                              <p className="text-xs font-medium text-foreground truncate">
                                {m.title}
                              </p>
                              <p className="text-[11px] text-muted-foreground tabular-nums">
                                {formatYear(m.release_date) || "Film"}
                              </p>
                            </div>
                          </button>
                        </TiltCard3D>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {watchlistMovies.length > 0 &&
              renderCommandToolbar(processedWatchlistMovies.length)}

            {processedWatchlistMovies.length === 0 ? (
              renderEmptyArchive("watchlist", watchlistMovies.length > 0 && hasActiveFilters)
            ) : viewMode === "grid" ? (
              renderPosterGrid(processedWatchlistMovies, "arch")
            ) : viewMode === "list" ? (
              <WatchlistListView
                items={processedWatchlistMovies}
                onOpenDetail={handleOpenMovieDetail}
                onToggleWatched={handleToggleWatched}
                onToggleFavorite={(m) => library.toggleFavorite(m)}
                onRemove={(id) => library.removeFromWatchlist(id)}
              />
            ) : (
              <WatchlistCompactView
                items={processedWatchlistMovies}
                onOpenDetail={handleOpenMovieDetail}
                onToggleFavorite={(m) => library.toggleFavorite(m)}
                onRemove={(id) => library.removeFromWatchlist(id)}
              />
            )}
          </section>
        )}

        {/* TAB 2: WATCHED */}
        {activeTab === "watched" && (
          <section className="space-y-5">
            {watchedMovies.length > 0 &&
              renderCommandToolbar(processedWatchedMovies.length)}

            {processedWatchedMovies.length === 0 ? (
              renderEmptyArchive("watched", watchedMovies.length > 0 && hasActiveFilters)
            ) : viewMode === "grid" ? (
              renderPosterGrid(processedWatchedMovies, "notched")
            ) : viewMode === "list" ? (
              <WatchlistListView
                items={processedWatchedMovies}
                onOpenDetail={handleOpenMovieDetail}
                onToggleWatched={handleToggleWatched}
                onToggleFavorite={(m) => library.toggleFavorite(m)}
                onRemove={(id) => library.removeFromWatchlist(id)}
              />
            ) : (
              <WatchlistCompactView
                items={processedWatchedMovies}
                onOpenDetail={handleOpenMovieDetail}
                onToggleFavorite={(m) => library.toggleFavorite(m)}
                onRemove={(id) => library.removeFromWatchlist(id)}
              />
            )}
          </section>
        )}

        {/* TAB 3: FAVORITES */}
        {activeTab === "favorites" && (
          <FavoritesSection
            favoriteMovies={favoriteMovies}
            onToggleFavorite={(m) => library.toggleFavorite(m)}
            onOpenDetail={handleOpenMovieDetail}
            onOpenAddToCollection={(m) => setMovieForAddDialog(m)}
          />
        )}

        {/* TAB 4: COLLECTIONS */}
        {activeTab === "collections" && (
          <CollectionsSection
            collections={library.collections}
            allMovies={library.movies}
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

        {/* TAB 5: ACTIVITY TIMELINE */}
        {activeTab === "timeline" && (
          <TimelineSection
            movies={library.movies}
            activities={library.activities}
            collections={library.collections}
            onOpenDetail={handleOpenMovieDetail}
            onNavigateToImport={() => handleTabChange("import")}
          />
        )}

        {/* TAB 6: ALL FILMS */}
        {activeTab === "all-films" && (
          <section className="space-y-5">
            {library.movies.length > 0 &&
              renderCommandToolbar(processedAllMovies.length, {
                allowStatusFilter: true,
              })}

            {processedAllMovies.length === 0 ? (
              renderEmptyArchive("all", library.movies.length > 0 && hasActiveFilters)
            ) : viewMode === "grid" ? (
              renderPosterGrid(processedAllMovies)
            ) : viewMode === "list" ? (
              <WatchlistListView
                items={processedAllMovies}
                onOpenDetail={handleOpenMovieDetail}
                onToggleWatched={handleToggleWatched}
                onToggleFavorite={(m) => library.toggleFavorite(m)}
                onRemove={(id) => library.removeFromWatchlist(id)}
              />
            ) : (
              <WatchlistCompactView
                items={processedAllMovies}
                onOpenDetail={handleOpenMovieDetail}
                onToggleFavorite={(m) => library.toggleFavorite(m)}
                onRemove={(id) => library.removeFromWatchlist(id)}
              />
            )}
          </section>
        )}

        {/* TAB 7: IMPORT */}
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
