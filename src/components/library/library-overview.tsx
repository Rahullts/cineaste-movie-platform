"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowUpRight, Compass, Film, X } from "lucide-react";
import { RatingDisplay } from "@/components/ui/rating-display";
import {
  formatWatchDuration,
  getMovieGenreNames,
  getMovieLanguageCode,
  getMovieLanguageLabel,
} from "@/lib/library-metadata";
import { getCompositeKey, getMediaType, isTvSeries } from "@/lib/media-identity";
import { isWatchedStatus, isUnwatchedStatus } from "@/lib/status-utils";
import { formatRuntime, formatYear, cn } from "@/lib/utils";
import type { Collection, Movie, TimelineActivity } from "@/types";

export type OverviewPrimaryPillar = "overview" | "library" | "tv" | "curated" | "import";

const ROMAN = ["I", "II", "III", "IV"];
const GOAL_STORAGE_KEY = "cineaste_library_goal_v1";
const FOUR_STORAGE_KEY = "cineaste_projectionist_four_v1";

export function LibraryArtworkImg({
  path,
  size = "w780",
  alt,
  loading = "eager",
  className,
  fallback,
}: {
  path?: string | null;
  size?: "w185" | "w342" | "w500" | "w780" | "w1280";
  alt: string;
  loading?: "eager" | "lazy";
  className?: string;
  fallback?: React.ReactNode;
}) {
  const isAbs = Boolean(path && path.startsWith("http"));
  const cleanPath = path && !isAbs ? (path.startsWith("/") ? path : `/${path}`) : null;
  const widthNum = size.replace(/^w/, "");
  const proxySrc = cleanPath ? `/api/image?path=${encodeURIComponent(cleanPath)}&w=${widthNum}` : null;
  const directSrc = isAbs ? path! : cleanPath ? `https://image.tmdb.org/t/p/${size}${cleanPath}` : null;

  const [src, setSrc] = React.useState<string | null>(proxySrc || directSrc);
  const [triedDirect, setTriedDirect] = React.useState(!proxySrc);

  React.useEffect(() => {
    setSrc(proxySrc || directSrc);
    setTriedDirect(!proxySrc);
  }, [proxySrc, directSrc]);

  if (!src) return <>{fallback ?? null}</>;

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      loading={loading}
      decoding="async"
      onError={() => {
        if (!triedDirect && directSrc && directSrc !== src) {
          setTriedDirect(true);
          setSrc(directSrc);
        } else {
          setSrc(null);
        }
      }}
      className={className}
    />
  );
}

function formatDateParts(iso?: string | null): { badge: string; year: string } {
  if (!iso) return { badge: "—", year: "" };
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) {
      return { badge: String(iso).slice(0, 6).toUpperCase(), year: "" };
    }
    const mon = d.toLocaleDateString("en-US", { month: "short" }).toUpperCase();
    const day = String(d.getDate()).padStart(2, "0");
    return { badge: `${mon} ${day}`, year: String(d.getFullYear()) };
  } catch {
    return { badge: "—", year: "" };
  }
}

export interface LibraryOverviewProps {
  allMovies: Movie[];
  collections: Collection[];
  activities: TimelineActivity[];
  mediaFilter: "all" | "movie" | "tv";
  vibeBadge: string;
  onChangeMediaFilter: (f: "all" | "movie" | "tv") => void;
  onOpenDetail: (movie: Movie) => void;
  onToggleWatched: (movie: Movie) => void;
  onToggleFavorite: (movie: Movie) => void;
  onAddToCollection: (movie: Movie) => void;
  onRemove: (id: number, mediaType?: "movie" | "tv") => void;
  onUpdateStatus: (movie: Movie, status: Movie["status"]) => void;
  onOpenCreateCollection: () => void;
  onSelectCollection: (collection: Collection) => void;
  onJump: (pillar: OverviewPrimaryPillar, sub?: string) => void;
}

/**
 * Open, borderless floating Library Overview.
 * Zero boxy card slabs, zero borders/dividers, no Selected Reviews section,
 * balanced 2/3-column Recent Screening Diary cards, and verified IMDb/Letterboxd ratings only.
 */
