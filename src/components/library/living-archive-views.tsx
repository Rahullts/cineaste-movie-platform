"use client";

import * as React from "react";
import { Check, Compass, Heart } from "lucide-react";
import { getVerifiedExternalRatings } from "@/lib/external-ratings";
import { getCompositeKey, isTvSeries } from "@/lib/media-identity";
import { isWatchedStatus } from "@/lib/status-utils";
import {
  PosterArt,
  getArtworkUrl,
  getItemCredit,
  getItemLanguage,
  getItemYear,
  getPaletteForItem,
  getTvTotals,
} from "./living-archive-shared";
import type { Movie } from "@/types";

/* ──────────────────────────────────────────────────────────────────────────
 * VIEW MODE 1: "THE CLOSET" (3D SPINE-TO-COVER COLLECTOR SHELF)
 * ────────────────────────────────────────────────────────────────────────── */
export function CollectorClosetShelf({
  items,
  activeIndex,
  rouletteIndex,
  progressMap,
  onSelectIndex,
  onInspect,
}: {
  items: Movie[];
  activeIndex: number;
  rouletteIndex: number | null;
  progressMap: Record<string, number>;
  onSelectIndex: (idx: number) => void;
  onInspect: (item: Movie) => void;
}) {
  const scrollRef = React.useRef<HTMLDivElement | null>(null);
  const [tilt, setTilt] = React.useState({ rx: 0, ry: 0, gx: 50, gy: 30 });

  React.useEffect(() => {
    const wrap = scrollRef.current;
    if (!wrap) return;
    const child = wrap.children[activeIndex] as HTMLElement | undefined;
    if (child && typeof child.scrollIntoView === "function") {
      child.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
    }
  }, [activeIndex, items.length]);

  const handleCoverMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - r.left) / Math.max(1, r.width);
    const py = (e.clientY - r.top) / Math.max(1, r.height);
    setTilt({
      rx: Number(((0.5 - py) * 9).toFixed(2)),
      ry: Number(((px - 0.5) * 10).toFixed(2)),
      gx: Math.round(px * 100),
      gy: Math.round(py * 100),
    });
  };

  return (
    <div className="relative w-full">
      <div
        ref={scrollRef}
        className="flex items-end justify-start lg:justify-center gap-2.5 sm:gap-3 overflow-x-auto no-scrollbar px-4 sm:px-8 pt-10 pb-8"
        style={{ perspective: "1300px" }}
      >
        {items.map((item, idx) => {
          const key = getCompositeKey(item);
          const isPulled = idx === activeIndex;
          const isWaveHit = rouletteIndex === idx;
          const posterSrc = getArtworkUrl(item, "poster");
          const [c0, c1] = getPaletteForItem(item);
          const isTV = isTvSeries(item);
          const isWatched = isWatchedStatus(item.status);
          const isInProgressTV = isTV && !isWatched;
          const tvInfo = isTV ? getTvTotals(item, progressMap) : null;

          return (
            <div
              key={key}
              onMouseEnter={() => {
                if (rouletteIndex === null && idx !== activeIndex) onSelectIndex(idx);
              }}
              onClick={() => {
                if (isPulled) onInspect(item);
                else onSelectIndex(idx);
              }}
              onMouseMove={isPulled ? handleCoverMove : undefined}
              onMouseLeave={
                isPulled ? () => setTilt({ rx: 0, ry: 0, gx: 50, gy: 30 }) : undefined
              }
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  if (isPulled) onInspect(item);
                  else onSelectIndex(idx);
                }
              }}
              className="relative shrink-0 cursor-pointer focus:outline-none"
              style={{
                width: isPulled ? "clamp(220px, 22vw, 256px)" : "58px",
                height: "clamp(340px, 46vh, 390px)",
                transform: isPulled
                  ? `translateY(-20px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`
                  : isWaveHit
                    ? "translateY(-16px)"
                    : "translateY(0px)",
                transition:
                  "width 550ms cubic-bezier(0.22, 1, 0.36, 1), transform 550ms cubic-bezier(0.22, 1, 0.36, 1), box-shadow 550ms cubic-bezier(0.22, 1, 0.36, 1)",
                transformStyle: "preserve-3d",
              }}
            >
              <div
                className="relative h-full w-full rounded-[14px] overflow-hidden"
                style={{
                  background: `linear-gradient(165deg, ${c1} 0%, ${c0} 100%)`,
                  boxShadow: isPulled
                    ? "0 36px 80px -16px rgba(0,0,0,0.96), 0 0 50px -22px rgba(216,190,148,0.28)"
                    : isWaveHit
                      ? "0 26px 60px -14px rgba(0,0,0,0.94), 0 0 38px -10px rgba(216,190,148,0.45)"
                      : "0 20px 44px -14px rgba(0,0,0,0.88)",
                }}
              >
                {/* Resting Spine Layer */}
                <div
                  className="absolute inset-0 flex flex-col items-center justify-between py-4 px-1 transition-opacity duration-300"
                  style={{
                    opacity: isPulled ? 0 : 1,
                    pointerEvents: isPulled ? "none" : "auto",
                  }}
                >
                  {posterSrc && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={posterSrc}
                      alt=""
                      className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-[0.12] mix-blend-luminosity"
                    />
                  )}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0"
                    style={{
                      background:
                        "linear-gradient(90deg, rgba(255,255,255,0.06) 0%, transparent 18%, transparent 84%, rgba(0,0,0,0.55) 100%)",
                    }}
                  />

                  <div className="relative z-10 flex flex-col items-center gap-1">
                    <span
                      className="font-mono text-[10px] font-medium tabular-nums"
                      style={{ color: isWaveHit ? "#D8BE94" : "#8E8B82" }}
                    >
                      {String(idx + 1).padStart(2, "0")}
                    </span>
                    <span className="font-mono text-[8px] uppercase tracking-[0.16em] text-[#8E8B82]/75">
                      {isTV ? "TV" : "FILM"}
                    </span>
                  </div>

                  <div
                    className="relative z-10 font-heading text-[12px] font-semibold tracking-[0.12em] uppercase text-[#F4F0E8]/90 max-h-[210px] overflow-hidden text-ellipsis whitespace-nowrap"
                    style={{ writingMode: "vertical-rl", transform: "rotate(180deg)" }}
                  >
                    {item.title}
                  </div>

                  <div className="relative z-10 flex flex-col items-center gap-2">
                    <span className="font-mono text-[9.5px] text-[#8E8B82] tabular-nums">
                      {getItemYear(item)}
                    </span>
                    {isInProgressTV && tvInfo ? (
                      <div className="h-7 w-[3px] rounded-full bg-[#040507]/80 overflow-hidden flex items-end">
                        <div
                          className="w-full rounded-full bg-[#D8BE94]"
                          style={{ height: `${Math.max(15, tvInfo.pct)}%` }}
                        />
                      </div>
                    ) : typeof item.rating === "number" && item.rating > 0 ? (
                      <span className="font-mono text-[10px] font-medium text-[#D8BE94] tabular-nums">
                        {item.rating}
                      </span>
                    ) : item.is_favorite ? (
                      <span className="h-1.5 w-1.5 rounded-full bg-[#F4F0E8]" />
                    ) : (
                      <span className="h-1 w-1 rounded-full bg-[#8E8B82]/40" />
                    )}
                  </div>
                </div>

                {/* Pulled-Out Cover Layer */}
                <div
                  className="absolute inset-0 transition-opacity duration-300"
                  style={{
                    opacity: isPulled ? 1 : 0,
                    pointerEvents: isPulled ? "auto" : "none",
                  }}
                >
                  <PosterArt item={item} className="h-full w-full !aspect-auto" />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 left-0 w-6"
                    style={{
                      background:
                        "linear-gradient(90deg, rgba(0,0,0,0.68) 0%, rgba(255,255,255,0.12) 22%, rgba(0,0,0,0.22) 38%, transparent 100%)",
                    }}
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0"
                    style={{
                      background: `radial-gradient(circle 220px at ${tilt.gx}% ${tilt.gy}%, rgba(255,255,255,0.18), rgba(216,190,148,0.06) 48%, transparent 74%)`,
                    }}
                  />

                  {item.is_favorite && (
                    <div className="absolute top-3 right-3 flex h-7 w-7 items-center justify-center rounded-full bg-[#040507]/75 backdrop-blur-md text-[#D8BE94]">
                      <Heart className="h-3.5 w-3.5 fill-current" />
                    </div>
                  )}

                  {isInProgressTV && tvInfo && (
                    <div className="absolute inset-x-0 bottom-0 h-[3px] bg-[#040507]/80">
                      <div
                        className="h-full bg-[#D8BE94]"
                        style={{ width: `${Math.max(8, tvInfo.pct)}%` }}
                      />
                    </div>
                  )}
                </div>
              </div>

              {/* Inverted Plinth Reflection */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute top-[calc(100%+6px)] inset-x-0 h-14 rounded-[14px] overflow-hidden opacity-[0.11] blur-[2px]"
                style={{
                  transform: "scaleY(-1)",
                  WebkitMaskImage:
                    "linear-gradient(to bottom, rgba(0,0,0,0.8), transparent 85%)",
                  maskImage:
                    "linear-gradient(to bottom, rgba(0,0,0,0.8), transparent 85%)",
                }}
              >
                <div
                  className="h-full w-full"
                  style={{ background: `linear-gradient(180deg, ${c1}, ${c0})` }}
                />
              </div>
            </div>
          );
        })}
      </div>

      <div
        aria-hidden="true"
        className="mx-auto max-w-5xl h-3 rounded-full -mt-5 opacity-70"
        style={{
          background:
            "radial-gradient(ellipse 70% 100% at 50% 0%, rgba(216,190,148,0.14) 0%, rgba(18,20,28,0.45) 55%, transparent 100%)",
        }}
      />
    </div>
  );
}

