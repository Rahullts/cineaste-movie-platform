"use client";

import * as React from "react";
import {
  ArrowUpRight,
  Bookmark,
  Check,
  Globe2,
  Heart,
  RefreshCw,
  Sparkles,
} from "lucide-react";
import { getVerifiedExternalRatings } from "@/lib/external-ratings";
import { useExternalRatingsMap } from "@/lib/use-external-ratings";
import { getCompositeKey, isTvSeries } from "@/lib/media-identity";
import { getMovieLanguageLabel } from "@/lib/library-metadata";
import { cn, formatYear } from "@/lib/utils";
import type { LoomGene, LoomRecommendation, LoomSeed, TasteLoomData } from "@/lib/updated-rewatch-service";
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
  isRefreshing?: boolean;
  watchlistKeys: Record<string, boolean>;
  favoriteKeys: Record<string, boolean>;
  onSaveToWatchlist: (movie: Movie) => void;
  onToggleFavorite: (movie: Movie) => void;
  onOpenDetail: (movie: Movie) => void;
  onRefresh: () => void;
}

/**
 * BAND 03 — "BECAUSE YOU WATCHED" (Interactive Seed Signals → Resonance Genes → Recommendations)
 * - Keeps the 3-column desktop visual graph with subtle animated SVG Bezier threads.
 * - Clean vertical stacked layout on mobile (horizontal seed strip → wrapping gene filters → full cards).
 * - Zero fabricated match percentages; zero Letterboxd or personal rating clutter.
 * - Strictly distinguishes Watched vs Watchlist seeds and supports cross-language discovery.
 */
