"use client";

import * as React from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Bookmark, Check, CheckCircle2, Eye, Film, Heart, Plus, Star } from "lucide-react";
import { useLibrary } from "@/lib/library-store";
import { getVerifiedExternalRatings } from "@/lib/external-ratings";
import { formatYear, cn } from "@/lib/utils";
import type { Movie } from "@/types";

export interface MoviePosterCardProps {
  movie: Movie;
  variant?: "carousel" | "grid";
  index?: number;
  subLabel?: string;
  watchedDate?: string;
  personalRating?: number;
  recommendationReason?: string;
  isWatchlist?: boolean;
  isFavorite?: boolean;
  isWatched?: boolean;
  showActions?: boolean;
  /** Refined Dashboard mode: strict portrait posters, borderless dark action circles, clean editorial metadata */
  editorialDashboard?: boolean;
  /** Strict rating source policy: show IMDb / Letterboxd only when genuinely provided (never TMDB vote_average) */
  strictRatingSource?: boolean;
  /** Show Watched / Rate trigger inside poster quick actions */
  enableWatchedAction?: boolean;
  /** Explicitly elevate fetchpriority for visible above-the-fold LCP cards only */
  prioritize?: boolean;
  onOpenDetail?: (movie: Movie) => void;
  onToggleWatchlist?: (movie: Movie) => void;
  onToggleWatched?: (movie: Movie) => void;
  onToggleFavorite?: (movie: Movie) => void;
  onRemove?: (id: number) => void;
  className?: string;
}

/**
 * Cineaste Editorial Movie Poster Card
 *
 * Clean, borderless 2:3 film poster presentation with separated dark floating
 * action circles, sharp readable release years, and accurate rating labels.
 */
