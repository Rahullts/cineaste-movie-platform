"use client";

import * as React from "react";
import {
  Bookmark,
  Check,
  Info,
  Star,
  Clock,
  Eye,
  Heart,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { tmdbFetch } from "@/lib/tmdb-service";
import { TiltCard3D } from "@/components/ui/tilt-card-3d";
import { useTheme } from "@/lib/theme-context";
import { formatYear, formatScore, cn } from "@/lib/utils";
import type { Movie } from "@/types";

export interface CinemaSpotlightHeroProps {
  movie: Movie | null;
  movies?: Movie[];
  currentIndex?: number;
  onSelectIndex?: (index: number) => void;
  onNextMovie?: () => void;
  onPrevMovie?: () => void;
  mode?: "spotlight" | "watchlist" | "watched";
  greeting?: string;
  userName?: string | null;
  isWatchlist?: boolean;
  isWatched?: boolean;
  isFavorite?: boolean;
  userRating?: number | null;
  onOpenDetail: (movie: Movie) => void;
  onToggleWatchlist: (movie: Movie) => void;
  onMarkWatchedRequest?: (movie: Movie) => void;
  onToggleFavorite?: (movie: Movie) => void;
  onDiscoverMore?: () => void;
}

function buildImageCandidates(path?: string | null, widths: string[] = ["w780", "w500"]) {
  if (!path) return [];
  const clean = path.startsWith("/") ? path : `/${path}`;
  const urls: string[] = [];
  for (const w of widths) {
    const numeric = w.startsWith("w") ? w.slice(1) : w;
    urls.push(`/api/image?path=${encodeURIComponent(clean)}&w=${numeric}`);
    urls.push(`https://image.tmdb.org/t/p/${w}${clean}`);
  }
  return urls;
}

export function CinemaSpotlightHero({
  movie,
  movies,
  currentIndex = 0,
  onSelectIndex,
  onNextMovie,
  onPrevMovie,
  mode = "spotlight",
  greeting,
  userName,
  isWatchlist = false,
  isWatched = false,
  isFavorite = false,
  userRating,
  onOpenDetail,
  onToggleWatchlist,
  onMarkWatchedRequest,
  onToggleFavorite,
  onDiscoverMore,
}: CinemaSpotlightHeroProps) {
  const [details, setDetails] = React.useState<any>(null);
  const [backdropFallbackIdx, setBackdropFallbackIdx] = React.useState(0);
  const [posterFallbackIdx, setPosterFallbackIdx] = React.useState(0);
  const [posterExhausted, setPosterExhausted] = React.useState(false);
  const [isHovered, setIsHovered] = React.useState(false);

  // Auto-advance spotlight hero movie every 10 seconds (pauses on hover per modern web guidelines)
  React.useEffect(() => {
    if (!movies || movies.length <= 1 || isHovered || !onNextMovie) return;
    const timer = setInterval(() => {
      onNextMovie();
    }, 10000);
    return () => clearInterval(timer);
  }, [movies, isHovered, onNextMovie]);

  const movieTmdbId = movie?.tmdb_id || movie?.id;

  // Fetch enriched details from TMDB (tagline, runtime, high-res artwork, genres)
  React.useEffect(() => {
    let cancelled = false;
    setBackdropFallbackIdx(0);
    setPosterFallbackIdx(0);
    setPosterExhausted(false);
    setDetails(null);

    if (movieTmdbId) {
      tmdbFetch({ action: "details", id: movieTmdbId })
        .then((res: any) => {
          if (!cancelled && res && (res.backdrop_path || res.poster_path || res.title)) {
            setDetails(res);
          }
        })
        .catch(() => {});
    }

    return () => {
      cancelled = true;
    };
  }, [movieTmdbId]);

  // Same featured film's backdrop & vertical portrait poster (never cross-fallback)
  const rawBackdrop = details?.backdrop_path || movie?.backdrop_path;
  const rawPoster = details?.poster_path || movie?.poster_path;

  const candidateBackdrops = React.useMemo(
    () => buildImageCandidates(rawBackdrop, ["original", "w1280"]),
    [rawBackdrop]
  );
  const candidatePosters = React.useMemo(
    () => buildImageCandidates(rawPoster, ["w780", "w500"]),
    [rawPoster]
  );

  const activeBackdropUrl = candidateBackdrops[backdropFallbackIdx] || candidateBackdrops[0] || null;
  const activePosterUrl = !posterExhausted
    ? candidatePosters[posterFallbackIdx] || candidatePosters[0] || null
    : null;

  const genresList: string[] = React.useMemo(() => {
    const source =
      Array.isArray(details?.genres) && details.genres.length > 0
        ? details.genres
        : Array.isArray(movie?.genres)
        ? movie.genres
        : [];
    return source
      .map((g: any) => (typeof g === "string" ? g : g?.name || ""))
      .filter(Boolean);
  }, [details, movie]);

  const { resolvedTheme } = useTheme();
  const isLight = resolvedTheme === "light";

  const stackedNeighbors = React.useMemo(() => {
    if (!movies || movies.length < 2) return [];
    const total = movies.length;
    const second = movies[(currentIndex + 1) % total];
    const third = total > 2 ? movies[(currentIndex + 2) % total] : null;
    return [second, third].filter(
      (m): m is Movie => Boolean(m && (m.poster_path || m.backdrop_path))
    );
  }, [movies, currentIndex]);

  if (!movie) {
    return (
      <section
        id="section-cinema-spotlight"
        aria-label="Cinema Spotlight Loading"
        className="relative w-full min-h-[440px] sm:min-h-[490px] lg:min-h-[520px] flex flex-col justify-end overflow-hidden select-none bg-background"
      >
        <div className="relative z-20 w-full max-w-[1920px] mx-auto px-4 sm:px-6 lg:px-12 pt-18 sm:pt-22 pb-8 flex flex-col lg:flex-row lg:items-end justify-between gap-6 lg:gap-12">
          <div className="flex-1 max-w-2xl space-y-3.5">
            {greeting && (
              <p
                data-testid="dashboard-greeting"
                className="text-sm sm:text-[15px] font-medium text-foreground/85 tracking-tight"
              >
                {greeting},{" "}
                <span className="text-primary font-semibold">
                  {userName || "Cinephile"}
                </span>
              </p>
            )}
            <div className="h-6 w-36 rounded-full bg-elevated animate-pulse" />
            <div className="h-12 w-3/4 rounded-2xl bg-elevated animate-pulse" />
            <div className="h-4 w-1/2 rounded bg-elevated animate-pulse" />
            <div className="h-14 w-full rounded-2xl bg-elevated animate-pulse" />
            <div className="flex gap-3 pt-2 animate-pulse">
              <div className="h-11 w-44 rounded-full bg-primary/20" />
              <div className="h-11 w-36 rounded-full bg-elevated" />
            </div>
          </div>
          <div className="hidden lg:block w-[195px] xl:w-[225px] aspect-[3/4] cinema-arch-frame bg-elevated animate-pulse" />
        </div>
      </section>
    );
  }

  const activeMovie = movie;
  const title = details?.title || activeMovie.title;
  const tagline = details?.tagline || (activeMovie as any)?.tagline || null;
  const releaseYear = formatYear(details?.release_date || activeMovie.release_date);
  const runtimeMin = details?.runtime || activeMovie.runtime || null;
  const runtimeDisplay = runtimeMin
    ? `${Math.floor(runtimeMin / 60)}h ${runtimeMin % 60 > 0 ? `${runtimeMin % 60}m` : ""}`.trim()
    : null;

  // Rating Source Accuracy: display IMDb or Letterboxd only when genuinely provided.
  // Never display TMDB vote_average as IMDb or fabricate external scores.
  const rawImdb = details?.imdb_rating ?? (activeMovie as any)?.imdb_rating;
  const imdbRating = typeof rawImdb === "number" && rawImdb > 0 ? formatScore(rawImdb) : null;

  const rawLetterboxd = details?.letterboxd_rating ?? (activeMovie as any)?.letterboxd_rating;
  const letterboxdRating =
    typeof rawLetterboxd === "number" && rawLetterboxd > 0 ? formatScore(rawLetterboxd) : null;

  const resolvedUserRating =
    typeof userRating === "number" && userRating > 0
      ? userRating
      : typeof activeMovie.rating === "number" && activeMovie.rating > 0
      ? activeMovie.rating
      : null;

  const overview = details?.overview || activeMovie.overview || "";

  const handleScrollDown = () => {
    if (onDiscoverMore) {
      onDiscoverMore();
    } else {
      const el = document.getElementById("section-next-great-watch");
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }
  };

  const spotlightLabel =
    mode === "watchlist"
      ? "YOUR NEXT SCREENING"
      : mode === "watched"
      ? "RECENTLY SCREENED"
      : "CINEASTE PRESENTS";

  return (
    <section
      id="section-cinema-spotlight"
      aria-label="Cinema Spotlight"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onFocusCapture={() => setIsHovered(true)}
      onBlurCapture={() => setIsHovered(false)}
      className="relative w-full min-h-[460px] sm:min-h-[500px] lg:min-h-[540px] flex flex-col justify-end overflow-hidden select-none bg-background"
    >
      {/* Full-Width High-Clarity Bright Backdrop Artwork (Unobstructed) */}
      {activeBackdropUrl && (
        <div className="absolute inset-0 z-0">
          <img
            src={activeBackdropUrl}
            alt=""
            aria-hidden="true"
            className="w-full h-full object-cover object-[center_28%] lg:object-[68%_28%] scale-[1.01] filter brightness-[1.03] contrast-[1.03] saturate-[1.08] transition-opacity duration-700 ease-out"
            onError={() => {
              if (backdropFallbackIdx < candidateBackdrops.length - 1) {
                setBackdropFallbackIdx((prev) => prev + 1);
              }
            }}
          />
        </div>
      )}

      {/* Localized Feather Veil ONLY Behind Left Text Area + Mobile Full-Width Scrim + Soft Bottom Seam */}
      <div
        aria-hidden="true"
        className="absolute inset-0 z-10 pointer-events-none"
        style={{
          background: isLight
            ? "radial-gradient(ellipse 68% 85% at 14% 72%, rgba(255, 249, 242, 0.92) 0%, rgba(255, 249, 242, 0.68) 44%, rgba(255, 249, 242, 0.14) 76%, transparent 94%)"
            : "radial-gradient(ellipse 68% 85% at 14% 72%, rgba(23, 18, 17, 0.9) 0%, rgba(23, 18, 17, 0.62) 45%, rgba(23, 18, 17, 0.16) 76%, transparent 94%)",
        }}
      />
      <div
        aria-hidden="true"
        className="lg:hidden absolute inset-0 z-10 pointer-events-none"
        style={{
          background: isLight
            ? "linear-gradient(180deg, rgba(255, 249, 242, 0.08) 0%, rgba(255, 249, 242, 0.56) 36%, rgba(255, 249, 242, 0.88) 64%, rgba(255, 249, 242, 0.96) 100%)"
            : "linear-gradient(180deg, rgba(23, 18, 17, 0.14) 0%, rgba(23, 18, 17, 0.58) 38%, rgba(23, 18, 17, 0.88) 66%, rgba(23, 18, 17, 0.96) 100%)",
        }}
      />
      <div
        aria-hidden="true"
        className="absolute bottom-0 inset-x-0 h-24 sm:h-28 z-10 bg-gradient-to-t from-background via-background/60 to-transparent pointer-events-none"
      />

      {/* Balanced Desktop Two-Column Hero Content */}
      <div className="relative z-20 w-full max-w-[1920px] mx-auto px-4 sm:px-6 lg:px-12 pt-20 sm:pt-24 pb-7 sm:pb-9 lg:pb-11 flex flex-col lg:flex-row lg:items-end justify-between gap-6 lg:gap-12">
        {/* Left Column: Sunlit Editorial Typography */}
        <div className="flex-1 min-w-0 max-w-2xl space-y-3 sm:space-y-3.5">
          {greeting && (
            <p
              data-testid="dashboard-greeting"
              className="text-sm sm:text-[15px] font-medium text-foreground/85 tracking-tight"
            >
              {greeting},{" "}
              <span className="text-primary font-semibold">
                {userName || "Cinephile"}
              </span>
            </p>
          )}

          {/* Subtle Borderless Eyebrow + Multi-Film Carousel Switcher */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-2 text-[11px] font-semibold tracking-[0.16em] uppercase text-primary bg-primary/15 px-3 py-1 rounded-full backdrop-blur-md">
              <span className="w-1.5 h-1.5 rounded-full bg-primary" />
              <span>{spotlightLabel}</span>
            </span>

            {isWatchlist && mode !== "watchlist" && (
              <span className="inline-flex items-center gap-1 text-[11px] font-medium tracking-wide text-primary bg-primary/15 px-2.5 py-0.5 rounded-full">
                In Watchlist
              </span>
            )}

            {movies && movies.length > 1 && (
              <div
                className="inline-flex items-center gap-1 bg-card/85 px-2 py-0.5 rounded-full backdrop-blur-md shadow-sm border-0"
                role="region"
                aria-label="Spotlight carousel navigation"
                onKeyDown={(e) => {
                  if (e.key === "ArrowLeft") {
                    e.preventDefault();
                    onPrevMovie?.();
                  } else if (e.key === "ArrowRight") {
                    e.preventDefault();
                    onNextMovie?.();
                  }
                }}
              >
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onPrevMovie?.();
                  }}
                  aria-label="Previous featured film"
                  className="w-6 h-6 rounded-full hover:bg-secondary text-foreground/75 hover:text-primary grid place-items-center transition active:scale-90 cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>

                <div className="flex items-center gap-0.5 px-0.5">
                  {movies.map((m, idx) => {
                    const isSelected = idx === currentIndex;
                    return (
                      <button
                        key={m.tmdb_id || m.id || idx}
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectIndex?.(idx);
                        }}
                        aria-label={`Select ${m.title || `Movie ${idx + 1}`}`}
                        aria-current={isSelected ? "true" : undefined}
                        title={m.title}
                        className="h-6 px-1 grid place-items-center cursor-pointer group"
                      >
                        <span
                          className={cn(
                            "h-1.5 rounded-full transition-all duration-300 block",
                            isSelected
                              ? "w-4 bg-primary"
                              : "w-1.5 bg-foreground/25 group-hover:bg-primary/60"
                          )}
                        />
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onNextMovie?.();
                  }}
                  aria-label="Next featured film"
                  className="w-6 h-6 rounded-full hover:bg-secondary text-foreground/75 hover:text-primary grid place-items-center transition active:scale-90 cursor-pointer"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>

          <h1 className="font-heading font-bold text-3xl sm:text-4xl lg:text-[2.85rem] xl:text-[3.35rem] text-foreground tracking-[-0.025em] leading-[1.06] text-balance">
            {title}
          </h1>

          {tagline && (
            <p className="font-serif italic text-base sm:text-lg text-foreground/80 font-normal leading-snug line-clamp-1">
              &ldquo;{tagline}&rdquo;
            </p>
          )}

          {/* Compact Metadata Strip */}
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-[13px] sm:text-sm text-muted-foreground">
            {imdbRating && (
              <span
                title="Verified IMDb Rating"
                className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-card/85 shadow-sm text-amber-600 dark:text-amber-300 font-semibold tabular-nums backdrop-blur-md"
              >
                <Star className="w-3 h-3 fill-current stroke-none" />
                <span>IMDb {imdbRating}</span>
              </span>
            )}

            {letterboxdRating && (
              <span
                title="Verified Letterboxd Rating"
                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-card/85 shadow-sm text-foreground font-semibold tabular-nums backdrop-blur-md"
              >
                <span>Letterboxd {letterboxdRating}</span>
              </span>
            )}

            {((releaseYear && releaseYear !== "--") || runtimeDisplay) && (
              <span className="inline-flex items-center gap-2 shrink-0 text-foreground/90">
                {releaseYear && releaseYear !== "--" && (
                  <span className="tabular-nums font-medium">{releaseYear}</span>
                )}
                {releaseYear && releaseYear !== "--" && runtimeDisplay && (
                  <span className="text-foreground/35" aria-hidden="true">&bull;</span>
                )}
                {runtimeDisplay && (
                  <span className="inline-flex items-center gap-1.5 tabular-nums">
                    <Clock className="w-3.5 h-3.5 text-primary stroke-[1.8]" />
                    <span>{runtimeDisplay}</span>
                  </span>
                )}
              </span>
            )}

            {genresList.length > 0 && (
              <span className="inline-flex items-center gap-2 text-foreground/80 font-normal">
                {((releaseYear && releaseYear !== "--") || runtimeDisplay) && (
                  <span className="hidden sm:inline text-foreground/35" aria-hidden="true">&bull;</span>
                )}
                <span>{genresList.slice(0, 3).join(", ")}</span>
              </span>
            )}

            {resolvedUserRating !== null && (
              <span className="inline-flex items-center gap-2">
                <span className="hidden sm:inline text-foreground/35" aria-hidden="true">&bull;</span>
                <span
                  title="Your Personal Cineaste Rating"
                  className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-primary/15 border-0 text-primary font-semibold text-xs tabular-nums"
                >
                  <Star className="w-3 h-3 fill-current stroke-none" />
                  <span>Your Rating: {resolvedUserRating.toFixed(1)}/10</span>
                </span>
              </span>
            )}
          </div>

          {overview && (
            <p className="text-[13px] sm:text-sm md:text-[15px] text-foreground/85 font-normal leading-[1.68] line-clamp-3 max-w-xl text-pretty">
              {overview}
            </p>
          )}

          {/* Borderless Action Pills Row */}
          <div className="pt-1.5 sm:pt-2 flex flex-wrap items-center gap-2.5 sm:gap-3">
            <button
              type="button"
              onClick={() => onToggleWatchlist(activeMovie)}
              aria-pressed={isWatchlist}
              className={cn(
                "h-10 sm:h-11 px-5 sm:px-6 rounded-full text-[13px] sm:text-sm font-semibold tracking-[-0.01em] inline-flex items-center gap-2 transition-all active:scale-[0.98] cursor-pointer shadow-md",
                isWatchlist
                  ? "bg-card text-primary hover:bg-secondary"
                  : "bg-primary hover:brightness-110 text-primary-foreground shadow-primary/25"
              )}
            >
              {isWatchlist ? (
                <>
                  <Check className="w-4 h-4 stroke-[2.2]" />
                  <span>In Watchlist</span>
                </>
              ) : (
                <>
                  <Bookmark className="w-4 h-4 stroke-[2]" />
                  <span>Add to Watchlist</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => onOpenDetail(activeMovie)}
              className="h-10 sm:h-11 px-5 rounded-full bg-card/90 hover:bg-card text-foreground font-medium text-[13px] sm:text-sm inline-flex items-center gap-2 transition active:scale-[0.98] cursor-pointer backdrop-blur-md shadow-sm"
            >
              <Info className="w-4 h-4 stroke-[1.8]" />
              <span>Explore Movie</span>
            </button>

            {onMarkWatchedRequest && (
              <button
                type="button"
                onClick={() => onMarkWatchedRequest(activeMovie)}
                aria-pressed={isWatched}
                aria-label={isWatched ? "Remove from Watched" : "Mark as Watched"}
                title={isWatched ? "Watched • Click to Unwatch" : "Mark as Watched"}
                className={cn(
                  "h-10 w-10 sm:h-11 sm:w-11 rounded-full grid place-items-center transition active:scale-95 cursor-pointer backdrop-blur-md shadow-sm",
                  isWatched
                    ? "bg-primary text-primary-foreground"
                    : "bg-card/90 hover:bg-card text-foreground hover:text-primary"
                )}
              >
                <Eye className="w-4 h-4 stroke-[1.9]" />
              </button>
            )}

            {onToggleFavorite && (
              <button
                type="button"
                onClick={() => onToggleFavorite(activeMovie)}
                aria-pressed={isFavorite}
                aria-label={isFavorite ? "Remove from Favorites" : "Add to Favorites"}
                title={isFavorite ? "Favorited • Click to Remove" : "Favorite"}
                className={cn(
                  "h-10 w-10 sm:h-11 sm:w-11 rounded-full grid place-items-center transition active:scale-95 cursor-pointer backdrop-blur-md shadow-sm",
                  isFavorite
                    ? "bg-rose-500 text-white"
                    : "bg-card/90 hover:bg-card text-foreground hover:text-rose-500"
                )}
              >
                <Heart className={cn("w-4 h-4 stroke-[1.9]", isFavorite && "fill-current")} />
              </button>
            )}

            <button
              type="button"
              onClick={handleScrollDown}
              className="hidden sm:inline-flex items-center gap-1.5 ml-1 px-3 py-2 rounded-full bg-card/70 hover:bg-card text-xs font-medium text-foreground/85 hover:text-primary transition cursor-pointer backdrop-blur-md shadow-sm"
            >
              <span>Discover More</span>
              <ChevronDown className="w-3.5 h-3.5 stroke-[2]" />
            </button>
          </div>
        </div>

        {/* Right Column (Desktop): 3D Multi-Layer Depth Stacked Arch Poster */}
        {activePosterUrl && (
          <div className="hidden lg:flex flex-col items-center shrink-0 pb-1 gap-3.5">
            <div className="relative cinema-3d-stage w-[215px] xl:w-[235px] flex items-center justify-center py-2">
              {/* Peeking 3D Back Layer Plates */}
              {stackedNeighbors[1] && (
                <div
                  aria-hidden="true"
                  className="absolute right-0 top-5 w-[165px] xl:w-[180px] aspect-[3/4] cinema-arch-frame overflow-hidden opacity-75 pointer-events-none shadow-xl"
                  style={{
                    transform: "translate3d(24px, 8px, -80px) rotate(7deg) scale(0.9)",
                  }}
                >
                  <img
                    src={`/api/image?path=${encodeURIComponent(
                      stackedNeighbors[1].poster_path || stackedNeighbors[1].backdrop_path || ""
                    )}&w=342`}
                    alt=""
                    className="w-full h-full object-cover blur-[0.4px]"
                  />
                </div>
              )}

              {stackedNeighbors[0] && (
                <div
                  aria-hidden="true"
                  className="absolute left-0 top-3 w-[172px] xl:w-[190px] aspect-[3/4] cinema-arch-frame overflow-hidden opacity-88 pointer-events-none shadow-2xl"
                  style={{
                    transform: "translate3d(-18px, 4px, -40px) rotate(-5deg) scale(0.95)",
                  }}
                >
                  <img
                    src={`/api/image?path=${encodeURIComponent(
                      stackedNeighbors[0].poster_path || stackedNeighbors[0].backdrop_path || ""
                    )}&w=342`}
                    alt=""
                    className="w-full h-full object-cover"
                  />
                </div>
              )}

              {/* Lead Front Sculptural Arch Poster with Cursor-Reactive 3D Tilt */}
              <TiltCard3D maxTilt={11} hoverScale={1.045} className="relative z-10 w-[190px] xl:w-[214px]">
                <button
                  type="button"
                  onClick={() => onOpenDetail(activeMovie)}
                  aria-label={`Open ${title} details`}
                  className="group relative block w-full aspect-[3/4] cinema-arch-frame overflow-hidden bg-elevated shadow-[0_28px_60px_-14px_rgba(110,52,24,0.45)] transition-shadow duration-300 cursor-pointer focus:outline-none"
                >
                  <img
                    src={activePosterUrl}
                    alt={`${title} poster`}
                    className="w-full h-full object-cover object-[center_22%] transition-transform duration-500 ease-out group-hover:scale-[1.04]"
                    onError={() => {
                      if (posterFallbackIdx < candidatePosters.length - 1) {
                        setPosterFallbackIdx((prev) => prev + 1);
                      } else {
                        setPosterExhausted(true);
                      }
                    }}
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/25 via-transparent to-white/10 pointer-events-none" />
                </button>
              </TiltCard3D>
            </div>

            {movies && movies.length > 1 && (
              <div className="flex items-center justify-between w-full px-2 text-xs text-foreground/80">
                <button
                  type="button"
                  onClick={onPrevMovie}
                  aria-label="Previous featured film"
                  className="px-3 py-1 rounded-full bg-card/85 hover:bg-card hover:text-primary inline-flex items-center gap-1 transition text-[11px] font-medium cursor-pointer shadow-sm backdrop-blur-md"
                >
                  <ChevronLeft className="w-3 h-3" />
                  <span>Prev</span>
                </button>
                <span className="text-[10px] font-mono tracking-wider opacity-75 tabular-nums bg-card/80 px-2.5 py-0.5 rounded-full backdrop-blur-md">
                  {String(currentIndex + 1).padStart(2, "0")} / {String(movies.length).padStart(2, "0")}
                </span>
                <button
                  type="button"
                  onClick={onNextMovie}
                  aria-label="Next featured film"
                  className="px-3 py-1 rounded-full bg-card/85 hover:bg-card hover:text-primary inline-flex items-center gap-1 transition text-[11px] font-medium cursor-pointer shadow-sm backdrop-blur-md"
                >
                  <span>Next</span>
                  <ChevronRight className="w-3 h-3" />
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
