"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Bookmark,
  Check,
  Eye,
  Film,
  FolderPlus,
  Heart,
  Loader2,
  Play,
  Share2,
  Star,
} from "lucide-react";
import { getTmdbImageUrl } from "@/lib/image-util";
import { ProxiedImage } from "@/components/ui/proxied-image";
import { getVerifiedExternalRatings } from "@/lib/external-ratings";
import { formatRuntime, formatYear, cn } from "@/lib/utils";
import type { Movie } from "@/types";

interface MovieEditorialHeroProps {
  movie: any;
  isInWatchlist: boolean;
  isWatched: boolean;
  isFavorite: boolean;
  pendingAction?: "watchlist" | "watched" | "favorite" | null;
  personalRating: number;
  directorName: string | null;
  directorPersonId: number | null;
  genreList: string[];
  statusLabel: string;
  languageLabel: string;
  onBack: () => void;
  onShare: () => void;
  shareFeedback: string | null;
  onToggleWatchlist: () => void;
  onToggleWatched: () => void;
  onToggleFavorite: () => void;
  onOpenCollection: () => void;
  onOpenTrailer: () => void;
}

export function MovieEditorialHero({
  movie,
  isInWatchlist,
  isWatched,
  isFavorite,
  pendingAction = null,
  personalRating,
  directorName,
  directorPersonId,
  genreList,
  statusLabel,
  languageLabel,
  onBack,
  onShare,
  shareFeedback,
  onToggleWatchlist,
  onToggleWatched,
  onToggleFavorite,
  onOpenCollection,
  onOpenTrailer,
}: MovieEditorialHeroProps) {
  const backdropUrl = movie?.backdrop_path
    ? getTmdbImageUrl(movie.backdrop_path, "original")
    : movie?.poster_path
      ? getTmdbImageUrl(movie.poster_path, "original")
      : null;

  const posterUrl = movie?.poster_path
    ? getTmdbImageUrl(movie.poster_path, "w500")
    : null;

  const { imdb: imdbScore, letterboxd: letterboxdScore } = getVerifiedExternalRatings(movie);
  const hasTrailer = Boolean(movie?.trailer_key);

  return (
    <section
      aria-label="Film Overview Hero"
      className="relative pt-20 sm:pt-24 pb-10 overflow-hidden"
    >
      {/* Atmospheric Backdrop with Seamless Bottom Dissolve */}
      <div aria-hidden="true" className="absolute inset-0 pointer-events-none select-none">
        {backdropUrl && (
          <ProxiedImage
            src={backdropUrl}
            alt=""
            loading="eager"
            className="w-full h-full object-cover object-[center_22%] opacity-25 dark:opacity-35 scale-[1.03]"
          />
        )}
        <div className="cinema-grain absolute inset-0 opacity-[0.03]" />
        <div className="absolute inset-0 bg-gradient-to-r from-background via-background/85 to-background/60 dark:from-[#090C0D] dark:via-[#090C0D]/80 dark:to-[#090C0D]/55" />
        <div className="absolute inset-x-0 bottom-0 h-44 bg-gradient-to-t from-background via-background/85 to-transparent" />
      </div>

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        {/* Top Navigation Row */}
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-0 h-10 sm:h-9 px-3 rounded-lg bg-card/85 backdrop-blur-md border border-border text-xs font-medium text-foreground hover:border-primary/40 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back</span>
          </button>

          <button
            type="button"
            onClick={onShare}
            className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-0 h-10 sm:h-9 px-3 rounded-lg bg-card/85 backdrop-blur-md border border-border text-xs font-medium text-muted-foreground hover:text-foreground hover:border-primary/40 transition-colors cursor-pointer"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span>{shareFeedback || "Share"}</span>
          </button>
        </div>

        {/* Poster + Editorial Details */}
        <div className="flex flex-col md:flex-row gap-6 md:gap-9 lg:gap-11 items-start md:items-end">
          {/* Refined Poster Plate */}
          <div className="w-40 sm:w-48 md:w-56 shrink-0 aspect-[2/3] rounded-xl overflow-hidden bg-elevated border border-[rgba(233,231,222,0.14)] shadow-[0_20px_56px_rgba(0,0,0,0.6)]">
            <ProxiedImage
              src={posterUrl}
              alt={movie.title}
              loading="eager"
              fetchPriority="high"
              className="w-full h-full object-cover"
              fallback={
                <div className="w-full h-full grid place-items-center text-muted-foreground">
                  <Film className="w-8 h-8 opacity-40" />
                </div>
              }
            />
          </div>

          {/* Title, Attribution, Separated Scores & Rectangular Actions */}
          <div className="flex-1 min-w-0 space-y-4 pb-1">
            {/* Release Metadata Strip */}
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium uppercase tracking-[0.14em]">
              <span className="text-primary">{statusLabel}</span>
              {languageLabel && languageLabel !== "--" && (
                <>
                  <span className="text-border">•</span>
                  <span className="text-muted-foreground">{languageLabel}</span>
                </>
              )}
              {movie?.certification && (
                <span className="px-1.5 py-0.5 rounded bg-elevated border border-border text-foreground tracking-wider">
                  {movie.certification}
                </span>
              )}
            </div>

            <div className="space-y-1.5">
              <h1 className="font-heading text-3xl sm:text-4xl lg:text-[2.75rem] font-bold tracking-[-0.025em] leading-[1.06] text-foreground">
                {movie.title}
              </h1>
              {movie.original_title &&
                movie.original_title.toLowerCase() !== movie.title?.toLowerCase() && (
                  <p className="text-xs sm:text-sm text-muted-foreground">
                    Original title: {movie.original_title}
                  </p>
                )}
              {movie.tagline && (
                <p className="font-editorial italic text-base sm:text-lg text-muted-foreground pt-0.5">
                  &ldquo;{movie.tagline}&rdquo;
                </p>
              )}
            </div>

            {/* Clean Dot-Separated Metadata Row */}
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs sm:text-sm text-muted-foreground tabular-nums">
              {movie.release_date && (
                <span className="text-foreground font-medium">
                  {formatYear(movie.release_date)}
                </span>
              )}
              {movie.runtime > 0 && (
                <>
                  <span>•</span>
                  <span>{formatRuntime(movie.runtime)}</span>
                </>
              )}
              {directorName && (
                <>
                  <span>•</span>
                  <span>
                    Directed by{" "}
                    {directorPersonId ? (
                      <Link
                        href={`/person/${directorPersonId}`}
                        className="text-foreground font-medium hover:text-primary underline decoration-border underline-offset-4 transition-colors"
                      >
                        {directorName}
                      </Link>
                    ) : (
                      <span className="text-foreground font-medium">{directorName}</span>
                    )}
                  </span>
                </>
              )}
              {genreList.length > 0 && (
                <>
                  <span>•</span>
                  <span>{genreList.join(", ")}</span>
                </>
              )}
            </div>

            {/* Short Synopsis Excerpt */}
            {movie?.overview && (
              <p className="text-xs sm:text-sm text-[#A6B2A8] max-w-2xl leading-relaxed line-clamp-2">
                {movie.overview}
              </p>
            )}

            {/* Strictly Separated Scores (Personal vs Verified IMDb / Letterboxd) */}
            {(personalRating > 0 || imdbScore !== null || letterboxdScore !== null) && (
              <div className="flex flex-wrap items-center gap-2.5 pt-0.5">
                {personalRating > 0 && (
                  <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-primary/10 border border-primary/30 text-xs tabular-nums">
                    <Star className="w-3.5 h-3.5 text-primary fill-primary" />
                    <span className="uppercase tracking-[0.12em] text-primary font-medium">
                      Your Score
                    </span>
                    <strong className="text-foreground font-semibold text-sm">
                      {personalRating}/10
                    </strong>
                  </div>
                )}

                {imdbScore !== null && (
                  <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-card border border-border text-xs tabular-nums">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-amber-300">
                      IMDb
                    </span>
                    <strong className="text-foreground font-semibold text-sm">
                      {imdbScore.toFixed(1)}
                    </strong>
                  </div>
                )}

                {letterboxdScore !== null && (
                  <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-card border border-border text-xs tabular-nums">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-primary">
                      Letterboxd
                    </span>
                    <strong className="text-foreground font-semibold text-sm">
                      {letterboxdScore.toFixed(1)}
                    </strong>
                  </div>
                )}
              </div>
            )}

            {/* Refined Rectangular Action Controls */}
            <div className="flex flex-wrap items-center gap-2.5 pt-2">
              <button
                type="button"
                disabled={pendingAction === "watchlist"}
                onClick={onToggleWatchlist}
                aria-pressed={isInWatchlist}
                data-testid="detail-watchlist-btn"
                className={cn(
                  "min-h-[44px] sm:min-h-0 h-11 sm:h-10 px-4 rounded-lg text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-75",
                  isInWatchlist
                    ? "bg-primary text-primary-foreground"
                    : "bg-foreground text-background hover:opacity-90"
                )}
              >
                {pendingAction === "watchlist" ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : isInWatchlist ? (
                  <Check className="w-4 h-4 stroke-[2.25]" />
                ) : (
                  <Bookmark className="w-4 h-4 stroke-[1.75]" />
                )}
                <span>
                  {pendingAction === "watchlist"
                    ? "Saving..."
                    : isInWatchlist
                      ? "In Watchlist"
                      : "Add to Watchlist"}
                </span>
              </button>

              <button
                type="button"
                disabled={pendingAction === "watched"}
                onClick={onToggleWatched}
                aria-pressed={isWatched}
                data-testid="detail-watched-btn"
                className={cn(
                  "min-h-[44px] sm:min-h-0 h-11 sm:h-10 px-3.5 rounded-lg border text-xs sm:text-sm font-medium inline-flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-75",
                  isWatched
                    ? "bg-primary/15 border-primary/40 text-primary"
                    : "bg-card border-border text-foreground hover:border-primary/40"
                )}
              >
                {pendingAction === "watched" ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Eye className="w-4 h-4 stroke-[1.75]" />
                )}
                <span>
                  {pendingAction === "watched"
                    ? "Updating..."
                    : isWatched
                      ? "Watched"
                      : "Mark Watched"}
                </span>
              </button>

              <button
                type="button"
                disabled={pendingAction === "favorite"}
                onClick={onToggleFavorite}
                data-testid="detail-favorite-btn"
                aria-label={isFavorite ? "Remove from Favorites" : "Add to Favorites"}
                aria-pressed={isFavorite}
                className={cn(
                  "min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0 h-11 sm:h-10 px-3 rounded-lg border text-xs sm:text-sm font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-75",
                  isFavorite
                    ? "bg-rose-500/15 border-rose-500/40 text-rose-400"
                    : "bg-card border-border text-muted-foreground hover:text-foreground hover:border-primary/40"
                )}
              >
                {pendingAction === "favorite" ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Heart
                    className={cn("w-4 h-4 stroke-[1.75]", isFavorite && "fill-rose-500 text-rose-500")}
                  />
                )}
                <span className="hidden sm:inline">
                  {isFavorite ? "Favorited" : "Favorite"}
                </span>
              </button>

              <button
                type="button"
                onClick={onOpenCollection}
                className="min-h-[44px] sm:min-h-0 h-11 sm:h-10 px-3.5 rounded-lg bg-card border border-border text-xs sm:text-sm font-medium text-foreground hover:border-primary/40 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <FolderPlus className="w-4 h-4 stroke-[1.75]" />
                <span>Collection</span>
              </button>

              <button
                type="button"
                onClick={onOpenTrailer}
                data-testid="detail-trailer-btn"
                className={cn(
                  "min-h-[44px] sm:min-h-0 h-11 sm:h-10 px-3.5 rounded-lg border text-xs sm:text-sm font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer",
                  hasTrailer
                    ? "bg-card border-border text-foreground hover:border-primary/40"
                    : "bg-card/60 border-border text-muted-foreground hover:text-foreground"
                )}
              >
                <Play className="w-3.5 h-3.5 stroke-[2]" />
                <span>Play Trailer</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
