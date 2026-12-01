"use client";

import * as React from "react";
import { RotateCcw } from "lucide-react";
import { BrandedSelect } from "@/components/ui/branded-select";

export interface FilterState {
  genre: string;
  language: string;
  year: string;
  runtime: string;
  minRating: string;
  status: string;
  addedWindow: string;
}

export const INITIAL_FILTER_STATE: FilterState = {
  genre: "",
  language: "",
  year: "",
  runtime: "",
  minRating: "",
  status: "",
  addedWindow: "",
};

export interface AvailableLanguageOption {
  code: string;
  label: string;
  count: number;
  isIndian?: boolean;
}

interface WatchlistFilterTrayProps {
  isOpen: boolean;
  filters: FilterState;
  onChange: (updated: Partial<FilterState>) => void;
  onClear: () => void;
  hasActiveFilters: boolean;
  availableGenres: string[];
  availableYears: string[];
  availableLanguages?: AvailableLanguageOption[];
  hasIndianCinema?: boolean;
  hideStatusFilter?: boolean;
}

/**
 * Cineaste Personal Film Archive — Collapsible Filter Tray
 * Compact dropdown selectors for Genre, Language/Region, Release Year, Status, Runtime, Personal Rating, and Recency.
 */
export function WatchlistFilterTray({
  isOpen,
  filters,
  onChange,
  onClear,
  hasActiveFilters,
  availableGenres,
  availableYears,
  availableLanguages = [],
  hasIndianCinema = false,
  hideStatusFilter = false,
}: WatchlistFilterTrayProps) {
  if (!isOpen) return null;

  const languageOptions = [
    { value: "", label: "All Languages" },
    ...(hasIndianCinema
      ? [{ value: "indian", label: "Indian Regional Cinema (All)" }]
      : []),
    ...availableLanguages.map((lang) => ({
      value: lang.code,
      label: `${lang.label} (${lang.count})`,
    })),
  ];

  return (
    <div className="rounded-[24px] bg-card cinema-surface-soft border-0 p-4 sm:p-5 space-y-4">
      <div className="flex items-center justify-between text-xs text-muted-foreground pb-1">
        <span className="uppercase tracking-[0.14em] font-semibold text-foreground">
          Archive Filters
        </span>
        {hasActiveFilters && (
          <button
            type="button"
            onClick={onClear}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline transition cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Filters
          </button>
        )}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
        <BrandedSelect
          label="Genre"
          showLabel
          className="flex-col items-stretch gap-1.5"
          value={filters.genre}
          onChange={(val) => onChange({ genre: val })}
          options={[
            { value: "", label: "All Genres" },
            ...availableGenres.map((g) => ({ value: g, label: g })),
          ]}
        />

        <BrandedSelect
          label="Language / Region"
          showLabel
          className="flex-col items-stretch gap-1.5"
          value={filters.language}
          onChange={(val) => onChange({ language: val })}
          options={languageOptions}
        />

        <BrandedSelect
          label="Year"
          showLabel
          className="flex-col items-stretch gap-1.5"
          value={filters.year}
          onChange={(val) => onChange({ year: val })}
          options={[
            { value: "", label: "All Years" },
            ...availableYears.map((y) => ({ value: y, label: y })),
          ]}
        />

        {!hideStatusFilter && (
          <BrandedSelect
            label="Watch Status"
            showLabel
            className="flex-col items-stretch gap-1.5"
            value={filters.status}
            onChange={(val) => onChange({ status: val })}
            options={[
              { value: "", label: "All Statuses" },
              { value: "watchlist", label: "In Watchlist" },
              { value: "watched", label: "Watched" },
              { value: "favorites", label: "Favorites" },
            ]}
          />
        )}

        <BrandedSelect
          label="Runtime"
          showLabel
          className="flex-col items-stretch gap-1.5"
          value={filters.runtime}
          onChange={(val) => onChange({ runtime: val })}
          options={[
            { value: "", label: "Any Length" },
            { value: "short", label: "≤ 90 min" },
            { value: "medium", label: "90–150 min" },
            { value: "long", label: "150+ min" },
          ]}
        />

        <BrandedSelect
          label="Your Rating"
          showLabel
          className="flex-col items-stretch gap-1.5"
          value={filters.minRating}
          onChange={(val) => onChange({ minRating: val })}
          options={[
            { value: "", label: "Any Rating" },
            { value: "7", label: "7+ ★" },
            { value: "8", label: "8+ ★" },
            { value: "9", label: "9+ ★" },
          ]}
        />

        <BrandedSelect
          label="Added"
          showLabel
          className="flex-col items-stretch gap-1.5"
          value={filters.addedWindow}
          onChange={(val) => onChange({ addedWindow: val })}
          options={[
            { value: "", label: "Any Time" },
            { value: "this_month", label: "This Month" },
            { value: "this_year", label: "This Year" },
          ]}
        />
      </div>
    </div>
  );
}
