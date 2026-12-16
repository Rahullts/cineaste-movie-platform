"use client";

import * as React from "react";
import { X } from "lucide-react";
import { CinematicFilterPrismIcon } from "@/components/icons/cinematic-icons";
import { cn } from "@/lib/utils";
import { useTheme } from "@/lib/theme-context";
import {
  FILTER_CATEGORIES,
  MOOD_OPTIONS,
  LANGUAGE_OPTIONS,
  YEAR_OPTIONS,
  RATING_OPTIONS,
  RUNTIME_OPTIONS,
  INITIAL_FILTER_STATE,
  type DiscoverFilterState,
} from "@/lib/constants/discover-filters";
import { TMDB_GENRES } from "@/lib/constants/tmdb-genres";

interface DiscoverFiltersDialogProps {
  filters: DiscoverFilterState;
  onChange: (updated: Partial<DiscoverFilterState>) => void;
  onClear: () => void;
  compact?: boolean;
  pill?: boolean;
}

/**
 * Multi-criteria Filter Popover with buffered draft state:
 * - Solid opaque surface so underlying cards/text never bleed through
 * - Stays open across multiple selections (including Mood) until Done or Cancel
 * - Explicit Done (applies changes) and Cancel (discards draft edits)
 */
export function DiscoverFiltersDialog({
  filters,
  onChange,
  onClear,
  compact = false,
  pill = false,
}: DiscoverFiltersDialogProps) {
  const { resolvedTheme } = useTheme();
  const isLight = resolvedTheme === "light";

  const [isOpen, setIsOpen] = React.useState(false);
  const [activeTab, setActiveTab] =
    React.useState<keyof DiscoverFilterState>("genre");
  const [draftFilters, setDraftFilters] =
    React.useState<DiscoverFilterState>(filters);
  const dialogRef = React.useRef<HTMLDivElement>(null);

  // Sync draft state whenever menu opens or external filters clear
  React.useEffect(() => {
    if (isOpen) {
      setDraftFilters(filters);
    }
  }, [isOpen, filters]);

  // Count applied vs draft active filters
  const appliedCount = Object.keys(INITIAL_FILTER_STATE).filter(
    (key) => !!filters[key as keyof DiscoverFilterState]
  ).length;
  const draftCount = Object.keys(INITIAL_FILTER_STATE).filter(
    (key) => !!draftFilters[key as keyof DiscoverFilterState]
  ).length;

  const handleCancel = React.useCallback(() => {
    setDraftFilters(filters);
    setIsOpen(false);
  }, [filters]);

  const handleApplyDone = React.useCallback(() => {
    onChange(draftFilters);
    setIsOpen(false);
  }, [draftFilters, onChange]);

  const handleClearDraft = () => {
    setDraftFilters(INITIAL_FILTER_STATE);
  };

  // Close on outside click or Escape (cancels unapplied draft)
  React.useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        dialogRef.current &&
        !dialogRef.current.contains(event.target as Node)
      ) {
        handleCancel();
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        handleCancel();
      }
    }
    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
      document.addEventListener("keydown", handleKeyDown);
      return () => {
        document.removeEventListener("mousedown", handleClickOutside);
        document.removeEventListener("keydown", handleKeyDown);
      };
    }
  }, [isOpen, handleCancel]);

  const setDraftVal = (
    key: keyof DiscoverFilterState,
    val: string | number
  ) => {
    setDraftFilters((prev) => ({ ...prev, [key]: val }));
  };

  return (
    <div className="relative shrink-0" ref={dialogRef}>
      {/* Filter Trigger */}
      <button
        type="button"
        data-testid="discover-filter-trigger"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setIsOpen((prev) => !prev);
        }}
        className={cn(
          "relative transition-colors duration-150 active:scale-95 cursor-pointer group/filter shrink-0",
          pill
            ? "inline-flex items-center justify-center rounded-full shrink-0"
            : cn(
                "grid place-items-center",
                compact
                  ? "w-11 h-11 sm:w-8 sm:h-8 rounded-lg text-xs"
                  : "w-11 h-11 rounded-lg"
              )
        )}
        aria-label="Filters"
        aria-expanded={isOpen}
        title={appliedCount > 0 ? `${appliedCount} filters active` : "Open filters"}
      >
        <span
          className={cn(
            pill
              ? "h-11 px-3.5 sm:px-4 rounded-full inline-flex items-center gap-1.5 text-xs font-medium border transition-colors"
              : "w-full h-full rounded-full grid place-items-center relative transition-colors",
            isOpen || appliedCount > 0
              ? pill
                ? "bg-primary border-primary text-primary-foreground font-semibold shadow-sm"
                : "bg-primary text-primary-foreground font-semibold shadow-sm"
              : pill
                ? "bg-card dark:bg-[#13151F] border-black/[0.08] dark:border-white/[0.08] group-hover/filter:bg-secondary text-foreground shadow-[0_10px_28px_-10px_rgba(0,0,0,0.45)]"
                : "bg-secondary text-foreground group-hover/filter:bg-accent"
          )}
        >
          <CinematicFilterPrismIcon size={14} />
          {pill && <span className="hidden sm:inline">Filters</span>}
          {appliedCount > 0 && (
            <span
              className={cn(
                pill
                  ? "px-1.5 py-0.2 rounded-full bg-black/20 text-current font-semibold text-[10px] tabular-nums"
                  : "absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 text-[10px] rounded-full bg-primary text-primary-foreground font-semibold grid place-items-center"
              )}
            >
              {appliedCount}
            </span>
          )}
        </span>
      </button>

      {/* Solid Elevated Flyout Menu */}
      {isOpen && (
        <div
          role="region"
          aria-label="Discover Filters"
          data-testid="discover-filters-popover"
          onClick={(e) => e.stopPropagation()}
          className={cn(
            "absolute top-full mt-3 right-0 w-[340px] max-w-[calc(100vw-1.5rem)] max-h-[75vh] overflow-y-auto no-scrollbar rounded-3xl border-0 p-4 z-[80] origin-top-right shadow-[0_24px_64px_rgba(0,0,0,0.72)] animate-in fade-in slide-in-from-top-2 zoom-in-95 duration-200",
            isLight
              ? "bg-white text-foreground"
              : "bg-[#101118] text-foreground"
          )}
        >
          {/* Header */}
          <div className="flex items-center justify-between mb-3 px-0.5">
            <span className="text-sm font-heading font-semibold">Filters</span>
            {draftCount > 0 && (
              <button
                type="button"
                onClick={handleClearDraft}
                className="text-xs text-muted-foreground hover:text-primary inline-flex items-center gap-1 cursor-pointer"
              >
                <X className="w-3 h-3" />
                <span>Reset selections</span>
              </button>
            )}
          </div>

          {/* 6 Category Buttons Grid */}
          <div className="grid grid-cols-3 gap-2">
            {FILTER_CATEGORIES.map((cat) => {
              const Icon = cat.icon;
              const isSelected = activeTab === cat.key;
              const hasActiveValue = !!draftFilters[cat.key];

              return (
                <button
                  key={cat.key}
                  type="button"
                  onClick={() => setActiveTab(cat.key)}
                  className={cn(
                    "relative flex flex-col items-center gap-1 py-2.5 rounded-lg border transition-colors cursor-pointer",
                    isSelected
                      ? "bg-primary/15 border-primary/40 text-primary font-semibold"
                      : isLight
                        ? "bg-secondary border-transparent text-muted-foreground hover:text-foreground"
                        : "bg-[#171F1C] border-transparent text-[#A6B2A8] hover:text-[#E9E7DE]"
                  )}
                >
                  <Icon className="w-4 h-4 stroke-[1.75]" />
                  <span className="text-[11px] font-medium">{cat.label}</span>
                  {hasActiveValue && (
                    <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-primary" />
                  )}
                </button>
              );
            })}
          </div>

          {/* Sub-options */}
          <div className="mt-3.5 pt-1 max-h-52 overflow-y-auto no-scrollbar">
            {activeTab === "genre" && (
              <div className="flex flex-wrap gap-1.5">
                {TMDB_GENRES.map((g) => {
                  const isPicked = String(draftFilters.genre) === String(g.id);
                  return (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() =>
                        setDraftVal("genre", isPicked ? "" : String(g.id))
                      }
                      className={cn(
                        "text-xs px-3 py-1.5 rounded-lg border transition-colors cursor-pointer",
                        isPicked
                          ? "bg-primary/15 border-primary/40 text-primary font-semibold"
                          : isLight
                            ? "bg-secondary border-transparent text-foreground hover:bg-accent"
                            : "bg-[#171F1C] border-transparent text-[#A6B2A8] hover:text-[#E9E7DE]"
                      )}
                    >
                      {g.name}
                    </button>
                  );
                })}
              </div>
            )}

            {activeTab === "mood" && (
              <div className="flex flex-wrap gap-1.5">
                {MOOD_OPTIONS.map((opt) => {
                  const isPicked = draftFilters.mood === opt.v;
                  return (
                    <button
                      key={opt.v}
                      type="button"
                      onClick={() =>
                        setDraftVal("mood", isPicked ? "" : opt.v)
                      }
                      className={cn(
                        "text-xs px-3 py-1.5 rounded-lg border transition-colors cursor-pointer",
                        isPicked
                          ? "bg-primary/15 border-primary/40 text-primary font-semibold"
                          : isLight
                            ? "bg-secondary border-transparent text-foreground hover:bg-accent"
                            : "bg-[#171F1C] border-transparent text-[#A6B2A8] hover:text-[#E9E7DE]"
                      )}
                    >
                      {opt.l}
                    </button>
                  );
                })}
              </div>
            )}

            {activeTab === "language" && (
              <div className="flex flex-wrap gap-1.5">
                {LANGUAGE_OPTIONS.map((opt) => {
                  const isPicked = draftFilters.language === opt.v;
                  return (
                    <button
                      key={opt.v || "any"}
                      type="button"
                      onClick={() =>
                        setDraftVal("language", isPicked ? "" : opt.v)
                      }
                      className={cn(
                        "text-xs px-3 py-1.5 rounded-lg border transition-colors cursor-pointer",
                        isPicked
                          ? "bg-primary/15 border-primary/40 text-primary font-semibold"
                          : isLight
                            ? "bg-secondary border-transparent text-foreground hover:bg-accent"
                            : "bg-[#171F1C] border-transparent text-[#A6B2A8] hover:text-[#E9E7DE]"
                      )}
                    >
                      {opt.l}
                    </button>
                  );
                })}
              </div>
            )}

            {activeTab === "year" && (
              <div className="flex flex-wrap gap-1.5">
                {YEAR_OPTIONS.map((yr) => {
                  const strVal = String(yr);
                  const isPicked = String(draftFilters.year) === strVal;
                  return (
                    <button
                      key={strVal || "any"}
                      type="button"
                      onClick={() =>
                        setDraftVal("year", isPicked ? "" : strVal)
                      }
                      className={cn(
                        "text-xs px-3 py-1.5 rounded-lg border transition-colors cursor-pointer",
                        isPicked
                          ? "bg-primary/15 border-primary/40 text-primary font-semibold"
                          : isLight
                            ? "bg-secondary border-transparent text-foreground hover:bg-accent"
                            : "bg-[#171F1C] border-transparent text-[#A6B2A8] hover:text-[#E9E7DE]"
                      )}
                    >
                      {yr || "Any"}
                    </button>
                  );
                })}
              </div>
            )}

            {activeTab === "minRating" && (
              <div className="flex flex-wrap gap-1.5">
                {RATING_OPTIONS.map((opt) => {
                  const isPicked =
                    String(draftFilters.minRating) === String(opt.v);
                  return (
                    <button
                      key={String(opt.v) || "any"}
                      type="button"
                      onClick={() =>
                        setDraftVal(
                          "minRating",
                          isPicked ? "" : opt.v === "" ? "" : Number(opt.v)
                        )
                      }
                      className={cn(
                        "text-xs px-3 py-1.5 rounded-lg border transition-colors cursor-pointer",
                        isPicked
                          ? "bg-primary/15 border-primary/40 text-primary font-semibold"
                          : isLight
                            ? "bg-secondary border-transparent text-foreground hover:bg-accent"
                            : "bg-[#171F1C] border-transparent text-[#A6B2A8] hover:text-[#E9E7DE]"
                      )}
                    >
                      {opt.l}
                    </button>
                  );
                })}
              </div>
            )}

            {activeTab === "length" && (
              <div className="flex flex-wrap gap-1.5">
                {RUNTIME_OPTIONS.map((opt) => {
                  const isPicked = draftFilters.length === opt.v;
                  return (
                    <button
                      key={opt.v || "any"}
                      type="button"
                      onClick={() =>
                        setDraftVal("length", isPicked ? "" : opt.v)
                      }
                      className={cn(
                        "text-xs px-3 py-1.5 rounded-lg border transition-colors cursor-pointer",
                        isPicked
                          ? "bg-primary/15 border-primary/40 text-primary font-semibold"
                          : isLight
                            ? "bg-secondary border-transparent text-foreground hover:bg-accent"
                            : "bg-[#171F1C] border-transparent text-[#A6B2A8] hover:text-[#E9E7DE]"
                      )}
                    >
                      {opt.l}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Bottom Actions */}
          <div className="mt-4 flex items-center gap-2 pt-3 border-t border-border">
            <button
              type="button"
              data-testid="discover-filters-cancel"
              onClick={handleCancel}
              className={cn(
                "h-9 px-4 rounded-lg text-xs font-medium transition-colors cursor-pointer",
                isLight
                  ? "bg-secondary hover:bg-accent text-foreground"
                  : "bg-[#171F1C] hover:bg-[#1E2724] text-[#A6B2A8] hover:text-[#E9E7DE]"
              )}
            >
              Cancel
            </button>
            <button
              type="button"
              data-testid="discover-filters-done"
              onClick={handleApplyDone}
              className="flex-1 h-9 rounded-lg bg-primary text-primary-foreground text-xs sm:text-sm font-semibold hover:bg-primary-hover transition-colors cursor-pointer"
            >
              {draftCount > 0 ? `Done (${draftCount})` : "Done"}
            </button>
          </div>
          {appliedCount > 0 && draftCount === 0 && (
            <button
              type="button"
              onClick={() => {
                onClear();
                setIsOpen(false);
              }}
              className="mt-2 w-full h-8 rounded-lg text-xs font-medium text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
            >
              Clear applied filters
            </button>
          )}
        </div>
      )}
    </div>
  );
}
