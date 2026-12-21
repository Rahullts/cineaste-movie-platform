"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, ArrowUpRight, Film, Loader2, Sparkles } from "lucide-react";
import { buildImageUrl, normalizeLandingMovie, type LandingMovieItem } from "@/lib/landing-catalog";

interface DiscoveryShowcaseProps {
  trending: LandingMovieItem[];
  criticallyAcclaimed: LandingMovieItem[];
  hiddenGems: LandingMovieItem[];
  comingSoon: LandingMovieItem[];
  indianCinema: LandingMovieItem[];
}

type CategoryKey = "trending" | "acclaimed" | "gems" | "upcoming" | "indian";

const CATEGORIES: Array<{ id: CategoryKey; label: string; subtitle: string }> = [
  { id: "trending", label: "Trending Now", subtitle: "Weekly momentum across global screens" },
  { id: "acclaimed", label: "Critically Acclaimed", subtitle: "High-consensus works backed by deep craft" },
  { id: "gems", label: "Hidden Gems", subtitle: "Quieter discoveries off the main algorithmic path" },
  { id: "upcoming", label: "Coming Soon", subtitle: "Upcoming releases tracked in your queue early" },
  { id: "indian", label: "Popular Indian Cinema", subtitle: "Tamil, Telugu, Malayalam, Kannada & Hindi highlights" },
];

const INDIAN_LANGUAGES = [
  { code: "all", label: "All Indian" },
  { code: "ta", label: "Tamil" },
  { code: "te", label: "Telugu" },
  { code: "ml", label: "Malayalam" },
  { code: "kn", label: "Kannada" },
  { code: "hi", label: "Hindi" },
] as const;

