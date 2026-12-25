"use client";

import * as React from "react";
import {
  ArrowUpRight,
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Film,
  Heart,
  Star,
} from "lucide-react";
import {
  INDIAN_TABS,
  getGenres,
  getLangLabel,
} from "@/components/discover/discover-cinema-shared";
import { getTmdbImageUrl } from "@/lib/image-util";
import { getCompositeKey, isTvSeries } from "@/lib/media-identity";
import { getVerifiedExternalRatings } from "@/lib/external-ratings";
import { cn, formatYear } from "@/lib/utils";
import type { Movie } from "@/types";

export interface DiscoverIndianExhibitionProps {
  movies: Movie[];
  indianLang: string;
  onSelectIndianLang: (code: string) => void;
  isLoading: boolean;
  watchlistMap: Record<string, Movie>;
  libraryMap: Record<string, Movie>;
  onOpenDetail: (movie: Movie) => void;
  onToggleWatchlist: (movie: Movie) => void;
  onToggleFavorite: (movie: Movie) => void;
}

function formatRuntimeMeta(movie: Movie): string {
  if (isTvSeries(movie)) return "Series";
  if (typeof movie.runtime === "number" && movie.runtime > 0) return `${movie.runtime} min`;
  return "Feature";
}

function getHeroUrl(movie: Movie): string | null {
  return (
    (movie.backdrop_path ? getTmdbImageUrl(movie.backdrop_path, "w1280") : null) ||
    (movie.poster_path ? getTmdbImageUrl(movie.poster_path, "w780") : null)
  );
}

function getPosterUrl(movie: Movie): string | null {
  return (
    (movie.poster_path ? getTmdbImageUrl(movie.poster_path, "w500") : null) ||
    (movie.backdrop_path ? getTmdbImageUrl(movie.backdrop_path, "w780") : null)
  );
}

/**
 * Redesigned Indian Cinema Retrospective Gallery.
 * Preserves the exact "Indian Cinema" + native script heading & typography while
 * replacing the boxed 6-pill dock and lopsided 5+3 grid with:
 * 1. Full-width hairline 6-industry underline tabs (All Indian, Tamil, Malayalam, Telugu, Hindi, Kannada)
 * 2. A full-width widescreen panoramic feature banner
 * 3. A balanced, borderless 4-column Criterion-style exhibition poster gallery
 */
