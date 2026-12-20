"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import {
  Calendar,
  Film,
  Bookmark,
  CheckCircle2,
  Eye,
  Clock,
  TrendingUp,
  Upload,
  ArrowRight,
  Heart,
  Star,
  FolderHeart,
  Link2,
  MessageSquare,
} from "lucide-react";
import { formatYear } from "@/lib/utils";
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

const DEFAULT_JOURNEY_STYLE = {
  label: "Vault Activity",
  description: "Recorded personal cinema event",
  icon: Film,
  color: "text-primary",
  badgeStyle: "bg-primary/15 text-primary border-0",
  dotStyle: "bg-primary ring-primary/30 shadow-[0_0_10px_var(--primary)]",
};

const JOURNEY_CONFIG: Record<
  string,
  {
    label: string;
    description: string;
    icon: React.ComponentType<{ className?: string }>;
    color: string;
    badgeStyle: string;
    dotStyle: string;
  }
> = {
  watched: {
    label: "Marked as Watched",
    description: "Completed screening logged in personal vault",
    icon: CheckCircle2,
    color: "text-primary",
    badgeStyle: "bg-primary/15 text-primary border-0",
    dotStyle: "bg-primary ring-primary/30 shadow-[0_0_10px_var(--primary)]",
  },
  added: {
    label: "Added to Watchlist",
    description: "Saved to personal queue for future screening",
    icon: Bookmark,
    color: "text-indigo-400",
    badgeStyle: "bg-indigo-500/15 text-indigo-300 border-0",
    dotStyle: "bg-indigo-400 ring-indigo-400/30 shadow-[0_0_10px_rgba(129,140,248,0.5)]",
  },
  viewed: {
    label: "Movie Opened",
    description: "Explored movie details, synopsis & credits",
    icon: Eye,
    color: "text-cyan-400",
    badgeStyle: "bg-cyan-500/15 text-cyan-300 border-0",
    dotStyle: "bg-cyan-400 ring-cyan-400/30 shadow-[0_0_10px_rgba(34,211,238,0.5)]",
  },
  favorited: {
    label: "Added to Favorites",
    description: "Highlighted among personal all-time favorites",
    icon: Heart,
    color: "text-rose-400",
    badgeStyle: "bg-rose-500/15 text-rose-300 border-0",
    dotStyle: "bg-rose-400 ring-rose-400/30 shadow-[0_0_10px_rgba(244,63,94,0.5)]",
  },
  rated: {
    label: "Rated Film",
    description: "Logged a personal score out of 10",
    icon: Star,
    color: "text-amber-400",
    badgeStyle: "bg-amber-500/15 text-amber-300 border-0",
    dotStyle: "bg-amber-400 ring-amber-400/30 shadow-[0_0_10px_rgba(251,191,36,0.5)]",
  },
  reviewed: {
    label: "Wrote Screening Notes",
    description: "Captured personal review reflections",
    icon: MessageSquare,
    color: "text-primary",
    badgeStyle: "bg-primary/15 text-primary border-0",
    dotStyle: "bg-primary ring-primary/30 shadow-[0_0_10px_var(--primary)]",
  },
  collected: {
    label: "Added to Collection",
    description: "Curated into a themed personal shelf",
    icon: FolderHeart,
    color: "text-purple-400",
    badgeStyle: "bg-purple-500/15 text-purple-300 border-0",
    dotStyle: "bg-purple-400 ring-purple-400/30 shadow-[0_0_10px_rgba(192,132,252,0.5)]",
  },
  created_collection: {
    label: "Created Collection",
    description: "Opened a new custom film shelf",
    icon: FolderHeart,
    color: "text-purple-400",
    badgeStyle: "bg-purple-500/15 text-purple-300 border-0",
    dotStyle: "bg-purple-400 ring-purple-400/30 shadow-[0_0_10px_rgba(192,132,252,0.5)]",
  },
  collection_created: {
    label: "Created Collection",
    description: "Opened a new custom film shelf",
    icon: FolderHeart,
    color: "text-purple-400",
    badgeStyle: "bg-purple-500/15 text-purple-300 border-0",
    dotStyle: "bg-purple-400 ring-purple-400/30 shadow-[0_0_10px_rgba(192,132,252,0.5)]",
  },
  imported: {
    label: "Imported Archive",
    description: "Synchronized historical film log",
    icon: Link2,
    color: "text-sky-400",
    badgeStyle: "bg-sky-500/15 text-sky-300 border-0",
    dotStyle: "bg-sky-400 ring-sky-400/30 shadow-[0_0_10px_rgba(56,189,248,0.5)]",
  },
};

