"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, Compass, Film } from "lucide-react";
import { buildImageUrl, type LandingMovieItem } from "@/lib/landing-catalog";

interface CinemaHeroProps {
  backdropFilm: LandingMovieItem;
  posters: LandingMovieItem[];
  onAuth: (mode: "signin" | "signup") => void;
}

const FILM_MOOD_THEMES = [
  { glow: "rgba(196, 49, 24, 0.24)", accentHex: "#F59E0B", moodLabel: "Theatrical Drama" },
  { glow: "rgba(226, 168, 60, 0.28)", accentHex: "#E2A83C", moodLabel: "Widescreen Gold" },
  { glow: "rgba(59, 130, 246, 0.24)", accentHex: "#93C5FD", moodLabel: "Cobalt Horizon" },
  { glow: "rgba(217, 56, 30, 0.26)", accentHex: "#FCA5A5", moodLabel: "Vermilion Nocturne" },
  { glow: "rgba(217, 119, 6, 0.25)", accentHex: "#FCD34D", moodLabel: "Burnished 35mm" },
] as const;

const POSTER_SLOTS = [
  { desktopOffset: "md:translate-y-7 md:-rotate-4", z: "z-10", depthScale: 0.7 },
  { desktopOffset: "md:translate-y-2 md:-rotate-2", z: "z-20", depthScale: 0.9 },
  { desktopOffset: "md:-translate-y-4 md:scale-[1.07]", z: "z-30", depthScale: 1.2 },
  { desktopOffset: "md:translate-y-2 md:rotate-2", z: "z-20", depthScale: 0.9 },
  { desktopOffset: "md:translate-y-7 md:rotate-4", z: "z-10", depthScale: 0.7 },
] as const;

