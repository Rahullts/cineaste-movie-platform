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

const PIN_RATIOS: FrameRatio[] = ["2/3", "4/5", "16/9", "2/3", "4/5", "2/3", "16/9", "4/5", "2/3", "4/5"];
const PIN_ANNOTATIONS = [
  "35mm Poster",
  "Portrait Study",
  "Widescreen Still",
  "Critic Pick",
  "Midnight Tone",
  "Global Archive",
  "Theatrical Frame",
  "Regional Voice",
  "Essential Release",
  "Director Focus",
];

export function WorldOfCinemaMasonry({ films, onQuickSave }: WorldOfCinemaMasonryProps) {
  const featuredPair = films.slice(0, 2);
  const staggeredPins = films.slice(2, 12);

  return (
    <section id="world-of-cinema" className="relative py-20 sm:py-28 border-t border-white/[0.06]">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 space-y-12">
        {/* Editorial Magazine Masthead Row */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <p className="text-[11px] font-medium uppercase tracking-[0.24em] text-[#00D664]">
              01 — A World of Cinema
            </p>
            <h2
              className="text-[#F3F4F6] leading-[1.02]"
              style={{ fontSize: "clamp(2rem, 1.45rem + 2.2vw, 3.4rem)" }}
            >
              <span className="font-heading font-bold tracking-[-0.03em]">Visual discovery, </span>
              <span className="font-cinematic italic font-medium text-[#F3F4F6]/90">
                composed like a film journal.
              </span>
            </h2>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-4">
            <p className="font-editorial text-sm sm:text-base text-[#9CA3AF] max-w-[38ch]">
              Move freely between theatrical posters, wide stills, and regional voices. Open any
              frame to inspect cast, runtime, and trailers.
            </p>
            <Link
              href="/discover"
              className="shrink-0 inline-flex items-center gap-1.5 min-h-[40px] px-4 rounded-full bg-[#101118] hover:bg-[#161822] text-xs font-medium text-[#F3F4F6] border border-white/[0.08] transition whitespace-nowrap"
            >
              <span>Full Catalog</span>
              <ArrowUpRight className="w-3.5 h-3.5 text-[#00D664]" aria-hidden="true" />
            </Link>
          </div>
        </div>

        {/* Two Large Featured Editorial Widescreen Compositions */}
        {featuredPair.length === 2 && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6">
            {featuredPair.map((movie, idx) => {
              const spanClass = idx === 0 ? "lg:col-span-7" : "lg:col-span-5";
              const stillUrl = buildImageUrl(
                idx === 0 ? movie.backdropPath : movie.posterPath,
                idx === 0 ? "w1280" : "w780"
              );
              const aspectClass = idx === 0 ? "aspect-[16/9]" : "aspect-[16/9] lg:aspect-[5/4]";
              return (
                <article
                  key={`feat-${movie.id}`}
                  className={`group relative rounded-2xl overflow-hidden bg-[#101118] landing-poster-surface ${spanClass}`}
                >
                  <Link
                    href={`/movie/${movie.id}`}
                    aria-label={`Inspect ${movie.title} (${movie.year})`}
                    className={`relative block w-full overflow-hidden ${aspectClass}`}
                  >
                    <img
                      src={stillUrl}
                      alt={`${movie.title} (${movie.year}) editorial artwork`}
                      loading="lazy"
                      decoding="async"
                      onError={(e) => {
                        const img = e.currentTarget;
                        if (!img.dataset.fallbackUsed && movie.posterPath) {
                          img.dataset.fallbackUsed = "1";
                          img.src = buildImageUrl(movie.posterPath, "w500");
                        }
                      }}
                      className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-[1.03]"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0A0B0F] via-[#0A0B0F]/20 to-transparent" />
                    <div className="absolute top-3.5 left-3.5 px-3 py-1 rounded-full bg-[#0A0B0F]/75 backdrop-blur-md text-[10px] uppercase tracking-[0.18em] text-[#00D664] font-medium">
                      {idx === 0 ? "Featured Study • Widescreen" : "Featured Composition"}
                    </div>
                    <div className="absolute inset-x-0 bottom-0 p-5 sm:p-6 flex items-end justify-between gap-4">
                      <div className="min-w-0">
                        <h3 className="font-heading text-lg sm:text-2xl font-bold text-[#F3F4F6] group-hover:text-[#00D664] transition-colors truncate">
                          {movie.title}
                        </h3>
                        <p className="text-xs text-[#9CA3AF]">
                          {movie.year} • {movie.genres.slice(0, 2).join(" / ")}
                        </p>
                      </div>
                    </div>
                  </Link>
                  <button
                    type="button"
                    onClick={() => onQuickSave(movie)}
                    aria-label={`Add ${movie.title} to watchlist`}
                    className="absolute bottom-5 right-5 z-10 min-h-[34px] px-3.5 rounded-full bg-[#0A0B0F]/80 backdrop-blur-md hover:bg-[#00D664] hover:text-[#050806] text-xs font-medium text-[#F3F4F6] border border-white/[0.1] inline-flex items-center gap-1.5 transition cursor-pointer"
                  >
                    <Bookmark className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Save</span>
                  </button>
                </article>
              );
            })}
          </div>
        )}

        {/* True Multi-Column Pinterest Staggered Masonry (Zero vertical row gaps) */}
        <div className="columns-2 md:columns-3 lg:columns-4 gap-4 sm:gap-6">
          {staggeredPins.map((movie, idx) => {
            const ratio = PIN_RATIOS[idx % PIN_RATIOS.length];
            const isLandscape = ratio === "16/9";
            const imgSrc = buildImageUrl(
              isLandscape ? movie.backdropPath : movie.posterPath,
              isLandscape ? "w780" : "w500"
            );
            const aspectClass =
              ratio === "16/9" ? "aspect-video" : ratio === "4/5" ? "aspect-[4/5]" : "aspect-[2/3]";

            return (
              <article
                key={`pin-${movie.id}-${idx}`}
                className="break-inside-avoid mb-4 sm:mb-6 group relative rounded-2xl overflow-hidden bg-[#101118] landing-poster-surface"
              >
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
                      className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-[1.04]"
                    />
                  ) : (
                    <div className="w-full h-full grid place-items-center bg-[#161822]">
                      <Film className="w-6 h-6 text-[#9CA3AF]/40" aria-hidden="true" />
                    </div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0A0B0F] via-[#0A0B0F]/20 to-transparent opacity-85 group-hover:opacity-95 transition-opacity" />
                  <span className="absolute top-3 left-3 px-2.5 py-0.5 rounded-full bg-[#0A0B0F]/75 backdrop-blur-md text-[10px] font-medium uppercase tracking-[0.14em] text-[#9CA3AF]">
                    {PIN_ANNOTATIONS[idx % PIN_ANNOTATIONS.length]}
                  </span>
                </Link>

                <div className="p-3.5 sm:p-4 flex items-end justify-between gap-2">
                  <div className="min-w-0">
                    <Link
                      href={`/movie/${movie.id}`}
                      className="block font-heading text-xs sm:text-sm font-semibold text-[#F3F4F6] group-hover:text-[#00D664] transition-colors truncate"
                    >
                      {movie.title}
                    </Link>
                    <p className="text-[11px] text-[#9CA3AF] truncate">
                      {movie.year} • {movie.genres[0]}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => onQuickSave(movie)}
                    aria-label={`Add ${movie.title} to watchlist`}
                    className="shrink-0 min-h-[32px] px-2.5 rounded-full bg-white/[0.06] hover:bg-[#00D664] hover:text-[#050806] text-[11px] font-medium text-[#F3F4F6] inline-flex items-center gap-1 transition cursor-pointer"
                  >
                    <Bookmark className="w-3 h-3" aria-hidden="true" />
                    <span className="hidden sm:inline">Save</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
