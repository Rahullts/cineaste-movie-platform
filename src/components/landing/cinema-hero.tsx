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

const POSTER_SLOTS = [
  { desktopOffset: "lg:translate-y-8 lg:-rotate-6", z: "z-10", depthScale: 0.7 },
  { desktopOffset: "lg:translate-y-2 lg:-rotate-3", z: "z-20", depthScale: 0.9 },
  { desktopOffset: "lg:-translate-y-3 lg:scale-[1.06]", z: "z-30", depthScale: 1.2 },
  { desktopOffset: "lg:translate-y-2 lg:rotate-3", z: "z-20", depthScale: 0.9 },
  { desktopOffset: "lg:translate-y-8 lg:rotate-6", z: "z-10", depthScale: 0.7 },
] as const;

export function CinemaHero({ backdropFilm, posters, onAuth }: CinemaHeroProps) {
  const stageRef = React.useRef<HTMLDivElement | null>(null);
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

  const backdropSrc = buildImageUrl(backdropFilm.backdropPath, "w1280");
  const featuredFive = posters.slice(0, 5);

  return (
    <section
      ref={stageRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={() => setPointerOffset({ x: 0, y: 0 })}
      className="relative min-h-[100svh] pt-24 pb-14 flex flex-col justify-between overflow-hidden"
    >
      {/* Full-bleed Widescreen Backdrop Atmosphere (LCP Image with high priority, never lazy-loaded) */}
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
            className="w-full h-full object-cover opacity-30 saturate-[0.9] brightness-[0.8]"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-b from-[#0A0B0F] via-[#0A0B0F]/65 to-[#0A0B0F]" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_28%,rgba(0,214,100,0.08),transparent_62%)]" />
      </div>

      {/* Centered Editorial Copy Layer */}
      <div className="relative z-10 max-w-[1140px] w-full mx-auto px-4 sm:px-8 pt-6 sm:pt-10 text-center space-y-6">
        <div className="inline-flex items-center justify-center gap-2 text-[10px] sm:text-[11px] font-medium uppercase tracking-[0.16em] sm:tracking-[0.26em] text-[#9CA3AF]">
          <span className="w-1.5 h-1.5 rounded-full bg-[#00D664] shrink-0" aria-hidden="true" />
          <span>Cineaste • Your Second Brain for Movies</span>
        </div>

        <h1
          className="text-[#F3F4F6] leading-[0.96] mx-auto"
          style={{ fontSize: "clamp(2.65rem, 1.85rem + 3.8vw, 5.4rem)" }}
        >
          <span className="block font-heading font-bold tracking-[-0.04em]">
            EVERY FILM.
          </span>
          <span className="block font-cinematic italic font-medium tracking-[-0.015em] text-[#F3F4F6]/95 mt-1">
            A PLACE IN YOUR STORY.
          </span>
        </h1>

        <p className="font-editorial text-base sm:text-xl text-[#9CA3AF] leading-relaxed max-w-[48ch] mx-auto">
          Discover cinema. Build your watchlist. Remember every film that moves you.
        </p>

        <div className="flex flex-wrap items-center justify-center gap-3.5 pt-2">
          <button
            type="button"
            onClick={() => onAuth("signup")}
            className="min-h-[46px] px-6 rounded-full bg-[#00D664] hover:bg-[#00BE58] text-[#050806] text-sm font-semibold inline-flex items-center gap-2 transition cursor-pointer shadow-[0_12px_32px_-8px_rgba(0,214,100,0.45)]"
          >
            <span>Start Your Cinema</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>

          <Link
            href="/discover"
            className="min-h-[46px] px-6 rounded-full bg-[#101118]/90 hover:bg-[#161822] text-[#F3F4F6] text-sm font-medium inline-flex items-center gap-2 border border-white/[0.1] transition"
          >
            <Compass className="w-4 h-4 text-[#00D664]" aria-hidden="true" />
            <span>Explore Movies</span>
          </Link>
        </div>
      </div>

      {/* Surrounding Spatial 3D Poster Fan Framing Lower Viewport */}
      <div className="relative z-10 max-w-[1280px] w-full mx-auto px-4 sm:px-8 mt-10 sm:mt-12">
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
            const hideOnMobile = idx === 4 ? "hidden md:block" : "";

            return (
              <Link
                key={movie.id}
                href={`/movie/${movie.id}`}
                aria-label={`Open ${movie.title} (${movie.year})`}
                className={`group relative block rounded-xl overflow-hidden bg-[#101118] shadow-[0_26px_50px_-16px_rgba(0,0,0,0.85)] landing-poster-surface ${slot.desktopOffset} ${slot.z} ${hideOnMobile}`}
                style={{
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
                    <div className="w-full h-full grid place-items-center bg-[#161822]">
                      <Film className="w-6 h-6 text-[#9CA3AF]/50" aria-hidden="true" />
                    </div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0A0B0F] via-transparent to-transparent opacity-80 group-hover:opacity-95 transition-opacity" />
                  <div className="absolute inset-x-0 bottom-0 p-3 flex items-end justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-[#F3F4F6] truncate group-hover:text-[#00D664] transition-colors">
                        {movie.title}
                      </p>
                      <p className="text-[11px] text-[#9CA3AF]">{movie.year}</p>
                    </div>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>

        {/* Minimal Editorial Scroll Indicator */}
        <div className="pt-8 flex justify-center">
          <a
            href="#world-of-cinema"
            className="inline-flex flex-col items-center gap-2 text-[10px] uppercase tracking-[0.24em] text-[#9CA3AF] hover:text-[#F3F4F6] transition-colors"
          >
            <span>Scroll to explore</span>
            <span className="block w-px h-7 bg-gradient-to-b from-[#00D664] to-transparent" aria-hidden="true" />
          </a>
        </div>
      </div>
    </section>
  );
}
