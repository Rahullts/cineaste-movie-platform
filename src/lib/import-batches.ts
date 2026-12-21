import type { Collection, Movie, TimelineActivity } from "@/types";

export type ImportBatchStatus = "completed" | "partial" | "undone" | "failed";
export type ImportBatchSource = "tracked" | "detected_legacy";
export type ImportConfidence = "exact" | "high" | "uncertain";

export interface ImportMovieSnapshot {
  tmdb_id: number;
  status?: Movie["status"];
  rating?: number | null;
  review?: string | null;
  watched_date?: string | null;
  is_favorite?: boolean;
  updated_date?: string | null;
}

export interface ImportBatchRecord {
  id: string;
  user_id: string | null;
  filename: string | null;
  imported_at: string;
  imported_end_at?: string;
  added_tmdb_ids: number[];
  updated_tmdb_ids: number[];
  updated_snapshots?: ImportMovieSnapshot[];
  skipped_tmdb_ids: number[];
  collection_ids: string[];
  collection_titles?: string[];
  activity_ids: string[];
  total_parsed: number;
  unmatched_count: number;
  status: ImportBatchStatus;
  source: ImportBatchSource;
  confidence: ImportConfidence;
  detection_reasons?: string[];
  removed_count?: number;
  undone_at?: string;
  error_message?: string;
}

export interface ImportCandidateItem {
  movie: Movie;
  tmdb_id: number;
  confidence: ImportConfidence;
  reasons: string[];
  hasUserModifications: boolean;
  defaultSelected: boolean;
  independentCollectionTitles: string[];
  importCollectionTitles: string[];
}

export interface UndoBatchOptions {
  selectedTmdbIds: number[];
  removeCollections: boolean;
  removeActivities: boolean;
  revertUpdatedMovies?: boolean;
}

export interface UndoBatchResult {
  ok: boolean;
  alreadyUndone?: boolean;
  removedMovies: number;
  removedActivities: number;
  removedCollections: number;
  revertedMovies: number;
  skippedMovies: number;
  failedMovies: number;
  status?: ImportBatchStatus;
  error?: string;
  isAuthError?: boolean;
}

export const LETTERBOXD_COLLECTION_PREFIX = "Imported from Letterboxd list: ";

// Sequential cloud upsert loop for ~50 films can span several minutes;
// treat edits more than 15 minutes after the batch window as post-import changes.
const MODIFICATION_GRACE_MS = 15 * 60 * 1000;
const TIMESTAMP_BURST_GAP_MS = 3 * 60 * 1000;
const MIN_BURST_SIZE = 5;

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isUuid(value: string | null | undefined): boolean {
  return Boolean(value && UUID_REGEX.test(value));
}

export function createBatchId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function parseIsoMs(value: string | null | undefined): number {
  if (!value) return 0;
  const ms = new Date(value).getTime();
  return Number.isNaN(ms) ? 0 : ms;
}

export function getCanonicalMovieId(movie: Partial<Movie>): number {
  return Number(movie.tmdb_id || movie.id) || 0;
}

export function isImportActivity(activity: Partial<TimelineActivity>): boolean {
  if (!activity) return false;
  if (typeof activity.id === "string" && activity.id.startsWith("act-imp-")) {
    return true;
  }
  if (activity.type === "imported") return true;
  const meta = activity.metadata;
  if (meta && typeof meta === "object") {
    if (meta.event_type === "imported") return true;
    if (typeof meta.import_batch_id === "string" && meta.import_batch_id.length > 0) {
      return true;
    }
    if (typeof meta.import_source_filename === "string" && meta.import_source_filename.length > 0) {
      return true;
    }
  }
  return false;
}

export function isImportCreatedCollection(collection: Partial<Collection>): boolean {
  if (!collection || typeof collection.description !== "string") return false;
  return collection.description.trim().startsWith(LETTERBOXD_COLLECTION_PREFIX);
}

