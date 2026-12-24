"use client";

import * as React from "react";
import { getCompositeKey, isTvSeries } from "@/lib/media-identity";
import { isWatchedStatus, isUnwatchedStatus } from "@/lib/status-utils";
import { RatingDisplay } from "@/components/ui/rating-display";
import { cn } from "@/lib/utils";
import type { Movie } from "@/types";

const TILTS = [-2.1, 1.5, -1.2, 1.9, -1.6, 1.3, -2.0, 1.6, -1.3];
const CORD_LENS = [14, 22, 16, 26, 18, 24, 15, 22, 18];
const DEFAULT_VISIBLE = 21; // Up to 3 full gallery layers (7 per wire)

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

/**
 * Splits items into balanced horizontal wire layers (double/triple layers when > 7 titles)
 * so we never end up with a lonely orphan card on the bottom wire.
 */
function buildWireRows(list: Movie[], maxPerRow = 7): Movie[][] {
  if (list.length === 0) return [];
  if (list.length <= maxPerRow) return [list];
  const numRows = Math.ceil(list.length / maxPerRow);
  const perRow = Math.ceil(list.length / numRows);
  const rows: Movie[][] = [];
  for (let i = 0; i < list.length; i += perRow) {
    rows.push(list.slice(i, i + perRow));
  }
  return rows;
}

function getWireMaxWidth(count: number): number {
  if (count <= 1) return 320;
  if (count === 2) return 520;
  if (count === 3) return 720;
  if (count === 4) return 900;
  if (count === 5) return 1080;
  if (count === 6) return 1240;
  return 1380;
}

export interface SuspendedArchiveLineProps {
  movies: Movie[];
  onProjectToHero: (movie: Movie) => void;
  onOpenDetail: (movie: Movie) => void;
}

/**
 * BAND 02 — MULTI-LAYER "RECENTLY ADDED" (THE SUSPENDED ARCHIVE LINE)
 * Displays ALL Watchlist & Watched titles across proportional steel wires
 * (automatically scaling into double / triple gallery layers) with zero huge gaps.
 */
