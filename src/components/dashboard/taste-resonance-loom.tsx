"use client";

import * as React from "react";
import { Plus } from "lucide-react";
import { getVerifiedExternalRatings } from "@/lib/external-ratings";
import { useExternalRatingsMap } from "@/lib/use-external-ratings";
import { getCompositeKey, isTvSeries } from "@/lib/media-identity";
import { getMovieLanguageLabel } from "@/lib/library-metadata";
import { cn, formatYear } from "@/lib/utils";
import type { TasteLoomData } from "@/lib/updated-rewatch-service";
import type { Movie } from "@/types";

function getPoster(m: Movie, w = 342): string | null {
  const p = m.poster_path || m.backdrop_path;
  if (!p) return null;
  if (p.startsWith("http") || p.startsWith("data:")) return p;
  return `https://image.tmdb.org/t/p/w${w}${p.startsWith("/") ? p : `/${p}`}`;
}

export interface TasteResonanceLoomProps {
  loom: TasteLoomData | null;
  isLoading: boolean;
  onSaveToWatchlist: (movie: Movie) => void;
  onOpenDetail: (movie: Movie) => void;
}

/**
 * BAND 03 — STANDALONE "BECAUSE YOU WATCHED" (3-COLUMN DNA LOOM)
 * Matches the Private Screening HTML Band 03 obsidian-champagne-emerald styling
 * while strictly using Discover/Library fonts (Sora headings + Inter body + mono tabular)
 * and verified IMDb / Letterboxd ratings (zero TMDB vote_average).
 */
