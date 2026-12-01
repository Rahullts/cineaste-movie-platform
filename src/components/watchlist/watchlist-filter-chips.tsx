"use client";

import * as React from "react";
import { X, RotateCcw } from "lucide-react";
import { getMovieLanguageLabel } from "@/lib/library-metadata";
import type { FilterState } from "./watchlist-filter-tray";

interface WatchlistFilterChipsProps {
  search: string;
  onClearSearch: () => void;
  filters: FilterState;
  onRemoveFilter: (key: keyof FilterState) => void;
  onClearAll: () => void;
  totalFilteredCount: number;
}

const RUNTIME_LABELS: Record<string, string> = {
  short: "≤ 90 min",
  medium: "90–150 min",
  long: "150+ min",
};

const STATUS_LABELS: Record<string, string> = {
  watchlist: "In Watchlist",
  watched: "Watched",
  favorites: "Favorites",
};

const ADDED_LABELS: Record<string, string> = {
  this_month: "Added This Month",
  this_year: "Added This Year",
};

/**
 * Cineaste Removable Filter Chips Bar
 * Displays active filters as clean, removable chips below the toolbar.
 */
export function WatchlistFilterChips({
  search,
  onClearSearch,
  filters,
  onRemoveFilter,
  onClearAll,
  totalFilteredCount,
}: WatchlistFilterChipsProps) {
  const activeChips: { id: string; label: string; onRemove: () => void }[] = [];

  if (search.trim()) {
    activeChips.push({
      id: "search",
      label: `Search: "${search}"`,
      onRemove: onClearSearch,
    });
  }

  if (filters.genre) {
    activeChips.push({
      id: "genre",
      label: `Genre: ${filters.genre}`,
      onRemove: () => onRemoveFilter("genre"),
    });
  }

  if (filters.language) {
    const langLabel =
      filters.language === "indian"
        ? "Indian Regional Cinema"
        : getMovieLanguageLabel(filters.language) || filters.language.toUpperCase();
    activeChips.push({
      id: "language",
      label: `Language: ${langLabel}`,
      onRemove: () => onRemoveFilter("language"),
    });
  }

  if (filters.year) {
    activeChips.push({
      id: "year",
      label: `Year: ${filters.year}`,
      onRemove: () => onRemoveFilter("year"),
    });
  }

  if (filters.status) {
    activeChips.push({
      id: "status",
      label: `Status: ${STATUS_LABELS[filters.status] || filters.status}`,
      onRemove: () => onRemoveFilter("status"),
    });
  }

  if (filters.runtime) {
    activeChips.push({
      id: "runtime",
      label: `Runtime: ${RUNTIME_LABELS[filters.runtime] || filters.runtime}`,
      onRemove: () => onRemoveFilter("runtime"),
    });
  }

  if (filters.minRating) {
    activeChips.push({
      id: "minRating",
      label: `Rating: ${filters.minRating}+ ★`,
      onRemove: () => onRemoveFilter("minRating"),
    });
  }

  if (filters.addedWindow) {
    activeChips.push({
      id: "addedWindow",
      label: ADDED_LABELS[filters.addedWindow] || filters.addedWindow,
      onRemove: () => onRemoveFilter("addedWindow"),
    });
  }

  if (activeChips.length === 0) return null;

  return (
    <div className="flex flex-wrap items-center gap-2 pt-1 animate-fadeIn">
      <span className="text-sm text-muted-foreground font-mono mr-1">
        Active ({activeChips.length}):
      </span>

      {activeChips.map((chip) => (
        <span
          key={chip.id}
          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-secondary dark:bg-[#181820] border-0 text-sm text-foreground transition group"
        >
          <span>{chip.label}</span>
          <button
            type="button"
            onClick={chip.onRemove}
            className="w-4 h-4 rounded-full flex items-center justify-center text-muted-foreground hover:text-primary hover:bg-white/10 transition cursor-pointer"
            title="Remove filter"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </span>
      ))}

      {activeChips.length > 1 && (
        <button
          type="button"
          onClick={onClearAll}
          className="inline-flex items-center gap-1 text-sm text-primary hover:underline ml-1 font-medium transition cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Clear All
        </button>
      )}

      <span className="text-xs sm:text-sm text-muted-foreground font-mono ml-auto hidden sm:inline">
        Showing {totalFilteredCount} matching films
      </span>
    </div>
  );
}
