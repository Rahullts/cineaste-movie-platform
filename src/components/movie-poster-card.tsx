"use client";

import * as React from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Bookmark, Check, CheckCircle2, Eye, Film, Heart, Plus, Star } from "lucide-react";
import { useLibrary } from "@/lib/library-store";
import { getVerifiedExternalRatings } from "@/lib/external-ratings";
import { TiltCard3D } from "@/components/ui/tilt-card-3d";
import { formatYear, cn } from "@/lib/utils";
import type { Movie } from "@/types";

export type MovieCardShape = "squircle" | "circle" | "arch" | "notched" | "poster";

export interface MoviePosterCardProps {
  movie: Movie;
  variant?: "carousel" | "grid";
  /** Visual geometry of the frame across sections (never plain boring boxes) */
  shape?: MovieCardShape;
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
 * Cineaste Sculptural 3D Movie Card
 *
 * Borderless geometric frames (squircle, circular disc, arch, notched collector slate)
 * with GPU-composited cursor-reactive 3D tilt, ambient tonal elevation, and accessible actions.
 */
export function MoviePosterCard({
  movie,
  variant = "grid",
  shape = "squircle",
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

  const isCircle = shape === "circle";
  const shapeFrameClasses: Record<MovieCardShape, string> = {
    squircle: "aspect-[4/5] rounded-[26px]",
    circle: "aspect-square rounded-full",
    arch: "aspect-[3/4] cinema-arch-frame",
    notched: "aspect-[4/5] cinema-notched-frame",
    poster: "aspect-[2/3] rounded-[22px]",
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
          ? isCircle
            ? "w-[152px] sm:w-[172px] md:w-[186px] lg:w-[194px] shrink-0"
            : editorialDashboard
              ? "w-[150px] sm:w-[170px] md:w-[182px] lg:w-[190px] xl:w-[202px] shrink-0"
              : "w-[158px] sm:w-[182px] md:w-[196px] shrink-0"
          : "w-full",
        className
      )}
    >
      {/* 1. Sculptural 3D Borderless Artwork Frame */}
      <TiltCard3D
        maxTilt={9}
        hoverScale={1.03}
        disabled={!showActions}
        className={cn("w-full", isCircle && "cinema-shape-disc-shadow")}
      >
        <div
          className={cn(
            "relative w-full overflow-hidden bg-elevated border-0 transition-shadow duration-300",
            shapeFrameClasses[shape],
            !isCircle &&
              "shadow-[0_10px_28px_-6px_rgba(110,52,24,0.16)] dark:shadow-[0_14px_32px_-6px_rgba(0,0,0,0.52)]",
            showActions &&
              !isCircle &&
              "group-hover:shadow-[0_24px_48px_-10px_rgba(232,78,39,0.22),0_12px_24px_-6px_rgba(110,52,24,0.18)]"
          )}
        >
          {posterUrl ? (
            <>
              {!isImageLoaded && (
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-br from-elevated via-secondary to-elevated animate-pulse"
                />
              )}
              <Image
                ref={imgRef}
                src={posterUrl}
                alt={movie.title || "Movie poster"}
                fill
                sizes={
                  variant === "carousel"
                    ? "(max-width: 640px) 156px, (max-width: 1024px) 182px, 198px"
                    : "(max-width: 640px) 46vw, (max-width: 1024px) 24vw, 195px"
                }
                className={cn(
                  "object-cover object-[center_22%] transition-all duration-300 ease-out",
                  isImageLoaded ? "opacity-100" : "opacity-0",
                  showActions && "group-hover:scale-[1.04]"
                )}
                onLoad={() => setIsImageLoaded(true)}
                onError={handleImageError}
                priority={prioritize && index < 2}
                loading={prioritize && index < 2 ? "eager" : "lazy"}
                decoding="async"
              />
            </>
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-between p-4 text-center bg-gradient-to-b from-secondary via-elevated to-card">
              <div className="w-8 h-8 rounded-full bg-primary/15 grid place-items-center text-primary mt-3">
                <Film className="w-4 h-4 stroke-[1.75]" />
              </div>
              <div className="space-y-1 my-auto px-1">
                <p className="font-heading font-semibold text-xs sm:text-[13px] text-foreground line-clamp-3 leading-snug">
                  {movie.title}
                </p>
                {releaseYear && releaseYear !== "--" && (
                  <p className="text-xs font-medium tabular-nums text-muted-foreground">{releaseYear}</p>
                )}
              </div>
              <div className="text-[10px] uppercase tracking-[0.16em] text-muted-foreground mb-1">
                Archive
              </div>
            </div>
          )}

          {/* Soft Warm Depth Vignette on Hover Only */}
          <div
            className={cn(
              "absolute inset-0 pointer-events-none transition-opacity duration-200",
              editorialDashboard
                ? "bg-gradient-to-t from-black/45 via-transparent to-transparent opacity-0 group-hover:opacity-100"
                : "bg-gradient-to-t from-black/40 via-transparent to-transparent opacity-15 group-hover:opacity-55"
            )}
          />

          {/* Verified External Rating Badge (IMDb / Letterboxd only; hidden when unavailable) */}
          <div
            className={cn(
              "absolute z-10 flex items-center gap-1.5 pointer-events-none",
              isCircle ? "bottom-3 inset-x-0 justify-center" : "top-2.5 left-2.5"
            )}
          >
            {imdbScore ? (
              <span
                data-testid="card-rating-badge"
                title="Verified IMDb Rating"
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold tabular-nums bg-white/90 dark:bg-[#221A18]/90 backdrop-blur-md text-amber-600 dark:text-amber-300 shadow-sm"
              >
                <Star className="w-2.5 h-2.5 fill-current stroke-none" />
                <span>IMDb {imdbScore}</span>
              </span>
            ) : letterboxdScore ? (
              <span
                data-testid="card-rating-badge"
                title="Verified Letterboxd Rating"
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold tabular-nums bg-white/90 dark:bg-[#221A18]/90 backdrop-blur-md text-foreground shadow-sm"
              >
                <span>LB {letterboxdScore}</span>
              </span>
            ) : null}

            {isWatchedMovie && !enableWatchedAction && (
              <span
                data-testid="card-watched-badge"
                title="Watched"
                className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-white/90 dark:bg-[#221A18]/90 backdrop-blur-md text-primary shadow-sm"
              >
                <CheckCircle2 className="w-3.5 h-3.5 stroke-[2]" />
              </span>
            )}
          </div>

          {/* Clean Borderless Floating Action Circles */}
          {showActions && (
            <div
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
              }}
              className={cn(
                "hidden md:flex items-center gap-1.5 absolute z-20 transition-opacity duration-200",
                isCircle ? "top-3 inset-x-0 justify-center" : "top-2.5 right-2.5",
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
                    "w-7 h-7 rounded-full grid place-items-center transition-all cursor-pointer backdrop-blur-md shadow-md",
                    isWatchedMovie
                      ? "bg-primary text-primary-foreground"
                      : "bg-white/90 dark:bg-[#221A18]/90 hover:bg-primary hover:text-primary-foreground text-foreground"
                  )}
                >
                  <Eye className="w-3.5 h-3.5 stroke-[1.85]" />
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
                  "w-7 h-7 rounded-full grid place-items-center transition-all cursor-pointer backdrop-blur-md shadow-md",
                  activeWatchlist
                    ? "bg-primary text-primary-foreground"
                    : "bg-white/90 dark:bg-[#221A18]/90 hover:bg-primary hover:text-primary-foreground text-foreground"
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
                  "w-7 h-7 rounded-full grid place-items-center transition-all cursor-pointer backdrop-blur-md shadow-md",
                  activeFavorite
                    ? "bg-rose-500 text-white"
                    : "bg-white/90 dark:bg-[#221A18]/90 hover:bg-rose-500 hover:text-white text-foreground"
                )}
              >
                <Heart className={cn("w-3.5 h-3.5 stroke-[1.85]", activeFavorite && "fill-current")} />
              </button>
            </div>
          )}

          {!editorialDashboard && !isCircle && hasHoverMetadata && (
            <div className="hidden md:flex absolute inset-x-0 bottom-0 pt-6 pb-2.5 px-3 bg-gradient-to-t from-black/75 via-black/30 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none items-center justify-between text-[11px] font-medium text-white">
              {genreDisplay && <span className="truncate">{genreDisplay}</span>}
              {!genreDisplay && runtimeDisplay && <span className="text-white/80">{runtimeDisplay}</span>}
            </div>
          )}
        </div>
      </TiltCard3D>

      {/* 2. Movie Information Outside Artwork */}
      <div className={cn("mt-2.5 px-1 space-y-0.5 cursor-pointer", isCircle && "text-center")}>
        <h3 className="font-heading text-foreground font-semibold text-[13px] sm:text-sm tracking-[-0.01em] leading-snug transition-colors line-clamp-1 group-hover:text-primary">
          {movie.title}
        </h3>

        <div
          className={cn(
            "flex items-center gap-2 text-xs font-sans font-medium tabular-nums text-muted-foreground",
            isCircle ? "justify-center" : "justify-between"
          )}
        >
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
