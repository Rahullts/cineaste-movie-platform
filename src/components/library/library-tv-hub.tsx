"use client";

import * as React from "react";
import Link from "next/link";
import { Compass, Tv } from "lucide-react";
import { MoviePosterCard } from "@/components/movie-poster-card";
import { getCompositeKey, isTvSeries } from "@/lib/media-identity";
import { isWatchedStatus, isUnwatchedStatus } from "@/lib/status-utils";
import type { Movie } from "@/types";

export type TvHubSub = "unwatched" | "watched" | "all";

interface LibraryTvHubProps {
  sub: TvHubSub;
  allMovies: Movie[];
  onOpenDetail: (movie: Movie) => void;
  onToggleWatched: (movie: Movie) => void;
  onToggleFavorite: (movie: Movie) => void;
  onAddToCollection: (movie: Movie) => void;
  onRemove: (id: number, mediaType?: "movie" | "tv") => void;
  onUpdateStatus: (movie: Movie, status: Movie["status"]) => void;
}

/**
 * TV Series hub unified with Cineaste monochrome tokens and simplified Watched / Unwatched statuses.
 * Existing legacy "watching" DB records are safely displayed under Unwatched without data loss.
 */
export function LibraryTvHub({
  sub,
  allMovies,
  onOpenDetail,
  onToggleWatched,
  onToggleFavorite,
  onAddToCollection,
  onRemove,
}: LibraryTvHubProps) {
  const tvRecords = React.useMemo(
    () => allMovies.filter((m) => isTvSeries(m)),
    [allMovies]
  );

  const filtered = React.useMemo(() => {
    if (sub === "unwatched") return tvRecords.filter((m) => isUnwatchedStatus(m.status));
    if (sub === "watched") return tvRecords.filter((m) => isWatchedStatus(m.status));
    return tvRecords;
  }, [tvRecords, sub]);

  if (tvRecords.length === 0) {
    return (
      <div className="rounded-2xl bg-card p-10 text-center space-y-4">
        <span className="w-12 h-12 rounded-2xl bg-brand/15 text-brand grid place-items-center mx-auto">
          <Tv className="h-6 w-6" />
        </span>
        <div className="space-y-1.5 max-w-md mx-auto">
          <h3 className="font-heading text-lg font-bold text-foreground">No TV Series Saved Yet</h3>
          <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
            Explore global TV series in Discover, inspect full season &amp; episode guides, and add shows straight to your Library.
          </p>
        </div>
        <Link
          href="/discover"
          className="inline-flex items-center gap-1.5 rounded-full bg-primary px-5 py-2 text-xs font-bold text-primary-foreground hover:opacity-90 transition-opacity"
        >
          <Compass className="h-3.5 w-3.5" />
          <span>Browse Discover</span>
        </Link>
      </div>
    );
  }

  if (filtered.length === 0) {
    return (
      <div className="rounded-2xl bg-card p-8 text-center text-xs sm:text-sm text-muted-foreground">
        No TV series found in this category yet.
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4 sm:gap-5">
      {filtered.map((series, idx) => (
        <MoviePosterCard
          key={getCompositeKey(series)}
          movie={series}
          variant="grid"
          shape="poster"
          index={idx}
          isWatchlist={isUnwatchedStatus(series.status)}
          isWatched={isWatchedStatus(series.status)}
          isFavorite={Boolean(series.is_favorite)}
          personalRating={typeof series.rating === "number" ? series.rating : undefined}
          enableWatchedAction={true}
          onOpenDetail={onOpenDetail}
          onToggleWatched={onToggleWatched}
          onToggleFavorite={onToggleFavorite}
          onAddToCollection={onAddToCollection}
          onRemove={(id) => onRemove(id, "tv")}
        />
      ))}
    </div>
  );
}
