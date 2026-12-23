"use client";

import * as React from "react";
import Image from "next/image";
import {
  Star,
  Heart,
  Trash2,
  Info,
  Film,
  CheckCircle2,
  FolderPlus,
} from "lucide-react";
import { formatYear, formatRuntime } from "@/lib/utils";
import { getVerifiedExternalRatings } from "@/lib/external-ratings";
import { getTmdbImageUrl } from "@/lib/image-util";
import { getMovieLanguageCode, getMovieLanguageLabel } from "@/lib/library-metadata";
import { getCompositeKey, getMediaType, isTvSeries } from "@/lib/media-identity";
import {
  VaultMark,
  OrbitMark,
  CompletionFrameMark,
} from "./watchlist-icons";
import type { MediaType, Movie } from "@/types";

interface WatchlistListViewProps {
  items: Movie[];
  onOpenDetail: (movie: Movie) => void;
  onRemove: (id: number, mediaType?: MediaType) => void;
  onToggleWatched: (movie: Movie) => void;
  onToggleFavorite?: (movie: Movie) => void;
  onAddToCollection?: (movie: Movie) => void;
}

const STATUS_BADGES: Record<
  string,
  { label: string; cls: string; icon: React.ComponentType<{ size?: number; className?: string }> }
> = {
  want: {
    label: "In Watchlist",
    cls: "bg-blue-500/15 text-blue-600 dark:text-blue-300",
    icon: VaultMark,
  },
  watching: {
    label: "In Watchlist",
    cls: "bg-blue-500/15 text-blue-600 dark:text-blue-300",
    icon: OrbitMark,
  },
  watched: {
    label: "Watched",
    cls: "bg-primary/15 text-primary",
    icon: CompletionFrameMark,
  },
  dropped: {
    label: "Dropped",
    cls: "bg-red-500/15 text-red-500 dark:text-red-300",
    icon: Trash2,
  },
};

/**
 * Cineaste Personal Film Archive — Editorial List View
 * Detailed horizontal row presentation for comprehensive archive browsing.
 */
