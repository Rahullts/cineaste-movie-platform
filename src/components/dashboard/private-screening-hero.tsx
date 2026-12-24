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

const MOOD_ACCENTS = ["#d49a6a", "#5eead4", "#e07a5f", "#8ab4c8", "#a3b18a", "#c4b5fd"];

function getMoodColor(movie?: Movie | null): string {
  const id = Number(movie?.tmdb_id || movie?.id || 0);
  return MOOD_ACCENTS[Math.abs(id) % MOOD_ACCENTS.length];
}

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
 * BAND 01 — FULL-BLEED CINEMA HERO + INTEGRATED WATCHLIST QUEUE (100svh)
 * Edge-to-edge backdrop filling from top of viewport down through the
 * centered Watchlist Queue. Details & borderless icon-only controls sit on
 * the right so artwork shines unobstructed on the left.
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
  const [prismMode, setPrismMode] = React.useState<"prism" | "strip">("prism");
  const [isPlayingTrailer, setIsPlayingTrailer] = React.useState(false);
  const [isMuted, setIsMuted] = React.useState(true);
  const [trailerKey, setTrailerKey] = React.useState<string | null>(null);
  const [isLightboxOpen, setIsLightboxOpen] = React.useState(false);
  const [winWidth, setWinWidth] = React.useState(1280);
  const [greeting, setGreeting] = React.useState("Welcome back");
  const trailerIframeRef = React.useRef<HTMLIFrameElement | null>(null);

  React.useEffect(() => {
    setGreeting(getGreeting());
  }, []);

  React.useEffect(() => {
    const sync = () => setWinWidth(window.innerWidth);
    sync();
    window.addEventListener("resize", sync);
    return () => window.removeEventListener("resize", sync);
  }, []);

  const hero = movies[activeIndex] || movies[0] || null;
  const heroKey = hero ? getCompositeKey(hero) : "";
  const mood = getMoodColor(hero);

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

  // Keyboard arrow navigation across the Watchlist Optical Prism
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
      <section id="hero-stage" className="relative w-full min-h-[75svh] bg-background">
        <div className="h-[60svh] w-full bg-card/60 animate-pulse" />
      </section>
    );
  }

  const backdropSrc = getImgUrl(hero.backdrop_path || hero.poster_path, "original") || getImgUrl(hero.backdrop_path || hero.poster_path, "w1280");
  const year = formatYear(hero.release_date || hero.first_air_date) || "TBA";
  const langLabel = hero.original_language
    ? getMovieLanguageLabel(hero.original_language) || hero.original_language.toUpperCase()
    : "World";
  const genres = getMovieGenreLabels(hero, 3).join(" / ");
  const ytEmbed =
    trailerKey && isPlayingTrailer
      ? `https://www.youtube-nocookie.com/embed/${trailerKey}?autoplay=1&mute=${isMuted ? 1 : 0}&controls=0&modestbranding=1&playsinline=1&rel=0&enablejsapi=1`
      : null;

  const visiblePrismItems = movies.slice(0, 12);
  // Balance very small queues (2 items) symmetrically around center so there is no lopsided empty half
  const smallQueueOffset =
    visiblePrismItems.length === 2 ? (activeIndex === 0 ? 0.42 : -0.42) : 0;

  return (
    <section
      id="hero-stage"
      aria-label="Private Screening Stage"
      className="relative w-full min-h-[100svh] flex flex-col justify-between overflow-x-clip bg-[#10120F]"
    >
      {/* FULL-BLEED EDGE-TO-EDGE BACKDROP STAGE */}
      <div className="relative w-full flex-1 flex flex-col justify-between min-h-[540px] sm:min-h-[580px] lg:min-h-[62svh] overflow-hidden">
        <div key={heroKey} className="iris-wipe absolute inset-0 w-full h-full">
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
              className="w-full h-full object-cover object-[center_14%]"
            />
          ) : (
            <div className="w-full h-full bg-card" />
          )}
        </div>

        {/* Seamless dark vignette: artwork bright on LEFT, typography crisply backed on RIGHT */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "linear-gradient(180deg, rgba(16,18,15,0.72) 0%, rgba(16,18,15,0.14) 30%, rgba(16,18,15,0.40) 68%, #10120F 100%)",
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "linear-gradient(270deg, rgba(16,18,15,0.92) 0%, rgba(16,18,15,0.60) 36%, rgba(16,18,15,0.10) 68%, rgba(16,18,15,0.22) 100%)",
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-[14vh] left-[-8vw] w-[52vw] h-[52vh] rounded-full blur-[130px] opacity-[0.16] transition-colors duration-700"
          style={{ background: `radial-gradient(circle, ${mood} 0%, transparent 66%)` }}
        />

        {/* Time-of-Day Greeting + Name comfortably below the sticky navbar */}
        <div className="relative z-10 w-full max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 pt-20 sm:pt-24">
          <p className="inline-flex items-center gap-2 rounded-full bg-[#10120F]/55 backdrop-blur-md px-3.5 py-1.5 font-sans text-xs font-medium text-[#F2F0E8]/90 shadow-[0_8px_24px_-12px_rgba(0,0,0,0.8)]">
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
        <div className="relative z-10 w-full max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-6 sm:pb-8 flex justify-end">
          <div
            key={`meta-${heroKey}`}
            className="serif-rise max-w-xl text-right flex flex-col items-end space-y-2.5 sm:space-y-3"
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

            <h1 className="font-heading text-4xl sm:text-5xl lg:text-[58px] font-extrabold text-[#F2F0E8] leading-[1.03] tracking-[-0.03em] drop-shadow-[0_6px_28px_rgba(0,0,0,0.85)]">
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
            <div className="pt-2 flex items-center justify-end gap-2 sm:gap-2.5">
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
                className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-white text-[#10120F] hover:scale-105 transition-transform shadow-[0_10px_28px_rgba(0,0,0,0.65)] cursor-pointer"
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

      {/* INTEGRATED 01 · YOUR WATCHLIST QUEUE (Centered Header Straight Above Unclipped Poster Cards) */}
      <div
        id="watchlist-prism"
        className="relative z-10 w-full max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 pt-3 pb-6"
      >
        {/* Top Mode Toggle Row (Optical Prism | Contact Strip + Arrows on right) */}
        <div className="flex items-center justify-end gap-2 mb-2">
          <div className="inline-flex items-center rounded-full bg-card p-1">
            <button
              type="button"
              onClick={() => setPrismMode("prism")}
              className={cn(
                "rounded-full px-3 py-1 font-sans text-[11px] font-medium transition-colors cursor-pointer",
                prismMode === "prism"
                  ? "bg-primary text-primary-foreground font-semibold"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              Optical Prism
            </button>
            <button
              type="button"
              onClick={() => setPrismMode("strip")}
              className={cn(
                "rounded-full px-3 py-1 font-sans text-[11px] font-medium transition-colors cursor-pointer",
                prismMode === "strip"
                  ? "bg-primary text-primary-foreground font-semibold"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              Contact Strip
            </button>
          </div>
          <button
            type="button"
            aria-label="Previous title"
            onClick={() => handleSelectAndProject((activeIndex - 1 + movies.length) % movies.length)}
            className="h-7 w-7 rounded-full bg-card hover:bg-interactive inline-flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            aria-label="Next title"
            onClick={() => handleSelectAndProject((activeIndex + 1) % movies.length)}
            className="h-7 w-7 rounded-full bg-card hover:bg-interactive inline-flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Centered "01 · YOUR WATCHLIST" Directly Above the Movie Posters */}
        <div className="text-center mb-3">
          <p className="font-sans text-[11px] sm:text-xs font-semibold uppercase tracking-[0.2em] text-foreground tabular-nums">
            {isWatchlistQueue ? "01 · Your Watchlist" : "01 · New & Updated Releases"}
          </p>
          <p className="mt-0.5 font-sans text-[11px] font-medium text-brand tabular-nums">
            {movies.length} title{movies.length === 1 ? "" : "s"}{" "}
            {isWatchlistQueue ? "queued" : "live"}
          </p>
        </div>

        {prismMode === "prism" ? (
          <>
            <div className="prism-stage relative h-[248px] sm:h-[268px] w-full overflow-x-clip overflow-y-visible select-none">
              {visiblePrismItems.map((item, i) => {
                const k = getCompositeKey(item);
                const offset = i - activeIndex;
                const abs = Math.abs(offset);
                const isCenter = offset === 0;
                const step = winWidth < 640 ? 128 : visiblePrismItems.length <= 3 ? 178 : 162;
                const xShift = (offset - smallQueueOffset) * step;
                const zShift = -abs * 95;
                const rotY = Math.max(-28, Math.min(28, -offset * 11));
                const scale = isCenter ? 1.04 : Math.max(0.76, 0.94 - abs * 0.08);
                const opacity = abs > 4 ? 0 : isCenter ? 1 : Math.max(0.32, 0.88 - abs * 0.15);
                const blur = abs >= 3 ? (abs - 2) * 1.1 : 0;
                const pSrc = getImgUrl(item.poster_path || item.backdrop_path, "w342");
                const itemMood = getMoodColor(item);

                return (
                  <article
                    key={k}
                    role="button"
                    tabIndex={0}
                    title={isCenter ? `Open details for ${item.title}` : `Project ${item.title} in Hero`}
                    onClick={() => (isCenter ? onOpenDetail(item) : handleSelectAndProject(i))}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        if (isCenter) onOpenDetail(item);
                        else handleSelectAndProject(i);
                      }
                    }}
                    className="prism-card w-[112px] sm:w-[126px] cursor-pointer"
                    style={{
                      transform: `translate(-50%, -50%) translate3d(${xShift}px, ${abs * 4}px, ${zShift}px) rotateY(${rotY}deg) scale(${scale})`,
                      opacity,
                      zIndex: 20 - abs,
                      filter: `blur(${blur}px)`,
                    }}
                  >
                    <div
                      className="relative aspect-[2/3] w-full overflow-hidden rounded-[11px] bg-elevated"
                      style={{
                        boxShadow: isCenter
                          ? `0 20px 42px -8px rgba(0,0,0,0.92), 0 8px 26px -8px ${itemMood}88`
                          : "0 12px 28px -10px rgba(0,0,0,0.68)",
                      }}
                    >
                      {pSrc && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={pSrc}
                          alt={item.title}
                          loading={abs <= 2 ? "eager" : "lazy"}
                          className="h-full w-full object-cover"
                        />
                      )}
                      {isCenter && (
                        <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full beacon-dot bg-brand" />
                      )}
                    </div>
                    <p
                      className={cn(
                        "mt-2 text-center text-[11px] font-medium truncate",
                        isCenter ? "text-foreground" : "text-muted-foreground"
                      )}
                    >
                      {item.title}
                    </p>
                  </article>
                );
              })}
            </div>

            <div className="mt-1 flex items-center justify-center gap-2">
              {visiblePrismItems.map((item, i) => {
                const active = i === activeIndex;
                return (
                  <button
                    key={getCompositeKey(item)}
                    type="button"
                    aria-label={`Project ${item.title}`}
                    onClick={() => handleSelectAndProject(i)}
                    className="rounded-full transition-all duration-300 cursor-pointer"
                    style={{
                      width: active ? "20px" : "4px",
                      height: active ? "4px" : "8px",
                      background: active ? "var(--brand-accent)" : "rgba(150,159,174,0.3)",
                    }}
                  />
                );
              })}
            </div>
          </>
        ) : (
          <div
            className={cn(
              "no-scrollbar flex gap-4 overflow-x-auto pb-3 pt-2 snap-x snap-mandatory",
              movies.length <= 6 && "justify-center"
            )}
          >
            {movies.map((item, i) => {
              const active = i === activeIndex;
              const pSrc = getImgUrl(item.poster_path || item.backdrop_path, "w342");
              return (
                <article
                  key={getCompositeKey(item)}
                  role="button"
                  tabIndex={0}
                  onClick={() => handleSelectAndProject(i)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      handleSelectAndProject(i);
                    }
                  }}
                  className="snap-start shrink-0 w-[114px] sm:w-[130px] cursor-pointer"
                >
                  <div
                    className="relative aspect-[2/3] w-full overflow-hidden rounded-[11px] bg-elevated"
                    style={{
                      boxShadow: active
                        ? "0 18px 34px rgba(0,0,0,0.88), 0 0 22px -6px rgba(0,200,120,0.45)"
                        : "0 12px 26px -10px rgba(0,0,0,0.68)",
                    }}
                  >
                    {pSrc && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={pSrc} alt={item.title} className="h-full w-full object-cover" />
                    )}
                  </div>
                  <h3 className="mt-2 font-heading text-xs font-semibold text-foreground truncate text-center">
                    {item.title}
                  </h3>
                  <p className="font-sans text-[10px] text-muted-foreground tabular-nums text-center">
                    {formatYear(item.release_date || item.first_air_date) || "TBA"}
                    {isTvSeries(item) ? " · TV" : ""}
                  </p>
                </article>
              );
            })}
          </div>
        )}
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