export function extractListFilenameFromDescription(description: string | undefined): string | null {
  if (!description) return null;
  const trimmed = description.trim();
  if (!trimmed.startsWith(LETTERBOXD_COLLECTION_PREFIX)) return null;
  const name = trimmed.slice(LETTERBOXD_COLLECTION_PREFIX.length).trim();
  if (!name) return null;
  return name.endsWith(".csv") ? name : `${name}.csv`;
}

export function captureMovieSnapshot(movie: Movie): ImportMovieSnapshot {
  return {
    tmdb_id: getCanonicalMovieId(movie),
    status: movie.status,
    rating: movie.rating ?? null,
    review: movie.review ?? null,
    watched_date: movie.watched_date ?? null,
    is_favorite: Boolean(movie.is_favorite),
    updated_date: movie.updated_date ?? null,
  };
}

function stableHash(input: string): string {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
}

function isIndependentPostImportActivity(
  activity: TimelineActivity,
  windowEndMs: number
): boolean {
  if (isImportActivity(activity)) return false;
  // Passive movie detail page views should not block cleanup of an imported movie.
  if (activity.type === "viewed") return false;
  const actMs = parseIsoMs(activity.occurred_at);
  return actMs > windowEndMs + MODIFICATION_GRACE_MS;
}

/**
 * Inspects current library movies, activities, and collections to surface
 * likely legacy CSV imports when formal import_batches rows did not exist.
 * Never mutates or deletes data.
 */
