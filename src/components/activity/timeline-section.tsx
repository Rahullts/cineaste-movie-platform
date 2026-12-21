"use client";

import * as React from "react";
import Link from "next/link";
import {
  Bookmark,
  Calendar,
  CheckCircle2,
  Clock,
  Eye,
  Film,
  Heart,
  MessageSquare,
  Star,
  Upload,
} from "lucide-react";
import { formatYear, cn } from "@/lib/utils";
import { getTmdbImageUrl } from "@/lib/image-util";
import { formatWatchDuration } from "@/lib/library-metadata";
import { MemoryInsights } from "./memory-insights";
import type { Movie, TimelineActivity, TimelineActivityType, Collection } from "@/types";

export type JourneyEventType = TimelineActivityType;

interface TimelineEvent {
  id: string;
  type: JourneyEventType;
  title: string;
  tmdb_id?: number;
  poster_path?: string;
  release_date?: string;
  occurred_at: string;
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

const EVENT_BADGE: Record<string, { label: string; className: string }> = {
  watched: { label: "Watched", className: "bg-primary/15 text-primary" },
  added: { label: "Watchlist", className: "bg-indigo-500/15 text-indigo-300" },
  viewed: { label: "Viewed", className: "bg-sky-500/15 text-sky-300" },
  favorited: { label: "Favorite", className: "bg-rose-500/15 text-rose-300" },
  rated: { label: "Rated", className: "bg-amber-500/15 text-amber-300" },
  reviewed: { label: "Review", className: "bg-primary/15 text-primary" },
  collected: { label: "Collected", className: "bg-purple-500/15 text-purple-300" },
  created_collection: { label: "Collection", className: "bg-purple-500/15 text-purple-300" },
  collection_created: { label: "Collection", className: "bg-purple-500/15 text-purple-300" },
  imported: { label: "Imported", className: "bg-cyan-500/15 text-cyan-300" },
};

function parseDayParts(dateKey: string): { day: string; weekday: string; monthKey: string; monthLabel: string } {
  const parts = dateKey.split("-").map(Number);
  if (parts.length === 3 && parts[0] && parts[1] && parts[2]) {
    const d = new Date(parts[0], parts[1] - 1, parts[2]);
    if (!isNaN(d.getTime())) {
      return {
        day: String(parts[2]).padStart(2, "0"),
        weekday: d.toLocaleDateString("en-US", { weekday: "short" }).toUpperCase(),
        monthKey: `${parts[0]}-${String(parts[1]).padStart(2, "0")}`,
        monthLabel: d.toLocaleDateString("en-US", { month: "long", year: "numeric" }),
      };
    }
  }
  return {
    day: "—",
    weekday: "",
    monthKey: "earlier",
    monthLabel: "Earlier Entries",
  };
}

function formatEventTime(isoString: string): string | null {
  if (!isoString) return null;
  if (isoString.endsWith("T12:00:00Z") || isoString.endsWith("T00:00:00Z")) return null;
  try {
    const d = new Date(isoString);
    if (isNaN(d.getTime())) return null;
    return d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  } catch {
    return null;
  }
}

/**
 * Editorial Month-Grouped Movie Diary Ledger
 * Clean Letterboxd-inspired calendar rows: Day numeral | Compact Poster | Title & Year |
 * Actual Rating / Heart / Review Excerpt | Event Badge — zero bloated KPI cards or boilerplate text.
 */
export function TimelineSection({
  movies,
  activities,
  collections = [],
  showInsights = true,
  onOpenDetail,
  onNavigateToImport,
}: TimelineSectionProps) {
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
    const events: TimelineEvent[] = [];
    const seen = new Set<string>();

    activities.forEach((act) => {
      const movieId = act.tmdb_id;
      const matched = movieId ? movieMap.get(movieId) : undefined;
      const dateKey = act.occurred_at ? act.occurred_at.split("T")[0] : "";
      const dedupKey = `${act.type}-${movieId || act.title}-${dateKey}`;
      if (!seen.has(dedupKey)) {
        seen.add(dedupKey);
        events.push({
          id: act.id,
          type: act.type,
          title: act.title,
          tmdb_id: movieId,
          poster_path: act.poster_path || matched?.poster_path,
          release_date: matched?.release_date,
          occurred_at: act.occurred_at || "",
          rating: act.rating ?? matched?.rating,
          review: act.review ?? matched?.review,
          is_favorite: Boolean(matched?.is_favorite),
          movie:
            matched ||
            (movieId
              ? { id: movieId, tmdb_id: movieId, title: act.title, poster_path: act.poster_path }
              : undefined),
        });
      }
    });

    movies.forEach((m) => {
      const mId = m.tmdb_id || m.id;
      if (!mId) return;

      if (m.status === "watched" && m.watched_date) {
        const dateKey = m.watched_date.slice(0, 10);
        const dedupKey = `watched-${mId}-${dateKey}`;
        if (!seen.has(dedupKey)) {
          seen.add(dedupKey);
          events.push({
            id: `vault-watched-${mId}-${dateKey}`,
            type: "watched",
            title: m.title,
            tmdb_id: mId,
            poster_path: m.poster_path,
            release_date: m.release_date,
            occurred_at: m.watched_at || `${dateKey}T12:00:00Z`,
            rating: m.rating,
            review: m.review,
            is_favorite: Boolean(m.is_favorite),
            movie: m,
          });
        }
      }

      if (m.created_date) {
        const dateKey = m.created_date.slice(0, 10);
        const dedupKey = `added-${mId}-${dateKey}`;
        if (!seen.has(dedupKey)) {
          seen.add(dedupKey);
          events.push({
            id: `vault-added-${mId}-${dateKey}`,
            type: "added",
            title: m.title,
            tmdb_id: mId,
            poster_path: m.poster_path,
            release_date: m.release_date,
            occurred_at: m.created_date,
            rating: m.rating,
            is_favorite: Boolean(m.is_favorite),
            movie: m,
          });
        }
      }
    });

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
      const yr = ev.occurred_at?.slice(0, 4);
      if (yr && /^\d{4}$/.test(yr)) years.add(yr);
    });
    return Array.from(years).sort((a, b) => b.localeCompare(a));
  }, [consolidatedEvents]);

  const filteredEvents = React.useMemo(() => {
    return consolidatedEvents.filter((ev) => {
      if (filterType !== "all" && ev.type !== filterType) return false;
      if (selectedYear !== "all" && ev.occurred_at?.slice(0, 4) !== selectedYear) return false;
      return true;
    });
  }, [consolidatedEvents, filterType, selectedYear]);

  const groupedByMonth = React.useMemo(() => {
    const map = new Map<
      string,
      { monthKey: string; monthLabel: string; entries: (TimelineEvent & { day: string; weekday: string })[] }
    >();
    for (const ev of filteredEvents) {
      const dateKey = ev.occurred_at ? ev.occurred_at.split("T")[0] : "";
      const { day, weekday, monthKey, monthLabel } = parseDayParts(dateKey);
      let bucket = map.get(monthKey);
      if (!bucket) {
        bucket = { monthKey, monthLabel, entries: [] };
        map.set(monthKey, bucket);
      }
      bucket.entries.push({ ...ev, day, weekday });
    }
    return Array.from(map.values());
  }, [filteredEvents]);

  const stats = React.useMemo(() => {
    const watched = movies.filter((m) => m.status === "watched");
    const totalMinutes = watched.reduce((sum, m) => sum + (Number(m.runtime) || 0), 0);
    const activeDays = new Set(
      consolidatedEvents.map((ev) => ev.occurred_at?.slice(0, 10)).filter(Boolean)
    ).size;
    return {
      screenings: watched.length,
      watchTimeLabel: formatWatchDuration(totalMinutes > 0 ? totalMinutes : null),
      activeDays,
    };
  }, [movies, consolidatedEvents]);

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

      {/* Minimal Single-Row Summary & Filter Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 rounded-2xl bg-card/85 glass-rim px-4 sm:px-5 py-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: "all", label: "All" },
            { id: "watched", label: "Watched", icon: CheckCircle2 },
            { id: "added", label: "Watchlist", icon: Bookmark },
            { id: "favorited", label: "Favorites", icon: Heart },
            { id: "rated", label: "Rated", icon: Star },
            { id: "reviewed", label: "Reviews", icon: MessageSquare },
            { id: "viewed", label: "Viewed", icon: Eye },
          ].map((tab) => {
            const active = filterType === tab.id;
            const TabIcon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                aria-pressed={active}
                onClick={() => setFilterType(tab.id)}
                className={cn(
                  "h-8 px-3 rounded-full text-xs font-medium inline-flex items-center gap-1.5 transition cursor-pointer",
                  active
                    ? "bg-primary text-primary-foreground font-semibold"
                    : "text-muted-foreground hover:text-foreground hover:bg-elevated"
                )}
              >
                {TabIcon && <TabIcon className="w-3 h-3" />}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted-foreground tabular-nums">
          <span>
            <strong className="text-foreground font-semibold">{stats.screenings}</strong>{" "}
            {stats.screenings === 1 ? "film" : "films"} logged
          </span>
          {stats.watchTimeLabel && (
            <span>
              <strong className="text-foreground font-semibold">{stats.watchTimeLabel}</strong>{" "}
              watched
            </span>
          )}
          {stats.activeDays > 0 && (
            <span>
              <strong className="text-foreground font-semibold">{stats.activeDays}</strong>{" "}
              {stats.activeDays === 1 ? "day" : "days"}
            </span>
          )}
          {availableYears.length > 0 && (
            <div className="inline-flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-primary" />
              <select
                value={selectedYear}
                onChange={(e) => setSelectedYear(e.target.value)}
                aria-label="Filter diary by year"
                className="h-8 px-2.5 rounded-full bg-elevated border-0 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40 cursor-pointer"
              >
                <option value="all">All Years</option>
                {availableYears.map((yr) => (
                  <option key={yr} value={yr}>
                    {yr}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      </div>

      {/* Empty State */}
      {groupedByMonth.length === 0 ? (
        <div className="py-14 px-6 text-center rounded-2xl bg-card/85 glass-rim space-y-4">
          <span className="w-12 h-12 rounded-full bg-primary/15 text-primary grid place-items-center mx-auto">
            <Film className="w-6 h-6" />
          </span>
          <div className="space-y-1 max-w-md mx-auto">
            <h3 className="font-heading text-lg font-bold text-foreground">
              {filterType !== "all" || selectedYear !== "all"
                ? "No diary entries match this filter"
                : "Your Movie Diary is Empty"}
            </h3>
            <p className="text-xs sm:text-sm text-muted-foreground">
              {filterType !== "all" || selectedYear !== "all"
                ? "Switch back to All or choose another year to see your logged films."
                : "Log watched films, rate titles, or import your Letterboxd history to build a clean month-by-month diary."}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={onNavigateToImport}
              className="h-9 px-4 rounded-full bg-primary text-primary-foreground text-xs font-semibold inline-flex items-center gap-1.5 hover:brightness-110 transition cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Import History</span>
            </button>
            <Link
              href="/discover"
              className="h-9 px-4 rounded-full bg-elevated hover:bg-accent text-foreground text-xs font-semibold inline-flex items-center gap-1.5 transition"
            >
              <span>Explore Movies</span>
            </Link>
          </div>
        </div>
      ) : (
        /* Month-Grouped Letterboxd-Style Diary Ledger */
        <div className="space-y-7">
          {groupedByMonth.map((group) => (
            <section key={group.monthKey} aria-label={group.monthLabel} className="space-y-2.5">
              <div className="flex items-center justify-between px-1">
                <div className="flex items-center gap-2.5">
                  <span className="section-accent-bar" aria-hidden="true" />
                  <h3 className="font-heading text-sm sm:text-base font-bold tracking-[-0.01em] text-foreground">
                    {group.monthLabel}
                  </h3>
                </div>
                <span className="text-xs text-muted-foreground tabular-nums">
                  {group.entries.length} {group.entries.length === 1 ? "entry" : "entries"}
                </span>
              </div>

              <div className="rounded-2xl bg-card/85 glass-rim divide-y divide-border/50 overflow-hidden">
                {group.entries.map((ev) => {
                  const badge = EVENT_BADGE[ev.type] || {
                    label: "Logged",
                    className: "bg-secondary text-foreground",
                  };
                  const posterUrl = getTmdbImageUrl(ev.poster_path, "w185");
                  const releaseYear = formatYear(ev.release_date || ev.movie?.release_date);
                  const timeLabel = formatEventTime(ev.occurred_at);
                  const target: Movie =
                    ev.movie ||
                    ({
                      id: ev.tmdb_id || 0,
                      tmdb_id: ev.tmdb_id || 0,
                      title: ev.title,
                      poster_path: ev.poster_path,
                    } as Movie);

                  return (
                    <div
                      key={ev.id}
                      onClick={() => (target.tmdb_id || target.id) && onOpenDetail(target)}
                      className="flex items-start sm:items-center gap-3 sm:gap-4 px-3.5 sm:px-5 py-3 hover:bg-elevated/60 transition-colors cursor-pointer group"
                    >
                      {/* Calendar Day Column */}
                      <div className="w-9 shrink-0 text-center pt-1 sm:pt-0 select-none">
                        <div className="font-heading text-base sm:text-lg font-bold leading-none text-foreground tabular-nums">
                          {ev.day}
                        </div>
                        {ev.weekday && (
                          <div className="text-[9px] font-semibold tracking-wider text-muted-foreground mt-0.5">
                            {ev.weekday}
                          </div>
                        )}
                      </div>

                      {/* Compact 2:3 Poster Thumbnail */}
                      <div className="w-10 h-[60px] sm:w-11 sm:h-[66px] rounded-lg overflow-hidden bg-elevated shrink-0 ring-1 ring-white/[0.06]">
                        {posterUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={posterUrl}
                            alt={ev.title}
                            loading="lazy"
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                          />
                        ) : (
                          <div className="w-full h-full grid place-items-center text-muted-foreground/50">
                            <Film className="w-4 h-4" />
                          </div>
                        )}
                      </div>

                      {/* Title, Year & Optional Real User Review Snippet */}
                      <div className="flex-1 min-w-0 space-y-1">
                        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                          <span className="font-heading text-sm sm:text-[15px] font-semibold text-foreground group-hover:text-primary transition-colors truncate max-w-full">
                            {ev.title}
                          </span>
                          {releaseYear && releaseYear !== "--" && (
                            <span className="text-xs text-muted-foreground tabular-nums">
                              {releaseYear}
                            </span>
                          )}
                        </div>

                        {ev.review && ev.review.trim().length > 0 && (
                          <p className="text-xs text-muted-foreground italic line-clamp-1">
                            &ldquo;{ev.review.trim()}&rdquo;
                          </p>
                        )}

                        <div className="flex flex-wrap items-center gap-2 sm:hidden pt-0.5">
                          <span className={cn("px-2 py-0.5 rounded-full text-[10px] font-semibold", badge.className)}>
                            {badge.label}
                          </span>
                          {typeof ev.rating === "number" && ev.rating > 0 && (
                            <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-[#FFD60A] tabular-nums">
                              <Star className="w-3 h-3 fill-[#FFD60A]" />
                              {(ev.rating / 2).toFixed(1)}
                            </span>
                          )}
                          {ev.is_favorite && (
                            <Heart className="w-3 h-3 text-rose-400 fill-rose-400" aria-label="Favorite" />
                          )}
                        </div>
                      </div>

                      {/* Desktop Right Metadata Columns */}
                      <div className="hidden sm:flex items-center gap-3 shrink-0">
                        {typeof ev.rating === "number" && ev.rating > 0 && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/15 text-[#FFD60A] text-xs font-semibold tabular-nums">
                            <Star className="w-3 h-3 fill-[#FFD60A]" />
                            {(ev.rating / 2).toFixed(1)}
                          </span>
                        )}

                        {ev.is_favorite && (
                          <Heart className="w-3.5 h-3.5 text-rose-400 fill-rose-400" aria-label="Favorite" />
                        )}

                        <span className={cn("px-2.5 py-0.5 rounded-full text-[11px] font-semibold", badge.className)}>
                          {badge.label}
                        </span>

                        {timeLabel && (
                          <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground tabular-nums w-16 justify-end">
                            <Clock className="w-3 h-3 opacity-70" />
                            {timeLabel}
                          </span>
                        )}
                      </div>
                    </div>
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
