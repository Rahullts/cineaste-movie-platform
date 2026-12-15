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
  "35mm Archival Print",
  "Portrait Study",
  "Widescreen Still",
  "Critic Pick",
  "Midnight Study",
  "World Cinema",
  "Theatrical Frame",
  "Regional Voice",
  "Monograph Plate",
  "Director Cut",
];

export function WorldOfCinemaMasonry({ films, onQuickSave }: WorldOfCinemaMasonryProps) {
  const featuredPair = films.slice(0, 2);
  const staggeredPins = films.slice(2, 12);

  return (
    <section
      id="world-of-cinema"
      className="relative py-20 sm:py-28 bg-[#F4F0E8] text-[#111115] border-t border-[#111115]/10"
    >
      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 space-y-12">
        {/* Daylight Magazine Issue Masthead Row */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-8 border-b border-[#111115]/15">
          <div className="space-y-3 max-w-2xl">
            <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[#C43118]">
              Plate I — A World of Cinema
            </p>
            <h2
              className="text-[#111115] leading-[1.0]"
              style={{ fontSize: "clamp(2.1rem, 1.45rem + 2.3vw, 3.55rem)" }}
            >
              <span className="font-heading font-bold tracking-[-0.03em]">Visual discovery, </span>
              <span className="font-cinematic italic font-medium text-[#111115]/85">
                printed on bright film stock.
              </span>
            </h2>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-5">
            <p className="font-editorial text-sm sm:text-base text-[#4A4945] max-w-[38ch]">
              Browse posters, widescreen cinematography stills, and international discoveries in an
              editorial wall without visual noise.
            </p>
            <Link
              href="/discover"
              className="shrink-0 inline-flex items-center gap-1.5 min-h-[40px] px-4 rounded-md bg-[#111115] hover:bg-[#C43118] text-xs font-semibold text-[#FAF8F5] transition-colors whitespace-nowrap"
            >
              <span>Full Catalog</span>
              <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>

        {/* Featured Editorial Widescreen Compositions */}
        {featuredPair.length === 2 && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {featuredPair.map((movie, idx) => {
              const spanClass = idx === 0 ? "lg:col-span-7" : "lg:col-span-5";
              const stillUrl = buildImageUrl(
                idx === 0 ? movie.backdropPath : movie.posterPath,
                "w780"
              );
              const aspectClass = idx === 0 ? "aspect-[16/9]" : "aspect-[16/9] lg:aspect-[5/4]";
              return (
                <article
                  key={`feat-${movie.id}`}
                  className={`group relative rounded-lg overflow-hidden bg-[#E5DFD3] shadow-[0_24px_50px_-18px_rgba(17,17,21,0.28)] landing-poster-surface ${spanClass}`}
                >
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
                      className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-[1.03]"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#111115]/90 via-[#111115]/20 to-transparent" />
                    <div className="absolute top-3.5 left-3.5 px-2.5 py-1 rounded-sm bg-[#FAF8F5]/95 text-[10px] uppercase tracking-[0.18em] text-[#111115] font-semibold shadow-sm">
                      {idx === 0 ? "Featured Monograph • 16:9 Still" : "Archival Portrait"}
                    </div>
                    <div className="absolute inset-x-0 bottom-0 p-5 sm:p-6 pr-28">
                      <h3 className="font-heading text-lg sm:text-2xl font-bold text-[#FAF8F5] truncate">
                        {movie.title}
                      </h3>
                      <p className="text-xs text-[#E5DFD3]">
                        {movie.year} • {movie.genres.slice(0, 2).join(" / ")}
                      </p>
                    </div>
                  </Link>
                  <button
                    type="button"
                    onClick={() => onQuickSave(movie)}
                    aria-label={`Add ${movie.title} to watchlist`}
                    className="absolute bottom-5 right-5 z-10 min-h-[34px] px-3.5 rounded-md bg-[#FAF8F5] hover:bg-[#C43118] text-[#111115] hover:text-[#FAF8F5] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer shadow-md"
                  >
                    <Bookmark className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Save</span>
                  </button>
                </article>
              );
            })}
          </div>
        )}

        {/* Full-Bleed Multi-Column Pinterest Gallery (Zero boxed dark footers!) */}
        <div className="columns-2 md:columns-3 lg:columns-4 gap-5">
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
                className="break-inside-avoid mb-5 group relative rounded-lg overflow-hidden bg-[#E5DFD3] shadow-[0_18px_36px_-14px_rgba(17,17,21,0.24)] landing-poster-surface"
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
                    <div className="w-full h-full grid place-items-center bg-[#DED8CA]">
                      <Film className="w-6 h-6 text-[#4A4945]/50" aria-hidden="true" />
                    </div>
                  )}

                  <div className="absolute inset-0 bg-gradient-to-t from-[#111115]/90 via-transparent to-transparent opacity-80 group-hover:opacity-95 transition-opacity" />
                  <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-sm bg-[#FAF8F5]/90 text-[9px] font-semibold uppercase tracking-[0.14em] text-[#111115]">
                    {PIN_ANNOTATIONS[idx % PIN_ANNOTATIONS.length]}
                  </span>

                  <div className="absolute inset-x-0 bottom-0 p-3.5 pr-16">
                    <p className="font-heading text-xs sm:text-sm font-bold text-[#FAF8F5] truncate">
                      {movie.title}
                    </p>
                    <p className="text-[11px] text-[#E5DFD3] truncate">
                      {movie.year} • {movie.genres[0]}
                    </p>
                  </div>
                </Link>

                <button
                  type="button"
                  onClick={() => onQuickSave(movie)}
                  aria-label={`Add ${movie.title} to watchlist`}
                  className="absolute bottom-3 right-3 z-10 min-h-[30px] px-2.5 rounded-md bg-[#FAF8F5]/95 hover:bg-[#C43118] text-[#111115] hover:text-[#FAF8F5] text-[11px] font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer shadow"
                >
                  <Bookmark className="w-3 h-3" aria-hidden="true" />
                  <span className="hidden sm:inline">Save</span>
                </button>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