export function MoviePosterCard({
  movie,
  variant = "grid",
  index = 0,
  subLabel,
  watchedDate,
  personalRating,
  recommendationReason,
  isWatchlist,
  isFavorite,
  isWatched,
  showActions = true,
  editorialDashboard = false,
  strictRatingSource: _strictRatingSource = true,
  enableWatchedAction = false,
  prioritize = false,
  onOpenDetail,
  onToggleWatchlist,
  onToggleWatched,
  onToggleFavorite,
  className,
}: MoviePosterCardProps) {
  const router = useRouter();
  const library = useLibrary();
  const imgRef = React.useRef<HTMLImageElement | null>(null);
  const [fallbackIdx, setFallbackIdx] = React.useState(0);
  const [hasExhaustedFallbacks, setHasExhaustedFallbacks] = React.useState(false);
  const [isImageLoaded, setIsImageLoaded] = React.useState(false);

  const tmdbId = movie.tmdb_id || movie.id;
  const userMovie = React.useMemo(() => {
    if (!library.movies || !tmdbId) return null;
    return library.movies.find((m) => (m.tmdb_id || m.id) === tmdbId) || null;
  }, [library.movies, tmdbId]);

  const activeWatchlist =
    isWatchlist ??
    Boolean(
      userMovie
        ? userMovie.status === "want" || userMovie.status === "watching"
        : !library.isLoaded && (movie.status === "want" || movie.status === "watching")
    );

  const activeFavorite =
    isFavorite ??
    Boolean(userMovie ? userMovie.is_favorite : !library.isLoaded && movie.is_favorite);

  const isWatchedMovie =
    isWatched ??
    Boolean(
      userMovie ? userMovie.status === "watched" : !library.isLoaded && movie.status === "watched"
    );

  const resolvedPersonalRating = React.useMemo(() => {
    if (typeof personalRating === "number" && personalRating > 0) return personalRating;
    if (typeof userMovie?.rating === "number" && userMovie.rating > 0) return userMovie.rating;
    if (typeof movie.rating === "number" && movie.rating > 0) return movie.rating;
    return null;
  }, [personalRating, userMovie?.rating, movie.rating]);

  React.useEffect(() => {
    setFallbackIdx(0);
    setHasExhaustedFallbacks(false);
    setIsImageLoaded(false);
  }, [movie.poster_path, movie.backdrop_path, tmdbId]);

  const handleImageError = () => {
    setIsImageLoaded(false);
    if (fallbackIdx < candidateUrls.length - 1) {
      setFallbackIdx((prev) => prev + 1);
    } else {
      setHasExhaustedFallbacks(true);
    }
  };

  const candidateUrls = React.useMemo(() => {
    const urls: string[] = [];
    if (movie.poster_path) {
      const cleanP = movie.poster_path.startsWith("/") ? movie.poster_path : `/${movie.poster_path}`;
      urls.push(`/api/image?path=${encodeURIComponent(cleanP)}&w=500`);
      urls.push(`/api/image?path=${encodeURIComponent(cleanP)}&w=780`);
      urls.push(`https://image.tmdb.org/t/p/w500${cleanP}`);
      urls.push(
        `https://wsrv.nl/?url=${encodeURIComponent(`image.tmdb.org/t/p/w500${cleanP}`)}&output=webp&q=85`
      );
    }
    if (!editorialDashboard && movie.backdrop_path) {
      const cleanB = movie.backdrop_path.startsWith("/")
        ? movie.backdrop_path
        : `/${movie.backdrop_path}`;
      urls.push(`/api/image?path=${encodeURIComponent(cleanB)}&w=780`);
      urls.push(`https://image.tmdb.org/t/p/w780${cleanB}`);
    }
    return urls;
  }, [movie.poster_path, movie.backdrop_path, editorialDashboard]);

  const posterUrl = !hasExhaustedFallbacks ? candidateUrls[fallbackIdx] || null : null;

  React.useEffect(() => {
    if (posterUrl && imgRef.current?.complete && imgRef.current.naturalWidth > 0) {
      setIsImageLoaded(true);
    }
  }, [posterUrl]);

  const { primary: verifiedExternalRating } = getVerifiedExternalRatings(movie);
  const imdbScore = verifiedExternalRating?.source === "IMDb" ? verifiedExternalRating.formatted : null;
  const letterboxdScore =
    verifiedExternalRating?.source === "Letterboxd" ? verifiedExternalRating.formatted : null;

  const releaseYear = formatYear(movie.release_date);

  const genreDisplay = React.useMemo(() => {
    if (Array.isArray(movie.genres) && movie.genres.length > 0) {
      const first = movie.genres[0];
      return typeof first === "string" ? first : first.name;
    }
    return null;
  }, [movie.genres]);

  const runtimeDisplay = React.useMemo(() => {
    if (!movie.runtime || movie.runtime <= 0) return null;
    const hrs = Math.floor(movie.runtime / 60);
    const mins = movie.runtime % 60;
    return hrs > 0 ? `${hrs}h ${mins}m` : `${mins}m`;
  }, [movie.runtime]);

  const hasHoverMetadata = Boolean(genreDisplay || runtimeDisplay);

  const handleCardClick = () => {
    if (onOpenDetail) {
      onOpenDetail(movie);
    } else {
      router.push(`/movie/${tmdbId}`);
    }
  };

  const handleWatchlistClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (onToggleWatchlist) {
      onToggleWatchlist(movie);
    } else if (activeWatchlist) {
      library.removeFromWatchlist(tmdbId);
    } else {
      library.addToWatchlist(movie);
    }
  };

  const handleWatchedClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (onToggleWatched) {
      onToggleWatched(userMovie || movie);
    } else if (isWatchedMovie) {
      library.updateStatus(tmdbId, "want");
    } else {
      library.markWatched(userMovie || movie);
    }
  };

  const handleFavoriteClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (onToggleFavorite) {
      onToggleFavorite(movie);
    } else {
      library.toggleFavorite(userMovie || movie);
    }
  };

  return (
    <article
      data-testid="movie-card"
      data-movie-id={tmdbId}
      onClick={handleCardClick}
      className={cn(
        "group relative flex flex-col select-none cursor-pointer outline-none focus:outline-none focus-visible:outline-none",
        showActions ? "transition-all duration-300" : "",
        variant === "carousel"
          ? editorialDashboard
            ? "w-[146px] sm:w-[166px] md:w-[178px] lg:w-[186px] xl:w-[198px] shrink-0"
            : "w-[155px] sm:w-[180px] md:w-[195px] shrink-0"
          : "w-full",
        className
      )}
    >
      {/* 1. Crisp 2:3 Editorial Poster Frame */}
      <div
        className={cn(
          "relative aspect-[2/3] w-full rounded-xl overflow-hidden bg-[#101715] border border-[rgba(233,231,222,0.09)] shadow-[0_8px_24px_rgba(0,0,0,0.45)] transition-all duration-200",
          showActions && "group-hover:-translate-y-0.5 group-hover:border-[rgba(233,231,222,0.2)] group-hover:shadow-[0_14px_32px_rgba(0,0,0,0.65)]"
        )}
      >
        {posterUrl ? (
          <>
            {!isImageLoaded && (
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-br from-[#101715] via-[#171F1C] to-[#101715] animate-pulse"
              />
            )}
            <Image
              ref={imgRef}
              src={posterUrl}
              alt={movie.title || "Movie poster"}
              fill
              sizes={
                variant === "carousel"
                  ? "(max-width: 640px) 150px, (max-width: 1024px) 172px, 184px"
                  : "(max-width: 640px) 46vw, (max-width: 1024px) 24vw, 185px"
              }
              className={cn(
                "object-cover object-center transition-all duration-300 ease-out",
                isImageLoaded ? "opacity-100" : "opacity-0",
                showActions && "group-hover:scale-[1.03]"
              )}
              onLoad={() => setIsImageLoaded(true)}
              onError={handleImageError}
              priority={prioritize && index < 2}
              loading={prioritize && index < 2 ? "eager" : "lazy"}
              decoding="async"
            />
          </>
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-between p-4 text-center bg-gradient-to-b from-[#171F1C] via-[#101715] to-[#090C0D]">
            <div className="w-8 h-8 rounded-lg bg-white/[0.04] grid place-items-center text-primary/75 mt-3">
              <Film className="w-4 h-4 stroke-[1.75]" />
            </div>
            <div className="space-y-1 my-auto px-1">
              <p className="font-heading font-semibold text-xs sm:text-[13px] text-[#E9E7DE] line-clamp-3 leading-snug">
                {movie.title}
              </p>
              {releaseYear && releaseYear !== "--" && (
                <p className="text-xs font-medium tabular-nums text-[#A6B2A8]">{releaseYear}</p>
              )}
            </div>
            <div className="text-[10px] uppercase tracking-[0.16em] text-[#A6B2A8]/70 mb-1">
              Archive
            </div>
          </div>
        )}

        {/* Restrained Bottom Vignette */}
        <div
          className={cn(
            "absolute inset-0 pointer-events-none transition-opacity duration-200",
            editorialDashboard
              ? "bg-gradient-to-t from-[#090C0D]/70 via-transparent to-transparent opacity-0 group-hover:opacity-100"
              : "bg-gradient-to-t from-[#090C0D]/65 via-transparent to-transparent opacity-25 group-hover:opacity-60"
          )}
        />

        {/* Upper-Left: Verified External Rating Badge (IMDb / Letterboxd only; hidden when unavailable) */}
        <div className="absolute top-2 left-2 z-10 flex items-center gap-1.5 pointer-events-none">
          {imdbScore ? (
            <span
              data-testid="card-rating-badge"
              title="Verified IMDb Rating"
              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[11px] font-medium tabular-nums bg-[#090C0D]/80 backdrop-blur-md text-[#E9B949]"
            >
              <Star className="w-2.5 h-2.5 fill-current stroke-none" />
              <span>IMDb {imdbScore}</span>
            </span>
          ) : letterboxdScore ? (
            <span
              data-testid="card-rating-badge"
              title="Verified Letterboxd Rating"
              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[11px] font-medium tabular-nums bg-[#090C0D]/80 backdrop-blur-md text-[#E9E7DE]"
            >
              <span>LB {letterboxdScore}</span>
            </span>
          ) : null}

          {isWatchedMovie && !enableWatchedAction && (
            <span
              data-testid="card-watched-badge"
              title="Watched"
              className="inline-flex items-center justify-center w-5 h-5 rounded-md bg-[#090C0D]/80 backdrop-blur-md text-primary"
            >
              <CheckCircle2 className="w-3.5 h-3.5 stroke-[2]" />
            </span>
          )}
        </div>

        {/* Clean Hover/Focus Actions (Max 2 discovery buttons; 3 only in Library context) */}
        {showActions && (
          <div
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
            }}
            className={cn(
              "hidden md:flex items-center gap-1.5 absolute top-2 right-2 z-20 transition-opacity duration-200",
              activeWatchlist || activeFavorite
                ? "opacity-100"
                : "opacity-0 group-hover:opacity-100 group-focus-within:opacity-100"
            )}
          >
            {enableWatchedAction && (
              <button
                type="button"
                data-testid="card-watched-btn"
                onClick={handleWatchedClick}
                aria-pressed={isWatchedMovie}
                aria-label={isWatchedMovie ? "Mark as Unwatched" : "Mark as Watched"}
                title={isWatchedMovie ? "Watched • Click to move to Watchlist" : "Mark as Watched"}
                className={cn(
                  "w-7 h-7 rounded-lg grid place-items-center transition-colors cursor-pointer backdrop-blur-md",
                  isWatchedMovie
                    ? "bg-[#35D18A] text-[#07140E]"
                    : "bg-[#090C0D]/80 hover:bg-[#171F1C] text-[#E9E7DE]"
                )}
              >
                <Eye className="w-3.5 h-3.5 stroke-[1.75]" />
              </button>
            )}

            <button
              type="button"
              data-testid="card-watchlist-btn"
              onClick={handleWatchlistClick}
              aria-pressed={activeWatchlist}
              aria-label={activeWatchlist ? "Remove from Watchlist" : "Add to Watchlist"}
              title={activeWatchlist ? "In Watchlist • Click to Remove" : "Add to Watchlist"}
              className={cn(
                "w-7 h-7 rounded-lg grid place-items-center transition-colors cursor-pointer backdrop-blur-md",
                activeWatchlist
                  ? "bg-[#35D18A] text-[#07140E]"
                  : "bg-[#090C0D]/80 hover:bg-[#171F1C] text-[#E9E7DE]"
              )}
            >
              {activeWatchlist ? (
                <Check className="w-3.5 h-3.5 stroke-[2.25]" />
              ) : (
                <Plus className="w-3.5 h-3.5 stroke-[2]" />
              )}
            </button>

            <button
              type="button"
              data-testid="card-favorite-btn"
              onClick={handleFavoriteClick}
              aria-pressed={activeFavorite}
              aria-label={activeFavorite ? "Remove from Favorites" : "Add to Favorites"}
              title={activeFavorite ? "Favorited • Click to Remove" : "Add to Favorites"}
              className={cn(
                "w-7 h-7 rounded-lg grid place-items-center transition-colors cursor-pointer backdrop-blur-md",
                activeFavorite
                  ? "bg-rose-500 text-white"
                  : "bg-[#090C0D]/80 hover:bg-[#171F1C] text-[#E9E7DE] hover:text-rose-400"
              )}
            >
              <Heart className={cn("w-3.5 h-3.5 stroke-[1.75]", activeFavorite && "fill-current")} />
            </button>
          </div>
        )}

        {!editorialDashboard && hasHoverMetadata && (
          <div className="hidden md:flex absolute inset-x-0 bottom-0 pt-6 pb-2 px-2.5 bg-gradient-to-t from-[#090C0D]/90 via-[#090C0D]/40 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none items-center justify-between text-[11px] font-medium text-[#E9E7DE]/90">
            {genreDisplay && <span className="truncate">{genreDisplay}</span>}
            {!genreDisplay && runtimeDisplay && <span className="text-[#A6B2A8]">{runtimeDisplay}</span>}
          </div>
        )}
      </div>

      {/* 2. Movie Information Outside Artwork */}
      <div className="mt-2 px-0.5 space-y-0.5 cursor-pointer">
        <h3 className="font-heading text-foreground font-semibold text-[13px] sm:text-sm tracking-[-0.01em] leading-snug transition-colors line-clamp-1 group-hover:text-primary">
          {movie.title}
        </h3>

        <div className="flex items-center justify-between gap-2 text-xs font-sans font-medium tabular-nums text-muted-foreground">
          <span className="shrink-0">{releaseYear || "—"}</span>

          <div className="flex items-center gap-1.5 min-w-0 truncate">
            {resolvedPersonalRating !== null && (
              <span
                title="Your Personal Cineaste Rating"
                className="inline-flex items-center gap-0.5 text-xs font-semibold text-primary shrink-0"
              >
                <Star className="w-3 h-3 fill-current stroke-none" />
                <span>{resolvedPersonalRating.toFixed(1)}</span>
              </span>
            )}

            {watchedDate ? (
              <span className="text-[11px] text-muted-foreground truncate">
                {watchedDate}
              </span>
            ) : subLabel ? (
              <span className="text-[11px] text-muted-foreground truncate">{subLabel}</span>
            ) : null}
          </div>
        </div>

        {recommendationReason && (
          <p
            title={recommendationReason}
            className="text-[11px] font-medium text-primary/90 truncate leading-tight"
          >
            {recommendationReason}
          </p>
        )}

        {/* Mobile Compact Touch Actions (44px+ tap area wrapping compact 32px pill) */}
        {showActions && (
          <div
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
            }}
            className="flex md:hidden items-center justify-between gap-1.5 pt-0.5"
          >
            {enableWatchedAction && (
              <button
                type="button"
                data-testid="card-mobile-watched-btn"
                onClick={handleWatchedClick}
                aria-pressed={isWatchedMovie}
                aria-label={isWatchedMovie ? "Mark as Unwatched" : "Mark as Watched"}
                className="flex-1 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg active:scale-95 transition group/mw"
              >
                <span
                  className={cn(
                    "w-full h-8 rounded-lg grid place-items-center transition-colors",
                    isWatchedMovie
                      ? "bg-primary/20 text-primary"
                      : "bg-secondary text-foreground group-hover/mw:bg-accent"
                  )}
                >
                  <Eye className="w-3.5 h-3.5 stroke-[1.75]" />
                </span>
              </button>
            )}

            <button
              type="button"
              data-testid="card-mobile-watchlist-btn"
              onClick={handleWatchlistClick}
              aria-pressed={activeWatchlist}
              aria-label={activeWatchlist ? "Remove from Watchlist" : "Add to Watchlist"}
              className="flex-1 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg active:scale-95 transition group/mwl"
            >
              <span
                className={cn(
                  "w-full h-8 rounded-lg grid place-items-center transition-colors",
                  activeWatchlist
                    ? "bg-primary/20 text-primary"
                    : "bg-secondary text-foreground group-hover/mwl:bg-accent"
                )}
              >
                <Bookmark className={cn("w-3.5 h-3.5 stroke-[1.75]", activeWatchlist && "fill-current")} />
              </span>
            </button>

            <button
              type="button"
              data-testid="card-mobile-favorite-btn"
              onClick={handleFavoriteClick}
              aria-pressed={activeFavorite}
              aria-label={activeFavorite ? "Remove from Favorites" : "Add to Favorites"}
              className="flex-1 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg active:scale-95 transition group/mfv"
            >
              <span
                className={cn(
                  "w-full h-8 rounded-lg grid place-items-center transition-colors",
                  activeFavorite
                    ? "bg-rose-500/20 text-rose-400"
                    : "bg-secondary text-foreground group-hover/mfv:bg-accent"
                )}
              >
                <Heart className={cn("w-3.5 h-3.5 stroke-[1.75]", activeFavorite && "fill-current")} />
              </span>
            </button>
          </div>
        )}
      </div>
    </article>
  );
}
