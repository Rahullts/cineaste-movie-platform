"use client";

import * as React from "react";
import { Check, Share2 } from "lucide-react";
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
  searchQuery?: string;
  onSearchQueryChange?: (val: string) => void;
  onSearchSubmit?: (e: React.FormEvent) => void;
  onQuickQuery?: (query: string, ai?: boolean) => void;
  isAiMode?: boolean;
  onToggleAiMode?: () => void;
  searchInputRef?: React.RefObject<HTMLInputElement | null>;
  isListeningVoice?: boolean;
  voiceError?: string | null;
  voiceStatusText?: string | null;
  onToggleVoice?: () => void;
  onClearVoice?: () => void;
  filters: DiscoverFilterState;
  onUpdateFilters: (updated: Partial<DiscoverFilterState>) => void;
  onClearFilters: () => void;
  onOpenMovie?: (movie: Movie) => void;
  recentSearches?: string[];
  onClearRecentSearches?: () => void;
}

/**
 * Discover Header — editorial title, Filters trigger, Share trigger, and category underline bar.
 * Inline search bar removed because the global header Search Veil is now present on every page.
 */
export function AtlasHeroSearch({
  categories,
  selectedCategory,
  onSelectCategory,
  filters,
  onUpdateFilters,
  onClearFilters,
}: AtlasHeroSearchProps) {
  const [shareCopied, setShareCopied] = React.useState(false);
  const handleShareDiscover = async () => {
    const url =
      typeof window !== "undefined"
        ? window.location.href
        : "https://cineaste-cinema.onrender.com/discover";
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
    <section aria-label="Discover Cinema" className="relative z-20 pt-2 space-y-5">
      {/* Minimalist Architectural Header + Filter & Share Controls Only */}
      <div className="relative z-30 w-full flex items-center justify-between gap-4">
        <div className="space-y-0.5 min-w-0">
          <h1 className="font-heading text-2xl sm:text-3xl font-bold tracking-[-0.03em] text-foreground leading-none">
            Discover
          </h1>
          <p className="text-xs text-muted-foreground">
            Curated index of global, classic &amp; Indian cinema
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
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
            {shareCopied ? (
              <Check className="w-4 h-4 text-primary" />
            ) : (
              <Share2 className="w-4 h-4" />
            )}
          </button>
        </div>
      </div>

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
