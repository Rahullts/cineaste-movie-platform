"use client";

import * as React from "react";
import { getCompositeKey, isTvSeries } from "@/lib/media-identity";
import { isWatchedStatus, isUnwatchedStatus } from "@/lib/status-utils";
import { RatingDisplay } from "@/components/ui/rating-display";
import { cn } from "@/lib/utils";
import type { Movie } from "@/types";

const TILTS = [-2.2, 1.6, -1.3, 2.0, -1.8, 1.4, -2.4, 1.7, -1.2];
const CORD_LENS = [18, 28, 20, 34, 22, 30, 19, 32, 24];

function fmtShortDate(iso?: string | null): string {
  if (!iso) return "Recent";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "Recent";
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric" }).format(d);
}

function fmtFullStamp(iso?: string | null): string {
  if (!iso) return "Recently added";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "Recently added";
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(d);
}

function getPoster(m: Movie, w = 342): string | null {
  const p = m.poster_path || m.backdrop_path;
  if (!p) return null;
  if (p.startsWith("http")) return p;
  return `https://image.tmdb.org/t/p/w${w}${p.startsWith("/") ? p : `/${p}`}`;
}

export interface SuspendedArchiveLineProps {
  movies: Movie[];
  onProjectToHero: (movie: Movie) => void;
  onOpenDetail: (movie: Movie) => void;
}

/**
 * BAND 02 — STANDALONE "RECENTLY ADDED" (THE SUSPENDED ARCHIVE LINE)
 * Darkroom white-mat polaroid prints suspended on a quadratic Bezier steel wire
 * with filter micro-pills (All / Watchlist / Watched) and spotlight stage below.
 */