export function TasteResonanceLoom({
  loom,
  isLoading,
  onSaveToWatchlist,
  onOpenDetail,
}: TasteResonanceLoomProps) {
  const [hoverFocus, setHoverFocus] = React.useState<{
    type: "seed" | "gene" | "rec";
    id: string;
  } | null>(null);
  const [lockedFocus, setLockedFocus] = React.useState<{
    type: "seed" | "gene" | "rec";
    id: string;
  } | null>(null);
  const stageRef = React.useRef<HTMLDivElement | null>(null);
  const svgRef = React.useRef<SVGSVGElement | null>(null);

  const recItems = React.useMemo(
    () => (loom ? loom.recs.map((r) => r.item) : []),
    [loom]
  );
  const { enrichMovie } = useExternalRatingsMap(recItems);

  const focus = lockedFocus || hoverFocus;

  const litSets = React.useMemo(() => {
    const litSeeds = new Set<string>();
    const litGenes = new Set<string>();
    const litRecs = new Set<string>();
    if (!loom || !focus) return { litSeeds, litGenes, litRecs };

    if (focus.type === "seed") {
      litSeeds.add(focus.id);
      for (const g of loom.genes) {
        if (g.seedKeys.includes(focus.id)) {
          litGenes.add(g.id);
          g.recKeys.forEach((rk) => litRecs.add(rk));
        }
      }
    } else if (focus.type === "gene") {
      litGenes.add(focus.id);
      const g = loom.genes.find((x) => x.id === focus.id);
      if (g) {
        g.seedKeys.forEach((sk) => litSeeds.add(sk));
        g.recKeys.forEach((rk) => litRecs.add(rk));
      }
    } else if (focus.type === "rec") {
      litRecs.add(focus.id);
      const r = loom.recs.find((x) => x.key === focus.id);
      if (r) {
        r.geneIds.forEach((gid) => litGenes.add(gid));
        r.seedKeys.forEach((sk) => litSeeds.add(sk));
      }
    }
    return { litSeeds, litGenes, litRecs };
  }, [loom, focus]);

  const drawThreads = React.useCallback(() => {
    const svg = svgRef.current;
    const stage = stageRef.current;
    if (!svg || !stage || !loom || window.innerWidth < 960) {
      if (svg) svg.innerHTML = "";
      return;
    }
    const sr = stage.getBoundingClientRect();
    if (!sr.width || !sr.height) return;

    const { litSeeds, litGenes, litRecs } = litSets;
    let html =
      '<defs><filter id="ps-photon-glow"><feGaussianBlur stdDeviation="2.5" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>';

    loom.genes.forEach((g, gi) => {
      const gDot = stage.querySelector(
        `[data-loom-type="gene"][data-loom-id="${g.id}"] .dot-l`
      );
      if (!gDot) return;
      const gr = gDot.getBoundingClientRect();
      const x2 = gr.left + gr.width / 2 - sr.left;
      const y2 = gr.top + gr.height / 2 - sr.top;

      g.seedKeys.forEach((sk, si) => {
        const sDot = stage.querySelector(
          `[data-loom-type="seed"][data-loom-id="${sk}"] .dot-r`
        );
        if (!sDot) return;
        const rec = sDot.getBoundingClientRect();
        const x1 = rec.left + rec.width / 2 - sr.left;
        const y1 = rec.top + rec.height / 2 - sr.top;
        const cx = x1 + (x2 - x1) * 0.5;
        const d = `M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${cx.toFixed(1)} ${y1.toFixed(1)}, ${cx.toFixed(1)} ${y2.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`;
        const isLit = Boolean(focus && litSeeds.has(sk) && litGenes.has(g.id));
        const isDim = Boolean(focus && !isLit);
        const pid = `ps-sg-${gi}-${si}`;
        html += `<path id="${pid}" d="${d}" fill="none" stroke="${isLit ? "#D8BE94" : "#F4F0E8"}" stroke-opacity="${isLit ? 0.94 : isDim ? 0.05 : 0.2}" stroke-width="${isLit ? 2 : 1}"/>`;
        if (!isDim && (isLit || si === 0)) {
          html += `<circle r="${isLit ? 2.8 : 2}" fill="#D8BE94" filter="url(#ps-photon-glow)"><animateMotion dur="${isLit ? "1.7s" : "3.2s"}" repeatCount="indefinite"><mpath href="#${pid}"/></animateMotion></circle>`;
        }
      });
    });

    loom.recs.forEach((r, ri) => {
      const rDot = stage.querySelector(
        `[data-loom-type="rec"][data-loom-id="${r.key}"] .dot-l`
      );
      if (!rDot) return;
      const rr = rDot.getBoundingClientRect();
      const x2 = rr.left + rr.width / 2 - sr.left;
      const y2 = rr.top + rr.height / 2 - sr.top;

      r.geneIds.forEach((gid, gi) => {
        const gDot = stage.querySelector(
          `[data-loom-type="gene"][data-loom-id="${gid}"] .dot-r`
        );
        if (!gDot) return;
        const gr = gDot.getBoundingClientRect();
        const x1 = gr.left + gr.width / 2 - sr.left;
        const y1 = gr.top + gr.height / 2 - sr.top;
        const cx = x1 + (x2 - x1) * 0.5;
        const d = `M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${cx.toFixed(1)} ${y1.toFixed(1)}, ${cx.toFixed(1)} ${y2.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`;
        const isLit = Boolean(focus && litGenes.has(gid) && litRecs.has(r.key));
        const isDim = Boolean(focus && !isLit);
        const pid = `ps-gr-${ri}-${gi}`;
        html += `<path id="${pid}" d="${d}" fill="none" stroke="#34D399" stroke-opacity="${isLit ? 0.96 : isDim ? 0.05 : 0.3}" stroke-width="${isLit ? 2.2 : 1.2}"/>`;
        if (!isDim && (isLit || gi === 0)) {
          html += `<circle r="${isLit ? 3 : 2.1}" fill="#34D399" filter="url(#ps-photon-glow)"><animateMotion dur="${isLit ? "1.6s" : "2.8s"}" repeatCount="indefinite"><mpath href="#${pid}"/></animateMotion></circle>`;
        }
      });
    });

    svg.innerHTML = html;
  }, [loom, focus, litSets]);

  React.useEffect(() => {
    const raf = window.requestAnimationFrame(drawThreads);
    window.addEventListener("resize", drawThreads);
    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined" && stageRef.current) {
      ro = new ResizeObserver(() => window.requestAnimationFrame(drawThreads));
      ro.observe(stageRef.current);
    }
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener("resize", drawThreads);
      ro?.disconnect();
    };
  }, [drawThreads]);

  if (!isLoading && (!loom || loom.recs.length === 0)) return null;

  const isDimmed = (type: "seed" | "gene" | "rec", id: string) => {
    if (!focus) return false;
    if (type === "seed") return !litSets.litSeeds.has(id);
    if (type === "gene") return !litSets.litGenes.has(id);
    return !litSets.litRecs.has(id);
  };

  const toggleLock = (type: "seed" | "gene" | "rec", id: string) => {
    setLockedFocus((prev) =>
      prev && prev.type === type && prev.id === id ? null : { type, id }
    );
  };

  const sTxt = loom
    ? loom.seeds
        .filter((s) => !focus || litSets.litSeeds.has(getCompositeKey(s)))
        .slice(0, 2)
        .map((s) =>
          typeof s.rating === "number" && s.rating > 0
            ? `${s.title} (${s.rating}/10)`
            : s.title
        )
        .join(" + ")
    : "";
  const gTxt = loom
    ? loom.genes
        .filter((g) => !focus || litSets.litGenes.has(g.id))
        .slice(0, 2)
        .map((g) => g.label)
        .join(" · ")
    : "";
  const rTxt = loom
    ? loom.recs
        .filter((r) => !focus || litSets.litRecs.has(r.key))
        .slice(0, 1)
        .map((r) => {
          const ext = getVerifiedExternalRatings(enrichMovie(r.item));
          return ext.imdb ? `${r.item.title} (${ext.imdb.formatted})` : r.item.title;
        })
        .join("")
    : "";

  return (
    <section
      id="band-dna-loom"
      aria-label="Because You Watched Recommendations"
      className="relative mx-auto max-w-[1440px] px-4 sm:px-8 lg:px-12 pt-28 sm:pt-36 pb-16"
    >
      <div className="flex flex-wrap items-end justify-between gap-4 mb-10">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.24em] text-[#6E6A63]">
            <span className="text-[#34D399]">03</span> &middot; BECAUSE YOU WATCHED
          </p>
          <h2 className="font-heading text-3xl sm:text-5xl font-bold tracking-tight text-[#F4F0E8] leading-[1.06] mt-1.5">
            The Taste Resonance Loom
          </h2>
          <p className="mt-2 font-sans text-xs sm:text-sm text-[#A8A39A]">
            Interactive DNA Resonance Tree &mdash; strictly unowned recommendations
          </p>
        </div>

        {lockedFocus && (
          <button
            type="button"
            onClick={() => setLockedFocus(null)}
            className="rounded-full px-4 py-1.5 font-mono text-[9px] uppercase tracking-[0.12em] text-[#F4F0E8] hover:bg-[#24293A] cursor-pointer transition-colors"
            style={{ background: "#1C202E" }}
          >
            Clear Lock
          </button>
        )}
      </div>

      {isLoading && !loom ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 animate-pulse">
          <div className="h-64 rounded-[18px]" style={{ background: "#0E1016" }} />
          <div className="h-64 rounded-[18px]" style={{ background: "#0E1016" }} />
          <div className="h-64 rounded-[18px]" style={{ background: "#0E1016" }} />
        </div>
      ) : loom ? (
        <>
          <div ref={stageRef} className="relative">
            <svg
              ref={svgRef}
              className="hidden lg:block pointer-events-none absolute inset-0 h-full w-full overflow-visible"
              style={{ zIndex: 1 }}
              aria-hidden="true"
            />

            <div className="ps-loom-grid relative" style={{ zIndex: 2 }}>
              {/* LEFT COLUMN: SEED SIGNALS */}
              <div className="space-y-3">
                <p className="font-mono text-[9px] uppercase tracking-[0.2em] mb-3 text-[#D8BE94]">
                  Seed Signals (Recently Watched)
                </p>
                {loom.seeds.map((s) => {
                  const k = getCompositeKey(s);
                  return (
                    <article
                      key={k}
                      data-loom-type="seed"
                      data-loom-id={k}
                      onMouseEnter={() =>
                        !lockedFocus && setHoverFocus({ type: "seed", id: k })
                      }
                      onMouseLeave={() => !lockedFocus && setHoverFocus(null)}
                      onClick={() => toggleLock("seed", k)}
                      className={cn(
                        "ps-loom-node relative flex items-center gap-3 rounded-[14px] p-3 cursor-pointer",
                        isDimmed("seed", k) && "ps-loom-dim"
                      )}
                      style={{
                        background: "#0E1016",
                        boxShadow: "0 12px 30px -10px rgba(0,0,0,0.72)",
                      }}
                    >
                      <div className="w-10 h-[58px] shrink-0 overflow-hidden rounded-[7px] bg-[#151822]">
                        {getPoster(s, 154) && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={getPoster(s, 154) || ""}
                            alt={s.title}
                            className="h-full w-full object-cover"
                          />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="font-heading text-[13px] font-semibold text-[#F4F0E8] truncate">
                          {s.title}
                        </p>
                        <p className="font-mono text-[9px] mt-1 flex items-center gap-2 tabular-nums">
                          {typeof s.rating === "number" && s.rating > 0 && (
                            <span className="text-[#D8BE94]">{s.rating}/10</span>
                          )}
                          <span className="text-[#6E6A63]">
                            {isTvSeries(s) ? "TV" : "Film"}
                          </span>
                        </p>
                      </div>
                      <span
                        className="dot-r hidden lg:block absolute -right-1.5 top-1/2 -translate-y-1/2 h-2.5 w-2.5 rounded-full"
                        style={{
                          background: "#D8BE94",
                          boxShadow: "0 0 10px rgba(216,190,148,0.65)",
                        }}
                      />
                    </article>
                  );
                })}
              </div>

              {/* CENTER COLUMN: RESONANCE GENES */}
              <div className="space-y-2.5">
                <p className="font-mono text-[9px] uppercase tracking-[0.2em] mb-3 text-[#34D399]">
                  Resonance Genes
                </p>
                <div className="flex flex-wrap lg:flex-col gap-2.5">
                  {loom.genes.map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      data-loom-type="gene"
                      data-loom-id={g.id}
                      onMouseEnter={() =>
                        !lockedFocus && setHoverFocus({ type: "gene", id: g.id })
                      }
                      onMouseLeave={() => !lockedFocus && setHoverFocus(null)}
                      onClick={() => toggleLock("gene", g.id)}
                      className={cn(
                        "ps-loom-node relative rounded-full px-4 py-2.5 flex items-center justify-between gap-3 font-mono text-[10px] text-[#F4F0E8] cursor-pointer tabular-nums",
                        isDimmed("gene", g.id) && "ps-loom-dim"
                      )}
                      style={{
                        background: "#151822",
                        boxShadow: "0 12px 30px -10px rgba(0,0,0,0.72)",
                      }}
                    >
                      <span
                        className="dot-l hidden lg:block absolute -left-1.5 top-1/2 -translate-y-1/2 h-2 w-2 rounded-full"
                        style={{ background: "#34D399" }}
                      />
                      <span className="inline-flex items-center gap-2 truncate">
                        <span
                          className="h-1.5 w-1.5 rounded-full shrink-0"
                          style={{ background: "#34D399" }}
                        />
                        <span className="truncate">{g.label}</span>
                      </span>
                      <span style={{ color: "#34D399" }}>{g.pct}%</span>
                      <span
                        className="dot-r hidden lg:block absolute -right-1.5 top-1/2 -translate-y-1/2 h-2 w-2 rounded-full"
                        style={{ background: "#34D399" }}
                      />
                    </button>
                  ))}
                </div>
              </div>

              {/* RIGHT COLUMN: EXACTLY 3 UNOWNED PICKS */}
              <div className="space-y-4">
                <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-[#F4F0E8] mb-3">
                  3 Unowned Picks
                </p>
                {loom.recs.map((rec) => {
                  const enriched = enrichMovie(rec.item);
                  const ext = getVerifiedExternalRatings(enriched);
                  const yr =
                    formatYear(enriched.release_date || enriched.first_air_date) || "TBA";
                  const lang = enriched.original_language
                    ? getMovieLanguageLabel(enriched.original_language) ||
                      enriched.original_language.toUpperCase()
                    : "World";

                  return (
                    <article
                      key={rec.key}
                      data-loom-type="rec"
                      data-loom-id={rec.key}
                      onMouseEnter={() =>
                        !lockedFocus && setHoverFocus({ type: "rec", id: rec.key })
                      }
                      onMouseLeave={() => !lockedFocus && setHoverFocus(null)}
                      onClick={(e) => {
                        if ((e.target as HTMLElement)?.closest("button")) return;
                        toggleLock("rec", rec.key);
                      }}
                      className={cn(
                        "ps-loom-node relative flex gap-4 rounded-[18px] p-4 cursor-pointer",
                        isDimmed("rec", rec.key) && "ps-loom-dim"
                      )}
                      style={{
                        background: "#151822",
                        boxShadow: "0 20px 48px -12px rgba(0,0,0,0.84)",
                      }}
                    >
                      <span
                        className="dot-l hidden lg:block absolute -left-2 top-1/2 -translate-y-1/2 h-3 w-3 rounded-full"
                        style={{
                          background: "#34D399",
                          boxShadow: "0 0 12px rgba(52,211,153,0.7)",
                        }}
                      />
                      <button
                        type="button"
                        onClick={() => onOpenDetail(enriched)}
                        className="w-[74px] sm:w-[82px] aspect-[2/3] shrink-0 overflow-hidden rounded-[9px] bg-[#0E1016] cursor-pointer"
                      >
                        {getPoster(enriched, 342) && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={getPoster(enriched, 342) || ""}
                            alt={enriched.title}
                            className="h-full w-full object-cover"
                          />
                        )}
                      </button>

                      <div className="flex min-w-0 flex-1 flex-col justify-between">
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <p className="font-mono text-[9px] text-[#A8A39A] truncate tabular-nums">
                              {isTvSeries(enriched) ? "TV" : "Film"} &middot; {yr} &middot;{" "}
                              {lang}
                              {ext.imdb && (
                                <>
                                  {" "}
                                  &middot;{" "}
                                  <span className="text-[#D8BE94]">
                                    IMDb {ext.imdb.formatted}
                                  </span>
                                </>
                              )}
                              {ext.letterboxd && (
                                <>
                                  {" "}
                                  &middot;{" "}
                                  <span className="text-[#D8BE94]">
                                    LB {ext.letterboxd.formatted}
                                  </span>
                                </>
                              )}
                            </p>
                            <span
                              className="font-mono text-[9px] font-medium shrink-0 tabular-nums"
                              style={{ color: "#34D399" }}
                            >
                              {rec.matchPct}%
                            </span>
                          </div>
                          <div
                            className="mt-1.5 h-[2px] w-full rounded-full overflow-hidden"
                            style={{ background: "rgba(244,240,232,0.08)" }}
                          >
                            <div
                              className="h-full rounded-full"
                              style={{
                                width: `${rec.matchPct}%`,
                                background: "#34D399",
                              }}
                            />
                          </div>
                          <h3
                            onClick={() => onOpenDetail(enriched)}
                            className="font-heading text-lg sm:text-xl font-bold tracking-tight text-[#F4F0E8] truncate mt-1.5 cursor-pointer hover:text-[#D8BE94] transition-colors"
                          >
                            {enriched.title}
                          </h3>
                          <p
                            className="font-sans text-[11px] mt-0.5 leading-relaxed line-clamp-1"
                            style={{ color: "#34D399" }}
                          >
                            {rec.attribution}
                          </p>
                        </div>

                        <div className="mt-3 flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onSaveToWatchlist(enriched)}
                            className="inline-flex h-9 items-center gap-1.5 rounded-full px-4 font-sans text-[11px] font-semibold text-[#060709] hover:bg-white cursor-pointer transition-colors"
                            style={{ background: "#F4F0E8" }}
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>Save to Watchlist</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenDetail(enriched)}
                            className="h-9 rounded-full px-3 font-sans text-[11px] text-[#A8A39A] hover:text-[#F4F0E8] cursor-pointer transition-colors"
                            style={{ background: "#1C202E" }}
                          >
                            Details
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Live Formula Strip */}
          <div
            className="mt-9 rounded-full px-5 py-3 font-mono text-[10px] text-[#A8A39A] overflow-x-auto no-scrollbar whitespace-nowrap"
            style={{
              background: "#0E1016",
              boxShadow: "0 12px 30px -10px rgba(0,0,0,0.72)",
            }}
          >
            <span className="text-[#D8BE94]">{sTxt || "Seed Signals"}</span>
            <span className="text-[#6E6A63] mx-2">→</span>
            <span className="text-[#34D399]">{gTxt || "Resonance Genes"}</span>
            <span className="text-[#6E6A63] mx-2">→</span>
            <span className="text-[#F4F0E8]">{rTxt || "Unowned Picks"}</span>
          </div>
        </>
      ) : null}
    </section>
  );
}
