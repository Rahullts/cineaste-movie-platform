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
  Sparkles,
  Star,
  Volume2,
  VolumeX,
} from "lucide-react";
import { getTmdbImageUrl } from "@/lib/image-util";
import { ProxiedImage } from "@/components/ui/proxied-image";
import { useUser } from "@/lib/user-context";
import { useTheme } from "@/lib/theme-context";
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
  const { user } = useUser();
  const { resolvedTheme } = useTheme();
  const isLight = resolvedTheme === "light";

  const backdropUrl = movie?.backdrop_path
    ? getTmdbImageUrl(movie.backdrop_path, "w1280")
    : movie?.poster_path
      ? getTmdbImageUrl(movie.poster_path, "w780")
      : null;

  const posterUrl = movie?.poster_path
    ? getTmdbImageUrl(movie.poster_path, "w500")
    : null;

  const titleLogoPrimary = movie?.logo_path
    ? getTmdbImageUrl(movie.logo_path, "w500")
    : movie?.logo_url || null;

  const [backdropSrc, setBackdropSrc] = React.useState<string | null>(backdropUrl);
  const [logoSrc, setLogoSrc] = React.useState<string | null>(titleLogoPrimary);
  const [logoFailed, setLogoFailed] = React.useState(false);
  const [isMuted, setIsMuted] = React.useState(true);
  const [isTeaserReady, setIsTeaserReady] = React.useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = React.useState(false);
  const teaserIframeRef = React.useRef<HTMLIFrameElement>(null);
  const teaserReadyTimerRef = React.useRef<number | null>(null);

  React.useEffect(() => {
    setBackdropSrc(backdropUrl);
  }, [backdropUrl]);

  React.useEffect(() => {
    setLogoSrc(titleLogoPrimary);
    setLogoFailed(false);
  }, [titleLogoPrimary, movie?.tmdb_id, movie?.id]);

  React.useEffect(() => {
    setIsTeaserReady(false);
    setIsMuted(true);
    if (teaserReadyTimerRef.current !== null) {
      window.clearTimeout(teaserReadyTimerRef.current);
      teaserReadyTimerRef.current = null;
    }
    return () => {
      if (teaserReadyTimerRef.current !== null) {
        window.clearTimeout(teaserReadyTimerRef.current);
        teaserReadyTimerRef.current = null;
      }
    };
  }, [movie?.trailer_key]);

  React.useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setPrefersReducedMotion(mq.matches);
    const handleChange = (e: MediaQueryListEvent) => setPrefersReducedMotion(e.matches);
    mq.addEventListener("change", handleChange);
    return () => mq.removeEventListener("change", handleChange);
  }, []);

  const { imdb: imdbScore, letterboxd: letterboxdScore } = getVerifiedExternalRatings(movie);
  const tmdbFallbackScore =
    imdbScore === null && typeof movie?.vote_average === "number" && movie.vote_average > 0
      ? movie.vote_average
      : null;
  const hasTrailer = Boolean(movie?.trailer_key);
  const hasBackdrop = Boolean(movie?.backdrop_path);
  const shouldAutoplayTeaser =
    hasTrailer &&
    !prefersReducedMotion &&
    !user?.settings?.reduce_motion &&
    user?.settings?.autoplay_trailers !== false;

  const trailerKey = movie?.trailer_key ? String(movie.trailer_key) : "";
  const teaserEmbedUrl = shouldAutoplayTeaser
    ? `https://www.youtube-nocookie.com/embed/${encodeURIComponent(
        trailerKey
      )}?autoplay=1&mute=1&controls=0&loop=1&playlist=${encodeURIComponent(
        trailerKey
      )}&playsinline=1&enablejsapi=1&rel=0&modestbranding=1&iv_load_policy=3`
    : null;

  const handleToggleMute = React.useCallback(() => {
    setIsMuted((prev) => {
      const next = !prev;
      try {
        teaserIframeRef.current?.contentWindow?.postMessage(
          JSON.stringify({
            event: "command",
            func: next ? "mute" : "unMute",
            args: [],
          }),
          "*"
        );
      } catch {
        // Ignore postMessage failures when iframe origin is not yet initialized
      }
      return next;
    });
  }, []);

  return (
    <section
      aria-label="Film Overview Hero"
      className="relative min-h-[78svh] sm:min-h-[86svh] flex flex-col justify-between pt-20 sm:pt-24 pb-10 sm:pb-14 overflow-hidden bg-background"
    >
      {/* Full-Bleed Theatrical Backdrop + Auto-Playing Muted Teaser */}
      <div aria-hidden="true" className="absolute inset-0 pointer-events-none select-none overflow-hidden bg-background">
        {backdropSrc && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={backdropSrc}
            alt=""
            loading="eager"
            fetchPriority="high"
            onError={() => {
              if (movie?.backdrop_path && !backdropSrc.startsWith("https://image.tmdb.org/")) {
                setBackdropSrc(`https://image.tmdb.org/t/p/w1280${movie.backdrop_path}`);
              } else {
                setBackdropSrc(null);
              }
            }}
            className={cn(
              "absolute inset-0 w-full h-full object-cover object-[center_20%] scale-[1.01] transition-opacity duration-700",
              isTeaserReady ? "opacity-0" : "opacity-85 dark:opacity-92 brightness-[1.05]"
            )}
          />
        )}

        {teaserEmbedUrl && (
          <div className="absolute inset-0 flex items-center justify-center overflow-hidden">
            <iframe
              ref={teaserIframeRef}
              key={trailerKey}
              data-testid="hero-teaser-iframe"
              src={teaserEmbedUrl}
              title={`${movie?.title || "Film"} teaser preview`}
              allow="autoplay; encrypted-media; picture-in-picture"
              tabIndex={-1}
              onLoad={() => {
                if (teaserReadyTimerRef.current !== null) {
                  window.clearTimeout(teaserReadyTimerRef.current);
                }
                // Wait briefly for YouTube autoplay HUD flash to settle before crossfading over backdrop
                teaserReadyTimerRef.current = window.setTimeout(() => {
                  setIsTeaserReady(true);
                }, 1400);
              }}
              className={cn(
                "w-[100vw] h-[56.25vw] min-w-[177.78vh] min-h-full scale-[1.24] pointer-events-none border-0 transition-opacity duration-700",
                isTeaserReady ? "opacity-100" : "opacity-0"
              )}
            />
          </div>
        )}

        {/* Left-to-right scrim keeps focal copy razor-sharp while letting the trailer shine */}
        <div className="absolute inset-0 bg-gradient-to-r from-background via-background/58 dark:from-[#141923]/84 dark:via-[#141923]/36 to-transparent" />
        {/* Bottom-to-top melt seamlessly transitions into Cinema Slate canvas */}
        <div className="absolute inset-x-0 bottom-0 h-48 bg-gradient-to-t from-background via-background/65 dark:from-[#141923] dark:via-[#141923]/52 to-transparent" />
        {/* Gentle top fade for transparent header legibility */}
        <div className="absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-background/62 dark:from-[#141923]/52 to-transparent" />
      </div>

      {/* Top Navigation Row (scrolls naturally — never overlaps CTA bar) */}
      <div className="relative z-10 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 min-h-[40px] h-10 px-4 rounded-full bg-card/85 dark:bg-[#1D2432]/72 backdrop-blur-xl glass-rim border-0 text-xs font-medium text-foreground hover:text-primary transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back</span>
        </button>

        <div className="flex items-center gap-2">
          {shouldAutoplayTeaser && (
            <button
              type="button"
              data-testid="hero-teaser-mute-btn"
              onClick={handleToggleMute}
              aria-pressed={!isMuted}
              aria-label={isMuted ? "Unmute trailer" : "Mute trailer"}
              className="inline-flex items-center gap-1.5 min-h-[40px] h-10 px-3.5 sm:px-4 rounded-full bg-card/85 dark:bg-[#1D2432]/72 backdrop-blur-xl glass-rim border-0 text-xs font-medium text-foreground/95 hover:text-primary transition-colors cursor-pointer"
            >
              {isMuted ? (
                <VolumeX className="w-3.5 h-3.5" />
              ) : (
                <Volume2 className="w-3.5 h-3.5 text-primary" />
              )}
              <span className="hidden sm:inline">
                {isMuted ? "Unmute trailer" : "Mute trailer"}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={onShare}
            className="inline-flex items-center gap-1.5 min-h-[40px] h-10 px-4 rounded-full bg-card/85 dark:bg-[#1D2432]/72 backdrop-blur-xl glass-rim border-0 text-xs font-medium text-foreground/90 hover:text-primary transition-colors cursor-pointer"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span>{shareFeedback || "Share"}</span>
          </button>
        </div>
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
            <div className="space-y-2.5">
              {logoSrc && !logoFailed ? (
                <>
                  <h1 className="sr-only">{movie.title}</h1>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    data-testid="hero-title-logo"
                    src={logoSrc}
                    alt={movie.title}
                    loading="eager"
                    fetchPriority="high"
                    onError={() => {
                      if (
                        movie?.logo_url &&
                        logoSrc !== movie.logo_url
                      ) {
                        setLogoSrc(movie.logo_url);
                      } else if (
                        movie?.logo_path &&
                        !logoSrc.startsWith("https://image.tmdb.org/")
                      ) {
                        setLogoSrc(`https://image.tmdb.org/t/p/w500${movie.logo_path}`);
                      } else {
                        setLogoFailed(true);
                      }
                    }}
                    className={cn(
                      "max-h-24 sm:max-h-32 lg:max-h-36 max-w-[min(86vw,460px)] w-auto h-auto object-contain object-left select-none",
                      isLight
                        ? "drop-shadow-[0_4px_20px_rgba(0,0,0,0.45)]"
                        : "drop-shadow-[0_6px_32px_rgba(0,0,0,0.95)]"
                    )}
                  />
                </>
              ) : (
                <h1 className="font-heading text-4xl sm:text-5xl lg:text-[3.5rem] font-extrabold tracking-[-0.03em] leading-[1.03] text-foreground drop-shadow-[0_6px_28px_rgba(0,0,0,0.55)]">
                  {movie.title}
                </h1>
              )}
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
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2.5 pt-2">
              <button
                type="button"
                disabled={pendingAction === "watchlist"}
                onClick={onToggleWatchlist}
                aria-pressed={isInWatchlist}
                data-testid="detail-watchlist-btn"
                className={cn(
                  "h-10 sm:h-12 px-4 sm:px-6 rounded-full text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 sm:gap-2 transition-all cursor-pointer disabled:opacity-75 shadow-lg active:scale-[0.98] whitespace-nowrap",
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
                  "h-10 sm:h-12 px-3.5 sm:px-5 rounded-full backdrop-blur-xl glass-rim border-0 text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 sm:gap-2 transition-colors cursor-pointer whitespace-nowrap",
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
                  "h-10 w-10 sm:w-auto sm:h-12 sm:px-4 rounded-full backdrop-blur-xl glass-rim border-0 text-xs sm:text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-75 whitespace-nowrap",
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
                  "h-10 w-10 sm:h-12 sm:w-12 rounded-full backdrop-blur-xl glass-rim border-0 grid place-items-center transition-colors cursor-pointer disabled:opacity-75 shrink-0",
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
                className="h-10 w-10 sm:h-12 sm:w-12 rounded-full backdrop-blur-xl glass-rim border-0 bg-foreground/12 text-foreground/85 hover:text-foreground hover:bg-foreground/20 grid place-items-center transition-colors cursor-pointer shrink-0"
              >
                <FolderPlus className="w-4 h-4 stroke-[1.9]" />
              </button>

              <a
                href="#similars"
                className="hidden md:inline-flex items-center gap-1.5 h-12 px-5 rounded-full backdrop-blur-xl glass-rim bg-foreground/10 hover:bg-foreground/20 text-xs sm:text-sm font-medium text-foreground/90 hover:text-foreground transition-colors"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Similars</span>
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
