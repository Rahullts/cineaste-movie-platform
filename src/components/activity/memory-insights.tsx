"use client";

import * as React from "react";
import { Award, Calendar, Clapperboard, Compass, Film, Sparkles, Star, TrendingUp } from "lucide-react";
import type { Collection, Movie, TimelineActivity } from "@/types";
import { TMDB_GENRES } from "@/lib/constants/tmdb-genres";

const GENRE_ID_NAME = new Map<number, string>(TMDB_GENRES.map((g) => [g.id, g.name]));

const LANG_NAMES: Record<string, string> = {
  en: "English",
  ta: "Tamil",
  ml: "Malayalam",
  te: "Telugu",
  kn: "Kannada",
  hi: "Hindi",
  bn: "Bengali",
  mr: "Marathi",
  ko: "Korean",
  ja: "Japanese",
  fr: "French",
  es: "Spanish",
};

interface MemoryInsightsProps {
  movies: Movie[];
  collections: Collection[];
  activities: TimelineActivity[];
  onOpenMovie: (movie: Movie) => void;
}

export function MemoryInsights({
  movies,
  collections,
  activities,
  onOpenMovie,
}: MemoryInsightsProps) {
  const analytics = React.useMemo(() => {
    const watched = movies.filter((m) => m.status === "watched");
    const rated = movies
      .filter((m) => typeof m.rating === "number" && m.rating > 0)
      .sort((a, b) => (b.rating || 0) - (a.rating || 0));

    // First logged movie from created_date / watched_date / activities
    const sortedByFirst = [...movies]
      .filter((m) => m.created_date || m.watched_date || m.watched_at)
      .sort((a, b) => {
        const tsA = new Date(a.created_date || a.watched_date || a.watched_at || 0).getTime();
        const tsB = new Date(b.created_date || b.watched_date || b.watched_at || 0).getTime();
        return tsA - tsB;
      });
    const firstLoggedMovie = sortedByFirst[0] || null;

    // Recent screening
    const latestWatched =
      [...watched].sort((a, b) => {
        const tsA = new Date(a.watched_at || a.watched_date || a.updated_date || 0).getTime();
        const tsB = new Date(b.watched_at || b.watched_date || b.updated_date || 0).getTime();
        return tsB - tsA;
      })[0] || null;

    // Favorite directors computed strictly from real director fields
    const dirMap = new Map<string, number>();
    for (const m of movies) {
      if (m.director && m.director.trim()) {
        const d = m.director.trim();
        dirMap.set(d, (dirMap.get(d) || 0) + (m.is_favorite ? 2 : 1));
      }
    }
    const topDirectors = Array.from(dirMap.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([name, count]) => ({ name, count }));

    // Top genres computed strictly from real movie genre metadata (excluding language tokens)
    const languageSet = new Set(Object.values(LANG_NAMES).map((n) => n.toLowerCase()));
    const gMap = new Map<string, number>();
    for (const m of movies) {
      if (Array.isArray(m.genres) && m.genres.length > 0) {
        for (const g of m.genres) {
          const name = typeof g === "string" ? g : g?.name;
          if (name && !languageSet.has(name.trim().toLowerCase())) {
            gMap.set(name, (gMap.get(name) || 0) + 1);
          }
        }
      } else if (Array.isArray(m.genre_ids)) {
        for (const id of m.genre_ids) {
          const name = GENRE_ID_NAME.get(id);
          if (name) gMap.set(name, (gMap.get(name) || 0) + 1);
        }
      }
    }
    const topGenres = Array.from(gMap.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4);

    // Top languages
    const lMap = new Map<string, number>();
    for (const m of movies) {
      const code = ((m as any).original_language || "").toLowerCase().trim();
      if (code && LANG_NAMES[code]) {
        lMap.set(LANG_NAMES[code], (lMap.get(LANG_NAMES[code]) || 0) + 1);
      }
    }
    const topLanguages = Array.from(lMap.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3);

    // Monthly cadence over last 6 months computed from real watched dates
    const now = new Date();
    const months: { key: string; label: string; count: number }[] = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      const label = d.toLocaleDateString("en-US", { month: "short" });
      months.push({ key, label, count: 0 });
    }
    for (const w of watched) {
      const dateStr = (w.watched_date || w.watched_at || "").slice(0, 7);
      const hit = months.find((m) => m.key === dateStr);
      if (hit) hit.count++;
    }
    const maxMonthlyCount = Math.max(1, ...months.map((m) => m.count));

    // Milestones computed honestly
    const reviewsCount = movies.filter((m) => m.review && m.review.trim().length > 0).length;
    const milestones = [
      { label: "First Vault Film", unlocked: movies.length >= 1 },
      { label: "First Screening Logged", unlocked: watched.length >= 1 },
      { label: "5 Screenings Milestone", unlocked: watched.length >= 5 },
      { label: "10 Screenings Milestone", unlocked: watched.length >= 10 },
      { label: "First Review Written", unlocked: reviewsCount >= 1 },
      { label: "Collection Curator", unlocked: collections.length >= 1 },
    ];

    return {
      firstLoggedMovie,
      latestWatched,
      highestRated: rated[0] || null,
      topDirectors,
      topGenres,
      topLanguages,
      months,
      maxMonthlyCount,
      milestones,
      totalActivities: activities.length,
    };
  }, [movies, collections, activities]);

  if (movies.length === 0) return null;

  return (
    <section aria-label="Personal Movie Memory" className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-[#00D878]" />
          <h2 className="font-heading text-lg font-semibold text-foreground">
            Personal Movie Memory
          </h2>
        </div>
        <span className="text-xs text-muted-foreground">
          Computed from your saved screenings &amp; ratings
        </span>
      </div>

      {/* 3 Memory Highlight Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {analytics.firstLoggedMovie && (
          <button
            type="button"
            onClick={() => onOpenMovie(analytics.firstLoggedMovie!)}
            className="text-left rounded-2xl bg-card dark:bg-[#10121C] hover:bg-accent/60 dark:hover:bg-[#151826] p-4 space-y-1.5 transition cursor-pointer"
          >
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5 font-medium">
                <Film className="w-3.5 h-3.5 text-[#00D878]" />
                First Film Logged
              </span>
              <span className="tabular-nums">
                {(analytics.firstLoggedMovie.created_date ||
                  analytics.firstLoggedMovie.watched_date ||
                  "").slice(0, 10) || "Archive"}
              </span>
            </div>
            <p className="font-heading text-base font-semibold text-foreground truncate">
              {analytics.firstLoggedMovie.title}
            </p>
          </button>
        )}

        {analytics.highestRated && (
          <button
            type="button"
            onClick={() => onOpenMovie(analytics.highestRated!)}
            className="text-left rounded-2xl bg-card dark:bg-[#10121C] hover:bg-accent/60 dark:hover:bg-[#151826] p-4 space-y-1.5 transition cursor-pointer"
          >
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5 font-medium">
                <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                Highest Rated Film
              </span>
              <span className="font-semibold text-[#00D878] tabular-nums">
                {analytics.highestRated.rating}/10
              </span>
            </div>
            <p className="font-heading text-base font-semibold text-foreground truncate">
              {analytics.highestRated.title}
            </p>
          </button>
        )}

        {analytics.latestWatched ? (
          <button
            type="button"
            onClick={() => onOpenMovie(analytics.latestWatched!)}
            className="text-left rounded-2xl bg-card dark:bg-[#10121C] hover:bg-accent/60 dark:hover:bg-[#151826] p-4 space-y-1.5 transition cursor-pointer"
          >
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5 font-medium">
                <Clapperboard className="w-3.5 h-3.5 text-[#00D878]" />
                Latest Screening
              </span>
              <span className="tabular-nums">
                {(analytics.latestWatched.watched_date ||
                  analytics.latestWatched.watched_at ||
                  "").slice(0, 10) || "Recent"}
              </span>
            </div>
            <p className="font-heading text-base font-semibold text-foreground truncate">
              {analytics.latestWatched.title}
            </p>
          </button>
        ) : (
          <div className="rounded-2xl bg-card dark:bg-[#10121C] p-4 space-y-1.5">
            <span className="text-xs text-muted-foreground inline-flex items-center gap-1.5">
              <Compass className="w-3.5 h-3.5 text-[#00D878]" />
              Screenings Progress
            </span>
            <p className="text-sm font-medium text-foreground">
              Mark your first watched film to build screening memories.
            </p>
          </div>
        )}
      </div>

      {/* Insights Row: Cadence + Taste Breakdown + Milestones */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Monthly Cadence */}
        <div className="lg:col-span-5 rounded-2xl bg-card dark:bg-[#10121C] p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-foreground inline-flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-[#00D878]" />
              6-Month Screening Cadence
            </span>
            <span className="text-muted-foreground">Watched logs</span>
          </div>
          <div className="grid grid-cols-6 gap-2 items-end h-24 pt-2">
            {analytics.months.map((m) => {
              const heightPct = m.count > 0 ? Math.max(18, (m.count / analytics.maxMonthlyCount) * 100) : 8;
              return (
                <div key={m.key} className="flex flex-col items-center gap-1.5 h-full justify-end">
                  <span className="text-[10px] font-mono tabular-nums text-muted-foreground">
                    {m.count}
                  </span>
                  <div
                    className="w-full max-w-[26px] rounded-t-md transition-all"
                    style={{
                      height: `${heightPct}%`,
                      backgroundColor: m.count > 0 ? "#00D878" : "rgba(255,255,255,0.08)",
                    }}
                  />
                  <span className="text-[10px] text-muted-foreground">{m.label}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Affinities & Directors */}
        <div className="lg:col-span-4 rounded-2xl bg-card dark:bg-[#10121C] p-4 sm:p-5 space-y-3">
          <span className="font-semibold text-xs text-foreground inline-flex items-center gap-1.5">
            <TrendingUp className="w-3.5 h-3.5 text-[#00D878]" />
            Genre &amp; Filmmaker Affinities
          </span>
          {analytics.topGenres.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {analytics.topGenres.map(([name, count]) => (
                <span
                  key={name}
                  className="px-2.5 py-1 rounded-full bg-[#00D878]/15 text-[#00D878] text-xs font-medium"
                >
                  {name} ({count})
                </span>
              ))}
            </div>
          )}
          {analytics.topLanguages.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {analytics.topLanguages.map(([lang, count]) => (
                <span
                  key={lang}
                  className="px-2.5 py-1 rounded-full bg-white/[0.06] text-foreground/85 text-xs"
                >
                  {lang} ({count})
                </span>
              ))}
            </div>
          )}
          {analytics.topDirectors.length > 0 && (
            <div className="pt-1 text-xs text-muted-foreground">
              Frequent directors:{" "}
              <span className="text-foreground font-medium">
                {analytics.topDirectors.map((d) => d.name).join(", ")}
              </span>
            </div>
          )}
        </div>

        {/* Milestones */}
        <div className="lg:col-span-3 rounded-2xl bg-card dark:bg-[#10121C] p-4 sm:p-5 space-y-3">
          <span className="font-semibold text-xs text-foreground inline-flex items-center gap-1.5">
            <Award className="w-3.5 h-3.5 text-amber-400" />
            Archive Milestones
          </span>
          <div className="flex flex-wrap gap-1.5">
            {analytics.milestones.map((ms) => (
              <span
                key={ms.label}
                className={
                  ms.unlocked
                    ? "px-2.5 py-1 rounded-full bg-amber-400/15 text-amber-300 text-[11px] font-medium"
                    : "px-2.5 py-1 rounded-full bg-white/[0.04] text-muted-foreground/60 text-[11px]"
                }
              >
                {ms.label}
              </span>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
