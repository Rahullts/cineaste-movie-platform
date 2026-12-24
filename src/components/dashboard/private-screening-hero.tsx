"use client";

import * as React from "react";
import {
  BookmarkCheck,
  BookmarkPlus,
  Check,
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
import { cn, formatYear } from "@/lib/utils";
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
 * BAND 01 — HERO PROJECTION STAGE + 3D WATCHLIST OPTICAL PRISM
 * Faithful to Cineaste "Your Private Screening" design with zero CSS borders,
 * real TMDB backdrops/trailers, verified IMDb & Letterboxd scores, and
 * interactive 3D Optical Prism / Contact Strip switcher.
 */
export function PrivateScreeningHero({
  movies,
  activeIndex,
  isWatchlistQueue,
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
  const [gateActive, setGateActive] = React.useState(false);
  const [isPlayingTrailer, setIsPlayingTrailer] = React.useState(false);
  const [isMuted, setIsMuted] = React.useState(true);
  const [trailerKey, setTrailerKey] = React.useState<string | null>(null);
  const [isLightboxOpen, setIsLightboxOpen] = React.useState(false);
  const [plateTilt, setPlateTilt] = React.useState({ rx: 0, ry: 0 });
  const [winWidth, setWinWidth] = React.useState(1280);
  const trailerIframeRef = React.useRef<HTMLIFrameElement | null>(null);

  React.useEffect(() => {
    const sync = () => setWinWidth(window.innerWidth);
    sync();
    window.addEventListener("resize", sync);
    return () => window.removeEventListener("resize", sync);
  }, []);

  const hero = movies[activeIndex] || movies[0] || null;
  const heroKey = hero ? getCompositeKey(hero) : "";
  const mood = getMoodColor(hero);

  // Trigger optical gate flash & reset trailer on slide change
  React.useEffect(() => {
    setIsPlayingTrailer(false);
    setTrailerKey(null);
    if (!hero) return;
    setGateActive(true);
    const t = window.setTimeout(() => setGateActive(false), 750);
    return () => window.clearTimeout(t);
  }, [heroKey]);

  // Fetch official YouTube trailer lazily via server proxy when user clicks Play / Full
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

  const handlePlayExcerpt = async () => {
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

  React.useEffect(() => {
    if (!isLightboxOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsLightboxOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isLightboxOpen]);

  // Keyboard arrow navigation across the 3D Prism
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
      <section
        id="hero-stage"
        className="w-full pt-24 pb-12 px-4 sm:px-6 lg:px-8 max-w-[1380px] mx-auto"
      >
        <div className="aspect-[16/7] max-h-[380px] rounded-2xl bg-card animate-pulse" />
      </section>
    );
  }

  const backdropSrc = getImgUrl(hero.backdrop_path || hero.poster_path, "w1280");
  const posterSrc = getImgUrl(hero.poster_path || hero.backdrop_path, "w500");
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
      className="relative w-full pt-20 sm:pt-24 overflow-hidden"
    >
      {/* Dynamic Ambient Room Glow matching the focused film's mood */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden -z-10">
        <div
          className="absolute -top-[18vh] -right-[6vw] w-[70vw] h-[72vh] rounded-full blur-[110px] opacity-[0.22] transition-colors duration-700"
          style={{ background: `radial-gradient(circle, ${mood} 0%, transparent 66%)` }}
        />
        <div
          className="absolute top-[10vh] -left-[12vw] w-[50vw] h-[52vh] rounded-full blur-[120px] opacity-25"
          style={{ background: "radial-gradient(circle, rgba(52,211,153,0.16) 0%, transparent 70%)" }}
        />
      </div>

      {/* Hero Projection Stage */}
      <div className="mx-auto max-w-[1380px] px-4 sm:px-6 lg:px-8 pt-2 pb-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 lg:gap-10 items-center">
          {/* LEFT (7 cols): Widescreen 16:9 Optical Light Gate + Tilted 2:3 Collector Plate */}
          <div
            className={cn("lg:col-span-7 relative", gateActive && "gate-active")}
            onMouseMove={(e) => {
              const r = e.currentTarget.getBoundingClientRect();
              setPlateTilt({
                ry: ((e.clientX - r.left) / r.width - 0.5) * 10,
                rx: ((e.clientY - r.top) / r.height - 0.5) * -8,
              });
            }}
            onMouseLeave={() => setPlateTilt({ rx: 0, ry: 0 })}
          >
            <svg className="gate-tick -top-1.5 -left-1.5" viewBox="0 0 14 14">
              <path d="M1 12V1h11" fill="none" stroke="var(--brand-accent)" strokeWidth="1.6" />
            </svg>
            <svg className="gate-tick -top-1.5 -right-1.5" viewBox="0 0 14 14">
              <path d="M2 1h11v11" fill="none" stroke="var(--brand-accent)" strokeWidth="1.6" />
            </svg>
            <svg className="gate-tick -bottom-1.5 -left-1.5" viewBox="0 0 14 14">
              <path d="M1 2v11h11" fill="none" stroke="var(--brand-accent)" strokeWidth="1.6" />
            </svg>
            <svg className="gate-tick -bottom-1.5 -right-1.5" viewBox="0 0 14 14">
              <path d="M13 2v11H2" fill="none" stroke="var(--brand-accent)" strokeWidth="1.6" />
            </svg>

            <div
              key={heroKey}
              className="iris-wipe relative aspect-[16/9] max-h-[420px] w-full overflow-hidden rounded-2xl bg-card shadow-[0_28px_72px_-20px_rgba(0,0,0,0.88)]"
            >
              {ytEmbed ? (
                <iframe
                  ref={trailerIframeRef}
                  src={ytEmbed}
                  title={`${hero.title} trailer`}
                  allow="autoplay; encrypted-media; picture-in-picture"
                  className="h-full w-full border-0"
                />
              ) : backdropSrc ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={backdropSrc}
                  alt={hero.title}
                  className="h-full w-full object-cover object-[center_24%]"
                />
              ) : null}

              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/20" />

              {/* Floating Excerpt Controls */}
              <div className="absolute bottom-3.5 right-3.5 z-20 flex items-center gap-2.5 rounded-full bg-[#10120F]/85 backdrop-blur-md px-3.5 py-1.5 text-[#F2F0E8]">
                <button
                  type="button"
                  onClick={() => void handlePlayExcerpt()}
                  className="inline-flex items-center gap-1.5 font-sans text-[11px] font-semibold tracking-wide hover:text-brand transition-colors cursor-pointer"
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-brand" />
                  {isPlayingTrailer ? (
                    <>
                      <Pause className="w-3 h-3" />
                      <span>Pause</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-3 h-3 fill-current" />
                      <span>Play Trailer</span>
                    </>
                  )}
                </button>
                {isPlayingTrailer && (
                  <button
                    type="button"
                    onClick={handleToggleMute}
                    aria-label={isMuted ? "Unmute trailer" : "Mute trailer"}
                    className="inline-flex items-center gap-1 text-white/80 hover:text-white cursor-pointer"
                  >
                    {isMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void handleOpenLightbox()}
                  className="inline-flex items-center gap-1 font-sans text-[11px] font-semibold text-white/85 hover:text-brand transition-colors cursor-pointer"
                >
                  <Maximize2 className="w-3 h-3" />
                  <span>Full</span>
                </button>
              </div>
            </div>

            {/* Tilted 2:3 Collector Poster Plate */}
            {posterSrc && (
              <button
                type="button"
                onClick={() => onOpenDetail(hero)}
                aria-label={`Open details for ${hero.title}`}
                className="hidden sm:block absolute -bottom-5 left-3.5 z-20 w-[94px] lg:w-[106px] aspect-[2/3] overflow-hidden rounded-xl bg-elevated shadow-[0_24px_52px_rgba(0,0,0,0.92)] cursor-pointer transition-transform duration-300"
                style={{
                  transform: `perspective(600px) rotate(-2deg) rotateX(${plateTilt.rx.toFixed(1)}deg) rotateY(${plateTilt.ry.toFixed(1)}deg)`,
                }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={posterSrc} alt={hero.title} className="h-full w-full object-cover" />
              </button>
            )}
          </div>

          {/* RIGHT (5 cols): Unified Sora/Inter Editorial Metadata & Action Dock */}
          <div key={`meta-${heroKey}`} className="lg:col-span-5 serif-rise space-y-3.5">
            <div className="font-sans text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground flex flex-wrap items-center gap-x-2 gap-y-1 tabular-nums">
              <span className="text-brand">
                {isWatchlistQueue ? "Watchlist Feature" : "Fresh & Updated"}
              </span>
              <span className="opacity-45">·</span>
              <span>{isTvSeries(hero) ? "TV Series" : "Film"}</span>
              <span className="opacity-45">·</span>
              <span>{year}</span>
            </div>

            <h1 className="font-heading text-3xl sm:text-4xl lg:text-[42px] font-extrabold text-foreground leading-[1.08] tracking-[-0.025em]">
              {hero.title}
            </h1>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
              <RatingDisplay sourceData={hero} variant="inline" showUnavailable={false} />
              <span className="font-sans text-xs text-muted-foreground tabular-nums">
                {[hero.director, langLabel, genres].filter(Boolean).join(" · ")}
              </span>
            </div>

            {hero.overview && (
              <p className="text-sm text-text-secondary leading-relaxed line-clamp-3 max-w-lg">
                {hero.overview}
              </p>
            )}

            {/* Borderless Action Dock */}
            <div className="pt-2 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void handleOpenLightbox()}
                className="inline-flex h-10 items-center gap-2 rounded-full bg-primary text-primary-foreground px-5 text-xs font-semibold hover:opacity-90 transition-opacity cursor-pointer"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>Play Trailer</span>
              </button>

              <button
                type="button"
                onClick={() => onToggleWatchlist(hero)}
                className={cn(
                  "inline-flex h-10 items-center gap-1.5 rounded-full px-4 text-xs font-semibold transition-colors cursor-pointer",
                  isInWatchlist
                    ? "bg-brand/15 text-brand"
                    : "bg-card hover:bg-interactive text-foreground"
                )}
              >
                {isInWatchlist ? (
                  <>
                    <BookmarkCheck className="w-4 h-4" />
                    <span>Queued</span>
                  </>
                ) : (
                  <>
                    <BookmarkPlus className="w-4 h-4" />
                    <span>Watchlist</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => onToggleWatched(hero)}
                className={cn(
                  "inline-flex h-10 items-center gap-1.5 rounded-full px-4 text-xs font-semibold transition-colors cursor-pointer",
                  isWatched
                    ? "bg-amber-400/15 text-amber-300"
                    : "bg-card hover:bg-interactive text-foreground"
                )}
              >
                {isWatched ? (
                  <>
                    <Check className="w-4 h-4" />
                    <span>Watched</span>
                  </>
                ) : (
                  <>
                    <Eye className="w-4 h-4" />
                    <span>Mark Watched</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => onToggleFavorite(hero)}
                aria-label={isFavorite ? "Remove from Favorites" : "Add to Favorites"}
                aria-pressed={isFavorite}
                className={cn(
                  "inline-flex h-10 w-10 items-center justify-center rounded-full transition-colors cursor-pointer",
                  isFavorite
                    ? "bg-rose-500/15 text-rose-400"
                    : "bg-card hover:bg-interactive text-foreground/85 hover:text-foreground"
                )}
              >
                <Heart className={cn("w-4 h-4", isFavorite && "fill-current")} />
              </button>

              <button
                type="button"
                onClick={() => onOpenDetail(hero)}
                className="inline-flex h-10 items-center rounded-full bg-card hover:bg-interactive px-4 text-xs font-semibold text-foreground transition-colors cursor-pointer"
              >
                Details
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* 3D WATCHLIST OPTICAL PRISM / CONTACT STRIP */}
      <div id="watchlist-prism" className="mx-auto max-w-[1380px] px-4 sm:px-6 lg:px-8 pt-7 mt-5 cineaste-divider">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          <div className="flex items-center gap-3">
            <p className="font-sans text-[11px] font-semibold uppercase tracking-[0.14em] text-foreground tabular-nums">
              {isWatchlistQueue ? "01 · Your Watchlist" : "01 · New & Updated Releases"}
            </p>
            <span className="font-sans text-xs font-medium text-brand tabular-nums">
              {movies.length} title{movies.length === 1 ? "" : "s"}{" "}
              {isWatchlistQueue ? "queued" : "live"}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <div className="inline-flex items-center rounded-full bg-card p-1">
              <button
                type="button"
                onClick={() => setPrismMode("prism")}
                className={cn(
                  "rounded-full px-3.5 py-1 font-sans text-xs font-medium transition-colors cursor-pointer",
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
                  "rounded-full px-3.5 py-1 font-sans text-xs font-medium transition-colors cursor-pointer",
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
              onClick={() => onSelectIndex((activeIndex - 1 + movies.length) % movies.length)}
              className="h-8 w-8 rounded-full bg-card hover:bg-interactive inline-flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              aria-label="Next title"
              onClick={() => onSelectIndex((activeIndex + 1) % movies.length)}
              className="h-8 w-8 rounded-full bg-card hover:bg-interactive inline-flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {prismMode === "prism" ? (
          <>
            <div className="prism-stage relative h-[228px] sm:h-[250px] w-full overflow-hidden select-none">
              {movies.slice(0, 10).map((item, i) => {
                const k = getCompositeKey(item);
                const offset = i - activeIndex;
                const abs = Math.abs(offset);
                const isCenter = offset === 0;
                const step = winWidth < 640 ? 116 : 164;
                const xShift = offset * step;
                const zShift = -abs * 105;
                const rotY = Math.max(-30, Math.min(30, -offset * 11));
                const scale = isCenter ? 1.05 : Math.max(0.7, 0.93 - abs * 0.08);
                const opacity = abs > 4 ? 0 : isCenter ? 1 : Math.max(0.28, 0.86 - abs * 0.16);
                const blur = abs >= 3 ? (abs - 2) * 1.1 : 0;
                const pSrc = getImgUrl(item.poster_path || item.backdrop_path, "w342");
                const itemMood = getMoodColor(item);

                return (
                  <article
                    key={k}
                    role="button"
                    tabIndex={0}
                    onClick={() => (isCenter ? onOpenDetail(item) : onSelectIndex(i))}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        if (isCenter) onOpenDetail(item);
                        else onSelectIndex(i);
                      }
                    }}
                    className="prism-card w-[114px] sm:w-[134px] cursor-pointer"
                    style={{
                      transform: `translate(-50%, -50%) translate3d(${xShift}px, ${abs * 5}px, ${zShift}px) rotateY(${rotY}deg) scale(${scale})`,
                      opacity,
                      zIndex: 20 - abs,
                      filter: `blur(${blur}px)`,
                    }}
                  >
                    <div
                      className="relative aspect-[2/3] w-full overflow-hidden rounded-[10px] bg-elevated"
                      style={{
                        boxShadow: isCenter
                          ? `0 22px 46px -8px rgba(0,0,0,0.92), 0 10px 28px -8px ${itemMood}88`
                          : "0 12px 30px -10px rgba(0,0,0,0.68)",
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
                        <span className="absolute top-2 right-2 h-2 w-2 rounded-full beacon-dot bg-brand" />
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
              {movies.slice(0, 10).map((item, i) => {
                const active = i === activeIndex;
                return (
                  <button
                    key={getCompositeKey(item)}
                    type="button"
                    aria-label={`Project ${item.title}`}
                    onClick={() => onSelectIndex(i)}
                    className="rounded-full transition-all duration-300 cursor-pointer"
                    style={{
                      width: active ? "22px" : "3px",
                      height: active ? "4px" : "10px",
                      background: active ? "var(--brand-accent)" : "rgba(150,159,174,0.3)",
                    }}
                  />
                );
              })}
            </div>
          </>
        ) : (
          <div className="no-scrollbar flex gap-4 overflow-x-auto pb-3 pt-2 snap-x snap-mandatory">
            {movies.map((item, i) => {
              const active = i === activeIndex;
              const pSrc = getImgUrl(item.poster_path || item.backdrop_path, "w342");
              return (
                <article
                  key={getCompositeKey(item)}
                  role="button"
                  tabIndex={0}
                  onClick={() => onSelectIndex(i)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      onSelectIndex(i);
                    }
                  }}
                  className="snap-start shrink-0 w-[124px] sm:w-[144px] cursor-pointer"
                >
                  <div
                    className="relative aspect-[2/3] w-full overflow-hidden rounded-[10px] bg-elevated"
                    style={{
                      boxShadow: active
                        ? "0 18px 36px rgba(0,0,0,0.88), 0 0 22px -6px rgba(52,211,153,0.45)"
                        : "0 12px 30px -10px rgba(0,0,0,0.68)",
                    }}
                  >
                    {pSrc && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={pSrc} alt={item.title} className="h-full w-full object-cover" />
                    )}
                  </div>
                  <h3 className="mt-2 font-heading text-xs font-semibold text-foreground truncate">{item.title}</h3>
                  <p className="font-sans text-[11px] text-muted-foreground tabular-nums">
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
                <p className="font-heading text-2xl sm:text-3xl font-bold tracking-tight text-white">{hero.title}</p>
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
