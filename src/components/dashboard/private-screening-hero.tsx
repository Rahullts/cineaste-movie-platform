"use client";

import * as React from "react";
import Link from "next/link";
import {
  BookmarkCheck,
  BookmarkPlus,
  Check,
  ChevronLeft,
  ChevronRight,
  Eye,
  Heart,
  Info,
  Maximize2,
  Pause,
  Play,
  Plus,
  Volume2,
  VolumeX,
} from "lucide-react";
import { getVerifiedExternalRatings } from "@/lib/external-ratings";
import { getCompositeKey, isTvSeries } from "@/lib/media-identity";
import { isCompatibleTitle } from "@/lib/discover-curation";
import { getMovieLanguageLabel } from "@/lib/library-metadata";
import { getMovieGenreLabels } from "@/components/layout/header-glass-shared";
import { cn, formatYear, getGreeting } from "@/lib/utils";
import type { Movie } from "@/types";

function getImgUrl(path?: string | null, size = "w1280"): string | null {
  if (!path) return null;
  if (path.startsWith("http") || path.startsWith("data:")) return path;
  return `https://image.tmdb.org/t/p/${size}${path.startsWith("/") ? path : `/${path}`}`;
}

function formatLiveStamp(): string {
  const now = new Date();
  const datePart = new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  }).format(now);
  const timePart = new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
  }).format(now);
  return `${datePart} · ${timePart}`;
}

export interface PrivateScreeningHeroProps {
  movies: Movie[];
  activeIndex: number;
  shutterNonce: number;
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
  onOpenLightbox: (movie: Movie) => void;
  fetchTrailerKey: (movie: Movie) => Promise<string | null>;
}

/**
 * BAND 01 — FULL-BLEED CINEMATIC HERO + 2D SHUTTER CURTAIN + WATCHLIST QUEUE DOCK
 * Matches the Private Screening HTML architecture strictly with Discover/Library
 * typography (Sora headings + Inter body + monospace tabular numbers) and real
 * Supabase + /api/tmdb + verified /api/ratings data.
 */
