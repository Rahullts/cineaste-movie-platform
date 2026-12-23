import type { Movie, MovieStatus } from "@/types";

/**
 * Simplified two-state user-facing viewing status helpers.
 *
 * Non-destructive compatibility:
 * Existing database records with legacy "watching", "want", or "dropped" statuses
 * are preserved intact in Supabase and classified safely as "unwatched" in the UI.
 * Saving a title to Watchlist remains separate from marking it Watched.
 */
export type ViewingState = "watched" | "unwatched";

export function isWatchedStatus(status?: MovieStatus | string | null): boolean {
  return status === "watched";
}

export function isUnwatchedStatus(status?: MovieStatus | string | null): boolean {
  return status !== "watched";
}

export function getViewingState(status?: MovieStatus | string | null): ViewingState {
  return isWatchedStatus(status) ? "watched" : "unwatched";
}

export function getViewingStatusLabel(status?: MovieStatus | string | null): "Watched" | "Unwatched" {
  return isWatchedStatus(status) ? "Watched" : "Unwatched";
}

export function isInSavedQueue(movie?: Pick<Movie, "status"> | null): boolean {
  if (!movie) return false;
  return movie.status !== "watched";
}