/* ──────────────────────────────────────────────────────────────────────────
 * VIEW MODE 2: "LIGHT TABLE" (PANNABLE DARKROOM SPATIAL CANVAS)
 * ────────────────────────────────────────────────────────────────────────── */
export function DarkroomLightTable({
  items,
  activeIndex,
  onSelectIndex,
  onInspect,
  onToggleFavorite,
  onMarkWatched,
}: {
  items: Movie[];
  activeIndex: number;
  onSelectIndex: (idx: number) => void;
  onInspect: (item: Movie) => void;
  onToggleFavorite: (item: Movie) => void;
  onMarkWatched: (item: Movie) => void;
}) {
  const [pan, setPan] = React.useState({ x: 0, y: 0 });
  const [lamp, setLamp] = React.useState({ x: 50, y: 45 });
  const dragRef = React.useRef({
    active: false,
    startX: 0,
    startY: 0,
    ox: 0,
    oy: 0,
    moved: false,
  });

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement)?.closest("button")) return;
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      ox: pan.x,
      oy: pan.y,
      moved: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    setLamp({
      x: Math.round(((e.clientX - r.left) / Math.max(1, r.width)) * 100),
      y: Math.round(((e.clientY - r.top) / Math.max(1, r.height)) * 100),
    });
    if (!dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    if (Math.abs(dx) > 5 || Math.abs(dy) > 5) dragRef.current.moved = true;
    setPan({
      x: Math.max(-360, Math.min(360, dragRef.current.ox + dx)),
      y: Math.max(-220, Math.min(220, dragRef.current.oy + dy)),
    });
  };

  const handlePointerUp = () => {
    dragRef.current.active = false;
  };

  return (
    <div
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerLeave={handlePointerUp}
      className="relative w-full h-[520px] sm:h-[560px] rounded-[28px] overflow-hidden bg-[#0A0B0F]/65 backdrop-blur-sm select-none cursor-grab active:cursor-grabbing"
      style={{ boxShadow: "0 28px 80px rgba(0,0,0,0.85)" }}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 transition-opacity duration-300"
        style={{
          background: `radial-gradient(circle 340px at ${lamp.x}% ${lamp.y}%, rgba(216,190,148,0.11) 0%, rgba(216,190,148,0.03) 45%, transparent 75%)`,
        }}
      />

      <div
        className="absolute inset-0 flex items-start justify-center pt-10 sm:pt-12 transition-transform duration-150 ease-out"
        style={{ transform: `translate3d(${pan.x}px, ${pan.y}px, 0)` }}
      >
        <div className="grid grid-cols-3 sm:grid-cols-5 gap-5 sm:gap-7 px-6 sm:px-10 pb-14">
          {items.slice(0, 15).map((item, idx) => {
            const key = getCompositeKey(item);
            const active = idx === activeIndex;
            const staggerY = idx % 2 === 1 ? 18 : 0;
            const rot = ((idx % 5) - 2) * 1.4;
            const watched = isWatchedStatus(item.status);

            return (
              <div
                key={key}
                onClick={() => {
                  if (dragRef.current.moved) return;
                  if (active) onInspect(item);
                  else onSelectIndex(idx);
                }}
                className="group relative w-[108px] sm:w-[132px] cursor-pointer transition-all duration-300 hover:-translate-y-2 hover:scale-[1.05]"
                style={{
                  transform: `translateY(${staggerY}px) rotate(${active ? 0 : rot}deg)`,
                  zIndex: active ? 20 : 10,
                }}
              >
                <div
                  className="relative rounded-[16px] overflow-hidden bg-[#12141C]"
                  style={{
                    boxShadow: active
                      ? "0 28px 64px -12px rgba(0,0,0,0.96), 0 0 40px -14px rgba(216,190,148,0.35)"
                      : "0 20px 44px -12px rgba(0,0,0,0.88)",
                  }}
                >
                  <PosterArt item={item} />
                  <div
                    className="absolute inset-x-0 bottom-0 p-2.5 flex items-center justify-between gap-1 opacity-0 group-hover:opacity-100 transition-opacity"
                    style={{
                      background: "linear-gradient(180deg, transparent, rgba(4,5,7,0.94))",
                    }}
                  >
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onMarkWatched(item);
                      }}
                      className="rounded-full bg-[#F4F0E8] px-2.5 py-1 font-sans text-[10px] font-semibold text-[#040507] cursor-pointer"
                    >
                      {watched ? "Watched" : "Watch"}
                    </button>
                    <button
                      type="button"
                      aria-label="Favorite"
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleFavorite(item);
                      }}
                      className={`flex h-6 w-6 items-center justify-center rounded-full bg-[#0A0B0F]/85 cursor-pointer ${
                        item.is_favorite ? "text-[#D8BE94]" : "text-[#F4F0E8]"
                      }`}
                    >
                      <Heart
                        className={`h-3 w-3 ${item.is_favorite ? "fill-current" : ""}`}
                      />
                    </button>
                  </div>
                </div>
                <div className="mt-2 px-0.5">
                  <div className="font-heading text-xs font-semibold text-[#F4F0E8] truncate">
                    {item.title}
                  </div>
                  <div className="font-mono text-[10px] text-[#8E8B82] tabular-nums">
                    {getItemYear(item)}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <button
        type="button"
        onClick={() => setPan({ x: 0, y: 0 })}
        className="absolute bottom-4 right-4 z-30 inline-flex items-center gap-1.5 rounded-full bg-[#12141C]/90 backdrop-blur-md px-3.5 py-2 font-mono text-[10.5px] text-[#D8BE94] hover:bg-[#1B1E29] transition-colors cursor-pointer"
      >
        <Compass className="h-3.5 w-3.5" />
        <span>Recenter Table</span>
      </button>
    </div>
  );
}

