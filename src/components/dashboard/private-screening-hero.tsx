"use client";

import * as React from "react";
import {
  ArrowUpRight,
  BookmarkCheck,
  BookmarkPlus,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  Heart,
  Maximize2,
  Pause,
  Play,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { RatingDisplay } from "@/components/ui/rating-display";
import { getCompositeKey, isTvSeries } from "@/lib/media-identity";
import { getMovieLanguageLabel } from "@/lib/library-metadata";
import { getMovieGenreLabels } from "@/components/layout/header-glass-shared";
import { cn, formatYear, getGreeting } from "@/lib/utils";
import type { Movie } from "@/types";

function getImgUrl(path?: string | null, size = "w1280"): string | null {
  if (!path) return null;
  if (path.startsWith("http")) return path;
  return `https://image.tmdb.org/t/p/${size}${path.startsWith("/") ? path : `/${path}`}`;
}

export interface PrivateScreeningHeroProps {
  movies: Movie[];
  activeIndex: number;
  isWatchlistQueue: boolean;
  userName?: string | null;
  onSelectIndex: (idx: number) => void;
  isInWatchlist: boolean;
  isWatched: boolean;
  isFavorite: boolean;
  onToggleWatchlist: (movie: Movie) => void;
  onToggleWatched: (movie: Movie) => void;
  onToggleFavorite: (movie: Movie) => void;
  onOpenDetail: (movie: Movie) => void;
}

/**
 * BAND 01 — FULL-BLEED CINEMA HERO + STATIONARY LEFT-LABEL WATCHLIST QUEUE
 * Edge-to-edge backdrop filling cleanly above the fold at 1440x900 with:
 * - Time-of-day greeting pill on top-left
 * - Title, IMDb rating, metadata & borderless icon-only controls on right
 * - Stationary, sharp, unclipped Watchlist Queue directly below with
 *   "01 · YOUR WATCHLIST" anchored to the left beside the poster row
 *   (zero 3D shifting, zero blur, zero dark halo glow).
 */
export function PrivateScreeningHero({
  movies,
  activeIndex,
  isWatchlistQueue,
  userName,
  onSelectIndex,
  isInWatchlist,
  isWatched,
  isFavorite,
  onToggleWatchlist,
  onToggleWatched,
  onToggleFavorite,
  onOpenDetail,
}: PrivateScreeningHeroProps) {
  const [isPlayingTrailer, setIsPlayingTrailer] = React.useState(false);
  const [isMuted, setIsMuted] = React.useState(true);
  const [trailerKey, setTrailerKey] = React.useState<string | null>(null);
  const [isLightboxOpen, setIsLightboxOpen] = React.useState(false);
  const [greeting, setGreeting] = React.useState("Welcome back");
  const trailerIframeRef = React.useRef<HTMLIFrameElement | null>(null);
  const stripRef = React.useRef<HTMLDivElement | null>(null);

  React.useEffect(() => {
    setGreeting(getGreeting());
  }, []);

  const hero = movies[activeIndex] || movies[0] || null;
  const heroKey = hero ? getCompositeKey(hero) : "";

  // Reset trailer on slide change
  React.useEffect(() => {
    setIsPlayingTrailer(false);
    setTrailerKey(null);
  }, [heroKey]);

  // Fetch official YouTube trailer lazily via server proxy
  const fetchTrailerKey = React.useCallback(async (m: Movie): Promise<string | null> => {
    try {
      const id = Number(m.tmdb_id || m.id);
      if (!id) return null;
      const action = isTvSeries(m) ? "tv_details" : "details";
      const res = await fetch("/api/tmdb", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, id }),
      });
      if (!res.ok) return null;
      const data = await res.json();
      if (typeof data?.trailer_key === "string" && data.trailer_key) return data.trailer_key;
      const vids = Array.isArray(data?.videos) ? data.videos : [];
      const yt = vids.find(
        (v: any) =>
          v?.site === "YouTube" &&
          v?.key &&
          (v?.type === "Trailer" || v?.type === "Teaser")
      );
      return yt?.key || null;
    } catch {
      return null;
    }
  }, []);

  const handlePlayInline = async () => {
    if (!hero) return;
    if (isPlayingTrailer) {
      setIsPlayingTrailer(false);
      return;
    }
    const key = trailerKey || (await fetchTrailerKey(hero));
    if (key) {
      setTrailerKey(key);
      setIsPlayingTrailer(true);
    } else {
      onOpenDetail(hero);
    }
  };

  const handleOpenLightbox = async () => {
    if (!hero) return;
    const key = trailerKey || (await fetchTrailerKey(hero));
    if (key) {
      setTrailerKey(key);
      setIsPlayingTrailer(false);
      setIsLightboxOpen(true);
    } else {
      onOpenDetail(hero);
    }
  };

  const handleToggleMute = () => {
    const next = !isMuted;
    setIsMuted(next);
    trailerIframeRef.current?.contentWindow?.postMessage(
      JSON.stringify({ event: "command", func: next ? "mute" : "unMute", args: [] }),
      "*"
    );
  };

  const handleSelectAndProject = (idx: number) => {
    onSelectIndex(idx);
    if (typeof window !== "undefined" && window.scrollY > 40) {
      document.getElementById("hero-stage")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  React.useEffect(() => {
    if (!isLightboxOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsLightboxOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isLightboxOpen]);

  // Keyboard arrow navigation across the queue
  React.useEffect(() => {
    if (movies.length < 2) return;
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName || "";
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.key === "ArrowRight") onSelectIndex((activeIndex + 1) % movies.length);
      else if (e.key === "ArrowLeft") onSelectIndex((activeIndex - 1 + movies.length) % movies.length);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [movies.length, activeIndex, onSelectIndex]);

  if (!hero) {
    return (
      <section id="hero-stage" className="relative w-full min-h-[70svh] bg-background">
        <div className="h-[58svh] w-full bg-card/60 animate-pulse" />
      </section>
    );
  }

  const backdropSrc =
    getImgUrl(hero.backdrop_path || hero.poster_path, "original") ||
    getImgUrl(hero.backdrop_path || hero.poster_path, "w1280");
  const year = formatYear(hero.release_date || hero.first_air_date) || "TBA";
  const langLabel = hero.original_language
    ? getMovieLanguageLabel(hero.original_language) || hero.original_language.toUpperCase()
    : "World";
  const genres = getMovieGenreLabels(hero, 3).join(" / ");
  const ytEmbed =
    trailerKey && isPlayingTrailer
      ? `https://www.youtube-nocookie.com/embed/${trailerKey}?autoplay=1&mute=${isMuted ? 1 : 0}&controls=0&modestbranding=1&playsinline=1&rel=0&enablejsapi=1`
      : null;

  return (
    <section
      id="hero-stage"
      aria-label="Private Screening Stage"
      className="relative w-full flex flex-col overflow-x-clip bg-[#10120F]"
    >
      {/* FULL-BLEED EDGE-TO-EDGE BACKDROP STAGE (sized cleanly so Queue sits fully above fold at 1440x900) */}
      <div className="relative w-full min-h-[430px] sm:min-h-[470px] lg:h-[60vh] lg:min-h-[460px] lg:max-h-[560px] flex flex-col justify-between overflow-hidden">
        <div key={heroKey} className="absolute inset-0 w-full h-full animate-in fade-in duration-300">
          {ytEmbed ? (
            <iframe
              ref={trailerIframeRef}
              src={ytEmbed}
              title={`${hero.title} trailer`}
              allow="autoplay; encrypted-media; picture-in-picture"
              className="w-full h-full border-0 scale-[1.04]"
            />
          ) : backdropSrc ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={backdropSrc}
              alt={hero.title}
              className="w-full h-full object-cover object-[center_18%]"
            />
          ) : (
            <div className="w-full h-full bg-card" />
          )}
        </div>

        {/* Seamless dark vignette: artwork bright on LEFT, crisp text legibility on RIGHT & clean bottom blend */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "linear-gradient(180deg, rgba(16,18,15,0.68) 0%, rgba(16,18,15,0.10) 28%, rgba(16,18,15,0.32) 70%, #10120F 100%)",
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "linear-gradient(270deg, rgba(16,18,15,0.92) 0%, rgba(16,18,15,0.58) 36%, rgba(16,18,15,0.08) 68%, rgba(16,18,15,0.18) 100%)",
          }}
        />

        {/* Time-of-Day Greeting + Name comfortably below the sticky navbar */}
        <div className="relative z-10 w-full max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 pt-20 sm:pt-24">
          <p className="inline-flex items-center gap-2 rounded-full bg-[#10120F]/55 backdrop-blur-md px-3.5 py-1.5 font-sans text-xs font-medium text-[#F2F0E8]/90">
            <span className="h-1.5 w-1.5 rounded-full bg-brand shrink-0" />
            <span>
              {greeting}
              {userName ? (
                <>
                  , <strong className="font-semibold text-[#F2F0E8]">{userName}</strong>
                </>
              ) : null}
            </span>
          </p>
        </div>

        {/* Editorial Title + Details + Borderless Icon-Only Controls on the RIGHT Side */}
        <div className="relative z-10 w-full max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 pt-8 pb-6 sm:pb-7 flex justify-end">
          <div
            key={`meta-${heroKey}`}
            className="max-w-xl text-right flex flex-col items-end space-y-2.5 animate-in fade-in duration-300"
          >
            <div className="font-sans text-[11px] font-semibold uppercase tracking-[0.18em] text-[#F2F0E8]/80 flex flex-wrap justify-end items-center gap-x-2 gap-y-1 tabular-nums">
              <span className="text-brand">
                {isWatchlistQueue ? "Watchlist Feature" : "New & Updated"}
              </span>
              <span className="opacity-45">&middot;</span>
              <span>{isTvSeries(hero) ? "TV Series" : "Film"}</span>
              <span className="opacity-45">&middot;</span>
              <span>{year}</span>
            </div>

            <h1 className="font-heading text-4xl sm:text-5xl lg:text-[54px] font-extrabold text-[#F2F0E8] leading-[1.03] tracking-[-0.03em] drop-shadow-[0_6px_28px_rgba(0,0,0,0.85)]">
              {hero.title}
            </h1>

            <div className="flex flex-wrap justify-end items-center gap-x-3 gap-y-1.5">
              <span className="font-sans text-xs sm:text-[13px] text-[#F2F0E8]/80 tabular-nums drop-shadow-[0_2px_8px_rgba(0,0,0,0.8)]">
                {[hero.director, langLabel, genres].filter(Boolean).join(" · ")}
              </span>
              <RatingDisplay sourceData={hero} variant="inline" showUnavailable={false} />
            </div>

            {hero.overview && (
              <p className="text-xs sm:text-sm text-[#F2F0E8]/85 leading-relaxed line-clamp-2 max-w-lg drop-shadow-[0_2px_10px_rgba(0,0,0,0.85)]">
                {hero.overview}
              </p>
            )}

            {/* Pure Borderless Icon-Only Action Row (right-aligned) */}
            <div className="pt-1.5 flex items-center justify-end gap-2 sm:gap-2.5">
              <button
                type="button"
                onClick={() => onOpenDetail(hero)}
                title="View Details"
                aria-label={`Open full details for ${hero.title}`}
                className="inline-flex h-9 w-9 items-center justify-center rounded-full text-white/90 hover:text-brand hover:bg-white/10 transition-all drop-shadow-[0_2px_10px_rgba(0,0,0,0.9)] cursor-pointer"
              >
                <ArrowUpRight className="w-5 h-5" />
              </button>

              <button
                type="button"
                onClick={() => onToggleFavorite(hero)}
                title={isFavorite ? "Remove from Favorites" : "Add to Favorites"}
                aria-label={isFavorite ? `Remove ${hero.title} from Favorites` : `Add ${hero.title} to Favorites`}
                aria-pressed={isFavorite}
                className={cn(
                  "inline-flex h-9 w-9 items-center justify-center rounded-full hover:bg-white/10 transition-all drop-shadow-[0_2px_10px_rgba(0,0,0,0.9)] cursor-pointer",
                  isFavorite ? "text-rose-400" : "text-white/90 hover:text-rose-300"
                )}
              >
                <Heart className={cn("w-5 h-5", isFavorite && "fill-current")} />
              </button>

              <button
                type="button"
                onClick={() => onToggleWatched(hero)}
                title={isWatched ? "Marked as Watched" : "Mark as Watched"}
                aria-label={isWatched ? `Unmark ${hero.title} as watched` : `Mark ${hero.title} as watched`}
                aria-pressed={isWatched}
                className={cn(
                  "inline-flex h-9 w-9 items-center justify-center rounded-full hover:bg-white/10 transition-all drop-shadow-[0_2px_10px_rgba(0,0,0,0.9)] cursor-pointer",
                  isWatched ? "text-amber-300" : "text-white/90 hover:text-white"
                )}
              >
                {isWatched ? (
                  <CheckCircle2 className="w-5 h-5" />
                ) : (
                  <Eye className="w-5 h-5" />
                )}
              </button>

              <button
                type="button"
                onClick={() => onToggleWatchlist(hero)}
                title={isInWatchlist ? "Remove from Watchlist" : "Add to Watchlist"}
                aria-label={isInWatchlist ? `Remove ${hero.title} from Watchlist` : `Add ${hero.title} to Watchlist`}
                aria-pressed={isInWatchlist}
                className={cn(
                  "inline-flex h-9 w-9 items-center justify-center rounded-full hover:bg-white/10 transition-all drop-shadow-[0_2px_10px_rgba(0,0,0,0.9)] cursor-pointer",
                  isInWatchlist ? "text-brand" : "text-white/90 hover:text-white"
                )}
              >
                {isInWatchlist ? (
                  <BookmarkCheck className="w-5 h-5" />
                ) : (
                  <BookmarkPlus className="w-5 h-5" />
                )}
              </button>

              <button
                type="button"
                onClick={() => void handleOpenLightbox()}
                title="Fullscreen Trailer"
                aria-label={`Open fullscreen trailer for ${hero.title}`}
                className="inline-flex h-9 w-9 items-center justify-center rounded-full text-white/85 hover:text-white hover:bg-white/10 transition-all drop-shadow-[0_2px_10px_rgba(0,0,0,0.9)] cursor-pointer"
              >
                <Maximize2 className="w-[18px] h-[18px]" />
              </button>

              {isPlayingTrailer && (
                <button
                  type="button"
                  onClick={handleToggleMute}
                  title={isMuted ? "Unmute Trailer" : "Mute Trailer"}
                  aria-label={isMuted ? "Unmute trailer" : "Mute trailer"}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full text-white/90 hover:text-brand transition-colors drop-shadow-[0_2px_10px_rgba(0,0,0,0.9)] cursor-pointer"
                >
                  {isMuted ? <VolumeX className="w-[18px] h-[18px]" /> : <Volume2 className="w-[18px] h-[18px]" />}
                </button>
              )}

              <button
                type="button"
                onClick={() => void handlePlayInline()}
                title={isPlayingTrailer ? "Pause Trailer" : "Play Trailer"}
                aria-label={isPlayingTrailer ? `Pause trailer for ${hero.title}` : `Play trailer for ${hero.title}`}
                className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-white text-[#10120F] hover:scale-105 transition-transform shadow-[0_8px_22px_rgba(0,0,0,0.5)] cursor-pointer"
              >
                {isPlayingTrailer ? (
                  <Pause className="w-4 h-4 fill-current" />
                ) : (
                  <Play className="w-4 h-4 fill-current translate-x-[1px]" />
                )}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* STATIONARY WATCHLIST QUEUE — "01 · YOUR WATCHLIST" ON LEFT, CRISP POSTERS BESIDE IT */}
      <div
        id="watchlist-prism"
        className="relative z-10 w-full max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-8"
      >
        <div className="flex flex-col md:flex-row md:items-center gap-5 md:gap-10">
          {/* Left Rail Label + Count + Prev/Next Controls */}
          <div className="md:w-48 shrink-0 space-y-2">
            <p className="font-sans text-[11px] font-semibold uppercase tracking-[0.18em] text-foreground tabular-nums">
              <span className="text-brand">01</span> &middot;{" "}
              {isWatchlistQueue ? "Your Watchlist" : "Up Next"}
            </p>
            <h2 className="font-heading text-lg sm:text-xl font-bold tracking-tight text-foreground leading-snug">
              {isWatchlistQueue ? "Queued Titles" : "New & Updated"}
            </h2>
            <p className="font-sans text-xs text-muted-foreground tabular-nums">
              {movies.length} title{movies.length === 1 ? "" : "s"}{" "}
              {isWatchlistQueue ? "in queue" : "live"}
            </p>

            {movies.length > 1 && (
              <div className="pt-1 flex items-center gap-2">
                <button
                  type="button"
                  aria-label="Previous title"
                  onClick={() =>
                    handleSelectAndProject((activeIndex - 1 + movies.length) % movies.length)
                  }
                  className="h-8 w-8 rounded-full bg-card hover:bg-interactive inline-flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  aria-label="Next title"
                  onClick={() => handleSelectAndProject((activeIndex + 1) % movies.length)}
                  className="h-8 w-8 rounded-full bg-card hover:bg-interactive inline-flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
                <span className="ml-1 font-mono text-[11px] text-muted-foreground tabular-nums">
                  {String(activeIndex + 1).padStart(2, "0")}/{String(movies.length).padStart(2, "0")}
                </span>
              </div>
            )}
          </div>

          {/* Right Stationary Poster Strip — Crisp, Bright, Zero Movement/Blur/Halo */}
          <div
            ref={stripRef}
            className="flex-1 min-w-0 flex items-start gap-4 overflow-x-auto no-scrollbar py-1 snap-x snap-mandatory"
          >
            {movies.map((item, i) => {
              const k = getCompositeKey(item);
              const isActive = i === activeIndex;
              const pSrc = getImgUrl(item.poster_path || item.backdrop_path, "w342");
              const itemYear = formatYear(item.release_date || item.first_air_date) || "TBA";

              return (
                <article
                  key={k}
                  role="button"
                  tabIndex={0}
                  title={isActive ? `Open details for ${item.title}` : `Show ${item.title} in Hero`}
                  onClick={() => (isActive ? onOpenDetail(item) : handleSelectAndProject(i))}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      if (isActive) onOpenDetail(item);
                      else handleSelectAndProject(i);
                    }
                  }}
                  className="group snap-start shrink-0 w-[118px] sm:w-[132px] cursor-pointer focus:outline-none"
                >
                  <div className="relative aspect-[2/3] w-full overflow-hidden rounded-[12px] bg-elevated">
                    {pSrc && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={pSrc}
                        alt={item.title}
                        loading={i < 6 ? "eager" : "lazy"}
                        className="h-full w-full object-cover"
                      />
                    )}
                    {isActive && (
                      <span
                        aria-hidden="true"
                        className="absolute top-2 right-2 h-2 w-2 rounded-full bg-brand shadow-[0_0_6px_rgba(0,200,120,0.8)]"
                      />
                    )}
                  </div>

                  {/* Crisp Active Underline Indicator (borderless, no halo) */}
                  <div className="mt-2 px-0.5 space-y-0.5">
                    <h3
                      className={cn(
                        "font-heading text-xs font-semibold truncate transition-colors",
                        isActive
                          ? "text-foreground"
                          : "text-muted-foreground group-hover:text-foreground"
                      )}
                    >
                      {item.title}
                    </h3>
                    <p className="font-sans text-[10.5px] text-muted-foreground tabular-nums">
                      {itemYear}
                      {isTvSeries(item) ? " · TV" : ""}
                    </p>
                    <div
                      aria-hidden="true"
                      className={cn(
                        "h-[2px] rounded-full transition-opacity duration-200 mt-1",
                        isActive ? "w-8 bg-brand opacity-100" : "w-0 opacity-0"
                      )}
                    />
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </div>

      {/* Full-Screen Trailer Lightbox */}
      {isLightboxOpen && trailerKey && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${hero.title} trailer`}
          className="fixed inset-0 z-[60] flex items-center justify-center p-4 sm:p-8 bg-black/90 backdrop-blur-lg"
          onClick={() => setIsLightboxOpen(false)}
        >
          <div className="relative z-10 w-full max-w-5xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-3">
              <div>
                <p className="font-sans text-[11px] font-semibold uppercase tracking-[0.14em] text-brand">
                  Full Projection
                </p>
                <p className="font-heading text-2xl sm:text-3xl font-bold tracking-tight text-white">
                  {hero.title}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsLightboxOpen(false)}
                className="inline-flex items-center gap-1.5 h-9 rounded-full bg-white/10 hover:bg-white/20 px-4 font-sans text-xs font-semibold text-white cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                <span>Close · Esc</span>
              </button>
            </div>
            <div className="aspect-video w-full overflow-hidden rounded-[18px] bg-black shadow-[0_30px_76px_rgba(0,0,0,0.95)]">
              <iframe
                src={`https://www.youtube-nocookie.com/embed/${trailerKey}?autoplay=1&rel=0`}
                title={`${hero.title} trailer`}
                allow="autoplay; encrypted-media; picture-in-picture"
                allowFullScreen
                className="h-full w-full border-0"
              />
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