export function CinemaHero({ backdropFilm, posters, onAuth }: CinemaHeroProps) {
  const stageRef = React.useRef<HTMLDivElement | null>(null);
  const featuredFive = posters.slice(0, 5);
  const [activeIdx, setActiveIdx] = React.useState(0);
  const [pointerOffset, setPointerOffset] = React.useState({ x: 0, y: 0 });
  const [allowHover3D, setAllowHover3D] = React.useState(false);

  React.useEffect(() => {
    const hoverOk = window.matchMedia("(hover: hover)").matches;
    const motionOk = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setAllowHover3D(hoverOk && motionOk);
  }, []);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!allowHover3D || !stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / Math.max(1, rect.width) - 0.5) * 2;
    const ny = ((e.clientY - rect.top) / Math.max(1, rect.height) - 0.5) * 2;
    setPointerOffset({
      x: Math.max(-1, Math.min(1, nx)),
      y: Math.max(-1, Math.min(1, ny)),
    });
  };

  const activeFilm = featuredFive[activeIdx] || backdropFilm;
  const activeMood = FILM_MOOD_THEMES[activeIdx % FILM_MOOD_THEMES.length];
  const backdropSrc = buildImageUrl(activeFilm.backdropPath || backdropFilm.backdropPath, "w780");

  return (
    <section
      ref={stageRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={() => setPointerOffset({ x: 0, y: 0 })}
      className="relative min-h-[100svh] pt-20 pb-6 bg-[#141923] text-[#FAF8F5] flex flex-col justify-between overflow-clip"
    >
      {/* Dynamic Film-Mood Full-Bleed Atmospheric Backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
        style={{
          transform: allowHover3D
            ? `translate3d(${(-pointerOffset.x * 10).toFixed(1)}px, ${(-pointerOffset.y * 8).toFixed(1)}px, 0) scale(1.04)`
            : undefined,
          transition: "transform 350ms cubic-bezier(0.22, 1, 0.36, 1)",
        }}
      >
        {backdropSrc && (
          <img
            src={backdropSrc}
            alt=""
            fetchPriority="high"
            decoding="sync"
            className="w-full h-full object-cover opacity-40 saturate-[1.08] brightness-[0.78] transition-all duration-700"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-b from-[#141923]/75 via-[#141923]/40 to-[#141923]" />
        <div
          className="absolute inset-0 transition-all duration-700"
          style={{
            background: `radial-gradient(ellipse at 50% 34%, ${activeMood.glow}, transparent 64%)`,
          }}
        />
      </div>

      {/* Centered Editorial Copy + Crisp Sculpted Ivory / Hairline Actions */}
      <div className="relative z-10 max-w-[1140px] w-full mx-auto px-4 sm:px-8 pt-2 sm:pt-4 text-center space-y-4">
        <div className="inline-flex items-center justify-center gap-2.5 text-[10px] sm:text-[11px] font-medium uppercase tracking-[0.2em] sm:tracking-[0.28em] text-[#D6D0C4]">
          <span
            className="w-2 h-2 rounded-full transition-colors duration-500 shrink-0"
            style={{ backgroundColor: activeMood.accentHex }}
            aria-hidden="true"
          />
          <span>Cineaste Monograph • {activeFilm.title} ({activeFilm.year})</span>
        </div>

        <h1
          className="text-[#FAF8F5] leading-[0.95] mx-auto"
          style={{ fontSize: "clamp(2.55rem, 1.75rem + 3.5vw, 5.15rem)" }}
        >
          <span className="block font-heading font-bold tracking-[-0.04em]">
            EVERY FILM.
          </span>
          <span
            className="block font-cinematic italic font-medium tracking-[-0.015em] mt-1 transition-colors duration-500"
            style={{ color: activeMood.accentHex }}
          >
            A PLACE IN YOUR STORY.
          </span>
        </h1>

        <p className="font-editorial text-base sm:text-xl text-[#D6D0C4] leading-relaxed max-w-[48ch] mx-auto">
          Discover cinema. Build your watchlist. Remember every film that moves you.
        </p>

        <div className="flex flex-wrap items-center justify-center gap-6 pt-1">
          <button
            type="button"
            onClick={() => onAuth("signup")}
            className="min-h-[46px] px-7 rounded-md bg-[#FAF8F5] hover:bg-white text-[#111115] text-sm font-semibold inline-flex items-center gap-2.5 transition cursor-pointer shadow-[0_18px_36px_-10px_rgba(250,248,245,0.28)]"
          >
            <span>Start Your Cinema</span>
            <ArrowRight className="w-4 h-4 text-[#C43118]" aria-hidden="true" />
          </button>

          <Link
            href="/discover"
            className="min-h-[44px] px-1 text-sm font-medium text-[#FAF8F5] border-b border-[#E2A83C]/65 hover:border-[#E2A83C] hover:text-[#E2A83C] inline-flex items-center gap-2 transition"
          >
            <Compass className="w-4 h-4 text-[#E2A83C]" aria-hidden="true" />
            <span>Explore Movies</span>
          </Link>
        </div>
      </div>

      {/* Interactive Live-Color Spatial Poster Fan (Hover/Focus shifts mood + Scroll tilts cleanly) */}
      <div className="relative z-10 max-w-[1160px] w-full mx-auto px-4 sm:px-8 mt-6 sm:mt-8 landing-hero-scroll-exit">
        <div
          className="landing-perspective grid grid-cols-2 md:grid-cols-5 gap-3 sm:gap-5 items-end"
          style={{
            transform: allowHover3D
              ? `rotateY(${(pointerOffset.x * 3.5).toFixed(2)}deg) rotateX(${(-pointerOffset.y * 2.5).toFixed(2)}deg)`
              : undefined,
            transition: "transform 280ms ease-out",
          }}
        >
          {featuredFive.map((movie, idx) => {
            const slot = POSTER_SLOTS[idx] || POSTER_SLOTS[2];
            const posterUrl = buildImageUrl(movie.posterPath, "w500");
            const isSelected = idx === activeIdx;
            const mood = FILM_MOOD_THEMES[idx % FILM_MOOD_THEMES.length];
            const hideOnMobile = idx === 4 ? "hidden md:block" : "";

            return (
              <Link
                key={movie.id}
                href={`/movie/${movie.id}`}
                onMouseEnter={() => setActiveIdx(idx)}
                onFocus={() => setActiveIdx(idx)}
                aria-label={`Open ${movie.title} (${movie.year})`}
                className={`group relative block rounded-lg overflow-hidden bg-[#16171C] shadow-[0_26px_50px_-16px_rgba(0,0,0,0.9)] landing-poster-surface ${slot.desktopOffset} ${slot.z} ${hideOnMobile}`}
                style={{
                  boxShadow: isSelected
                    ? `0 28px 54px -14px rgba(0,0,0,0.95), 0 0 0 1.5px ${mood.accentHex}`
                    : undefined,
                  transform: allowHover3D
                    ? `translate3d(${(pointerOffset.x * 8 * slot.depthScale).toFixed(1)}px, ${(pointerOffset.y * 5 * slot.depthScale).toFixed(1)}px, 0)`
                    : undefined,
                }}
              >
                <div className="relative aspect-[2/3] w-full overflow-hidden">
                  {posterUrl ? (
                    <img
                      src={posterUrl}
                      alt={`${movie.title} poster`}
                      decoding="async"
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                  ) : (
                    <div className="w-full h-full grid place-items-center bg-[#1A1B22]">
                      <Film className="w-6 h-6 text-[#9CA3AF]/50" aria-hidden="true" />
                    </div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-[#141923] via-transparent to-transparent opacity-78" />
                  <div className="absolute inset-x-0 bottom-0 p-3 flex items-end justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#FAF8F5] truncate">
                        {movie.title}
                      </p>
                      <p className="text-[11px] text-[#D6D0C4]/80">{movie.year}</p>
                    </div>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>

        {/* Seamless Cinema Scroll Cue */}
        <div className="pt-5 flex justify-center">
          <a
            href="#world-of-cinema"
            className="inline-flex flex-col items-center gap-1.5 text-[10px] uppercase tracking-[0.26em] text-[#D6D0C4] hover:text-[#FAF8F5] transition-colors"
          >
            <span>Scroll to Visual Discovery</span>
            <span className="block w-px h-5 bg-gradient-to-b from-[#E2A83C] to-transparent" aria-hidden="true" />
          </a>
        </div>
      </div>
    </section>
  );
}
