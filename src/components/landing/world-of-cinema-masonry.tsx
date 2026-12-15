"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowUpRight, Bookmark, Film } from "lucide-react";
import { buildImageUrl, type LandingMovieItem } from "@/lib/landing-catalog";

interface WorldOfCinemaMasonryProps {
  films: LandingMovieItem[];
  onQuickSave: (movie: LandingMovieItem) => void;
}

type FrameRatio = "2/3" | "16/9" | "4/5";

interface MasonryColumnDef {
  parallaxClass: string;
  items: Array<{ pinIndex: number; ratio: FrameRatio; annotation: string }>;
}

const PIN_COLUMNS: MasonryColumnDef[] = [
  {
    parallaxClass: "landing-parallax-up",
    items: [
      { pinIndex: 0, ratio: "16/9", annotation: "Widescreen Still" },
      { pinIndex: 4, ratio: "4/5", annotation: "Midnight Study" },
      { pinIndex: 8, ratio: "16/9", annotation: "Monograph Plate" },
    ],
  },
  {
    parallaxClass: "landing-parallax-down",
    items: [
      { pinIndex: 1, ratio: "2/3", annotation: "35mm Archival Print" },
      { pinIndex: 5, ratio: "4/5", annotation: "World Cinema" },
    ],
  },
  {
    parallaxClass: "landing-parallax-up",
    items: [
      { pinIndex: 2, ratio: "16/9", annotation: "Theatrical Frame" },
      { pinIndex: 6, ratio: "4/5", annotation: "Critic Pick" },
      { pinIndex: 9, ratio: "16/9", annotation: "Director Cut" },
    ],
  },
  {
    parallaxClass: "landing-parallax-down",
    items: [
      { pinIndex: 3, ratio: "2/3", annotation: "Portrait Study" },
      { pinIndex: 7, ratio: "2/3", annotation: "Regional Voice" },
    ],
  },
];

