"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Bookmark,
  BookmarkCheck,
  CheckCircle2,
  Eye,
  Film,
  Heart,
  Layers,
  Loader2,
  Pause,
  Play,
  RotateCcw,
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
import { RatingDisplay } from "@/components/ui/rating-display";
import { formatRuntime, formatYear, cn } from "@/lib/utils";

const CLIP_DURATION_SEC = 25;

interface MovieEditorialHeroProps {
  movie: any;
  isTv?: boolean;
  isInWatchlist: boolean;
  isWatched: boolean;
  isFavorite: boolean;
  collectionCount?: number;
  pendingAction?: "watchlist" | "watched" | "favorite" | null;
  actionWhisper?: string;
  personalRating: number;
  directorName: string | null;
  directorPersonId: number | null;
  genreList: string[];
  statusLabel: string;
  languageLabel: string;
  isLightboxOpen?: boolean;
  onBack: () => void;
  onShare: () => void;
  shareFeedback: string | null;
  onToggleWatchlist: () => void;
  onToggleWatched: () => void;
  onToggleFavorite: () => void;
  onOpenCollection: () => void;
  onOpenTrailer: () => void;
  onWhisper?: (msg: string) => void;
}

export function MovieEditorialHero({
  movie,
  isTv = false,
  isInWatchlist,
  isWatched,
  isFavorite,
  collectionCount = 0,
  pendingAction = null,
  actionWhisper = "",
  personalRating,
  directorName,
  directorPersonId,
  genreList,
  statusLabel,
  languageLabel,
  isLightboxOpen = false,
  onBack,
  onShare,
  shareFeedback,
  onToggleWatchlist,
  onToggleWatched,
  onToggleFavorite,
  onOpenCollection,
  onOpenTrailer,
  onWhisper,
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

  // 25-second trailer excerpt preview state
  const [isClipPlaying, setIsClipPlaying] = React.useState(true);
  const [isMuted, setIsMuted] = React.useState(true);
  const [clipElapsed, setClipElapsed] = React.useState(0);
  const [clipReplayNonce, setClipReplayNonce] = React.useState(0);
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
    setIsClipPlaying(true);
    setClipElapsed(0);
    setClipReplayNonce((n) => n + 1);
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

  const hasTrailer = Boolean(movie?.trailer_key);
  const hasBackdrop = Boolean(movie?.backdrop_path);
  const shouldAutoplayTeaser =
    hasTrailer &&
    !prefersReducedMotion &&
    !user?.settings?.reduce_motion &&
    user?.settings?.autoplay_trailers !== false;

  const clipEnded = clipElapsed >= CLIP_DURATION_SEC;
  const clipPct = Math.min(100, (clipElapsed / CLIP_DURATION_SEC) * 100);

  // Tick 25s preview progress while playing and lightbox is closed
  React.useEffect(() => {
    if (!shouldAutoplayTeaser || !isTeaserReady || !isClipPlaying || isLightboxOpen || clipEnded) {
      return;
    }
    const iv = window.setInterval(() => {
      setClipElapsed((prev) => {
        if (prev >= CLIP_DURATION_SEC) {
          setIsClipPlaying(false);
          return CLIP_DURATION_SEC;
        }
        return +(prev + 0.25).toFixed(2);
      });
    }, 250);
    return () => window.clearInterval(iv);
  }, [shouldAutoplayTeaser, isTeaserReady, isClipPlaying, isLightboxOpen, clipEnded]);

  const sendYouTubeCommand = React.useCallback((func: string) => {
    try {
      teaserIframeRef.current?.contentWindow?.postMessage(
        JSON.stringify({ event: "command", func, args: [] }),
        "*"
      );
    } catch {
      // Ignore postMessage failures when iframe origin is not yet initialized
    }
  }, []);

  const handleToggleMute = React.useCallback(() => {
    setIsMuted((prev) => {
      const next = !prev;
      sendYouTubeCommand(next ? "mute" : "unMute");
      onWhisper?.(next ? "Trailer preview muted" : "Trailer audio unmuted");
      return next;
    });
  }, [sendYouTubeCommand, onWhisper]);

  const handleToggleClipPlay = React.useCallback(() => {
    if (clipElapsed >= CLIP_DURATION_SEC) {
      setClipElapsed(0);
      setIsTeaserReady(false);
      setIsClipPlaying(true);
      setClipReplayNonce((n) => n + 1);
      onWhisper?.("Replaying 25s trailer excerpt");
      return;
    }
    setIsClipPlaying((prev) => {
      const next = !prev;
      sendYouTubeCommand(next ? "playVideo" : "pauseVideo");
      onWhisper?.(next ? "Trailer preview resumed" : "Trailer preview paused");
      return next;
    });
  }, [clipElapsed, sendYouTubeCommand, onWhisper]);

  React.useEffect(() => {
    const onMessage = (ev: MessageEvent) => {
      if (typeof ev.origin !== "string" || !ev.origin.includes("youtube")) return;
      try {
        const data = typeof ev.data === "string" ? JSON.parse(ev.data) : ev.data;
        if (data?.event === "onStateChange" && data?.info === 1) {
          setIsTeaserReady(true);
        } else if (data?.event === "infoDelivery" && data?.info?.playerState === 1) {
          setIsTeaserReady(true);
        }
      } catch {
        // Ignore unrelated postMessages
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  const trailerKey = movie?.trailer_key ? String(movie.trailer_key) : "";
  const showTeaserIframe = shouldAutoplayTeaser && !clipEnded && !isLightboxOpen;
  const teaserEmbedUrl = showTeaserIframe
    ? `https://www.youtube-nocookie.com/embed/${encodeURIComponent(
        trailerKey
      )}?autoplay=1&mute=1&controls=0&playsinline=1&enablejsapi=1&rel=0&modestbranding=1&iv_load_policy=3`
    : null;

  return (
    <section
      aria-label="Film Overview Hero"
      className="relative min-h-[540px] lg:h-[78svh] lg:max-h-[760px] w-full flex flex-col justify-between pt-20 sm:pt-24 pb-8 sm:pb-12 overflow-hidden bg-background"
    >
      <style>{`
        @keyframes cineEqBar {
          0%, 100% { height: 4px; }
          50% { height: 12px; }
        }
        .cine-eq-1 { animation: cineEqBar 0.7s ease-in-out infinite; }
        .cine-eq-2 { animation: cineEqBar 0.55s ease-in-out 0.15s infinite; }
        .cine-eq-3 { animation: cineEqBar 0.8s ease-in-out 0.3s infinite; }
        @media (prefers-reduced-motion: reduce) {
          .cine-eq-1, .cine-eq-2, .cine-eq-3 { animation: none; height: 8px; }
        }
      `}</style>

      {/* Full-Bleed Theatrical Backdrop + 25s Auto-Playing Trailer Preview */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none select-none overflow-hidden bg-background"
      >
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
              isTeaserReady && showTeaserIframe ? "opacity-0" : "opacity-85 dark:opacity-90 brightness-[1.04]"
            )}
          />
        )}

        {teaserEmbedUrl && (
          <div className="absolute inset-0 flex items-center justify-center overflow-hidden">
            <iframe
              ref={teaserIframeRef}
              key={`${trailerKey}-${clipReplayNonce}`}
              data-testid="hero-teaser-iframe"
              src={teaserEmbedUrl}
              title={`${movie?.title || "Film"} teaser preview`}
              allow="autoplay; encrypted-media; picture-in-picture"
              tabIndex={-1}
              onLoad={() => {
                try {
                  teaserIframeRef.current?.contentWindow?.postMessage(
                    JSON.stringify({ event: "listening", id: "cineaste-teaser" }),
                    "*"
                  );
                } catch {}
              }}
              className={cn(
                "w-[100vw] h-[56.25vw] min-w-[177.78vh] min-h-full scale-[1.24] pointer-events-none border-0 transition-opacity duration-700",
                isTeaserReady ? "opacity-100" : "opacity-0"
              )}
            />
          </div>
        )}

        {/* Feathered Studio Scrims (Zero Hard Edges) */}
        <div className="absolute inset-0 bg-gradient-to-r from-background via-background/70 dark:from-[#10120F]/95 dark:via-[#10120F]/55 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 h-60 bg-gradient-to-t from-background via-background/75 dark:from-[#10120F] dark:via-[#10120F]/70 to-transparent" />
        <div className="absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-background/70 dark:from-[#10120F]/65 to-transparent" />
      </div>

      {/* Floating Minimal Top Bar (Back + 25s Trailer Preview Capsule + Share) */}
      <div className="relative z-10 w-full max-w-[1380px] mx-auto px-5 sm:px-10 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 h-10 px-4 rounded-full bg-background/55 dark:bg-white/[0.07] hover:bg-background/75 dark:hover:bg-white/[0.13] backdrop-blur-xl text-xs font-medium text-foreground transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.7} />
          <span>Back</span>
        </button>

        <div className="flex items-center gap-2">
          {shouldAutoplayTeaser && (
            <div
              data-testid="hero-trailer-capsule"
              className="inline-flex items-center gap-2 sm:gap-2.5 pl-3 pr-1.5 sm:pl-3.5 sm:pr-2 py-1.5 rounded-full bg-background/55 dark:bg-white/[0.07] backdrop-blur-xl shadow-[0_12px_32px_rgba(0,0,0,0.4)]"
            >
              <div className="flex flex-col gap-1">
                <span className="text-[9px] font-medium tracking-[0.14em] sm:tracking-[0.18em] uppercase text-foreground/85 tabular-nums whitespace-nowrap">
                  <span className="sm:hidden">{clipEnded ? "Ended" : "Preview"}</span>
                  <span className="hidden sm:inline">{clipEnded ? "Preview Ended" : "Trailer Preview"}</span>
                </span>
                <div className="w-12 sm:w-24 h-[2px] rounded-full bg-foreground/20 overflow-hidden">
                  <div
                    className="h-full bg-brand transition-all duration-200"
                    style={{ width: `${clipPct}%` }}
                  />
                </div>
              </div>

              <button
                type="button"
                data-testid="hero-teaser-play-btn"
                onClick={handleToggleClipPlay}
                aria-label={clipEnded ? "Replay preview clip" : isClipPlaying ? "Pause preview" : "Play preview"}
                title={clipEnded ? "Replay 25s preview" : isClipPlaying ? "Pause preview" : "Resume preview"}
                className="w-7 h-7 rounded-full bg-foreground/10 hover:bg-foreground/20 flex items-center justify-center text-foreground transition-colors cursor-pointer"
              >
                {clipEnded ? (
                  <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.7} />
                ) : isClipPlaying ? (
                  <Pause className="w-3.5 h-3.5" strokeWidth={1.7} />
                ) : (
                  <Play className="w-3.5 h-3.5 fill-current ml-0.5" strokeWidth={1.7} />
                )}
              </button>

              <button
                type="button"
                data-testid="hero-teaser-mute-btn"
                onClick={handleToggleMute}
                aria-pressed={!isMuted}
                aria-label={isMuted ? "Unmute trailer preview" : "Mute trailer preview"}
                title={isMuted ? "Unmute trailer" : "Mute trailer"}
                className="w-7 h-7 rounded-full bg-foreground/10 hover:bg-foreground/20 flex items-center justify-center text-foreground transition-colors cursor-pointer"
              >
                {isMuted ? (
                  <VolumeX className="w-3.5 h-3.5 text-foreground/75" strokeWidth={1.7} />
                ) : (
                  <span className="inline-flex items-end gap-[2px] h-3" aria-hidden="true">
                    <span className="w-[2px] bg-brand rounded-full cine-eq-1" />
                    <span className="w-[2px] bg-brand rounded-full cine-eq-2" />
                    <span className="w-[2px] bg-brand rounded-full cine-eq-3" />
                  </span>
                )}
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={onShare}
            aria-label={shareFeedback || "Share film"}
            title={shareFeedback || "Share film"}
            className="w-10 h-10 rounded-full bg-background/55 dark:bg-white/[0.07] hover:bg-background/75 dark:hover:bg-white/[0.13] backdrop-blur-xl flex items-center justify-center text-foreground transition-colors cursor-pointer shrink-0"
          >
            <Share2 className="w-4 h-4" strokeWidth={1.7} />
          </button>
        </div>
      </div>

      {/* Lower-Left Editorial Hero Content */}
      <div className="relative z-10 w-full max-w-[1380px] mx-auto px-5 sm:px-10 pt-24 sm:pt-32">
        <div className="flex flex-col md:flex-row gap-6 md:gap-10 items-start md:items-end">
          {/* Show vertical 2:3 poster only when backdrop is absent */}
          {!hasBackdrop && posterUrl && (
            <div className="w-40 sm:w-48 md:w-56 shrink-0 aspect-[2/3] rounded-2xl overflow-hidden bg-elevated shadow-[0_24px_56px_-12px_rgba(0,0,0,0.85)]">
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

          <div className="flex-1 min-w-0 max-w-3xl">
            <div className="space-y-2.5 mb-4">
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
                      if (movie?.logo_url && logoSrc !== movie.logo_url) {
                        setLogoSrc(movie.logo_url);
                      } else if (movie?.logo_path && !logoSrc.startsWith("https://image.tmdb.org/")) {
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
            </div>

            {/* Crisp Dot-Separated Metadata Row */}
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-2 text-xs sm:text-sm text-foreground/85 tabular-nums mb-4">
              <RatingDisplay sourceData={movie} variant="inline" showUnavailable={true} />
              {(movie.release_date || movie.first_air_date) && (
                <span className="inline-flex items-center gap-2.5">
                  <span aria-hidden="true" className="w-1 h-1 rounded-full bg-foreground/30" />
                  <span className="font-medium text-foreground">
                    {formatYear(movie.release_date || movie.first_air_date)}
                  </span>
                </span>
              )}
              {isTv ? (
                <>
                  {typeof movie.number_of_seasons === "number" && movie.number_of_seasons > 0 && (
                    <span className="inline-flex items-center gap-2.5">
                      <span aria-hidden="true" className="w-1 h-1 rounded-full bg-foreground/30" />
                      <span>
                        {movie.number_of_seasons} Season{movie.number_of_seasons === 1 ? "" : "s"}
                      </span>
                    </span>
                  )}
                  {typeof movie.number_of_episodes === "number" && movie.number_of_episodes > 0 && (
                    <span className="inline-flex items-center gap-2.5">
                      <span aria-hidden="true" className="w-1 h-1 rounded-full bg-foreground/30" />
                      <span>
                        {movie.number_of_episodes} Episode{movie.number_of_episodes === 1 ? "" : "s"}
                      </span>
                    </span>
                  )}
                </>
              ) : (
                movie.runtime > 0 && (
                  <span className="inline-flex items-center gap-2.5">
                    <span aria-hidden="true" className="w-1 h-1 rounded-full bg-foreground/30" />
                    <span>{formatRuntime(movie.runtime)}</span>
                  </span>
                )
              )}
              {genreList.length > 0 && (
                <span className="inline-flex items-center gap-2.5">
                  <span aria-hidden="true" className="hidden sm:inline-block w-1 h-1 rounded-full bg-foreground/30" />
                  <span className="text-foreground/80">{genreList.slice(0, 3).join(" · ")}</span>
                </span>
              )}
              {movie?.certification && (
                <span className="px-2 py-0.5 rounded bg-foreground/10 backdrop-blur-sm text-[11px] font-semibold tracking-wider text-foreground">
                  {movie.certification}
                </span>
              )}
            </div>

            {movie?.overview && (
              <p className="text-sm sm:text-[15px] leading-[1.65] text-foreground/85 mb-4 max-w-xl line-clamp-3">
                {movie.overview}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-xs text-muted-foreground mb-7">
              {directorName && (
                <span>
                  {isTv ? "Created by " : "Directed by "}
                  {directorPersonId ? (
                    <Link
                      href={`/person/${directorPersonId}`}
                      className="text-foreground font-medium hover:text-[#16A34A] dark:hover:text-brand transition-colors"
                    >
                      {directorName}
                    </Link>
                  ) : (
                    <span className="text-foreground font-medium">{directorName}</span>
                  )}
                </span>
              )}
              {directorName && languageLabel && languageLabel !== "--" && (
                <span aria-hidden="true" className="opacity-40">·</span>
              )}
              {languageLabel && languageLabel !== "--" && <span>{languageLabel}</span>}
              {statusLabel && statusLabel !== "Released" && (
                <>
                  <span aria-hidden="true" className="opacity-40">·</span>
                  <span className="text-brand font-medium">{statusLabel}</span>
                </>
              )}
              {personalRating > 0 && (
                <>
                  <span aria-hidden="true" className="opacity-40">·</span>
                  <span className="inline-flex items-center gap-1 text-brand font-semibold tabular-nums">
                    <Star className="w-3 h-3 fill-current" />
                    Your Score {personalRating}/10
                  </span>
                </>
              )}
            </div>

            {/* Minimal Action Row: Play Trailer + 4 Borderless Icon-Only Media Actions */}
            <div className="flex flex-wrap items-center gap-2 sm:gap-3">
              <button
                type="button"
                onClick={onOpenTrailer}
                data-testid="detail-trailer-btn"
                className={cn(
                  "h-10 sm:h-11 px-5 sm:px-6 rounded-full text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-all cursor-pointer active:scale-[0.98] whitespace-nowrap",
                  hasTrailer
                    ? "bg-foreground text-background hover:opacity-90"
                    : "bg-foreground/15 text-foreground hover:bg-foreground/25"
                )}
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>Play Trailer</span>
              </button>

              {/* Four Borderless, Container-Free Icon-Only Media Actions */}
              <div
                role="group"
                aria-label="Library actions"
                className="inline-flex items-center gap-0.5 sm:gap-1 pl-1 dark:[&_button]:drop-shadow-[0_1px_6px_rgba(0,0,0,0.75)]"
              >
                <button
                  type="button"
                  disabled={pendingAction === "watchlist"}
                  onClick={onToggleWatchlist}
                  aria-pressed={isInWatchlist}
                  aria-label={isInWatchlist ? "Remove from Watchlist" : "Add to Watchlist"}
                  title={isInWatchlist ? "In Watchlist" : "Add to Watchlist"}
                  data-testid="detail-watchlist-btn"
                  className={cn(
                    "w-10 h-10 sm:w-11 sm:h-11 bg-transparent border-0 shadow-none outline-none grid place-items-center transition-all duration-200 hover:scale-110 active:scale-95 cursor-pointer disabled:opacity-60 focus-visible:ring-2 focus-visible:ring-ring rounded-full",
                    isInWatchlist
                      ? "text-brand"
                      : "text-foreground/75 hover:text-foreground"
                  )}
                >
                  {pendingAction === "watchlist" ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : isInWatchlist ? (
                    <BookmarkCheck className="w-[21px] h-[21px] stroke-[1.9] fill-current/20" />
                  ) : (
                    <Bookmark className="w-[21px] h-[21px] stroke-[1.7]" />
                  )}
                </button>

                <button
                  type="button"
                  disabled={pendingAction === "watched"}
                  onClick={onToggleWatched}
                  aria-pressed={isWatched}
                  aria-label={isWatched ? "Watched — click to mark unwatched" : "Mark as Watched"}
                  title={isWatched ? "Watched" : "Mark as Watched"}
                  data-testid="detail-watched-btn"
                  className={cn(
                    "w-10 h-10 sm:w-11 sm:h-11 bg-transparent border-0 shadow-none outline-none grid place-items-center transition-all duration-200 hover:scale-110 active:scale-95 cursor-pointer disabled:opacity-60 focus-visible:ring-2 focus-visible:ring-ring rounded-full",
                    isWatched
                      ? "text-brand"
                      : "text-foreground/75 hover:text-foreground"
                  )}
                >
                  {pendingAction === "watched" ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : isWatched ? (
                    <CheckCircle2 className="w-[21px] h-[21px] stroke-[1.9]" />
                  ) : (
                    <Eye className="w-[21px] h-[21px] stroke-[1.7]" />
                  )}
                </button>

                <button
                  type="button"
                  disabled={pendingAction === "favorite"}
                  onClick={onToggleFavorite}
                  data-testid="detail-favorite-btn"
                  aria-label={isFavorite ? "Remove from Favorites" : "Add to Favorites"}
                  aria-pressed={isFavorite}
                  title={isFavorite ? "Favorited" : "Add to Favorites"}
                  className={cn(
                    "w-10 h-10 sm:w-11 sm:h-11 bg-transparent border-0 shadow-none outline-none grid place-items-center transition-all duration-200 hover:scale-110 active:scale-95 cursor-pointer disabled:opacity-60 focus-visible:ring-2 focus-visible:ring-ring rounded-full",
                    isFavorite ? "text-rose-500" : "text-foreground/75 hover:text-rose-400"
                  )}
                >
                  {pendingAction === "favorite" ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : (
                    <Heart
                      className={cn(
                        "w-[21px] h-[21px] stroke-[1.7]",
                        isFavorite && "fill-rose-500 text-rose-500"
                      )}
                    />
                  )}
                </button>

                <button
                  type="button"
                  onClick={onOpenCollection}
                  data-testid="detail-collection-btn"
                  aria-label={
                    collectionCount > 0
                      ? `Manage Collections (${collectionCount})`
                      : "Add to Collection"
                  }
                  aria-pressed={collectionCount > 0}
                  title={
                    collectionCount > 0
                      ? `In ${collectionCount} collection${collectionCount === 1 ? "" : "s"}`
                      : "Add to Collection"
                  }
                  className={cn(
                    "relative w-10 h-10 sm:w-11 sm:h-11 bg-transparent border-0 shadow-none outline-none grid place-items-center transition-all duration-200 hover:scale-110 active:scale-95 cursor-pointer focus-visible:ring-2 focus-visible:ring-ring rounded-full",
                    collectionCount > 0
                      ? "text-brand"
                      : "text-foreground/75 hover:text-foreground"
                  )}
                >
                  <Layers className="w-[21px] h-[21px] stroke-[1.7]" />
                  {collectionCount > 0 && (
                    <span
                      aria-hidden="true"
                      className="absolute top-1.5 right-1 text-[10px] font-semibold leading-none tabular-nums text-brand"
                    >
                      {collectionCount}
                    </span>
                  )}
                </button>
              </div>

              <a
                href="#similars"
                className="hidden md:inline-flex items-center gap-1.5 h-10 px-3 text-xs sm:text-sm font-medium text-foreground/70 hover:text-foreground transition-colors ml-1"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Similar</span>
              </a>
            </div>

            {/* Subtle Inline Status Whisper */}
            <div className="h-5 mt-3">
              {actionWhisper && (
                <p
                  role="status"
                  aria-live="polite"
                  data-testid="hero-action-whisper"
                  className="text-[11px] font-medium text-brand animate-fadeIn"
                >
                  {actionWhisper}
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
