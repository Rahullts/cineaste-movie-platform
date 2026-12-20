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
    ? getTmdbImageUrl(movie.backdrop_path, "w1280")
    : movie?.poster_path
      ? getTmdbImageUrl(movie.poster_path, "w780")
      : null;

  const posterUrl = movie?.poster_path
    ? getTmdbImageUrl(movie.poster_path, "w500")
    : null;

  const { imdb: imdbScore, letterboxd: letterboxdScore } = getVerifiedExternalRatings(movie);
  const tmdbFallbackScore =
    imdbScore === null && typeof movie?.vote_average === "number" && movie.vote_average > 0
      ? movie.vote_average
      : null;
  const hasTrailer = Boolean(movie?.trailer_key);
  const hasBackdrop = Boolean(movie?.backdrop_path);

  return (
    <section
      aria-label="Film Overview Hero"
      className="relative min-h-[78svh] sm:min-h-[86svh] flex flex-col justify-between pt-20 sm:pt-24 pb-10 sm:pb-14 overflow-hidden bg-background"
    >
      {/* Full-Bleed Theatrical Backdrop with Dual Directional Scrims */}
      <div aria-hidden="true" className="absolute inset-0 pointer-events-none select-none">
        {backdropUrl && (
          <ProxiedImage
            src={backdropUrl}
            alt=""
            loading="eager"
            fetchPriority="high"
            className="w-full h-full object-cover object-[center_20%] opacity-60 dark:opacity-72 scale-[1.01]"
          />
        )}
        {/* Left-to-right scrim keeps focal copy razor-sharp while opening artwork on the right */}
        <div className="absolute inset-0 bg-gradient-to-r from-background via-background/72 dark:from-black dark:via-black/62 to-transparent" />
        {/* Bottom-to-top melt seamlessly transitions into OLED canvas */}
        <div className="absolute inset-x-0 bottom-0 h-56 bg-gradient-to-t from-background via-background/75 dark:from-black dark:via-black/75 to-transparent" />
        {/* Gentle top fade for transparent header legibility */}
        <div className="absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-background/80 dark:from-black/80 to-transparent" />
      </div>

      {/* Top Navigation Row (scrolls naturally — never overlaps CTA bar) */}
      <div className="relative z-10 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 min-h-[40px] h-10 px-4 rounded-full bg-card/85 dark:bg-black/55 backdrop-blur-xl glass-rim border-0 text-xs font-medium text-foreground hover:text-primary transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back</span>
        </button>

        <button
          type="button"
          onClick={onShare}
          className="inline-flex items-center gap-1.5 min-h-[40px] h-10 px-4 rounded-full bg-card/85 dark:bg-black/55 backdrop-blur-xl glass-rim border-0 text-xs font-medium text-foreground/85 hover:text-primary transition-colors cursor-pointer"
        >
          <Share2 className="w-3.5 h-3.5" />
          <span>{shareFeedback || "Share"}</span>
        </button>
      </div>

      {/* Bottom-Anchored Primeflix-Inspired Editorial Hero Stack */}
      <div className="relative z-10 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 pt-24 sm:pt-32">
        <div className="flex flex-col md:flex-row gap-6 md:gap-10 items-start md:items-end">
          {/* Show vertical 2:3 poster only when backdrop is absent */}
          {!hasBackdrop && posterUrl && (
            <div className="w-40 sm:w-48 md:w-56 shrink-0 aspect-[2/3] rounded-2xl overflow-hidden bg-elevated border-0 shadow-[0_24px_56px_-12px_rgba(0,0,0,0.85)]">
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
          )}

          <div className="flex-1 min-w-0 max-w-3xl space-y-4">
            <div className="space-y-2">
              <h1 className="font-heading text-4xl sm:text-5xl lg:text-[3.5rem] font-extrabold tracking-[-0.03em] leading-[1.03] text-foreground drop-shadow-[0_6px_28px_rgba(0,0,0,0.55)]">
                {movie.title}
              </h1>
              {movie.original_title &&
                movie.original_title.toLowerCase() !== movie.title?.toLowerCase() && (
                  <p className="text-xs sm:text-sm text-muted-foreground">
                    Original title: {movie.original_title}
                  </p>
                )}
              {movie.tagline && (
                <p className="italic text-base sm:text-lg text-foreground/75 pt-0.5">
                  {movie.tagline}
                </p>
              )}
            </div>

            {/* Clean Dot-Separated Metadata Row (Primeflix Scannability + Verified Cineaste Facts) */}
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-2 text-xs sm:text-sm text-foreground/85 tabular-nums">
              {imdbScore !== null && (
                <span className="inline-flex items-center gap-1 font-semibold text-foreground">
                  <Star className="w-3.5 h-3.5 text-[#FFD60A] fill-[#FFD60A]" />
                  <span>{imdbScore.toFixed(1)}</span>
                  <span className="text-[11px] font-medium text-muted-foreground">IMDb</span>
                </span>
              )}
              {tmdbFallbackScore !== null && (
                <span className="inline-flex items-center gap-1 font-semibold text-foreground">
                  <Star className="w-3.5 h-3.5 text-primary fill-primary" />
                  <span>{tmdbFallbackScore.toFixed(1)}</span>
                  <span className="text-[11px] font-medium text-muted-foreground">TMDB</span>
                </span>
              )}
              {letterboxdScore !== null && (
                <span className="inline-flex items-center gap-1 font-semibold text-primary">
                  <span>LB {letterboxdScore.toFixed(1)}</span>
                </span>
              )}
              {movie.release_date && (
                <span className="inline-flex items-center gap-2.5">
                  <span aria-hidden="true" className="w-1 h-1 rounded-full bg-foreground/40" />
                  <span className="font-medium">{formatYear(movie.release_date)}</span>
                </span>
              )}
              {movie.runtime > 0 && (
                <span className="inline-flex items-center gap-2.5">
                  <span aria-hidden="true" className="w-1 h-1 rounded-full bg-foreground/40" />
                  <span>{formatRuntime(movie.runtime)}</span>
                </span>
              )}
              {genreList.length > 0 && (
                <span className="inline-flex items-center gap-2.5">
                  <span aria-hidden="true" className="hidden sm:inline-block w-1 h-1 rounded-full bg-foreground/40" />
                  <span className="text-foreground/80">{genreList.slice(0, 3).join(" · ")}</span>
                </span>
              )}
              {movie?.certification && (
                <span className="px-2 py-0.5 rounded bg-foreground/10 backdrop-blur-sm text-[11px] font-semibold tracking-wider text-foreground">
                  {movie.certification}
                </span>
              )}
            </div>

            {/* Directly Visible Synopsis (avoids hidden-until-hover friction) */}
            {movie?.overview && (
              <p className="text-sm sm:text-base lg:text-[17px] text-foreground/85 max-w-2xl leading-[1.6] line-clamp-4">
                {movie.overview}
              </p>
            )}

            {/* Concise Director & Personal Rating Anchor */}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs sm:text-sm text-muted-foreground">
              {directorName && (
                <span>
                  Directed by{" "}
                  {directorPersonId ? (
                    <Link
                      href={`/person/${directorPersonId}`}
                      className="text-foreground font-semibold hover:text-primary transition-colors"
                    >
                      {directorName}
                    </Link>
                  ) : (
                    <span className="text-foreground font-semibold">{directorName}</span>
                  )}
                </span>
              )}
              {languageLabel && languageLabel !== "--" && (
                <span>{languageLabel}</span>
              )}
              {statusLabel && statusLabel !== "Released" && (
                <span className="text-primary font-semibold">{statusLabel}</span>
              )}
              {personalRating > 0 && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-primary/15 text-primary font-semibold text-xs tabular-nums">
                  <Star className="w-3 h-3 fill-primary text-primary" />
                  <span>Your Score {personalRating}/10</span>
                </span>
              )}
            </div>

            {/* High-Contrast Action Row (Primeflix Visual Weight + Cineaste Tracking Actions) */}
            <div className="flex flex-wrap items-center gap-2 sm:gap-2.5 pt-2">
              <button
                type="button"
                disabled={pendingAction === "watchlist"}
                onClick={onToggleWatchlist}
                aria-pressed={isInWatchlist}
                data-testid="detail-watchlist-btn"
                className={cn(
                  "h-11 sm:h-12 px-6 rounded-full text-xs sm:text-sm font-bold inline-flex items-center gap-2 transition-all cursor-pointer disabled:opacity-75 shadow-lg active:scale-[0.98]",
                  isInWatchlist
                    ? "bg-primary text-primary-foreground"
                    : "bg-foreground text-background hover:opacity-90"
                )}
              >
                {pendingAction === "watchlist" ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : isInWatchlist ? (
                  <Check className="w-4 h-4 stroke-[2.5]" />
                ) : (
                  <Bookmark className="w-4 h-4 stroke-[2]" />
                )}
                <span>
                  {pendingAction === "watchlist"
                    ? "Saving..."
                    : isInWatchlist
                      ? "In Watchlist"
                      : "Watchlist"}
                </span>
              </button>

              <button
                type="button"
                onClick={onOpenTrailer}
                data-testid="detail-trailer-btn"
                className={cn(
                  "h-11 sm:h-12 px-5 rounded-full backdrop-blur-xl glass-rim border-0 text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer",
                  hasTrailer
                    ? "bg-foreground/12 text-foreground hover:bg-foreground/20"
                    : "bg-foreground/8 text-muted-foreground hover:text-foreground hover:bg-foreground/15"
                )}
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>Trailer</span>
              </button>

              <button
                type="button"
                disabled={pendingAction === "watched"}
                onClick={onToggleWatched}
                aria-pressed={isWatched}
                data-testid="detail-watched-btn"
                title={isWatched ? "Watched" : "Mark as Watched"}
                className={cn(
                  "h-11 sm:h-12 px-4 rounded-full backdrop-blur-xl glass-rim border-0 text-xs sm:text-sm font-medium inline-flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-75",
                  isWatched
                    ? "bg-primary/20 text-primary font-semibold"
                    : "bg-foreground/12 text-foreground hover:bg-foreground/20"
                )}
              >
                {pendingAction === "watched" ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Eye className="w-4 h-4 stroke-[1.9]" />
                )}
                <span className="hidden sm:inline">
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
                title={isFavorite ? "Favorited" : "Favorite"}
                className={cn(
                  "h-11 w-11 sm:h-12 sm:w-12 rounded-full backdrop-blur-xl glass-rim border-0 grid place-items-center transition-colors cursor-pointer disabled:opacity-75",
                  isFavorite
                    ? "bg-rose-500/20 text-rose-500"
                    : "bg-foreground/12 text-foreground/85 hover:text-foreground hover:bg-foreground/20"
                )}
              >
                {pendingAction === "favorite" ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Heart
                    className={cn("w-4 h-4 stroke-[1.9]", isFavorite && "fill-rose-500 text-rose-500")}
                  />
                )}
              </button>

              <button
                type="button"
                onClick={onOpenCollection}
                aria-label="Add to Collection"
                title="Add to Collection"
                className="h-11 w-11 sm:h-12 sm:w-12 rounded-full backdrop-blur-xl glass-rim border-0 bg-foreground/12 text-foreground/85 hover:text-foreground hover:bg-foreground/20 grid place-items-center transition-colors cursor-pointer"
              >
                <FolderPlus className="w-4 h-4 stroke-[1.9]" />
              </button>

              <a
                href="#similars"
                className="hidden md:inline-flex items-center gap-1.5 h-12 px-4 rounded-full backdrop-blur-xl glass-rim bg-foreground/10 hover:bg-foreground/20 text-xs sm:text-sm font-medium text-foreground/85 hover:text-foreground transition-colors"
              >
                <span>Similar</span>
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
