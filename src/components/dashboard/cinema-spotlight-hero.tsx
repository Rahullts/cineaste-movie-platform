"use client";

import * as React from "react";
import Link from "next/link";
import {
  Bookmark,
  Check,
  Compass,
  Info,
  Star,
  Clock,
  Eye,
  Heart,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { tmdbFetch } from "@/lib/tmdb-service";
import { getCompositeKey, isTvSeries } from "@/lib/media-identity";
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
  const movieIsTv = isTvSeries(movie);
  const movieKey = movie ? getCompositeKey(movie) : "";

  // Fetch enriched details from TMDB using media-type-appropriate endpoint (never fetch Movie details for a TV series!)
  React.useEffect(() => {
    let cancelled = false;
    setBackdropFallbackIdx(0);
    setPosterFallbackIdx(0);
    setPosterExhausted(false);
    setDetails(null);

    if (movieTmdbId) {
      tmdbFetch({ action: movieIsTv ? "tv_details" : "details", id: movieTmdbId })
        .then((res: any) => {
          if (cancelled || !res || res.requiresDirectTmdb) return;
          if (res.backdrop_path || res.poster_path || res.title) {
            setDetails(res);
          }
        })
        .catch(() => {});
    }

    return () => {
      cancelled = true;
    };
  }, [movieKey, movieTmdbId, movieIsTv]);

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

  // Strict rating source accuracy: IMDb & Letterboxd on unified 10-point scale only.
  // Never display TMDB vote_average as IMDb or fabricate external scores.
  const rawImdb = details?.imdb_rating ?? (activeMovie as any)?.imdb_rating;
  const imdbRating =
    typeof rawImdb === "number" && Number.isFinite(rawImdb) && rawImdb > 0
      ? `${rawImdb.toFixed(1)}/10`
      : null;

  const rawLetterboxd = details?.letterboxd_rating ?? (activeMovie as any)?.letterboxd_rating;
  const lbScale = details?.letterboxd_scale ?? (activeMovie as any)?.letterboxd_scale;
  const letterboxdRating =
    typeof rawLetterboxd === "number" && Number.isFinite(rawLetterboxd) && rawLetterboxd > 0
      ? `${(lbScale === 10 || rawLetterboxd > 5 ? rawLetterboxd : rawLetterboxd * 2).toFixed(1)}/10`
      : null;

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
      className="relative w-full min-h-[68svh] sm:min-h-[76svh] lg:min-h-[84svh] flex flex-col justify-end overflow-hidden select-none bg-background"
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
            className="w-full h-full object-cover object-[center_18%] lg:object-[center_20%] filter brightness-[1.06] contrast-[1.03] saturate-[1.08] transition-opacity duration-500 ease-out"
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
            : "linear-gradient(to bottom, rgba(20, 25, 35, 0.56) 0%, rgba(20, 25, 35, 0.18) 55%, transparent 100%)",
        }}
      />

      {/* Directional Left-to-Right Scrim (Cinema Slate hero clarity) */}
      <div
        aria-hidden="true"
        className="absolute inset-0 z-10 pointer-events-none"
        style={{
          background: isLight
            ? "linear-gradient(to right, rgba(246, 247, 251, 0.92) 0%, rgba(246, 247, 251, 0.68) 38%, rgba(246, 247, 251, 0.16) 68%, transparent 100%)"
            : "linear-gradient(to right, rgba(20, 25, 35, 0.78) 0%, rgba(20, 25, 35, 0.42) 38%, rgba(20, 25, 35, 0.08) 70%, transparent 100%)",
        }}
      />
      <div
        aria-hidden="true"
        className="lg:hidden absolute inset-0 z-10 pointer-events-none"
        style={{
          background: isLight
            ? "linear-gradient(180deg, rgba(246, 247, 251, 0.04) 0%, rgba(246, 247, 251, 0.45) 42%, rgba(246, 247, 251, 0.86) 74%, rgba(246, 247, 251, 0.99) 100%)"
            : "linear-gradient(180deg, rgba(20, 25, 35, 0.04) 0%, rgba(20, 25, 35, 0.34) 44%, rgba(20, 25, 35, 0.78) 74%, rgba(20, 25, 35, 0.98) 100%)",
        }}
      />

      {/* Seamless Multi-Stop Bottom Fade Melt into #0E1013 Canvas (Zero Hard Band) */}
      <div
        aria-hidden="true"
        className="absolute bottom-0 inset-x-0 h-44 sm:h-56 z-10 pointer-events-none"
        style={{
          background: isLight
            ? "linear-gradient(to top var(--in-oklab), #F6F7FB 0%, rgba(246, 247, 251, 0.86) 28%, rgba(246, 247, 251, 0.40) 58%, rgba(246, 247, 251, 0.10) 82%, transparent 100%)"
            : "linear-gradient(to top var(--in-oklab), #0E1013 0%, rgba(20, 25, 35, 0.80) 28%, rgba(20, 25, 35, 0.34) 58%, rgba(20, 25, 35, 0.08) 82%, transparent 100%)",
        }}
      />

      {/* Balanced Hero Content (beta.cno.to OLED Calm Composition) */}
      <div className="relative z-20 w-full max-w-[1920px] mx-auto px-4 sm:px-6 lg:px-12 pt-24 sm:pt-32 pb-20 sm:pb-24 lg:pb-28 flex flex-col items-start justify-end">
        {/* Clean Editorial Typography (no greeting, eyebrow pill, or floating poster box) */}
        <div className="w-full max-w-2xl space-y-3 sm:space-y-3.5">
          <h1 className="font-heading font-bold text-3xl sm:text-4xl lg:text-[2.85rem] xl:text-[3.35rem] text-foreground tracking-[-0.025em] leading-[1.06] text-balance">
            {title}
          </h1>

          {tagline && (
            <p className="font-serif italic text-base sm:text-lg text-foreground/80 font-normal leading-snug line-clamp-1">
              &ldquo;{tagline}&rdquo;
            </p>
          )}

          {/* Compact Metadata Strip (IMDb & Letterboxd on 10-point scale only) */}
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-[13px] sm:text-sm text-muted-foreground">
            {imdbRating && (
              <span
                title="Verified IMDb Rating (10-point scale)"
                className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-card/90 shadow-sm text-foreground font-semibold tabular-nums backdrop-blur-md"
              >
                <span>IMDb {imdbRating}</span>
              </span>
            )}

            {letterboxdRating && (
              <span
                title="Verified Letterboxd Rating (10-point scale)"
                className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-card/90 shadow-sm text-foreground font-semibold tabular-nums backdrop-blur-md"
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

          {/* Compact Borderless Icon-Only Action Row (unified with Movie & TV Details) */}
          <div className="pt-1.5 sm:pt-2 flex flex-wrap items-center gap-1.5 sm:gap-2">
            <Link
              href="/discover"
              data-testid="dashboard-explore-movies-btn"
              className="h-9 sm:h-10 px-4 mr-1.5 rounded-full bg-primary hover:brightness-110 text-primary-foreground text-xs sm:text-[13px] font-semibold inline-flex items-center gap-1.5 transition active:scale-[0.98] shadow-md whitespace-nowrap"
            >
              <Compass className="w-4 h-4 stroke-[2]" />
              <span>Explore Movies</span>
            </Link>

            <button
              type="button"
              onClick={() => onToggleWatchlist(activeMovie)}
              aria-pressed={isWatchlist}
              aria-label={isWatchlist ? "Remove from Watchlist" : "Add to Watchlist"}
              title={isWatchlist ? "In Watchlist" : "Add to Watchlist"}
              className={cn(
                "h-9 w-9 sm:h-10 sm:w-10 rounded-full bg-transparent border-0 shadow-none outline-none grid place-items-center transition-all duration-150 hover:scale-110 active:scale-95 cursor-pointer drop-shadow-[0_2px_6px_rgba(0,0,0,0.85)] focus-visible:ring-2 focus-visible:ring-white/80",
                isWatchlist
                  ? "text-[#16A34A] dark:text-[#22C55E]"
                  : "text-foreground/85 hover:text-foreground"
              )}
            >
              {isWatchlist ? (
                <Check className="w-5 h-5 stroke-[2.2]" />
              ) : (
                <Bookmark className="w-5 h-5 stroke-[1.75]" />
              )}
            </button>

            {onMarkWatchedRequest && (
              <button
                type="button"
                onClick={() => onMarkWatchedRequest(activeMovie)}
                aria-pressed={isWatched}
                aria-label={isWatched ? "Remove from Watched" : "Mark as Watched"}
                title={isWatched ? "Watched" : "Mark as Watched"}
                className={cn(
                  "h-9 w-9 sm:h-10 sm:w-10 rounded-full bg-transparent border-0 shadow-none outline-none grid place-items-center transition-all duration-150 hover:scale-110 active:scale-95 cursor-pointer drop-shadow-[0_2px_6px_rgba(0,0,0,0.85)] focus-visible:ring-2 focus-visible:ring-white/80",
                  isWatched
                    ? "text-[#16A34A] dark:text-[#22C55E]"
                    : "text-foreground/85 hover:text-foreground"
                )}
              >
                <Eye className="w-5 h-5 stroke-[1.75]" />
              </button>
            )}

            {onToggleFavorite && (
              <button
                type="button"
                onClick={() => onToggleFavorite(activeMovie)}
                aria-pressed={isFavorite}
                aria-label={isFavorite ? "Remove from Favorites" : "Mark as Favorite"}
                title={isFavorite ? "Favorited" : "Mark as Favorite"}
                className={cn(
                  "h-9 w-9 sm:h-10 sm:w-10 rounded-full bg-transparent border-0 shadow-none outline-none grid place-items-center transition-all duration-150 hover:scale-110 active:scale-95 cursor-pointer drop-shadow-[0_2px_6px_rgba(0,0,0,0.85)] focus-visible:ring-2 focus-visible:ring-white/80",
                  isFavorite
                    ? "text-rose-500"
                    : "text-foreground/85 hover:text-rose-400"
                )}
              >
                <Heart className={cn("w-5 h-5 stroke-[1.75]", isFavorite && "fill-rose-500")} />
              </button>
            )}

            <button
              type="button"
              onClick={() => onOpenDetail(activeMovie)}
              aria-label={`View ${title} details`}
              title="Film Details"
              className="h-9 w-9 sm:h-10 sm:w-10 rounded-full bg-transparent border-0 shadow-none outline-none text-foreground/85 hover:text-foreground grid place-items-center transition-all duration-150 hover:scale-110 active:scale-95 cursor-pointer drop-shadow-[0_2px_6px_rgba(0,0,0,0.85)] focus-visible:ring-2 focus-visible:ring-white/80"
            >
              <Info className="w-5 h-5 stroke-[1.75]" />
            </button>
          </div>
        </div>
      </div>

      {/* Centered Frosted Glass Carousel Pill Dots (beta.cno.to Anchor) */}
      {movies && movies.length > 1 && (
        <div className="absolute bottom-12 sm:bottom-14 left-1/2 -translate-x-1/2 z-20 inline-flex items-center gap-1 px-2.5 h-7 rounded-full bg-[#0E1013]/65 backdrop-blur-xl glass-rim">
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