export function DiscoveryShowcase({
  trending,
  criticallyAcclaimed,
  hiddenGems,
  comingSoon,
  indianCinema,
}: DiscoveryShowcaseProps) {
  const [activeCategory, setActiveCategory] = React.useState<CategoryKey>("trending");
  const [hasSwitchedTab, setHasSwitchedTab] = React.useState(false);
  const [indianLang, setIndianLang] = React.useState<string>("all");
  const [indianCache, setIndianCache] = React.useState<Record<string, LandingMovieItem[]>>({
    all: indianCinema,
  });
  const [isLoadingLang, setIsLoadingLang] = React.useState(false);

  const shelfRef = React.useRef<HTMLDivElement | null>(null);

  const selectIndianLanguage = async (code: string) => {
    setHasSwitchedTab(true);
    setIndianLang(code);
    setActiveCategory("indian");
    if (indianCache[code]?.length) return;

    setIsLoadingLang(true);
    try {
      const res = await fetch("/api/tmdb", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "discover",
          language: code,
          sort_by: "popularity.desc",
          min_votes: 20,
          page: 1,
        }),
      });
      if (!res.ok) throw new Error("Failed to load language slice");
      const data = await res.json();
      const raw = Array.isArray(data?.results) ? data.results : [];
      const mapped = raw
        .map(normalizeLandingMovie)
        .filter((x: LandingMovieItem | null): x is LandingMovieItem => Boolean(x));

      if (mapped.length > 0) {
        setIndianCache((prev) => ({ ...prev, [code]: mapped.slice(0, 12) }));
      }
    } catch {
      // Preserve SSR indianCinema fallback gracefully
    } finally {
      setIsLoadingLang(false);
    }
  };

  const activeMovies: LandingMovieItem[] = React.useMemo(() => {
    switch (activeCategory) {
      case "acclaimed":
        return criticallyAcclaimed;
      case "gems":
        return hiddenGems;
      case "upcoming":
        return comingSoon;
      case "indian":
        return indianCache[indianLang] || indianCinema;
      case "trending":
      default:
        return trending;
    }
  }, [activeCategory, criticallyAcclaimed, hiddenGems, comingSoon, indianCache, indianLang, indianCinema, trending]);

  const leadMovie = activeMovies[0] || trending[0];
  const shelfMovies = activeMovies.slice(1, 11);
  const currentMeta = CATEGORIES.find((c) => c.id === activeCategory) || CATEGORIES[0];

  return (
    <section
      id="discover-showcase"
      className="landing-petal-stage relative py-20 sm:py-28 bg-[#132238] text-[#FAF8F5] border-t border-white/[0.08] overflow-clip"
    >
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div
          className="landing-color-glow top-1/4 -left-24 absolute w-[460px] h-[460px] opacity-25"
          style={{ background: "radial-gradient(circle, #38BDF8 0%, transparent 72%)" }}
        />
      </div>
      <div className="relative z-10 max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 space-y-10">
        {/* Header & Category Navigation */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[#7DD3FC]">
              Plate IV — Midnight Discovery Room
            </p>
            <h2
              className="text-[#FAF8F5] leading-[1.02]"
              style={{ fontSize: "clamp(2rem, 1.4rem + 2.2vw, 3.4rem)" }}
            >
              <span className="block font-heading font-bold tracking-[-0.03em]">
                THERE&apos;S ALWAYS ANOTHER FILM
              </span>
              <span className="block font-cinematic italic font-medium text-[#7DD3FC] mt-1">
                TO FALL IN LOVE WITH.
              </span>
            </h2>
          </div>

          <Link
            href="/discover"
            className="self-start lg:self-end inline-flex items-center gap-1.5 min-h-[40px] px-4 rounded-md bg-[#7DD3FC] hover:bg-[#38BDF8] text-xs font-semibold text-[#08090F] transition whitespace-nowrap"
          >
            <span>Open Live TMDB Discover</span>
            <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
          </Link>
        </div>

        {/* Sharp Architectural Category Tabs + Indian Language Selector */}
        <div className="space-y-3">
          <div
            className="flex flex-nowrap overflow-x-auto landing-no-scrollbar items-center gap-2 pb-1"
            role="tablist"
            aria-label="Discovery film categories"
          >
            {CATEGORIES.map((cat) => {
              const active = activeCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    setHasSwitchedTab(true);
                    setActiveCategory(cat.id);
                    if (shelfRef.current) shelfRef.current.scrollLeft = 0;
                  }}
                  className={`shrink-0 whitespace-nowrap min-h-[38px] px-4 rounded-md text-xs font-medium transition cursor-pointer ${
                    active
                      ? "bg-[#7DD3FC] text-[#08090F] font-semibold shadow-sm"
                      : "border border-white/15 text-[#D6D0C4] hover:border-[#7DD3FC]/60 hover:text-[#FAF8F5]"
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>

          {activeCategory === "indian" && (
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="text-[11px] uppercase tracking-[0.18em] text-[#93C5FD] pr-1">
                Regional Languages:
              </span>
              {INDIAN_LANGUAGES.map((lang) => {
                const active = indianLang === lang.code;
                return (
                  <button
                    key={lang.code}
                    type="button"
                    aria-pressed={active}
                    onClick={() => void selectIndianLanguage(lang.code)}
                    className={`min-h-[32px] px-3 rounded-md text-xs font-medium transition cursor-pointer ${
                      active
                        ? "bg-[#E2A83C] text-[#111115] font-semibold"
                        : "border border-white/15 text-[#D6D0C4] hover:text-[#FAF8F5] hover:border-white/35"
                    }`}
                  >
                    {lang.label}
                  </button>
                );
              })}
              {isLoadingLang && (
                <span className="inline-flex items-center gap-1.5 text-xs text-[#E2A83C] pl-1">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                  <span>Loading regional index…</span>
                </span>
              )}
            </div>
          )}
        </div>

        {/* Lead Film Still Panel */}
        {leadMovie && (
          <div className="landing-card-rise landing-spotlight-host grid grid-cols-1 lg:grid-cols-12 gap-0 items-stretch rounded-xl overflow-hidden bg-[#1D304D] border border-white/[0.1] shadow-2xl">
            <div className="landing-spotlight-rim" aria-hidden="true" />
            <Link
              href={`/movie/${leadMovie.id}`}
              className="lg:col-span-7 relative aspect-[16/9] w-full overflow-hidden bg-[#182238] group"
            >
              <img
                src={buildImageUrl(leadMovie.backdropPath, "w780")}
                alt={`${leadMovie.title} widescreen still`}
                loading={hasSwitchedTab ? "eager" : "lazy"}
                decoding="async"
                onError={(e) => {
                  const img = e.currentTarget;
                  if (!img.dataset.fallbackUsed && leadMovie.posterPath) {
                    img.dataset.fallbackUsed = "1";
                    img.src = buildImageUrl(leadMovie.posterPath, "w500");
                  }
                }}
                className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-[1.03]"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-transparent via-transparent to-[#141D31]/80 hidden lg:block" />
            </Link>

            <div className="lg:col-span-5 p-6 sm:p-8 flex flex-col justify-between gap-5">
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.18em] text-[#E2A83C]">
                  <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{currentMeta.subtitle}</span>
                </div>
                <h3 className="font-heading text-2xl sm:text-3xl font-bold text-[#FAF8F5]">
                  {leadMovie.title}
                </h3>
                <p className="text-xs text-[#93C5FD]">
                  {leadMovie.year} • {leadMovie.language} • {leadMovie.genres.slice(0, 3).join(" • ")}
                </p>
                <p className="font-editorial text-sm sm:text-base text-[#D6D0C4] leading-relaxed line-clamp-3">
                  {leadMovie.overview}
                </p>
              </div>

              <div className="flex items-center justify-between gap-4 pt-3 border-t border-white/[0.1]">
                <Link
                  href={`/movie/${leadMovie.id}`}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#E2A83C] hover:underline"
                >
                  <span>Inspect Film Details</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </Link>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => shelfRef.current?.scrollBy({ left: -340, behavior: "smooth" })}
                    aria-label="Scroll discovery shelf left"
                    className="w-9 h-9 rounded-md border border-white/15 hover:bg-[#FAF8F5] hover:text-[#111115] text-[#FAF8F5] grid place-items-center transition cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => shelfRef.current?.scrollBy({ left: 340, behavior: "smooth" })}
                    aria-label="Scroll discovery shelf right"
                    className="w-9 h-9 rounded-md border border-white/15 hover:bg-[#FAF8F5] hover:text-[#111115] text-[#FAF8F5] grid place-items-center transition cursor-pointer"
                  >
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Horizontal Snapping Poster Shelf */}
        <div
          ref={shelfRef}
          tabIndex={0}
          role="region"
          aria-label={`${currentMeta.label} poster shelf`}
          style={{ touchAction: "pan-y" }}
          className="landing-shelf-focus landing-no-scrollbar flex gap-4 sm:gap-5 overflow-x-auto snap-x snap-mandatory py-2"
        >
          {shelfMovies.map((movie) => {
            const posterUrl = buildImageUrl(movie.posterPath, "w342");
            return (
              <article
                key={`${activeCategory}-${indianLang}-${movie.id}`}
                className="snap-start shrink-0 w-[165px] sm:w-[195px] group"
              >
                <Link href={`/movie/${movie.id}`} className="block space-y-2.5">
                  <div className="relative aspect-[2/3] w-full rounded-lg overflow-hidden bg-[#182238] landing-poster-surface shadow-lg">
                    {posterUrl ? (
                      <img
                        src={posterUrl}
                        alt={`${movie.title} (${movie.year})`}
                        loading={hasSwitchedTab || indianLang !== "all" ? "eager" : "lazy"}
                        decoding="async"
                        onError={(e) => {
                          const img = e.currentTarget;
                          if (!img.dataset.fallbackUsed && movie.backdropPath) {
                            img.dataset.fallbackUsed = "1";
                            img.src = buildImageUrl(movie.backdropPath, "w500");
                          }
                        }}
                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                    ) : (
                      <div className="w-full h-full grid place-items-center bg-[#182238]">
                        <Film className="w-6 h-6 text-[#93C5FD]/40" aria-hidden="true" />
                      </div>
                    )}
                    <div className="absolute inset-x-0 bottom-0 p-2.5 bg-gradient-to-t from-[#132238] via-[#132238]/40 to-transparent flex items-center justify-between text-[11px]">
                      <span className="text-[#D6D0C4]">{movie.year}</span>
                      <span className="px-2 py-0.5 rounded-sm bg-[#132238]/85 border border-white/20 text-[#7DD3FC] font-semibold text-[10px]">
                        {movie.language}
                      </span>
                    </div>
                  </div>
                  <div className="space-y-0.5 px-0.5">
                    <h3 className="text-xs sm:text-sm font-semibold text-[#FAF8F5] group-hover:text-[#E2A83C] transition-colors truncate">
                      {movie.title}
                    </h3>
                    <p className="text-[11px] text-[#93C5FD]/85 truncate">
                      {movie.genres.slice(0, 2).join(" • ")}
                    </p>
                  </div>
                </Link>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
