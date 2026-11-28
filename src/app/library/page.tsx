"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Bookmark,
  CheckCircle2,
  Heart,
  FolderHeart,
  Calendar,
  Upload,
  Plus,
  SlidersHorizontal,
  LayoutGrid,
  List,
  AlignJustify,
  ArrowUpDown,
  Film,
  ArrowRight,
  Star,
  ChevronDown,
  Library as LibraryIcon,
} from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import {
  type ViewMode,
  type SortOption,
  type SortDirection,
} from "@/components/watchlist/watchlist-command-bar";
import {
  type FilterState,
  INITIAL_FILTER_STATE,
} from "@/components/watchlist/watchlist-filter-tray";
import { WatchlistFilterChips } from "@/components/watchlist/watchlist-filter-chips";
import { MoviePosterCard } from "@/components/movie-poster-card";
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
import { formatScore, formatYear, cn } from "@/lib/utils";
import { getTmdbImageUrl } from "@/lib/image-util";
import type { Movie, Collection } from "@/types";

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

function getGenreNames(m: Movie): string[] {
  if (m.genres && Array.isArray(m.genres)) {
    return m.genres
      .map((g: any) => (typeof g === "string" ? g : g?.name || ""))
      .filter(Boolean);
  }
  return [];
}

function filterAndSortMovies(
  source: Movie[],
  searchTerm: string,
  filters: FilterState,
  sortBy: SortOption,
  sortDirection: SortDirection
): Movie[] {
  let list = [...source];

  if (searchTerm.trim()) {
    const q = searchTerm.toLowerCase();
    list = list.filter((m) => m.title.toLowerCase().includes(q));
  }
  if (filters.genre) {
    list = list.filter((m) =>
      getGenreNames(m).some((g) => g.toLowerCase() === filters.genre.toLowerCase())
    );
  }
  if (filters.year) {
    list = list.filter((m) => formatYear(m.release_date) === filters.year);
  }
  if (filters.runtime) {
    list = list.filter((m) => {
      const r = m.runtime || 0;
      if (filters.runtime === "<90" || filters.runtime === "short") return r > 0 && r < 90;
      if (filters.runtime === "90-120" || filters.runtime === "medium")
        return r >= 90 && r <= 150;
      if (filters.runtime === ">120" || filters.runtime === "long") return r > 120;
      return true;
    });
  }
  if (filters.minRating) {
    const min = parseFloat(filters.minRating);
    list = list.filter((m) => (m.vote_average || 0) >= min);
  }

  list.sort((a, b) => {
    let cmp = 0;
    if (sortBy === "title") {
      cmp = (a.title || "").localeCompare(b.title || "");
    } else if (sortBy === "year") {
      const ya = parseInt(formatYear(a.release_date)) || 0;
      const yb = parseInt(formatYear(b.release_date)) || 0;
      cmp = ya - yb;
    } else if (sortBy === "rating") {
      cmp = (a.vote_average || 0) - (b.vote_average || 0);
    } else if (sortBy === "runtime") {
      cmp = (a.runtime || 0) - (b.runtime || 0);
    } else {
      const ta = new Date(a.created_date || a.updated_date || 0).getTime();
      const tb = new Date(b.created_date || b.updated_date || 0).getTime();
      cmp = ta - tb;
    }
    return sortDirection === "desc" ? -cmp : cmp;
  });

  return list;
}

export type LibraryTabKey =
  | "watchlist"
  | "all-films"
  | "watched"
  | "favorites"
  | "collections"
  | "timeline"
  | "import";

interface LibraryTabConfig {
  key: LibraryTabKey;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  getCount?: (store: any) => number | string;
}

/**
 * Cineaste My Library — Seven organized tabs starting with Watchlist:
 * 1. Watchlist (only want / watching films)
 * 2. All Films
 * 3. Watched
 * 4. Favorites
 * 5. Collections
 * 6. Timeline
 * 7. Import
 */
const LIBRARY_TABS: LibraryTabConfig[] = [
  {
    key: "watchlist",
    label: "Watchlist",
    icon: Bookmark,
    getCount: (s) =>
      s.movies.filter((m: Movie) => (m.status || "want") === "want" || m.status === "watching")
        .length,
  },
  {
    key: "all-films",
    label: "All Films",
    icon: Film,
    getCount: (s) => s.movies.length,
  },
  {
    key: "watched",
    label: "Watched",
    icon: CheckCircle2,
    getCount: (s) => s.movies.filter((m: Movie) => m.status === "watched").length,
  },
  {
    key: "favorites",
    label: "Favorites",
    icon: Heart,
    getCount: (s) => s.movies.filter((m: Movie) => m.is_favorite).length,
  },
  {
    key: "collections",
    label: "Collections",
    icon: FolderHeart,
    getCount: (s) => s.collections.length,
  },
  {
    key: "timeline",
    label: "Timeline",
    icon: Calendar,
  },
  {
    key: "import",
    label: "Import",
    icon: Upload,
  },
];

function LibraryContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const library = useLibrary();

  const tabRailRef = React.useRef<HTMLDivElement>(null);
  const [canScrollTabsRight, setCanScrollTabsRight] = React.useState(false);

  const checkTabsOverflow = React.useCallback(() => {
    const el = tabRailRef.current;
    if (!el) return;
    setCanScrollTabsRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 8);
  }, []);

  React.useEffect(() => {
    checkTabsOverflow();
    window.addEventListener("resize", checkTabsOverflow);
    return () => window.removeEventListener("resize", checkTabsOverflow);
  }, [checkTabsOverflow, library.movies.length, library.collections.length]);

  // Primary tab state synced with URL ?tab=... (defaults strictly to Watchlist)
  const rawTab = (searchParams.get("tab") || "watchlist").toLowerCase();
  const activeTab: LibraryTabKey =
    rawTab === "watchlist" || rawTab === "currently-watching" || rawTab === "watching"
      ? "watchlist"
      : rawTab === "all-films" || rawTab === "all"
      ? "all-films"
      : rawTab === "watched"
      ? "watched"
      : rawTab === "favorites" || rawTab === "favorite"
      ? "favorites"
      : rawTab === "collections" || rawTab === "collection"
      ? "collections"
      : rawTab === "timeline"
      ? "timeline"
      : rawTab === "import"
      ? "import"
      : "watchlist";

  const handleTabChange = (tab: LibraryTabKey) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("tab", tab);
    router.replace(`/library?${params.toString()}`, { scroll: false });
  };

  // Shared View, Sort, Filter & Side Panel states
  const [viewMode, setViewMode] = React.useState<ViewMode>("grid");
  const [sortBy, setSortBy] = React.useState<SortOption>("recent");
  const [sortDirection, setSortDirection] = React.useState<SortDirection>("desc");
  const [isFiltersOpen, setIsFiltersOpen] = React.useState<boolean>(false);
  const [searchTerm, setSearchTerm] = React.useState<string>("");
  const [filters, setFilters] = React.useState<FilterState>(INITIAL_FILTER_STATE);
  const [secondaryColumnMode, setSecondaryColumnMode] = React.useState<"recent" | "all">("recent");

  const handleOpenMovieDetail = (movie: Movie) => {
    router.push(`/movie/${movie.tmdb_id || movie.id}`);
  };

  // Collections dialog states
  const [isCreateOpen, setIsCreateOpen] = React.useState(false);
  const [editingCollection, setEditingCollection] = React.useState<Collection | null>(null);
  const [detailCollection, setDetailCollection] = React.useState<Collection | null>(null);
  const [movieForAddDialog, setMovieForAddDialog] = React.useState<Movie | null>(null);

  // Derive active collection live from shared LibraryContext so edits/adds reflect without closing
  const activeDetailCollection = React.useMemo(() => {
    if (!detailCollection) return null;
    const resolvedId = library.resolveCollectionId(detailCollection.id);
    return (
      library.collections.find(
        (c) => c.id === detailCollection.id || c.id === resolvedId
      ) || null
    );
  }, [detailCollection, library]);

  // Strict dataset segmentation: Watchlist vs Watched vs Favorites
  const watchlistMovies = React.useMemo(() => {
    return library.movies.filter((m) => (m.status || "want") === "want" || m.status === "watching");
  }, [library.movies]);

  const watchedMovies = React.useMemo(() => {
    return library.movies.filter((m) => m.status === "watched");
  }, [library.movies]);

  const favoriteMovies = React.useMemo(() => {
    return library.movies.filter((m) => m.is_favorite);
  }, [library.movies]);

  const availableGenres = React.useMemo(() => {
    const set = new Set<string>();
    library.movies.forEach((m) => getGenreNames(m).forEach((g) => set.add(g)));
    return Array.from(set).sort();
  }, [library.movies]);

  const processedWatchlistMovies = React.useMemo(
    () => filterAndSortMovies(watchlistMovies, searchTerm, filters, sortBy, sortDirection),
    [watchlistMovies, searchTerm, filters, sortBy, sortDirection]
  );

  const processedAllMovies = React.useMemo(
    () => filterAndSortMovies(library.movies, searchTerm, filters, sortBy, sortDirection),
    [library.movies, searchTerm, filters, sortBy, sortDirection]
  );

  const secondaryColumnMovies = React.useMemo(() => {
    const sorted = [...library.movies].sort((a, b) => {
      const ta = new Date(a.created_date || a.updated_date || 0).getTime();
      const tb = new Date(b.created_date || b.updated_date || 0).getTime();
      return tb - ta;
    });
    return secondaryColumnMode === "recent" ? sorted.slice(0, 8) : sorted;
  }, [library.movies, secondaryColumnMode]);

  const hasActiveFilters = Boolean(
    searchTerm.trim() || filters.genre || filters.year || filters.runtime || filters.minRating
  );

  const handleSaveCollection = (
    title: string,
    color: string,
    description: string,
    selectedMovies: Movie[]
  ) => {
    if (editingCollection) {
      library.updateCollection(editingCollection.id, {
        title,
        color,
        description,
        movie_ids: selectedMovies.map((m) => m.tmdb_id || m.id),
        movies: selectedMovies,
        movie_count: selectedMovies.length,
      });
      setEditingCollection(null);
    } else {
      library.createCollection(title, color, description, selectedMovies);
    }
  };

  const handleToggleWatched = (movie: Movie) => {
    if (movie.status === "watched") {
      library.updateStatus(movie.tmdb_id || movie.id, "want");
    } else {
      library.markWatched(movie);
    }
  };

  const handleToggleInCollection = (collectionId: string, movie: Movie) => {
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
  };

  const renderCommandToolbar = (label: string, count: number) => (
    <div className="space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-card/85 dark:bg-[#101118]/90 px-4 py-3 rounded-2xl shadow-lg border-0">
        <div className="flex items-center gap-3">
          <span className="text-sm font-mono font-bold uppercase tracking-wide text-foreground">
            {label} ({count})
          </span>
          <button
            type="button"
            onClick={() => setIsFiltersOpen((prev) => !prev)}
            className={cn(
              "inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-sm font-semibold transition cursor-pointer border-0",
              isFiltersOpen || hasActiveFilters
                ? "bg-[#00D878]/18 text-[#00D878]"
                : "bg-secondary dark:bg-[#171A26] text-muted-foreground hover:text-foreground hover:bg-accent"
            )}
          >
            <SlidersHorizontal className="w-4 h-4" />
            <span>Filters</span>
          </button>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <div className="relative">
            <select
              value={sortBy}
              aria-label="Sort Library Films"
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              className="h-10 appearance-none bg-secondary dark:bg-[#171A26] text-sm text-foreground rounded-xl pl-3.5 pr-9 outline-none border-0 focus:bg-accent dark:focus:bg-[#1E2232] transition-colors cursor-pointer"
            >
              <option value="recent">Recently Added</option>
              <option value="title">Title (A-Z)</option>
              <option value="year">Release Year</option>
              <option value="rating">TMDB Rating</option>
              <option value="runtime">Runtime</option>
            </select>
            <ChevronDown className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          </div>

          <button
            type="button"
            onClick={() => setSortDirection((d) => (d === "asc" ? "desc" : "asc"))}
            className="h-10 w-10 grid place-items-center rounded-xl bg-secondary dark:bg-[#171A26] text-muted-foreground hover:text-foreground cursor-pointer border-0 transition-colors"
            title={`Sort Direction: ${sortDirection === "asc" ? "Ascending" : "Descending"}`}
          >
            <ArrowUpDown className="w-4 h-4" />
          </button>

          <div className="flex items-center bg-secondary dark:bg-[#171A26] rounded-xl p-1 border-0">
            <button
              type="button"
              onClick={() => setViewMode("grid")}
              className={cn(
                "p-2 rounded-lg cursor-pointer transition",
                viewMode === "grid"
                  ? "bg-[#00D878] text-black font-bold"
                  : "text-muted-foreground hover:text-foreground"
              )}
              title="Grid View"
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode("list")}
              className={cn(
                "p-2 rounded-lg cursor-pointer transition",
                viewMode === "list"
                  ? "bg-[#00D878] text-black font-bold"
                  : "text-muted-foreground hover:text-foreground"
              )}
              title="List View"
            >
              <List className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode("compact")}
              className={cn(
                "p-2 rounded-lg cursor-pointer transition",
                viewMode === "compact"
                  ? "bg-[#00D878] text-black font-bold"
                  : "text-muted-foreground hover:text-foreground"
              )}
              title="Compact View"
            >
              <AlignJustify className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {isFiltersOpen && (
        <div className="p-4 sm:p-5 rounded-2xl bg-card dark:bg-[#101118]/95 space-y-4 shadow-xl border-0 animate-fadeIn">
          <div className="flex items-center justify-between">
            <span className="text-sm font-mono font-bold text-foreground uppercase tracking-wider">
              Filter Catalog
            </span>
            <button
              type="button"
              onClick={() => {
                setSearchTerm("");
                setFilters(INITIAL_FILTER_STATE);
              }}
              className="text-sm font-semibold text-[#00D878] hover:underline cursor-pointer"
            >
              Reset Filters
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search by title..."
              className="w-full h-10 px-3.5 rounded-xl bg-secondary focus:bg-accent dark:bg-[#171A26] dark:focus:bg-[#1E2232] text-sm text-foreground placeholder:text-muted-foreground outline-none border-0 focus:outline-none focus:ring-0 transition-colors"
            />
            <div className="relative">
              <select
                value={filters.genre}
                onChange={(e) => setFilters((f) => ({ ...f, genre: e.target.value }))}
                className="w-full h-10 appearance-none pl-3.5 pr-9 rounded-xl bg-secondary focus:bg-accent dark:bg-[#171A26] dark:focus:bg-[#1E2232] text-sm text-foreground outline-none border-0 transition-colors cursor-pointer"
              >
                <option value="">All Genres</option>
                {availableGenres.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            </div>
            <div className="relative">
              <select
                value={filters.runtime}
                onChange={(e) => setFilters((f) => ({ ...f, runtime: e.target.value }))}
                className="w-full h-10 appearance-none pl-3.5 pr-9 rounded-xl bg-secondary focus:bg-accent dark:bg-[#171A26] dark:focus:bg-[#1E2232] text-sm text-foreground outline-none border-0 transition-colors cursor-pointer"
              >
                <option value="">Any Runtime</option>
                <option value="<90">&lt; 90 mins</option>
                <option value="90-120">90 - 150 mins</option>
                <option value=">120">&gt; 150 mins</option>
              </select>
              <ChevronDown className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            </div>
            <div className="relative">
              <select
                value={filters.minRating}
                onChange={(e) => setFilters((f) => ({ ...f, minRating: e.target.value }))}
                className="w-full h-10 appearance-none pl-3.5 pr-9 rounded-xl bg-secondary focus:bg-accent dark:bg-[#171A26] dark:focus:bg-[#1E2232] text-sm text-foreground outline-none border-0 transition-colors cursor-pointer"
              >
                <option value="">Any TMDB Score</option>
                <option value="8.0">8.0+ Rating</option>
                <option value="7.0">7.0+ Rating</option>
                <option value="6.0">6.0+ Rating</option>
              </select>
              <ChevronDown className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            </div>
          </div>
        </div>
      )}

      {hasActiveFilters && (
        <WatchlistFilterChips
          search={searchTerm}
          onClearSearch={() => setSearchTerm("")}
          filters={filters}
          onRemoveFilter={(key) => setFilters((prev) => ({ ...prev, [key]: "" }))}
          onClearAll={() => {
            setSearchTerm("");
            setFilters(INITIAL_FILTER_STATE);
          }}
          totalFilteredCount={count}
        />
      )}
    </div>
  );

  return (
    <AppShell>
      <div className="w-full max-w-[1920px] mx-auto px-4 sm:px-6 lg:px-12 py-5 sm:py-7 space-y-6 sm:space-y-8 pb-24 select-none">
        {/* ================================================================= */}
        {/* MY LIBRARY HEADER (Enhanced Typography & Contrast)                */}
        {/* ================================================================= */}
        <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-3">
              <LibraryIcon className="w-7 h-7 text-[#00D878] shrink-0" />
              <h1 className="font-heading text-3xl sm:text-4xl font-black tracking-tight text-foreground">
                My Library
              </h1>
            </div>
            <p className="text-sm sm:text-base text-muted-foreground">
              Your personal cinema sanctuary. Watchlist queue, screenings, favorites, and film diary.
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => window.dispatchEvent(new Event("open-quick-add"))}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-[#00D878] hover:bg-[#00BF59] text-white font-bold text-sm shadow-md shadow-[#00D878]/20 transition-transform active:scale-95 cursor-pointer"
            >
              <Plus className="w-4 h-4 text-white stroke-[3]" />
              <span className="text-white">Quick Add</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setEditingCollection(null);
                setIsCreateOpen(true);
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-card hover:bg-muted text-foreground font-semibold text-sm transition cursor-pointer border-0"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              <span>New Collection</span>
            </button>
          </div>
        </section>

        {/* ================================================================= */}
        {/* COMPACT 7-TAB HORIZONTAL SUB-NAVIGATION (Larger Readable Type)    */}
        {/* ================================================================= */}
        <div className="relative">
          <div
            ref={tabRailRef}
            onScroll={checkTabsOverflow}
            className="flex items-center md:flex-wrap gap-2 overflow-x-auto md:overflow-visible no-scrollbar pb-2.5 pr-8 md:pr-0"
          >
            {LIBRARY_TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.key;
              const count = tab.getCount ? tab.getCount(library) : null;

              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => handleTabChange(tab.key)}
                  className={cn(
                    "inline-flex items-center gap-2 px-4 py-2 rounded-full text-sm font-semibold transition shrink-0 cursor-pointer whitespace-nowrap border-0",
                    isActive
                      ? "bg-[#00D878]/18 text-[#00D878]"
                      : "text-muted-foreground hover:text-foreground hover:bg-muted"
                  )}
                >
                  <Icon className={cn("w-4 h-4", isActive && "text-[#00D878]")} />
                  <span>{tab.label}</span>
                  {count !== null && (
                    <span
                      className={cn(
                        "text-xs px-2 py-0.5 rounded-full font-mono",
                        isActive
                          ? "bg-[#00D878]/20 text-[#00D878] font-bold"
                          : "bg-muted text-muted-foreground"
                      )}
                    >
                      {count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          {canScrollTabsRight && (
            <div className="md:hidden pointer-events-none absolute right-0 top-0 bottom-2.5 w-12 bg-gradient-to-l from-background via-background/85 to-transparent flex items-center justify-end">
              <button
                type="button"
                aria-label="Scroll library tabs right"
                onClick={() => tabRailRef.current?.scrollBy({ left: 180, behavior: "smooth" })}
                className="pointer-events-auto h-7 w-7 rounded-full bg-card border-0 text-foreground grid place-items-center shadow-md cursor-pointer"
              >
                <span className="text-sm font-bold">›</span>
              </button>
            </div>
          )}
        </div>

        {/* ================================================================= */}
        {/* TAB 1: WATCHLIST (DEFAULT 2-COLUMN SPLIT: WATCHLIST | RECENT/ALL) */}
        {/* ================================================================= */}
        {activeTab === "watchlist" && (
          <div className="space-y-6 animate-fadeIn">
            {renderCommandToolbar("Watchlist", processedWatchlistMovies.length)}

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 xl:gap-8 items-start">
              {/* COLUMN 1: Watchlist Queue Only (2-column Grid / List / Compact) */}
              <div className="lg:col-span-7 xl:col-span-7 space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h2 className="font-heading text-xl sm:text-2xl font-bold text-foreground flex items-center gap-2">
                      <Bookmark className="w-5 h-5 text-[#00D878]" />
                      <span>Watchlist ({processedWatchlistMovies.length})</span>
                    </h2>
                    <p className="text-sm text-muted-foreground mt-0.5">
                      Only saved films queued for future viewing (excludes already watched titles).
                    </p>
                  </div>
                </div>

                {processedWatchlistMovies.length === 0 ? (
                  <div className="rounded-3xl bg-card/50 dark:bg-[#101118]/75 p-10 text-center space-y-4 shadow-xl border-0">
                    <div className="w-14 h-14 rounded-2xl bg-[#00D878]/12 text-[#00D878] mx-auto grid place-items-center">
                      <Bookmark className="w-7 h-7" />
                    </div>
                    <div className="space-y-1.5">
                      <h3 className="font-heading font-bold text-lg text-foreground">
                        Your Watchlist Queue is Empty
                      </h3>
                      <p className="text-sm text-muted-foreground max-w-md mx-auto">
                        Save upcoming screenings with Quick Add or from Discover to feature them in your Watchlist and Dashboard spotlight.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => window.dispatchEvent(new Event("open-quick-add"))}
                      className="px-5 py-2.5 rounded-full bg-[#00D878] hover:bg-[#00BF59] text-white font-bold text-sm inline-flex items-center gap-2 cursor-pointer shadow-lg shadow-[#00D878]/20"
                    >
                      <Plus className="w-4 h-4 text-white stroke-[3]" />
                      <span>Quick Add Film</span>
                    </button>
                  </div>
                ) : viewMode === "grid" ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                    {processedWatchlistMovies.map((movie, idx) => (
                      <MoviePosterCard
                        key={movie.tmdb_id || movie.id}
                        movie={movie}
                        variant="grid"
                        index={idx}
                        subLabel="In Watchlist"
                        enableWatchedAction={true}
                        onOpenDetail={() => handleOpenMovieDetail(movie)}
                        onToggleWatched={() => handleToggleWatched(movie)}
                        onToggleFavorite={() => library.toggleFavorite(movie)}
                        onRemove={(id) => library.removeFromWatchlist(id)}
                      />
                    ))}
                  </div>
                ) : viewMode === "list" ? (
                  <WatchlistListView
                    items={processedWatchlistMovies}
                    onOpenDetail={handleOpenMovieDetail}
                    onToggleWatched={handleToggleWatched}
                    onToggleFavorite={library.toggleFavorite}
                    onRemove={(id) => library.removeFromWatchlist(id)}
                  />
                ) : (
                  <WatchlistCompactView
                    items={processedWatchlistMovies}
                    onOpenDetail={handleOpenMovieDetail}
                    onToggleFavorite={library.toggleFavorite}
                    onRemove={(id) => library.removeFromWatchlist(id)}
                  />
                )}
              </div>

              {/* COLUMN 2: Recently Added / All Films Index Drawer */}
              <aside
                aria-label="Recently Added & All Library"
                className="lg:col-span-5 xl:col-span-5 rounded-3xl bg-card/85 dark:bg-[#101118]/90 p-5 sm:p-6 shadow-xl border-0 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-heading text-lg sm:text-xl font-bold text-foreground">
                      {secondaryColumnMode === "recent" ? "Recently Added" : "All Library"}
                    </h2>
                    <p className="text-sm text-muted-foreground">
                      {secondaryColumnMode === "recent"
                        ? "Latest additions across your library"
                        : `All ${library.movies.length} stored titles`}
                    </p>
                  </div>

                  <div className="flex items-center gap-1 rounded-xl bg-secondary dark:bg-[#171A26] p-1">
                    <button
                      type="button"
                      onClick={() => setSecondaryColumnMode("recent")}
                      className={cn(
                        "px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition cursor-pointer",
                        secondaryColumnMode === "recent"
                          ? "bg-[#00D878] text-black font-bold"
                          : "text-muted-foreground hover:text-foreground"
                      )}
                    >
                      Recent
                    </button>
                    <button
                      type="button"
                      onClick={() => setSecondaryColumnMode("all")}
                      className={cn(
                        "px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition cursor-pointer",
                        secondaryColumnMode === "all"
                          ? "bg-[#00D878] text-black font-bold"
                          : "text-muted-foreground hover:text-foreground"
                      )}
                    >
                      All ({library.movies.length})
                    </button>
                  </div>
                </div>

                {secondaryColumnMovies.length === 0 ? (
                  <div className="py-12 text-center text-sm text-muted-foreground">
                    No films saved yet. Add a title to build your archive.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {secondaryColumnMovies.map((movie) => {
                      const mId = movie.tmdb_id || movie.id;
                      const posterUrl = getTmdbImageUrl(movie.poster_path, "w185");
                      const year = formatYear(movie.release_date);
                      const isWatched = movie.status === "watched";

                      return (
                        <div
                          key={mId}
                          onClick={() => handleOpenMovieDetail(movie)}
                          className="group flex items-center justify-between gap-3.5 p-2.5 rounded-2xl bg-secondary/45 dark:bg-[#141724]/80 hover:bg-secondary dark:hover:bg-[#1B1F30] transition-colors cursor-pointer"
                        >
                          <div className="flex items-center gap-3.5 min-w-0 flex-1">
                            <div className="w-12 h-[72px] rounded-xl overflow-hidden bg-muted shrink-0">
                              {posterUrl ? (
                                <img
                                  src={posterUrl}
                                  alt={movie.title}
                                  className="w-full h-full object-cover"
                                  loading="lazy"
                                />
                              ) : (
                                <div className="w-full h-full grid place-items-center text-muted-foreground">
                                  <Film className="w-4 h-4" />
                                </div>
                              )}
                            </div>

                            <div className="min-w-0 space-y-1">
                              <p className="font-heading text-sm sm:text-base font-bold text-foreground group-hover:text-[#00D878] transition-colors truncate">
                                {movie.title}
                              </p>
                              <div className="flex items-center flex-wrap gap-2 text-xs sm:text-sm text-muted-foreground tabular-nums">
                                {year && <span>{year}</span>}
                                <span
                                  className={cn(
                                    "px-2 py-0.5 rounded-full text-xs font-semibold",
                                    isWatched
                                      ? "bg-[#00D878]/15 text-[#00A859] dark:text-[#00D878]"
                                      : "bg-blue-500/15 text-blue-600 dark:text-blue-300"
                                  )}
                                >
                                  {isWatched ? "Watched" : "Watchlist"}
                                </span>
                                {(movie.vote_average || 0) > 0 && (
                                  <span className="inline-flex items-center gap-1 text-[#FBBF24] font-semibold text-xs">
                                    <Star className="w-3 h-3 fill-[#FBBF24]" />
                                    {formatScore(movie.vote_average)}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>

                          <div
                            onClick={(e) => e.stopPropagation()}
                            className="flex items-center gap-1.5 shrink-0"
                          >
                            <button
                              type="button"
                              onClick={() => library.toggleFavorite(movie)}
                              aria-label={movie.is_favorite ? "Remove Favorite" : "Add Favorite"}
                              className={cn(
                                "w-9 h-9 rounded-xl grid place-items-center transition cursor-pointer",
                                movie.is_favorite
                                  ? "bg-rose-500 text-white"
                                  : "bg-card/80 dark:bg-white/5 text-muted-foreground hover:text-rose-400"
                              )}
                            >
                              <Heart className={cn("w-4 h-4", movie.is_favorite && "fill-current")} />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {library.movies.length > 0 && (
                  <div className="pt-1 flex justify-end">
                    <button
                      type="button"
                      onClick={() => handleTabChange("all-films")}
                      className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#00D878] hover:underline cursor-pointer"
                    >
                      <span>View Complete Archive ({library.movies.length})</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </aside>
            </div>
          </div>
        )}

        {/* ================================================================= */}
        {/* TAB 2: ALL FILMS                                                  */}
        {/* ================================================================= */}
        {activeTab === "all-films" && (
          <div className="space-y-6 animate-fadeIn">
            {renderCommandToolbar("All Films", processedAllMovies.length)}

            {processedAllMovies.length === 0 ? (
              <div className="rounded-3xl bg-card/50 dark:bg-[#101118]/75 p-12 text-center space-y-4 shadow-xl border-0">
                <div className="w-14 h-14 rounded-2xl bg-[#00D878]/10 text-[#00D878] mx-auto grid place-items-center">
                  <Film className="w-7 h-7" />
                </div>
                <div className="space-y-1.5">
                  <h3 className="font-heading font-bold text-xl text-foreground">
                    Your Cinema Vault is Ready
                  </h3>
                  <p className="text-sm text-muted-foreground max-w-md mx-auto">
                    Add movies to your personal library using Quick Add or by exploring Discover.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => window.dispatchEvent(new Event("open-quick-add"))}
                  className="px-5 py-2.5 rounded-full bg-[#00D878] hover:bg-[#00BF59] text-white font-bold text-sm inline-flex items-center gap-2 cursor-pointer shadow-lg shadow-[#00D878]/20"
                >
                  <Plus className="w-4 h-4 text-white stroke-[3]" />
                  <span>Quick Add Film</span>
                </button>
              </div>
            ) : viewMode === "grid" ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
                {processedAllMovies.map((movie, idx) => (
                  <MoviePosterCard
                    key={movie.tmdb_id || movie.id}
                    movie={movie}
                    variant="grid"
                    index={idx}
                    subLabel={
                      movie.status === "watched"
                        ? "Watched"
                        : movie.status === "dropped"
                          ? "Dropped"
                          : "In Watchlist"
                    }
                    onOpenDetail={() => handleOpenMovieDetail(movie)}
                    enableWatchedAction={true}
                    onToggleWatched={() => handleToggleWatched(movie)}
                    onToggleFavorite={() => library.toggleFavorite(movie)}
                    onRemove={(id) => library.removeFromWatchlist(id)}
                  />
                ))}
              </div>
            ) : viewMode === "list" ? (
              <WatchlistListView
                items={processedAllMovies}
                onOpenDetail={handleOpenMovieDetail}
                onToggleWatched={handleToggleWatched}
                onToggleFavorite={library.toggleFavorite}
                onRemove={(id) => library.removeFromWatchlist(id)}
              />
            ) : (
              <WatchlistCompactView
                items={processedAllMovies}
                onOpenDetail={handleOpenMovieDetail}
                onToggleFavorite={library.toggleFavorite}
                onRemove={(id) => library.removeFromWatchlist(id)}
              />
            )}
          </div>
        )}

        {/* ================================================================= */}
        {/* TAB 3: WATCHED MOVIES                                             */}
        {/* ================================================================= */}
        {activeTab === "watched" && (
          <div className="space-y-6 animate-fadeIn">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-heading text-xl sm:text-2xl font-bold text-foreground flex items-center gap-2.5">
                  <CheckCircle2 className="w-5 h-5 text-[#38BDF8]" />
                  <span>Logged Screenings ({watchedMovies.length})</span>
                </h2>
                <p className="text-sm text-muted-foreground mt-0.5">
                  Films you have finished watching with your personal ratings and screening history.
                </p>
              </div>
            </div>

            {watchedMovies.length === 0 ? (
              <div className="rounded-3xl bg-card/50 dark:bg-[#101118]/75 p-12 text-center space-y-4 shadow-xl border-0">
                <div className="w-14 h-14 rounded-2xl bg-[#38BDF8]/10 text-[#38BDF8] mx-auto grid place-items-center">
                  <CheckCircle2 className="w-7 h-7" />
                </div>
                <div className="space-y-1.5">
                  <h3 className="font-heading font-bold text-xl text-foreground">
                    No watched movies yet
                  </h3>
                  <p className="text-sm text-muted-foreground max-w-md mx-auto">
                    Mark films as watched from your Watchlist queue or log screenings with personal ratings.
                  </p>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
                {watchedMovies.map((movie, idx) => (
                  <MoviePosterCard
                    key={movie.tmdb_id || movie.id}
                    movie={movie}
                    variant="grid"
                    index={idx}
                    isWatched={true}
                    watchedDate={formatWatchedDate(movie.watched_date || movie.watched_at)}
                    personalRating={typeof movie.rating === "number" ? movie.rating : undefined}
                    enableWatchedAction={true}
                    onOpenDetail={() => handleOpenMovieDetail(movie)}
                    onToggleWatched={() => handleToggleWatched(movie)}
                    onToggleFavorite={() => library.toggleFavorite(movie)}
                    onRemove={(id) => library.removeFromWatchlist(id)}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {/* ================================================================= */}
        {/* TAB 4: FAVORITES                                                  */}
        {/* ================================================================= */}
        {activeTab === "favorites" && (
          <FavoritesSection
            favoriteMovies={favoriteMovies}
            onOpenDetail={handleOpenMovieDetail}
            onToggleFavorite={library.toggleFavorite}
            onOpenAddToCollection={(m) => setMovieForAddDialog(m)}
          />
        )}

        {/* ================================================================= */}
        {/* TAB 5: COLLECTIONS                                                */}
        {/* ================================================================= */}
        {activeTab === "collections" && (
          <CollectionsSection
            collections={library.collections}
            allMovies={library.movies}
            onOpenCreate={() => {
              setEditingCollection(null);
              setIsCreateOpen(true);
            }}
            onOpenEdit={(col) => {
              setEditingCollection(col);
              setIsCreateOpen(true);
            }}
            onDeleteCollection={(id) => library.deleteCollection(id)}
            onSelectCollection={(col) => setDetailCollection(col)}
          />
        )}

        {/* ================================================================= */}
        {/* TAB 6: TIMELINE                                                   */}
        {/* ================================================================= */}
        {activeTab === "timeline" && (
          <TimelineSection
            movies={library.movies}
            activities={library.activities}
            collections={library.collections}
            onOpenDetail={handleOpenMovieDetail}
            onNavigateToImport={() => handleTabChange("import")}
          />
        )}

        {/* ================================================================= */}
        {/* TAB 7: IMPORT                                                     */}
        {/* ================================================================= */}
        {activeTab === "import" && (
          <ImportSection
            existingMovies={library.movies}
            onBatchImport={(movies, acts) => library.batchImportMovies(movies, acts)}
            onCreateCollection={(title, color, desc, initial) =>
              library.createCollection(title, color, desc, initial)
            }
          />
        )}

        {/* ================================================================= */}
        {/* DIALOGS & OVERLAYS                                                */}
        {/* ================================================================= */}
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
    <React.Suspense fallback={<div className="min-h-screen bg-background dark:bg-[#0A0B0F]" />}>
      <LibraryContent />
    </React.Suspense>
  );
}