export function detectLegacyImportBatches(params: {
  movies: Movie[];
  activities: TimelineActivity[];
  collections: Collection[];
  trackedBatches: ImportBatchRecord[];
  userId: string | null;
}): ImportBatchRecord[] {
  const { movies, activities, collections, trackedBatches, userId } = params;
  if (movies.length === 0 && collections.length === 0) return [];

  // Exclude films already claimed by any persisted batch (tracked or already-processed legacy)
  const claimedIds = new Set<number>();
  for (const b of trackedBatches) {
    for (const id of b.added_tmdb_ids) claimedIds.add(id);
  }

  const movieById = new Map<number, Movie>();
  for (const m of movies) {
    const id = getCanonicalMovieId(m);
    if (id > 0 && !claimedIds.has(id)) {
      movieById.set(id, m);
    }
  }

  // Signal 1: Exact local import activities (`act-imp-w-*`, `act-imp-a-*`, or metadata markers)
  const activityProvenanceByTmdb = new Map<number, TimelineActivity[]>();
  const legacyFilenamesByTmdb = new Map<number, string>();
  for (const act of activities) {
    if (!isImportActivity(act)) continue;
    const mid = Number(act.tmdb_id);
    if (!mid || !movieById.has(mid)) continue;
    const list = activityProvenanceByTmdb.get(mid) || [];
    list.push(act);
    activityProvenanceByTmdb.set(mid, list);
    const fn = act.metadata?.import_source_filename;
    if (typeof fn === "string" && fn.trim()) {
      legacyFilenamesByTmdb.set(mid, fn.trim());
    }
  }

  // Signal 2: Imported Letterboxd list collections
  const importCollections = collections.filter(isImportCreatedCollection);
  const collectionIdsByTmdb = new Map<number, Collection[]>();
  for (const col of importCollections) {
    const ids = col.movie_ids || (col.movies || []).map(getCanonicalMovieId);
    for (const mid of ids) {
      if (!mid || !movieById.has(mid)) continue;
      const list = collectionIdsByTmdb.get(mid) || [];
      list.push(col);
      collectionIdsByTmdb.set(mid, list);
    }
  }

  // Signal 3: Timestamp burst clustering on created_date (`user_movies.added_at`)
  const datedMovies = Array.from(movieById.values())
    .map((movie) => ({
      movie,
      id: getCanonicalMovieId(movie),
      createdMs: parseIsoMs(movie.created_date),
    }))
    .filter((x) => x.createdMs > 0)
    .sort((a, b) => a.createdMs - b.createdMs);

  const clusters: { items: typeof datedMovies; startMs: number; endMs: number }[] = [];
  for (const entry of datedMovies) {
    const lastCluster = clusters[clusters.length - 1];
    if (lastCluster && entry.createdMs - lastCluster.endMs <= TIMESTAMP_BURST_GAP_MS) {
      lastCluster.items.push(entry);
      lastCluster.endMs = Math.max(lastCluster.endMs, entry.createdMs);
    } else {
      clusters.push({
        items: [entry],
        startMs: entry.createdMs,
        endMs: entry.createdMs,
      });
    }
  }

  const detected: ImportBatchRecord[] = [];
  const usedMovieIds = new Set<number>();

  for (const cluster of clusters) {
    const ids = cluster.items.map((x) => x.id);
    const matchedActIds = ids.filter((id) => activityProvenanceByTmdb.has(id));
    const matchedColIds = ids.filter((id) => collectionIdsByTmdb.has(id));
    const hasExactSignal = matchedActIds.length > 0 || matchedColIds.length > 0;

    if (!hasExactSignal && ids.length < MIN_BURST_SIZE) {
      continue;
    }

    ids.forEach((id) => usedMovieIds.add(id));

    const matchedCols = new Map<string, Collection>();
    for (const id of matchedColIds) {
      for (const c of collectionIdsByTmdb.get(id) || []) {
        matchedCols.set(c.id, c);
      }
    }

    // Also attach import collections created within the same window
    for (const col of importCollections) {
      const colMs = parseIsoMs(col.created_at);
      if (colMs >= cluster.startMs - 60_000 && colMs <= cluster.endMs + 120_000) {
        matchedCols.set(col.id, col);
      }
    }

    const colFilenames = Array.from(matchedCols.values())
      .map((c) => extractListFilenameFromDescription(c.description))
      .filter((v): v is string => Boolean(v));
    const actFilenames = Array.from(
      new Set(
        matchedActIds
          .map((id) => legacyFilenamesByTmdb.get(id))
          .filter((v): v is string => Boolean(v))
      )
    );
    const combinedFilenames = Array.from(new Set([...actFilenames, ...colFilenames]));

    const spreadSec = Math.max(0, (cluster.endMs - cluster.startMs) / 1000);
    const reasons: string[] = [];
    if (matchedActIds.length > 0) {
      reasons.push(
        `${matchedActIds.length} film${matchedActIds.length === 1 ? "" : "s"} matched local import activity IDs (act-imp-*)`
      );
    }
    if (matchedCols.size > 0) {
      reasons.push(
        `${matchedCols.size} Letterboxd-imported collection${matchedCols.size === 1 ? "" : "s"} matched`
      );
    }
    reasons.push(
      `Burst of ${ids.length} film${ids.length === 1 ? "" : "s"} added within ${
        spreadSec < 1 ? "< 1s" : `${Math.round(spreadSec)}s`
      }`
    );

    const confidence: ImportConfidence =
      matchedActIds.length === ids.length && ids.length > 0
        ? "exact"
        : matchedActIds.length > 0 || (ids.length >= 10 && spreadSec <= 15)
          ? "high"
          : "uncertain";

    const actIds = matchedActIds.flatMap((id) =>
      (activityProvenanceByTmdb.get(id) || []).map((a) => a.id)
    );

    const sig = `${cluster.startMs}-${ids.slice().sort((a, b) => a - b).join(",")}`;
    detected.push({
      id: `legacy-${stableHash(sig)}`,
      user_id: userId,
      filename: combinedFilenames.length > 0 ? combinedFilenames.join(", ") : null,
      imported_at: new Date(cluster.startMs).toISOString(),
      imported_end_at: new Date(cluster.endMs).toISOString(),
      added_tmdb_ids: ids,
      updated_tmdb_ids: [],
      skipped_tmdb_ids: [],
      collection_ids: Array.from(matchedCols.keys()),
      collection_titles: Array.from(matchedCols.values()).map((c) => c.title),
      activity_ids: actIds,
      total_parsed: ids.length,
      unmatched_count: 0,
      status: "completed",
      source: "detected_legacy",
      confidence,
      detection_reasons: reasons,
    });
  }

  // Catch any orphaned act-imp-* movies that didn't have a valid created_date
  const orphanActIds = Array.from(activityProvenanceByTmdb.keys()).filter(
    (id) => !usedMovieIds.has(id)
  );
  if (orphanActIds.length > 0) {
    const actIds = orphanActIds.flatMap((id) =>
      (activityProvenanceByTmdb.get(id) || []).map((a) => a.id)
    );
    const earliestMs = Math.min(
      ...orphanActIds.flatMap((id) =>
        (activityProvenanceByTmdb.get(id) || [])
          .map((a) => parseIsoMs(a.occurred_at))
          .filter((ms) => ms > 0)
      ),
      Date.now()
    );
    detected.push({
      id: `legacy-act-${stableHash(orphanActIds.slice().sort((a, b) => a - b).join(","))}`,
      user_id: userId,
      filename: null,
      imported_at: new Date(earliestMs).toISOString(),
      imported_end_at: new Date(earliestMs).toISOString(),
      added_tmdb_ids: orphanActIds,
      updated_tmdb_ids: [],
      skipped_tmdb_ids: [],
      collection_ids: [],
      collection_titles: [],
      activity_ids: actIds,
      total_parsed: orphanActIds.length,
      unmatched_count: 0,
      status: "completed",
      source: "detected_legacy",
      confidence: "exact",
      detection_reasons: [
        `${orphanActIds.length} film${orphanActIds.length === 1 ? "" : "s"} matched local import activity IDs (act-imp-*) without a creation timestamp`,
      ],
    });
  }

  // Sort: prioritize batches closest in size to ~50 (primary target) with large bursts first
  detected.sort((a, b) => {
    const aLarge = a.added_tmdb_ids.length >= 15 ? 1 : 0;
    const bLarge = b.added_tmdb_ids.length >= 15 ? 1 : 0;
    if (aLarge !== bLarge) return bLarge - aLarge;
    if (aLarge && bLarge) {
      return (
        Math.abs(a.added_tmdb_ids.length - 50) -
        Math.abs(b.added_tmdb_ids.length - 50)
      );
    }
    return parseIsoMs(b.imported_at) - parseIsoMs(a.imported_at);
  });

  return detected;
}

