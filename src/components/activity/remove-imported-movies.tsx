"use client";

import * as React from "react";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  FileText,
  Film,
  FolderHeart,
  History,
  Loader2,
  RotateCcw,
  Search,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { useLibrary } from "@/lib/library-store";
import {
  buildBatchCandidates,
  detectLegacyImportBatches,
  getCanonicalMovieId,
  isImportCreatedCollection,
  type ImportBatchRecord,
  type ImportCandidateItem,
  type ImportConfidence,
  type UndoBatchResult,
} from "@/lib/import-batches";
import { useUser } from "@/lib/user-context";
import { cn, formatYear } from "@/lib/utils";
import type { Movie } from "@/types";

const POSTER_BASE = "https://image.tmdb.org/t/p/w185";

function getPosterUrl(path?: string | null): string | null {
  if (!path || typeof path !== "string") return null;
  const trimmed = path.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) return trimmed;
  return `${POSTER_BASE}${trimmed.startsWith("/") ? "" : "/"}${trimmed}`;
}

function formatBatchDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "Unknown date";
  return date.toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function statusLabel(status?: Movie["status"]): string {
  switch (status) {
    case "watched":
      return "Watched";
    case "watching":
      return "Watching";
    case "dropped":
      return "Dropped";
    default:
      return "Watchlist";
  }
}

function confidenceBadgeMeta(confidence: ImportConfidence): {
  label: string;
  className: string;
} {
  if (confidence === "exact") {
    return {
      label: "Exact provenance",
      className: "bg-foreground text-background",
    };
  }
  if (confidence === "high") {
    return {
      label: "High confidence",
      className: "bg-foreground/10 text-foreground",
    };
  }
  return {
    label: "Review needed",
    className: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
  };
}

function batchStatusBadge(status: ImportBatchRecord["status"]): {
  label: string;
  className: string;
} {
  switch (status) {
    case "undone":
      return { label: "Removed", className: "bg-foreground/8 text-muted-foreground" };
    case "partial":
      return { label: "Partially removed", className: "bg-amber-500/15 text-amber-700 dark:text-amber-300" };
    case "failed":
      return { label: "Needs retry", className: "bg-rose-500/15 text-rose-700 dark:text-rose-300" };
    default:
      return { label: "Active", className: "bg-foreground/10 text-foreground" };
  }
}

interface BatchPreviewPanelProps {
  batch: ImportBatchRecord;
  totalLibraryCount: number;
  onConfirmRemove: (
    batch: ImportBatchRecord,
    selectedIds: number[],
    options: {
      removeCollections: boolean;
      removeActivities: boolean;
      revertUpdatedMovies: boolean;
    }
  ) => Promise<UndoBatchResult>;
  isRemoving: boolean;
  onClose: () => void;
}

