"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import { getCompositeKey, isTvSeries } from "@/lib/media-identity";
import { isWatchedStatus, isUnwatchedStatus } from "@/lib/status-utils";
import { RatingDisplay } from "@/components/ui/rating-display";
import { cn } from "@/lib/utils";
import type { Movie } from "@/types";

const TILTS = [-2.1, 1.5, -1.2, 1.9, -1.6, 1.3];
const CORD_LENS = [14, 22, 16, 26, 18, 24];
const ROW_SIZE = 6; // Strictly 1 minimalistic row of 6 movies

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

function getImg(m: Movie, w = 342, kind: "poster" | "backdrop" = "poster"): string | null {
  const p =
    kind === "backdrop"
      ? m.backdrop_path || m.poster_path
      : m.poster_path || m.backdrop_path;
  if (!p) return null;
  if (p.startsWith("http")) return p;
  return `https://image.tmdb.org/t/p/w${w}${p.startsWith("/") ? p : `/${p}`}`;
}

function getWireMaxWidth(count: number): number {
  if (count <= 1) return 320;
  if (count === 2) return 520;
  if (count === 3) return 720;
  if (count === 4) return 900;
  if (count === 5) return 1080;
  return 1260;
}

function sortByRecent(list: Movie[]): Movie[] {
  return [...list].sort((a, b) => {
    const tA = new Date(a.created_date || a.updated_date || 0).getTime();
    const tB = new Date(b.created_date || b.updated_date || 0).getTime();
    return tB - tA;
  });
}

export interface SuspendedArchiveLineProps {
  movies: Movie[];
  onProjectToHero: (movie: Movie) => void;
  onOpenDetail: (movie: Movie) => void;
}

/**
 * BAND 02 — MINIMALISTIC "RECENTLY ADDED" (THE SUSPENDED ARCHIVE LINE)
 * Always 1 clean gallery wire row of up to 6 prints — never grows vertically
 * when the library scales past 10+ titles. "All" alternates Watchlist & Watched;
 * pagination arrows step through 6-title batches cleanly.
 */
