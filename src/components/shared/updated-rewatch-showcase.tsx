"use client";

import * as React from "react";
import { Bookmark, BookmarkCheck, Film, Heart, Repeat, Sparkles, Tv } from "lucide-react";
import { getVerifiedExternalRatings } from "@/lib/external-ratings";
import { useExternalRatingsMap } from "@/lib/use-external-ratings";
import { getCompositeKey, isTvSeries } from "@/lib/media-identity";
import { getMovieLanguageLabel } from "@/lib/library-metadata";
import { cn, formatYear } from "@/lib/utils";
import type { UpdatedAndRewatchPools } from "@/lib/updated-rewatch-service";
import type { Movie } from "@/types";

export type ShowcaseTabId =
  | "updated_movies"
  | "updated_series"
  | "rewatch_movies"
  | "rewatch_series";

const SHOWCASE_TABS: {
  id: ShowcaseTabId;
  label: string;
  caption: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  {
    id: "updated_movies",
    label: "Updated Movies",
    caption: "Fresh theatrical & streaming films released in 2025–2026",
    icon: Sparkles,
  },
  {
    id: "updated_series",
    label: "New TV Series",
    caption: "Current & recently premiered series (2025–2026)",
    icon: Tv,
  },
  {
    id: "rewatch_movies",
    label: "High Repeat Value",
    caption: "Crowd-loved modern & classic movies with strong rewatch appeal",
    icon: Repeat,
  },
  {
    id: "rewatch_series",
    label: "Rewatchable Series",
    caption: "Acclaimed, endlessly rewatchable television favorites",
    icon: Repeat,
  },
];

export interface UpdatedRewatchShowcaseProps {
  pools: UpdatedAndRewatchPools | null;
  isLoading: boolean;
  watchlistMap: Record<string, Movie>;
  libraryMap: Record<string, Movie>;
  onOpenDetail: (movie: Movie) => void;
  onToggleWatchlist: (movie: Movie) => void;
  onToggleFavorite: (movie: Movie) => void;
  sectionIndexLabel?: string;
  limit?: number;
  gridCols?: "5" | "6";
  showRankBadge?: boolean;
  className?: string;
}

/**
 * Shared borderless editorial showcase mounted on BOTH Dashboard and Discover.
 * Displays fresh 2025–2026 Movies/Series and High Repeat-Value Rewatchables with
 * dual verified IMDb + Letterboxd rating slots (10-point scale; zero TMDB vote_average).
 * Supports Dashboard Top 10 mode (`limit={10} gridCols="5" showRankBadge`).
 */
