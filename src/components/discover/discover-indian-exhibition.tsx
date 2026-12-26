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
import { useDragScroll } from "@/lib/use-drag-scroll";
import { cn, formatYear } from "@/lib/utils";
import type { Movie } from "@/types";

export interface DiscoverIndianExhibitionProps {
  movies: Movie[];
  indianLang: string;
  onSelectIndianLang: (code: string) => void;
  contentType?: "everything" | "movie" | "tv";
  isLoading: boolean;
  watchlistMap: Record<string, Movie>;
  libraryMap: Record<string, Movie>;
  onOpenDetail: (movie: Movie) => void;
  onToggleWatchlist: (movie: Movie) => void;
  onToggleFavorite: (movie: Movie) => void;
}

function getPosterUrl(movie: Movie): string | null {
  return (
    (movie.poster_path ? getTmdbImageUrl(movie.poster_path, "w342") : null) ||
    (movie.backdrop_path ? getTmdbImageUrl(movie.backdrop_path, "w500") : null)
  );
}

/**
 * Compact, Borderless Indian Cinema & Series Exhibition.
 * - Supports 100% Indian Movies + Indian TV Series across Tamil, Malayalam, Telugu, Hindi & Kannada.
 * - Compact 6-column poster gallery (reduced poster scale vs. oversized banner + 4-col grid;
 *   zero hero-card duplication with Section 1).
 * - Preserves native script headings, language tabs, pagination, resting details, and hover overlay.
 */