export function LibraryOverview({
  allMovies,
  collections,
  mediaFilter,
  onOpenDetail,
  onToggleWatched,
  onToggleFavorite,
  onRemove,
  onOpenCreateCollection,
  onSelectCollection,
  onJump,
}: LibraryOverviewProps) {
  const [slateIndex, setSlateIndex] = React.useState(0);
  const [watchlistView, setWatchlistView] = React.useState<"slate" | "grid">("slate");
  const [hoveredRating, setHoveredRating] = React.useState<number | null>(null);

  const currentYear = new Date().getFullYear();
  const [goalTarget, setGoalTarget] = React.useState(25);
  const [editingGoal, setEditingGoal] = React.useState(false);

  const [fourByScope, setFourByScope] = React.useState<Record<"all" | "movie" | "tv", string[]>>({
    all: [],
    movie: [],
    tv: [],
  });
  const [customizeFourOpen, setCustomizeFourOpen] = React.useState(false);
  const [editingSlot, setEditingSlot] = React.useState(0);

  React.useEffect(() => {
    try {
      const savedGoal = Number(localStorage.getItem(GOAL_STORAGE_KEY));
      if (Number.isFinite(savedGoal) && savedGoal >= 1 && savedGoal <= 500) {
        setGoalTarget(Math.round(savedGoal));
      }
      const savedFour = localStorage.getItem(FOUR_STORAGE_KEY);
      if (savedFour) {
        const parsed = JSON.parse(savedFour);
        if (parsed && typeof parsed === "object") {
          setFourByScope({
            all: Array.isArray(parsed.all) ? parsed.all.filter((x: unknown) => typeof x === "string") : [],
            movie: Array.isArray(parsed.movie) ? parsed.movie.filter((x: unknown) => typeof x === "string") : [],
            tv: Array.isArray(parsed.tv) ? parsed.tv.filter((x: unknown) => typeof x === "string") : [],
          });
        }
      }
    } catch {
      // Ignore storage access errors
    }
  }, []);

  const persistGoal = React.useCallback((next: number) => {
    const safe = Math.max(1, Math.min(500, Math.round(next) || 1));
    setGoalTarget(safe);
    try {
      localStorage.setItem(GOAL_STORAGE_KEY, String(safe));
    } catch {}
  }, []);

  const setFourSlot = React.useCallback(
    (scope: "all" | "movie" | "tv", slot: number, key: string, currentFour: string[]) => {
      const nextList = [...currentFour];
      nextList[slot] = key;
      const updated = { ...fourByScope, [scope]: nextList.slice(0, 4) };
      setFourByScope(updated);
      try {
        localStorage.setItem(FOUR_STORAGE_KEY, JSON.stringify(updated));
      } catch {}
    },
    [fourByScope]
  );

  React.useEffect(() => {
    setSlateIndex(0);
    setHoveredRating(null);
  }, [mediaFilter]);

  React.useEffect(() => {
    if (!customizeFourOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setCustomizeFourOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [customizeFourOpen]);

  const matchesMedia = React.useCallback(
    (m: Movie | undefined | null) => Boolean(m) && (mediaFilter === "all" || getMediaType(m!) === mediaFilter),
    [mediaFilter]
  );

  const movieMap = React.useMemo(() => {
    const map = new Map<string, Movie>();
    const byId = new Map<number, Movie>();
    for (const m of allMovies) {
      map.set(getCompositeKey(m), m);
      byId.set(Number(m.tmdb_id || m.id), m);
    }
    return { map, byId };
  }, [allMovies]);

  const scopedCatalog = React.useMemo(
    () => allMovies.filter(matchesMedia),
    [allMovies, matchesMedia]
  );

  const scopedWatchlist = React.useMemo(
    () =>
      scopedCatalog
        .filter((m) => isUnwatchedStatus(m.status))
        .sort(
          (a, b) =>
            new Date(b.created_date || b.updated_date || 0).getTime() -
            new Date(a.created_date || a.updated_date || 0).getTime()
        ),
    [scopedCatalog]
  );

  const scopedWatched = React.useMemo(
    () =>
      scopedCatalog
        .filter((m) => isWatchedStatus(m.status))
        .sort(
          (a, b) =>
            new Date(b.watched_date || b.watched_at || b.updated_date || 0).getTime() -
            new Date(a.watched_date || a.watched_at || a.updated_date || 0).getTime()
        ),
    [scopedCatalog]
  );

  const scopedCollections = React.useMemo(
    () =>
      collections.map((col) => {
        const items: Movie[] = [];
        const seen = new Set<string>();
        if (Array.isArray(col.movies) && col.movies.length > 0) {
          for (const cm of col.movies) {
            const key = getCompositeKey(cm);
            const live = movieMap.map.get(key) || cm;
            if (!seen.has(key) && matchesMedia(live)) {
              seen.add(key);
              items.push(live);
            }
          }
        } else if (Array.isArray(col.movie_ids)) {
          for (const id of col.movie_ids) {
            const live = movieMap.byId.get(Number(id));
            if (live) {
              const key = getCompositeKey(live);
              if (!seen.has(key) && matchesMedia(live)) {
                seen.add(key);
                items.push(live);
              }
            }
          }
        }
        return { col, matchedItems: items };
      }),
    [collections, movieMap, matchesMedia]
  );

  const metrics = React.useMemo(() => {
    let totalMinutes = 0;
    let ratingSum = 0;
    let ratingCount = 0;
    for (const m of scopedCatalog) {
      if (isWatchedStatus(m.status) && typeof m.runtime === "number" && m.runtime > 0) {
        totalMinutes += m.runtime;
      }
      if (typeof m.rating === "number" && m.rating > 0) {
        ratingSum += m.rating;
        ratingCount += 1;
      }
    }
    return {
      watchedCount: scopedWatched.length,
      hoursLabel: totalMinutes > 0 ? formatWatchDuration(totalMinutes) || "0h" : "0h",
      watchlistCount: scopedWatchlist.length,
      collectionsCount: scopedCollections.filter((c) => c.matchedItems.length > 0).length || collections.length,
      avgScore: ratingCount > 0 ? (ratingSum / ratingCount).toFixed(1) : "—",
    };
  }, [scopedCatalog, scopedWatched.length, scopedWatchlist.length, scopedCollections, collections.length]);

  const ratingDistribution = React.useMemo(() => {
    const ratedSource = scopedCatalog.filter((c) => typeof c.rating === "number" && c.rating > 0);
    const buckets = Array.from({ length: 10 }, (_, idx) => {
      const score = idx + 1;
      const items = ratedSource.filter((it) => Math.round(Number(it.rating)) === score);
      return { score, count: items.length, items };
    });
    const maxCount = Math.max(...buckets.map((b) => b.count), 1);
    const avg =
      ratedSource.length > 0
        ? ratedSource.reduce((s, i) => s + Number(i.rating || 0), 0) / ratedSource.length
        : 0;
    const signature =
      avg >= 9.0
        ? "DISCERNING AUTEURIST"
        : avg >= 8.0
          ? "CRITICAL ARCHIVIST"
          : ratedSource.length > 0
            ? "OPEN EXPLORER"
            : "AWAITING SCORES";
    return {
      buckets: buckets.map((b) => ({
        ...b,
        heightPct: b.count === 0 ? 5 : Math.max(18, Math.round((b.count / maxCount) * 100)),
      })),
      totalRated: ratedSource.length,
      avgLabel: avg > 0 ? avg.toFixed(1) : "—",
      signature,
    };
  }, [scopedCatalog]);

  const tasteDna = React.useMemo(() => {
    const source = scopedWatched.length > 0 ? scopedWatched : scopedCatalog;
    const langMap: Record<string, number> = {};
    const genreMap: Record<string, number> = {};
    const creatorMap: Record<string, number> = {};

    for (const it of source) {
      const langLabel = getMovieLanguageLabel(getMovieLanguageCode(it));
      if (langLabel) langMap[langLabel] = (langMap[langLabel] || 0) + 1;
      for (const g of getMovieGenreNames(it)) {
        if (g) genreMap[g] = (genreMap[g] || 0) + 1;
      }
      const creator = isTvSeries(it) ? it.created_by?.[0]?.name || it.director : it.director;
      if (creator) creatorMap[creator] = (creatorMap[creator] || 0) + 1;
    }

    const total = source.length || 1;
    return {
      languages: Object.entries(langMap)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .map(([name, count]) => ({ name, count, pct: Math.round((count / total) * 100) })),
      genres: Object.entries(genreMap)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .map(([name, count]) => ({ name, count, pct: Math.round((count / total) * 100) })),
      creators: Object.entries(creatorMap)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 6)
        .map(([name, count]) => ({ name, count })),
    };
  }, [scopedWatched, scopedCatalog]);

  const activeFourItems = React.useMemo(() => {
    const saved = fourByScope[mediaFilter] || [];
    const resolved: Movie[] = [];
    const used = new Set<string>();
    for (const key of saved) {
      const m = movieMap.map.get(key);
      if (m && matchesMedia(m) && !used.has(key)) {
        used.add(key);
        resolved.push(m);
      }
    }
    const candidates = [...scopedCatalog].sort((a, b) => {
      const favDiff = (b.is_favorite ? 1 : 0) - (a.is_favorite ? 1 : 0);
      if (favDiff !== 0) return favDiff;
      return Number(b.rating || 0) - Number(a.rating || 0);
    });
    for (const c of candidates) {
      if (resolved.length >= 4) break;
      const ck = getCompositeKey(c);
      if (!used.has(ck)) {
        used.add(ck);
        resolved.push(c);
      }
    }
    return resolved.slice(0, 4);
  }, [fourByScope, mediaFilter, movieMap.map, matchesMedia, scopedCatalog]);

  const safeSlateIdx = scopedWatchlist.length > 0 ? Math.min(slateIndex, scopedWatchlist.length - 1) : 0;
  const activeSlateItem = scopedWatchlist[safeSlateIdx] || null;
  const activeSlateIsTv = isTvSeries(activeSlateItem);
  const scopeTag =
    mediaFilter === "all" ? "ALL ARCHIVE" : mediaFilter === "movie" ? "FILMS ONLY" : "SERIES ONLY";
  const diaryHeading =
    mediaFilter === "all"
      ? "Recent Screening Diary"
      : mediaFilter === "movie"
        ? "Recent Film Diary"
        : "Recent Series Diary";
  const hoveredBucket =
    hoveredRating !== null ? ratingDistribution.buckets.find((b) => b.score === hoveredRating) : null;

  const openQuickAdd = () => {
    window.dispatchEvent(new Event("open-quick-add"));
  };

  return (
    <div className="space-y-14 sm:space-y-16">
      {/* ==================================================================
          OPEN FLOATING METRICS BAR (ZERO BOXES, ZERO BORDERS)
         ================================================================== */}
      <section aria-label="Archive Metrics" className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-y-6 gap-x-6 py-2">
        {[
          { label: "Watched", value: String(metrics.watchedCount), action: () => onJump("library", "watched") },
          { label: "Hours Logged", value: metrics.hoursLabel },
          { label: "Watchlist Queue", value: String(metrics.watchlistCount), action: () => onJump("library", "unwatched") },
          { label: "Collections", value: String(metrics.collectionsCount), action: () => onJump("curated", "collections") },
          { label: "Avg Score", value: metrics.avgScore === "—" ? "—" : `${metrics.avgScore}/10` },
        ].map((m) => (
          <div
            key={m.label}
            onClick={m.action}
            role={m.action ? "button" : undefined}
            tabIndex={m.action ? 0 : undefined}
            onKeyDown={(e) => m.action && e.key === "Enter" && m.action()}
            className={cn(
              "group transition-transform duration-200",
              m.action && "cursor-pointer hover:-translate-y-0.5"
            )}
          >
            <div className="font-heading text-3xl sm:text-4xl font-bold text-foreground tabular-nums leading-none tracking-tight">
              {m.value}
            </div>
            <div className="mt-2 text-[10.5px] font-medium uppercase tracking-[0.16em] text-muted-foreground group-hover:text-foreground transition-colors">
              {m.label}
            </div>
          </div>
        ))}

        {/* Inline Editable Annual Goal (floating directly on canvas) */}
        <div className="col-span-2 sm:col-span-1">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-[10.5px] font-medium uppercase tracking-[0.16em] text-muted-foreground">
              {currentYear} Goal
            </span>
            {editingGoal ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setEditingGoal(false);
                }}
              >
                <input
                  type="number"
                  min={1}
                  max={500}
                  autoFocus
                  aria-label={`${currentYear} watch goal`}
                  value={goalTarget}
                  onChange={(e) => persistGoal(Number(e.target.value))}
                  onBlur={() => setEditingGoal(false)}
                  className="w-14 rounded-full bg-elevated px-2.5 py-0.5 text-xs font-semibold text-foreground tabular-nums focus:outline-none focus:ring-1 focus:ring-brand"
                />
              </form>
            ) : (
              <button
                type="button"
                onClick={() => setEditingGoal(true)}
                className="text-sm font-bold text-brand hover:text-foreground tabular-nums cursor-pointer transition-colors"
              >
                {metrics.watchedCount}/{goalTarget}
              </button>
            )}
          </div>
          <div className="mt-3 h-1 w-full rounded-full bg-elevated overflow-hidden">
            <div
              className="h-full rounded-full bg-brand transition-all duration-300 shadow-[0_0_12px_rgba(0,200,120,0.65)]"
              style={{
                width: `${Math.min(100, Math.round((metrics.watchedCount / Math.max(1, goalTarget)) * 100))}%`,
              }}
            />
          </div>
          <div className="mt-1.5 text-[10px] text-muted-foreground">Click target to edit</div>
        </div>
      </section>

      {/* ==================================================================
          01 · UP NEXT ON WATCHLIST (FLOATING CINEMA STAGE + QUEUE)
         ================================================================== */}
      <section aria-labelledby="sec-watchlist" className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <div className="text-[10.5px] font-semibold uppercase tracking-[0.16em] text-brand tabular-nums">
              01 · Up Next
            </div>
            <h2
              id="sec-watchlist"
              className="font-heading mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-foreground"
            >
              Watchlist Queue
            </h2>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="inline-flex rounded-full bg-card/90 p-1 shadow-[0_10px_28px_-14px_rgba(0,0,0,0.85)]">
              {(
                [
                  { id: "slate" as const, label: "Spotlight" },
                  { id: "grid" as const, label: "Grid" },
                ]
              ).map((v) => (
                <button
                  key={v.id}
                  type="button"
                  aria-pressed={watchlistView === v.id}
                  onClick={() => setWatchlistView(v.id)}
                  className={cn(
                    "rounded-full px-3.5 py-1 text-xs font-semibold transition-all cursor-pointer",
                    watchlistView === v.id
                      ? "bg-foreground text-background shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {v.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={openQuickAdd}
              className="rounded-full px-4 py-2 bg-card/90 hover:bg-elevated text-xs font-semibold text-foreground shadow-[0_10px_28px_-14px_rgba(0,0,0,0.85)] transition-colors cursor-pointer"
            >
              + Queue Title
            </button>
          </div>
        </div>

        {scopedWatchlist.length === 0 ? (
          <div className="rounded-[26px] bg-card/75 py-14 px-6 text-center space-y-4">
            <p className="font-heading text-base font-semibold text-foreground">
              No {mediaFilter === "movie" ? "movies" : mediaFilter === "tv" ? "TV series" : "titles"} queued yet.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={openQuickAdd}
                className="rounded-full px-5 py-2.5 bg-foreground text-background text-xs font-semibold cursor-pointer"
              >
                + Queue Title
              </button>
              <Link
                href="/discover"
                className="inline-flex items-center gap-1.5 rounded-full px-5 py-2.5 bg-elevated text-foreground text-xs font-semibold"
              >
                <Compass className="h-3.5 w-3.5" />
                <span>Explore Discover</span>
              </Link>
            </div>
          </div>
        ) : watchlistView === "slate" && activeSlateItem ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            {/* Floating 16:9 Cinema Spotlight Card */}
            <div className="lg:col-span-7 relative min-h-[380px] sm:min-h-[430px] rounded-[28px] flex flex-col justify-between overflow-hidden group shadow-[0_28px_70px_-24px_rgba(0,0,0,0.92)]">
              <div className="absolute inset-0">
                <LibraryArtworkImg
                  path={activeSlateItem.backdrop_path || activeSlateItem.poster_path}
                  size="w1280"
                  alt=""
                  loading="eager"
                  className="h-full w-full object-cover object-[center_22%] transition-transform duration-700 ease-out group-hover:scale-[1.03]"
                  fallback={<div className="h-full w-full bg-elevated" />}
                />
                <div
                  className="absolute inset-0"
                  style={{
                    background:
                      "linear-gradient(180deg, rgba(16,18,15,0.28) 0%, rgba(16,18,15,0.52) 45%, rgba(16,18,15,0.95) 100%), linear-gradient(90deg, rgba(16,18,15,0.82) 0%, transparent 65%)",
                  }}
                />
              </div>

              <div className="relative z-10 p-6 sm:p-8 flex flex-wrap items-center justify-between gap-2">
                <span className="rounded-full bg-background/70 backdrop-blur-md px-3 py-1 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-brand tabular-nums">
                  {String(safeSlateIdx + 1).padStart(2, "0")} · {activeSlateIsTv ? "TV Series" : "Feature Film"}
                </span>
                <div className="rounded-full bg-background/70 backdrop-blur-md px-3 py-1">
                  <RatingDisplay
                    sourceData={activeSlateItem}
                    variant="compact"
                    showUnavailable={false}
                    className="[&_span]:text-foreground"
                  />
                </div>
              </div>

              <div className="relative z-10 p-6 sm:p-8 space-y-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-text-secondary tabular-nums">
                    {formatYear(activeSlateItem.release_date || activeSlateItem.first_air_date) !== "--" && (
                      <span>{formatYear(activeSlateItem.release_date || activeSlateItem.first_air_date)}</span>
                    )}
                    {getMovieLanguageLabel(getMovieLanguageCode(activeSlateItem)) && (
                      <>
                        <span className="opacity-40">·</span>
                        <span>{getMovieLanguageLabel(getMovieLanguageCode(activeSlateItem))}</span>
                      </>
                    )}
                    {activeSlateIsTv && typeof activeSlateItem.number_of_seasons === "number" && activeSlateItem.number_of_seasons > 0 && (
                      <>
                        <span className="opacity-40">·</span>
                        <span>
                          {activeSlateItem.number_of_seasons}{" "}
                          {activeSlateItem.number_of_seasons === 1 ? "Season" : "Seasons"}
                        </span>
                      </>
                    )}
                    {!activeSlateIsTv && activeSlateItem.runtime && activeSlateItem.runtime > 0 && (
                      <>
                        <span className="opacity-40">·</span>
                        <span>{formatRuntime(activeSlateItem.runtime)}</span>
                      </>
                    )}
                  </div>

                  <h3 className="font-heading mt-1.5 text-3xl sm:text-4xl font-bold tracking-tight text-foreground leading-tight">
                    {activeSlateItem.title}
                  </h3>
                  {activeSlateItem.overview && (
                    <p className="mt-2 text-xs sm:text-sm text-text-secondary line-clamp-2 max-w-xl leading-relaxed">
                      {activeSlateItem.overview}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => onToggleWatched(activeSlateItem)}
                    className="rounded-full px-5 py-2.5 bg-foreground text-background text-xs font-semibold hover:opacity-90 transition-opacity cursor-pointer"
                  >
                    Mark Watched
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleFavorite(activeSlateItem)}
                    className={cn(
                      "rounded-full px-4 py-2.5 text-xs font-semibold transition-colors cursor-pointer backdrop-blur-md",
                      activeSlateItem.is_favorite
                        ? "bg-brand text-brand-foreground"
                        : "bg-background/60 text-foreground hover:bg-background/80"
                    )}
                  >
                    {activeSlateItem.is_favorite ? "Favorited" : "Favorite"}
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenDetail(activeSlateItem)}
                    className="rounded-full px-4 py-2.5 bg-background/60 hover:bg-background/80 backdrop-blur-md text-foreground text-xs font-semibold transition-colors cursor-pointer"
                  >
                    Details
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemove(activeSlateItem.tmdb_id || activeSlateItem.id, getMediaType(activeSlateItem))}
                    className="rounded-full px-3 py-2.5 text-muted-foreground hover:text-foreground text-xs font-medium transition-colors cursor-pointer"
                  >
                    Remove
                  </button>
                </div>
              </div>
            </div>

            {/* Open Floating Queue List (No outer card slab, gentle floating items) */}
            <div className="lg:col-span-5 flex flex-col justify-start space-y-2 max-h-[430px] overflow-y-auto no-scrollbar pr-1">
              <div className="px-2 pb-1 flex items-center justify-between text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground tabular-nums">
                <span>Queued Next</span>
                <span>{scopedWatchlist.length} {scopedWatchlist.length === 1 ? "title" : "titles"}</span>
              </div>

              {scopedWatchlist.map((item, idx) => {
                const active = idx === safeSlateIdx;
                const itemIsTv = isTvSeries(item);
                const yr = formatYear(item.release_date || item.first_air_date);
                const lang = getMovieLanguageLabel(getMovieLanguageCode(item));
                return (
                  <button
                    key={getCompositeKey(item)}
                    type="button"
                    onMouseEnter={() => setSlateIndex(idx)}
                    onClick={() => setSlateIndex(idx)}
                    className={cn(
                      "w-full flex items-center gap-3.5 rounded-[18px] p-2.5 text-left transition-all duration-200 cursor-pointer",
                      active
                        ? "bg-elevated shadow-[0_14px_30px_-14px_rgba(0,0,0,0.9)] translate-x-1"
                        : "bg-card/55 hover:bg-card"
                    )}
                  >
                    <span
                      className={cn(
                        "w-6 shrink-0 text-center text-xs font-bold tabular-nums",
                        active ? "text-brand" : "text-muted-foreground"
                      )}
                    >
                      {String(idx + 1).padStart(2, "0")}
                    </span>

                    <div className="w-10 h-[60px] rounded-xl shrink-0 overflow-hidden bg-background">
                      <LibraryArtworkImg
                        path={item.poster_path}
                        size="w185"
                        alt={item.title}
                        loading="lazy"
                        className="h-full w-full object-cover"
                        fallback={
                          <div className="h-full w-full grid place-items-center text-muted-foreground">
                            <Film className="h-3.5 w-3.5 opacity-40" />
                          </div>
                        }
                      />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="font-heading text-sm font-semibold text-foreground truncate">
                        {item.title}
                      </div>
                      <div className="mt-0.5 text-[11px] text-muted-foreground truncate tabular-nums">
                        {yr !== "--" ? yr : itemIsTv ? "Series" : "Film"}
                        {lang ? ` · ${lang}` : ""}
                        {!itemIsTv && item.runtime && item.runtime > 0 ? ` · ${item.runtime}m` : ""}
                      </div>
                    </div>

                    <span className="shrink-0 rounded-full bg-background/60 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                      {itemIsTv ? "TV" : "Film"}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-6">
            {scopedWatchlist.map((item) => {
              const itemIsTv = isTvSeries(item);
              const yr = formatYear(item.release_date || item.first_air_date);
              return (
                <div
                  key={getCompositeKey(item)}
                  role="button"
                  tabIndex={0}
                  onClick={() => onOpenDetail(item)}
                  onKeyDown={(e) => e.key === "Enter" && onOpenDetail(item)}
                  className="group cursor-pointer"
                >
                  <div className="aspect-[2/3] w-full rounded-[20px] overflow-hidden bg-card shadow-[0_18px_40px_-20px_rgba(0,0,0,0.88)] transition-transform duration-300 group-hover:-translate-y-1.5">
                    <LibraryArtworkImg
                      path={item.poster_path}
                      size="w342"
                      alt={item.title}
                      loading="lazy"
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="mt-3 px-0.5">
                    <div className="font-heading text-sm font-semibold text-foreground truncate">
                      {item.title}
                    </div>
                    <div className="mt-0.5 text-[11px] text-muted-foreground tabular-nums">
                      {yr !== "--" ? yr : ""} · {itemIsTv ? "TV Series" : "Film"}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* ==================================================================
          02 · RECENT SCREENING DIARY (COMPACT 2/3-COL FLOATING CARDS)
          Zero wasted horizontal space!
         ================================================================== */}
      <section aria-labelledby="sec-diary" className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <div className="text-[10.5px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
              02 · Watch Log
            </div>
            <h2
              id="sec-diary"
              className="font-heading mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-foreground"
            >
              {diaryHeading}
            </h2>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => onJump("curated", "diary")}
              className="rounded-full px-4 py-2 text-xs font-semibold text-text-secondary hover:text-foreground transition-colors cursor-pointer"
            >
              Full Diary →
            </button>
            <button
              type="button"
              onClick={openQuickAdd}
              className="rounded-full px-4 py-2 bg-foreground text-background text-xs font-semibold hover:opacity-90 transition-opacity cursor-pointer"
            >
              + Log Screening
            </button>
          </div>
        </div>

        {scopedWatched.length === 0 ? (
          <div className="rounded-[24px] bg-card/70 py-10 px-6 text-xs sm:text-sm text-muted-foreground text-center">
            Mark any title as Watched to start building your floating screening diary.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-5">
            {scopedWatched.slice(0, 9).map((item) => {
              const dt = formatDateParts(item.watched_date || item.watched_at || item.updated_date);
              const itemIsTv = isTvSeries(item);
              const score = typeof item.rating === "number" && item.rating > 0 ? item.rating : null;
              const lang = getMovieLanguageLabel(getMovieLanguageCode(item));
              const subtitle = item.review?.trim()
                ? item.review.trim()
                : itemIsTv && item.created_by?.[0]?.name
                  ? item.created_by[0].name
                  : item.director || lang || (itemIsTv ? "Series" : "Film");

              return (
                <button
                  key={getCompositeKey(item)}
                  type="button"
                  onClick={() => onOpenDetail(item)}
                  className="group w-full flex items-center gap-4 rounded-[22px] bg-card/80 hover:bg-elevated p-3.5 text-left transition-all duration-200 hover:-translate-y-0.5 shadow-[0_16px_38px_-22px_rgba(0,0,0,0.9)] cursor-pointer"
                >
                  <div className="w-14 aspect-[2/3] rounded-xl shrink-0 overflow-hidden bg-background shadow-md">
                    <LibraryArtworkImg
                      path={item.poster_path}
                      size="w185"
                      alt={item.title}
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                      fallback={
                        <div className="h-full w-full grid place-items-center text-muted-foreground">
                          <Film className="h-4 w-4 opacity-40" />
                        </div>
                      }
                    />
                  </div>

                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-[10.5px] font-semibold tabular-nums">
                      <span className="text-brand">{dt.badge}{dt.year ? ` · ${dt.year}` : ""}</span>
                      <span className="rounded-full bg-background/60 px-2 py-0.5 text-[9.5px] uppercase tracking-wider text-muted-foreground shrink-0">
                        {itemIsTv ? "Series" : "Film"}
                      </span>
                    </div>

                    <h3 className="font-heading text-sm sm:text-[15px] font-bold text-foreground truncate">
                      {item.title}
                    </h3>

                    <p className="text-xs text-muted-foreground line-clamp-1">{subtitle}</p>

                    <div className="pt-0.5 flex items-center justify-between gap-2">
                      {score !== null ? (
                        <div className="flex items-center gap-2 w-full">
                          <div className="h-1 flex-1 rounded-full bg-interactive overflow-hidden">
                            <div
                              className="h-full rounded-full bg-brand"
                              style={{ width: `${Math.min(100, (score / 10) * 100)}%` }}
                            />
                          </div>
                          <span className="text-[11px] font-bold text-foreground tabular-nums shrink-0">
                            {score.toFixed(1)}/10
                          </span>
                        </div>
                      ) : (
                        <RatingDisplay
                          sourceData={item}
                          variant="compact"
                          showUnavailable={true}
                          className="[&_span]:text-[11px]"
                        />
                      )}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* ==================================================================
          03 · RATING DISTRIBUTION & TASTE DNA (OPEN ON CANVAS, ZERO BOXES)
         ================================================================== */}
      <section aria-labelledby="sec-telemetry" className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-14 pt-2">
        {/* Left: Floating Histogram Columns */}
        <div className="lg:col-span-6 flex flex-col justify-between gap-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="text-[10.5px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                03 · Scoring Profile
              </div>
              <h2 id="sec-telemetry" className="font-heading mt-1 text-2xl font-bold text-foreground">
                Rating Distribution
              </h2>
            </div>
            <div className="text-right">
              <div className="font-heading text-3xl font-bold text-brand tabular-nums leading-none">
                {ratingDistribution.avgLabel}
                {ratingDistribution.avgLabel !== "—" && (
                  <span className="text-xs text-muted-foreground">/10</span>
                )}
              </div>
              <div className="mt-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                {ratingDistribution.signature}
              </div>
            </div>
          </div>

          <div className="flex items-end justify-between gap-2 h-40 pt-4 pb-2">
            {ratingDistribution.buckets.map((b) => {
              const active = hoveredRating === b.score;
              return (
                <button
                  key={b.score}
                  type="button"
                  onMouseEnter={() => setHoveredRating(b.score)}
                  onMouseLeave={() => setHoveredRating(null)}
                  className="flex-1 flex flex-col items-center justify-end gap-2 h-full focus:outline-none cursor-pointer"
                >
                  <span
                    className={cn(
                      "text-[10.5px] font-semibold tabular-nums",
                      active ? "text-foreground" : "text-muted-foreground"
                    )}
                  >
                    {b.count > 0 ? b.count : ""}
                  </span>
                  <div
                    className="w-full rounded-t-md transition-all duration-200"
                    style={{
                      height: `${b.heightPct}%`,
                      backgroundColor: active
                        ? "#F2F0E8"
                        : b.count > 0
                          ? "#00C878"
                          : "rgba(242,240,232,0.08)",
                      boxShadow: b.count > 0 ? "0 0 18px -6px rgba(0,200,120,0.65)" : "none",
                    }}
                  />
                  <span className="text-[10.5px] text-muted-foreground tabular-nums">{b.score}</span>
                </button>
              );
            })}
          </div>

          <div className="min-h-[20px] text-xs text-muted-foreground">
            {hoveredBucket ? (
              hoveredBucket.count > 0 ? (
                <span>
                  <strong className="text-foreground">{hoveredBucket.score}/10 ({hoveredBucket.count}):</strong>{" "}
                  {hoveredBucket.items.map((i) => i.title).join(" · ")}
                </span>
              ) : (
                <span>No titles rated {hoveredBucket.score}/10 yet.</span>
              )
            ) : (
              <span>
                Hover any score bar (1–10) to inspect titles · {ratingDistribution.totalRated} rated in scope
              </span>
            )}
          </div>
        </div>

        {/* Right: Floating Taste DNA */}
        <div className="lg:col-span-6 space-y-6">
          <div>
            <div className="text-[10.5px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
              Telemetry · {scopeTag}
            </div>
            <h2 className="font-heading mt-1 text-2xl font-bold text-foreground">
              Cinema Taste DNA
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-8">
            <div className="space-y-3.5">
              <div className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-brand">
                Top Languages
              </div>
              {tasteDna.languages.length === 0 ? (
                <p className="text-xs text-muted-foreground">Save titles to map languages.</p>
              ) : (
                tasteDna.languages.map((lang) => (
                  <div key={lang.name} className="space-y-1.5">
                    <div className="flex justify-between text-xs">
                      <span className="text-foreground font-medium">{lang.name}</span>
                      <span className="text-[11px] text-muted-foreground tabular-nums">
                        {lang.count} · {lang.pct}%
                      </span>
                    </div>
                    <div className="h-1 w-full rounded-full bg-elevated overflow-hidden">
                      <div className="h-full rounded-full bg-brand" style={{ width: `${Math.max(8, lang.pct)}%` }} />
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="space-y-3.5">
              <div className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-brand">
                Core Genres
              </div>
              {tasteDna.genres.length === 0 ? (
                <p className="text-xs text-muted-foreground">Save titles to map genres.</p>
              ) : (
                tasteDna.genres.map((g) => (
                  <div key={g.name} className="space-y-1.5">
                    <div className="flex justify-between text-xs">
                      <span className="text-foreground font-medium">{g.name}</span>
                      <span className="text-[11px] text-muted-foreground tabular-nums">
                        {g.count} · {g.pct}%
                      </span>
                    </div>
                    <div className="h-1 w-full rounded-full bg-elevated overflow-hidden">
                      <div className="h-full rounded-full bg-foreground/85" style={{ width: `${Math.max(8, g.pct)}%` }} />
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {tasteDna.creators.length > 0 && (
            <div className="pt-1">
              <div className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-muted-foreground mb-2.5">
                Frequent {mediaFilter === "tv" ? "Creators" : "Directors & Creators"}
              </div>
              <div className="flex flex-wrap gap-2">
                {tasteDna.creators.map((c) => (
                  <span
                    key={c.name}
                    className="rounded-full bg-card px-3.5 py-1.5 text-xs text-foreground font-medium shadow-[0_8px_20px_-12px_rgba(0,0,0,0.85)]"
                  >
                    {c.name} <span className="text-[10.5px] text-brand ml-1 tabular-nums">{c.count}</span>
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* ==================================================================
          04 · THE PROJECTIONIST'S FOUR (FLOATING POSTERS)
         ================================================================== */}
      {activeFourItems.length > 0 && (
        <section aria-labelledby="sec-four" className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <div className="text-[10.5px] font-semibold uppercase tracking-[0.16em] text-brand">
                04 · Canonical Quartet · {scopeTag}
              </div>
              <h2
                id="sec-four"
                className="font-heading mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-foreground"
              >
                The Projectionist&rsquo;s Four
              </h2>
            </div>

            <button
              type="button"
              onClick={() => {
                setEditingSlot(0);
                setCustomizeFourOpen(true);
              }}
              className="self-start sm:self-auto rounded-full px-4 py-2 bg-card hover:bg-foreground hover:text-background text-xs font-semibold text-foreground transition-colors cursor-pointer"
            >
              Customize Four
            </button>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
            {activeFourItems.map((item, idx) => {
              const itemIsTv = isTvSeries(item);
              const yr = formatYear(item.release_date || item.first_air_date);
              return (
                <div
                  key={`${mediaFilter}-${getCompositeKey(item)}-${idx}`}
                  role="button"
                  tabIndex={0}
                  onClick={() => onOpenDetail(item)}
                  onKeyDown={(e) => e.key === "Enter" && onOpenDetail(item)}
                  className="group cursor-pointer text-left focus:outline-none"
                >
                  <div className="mb-2.5 flex items-center justify-between text-[11px] font-semibold px-1">
                    <span className="text-brand">{ROMAN[idx] || idx + 1}</span>
                    <span className="text-muted-foreground uppercase tracking-[0.1em]">
                      {itemIsTv ? "Series" : "Film"}
                    </span>
                  </div>
                  <div className="aspect-[2/3] w-full rounded-[22px] overflow-hidden bg-card shadow-[0_24px_50px_-20px_rgba(0,0,0,0.92)] transition-transform duration-300 ease-out group-hover:-translate-y-2">
                    <LibraryArtworkImg
                      path={item.poster_path}
                      size="w500"
                      alt={item.title}
                      loading="lazy"
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="mt-3 px-1">
                    <h3 className="font-heading text-sm sm:text-base font-semibold text-foreground truncate">
                      {item.title}
                    </h3>
                    <div className="mt-0.5 text-[11px] text-muted-foreground truncate tabular-nums">
                      {yr !== "--" ? yr : ""}
                      {itemIsTv && item.created_by?.[0]?.name
                        ? `${yr !== "--" ? " · " : ""}${item.created_by[0].name}`
                        : item.director
                          ? `${yr !== "--" ? " · " : ""}${item.director}`
                          : ""}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* ==================================================================
          05 · RECENT COLLECTIONS (SELECTED REVIEWS REMOVED!)
         ================================================================== */}
      <section aria-labelledby="sec-collections" className="space-y-6 pb-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <div className="text-[10.5px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
              05 · Curated Lists
            </div>
            <h2
              id="sec-collections"
              className="font-heading mt-1 text-2xl sm:text-3xl font-bold tracking-tight text-foreground"
            >
              Recent Collections
            </h2>
          </div>

          <button
            type="button"
            onClick={onOpenCreateCollection}
            className="self-start sm:self-auto rounded-full px-4 py-2 bg-card hover:bg-foreground hover:text-background text-xs font-semibold text-foreground transition-colors cursor-pointer"
          >
            + New Collection
          </button>
        </div>

        {scopedCollections.length === 0 ? (
          <div className="rounded-[24px] bg-card/70 py-10 px-6 text-xs sm:text-sm text-muted-foreground text-center">
            Create thematic collections to organize films and series into floating shelves.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {scopedCollections.map(({ col, matchedItems }, idx) => (
              <div
                key={col.id}
                role="button"
                tabIndex={0}
                onClick={() => onSelectCollection(col)}
                onKeyDown={(e) => e.key === "Enter" && onSelectCollection(col)}
                className="group rounded-[26px] bg-card/80 hover:bg-elevated p-6 transition-all duration-300 hover:-translate-y-1 shadow-[0_22px_50px_-24px_rgba(0,0,0,0.9)] cursor-pointer space-y-5"
              >
                <div className="grid grid-cols-4 gap-2">
                  {[0, 1, 2, 3].map((slot) => {
                    const it = matchedItems[slot];
                    return it ? (
                      <div key={getCompositeKey(it)} className="aspect-[2/3] rounded-xl overflow-hidden bg-background shadow-md">
                        <LibraryArtworkImg
                          path={it.poster_path}
                          size="w342"
                          alt={it.title}
                          loading="lazy"
                          className="h-full w-full object-cover"
                        />
                      </div>
                    ) : (
                      <div key={slot} className="aspect-[2/3] rounded-xl bg-background/50" />
                    );
                  })}
                </div>

                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <div className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-brand tabular-nums">
                      List {String(idx + 1).padStart(2, "0")} · {matchedItems.length}{" "}
                      {matchedItems.length === 1 ? "title" : "titles"}
                    </div>
                    <h3 className="font-heading mt-1 text-xl font-bold text-foreground truncate">
                      {col.title}
                    </h3>
                    {col.description && (
                      <p className="mt-1.5 text-xs text-muted-foreground leading-relaxed line-clamp-2">
                        {col.description}
                      </p>
                    )}
                  </div>
                  <ArrowUpRight className="h-4 w-4 shrink-0 text-muted-foreground group-hover:text-foreground transition-colors mt-1" />
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Floating Borderless Customize Projectionist's Four Modal */}
      {customizeFourOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Customize Projectionist's Four"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
          onClick={() => setCustomizeFourOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-[28px] bg-card p-6 space-y-5 shadow-[0_32px_90px_-16px_rgba(0,0,0,0.96)]"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-heading text-base font-bold text-foreground">
                Customize Four ({scopeTag})
              </h3>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setCustomizeFourOpen(false)}
                className="p-1.5 rounded-full text-muted-foreground hover:text-foreground cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-4 gap-1.5">
              {ROMAN.map((num, idx) => (
                <button
                  key={num}
                  type="button"
                  onClick={() => setEditingSlot(idx)}
                  className={cn(
                    "rounded-full py-2 text-xs font-semibold cursor-pointer transition-colors",
                    editingSlot === idx
                      ? "bg-foreground text-background"
                      : "bg-elevated text-muted-foreground hover:text-foreground"
                  )}
                >
                  {num}
                </button>
              ))}
            </div>

            <div className="max-h-64 overflow-y-auto no-scrollbar space-y-1">
              {scopedCatalog.map((it) => {
                const ck = getCompositeKey(it);
                const activeKeys = activeFourItems.map(getCompositeKey);
                const selected = activeKeys[editingSlot] === ck;
                return (
                  <button
                    key={ck}
                    type="button"
                    onClick={() => setFourSlot(mediaFilter, editingSlot, ck, activeKeys)}
                    className={cn(
                      "flex w-full items-center justify-between rounded-2xl px-3.5 py-2.5 text-xs transition-colors cursor-pointer",
                      selected
                        ? "bg-foreground text-background font-semibold"
                        : "text-foreground hover:bg-elevated"
                    )}
                  >
                    <span className="truncate">{it.title}</span>
                    <span className="text-[10.5px] opacity-75 tabular-nums ml-2 shrink-0">
                      {formatYear(it.release_date || it.first_air_date) !== "--"
                        ? formatYear(it.release_date || it.first_air_date)
                        : isTvSeries(it)
                          ? "TV"
                          : "Film"}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