export function SuspendedArchiveLine({
  movies,
  onProjectToHero,
  onOpenDetail,
}: SuspendedArchiveLineProps) {
  const [filter, setFilter] = React.useState<"all" | "watchlist" | "watched">("all");
  const [pageIdx, setPageIdx] = React.useState(0);
  const [spotlightKey, setSpotlightKey] = React.useState<string>("");

  const orderedList = React.useMemo(() => {
    const watchlist = sortByRecent((movies || []).filter((m) => isUnwatchedStatus(m.status)));
    const watched = sortByRecent((movies || []).filter((m) => isWatchedStatus(m.status)));

    if (filter === "watchlist") return watchlist;
    if (filter === "watched") return watched;

    // "All" alternates Watchlist & Watched prints across the 6-card row
    const alternated: Movie[] = [];
    const maxLen = Math.max(watchlist.length, watched.length);
    for (let i = 0; i < maxLen; i++) {
      if (watchlist[i]) alternated.push(watchlist[i]);
      if (watched[i]) alternated.push(watched[i]);
    }
    return alternated;
  }, [movies, filter]);

  const totalPages = Math.max(1, Math.ceil(orderedList.length / ROW_SIZE));
  const safePage = Math.min(pageIdx, totalPages - 1);
  const items = React.useMemo(
    () => orderedList.slice(safePage * ROW_SIZE, safePage * ROW_SIZE + ROW_SIZE),
    [orderedList, safePage]
  );

  React.useEffect(() => {
    setPageIdx(0);
  }, [filter]);

  React.useEffect(() => {
    if (items.length > 0 && !items.some((i) => getCompositeKey(i) === spotlightKey)) {
      setSpotlightKey(getCompositeKey(items[0]));
    }
  }, [items, spotlightKey]);

  const spot =
    items.find((i) => getCompositeKey(i) === spotlightKey) || items[0] || null;

  if (movies.length === 0) return null;

  const wireYAt = (t: number) => (1 - t) * (1 - t) * 12 + 2 * (1 - t) * t * 34 + t * t * 12;
  const maxW = getWireMaxWidth(items.length);

  return (
    <section
      id="band-recently-added"
      aria-label="Recently Added Archive Line"
      className="relative mx-auto max-w-[1380px] px-4 sm:px-6 lg:px-8 pt-6 mt-4 sm:mt-6"
    >
      <div className="flex flex-wrap items-end justify-between gap-4 mb-5">
        <div>
          <p className="font-sans text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground tabular-nums">
            <span className="text-brand">02</span> · Recently Added ·{" "}
            {orderedList.length} title{orderedList.length === 1 ? "" : "s"}
          </p>
          <h2 className="font-heading text-2xl sm:text-3xl font-bold tracking-tight text-foreground mt-1">
            The Suspended Archive Line
          </h2>
          <p className="mt-1 font-sans text-sm text-text-secondary">
            {filter === "all"
              ? "Alternating Watchlist & Watched — 6 prints per row"
              : filter === "watchlist"
                ? "Latest Watchlist saves — 6 prints per row"
                : "Latest Watched logs — 6 prints per row"}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex items-center rounded-full bg-card p-1">
            {(["all", "watchlist", "watched"] as const).map((f) => {
              const on = filter === f;
              const count =
                f === "all"
                  ? movies.length
                  : f === "watchlist"
                    ? movies.filter((m) => isUnwatchedStatus(m.status)).length
                    : movies.filter((m) => isWatchedStatus(m.status)).length;
              const label = f === "all" ? "All" : f === "watchlist" ? "Watchlist" : "Watched";
              return (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFilter(f)}
                  className={cn(
                    "rounded-full px-3.5 py-1.5 font-sans text-xs font-medium transition-colors cursor-pointer inline-flex items-center gap-1.5 tabular-nums",
                    on ? "bg-primary text-primary-foreground font-semibold" : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <span>{label}</span>
                  <span className={cn("text-[10px]", on ? "opacity-75" : "text-muted-foreground")}>
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          {totalPages > 1 && (
            <div className="inline-flex items-center gap-1 rounded-full bg-card p-1">
              <button
                type="button"
                aria-label="Previous 6 prints"
                onClick={() => setPageIdx((p) => (p - 1 + totalPages) % totalPages)}
                className="h-7 w-7 rounded-full hover:bg-interactive inline-flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <span className="px-1.5 font-mono text-[10px] font-semibold text-muted-foreground tabular-nums">
                {safePage + 1}/{totalPages}
              </span>
              <button
                type="button"
                aria-label="Next 6 prints"
                onClick={() => setPageIdx((p) => (p + 1) % totalPages)}
                className="h-7 w-7 rounded-full hover:bg-interactive inline-flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      </div>

      {items.length === 0 ? (
        <div className="rounded-2xl bg-card p-7 text-center text-xs text-muted-foreground">
          No {filter === "watched" ? "watched logs" : "unwatched watchlist titles"} on the line yet.
        </div>
      ) : (
        <>
          {/* Single Minimalistic Desktop Catenary Wire (max 6 prints) */}
          <div
            className="hidden lg:block relative mx-auto w-full h-[284px] mb-5 select-none"
            style={{ maxWidth: `${maxW}px` }}
          >
            <svg
              viewBox="0 0 1200 60"
              preserveAspectRatio="none"
              className="w-full h-[60px] absolute top-0 inset-x-0 pointer-events-none z-10 overflow-visible"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="cine-steel-wire-single" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="#3a3f4a" stopOpacity="0.4" />
                  <stop offset="50%" stopColor="#b0aba0" stopOpacity="0.72" />
                  <stop offset="100%" stopColor="#3a3f4a" stopOpacity="0.4" />
                </linearGradient>
              </defs>
              <path
                d="M 10 12 Q 600 34 1190 12"
                fill="none"
                stroke="url(#cine-steel-wire-single)"
                strokeWidth="1.6"
              />
              <circle cx="10" cy="12" r="4" fill="#6f6b63" />
              <circle cx="1190" cy="12" r="4" fill="#6f6b63" />
            </svg>

            {items.map((item, idx) => {
              const count = items.length;
              const k = getCompositeKey(item);
              const t =
                count === 1
                  ? 0.5
                  : count === 2
                    ? idx === 0
                      ? 0.3
                      : 0.7
                    : 0.1 + (idx / (count - 1)) * 0.8;
              const yWire = wireYAt(t);
              const tilt = TILTS[idx % TILTS.length];
              const cord = CORD_LENS[idx % CORD_LENS.length];
              const isSelected = Boolean(spot && k === getCompositeKey(spot));
              const isW = isWatchedStatus(item.status);
              const pSrc = getImg(item, 342, "poster");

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
                      marginLeft: "-70px",
                      "--tilt": `${isSelected ? 0 : tilt}deg`,
                      zIndex: isSelected ? 25 : 12 + idx,
                    } as React.CSSProperties
                  }
                >
                  <span
                    className="w-4 h-2 rounded-[2px]"
                    style={{
                      background: isSelected ? "#00C878" : "#30372F",
                      boxShadow: isSelected ? "0 0 12px rgba(0,200,120,0.75)" : "none",
                    }}
                  />
                  <span
                    className="w-[1px]"
                    style={{
                      height: `${cord}px`,
                      background: isSelected
                        ? "rgba(0,200,120,0.78)"
                        : "rgba(168,163,154,0.4)",
                    }}
                  />
                  <span
                    className="w-[140px] rounded-[7px] p-1.5 pb-2 transition-all duration-300 group-hover:-translate-y-1.5"
                    style={{
                      background: "#f2eee6",
                      boxShadow: isSelected
                        ? "0 26px 50px -10px rgba(0,0,0,0.95), 0 0 26px -8px rgba(0,200,120,0.52)"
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
                      <span className="block font-heading text-[11px] font-semibold text-[#10120F] truncate leading-tight">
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

          {/* Mobile / Tablet Single Swipeable Hanging Track (max 6 prints) */}
          <div className="lg:hidden no-scrollbar relative flex gap-3.5 overflow-x-auto pb-4 pt-4 mb-4 snap-x snap-mandatory">
            <div
              className="pointer-events-none absolute left-0 right-0 top-4 h-[1.5px]"
              style={{ background: "rgba(168,163,154,0.35)" }}
            />
            {items.map((item) => {
              const k = getCompositeKey(item);
              const isSelected = Boolean(spot && k === getCompositeKey(spot));
              const isW = isWatchedStatus(item.status);
              const pSrc = getImg(item, 342, "poster");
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
                    className="w-[1px] h-3.5"
                    style={{
                      background: isSelected ? "#00C878" : "rgba(181,184,174,0.4)",
                    }}
                  />
                  <span
                    className="w-[128px] rounded-[6px] p-1.5 pb-2"
                    style={{
                      background: "#f2eee6",
                      boxShadow: "0 18px 40px -12px rgba(0,0,0,0.8)",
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

          {/* Enlarged Spotlight Stage Beneath the Wire (richer poster, rating & details) */}
          {spot && (
            <div className="relative overflow-hidden rounded-[24px] bg-card p-6 sm:p-8 flex flex-col md:flex-row gap-6 md:gap-9 items-start md:items-center shadow-[0_28px_68px_-20px_rgba(0,0,0,0.75)]">
              {getImg(spot, 780, "backdrop") && (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={getImg(spot, 780, "backdrop") || ""}
                    alt=""
                    aria-hidden="true"
                    className="pointer-events-none hidden md:block absolute right-0 top-0 bottom-0 w-[48%] h-full object-cover object-center opacity-30"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none hidden md:block absolute inset-0"
                    style={{
                      background:
                        "linear-gradient(90deg, var(--card) 52%, rgb(var(--card-rgb) / 0.45) 78%, rgb(var(--card-rgb) / 0.78) 100%)",
                    }}
                  />
                </>
              )}

              <div className="relative z-10 w-28 sm:w-36 md:w-[152px] aspect-[2/3] shrink-0 overflow-hidden rounded-[12px] bg-elevated shadow-[0_22px_46px_-12px_rgba(0,0,0,0.88)]">
                {getImg(spot, 342, "poster") && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={getImg(spot, 342, "poster") || ""}
                    alt={spot.title}
                    className="h-full w-full object-cover"
                  />
                )}
              </div>

              <div key={getCompositeKey(spot)} className="relative z-10 min-w-0 flex-1 serif-rise space-y-3">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-sans text-xs sm:text-[13px] font-semibold tabular-nums",
                      isWatchedStatus(spot.status)
                        ? "bg-amber-400/15 text-amber-300"
                        : "bg-brand/15 text-brand"
                    )}
                  >
                    <span
                      className={cn(
                        "h-1.5 w-1.5 rounded-full",
                        isWatchedStatus(spot.status) ? "bg-amber-300" : "bg-brand"
                      )}
                    />
                    {isWatchedStatus(spot.status)
                      ? `Watched${typeof spot.rating === "number" && spot.rating > 0 ? ` · Rated ${spot.rating}/10` : ""}`
                      : "In Watchlist · Unwatched"}
                  </span>
                  <span className="font-sans text-xs text-muted-foreground tabular-nums">
                    Added {fmtFullStamp(spot.created_date || spot.updated_date)}
                  </span>
                </div>

                <h3 className="font-heading text-2xl sm:text-3xl lg:text-[34px] font-extrabold tracking-tight text-foreground leading-[1.08]">
                  {spot.title}
                </h3>

                <RatingDisplay sourceData={spot} variant="inline" showUnavailable={false} />

                {spot.overview && (
                  <p className="text-sm text-text-secondary leading-relaxed line-clamp-3 max-w-2xl">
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
                    className="h-10 rounded-full bg-elevated/90 hover:bg-interactive px-4 text-xs font-semibold text-foreground transition-colors cursor-pointer"
                  >
                    Open Details
                  </button>
                  {orderedList.length > ROW_SIZE && (
                    <Link
                      href="/library"
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-muted-foreground hover:text-brand transition-colors"
                    >
                      <span>View all {orderedList.length} in Library</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  )}
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}