export function DiscoverIndianExhibition({
  movies,
  indianLang,
  onSelectIndianLang,
  contentType = "everything",
  isLoading,
  watchlistMap,
  libraryMap,
  onOpenDetail,
  onToggleWatchlist,
  onToggleFavorite,
}: DiscoverIndianExhibitionProps) {
  const [pageOffset, setPageOffset] = React.useState(0);
  const [failedImages, setFailedImages] = React.useState<Record<string, boolean>>({});
  const langTabsDrag = useDragScroll<HTMLElement>();

  React.useEffect(() => {
    setPageOffset(0);
  }, [indianLang, contentType]);

  const activeTab = INDIAN_TABS.find((t) => t.code === indianLang) || INDIAN_TABS[0];
  const total = movies.length;
  const pageSize = Math.min(6, total);
  const canPage = total > 6;

  const pageItems = React.useMemo(() => {
    if (total === 0) return [];
    const out: Movie[] = [];
    for (let i = 0; i < pageSize; i++) {
      out.push(movies[(pageOffset + i) % total]);
    }
    return out;
  }, [movies, pageOffset, pageSize, total]);

  const markFailed = (k: string) => {
    setFailedImages((prev) => (prev[k] ? prev : { ...prev, [k]: true }));
  };

  const todayIso = new Date().toISOString().slice(0, 10);

  return (
    <section aria-label="Indian Cinema" data-testid="indian-cinema-exhibition" className="w-full">
      {/* ── Heading & Native Script Typography ── */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-4">
        <div>
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h2 className="font-heading text-2xl sm:text-3xl font-extrabold tracking-tight text-[#F4F5F7]">
              {contentType === "tv" ? "Indian Series" : "Indian Cinema"}
            </h2>
            <span
              className="text-base sm:text-lg font-bold transition-colors"
              style={{ color: activeTab.accent }}
            >
              {activeTab.script}
            </span>
          </div>
          <p className="mt-1 text-xs sm:text-[13px] text-[#8D969E]">
            {contentType === "tv"
              ? "Acclaimed Indian originals and regional series across streaming and television."
              : activeTab.note}
          </p>
        </div>

        {canPage && (
          <div className="flex items-center gap-2 shrink-0">
            <span className="text-[11px] font-medium tabular-nums text-[#6E7780] mr-1">
              {String(Math.floor(pageOffset / 6) + 1).padStart(2, "0")} /{" "}
              {String(Math.ceil(total / 6)).padStart(2, "0")}
            </span>
            <button
              type="button"
              aria-label={`Previous ${activeTab.label} selection`}
              onClick={() => setPageOffset((prev) => (prev - 6 + total * 6) % total)}
              className="grid h-8 w-8 place-items-center rounded-full bg-white/[0.06] text-[#CBD2D9] hover:bg-[#F4F5F7] hover:text-[#0A0B0F] transition-colors cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              aria-label={`Next ${activeTab.label} selection`}
              onClick={() => setPageOffset((prev) => (prev + 6) % total)}
              className="grid h-8 w-8 place-items-center rounded-full bg-white/[0.06] text-[#CBD2D9] hover:bg-[#F4F5F7] hover:text-[#0A0B0F] transition-colors cursor-pointer"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>

      {/* ── Full-Width Borderless 6-Language Selector ── */}
      <nav
        ref={langTabsDrag.ref}
        {...langTabsDrag.handlers}
        aria-label="Indian Cinema Languages"
        data-testid="indian-cinema-tabs"
        className={cn(
          "w-full flex overflow-x-auto no-scrollbar lg:grid lg:grid-cols-6 gap-2 mb-5",
          langTabsDrag.className
        )}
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
                "flex-none lg:flex-1 flex items-center justify-center lg:justify-between gap-2.5 rounded-full px-4 py-2 text-left whitespace-nowrap transition-colors cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#00C878]",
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
                style={{ color: tab.accent, opacity: active ? 1 : 0.5 }}
              >
                {tab.script}
              </span>
            </button>
          );
        })}
      </nav>

      {/* ── Loading Skeleton (Compact 6-Col Scale) ── */}
      {isLoading && pageItems.length === 0 ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3.5 sm:gap-4 animate-pulse">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="space-y-2">
              <div className="aspect-[2/3] rounded-xl bg-[#111514]" />
              <div className="h-3.5 w-3/4 rounded bg-[#141918]" />
              <div className="h-3 w-full rounded bg-[#111514]" />
            </div>
          ))}
        </div>
      ) : pageItems.length === 0 ? (
        <div className="rounded-2xl bg-[#0D1119] p-6 text-center text-xs text-[#8D969E]">
          No {contentType === "tv" ? "Indian TV series" : "Indian titles"} available for {activeTab.label} right now.
        </div>
      ) : (
        <div
          data-testid="indian-exhibition-grid"
          className={cn(
            "grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3.5 sm:gap-4 transition-opacity duration-200",
            isLoading && "opacity-75"
          )}
        >
          {pageItems.map((item, idx) => {
            const ck = getCompositeKey(item);
            const pUrl = getPosterUrl(item);
            const imdb = getVerifiedExternalRatings(item).imdb;
            const inWl = Boolean(watchlistMap[ck]);
            const inFav = Boolean(libraryMap[ck]?.is_favorite);
            const genres = getGenres(item, 2);
            const yr = formatYear(item.release_date || item.first_air_date);
            const isUpcoming =
              Boolean(item.release_date || item.first_air_date) &&
              String(item.release_date || item.first_air_date).slice(0, 10) > todayIso;
            const desc =
              (item.overview || "").trim() ||
              `${getLangLabel(item)} ${genres.length > 0 ? genres.join(" / ").toLowerCase() : isTvSeries(item) ? "series" : "feature"} from Indian cinema.`;

            return (
              <article
                key={ck}
                role="button"
                tabIndex={0}
                data-testid={`indian-gallery-card-${idx}`}
                data-media-type={isTvSeries(item) ? "tv" : "movie"}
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
                className="group flex flex-col gap-2 cursor-pointer"
              >
                {/* Compact 2:3 Poster + Hover Detail Sheet */}
                <div className="relative aspect-[2/3] w-full rounded-xl overflow-hidden bg-[#121615] shadow-[0_14px_32px_-16px_rgba(0,0,0,0.82)]">
                  {pUrl && !failedImages[`ind-p:${ck}`] ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      key={`ind-p:${ck}`}
                      src={pUrl}
                      alt={item.title}
                      loading="eager"
                      decoding="async"
                      onError={() => markFailed(`ind-p:${ck}`)}
                      className="h-full w-full object-cover object-top transition-transform duration-300 ease-out group-hover:scale-[1.03] motion-reduce:transition-none"
                    />
                  ) : (
                    <div className="h-full w-full grid place-items-center text-[#6E7780]">
                      <Film className="h-6 w-6 opacity-40" />
                    </div>
                  )}

                  {/* FILM / TV badge */}
                  <span className="pointer-events-none absolute top-2 left-2 z-10 rounded-md bg-black/75 backdrop-blur-md px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-white/95">
                    {isTvSeries(item) ? "TV" : "FILM"}
                  </span>

                  {/* Hover Overlay: Genres, Rating & Synopsis */}
                  <div
                    className="pointer-events-none absolute inset-0 z-10 hidden sm:flex flex-col justify-end p-3 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity duration-200"
                    style={{
                      background:
                        "linear-gradient(180deg, rgba(10,12,11,0.18) 0%, rgba(10,12,11,0.74) 48%, rgba(10,12,11,0.96) 100%)",
                    }}
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-1 text-[9.5px] font-semibold uppercase tracking-[0.12em] text-[#E6ECE9]/90">
                        <span style={{ color: activeTab.accent }}>{getLangLabel(item)}</span>
                        {genres[0] && (
                          <>
                            <span className="opacity-35">·</span>
                            <span>{genres[0]}</span>
                          </>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 text-[11px] text-[#CBD2D9] tabular-nums">
                        {yr && <span>{yr}</span>}
                        {yr && <span className="opacity-35">·</span>}
                        {imdb ? (
                          <span className="inline-flex items-center gap-0.5 font-bold text-[#F4F5F7]">
                            <Star className="h-2.5 w-2.5 text-[#F5B942]" fill="currentColor" />
                            <span>IMDb {imdb.scoreText}</span>
                          </span>
                        ) : (
                          <span>{isUpcoming ? "Upcoming" : "Pending"}</span>
                        )}
                      </div>
                      <p className="text-[11px] leading-snug text-[#E6ECE9]/88 line-clamp-3">
                        {desc}
                      </p>
                      <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-[#CBD2D9] pt-0.5">
                        Details <ArrowUpRight className="h-2.5 w-2.5" />
                      </span>
                    </div>
                  </div>

                  {/* Borderless Watchlist & Favorite icons */}
                  <div className="absolute top-1.5 right-1.5 z-20 flex items-center gap-0.5 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100 transition-opacity">
                    <button
                      type="button"
                      aria-pressed={inWl}
                      aria-label={inWl ? `Remove ${item.title} from Watchlist` : `Add ${item.title} to Watchlist`}
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleWatchlist(item);
                      }}
                      className={cn(
                        "grid h-7 w-7 place-items-center rounded-full backdrop-blur-md cursor-pointer",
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
                        "grid h-7 w-7 place-items-center rounded-full backdrop-blur-md cursor-pointer",
                        inFav ? "bg-[#00C878]/25 text-[#00C878]" : "bg-black/55 text-[#F4F5F7] hover:bg-black/75"
                      )}
                    >
                      <Heart className="h-3.5 w-3.5" fill={inFav ? "currentColor" : "none"} />
                    </button>
                  </div>
                </div>

                {/* Compact Resting Details Below Poster */}
                <div className="space-y-0.5 px-0.5 min-w-0">
                  <div className="flex items-start justify-between gap-1.5">
                    <h4 className="font-heading text-[13px] font-bold text-[#F4F5F7] leading-snug truncate group-hover:text-white">
                      {item.title}
                    </h4>
                    {imdb ? (
                      <span className="shrink-0 inline-flex items-center gap-0.5 text-[10.5px] font-semibold text-[#F4F5F7] tabular-nums pt-0.5">
                        <Star className="h-2.5 w-2.5 text-[#F5B942]" fill="currentColor" />
                        <span>{imdb.scoreText}</span>
                      </span>
                    ) : (
                      <span className="shrink-0 text-[10px] font-medium text-[#6E7780] pt-0.5">
                        {isUpcoming ? "Soon" : "—"}
                      </span>
                    )}
                  </div>
                  <p className="text-[10.5px] text-[#8D969E] truncate tabular-nums">
                    {[getLangLabel(item), yr, genres[0]].filter(Boolean).join(" · ")}
                  </p>
                  <p className="text-[11px] leading-snug text-[#9BA4AD]/85 line-clamp-2">
                    {desc}
                  </p>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