export function DiscoverIndianExhibition({
  movies,
  indianLang,
  onSelectIndianLang,
  isLoading,
  watchlistMap,
  libraryMap,
  onOpenDetail,
  onToggleWatchlist,
  onToggleFavorite,
}: DiscoverIndianExhibitionProps) {
  const [pageOffset, setPageOffset] = React.useState(0);
  const [failedImages, setFailedImages] = React.useState<Record<string, boolean>>({});
  const [featuredOverrideKey, setFeaturedOverrideKey] = React.useState<string | null>(null);

  React.useEffect(() => {
    setPageOffset(0);
    setFeaturedOverrideKey(null);
  }, [indianLang]);

  const activeTab = INDIAN_TABS.find((t) => t.code === indianLang) || INDIAN_TABS[0];
  const total = movies.length;
  const pageSize = Math.min(5, total);
  const canPage = total > 5;

  const pageItems = React.useMemo(() => {
    if (total === 0) return [];
    const out: Movie[] = [];
    for (let i = 0; i < pageSize; i++) {
      out.push(movies[(pageOffset + i) % total]);
    }
    return out;
  }, [movies, pageOffset, pageSize, total]);

  const lead =
    (featuredOverrideKey
      ? pageItems.find((m) => getCompositeKey(m) === featuredOverrideKey)
      : null) ||
    pageItems[0] ||
    null;

  const galleryItems = React.useMemo(() => {
    if (!lead) return [];
    const lk = getCompositeKey(lead);
    const rest = pageItems.filter((m) => getCompositeKey(m) !== lk);
    return rest.slice(0, 4);
  }, [pageItems, lead]);

  const leadKey = lead ? getCompositeKey(lead) : "";
  const leadHero = lead ? getHeroUrl(lead) : null;
  const leadImdb = lead ? getVerifiedExternalRatings(lead).imdb : null;
  const leadInWl = Boolean(leadKey && watchlistMap[leadKey]);
  const leadInFav = Boolean(leadKey && libraryMap[leadKey]?.is_favorite);

  const markFailed = (k: string) => {
    setFailedImages((prev) => (prev[k] ? prev : { ...prev, [k]: true }));
  };

  return (
    <section aria-label="Indian Cinema" data-testid="indian-cinema-exhibition" className="w-full">
      {/* ── Preserved Heading & Native Script Typography ── */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-5">
        <div>
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h2 className="font-heading text-2xl sm:text-3xl font-extrabold tracking-tight text-[#F4F5F7]">
              Indian Cinema
            </h2>
            <span
              className="text-base sm:text-lg font-bold transition-colors"
              style={{ color: activeTab.accent }}
            >
              {activeTab.script}
            </span>
          </div>
          <p className="mt-1 text-xs sm:text-[13px] text-[#8D969E]">
            {activeTab.note}
          </p>
        </div>

        {canPage && (
          <div className="flex items-center gap-2 shrink-0">
            <span className="text-[11px] font-medium tabular-nums text-[#6E7780] mr-1">
              {String(Math.floor(pageOffset / 5) + 1).padStart(2, "0")} /{" "}
              {String(Math.ceil(total / 5)).padStart(2, "0")}
            </span>
            <button
              type="button"
              aria-label={`Previous ${activeTab.label} selection`}
              onClick={() => {
                setFeaturedOverrideKey(null);
                setPageOffset((prev) => (prev - 5 + total * 5) % total);
              }}
              className="grid h-9 w-9 place-items-center rounded-full bg-white/[0.06] text-[#CBD2D9] hover:bg-[#F4F5F7] hover:text-[#0A0B0F] transition-colors cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              aria-label={`Next ${activeTab.label} selection`}
              onClick={() => {
                setFeaturedOverrideKey(null);
                setPageOffset((prev) => (prev + 5) % total);
              }}
              className="grid h-9 w-9 place-items-center rounded-full bg-white/[0.06] text-[#CBD2D9] hover:bg-[#F4F5F7] hover:text-[#0A0B0F] transition-colors cursor-pointer"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>

      {/* ── Full-Width Borderless Hairline 6-Industry Selector (Zero Box Container) ── */}
      <nav
        aria-label="Indian Cinema Languages"
        data-testid="indian-cinema-tabs"
        className="w-full flex overflow-x-auto no-scrollbar lg:grid lg:grid-cols-6 border-b border-white/[0.08] mb-6"
      >
        {INDIAN_TABS.map((tab) => {
          const active = indianLang === tab.code;
          return (
            <button
              key={tab.code}
              type="button"
              aria-pressed={active}
              data-testid={`indian-tab-${tab.code}`}
              onClick={() => onSelectIndianLang(tab.code)}
              className={cn(
                "group relative flex-none lg:flex-1 flex items-center justify-center lg:justify-between gap-2.5 px-4 py-3 text-left whitespace-nowrap border-b-2 -mb-[1px] transition-colors cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px]",
                active ? "text-[#F4F5F7]" : "text-[#8D969E] hover:text-[#E5E7EB]"
              )}
              style={{
                borderBottomColor: active ? tab.accent : "transparent",
              }}
            >
              <div className="min-w-0">
                <div className="text-[13px] font-bold leading-tight truncate">
                  {tab.label}
                </div>
                <div className="hidden sm:block text-[10px] text-[#6E7780] mt-0.5 truncate">
                  {tab.tag}
                </div>
              </div>
              <span
                className="text-sm font-bold shrink-0 transition-opacity"
                style={{
                  color: tab.accent,
                  opacity: active ? 1 : 0.45,
                }}
              >
                {tab.script}
              </span>
            </button>
          );
        })}
      </nav>

      {/* ── Loading Skeleton ── */}
      {isLoading && !lead ? (
        <div className="space-y-6 animate-pulse">
          <div className="h-[340px] w-full rounded-[26px] bg-[#121716]" />
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-5">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="aspect-[2/3] rounded-2xl bg-[#111514]" />
            ))}
          </div>
        </div>
      ) : lead ? (
        <div className={cn("space-y-7 transition-opacity duration-200", isLoading && "opacity-75")}>
          {/* 1. Full-Width Panoramic Feature Banner */}
          <article
            data-testid="indian-feature-banner"
            role="button"
            tabIndex={0}
            onClick={(e) => {
              if ((e.target as HTMLElement)?.closest("button, a")) return;
              onOpenDetail(lead);
            }}
            onKeyDown={(e) => {
              if (e.target !== e.currentTarget) return;
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onOpenDetail(lead);
              }
            }}
            className="group relative w-full min-h-[320px] sm:min-h-[370px] rounded-[26px] overflow-hidden bg-[#0D1110] cursor-pointer shadow-[0_28px_80px_-34px_rgba(0,0,0,0.92)]"
          >
            {/* Full-Bleed Widescreen Right-Weighted Artwork */}
            <div className="absolute inset-0">
              {leadHero && !failedImages[`ind-h:${leadKey}`] ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  key={`ind-h:${leadKey}`}
                  src={leadHero}
                  alt={lead.title}
                  loading="eager"
                  decoding="async"
                  onError={() => markFailed(`ind-h:${leadKey}`)}
                  className="h-full w-full object-cover object-center transition-transform duration-700 ease-out group-hover:scale-[1.03] motion-reduce:transition-none"
                />
              ) : (
                <div className="h-full w-full grid place-items-center bg-[#141918] text-[#6E7780]">
                  <Film className="h-10 w-10 opacity-40" />
                </div>
              )}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0"
                style={{
                  background:
                    "linear-gradient(90deg, rgba(10,12,11,0.96) 0%, rgba(10,12,11,0.84) 36%, rgba(10,12,11,0.28) 68%, rgba(10,12,11,0.12) 100%), linear-gradient(180deg, rgba(10,12,11,0.18) 0%, rgba(10,12,11,0.08) 50%, rgba(10,12,11,0.82) 100%)",
                }}
              />
            </div>

            {/* Subtle top accent bar matching selected Indian language */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-[2px]"
              style={{
                background: `linear-gradient(90deg, ${activeTab.accent} 0%, transparent 55%)`,
              }}
            />

            <div className="relative z-10 flex h-full min-h-[320px] sm:min-h-[370px] flex-col justify-between p-6 sm:p-9 lg:p-11 max-w-2xl">
              <div className="flex flex-wrap items-center gap-2.5 text-[10.5px] font-semibold uppercase tracking-[0.22em] text-[#E6ECE9]/90">
                <span style={{ color: activeTab.accent }}>{getLangLabel(lead)}</span>
                {getGenres(lead, 2).length > 0 && (
                  <>
                    <span className="opacity-35">·</span>
                    <span className="text-[#CBD2D9]">{getGenres(lead, 2).join("  ·  ")}</span>
                  </>
                )}
              </div>

              <div className="space-y-3 pt-10">
                <h3 className="font-heading text-3xl sm:text-4xl lg:text-[44px] font-extrabold tracking-[-0.025em] text-[#F4F5F7] leading-[1.04] line-clamp-2">
                  {lead.title}
                </h3>

                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs sm:text-[13px] text-[#CBD2D9] tabular-nums">
                  <span>{formatYear(lead.release_date) || "Cinema"}</span>
                  <span className="opacity-35">·</span>
                  <span>{formatRuntimeMeta(lead)}</span>
                  {leadImdb && (
                    <>
                      <span className="opacity-35">·</span>
                      <span className="inline-flex items-center gap-1 font-semibold text-[#F4F5F7]">
                        <Star className="h-3.5 w-3.5 text-[#F5B942]" fill="currentColor" />
                        <span>IMDb {leadImdb.scoreText}</span>
                      </span>
                    </>
                  )}
                </div>

                {lead.overview && (
                  <p className="font-serif italic text-[17px] sm:text-[19px] text-[#E6ECE9]/90 leading-[1.45] line-clamp-2">
                    &ldquo;{lead.overview}&rdquo;
                  </p>
                )}

                <div className="pt-2 flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => onOpenDetail(lead)}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#F4F5F7] px-5 py-2.5 text-xs font-extrabold text-[#0A0B0F] hover:bg-white transition-colors cursor-pointer"
                  >
                    <span>Explore Film</span>
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-pressed={leadInWl}
                    aria-label={leadInWl ? `Remove ${lead.title} from Watchlist` : `Add ${lead.title} to Watchlist`}
                    onClick={() => onToggleWatchlist(lead)}
                    className={cn(
                      "grid h-10 w-10 place-items-center rounded-full backdrop-blur-md transition-colors cursor-pointer",
                      leadInWl
                        ? "bg-[#00C878]/20 text-[#00C878]"
                        : "bg-white/[0.08] text-[#F4F5F7] hover:bg-white/[0.16]"
                    )}
                  >
                    <Bookmark className="h-4 w-4" fill={leadInWl ? "currentColor" : "none"} />
                  </button>
                  <button
                    type="button"
                    aria-pressed={leadInFav}
                    aria-label={leadInFav ? `Remove ${lead.title} from Favorites` : `Add ${lead.title} to Favorites`}
                    onClick={() => onToggleFavorite(lead)}
                    className={cn(
                      "grid h-10 w-10 place-items-center rounded-full backdrop-blur-md transition-colors cursor-pointer",
                      leadInFav
                        ? "bg-[#00C878]/20 text-[#00C878]"
                        : "bg-white/[0.08] text-[#F4F5F7] hover:bg-white/[0.16]"
                    )}
                  >
                    <Heart className="h-4 w-4" fill={leadInFav ? "currentColor" : "none"} />
                  </button>
                </div>
              </div>
            </div>
          </article>

          {/* 2. Balanced 4-Column Criterion-Style Exhibition Poster Wall */}
          {galleryItems.length > 0 && (
            <div
              data-testid="indian-exhibition-grid"
              className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6"
            >
              {galleryItems.map((item, idx) => {
                const ck = getCompositeKey(item);
                const pUrl = getPosterUrl(item);
                const imdb = getVerifiedExternalRatings(item).imdb;
                const inWl = Boolean(watchlistMap[ck]);
                const inFav = Boolean(libraryMap[ck]?.is_favorite);
                const num = String(idx + 2).padStart(2, "0");
                const genres = getGenres(item, 1);

                return (
                  <article
                    key={ck}
                    role="button"
                    tabIndex={0}
                    data-testid={`indian-gallery-card-${idx}`}
                    onClick={(e) => {
                      if ((e.target as HTMLElement)?.closest("button, a")) return;
                      onOpenDetail(item);
                    }}
                    onKeyDown={(e) => {
                      if (e.target !== e.currentTarget) return;
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        onOpenDetail(item);
                      }
                    }}
                    className="group flex flex-col gap-3 cursor-pointer"
                  >
                    {/* Crisp 2:3 Borderless Poster */}
                    <div className="relative aspect-[2/3] w-full rounded-2xl overflow-hidden bg-[#121615] shadow-[0_20px_48px_-22px_rgba(0,0,0,0.9)]">
                      {pUrl && !failedImages[`ind-p:${ck}`] ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          key={`ind-p:${ck}`}
                          src={pUrl}
                          alt={item.title}
                          loading="eager"
                          decoding="async"
                          onError={() => markFailed(`ind-p:${ck}`)}
                          className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04] motion-reduce:transition-none"
                        />
                      ) : (
                        <div className="h-full w-full grid place-items-center text-[#6E7780]">
                          <Film className="h-7 w-7 opacity-40" />
                        </div>
                      )}

                      {/* Borderless hover/touch Watchlist & Heart actions */}
                      <div className="absolute top-2.5 right-2.5 z-10 flex items-center gap-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100 transition-opacity">
                        <button
                          type="button"
                          aria-pressed={inWl}
                          aria-label={inWl ? `Remove ${item.title} from Watchlist` : `Add ${item.title} to Watchlist`}
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleWatchlist(item);
                          }}
                          className={cn(
                            "grid h-8 w-8 place-items-center rounded-full backdrop-blur-md cursor-pointer",
                            inWl ? "bg-[#00C878]/25 text-[#00C878]" : "bg-black/55 text-[#F4F5F7] hover:bg-black/75"
                          )}
                        >
                          <Bookmark className="h-3.5 w-3.5" fill={inWl ? "currentColor" : "none"} />
                        </button>
                        <button
                          type="button"
                          aria-pressed={inFav}
                          aria-label={inFav ? `Remove ${item.title} from Favorites` : `Add ${item.title} to Favorites`}
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleFavorite(item);
                          }}
                          className={cn(
                            "grid h-8 w-8 place-items-center rounded-full backdrop-blur-md cursor-pointer",
                            inFav ? "bg-[#00C878]/25 text-[#00C878]" : "bg-black/55 text-[#F4F5F7] hover:bg-black/75"
                          )}
                        >
                          <Heart className="h-3.5 w-3.5" fill={inFav ? "currentColor" : "none"} />
                        </button>
                      </div>

                      {/* Subtle preview-in-banner trigger on desktop hover */}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setFeaturedOverrideKey(ck);
                        }}
                        className="hidden sm:inline-flex items-center gap-1 absolute bottom-2.5 left-2.5 rounded-full bg-black/65 backdrop-blur-md px-2.5 py-1 text-[10px] font-semibold text-[#F4F5F7] opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                      >
                        <span>Spotlight</span>
                      </button>
                    </div>

                    {/* Editorial Index + Metadata Below Poster */}
                    <div className="flex items-start gap-3 px-0.5">
                      <span
                        className="font-serif italic text-xl leading-none tabular-nums shrink-0 pt-0.5"
                        style={{ color: activeTab.accent, opacity: 0.78 }}
                      >
                        {num}
                      </span>
                      <div className="min-w-0 flex-1">
                        <h4 className="font-heading text-sm sm:text-[15px] font-bold text-[#F4F5F7] leading-snug truncate group-hover:text-white">
                          {item.title}
                        </h4>
                        <div className="mt-0.5 flex items-center justify-between gap-2 text-[11px] text-[#8D969E] tabular-nums">
                          <span className="truncate">
                            {[getLangLabel(item), formatYear(item.release_date), genres[0]]
                              .filter(Boolean)
                              .join(" · ")}
                          </span>
                          {imdb && (
                            <span className="shrink-0 inline-flex items-center gap-0.5 font-semibold text-[#F4F5F7]">
                              <Star className="h-3 w-3 text-[#F5B942]" fill="currentColor" />
                              <span>{imdb.scoreText}</span>
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      ) : null}
    </section>
  );
}