export function PrivateScreeningHero({
  movies,
  activeIndex,
  shutterNonce,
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
  onOpenLightbox,
  fetchTrailerKey,
}: PrivateScreeningHeroProps) {
  const [isPlayingTrailer, setIsPlayingTrailer] = React.useState(false);
  const [isMuted, setIsMuted] = React.useState(true);
  const [trailerKey, setTrailerKey] = React.useState<string | null>(null);
  const [canvasMode, setCanvasMode] = React.useState(false);
  const [greeting, setGreeting] = React.useState("Welcome back");
  const [stamp, setStamp] = React.useState("");
  const [shutterActive, setShutterActive] = React.useState(false);
  const [favSpring, setFavSpring] = React.useState(false);
  const [logoUrl, setLogoUrl] = React.useState<string | null>(null);
  const [logoFailed, setLogoFailed] = React.useState(false);
  const [resolvedBackdropUrl, setResolvedBackdropUrl] = React.useState<string | null>(null);
  const [backdropFailed, setBackdropFailed] = React.useState(false);
  const logoCacheRef = React.useRef<Map<string, { logo: string | null; backdrop: string | null }>>(
    new Map()
  );

  const iframeRef = React.useRef<HTMLIFrameElement | null>(null);
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null);
  const progressRef = React.useRef<HTMLDivElement | null>(null);
  const timeRef = React.useRef<HTMLSpanElement | null>(null);
  const lastShutterRef = React.useRef(shutterNonce);

  React.useEffect(() => {
    setGreeting(getGreeting());
    setStamp(formatLiveStamp());
    const id = window.setInterval(() => {
      setGreeting(getGreeting());
      setStamp(formatLiveStamp());
    }, 60000);
    return () => window.clearInterval(id);
  }, []);

  const hero = movies[activeIndex] || movies[0] || null;
  const heroKey = hero ? getCompositeKey(hero) : "";

  // Trigger 2D anamorphic shutter curtain whenever parent projects a film
  React.useEffect(() => {
    if (shutterNonce === lastShutterRef.current) return;
    lastShutterRef.current = shutterNonce;
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }
    setShutterActive(false);
    const raf = window.requestAnimationFrame(() => {
      setShutterActive(true);
    });
    const t = window.setTimeout(() => setShutterActive(false), 590);
    return () => {
      window.cancelAnimationFrame(raf);
      window.clearTimeout(t);
    };
  }, [shutterNonce]);

  // Reset inline trailer & resolve official TMDB title logo + backdrop artwork when hero changes
  React.useEffect(() => {
    setIsPlayingTrailer(false);
    setTrailerKey(null);
    setCanvasMode(false);
    setLogoFailed(false);
    setBackdropFailed(false);

    if (!hero) {
      setLogoUrl(null);
      setResolvedBackdropUrl(null);
      return;
    }

    const directLogo = (hero as any).logo_path || (hero as any).logo_url || null;
    const cached = logoCacheRef.current.get(heroKey);
    if (directLogo && hero.backdrop_path) {
      setLogoUrl(getImgUrl(directLogo, "w500"));
      setResolvedBackdropUrl(getImgUrl(hero.backdrop_path, "w1280"));
      return;
    }

    if (cached) {
      setLogoUrl(directLogo ? getImgUrl(directLogo, "w500") : cached.logo);
      setResolvedBackdropUrl(
        cached.backdrop || (hero.backdrop_path ? getImgUrl(hero.backdrop_path, "w1280") : null)
      );
      return;
    }

    setLogoUrl(directLogo ? getImgUrl(directLogo, "w500") : null);
    setResolvedBackdropUrl(hero.backdrop_path ? getImgUrl(hero.backdrop_path, "w1280") : null);
    let cancelled = false;
    const tmdbId = Number(hero.tmdb_id || hero.id);
    if (!Number.isFinite(tmdbId) || tmdbId <= 0) return;

    fetch("/api/tmdb", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: isTvSeries(hero) ? "tv_details" : "details",
        id: tmdbId,
      }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (cancelled) return;
        const returnedTitle = d?.title || d?.name || "";
        // Guard against stale local records whose TMDB ID belongs to a different title
        if (returnedTitle && !isCompatibleTitle(hero.title, returnedTitle)) {
          logoCacheRef.current.set(heroKey, {
            logo: null,
            backdrop: hero.backdrop_path ? getImgUrl(hero.backdrop_path, "w1280") : null,
          });
          setLogoUrl(null);
          return;
        }
        const resolved = d?.logo_path || d?.logo_url || null;
        const fullLogo = resolved ? getImgUrl(resolved, "w500") : null;
        const fullBackdrop = d?.backdrop_path ? getImgUrl(d.backdrop_path, "w1280") : null;
        logoCacheRef.current.set(heroKey, { logo: fullLogo, backdrop: fullBackdrop });
        if (!directLogo) setLogoUrl(fullLogo);
        if (fullBackdrop) setResolvedBackdropUrl(fullBackdrop);
      })
      .catch(() => {
        if (!cancelled) {
          logoCacheRef.current.set(heroKey, {
            logo: directLogo ? getImgUrl(directLogo, "w500") : null,
            backdrop: hero.backdrop_path ? getImgUrl(hero.backdrop_path, "w1280") : null,
          });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [heroKey, hero]);

  // Atmospheric 0:25 canvas fallback loop when no YouTube trailer exists
  React.useEffect(() => {
    if (!isPlayingTrailer || !canvasMode || !hero) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const start = performance.now();
    let rafId = 0;
    const rain = Array.from({ length: 42 }, () => ({
      x: Math.random(),
      y: Math.random(),
      len: 0.03 + Math.random() * 0.05,
      spd: 0.35 + Math.random() * 0.45,
    }));
    const acts = ["I · OVERTURE", "II · TENSION", "III · RESOLUTION"];

    const draw = (now: number) => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const tw = Math.max(1, Math.round(rect.width * dpr));
      const th = Math.max(1, Math.round(rect.height * dpr));
      if (canvas.width !== tw || canvas.height !== th) {
        canvas.width = tw;
        canvas.height = th;
      }
      const w = canvas.width;
      const h = canvas.height;
      const elapsed = reduced ? 4 : ((now - start) / 1000) % 25;
      const t = elapsed / 25;

      if (progressRef.current) progressRef.current.style.width = `${(t * 100).toFixed(1)}%`;
      if (timeRef.current) {
        timeRef.current.textContent = `00:${String(Math.floor(elapsed)).padStart(2, "0")} / 00:25`;
      }

      const panX = Math.sin(elapsed * 0.32) * w * 0.08;
      const grad = ctx.createRadialGradient(
        w * 0.65 + panX,
        h * 0.32,
        w * 0.04,
        w * 0.5,
        h * 0.5,
        w * 0.85
      );
      grad.addColorStop(0, "rgba(216,190,148,0.44)");
      grad.addColorStop(0.45, "#151822");
      grad.addColorStop(1, "#060709");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      ctx.strokeStyle = "rgba(244,240,232,0.14)";
      ctx.lineWidth = Math.max(1, dpr * 0.8);
      for (const r of rain) {
        const ry = ((r.y + elapsed * r.spd) % 1) * h;
        const rx = r.x * w;
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - 4 * dpr, ry + r.len * h);
        ctx.stroke();
      }

      ctx.fillStyle = "rgba(216,190,148,0.88)";
      ctx.font = `${Math.round(13 * dpr)}px ui-monospace, SFMono-Regular, monospace`;
      ctx.fillText(acts[Math.min(2, Math.floor(t * 3))], 32 * dpr, h - 42 * dpr);

      if (!reduced) rafId = window.requestAnimationFrame(draw);
    };

    rafId = window.requestAnimationFrame(draw);
    return () => window.cancelAnimationFrame(rafId);
  }, [isPlayingTrailer, canvasMode, hero]);

  const handlePlayInline = async () => {
    if (!hero) return;
    if (isPlayingTrailer) {
      setIsPlayingTrailer(false);
      setCanvasMode(false);
      return;
    }
    const key = trailerKey || (await fetchTrailerKey(hero));
    if (key) {
      setTrailerKey(key);
      setCanvasMode(false);
      setIsPlayingTrailer(true);
    } else {
      setCanvasMode(true);
      setIsPlayingTrailer(true);
    }
  };

  const handleToggleMute = () => {
    const next = !isMuted;
    setIsMuted(next);
    iframeRef.current?.contentWindow?.postMessage(
      JSON.stringify({ event: "command", func: next ? "mute" : "unMute", args: [] }),
      "*"
    );
  };

  const handleFavClick = () => {
    if (!hero) return;
    setFavSpring(false);
    window.requestAnimationFrame(() => setFavSpring(true));
    window.setTimeout(() => setFavSpring(false), 380);
    onToggleFavorite(hero);
  };

  // Keyboard arrow navigation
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
      <section id="hero-stage" className="relative w-full">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-8 lg:px-12 pt-36 pb-24 text-center">
          <p className="font-mono text-[10px] uppercase tracking-[0.24em] text-[#D8BE94]">
            {greeting}
            {userName ? `, ${userName}` : ""}
            {stamp ? ` · ${stamp}` : ""}
          </p>
          <h1 className="font-heading text-4xl sm:text-6xl font-bold tracking-tight text-[#F4F0E8] mt-3">
            Your watchlist queue is empty.
          </h1>
          <p className="mx-auto mt-3 max-w-md font-sans text-sm text-[#A8A39A]">
            Open Discover to queue your next film into your private screening room.
          </p>
          <Link
            href="/discover"
            className="inline-flex items-center mt-7 h-11 rounded-full px-7 font-sans text-xs font-semibold text-[#060709] hover:bg-white transition-colors"
            style={{ background: "#F4F0E8" }}
          >
            Open Discover →
          </Link>
        </div>
      </section>
    );
  }

  const primaryBackdrop = !backdropFailed
    ? resolvedBackdropUrl || getImgUrl(hero.backdrop_path, "w1280")
    : null;
  const backdropSrc =
    primaryBackdrop ||
    getImgUrl(hero.poster_path, "w1280") ||
    getImgUrl(hero.poster_path, "w780");
  const year = formatYear(hero.release_date || hero.first_air_date) || "TBA";
  const langLabel = hero.original_language
    ? getMovieLanguageLabel(hero.original_language) || hero.original_language.toUpperCase()
    : "World";
  const genres = getMovieGenreLabels(hero, 3).join(" / ");
  const heroRatings = getVerifiedExternalRatings(hero);
  const ytEmbed =
    trailerKey && isPlayingTrailer && !canvasMode
      ? `https://www.youtube-nocookie.com/embed/${trailerKey}?autoplay=1&mute=${isMuted ? 1 : 0}&controls=0&modestbranding=1&playsinline=1&rel=0&enablejsapi=1`
      : null;

  const activeQueuePos = Math.max(
    1,
    movies.findIndex((i) => getCompositeKey(i) === heroKey) + 1
  );

  return (
    <section id="hero-stage" aria-label="Private Screening Stage" className="relative w-full">
      {/* FULL-BLEED VIVID CINEMATIC HERO */}
      <div
        id="hero-cinema-box"
        className={cn(
          "relative w-full min-h-[82vh] lg:min-h-[88vh] flex flex-col justify-between overflow-hidden",
          shutterActive && "ps-shutter-run"
        )}
      >
        {/* 2D Anamorphic Cinema Shutter Curtains */}
        <div className="ps-curtain-top" aria-hidden="true" />
        <div className="ps-curtain-bottom" aria-hidden="true" />
        <div className="ps-curtain-beam" aria-hidden="true" />

        {/* Edge-to-Edge Vivid w1280 Backdrop (opacity 0.88, slow 2D Ken Burns) */}
        <div className="absolute inset-0 z-0 overflow-hidden">
          {isPlayingTrailer ? (
            ytEmbed ? (
              <iframe
                ref={iframeRef}
                src={ytEmbed}
                title={`${hero.title} trailer`}
                allow="autoplay; encrypted-media; picture-in-picture"
                className="h-full w-full scale-[1.04]"
                style={{ border: 0 }}
              />
            ) : (
              <canvas ref={canvasRef} className="h-full w-full block" />
            )
          ) : backdropSrc ? (
            <div key={`${heroKey}-${backdropFailed ? "fb" : "bd"}`} className="h-full w-full ps-hero-ken-burns opacity-[0.94]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={backdropSrc}
                alt={hero.title}
                loading="eager"
                fetchPriority="high"
                onError={() => {
                  if (!backdropFailed && primaryBackdrop) {
                    setBackdropFailed(true);
                  }
                }}
                className="h-full w-full object-cover object-[center_20%]"
              />
            </div>
          ) : (
            <div className="h-full w-full bg-[#0E1016]" />
          )}

          {/* Balanced Directional Scrim (Preserves vivid real movie artwork while keeping text legible) */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                "linear-gradient(180deg, rgba(6,7,9,0.38) 0%, rgba(6,7,9,0.02) 26%, rgba(6,7,9,0.10) 58%, rgba(6,7,9,0.78) 84%, #060709 100%), linear-gradient(90deg, rgba(6,7,9,0.74) 0%, rgba(6,7,9,0.28) 36%, rgba(6,7,9,0.0) 64%)",
            }}
          />
        </div>

        {/* TOP-LEFT DYNAMIC TIME-OF-DAY GREETING */}
        <div className="relative z-10 mx-auto w-full max-w-[1440px] px-4 sm:px-8 lg:px-12 pt-24 sm:pt-28">
          <div className="inline-flex flex-col gap-1">
            <div className="flex items-center gap-2.5">
              <span
                className="h-1.5 w-1.5 rounded-full shrink-0"
                style={{ background: "#34D399", boxShadow: "0 0 10px #34D399" }}
              />
              <span className="font-heading text-sm sm:text-base font-semibold tracking-tight text-[#F4F0E8]">
                {greeting}
                {userName ? `, ${userName}` : ""}
              </span>
            </div>
            {stamp && (
              <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#A8A39A] pl-4 tabular-nums">
                {stamp}
              </span>
            )}
          </div>
        </div>

        {/* BOTTOM-LEFT FLOATING MOVIE TYPOGRAPHY + PURE ICON-ONLY ACTION BAR */}
        <div className="relative z-10 mx-auto w-full max-w-[1440px] px-4 sm:px-8 lg:px-12 pb-12 sm:pb-16 pt-20">
          <div key={`meta-${heroKey}`} className="max-w-2xl">
            <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#D5D0C6] flex flex-wrap items-center gap-x-2 gap-y-1 tabular-nums ps-masked-rise">
              <span className="text-[#D8BE94]">
                {isWatchlistQueue ? "WATCHLIST FEATURE" : "ARCHIVE PROJECTION"}
              </span>
              <span className="opacity-40">&middot;</span>
              <span>{isTvSeries(hero) ? "TV SERIES" : "FILM"}</span>
              <span className="opacity-40">&middot;</span>
              <span>{year}</span>
              {heroRatings.imdb && (
                <>
                  <span className="opacity-40">&middot;</span>
                  <span className="text-[#D8BE94]">IMDB {heroRatings.imdb.formatted}</span>
                </>
              )}
            </p>

            {logoUrl && !logoFailed ? (
              <div className="mt-3 ps-masked-rise-d1">
                <h1 className="sr-only">{hero.title}</h1>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  data-testid="dashboard-hero-title-logo"
                  src={logoUrl}
                  alt={hero.title}
                  loading="eager"
                  fetchPriority="high"
                  onError={() => setLogoFailed(true)}
                  className="max-h-20 sm:max-h-28 lg:max-h-32 max-w-[min(86vw,460px)] w-auto h-auto object-contain object-left select-none drop-shadow-[0_10px_32px_rgba(0,0,0,0.92)]"
                />
              </div>
            ) : (
              <h1
                className="font-heading font-bold text-[#F4F0E8] leading-[0.98] tracking-[-0.03em] mt-3 ps-masked-rise-d1"
                style={{
                  fontSize: "clamp(2.5rem, 5.4vw, 4.75rem)",
                  textShadow: "0 12px 40px rgba(0,0,0,0.65)",
                }}
              >
                {hero.title}
              </h1>
            )}

            <p className="mt-3 font-mono text-[11px] text-[#D5D0C6]/85 ps-masked-rise-d1">
              {[hero.director, langLabel, genres].filter(Boolean).join(" · ")}
            </p>

            {hero.overview && (
              <p className="mt-3.5 font-sans text-[14px] sm:text-[15px] text-[#D5D0C6] leading-relaxed line-clamp-2 max-w-xl ps-masked-rise-d2">
                {hero.overview}
              </p>
            )}

            {/* PURE ICON-ONLY ACTION BAR */}
            <div className="mt-7 flex flex-wrap items-center gap-3 ps-masked-rise-d2">
              <button
                type="button"
                onClick={() => void handlePlayInline()}
                aria-label={isPlayingTrailer ? "Pause Trailer" : "Play Inline Trailer"}
                data-tip={isPlayingTrailer ? "Pause" : "Play Trailer"}
                className="ps-icon-btn h-12 w-12 text-[#060709] hover:bg-white"
                style={{
                  background: "#F4F0E8",
                  boxShadow: "0 14px 36px -8px rgba(244,240,232,0.38)",
                }}
              >
                {isPlayingTrailer ? (
                  <Pause className="w-4 h-4 fill-current" />
                ) : (
                  <Play className="w-4 h-4 fill-current translate-x-[1px]" />
                )}
              </button>

              <button
                type="button"
                onClick={() => onOpenLightbox(hero)}
                aria-label="Fullscreen Trailer"
                data-tip="Fullscreen"
                className="ps-icon-btn h-12 w-12 text-[#F4F0E8] hover:bg-[#1C202E]"
                style={{ background: "rgba(14,16,22,0.78)", backdropFilter: "blur(12px)" }}
              >
                <Maximize2 className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => onToggleWatchlist(hero)}
                aria-label={isInWatchlist ? "Remove from Watchlist" : "Add to Watchlist"}
                aria-pressed={isInWatchlist}
                data-tip={isInWatchlist ? "In Watchlist" : "Watchlist"}
                className="ps-icon-btn h-12 w-12"
                style={{
                  background: isInWatchlist ? "rgba(52,211,153,0.16)" : "rgba(14,16,22,0.78)",
                  color: isInWatchlist ? "#34D399" : "#F4F0E8",
                  backdropFilter: "blur(12px)",
                }}
              >
                {isInWatchlist ? (
                  <BookmarkCheck className="w-[18px] h-[18px]" />
                ) : (
                  <BookmarkPlus className="w-[18px] h-[18px]" />
                )}
              </button>

              <button
                type="button"
                onClick={() => onToggleWatched(hero)}
                aria-label={isWatched ? "Watched" : "Mark Watched"}
                aria-pressed={isWatched}
                data-tip={isWatched ? "Watched" : "Mark Watched"}
                className="ps-icon-btn h-12 w-12"
                style={{
                  background: isWatched ? "rgba(216,190,148,0.18)" : "rgba(14,16,22,0.78)",
                  color: isWatched ? "#D8BE94" : "#F4F0E8",
                  backdropFilter: "blur(12px)",
                }}
              >
                {isWatched ? (
                  <Check className="w-[18px] h-[18px]" />
                ) : (
                  <Eye className="w-[18px] h-[18px]" />
                )}
              </button>

              <button
                type="button"
                onClick={handleFavClick}
                aria-label={isFavorite ? "Remove Favorite" : "Favorite"}
                aria-pressed={isFavorite}
                data-tip={isFavorite ? "Favorited" : "Favorite"}
                className={cn("ps-icon-btn h-12 w-12", favSpring && "ps-heart-spring")}
                style={{
                  background: isFavorite ? "rgba(244,63,94,0.18)" : "rgba(14,16,22,0.78)",
                  color: isFavorite ? "#F43F5E" : "#F4F0E8",
                  backdropFilter: "blur(12px)",
                }}
              >
                <Heart className={cn("w-[18px] h-[18px]", isFavorite && "fill-current")} />
              </button>

              <button
                type="button"
                onClick={() => onOpenDetail(hero)}
                aria-label="Details"
                data-tip="Details"
                className="ps-icon-btn h-12 w-12 text-[#F4F0E8] hover:bg-[#1C202E]"
                style={{ background: "rgba(14,16,22,0.78)", backdropFilter: "blur(12px)" }}
              >
                <Info className="w-[18px] h-[18px]" />
              </button>

              {isPlayingTrailer && !canvasMode && (
                <button
                  type="button"
                  onClick={handleToggleMute}
                  aria-label={isMuted ? "Unmute Trailer" : "Mute Trailer"}
                  data-tip={isMuted ? "Unmute" : "Mute"}
                  className="ps-icon-btn h-12 w-12 text-[#D8BE94] hover:bg-[#1C202E]"
                  style={{ background: "rgba(14,16,22,0.78)", backdropFilter: "blur(12px)" }}
                >
                  {isMuted ? (
                    <VolumeX className="w-[17px] h-[17px]" />
                  ) : (
                    <Volume2 className="w-[17px] h-[17px]" />
                  )}
                </button>
              )}

              {isPlayingTrailer && canvasMode && (
                <span
                  ref={timeRef}
                  className="font-mono text-[10px] text-[#A8A39A] ml-1 tabular-nums"
                >
                  00:00 / 00:25
                </span>
              )}
            </div>
          </div>
        </div>

        {isPlayingTrailer && canvasMode && (
          <div
            className="absolute bottom-0 inset-x-0 h-[2px] z-20"
            style={{ background: "rgba(244,240,232,0.14)" }}
          >
            <div
              ref={progressRef}
              className="h-full"
              style={{ width: "0%", background: "#D8BE94" }}
            />
          </div>
        )}
      </div>

      {/* UPGRADED WATCHLIST QUEUE DOCK (ANCHORED INTO HERO LOWER FADE) */}
      <div
        id="watchlist-rail-wrap"
        className="relative z-20 -mt-10 sm:-mt-14 mx-auto max-w-[1440px] px-4 sm:px-8 lg:px-12 pt-2"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <div className="flex items-center gap-3">
            <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#F4F0E8] tabular-nums">
              01 &middot; {isWatchlistQueue ? "YOUR WATCHLIST" : "NEW & UPDATED"}
            </p>
            <span
              className="rounded-full px-2.5 py-0.5 font-mono text-[9.5px] uppercase tracking-[0.12em] tabular-nums"
              style={{ background: "rgba(216,190,148,0.16)", color: "#D8BE94" }}
            >
              {movies.length} {isWatchlistQueue ? "QUEUED" : "LIVE"}
            </span>
            {movies.length > 0 && (
              <span className="hidden sm:inline font-mono text-[10px] text-[#6E6A63] tabular-nums">
                {String(activeQueuePos).padStart(2, "0")} /{" "}
                {String(movies.length).padStart(2, "0")}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            {movies.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={() => onSelectIndex((activeIndex - 1 + movies.length) % movies.length)}
                  aria-label="Previous Watchlist Film"
                  data-tip="Previous"
                  className="ps-icon-btn h-9 w-9 text-[#A8A39A] hover:text-[#F4F0E8] hover:bg-[#1C202E]"
                  style={{ background: "rgba(21,24,34,0.88)", backdropFilter: "blur(10px)" }}
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onSelectIndex((activeIndex + 1) % movies.length)}
                  aria-label="Next Watchlist Film"
                  data-tip="Next"
                  className="ps-icon-btn h-9 w-9 text-[#A8A39A] hover:text-[#F4F0E8] hover:bg-[#1C202E]"
                  style={{ background: "rgba(21,24,34,0.88)", backdropFilter: "blur(10px)" }}
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </>
            )}
            <Link
              href="/discover"
              aria-label="Add from Discover"
              data-tip="Add Film"
              className="ps-icon-btn h-9 w-9 text-[#060709] hover:bg-white"
              style={{ background: "#F4F0E8" }}
            >
              <Plus className="w-4 h-4" />
            </Link>
          </div>
        </div>

        <div
          className={
            movies.length <= 5
              ? "no-scrollbar flex gap-4 overflow-x-auto pb-4 pt-3 snap-x snap-mandatory lg:grid lg:grid-cols-5 lg:gap-5 lg:overflow-visible"
              : "no-scrollbar flex gap-5 overflow-x-auto pb-4 pt-3 snap-x snap-mandatory"
          }
        >
          {movies.map((item, idx) => {
            const k = getCompositeKey(item);
            const active = idx === activeIndex;
            const pSrc = getImgUrl(item.poster_path || item.backdrop_path, "w500");
            const itemYear = formatYear(item.release_date || item.first_air_date) || "TBA";
            const ext = getVerifiedExternalRatings(item);
            const cardWidth =
              movies.length <= 5
                ? "w-[172px] sm:w-[192px] lg:w-full"
                : "w-[185px] sm:w-[205px] lg:w-[218px]";

            return (
              <article
                key={k}
                role="button"
                tabIndex={0}
                onClick={() => onSelectIndex(idx)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onSelectIndex(idx);
                  }
                }}
                className={cn(
                  "ps-wl-card snap-start shrink-0 cursor-pointer group",
                  cardWidth,
                  active && "is-active"
                )}
              >
                <div
                  className="relative aspect-[2/3] w-full overflow-hidden rounded-[14px]"
                  style={{
                    background: "#151822",
                    boxShadow: active
                      ? "0 26px 52px -12px rgba(0,0,0,0.95), 0 12px 30px -10px rgba(52,211,153,0.42)"
                      : "0 12px 30px -10px rgba(0,0,0,0.72)",
                  }}
                >
                  {pSrc && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={pSrc}
                      alt={item.title}
                      loading={idx < 6 ? "eager" : "lazy"}
                      className="h-full w-full object-cover ps-wl-poster-img"
                    />
                  )}

                  {/* Active 2.5px Emerald-to-Champagne Top Light Filament */}
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute top-0 inset-x-0 h-[2.5px] z-20"
                      style={{
                        background: "linear-gradient(90deg, #34D399 0%, #D8BE94 100%)",
                      }}
                    />
                  )}

                  {/* Top-Left Index Stamp & Top-Right Live Beacon / Verified Rating */}
                  <div className="absolute top-2.5 inset-x-2.5 z-10 flex items-center justify-between gap-2 pointer-events-none">
                    <span
                      className="rounded-full px-2 py-0.5 font-mono text-[9.5px] text-[#F4F0E8]/90 tabular-nums"
                      style={{
                        background: "rgba(6,7,9,0.72)",
                        backdropFilter: "blur(8px)",
                      }}
                    >
                      {String(idx + 1).padStart(2, "0")}
                    </span>

                    {active ? (
                      <span
                        className="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 font-mono text-[8.5px] uppercase tracking-[0.1em]"
                        style={{
                          background: "rgba(6,7,9,0.82)",
                          color: "#34D399",
                          backdropFilter: "blur(8px)",
                        }}
                      >
                        <span
                          className="h-1.5 w-1.5 rounded-full ps-beacon-dot"
                          style={{ background: "#34D399" }}
                        />
                        <span>Live</span>
                      </span>
                    ) : ext.imdb ? (
                      <span
                        className="rounded-full px-2 py-0.5 font-mono text-[9.5px] tabular-nums"
                        style={{
                          background: "rgba(6,7,9,0.72)",
                          color: "#D8BE94",
                          backdropFilter: "blur(8px)",
                        }}
                      >
                        {ext.imdb.scoreText}
                      </span>
                    ) : null}
                  </div>

                  {/* Bottom Integrated Scrim + Title + Subtle Hover Quick-Actions */}
                  <div
                    className="absolute inset-x-0 bottom-0 z-10 p-3.5 pt-12 flex items-end justify-between gap-2"
                    style={{
                      background:
                        "linear-gradient(180deg, transparent 0%, rgba(6,7,9,0.78) 46%, rgba(6,7,9,0.96) 100%)",
                    }}
                  >
                    <div className="min-w-0 flex-1">
                      <h3 className="font-heading text-[13px] font-semibold text-[#F4F0E8] truncate leading-snug">
                        {item.title}
                      </h3>
                      <p className="font-mono text-[9.5px] text-[#A8A39A] mt-0.5 tabular-nums">
                        {itemYear} &middot; {isTvSeries(item) ? "TV" : "Film"}
                      </p>
                    </div>

                    <div className="ps-wl-quick-actions flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleWatched(item);
                        }}
                        aria-label={`Mark ${item.title} Watched`}
                        data-tip="Watched"
                        className="ps-icon-btn h-7 w-7 text-[#060709] hover:bg-white"
                        style={{ background: "#34D399" }}
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenDetail(item);
                        }}
                        aria-label={`Open details for ${item.title}`}
                        data-tip="Details"
                        className="ps-icon-btn h-7 w-7 text-[#F4F0E8] hover:bg-[#24293A]"
                        style={{ background: "rgba(21,24,34,0.92)" }}
                      >
                        <Info className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>

        {/* Minimalist Optical Progress Filament Bar */}
        {movies.length > 1 && (
          <div className="mt-3 flex items-center justify-center gap-2">
            {movies.map((item, idx) => {
              const k = getCompositeKey(item);
              const active = idx === activeIndex;
              return (
                <button
                  key={k}
                  type="button"
                  onClick={() => onSelectIndex(idx)}
                  aria-label={`Project ${item.title}`}
                  className="rounded-full transition-all duration-300 cursor-pointer"
                  style={{
                    width: active ? "28px" : "8px",
                    height: "3.5px",
                    background: active ? "#34D399" : "rgba(244,240,232,0.18)",
                  }}
                />
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
