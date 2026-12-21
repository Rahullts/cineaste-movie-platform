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

export function AtlasHeroSearch({
  categories,
  selectedCategory,
  onSelectCategory,
  searchQuery,
  onSearchQueryChange,
  onSearchSubmit,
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
}: AtlasHeroSearchProps) {
  return (
    <section
      aria-label="Discover Cinema"
      className="relative z-20 pt-2 pb-4 border-b border-border/60 space-y-3.5"
    >
      {/* Editorial Zine Masthead + Glass Command Search */}
      <div className="relative z-30 w-full flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1 shrink-0">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-primary/15 text-primary ring-1 ring-primary/25 text-[10px] font-bold uppercase tracking-[0.16em]">
              <span className="relative flex h-1.5 w-1.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75" />
                <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-primary" />
              </span>
              Live Index
            </span>
            <span className="text-[11px] font-medium text-muted-foreground hidden sm:inline">
              Global &amp; Indian cinema pulse
            </span>
          </div>
          <h1 className="font-heading text-3xl sm:text-4xl font-extrabold tracking-[-0.035em] text-foreground leading-none">
            Discover<span className="text-primary">.</span>
          </h1>
        </div>

        <div className="w-full lg:max-w-[540px] flex items-center gap-2">
          <form
            onSubmit={onSearchSubmit}
            className="flex-1 min-w-0 h-11 flex items-center gap-1.5 rounded-2xl bg-card/90 backdrop-blur-xl border border-border/80 dark:border-white/10 pl-3.5 sm:pl-4 pr-1.5 shadow-[0_14px_34px_-14px_rgba(5,8,15,0.5)] transition-all focus-within:ring-2 focus-within:ring-primary/45 focus-within:border-primary/60"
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
                  ? "Describe a mood or era..."
                  : "Search films or people..."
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
                "relative inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[38px] md:min-h-0 rounded-xl text-[11px] font-medium whitespace-nowrap border transition-all cursor-pointer shrink-0 hover:-translate-y-0.5",
                active
                  ? "bg-primary border-primary text-primary-foreground shadow-[0_8px_20px_-6px_rgba(0,220,104,0.45)] font-bold"
                  : "bg-card/85 border-border/60 dark:border-white/[0.06] hover:border-primary/40 hover:bg-elevated text-muted-foreground hover:text-foreground"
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