export function WatchlistListView({
  items,
  onOpenDetail,
  onRemove,
  onToggleWatched,
  onToggleFavorite,
  onAddToCollection,
}: WatchlistListViewProps) {
  const [failedImages, setFailedImages] = React.useState<Record<string, boolean>>({});

  return (
    <div className="rounded-[26px] bg-card cinema-surface-soft border-0 overflow-hidden space-y-1 p-2">
      {items.map((movie) => {
        const mId = movie.tmdb_id || movie.id;
        const ck = getCompositeKey(movie);
        const status = STATUS_BADGES[movie.status || "want"] || STATUS_BADGES.want;
        const StatusIcon = status.icon;
        const langCode = getMovieLanguageCode(movie);
        const langLabel = getMovieLanguageLabel(langCode);
        const watchedDateLabel = (() => {
          if (movie.status !== "watched" || !movie.watched_date) return null;
          const iso = movie.watched_date.slice(0, 10);
          const parsed = new Date(`${iso}T00:00:00`);
          if (isNaN(parsed.getTime())) return iso;
          return parsed.toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
            year: "numeric",
          });
        })();
        const displayYear = formatYear(movie.release_date);

        const posterUrl = !failedImages[ck]
          ? getTmdbImageUrl(movie.poster_path, "w185")
          : null;

        const genreList = (movie.genres || [])
          .map((g: any) => (typeof g === "string" ? g : g?.name || ""))
          .filter(Boolean);

        return (
          <div
            key={ck}
            className="flex items-center gap-4 sm:gap-5 p-3 sm:p-4 hover:bg-muted/50 rounded-xl transition-colors group/row"
          >
            {/* Poster Thumbnail via /api/image proxy */}
            <div
              onClick={() => onOpenDetail(movie)}
              className="relative w-14 sm:w-16 aspect-[2/3] rounded-xl overflow-hidden bg-muted shrink-0 shadow-md cursor-pointer group-hover/row:scale-[1.02] transition"
            >
              {posterUrl ? (
                <Image
                  src={posterUrl}
                  alt={movie.title}
                  fill
                  sizes="64px"
                  className="object-cover group-hover/row:scale-105 transition-transform duration-300"
                  onError={() => setFailedImages((prev) => ({ ...prev, [ck]: true }))}
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-muted-foreground">
                  <Film className="w-4 h-4 opacity-40" />
                </div>
              )}
            </div>

            {/* Film Main Info */}
            <div
              onClick={() => onOpenDetail(movie)}
              className="flex-1 min-w-0 cursor-pointer select-none"
            >
              <div className="flex items-center gap-2.5 flex-wrap">
                <h3 className="text-sm sm:text-base font-semibold text-foreground group-hover/row:text-primary transition-colors truncate">
                  {movie.title}
                </h3>
                {isTvSeries(movie) && (
                  <span className="shrink-0 rounded bg-elevated px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                    TV
                  </span>
                )}
                {displayYear && displayYear !== "--" && (
                  <span className="text-xs sm:text-sm font-medium text-muted-foreground tabular-nums">
                    {displayYear}
                  </span>
                )}
                {movie.runtime ? (
                  <span className="text-xs text-muted-foreground hidden sm:inline tabular-nums">
                    • {formatRuntime(movie.runtime)}
                  </span>
                ) : null}
                {watchedDateLabel && (
                  <span className="text-[11px] font-medium text-primary/90 hidden sm:inline tabular-nums">
                    • Watched {watchedDateLabel}
                  </span>
                )}
              </div>

              {/* Genres, Original Language & Note Excerpt */}
              <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                {langLabel && (
                  <span className="text-[11px] px-2 py-0.5 rounded-md bg-secondary/90 text-foreground/85 font-medium">
                    {langLabel}
                  </span>
                )}
                {genreList.slice(0, 3).map((g) => (
                  <span
                    key={g}
                    className="text-[11px] px-2 py-0.5 rounded-md bg-elevated text-muted-foreground"
                  >
                    {g}
                  </span>
                ))}
                {movie.review && (
                  <span className="text-xs text-muted-foreground font-editorial italic truncate max-w-xs hidden md:inline">
                    &ldquo;{movie.review}&rdquo;
                  </span>
                )}
              </div>
            </div>

            {/* Distinct Personal Cineaste Rating vs Verified External Rating (IMDb / Letterboxd only) */}
            <div className="shrink-0 flex items-center gap-3">
              {(() => {
                const ext = getVerifiedExternalRatings(movie).primary;
                if (movie.rating) {
                  return (
                    <div
                      title="Your Personal Cineaste Rating"
                      className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-primary/10 text-primary text-xs sm:text-sm font-semibold tabular-nums"
                    >
                      <Star className="w-3.5 h-3.5 fill-current" />
                      <span>{movie.rating}/10</span>
                    </div>
                  );
                }
                if (ext) {
                  return (
                    <div
                      title={`Verified ${ext.source} Rating`}
                      className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-elevated text-foreground text-xs sm:text-sm font-medium tabular-nums"
                    >
                      <Star className="w-3.5 h-3.5 fill-current" />
                      <span className="text-[11px] text-muted-foreground">{ext.shortLabel}</span>
                      <span>{ext.formatted}</span>
                    </div>
                  );
                }
                return null;
              })()}

              {/* Unified Status Pill */}
              <span
                className={`hidden sm:inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-md ${status.cls}`}
              >
                <StatusIcon size={13} />
                <span>{status.label}</span>
              </span>
            </div>

            {/* Quick Actions */}
            <div className="flex items-center gap-1 shrink-0">
              {onAddToCollection && (
                <button
                  type="button"
                  onClick={() => onAddToCollection(movie)}
                  aria-label={`Add ${movie.title} to Collection`}
                  title="Add to Collection"
                  className="min-w-[44px] min-h-[44px] md:min-w-0 md:min-h-0 md:w-8 md:h-8 rounded-lg grid place-items-center text-muted-foreground hover:text-primary hover:bg-elevated transition cursor-pointer"
                >
                  <FolderPlus className="w-4 h-4" />
                </button>
              )}

              {onToggleFavorite && (
                <button
                  type="button"
                  onClick={() => onToggleFavorite(movie)}
                  aria-label={movie.is_favorite ? `Remove ${movie.title} from Favorites` : `Add ${movie.title} to Favorites`}
                  aria-pressed={Boolean(movie.is_favorite)}
                  title={movie.is_favorite ? "Remove from favorites" : "Mark as favorite"}
                  className={`min-w-[44px] min-h-[44px] md:min-w-0 md:min-h-0 md:w-8 md:h-8 rounded-lg grid place-items-center transition cursor-pointer ${
                    movie.is_favorite
                      ? "text-rose-400 bg-rose-500/15"
                      : "text-muted-foreground hover:text-rose-400 hover:bg-elevated"
                  }`}
                >
                  <Heart
                    className={`w-4 h-4 ${
                      movie.is_favorite ? "fill-rose-500 text-rose-500" : ""
                    }`}
                  />
                </button>
              )}

              <button
                type="button"
                onClick={() => onToggleWatched(movie)}
                aria-label={movie.status === "watched" ? `Mark ${movie.title} as Unwatched` : `Mark ${movie.title} as Watched`}
                aria-pressed={movie.status === "watched"}
                title={movie.status === "watched" ? "Mark as unwatched" : "Mark as watched"}
                className={`min-w-[44px] min-h-[44px] md:min-w-0 md:min-h-0 md:w-8 md:h-8 rounded-lg grid place-items-center transition cursor-pointer ${
                  movie.status === "watched"
                    ? "text-primary bg-primary/10"
                    : "text-muted-foreground hover:text-foreground hover:bg-elevated"
                }`}
              >
                <CheckCircle2 className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => onOpenDetail(movie)}
                aria-label={`View details for ${movie.title}`}
                title="View Details"
                className="min-w-[44px] min-h-[44px] md:min-w-0 md:min-h-0 md:w-8 md:h-8 rounded-lg grid place-items-center text-muted-foreground hover:text-foreground hover:bg-elevated transition cursor-pointer"
              >
                <Info className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => onRemove(mId, getMediaType(movie))}
                aria-label={`Remove ${movie.title}`}
                title={isTvSeries(movie) ? "Remove series" : "Remove film"}
                className="min-w-[44px] min-h-[44px] md:min-w-0 md:min-h-0 md:w-8 md:h-8 rounded-lg grid place-items-center text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
