"use client";

import * as React from "react";
import {
  Aperture,
  Heart,
  Plus,
  Repeat,
  X,
} from "lucide-react";
import {
  PosterArt,
  getArtworkUrl,
  getCollectionMovies,
  getFinishTimeLabel,
  getItemCredit,
  getItemLanguage,
  getItemYear,
  getPaletteForItem,
  getTvTotals,
} from "@/components/library/living-archive-shared";
import { getCompositeKey, isTvSeries } from "@/lib/media-identity";
import { getVerifiedExternalRatings } from "@/lib/external-ratings";
import { isWatchedStatus } from "@/lib/status-utils";
import { cn } from "@/lib/utils";
import type { Collection, Movie, TimelineActivity } from "@/types";

export interface ObservatoryTelemetry {
  watchlistCount: number;
  watchedCount: number;
  favCount: number;
  episodesLogged: number;
  filmRatio: number;
  screenTimeLabel: string;
  queueTimeLabel: string;
  weeks: number;
  avgScore: string;
}

export interface DiaryLogRow {
  id: string;
  month: string;
  date: string;
  isoDate: string;
  itemKey: string;
  movie: Movie;
  rating: number;
  duration: string;
  tag: string;
  rewatch: boolean;
  note: string;
}

function formatHM(totalMins?: number | null): string {
  const m = Math.max(0, Math.round(totalMins || 0));
  const h = Math.floor(m / 60);
  const rem = m % 60;
  if (h === 0) return `${rem}m`;
  if (rem === 0) return `${h}h`;
  return `${h}h ${rem}m`;
}

export function buildDiaryRows(
  activities: TimelineActivity[],
  catalog: Movie[],
  matchesScope: (m: Movie | undefined) => boolean
): DiaryLogRow[] {
  const byKey = new Map<string, Movie>();
  const byId = new Map<number, Movie>();
  for (const m of catalog) {
    byKey.set(getCompositeKey(m), m);
    const id = Number(m.tmdb_id || m.id);
    if (id && !byId.has(id)) byId.set(id, m);
  }

  const rows: DiaryLogRow[] = [];
  const seenActivityIds = new Set<string>();
  const seenWatchedKeys = new Set<string>();

  for (const act of activities || []) {
    if (!act || seenActivityIds.has(act.id)) continue;
    if (!["watched", "rated", "reviewed"].includes(act.type)) continue;
    const mt = act.media_type === "tv" ? "tv" : "movie";
    const m =
      (act.tmdb_id ? byKey.get(`${mt}:${act.tmdb_id}`) || byId.get(Number(act.tmdb_id)) : undefined);
    if (!m || !matchesScope(m)) continue;
    seenActivityIds.add(act.id);
    const ck = getCompositeKey(m);
    seenWatchedKeys.add(ck);

    const rawDate = act.occurred_at || m.watched_date || m.watched_at || new Date().toISOString();
    const d = new Date(rawDate);
    const valid = !Number.isNaN(d.getTime());
    const month = valid
      ? d.toLocaleDateString("en-US", { month: "long", year: "numeric" }).toUpperCase()
      : "RECENT";
    const date = valid
      ? `${d.toLocaleDateString("en-US", { month: "short" }).toUpperCase()} ${String(d.getDate()).padStart(2, "0")}`
      : "LOGGED";
    const isRewatch = Boolean(act.metadata?.rewatch || act.metadata?.tag === "Rewatch");

    rows.push({
      id: act.id,
      month,
      date,
      isoDate: valid ? d.toISOString().slice(0, 10) : "",
      itemKey: ck,
      movie: m,
      rating: typeof act.rating === "number" ? act.rating : Number(m.rating || 0),
      duration: isTvSeries(m)
        ? `${m.episode_run_time?.[0] || 48}m`
        : formatHM(m.runtime || 120),
      tag: isRewatch ? "Rewatch" : isTvSeries(m) ? "Series" : "Logged",
      rewatch: isRewatch,
      note: (act.review || m.review || "").trim(),
    });
  }

  // Include watched items lacking explicit activity rows so Diary stays complete
  for (const m of catalog) {
    if (!isWatchedStatus(m.status) || !matchesScope(m)) continue;
    const ck = getCompositeKey(m);
    if (seenWatchedKeys.has(ck)) continue;
    const rawDate = m.watched_date || m.watched_at || m.updated_date || m.created_date || "";
    const d = rawDate ? new Date(rawDate) : new Date();
    const valid = !Number.isNaN(d.getTime());
    rows.push({
      id: `watched-${ck}`,
      month: valid
        ? d.toLocaleDateString("en-US", { month: "long", year: "numeric" }).toUpperCase()
        : "WATCHED ARCHIVE",
      date: valid
        ? `${d.toLocaleDateString("en-US", { month: "short" }).toUpperCase()} ${String(d.getDate()).padStart(2, "0")}`
        : "SAVED",
      isoDate: valid ? d.toISOString().slice(0, 10) : "",
      itemKey: ck,
      movie: m,
      rating: Number(m.rating || 0),
      duration: isTvSeries(m)
        ? `${m.episode_run_time?.[0] || 48}m`
        : formatHM(m.runtime || 120),
      tag: isTvSeries(m) ? "Series" : "Watched",
      rewatch: false,
      note: (m.review || "").trim(),
    });
  }

  return rows.sort((a, b) => (b.isoDate || "").localeCompare(a.isoDate || ""));
}

/* ──────────────────────────────────────────────────────────────────────────
 * STATIC DARK CINEMATIC BLACK BACKDROP (ZERO BLUE TINT · ZERO ANIMATION)
 * ────────────────────────────────────────────────────────────────────────── */
export function DarkCinematicBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
      style={{
        background:
          "radial-gradient(ellipse 85% 58% at 50% 0%, #15161A 0%, #09090B 44%, #030304 100%)",
      }}
    >
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 72% 62% at 50% 28%, rgba(255, 255, 255, 0.025) 0%, transparent 62%, rgba(0, 0, 0, 0.72) 100%)",
        }}
      />
      <div
        className="absolute inset-0 opacity-[0.028]"
        style={{
          backgroundImage:
            "url(\"data:image/svg+xml,%3Csvg viewBox='0 0 220 220' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.86' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")",
        }}
      />
    </div>
  );
}

/* ──────────────────────────────────────────────────────────────────────────
 * FLOATING ARTWORK WITH OPTIONAL FEATHERED SCRIM
 * ────────────────────────────────────────────────────────────────────────── */
export function ObservatoryArt({
  item,
  aspect = "poster",
  feathered = false,
  className = "",
}: {
  item: Movie;
  aspect?: "poster" | "backdrop";
  feathered?: boolean;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "relative overflow-hidden select-none",
        aspect === "backdrop" ? "aspect-video rounded-xl" : "aspect-[2/3] rounded-lg",
        className
      )}
    >
      <PosterArt item={item} aspect={aspect} className="h-full w-full" />
      {feathered && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "linear-gradient(180deg, rgba(4,4,6,0.12) 0%, rgba(4,4,6,0) 40%, rgba(4,4,6,0.92) 100%)",
          }}
        />
      )}
    </div>
  );
}

