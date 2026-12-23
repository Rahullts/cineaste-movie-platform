"use client";

import * as React from "react";
import Image from "next/image";
import { Trash2, Film, Star, Heart, FolderPlus } from "lucide-react";
import { formatYear } from "@/lib/utils";
import { getVerifiedExternalRatings } from "@/lib/external-ratings";
import { getTmdbImageUrl } from "@/lib/image-util";
import { getCompositeKey, getMediaType, isTvSeries } from "@/lib/media-identity";
import type { MediaType, Movie } from "@/types";

interface WatchlistCompactViewProps {
  items: Movie[];
  onOpenDetail: (movie: Movie) => void;
  onRemove: (id: number, mediaType?: MediaType) => void;
  onToggleFavorite?: (movie: Movie) => void;
  onAddToCollection?: (movie: Movie) => void;
}

const STATUS_SHORT: Record<string, { label: string; cls: string }> = {
  want: { label: "In Watchlist", cls: "bg-blue-500/15 text-blue-600 dark:text-blue-300" },
  watching: { label: "In Watchlist", cls: "bg-blue-500/15 text-blue-600 dark:text-blue-300" },
  watched: { label: "Watched", cls: "bg-primary/15 text-primary" },
  dropped: { label: "Dropped", cls: "bg-red-500/15 text-red-500 dark:text-red-300" },
};

/**
 * Cineaste Personal Film Archive — Compact Archive View
 * High-density table presentation for efficient overview of large collections.
 */
export function WatchlistCompactView({
  items,
  onOpenDetail,
  onRemove,
  onToggleFavorite,
  onAddToCollection,
}: WatchlistCompactViewProps) {
  const [failedImages, setFailedImages] = React.useState<Record<string, boolean>>({});

  return (
    <div className="rounded-[26px] bg-card cinema-surface-soft border-0 overflow-hidden space-y-1 p-2">
      {items.map((movie) => {
        const mId = movie.tmdb_id || movie.id;
        const ck = getCompositeKey(movie);
        const status = STATUS_SHORT[movie.status || "want"] || STATUS_SHORT.want;
        const posterUrl = !failedImages[ck]
          ? getTmdbImageUrl(movie.poster_path, "w185")
          : null;

        return (
          <div
            key={ck}
            className="flex items-center gap-3.5 px-3.5 py-2.5 hover:bg-muted/50 rounded-xl transition group/compact"
          >
            {/* 32px Mini Poster Thumbnail via reliable /api/image proxy */}
            <button
              type="button"
              onClick={() => onOpenDetail(movie)}
              className="w-9 h-12 rounded-md overflow-hidden bg-muted shrink-0 relative group-hover/compact:scale-105 transition cursor-pointer"
            >
              {posterUrl ? (
                <Image
                  src={posterUrl}
                  alt={movie.title}
                  fill
                  sizes="36px"
                  className="object-cover"
                  onError={() => setFailedImages((prev) => ({ ...prev, [ck]: true }))}
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-muted-foreground">
                  <Film className="w-4 h-4 opacity-40" />
                </div>
              )}
            </button>

            {/* Title */}
            <button
              type="button"
              onClick={() => onOpenDetail(movie)}
              className="flex-1 min-w-0 text-left text-sm sm:text-base font-semibold text-foreground hover:text-primary transition-colors truncate cursor-pointer inline-flex items-center gap-2"
            >
              <span className="truncate">{movie.title}</span>
              {isTvSeries(movie) && (
                <span className="shrink-0 rounded bg-elevated px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  TV
                </span>
              )}
            </button>

            {/* Release Year */}
            <span className="text-sm font-medium text-foreground/80 tabular-nums shrink-0">
              {formatYear(movie.release_date)}
            </span>

            {/* Distinct Personal Cineaste Rating vs Verified External Rating (IMDb / Letterboxd only) */}
            {(() => {
              const ext = getVerifiedExternalRatings(movie).primary;
              if (movie.rating) {
                return (
                  <span
                    title="Your Personal Cineaste Rating"
                    className="text-sm text-primary font-mono font-bold shrink-0 hidden sm:inline-flex items-center gap-1"
                  >
                    <Star className="w-3.5 h-3.5 fill-current" />
                    <span>{movie.rating}/10</span>
                  </span>
                );
              }
              if (ext) {
                return (
                  <span
                    title={`Verified ${ext.source} Rating`}
                    className="text-sm text-[#FBBF24] font-mono shrink-0 hidden sm:inline-flex items-center gap-1"
                  >
                    <Star className="w-3.5 h-3.5 fill-current" />
                    <span className="text-xs text-muted-foreground">{ext.shortLabel}</span>
                    <span>{ext.formatted}</span>
                  </span>
                );
              }
              return null;
            })()}

            {/* Unified Status Pill */}
            <span
              className={`text-xs px-2 py-0.5 rounded-md font-medium shrink-0 ${status.cls}`}
            >
              {status.label}
            </span>

            {/* Collection Action */}
            {onAddToCollection && (
              <button
                type="button"
                onClick={() => onAddToCollection(movie)}
                aria-label={`Add ${movie.title} to Collection`}
                title="Add to Collection"
                className="min-w-[44px] min-h-[44px] md:min-w-0 md:min-h-0 md:w-7 md:h-7 grid place-items-center rounded-lg text-muted-foreground hover:text-primary hover:bg-elevated transition shrink-0 cursor-pointer"
              >
                <FolderPlus className="w-3.5 h-3.5" />
              </button>
            )}

            {/* Favorite Action */}
            {onToggleFavorite && (
              <button
                type="button"
                onClick={() => onToggleFavorite(movie)}
                aria-label={movie.is_favorite ? `Remove ${movie.title} from favorites` : `Mark ${movie.title} as favorite`}
                aria-pressed={Boolean(movie.is_favorite)}
                title={movie.is_favorite ? "Remove from favorites" : "Mark as favorite"}
                className={`min-w-[44px] min-h-[44px] md:min-w-0 md:min-h-0 md:w-7 md:h-7 grid place-items-center rounded-lg transition shrink-0 cursor-pointer ${
                  movie.is_favorite
                    ? "text-rose-400 bg-rose-500/15"
                    : "text-muted-foreground hover:text-rose-400 hover:bg-elevated"
                }`}
              >
                <Heart
                  className={`w-3.5 h-3.5 ${
                    movie.is_favorite ? "fill-rose-500 text-rose-500" : ""
                  }`}
                />
              </button>
            )}

            {/* Remove Action */}
            <button
              type="button"
              onClick={() => onRemove(mId, getMediaType(movie))}
              aria-label={`Remove ${movie.title}`}
              title={isTvSeries(movie) ? "Remove series" : "Remove film"}
              className="min-w-[44px] min-h-[44px] md:min-w-0 md:min-h-0 md:w-7 md:h-7 grid place-items-center rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition shrink-0 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
