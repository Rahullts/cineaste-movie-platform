"use client";

import * as React from "react";
import { X, ChevronLeft, ChevronRight, AlertCircle } from "lucide-react";
import {
  CinematicSearchEmblem,
  CinematicVoiceWaveIcon,
  CinematicAiMoodIcon,
} from "@/components/icons/cinematic-icons";
import { DiscoverFiltersDialog } from "@/components/discover/discover-filters-dialog";
import type { DiscoverFilterState } from "@/lib/constants/discover-filters";
import { cn } from "@/lib/utils";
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
  artworkPool?: Movie[];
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
  onOpenMovie?: (movie: Movie) => void;
  recentSearches?: string[];
  onClearRecentSearches?: () => void;
}

const SEARCH_HINTS = [
  { label: "Tamil Cinema", query: "Tamil", ai: true },
  { label: "90s Mystery", query: "90s mystery", ai: true },
  { label: "Sci-Fi", query: "Science Fiction", ai: false },
  { label: "Oppenheimer", query: "Oppenheimer", ai: false },
  { label: "Noir Thrillers", query: "atmospheric neo-noir thriller", ai: true },
  { label: "Malayalam Drama", query: "Malayalam", ai: true },
];

export function AtlasHeroSearch({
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
  }, [updateCategoryScrollButtons, categories.length]);

  const scrollCategories = (direction: "left" | "right") => {
    const el = categoryRailRef.current;
    if (!el) return;
    el.scrollBy({
      left: direction === "left" ? -320 : 320,
      behavior: "smooth",
    });
  };

  return (
    <section aria-label="Discover Cinema" className="relative pt-0 space-y-2.5 sm:space-y-3">
      {/* Centered Airy Editorial Header + Floating Search Bar */}
      <div className="relative z-10 max-w-4xl mx-auto text-center space-y-2 sm:space-y-2.5">
        <div className="space-y-0.5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-primary">
            Curated Film Moodboard
          </p>
          <h1 className="font-heading font-bold text-2xl sm:text-4xl lg:text-[2.5rem] tracking-[-0.03em] leading-[1.08] text-foreground">
            Discover Cinema Visually
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground max-w-2xl mx-auto">
            Browse posters, director styles, regional waves, and visual atmospheres—pin films straight to your watchlist.
          </p>
        </div>

        {/* Floating Pill Search Bar + Detached Filter Pill */}
        <div className="flex items-center gap-2 sm:gap-2.5 max-w-3xl mx-auto text-left">
          <form
            onSubmit={onSearchSubmit}
            className="flex-1 min-w-0 flex items-center gap-1.5 sm:gap-2 rounded-full bg-card dark:bg-[#13151F] border-0 pl-4 sm:pl-5 pr-1.5 sm:pr-2 py-1.5 shadow-[0_14px_38px_-10px_rgba(0,0,0,0.55)] transition-all focus-within:ring-2 focus-within:ring-primary/45"
          >
            <CinematicSearchEmblem
              size={18}
              className={cn(
                "shrink-0 transition-colors",
                isAiMode ? "text-primary" : "text-primary/85"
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
                  ? "Describe a mood, color palette, or era..."
                  : "Search films, directors, aesthetics, or actors..."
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
                  "h-8 sm:h-9 px-3 sm:px-3.5 rounded-full text-xs font-medium inline-flex items-center gap-1.5 transition-all",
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
                  "w-8 h-8 sm:w-9 sm:h-9 rounded-full grid place-items-center transition-all",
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

        {/* Borderless Mood Tags + Recent Queries */}
        <div className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2 text-xs text-muted-foreground">
          {recentSearches.length > 0 && (
            <>
              <span className="text-[11px] font-medium text-foreground/75 mr-0.5">Recent:</span>
              {recentSearches.slice(0, 3).map((recent) => (
                <button
                  key={`recent-${recent}`}
                  type="button"
                  onClick={() => onQuickQuery(recent, false)}
                  className="min-h-[40px] sm:min-h-0 inline-flex items-center rounded-full cursor-pointer group/chip"
                >
                  <span className="px-3 py-1 rounded-full bg-primary/14 group-hover/chip:bg-primary group-hover/chip:text-primary-foreground text-xs text-primary font-medium transition-colors">
                    {recent}
                  </span>
                </button>
              ))}
              {onClearRecentSearches && (
                <button
                  type="button"
                  onClick={onClearRecentSearches}
                  aria-label="Clear recent searches"
                  className="min-h-[40px] sm:min-h-0 px-2 py-1 text-[11px] text-muted-foreground hover:text-foreground cursor-pointer inline-flex items-center"
                >
                  Clear
                </button>
              )}
              <span className="text-foreground/25 mx-0.5 hidden sm:inline" aria-hidden="true">•</span>
            </>
          )}

          {SEARCH_HINTS.map((hint) => (
            <button
              key={hint.label}
              type="button"
              onClick={() => onQuickQuery(hint.query, hint.ai)}
              className="min-h-[40px] sm:min-h-0 inline-flex items-center rounded-full cursor-pointer group/hint"
            >
              <span className="px-3 py-1 rounded-full bg-secondary/70 group-hover/hint:bg-primary group-hover/hint:text-primary-foreground text-xs text-foreground/80 font-medium transition-colors">
                {hint.label}
              </span>
            </button>
          ))}
        </div>

        {(voiceError || voiceStatusText) && (
          <div
            role="status"
            className={cn(
              "max-w-lg mx-auto flex items-center justify-between gap-2 px-4 py-2 rounded-full text-xs border-0 shadow-sm",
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

      {/* Category & Vibe Selector Rail — Borderless Floating Pills */}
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
          aria-label="Discover Categories"
          className={cn(
            "flex items-center justify-start xl:justify-center gap-2 overflow-x-auto no-scrollbar py-0.5 scroll-smooth w-full",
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
                  "relative inline-flex items-center gap-1.5 px-4 py-2 min-h-[44px] sm:min-h-0 rounded-full text-xs sm:text-[13px] font-medium whitespace-nowrap border-0 transition-all cursor-pointer shrink-0",
                  active
                    ? "bg-primary text-primary-foreground shadow-[0_6px_18px_-4px_rgba(0,214,100,0.4)] font-semibold"
                    : "bg-secondary/65 hover:bg-secondary text-muted-foreground hover:text-foreground"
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
      {/* Subtle Ambient Canvas Highlight placed after flow children so space-y doesn't add top margin */}
      <div
        aria-hidden="true"
        className="pointer-events-none !mt-0 absolute -top-16 left-1/2 -translate-x-1/2 w-[min(92vw,760px)] h-40 rounded-full bg-primary/[0.06] blur-[100px]"
      />
    </section>
  );
}