export function UpdatedRewatchShowcase({
  pools,
  isLoading,
  watchlistMap,
  libraryMap,
  onOpenDetail,
  onToggleWatchlist,
  onToggleFavorite,
  sectionIndexLabel,
  limit = 12,
  gridCols = "6",
  showRankBadge = false,
  className,
}: UpdatedRewatchShowcaseProps) {
  const [activeTab, setActiveTab] = React.useState<ShowcaseTabId>("updated_movies");
  const [failedImages, setFailedImages] = React.useState<Record<string, boolean>>({});

  const activeItems = React.useMemo<Movie[]>(() => {
    if (!pools) return [];
    if (activeTab === "updated_series") return pools.updatedSeries;
    if (activeTab === "rewatch_movies") return pools.rewatchMovies;
    if (activeTab === "rewatch_series") return pools.rewatchSeries;
    return pools.updatedMovies;
  }, [pools, activeTab]);

  const { enrichMovie } = useExternalRatingsMap(activeItems);
  const ratedItems = React.useMemo(() => {
    const enriched = activeItems.map(enrichMovie);
    if (showRankBadge) {
      // Rank verified IMDb / Letterboxd scores first (10-pt scale; never TMDB vote_average)
      enriched.sort((a, b) => {
        const ra = getVerifiedExternalRatings(a);
        const rb = getVerifiedExternalRatings(b);
        const scoresA = [ra.imdb?.normalizedScore, ra.letterboxd?.normalizedScore].filter(
          (v): v is number => typeof v === "number"
        );
        const scoresB = [rb.imdb?.normalizedScore, rb.letterboxd?.normalizedScore].filter(
          (v): v is number => typeof v === "number"
        );
        const avgA = scoresA.length > 0 ? scoresA.reduce((x, y) => x + y, 0) / scoresA.length : -1;
        const avgB = scoresB.length > 0 ? scoresB.reduce((x, y) => x + y, 0) / scoresB.length : -1;
        if (avgB !== avgA) return avgB - avgA;
        return 0;
      });
    }
    return enriched.slice(0, limit);
  }, [activeItems, enrichMovie, showRankBadge, limit]);

  const activeMeta = SHOWCASE_TABS.find((t) => t.id === activeTab) || SHOWCASE_TABS[0];
  const isRewatchTab = activeTab === "rewatch_movies" || activeTab === "rewatch_series";
  const gridClass =
    gridCols === "5"
      ? "grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-4 sm:gap-5"
      : "grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4 sm:gap-5";

  const top10Heading: Record<ShowcaseTabId, string> = {
    updated_movies: "Top 10 Updated Movies",
    updated_series: "Top 10 New TV Series",
    rewatch_movies: "Top 10 Repeat Value",
    rewatch_series: "Top 10 Rewatchable Series",
  };

  return (
    <section
      aria-label="Updated Movies, New Series and High Repeat Value"
      data-testid="updated-rewatch-showcase"
      className={cn("w-full space-y-5", className)}
    >
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="font-sans text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground tabular-nums">
            {sectionIndexLabel ? (
              <>
                <span className="text-brand">{sectionIndexLabel}</span> ·{" "}
              </>
            ) : null}
            {showRankBadge
              ? "Top 10 · IMDb & Letterboxd (10-pt Scale)"
              : "Updated Cinema · IMDb & Letterboxd (10-pt Scale)"}
          </p>
          <h2 className="font-heading text-2xl sm:text-3xl font-bold tracking-tight text-foreground mt-1">
            {showRankBadge
              ? top10Heading[activeTab]
              : isRewatchTab
                ? "High Repeat Value"
                : "New & Updated Releases"}
          </h2>
          <p className="mt-1 text-sm text-text-secondary">
            {activeMeta.caption}
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Updated and Rewatchable Categories"
          className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1"
        >
          {SHOWCASE_TABS.map((tab) => {
            const Icon = tab.icon;
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                role="tab"
                type="button"
                aria-selected={selected}
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  "shrink-0 inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-medium transition-colors cursor-pointer",
                  selected
                    ? "bg-primary text-primary-foreground font-semibold"
                    : "bg-card text-muted-foreground hover:text-foreground hover:bg-interactive"
                )}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {isLoading && ratedItems.length === 0 ? (
        <div className={gridClass}>
          {Array.from({ length: gridCols === "5" ? 5 : 6 }).map((_, i) => (
            <div key={i} className="space-y-2.5 animate-pulse">
              <div className="aspect-[2/3] rounded-2xl bg-card" />
              <div className="h-3.5 w-3/4 rounded bg-card" />
              <div className="h-3 w-1/2 rounded bg-card" />
            </div>
          ))}
        </div>
      ) : ratedItems.length === 0 ? (
        <div className="rounded-2xl bg-card p-8 text-center text-xs text-muted-foreground">
          No released titles available for this shelf right now.
        </div>
      ) : (
        <div className={gridClass}>
          {ratedItems.map((m, idx) => {
            const ck = getCompositeKey(m);
            const inWl = Boolean(watchlistMap[ck]);
            const inFav = Boolean(libraryMap[ck]?.is_favorite);
            const ratings = getVerifiedExternalRatings(m);
            const yr = formatYear(m.release_date || m.first_air_date);
            const langLabel = m.original_language
              ? getMovieLanguageLabel(m.original_language) || m.original_language.toUpperCase()
              : "World";
            const posterPath = m.poster_path;
            const posterSrc =
              posterPath && !failedImages[ck]
                ? posterPath.startsWith("http")
                  ? posterPath
                  : `https://image.tmdb.org/t/p/w342${posterPath.startsWith("/") ? posterPath : `/${posterPath}`}`
                : null;

            return (
              <article
                key={ck}
                role="button"
                tabIndex={0}
                onClick={(e) => {
                  if ((e.target as HTMLElement)?.closest("button, a")) return;
                  onOpenDetail(m);
                }}
                onKeyDown={(e) => {
                  if (e.target !== e.currentTarget) return;
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onOpenDetail(m);
                  }
                }}
                className="group flex flex-col cursor-pointer"
              >
                <div className="relative aspect-[2/3] w-full overflow-hidden rounded-2xl bg-elevated shadow-[0_14px_34px_-12px_rgba(0,0,0,0.65)]">
                  {posterSrc ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={posterSrc}
                      alt={m.title}
                      loading="lazy"
                      decoding="async"
                      onError={() => setFailedImages((p) => ({ ...p, [ck]: true }))}
                      className="h-full w-full object-cover object-top transition-transform duration-500 group-hover:scale-[1.04]"
                    />
                  ) : (
                    <div className="grid h-full w-full place-items-center text-muted-foreground">
                      <Film className="h-6 w-6 opacity-40" />
                    </div>
                  )}

                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent"
                  />

                  {/* Rank Badge (Top 10 mode) or Subtle Status Badge */}
                  {showRankBadge ? (
                    <span className="pointer-events-none absolute top-2 left-2 rounded-full bg-[#10120F]/90 backdrop-blur-md px-2.5 py-0.5 font-mono text-[11px] font-bold tracking-[0.04em] text-brand tabular-nums shadow-[0_4px_12px_rgba(0,0,0,0.65)]">
                      {String(idx + 1).padStart(2, "0")}
                    </span>
                  ) : (
                    <span className="pointer-events-none absolute top-2 left-2 rounded-full bg-[#10120F]/90 backdrop-blur-md px-2 py-0.5 font-sans text-[10px] font-semibold uppercase tracking-[0.06em] text-[#F2F0E8]">
                      {isRewatchTab ? "Rewatch" : isTvSeries(m) ? "New TV" : "New"}
                    </span>
                  )}

                  {/* Hover / Mobile Borderless Action Icons */}
                  <div
                    className={cn(
                      "absolute top-2 right-2 z-20 flex items-center gap-0.5 transition-opacity duration-150",
                      inWl || inFav
                        ? "opacity-100"
                        : "opacity-100 md:opacity-0 md:group-hover:opacity-100"
                    )}
                  >
                    <button
                      type="button"
                      aria-label={inWl ? `Remove ${m.title} from Watchlist` : `Add ${m.title} to Watchlist`}
                      aria-pressed={inWl}
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleWatchlist(m);
                      }}
                      className={cn(
                        "w-7 h-7 rounded-full grid place-items-center transition-transform hover:scale-110 cursor-pointer drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]",
                        inWl ? "text-brand" : "text-white/90 hover:text-white"
                      )}
                    >
                      {inWl ? (
                        <BookmarkCheck className="h-4 w-4 stroke-[2] fill-brand/25" />
                      ) : (
                        <Bookmark className="h-4 w-4 stroke-[1.8]" />
                      )}
                    </button>
                    <button
                      type="button"
                      aria-label={inFav ? `Remove ${m.title} from Favorites` : `Favorite ${m.title}`}
                      aria-pressed={inFav}
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleFavorite(m);
                      }}
                      className={cn(
                        "w-7 h-7 rounded-full grid place-items-center transition-transform hover:scale-110 cursor-pointer drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]",
                        inFav ? "text-rose-500" : "text-white/90 hover:text-rose-400"
                      )}
                    >
                      <Heart className={cn("h-4 w-4 stroke-[1.8]", inFav && "fill-rose-500")} />
                    </button>
                  </div>
                </div>

                {/* Title & Dual Verified Rating Line (IMDb + Letterboxd on 10-point scale) */}
                <div className="mt-2.5 px-0.5 space-y-1">
                  <h3 className="font-heading text-[13px] font-semibold text-foreground line-clamp-1 leading-snug group-hover:text-brand transition-colors">
                    {m.title}
                  </h3>
                  <div className="font-sans text-[11px] text-muted-foreground truncate tabular-nums">
                    {yr || "TBA"} · {langLabel}
                    {isTvSeries(m) ? " · TV" : ""}
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-0.5 font-sans text-[11px] tabular-nums">
                    <span className="inline-flex items-center gap-1 min-w-0">
                      <span className="uppercase tracking-[0.04em] text-muted-foreground">IMDb</span>
                      <span
                        className={cn(
                          "font-semibold",
                          ratings.imdb ? "text-foreground" : "text-muted-foreground"
                        )}
                      >
                        {ratings.imdb ? ratings.imdb.formatted : "—"}
                      </span>
                    </span>
                    <span className="inline-flex items-center gap-1 min-w-0" title={ratings.letterboxd ? "Letterboxd rating converted to 10-point scale" : "Official Letterboxd API credentials required"}>
                      <span className="uppercase tracking-[0.04em] text-muted-foreground">LB</span>
                      <span
                        className={cn(
                          "font-semibold",
                          ratings.letterboxd ? "text-foreground" : "text-muted-foreground"
                        )}
                      >
                        {ratings.letterboxd ? ratings.letterboxd.formatted : "—"}
                      </span>
                    </span>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
