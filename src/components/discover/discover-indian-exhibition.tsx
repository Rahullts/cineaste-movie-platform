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
 * Clean, Borderless Indian Cinema Retrospective.
 * - Zero horizontal divider lines, zero borders, zero top accent bars.
 * - Full-width borderless 6-language selector preserving exact heading & native script fonts.
 * - Rich movie details visible directly on every poster card AND on hover overlay
 *   (genres, verified IMDb rating, year, runtime, and short description).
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
    return pageItems.filter((m) => getCompositeKey(m) !== lk).slice(0, 4);
  }, [pageItems, lead]);

  const leadKey = lead ? getCompositeKey(lead) : "";
  const leadHero = lead ? getHeroUrl(lead) : null;
  const leadImdb = lead ? getVerifiedExternalRatings(lead).imdb : null;
  const leadInWl = Boolean(leadKey && watchlistMap[leadKey]);
  const leadInFav = Boolean(leadKey && libraryMap[leadKey]?.is_favorite);
  const leadGenres = lead ? getGenres(lead, 3) : [];
  const leadYear = lead ? formatYear(lead.release_date) : "";

  const markFailed = (k: string) => {
    setFailedImages((prev) => (prev[k] ? prev : { ...prev, [k]: true }));
  };

  return (
    <section aria-label="Indian Cinema" data-testid="indian-cinema-exhibition" className="w-full">
      {/* ── Preserved Heading & Native Script Typography ── */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-4">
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
              className="grid h-8 w-8 place-items-center rounded-full bg-white/[0.06] text-[#CBD2D9] hover:bg-[#F4F5F7] hover:text-[#0A0B0F] transition-colors cursor-pointer"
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
              className="grid h-8 w-8 place-items-center rounded-full bg-white/[0.06] text-[#CBD2D9] hover:bg-[#F4F5F7] hover:text-[#0A0B0F] transition-colors cursor-pointer"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>

      {/* ── Full-Width Borderless 6-Language Selector (Zero Lines, Zero Boxes) ── */}
      <nav
        aria-label="Indian Cinema Languages"
        data-testid="indian-cinema-tabs"
        className="w-full flex overflow-x-auto no-scrollbar lg:grid lg:grid-cols-6 gap-2 mb-5"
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
                "flex-none lg:flex-1 flex items-center justify-center lg:justify-between gap-2.5 rounded-full px-4 py-2.5 text-left whitespace-nowrap transition-colors cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#00C878]",
                active
                  ? "bg-white/[0.12] text-[#F4F5F7]"
                  : "bg-white/[0.03] text-[#8D969E] hover:bg-white/[0.07] hover:text-[#E5E7EB]"
              )}
            >
              <div className="min-w-0">
                <div className="text-[12.5px] font-bold leading-tight truncate">
                  {tab.label}
                </div>
                <div className="hidden sm:block text-[10px] text-[#7D8690] leading-tight truncate">
                  {tab.tag}
                </div>
              </div>
              <span
                className="text-sm font-bold shrink-0 transition-opacity"
                style={{
                  color: tab.accent,
                  opacity: active ? 1 : 0.5,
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
        <div className="space-y-5 animate-pulse">
          <div className="h-[310px] w-full rounded-2xl bg-[#121716]" />
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-5">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="space-y-2.5">
                <div className="aspect-[2/3] rounded-2xl bg-[#111514]" />
                <div className="h-4 w-3/4 rounded bg-[#141918]" />
                <div className="h-3 w-full rounded bg-[#111514]" />
              </div>
            ))}
          </div>
        </div>
      ) : lead ? (
        <div className={cn("space-y-6 transition-opacity duration-200", isLoading && "opacity-75")}>
          {/* 1. Compact, Borderless Feature Banner */}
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
            className="group relative w-full min-h-[290px] sm:min-h-[330px] rounded-2xl overflow-hidden bg-[#0D1110] cursor-pointer"
          >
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
                  className="h-full w-full object-cover object-center transition-transform duration-500 ease-out group-hover:scale-[1.02] motion-reduce:transition-none"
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
                    "linear-gradient(90deg, rgba(10,12,11,0.94) 0%, rgba(10,12,11,0.78) 40%, rgba(10,12,11,0.22) 72%, rgba(10,12,11,0.12) 100%), linear-gradient(180deg, rgba(10,12,11,0.15) 0%, rgba(10,12,11,0.08) 50%, rgba(10,12,11,0.82) 100%)",
                }}
              />
            </div>

            <div className="relative z-10 flex h-full min-h-[290px] sm:min-h-[330px] flex-col justify-between p-6 sm:p-8 lg:p-10 max-w-2xl">
              <div className="flex flex-wrap items-center gap-2 text-[10.5px] font-semibold uppercase tracking-[0.2em] text-[#E6ECE9]/90">
                <span style={{ color: activeTab.accent }}>{getLangLabel(lead)}</span>
                {leadGenres.length > 0 && (
                  <>
                    <span className="opacity-35">·</span>
                    <span className="text-[#CBD2D9]">{leadGenres.join(" · ")}</span>
                  </>
                )}
              </div>

              <div className="space-y-2.5 pt-8">
                <h3 className="font-heading text-2xl sm:text-3xl lg:text-[40px] font-extrabold tracking-[-0.02em] text-[#F4F5F7] leading-[1.06] line-clamp-2">
                  {lead.title}
                </h3>

                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs sm:text-[13px] text-[#CBD2D9] tabular-nums">
                  <span>{leadYear || "Cinema"}</span>
                  <span className="opacity-35">·</span>
                  <span>{formatRuntimeMeta(lead)}</span>
                  <span className="opacity-35">·</span>
                  {leadImdb ? (
                    <span className="inline-flex items-center gap-1 font-semibold text-[#F4F5F7]">
                      <Star className="h-3.5 w-3.5 text-[#F5B942]" fill="currentColor" />
                      <span>IMDb {leadImdb.scoreText}</span>
                    </span>
                  ) : (
                    <span className="text-[#9BA4AD]">
                      {lead.release_date && lead.release_date > new Date().toISOString().slice(0, 10)
                        ? "Upcoming"
                        : "IMDb Pending"}
                    </span>
                  )}
                </div>

                {lead.overview ? (
                  <p className="text-xs sm:text-sm text-[#E6ECE9]/88 leading-relaxed line-clamp-3">
                    {lead.overview}
                  </p>
                ) : (
                  <p className="text-xs sm:text-sm text-[#9BA4AD] leading-relaxed">
                    {getLangLabel(lead)} {leadGenres[0] ? `${leadGenres[0].toLowerCase()} ` : ""}feature from {activeTab.tag}.
                  </p>
                )}

                <div className="pt-2 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenDetail(lead);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#F4F5F7] px-4 py-2 text-xs font-extrabold text-[#0A0B0F] hover:bg-white transition-colors cursor-pointer"
                  >
                    <span>Explore Film</span>
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-pressed={leadInWl}
                    aria-label={leadInWl ? `Remove ${lead.title} from Watchlist` : `Add ${lead.title} to Watchlist`}
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleWatchlist(lead);
                    }}
                    className={cn(
                      "grid h-9 w-9 place-items-center rounded-full backdrop-blur-md transition-colors cursor-pointer",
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
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleFavorite(lead);
                    }}
                    className={cn(
                      "grid h-9 w-9 place-items-center rounded-full backdrop-blur-md transition-colors cursor-pointer",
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

          {/* 2. Borderless 4-Column Gallery with Full Movie Details (Resting + Hover Overlay) */}
          {galleryItems.length > 0 && (
            <div
              data-testid="indian-exhibition-grid"
              className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5"
            >
              {galleryItems.map((item, idx) => {
                const ck = getCompositeKey(item);
                const pUrl = getPosterUrl(item);
                const imdb = getVerifiedExternalRatings(item).imdb;
                const inWl = Boolean(watchlistMap[ck]);
                const inFav = Boolean(libraryMap[ck]?.is_favorite);
                const genres = getGenres(item, 2);
                const yr = formatYear(item.release_date);
                const isUpcoming =
                  Boolean(item.release_date) &&
                  String(item.release_date) > new Date().toISOString().slice(0, 10);
                const desc =
                  (item.overview || "").trim() ||
                  `${getLangLabel(item)} ${genres.length > 0 ? genres.join(" / ").toLowerCase() : "feature"} from Indian cinema.`;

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
                    className="group flex flex-col gap-2.5 cursor-pointer"
                  >
                    {/* Crisp 2:3 Poster + Hover Detail Sheet (Genre, Rating & Description) */}
                    <div className="relative aspect-[2/3] w-full rounded-2xl overflow-hidden bg-[#121615]">
                      {pUrl && !failedImages[`ind-p:${ck}`] ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          key={`ind-p:${ck}`}
                          src={pUrl}
                          alt={item.title}
                          loading="eager"
                          decoding="async"
                          onError={() => markFailed(`ind-p:${ck}`)}
                          className="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03] motion-reduce:transition-none"
                        />
                      ) : (
                        <div className="h-full w-full grid place-items-center text-[#6E7780]">
                          <Film className="h-7 w-7 opacity-40" />
                        </div>
                      )}

                      {/* Hover Overlay: Genres, Rating & Short Synopsis */}
                      <div
                        className="pointer-events-none absolute inset-0 z-10 hidden sm:flex flex-col justify-end p-4 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity duration-200"
                        style={{
                          background:
                            "linear-gradient(180deg, rgba(10,12,11,0.18) 0%, rgba(10,12,11,0.72) 48%, rgba(10,12,11,0.96) 100%)",
                        }}
                      >
                        <div className="space-y-1.5">
                          <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#E6ECE9]/90">
                            <span style={{ color: activeTab.accent }}>{getLangLabel(item)}</span>
                            {genres.length > 0 && (
                              <>
                                <span className="opacity-35">·</span>
                                <span>{genres.join(" / ")}</span>
                              </>
                            )}
                          </div>
                          <div className="flex items-center gap-2 text-xs text-[#CBD2D9] tabular-nums">
                            {yr && <span>{yr}</span>}
                            {yr && <span className="opacity-35">·</span>}
                            {imdb ? (
                              <span className="inline-flex items-center gap-1 font-bold text-[#F4F5F7]">
                                <Star className="h-3 w-3 text-[#F5B942]" fill="currentColor" />
                                <span>IMDb {imdb.scoreText}</span>
                              </span>
                            ) : (
                              <span>{isUpcoming ? "Upcoming" : "IMDb Pending"}</span>
                            )}
                          </div>
                          <p className="text-[11.5px] leading-relaxed text-[#E6ECE9]/88 line-clamp-4">
                            {desc}
                          </p>
                          <div className="pointer-events-auto pt-1 flex items-center gap-2">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setFeaturedOverrideKey(ck);
                              }}
                              className="rounded-full bg-white/[0.14] px-2.5 py-1 text-[10px] font-semibold text-[#F4F5F7] hover:bg-white/[0.24] transition-colors cursor-pointer"
                            >
                              Spotlight
                            </button>
                            <span className="inline-flex items-center gap-0.5 text-[10.5px] font-semibold text-[#CBD2D9]">
                              Details <ArrowUpRight className="h-3 w-3" />
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Borderless Watchlist & Favorite icons */}
                      <div className="absolute top-2.5 right-2.5 z-20 flex items-center gap-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100 transition-opacity">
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
                    </div>

                    {/* Resting Details Always Visible Below Poster (Title, Genre, Rating & Description) */}
                    <div className="space-y-1 px-0.5">
                      <div className="flex items-start justify-between gap-2">
                        <h4 className="font-heading text-sm sm:text-[15px] font-bold text-[#F4F5F7] leading-snug truncate group-hover:text-white">
                          {item.title}
                        </h4>
                        {imdb ? (
                          <span className="shrink-0 inline-flex items-center gap-0.5 text-[11px] font-semibold text-[#F4F5F7] tabular-nums pt-0.5">
                            <Star className="h-3 w-3 text-[#F5B942]" fill="currentColor" />
                            <span>{imdb.scoreText}</span>
                          </span>
                        ) : (
                          <span className="shrink-0 text-[10px] font-medium text-[#6E7780] pt-0.5">
                            {isUpcoming ? "Soon" : "—"}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-[#8D969E] truncate tabular-nums">
                        {[getLangLabel(item), yr, genres.join(", ")].filter(Boolean).join(" · ")}
                      </p>
                      <p className="text-[11.5px] leading-snug text-[#9BA4AD]/90 line-clamp-2">
                        {desc}
                      </p>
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