/**
 * Builds per-movie preview records for a batch, flagging any item that appears
 * to have been edited, favorited, reviewed, or added to an unrelated collection
 * so users never accidentally delete independent personal data.
 */
export function buildBatchCandidates(params: {
  batch: ImportBatchRecord;
  movies: Movie[];
  activities: TimelineActivity[];
  collections: Collection[];
}): ImportCandidateItem[] {
  const { batch, movies, activities, collections } = params;
  const movieById = new Map<number, Movie>();
  for (const m of movies) {
    const id = getCanonicalMovieId(m);
    if (id > 0) movieById.set(id, m);
  }

  const windowStartMs = parseIsoMs(batch.imported_at);
  const windowEndMs = parseIsoMs(batch.imported_end_at || batch.imported_at);
  const importColSet = new Set(batch.collection_ids || []);

  const candidates: ImportCandidateItem[] = [];

  for (const tmdbId of batch.added_tmdb_ids) {
    const movie = movieById.get(tmdbId);
    if (!movie) continue;

    const reasons: string[] = [];
    const warnings: string[] = [];

    const matchingImportActs = activities.filter(
      (a) =>
        a.tmdb_id === tmdbId &&
        isImportActivity(a) &&
        (batch.source !== "tracked" ||
          a.metadata?.import_batch_id === batch.id ||
          batch.activity_ids.includes(a.id))
    );

    if (batch.source === "tracked") {
      reasons.push("Tracked import batch ID");
    } else if (matchingImportActs.length > 0) {
      reasons.push("Matched local import activity ID");
    } else if (batch.confidence === "high") {
      reasons.push("Created in the same import timestamp burst");
    } else {
      warnings.push("Matched by timestamp clustering only — verify before removing");
    }

    // Safety checks for post-import independent user edits
    const hasReview = Boolean(movie.review && movie.review.trim().length > 0);
    if (hasReview) {
      warnings.push("Has a written review");
    }

    const isFavorite = Boolean(movie.is_favorite);
    if (isFavorite) {
      warnings.push("Marked as favorite");
    }

    const createdMs = parseIsoMs(movie.created_date);
    const updatedMs = parseIsoMs(movie.updated_date);
    const refEndMs = Math.max(windowEndMs, createdMs, windowStartMs);
    if (updatedMs > 0 && refEndMs > 0 && updatedMs > refEndMs + MODIFICATION_GRACE_MS) {
      warnings.push("Modified after the import timestamp");
    }

    const independentActs = activities.filter(
      (a) => a.tmdb_id === tmdbId && isIndependentPostImportActivity(a, refEndMs)
    );
    if (independentActs.length > 0) {
      warnings.push("Has later diary activity");
    }

    const independentCollectionTitles: string[] = [];
    const importCollectionTitles: string[] = [];
    for (const col of collections) {
      const colMovieIds = col.movie_ids || (col.movies || []).map(getCanonicalMovieId);
      if (!colMovieIds.includes(tmdbId)) continue;
      if (importColSet.has(col.id) || isImportCreatedCollection(col)) {
        importCollectionTitles.push(col.title);
      } else {
        independentCollectionTitles.push(col.title);
      }
    }
    if (independentCollectionTitles.length > 0) {
      warnings.push(`In collection: ${independentCollectionTitles.join(", ")}`);
    }

    const hasUserModifications =
      hasReview ||
      isFavorite ||
      (updatedMs > 0 && refEndMs > 0 && updatedMs > refEndMs + MODIFICATION_GRACE_MS) ||
      independentActs.length > 0 ||
      independentCollectionTitles.length > 0;

    let itemConfidence: ImportConfidence;
    if (hasUserModifications) {
      itemConfidence = "uncertain";
    } else if (batch.source === "tracked" || matchingImportActs.length > 0) {
      itemConfidence = "exact";
    } else {
      itemConfidence = batch.confidence;
    }

    candidates.push({
      movie,
      tmdb_id: tmdbId,
      confidence: itemConfidence,
      reasons: [...reasons, ...warnings],
      hasUserModifications,
      defaultSelected: !hasUserModifications && itemConfidence !== "uncertain",
      independentCollectionTitles,
      importCollectionTitles,
    });
  }

  // Sort clean selections first, then uncertain ones alphabetically
  candidates.sort((a, b) => {
    if (a.hasUserModifications !== b.hasUserModifications) {
      return a.hasUserModifications ? 1 : -1;
    }
    return (a.movie.title || "").localeCompare(b.movie.title || "");
  });

  return candidates;
}

export function mergeTrackedBatches(
  local: ImportBatchRecord[],
  remote: ImportBatchRecord[]
): ImportBatchRecord[] {
  const byId = new Map<string, ImportBatchRecord>();
  for (const b of local) byId.set(b.id, b);
  for (const b of remote) {
    const existing = byId.get(b.id);
    if (!existing) {
      byId.set(b.id, b);
    } else {
      byId.set(b.id, {
        ...existing,
        ...b,
        // Keep undone status once recorded anywhere
        status:
          existing.status === "undone" || b.status === "undone"
            ? "undone"
            : b.status,
      });
    }
  }
  return Array.from(byId.values()).sort(
    (a, b) => parseIsoMs(b.imported_at) - parseIsoMs(a.imported_at)
  );
}