export function SuspendedArchiveLine({
  movies,
  onProjectToHero,
  onOpenDetail,
}: SuspendedArchiveLineProps) {
  const [filter, setFilter] = React.useState<"all" | "watchlist" | "watched">("all");
  const [spotlightKey, setSpotlightKey] = React.useState<string>("");

  const items = React.useMemo(() => {
    let list = [...(movies || [])];
    if (filter === "watchlist") list = list.filter((m) => isUnwatchedStatus(m.status));
    else if (filter === "watched") list = list.filter((m) => isWatchedStatus(m.status));
    return list
      .sort((a, b) => {
        const tA = new Date(a.created_date || a.updated_date || 0).getTime();
        const tB = new Date(b.created_date || b.updated_date || 0).getTime();
        return tB - tA;
      })
      .slice(0, 9);
  }, [movies, filter]);

  React.useEffect(() => {
    if (items.length > 0 && !items.some((i) => getCompositeKey(i) === spotlightKey)) {
      setSpotlightKey(getCompositeKey(items[0]));
    }
  }, [items, spotlightKey]);

  const spot =
    items.find((i) => getCompositeKey(i) === spotlightKey) || items[0] || null;

  if (movies.length === 0) return null;

  // Quadratic Bezier y(t) along cable M 10 14 Q 600 56 1190 14
  const wireYAt = (t: number) => (1 - t) * (1 - t) * 14 + 2 * (1 - t) * t * 56 + t * t * 14;

  return (
    <section
      id="band-recently-added"
      aria-label="Recently Added Archive Line"
      className="relative mx-auto max-w-[1380px] px-4 sm:px-6 lg:px-8 pt-12 sm:pt-14 mt-12 sm:mt-14 cineaste-divider"
    >
      <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
        <div>
          <p className="font-sans text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground tabular-nums">
            <span className="text-brand">02</span> · Recently Added
          </p>
          <h2 className="font-heading text-2xl sm:text-3xl font-bold tracking-tight text-foreground mt-1">
            The Suspended Archive Line
          </h2>
          <p className="mt-1.5 font-sans text-sm text-text-secondary">
            Newest additions —{" "}
            <span className="text-brand font-medium">Watchlist saves</span> &amp;{" "}
            <span className="text-amber-300 font-medium">Watched logs</span>
          </p>
        </div>

        <div className="inline-flex items-center rounded-full bg-card p-1">
          {(["all", "watchlist", "watched"] as const).map((f) => {
            const on = filter === f;
            const label = f === "all" ? "All" : f === "watchlist" ? "Watchlist" : "Watched";
            return (
              <button
                key={f}
                type="button"
                onClick={() => setFilter(f)}
                className={cn(
                  "rounded-full px-3.5 py-1.5 font-sans text-xs font-medium transition-colors cursor-pointer",
                  on ? "bg-primary text-primary-foreground font-semibold" : "text-muted-foreground hover:text-foreground"
                )}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      {items.length === 0 ? (
        <div className="rounded-2xl bg-card p-8 text-center text-xs text-muted-foreground">
          No {filter === "watched" ? "watched logs" : "unwatched watchlist titles"} on the line yet.
        </div>
      ) : (
        <>
          {/* Desktop Catenary Suspension Wire (lg+) */}
          <div className="hidden lg:block relative w-full h-[304px] mb-10 select-none">
            <svg
              viewBox="0 0 1200 72"
              preserveAspectRatio="none"
              className="w-full h-[72px] absolute top-0 inset-x-0 pointer-events-none z-10 overflow-visible"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="cine-steel-wire" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="#3a3f4a" stopOpacity="0.4" />
                  <stop offset="50%" stopColor="#a8a39a" stopOpacity="0.7" />
                  <stop offset="100%" stopColor="#3a3f4a" stopOpacity="0.4" />
                </linearGradient>
              </defs>
              <path
                d="M 10 14 Q 600 56 1190 14"
                fill="none"
                stroke="url(#cine-steel-wire)"
                strokeWidth="1.6"
              />
              <circle cx="10" cy="14" r="4.5" fill="#6f6b63" />
              <circle cx="1190" cy="14" r="4.5" fill="#6f6b63" />
            </svg>

            {items.map((item, idx) => {
              const k = getCompositeKey(item);
              const count = items.length;
              const t = count === 1 ? 0.5 : 0.08 + (idx / (count - 1)) * 0.84;
              const yWire = wireYAt(t);
              const tilt = TILTS[idx % TILTS.length];
              const cord = CORD_LENS[idx % CORD_LENS.length];
              const isSelected = Boolean(spot && k === getCompositeKey(spot));
              const isW = isWatchedStatus(item.status);
              const pSrc = getPoster(item, 342);

              return (
                <button
                  key={k}
                  type="button"
                  onClick={() => setSpotlightKey(k)}
                  className="print-sway group absolute flex flex-col items-center cursor-pointer"
                  style={
                    {
                      left: `${(t * 100).toFixed(2)}%`,
                      top: `${yWire.toFixed(1)}px`,
                      marginLeft: "-62px",
                      "--tilt": `${isSelected ? 0 : tilt}deg`,
                      zIndex: isSelected ? 25 : 12 + idx,
                    } as React.CSSProperties
                  }
                >
                  <span
                    className="w-4 h-2 rounded-[2px]"
                    style={{
                      background: isSelected ? "#00C878" : "#30372F",
                      boxShadow: isSelected ? "0 0 12px rgba(52,211,153,0.75)" : "none",
                    }}
                  />
                  <span
                    className="w-[1px]"
                    style={{
                      height: `${cord}px`,
                      background: isSelected
                        ? "rgba(52,211,153,0.75)"
                        : "rgba(168,163,154,0.38)",
                    }}
                  />
                  <span
                    className="w-[124px] rounded-[6px] p-1.5 pb-2.5 transition-all duration-300 group-hover:-translate-y-1.5"
                    style={{
                      background: "#f2eee6",
                      boxShadow: isSelected
                        ? "0 28px 54px -10px rgba(0,0,0,0.95), 0 0 28px -8px rgba(52,211,153,0.5)"
                        : "0 18px 34px -10px rgba(0,0,0,0.88)",
                    }}
                  >
                    <span className="relative block w-full aspect-[2/3] overflow-hidden rounded-[3px] bg-[#0d0f14]">
                      {pSrc && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={pSrc} alt={item.title} className="h-full w-full object-cover" />
                      )}
                      <span
                        className="absolute top-1.5 left-1.5 inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 font-sans text-[8.5px] font-semibold uppercase tracking-[0.04em]"
                        style={{
                          background: "rgba(16,18,15,0.88)",
                          color: isW ? "#FBBF24" : "#00C878",
                        }}
                      >
                        <span
                          className="h-1.5 w-1.5 rounded-full"
                          style={{ background: isW ? "#FBBF24" : "#00C878" }}
                        />
                        <span>{isW ? "Watched" : "Watchlist"}</span>
                      </span>
                    </span>
                    <span className="block mt-1.5 text-left px-0.5">
                      <span className="block font-heading text-[10.5px] font-semibold text-[#10120F] truncate leading-tight">
                        {item.title}
                      </span>
                      <span className="block font-sans text-[9.5px] text-[#4C4F47] mt-0.5 tabular-nums">
                        {fmtShortDate(item.created_date || item.updated_date)}
                        {isTvSeries(item) ? " · TV" : ""}
                      </span>
                    </span>
                  </span>
                </button>
              );
            })}
          </div>

          {/* Mobile / Tablet Swipeable Hanging Track (< lg) */}
          <div className="lg:hidden no-scrollbar relative flex gap-4 overflow-x-auto pb-5 pt-6 mb-8 snap-x snap-mandatory">
            <div
              className="pointer-events-none absolute left-0 right-0 top-6 h-[1.5px]"
              style={{ background: "rgba(168,163,154,0.35)" }}
            />
            {items.map((item) => {
              const k = getCompositeKey(item);
              const isSelected = Boolean(spot && k === getCompositeKey(spot));
              const isW = isWatchedStatus(item.status);
              const pSrc = getPoster(item, 342);
              return (
                <button
                  key={k}
                  type="button"
                  onClick={() => setSpotlightKey(k)}
                  className="snap-start shrink-0 flex flex-col items-center cursor-pointer"
                >
                  <span
                    className="w-3.5 h-2 rounded-[2px]"
                    style={{ background: isSelected ? "#00C878" : "#30372F" }}
                  />
                  <span
                    className="w-[1px] h-4"
                    style={{
                      background: isSelected ? "#00C878" : "rgba(181,184,174,0.4)",
                    }}
                  />
                  <span
                    className="w-[132px] rounded-[6px] p-1.5 pb-2.5"
                    style={{
                      background: "#f2eee6",
                      boxShadow: "0 20px 46px -12px rgba(0,0,0,0.8)",
                    }}
                  >
                    <span className="relative block w-full aspect-[2/3] overflow-hidden rounded-[3px] bg-[#0d0f14]">
                      {pSrc && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={pSrc} alt={item.title} className="h-full w-full object-cover" />
                      )}
                      <span
                        className="absolute top-1.5 left-1.5 inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 font-sans text-[8.5px] font-semibold uppercase"
                        style={{
                          background: "rgba(16,18,15,0.88)",
                          color: isW ? "#FBBF24" : "#00C878",
                        }}
                      >
                        {isW ? "Watched" : "Watchlist"}
                      </span>
                    </span>
                    <span className="block mt-1.5 text-left px-0.5">
                      <span className="block font-heading text-[10.5px] font-semibold text-[#10120F] truncate">
                        {item.title}
                      </span>
                      <span className="block font-sans text-[9.5px] text-[#4C4F47] tabular-nums">
                        {fmtShortDate(item.created_date || item.updated_date)}
                      </span>
                    </span>
                  </span>
                </button>
              );
            })}
          </div>

          {/* Print Spotlight Stage Directly Beneath the Wire */}
          {spot && (
            <div className="rounded-[20px] bg-card p-6 sm:p-8 flex flex-col md:flex-row gap-6 md:gap-8 items-start md:items-center shadow-[0_30px_76px_-18px_rgba(0,0,0,0.65)]">
              <div className="w-24 sm:w-28 aspect-[2/3] shrink-0 overflow-hidden rounded-[10px] bg-elevated shadow-[0_20px_46px_-12px_rgba(0,0,0,0.8)]">
                {getPoster(spot, 342) && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={getPoster(spot, 342) || ""}
                    alt={spot.title}
                    className="h-full w-full object-cover"
                  />
                )}
              </div>
              <div key={getCompositeKey(spot)} className="min-w-0 flex-1 serif-rise space-y-2.5">
                <p className="font-sans text-[11px] font-semibold uppercase tracking-[0.12em] flex flex-wrap items-center gap-2 tabular-nums">
                  <span
                    className={
                      isWatchedStatus(spot.status) ? "text-amber-300" : "text-brand"
                    }
                  >
                    {isWatchedStatus(spot.status)
                      ? `Watched${typeof spot.rating === "number" && spot.rating > 0 ? ` · You rated ${spot.rating}/10` : ""}`
                      : "In Watchlist · Unwatched"}
                  </span>
                  <span className="text-muted-foreground">·</span>
                  <span className="text-muted-foreground">
                    Added {fmtFullStamp(spot.created_date || spot.updated_date)}
                  </span>
                </p>
                <h3 className="font-heading text-2xl sm:text-3xl font-bold tracking-tight text-foreground leading-tight">
                  {spot.title}
                </h3>
                <RatingDisplay sourceData={spot} variant="inline" showUnavailable={false} />
                {spot.overview && (
                  <p className="text-sm text-text-secondary leading-relaxed line-clamp-2 max-w-2xl">
                    {spot.overview}
                  </p>
                )}
                <div className="pt-2 flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => onProjectToHero(spot)}
                    className="h-10 rounded-full bg-primary text-primary-foreground px-5 text-xs font-semibold hover:opacity-90 transition-opacity cursor-pointer"
                  >
                    Project in Hero ↑
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenDetail(spot)}
                    className="h-10 rounded-full bg-elevated hover:bg-interactive px-4 text-xs font-semibold text-foreground transition-colors cursor-pointer"
                  >
                    Open Details
                  </button>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}
