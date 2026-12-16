"use client";

import * as React from "react";
import { X, AlertCircle } from "lucide-react";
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
  return (
    <section aria-label="Discover Cinema" className="relative z-20 pt-1 space-y-3">
      {/* Full-Width Edge-Aligned Discover Toolbar (Left: Page Identity, Right: Compact Search + Filters) */}
      <div className="relative z-30 w-full flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3.5 lg:gap-6">
        <div className="space-y-0.5 min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-primary">
            Curated Film Discovery
          </p>
          <h1 className="font-heading font-bold text-2xl sm:text-[1.75rem] tracking-[-0.025em] leading-[1.12] text-foreground">
            Discover Cinema
          </h1>
          <p className="text-xs sm:text-[13px] text-muted-foreground">
            Browse global waves, director aesthetics, and hidden gems.
          </p>
        </div>

        {/* Reduced-Size Search Pill + Pixel-Aligned Filter Pill */}
        <div className="w-full lg:w-[460px] xl:w-[500px] shrink-0 flex items-center gap-2">
          <form
            onSubmit={onSearchSubmit}
            className="flex-1 min-w-0 h-11 flex items-center gap-1.5 rounded-full bg-card dark:bg-[#13151F] border border-black/[0.08] dark:border-white/[0.08] pl-3.5 sm:pl-4 pr-1.5 shadow-[0_10px_28px_-10px_rgba(0,0,0,0.45)] transition-all focus-within:ring-2 focus-within:ring-primary/45 focus-within:border-primary/40"
          >
            <CinematicSearchEmblem
              size={16}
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
                  ? "Describe a mood, color, or era..."
                  : "Search films, directors, moods..."
              }
              className="flex-1 min-w-0 bg-transparent text-xs sm:text-[13px] text-foreground placeholder:text-muted-foreground outline-none border-0"
            />

            {searchQuery && (
              <button
                type="button"
                onClick={() => {
                  onSearchQueryChange("");
                  onClearVoice();
                }}
                aria-label="Clear search"
                className="w-8 h-8 rounded-full text-muted-foreground hover:text-foreground grid place-items-center cursor-pointer shrink-0"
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
              className="inline-flex items-center justify-center rounded-full cursor-pointer shrink-0 group/ai"
            >
              <span
                className={cn(
                  "h-8 px-2.5 sm:px-3 rounded-full text-xs font-medium inline-flex items-center gap-1.5 transition-all whitespace-nowrap",
                  isAiMode
                    ? "bg-primary text-primary-foreground font-semibold shadow-sm"
                    : "bg-secondary group-hover/ai:bg-accent text-muted-foreground group-hover/ai:text-foreground"
                )}
              >
                <CinematicAiMoodIcon size={14} />
                <span className="hidden sm:inline">AI Mood</span>
              </span>
            </button>

            <button
              type="button"
              onClick={onToggleVoice}
              aria-label={isListeningVoice ? "Stop voice search" : "Voice search"}
              aria-pressed={isListeningVoice}
              title={isListeningVoice ? "Stop voice listening" : "Voice search"}
              className="w-8 h-8 grid place-items-center rounded-full cursor-pointer shrink-0 group/mic"
            >
              <span
                className={cn(
                  "w-8 h-8 rounded-full grid place-items-center transition-all",
                  isListeningVoice
                    ? "bg-rose-500 text-white animate-pulse shadow-md"
                    : "text-muted-foreground group-hover/mic:text-primary group-hover/mic:bg-secondary"
                )}
              >
                <CinematicVoiceWaveIcon size={16} />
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
      </div>

      {/* Flush-Left Quick Moods & Recent Queries Strip */}
      <div className="relative z-10 flex items-center justify-start gap-1.5 sm:gap-2 overflow-x-auto sm:overflow-visible sm:flex-wrap no-scrollbar py-0.5 text-xs text-muted-foreground">
        {recentSearches.length > 0 && (
          <>
            <span className="text-[11px] font-medium text-foreground/75 shrink-0 mr-0.5">
              Recent:
            </span>
            {recentSearches.slice(0, 3).map((recent) => (
              <button
                key={`recent-${recent}`}
                type="button"
                onClick={() => onQuickQuery(recent, false)}
                className="inline-flex items-center rounded-full cursor-pointer group/chip shrink-0"
              >
                <span className="px-2.5 py-1 rounded-full bg-primary/15 group-hover/chip:bg-primary group-hover/chip:text-primary-foreground text-xs text-primary font-medium transition-colors whitespace-nowrap">
                  {recent}
                </span>
              </button>
            ))}
            {onClearRecentSearches && (
              <button
                type="button"
                onClick={onClearRecentSearches}
                aria-label="Clear recent searches"
                className="px-2 py-1 text-[11px] text-muted-foreground hover:text-foreground cursor-pointer inline-flex items-center shrink-0"
              >
                Clear
              </button>
            )}
            <span className="text-foreground/25 mx-0.5 shrink-0" aria-hidden="true">
              •
            </span>
          </>
        )}

        <span className="text-[11px] font-medium text-muted-foreground/85 shrink-0 mr-0.5">
          Try:
        </span>
        {SEARCH_HINTS.map((hint) => (
          <button
            key={hint.label}
            type="button"
            onClick={() => onQuickQuery(hint.query, hint.ai)}
            className="inline-flex items-center rounded-full cursor-pointer group/hint shrink-0"
          >
            <span className="px-2.5 py-1 rounded-full bg-secondary/75 group-hover/hint:bg-primary group-hover/hint:text-primary-foreground text-xs text-foreground/85 font-medium transition-colors whitespace-nowrap">
              {hint.label}
            </span>
          </button>
        ))}
      </div>

      {(voiceError || voiceStatusText) && (
        <div
          role="status"
          className={cn(
            "max-w-lg flex items-center justify-between gap-2 px-4 py-2 rounded-full text-xs border-0 shadow-sm",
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

      {/* Full-Width Unclipped Category & Choice Selector (Flush Left, All Options Visible on Desktop) */}
      <div
        role="group"
        aria-label="Discover Categories"
        className="relative z-10 flex flex-nowrap md:flex-wrap items-center justify-start gap-1.5 overflow-x-auto md:overflow-visible no-scrollbar py-0.5 w-full"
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
                "relative inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[38px] md:min-h-0 rounded-full text-[11.5px] sm:text-xs font-medium whitespace-nowrap border transition-all cursor-pointer shrink-0",
                active
                  ? "bg-primary border-primary text-primary-foreground shadow-[0_6px_18px_-4px_rgba(0,214,100,0.35)] font-semibold"
                  : "bg-secondary/75 border-transparent hover:bg-secondary text-muted-foreground hover:text-foreground"
              )}
            >
              <CatIcon className="w-3.5 h-3.5 shrink-0" />
              <span>{cat.label}</span>
            </button>
          );
        })}
      </div>

      {/* Subtle Ambient Canvas Highlight placed after flow children so space-y doesn't add top margin */}
      <div
        aria-hidden="true"
        className="pointer-events-none !mt-0 absolute -top-16 left-1/4 w-[min(92vw,760px)] h-40 rounded-full bg-primary/[0.05] blur-[100px]"
      />
    </section>
  );
}
