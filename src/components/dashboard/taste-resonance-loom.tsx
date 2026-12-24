"use client";

import * as React from "react";
import { Plus, Sparkles } from "lucide-react";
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
  if (p.startsWith("http")) return p;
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
 * Interactive SVG Bezier silk threads with glowing photon pulses connecting
 * Seed Signals -> Resonance Genes -> 3 Fresh Unowned Movie & TV Picks.
 * Strictly displays verified IMDb / Letterboxd ratings (zero TMDB vote_average).
 */
export function TasteResonanceLoom({
  loom,
  isLoading,
  onSaveToWatchlist,
  onOpenDetail,
}: TasteResonanceLoomProps) {
  const [hoverFocus, setHoverFocus] = React.useState<{ type: "seed" | "gene" | "rec"; id: string } | null>(null);
  const [lockedFocus, setLockedFocus] = React.useState<{ type: "seed" | "gene" | "rec"; id: string } | null>(null);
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

  // Draw live SVG Bezier silk threads with animated photon pulses (desktop >= 960px)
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
      '<defs><filter id="cine-photon-glow"><feGaussianBlur stdDeviation="2.5" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>';

    loom.genes.forEach((g, gi) => {
      const gDot = stage.querySelector(`[data-loom-type="gene"][data-loom-id="${g.id}"] .dot-l`);
      if (!gDot) return;
      const gr = gDot.getBoundingClientRect();
      const x2 = gr.left + gr.width / 2 - sr.left;
      const y2 = gr.top + gr.height / 2 - sr.top;

      g.seedKeys.forEach((sk, si) => {
        const sDot = stage.querySelector(`[data-loom-type="seed"][data-loom-id="${sk}"] .dot-r`);
        if (!sDot) return;
        const rec = sDot.getBoundingClientRect();
        const x1 = rec.left + rec.width / 2 - sr.left;
        const y1 = rec.top + rec.height / 2 - sr.top;
        const cx = x1 + (x2 - x1) * 0.5;
        const d = `M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${cx.toFixed(1)} ${y1.toFixed(1)}, ${cx.toFixed(1)} ${y2.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`;
        const isLit = Boolean(focus && litSeeds.has(sk) && litGenes.has(g.id));
        const isDim = Boolean(focus && !isLit);
        const pid = `cine-sg-${gi}-${si}`;
        html += `<path id="${pid}" d="${d}" fill="none" stroke="${isLit ? "#e2b86b" : "#969fae"}" stroke-opacity="${isLit ? 0.94 : isDim ? 0.06 : 0.24}" stroke-width="${isLit ? 2 : 1}"/>`;
        if (!isDim && (isLit || si === 0)) {
          html += `<circle r="${isLit ? 2.8 : 2}" fill="#e2b86b" filter="url(#cine-photon-glow)"><animateMotion dur="${isLit ? "1.7s" : "3.2s"}" repeatCount="indefinite"><mpath href="#${pid}"/></animateMotion></circle>`;
        }
      });
    });

    loom.recs.forEach((r, ri) => {
      const rDot = stage.querySelector(`[data-loom-type="rec"][data-loom-id="${r.key}"] .dot-l`);
      if (!rDot) return;
      const rr = rDot.getBoundingClientRect();
      const x2 = rr.left + rr.width / 2 - sr.left;
      const y2 = rr.top + rr.height / 2 - sr.top;

      r.geneIds.forEach((gid, gi) => {
        const gDot = stage.querySelector(`[data-loom-type="gene"][data-loom-id="${gid}"] .dot-r`);
        if (!gDot) return;
        const gr = gDot.getBoundingClientRect();
        const x1 = gr.left + gr.width / 2 - sr.left;
        const y1 = gr.top + gr.height / 2 - sr.top;
        const cx = x1 + (x2 - x1) * 0.5;
        const d = `M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${cx.toFixed(1)} ${y1.toFixed(1)}, ${cx.toFixed(1)} ${y2.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`;
        const isLit = Boolean(focus && litGenes.has(gid) && litRecs.has(r.key));
        const isDim = Boolean(focus && !isLit);
        const pid = `cine-gr-${ri}-${gi}`;
        html += `<path id="${pid}" d="${d}" fill="none" stroke="#00C878" stroke-opacity="${isLit ? 0.96 : isDim ? 0.06 : 0.34}" stroke-width="${isLit ? 2.2 : 1.2}"/>`;
        if (!isDim && (isLit || gi === 0)) {
          html += `<circle r="${isLit ? 3 : 2.1}" fill="#00C878" filter="url(#cine-photon-glow)"><animateMotion dur="${isLit ? "1.6s" : "2.8s"}" repeatCount="indefinite"><mpath href="#${pid}"/></animateMotion></circle>`;
        }
      });
    });

    svg.innerHTML = html;
  }, [loom, focus, litSets]);

  React.useEffect(() => {
    const raf = window.requestAnimationFrame(drawThreads);
    window.addEventListener("resize", drawThreads);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener("resize", drawThreads);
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
        .map((s) => s.title)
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
        .map((r) => r.item.title)
        .join("")
    : "";

  return (
    <section
      id="band-dna-loom"
      aria-label="Personal Movie Intelligence Recommendations"
      className="relative mx-auto max-w-[1380px] px-4 sm:px-6 lg:px-8 pt-12 sm:pt-14 mt-12 sm:mt-14 cineaste-divider"
    >
      <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
        <div>
          <p className="font-sans text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground inline-flex items-center gap-2 tabular-nums">
            <Sparkles className="w-3.5 h-3.5 text-brand" />
            <span>
              <span className="text-brand">03</span> · Because You Watched
            </span>
          </p>
          <h2 className="font-heading text-2xl sm:text-3xl font-bold tracking-tight text-foreground mt-1">
            The Taste Resonance Loom
          </h2>
          <p className="mt-1.5 font-sans text-sm text-text-secondary">
            Interactive DNA resonance tree — strictly fresh, unowned movies &amp; new TV series
          </p>
        </div>

        {lockedFocus && (
          <button
            type="button"
            onClick={() => setLockedFocus(null)}
            className="rounded-full bg-elevated hover:bg-interactive px-4 py-1.5 font-sans text-xs font-semibold text-foreground cursor-pointer"
          >
            Clear Lock
          </button>
        )}
      </div>

      {isLoading && !loom ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 animate-pulse">
          <div className="h-64 rounded-2xl bg-card" />
          <div className="h-64 rounded-2xl bg-card" />
          <div className="h-64 rounded-2xl bg-card" />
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

            <div className="loom-grid relative" style={{ zIndex: 2 }}>
              {/* LEFT: Seed Signals */}
              <div className="space-y-3">
                <p className="font-sans text-[11px] font-semibold uppercase tracking-[0.12em] text-amber-300 mb-3">
                  Seed Signals (Library)
                </p>
                {loom.seeds.map((s) => {
                  const k = getCompositeKey(s);
                  return (
                    <article
                      key={k}
                      data-loom-type="seed"
                      data-loom-id={k}
                      onMouseEnter={() => !lockedFocus && setHoverFocus({ type: "seed", id: k })}
                      onMouseLeave={() => !lockedFocus && setHoverFocus(null)}
                      onClick={() => toggleLock("seed", k)}
                      className={cn(
                        "loom-node relative flex items-center gap-3 rounded-2xl bg-card p-3 cursor-pointer shadow-[0_12px_30px_-10px_rgba(0,0,0,0.5)]",
                        isDimmed("seed", k) && "loom-dim"
                      )}
                    >
                      <div className="w-10 h-[58px] shrink-0 overflow-hidden rounded-[7px] bg-elevated">
                        {getPoster(s, 154) && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={getPoster(s, 154) || ""} alt={s.title} className="h-full w-full object-cover" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-[13px] font-semibold text-foreground truncate">{s.title}</p>
                        <p className="font-sans text-[11px] mt-1 flex items-center gap-2 text-muted-foreground tabular-nums">
                          {typeof s.rating === "number" && s.rating > 0 && (
                            <span className="text-amber-300 font-semibold">{s.rating}/10</span>
                          )}
                          <span>{isTvSeries(s) ? "TV" : "Film"}</span>
                        </p>
                      </div>
                      <span
                        className="dot-r hidden lg:block absolute -right-1.5 top-1/2 -translate-y-1/2 h-2.5 w-2.5 rounded-full"
                        style={{
                          background: "#e2b86b",
                          boxShadow: "0 0 10px rgba(226,184,107,0.65)",
                        }}
                      />
                    </article>
                  );
                })}
              </div>

              {/* CENTER: Resonance Genes */}
              <div className="space-y-2.5">
                <p className="font-sans text-[11px] font-semibold uppercase tracking-[0.12em] text-brand mb-3">
                  Resonance Genes
                </p>
                <div className="flex flex-wrap lg:flex-col gap-2.5">
                  {loom.genes.map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      data-loom-type="gene"
                      data-loom-id={g.id}
                      onMouseEnter={() => !lockedFocus && setHoverFocus({ type: "gene", id: g.id })}
                      onMouseLeave={() => !lockedFocus && setHoverFocus(null)}
                      onClick={() => toggleLock("gene", g.id)}
                      className={cn(
                        "loom-node relative rounded-full bg-elevated px-4 py-2.5 flex items-center justify-between gap-3 font-sans text-xs font-medium text-foreground cursor-pointer shadow-[0_12px_30px_-10px_rgba(0,0,0,0.45)] tabular-nums",
                        isDimmed("gene", g.id) && "loom-dim"
                      )}
                    >
                      <span className="dot-l hidden lg:block absolute -left-1.5 top-1/2 -translate-y-1/2 h-2 w-2 rounded-full bg-brand" />
                      <span className="inline-flex items-center gap-2 truncate">
                        <span className="h-1.5 w-1.5 rounded-full shrink-0 bg-brand" />
                        <span className="truncate">{g.label}</span>
                      </span>
                      <span className="text-brand font-semibold">{g.pct}%</span>
                      <span className="dot-r hidden lg:block absolute -right-1.5 top-1/2 -translate-y-1/2 h-2 w-2 rounded-full bg-brand" />
                    </button>
                  ))}
                </div>
              </div>

              {/* RIGHT: 3 Fresh Unowned Picks */}
              <div className="space-y-4">
                <p className="font-sans text-[11px] font-semibold uppercase tracking-[0.12em] text-foreground mb-3">
                  3 Fresh Unowned Picks
                </p>
                {loom.recs.map((rec) => {
                  const enriched = enrichMovie(rec.item);
                  const ext = getVerifiedExternalRatings(enriched);
                  const yr = formatYear(enriched.release_date || enriched.first_air_date) || "TBA";
                  const lang = enriched.original_language
                    ? getMovieLanguageLabel(enriched.original_language) || enriched.original_language.toUpperCase()
                    : "World";

                  return (
                    <article
                      key={rec.key}
                      data-loom-type="rec"
                      data-loom-id={rec.key}
                      onMouseEnter={() => !lockedFocus && setHoverFocus({ type: "rec", id: rec.key })}
                      onMouseLeave={() => !lockedFocus && setHoverFocus(null)}
                      onClick={(e) => {
                        if ((e.target as HTMLElement)?.closest("button")) return;
                        toggleLock("rec", rec.key);
                      }}
                      className={cn(
                        "loom-node relative flex gap-4 rounded-2xl bg-card p-4 cursor-pointer shadow-[0_20px_46px_-12px_rgba(0,0,0,0.65)]",
                        isDimmed("rec", rec.key) && "loom-dim"
                      )}
                    >
                      <span
                        className="dot-l hidden lg:block absolute -left-2 top-1/2 -translate-y-1/2 h-3 w-3 rounded-full bg-brand"
                        style={{ boxShadow: "0 0 12px rgba(0,200,120,0.65)" }}
                      />
                      <button
                        type="button"
                        onClick={() => onOpenDetail(enriched)}
                        className="w-[74px] sm:w-[82px] aspect-[2/3] shrink-0 overflow-hidden rounded-lg bg-elevated cursor-pointer"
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
                            <p className="font-sans text-[11px] text-muted-foreground truncate tabular-nums">
                              {isTvSeries(enriched) ? "TV" : "Film"} · {yr} · {lang}
                              {rec.isFresh ? " · NEW" : ""}
                            </p>
                            <span className="font-sans text-[11px] font-semibold text-brand shrink-0 tabular-nums">
                              {rec.matchPct}%
                            </span>
                          </div>
                          <div className="mt-1.5 h-[2px] w-full rounded-full overflow-hidden bg-foreground/10">
                            <div
                              className="h-full rounded-full bg-brand"
                              style={{ width: `${rec.matchPct}%` }}
                            />
                          </div>
                          <h3
                            onClick={() => onOpenDetail(enriched)}
                            className="font-heading text-lg sm:text-xl font-bold tracking-tight text-foreground truncate mt-2 cursor-pointer hover:text-brand transition-colors"
                          >
                            {enriched.title}
                          </h3>
                          <p className="text-xs mt-0.5 leading-relaxed line-clamp-1 text-brand font-medium">
                            {rec.attribution}
                          </p>
                          <div className="mt-1.5 font-sans text-xs text-muted-foreground flex items-center gap-3 tabular-nums">
                            <span>
                              IMDb{" "}
                              <strong className={ext.imdb ? "text-foreground font-semibold" : "text-muted-foreground"}>
                                {ext.imdb ? ext.imdb.formatted : "—"}
                              </strong>
                            </span>
                            <span>
                              LB{" "}
                              <strong className={ext.letterboxd ? "text-foreground font-semibold" : "text-muted-foreground"}>
                                {ext.letterboxd ? ext.letterboxd.formatted : "—"}
                              </strong>
                            </span>
                          </div>
                        </div>

                        <div className="mt-3 flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onSaveToWatchlist(enriched)}
                            className="inline-flex h-9 items-center gap-1.5 rounded-full bg-primary text-primary-foreground px-4 text-xs font-semibold hover:opacity-90 transition-opacity cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>Save to Watchlist</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenDetail(enriched)}
                            className="h-9 rounded-full bg-elevated hover:bg-interactive px-3.5 text-xs font-medium text-foreground transition-colors cursor-pointer"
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
          <div className="mt-8 rounded-full bg-card px-5 py-3 font-sans text-xs text-muted-foreground overflow-x-auto no-scrollbar whitespace-nowrap shadow-[0_12px_30px_-10px_rgba(0,0,0,0.5)]">
            <span className="text-amber-300 font-medium">{sTxt || "Seed Signals"}</span>
            <span className="mx-2 opacity-50">→</span>
            <span className="text-brand font-medium">{gTxt || "Resonance Genes"}</span>
            <span className="mx-2 opacity-50">→</span>
            <span className="text-foreground font-semibold">{rTxt || "Fresh Unowned Picks"}</span>
          </div>
        </>
      ) : null}
    </section>
  );
}
