"use client";

import * as React from "react";
import { ArrowUp, Heart, Info, Play } from "lucide-react";
import { getVerifiedExternalRatings } from "@/lib/external-ratings";
import { getCompositeKey, isTvSeries } from "@/lib/media-identity";
import { isWatchedStatus } from "@/lib/status-utils";
import { cn, formatYear } from "@/lib/utils";
import type { Movie } from "@/types";

function getImgUrl(
  m: Movie,
  kind: "poster" | "backdrop" = "backdrop",
  size = "w1280"
): string | null {
  const p =
    kind === "backdrop"
      ? m.backdrop_path || m.poster_path
      : m.poster_path || m.backdrop_path;
  if (!p) return null;
  if (p.startsWith("http") || p.startsWith("data:")) return p;
  return `https://image.tmdb.org/t/p/${size}${p.startsWith("/") ? p : `/${p}`}`;
}

function fmtShortDate(iso?: string | null): string {
  if (!iso) return "Recent";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "Recent";
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
  }).format(d);
}

function fmtFullStamp(iso?: string | null): string {
  if (!iso) return "Recently added";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "Recently added";
  const datePart = new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
  }).format(d);
  const timePart = new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
  }).format(d);
  return `${datePart} · ${timePart}`;
}

export interface WatchedKineticBladesProps {
  movies: Movie[];
  onProjectToHero: (movie: Movie) => void;
  onOpenLightbox: (movie: Movie) => void;
  onToggleFavorite: (movie: Movie) => void;
  onOpenDetail: (movie: Movie) => void;
}

/**
 * BAND 02 — FULL-WIDTH ZERO-GAP 2D KINETIC EXPANDING BLADES ("Your Watched Reel")
 * Matches the Private Screening HTML Band 02 exactly with Discover/Library fonts
 * (Sora headings + Inter body + monospace tabular numbers).
 */
