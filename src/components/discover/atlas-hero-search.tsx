"use client";

import * as React from "react";
import {
  Search,
  Mic,
  X,
  SlidersHorizontal,
  ChevronLeft,
  ChevronRight,
  AlertCircle,
} from "lucide-react";
import { DiscoverFiltersDialog } from "@/components/discover/discover-filters-dialog";
import { ProxiedImage } from "@/components/ui/proxied-image";
import type { DiscoverFilterState } from "@/lib/constants/discover-filters";
import { formatYear, cn } from "@/lib/utils";
import type { Movie } from "@/types";

export interface CategoryDef {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  description: string;
  genres?: string;
  language?: string;
  sortBy?: string;
  minVotes?: number;
  maxVotes?: number;
}

interface AtlasHeroSearchProps {
  artworkPool: Movie[];
  categories: CategoryDef[];
  selectedCategory: string;
  onSelectCategory: (id: string) => void;
  searchQuery: string;
  onSearchQueryChange: (val: string) => void;
  onSearchSubmit: (e: React.FormEvent) => void;
  onQuickQuery: (query: string, ai?: boolean) => void;
  isAiMode: boolean;
  onToggleAiMode: () => void;
  searchInputRef: React.RefObject<HTMLInputElement | null>;
  isListeningVoice: boolean;
  voiceError: string | null;
  voiceStatusText: string | null;
  onToggleVoice: () => void;
  onClearVoice: () => void;
  filters: DiscoverFilterState;
  onUpdateFilters: (updated: Partial<DiscoverFilterState>) => void;
  onClearFilters: () => void;
  onOpenMovie: (movie: Movie) => void;
  recentSearches?: string[];
  onClearRecentSearches?: () => void;
}

const SEARCH_HINTS = [
  { label: "Tamil Cinema", query: "Tamil", ai: true },
  { label: "90s Mystery", query: "90s mystery", ai: true },
  { label: "Sci-Fi", query: "Science Fiction", ai: false },
  { label: "Oppenheimer", query: "Oppenheimer", ai: false },
];

