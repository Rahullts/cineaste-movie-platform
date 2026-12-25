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
    <section aria-label="Discover Cinema" className="relative z-20 pt-3 sm:pt-5 space-y-5">
      {/* Minimalist Architectural Header + Frosted Filters & Share Pills */}
      <div className="relative z-30 w-full flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="flex flex-wrap items-baseline gap-x-2.5 font-heading text-[34px] sm:text-[42px] font-extrabold tracking-tight text-foreground leading-none">
            <span>Discover</span>
            <span className="font-serif italic font-normal text-[40px] sm:text-[50px] text-foreground/90 tracking-normal">
              Cinema
            </span>
          </h1>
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
            className="inline-flex items-center gap-2 rounded-full bg-white/[0.06] hover:bg-white/[0.11] text-foreground/90 hover:text-foreground px-4 h-10 text-xs font-semibold backdrop-blur-md transition-colors cursor-pointer shrink-0"
          >
            {shareCopied ? (
              <Check className="w-3.5 h-3.5 text-emerald-400" />
            ) : (
              <Share2 className="w-3.5 h-3.5" />
            )}
            <span>{shareCopied ? "Copied" : "Share"}</span>
          </button>
        </div>
      </div>

      {/* Seamless Borderless Pill Index Strip */}
      <nav
        role="group"
        aria-label="Discover Categories"
        className="relative z-10 flex items-center gap-2 overflow-x-auto no-scrollbar w-full py-1"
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
                "shrink-0 rounded-full px-4 py-2 text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer",
                active
                  ? "bg-foreground text-background"
                  : "bg-[#0F1420] text-[#9BA4B8] hover:bg-[#171E2E] hover:text-foreground"
              )}
            >
              {cat.label}
            </button>
          );
        })}
      </nav>
    </section>
  );
}