/* ──────────────────────────────────────────────────────────────────────────
 * VIEW MODE 3: "ANAMORPHIC" (WIDESCREEN 16:9 CINEMA GATES)
 * ────────────────────────────────────────────────────────────────────────── */
export function AnamorphicCinemaGates({
  items,
  activeIndex,
  progressMap,
  onSelectIndex,
  onInspect,
  onMarkWatched,
  onStepEpisode,
  onToggleFavorite,
}: {
  items: Movie[];
  activeIndex: number;
  progressMap: Record<string, number>;
  onSelectIndex: (idx: number) => void;
  onInspect: (item: Movie) => void;
  onMarkWatched: (item: Movie) => void;
  onStepEpisode: (item: Movie, delta: number) => void;
  onToggleFavorite: (item: Movie) => void;
}) {
  return (
    <div className="w-full space-y-2.5 py-2">
      {items.map((item, idx) => {
        const key = getCompositeKey(item);
        const expanded = idx === activeIndex;
        const isTV = isTvSeries(item);
        const isWatched = isWatchedStatus(item.status);
        const isInProgressTV = isTV && !isWatched;
        const tvInfo = isTV ? getTvTotals(item, progressMap) : null;
        const ext = getVerifiedExternalRatings(item);

        return (
          <div
            key={key}
            onMouseEnter={() => {
              if (!expanded) onSelectIndex(idx);
            }}
            onClick={() => {
              if (!expanded) onSelectIndex(idx);
            }}
            className="relative w-full rounded-[22px] overflow-hidden bg-[#0A0B0F]/72 backdrop-blur-sm cursor-pointer"
            style={{
              height: expanded ? "268px" : "74px",
              transition: "height 520ms cubic-bezier(0.22, 1, 0.36, 1)",
              boxShadow: expanded
                ? "0 28px 70px -16px rgba(0,0,0,0.92)"
                : "0 10px 28px -14px rgba(0,0,0,0.65)",
            }}
          >
            <div className="absolute inset-0">
              <PosterArt item={item} aspect="backdrop" className="h-full w-full !aspect-auto" />
              <div
                className="absolute inset-0 transition-opacity duration-500"
                style={{
                  background: expanded
                    ? "linear-gradient(90deg, rgba(4,5,7,0.94) 0%, rgba(4,5,7,0.68) 48%, rgba(4,5,7,0.28) 100%)"
                    : "rgba(10,11,15,0.88)",
                }}
              />
            </div>

            {/* Compact Resting Strip */}
            <div
              className="absolute inset-x-0 top-0 h-[74px] px-5 sm:px-6 flex items-center justify-between gap-4 transition-opacity duration-200"
              style={{
                opacity: expanded ? 0 : 1,
                pointerEvents: expanded ? "none" : "auto",
              }}
            >
              <div className="flex items-center gap-4 sm:gap-5 min-w-0">
                <span className="font-mono text-xs text-[#D8BE94] w-6 shrink-0 tabular-nums">
                  {String(idx + 1).padStart(2, "0")}
                </span>
                <span className="font-heading text-base font-semibold text-[#F4F0E8] truncate">
                  {item.title}
                </span>
                <span className="hidden sm:inline font-sans text-sm text-[#8E8B82] truncate">
                  {getItemCredit(item)}
                </span>
              </div>
              <div className="flex items-center gap-4 shrink-0 font-mono text-xs text-[#8E8B82] tabular-nums">
                <span>{getItemYear(item)}</span>
                <span className="text-[#D8BE94]">
                  {typeof item.rating === "number" && item.rating > 0
                    ? `${item.rating}/10`
                    : isInProgressTV && tvInfo
                      ? `${tvInfo.watched}/${tvInfo.total} EPS`
                      : isTV
                        ? "TV"
                        : "FILM"}
                </span>
              </div>
            </div>

            {/* Expanded Widescreen Gate Content */}
            <div
              className="relative z-10 h-full px-5 sm:px-8 py-6 flex flex-col justify-between transition-opacity duration-300"
              style={{
                opacity: expanded ? 1 : 0,
                pointerEvents: expanded ? "auto" : "none",
              }}
            >
              <div className="flex items-center justify-between gap-3">
                <span className="font-mono text-[10.5px] uppercase tracking-[0.16em] text-[#D8BE94] tabular-nums truncate">
                  GATE {String(idx + 1).padStart(2, "0")} · {getItemYear(item)} ·{" "}
                  {getItemLanguage(item)}
                  {ext.imdb ? ` · IMDB ${ext.imdb.formatted}` : ""}
                </span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onInspect(item);
                  }}
                  className="rounded-full bg-[#12141C]/85 px-3.5 py-1.5 font-sans text-xs font-medium text-[#F4F0E8] hover:bg-[#1B1E29] cursor-pointer shrink-0"
                >
                  Open Details
                </button>
              </div>

              <div className="max-w-2xl space-y-2">
                <div className="flex flex-wrap items-baseline gap-3">
                  <h3 className="font-heading text-2xl sm:text-3xl font-bold text-[#F4F0E8]">
                    {item.title}
                  </h3>
                  <span className="font-sans text-sm text-[#D8BE94]">
                    {isTV ? `Created by ${getItemCredit(item)}` : `Directed by ${getItemCredit(item)}`}
                  </span>
                </div>
                {item.overview && (
                  <p className="font-sans text-xs sm:text-sm text-[#D0CBC0] line-clamp-2 leading-relaxed">
                    {item.overview}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onMarkWatched(item);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#F4F0E8] px-4 py-2 font-sans text-xs font-semibold text-[#040507] cursor-pointer"
                >
                  <Check className="h-3.5 w-3.5" />
                  <span>
                    {isWatched
                      ? `Watched${typeof item.rating === "number" && item.rating > 0 ? ` · ${item.rating}/10` : ""}`
                      : "Mark Watched"}
                  </span>
                </button>
                {isInProgressTV && tvInfo && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onStepEpisode(item, 1);
                    }}
                    className="rounded-full bg-[#1B1E29] px-3.5 py-2 font-mono text-xs text-[#D8BE94] hover:bg-[#D8BE94] hover:text-[#040507] transition-colors cursor-pointer tabular-nums"
                  >
                    +1 Ep ({tvInfo.watched}/{tvInfo.total})
                  </button>
                )}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleFavorite(item);
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 font-sans text-xs font-medium cursor-pointer ${
                    item.is_favorite
                      ? "bg-[#1B1E29] text-[#D8BE94]"
                      : "bg-[#12141C]/85 text-[#F4F0E8]"
                  }`}
                >
                  <Heart
                    className={`h-3.5 w-3.5 ${item.is_favorite ? "fill-current" : ""}`}
                  />
                  <span>{item.is_favorite ? "Favorited" : "Favorite"}</span>
                </button>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