export function SuspendedArchiveLine({
  movies,
  onProjectToHero,
  onOpenDetail,
}: SuspendedArchiveLineProps) {
  const [filter, setFilter] = React.useState<"all" | "watchlist" | "watched">("all");
  const [spotlightKey, setSpotlightKey] = React.useState<string>("");
  const [showAll, setShowAll] = React.useState(false);

  const fullFiltered = React.useMemo(() => {
    let list = [...(movies || [])];
    if (filter === "watchlist") list = list.filter((m) => isUnwatchedStatus(m.status));
    else if (filter === "watched") list = list.filter((m) => isWatchedStatus(m.status));
    return list.sort((a, b) => {
      const tA = new Date(a.created_date || a.updated_date || 0).getTime();
      const tB = new Date(b.created_date || b.updated_date || 0).getTime();
      return tB - tA;
    });
  }, [movies, filter]);

  const items = React.useMemo(
    () => (showAll ? fullFiltered : fullFiltered.slice(0, DEFAULT_VISIBLE)),
    [fullFiltered, showAll]
  );

  const wireRows = React.useMemo(() => buildWireRows(items, 7), [items]);

  React.useEffect(() => {
    if (items.length > 0 && !items.some((i) => getCompositeKey(i) === spotlightKey)) {
      setSpotlightKey(getCompositeKey(items[0]));
    }
  }, [items, spotlightKey]);

  const spot =
    items.find((i) => getCompositeKey(i) === spotlightKey) || items[0] || null;

  if (movies.length === 0) return null;

  const wireYAt = (t: number, sag: number) =>
    (1 - t) * (1 - t) * 12 + 2 * (1 - t) * t * sag + t * t * 12;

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
            {fullFiltered.length} title{fullFiltered.length === 1 ? "" : "s"}
            {wireRows.length > 1 ? ` · ${wireRows.length} Layers` : ""}
          </p>
          <h2 className="font-heading text-2xl sm:text-3xl font-bold tracking-tight text-foreground mt-1">
            The Suspended Archive Line
          </h2>
          <p className="mt-1 font-sans text-sm text-text-secondary">
            All saved{" "}
            <span className="text-brand font-medium">Watchlist</span> &amp;{" "}
            <span className="text-amber-300 font-medium">Watched</span> prints — click any card to inspect
          </p>
        </div>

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
      </div>

      {items.length === 0 ? (
        <div className="rounded-2xl bg-card p-7 text-center text-xs text-muted-foreground">
          No {filter === "watched" ? "watched logs" : "unwatched watchlist titles"} on the line yet.
        </div>
      ) : (
        <>
          {/* Desktop Multi-Layer Catenary Wires (lg+) */}
          <div className="hidden lg:flex flex-col gap-3 mb-4 select-none">
            {wireRows.map((row, rowIdx) => {
              const count = row.length;
              const maxW = getWireMaxWidth(count);
              const sag = rowIdx % 2 === 0 ? 34 : 26;
              const gradId = `cine-steel-wire-${rowIdx}`;

              return (
                <div
                  key={`wire-row-${rowIdx}`}
                  className="relative mx-auto w-full h-[278px]"
                  style={{ maxWidth: `${maxW}px` }}
                >
                  <svg
                    viewBox="0 0 1200 60"
                    preserveAspectRatio="none"
                    className="w-full h-[60px] absolute top-0 inset-x-0 pointer-events-none z-10 overflow-visible"
                    aria-hidden="true"
                  >
                    <defs>
                      <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="0">
                        <stop offset="0%" stopColor="#3a3f4a" stopOpacity="0.4" />
                        <stop offset="50%" stopColor="#b0aba0" stopOpacity="0.72" />
                        <stop offset="100%" stopColor="#3a3f4a" stopOpacity="0.4" />
                      </linearGradient>
                    </defs>
                    <path
                      d={`M 10 12 Q 600 ${sag} 1190 12`}
                      fill="none"
                      stroke={`url(#${gradId})`}
                      strokeWidth="1.6"
                    />
                    <circle cx="10" cy="12" r="4" fill="#6f6b63" />
                    <circle cx="1190" cy="12" r="4" fill="#6f6b63" />
                  </svg>

                  {row.map((item, idx) => {
                    const globalIdx = rowIdx * 7 + idx;
                    const k = getCompositeKey(item);
                    const t = count === 1 ? 0.5 : count === 2 ? (idx === 0 ? 0.3 : 0.7) : 0.1 + (idx / (count - 1)) * 0.8;
                    const yWire = wireYAt(t, sag);
                    const tilt = TILTS[globalIdx % TILTS.length];
                    const cord = CORD_LENS[globalIdx % CORD_LENS.length];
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
                            marginLeft: "-68px",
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
                          className="w-[136px] rounded-[7px] p-1.5 pb-2 transition-all duration-300 group-hover:-translate-y-1.5"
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
              );
            })}
          </div>

          {/* Mobile / Tablet Multi-Layer Hanging Tracks (< lg) */}
          <div className="lg:hidden space-y-4 mb-5">
            {wireRows.map((row, rowIdx) => (
              <div
                key={`mob-wire-${rowIdx}`}
                className="no-scrollbar relative flex gap-3.5 overflow-x-auto pb-3 pt-4 snap-x snap-mandatory"
              >
                <div
                  className="pointer-events-none absolute left-0 right-0 top-4 h-[1.5px]"
                  style={{ background: "rgba(168,163,154,0.35)" }}
                />
                {row.map((item) => {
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
                        className="w-[126px] rounded-[6px] p-1.5 pb-2"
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
            ))}
          </div>

          {fullFiltered.length > DEFAULT_VISIBLE && (
            <div className="mb-4 flex justify-center">
              <button
                type="button"
                onClick={() => setShowAll((prev) => !prev)}
                className="rounded-full bg-card hover:bg-interactive px-5 py-2 text-xs font-semibold text-foreground transition-colors cursor-pointer"
              >
                {showAll
                  ? "Show top 21 (3 layers)"
                  : `Show all ${fullFiltered.length} titles`}
              </button>
            </div>
          )}

          {/* Balanced Spotlight Stage Beneath the Wires (with feathered ambient backdrop) */}
          {spot && (
            <div className="relative overflow-hidden rounded-[22px] bg-card p-5 sm:p-6 flex flex-col md:flex-row gap-5 md:gap-7 items-start md:items-center shadow-[0_26px_64px_-20px_rgba(0,0,0,0.72)]">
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

              <div className="relative z-10 w-20 sm:w-24 aspect-[2/3] shrink-0 overflow-hidden rounded-[10px] bg-elevated shadow-[0_18px_40px_-12px_rgba(0,0,0,0.85)]">
                {getImg(spot, 342, "poster") && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={getImg(spot, 342, "poster") || ""}
                    alt={spot.title}
                    className="h-full w-full object-cover"
                  />
                )}
              </div>

              <div key={getCompositeKey(spot)} className="relative z-10 min-w-0 flex-1 serif-rise space-y-2">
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
                  <span className="text-muted-foreground">&middot;</span>
                  <span className="text-muted-foreground">
                    Added {fmtFullStamp(spot.created_date || spot.updated_date)}
                  </span>
                </p>
                <h3 className="font-heading text-xl sm:text-2xl font-bold tracking-tight text-foreground leading-tight">
                  {spot.title}
                </h3>
                <RatingDisplay sourceData={spot} variant="inline" showUnavailable={false} />
                {spot.overview && (
                  <p className="text-xs sm:text-sm text-text-secondary leading-relaxed line-clamp-2 max-w-xl">
                    {spot.overview}
                  </p>
                )}
                <div className="pt-1.5 flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => onProjectToHero(spot)}
                    className="h-9 rounded-full bg-primary text-primary-foreground px-4 text-xs font-semibold hover:opacity-90 transition-opacity cursor-pointer"
                  >
                    Project in Hero ↑
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenDetail(spot)}
                    className="h-9 rounded-full bg-elevated/90 hover:bg-interactive px-4 text-xs font-semibold text-foreground transition-colors cursor-pointer"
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