function BatchPreviewPanel({
  batch,
  totalLibraryCount,
  onConfirmRemove,
  isRemoving,
  onClose,
}: BatchPreviewPanelProps) {
  const { movies, activities, collections } = useLibrary();

  const candidates = React.useMemo<ImportCandidateItem[]>(
    () => buildBatchCandidates({ batch, movies, activities, collections }),
    [batch, movies, activities, collections]
  );

  const importCollections = React.useMemo(() => {
    const idSet = new Set(batch.collection_ids || []);
    return collections.filter(
      (c) =>
        idSet.has(c.id) &&
        (batch.source === "tracked" || isImportCreatedCollection(c))
    );
  }, [batch, collections]);

  const preservedUpdatedMovies = React.useMemo(() => {
    if (!batch.updated_tmdb_ids?.length) return [];
    const ids = new Set(batch.updated_tmdb_ids);
    return movies.filter((m) => ids.has(getCanonicalMovieId(m)));
  }, [batch.updated_tmdb_ids, movies]);

  const [selectedIds, setSelectedIds] = React.useState<Set<number>>(() => {
    const next = new Set<number>();
    for (const item of candidates) {
      if (item.defaultSelected) next.add(item.tmdb_id);
    }
    return next;
  });
  const [searchQuery, setSearchQuery] = React.useState("");
  const [removeCollections, setRemoveCollections] = React.useState(
    importCollections.length > 0
  );
  const [removeActivities, setRemoveActivities] = React.useState(true);
  const [revertUpdatedMovies, setRevertUpdatedMovies] = React.useState(
    Boolean(batch.updated_snapshots?.length)
  );
  const [showConfirmStep, setShowConfirmStep] = React.useState(false);

  // Drop IDs if library changed externally while preview stays open
  React.useEffect(() => {
    const valid = new Set(candidates.map((c) => c.tmdb_id));
    setSelectedIds((prev) => {
      let changed = false;
      const next = new Set<number>();
      for (const id of prev) {
        if (valid.has(id)) next.add(id);
        else changed = true;
      }
      return changed ? next : prev;
    });
  }, [candidates]);

  const filteredCandidates = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return candidates;
    return candidates.filter((item) => {
      const title = (item.movie.title || "").toLowerCase();
      const year = formatYear(item.movie.release_date) || "";
      const reasons = item.reasons.join(" ").toLowerCase();
      return title.includes(q) || year.includes(q) || reasons.includes(q);
    });
  }, [candidates, searchQuery]);

  const cleanCount = candidates.filter((c) => !c.hasUserModifications).length;
  const flaggedCount = candidates.filter((c) => c.hasUserModifications).length;
  const selectedCount = selectedIds.size;
  const untouchedLibraryCount = Math.max(0, totalLibraryCount - selectedCount);
  const selectedArray = React.useMemo(() => Array.from(selectedIds), [selectedIds]);
  const isApproxFifty = selectedCount >= 35 && selectedCount <= 65;

  const toggleId = (tmdbId: number) => {
    setShowConfirmStep(false);
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(tmdbId)) next.delete(tmdbId);
      else next.add(tmdbId);
      return next;
    });
  };

  const selectSafeMatches = () => {
    setShowConfirmStep(false);
    const next = new Set<number>();
    for (const c of candidates) {
      if (c.defaultSelected) next.add(c.tmdb_id);
    }
    setSelectedIds(next);
  };

  const selectAll = () => {
    setShowConfirmStep(false);
    setSelectedIds(new Set(candidates.map((c) => c.tmdb_id)));
  };

  const clearSelection = () => {
    setShowConfirmStep(false);
    setSelectedIds(new Set());
  };

  const canProceed =
    selectedCount > 0 ||
    (removeCollections && importCollections.length > 0) ||
    (revertUpdatedMovies && (batch.updated_snapshots?.length || 0) > 0);

  return (
    <div
      data-testid="import-batch-preview"
      className="rounded-3xl bg-background dark:bg-[#0E1013] p-5 sm:p-6 space-y-5"
    >
      {/* Preview summary strip */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div className="space-y-1.5 min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
            Preview Before Removing
          </p>
          <h4 className="font-heading text-base sm:text-lg font-bold text-foreground break-words">
            {batch.filename || "Previous CSV Import (filename not recorded)"}
          </h4>
          <p className="text-xs text-muted-foreground flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="inline-flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5" />
              {formatBatchDate(batch.imported_at)}
            </span>
            <span>
              {candidates.length} film{candidates.length === 1 ? "" : "s"} currently in Library
            </span>
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="self-start px-3.5 py-1.5 rounded-full bg-foreground/8 text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-foreground/12 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Close Preview
        </button>
      </div>

      {/* Detection reasons */}
      {batch.detection_reasons && batch.detection_reasons.length > 0 && (
        <div className="rounded-2xl bg-card dark:bg-[#15181D] p-4 space-y-1.5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
            How this batch was identified
          </p>
          <ul className="space-y-1 text-xs text-foreground/90">
            {batch.detection_reasons.map((reason, i) => (
              <li key={i} className="flex items-start gap-2">
                <ShieldCheck className="w-3.5 h-3.5 text-foreground shrink-0 mt-0.5" />
                <span>{reason}</span>
              </li>
            ))}
          </ul>
          {batch.source === "detected_legacy" && (
            <p className="text-[11px] text-amber-700 dark:text-amber-300/90 pt-1">
              Legacy imports did not store a batch ID or CSV filename in the database. Items showing later edits, reviews, favorites, or unrelated collections are unchecked by default.
            </p>
          )}
        </div>
      )}

      {/* Counts grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-2xl bg-card dark:bg-[#15181D] p-3.5">
          <p className="text-[11px] text-muted-foreground">Identified</p>
          <p className="text-xl font-heading font-bold text-foreground mt-0.5">
            {candidates.length}
          </p>
        </div>
        <div className="rounded-2xl bg-card dark:bg-[#15181D] p-3.5">
          <p className="text-[11px] text-muted-foreground">Selected to remove</p>
          <p
            data-testid="selected-remove-count"
            className="text-xl font-heading font-bold text-foreground mt-0.5"
          >
            {selectedCount}
          </p>
        </div>
        <div className="rounded-2xl bg-card dark:bg-[#15181D] p-3.5">
          <p className="text-[11px] text-muted-foreground">Modified / flagged</p>
          <p className="text-xl font-heading font-bold text-amber-700 dark:text-amber-300 mt-0.5">
            {flaggedCount}
          </p>
        </div>
        <div className="rounded-2xl bg-card dark:bg-[#15181D] p-3.5">
          <p className="text-[11px] text-muted-foreground">Library kept safe</p>
          <p className="text-xl font-heading font-bold text-foreground mt-0.5">
            {untouchedLibraryCount}
          </p>
        </div>
      </div>

      {/* Preserved existing films (for future tracked batches) */}
      {preservedUpdatedMovies.length > 0 && (
        <div className="rounded-2xl bg-card dark:bg-[#15181D] p-4 space-y-2">
          <p className="text-xs font-semibold text-foreground">
            {preservedUpdatedMovies.length} pre-existing film{preservedUpdatedMovies.length === 1 ? "" : "s"} will NOT be deleted
          </p>
          <p className="text-[11px] text-muted-foreground">
            These films were already in your Library before this import. If snapshots exist, you can optionally restore their pre-import status and rating below.
          </p>
          {(batch.updated_snapshots?.length || 0) > 0 && (
            <label className="inline-flex items-center gap-2.5 text-xs text-foreground pt-1 cursor-pointer">
              <input
                type="checkbox"
                checked={revertUpdatedMovies}
                onChange={(e) => setRevertUpdatedMovies(e.target.checked)}
                className="w-4 h-4 accent-foreground rounded cursor-pointer"
              />
              <span>Restore pre-import status, rating, and watch date for those films</span>
            </label>
          )}
        </div>
      )}

      {/* Search + quick selection toolbar */}
      {candidates.length > 0 && (
        <div className="flex flex-col md:flex-row md:items-center gap-3">
          <div className="relative flex-1 min-w-0">
            <Search className="w-3.5 h-3.5 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter by title or year…"
              aria-label="Filter import preview movies"
              className="w-full h-9 pl-9 pr-3.5 rounded-full bg-card dark:bg-[#15181D] text-xs text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={selectSafeMatches}
              className="px-3 py-1.5 rounded-full bg-muted dark:bg-[#1D2128] text-[11px] font-medium text-foreground hover:bg-foreground/15 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Safe Matches ({cleanCount})
            </button>
            <button
              type="button"
              onClick={selectAll}
              className="px-3 py-1.5 rounded-full bg-muted dark:bg-[#1D2128] text-[11px] font-medium text-foreground hover:bg-foreground/15 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Select All
            </button>
            <button
              type="button"
              onClick={clearSelection}
              className="px-3 py-1.5 rounded-full bg-muted dark:bg-[#1D2128] text-[11px] font-medium text-muted-foreground hover:text-foreground hover:bg-foreground/15 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Clear
            </button>
          </div>
        </div>
      )}

      {/* Candidate movie preview list */}
      <div className="max-h-[420px] overflow-y-auto pr-1 grid grid-cols-1 md:grid-cols-2 gap-2.5">
        {filteredCandidates.map((item) => {
          const isChecked = selectedIds.has(item.tmdb_id);
          const poster = getPosterUrl(item.movie.poster_path);
          const year = formatYear(item.movie.release_date);
          const badge = confidenceBadgeMeta(item.confidence);

          return (
            <label
              key={item.tmdb_id}
              data-testid={`import-candidate-${item.tmdb_id}`}
              className={cn(
                "flex items-start gap-3 p-3 rounded-2xl cursor-pointer transition-colors select-none",
                isChecked
                  ? "bg-muted dark:bg-[#1D2128]"
                  : "bg-card dark:bg-[#15181D] opacity-80 hover:opacity-100"
              )}
            >
              <input
                type="checkbox"
                checked={isChecked}
                onChange={() => toggleId(item.tmdb_id)}
                className="mt-1 w-4 h-4 accent-foreground shrink-0 cursor-pointer"
                aria-label={`Select ${item.movie.title} for removal`}
              />

              <div className="w-10 h-[60px] rounded-lg overflow-hidden bg-background dark:bg-[#0E1013] shrink-0 grid place-items-center">
                {poster ? (
                  <img
                    src={poster}
                    alt={item.movie.title}
                    loading="lazy"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <Film className="w-4 h-4 text-muted-foreground" />
                )}
              </div>

              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-xs font-semibold text-foreground leading-snug line-clamp-1">
                    {item.movie.title}
                    {year ? (
                      <span className="font-normal text-muted-foreground"> ({year})</span>
                    ) : null}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="px-2 py-0.5 rounded-full bg-foreground/8 text-[10px] font-medium text-foreground/90">
                    {statusLabel(item.movie.status)}
                  </span>
                  {item.movie.is_favorite && (
                    <span className="px-2 py-0.5 rounded-full bg-amber-500/15 text-[10px] font-medium text-amber-700 dark:text-amber-300">
                      Favorite
                    </span>
                  )}
                  {typeof item.movie.rating === "number" && item.movie.rating > 0 && (
                    <span className="px-2 py-0.5 rounded-full bg-foreground/8 text-[10px] font-medium text-foreground/90">
                      Rated {item.movie.rating}
                    </span>
                  )}
                  <span className={cn("px-2 py-0.5 rounded-full text-[10px] font-medium", badge.className)}>
                    {badge.label}
                  </span>
                </div>

                <p className="text-[11px] leading-snug text-muted-foreground line-clamp-2">
                  {item.reasons.join(" • ")}
                </p>
              </div>
            </label>
          );
        })}

        {filteredCandidates.length === 0 && (
          <div className="col-span-full py-8 text-center text-xs text-muted-foreground">
            {candidates.length === 0
              ? "None of the movies from this batch remain in your Library."
              : "No movies match your filter."}
          </div>
        )}
      </div>

      {/* Associated cleanup toggles */}
      <div className="rounded-2xl bg-card dark:bg-[#15181D] p-4 space-y-2.5">
        <label className="flex items-start gap-2.5 text-xs text-foreground cursor-pointer">
          <input
            type="checkbox"
            checked={removeActivities}
            onChange={(e) => setRemoveActivities(e.target.checked)}
            className="mt-0.5 w-4 h-4 accent-foreground cursor-pointer"
          />
          <span>
            Remove import-created timeline &amp; diary events for the selected movies
            <span className="block text-[11px] text-muted-foreground mt-0.5">
              Independent ratings, reviews, and favorites logged outside the import are preserved.
            </span>
          </span>
        </label>

        {importCollections.length > 0 && (
          <label className="flex items-start gap-2.5 text-xs text-foreground cursor-pointer">
            <input
              type="checkbox"
              checked={removeCollections}
              onChange={(e) => setRemoveCollections(e.target.checked)}
              className="mt-0.5 w-4 h-4 accent-foreground cursor-pointer"
            />
            <span>
              Remove {importCollections.length} collection{importCollections.length === 1 ? "" : "s"} created by this import:{" "}
              <span className="text-foreground/85">
                {importCollections.map((c) => c.title).join(", ")}
              </span>
              <span className="block text-[11px] text-muted-foreground mt-0.5">
                Unrelated personal collections are never removed.
              </span>
            </span>
          </label>
        )}
      </div>

      {/* Two-step inline confirmation */}
      {!showConfirmStep ? (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
          <p className="text-[11px] text-muted-foreground">
            Nothing is deleted until you confirm on the next step. Shared catalog metadata is never removed.
          </p>
          <button
            type="button"
            disabled={!canProceed || isRemoving}
            onClick={() => setShowConfirmStep(true)}
            data-testid="review-confirm-remove-btn"
            className="px-5 py-2.5 rounded-full bg-foreground text-background text-xs font-bold inline-flex items-center justify-center gap-2 hover:opacity-90 transition disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring shrink-0"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Continue to Confirm ({selectedCount})</span>
          </button>
        </div>
      ) : (
        <div
          data-testid="import-removal-confirmation"
          className="rounded-2xl bg-rose-500/10 p-5 space-y-4"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-rose-600 dark:text-rose-300 shrink-0 mt-0.5" />
            <div className="space-y-1.5">
              <p className="text-sm font-semibold text-foreground leading-snug">
                {isApproxFifty
                  ? "You're about to remove approximately 50 imported movies from your personal library. Other library content will remain untouched."
                  : `You're about to remove ${selectedCount} imported movie${selectedCount === 1 ? "" : "s"} from your personal library. Other library content will remain untouched.`}
              </p>
              <p className="text-xs text-muted-foreground">
                Exact selection: <strong className="text-foreground">{selectedCount}</strong> film{selectedCount === 1 ? "" : "s"} selected for removal ·{" "}
                <strong className="text-foreground">{untouchedLibraryCount}</strong> other library film{untouchedLibraryCount === 1 ? "" : "s"} kept untouched.
                {removeCollections && importCollections.length > 0
                  ? ` Also removes ${importCollections.length} import-created collection${importCollections.length === 1 ? "" : "s"}.`
                  : ""}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2.5">
            <button
              type="button"
              disabled={isRemoving}
              onClick={() => setShowConfirmStep(false)}
              className="px-4 py-2 rounded-full bg-foreground/10 text-xs font-medium text-foreground hover:bg-foreground/15 transition disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={isRemoving || !canProceed}
              onClick={() =>
                void onConfirmRemove(batch, selectedArray, {
                  removeCollections,
                  removeActivities,
                  revertUpdatedMovies,
                })
              }
              data-testid="confirm-delete-imported-btn"
              className="px-5 py-2 rounded-full bg-foreground text-background text-xs font-bold inline-flex items-center gap-2 hover:opacity-90 transition disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {isRemoving ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Removing…</span>
                </>
              ) : (
                <>
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>
                    Confirm &amp; Remove {selectedCount} Film{selectedCount === 1 ? "" : "s"}
                  </span>
                </>
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export function RemoveImportedMovies() {
  const {
    movies,
    collections,
    activities,
    importBatches,
    undoImportBatch,
    isLoaded,
  } = useLibrary();
  const { user, isAuthenticated } = useUser();
  const activeUid =
    isAuthenticated && user?.id && user.id !== "guest-cinephile" ? user.id : null;

  const [expandedBatchId, setExpandedBatchId] = React.useState<string | null>(null);
  const [removingBatchId, setRemovingBatchId] = React.useState<string | null>(null);
  const [lastResult, setLastResult] = React.useState<{
    batchLabel: string;
    result: UndoBatchResult;
  } | null>(null);

  const detectedLegacyBatches = React.useMemo(() => {
    return detectLegacyImportBatches({
      movies,
      activities,
      collections,
      // Pass ALL persisted batches (tracked + partial/undone legacy) so left-over flagged films
      // never re-appear as a duplicate "Detected Previous Import Batch" card.
      trackedBatches: importBatches,
      userId: activeUid,
    });
  }, [movies, activities, collections, importBatches, activeUid]);

  const activeBatches = React.useMemo(() => {
    const persistedActive = importBatches.filter((b) => b.status !== "undone");
    return [...detectedLegacyBatches, ...persistedActive];
  }, [detectedLegacyBatches, importBatches]);

  const historyBatches = React.useMemo(
    () =>
      [...importBatches].sort(
        (a, b) => new Date(b.imported_at).getTime() - new Date(a.imported_at).getTime()
      ),
    [importBatches]
  );

  const handleConfirmRemove = async (
    batch: ImportBatchRecord,
    selectedIds: number[],
    options: {
      removeCollections: boolean;
      removeActivities: boolean;
      revertUpdatedMovies: boolean;
    }
  ): Promise<UndoBatchResult> => {
    setRemovingBatchId(batch.id);
    setLastResult(null);
    try {
      const result = await undoImportBatch(batch, {
        selectedTmdbIds: selectedIds,
        removeCollections: options.removeCollections,
        removeActivities: options.removeActivities,
        revertUpdatedMovies: options.revertUpdatedMovies,
      });
      setLastResult({
        batchLabel: batch.filename || "Detected previous import",
        result,
      });
      if (result.ok && result.status === "undone") {
        setExpandedBatchId(null);
      }
      return result;
    } finally {
      setRemovingBatchId(null);
    }
  };

  if (!isLoaded) return null;

  return (
    <section
      aria-labelledby="remove-imported-movies-heading"
      data-testid="remove-imported-movies-section"
      className="space-y-5"
    >
      {/* Main REMOVE IMPORTED MOVIES panel */}
      <div className="rounded-3xl bg-card dark:bg-[#15181D] p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div className="space-y-1">
            <h2
              id="remove-imported-movies-heading"
              className="font-heading text-sm sm:text-base font-bold tracking-[0.08em] uppercase text-foreground"
            >
              REMOVE IMPORTED MOVIES
            </h2>
            <p className="text-xs text-muted-foreground max-w-2xl leading-relaxed">
              Inspect previously imported batches before deleting anything. Only personal library associations belonging to your account are removed — unrelated movies and shared catalog data stay untouched.
            </p>
          </div>
          {!activeUid && (
            <span className="self-start px-3 py-1 rounded-full bg-foreground/8 text-[11px] font-medium text-muted-foreground shrink-0">
              Local guest library
            </span>
          )}
        </div>

        {/* Post-removal verification banner */}
        {lastResult && (
          <div
            role="status"
            data-testid="import-removal-result"
            className={cn(
              "rounded-2xl p-4 flex items-start gap-3",
              lastResult.result.ok ? "bg-background dark:bg-[#0E1013]" : "bg-rose-500/12"
            )}
          >
            {lastResult.result.ok ? (
              <CheckCircle2 className="w-5 h-5 text-foreground shrink-0 mt-0.5" />
            ) : (
              <AlertTriangle className="w-5 h-5 text-rose-600 dark:text-rose-300 shrink-0 mt-0.5" />
            )}
            <div className="space-y-1 text-xs min-w-0">
              <p className="font-semibold text-foreground">
                {lastResult.result.ok
                  ? `Removal verified for ${lastResult.batchLabel}`
                  : `Removal incomplete for ${lastResult.batchLabel}`}
              </p>
              <p className="text-muted-foreground leading-relaxed">
                Removed <strong className="text-foreground">{lastResult.result.removedMovies}</strong> film{lastResult.result.removedMovies === 1 ? "" : "s"}
                {lastResult.result.removedActivities > 0
                  ? ` · ${lastResult.result.removedActivities} import event${lastResult.result.removedActivities === 1 ? "" : "s"}`
                  : ""}
                {lastResult.result.removedCollections > 0
                  ? ` · ${lastResult.result.removedCollections} import collection${lastResult.result.removedCollections === 1 ? "" : "s"}`
                  : ""}
                {lastResult.result.revertedMovies > 0
                  ? ` · ${lastResult.result.revertedMovies} existing film${lastResult.result.revertedMovies === 1 ? "" : "s"} restored`
                  : ""}
                {lastResult.result.skippedMovies > 0
                  ? ` · ${lastResult.result.skippedMovies} skipped`
                  : ""}
                {lastResult.result.failedMovies > 0
                  ? ` · ${lastResult.result.failedMovies} failed`
                  : ""}
                . Library now has <strong className="text-foreground">{movies.length}</strong> film{movies.length === 1 ? "" : "s"}.
              </p>
              {lastResult.result.error && (
                <p className="text-rose-600 dark:text-rose-300">{lastResult.result.error}</p>
              )}
            </div>
          </div>
        )}

        {/* Active removable batches */}
        {activeBatches.length === 0 ? (
          <div className="rounded-2xl bg-background dark:bg-[#0E1013] p-5 flex items-center gap-3 text-xs text-muted-foreground">
            <Check className="w-4 h-4 text-foreground shrink-0" />
            <span>
              No bulk CSV import batches detected in your current Library ({movies.length} film{movies.length === 1 ? "" : "s"} total). Sign in if your imported movies are stored in your cloud account.
            </span>
          </div>
        ) : (
          <div className="space-y-3">
            {activeBatches.map((batch) => {
              const isExpanded = expandedBatchId === batch.id;
              const badge = confidenceBadgeMeta(batch.confidence);
              const inLibCount = movies.filter((m) =>
                batch.added_tmdb_ids.includes(getCanonicalMovieId(m))
              ).length;
              const isPrimaryTarget =
                batch.source === "detected_legacy" &&
                inLibCount >= 30 &&
                inLibCount <= 70;

              return (
                <div
                  key={batch.id}
                  data-testid={`import-batch-card-${batch.id}`}
                  className="rounded-2xl bg-muted dark:bg-[#1D2128] p-4 sm:p-5 space-y-4"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-start gap-3.5 min-w-0">
                      <span className="w-10 h-10 rounded-xl bg-foreground/8 grid place-items-center text-foreground shrink-0">
                        <FileText className="w-4 h-4" />
                      </span>
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-heading text-sm font-bold text-foreground truncate max-w-full">
                            {batch.filename ||
                              (batch.source === "detected_legacy"
                                ? "Detected Previous Import Batch"
                                : "CSV Import Batch")}
                          </h3>
                          <span
                            className={cn(
                              "px-2 py-0.5 rounded-full text-[10px] font-semibold",
                              badge.className
                            )}
                          >
                            {badge.label}
                          </span>
                          {isPrimaryTarget && (
                            <span className="px-2 py-0.5 rounded-full bg-foreground/10 text-[10px] font-semibold text-foreground">
                              ~50-film candidate
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground flex flex-wrap items-center gap-x-3 gap-y-1">
                          <span>{formatBatchDate(batch.imported_at)}</span>
                          <span>
                            {inLibCount} film{inLibCount === 1 ? "" : "s"} identified
                          </span>
                          {batch.collection_titles && batch.collection_titles.length > 0 && (
                            <span className="inline-flex items-center gap-1">
                              <FolderHeart className="w-3 h-3" />
                              {batch.collection_titles.length} collection{batch.collection_titles.length === 1 ? "" : "s"}
                            </span>
                          )}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        setExpandedBatchId((prev) => (prev === batch.id ? null : batch.id))
                      }
                      data-testid={`preview-batch-btn-${batch.id}`}
                      className="self-start sm:self-center px-4 py-2 rounded-full bg-foreground text-background text-xs font-bold inline-flex items-center gap-1.5 hover:opacity-90 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring shrink-0"
                    >
                      <span>{isExpanded ? "Hide Preview" : "Preview Movies"}</span>
                      {isExpanded ? (
                        <ChevronUp className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>

                  {isExpanded && (
                    <BatchPreviewPanel
                      batch={batch}
                      totalLibraryCount={movies.length}
                      onConfirmRemove={handleConfirmRemove}
                      isRemoving={removingBatchId === batch.id}
                      onClose={() => setExpandedBatchId(null)}
                    />
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Import History */}
      {historyBatches.length > 0 && (
        <div
          data-testid="import-history-section"
          className="rounded-3xl bg-card dark:bg-[#15181D] p-5 sm:p-6 space-y-4"
        >
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-foreground" />
            <h3 className="font-heading text-sm font-bold text-foreground">
              Import History
            </h3>
          </div>

          <div className="space-y-2">
            {historyBatches.map((batch) => {
              const sBadge = batchStatusBadge(batch.status);
              const canUndoAgain = batch.status !== "undone";

              return (
                <div
                  key={`hist-${batch.id}`}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl bg-background dark:bg-[#0E1013] p-4"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold text-foreground truncate">
                        {batch.filename ||
                          (batch.source === "detected_legacy"
                            ? "Legacy Import Cleanup"
                            : "Untitled CSV Import")}
                      </span>
                      <span
                        className={cn(
                          "px-2 py-0.5 rounded-full text-[10px] font-medium",
                          sBadge.className
                        )}
                      >
                        {sBadge.label}
                      </span>
                    </div>
                    <p className="text-[11px] text-muted-foreground flex flex-wrap items-center gap-x-3 gap-y-0.5">
                      <span>{formatBatchDate(batch.imported_at)}</span>
                      <span>Added: {batch.added_tmdb_ids.length}</span>
                      {batch.updated_tmdb_ids.length > 0 && (
                        <span>Updated: {batch.updated_tmdb_ids.length}</span>
                      )}
                      {batch.skipped_tmdb_ids.length > 0 && (
                        <span>Skipped: {batch.skipped_tmdb_ids.length}</span>
                      )}
                      {typeof batch.removed_count === "number" && batch.removed_count > 0 && (
                        <span>Removed: {batch.removed_count}</span>
                      )}
                    </p>
                  </div>

                  {canUndoAgain && (
                    <button
                      type="button"
                      onClick={() => setExpandedBatchId(batch.id)}
                      className="self-start sm:self-center px-3.5 py-1.5 rounded-full bg-muted dark:bg-[#1D2128] text-[11px] font-medium text-foreground inline-flex items-center gap-1.5 hover:bg-foreground/15 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring shrink-0"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Undo Batch</span>
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
