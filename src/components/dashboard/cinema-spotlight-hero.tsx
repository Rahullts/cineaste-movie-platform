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
    () => buildImageCandidates(rawBackdrop, ["w1280", "w780"]),
    [rawBackdrop]
  );
  const candidatePosters = React.useMemo(
    () => buildImageCandidates(rawPoster, ["w500", "w780"]),
    [rawPoster]
  );

  const activeBackdropUrl = candidateBackdrops[backdropFallbackIdx] || candidateBackdrops[0] || null;
  const activePosterUrl = !posterExhausted
    ? candidatePosters[posterFallbackIdx] || candidatePosters[0] || null
    : null;

  // Prefetch adjacent slide backdrops & posters so carousel Next/Prev switches without black flash
  React.useEffect(() => {
    if (!movies || movies.length <= 1) return;
    const total = movies.length;
    const neighborIndices = [(currentIndex + 1) % total, (currentIndex - 1 + total) % total];
    const preloads: HTMLImageElement[] = [];
    for (const idx of neighborIndices) {
      const m = movies[idx];
      if (!m) continue;
      for (const candidate of [
        ...buildImageCandidates(m.backdrop_path, ["w1280"]).slice(0, 1),
        ...buildImageCandidates(m.poster_path, ["w500"]).slice(0, 1),
      ]) {
        const img = new window.Image();
        img.src = candidate;
        preloads.push(img);
      }
    }
    return () => {
      preloads.length = 0;
    };
  }, [movies, currentIndex]);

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
        className="relative w-full min-h-[430px] sm:min-h-[470px] lg:min-h-[520px] flex flex-col justify-end overflow-hidden select-none bg-background"
      >
        <div className="relative z-20 w-full max-w-[1920px] mx-auto px-4 sm:px-6 lg:px-12 pt-24 sm:pt-28 pb-7 sm:pb-9 flex flex-col lg:flex-row lg:items-end justify-between gap-6 lg:gap-10">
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
          <div className="hidden lg:block w-[192px] xl:w-[220px] aspect-[2/3] rounded-2xl bg-elevated animate-pulse" />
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
      className="relative w-full min-h-[66svh] sm:min-h-[72svh] lg:min-h-[80svh] flex flex-col justify-end overflow-hidden select-none bg-background"
    >
      {/* Full-Width Crisp Backdrop Artwork (Proper Subject Framing) */}
      {activeBackdropUrl && (
        <div className="absolute inset-0 z-0">
          <img
            key={movieTmdbId || "hero"}
            src={activeBackdropUrl}
            alt=""
            aria-hidden="true"
            fetchPriority="high"
            decoding="sync"
            className="w-full h-full object-cover object-[center_18%] lg:object-[center_20%] filter brightness-[1.0] contrast-[1.04] saturate-[1.08] transition-opacity duration-500 ease-out"
            onError={() => {
              if (backdropFallbackIdx < candidateBackdrops.length - 1) {
                setBackdropFallbackIdx((prev) => prev + 1);
              }
            }}
          />
        </div>
      )}

      {/* Subtle Top Scrim for TopNav Legibility over Bright Skies */}
      <div
        aria-hidden="true"
        className="absolute top-0 inset-x-0 h-28 z-10 pointer-events-none"
        style={{
          background: isLight
            ? "linear-gradient(to bottom, rgba(246, 247, 251, 0.78) 0%, rgba(246, 247, 251, 0.28) 55%, transparent 100%)"
            : "linear-gradient(to bottom, rgba(0, 0, 0, 0.78) 0%, rgba(0, 0, 0, 0.28) 55%, transparent 100%)",
        }}
      />

      {/* Directional Left-to-Right Scrim (beta.cno.to OLED hero clarity) */}
      <div
        aria-hidden="true"
        className="absolute inset-0 z-10 pointer-events-none"
        style={{
          background: isLight
            ? "linear-gradient(to right, rgba(246, 247, 251, 0.92) 0%, rgba(246, 247, 251, 0.68) 38%, rgba(246, 247, 251, 0.16) 68%, transparent 100%)"
            : "linear-gradient(to right, rgba(0, 0, 0, 0.90) 0%, rgba(0, 0, 0, 0.62) 38%, rgba(0, 0, 0, 0.14) 70%, transparent 100%)",
        }}
      />
      <div
        aria-hidden="true"
        className="lg:hidden absolute inset-0 z-10 pointer-events-none"
        style={{
          background: isLight
            ? "linear-gradient(180deg, rgba(246, 247, 251, 0.04) 0%, rgba(246, 247, 251, 0.45) 42%, rgba(246, 247, 251, 0.86) 74%, rgba(246, 247, 251, 0.99) 100%)"
            : "linear-gradient(180deg, rgba(0, 0, 0, 0.08) 0%, rgba(0, 0, 0, 0.48) 44%, rgba(0, 0, 0, 0.86) 74%, rgba(0, 0, 0, 0.99) 100%)",
        }}
      />

      {/* Seamless Multi-Stop Bottom Fade Melt into OLED #000 (Zero Hard Band) */}
      <div
        aria-hidden="true"
        className="absolute bottom-0 inset-x-0 h-44 sm:h-56 z-10 pointer-events-none"
        style={{
          background: isLight
            ? "linear-gradient(to top var(--in-oklab), #F6F7FB 0%, rgba(246, 247, 251, 0.86) 28%, rgba(246, 247, 251, 0.40) 58%, rgba(246, 247, 251, 0.10) 82%, transparent 100%)"
            : "linear-gradient(to top var(--in-oklab), #000000 0%, rgba(0, 0, 0, 0.86) 28%, rgba(0, 0, 0, 0.42) 58%, rgba(0, 0, 0, 0.10) 82%, transparent 100%)",
        }}
      />

      {/* Balanced Hero Content (beta.cno.to OLED Calm Composition) */}
      <div className="relative z-20 w-full max-w-[1920px] mx-auto px-4 sm:px-6 lg:px-12 pt-24 sm:pt-32 pb-16 sm:pb-24 flex flex-col lg:flex-row lg:items-end justify-between gap-6 lg:gap-10">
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

        {/* Right Column (Desktop): Clean Poster Anchor (Reduced Chrome) */}
        {activePosterUrl && (
          <div className="hidden lg:flex flex-col items-center shrink-0 pb-1">
            <button
              type="button"
              onClick={() => onOpenDetail(activeMovie)}
              aria-label={`Open ${title} details`}
              className="group relative block w-[184px] xl:w-[210px] aspect-[2/3] rounded-2xl overflow-hidden bg-elevated glass-rim border-0 shadow-[0_28px_64px_-14px_rgba(0,0,0,0.85)] transition-transform duration-300 hover:scale-[1.03] cursor-pointer focus:outline-none"
            >
              <img
                key={movieTmdbId ? `poster-${movieTmdbId}` : "poster"}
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
            </button>
          </div>
        )}
      </div>

      {/* Centered Frosted Glass Carousel Pill Dots (beta.cno.to Anchor) */}
      {movies && movies.length > 1 && (
        <div className="absolute bottom-10 sm:bottom-12 left-1/2 -translate-x-1/2 z-20 inline-flex items-center gap-1 px-2.5 h-7 rounded-full bg-black/50 backdrop-blur-xl glass-rim">
          {movies.map((m, idx) => {
            const isSelected = idx === currentIndex;
            return (
              <button
                key={`dot-${m.tmdb_id || m.id || idx}`}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectIndex?.(idx);
                }}
                aria-label={`Show slide ${idx + 1}: ${m.title || "film"}`}
                aria-current={isSelected ? "true" : undefined}
                className="h-5 px-0.5 grid place-items-center cursor-pointer"
              >
                <span
                  className={cn(
                    "h-1.5 rounded-full transition-all duration-300 block",
                    isSelected
                      ? "w-5 bg-white"
                      : "w-1.5 bg-white/35 hover:bg-white/65"
                  )}
                />
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