export function WatchedKineticBlades({
  movies,
  onProjectToHero,
  onOpenLightbox,
  onToggleFavorite,
  onOpenDetail,
}: WatchedKineticBladesProps) {
  const hasWatched = React.useMemo(
    () => (movies || []).some((m) => isWatchedStatus(m.status)),
    [movies]
  );
  const [recentFilter, setRecentFilter] = React.useState<"watched" | "all">(
    hasWatched ? "watched" : "all"
  );
  const [openBladeKey, setOpenBladeKey] = React.useState<string>("");

  const filterBarRef = React.useRef<HTMLDivElement | null>(null);
  const filterPillRef = React.useRef<HTMLSpanElement | null>(null);

  const items = React.useMemo(() => {
    let list = [...(movies || [])];
    if (recentFilter === "watched") {
      list = list.filter((m) => isWatchedStatus(m.status));
    }
    return list
      .sort((a, b) => {
        const tA = new Date(
          a.watched_date || a.updated_date || a.created_date || 0
        ).getTime();
        const tB = new Date(
          b.watched_date || b.updated_date || b.created_date || 0
        ).getTime();
        return tB - tA;
      })
      .slice(0, 7);
  }, [movies, recentFilter]);

  React.useEffect(() => {
    if (items.length > 0 && !items.some((i) => getCompositeKey(i) === openBladeKey)) {
      setOpenBladeKey(getCompositeKey(items[0]));
    }
  }, [items, openBladeKey]);

  // Smooth animated sliding pill indicator
  const syncPill = React.useCallback(() => {
    const bar = filterBarRef.current;
    const pill = filterPillRef.current;
    if (!bar || !pill) return;
    const activeBtn = bar.querySelector<HTMLButtonElement>(
      `[data-filter="${recentFilter}"]`
    );
    if (!activeBtn) return;
    pill.style.width = `${activeBtn.offsetWidth}px`;
    pill.style.transform = `translateX(${activeBtn.offsetLeft - 4}px)`;
  }, [recentFilter]);

  React.useEffect(() => {
    const raf = window.requestAnimationFrame(syncPill);
    window.addEventListener("resize", syncPill);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener("resize", syncPill);
    };
  }, [syncPill]);

  if (!movies || movies.length === 0) return null;

  return (
    <section
      id="band-recently-added"
      aria-label="Recently Watched Reel"
      className="relative mx-auto max-w-[1440px] px-4 sm:px-8 lg:px-12 pt-24 sm:pt-32"
    >
      <div className="flex flex-wrap items-end justify-between gap-4 mb-9">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.24em] text-[#6E6A63]">
            <span className="text-[#D8BE94]">02</span> &middot; RECENTLY WATCHED
          </p>
          <h2 className="font-heading text-3xl sm:text-5xl font-bold tracking-tight text-[#F4F0E8] leading-[1.06] mt-1.5">
            Your Watched Reel
          </h2>
          <p className="mt-2 font-sans text-xs sm:text-sm text-[#A8A39A]">
            Your completed screenings &amp; personal scores
          </p>
        </div>

        {/* 2-Option Sliding-Pill Filter Bar (Watched / All) */}
        <div
          ref={filterBarRef}
          className="relative inline-flex items-center rounded-full p-1"
          style={{ background: "#151822" }}
        >
          <span
            ref={filterPillRef}
            aria-hidden="true"
            className="ps-filter-pill pointer-events-none absolute top-1 bottom-1 left-1 rounded-full"
            style={{ background: "#24293A" }}
          />
          {(["watched", "all"] as const).map((f) => {
            const on = recentFilter === f;
            return (
              <button
                key={f}
                type="button"
                data-filter={f}
                onClick={() => setRecentFilter(f)}
                className="relative z-10 rounded-full px-4 py-1.5 font-mono text-[9.5px] uppercase tracking-[0.12em] cursor-pointer transition-colors"
                style={{ color: on ? "#F4F0E8" : "#6E6A63" }}
              >
                {f === "watched" ? "Watched" : "All"}
              </button>
            );
          })}
        </div>
      </div>

      {items.length === 0 ? (
        <div
          className="rounded-[18px] py-16 text-center font-sans text-xs text-[#6E6A63]"
          style={{ background: "#0E1016" }}
        >
          No completed screenings yet. Switch to All to browse your saved titles.
        </div>
      ) : (
        <>
          {/* DESKTOP (>= 900px): FULL-WIDTH EDGE-TO-EDGE ZERO-GAP KINETIC BLADES */}
          <div className="hidden min-[900px]:flex ps-blade-row">
            {items.map((item, idx) => {
              const k = getCompositeKey(item);
              const isOpen = k === openBladeKey;
              const isW = isWatchedStatus(item.status);
              const isFav = Boolean(item.is_favorite);
              const dotColor = isW ? "#D8BE94" : "#34D399";
              const bSrc = getImgUrl(item, "backdrop", "w1280");
              const ext = getVerifiedExternalRatings(item);
              const year = formatYear(item.release_date || item.first_air_date) || "—";
              const stampDate = isW
                ? item.watched_date || item.updated_date || item.created_date
                : item.created_date || item.updated_date;
              const scoreText =
                typeof item.rating === "number" && item.rating > 0
                  ? `${item.rating}/10`
                  : "—/10";

              return (
                <article
                  key={k}
                  onMouseEnter={() => {
                    if (openBladeKey !== k) setOpenBladeKey(k);
                  }}
                  onClick={(e) => {
                    if ((e.target as HTMLElement)?.closest("button")) return;
                    setOpenBladeKey(k);
                  }}
                  className={cn("ps-blade-item", isOpen && "is-open")}
                >
                  {bSrc && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={bSrc}
                      alt={item.title}
                      loading="lazy"
                      className="ps-blade-img"
                    />
                  )}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0"
                    style={{
                      background:
                        "linear-gradient(180deg, rgba(6,7,9,0.52) 0%, rgba(6,7,9,0.14) 40%, rgba(6,7,9,0.92) 100%)",
                    }}
                  />

                  {/* COLLAPSED BLADE */}
                  <div className="ps-blade-collapsed">
                    <div className="flex flex-col items-center gap-2">
                      <span className="font-mono text-[10px] text-[#A8A39A] tabular-nums">
                        {String(idx + 1).padStart(2, "0")}
                      </span>
                      <span
                        className="h-1.5 w-1.5 rounded-full"
                        style={{ background: dotColor }}
                      />
                    </div>
                    <div className="flex flex-col items-center gap-3">
                      <span className="ps-blade-vertical-title font-heading text-[16px] font-semibold text-[#F4F0E8]/90 tracking-tight">
                        {item.title}
                      </span>
                      <span
                        className="font-mono text-[9.5px] tabular-nums"
                        style={{ color: isW ? "#D8BE94" : "#A8A39A" }}
                      >
                        {isW ? scoreText : fmtShortDate(stampDate)}
                      </span>
                    </div>
                  </div>

                  {/* EXPANDED BLADE */}
                  <div className="ps-blade-expanded">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="inline-flex items-center gap-2 rounded-full px-3 py-1 font-mono text-[9.5px] uppercase tracking-[0.12em] tabular-nums"
                        style={{
                          background: "rgba(6,7,9,0.78)",
                          backdropFilter: "blur(8px)",
                          color: dotColor,
                        }}
                      >
                        <span
                          className="h-1.5 w-1.5 rounded-full"
                          style={{ background: dotColor }}
                        />
                        <span>{isW ? `Watched · ${scoreText}` : "Watchlist"}</span>
                      </span>

                      <span
                        className="font-mono text-[10px] text-[#D5D0C6]/85 rounded-full px-3 py-1 tabular-nums"
                        style={{
                          background: "rgba(6,7,9,0.68)",
                          backdropFilter: "blur(8px)",
                        }}
                      >
                        {isW
                          ? `Watched ${fmtShortDate(stampDate)}`
                          : `Added ${fmtFullStamp(stampDate)}`}
                      </span>
                    </div>

                    <div className="max-w-lg">
                      <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#D8BE94] tabular-nums">
                        {[
                          item.director,
                          year,
                          ext.imdb ? `IMDB ${ext.imdb.formatted}` : null,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                      <h3 className="font-heading text-3xl font-bold tracking-tight text-[#F4F0E8] leading-[1.06] mt-1.5">
                        {item.title}
                      </h3>
                      {item.overview && (
                        <p className="mt-2.5 font-sans text-[13px] text-[#D5D0C6] leading-relaxed line-clamp-2">
                          {item.overview}
                        </p>
                      )}

                      {/* Icon-Only Blade Actions */}
                      <div className="mt-5 flex items-center gap-2.5">
                        <button
                          type="button"
                          onClick={() => onProjectToHero(item)}
                          aria-label={`Project ${item.title} in Hero`}
                          data-tip="Project"
                          className="ps-icon-btn h-10 w-10 text-[#060709] hover:bg-white"
                          style={{ background: "#F4F0E8" }}
                        >
                          <ArrowUp className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenLightbox(item)}
                          aria-label={`Play trailer for ${item.title}`}
                          data-tip="Trailer"
                          className="ps-icon-btn h-10 w-10 text-[#F4F0E8] hover:bg-[#1C202E]"
                          style={{
                            background: "rgba(14,16,22,0.82)",
                            backdropFilter: "blur(8px)",
                          }}
                        >
                          <Play className="w-4 h-4 fill-current translate-x-[1px]" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onToggleFavorite(item)}
                          aria-label={`Favorite ${item.title}`}
                          data-tip={isFav ? "Favorited" : "Favorite"}
                          className="ps-icon-btn h-10 w-10"
                          style={{
                            background: isFav
                              ? "rgba(244,63,94,0.18)"
                              : "rgba(14,16,22,0.82)",
                            color: isFav ? "#F43F5E" : "#F4F0E8",
                            backdropFilter: "blur(8px)",
                          }}
                        >
                          <Heart className={cn("w-4 h-4", isFav && "fill-current")} />
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenDetail(item)}
                          aria-label={`Details for ${item.title}`}
                          data-tip="Details"
                          className="ps-icon-btn h-10 w-10 text-[#F4F0E8] hover:bg-[#1C202E]"
                          style={{
                            background: "rgba(14,16,22,0.82)",
                            backdropFilter: "blur(8px)",
                          }}
                        >
                          <Info className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {/* MOBILE (< 900px): SLEEK KINETIC VERTICAL ACCORDION STACK */}
          <div className="min-[900px]:hidden space-y-2.5">
            {items.map((item) => {
              const k = getCompositeKey(item);
              const isOpen = k === openBladeKey;
              const isW = isWatchedStatus(item.status);
              const isFav = Boolean(item.is_favorite);
              const dotColor = isW ? "#D8BE94" : "#34D399";
              const pSrc = getImgUrl(item, "poster", "w342");
              const bSrc = getImgUrl(item, "backdrop", "w780");
              const stampDate = isW
                ? item.watched_date || item.updated_date || item.created_date
                : item.created_date || item.updated_date;
              const scoreText =
                typeof item.rating === "number" && item.rating > 0
                  ? `${item.rating}/10`
                  : "—/10";

              return (
                <article
                  key={k}
                  className={cn(
                    "ps-mob-acc-item rounded-[16px] overflow-hidden",
                    isOpen && "is-open"
                  )}
                  style={{
                    background: "#0E1016",
                    boxShadow: "0 12px 30px -10px rgba(0,0,0,0.72)",
                  }}
                >
                  <button
                    type="button"
                    onClick={() => setOpenBladeKey(k)}
                    className="w-full flex items-center gap-3.5 p-3.5 text-left cursor-pointer"
                  >
                    <div className="w-10 aspect-[2/3] shrink-0 overflow-hidden rounded-[7px] bg-[#151822]">
                      {pSrc && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={pSrc}
                          alt={item.title}
                          className="h-full w-full object-cover"
                        />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-heading text-sm font-semibold text-[#F4F0E8] truncate">
                        {item.title}
                      </p>
                      <p className="font-mono text-[10px] text-[#A8A39A] mt-0.5 flex items-center gap-2 tabular-nums">
                        <span
                          className="h-1.5 w-1.5 rounded-full inline-block"
                          style={{ background: dotColor }}
                        />
                        <span>{isW ? `Watched · ${scoreText}` : "Watchlist"}</span>
                        <span>&middot;</span>
                        <span>{fmtShortDate(stampDate)}</span>
                        {isTvSeries(item) && (
                          <>
                            <span>&middot;</span>
                            <span>TV</span>
                          </>
                        )}
                      </p>
                    </div>
                  </button>

                  <div className="ps-mob-acc-body">
                    <div className="overflow-hidden">
                      <div className="px-3.5 pb-4 space-y-3">
                        {bSrc && (
                          <div className="relative aspect-[16/9] w-full overflow-hidden rounded-[12px] bg-[#151822]">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={bSrc}
                              alt={item.title}
                              className="h-full w-full object-cover"
                            />
                            <div
                              aria-hidden="true"
                              className="pointer-events-none absolute inset-0"
                              style={{
                                background:
                                  "linear-gradient(to top, #0E1016, transparent 55%)",
                              }}
                            />
                          </div>
                        )}
                        {item.overview && (
                          <p className="font-sans text-xs text-[#D5D0C6] leading-relaxed line-clamp-2">
                            {item.overview}
                          </p>
                        )}
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onProjectToHero(item)}
                            aria-label={`Project ${item.title} in Hero`}
                            className="ps-icon-btn h-10 w-10 text-[#060709]"
                            style={{ background: "#F4F0E8" }}
                          >
                            <ArrowUp className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenLightbox(item)}
                            aria-label={`Play trailer for ${item.title}`}
                            className="ps-icon-btn h-10 w-10 text-[#F4F0E8]"
                            style={{ background: "#151822" }}
                          >
                            <Play className="w-4 h-4 fill-current translate-x-[1px]" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenDetail(item)}
                            aria-label={`Details for ${item.title}`}
                            className="ps-icon-btn h-10 w-10 text-[#F4F0E8]"
                            style={{ background: "#151822" }}
                          >
                            <Info className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onToggleFavorite(item)}
                            aria-label={`Favorite ${item.title}`}
                            className="ps-icon-btn h-10 w-10"
                            style={{
                              background: isFav ? "rgba(244,63,94,0.18)" : "#151822",
                              color: isFav ? "#F43F5E" : "#F4F0E8",
                            }}
                          >
                            <Heart className={cn("w-4 h-4", isFav && "fill-current")} />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </>
      )}
    </section>
  );
}