export function WorldOfCinemaMasonry({ films, onQuickSave }: WorldOfCinemaMasonryProps) {
  const featuredPair = films.slice(0, 2);
  const staggeredPins = films.slice(2, 12);

  return (
    <section
      id="world-of-cinema"
      className="landing-petal-stage relative py-20 sm:py-28 bg-[#0D111A] text-[#FAF8F5] border-t border-white/[0.08] overflow-clip"
    >
      {/* Ambient Multi-Color Dark Cinema Stage Lighting */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div
          className="landing-color-glow absolute -top-24 -left-24 w-[460px] h-[460px] opacity-30"
          style={{ background: "radial-gradient(circle, #E04826 0%, transparent 72%)" }}
        />
        <div
          className="landing-color-glow absolute top-1/3 right-[-120px] w-[520px] h-[520px] opacity-25"
          style={{ background: "radial-gradient(circle, #7DD3FC 0%, transparent 72%)" }}
        />
        <div
          className="landing-color-glow bottom-[-120px] left-1/3 w-[480px] h-[480px] opacity-20"
          style={{ background: "radial-gradient(circle, #E2A83C 0%, transparent 72%)" }}
        />
      </div>

      <div className="relative z-10 max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 space-y-12">
        {/* Masthead Row */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-8 border-b border-white/[0.1]">
          <div className="space-y-3 max-w-2xl">
            <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[#E2A83C]">
              Plate I — A World of Cinema
            </p>
            <h2
              className="text-[#FAF8F5] leading-[1.0]"
              style={{ fontSize: "clamp(2.1rem, 1.45rem + 2.3vw, 3.55rem)" }}
            >
              <span className="font-heading font-bold tracking-[-0.03em]">Visual discovery, </span>
              <span className="font-cinematic italic font-medium text-[#FAF8F5]/85">
                choreographed in living dark.
              </span>
            </h2>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-5">
            <p className="font-editorial text-sm sm:text-base text-[#C8C3B8] max-w-[38ch]">
              Browse posters, widescreen cinematography stills, and international discoveries drifting
              at layered parallax depth as you scroll.
            </p>
            <Link
              href="/discover"
              className="shrink-0 inline-flex items-center gap-1.5 min-h-[40px] px-4 rounded-md bg-[#E2A83C] hover:bg-[#F59E0B] text-xs font-semibold text-[#08090F] transition-colors whitespace-nowrap shadow-[0_12px_28px_-10px_rgba(226,168,60,0.45)]"
            >
              <span>Full Catalog</span>
              <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>

        {/* Two Opposing 3D Scroll-Unfolding Featured Monograph Plates */}
        {featuredPair.length === 2 && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 landing-perspective">
            {featuredPair.map((movie, idx) => {
              const spanClass = idx === 0 ? "lg:col-span-7" : "lg:col-span-5";
              const scrollAnimClass = idx === 0 ? "landing-unfold-left" : "landing-unfold-right";
              const stillUrl = buildImageUrl(
                idx === 0 ? movie.backdropPath : movie.posterPath,
                "w780"
              );
              const aspectClass = idx === 0 ? "aspect-[16/9]" : "aspect-[16/9] lg:aspect-[5/4]";
              return (
                <article
                  key={`feat-${movie.id}`}
                  className={`landing-spotlight-host group relative rounded-xl overflow-hidden bg-[#151B28] border border-white/[0.08] shadow-[0_28px_60px_-18px_rgba(0,0,0,0.88)] landing-poster-surface ${spanClass} ${scrollAnimClass}`}
                >
                  <div className="landing-spotlight-rim" aria-hidden="true" />
                  <Link
                    href={`/movie/${movie.id}`}
                    aria-label={`Inspect ${movie.title} (${movie.year})`}
                    className={`relative block w-full overflow-hidden ${aspectClass}`}
                  >
                    <img
                      src={stillUrl}
                      alt={`${movie.title} (${movie.year}) editorial frame`}
                      loading="lazy"
                      decoding="async"
                      onError={(e) => {
                        const img = e.currentTarget;
                        if (!img.dataset.fallbackUsed && movie.posterPath) {
                          img.dataset.fallbackUsed = "1";
                          img.src = buildImageUrl(movie.posterPath, "w500");
                        }
                      }}
                      className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-[1.04]"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#08090F]/95 via-[#08090F]/30 to-transparent" />
                    <div className="absolute top-3.5 left-3.5 px-2.5 py-1 rounded-sm bg-[#08090F]/80 backdrop-blur-md border border-white/15 text-[10px] uppercase tracking-[0.18em] text-[#E2A83C] font-semibold">
                      {idx === 0 ? "Featured Monograph • 16:9 Still" : "Archival Portrait"}
                    </div>
                    <div className="absolute inset-x-0 bottom-0 p-5 sm:p-6 pr-28">
                      <h3 className="font-heading text-lg sm:text-2xl font-bold text-[#FAF8F5] truncate">
                        {movie.title}
                      </h3>
                      <p className="text-xs text-[#C8C3B8]">
                        {movie.year} • {movie.genres.slice(0, 2).join(" / ")}
                      </p>
                    </div>
                  </Link>
                  <button
                    type="button"
                    onClick={() => onQuickSave(movie)}
                    aria-label={`Add ${movie.title} to watchlist`}
                    className="absolute bottom-5 right-5 z-10 min-h-[34px] px-3.5 rounded-md bg-[#151B28]/90 hover:bg-[#E04826] border border-white/20 hover:border-[#E04826] text-[#FAF8F5] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer shadow-lg backdrop-blur-md"
                  >
                    <Bookmark className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Save</span>
                  </button>
                </article>
              );
            })}
          </div>
        )}

        {/* Differential Parallax 4-Column Dark Cinema Pinterest Wall */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-5 items-start pb-10">
          {PIN_COLUMNS.map((col, colIdx) => (
            <div key={`col-${colIdx}`} className={`space-y-5 ${col.parallaxClass}`}>
              {col.items.map((item) => {
                const movie = staggeredPins[item.pinIndex];
                if (!movie) return null;
                const isLandscape = item.ratio === "16/9";
                const imgSrc = buildImageUrl(
                  isLandscape ? movie.backdropPath : movie.posterPath,
                  isLandscape ? "w780" : "w500"
                );
                const aspectClass =
                  item.ratio === "16/9"
                    ? "aspect-video"
                    : item.ratio === "4/5"
                      ? "aspect-[4/5]"
                      : "aspect-[2/3]";

                return (
                  <article
                    key={`pin-${movie.id}-${item.pinIndex}`}
                    className="landing-card-rise landing-spotlight-host group relative rounded-xl overflow-hidden bg-[#151B28] border border-white/[0.08] shadow-[0_22px_44px_-16px_rgba(0,0,0,0.85)] landing-poster-surface"
                  >
                    <div className="landing-spotlight-rim" aria-hidden="true" />
                    <Link
                      href={`/movie/${movie.id}`}
                      aria-label={`Inspect ${movie.title} (${movie.year})`}
                      className={`relative block w-full overflow-hidden ${aspectClass}`}
                    >
                      {imgSrc ? (
                        <img
                          src={imgSrc}
                          alt={`${movie.title} (${movie.year})`}
                          loading="lazy"
                          decoding="async"
                          onError={(e) => {
                            const img = e.currentTarget;
                            if (!img.dataset.fallbackUsed && movie.posterPath) {
                              img.dataset.fallbackUsed = "1";
                              img.src = buildImageUrl(movie.posterPath, "w500");
                            }
                          }}
                          className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-[1.05]"
                        />
                      ) : (
                        <div className="w-full h-full grid place-items-center bg-[#192030]">
                          <Film className="w-6 h-6 text-[#C8C3B8]/50" aria-hidden="true" />
                        </div>
                      )}

                      <div className="absolute inset-0 bg-gradient-to-t from-[#08090F]/95 via-[#08090F]/20 to-transparent opacity-85 group-hover:opacity-95 transition-opacity" />
                      <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-sm bg-[#08090F]/80 backdrop-blur-md border border-white/15 text-[9px] font-semibold uppercase tracking-[0.14em] text-[#7DD3FC]">
                        {item.annotation}
                      </span>

                      <div className="absolute inset-x-0 bottom-0 p-3.5 pr-16">
                        <p className="font-heading text-xs sm:text-sm font-bold text-[#FAF8F5] truncate">
                          {movie.title}
                        </p>
                        <p className="text-[11px] text-[#C8C3B8] truncate">
                          {movie.year} • {movie.genres[0]}
                        </p>
                      </div>
                    </Link>

                    <button
                      type="button"
                      onClick={() => onQuickSave(movie)}
                      aria-label={`Add ${movie.title} to watchlist`}
                      className="absolute bottom-3 right-3 z-10 min-h-[30px] px-2.5 rounded-md bg-[#0D111A]/85 hover:bg-[#E04826] border border-white/20 hover:border-[#E04826] text-[#FAF8F5] text-[11px] font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer shadow backdrop-blur-md"
                    >
                      <Bookmark className="w-3 h-3" aria-hidden="true" />
                      <span className="hidden sm:inline">Save</span>
                    </button>
                  </article>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
