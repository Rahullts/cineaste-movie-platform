"use client";

import * as React from "react";
import Link from "next/link";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Film,
  Heart,
  LayoutGrid,
  List,
  Star,
  Upload,
} from "lucide-react";
import { formatYear, cn } from "@/lib/utils";
import { formatWatchDuration } from "@/lib/library-metadata";
import { MemoryInsights } from "./memory-insights";
import type { Movie, TimelineActivity, TimelineActivityType, Collection } from "@/types";

export type JourneyEventType = TimelineActivityType;
type DiaryViewMode = "journal" | "calendar" | "posters";

interface TimelineEvent {
  id: string;
  type: JourneyEventType;
  title: string;
  tmdb_id?: number;
  poster_path?: string;
  release_date?: string;
  occurred_at: string;
  dateKey: string;
  rating?: number;
  review?: string;
  is_favorite?: boolean;
  movie?: Movie;
}

interface TimelineSectionProps {
  movies: Movie[];
  activities: TimelineActivity[];
  collections?: Collection[];
  showInsights?: boolean;
  onOpenDetail: (movie: Movie) => void;
  onNavigateToImport: () => void;
}

const EVENT_LABEL: Record<string, string> = {
  watched: "Watched",
  added: "Queued",
  viewed: "Viewed",
  favorited: "Favorited",
  rated: "Rated",
  reviewed: "Reviewed",
  collected: "Collected",
  created_collection: "Collection",
  collection_created: "Collection",
  imported: "Imported",
};

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function DirectDiaryImg({
  path,
  size = "w185",
  alt,
  className,
}: {
  path?: string | null;
  size?: "w185" | "w342";
  alt: string;
  className?: string;
}) {
  const isAbs = Boolean(path && path.startsWith("http"));
  const directSrc = path ? (isAbs ? path : `https://image.tmdb.org/t/p/${size}${path}`) : null;
  const proxySrc =
    path && !isAbs ? `/api/image?path=${encodeURIComponent(path)}&w=${size.replace(/^w/, "")}` : null;
  const [src, setSrc] = React.useState<string | null>(directSrc);
  const [triedProxy, setTriedProxy] = React.useState(false);

  React.useEffect(() => {
    setSrc(directSrc);
    setTriedProxy(false);
  }, [directSrc]);

  if (!src) {
    return (
      <div className="w-full h-full grid place-items-center text-muted-foreground/45 bg-elevated">
        <Film className="w-3.5 h-3.5" />
      </div>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      loading="eager"
      decoding="async"
      onError={() => {
        if (!triedProxy && proxySrc) {
          setTriedProxy(true);
          setSrc(proxySrc);
        } else {
          setSrc(null);
        }
      }}
      className={className}
    />
  );
}

function parseDayParts(dateKey: string): { day: string; weekday: string; monthKey: string; monthLabel: string; shortDate: string } {
  const parts = dateKey.split("-").map(Number);
  if (parts.length === 3 && parts[0] && parts[1] && parts[2]) {
    const d = new Date(parts[0], parts[1] - 1, parts[2]);
    if (!isNaN(d.getTime())) {
      return {
        day: String(parts[2]).padStart(2, "0"),
        weekday: d.toLocaleDateString("en-US", { weekday: "short" }).toUpperCase(),
        monthKey: `${parts[0]}-${String(parts[1]).padStart(2, "0")}`,
        monthLabel: d.toLocaleDateString("en-US", { month: "long", year: "numeric" }),
        shortDate: d.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
      };
    }
  }
  return {
    day: "—",
    weekday: "",
    monthKey: "earlier",
    monthLabel: "Earlier Entries",
    shortDate: "Logged",
  };
}

function FiveStarReadout({ rating10 }: { rating10: number }) {
  const starsOutOf5 = Math.max(0, Math.min(5, rating10 / 2));
  const full = Math.floor(starsOutOf5);
  const hasHalf = starsOutOf5 - full >= 0.25 && starsOutOf5 - full < 0.75;
  const roundedUp = starsOutOf5 - full >= 0.75 ? full + 1 : full;
  return (
    <span className="inline-flex items-center gap-1" aria-label={`Rated ${rating10} out of 10`}>
      <span className="inline-flex items-center gap-0.5 text-foreground">
        {Array.from({ length: 5 }).map((_, i) => {
          const filled = i < roundedUp;
          const half = !filled && hasHalf && i === full;
          return (
            <Star
              key={i}
              className={cn(
                "w-3 h-3",
                filled ? "fill-foreground text-foreground" : half ? "fill-foreground/45 text-foreground/70" : "text-border"
              )}
            />
          );
        })}
      </span>
      <span className="font-mono text-[11px] text-foreground font-medium tabular-nums">
        {rating10}/10
      </span>
    </span>
  );
}

/**
 * Authentic Letterboxd-Grade Movie Diary
 * 3 distinct viewing modes:
 * - Journal: Month-grouped film ledger with Calendar Day stamp, poster, 5-star gold rating & review excerpt
 * - Calendar: Interactive Sun–Sat monthly poster calendar showing real film posters inside each logged day
 * - Posters: Chronological contact-sheet poster wall with compact date & rating captions
 */
export function TimelineSection({
  movies,
  activities,
  collections = [],
  showInsights = false,
  onOpenDetail,
  onNavigateToImport,
}: TimelineSectionProps) {
  const [viewMode, setViewMode] = React.useState<DiaryViewMode>("journal");
  const [filterType, setFilterType] = React.useState<string>("all");
  const [selectedYear, setSelectedYear] = React.useState<string>("all");

  const movieMap = React.useMemo(() => {
    const map = new Map<number, Movie>();
    movies.forEach((m) => {
      const key = m.tmdb_id || m.id;
      if (key) map.set(key, m);
    });
    return map;
  }, [movies]);

  const consolidatedEvents = React.useMemo(() => {
    const priority: Record<string, number> = {
      reviewed: 6,
      watched: 5,
      rated: 4,
      favorited: 3,
      collected: 3,
      added: 2,
      imported: 2,
      viewed: 1,
    };
    const byFilmDay = new Map<string, TimelineEvent>();

    const upsert = (ev: TimelineEvent) => {
      const filmKey = ev.tmdb_id ? `id:${ev.tmdb_id}` : `t:${ev.title.toLowerCase().trim()}`;
      const key = `${filmKey}|${ev.dateKey || "nodate"}`;
      const prev = byFilmDay.get(key);
      if (!prev) {
        byFilmDay.set(key, ev);
        return;
      }
      const pNew = priority[ev.type] || 0;
      const pOld = priority[prev.type] || 0;
      if (pNew > pOld) {
        byFilmDay.set(key, {
          ...ev,
          rating: ev.rating ?? prev.rating,
          review: ev.review || prev.review,
          poster_path: ev.poster_path || prev.poster_path,
          is_favorite: Boolean(ev.is_favorite || prev.is_favorite),
        });
      } else {
        byFilmDay.set(key, {
          ...prev,
          rating: prev.rating ?? ev.rating,
          review: prev.review || ev.review,
          poster_path: prev.poster_path || ev.poster_path,
          is_favorite: Boolean(prev.is_favorite || ev.is_favorite),
        });
      }
    };

    activities.forEach((act) => {
      const movieId = act.tmdb_id;
      const matched = movieId ? movieMap.get(movieId) : undefined;
      const dateKey = act.occurred_at ? act.occurred_at.split("T")[0] : "";
      upsert({
        id: act.id,
        type: act.type,
        title: act.title,
        tmdb_id: movieId,
        poster_path: act.poster_path || matched?.poster_path,
        release_date: matched?.release_date,
        occurred_at: act.occurred_at || "",
        dateKey,
        rating: act.rating ?? matched?.rating,
        review: act.review ?? matched?.review,
        is_favorite: Boolean(matched?.is_favorite),
        movie:
          matched ||
          (movieId
            ? { id: movieId, tmdb_id: movieId, title: act.title, poster_path: act.poster_path }
            : undefined),
      });
    });

    movies.forEach((m) => {
      const mId = m.tmdb_id || m.id;
      if (!mId) return;

      if (m.status === "watched" && (m.watched_date || m.watched_at)) {
        const dateKey = (m.watched_date || m.watched_at || "").slice(0, 10);
        upsert({
          id: `vault-watched-${mId}-${dateKey}`,
          type: "watched",
          title: m.title,
          tmdb_id: mId,
          poster_path: m.poster_path,
          release_date: m.release_date,
          occurred_at: m.watched_at || `${dateKey}T12:00:00Z`,
          dateKey,
          rating: m.rating,
          review: m.review,
          is_favorite: Boolean(m.is_favorite),
          movie: m,
        });
      }

      if (m.created_date && m.status !== "watched") {
        const dateKey = m.created_date.slice(0, 10);
        upsert({
          id: `vault-added-${mId}-${dateKey}`,
          type: "added",
          title: m.title,
          tmdb_id: mId,
          poster_path: m.poster_path,
          release_date: m.release_date,
          occurred_at: m.created_date,
          dateKey,
          rating: m.rating,
          is_favorite: Boolean(m.is_favorite),
          movie: m,
        });
      }
    });

    const events = Array.from(byFilmDay.values());
    const toEpoch = (iso: string) => {
      const t = Date.parse(iso);
      return Number.isFinite(t) ? t : 0;
    };
    events.sort((a, b) => toEpoch(b.occurred_at) - toEpoch(a.occurred_at));
    return events;
  }, [activities, movies, movieMap]);

  const availableYears = React.useMemo(() => {
    const years = new Set<string>();
    consolidatedEvents.forEach((ev) => {
      const yr = ev.dateKey?.slice(0, 4);
      if (yr && /^\d{4}$/.test(yr)) years.add(yr);
    });
    return Array.from(years).sort((a, b) => b.localeCompare(a));
  }, [consolidatedEvents]);

  const filteredEvents = React.useMemo(() => {
    return consolidatedEvents.filter((ev) => {
      if (filterType !== "all" && ev.type !== filterType) return false;
      if (selectedYear !== "all" && ev.dateKey?.slice(0, 4) !== selectedYear) return false;
      return true;
    });
  }, [consolidatedEvents, filterType, selectedYear]);

  const groupedByMonth = React.useMemo(() => {
    const map = new Map<
      string,
      {
        monthKey: string;
        monthLabel: string;
        avgRating: string | null;
        ratingsSum: number;
        ratingsCount: number;
        entries: (TimelineEvent & { day: string; weekday: string; shortDate: string })[];
      }
    >();
    for (const ev of filteredEvents) {
      const { day, weekday, monthKey, monthLabel, shortDate } = parseDayParts(ev.dateKey);
      let bucket = map.get(monthKey);
      if (!bucket) {
        bucket = { monthKey, monthLabel, avgRating: null, ratingsSum: 0, ratingsCount: 0, entries: [] };
        map.set(monthKey, bucket);
      }
      if (typeof ev.rating === "number" && ev.rating > 0) {
        bucket.ratingsSum += ev.rating;
        bucket.ratingsCount += 1;
      }
      bucket.entries.push({ ...ev, day, weekday, shortDate });
    }
    for (const bucket of map.values()) {
      bucket.avgRating =
        bucket.ratingsCount > 0 ? (bucket.ratingsSum / bucket.ratingsCount).toFixed(1) : null;
    }
    return Array.from(map.values());
  }, [filteredEvents]);

  // Calendar Month State (defaults to latest month containing logged films)
  const [calendarCursor, setCalendarCursor] = React.useState<{ year: number; month: number }>(() => {
    const firstValid = consolidatedEvents.find((e) => /^\d{4}-\d{2}-\d{2}$/.test(e.dateKey));
    if (firstValid) {
      const [y, m] = firstValid.dateKey.split("-").map(Number);
      if (y && m) return { year: y, month: m - 1 };
    }
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  });

  React.useEffect(() => {
    const firstValid = filteredEvents.find((e) => /^\d{4}-\d{2}-\d{2}$/.test(e.dateKey));
    if (firstValid) {
      const [y, m] = firstValid.dateKey.split("-").map(Number);
      if (y && m) {
        setCalendarCursor((prev) => {
          const prevKey = `${prev.year}-${String(prev.month + 1).padStart(2, "0")}`;
          const hasEntriesInPrev = filteredEvents.some((ev) => ev.dateKey.startsWith(prevKey));
          return hasEntriesInPrev ? prev : { year: y, month: m - 1 };
        });
      }
    }
  }, [filteredEvents]);

  const calendarGrid = React.useMemo(() => {
    const { year, month } = calendarCursor;
    const firstDow = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const monthPrefix = `${year}-${String(month + 1).padStart(2, "0")}`;
    const byDay = new Map<number, TimelineEvent[]>();
    for (const ev of filteredEvents) {
      if (!ev.dateKey.startsWith(monthPrefix)) continue;
      const dayNum = Number(ev.dateKey.slice(8, 10));
      if (!dayNum) continue;
      const arr = byDay.get(dayNum) || [];
      arr.push(ev);
      byDay.set(dayNum, arr);
    }
    const cells: ({ day: number; items: TimelineEvent[] } | null)[] = [];
    for (let i = 0; i < firstDow; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) cells.push({ day: d, items: byDay.get(d) || [] });
    while (cells.length % 7 !== 0) cells.push(null);
    const label = new Date(year, month, 1).toLocaleDateString("en-US", {
      month: "long",
      year: "numeric",
    });
    return { label, cells };
  }, [calendarCursor, filteredEvents]);

  const stats = React.useMemo(() => {
    const watched = movies.filter((m) => m.status === "watched");
    const totalMinutes = watched.reduce((sum, m) => sum + (Number(m.runtime) || 0), 0);
    const reviewsCount = consolidatedEvents.filter((ev) => Boolean(ev.review && ev.review.trim())).length;
    const rated = watched.filter((m) => typeof m.rating === "number" && m.rating > 0);
    const avg = rated.length > 0 ? (rated.reduce((s, m) => s + Number(m.rating), 0) / rated.length).toFixed(1) : null;
    return {
      screenings: watched.length,
      watchTimeLabel: formatWatchDuration(totalMinutes > 0 ? totalMinutes : null),
      reviewsCount,
      avg,
    };
  }, [movies, consolidatedEvents]);

  const openEventMovie = (ev: TimelineEvent) => {
    const target: Movie =
      ev.movie ||
      ({
        id: ev.tmdb_id || 0,
        tmdb_id: ev.tmdb_id || 0,
        title: ev.title,
        poster_path: ev.poster_path,
      } as Movie);
    if (target.tmdb_id || target.id) onOpenDetail(target);
  };

  return (
    <div className="space-y-6">
      {showInsights && (
        <MemoryInsights
          movies={movies}
          collections={collections}
          activities={activities}
          onOpenMovie={onOpenDetail}
        />
      )}

      {/* Editorial Diary Controls: Stats + View Mode Switcher + Underline Filters */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div className="space-y-0.5">
            <h2 className="font-heading text-xl sm:text-2xl font-bold tracking-[-0.025em] text-foreground">
              Movie Diary
            </h2>
            <p className="text-xs text-muted-foreground tabular-nums">
              <strong className="font-semibold text-foreground">{stats.screenings}</strong>{" "}
              {stats.screenings === 1 ? "film" : "films"} watched
              {stats.watchTimeLabel ? (
                <>
                  {" "}· <strong className="font-semibold text-foreground">{stats.watchTimeLabel}</strong>
                </>
              ) : null}
              {stats.reviewsCount > 0 ? (
                <>
                  {" "}· <strong className="font-semibold text-foreground">{stats.reviewsCount}</strong>{" "}
                  {stats.reviewsCount === 1 ? "review" : "reviews"}
                </>
              ) : null}
              {stats.avg ? (
                <>
                  {" "}· <strong className="font-semibold text-foreground">★ {stats.avg}</strong> avg
                </>
              ) : null}
            </p>
          </div>

          {/* 3-Way Diary View Switcher (Journal | Calendar | Posters) */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {availableYears.length > 1 && (
              <select
                value={selectedYear}
                onChange={(e) => setSelectedYear(e.target.value)}
                aria-label="Filter diary by year"
                className="h-9 px-3 rounded-md bg-card border border-border text-xs text-foreground focus:outline-none focus:border-primary cursor-pointer"
              >
                <option value="all">All Years</option>
                {availableYears.map((yr) => (
                  <option key={yr} value={yr}>
                    {yr}
                  </option>
                ))}
              </select>
            )}

            <div
              role="group"
              aria-label="Diary View Mode"
              className="inline-flex items-center rounded-md bg-card border border-border p-0.5"
            >
              {[
                { key: "journal" as const, label: "Journal", icon: List },
                { key: "calendar" as const, label: "Calendar", icon: CalendarDays },
                { key: "posters" as const, label: "Posters", icon: LayoutGrid },
              ].map((m) => {
                const Icon = m.icon;
                const active = viewMode === m.key;
                return (
                  <button
                    key={m.key}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setViewMode(m.key)}
                    className={cn(
                      "h-8 px-3 rounded text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer",
                      active
                        ? "bg-elevated text-foreground font-semibold"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{m.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Underline Filter Bar */}
        <div className="flex items-center gap-5 overflow-x-auto no-scrollbar border-b border-border">
          {[
            { id: "all", label: "All Entries" },
            { id: "watched", label: "Watched" },
            { id: "reviewed", label: "Reviews" },
            { id: "favorited", label: "Favorites" },
            { id: "rated", label: "Rated" },
            { id: "added", label: "Watchlist" },
          ].map((tab) => {
            const active = filterType === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                aria-pressed={active}
                onClick={() => setFilterType(tab.id)}
                className={cn(
                  "pb-2.5 pt-1 text-xs whitespace-nowrap border-b-2 -mb-px transition-colors cursor-pointer shrink-0",
                  active
                    ? "border-primary text-foreground font-semibold"
                    : "border-transparent text-muted-foreground hover:text-foreground"
                )}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Empty State */}
      {filteredEvents.length === 0 ? (
        <div className="py-14 px-6 border-b border-border text-center space-y-4">
          <div className="space-y-1.5 max-w-md mx-auto">
            <h3 className="font-heading text-lg font-bold text-foreground">
              {filterType !== "all" || selectedYear !== "all"
                ? "No entries match this filter"
                : "Your film diary is empty."}
            </h3>
            <p className="text-xs sm:text-sm text-muted-foreground">
              {filterType !== "all" || selectedYear !== "all"
                ? "Switch back to All Entries or another year to view logged screenings."
                : "Mark watched films, write short screening notes, or import your Letterboxd diary to build your visual film journal."}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={onNavigateToImport}
              className="h-9 px-4 rounded-md bg-primary text-primary-foreground text-xs font-semibold inline-flex items-center gap-1.5 hover:brightness-105 transition cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Import CSV</span>
            </button>
            <Link
              href="/discover"
              className="h-9 px-4 rounded-md border border-border hover:border-foreground/40 text-foreground text-xs font-medium inline-flex items-center gap-1.5 transition"
            >
              <span>Browse Discover</span>
            </Link>
          </div>
        </div>
      ) : viewMode === "calendar" ? (
        /* INTERACTIVE MONTHLY POSTER CALENDAR GRID */
        <section aria-label="Monthly Screening Calendar" className="space-y-4">
          <div className="flex items-center justify-between border-b border-foreground/20 dark:border-white/20 pb-3">
            <h3 className="font-heading text-lg font-bold text-foreground tracking-[-0.015em]">
              {calendarGrid.label}
            </h3>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                aria-label="Previous month"
                onClick={() =>
                  setCalendarCursor((prev) =>
                    prev.month === 0
                      ? { year: prev.year - 1, month: 11 }
                      : { year: prev.year, month: prev.month - 1 }
                  )
                }
                className="w-8 h-8 rounded-md bg-card border border-border hover:border-foreground/40 text-foreground grid place-items-center cursor-pointer transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label="Next month"
                onClick={() =>
                  setCalendarCursor((prev) =>
                    prev.month === 11
                      ? { year: prev.year + 1, month: 0 }
                      : { year: prev.year, month: prev.month + 1 }
                  )
                }
                className="w-8 h-8 rounded-md bg-card border border-border hover:border-foreground/40 text-foreground grid place-items-center cursor-pointer transition-colors"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-px bg-border border border-border rounded-md overflow-hidden">
            {WEEKDAYS.map((wd) => (
              <div
                key={wd}
                className="bg-card py-2 text-center font-mono text-[10px] uppercase tracking-widest text-muted-foreground"
              >
                {wd}
              </div>
            ))}

            {calendarGrid.cells.map((cell, idx) => {
              if (!cell) {
                return <div key={`empty-${idx}`} className="bg-background min-h-[82px] sm:min-h-[118px]" />;
              }
              const lead = cell.items[0];
              return (
                <div
                  key={cell.day}
                  className={cn(
                    "relative bg-card min-h-[82px] sm:min-h-[118px] p-1.5 flex flex-col justify-between",
                    lead ? "hover:bg-elevated transition-colors" : ""
                  )}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={cn(
                        "font-mono text-[11px] tabular-nums",
                        lead ? "text-foreground font-semibold" : "text-muted-foreground/60"
                      )}
                    >
                      {cell.day}
                    </span>
                    {cell.items.length > 1 && (
                      <span className="font-mono text-[9.5px] px-1 rounded bg-elevated text-muted-foreground">
                        +{cell.items.length - 1}
                      </span>
                    )}
                  </div>

                  {lead && (
                    <button
                      type="button"
                      onClick={() => openEventMovie(lead)}
                      title={lead.title}
                      className="mt-1 flex items-end gap-1.5 w-full text-left cursor-pointer group"
                    >
                      <div className="w-9 h-[54px] sm:w-12 sm:h-[72px] rounded-sm overflow-hidden bg-elevated border border-border/80 shrink-0">
                        <DirectDiaryImg
                          path={lead.poster_path}
                          size="w185"
                          alt={lead.title}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="hidden lg:block min-w-0 flex-1">
                        <p className="text-[11px] font-semibold text-foreground line-clamp-2 leading-tight group-hover:text-primary transition-colors">
                          {lead.title}
                        </p>
                        {typeof lead.rating === "number" && lead.rating > 0 && (
                          <p className="text-[10px] text-foreground/85 tabular-nums mt-0.5">
                            ★ {lead.rating}/10
                          </p>
                        )}
                      </div>
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      ) : viewMode === "posters" ? (
        /* CHRONOLOGICAL UNIQUE POSTER CONTACT-SHEET */
        <section aria-label="Diary Poster Wall" className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-x-4 gap-y-6">
          {filteredEvents
            .filter((ev, idx, arr) => {
              const key = ev.tmdb_id ? `id:${ev.tmdb_id}` : `t:${ev.title.toLowerCase().trim()}`;
              return arr.findIndex((o) => (o.tmdb_id ? `id:${o.tmdb_id}` : `t:${o.title.toLowerCase().trim()}`) === key) === idx;
            })
            .map((ev) => {
            const { shortDate } = parseDayParts(ev.dateKey);
            return (
              <article
                key={ev.id}
                onClick={() => openEventMovie(ev)}
                className="group space-y-1.5 cursor-pointer"
              >
                <div className="relative aspect-[2/3] rounded-md overflow-hidden bg-elevated border border-border/70 group-hover:border-foreground/40 transition-colors">
                  <DirectDiaryImg
                    path={ev.poster_path}
                    size="w342"
                    alt={ev.title}
                    className="w-full h-full object-cover"
                  />
                  {ev.is_favorite && (
                    <span className="absolute top-1.5 right-1.5 w-5 h-5 rounded-sm bg-rose-500 text-white grid place-items-center">
                      <Heart className="w-2.5 h-2.5 fill-current" />
                    </span>
                  )}
                </div>
                <div className="space-y-0.5">
                  <p className="text-xs font-semibold text-foreground truncate group-hover:text-primary transition-colors">
                    {ev.title}
                  </p>
                  <div className="flex items-center justify-between text-[11px] text-muted-foreground tabular-nums">
                    <span>{shortDate}</span>
                    {typeof ev.rating === "number" && ev.rating > 0 ? (
                      <span className="text-foreground font-medium">★ {ev.rating}/10</span>
                    ) : (
                      <span>{EVENT_LABEL[ev.type] || "Logged"}</span>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </section>
      ) : (
        /* LETTERBOXD-GRADE MONTH-GROUPED FILM JOURNAL */
        <div className="space-y-10">
          {groupedByMonth.map((group) => (
            <section key={group.monthKey} aria-label={group.monthLabel} className="space-y-1">
              <div className="flex items-baseline justify-between border-b border-foreground/20 dark:border-white/20 pb-2.5">
                <h3 className="font-heading text-base sm:text-lg font-bold tracking-[-0.015em] text-foreground">
                  {group.monthLabel}
                </h3>
                <div className="flex items-center gap-3 font-mono text-[11px] text-muted-foreground tabular-nums">
                  <span>
                    {group.entries.length} {group.entries.length === 1 ? "entry" : "entries"}
                  </span>
                  {group.avgRating && (
                    <span className="text-foreground font-semibold">★ {group.avgRating} avg</span>
                  )}
                </div>
              </div>

              <div className="divide-y divide-border">
                {group.entries.map((ev) => {
                  const releaseYear = formatYear(ev.release_date || ev.movie?.release_date);
                  const eventLabel = EVENT_LABEL[ev.type] || "Logged";
                  return (
                    <article
                      key={ev.id}
                      onClick={() => openEventMovie(ev)}
                      className="grid grid-cols-[44px_46px_minmax(0,1fr)] md:grid-cols-[56px_48px_minmax(0,240px)_148px_minmax(0,1fr)_auto] items-start md:items-center gap-3 sm:gap-4 py-3.5 px-2 -mx-2 hover:bg-card transition-colors cursor-pointer group"
                    >
                      {/* Calendar Day Stamp */}
                      <div className="text-center select-none pt-0.5 md:pt-0">
                        <div className="font-heading text-xl sm:text-2xl font-bold leading-none text-foreground tabular-nums">
                          {ev.day}
                        </div>
                        {ev.weekday && (
                          <div className="font-mono text-[9.5px] tracking-widest text-muted-foreground mt-1">
                            {ev.weekday}
                          </div>
                        )}
                      </div>

                      {/* Sharp 2:3 Poster */}
                      <div className="w-11 h-[66px] rounded-sm overflow-hidden bg-elevated border border-border/70 shrink-0">
                        <DirectDiaryImg
                          path={ev.poster_path}
                          size="w185"
                          alt={ev.title}
                          className="w-full h-full object-cover"
                        />
                      </div>

                      {/* Film Title & Meta */}
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                          <span className="text-sm sm:text-[15px] font-semibold text-foreground group-hover:text-primary transition-colors truncate max-w-full">
                            {ev.title}
                          </span>
                          {releaseYear && releaseYear !== "--" && (
                            <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
                              {releaseYear}
                            </span>
                          )}
                        </div>

                        {/* Mobile Rating & Review */}
                        <div className="flex flex-wrap items-center gap-2.5 md:hidden">
                          {typeof ev.rating === "number" && ev.rating > 0 && (
                            <FiveStarReadout rating10={ev.rating} />
                          )}
                          {ev.is_favorite && (
                            <Heart className="w-3.5 h-3.5 text-rose-400 fill-rose-400" aria-label="Favorite" />
                          )}
                          <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                            {eventLabel}
                          </span>
                        </div>

                        {ev.review && ev.review.trim().length > 0 && (
                          <p className="md:hidden text-xs text-muted-foreground italic line-clamp-2 pt-0.5">
                            &ldquo;{ev.review.trim()}&rdquo;
                          </p>
                        )}
                      </div>

                      {/* Desktop Rating Column */}
                      <div className="hidden md:flex items-center gap-2">
                        {typeof ev.rating === "number" && ev.rating > 0 ? (
                          <FiveStarReadout rating10={ev.rating} />
                        ) : (
                          <span className="text-xs text-muted-foreground">—</span>
                        )}
                        {ev.is_favorite && (
                          <Heart className="w-3.5 h-3.5 text-rose-400 fill-rose-400 shrink-0" aria-label="Favorite" />
                        )}
                      </div>

                      {/* Desktop Review Quote */}
                      <p className="hidden md:block text-xs text-muted-foreground italic line-clamp-2">
                        {ev.review && ev.review.trim().length > 0
                          ? `\u201C${ev.review.trim()}\u201D`
                          : "—"}
                      </p>

                      {/* Event Label */}
                      <span className="hidden md:inline-block font-mono text-[10.5px] uppercase tracking-wider text-muted-foreground text-right">
                        {eventLabel}
                      </span>
                    </article>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
