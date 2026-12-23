"use client";

import * as React from "react";
import { Check, Share2, X, AlertCircle } from "lucide-react";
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
  const [shareCopied, setShareCopied] = React.useState(false);
  const handleShareDiscover = async () => {
    const url = typeof window !== "undefined" ? window.location.href : "https://cineaste-cinema.onrender.com/discover";
    try {
      if (navigator.share) {
        await navigator.share({ title: "Cineaste — Discover", url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setShareCopied(true);
      window.setTimeout(() => setShareCopied(false), 1800);
    } catch {}
  };

  return (
    <section
      aria-label="Discover Cinema"
      className="relative z-20 pt-2 space-y-5"
    >
      {/* Minimalist Architectural Header + Flat Hairline Search */}
      <div className="relative z-30 w-full flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-0.5 shrink-0">
          <h1 className="font-heading text-2xl sm:text-3xl font-bold tracking-[-0.03em] text-foreground leading-none">
            Discover
          </h1>
          <p className="text-xs text-muted-foreground">
            Curated index of global, classic &amp; Indian cinema
          </p>
        </div>

        <div className="w-full md:max-w-[540px] flex items-center gap-2">
          <form
            onSubmit={onSearchSubmit}
            className="flex-1 min-w-0 h-10 flex items-center gap-1.5 rounded-full bg-card pl-3.5 pr-1 transition-colors focus-within:ring-2 focus-within:ring-ring/40"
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

          <button
            type="button"
            onClick={handleShareDiscover}
            aria-label={shareCopied ? "Link copied" : "Share Discover page"}
            title={shareCopied ? "Link copied" : "Share Discover"}
            className="h-10 w-10 rounded-full bg-card hover:bg-elevated text-muted-foreground hover:text-foreground grid place-items-center transition-colors cursor-pointer shrink-0"
          >
            {shareCopied ? <Check className="w-4 h-4 text-primary" /> : <Share2 className="w-4 h-4" />}
          </button>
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

      {/* Clean Editorial Underline Index Bar (wraps cleanly on narrower laptops, scrolls only on small phones) */}
      <div
        role="group"
        aria-label="Discover Categories"
        className="relative z-10 flex flex-nowrap md:flex-wrap items-center justify-start gap-x-4 lg:gap-x-5 xl:gap-x-6 gap-y-2 overflow-x-auto md:overflow-visible no-scrollbar w-full pb-1"
      >
        {categories.map((cat) => {
          const active = selectedCategory === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              aria-pressed={active}
              onClick={() => onSelectCategory(cat.id)}
              className={cn(
                "relative shrink-0 pb-2 text-xs whitespace-nowrap transition-colors cursor-pointer",
                active
                  ? "text-foreground font-semibold"
                  : "text-muted-foreground hover:text-foreground font-medium"
              )}
            >
              {cat.label}
              {active && (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-0 bottom-0 h-[1.5px] bg-primary rounded-full"
                />
              )}
            </button>
          );
        })}
      </div>
    </section>
  );
}
