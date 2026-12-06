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
    <section id="discover-showcase" className="relative py-20 sm:py-28 border-t border-white/[0.06]">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 space-y-10">
        {/* Header & Category Navigation */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <p className="text-[11px] font-medium uppercase tracking-[0.24em] text-[#00D664]">
              04 — Discovery Engine
            </p>
            <h2
              className="text-[#F3F4F6] leading-[1.02]"
              style={{ fontSize: "clamp(2rem, 1.4rem + 2.2vw, 3.4rem)" }}
            >
              <span className="block font-heading font-bold tracking-[-0.03em]">
                THERE&apos;S ALWAYS ANOTHER FILM
              </span>
              <span className="block font-cinematic italic font-medium text-[#F3F4F6]/90 mt-1">
                TO FALL IN LOVE WITH.
              </span>
            </h2>
          </div>

          <Link
            href="/discover"
            className="self-start lg:self-end inline-flex items-center gap-1.5 min-h-[40px] px-4 rounded-full bg-[#101118] hover:bg-[#161822] text-xs font-medium text-[#F3F4F6] border border-white/[0.08] transition whitespace-nowrap"
          >
            <span>Open Live TMDB Discover</span>
            <ArrowUpRight className="w-3.5 h-3.5 text-[#00D664]" aria-hidden="true" />
          </Link>
        </div>

        {/* Category Pills + Optional Indian Language Filter Strip */}
        <div className="space-y-3">
          <div
            className="flex flex-wrap items-center gap-2"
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
                  className={`min-h-[38px] px-4 rounded-full text-xs font-medium transition cursor-pointer ${
                    active
                      ? "bg-[#F3F4F6] text-[#0A0B0F] font-semibold shadow-sm"
                      : "bg-[#101118] hover:bg-[#161822] text-[#9CA3AF] hover:text-[#F3F4F6] border border-white/[0.06]"
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>

          {activeCategory === "indian" && (
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="text-[11px] uppercase tracking-[0.18em] text-[#9CA3AF] pr-1">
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
                    className={`min-h-[32px] px-3 rounded-full text-xs font-medium transition cursor-pointer ${
                      active
                        ? "bg-[#00D664] text-[#050806] font-semibold"
                        : "bg-[#161822] text-[#9CA3AF] hover:text-[#F3F4F6]"
                    }`}
                  >
                    {lang.label}
                  </button>
                );
              })}
              {isLoadingLang && (
                <span className="inline-flex items-center gap-1.5 text-xs text-[#00D664] pl-1">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                  <span>Loading regional index…</span>
                </span>
              )}
            </div>
          )}
        </div>

        {/* Editorial Lead Film Backdrop Still + Info Row */}
        {leadMovie && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch rounded-2xl overflow-hidden bg-[#101118] border border-white/[0.06]">
            <Link
              href={`/movie/${leadMovie.id}`}
              className="lg:col-span-7 relative aspect-[16/9] w-full overflow-hidden bg-[#161822] group"
            >
              <img
                src={buildImageUrl(leadMovie.backdropPath, "w1280")}
                alt={`${leadMovie.title} widescreen still`}
                loading="lazy"
                decoding="async"
                className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-[1.03]"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-transparent via-transparent to-[#101118]/75 hidden lg:block" />
            </Link>

            <div className="lg:col-span-5 p-6 sm:p-8 flex flex-col justify-between gap-5">
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.18em] text-[#00D664]">
                  <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{currentMeta.subtitle}</span>
                </div>
                <h3 className="font-heading text-2xl sm:text-3xl font-bold text-[#F3F4F6]">
                  {leadMovie.title}
                </h3>
                <p className="text-xs text-[#9CA3AF]">
                  {leadMovie.year} • {leadMovie.language} • {leadMovie.genres.slice(0, 3).join(" • ")}
                </p>
                <p className="font-editorial text-sm sm:text-base text-[#F3F4F6]/80 leading-relaxed line-clamp-3">
                  {leadMovie.overview}
                </p>
              </div>

              <div className="flex items-center justify-between gap-4 pt-3 border-t border-white/[0.06]">
                <Link
                  href={`/movie/${leadMovie.id}`}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#00D664] hover:underline"
                >
                  <span>Inspect Film Details</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </Link>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => shelfRef.current?.scrollBy({ left: -340, behavior: "smooth" })}
                    aria-label="Scroll discovery shelf left"
                    className="w-9 h-9 rounded-full bg-[#161822] hover:bg-white/[0.12] text-[#F3F4F6] grid place-items-center transition cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => shelfRef.current?.scrollBy({ left: 340, behavior: "smooth" })}
                    aria-label="Scroll discovery shelf right"
                    className="w-9 h-9 rounded-full bg-[#161822] hover:bg-white/[0.12] text-[#F3F4F6] grid place-items-center transition cursor-pointer"
                  >
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Horizontal Snapping Cinema Shelf */}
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
                  <div className="relative aspect-[2/3] w-full rounded-xl overflow-hidden bg-[#101118] landing-poster-surface">
                    {posterUrl ? (
                      <img
                        src={posterUrl}
                        alt={`${movie.title} (${movie.year})`}
                        loading={hasSwitchedTab ? "eager" : "lazy"}
                        decoding="async"
                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                    ) : (
                      <div className="w-full h-full grid place-items-center bg-[#161822]">
                        <Film className="w-6 h-6 text-[#9CA3AF]/40" aria-hidden="true" />
                      </div>
                    )}
                    <div className="absolute inset-x-0 bottom-0 p-2.5 bg-gradient-to-t from-[#0A0B0F] via-[#0A0B0F]/40 to-transparent flex items-center justify-between text-[11px]">
                      <span className="text-[#9CA3AF]">{movie.year}</span>
                      <span className="px-2 py-0.5 rounded-full bg-black/50 text-[#F3F4F6] text-[10px]">
                        {movie.language}
                      </span>
                    </div>
                  </div>
                  <div className="space-y-0.5 px-0.5">
                    <h3 className="text-xs sm:text-sm font-medium text-[#F3F4F6] group-hover:text-[#00D664] transition-colors truncate">
                      {movie.title}
                    </h3>
                    <p className="text-[11px] text-[#9CA3AF] truncate">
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