export function TasteResonanceLoom({
  loom,
  isLoading,
  isRefreshing = false,
  watchlistKeys,
  favoriteKeys,
  onSaveToWatchlist,
  onToggleFavorite,
  onOpenDetail,
  onRefresh,
}: TasteResonanceLoomProps) {
  const [hoverFocus, setHoverFocus] = React.useState<{
    type: "seed" | "gene" | "rec";
    id: string;
  } | null>(null);
  const [lockedSeedKey, setLockedSeedKey] = React.useState<string | null>(null);
  const [activeGeneId, setActiveGeneId] = React.useState<string | null>(null);

  const stageRef = React.useRef<HTMLDivElement | null>(null);
  const svgRef = React.useRef<SVGSVGElement | null>(null);

  // Reset stale filter/lock when the loom refreshes with new genes/seeds
  const loomSignature = React.useMemo(() => {
    if (!loom) return "";
    return `${loom.seeds.map((s) => s.key).join(",")}|${loom.recs.map((r) => r.key).join(",")}`;
  }, [loom]);

  React.useEffect(() => {
    setHoverFocus(null);
    setLockedSeedKey(null);
    setActiveGeneId((prev) =>
      prev && loom?.genes.some((g) => g.id === prev) ? prev : null
    );
  }, [loomSignature, loom?.genes]);

  const allItems = React.useMemo(() => {
    if (!loom) return [];
    return [...loom.seeds.map((s) => s.item), ...loom.recs.map((r) => r.item)];
  }, [loom]);
  const { enrichMovie } = useExternalRatingsMap(allItems);

  const visibleRecs = React.useMemo<LoomRecommendation[]>(() => {
    if (!loom) return [];
    if (activeGeneId) {
      return loom.recs.filter((r) => r.geneIds.includes(activeGeneId));
    }
    if (lockedSeedKey) {
      const linkedGenes = new Set(
        loom.genes.filter((g) => g.seedKeys.includes(lockedSeedKey)).map((g) => g.id)
      );
      const filtered = loom.recs.filter(
        (r) => r.seedKeys.includes(lockedSeedKey) || r.geneIds.some((gid) => linkedGenes.has(gid))
      );
      return filtered.length > 0 ? filtered : loom.recs;
    }
    return loom.recs;
  }, [loom, activeGeneId, lockedSeedKey]);

  const activeFocus = React.useMemo(() => {
    if (hoverFocus) return hoverFocus;
    if (activeGeneId) return { type: "gene" as const, id: activeGeneId };
    if (lockedSeedKey) return { type: "seed" as const, id: lockedSeedKey };
    return null;
  }, [hoverFocus, activeGeneId, lockedSeedKey]);

  const litSets = React.useMemo(() => {
    const litSeeds = new Set<string>();
    const litGenes = new Set<string>();
    const litRecs = new Set<string>();
    if (!loom || !activeFocus) return { litSeeds, litGenes, litRecs };

    if (activeFocus.type === "seed") {
      litSeeds.add(activeFocus.id);
      for (const g of loom.genes) {
        if (g.seedKeys.includes(activeFocus.id)) {
          litGenes.add(g.id);
          g.recKeys.forEach((rk) => litRecs.add(rk));
        }
      }
      for (const r of loom.recs) {
        if (r.seedKeys.includes(activeFocus.id)) {
          litRecs.add(r.key);
          r.geneIds.forEach((gid) => litGenes.add(gid));
        }
      }
    } else if (activeFocus.type === "gene") {
      litGenes.add(activeFocus.id);
      const g = loom.genes.find((x) => x.id === activeFocus.id);
      if (g) {
        g.seedKeys.forEach((sk) => litSeeds.add(sk));
        g.recKeys.forEach((rk) => litRecs.add(rk));
      }
    } else if (activeFocus.type === "rec") {
      litRecs.add(activeFocus.id);
      const r = loom.recs.find((x) => x.key === activeFocus.id);
      if (r) {
        r.geneIds.forEach((gid) => litGenes.add(gid));
        r.seedKeys.forEach((sk) => litSeeds.add(sk));
      }
    }
    return { litSeeds, litGenes, litRecs };
  }, [loom, activeFocus]);

  const drawThreads = React.useCallback(() => {
    const svg = svgRef.current;
    const stage = stageRef.current;
    if (!svg || !stage || !loom || typeof window === "undefined" || window.innerWidth < 1024) {
      if (svg) svg.innerHTML = "";
      return;
    }
    const sr = stage.getBoundingClientRect();
    if (!sr.width || !sr.height) return;

    const { litSeeds, litGenes, litRecs } = litSets;
    let html =
      '<defs><filter id="ps-photon-glow"><feGaussianBlur stdDeviation="2" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>';

    // Seed → Gene Bezier paths
    loom.genes.forEach((g, gi) => {
      const gDot = stage.querySelector(
        `[data-loom-desktop] [data-loom-type="gene"][data-loom-id="${g.id}"] .dot-l`
      );
      if (!gDot) return;
      const gr = gDot.getBoundingClientRect();
      const x2 = gr.left + gr.width / 2 - sr.left;
      const y2 = gr.top + gr.height / 2 - sr.top;

      g.seedKeys.forEach((sk, si) => {
        const sDot = stage.querySelector(
          `[data-loom-desktop] [data-loom-type="seed"][data-loom-id="${sk}"] .dot-r`
        );
        if (!sDot) return;
        const rec = sDot.getBoundingClientRect();
        const x1 = rec.left + rec.width / 2 - sr.left;
        const y1 = rec.top + rec.height / 2 - sr.top;
        const cx = x1 + (x2 - x1) * 0.52;
        const d = `M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${cx.toFixed(1)} ${y1.toFixed(1)}, ${cx.toFixed(1)} ${y2.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`;
        const isLit = Boolean(activeFocus && litSeeds.has(sk) && litGenes.has(g.id));
        const isDim = Boolean(activeFocus && !isLit);
        const pid = `ps-sg-${gi}-${si}`;
        html += `<path id="${pid}" d="${d}" fill="none" stroke="${isLit ? "#D8BE94" : "#F4F0E8"}" stroke-opacity="${isLit ? 0.9 : isDim ? 0.06 : 0.22}" stroke-width="${isLit ? 1.9 : 1}"/>`;
        if (isLit || (!activeFocus && si === 0)) {
          html += `<circle r="${isLit ? 2.6 : 1.9}" fill="#D8BE94" filter="url(#ps-photon-glow)"><animateMotion dur="${isLit ? "1.9s" : "3.6s"}" repeatCount="indefinite"><mpath href="#${pid}"/></animateMotion></circle>`;
        }
      });
    });

    // Gene → Visible Recommendation Bezier paths
    visibleRecs.forEach((r, ri) => {
      const rDot = stage.querySelector(
        `[data-loom-desktop] [data-loom-type="rec"][data-loom-id="${r.key}"] .dot-l`
      );
      if (!rDot) return;
      const rr = rDot.getBoundingClientRect();
      const x2 = rr.left + rr.width / 2 - sr.left;
      const y2 = rr.top + rr.height / 2 - sr.top;

      r.geneIds.forEach((gid, gi) => {
        const gDot = stage.querySelector(
          `[data-loom-desktop] [data-loom-type="gene"][data-loom-id="${gid}"] .dot-r`
        );
        if (!gDot) return;
        const gr = gDot.getBoundingClientRect();
        const x1 = gr.left + gr.width / 2 - sr.left;
        const y1 = gr.top + gr.height / 2 - sr.top;
        const cx = x1 + (x2 - x1) * 0.48;
        const d = `M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${cx.toFixed(1)} ${y1.toFixed(1)}, ${cx.toFixed(1)} ${y2.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`;
        const isLit = Boolean(activeFocus && litGenes.has(gid) && litRecs.has(r.key));
        const isDim = Boolean(activeFocus && !isLit);
        const pid = `ps-gr-${ri}-${gi}`;
        html += `<path id="${pid}" d="${d}" fill="none" stroke="#34D399" stroke-opacity="${isLit ? 0.92 : isDim ? 0.06 : 0.28}" stroke-width="${isLit ? 2.1 : 1.15}"/>`;
        if (isLit || (!activeFocus && gi === 0)) {
          html += `<circle r="${isLit ? 2.8 : 2}" fill="#34D399" filter="url(#ps-photon-glow)"><animateMotion dur="${isLit ? "1.8s" : "3.2s"}" repeatCount="indefinite"><mpath href="#${pid}"/></animateMotion></circle>`;
        }
      });
    });

    svg.innerHTML = html;
  }, [loom, activeFocus, litSets, visibleRecs]);

  React.useEffect(() => {
    const raf = window.requestAnimationFrame(drawThreads);
    const t = window.setTimeout(drawThreads, 120);
    window.addEventListener("resize", drawThreads);
    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined" && stageRef.current) {
      ro = new ResizeObserver(() => window.requestAnimationFrame(drawThreads));
      ro.observe(stageRef.current);
    }
    return () => {
      window.cancelAnimationFrame(raf);
      window.clearTimeout(t);
      window.removeEventListener("resize", drawThreads);
      ro?.disconnect();
    };
  }, [drawThreads]);

  if (!isLoading && (!loom || loom.recs.length === 0)) return null;

  const isDimmed = (type: "seed" | "gene" | "rec", id: string) => {
    if (!activeFocus) return false;
    if (type === "seed") return !litSets.litSeeds.has(id);
    if (type === "gene") return !litSets.litGenes.has(id);
    return !litSets.litRecs.has(id);
  };

  const handleSeedClick = (seedKey: string) => {
    setActiveGeneId(null);
    setLockedSeedKey((prev) => (prev === seedKey ? null : seedKey));
  };

  const handleGeneClick = (geneId: string) => {
    setLockedSeedKey(null);
    setActiveGeneId((prev) => (prev === geneId ? null : geneId));
  };

  const headingText =
    loom?.seedMode === "watchlist"
      ? "Based on Your Watchlist"
      : loom?.seedMode === "mixed"
        ? "Because You Watched & Saved"
        : "Because You Watched";

  const seedColumnLabel =
    loom?.seedMode === "watchlist"
      ? "Seed Signals · Watchlist"
      : loom?.seedMode === "mixed"
        ? "Seed Signals · Watched & Saved"
        : "Seed Signals · Watched";

  const explanationText = (() => {
    if (!loom) return "";
    if (activeFocus?.type === "gene") {
      const g = loom.genes.find((x) => x.id === activeFocus.id);
      if (g) {
        return `${g.label} links ${g.seedTitles.slice(0, 3).join(", ")} to ${g.recCount} unowned ${g.recCount === 1 ? "pick" : "picks"}.`;
      }
    }
    if (activeFocus?.type === "seed") {
      const s = loom.seeds.find((x) => x.key === activeFocus.id);
      if (s) {
        const label = s.source === "watched" ? "Watched" : "Watchlist";
        return `${s.item.title} (${label}) contributes ${s.genres.length ? s.genres.join(" · ") : "its signal"} across ${visibleRecs.length} connected ${visibleRecs.length === 1 ? "pick" : "picks"}.`;
      }
    }
    if (activeFocus?.type === "rec") {
      const r = loom.recs.find((x) => x.key === activeFocus.id);
      if (r) return r.reason;
    }
    const crossTxt = loom.crossLanguageLabel
      ? ` · Cross-language spotlight: ${loom.crossLanguageLabel}`
      : "";
    return `Hover a gene to inspect why titles match, click a gene to filter picks, or click a seed to trace its connections${crossTxt}.`;
  })();

  const hasFilter = Boolean(activeGeneId || lockedSeedKey);

  const renderSeedCard = (seed: LoomSeed, compactMobile = false) => {
    const enriched = enrichMovie(seed.item);
    const ext = getVerifiedExternalRatings(enriched);
    const yr = formatYear(enriched.release_date || enriched.first_air_date);
    const isLocked = lockedSeedKey === seed.key;
    const isSourceWatched = seed.source === "watched";

    return (
      <article
        key={seed.key}
        data-loom-type="seed"
        data-loom-id={seed.key}
        data-testid="loom-seed-node"
        onMouseEnter={() => !compactMobile && setHoverFocus({ type: "seed", id: seed.key })}
        onMouseLeave={() => !compactMobile && setHoverFocus(null)}
        onClick={(e) => {
          if ((e.target as HTMLElement)?.closest("button[data-seed-detail]")) return;
          handleSeedClick(seed.key);
        }}
        className={cn(
          "ps-loom-node group relative flex items-center gap-3 rounded-2xl p-3 cursor-pointer transition-all",
          compactMobile ? "w-[238px] shrink-0 snap-start" : "w-full",
          isDimmed("seed", seed.key) && !compactMobile && "ps-loom-dim",
          isLocked ? "bg-[#1C202E]" : "bg-[#0E1016] hover:bg-[#151822]"
        )}
        style={{
          boxShadow: isLocked
            ? "0 0 0 1px rgba(216,190,148,0.45), 0 14px 36px -12px rgba(0,0,0,0.8)"
            : "0 12px 30px -10px rgba(0,0,0,0.72)",
        }}
      >
        <div className="w-11 h-[64px] shrink-0 overflow-hidden rounded-lg bg-[#151822]">
          {getPoster(enriched, 154) && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={getPoster(enriched, 154) || ""}
              alt={enriched.title}
              className="h-full w-full object-cover"
            />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 mb-0.5">
            <span
              className={cn(
                "rounded-full px-1.5 py-0.5 font-mono text-[8.5px] uppercase tracking-[0.08em]",
                isSourceWatched
                  ? "bg-[#34D399]/15 text-[#34D399]"
                  : "bg-[#D8BE94]/15 text-[#D8BE94]"
              )}
            >
              {isSourceWatched ? "Watched" : "Watchlist"}
            </span>
            <span className="font-mono text-[9px] text-[#6E6A63] tabular-nums">
              {isTvSeries(enriched) ? "TV" : "Film"}
              {yr ? ` · ${yr}` : ""}
            </span>
          </div>
          <p className="font-heading text-[13px] font-semibold text-[#F4F0E8] truncate">
            {enriched.title}
          </p>
          <div className="mt-1 flex items-center justify-between gap-2">
            <span className="font-mono text-[9px] text-[#A8A39A] truncate tabular-nums">
              {ext.imdb
                ? `IMDb ${ext.imdb.formatted}`
                : seed.genres[0] || "Library title"}
            </span>
            <button
              type="button"
              data-seed-detail="true"
              aria-label={`Open details for ${enriched.title}`}
              onClick={(e) => {
                e.stopPropagation();
                onOpenDetail(enriched);
              }}
              className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#1C202E] text-[#A8A39A] hover:text-[#F4F0E8] hover:bg-[#24293A] transition-colors cursor-pointer"
            >
              <ArrowUpRight className="w-3 h-3" />
            </button>
          </div>
        </div>
        {!compactMobile && (
          <span
            className="dot-r hidden lg:block absolute -right-1.5 top-1/2 -translate-y-1/2 h-2.5 w-2.5 rounded-full"
            style={{
              background: "#D8BE94",
              boxShadow: "0 0 10px rgba(216,190,148,0.65)",
            }}
          />
        )}
      </article>
    );
  };

  const renderGeneChip = (g: LoomGene, isDesktop: boolean) => {
    const isActive = activeGeneId === g.id;
    return (
      <button
        key={g.id}
        type="button"
        data-loom-type="gene"
        data-loom-id={g.id}
        data-testid="loom-gene-chip"
        aria-pressed={isActive}
        onMouseEnter={() => isDesktop && setHoverFocus({ type: "gene", id: g.id })}
        onMouseLeave={() => isDesktop && setHoverFocus(null)}
        onClick={() => handleGeneClick(g.id)}
        className={cn(
          "ps-loom-node relative rounded-full px-3.5 py-2 flex items-center justify-between gap-2.5 font-mono text-[10px] cursor-pointer tabular-nums transition-all",
          isDesktop ? "w-full" : "shrink-0",
          isActive
            ? "bg-[#34D399]/18 text-[#F4F0E8]"
            : "bg-[#151822] text-[#D5D0C6] hover:bg-[#1C202E] hover:text-[#F4F0E8]",
          isDimmed("gene", g.id) && isDesktop && "ps-loom-dim"
        )}
        style={{
          boxShadow: isActive
            ? "0 0 0 1px rgba(52,211,153,0.55), 0 10px 24px -10px rgba(0,0,0,0.72)"
            : "0 10px 26px -10px rgba(0,0,0,0.7)",
        }}
      >
        {isDesktop && (
          <span
            className="dot-l hidden lg:block absolute -left-1.5 top-1/2 -translate-y-1/2 h-2 w-2 rounded-full"
            style={{ background: "#34D399" }}
          />
        )}
        <span className="inline-flex items-center gap-2 min-w-0">
          <span
            className="h-1.5 w-1.5 rounded-full shrink-0"
            style={{ background: isActive ? "#34D399" : "#D8BE94" }}
          />
          <span className="truncate">{g.label}</span>
        </span>
        <span
          className="rounded-full px-1.5 py-0.5 text-[9px] shrink-0"
          style={{
            background: isActive ? "rgba(52,211,153,0.22)" : "rgba(244,240,232,0.08)",
            color: isActive ? "#34D399" : "#A8A39A",
          }}
          title={`${g.recCount} matching ${g.recCount === 1 ? "pick" : "picks"}`}
        >
          {g.recCount}
        </span>
        {isDesktop && (
          <span
            className="dot-r hidden lg:block absolute -right-1.5 top-1/2 -translate-y-1/2 h-2 w-2 rounded-full"
            style={{ background: "#34D399" }}
          />
        )}
      </button>
    );
  };

  const renderRecCard = (rec: LoomRecommendation, isDesktop: boolean) => {
    const enriched = enrichMovie(rec.item);
    const ext = getVerifiedExternalRatings(enriched);
    const yr = formatYear(enriched.release_date || enriched.first_air_date) || "TBA";
    const lang = enriched.original_language
      ? getMovieLanguageLabel(enriched.original_language) ||
        enriched.original_language.toUpperCase()
      : "World";
    const isSaved = Boolean(watchlistKeys[rec.key]);
    const isFav = Boolean(favoriteKeys[rec.key]);

    return (
      <article
        key={rec.key}
        data-loom-type="rec"
        data-loom-id={rec.key}
        data-testid="loom-rec-card"
        onMouseEnter={() => isDesktop && setHoverFocus({ type: "rec", id: rec.key })}
        onMouseLeave={() => isDesktop && setHoverFocus(null)}
        className={cn(
          "ps-loom-node relative flex gap-3.5 sm:gap-4 rounded-2xl p-3.5 sm:p-4 bg-[#151822] hover:bg-[#191D29] transition-all",
          isDimmed("rec", rec.key) && isDesktop && "ps-loom-dim"
        )}
        style={{
          boxShadow: "0 18px 42px -12px rgba(0,0,0,0.82)",
        }}
      >
        {isDesktop && (
          <span
            className="dot-l hidden lg:block absolute -left-2 top-1/2 -translate-y-1/2 h-2.5 w-2.5 rounded-full"
            style={{
              background: "#34D399",
              boxShadow: "0 0 10px rgba(52,211,153,0.7)",
            }}
          />
        )}

        <button
          type="button"
          onClick={() => onOpenDetail(enriched)}
          className="w-[74px] sm:w-[82px] aspect-[2/3] shrink-0 overflow-hidden rounded-xl bg-[#0E1016] cursor-pointer"
          aria-label={`Open details for ${enriched.title}`}
        >
          {getPoster(enriched, 342) && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={getPoster(enriched, 342) || ""}
              alt={enriched.title}
              className="h-full w-full object-cover transition-transform duration-500 hover:scale-105"
            />
          )}
        </button>

        <div className="flex min-w-0 flex-1 flex-col justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[9.5px] text-[#A8A39A] tabular-nums">
              <span>{isTvSeries(enriched) ? "TV Series" : "Film"}</span>
              <span>· {yr}</span>
              <span>· {lang}</span>
              {rec.isCrossLanguage && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#D8BE94]/14 px-2 py-0.5 text-[8.5px] text-[#D8BE94]">
                  <Globe2 className="w-2.5 h-2.5" />
                  Cross-language
                </span>
              )}
              {ext.imdb && (
                <span className="text-[#D8BE94] font-medium">
                  IMDb {ext.imdb.formatted}
                </span>
              )}
            </div>

            <h3
              onClick={() => onOpenDetail(enriched)}
              className="font-heading text-base sm:text-lg font-bold tracking-tight text-[#F4F0E8] truncate mt-1 cursor-pointer hover:text-[#D8BE94] transition-colors"
            >
              {enriched.title}
            </h3>

            <p className="font-sans text-[11.5px] mt-1 leading-snug text-[#34D399] line-clamp-2">
              {rec.reason}
            </p>

            {rec.sharedGenes.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {rec.sharedGenes.slice(0, 3).map((gName) => (
                  <span
                    key={gName}
                    className="rounded-full bg-[#0E1016] px-2 py-0.5 font-mono text-[9px] text-[#A8A39A]"
                  >
                    {gName}
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onSaveToWatchlist(enriched)}
              data-testid="loom-save-btn"
              className={cn(
                "inline-flex h-8 sm:h-9 items-center gap-1.5 rounded-full px-3.5 font-sans text-[11px] font-semibold cursor-pointer transition-colors",
                isSaved
                  ? "bg-[#34D399]/20 text-[#34D399] hover:bg-[#34D399]/28"
                  : "bg-[#F4F0E8] text-[#060709] hover:bg-white"
              )}
            >
              {isSaved ? <Check className="w-3.5 h-3.5" /> : <Bookmark className="w-3.5 h-3.5" />}
              <span>{isSaved ? "In Watchlist" : "Watchlist"}</span>
            </button>

            <button
              type="button"
              onClick={() => onToggleFavorite(enriched)}
              data-testid="loom-fav-btn"
              aria-label={
                isFav
                  ? `Remove ${enriched.title} from Favorites`
                  : `Add ${enriched.title} to Favorites`
              }
              aria-pressed={isFav}
              className={cn(
                "inline-flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-full cursor-pointer transition-colors",
                isFav
                  ? "bg-[#F43F5E]/20 text-[#F43F5E]"
                  : "bg-[#1C202E] text-[#A8A39A] hover:text-[#F4F0E8] hover:bg-[#24293A]"
              )}
            >
              <Heart className={cn("w-3.5 h-3.5", isFav && "fill-current")} />
            </button>

            <button
              type="button"
              onClick={() => onOpenDetail(enriched)}
              className="h-8 sm:h-9 rounded-full px-3 font-sans text-[11px] text-[#A8A39A] hover:text-[#F4F0E8] bg-[#1C202E] hover:bg-[#24293A] cursor-pointer transition-colors"
            >
              Details
            </button>
          </div>
        </div>
      </article>
    );
  };

  return (
    <section
      id="band-dna-loom"
      aria-label="Because You Watched Recommendations"
      className="relative mx-auto max-w-[1440px] px-4 sm:px-8 lg:px-12 pt-24 sm:pt-32 pb-16"
    >
      <div className="flex flex-wrap items-end justify-between gap-4 mb-8 sm:mb-10">
        <div className="min-w-0">
          <p className="font-mono text-[10px] uppercase tracking-[0.24em] text-[#6E6A63]">
            <span className="text-[#34D399]">03</span> &middot;{" "}
            {loom?.seedMode === "watchlist" ? "FROM YOUR WATCHLIST" : "BECAUSE YOU WATCHED"}
          </p>
          <h2 className="font-heading text-3xl sm:text-5xl font-bold tracking-tight text-[#F4F0E8] leading-[1.06] mt-1.5">
            {headingText}
          </h2>
          <p className="mt-2 font-sans text-xs sm:text-sm text-[#A8A39A]">
            Interactive Seed Signals &rarr; Resonance Genes &rarr; Unowned Picks
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          {hasFilter && (
            <button
              type="button"
              onClick={() => {
                setActiveGeneId(null);
                setLockedSeedKey(null);
              }}
              className="h-9 rounded-full px-4 font-mono text-[9.5px] uppercase tracking-[0.12em] text-[#F4F0E8] bg-[#1C202E] hover:bg-[#24293A] cursor-pointer transition-colors"
            >
              Clear Filter
            </button>
          )}
          <button
            type="button"
            data-testid="loom-refresh-btn"
            disabled={isLoading || isRefreshing}
            onClick={() => {
              setActiveGeneId(null);
              setLockedSeedKey(null);
              onRefresh();
            }}
            className="inline-flex h-9 items-center gap-1.5 rounded-full px-4 font-sans text-xs font-medium text-[#F4F0E8] bg-[#151822] hover:bg-[#1C202E] disabled:opacity-50 cursor-pointer transition-colors"
          >
            <RefreshCw className={cn("w-3.5 h-3.5", (isLoading || isRefreshing) && "animate-spin")} />
            <span>Refresh Picks</span>
          </button>
        </div>
      </div>

      {isLoading && !loom ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 animate-pulse">
          <div className="h-64 rounded-2xl bg-[#0E1016]" />
          <div className="h-64 rounded-2xl bg-[#0E1016]" />
          <div className="h-64 rounded-2xl bg-[#0E1016]" />
        </div>
      ) : loom ? (
        <>
          {/* Live Explanation Strip (Updates dynamically on Hover / Click) */}
          <div
            data-testid="loom-explanation"
            className="mb-6 flex items-start sm:items-center gap-2.5 rounded-2xl bg-[#0E1016] px-4 py-3 text-xs text-[#D5D0C6]"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#34D399] shrink-0 mt-0.5 sm:mt-0" />
            <span className="leading-relaxed">{explanationText}</span>
          </div>

          {/* DESKTOP (>= lg): 3-Column Interactive Graph with Animated SVG Connections */}
          <div ref={stageRef} className="hidden lg:block relative" data-loom-desktop="true">
            <svg
              ref={svgRef}
              className="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
              style={{ zIndex: 1 }}
              aria-hidden="true"
            />

            <div className="ps-loom-grid relative" style={{ zIndex: 2 }}>
              {/* LEFT: SEED SIGNALS */}
              <div className="space-y-3">
                <p className="font-mono text-[9.5px] uppercase tracking-[0.2em] mb-3 text-[#D8BE94]">
                  {seedColumnLabel}
                </p>
                {loom.seeds.map((s) => renderSeedCard(s, false))}
              </div>

              {/* CENTER: RESONANCE GENES */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between mb-3">
                  <p className="font-mono text-[9.5px] uppercase tracking-[0.2em] text-[#34D399]">
                    Resonance Genes
                  </p>
                  {activeGeneId && (
                    <button
                      type="button"
                      onClick={() => setActiveGeneId(null)}
                      className="font-mono text-[9px] text-[#A8A39A] hover:text-[#F4F0E8] cursor-pointer"
                    >
                      All
                    </button>
                  )}
                </div>
                <div className="flex flex-col gap-2.5">
                  {loom.genes.map((g) => renderGeneChip(g, true))}
                </div>
              </div>

              {/* RIGHT: FILTERABLE UNOWNED RECOMMENDATIONS */}
              <div className="space-y-3.5">
                <div className="flex items-center justify-between mb-3">
                  <p className="font-mono text-[9.5px] uppercase tracking-[0.2em] text-[#F4F0E8]">
                    {activeGeneId
                      ? `Filtered Picks (${visibleRecs.length})`
                      : `Recommended Titles (${visibleRecs.length})`}
                  </p>
                </div>
                {visibleRecs.length > 0 ? (
                  visibleRecs.map((rec) => renderRecCard(rec, true))
                ) : (
                  <div className="rounded-2xl bg-[#0E1016] p-6 text-xs text-[#A8A39A]">
                    No titles matched this gene filter. Click{" "}
                    <button
                      type="button"
                      onClick={() => setActiveGeneId(null)}
                      className="text-[#34D399] underline cursor-pointer"
                    >
                      All Genes
                    </button>{" "}
                    to view all picks.
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* MOBILE / TABLET (< lg): Clean Vertical Experience (No Overlapping SVG Lines) */}
          <div className="lg:hidden space-y-6" data-loom-mobile="true">
            <div className="space-y-2.5">
              <p className="font-mono text-[9.5px] uppercase tracking-[0.2em] text-[#D8BE94]">
                {seedColumnLabel}
              </p>
              <div className="flex gap-3 overflow-x-auto no-scrollbar snap-x snap-mandatory pb-1">
                {loom.seeds.map((s) => renderSeedCard(s, true))}
              </div>
            </div>

            <div className="space-y-2.5">
              <p className="font-mono text-[9.5px] uppercase tracking-[0.2em] text-[#34D399]">
                Filter by Resonance Gene
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  aria-pressed={!activeGeneId}
                  onClick={() => {
                    setActiveGeneId(null);
                    setLockedSeedKey(null);
                  }}
                  className={cn(
                    "rounded-full px-3.5 py-2 font-mono text-[10px] cursor-pointer transition-colors",
                    !activeGeneId
                      ? "bg-[#F4F0E8] text-[#060709] font-semibold"
                      : "bg-[#151822] text-[#A8A39A]"
                  )}
                >
                  All ({loom.recs.length})
                </button>
                {loom.genes.map((g) => renderGeneChip(g, false))}
              </div>
            </div>

            <div className="space-y-3">
              <p className="font-mono text-[9.5px] uppercase tracking-[0.2em] text-[#F4F0E8]">
                Recommended Titles ({visibleRecs.length})
              </p>
              {visibleRecs.map((rec) => renderRecCard(rec, false))}
            </div>
          </div>
        </>
      ) : null}
    </section>
  );
}
