"use client";

import * as React from "react";
import {
  X,
  ChevronLeft,
  ChevronRight,
  AlertCircle,
} from "lucide-react";
import {
  CinematicSearchEmblem,
  CinematicVoiceWaveIcon,
  CinematicAiMoodIcon,
} from "@/components/icons/cinematic-icons";
import { DiscoverFiltersDialog } from "@/components/discover/discover-filters-dialog";
import { ProxiedImage } from "@/components/ui/proxied-image";
import { TiltCard3D } from "@/components/ui/tilt-card-3d";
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

  const collageMovies = React.useMemo(
    () => artworkPool.filter((m) => Boolean(m.poster_path)).slice(0, 3),
    [artworkPool]
  );
  const backdropMovie = collageMovies[0] || artworkPool[0];

  return (
    <section aria-label="The Cinema Atlas Opening" className="space-y-5">
      {/* Deep Cinematic Dark Stage (borderless tonal depth matching #0A0B0F / #101118) */}
      <div className="relative rounded-[32px] bg-gradient-to-br from-[#FFFFFF] via-[#F6F7FB] to-[#EAEEF6] dark:from-[#101118] dark:via-[#0A0B0F] dark:to-[#131722] border-0 shadow-[0_24px_60px_-14px_rgba(0,0,0,0.45)] overflow-hidden">
        {(backdropMovie?.backdrop_path || backdropMovie?.poster_path) && (
          <img
            src={`/api/image?path=${encodeURIComponent(
              backdropMovie.backdrop_path || backdropMovie.poster_path || ""
            )}&w=1280`}
            alt=""
            aria-hidden="true"
            className="absolute inset-0 w-full h-full object-cover object-center opacity-[0.14] dark:opacity-[0.22] scale-105 pointer-events-none select-none"
          />
        )}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#F6F7FB]/92 via-[#F6F7FB]/75 to-transparent dark:from-[#0A0B0F]/90 dark:via-[#0A0B0F]/75 pointer-events-none"
        />

        <div className="relative z-10 p-5 sm:p-8 lg:p-10 flex flex-col lg:flex-row lg:items-center justify-between gap-8 lg:gap-12">
          {/* Left Headline + Borderless Floating Search Bar */}
          <div className="flex-1 min-w-0 max-w-2xl space-y-4">
            <div className="space-y-1.5">
              <p className="text-xs font-semibold tracking-[0.18em] uppercase text-primary">
                The Cinema Atlas
              </p>
              <h1 className="font-heading text-3xl sm:text-4xl lg:text-[2.75rem] font-extrabold tracking-[-0.025em] text-foreground leading-[1.06]">
                BEYOND THE FRAME
              </h1>
              <p className="text-sm sm:text-[15px] text-muted-foreground max-w-xl leading-relaxed">
                Find the films that stay with you.
              </p>
            </div>

            {/* Borderless Floating Unified Search Bar */}
            <div className="space-y-3">
              <div className="w-full flex items-center gap-1 sm:gap-2 min-h-[52px] sm:min-h-[50px] px-3 sm:px-4 py-1 rounded-full bg-white/95 dark:bg-[#101118]/95 border-0 shadow-[0_14px_34px_-8px_rgba(0,0,0,0.35)] focus-within:shadow-[0_18px_42px_-8px_var(--primary-glow)] transition-shadow">
                <form
                  onSubmit={onSearchSubmit}
                  className="flex-1 min-w-0 flex items-center gap-1.5 sm:gap-2.5"
                >
                  <CinematicSearchEmblem
                    size={18}
                    className={cn(
                      "shrink-0 transition-colors",
                      isAiMode ? "text-primary" : "text-primary/80"
                    )}
                  />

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
                      className="min-w-[40px] min-h-[44px] sm:min-w-0 sm:min-h-0 sm:p-1.5 rounded-full text-muted-foreground hover:text-foreground grid place-items-center cursor-pointer"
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
                    className="min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 inline-flex items-center justify-center rounded-full cursor-pointer shrink-0 group/ai"
                  >
                    <span
                      className={cn(
                        "h-8 px-3 rounded-full text-xs font-medium inline-flex items-center gap-1.5 transition-all",
                        isAiMode
                          ? "bg-primary text-primary-foreground font-semibold shadow-sm"
                          : "bg-secondary group-hover/ai:bg-accent text-muted-foreground group-hover/ai:text-foreground"
                      )}
                    >
                      <CinematicAiMoodIcon size={15} />
                      <span className="hidden sm:inline">AI Mood</span>
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={onToggleVoice}
                    aria-label={isListeningVoice ? "Stop voice search" : "Voice search"}
                    aria-pressed={isListeningVoice}
                    title={isListeningVoice ? "Stop voice listening" : "Voice search"}
                    className="min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 grid place-items-center rounded-full cursor-pointer shrink-0 group/mic"
                  >
                    <span
                      className={cn(
                        "w-8 h-8 rounded-full grid place-items-center transition-all",
                        isListeningVoice
                          ? "bg-rose-500 text-white animate-pulse shadow-md"
                          : "text-muted-foreground group-hover/mic:text-primary group-hover/mic:bg-secondary"
                      )}
                    >
                      <CinematicVoiceWaveIcon size={17} />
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

              {/* Compact Quick Suggestions + Persisted Recent Searches (Zero Borders) */}
              <div className="flex flex-wrap items-center gap-x-2 gap-y-2 text-xs text-muted-foreground">
                {recentSearches.length > 0 && (
                  <>
                    <span className="mr-0.5 text-foreground/80 font-medium">Recent:</span>
                    {recentSearches.slice(0, 3).map((recent) => (
                      <button
                        key={`recent-${recent}`}
                        type="button"
                        onClick={() => onQuickQuery(recent, false)}
                        className="min-h-[40px] sm:min-h-0 inline-flex items-center rounded-full cursor-pointer group/chip"
                      >
                        <span className="px-3 py-1 rounded-full bg-primary/15 group-hover/chip:bg-primary group-hover/chip:text-primary-foreground text-xs text-primary font-medium transition-colors shadow-sm">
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
                <span className="mr-0.5 font-medium">Index prompts:</span>
                {SEARCH_HINTS.map((hint) => (
                  <button
                    key={hint.label}
                    type="button"
                    onClick={() => onQuickQuery(hint.query, hint.ai)}
                    className="min-h-[40px] sm:min-h-0 inline-flex items-center rounded-full cursor-pointer group/hint"
                  >
                    <span className="px-3 py-1 rounded-full bg-white/85 dark:bg-white/10 group-hover/hint:bg-primary group-hover/hint:text-primary-foreground text-xs text-foreground/85 font-medium transition-all shadow-sm">
                      {hint.label}
                    </span>
                  </button>
                ))}
              </div>

              {(voiceError || voiceStatusText) && (
                <div
                  role="status"
                  className={cn(
                    "flex items-center justify-between gap-2 px-3.5 py-2 rounded-full text-xs border-0 shadow-sm",
                    voiceError
                      ? "bg-rose-500/15 text-rose-600 dark:text-rose-300"
                      : "bg-primary/15 text-primary font-medium"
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

          {/* Right 3D Sculptural Mixed-Shape Triptych (Circle + Arch + Notched Collector Plate) */}
          {collageMovies.length >= 3 && (
            <div
              aria-label="Featured Atlas Stills"
              className="hidden md:flex items-center justify-end gap-4 shrink-0 py-2"
            >
              {collageMovies.map((m, idx) => {
                const yr = formatYear(m.release_date);
                const plateShapeClass =
                  idx === 0
                    ? "w-[104px] xl:w-[116px] aspect-square rounded-full -translate-y-2 -rotate-3 cinema-shape-disc-shadow"
                    : idx === 1
                      ? "w-[122px] xl:w-[138px] aspect-[3/4] cinema-arch-frame translate-y-2 z-10 shadow-[0_24px_48px_-12px_rgba(232,78,39,0.28)]"
                      : "w-[108px] xl:w-[120px] aspect-[4/5] cinema-notched-frame -translate-y-1 rotate-3 shadow-[0_18px_38px_-10px_rgba(110,52,24,0.22)]";
                return (
                  <TiltCard3D key={m.tmdb_id || m.id} maxTilt={11} hoverScale={1.06}>
                    <button
                      type="button"
                      onClick={() => onOpenMovie(m)}
                      title={`${m.title}${yr ? ` (${yr})` : ""}`}
                      className={cn(
                        "group relative overflow-hidden bg-elevated border-0 cursor-pointer text-left block",
                        plateShapeClass
                      )}
                    >
                      <ProxiedImage
                        src={`/api/image?path=${encodeURIComponent(m.poster_path || "")}&w=342`}
                        alt={m.title}
                        loading="eager"
                        className="w-full h-full object-cover object-[center_22%] transition-transform duration-300 group-hover:scale-105"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent opacity-80" />
                      <span
                        className={cn(
                          "absolute bottom-2.5 left-2.5 right-2.5 text-[11px] font-medium text-white truncate",
                          idx === 0 && "text-center px-2"
                        )}
                      >
                        {m.title}
                      </span>
                    </button>
                  </TiltCard3D>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Category Selector Rail — Borderless Floating Pill Track */}
      <div className="relative flex items-center">
        {catCanScrollLeft && (
          <button
            type="button"
            onClick={() => scrollCategories("left")}
            aria-label="Scroll categories left"
            className="hidden sm:grid place-items-center absolute left-0 top-1/2 -translate-y-1/2 z-10 w-8 h-8 rounded-full bg-card shadow-md text-foreground hover:text-primary transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
        )}
        <div
          ref={categoryRailRef}
          onScroll={updateCategoryScrollButtons}
          aria-label="Atlas Categories"
          className={cn(
            "flex items-center gap-2 overflow-x-auto no-scrollbar py-1.5 scroll-smooth w-full",
            catCanScrollLeft && "sm:pl-10",
            catCanScrollRight && "pr-10"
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
                  "relative inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[44px] sm:min-h-0 rounded-full text-xs sm:text-[13px] font-medium whitespace-nowrap transition-all cursor-pointer shrink-0",
                  active
                    ? "bg-primary text-primary-foreground shadow-sm font-semibold"
                    : "bg-secondary/75 hover:bg-secondary text-muted-foreground hover:text-foreground"
                )}
              >
                <CatIcon className="w-3.5 h-3.5 shrink-0" />
                <span>{cat.label}</span>
              </button>
            );
          })}
        </div>
        {catCanScrollRight && (
          <button
            type="button"
            onClick={() => scrollCategories("right")}
            aria-label="Scroll categories right"
            className="grid place-items-center absolute right-0 top-1/2 -translate-y-1/2 z-10 w-8 h-8 rounded-full bg-card shadow-md text-foreground hover:text-primary transition-colors cursor-pointer"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </section>
  );
}