function FloatingRateBar({
  value = 0,
  onRate,
}: {
  value?: number;
  onRate: (score: number) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => {
        const active = value === n;
        const filled = value >= n;
        return (
          <button
            key={n}
            type="button"
            onClick={() => onRate(n)}
            className={cn(
              "h-8 w-8 rounded-md font-sans tabular-nums text-xs transition-all cursor-pointer",
              active
                ? "bg-[#8CB8F0] text-[#040406] font-semibold"
                : filled
                  ? "bg-white/[0.14] text-white"
                  : "bg-white/[0.05] text-[#8C94A4] hover:bg-white/[0.12] hover:text-white"
            )}
          >
            {n}
          </button>
        );
      })}
    </div>
  );
}

/* ──────────────────────────────────────────────────────────────────────────
 * 1. OVERVIEW — CHRONOGRAPH WATCH-DIAL + CINEMA DNA + MINI-POSTERS
 * ────────────────────────────────────────────────────────────────────────── */
export function OverviewObservatoryView({
  scopedCatalog,
  watchlistItems,
  watchedItems,
  recentLogs,
  progressMap,
  telemetry,
  pace,
  onCyclePace,
  onInspect,
  onRateOrWatch,
  onStepEpisode,
  onToggleFavorite,
  onJumpShelf,
}: {
  scopedCatalog: Movie[];
  watchlistItems: Movie[];
  watchedItems: Movie[];
  recentLogs: DiaryLogRow[];
  progressMap: Record<string, number>;
  telemetry: ObservatoryTelemetry;
  pace: number;
  onCyclePace: () => void;
  onInspect: (item: Movie) => void;
  onRateOrWatch: (item: Movie, score?: number) => void;
  onStepEpisode: (series: Movie, delta: number) => void;
  onToggleFavorite: (item: Movie) => void;
  onJumpShelf: (shelf: "watchlist" | "diary") => void;
}) {
  const [activeLang, setActiveLang] = React.useState<string | null>(null);
  const upNext = watchlistItems[0] || scopedCatalog[0] || null;
  const inProgressSeries = React.useMemo(
    () =>
      scopedCatalog
        .filter((c) => isTvSeries(c) && !isWatchedStatus(c.status))
        .slice(0, 4),
    [scopedCatalog]
  );

  const languageSpectrum = React.useMemo(() => {
    const source = watchedItems.length > 0 ? watchedItems : scopedCatalog;
    const counts: Record<string, number> = {};
    source.forEach((it) => {
      const lbl = getItemLanguage(it);
      counts[lbl] = (counts[lbl] || 0) + 1;
    });
    const total = source.length || 1;
    return Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([name, count]) => ({
        name,
        count,
        pct: Math.round((count / total) * 100),
      }));
  }, [watchedItems, scopedCatalog]);

  const langMatches = React.useMemo(() => {
    if (!activeLang) return [];
    return scopedCatalog.filter((c) => getItemLanguage(c) === activeLang).slice(0, 6);
  }, [scopedCatalog, activeLang]);

  // Chronograph Watch-Dial Geometry
  const radius = 78;
  const circ = 2 * Math.PI * radius;
  const filmDash = (telemetry.filmRatio / 100) * circ;
  const tvDash = circ - filmDash;
  const minuteAngle = (telemetry.filmRatio / 100) * 360 - 90;
  const hourAngle = ((telemetry.watchedCount % 12) / 12) * 360 - 90;

  return (
    <div className="space-y-14 pt-4 drift-fade-in">
      {/* TOP ROW: WATCH-DIAL SCREEN TIME + UP NEXT SPOTLIGHT */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
        <div className="lg:col-span-5 flex flex-col sm:flex-row lg:flex-col xl:flex-row items-center gap-8">
          <div className="relative h-[220px] w-[220px] shrink-0 flex items-center justify-center">
            <svg viewBox="0 0 210 210" className="h-full w-full">
              <circle cx="105" cy="105" r="98" fill="#0B0C10" />
              <circle cx="105" cy="105" r="92" fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="1" />
              {Array.from({ length: 60 }, (_, idx) => {
                const angle = (idx * 6 - 90) * (Math.PI / 180);
                const isMajor = idx % 5 === 0;
                const rOut = 92;
                const rIn = isMajor ? 83 : 87.5;
                return (
                  <line
                    key={idx}
                    x1={105 + Math.cos(angle) * rIn}
                    y1={105 + Math.sin(angle) * rIn}
                    x2={105 + Math.cos(angle) * rOut}
                    y2={105 + Math.sin(angle) * rOut}
                    stroke={isMajor ? "rgba(255,255,255,0.68)" : "rgba(255,255,255,0.18)"}
                    strokeWidth={isMajor ? "1.6" : "0.9"}
                    strokeLinecap="round"
                  />
                );
              })}
              <circle cx="105" cy="105" r={radius} fill="none" stroke="rgba(255,255,255,0.07)" strokeWidth="3.5" />
              <circle
                cx="105"
                cy="105"
                r={radius}
                fill="none"
                stroke="#8CB8F0"
                strokeWidth="3.5"
                strokeDasharray={`${filmDash} ${circ}`}
                transform="rotate(-90 105 105)"
                strokeLinecap="round"
              />
              <circle
                cx="105"
                cy="105"
                r={radius}
                fill="none"
                stroke="rgba(255,255,255,0.42)"
                strokeWidth="2.2"
                strokeDasharray={`${tvDash} ${circ}`}
                strokeDashoffset={-filmDash}
                transform="rotate(-90 105 105)"
              />
              <line
                x1="105"
                y1="105"
                x2={105 + Math.cos((hourAngle * Math.PI) / 180) * 44}
                y2={105 + Math.sin((hourAngle * Math.PI) / 180) * 44}
                stroke="rgba(255,255,255,0.22)"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
              <line
                x1="105"
                y1="105"
                x2={105 + Math.cos((minuteAngle * Math.PI) / 180) * 62}
                y2={105 + Math.sin((minuteAngle * Math.PI) / 180) * 62}
                stroke="rgba(140,184,240,0.48)"
                strokeWidth="1.5"
                strokeLinecap="round"
              />
              <circle cx="105" cy="105" r="3" fill="#8CB8F0" opacity="0.55" />
            </svg>

            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="font-sans text-[9.5px] font-semibold uppercase tracking-[0.2em] text-[#9CA3B2]">
                Screen Time
              </span>
              <span className="font-heading text-3xl font-extrabold tracking-tight text-white leading-none mt-1 tabular-nums">
                {telemetry.screenTimeLabel}
              </span>
              <span className="font-sans text-[10.5px] text-[#8CB8F0] mt-1.5 tabular-nums">
                {telemetry.watchedCount} Logged · ★ {telemetry.avgScore}
              </span>
            </div>
          </div>

          <div className="space-y-4 text-center sm:text-left">
            <div className="space-y-1.5">
              <div className="font-sans text-[11px] font-semibold uppercase tracking-[0.16em] text-[#A8B0BF]">
                Format Balance
              </div>
              <div className="flex items-center justify-center sm:justify-start gap-4 text-sm tabular-nums">
                <span className="inline-flex items-center gap-1.5 text-white font-medium">
                  <span className="h-2 w-2 rounded-full bg-[#8CB8F0]" />
                  Films {telemetry.filmRatio}%
                </span>
                <span className="inline-flex items-center gap-1.5 text-[#C6CBD6]">
                  <span className="h-2 w-2 rounded-full bg-white/55" />
                  Series {100 - telemetry.filmRatio}%
                </span>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="font-sans text-[11px] font-semibold uppercase tracking-[0.16em] text-[#A8B0BF]">
                Queue Backlog
              </div>
              <div className="text-[15px] text-white font-medium tabular-nums">
                {telemetry.queueTimeLabel} queued ·{" "}
                <button
                  type="button"
                  onClick={onCyclePace}
                  className="text-[#8CB8F0] hover:text-white transition-colors cursor-pointer"
                >
                  ~{telemetry.weeks}w at {pace}/wk
                </button>
              </div>
              <div className="font-sans text-xs text-[#9CA3B2] tabular-nums">
                {telemetry.episodesLogged} episodes tracked
              </div>
            </div>
          </div>
        </div>

        {/* Right (7 cols): Feathered Up Next Tonight Spotlight */}
        {upNext && (
          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-12 gap-6 items-center">
            <div
              onClick={() => onInspect(upNext)}
              className="sm:col-span-7 relative overflow-hidden cursor-pointer group"
            >
              <ObservatoryArt item={upNext} aspect="backdrop" feathered />
            </div>

            <div className="sm:col-span-5 space-y-3">
              <div className="font-sans text-[11px] font-semibold uppercase tracking-[0.18em] text-[#8CB8F0]">
                Up Next Tonight
              </div>
              <h2
                onClick={() => onInspect(upNext)}
                className="font-heading text-3xl sm:text-4xl font-extrabold tracking-tight text-white leading-tight cursor-pointer hover:text-[#8CB8F0] transition-colors"
              >
                {upNext.title}
              </h2>
              <div className="font-sans text-xs text-[#C6CBD6] tabular-nums">
                {getItemYear(upNext)} · {getItemLanguage(upNext)} ·{" "}
                {isTvSeries(upNext)
                  ? getTvTotals(upNext, progressMap).nextCode
                  : getFinishTimeLabel(upNext.runtime)}
              </div>
              <p className="text-[14px] text-[#D4D8E2] leading-relaxed line-clamp-3">
                {upNext.review || upNext.overview || "Queued in your personal screening archive."}
              </p>

              <div className="flex flex-wrap items-center gap-5 pt-2 text-sm">
                <button
                  type="button"
                  onClick={() =>
                    isTvSeries(upNext) ? onStepEpisode(upNext, 1) : onRateOrWatch(upNext)
                  }
                  className="font-semibold text-[#8CB8F0] hover:text-white transition-colors cursor-pointer"
                >
                  {isTvSeries(upNext) ? "+1 Episode" : "Mark Watched"}
                </button>
                <button
                  type="button"
                  onClick={() => onToggleFavorite(upNext)}
                  className="text-[#D4D8E2] hover:text-white transition-colors cursor-pointer"
                >
                  {upNext.is_favorite ? "Favorited" : "Favorite"}
                </button>
                <button
                  type="button"
                  onClick={() => onInspect(upNext)}
                  className="text-[#A8B0BF] hover:text-white transition-colors cursor-pointer"
                >
                  Details
                </button>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* MIDDLE ROW: CINEMA DNA · LANGUAGES */}
      {languageSpectrum.length > 0 && (
        <section className="space-y-5">
          <div className="flex flex-wrap items-baseline justify-between gap-4">
            <div>
              <div className="font-sans text-[11px] font-semibold uppercase tracking-[0.2em] text-[#8CB8F0]">
                Cinema DNA · Languages
              </div>
              <h3 className="font-heading text-2xl sm:text-3xl font-extrabold tracking-tight text-white mt-1">
                Where Your Archive Lives
              </h3>
            </div>
            {activeLang && (
              <button
                type="button"
                onClick={() => setActiveLang(null)}
                className="font-sans text-xs font-medium text-[#8CB8F0] hover:text-white cursor-pointer"
              >
                Clear {activeLang} Filter ×
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-5">
            {languageSpectrum.map((lang) => {
              const active = activeLang === lang.name;
              return (
                <button
                  key={lang.name}
                  type="button"
                  onClick={() => setActiveLang(active ? null : lang.name)}
                  className={cn(
                    "group text-left space-y-2.5 py-2 transition-opacity cursor-pointer",
                    activeLang && !active ? "opacity-45 hover:opacity-85" : "opacity-100"
                  )}
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-[15px] font-semibold text-white group-hover:text-[#8CB8F0] transition-colors truncate">
                      {lang.name}
                    </span>
                    <span className="font-sans text-xs text-[#8CB8F0] font-semibold tabular-nums">
                      {lang.pct}%
                    </span>
                  </div>
                  <div className="h-[3px] w-full bg-white/15 overflow-hidden rounded-full">
                    <div
                      className="h-full transition-all duration-500 rounded-full"
                      style={{
                        width: `${Math.max(12, lang.pct)}%`,
                        backgroundColor: active ? "#FFFFFF" : "#8CB8F0",
                      }}
                    />
                  </div>
                  <div className="font-sans text-xs text-[#B8C0CE] tabular-nums">
                    {lang.count} {lang.count === 1 ? "title" : "titles"}
                  </div>
                </button>
              );
            })}
          </div>

          {activeLang && langMatches.length > 0 && (
            <div className="pt-2 flex gap-5 overflow-x-auto no-scrollbar pb-2">
              {langMatches.map((item) => (
                <button
                  key={getCompositeKey(item)}
                  type="button"
                  onClick={() => onInspect(item)}
                  className="w-28 shrink-0 text-left group cursor-pointer"
                >
                  <ObservatoryArt item={item} aspect="poster" />
                  <div className="mt-2 text-xs font-medium text-white truncate group-hover:text-[#8CB8F0]">
                    {item.title}
                  </div>
                  <div className="font-sans text-[11px] text-[#9CA3B2] tabular-nums">
                    {getItemYear(item)}
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>
      )}

      {/* BOTTOM ROW: IN-PROGRESS SERIES (CINEMA-ARCH MINI-POSTERS) & RECENT SCREENING ECHOES (EDITORIAL LEAF MINI-POSTERS) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-12">
        <div className="lg:col-span-6 space-y-5">
          <div className="flex items-baseline justify-between">
            <div>
              <div className="font-sans text-[11px] font-semibold uppercase tracking-[0.18em] text-[#8CB8F0]">
                In-Progress Series
              </div>
              <h3 className="font-heading text-2xl sm:text-3xl font-extrabold tracking-tight text-white mt-1">
                Continue Watching
              </h3>
            </div>
            <button
              type="button"
              onClick={() => onJumpShelf("watchlist")}
              className="font-sans text-xs font-medium text-[#A8B0BF] hover:text-white cursor-pointer"
            >
              Watchlist →
            </button>
          </div>

          <div className="space-y-4">
            {inProgressSeries.length === 0 ? (
              <p className="text-sm text-[#8C94A4]">No active TV series in progress.</p>
            ) : (
              inProgressSeries.map((s) => {
                const tv = getTvTotals(s, progressMap);
                const poster = getArtworkUrl(s, "poster");
                const [c0, c1] = getPaletteForItem(s);
                return (
                  <div key={getCompositeKey(s)} className="group flex items-center gap-4 py-1.5">
                    <button
                      type="button"
                      onClick={() => onInspect(s)}
                      className="relative h-[74px] w-[52px] shrink-0 overflow-hidden rounded-t-full rounded-b-[4px] cursor-pointer transition-transform duration-300 group-hover:-translate-y-0.5"
                      style={{ background: `linear-gradient(155deg, ${c1}, ${c0})` }}
                    >
                      {poster ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={poster} alt={s.title} className="h-full w-full object-cover object-top" />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center font-heading font-bold text-lg text-white">
                          {s.title[0]}
                        </div>
                      )}
                      <div className="absolute inset-x-0 bottom-0 h-[3px] bg-black/70">
                        <div className="h-full bg-[#8CB8F0]" style={{ width: `${tv.pct}%` }} />
                      </div>
                    </button>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => onInspect(s)}
                          className="text-[15px] font-semibold text-white hover:text-[#8CB8F0] transition-colors truncate cursor-pointer"
                        >
                          {s.title}
                        </button>
                        <span className="font-sans text-xs font-medium text-[#8CB8F0] shrink-0 tabular-nums">
                          {tv.watched}/{tv.total} eps
                        </span>
                      </div>
                      <div className="mt-1 font-sans text-xs text-[#A8B0BF] truncate tabular-nums">
                        Next: {tv.nextCode}
                      </div>
                      <div className="mt-2 h-[2px] w-full bg-white/10 overflow-hidden">
                        <div className="h-full bg-[#8CB8F0] transition-all duration-300" style={{ width: `${tv.pct}%` }} />
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onStepEpisode(s, 1)}
                      className="shrink-0 font-sans text-xs font-semibold text-white hover:text-[#8CB8F0] transition-colors cursor-pointer px-2 py-1"
                    >
                      +1 Ep
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>

        <div className="lg:col-span-6 space-y-5">
          <div className="flex items-baseline justify-between">
            <div>
              <div className="font-sans text-[11px] font-semibold uppercase tracking-[0.18em] text-[#8CB8F0]">
                Recent Screening Echoes
              </div>
              <h3 className="font-heading text-2xl sm:text-3xl font-extrabold tracking-tight text-white mt-1">
                Latest in Diary
              </h3>
            </div>
            <button
              type="button"
              onClick={() => onJumpShelf("diary")}
              className="font-sans text-xs font-medium text-[#A8B0BF] hover:text-white cursor-pointer"
            >
              Open Diary →
            </button>
          </div>

          <div className="space-y-4">
            {recentLogs.length === 0 ? (
              <p className="text-sm text-[#8C94A4]">Mark a title watched to start your diary.</p>
            ) : (
              recentLogs.slice(0, 4).map((log) => {
                const item = log.movie;
                const poster = getArtworkUrl(item, "poster");
                const [c0, c1] = getPaletteForItem(item);
                return (
                  <div
                    key={log.id}
                    onClick={() => onInspect(item)}
                    className="group flex items-center gap-4 py-1.5 cursor-pointer"
                  >
                    <div
                      className="relative h-[72px] w-[50px] shrink-0 overflow-hidden rounded-tl-[18px] rounded-br-[18px] rounded-tr-[3px] rounded-bl-[3px] transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:rotate-[-1.5deg]"
                      style={{ background: `linear-gradient(155deg, ${c1}, ${c0})` }}
                    >
                      {poster ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={poster} alt={item.title} className="h-full w-full object-cover object-top" />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center font-heading font-bold text-lg text-white">
                          {item.title[0]}
                        </div>
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-[15px] font-semibold text-white group-hover:text-[#8CB8F0] transition-colors truncate">
                          {item.title}
                        </span>
                        <span className="font-sans text-xs font-semibold text-[#8CB8F0] shrink-0 tabular-nums">
                          {log.rating > 0 ? `${log.rating}/10` : log.tag}
                        </span>
                      </div>
                      <div className="mt-1 font-sans text-xs text-[#A8B0BF] tabular-nums">
                        {log.date} · {log.tag} · {log.duration}
                      </div>
                      {log.note && (
                        <p className="mt-1 text-xs text-[#C6CBD6] truncate">{log.note}</p>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </section>
    </div>
  );
}

/* ──────────────────────────────────────────────────────────────────────────
 * 2. WATCHLIST — KINETIC OPTICAL WAVE RIBBON
 * ────────────────────────────────────────────────────────────────────────── */
export function WatchlistWaveStage({
  items,
  progressMap,
  focusedIdx,
  onFocusedChange,
  onInspect,
  onRateOrWatch,
  onStepEpisode,
  onToggleFavorite,
  onRemove,
}: {
  items: Movie[];
  progressMap: Record<string, number>;
  focusedIdx: number;
  onFocusedChange: (idx: number) => void;
  onInspect: (item: Movie) => void;
  onRateOrWatch: (item: Movie, score?: number) => void;
  onStepEpisode: (series: Movie, delta: number) => void;
  onToggleFavorite: (item: Movie) => void;
  onRemove: (item: Movie) => void;
}) {
  const [slice, setSlice] = React.useState<"all" | "short" | "long" | "series">("all");
  const [hoverIdx, setHoverIdx] = React.useState<number | null>(null);

  const visible = React.useMemo(() => {
    if (slice === "short") return items.filter((i) => !isTvSeries(i) && (i.runtime || 120) <= 145);
    if (slice === "long") return items.filter((i) => !isTvSeries(i) && (i.runtime || 120) > 145);
    if (slice === "series") return items.filter((i) => isTvSeries(i));
    return items;
  }, [items, slice]);

  const activeIdx = visible.length > 0 ? Math.min(focusedIdx, visible.length - 1) : 0;
  const displayIdx = hoverIdx !== null && visible[hoverIdx] ? hoverIdx : activeIdx;
  const active = visible[displayIdx] || null;
  const activeImdb = active ? getVerifiedExternalRatings(active).imdb : null;

  return (
    <div className="space-y-8 pt-2 drift-fade-in">
      <div className="flex flex-wrap items-center gap-6 text-sm">
        {(
          [
            { id: "all", label: "All Queued" },
            { id: "short", label: "≤ 2h 25m" },
            { id: "long", label: "Long Features" },
            { id: "series", label: "In-Progress Series" },
          ] as const
        ).map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => {
              setSlice(f.id);
              onFocusedChange(0);
              setHoverIdx(null);
            }}
            className={cn(
              "relative pb-1.5 transition-colors cursor-pointer",
              slice === f.id ? "text-white font-semibold" : "text-[#9CA3B2] hover:text-white"
            )}
          >
            <span>{f.label}</span>
            {slice === f.id && <span className="absolute inset-x-0 bottom-0 h-[2px] bg-[#8CB8F0]" />}
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <div className="py-16 text-center font-heading text-2xl font-bold text-[#A8B0BF]">
          No queued titles match this runtime slice.
        </div>
      ) : (
        <>
          <div
            onMouseLeave={() => setHoverIdx(null)}
            className="flex items-end gap-5 overflow-x-auto no-scrollbar py-8 px-2 min-h-[340px]"
          >
            {visible.map((item, idx) => {
              const dist = Math.abs(idx - displayIdx);
              const scale = Math.max(0.84, 1.12 - dist * 0.12);
              const lift = Math.max(0, 18 - dist * 9);
              const opacity = Math.max(0.48, 1 - dist * 0.18);
              return (
                <button
                  key={getCompositeKey(item)}
                  type="button"
                  onMouseEnter={() => {
                    setHoverIdx(idx);
                    onFocusedChange(idx);
                  }}
                  onClick={() => onInspect(item)}
                  className="w-40 sm:w-44 shrink-0 text-left transition-all duration-300 ease-out cursor-pointer focus:outline-none"
                  style={{
                    transform: `translateY(-${lift}px) scale(${scale})`,
                    opacity,
                    zIndex: 20 - Math.min(18, dist * 3),
                  }}
                >
                  <ObservatoryArt item={item} aspect="poster" />
                  <div className="mt-3 text-xs font-semibold text-white truncate">{item.title}</div>
                  <div className="font-sans text-[11px] text-[#9CA3B2] tabular-nums">
                    {isTvSeries(item)
                      ? getTvTotals(item, progressMap).nextCode
                      : formatHM(item.runtime || 120)}
                  </div>
                </button>
              );
            })}
          </div>

          {active && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end pt-2">
              <div className="lg:col-span-7 space-y-2.5">
                <div className="font-sans text-xs font-semibold uppercase tracking-[0.18em] text-[#8CB8F0] tabular-nums">
                  {String(displayIdx + 1).padStart(2, "0")} / {String(visible.length).padStart(2, "0")} ·{" "}
                  {getItemYear(active)} · {getItemLanguage(active)} ·{" "}
                  {isTvSeries(active)
                    ? `${getTvTotals(active, progressMap).watched}/${getTvTotals(active, progressMap).total} eps`
                    : getFinishTimeLabel(active.runtime)}
                  {activeImdb ? ` · IMDb ${activeImdb.scoreText}` : ""}
                </div>
                <h2 className="font-heading text-3xl sm:text-5xl font-extrabold tracking-tight text-white leading-none">
                  {active.title}
                </h2>
                <p className="text-[14.5px] text-[#D4D8E2] leading-relaxed max-w-2xl line-clamp-3">
                  {active.review || active.overview}
                </p>
              </div>

              <div className="lg:col-span-5 flex flex-wrap items-center lg:justify-end gap-6 text-sm">
                <button
                  type="button"
                  onClick={() =>
                    isTvSeries(active) ? onStepEpisode(active, 1) : onRateOrWatch(active)
                  }
                  className="font-semibold text-[#8CB8F0] hover:text-white transition-colors cursor-pointer"
                >
                  {isTvSeries(active) ? "+1 Episode" : "Mark Watched"}
                </button>
                <button
                  type="button"
                  onClick={() => onToggleFavorite(active)}
                  className="text-white hover:text-[#8CB8F0] transition-colors cursor-pointer"
                >
                  {active.is_favorite ? "Favorited" : "Favorite"}
                </button>
                <button
                  type="button"
                  onClick={() => onInspect(active)}
                  className="text-[#C6CBD6] hover:text-white transition-colors cursor-pointer"
                >
                  Details
                </button>
                <button
                  type="button"
                  onClick={() => onRemove(active)}
                  className="text-[#8C94A4] hover:text-white transition-colors cursor-pointer"
                >
                  Remove
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

/* ──────────────────────────────────────────────────────────────────────────
 * 3. WATCHED — FLOATING SCORE STRATA + STICKY PROJECTION APERTURE
 * ────────────────────────────────────────────────────────────────────────── */
export function WatchedStrataView({
  items,
  onInspect,
  onRateOrWatch,
  onToggleFavorite,
}: {
  items: Movie[];
  onInspect: (item: Movie) => void;
  onRateOrWatch: (item: Movie, score?: number) => void;
  onToggleFavorite: (item: Movie) => void;
}) {
  const [activeItem, setActiveItem] = React.useState<Movie | null>(items[0] || null);

  React.useEffect(() => {
    if (!activeItem || !items.some((i) => getCompositeKey(i) === getCompositeKey(activeItem))) {
      setActiveItem(items[0] || null);
    }
  }, [items, activeItem]);

  const strata = React.useMemo(() => {
    const groups = [
      { id: "canon", label: "Canon · 10 / 10", items: items.filter((i) => (i.rating || 0) >= 10) },
      { id: "essential", label: "Essential · 9 / 10", items: items.filter((i) => (i.rating || 0) === 9) },
      {
        id: "memorable",
        label: "Memorable · 1–8 / 10",
        items: items.filter((i) => (i.rating || 0) >= 1 && (i.rating || 0) <= 8),
      },
      { id: "logged", label: "Watched Archive", items: items.filter((i) => !i.rating || i.rating <= 0) },
    ];
    return groups.filter((g) => g.items.length > 0);
  }, [items]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 pt-4 drift-fade-in">
      <div className="lg:col-span-7 space-y-10">
        {strata.map((group) => (
          <div key={group.id} className="space-y-4">
            <div className="font-sans text-xs font-semibold uppercase tracking-[0.18em] text-[#8CB8F0] tabular-nums">
              {group.label} ({group.items.length})
            </div>
            <div className="space-y-2.5">
              {group.items.map((item) => {
                const isSelected = activeItem && getCompositeKey(activeItem) === getCompositeKey(item);
                const imdb = getVerifiedExternalRatings(item).imdb;
                return (
                  <button
                    key={getCompositeKey(item)}
                    type="button"
                    onMouseEnter={() => setActiveItem(item)}
                    onClick={() => onInspect(item)}
                    className={cn(
                      "w-full flex items-baseline justify-between gap-4 py-2 text-left transition-colors cursor-pointer",
                      isSelected ? "text-white" : "text-[#B8C0CE] hover:text-white"
                    )}
                  >
                    <div className="flex items-baseline gap-3 min-w-0">
                      <span
                        className={cn(
                          "font-heading text-xl sm:text-2xl font-bold tracking-tight leading-tight truncate",
                          isSelected ? "text-white" : "text-[#D4D8E2]"
                        )}
                      >
                        {item.title}
                      </span>
                      <span className="font-sans text-xs text-[#8C94A4] shrink-0 tabular-nums">
                        {getItemYear(item)} · {getItemLanguage(item)}
                      </span>
                    </div>
                    <span className="font-sans text-xs font-semibold text-[#8CB8F0] shrink-0 tabular-nums">
                      {item.rating ? `${item.rating}/10` : imdb ? `IMDb ${imdb.scoreText}` : "Watched"}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      <div className="lg:col-span-5">
        {activeItem && (
          <div className="lg:sticky lg:top-24 space-y-5">
            <div onClick={() => onInspect(activeItem)} className="cursor-pointer">
              <ObservatoryArt item={activeItem} aspect="backdrop" feathered />
            </div>
            <div className="space-y-2">
              <div className="font-sans text-xs font-semibold uppercase tracking-[0.16em] text-[#8CB8F0] tabular-nums">
                {getItemCredit(activeItem)} · {getItemYear(activeItem)}
              </div>
              <h3 className="font-heading text-3xl font-extrabold tracking-tight text-white leading-tight">
                {activeItem.title}
              </h3>
              <p className="text-sm text-[#D4D8E2] leading-relaxed line-clamp-3">
                {activeItem.review || activeItem.overview}
              </p>
            </div>
            <div className="space-y-2">
              <div className="font-sans text-[11px] font-semibold uppercase tracking-[0.16em] text-[#9CA3B2]">
                Adjust Score
              </div>
              <FloatingRateBar
                value={Number(activeItem.rating || 0)}
                onRate={(score) => onRateOrWatch(activeItem, score)}
              />
            </div>
            <div className="flex items-center gap-6 text-sm pt-1">
              <button
                type="button"
                onClick={() => onToggleFavorite(activeItem)}
                className="font-semibold text-[#8CB8F0] hover:text-white cursor-pointer"
              >
                {activeItem.is_favorite ? "Favorited" : "Add to Favorites"}
              </button>
              <button
                type="button"
                onClick={() => onInspect(activeItem)}
                className="text-[#D4D8E2] hover:text-white cursor-pointer"
              >
                Open Details
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/* ──────────────────────────────────────────────────────────────────────────
 * 4. FAVORITES — MUSEUM SPOTLIGHT WALL
 * ────────────────────────────────────────────────────────────────────────── */
export function FavoritesGalleryWall({
  items,
  onInspect,
  onToggleFavorite,
}: {
  items: Movie[];
  onInspect: (item: Movie) => void;
  onToggleFavorite: (item: Movie) => void;
}) {
  const [spotlightKey, setSpotlightKey] = React.useState<string | null>(null);
  const activeItem = items.find((i) => getCompositeKey(i) === spotlightKey) || items[0] || null;

  return (
    <div className="space-y-10 pt-4 drift-fade-in">
      {activeItem && (
        <div className="max-w-2xl space-y-2">
          <div className="font-sans text-xs font-semibold uppercase tracking-[0.2em] text-[#8CB8F0] tabular-nums">
            Curator Spotlight · {getItemYear(activeItem)} · {getItemLanguage(activeItem)}
          </div>
          <h2 className="font-heading text-3xl sm:text-4xl font-extrabold tracking-tight text-white leading-tight">
            {activeItem.title}
          </h2>
          <p className="text-[14.5px] text-[#D4D8E2] leading-relaxed line-clamp-2">
            &ldquo;{activeItem.review || activeItem.overview || "Personal favorite in your archive."}&rdquo;
          </p>
        </div>
      )}

      <div
        onMouseLeave={() => setSpotlightKey(null)}
        className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-6 sm:gap-8"
      >
        {items.map((item, idx) => {
          const k = getCompositeKey(item);
          const dimmed = Boolean(spotlightKey && spotlightKey !== k);
          return (
            <div
              key={k}
              onMouseEnter={() => setSpotlightKey(k)}
              onClick={() => onInspect(item)}
              className={cn(
                "group cursor-pointer transition-all duration-300",
                idx % 2 === 1 && "sm:translate-y-5"
              )}
              style={{ opacity: dimmed ? 0.34 : 1 }}
            >
              <div className="transition-transform duration-300 group-hover:-translate-y-1.5">
                <ObservatoryArt item={item} aspect="poster" />
              </div>
              <div className="mt-3 flex items-baseline justify-between gap-2">
                <span className="text-sm font-semibold text-white truncate">{item.title}</span>
                <button
                  type="button"
                  aria-label="Remove Favorite"
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleFavorite(item);
                  }}
                  className="text-[#8CB8F0] hover:text-white shrink-0 cursor-pointer"
                >
                  <Heart className="h-3.5 w-3.5" fill="currentColor" />
                </button>
              </div>
              <div className="font-sans text-xs text-[#9CA3B2] tabular-nums">
                {getItemYear(item)} · {item.rating ? `${item.rating}/10` : getItemLanguage(item)}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ──────────────────────────────────────────────────────────────────────────
 * 5. DIARY — FLOATING CHRONOLOGICAL HISTORY
 * ────────────────────────────────────────────────────────────────────────── */
export function FloatingDiaryView({
  logs,
  onInspect,
  onOpenLogModal,
}: {
  logs: DiaryLogRow[];
  onInspect: (item: Movie) => void;
  onOpenLogModal: () => void;
}) {
  const [filter, setFilter] = React.useState<"all" | "movie" | "tv" | "rewatch">("all");

  const filtered = React.useMemo(() => {
    return logs.filter((l) => {
      if (filter === "movie") return !isTvSeries(l.movie);
      if (filter === "tv") return isTvSeries(l.movie);
      if (filter === "rewatch") return l.rewatch;
      return true;
    });
  }, [logs, filter]);

  const grouped = React.useMemo(() => {
    const map = new Map<string, DiaryLogRow[]>();
    filtered.forEach((l) => {
      const m = l.month || "RECENT";
      if (!map.has(m)) map.set(m, []);
      map.get(m)!.push(l);
    });
    return Array.from(map.entries());
  }, [filtered]);

  return (
    <div className="space-y-8 pt-4 drift-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-6 text-sm">
          {(
            [
              { id: "all", label: "All History" },
              { id: "movie", label: "Movies" },
              { id: "tv", label: "Series" },
              { id: "rewatch", label: "Rewatches" },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              className={cn(
                "relative pb-1.5 transition-colors cursor-pointer",
                filter === f.id ? "text-white font-semibold" : "text-[#9CA3B2] hover:text-white"
              )}
            >
              <span>{f.label}</span>
              {filter === f.id && <span className="absolute inset-x-0 bottom-0 h-[2px] bg-[#8CB8F0]" />}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={onOpenLogModal}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#8CB8F0] hover:text-white transition-colors cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          <span>Log Screening</span>
        </button>
      </div>

      {grouped.length === 0 ? (
        <div className="py-16 text-center font-heading text-2xl font-bold text-[#A8B0BF]">
          No screenings logged in this filter yet.
        </div>
      ) : (
        <div className="space-y-12">
          {grouped.map(([month, entries]) => (
            <div key={month} className="space-y-4">
              <div className="font-sans text-xs font-semibold uppercase tracking-[0.2em] text-[#8CB8F0]">
                {month}
              </div>
              <div className="space-y-4">
                {entries.map((log) => (
                  <div key={log.id} className="group flex items-center gap-5 py-1.5">
                    <div className="w-16 shrink-0 font-sans text-xs font-medium text-[#9CA3B2] tabular-nums">
                      {log.date}
                    </div>
                    <button
                      type="button"
                      onClick={() => onInspect(log.movie)}
                      className="w-12 shrink-0 overflow-hidden cursor-pointer"
                    >
                      <ObservatoryArt item={log.movie} aspect="poster" />
                    </button>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-baseline gap-2.5">
                        <button
                          type="button"
                          onClick={() => onInspect(log.movie)}
                          className="font-heading text-xl sm:text-2xl font-bold tracking-tight text-white hover:text-[#8CB8F0] transition-colors cursor-pointer"
                        >
                          {log.movie.title}
                        </button>
                        {log.rating > 0 && (
                          <span className="font-sans text-xs font-semibold text-[#8CB8F0] tabular-nums">
                            {log.rating}/10
                          </span>
                        )}
                        {log.rewatch && (
                          <span className="inline-flex items-center gap-1 font-sans text-[11px] text-[#A8B0BF]">
                            <Repeat className="h-3 w-3" /> Rewatch
                          </span>
                        )}
                      </div>
                      {log.note && (
                        <p className="mt-1 text-sm text-[#C6CBD6] line-clamp-1">{log.note}</p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ──────────────────────────────────────────────────────────────────────────
 * 6. COLLECTIONS — CURATED 4-POSTER COLLAGE SHELF
 * ────────────────────────────────────────────────────────────────────────── */
export function FloatingCollectionsView({
  collections,
  catalog,
  matchesScope,
  onSelectCollection,
  onOpenNewCol,
}: {
  collections: Collection[];
  catalog: Movie[];
  matchesScope: (m: Movie | undefined) => boolean;
  onSelectCollection: (id: string) => void;
  onOpenNewCol: () => void;
}) {
  return (
    <div className="space-y-10 pt-4 drift-fade-in">
      <div className="flex items-end justify-between gap-4">
        <div>
          <div className="font-sans text-[11px] font-semibold uppercase tracking-[0.2em] text-[#8CB8F0]">
            Curated Lists
          </div>
          <h2 className="font-heading text-3xl sm:text-4xl font-extrabold tracking-tight text-white mt-1">
            Personal Collections
          </h2>
        </div>
        <button
          type="button"
          onClick={onOpenNewCol}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#8CB8F0] hover:text-white transition-colors cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          <span>New Collection</span>
        </button>
      </div>

      {collections.length === 0 ? (
        <div className="py-16 text-center space-y-2">
          <p className="font-heading text-2xl font-bold text-white">No collections yet.</p>
          <p className="text-xs text-[#8C94A4]">Group films and series into custom thematic lists.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-10">
          {collections.map((col, idx) => {
            const items = getCollectionMovies(col, catalog).filter(matchesScope);
            return (
              <button
                key={col.id}
                type="button"
                onClick={() => onSelectCollection(col.id)}
                className="group text-left space-y-5 cursor-pointer"
              >
                <div className="grid grid-cols-4 gap-1.5">
                  {[0, 1, 2, 3].map((slot) => {
                    const it = items[slot];
                    return it ? (
                      <div key={getCompositeKey(it)} className="overflow-hidden transition-transform duration-300 group-hover:-translate-y-1">
                        <ObservatoryArt item={it} aspect="poster" />
                      </div>
                    ) : (
                      <div key={slot} className="aspect-[2/3] rounded-lg bg-white/[0.03]" />
                    );
                  })}
                </div>
                <div>
                  <div className="font-sans text-xs font-semibold uppercase tracking-[0.16em] text-[#8CB8F0] tabular-nums">
                    {String(idx + 1).padStart(2, "0")} · {items.length}{" "}
                    {items.length === 1 ? "Title" : "Titles"}
                  </div>
                  <h3 className="font-heading text-2xl font-extrabold tracking-tight text-white mt-1 group-hover:text-[#8CB8F0] transition-colors">
                    {col.title}
                  </h3>
                  {col.description && (
                    <p className="mt-1.5 text-sm text-[#B8C0CE] leading-relaxed line-clamp-2">
                      {col.description}
                    </p>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ──────────────────────────────────────────────────────────────────────────
 * 7. PICK TONIGHT — 3D OPEN-BOOK PAGE-TURN SCREENING ORACLE
 * ────────────────────────────────────────────────────────────────────────── */
export function PickTonightBookOverlay({
  watchlistItems,
  progressMap,
  onClose,
  onOpenDossier,
  onMarkWatched,
}: {
  watchlistItems: Movie[];
  progressMap: Record<string, number>;
  onClose: () => void;
  onOpenDossier: (item: Movie) => void;
  onMarkWatched: (item: Movie) => void;
}) {
  const [budget, setBudget] = React.useState<"any" | "short" | "epic" | "series">("any");
  const [pageIdx, setPageIdx] = React.useState(0);
  const [turningPages, setTurningPages] = React.useState<
    Array<{ uid: string; frontItem: Movie; backItem: Movie; duration: number }>
  >([]);
  const [isTurning, setIsTurning] = React.useState(false);
  const timersRef = React.useRef<number[]>([]);

  const candidates = React.useMemo(() => {
    let list = watchlistItems;
    if (budget === "short") list = watchlistItems.filter((i) => !isTvSeries(i) && (i.runtime || 120) <= 145);
    else if (budget === "epic") list = watchlistItems.filter((i) => !isTvSeries(i) && (i.runtime || 120) > 145);
    else if (budget === "series") list = watchlistItems.filter((i) => isTvSeries(i));
    return list.length > 0 ? list : watchlistItems;
  }, [watchlistItems, budget]);

  const safeIdx = candidates.length > 0 ? pageIdx % candidates.length : 0;
  const picked = candidates[safeIdx] || null;
  const prevItem =
    candidates.length > 1
      ? candidates[(safeIdx - 1 + candidates.length) % candidates.length]
      : picked;

  const clearFlipTimers = React.useCallback(() => {
    timersRef.current.forEach((t) => window.clearTimeout(t));
    timersRef.current = [];
  }, []);

  const flipPages = React.useCallback(
    (forcedStartIdx?: number) => {
      if (candidates.length === 0) return;
      clearFlipTimers();
      if (candidates.length === 1) {
        setPageIdx(0);
        setTurningPages([]);
        setIsTurning(false);
        return;
      }

      setIsTurning(true);
      const startIdx = typeof forcedStartIdx === "number" ? forcedStartIdx : safeIdx;
      const steps = Math.min(5, Math.max(3, candidates.length));
      const targetOffset = steps + Math.floor(Math.random() * candidates.length);
      let current = startIdx;
      let elapsed = 0;

      for (let step = 0; step < steps; step += 1) {
        const nextIdx =
          step === steps - 1
            ? (startIdx + targetOffset) % candidates.length === startIdx
              ? (startIdx + targetOffset + 1) % candidates.length
              : (startIdx + targetOffset) % candidates.length
            : (current + 1) % candidates.length;

        const frontItem = candidates[current];
        const backItem = candidates[nextIdx];
        const stepDelay = elapsed;
        const flipDuration = 320 + step * 50;
        const uid = `turn-${Date.now()}-${step}`;

        const t1 = window.setTimeout(() => {
          setTurningPages((prev) => [...prev.slice(-2), { uid, frontItem, backItem, duration: flipDuration }]);
          setPageIdx(nextIdx);
        }, stepDelay);

        const t2 = window.setTimeout(() => {
          setTurningPages((prev) => prev.filter((p) => p.uid !== uid));
          if (step === steps - 1) setIsTurning(false);
        }, stepDelay + flipDuration + 30);

        timersRef.current.push(t1, t2);
        current = nextIdx;
        elapsed += Math.round(flipDuration * 0.52);
      }
    },
    [candidates, safeIdx, clearFlipTimers]
  );

  React.useEffect(() => {
    const t = window.setTimeout(() => flipPages(0), 90);
    return () => {
      window.clearTimeout(t);
      clearFlipTimers();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [budget, candidates.length]);

  const activeBg = picked ? getArtworkUrl(picked, "backdrop") : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#040406]/90 backdrop-blur-2xl p-4 sm:p-6 overflow-y-auto"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-4xl py-4 sm:py-6 space-y-8 drift-fade-in"
      >
        {activeBg && (
          <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={activeBg}
              alt=""
              className="h-full w-full object-cover opacity-15 blur-2xl scale-105 transition-opacity duration-500"
            />
          </div>
        )}

        <div className="flex items-end justify-between gap-4">
          <div>
            <div className="font-sans text-xs font-semibold uppercase tracking-[0.2em] text-[#8CB8F0] tabular-nums">
              Screening Folio ·{" "}
              {isTurning
                ? "Turning Pages..."
                : `Page ${String(safeIdx + 1).padStart(2, "0")} of ${String(candidates.length).padStart(2, "0")}`}
            </div>
            <h2 className="font-heading text-4xl sm:text-5xl font-extrabold tracking-tight text-white leading-none mt-1">
              Pick Tonight
            </h2>
          </div>

          <button
            type="button"
            aria-label="Close Pick Tonight"
            onClick={onClose}
            className="text-[#A8B0BF] hover:text-white transition-colors cursor-pointer p-2"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-6 text-sm">
          {(
            [
              { id: "any", label: "Any Runtime" },
              { id: "short", label: "≤ 2h 25m" },
              { id: "epic", label: "Epics" },
              { id: "series", label: "Series" },
            ] as const
          ).map((b) => (
            <button
              key={b.id}
              type="button"
              onClick={() => setBudget(b.id)}
              className={cn(
                "relative pb-1.5 transition-colors cursor-pointer",
                budget === b.id ? "text-white font-semibold" : "text-[#8C94A4] hover:text-white"
              )}
            >
              <span>{b.label}</span>
              {budget === b.id && <span className="absolute inset-x-0 bottom-0 h-[2px] bg-[#8CB8F0]" />}
            </button>
          ))}
        </div>

        {picked && (
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 sm:gap-10 items-center">
            <div className="md:col-span-6 flex justify-center">
              <div className="book-scene relative w-full max-w-[360px] h-[330px] sm:h-[370px] flex items-center justify-center">
                <div
                  className="hidden sm:block absolute left-0 top-5 bottom-5 w-[44%] overflow-hidden opacity-45 rounded-lg"
                  style={{
                    transform: "rotateY(18deg) translateX(6px)",
                    transformOrigin: "right center",
                    WebkitMaskImage: "linear-gradient(90deg, rgba(0,0,0,0.45) 0%, rgba(0,0,0,1) 100%)",
                    maskImage: "linear-gradient(90deg, rgba(0,0,0,0.45) 0%, rgba(0,0,0,1) 100%)",
                  }}
                >
                  {prevItem && <PosterArt item={prevItem} aspect="poster" className="h-full w-full" />}
                  <div
                    className="pointer-events-none absolute inset-0"
                    style={{ background: "linear-gradient(90deg, rgba(4,4,6,0.35) 0%, rgba(4,4,6,0.78) 100%)" }}
                  />
                </div>

                <div
                  onClick={() => !isTurning && onOpenDossier(picked)}
                  className="relative sm:ml-[42%] w-[210px] sm:w-[54%] h-full overflow-hidden rounded-lg cursor-pointer"
                  style={{ transformStyle: "preserve-3d" }}
                >
                  <PosterArt item={picked} aspect="poster" className="h-full w-full" />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 left-0 w-7"
                    style={{
                      background:
                        "linear-gradient(90deg, rgba(0,0,0,0.68) 0%, rgba(0,0,0,0.18) 55%, transparent 100%)",
                    }}
                  />
                  {turningPages.map((leaf) => (
                    <div
                      key={leaf.uid}
                      className="book-turning-leaf absolute inset-0 rounded-lg"
                      style={{ animationDuration: `${leaf.duration}ms` }}
                    >
                      <div className="book-leaf-face book-leaf-front">
                        <PosterArt item={leaf.frontItem} aspect="poster" className="h-full w-full" />
                        <div className="book-leaf-sheen" />
                      </div>
                      <div className="book-leaf-face book-leaf-back">
                        <PosterArt item={leaf.backItem} aspect="poster" className="h-full w-full opacity-55" />
                        <div className="absolute inset-0 bg-[#050609]/60" />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div
              className={cn(
                "md:col-span-6 space-y-4 transition-opacity duration-200",
                isTurning ? "opacity-55" : "opacity-100"
              )}
            >
              <div className="font-sans text-xs font-semibold uppercase tracking-[0.18em] text-[#8CB8F0] tabular-nums">
                {isTvSeries(picked)
                  ? `Series · ${getTvTotals(picked, progressMap).nextCode}`
                  : getFinishTimeLabel(picked.runtime)}
              </div>

              <h3 className="font-heading text-3xl sm:text-4xl font-extrabold tracking-tight text-white leading-tight">
                {picked.title}
              </h3>

              <div className="font-sans text-xs text-[#C6CBD6] tabular-nums">
                {getItemYear(picked)} · {getItemLanguage(picked)} · {getItemCredit(picked)}
              </div>

              <p className="text-[14.5px] text-[#D4D8E2] leading-relaxed line-clamp-3">
                {picked.review || picked.overview}
              </p>

              <div className="flex flex-wrap items-center gap-7 pt-3 text-sm">
                <button
                  type="button"
                  onClick={() => flipPages()}
                  className="inline-flex items-center gap-2 font-semibold text-[#8CB8F0] hover:text-white transition-colors cursor-pointer"
                >
                  <Aperture className={cn("h-4 w-4", isTurning && "animate-spin")} />
                  <span>{isTurning ? "Turning Pages..." : "Flip Again"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onOpenDossier(picked)}
                  className="font-medium text-white hover:text-[#8CB8F0] transition-colors cursor-pointer"
                >
                  Open Details
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onMarkWatched(picked);
                    onClose();
                  }}
                  className="text-[#C6CBD6] hover:text-white transition-colors cursor-pointer"
                >
                  Mark Watched
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/* ──────────────────────────────────────────────────────────────────────────
 * 8. LOG SCREENING MODAL (REAL SUPABASE LOGGING)
 * ────────────────────────────────────────────────────────────────────────── */
export function LogScreeningModal({
  catalog,
  onClose,
  onSave,
}: {
  catalog: Movie[];
  onClose: () => void;
  onSave: (payload: {
    movie: Movie;
    isoDate: string;
    rating: number;
    rewatch: boolean;
    note: string;
  }) => void;
}) {
  const [selectedKey, setSelectedKey] = React.useState(catalog[0] ? getCompositeKey(catalog[0]) : "");
  const [isoDate, setIsoDate] = React.useState(() => new Date().toISOString().slice(0, 10));
  const [rating, setRating] = React.useState(9);
  const [rewatch, setRewatch] = React.useState(false);
  const [note, setNote] = React.useState("");

  const movie = catalog.find((c) => getCompositeKey(c) === selectedKey) || catalog[0] || null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#040507]/88 backdrop-blur-2xl p-6"
      onClick={onClose}
    >
      <form
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => {
          e.preventDefault();
          if (!movie) return;
          onSave({ movie, isoDate, rating, rewatch, note });
        }}
        className="w-full max-w-md space-y-6"
      >
        <div className="flex items-center justify-between">
          <div>
            <div className="font-sans text-[11px] font-semibold uppercase tracking-[0.2em] text-[#8CB8F0]">
              Screening Diary
            </div>
            <h3 className="font-heading text-3xl font-extrabold tracking-tight text-white mt-1">
              Log Entry
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Log Entry"
            className="text-[#787F8E] hover:text-white cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <select
          value={selectedKey}
          onChange={(e) => setSelectedKey(e.target.value)}
          className="w-full rounded-lg bg-[#0F1219] px-4 py-3 text-sm text-white focus:outline-none"
        >
          {catalog.map((c) => (
            <option key={getCompositeKey(c)} value={getCompositeKey(c)}>
              [{isTvSeries(c) ? "Series" : "Film"}] {c.title} ({getItemYear(c)})
            </option>
          ))}
        </select>

        <div className="flex items-center justify-between gap-4">
          <input
            type="date"
            value={isoDate}
            onChange={(e) => setIsoDate(e.target.value)}
            className="flex-1 rounded-lg bg-[#0F1219] px-4 py-2.5 font-sans text-xs text-white focus:outline-none tabular-nums"
          />
          <button
            type="button"
            onClick={() => setRewatch((v) => !v)}
            className={cn(
              "inline-flex items-center gap-1.5 text-xs cursor-pointer",
              rewatch ? "text-[#8CB8F0] font-semibold" : "text-[#69707E]"
            )}
          >
            <Repeat className="h-3.5 w-3.5" />
            <span>Rewatch</span>
          </button>
        </div>

        <FloatingRateBar value={rating} onRate={setRating} />

        <textarea
          rows={2}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Short screening note (optional)..."
          className="w-full rounded-lg bg-[#0F1219] p-4 text-sm text-white placeholder-[#525866] focus:outline-none resize-none"
        />

        <div className="flex justify-end gap-6 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="text-xs text-[#69707E] hover:text-white cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={!movie}
            className="text-xs font-semibold text-[#8CB8F0] hover:text-white cursor-pointer disabled:opacity-40"
          >
            Save Entry
          </button>
        </div>
      </form>
    </div>
  );
}
