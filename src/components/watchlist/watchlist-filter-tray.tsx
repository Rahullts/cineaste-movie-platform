"use client";

import * as React from "react";
import { Heart, RotateCcw } from "lucide-react";
import { CuratedStar } from "./watchlist-icons";

export interface FilterState {
  genre: string;
  year: string;
  runtime: string;
  minRating: string;
}

export const INITIAL_FILTER_STATE: FilterState = {
  genre: "",
  year: "",
  runtime: "",
  minRating: "",
};

interface WatchlistFilterTrayProps {
  isOpen: boolean;
  filters: FilterState;
  onChange: (updated: Partial<FilterState>) => void;
  onClear: () => void;
  hasActiveFilters: boolean;
  availableGenres: string[];
  availableYears: string[];
}

/**
 * Cineaste Personal Film Archive — Collapsible Filter Tray
 * Compact dropdown selectors for Genre, Release Year, Runtime, TMDB Rating, and Favorites.
 */
export function WatchlistFilterTray({
  isOpen,
  filters,
  onChange,
  onClear,
  hasActiveFilters,
  availableGenres,
  availableYears,
}: WatchlistFilterTrayProps) {
  if (!isOpen) return null;

  return (
    <div className="rounded-2xl bg-card dark:bg-[#101118]/95 backdrop-blur-md p-4 sm:p-5 shadow-lg border-0 animate-fadeIn space-y-4">
      <div className="flex items-center justify-between text-sm text-muted-foreground font-mono pb-1">
        <span className="uppercase tracking-wider font-semibold text-foreground">
          Archive Filter Matrix
        </span>
        {hasActiveFilters && (
          <button
            type="button"
            onClick={onClear}
            className="inline-flex items-center gap-1.5 text-sm text-[#00D878] hover:underline transition font-sans cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Filters
          </button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        {/* Genre Selector */}
        <div className="flex flex-col gap-1.5 min-w-[140px]">
          <label className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
            Genre
          </label>
          <select
            value={filters.genre}
            onChange={(e) => onChange({ genre: e.target.value })}
            className={`h-10 rounded-xl bg-secondary dark:bg-[#14151F] px-3.5 text-sm outline-none border-0 transition cursor-pointer ${
              filters.genre
                ? "text-[#00D878] font-medium bg-[#00D878]/15"
                : "text-foreground"
            }`}
          >
            <option value="">All Genres</option>
            {availableGenres.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>
        </div>

        {/* Year Selector */}
        <div className="flex flex-col gap-1.5 min-w-[120px]">
          <label className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
            Year
          </label>
          <select
            value={filters.year}
            onChange={(e) => onChange({ year: e.target.value })}
            className={`h-10 rounded-xl bg-secondary dark:bg-[#14151F] px-3.5 text-sm outline-none border-0 transition cursor-pointer ${
              filters.year
                ? "text-[#00D878] font-medium bg-[#00D878]/15"
                : "text-foreground"
            }`}
          >
            <option value="">All Years</option>
            {availableYears.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>

        {/* Runtime Selector */}
        <div className="flex flex-col gap-1.5 min-w-[130px]">
          <label className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
            Runtime
          </label>
          <select
            value={filters.runtime}
            onChange={(e) => onChange({ runtime: e.target.value })}
            className={`h-10 rounded-xl bg-secondary dark:bg-[#14151F] px-3.5 text-sm outline-none border-0 transition cursor-pointer ${
              filters.runtime
                ? "text-[#00D878] font-medium bg-[#00D878]/15"
                : "text-foreground"
            }`}
          >
            <option value="">Any Length</option>
            <option value="short">≤ 90 min</option>
            <option value="medium">90–150 min</option>
            <option value="long">150+ min</option>
          </select>
        </div>

        {/* Rating Threshold */}
        <div className="flex flex-col gap-1.5 min-w-[130px]">
          <label className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
            TMDB Rating
          </label>
          <select
            value={filters.minRating}
            onChange={(e) => onChange({ minRating: e.target.value })}
            className={`h-10 rounded-xl bg-secondary dark:bg-[#14151F] px-3.5 text-sm outline-none border-0 transition cursor-pointer ${
              filters.minRating
                ? "text-[#00D878] font-medium bg-[#00D878]/15"
                : "text-foreground"
            }`}
          >
            <option value="">Any Score</option>
            <option value="7" className="bg-[#101118]">
              7+ ★
            </option>
            <option value="8" className="bg-[#101118]">
              8+ ★
            </option>
            <option value="9" className="bg-[#101118]">
              9+ ★
            </option>
          </select>
        </div>
      </div>
    </div>
  );
}