/**
 * Format day-by-day headings: "Today", "Yesterday", or "24 October 2026"
 */
function formatTimelineDayHeading(dateKey: string): string {
  if (!dateKey || dateKey === "unknown") return "Earlier Timeline";

  const todayStr = new Date().toISOString().split("T")[0];
  const yesterdayDate = new Date();
  yesterdayDate.setDate(yesterdayDate.getDate() - 1);
  const yesterdayStr = yesterdayDate.toISOString().split("T")[0];

  if (dateKey === todayStr) return "Today";
  if (dateKey === yesterdayStr) return "Yesterday";

  const parts = dateKey.split("-").map(Number);
  if (parts.length === 3 && parts[0] && parts[1] && parts[2]) {
    const d = new Date(parts[0], parts[1] - 1, parts[2]);
    if (!isNaN(d.getTime())) {
      return d.toLocaleDateString("en-GB", {
        day: "numeric",
        month: "long",
        year: "numeric",
      });
    }
  }

  return dateKey;
}

/**
 * Format time of event (e.g. "10:45 AM") if timestamp is not a midnight/fallback date
 */
function formatEventTime(isoString: string): string | null {
  if (!isoString) return null;
  if (isoString.endsWith("T12:00:00Z") || isoString.endsWith("T00:00:00Z")) {
    return null; // Date-only import, omit artificial time
  }
  try {
    const d = new Date(isoString);
    if (isNaN(d.getTime())) return null;
    return d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  } catch {
    return null;
  }
}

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

  // Consolidate all real journey & diary events using stored timestamps
  const consolidatedEvents = React.useMemo(() => {
    const events: TimelineEvent[] = [];
    const seen = new Set<string>();

    // 1. Explicit activities from library store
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
          rating: act.rating,
          review: act.review,
          movie: matched || (movieId ? { id: movieId, tmdb_id: movieId, title: act.title, poster_path: act.poster_path } : undefined),
        });
      }
    });

    // 2. Movie Vault records (Preserve original stored dates for saved and watched films)
    movies.forEach((m) => {
      const mId = m.tmdb_id || m.id;
      if (!mId) return;

      // Watched Journey Events
      if (m.status === "watched" && m.watched_date) {
        const dateKey = m.watched_date;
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
            movie: m,
          });
        }
      }

      // Added to Watchlist Journey Events (Original created date)
      if (m.created_date) {
        const dateKey = m.created_date.split("T")[0];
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
            movie: m,
          });
        }
      }
    });

    // 3. Chronological Sort: strictly newest first with original timestamps
    const toEpoch = (iso: string) => {
      const t = Date.parse(iso);
      return Number.isFinite(t) ? t : 0;
    };
    events.sort((a, b) => toEpoch(b.occurred_at) - toEpoch(a.occurred_at));
    return events;
  }, [activities, movies, movieMap]);

  // Extract valid years for selector
  const availableYears = React.useMemo(() => {
    const years = new Set<string>();
    consolidatedEvents.forEach((ev) => {
      const y = (ev.occurred_at || "").slice(0, 4);
      if (y && !isNaN(Number(y)) && y.length === 4) years.add(y);
    });
    return Array.from(years).sort((a, b) => b.localeCompare(a));
  }, [consolidatedEvents]);

  // Apply filters (Event Type & Year)
  const filteredEvents = React.useMemo(() => {
    return consolidatedEvents.filter((ev) => {
      if (filterType !== "all" && ev.type !== filterType) return false;
      if (selectedYear !== "all" && !(ev.occurred_at || "").startsWith(selectedYear)) return false;
      return true;
    });
  }, [consolidatedEvents, filterType, selectedYear]);

  // Group by Day (Day-by-Day format)
  const groupedByDate = React.useMemo(() => {
    const groups: { dateKey: string; dateHeading: string; events: TimelineEvent[] }[] = [];
    const map = new Map<string, TimelineEvent[]>();

    filteredEvents.forEach((ev) => {
      const dateKey = ev.occurred_at ? ev.occurred_at.split("T")[0] : "unknown";
      if (!map.has(dateKey)) {
        map.set(dateKey, []);
        groups.push({
          dateKey,
          dateHeading: formatTimelineDayHeading(dateKey),
          events: map.get(dateKey)!,
        });
      }
      map.get(dateKey)!.push(ev);
    });

    return groups;
  }, [filteredEvents]);

  // Journey Statistics (computed strictly from verified runtime metadata)
  const journeyStats = React.useMemo(() => {
    const watchedList = movies.filter((m) => m.status === "watched");
    const totalScreenings = watchedList.length;
    const totalMinutes = watchedList.reduce(
      (acc, m) => acc + (typeof m.runtime === "number" && m.runtime > 0 ? m.runtime : 0),
      0
    );
    const watchlistQueue = movies.filter(
      (m) => m.status === "want" || m.status === "watching" || !m.status
    ).length;

    return {
      screenings: totalScreenings,
      watchTimeLabel: formatWatchDuration(totalMinutes > 0 ? totalMinutes : null) || "—",
      watchlistQueue,
      activeDays: groupedByDate.length,
    };
  }, [movies, groupedByDate]);

  return (
    <div className="space-y-8">
      {showInsights && (
        <MemoryInsights
          movies={movies}
          collections={collections}
          activities={activities}
          onOpenMovie={onOpenDetail}
        />
      )}

      {/* 4-Card Personal Cinema Journey Statistics Ribbon (Borderless Tonal) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
        <div className="p-4 rounded-2xl border-0 bg-card cinema-surface-soft space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
              {journeyStats.screenings === 1 ? "Screening Logged" : "Screenings Logged"}
            </span>
            <CheckCircle2 className="w-3.5 h-3.5 text-primary" />
          </div>
          <p className="text-xl sm:text-2xl font-heading font-bold text-foreground tabular-nums">
            {journeyStats.screenings}
          </p>
          <p className="text-[11px] text-muted-foreground">
            {journeyStats.screenings === 1 ? "completed screening" : "completed screenings"}
          </p>
        </div>

        <div className="p-4 rounded-2xl border-0 bg-card cinema-surface-soft space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
              Watch Time Screened
            </span>
            <Clock className="w-3.5 h-3.5 text-primary" />
          </div>
          <p className="text-xl sm:text-2xl font-heading font-bold text-foreground tabular-nums">
            {journeyStats.watchTimeLabel}
          </p>
          <p className="text-[11px] text-muted-foreground">
            {journeyStats.watchTimeLabel === "—" ? "add runtime metadata" : "total runtime screened"}
          </p>
        </div>

        <div className="p-4 rounded-2xl border-0 bg-card cinema-surface-soft space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
              Queue in Watchlist
            </span>
            <Bookmark className="w-3.5 h-3.5 text-indigo-400" />
          </div>
          <p className="text-xl sm:text-2xl font-heading font-bold text-foreground tabular-nums">
            {journeyStats.watchlistQueue}
          </p>
          <p className="text-[11px] text-muted-foreground">awaiting discovery</p>
        </div>

        <div className="p-4 rounded-2xl border-0 bg-card cinema-surface-soft space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
              Journey Days
            </span>
            <TrendingUp className="w-3.5 h-3.5 text-cyan-400" />
          </div>
          <p className="text-xl sm:text-2xl font-heading font-bold text-foreground tabular-nums">
            {journeyStats.activeDays}
          </p>
          <p className="text-[11px] text-muted-foreground">days on cinema chronicle</p>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="p-3 sm:p-4 rounded-2xl border-0 bg-card cinema-surface-soft flex flex-wrap items-center justify-between gap-3">
        {/* Type Filter Pills */}
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: "all", label: "All Events" },
            { id: "watched", label: "Watched", icon: CheckCircle2 },
            { id: "added", label: "Watchlist", icon: Bookmark },
            { id: "favorited", label: "Favorites", icon: Heart },
            { id: "rated", label: "Rated", icon: Star },
            { id: "reviewed", label: "Reviews", icon: MessageSquare },
            { id: "viewed", label: "Viewed", icon: Eye },
          ].map((tab) => {
            const isCur = filterType === tab.id;
            const TabIcon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterType(tab.id)}
                className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
                  isCur
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground hover:bg-secondary/70"
                }`}
              >
                {TabIcon && <TabIcon className="w-3 h-3" />}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Year Selector */}
        {availableYears.length > 0 && (
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Calendar className="w-3.5 h-3.5 text-primary" />
            <span>Year:</span>
            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(e.target.value)}
              aria-label="Filter timeline by year"
              className="h-8 px-3 py-0 leading-8 rounded-full bg-elevated border-0 text-xs text-foreground align-middle focus:outline-none focus:ring-2 focus:ring-primary/35 cursor-pointer"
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

      {/* Timeline Stream: Day-by-Day Journey Spine */}
      {groupedByDate.length === 0 ? (
        <div className="py-16 text-center rounded-3xl border-0 bg-card cinema-surface-soft p-8 space-y-4">
          <span className="w-14 h-14 rounded-2xl bg-primary/15 border-0 grid place-items-center text-primary mx-auto">
            <Film className="w-7 h-7" />
          </span>
          <div className="space-y-1.5 max-w-md mx-auto">
            <h3 className="font-heading text-lg font-bold text-foreground">
              {filterType !== "all" || selectedYear !== "all"
                ? "No matching cinema journey events"
                : "Your Personal Cinema Journey is Empty"}
            </h3>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              {filterType !== "all" || selectedYear !== "all"
                ? "Try adjusting your journey filters or selected year."
                : "Save films to your watchlist, log completed screenings, or open movie details to build your day-by-day cinema chronicle."}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={onNavigateToImport}
              className="px-5 py-2 rounded-full bg-primary text-primary-foreground font-semibold text-xs inline-flex items-center gap-2 hover:brightness-110 transition shadow-sm cursor-pointer"
            >
              <Upload className="w-4 h-4 stroke-[2.25]" />
              <span>Import Letterboxd History</span>
            </button>
            <Link
              href="/discover"
              className="px-5 py-2 rounded-full bg-elevated hover:bg-accent text-foreground font-semibold text-xs inline-flex items-center gap-2 transition"
            >
              <Film className="w-4 h-4" />
              <span>Browse Discover</span>
            </Link>
          </div>
        </div>
      ) : (
        <div className="relative pl-6 sm:pl-8">
          {/* Continuous Vertical Timeline Track */}
          <div className="absolute left-2.5 sm:left-3 top-3 bottom-3 w-px bg-gradient-to-b from-primary/50 via-border to-transparent" />

          <div className="space-y-8">
            {groupedByDate.map((group) => (
              <div key={group.dateKey} className="space-y-3.5">
                {/* Day-by-Day Heading ("Today", "Yesterday", or "24 October 2026") */}
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-primary" />
                  <h3 className="text-xs sm:text-sm font-heading font-bold tracking-wider uppercase text-foreground font-mono">
                    {group.dateHeading}
                  </h3>
                  <span className="text-[11px] text-muted-foreground font-mono">
                    ({group.events.length} {group.events.length === 1 ? "event" : "events"})
                  </span>
                </div>

                {/* Day's Movie Journey Entries */}
                <div className="space-y-3">
                  {group.events.map((event) => {
                    const cfg = JOURNEY_CONFIG[event.type] || DEFAULT_JOURNEY_STYLE;
                    const Icon = cfg.icon;
                    const posterUrl = getTmdbImageUrl(event.poster_path, "w342");
                    const timeLabel = formatEventTime(event.occurred_at);
                    const releaseYear = formatYear(event.release_date || event.movie?.release_date);
                    const movieTarget = event.movie || ({ id: event.tmdb_id, tmdb_id: event.tmdb_id, title: event.title, poster_path: event.poster_path } as Movie);
                    const handleOpenThisMovie = () => {
                      if (movieTarget.tmdb_id || movieTarget.id) {
                        onOpenDetail(movieTarget);
                      }
                    };

                    return (
                      <div
                        key={event.id}
                        className="relative flex items-center gap-4 sm:gap-5 p-3.5 sm:p-4 rounded-2xl border-0 bg-card cinema-surface-soft hover:bg-muted/50 transition-all group"
                      >
                        {/* Dot on the spine */}
                        <span
                          className={`absolute -left-[20px] sm:-left-[26px] w-2.5 h-2.5 rounded-full ring-4 ring-background ${cfg.dotStyle}`}
                        />

                        {/* Prominent Movie Poster */}
                        <div
                          className="relative w-16 h-24 sm:w-20 sm:h-28 rounded-xl overflow-hidden bg-elevated shrink-0 border-0 group-hover:scale-[1.03] transition-transform cursor-pointer shadow-md select-none"
                          onClick={handleOpenThisMovie}
                          title={`View details for ${event.title}`}
                        >
                          {posterUrl ? (
                            <Image
                              src={posterUrl}
                              alt={event.title}
                              fill
                              sizes="96px"
                              className="object-cover"
                            />
                          ) : (
                            <div className="w-full h-full grid place-items-center bg-elevated text-muted-foreground p-2 text-center">
                              <Film className="w-6 h-6 mb-1 opacity-30" />
                              <span className="text-[9px] line-clamp-2">{event.title}</span>
                            </div>
                          )}
                        </div>

                        {/* Movie & Journey Event Information */}
                        <div className="min-w-0 flex-1 space-y-1.5">
                          {/* Event Badge & Time */}
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${cfg.badgeStyle}`}
                            >
                              <Icon className="w-3 h-3" />
                              <span>{cfg.label}</span>
                            </span>

                            {timeLabel && (
                              <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground font-mono">
                                <Clock className="w-3 h-3" />
                                <span>{timeLabel}</span>
                              </span>
                            )}
                          </div>

                          {/* Movie Title & Release Year */}
                          <div className="flex flex-wrap items-baseline gap-2">
                            <h4
                              className="font-heading text-base sm:text-lg font-bold text-foreground group-hover:text-primary transition cursor-pointer"
                              onClick={handleOpenThisMovie}
                            >
                              {event.title}
                            </h4>
                            {releaseYear && releaseYear !== "--" && (
                              <span className="text-xs text-muted-foreground font-mono">
                                ({releaseYear})
                              </span>
                            )}
                          </div>

                          {/* Journey Event Description */}
                          <p className="text-xs text-muted-foreground leading-relaxed line-clamp-1">
                            {cfg.description}
                          </p>

                          {/* Interactive Detail Link */}
                          {(movieTarget.tmdb_id || movieTarget.id) && (
                            <button
                              type="button"
                              onClick={handleOpenThisMovie}
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary hover:underline pt-0.5 cursor-pointer"
                            >
                              <span>View Movie Details</span>
                              <ArrowRight className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