export function AtlasHeroSearch({
  artworkPool,
  categories,
  selectedCategory,
  onSelectCategory,
  searchQuery,
  onSearchQueryChange,
  onSearchSubmit,
  onQuickQuery,
  isAiMode,
  onToggleAiMode,
  searchInputRef,
  isListeningVoice,
  voiceError,
  voiceStatusText,
  onToggleVoice,
  onClearVoice,
  filters,
  onUpdateFilters,
  onClearFilters,
  onOpenMovie,
  recentSearches = [],
  onClearRecentSearches,
}: AtlasHeroSearchProps) {
  const categoryRailRef = React.useRef<HTMLDivElement>(null);
  const [catCanScrollLeft, setCatCanScrollLeft] = React.useState(false);
  const [catCanScrollRight, setCatCanScrollRight] = React.useState(false);

  const updateCategoryScrollButtons = React.useCallback(() => {
    const el = categoryRailRef.current;
    if (!el) return;
    setCatCanScrollLeft(el.scrollLeft > 8);
    setCatCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 8);
  }, []);

  React.useEffect(() => {
    updateCategoryScrollButtons();
    window.addEventListener("resize", updateCategoryScrollButtons);
    return () => window.removeEventListener("resize", updateCategoryScrollButtons);
  }, [updateCategoryScrollButtons]);

  const scrollCategories = (dir: "left" | "right") => {
    categoryRailRef.current?.scrollBy({
      left: dir === "left" ? -220 : 220,
      behavior: "smooth",
    });
  };

  // Three staggered real TMDB poster plates for the archival opening artwork
  const collageMovies = React.useMemo(
    () => artworkPool.filter((m) => Boolean(m.poster_path)).slice(0, 3),
    [artworkPool]
  );
  const backdropMovie = collageMovies[0] || artworkPool[0];

  return (
    <section aria-label="The Cinema Atlas Opening" className="space-y-4">
      <div className="relative rounded-2xl bg-card border border-border overflow-hidden">
        {/* Subtle real backdrop ambient light under editorial band */}
        {(backdropMovie?.backdrop_path || backdropMovie?.poster_path) && (
          <img
            src={`/api/image?path=${encodeURIComponent(
              backdropMovie.backdrop_path || backdropMovie.poster_path || ""
            )}&w=1280`}
            alt=""
            aria-hidden="true"
            className="absolute inset-0 w-full h-full object-cover object-center opacity-[0.18] dark:opacity-[0.22] scale-105 pointer-events-none select-none"
          />
        )}
        <div
          aria-hidden="true"
          className="cinema-grain absolute inset-0 opacity-[0.03] pointer-events-none"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-background/95 via-background/80 to-background/60 dark:from-[#090C0D]/95 dark:via-[#101715]/88 dark:to-[#101715]/75 pointer-events-none"
        />

        <div className="relative z-10 p-4 sm:p-7 lg:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6 lg:gap-10">
          {/* Left Editorial Headline + Single Command Search */}
          <div className="flex-1 min-w-0 max-w-2xl space-y-4">
            <div className="space-y-1.5">
              <p className="text-xs font-medium tracking-[0.16em] uppercase text-primary">
                The Cinema Atlas
              </p>
              <h1 className="font-heading text-3xl sm:text-4xl lg:text-[2.65rem] font-bold tracking-[-0.025em] text-foreground leading-[1.08]">
                BEYOND THE FRAME
              </h1>
              <p className="text-sm sm:text-[15px] text-muted-foreground max-w-xl leading-relaxed">
                Find the films that stay with you.
              </p>
            </div>

            {/* Single Unified Command Search Control */}
            <div className="space-y-2.5">
              <div className="w-full flex items-center gap-0.5 sm:gap-1.5 min-h-[50px] sm:min-h-[46px] px-2.5 sm:px-3 py-0.5 sm:py-1 rounded-xl bg-background/90 dark:bg-[#090C0D]/90 border border-border focus-within:border-primary/50 transition-colors shadow-sm">
                <form
                  onSubmit={onSearchSubmit}
                  className="flex-1 min-w-0 flex items-center gap-1 sm:gap-2"
                >
                  {isAiMode ? (
                    <SlidersHorizontal className="w-4 h-4 text-primary shrink-0 stroke-[1.75]" />
                  ) : (
                    <Search className="w-4 h-4 text-muted-foreground shrink-0 stroke-[1.75]" />
                  )}

                  <input
                    ref={searchInputRef}
                    type="text"
                    data-testid="discover-search-input"
                    value={searchQuery}
                    onChange={(e) => {
                      onSearchQueryChange(e.target.value);
                      onClearVoice();
                    }}
                    placeholder={
                      isAiMode
                        ? "Describe a mood, era, or cinema vibe..."
                        : "Search movies, directors, actors, genres, keywords..."
                    }
                    className="flex-1 min-w-0 bg-transparent text-xs sm:text-sm text-foreground placeholder:text-muted-foreground outline-none border-0"
                  />

                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => {
                        onSearchQueryChange("");
                        onClearVoice();
                      }}
                      aria-label="Clear search"
                      className="min-w-[40px] min-h-[44px] sm:min-w-0 sm:min-h-0 sm:p-1.5 rounded-lg text-muted-foreground hover:text-foreground grid place-items-center cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5 stroke-[1.75]" />
                    </button>
                  )}

                  <button
                    type="button"
                    data-testid="discover-ai-toggle"
                    aria-pressed={isAiMode}
                    onClick={onToggleAiMode}
                    title={isAiMode ? "AI Mood active" : "Enable AI Mood search"}
                    className="min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 inline-flex items-center justify-center rounded-lg cursor-pointer shrink-0 group/ai"
                  >
                    <span
                      className={cn(
                        "h-8 px-2.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors",
                        isAiMode
                          ? "bg-primary text-primary-foreground font-semibold"
                          : "bg-elevated group-hover/ai:bg-accent text-muted-foreground group-hover/ai:text-foreground"
                      )}
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5 stroke-[1.75]" />
                      <span className="hidden sm:inline">AI Mood</span>
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={onToggleVoice}
                    aria-label={isListeningVoice ? "Stop voice search" : "Voice search"}
                    aria-pressed={isListeningVoice}
                    title={isListeningVoice ? "Stop voice listening" : "Voice search"}
                    className="min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 grid place-items-center rounded-lg cursor-pointer shrink-0 group/mic"
                  >
                    <span
                      className={cn(
                        "w-8 h-8 rounded-lg grid place-items-center transition-colors",
                        isListeningVoice
                          ? "bg-rose-500 text-white animate-pulse"
                          : "text-muted-foreground group-hover/mic:text-foreground group-hover/mic:bg-elevated"
                      )}
                    >
                      <Mic className="w-4 h-4 stroke-[1.75]" />
                    </span>
                  </button>
                </form>

                <DiscoverFiltersDialog
                  pill
                  filters={filters}
                  onChange={onUpdateFilters}
                  onClear={onClearFilters}
                />
              </div>

              {/* Compact Quick Suggestions + Persisted Recent Searches */}
              <div className="flex flex-wrap items-center gap-x-1.5 gap-y-2 sm:gap-y-1.5 text-xs text-muted-foreground">
                {recentSearches.length > 0 && (
                  <>
                    <span className="mr-0.5 text-foreground/80">Recent:</span>
                    {recentSearches.slice(0, 3).map((recent) => (
                      <button
                        key={`recent-${recent}`}
                        type="button"
                        onClick={() => onQuickQuery(recent, false)}
                        className="min-h-[40px] sm:min-h-0 inline-flex items-center rounded-md cursor-pointer group/chip"
                      >
                        <span className="px-2.5 py-1.5 sm:py-1 rounded-md bg-primary/10 border border-primary/25 group-hover/chip:border-primary/50 text-xs text-primary transition-colors">
                          {recent}
                        </span>
                      </button>
                    ))}
                    {onClearRecentSearches && (
                      <button
                        type="button"
                        onClick={onClearRecentSearches}
                        aria-label="Clear recent searches"
                        className="min-h-[40px] sm:min-h-0 px-2 py-1 text-[11px] text-muted-foreground hover:text-foreground cursor-pointer mr-1 inline-flex items-center"
                      >
                        Clear
                      </button>
                    )}
                  </>
                )}
                <span className="mr-0.5">Index prompts:</span>
                {SEARCH_HINTS.map((hint) => (
                  <button
                    key={hint.label}
                    type="button"
                    onClick={() => onQuickQuery(hint.query, hint.ai)}
                    className="min-h-[40px] sm:min-h-0 inline-flex items-center rounded-md cursor-pointer group/hint"
                  >
                    <span className="px-2.5 py-1.5 sm:py-1 rounded-md bg-background/70 dark:bg-[#171F1C]/80 group-hover/hint:bg-accent border border-border text-xs text-muted-foreground group-hover/hint:text-foreground transition-colors">
                      {hint.label}
                    </span>
                  </button>
                ))}
              </div>

              {(voiceError || voiceStatusText) && (
                <div
                  role="status"
                  className={cn(
                    "flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs border",
                    voiceError
                      ? "bg-rose-500/10 border-rose-500/30 text-rose-400"
                      : "bg-primary/10 border-primary/30 text-primary"
                  )}
                >
                  <span className="inline-flex items-center gap-2 min-w-0">
                    {voiceError ? (
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    ) : (
                      <span className="w-2 h-2 rounded-full bg-primary animate-ping shrink-0" />
                    )}
                    <span className="truncate">{voiceError || voiceStatusText}</span>
                  </span>
                  <button
                    type="button"
                    onClick={onClearVoice}
                    aria-label="Dismiss voice alert"
                    className="opacity-75 hover:opacity-100 cursor-pointer shrink-0"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Right Archival Poster Triptych Composition (Real TMDB Artwork) */}
          {collageMovies.length >= 3 && (
            <div
              aria-label="Featured Atlas Stills"
              className="hidden md:flex items-center justify-end gap-3 shrink-0"
            >
              {collageMovies.map((m, idx) => {
                const yr = formatYear(m.release_date);
                return (
                  <button
                    key={m.tmdb_id || m.id}
                    type="button"
                    onClick={() => onOpenMovie(m)}
                    title={`${m.title}${yr ? ` (${yr})` : ""}`}
                    className={cn(
                      "group relative w-[106px] xl:w-[122px] aspect-[2/3] rounded-xl overflow-hidden bg-[#171F1C] border border-[rgba(233,231,222,0.14)] shadow-[0_14px_34px_rgba(0,0,0,0.5)] transition-transform duration-200 hover:-translate-y-1 cursor-pointer text-left",
                      idx === 1 && "translate-y-3",
                      idx === 2 && "-translate-y-1.5"
                    )}
                  >
                    <ProxiedImage
                      src={`/api/image?path=${encodeURIComponent(m.poster_path || "")}&w=342`}
                      alt={m.title}
                      loading="eager"
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#090C0D]/90 via-transparent to-transparent opacity-80" />
                    <span className="absolute bottom-2 left-2 right-2 text-[11px] font-medium text-[#E9E7DE] truncate">
                      {m.title}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Category Selector Rail — Clean Architectural Underline Pills */}
      <div className="relative flex items-center">
        {catCanScrollLeft && (
          <button
            type="button"
            onClick={() => scrollCategories("left")}
            aria-label="Scroll categories left"
            className="hidden sm:grid place-items-center absolute left-0 top-1/2 -translate-y-1/2 z-10 w-7 h-7 rounded-lg bg-elevated border border-border text-foreground hover:text-primary transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
        )}
        <div
          ref={categoryRailRef}
          onScroll={updateCategoryScrollButtons}
          aria-label="Atlas Categories"
          className={cn(
            "flex items-center gap-1 overflow-x-auto no-scrollbar py-1 scroll-smooth border-b border-border w-full",
            catCanScrollLeft && "sm:pl-9",
            catCanScrollRight && "pr-9"
          )}
        >
          {categories.map((cat) => {
            const active = selectedCategory === cat.id;
            const CatIcon = cat.icon;
            return (
              <button
                key={cat.id}
                type="button"
                aria-pressed={active}
                onClick={() => onSelectCategory(cat.id)}
                className={cn(
                  "relative inline-flex items-center gap-1.5 px-3 py-2.5 sm:py-2 min-h-[44px] sm:min-h-0 rounded-t-lg text-xs sm:text-[13px] font-medium whitespace-nowrap transition-colors cursor-pointer shrink-0",
                  active
                    ? "text-primary bg-primary/[0.07]"
                    : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
                )}
              >
                <CatIcon className="w-3.5 h-3.5 shrink-0" />
                <span>{cat.label}</span>
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-2 bottom-0 h-[2px] bg-primary rounded-full"
                  />
                )}
              </button>
            );
          })}
        </div>
        {catCanScrollRight && (
          <button
            type="button"
            onClick={() => scrollCategories("right")}
            aria-label="Scroll categories right"
            className="grid place-items-center absolute right-0 top-1/2 -translate-y-1/2 z-10 w-7 h-7 rounded-lg bg-elevated border border-border text-foreground hover:text-primary transition-colors cursor-pointer"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </section>
  );
}
