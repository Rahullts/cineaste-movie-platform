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
import { isTvSeries } from "@/lib/media-identity";
import { getMovieLanguageLabel } from "@/lib/library-metadata";
import { cn, formatYear } from "@/lib/utils";
import type {
  LoomGene,
  LoomRecommendation,
  LoomSeed,
  TasteLoomData,
} from "@/lib/updated-rewatch-service";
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
 * BAND 03 — "BECAUSE YOU WATCHED" (Symmetrical 1-to-1 Taste Graph)
 * - Strictly 1 matched unowned recommendation per active seed (e.g., 4 seeds → 4 recs).
 * - Equal-height cards across both columns; Resonance Genes vertically centered.
 * - Minimal clean SVG routes: strictly 1 curve per Seed→Gene and 1 curve per Gene→Rec
 *   (no tangled multi-line spaghetti).
 * - Full support for Hollywood AND Tamil, Telugu, Kannada, Malayalam & Hindi cinema.
 * - Clean vertical stacked layout on mobile (< lg).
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
      return loom.recs.filter(
        (r) => r.primaryGeneId === activeGeneId || r.geneIds.includes(activeGeneId)
      );
    }
    if (lockedSeedKey) {
      return loom.recs.filter((r) => r.primarySeedKey === lockedSeedKey);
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
      for (const r of loom.recs) {
        if (r.primarySeedKey === activeFocus.id) {
          litRecs.add(r.key);
          litGenes.add(r.primaryGeneId);
        }
      }
      if (litGenes.size === 0) {
        for (const g of loom.genes) {
          if (g.seedKeys.includes(activeFocus.id)) litGenes.add(g.id);
        }
      }
    } else if (activeFocus.type === "gene") {
      litGenes.add(activeFocus.id);
      for (const r of loom.recs) {
        if (r.primaryGeneId === activeFocus.id || r.geneIds.includes(activeFocus.id)) {
          litRecs.add(r.key);
          litSeeds.add(r.primarySeedKey);
        }
      }
    } else if (activeFocus.type === "rec") {
      litRecs.add(activeFocus.id);
      const r = loom.recs.find((x) => x.key === activeFocus.id);
      if (r) {
        litGenes.add(r.primaryGeneId);
        litSeeds.add(r.primarySeedKey);
      }
    }
    return { litSeeds, litGenes, litRecs };
  }, [loom, activeFocus]);

  // Draw MINIMAL, SYMMETRICAL 1-to-1 Bezier routes: Seed[i] → primaryGene → Rec[i]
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
    const drawnLeft = new Set<string>();
    let html =
      '<defs><filter id="ps-photon-glow"><feGaussianBlur stdDeviation="2" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>';

    visibleRecs.forEach((rec, idx) => {
      const sDot = stage.querySelector(
        `[data-loom-desktop] [data-loom-type="seed"][data-loom-id="${rec.primarySeedKey}"] .dot-r`
      );
      const gDotL = stage.querySelector(
        `[data-loom-desktop] [data-loom-type="gene"][data-loom-id="${rec.primaryGeneId}"] .dot-l`
      );
      const gDotR = stage.querySelector(
        `[data-loom-desktop] [data-loom-type="gene"][data-loom-id="${rec.primaryGeneId}"] .dot-r`
      );
      const rDot = stage.querySelector(
        `[data-loom-desktop] [data-loom-type="rec"][data-loom-id="${rec.key}"] .dot-l`
      );

      // Left branch: Seed → primaryGene (strictly 1 clean curve per seed!)
      const leftKey = `${rec.primarySeedKey}->${rec.primaryGeneId}`;
      if (sDot && gDotL && !drawnLeft.has(leftKey)) {
        drawnLeft.add(leftKey);
        const sRect = sDot.getBoundingClientRect();
        const gRect = gDotL.getBoundingClientRect();
        const x1 = sRect.left + sRect.width / 2 - sr.left;
        const y1 = sRect.top + sRect.height / 2 - sr.top;
        const x2 = gRect.left + gRect.width / 2 - sr.left;
        const y2 = gRect.top + gRect.height / 2 - sr.top;
        const cx = x1 + (x2 - x1) * 0.5;
        const d = `M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${cx.toFixed(1)} ${y1.toFixed(1)}, ${cx.toFixed(1)} ${y2.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`;
        const isLit = Boolean(activeFocus && litSeeds.has(rec.primarySeedKey) && litGenes.has(rec.primaryGeneId));
        const isDim = Boolean(activeFocus && !isLit);
        const pid = `ps-sg-${idx}`;
        html += `<path id="${pid}" d="${d}" fill="none" stroke="${isLit ? "#D8BE94" : "#F4F0E8"}" stroke-opacity="${isLit ? 0.92 : isDim ? 0.08 : 0.28}" stroke-width="${isLit ? 2 : 1.25}"/>`;
        if (isLit || !activeFocus) {
          html += `<circle r="${isLit ? 2.6 : 2}" fill="#D8BE94" filter="url(#ps-photon-glow)"><animateMotion dur="${isLit ? "1.9s" : "3.6s"}" repeatCount="indefinite"><mpath href="#${pid}"/></animateMotion></circle>`;
        }
      }

      // Right branch: primaryGene → Rec (strictly 1 clean curve per rec!)
      if (gDotR && rDot) {
        const gRect = gDotR.getBoundingClientRect();
        const rRect = rDot.getBoundingClientRect();
        const x1 = gRect.left + gRect.width / 2 - sr.left;
        const y1 = gRect.top + gRect.height / 2 - sr.top;
        const x2 = rRect.left + rRect.width / 2 - sr.left;
        const y2 = rRect.top + rRect.height / 2 - sr.top;
        const cx = x1 + (x2 - x1) * 0.5;
        const d = `M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${cx.toFixed(1)} ${y1.toFixed(1)}, ${cx.toFixed(1)} ${y2.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`;
        const isLit = Boolean(activeFocus && litGenes.has(rec.primaryGeneId) && litRecs.has(rec.key));
        const isDim = Boolean(activeFocus && !isLit);
        const pid = `ps-gr-${idx}`;
        html += `<path id="${pid}" d="${d}" fill="none" stroke="#34D399" stroke-opacity="${isLit ? 0.95 : isDim ? 0.08 : 0.34}" stroke-width="${isLit ? 2.1 : 1.35}"/>`;
        if (isLit || !activeFocus) {
          html += `<circle r="${isLit ? 2.8 : 2}" fill="#34D399" filter="url(#ps-photon-glow)"><animateMotion dur="${isLit ? "1.8s" : "3.4s"}" repeatCount="indefinite"><mpath href="#${pid}"/></animateMotion></circle>`;
        }
      }
    });

    svg.innerHTML = html;
  }, [loom, activeFocus, litSets, visibleRecs]);

  React.useEffect(() => {
    const raf = window.requestAnimationFrame(drawThreads);
    const t = window.setTimeout(drawThreads, 140);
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
    loom?.seedMode === "public"
      ? "Trending & Global Cinema"
      : loom?.seedMode === "watchlist"
        ? "Based on Your Watchlist"
        : loom?.seedMode === "mixed"
          ? "Because You Watched & Saved"
          : "Because You Watched";

  const seedColumnLabel =
    loom?.seedMode === "public"
      ? `Featured Spotlights · 50/50 IN & Global (${loom?.seeds.length || 0})`
      : loom?.seedMode === "watchlist"
        ? `Seed Signals · Watchlist (${loom?.seeds.length || 0})`
        : loom?.seedMode === "mixed"
          ? `Seed Signals · Mixed (${loom?.seeds.length || 0})`
          : `Seed Signals · Watched (${loom?.seeds.length || 0})`;

  const explanationText = (() => {
    if (!loom) return "";
    if (activeFocus?.type === "gene") {
      const g = loom.genes.find((x) => x.id === activeFocus.id);
      if (g) {
        return `${g.label} links ${g.seedTitles.slice(0, 3).join(", ")} to ${g.recCount} matched ${g.recCount === 1 ? "pick" : "picks"}.`;
      }
    }
    if (activeFocus?.type === "seed") {
      const r = loom.recs.find((x) => x.primarySeedKey === activeFocus.id);
      if (r) return r.reason;
      const s = loom.seeds.find((x) => x.key === activeFocus.id);
      if (s) return `${s.item.title} · ${s.genres.join(" · ") || "Library seed"}.`;
    }
    if (activeFocus?.type === "rec") {
      const r = loom.recs.find((x) => x.key === activeFocus.id);
      if (r) return r.reason;
    }
    if (loom.seedMode === "public") {
      return "Public discovery balancing Indian & international cinema — save titles to Watchlist or mark them Watched to personalize this graph.";
    }
    const crossTxt = loom.crossLanguageLabel
      ? ` · Cross-language pick: ${loom.crossLanguageLabel}`
      : "";
    return `1-to-1 matched picks powered by ${loom.engineVersion || "cineaste-hybrid-v3"} across director, composer, storytelling, trending & OTT signals${crossTxt}.`;
  })();

  const hasFilter = Boolean(activeGeneId || lockedSeedKey);

  const renderSeedCard = (seed: LoomSeed, compactMobile = false) => {
    const enriched = enrichMovie(seed.item);
    const ext = getVerifiedExternalRatings(enriched);
    const yr = formatYear(enriched.release_date || enriched.first_air_date);
    const lang = enriched.original_language
      ? getMovieLanguageLabel(enriched.original_language) ||
        enriched.original_language.toUpperCase()
      : "";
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
          "ps-loom-node group relative flex items-center gap-3 rounded-2xl px-3 py-2.5 h-[94px] cursor-pointer transition-all",
          compactMobile ? "w-[248px] shrink-0 snap-start" : "w-full",
          isDimmed("seed", seed.key) && !compactMobile && "ps-loom-dim",
          isLocked ? "bg-[#1C202E]" : "bg-[#0E1016] hover:bg-[#151822]"
        )}
        style={{
          boxShadow: isLocked
            ? "0 0 0 1px rgba(216,190,148,0.45), 0 14px 36px -12px rgba(0,0,0,0.8)"
            : "0 12px 30px -10px rgba(0,0,0,0.72)",
        }}
      >
        <div className="w-[48px] h-[72px] shrink-0 overflow-hidden rounded-lg bg-[#151822]">
          {getPoster(enriched, 154) && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={getPoster(enriched, 154) || ""}
              alt={enriched.title}
              className="h-full w-full object-cover"
            />
          )}
        </div>
        <div className="min-w-0 flex-1 flex flex-col justify-between h-[72px] py-0.5">
          <div className="flex items-center gap-1.5 min-w-0">
            <span
              className={cn(
                "rounded-full px-1.5 py-0.5 font-mono text-[8.5px] uppercase tracking-[0.08em] shrink-0",
                seed.source === "public"
                  ? "bg-[#60A5FA]/15 text-[#93C5FD]"
                  : isSourceWatched
                    ? "bg-[#34D399]/15 text-[#34D399]"
                    : "bg-[#D8BE94]/15 text-[#D8BE94]"
              )}
            >
              {seed.source === "public" ? "Trending" : isSourceWatched ? "Watched" : "Watchlist"}
            </span>
            <span className="font-mono text-[9px] text-[#6E6A63] truncate tabular-nums">
              {isTvSeries(enriched) ? "TV" : "Film"}
              {yr ? ` · ${yr}` : ""}
              {lang && lang !== "English" ? ` · ${lang}` : ""}
            </span>
          </div>
          <p className="font-heading text-[13.5px] font-semibold text-[#F4F0E8] truncate leading-tight">
            {enriched.title}
          </p>
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[9.5px] text-[#A8A39A] truncate tabular-nums">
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
          "ps-loom-node relative rounded-full px-4 h-[42px] flex items-center justify-between gap-2.5 font-mono text-[10px] cursor-pointer tabular-nums transition-all",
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
          title={`${g.recCount} matched ${g.recCount === 1 ? "pick" : "picks"}`}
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
          "ps-loom-node relative flex items-center gap-3.5 rounded-2xl px-3.5 py-2.5 h-[106px] bg-[#151822] hover:bg-[#191D29] transition-all",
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
          className="w-[56px] h-[84px] shrink-0 overflow-hidden rounded-xl bg-[#0E1016] cursor-pointer"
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

        <div className="flex min-w-0 flex-1 flex-col justify-between h-[84px]">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 font-mono text-[9.5px] text-[#A8A39A] tabular-nums whitespace-nowrap overflow-hidden">
              <span className="shrink-0">{isTvSeries(enriched) ? "TV" : "Film"}</span>
              <span className="shrink-0">· {yr}</span>
              <span className="shrink-0">{`· ${lang}`}</span>
              {rec.isCrossLanguage && (
                <Globe2
                  className="w-3 h-3 text-[#D8BE94] shrink-0"
                  aria-label="Cross-language pick"
                />
              )}
              {ext.imdb && (
                <span className="text-[#D8BE94] font-medium shrink-0">
                  IMDb {ext.imdb.formatted}
                </span>
              )}
              {rec.marketBadges && rec.marketBadges[0] && (
                <span className="text-[#93C5FD] truncate hidden sm:inline">
                  · {rec.marketBadges[0]}
                </span>
              )}
            </div>

            <h3
              onClick={() => onOpenDetail(enriched)}
              className="font-heading text-[15px] sm:text-[16px] font-bold tracking-tight text-[#F4F0E8] truncate mt-0.5 cursor-pointer hover:text-[#D8BE94] transition-colors leading-snug"
            >
              {enriched.title}
            </h3>

            <p className="font-sans text-[11px] leading-snug text-[#34D399] truncate">
              {rec.reason}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onSaveToWatchlist(enriched)}
              data-testid="loom-save-btn"
              className={cn(
                "inline-flex h-7 items-center gap-1.5 rounded-full px-3 font-sans text-[11px] font-semibold cursor-pointer transition-colors whitespace-nowrap",
                isSaved
                  ? "bg-[#34D399]/20 text-[#34D399] hover:bg-[#34D399]/28"
                  : "bg-[#F4F0E8] text-[#060709] hover:bg-white"
              )}
            >
              {isSaved ? <Check className="w-3 h-3" /> : <Bookmark className="w-3 h-3" />}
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
                "inline-flex h-7 w-7 items-center justify-center rounded-full cursor-pointer transition-colors shrink-0",
                isFav
                  ? "bg-[#F43F5E]/20 text-[#F43F5E]"
                  : "bg-[#1C202E] text-[#A8A39A] hover:text-[#F4F0E8] hover:bg-[#24293A]"
              )}
            >
              <Heart className={cn("w-3 h-3", isFav && "fill-current")} />
            </button>

            <button
              type="button"
              onClick={() => onOpenDetail(enriched)}
              className="h-7 rounded-full px-2.5 font-sans text-[11px] text-[#A8A39A] hover:text-[#F4F0E8] bg-[#1C202E] hover:bg-[#24293A] cursor-pointer transition-colors whitespace-nowrap"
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
      className="relative mx-auto max-w-[1440px] px-4 sm:px-8 lg:px-12 pt-14 sm:pt-16 pb-12"
    >
      <div className="flex flex-wrap items-end justify-between gap-4 mb-5">
        <div className="min-w-0">
          <p className="font-mono text-[10px] uppercase tracking-[0.24em] text-[#6E6A63]">
            <span className="text-[#34D399]">03</span> &middot;{" "}
            {loom?.seedMode === "public"
              ? "CURATED GLOBAL & INDIAN"
              : loom?.seedMode === "watchlist"
                ? "FROM YOUR WATCHLIST"
                : "BECAUSE YOU WATCHED"}
          </p>
          <h2 className="font-heading text-3xl sm:text-4xl font-bold tracking-tight text-[#F4F0E8] leading-[1.06] mt-1">
            {headingText}
          </h2>
          <p className="mt-1.5 font-sans text-xs sm:text-sm text-[#A8A39A]">
            Symmetrical 1-to-1 Seed &rarr; Resonance Gene &rarr; Recommendation graph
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
          <div className="h-80 rounded-2xl bg-[#0E1016]" />
          <div className="h-44 lg:self-center rounded-2xl bg-[#0E1016]" />
          <div className="h-80 rounded-2xl bg-[#0E1016]" />
        </div>
      ) : loom ? (
        <>
          {/* Live Explanation Strip */}
          <div
            data-testid="loom-explanation"
            className="mb-5 flex items-start sm:items-center gap-2.5 rounded-2xl bg-[#0E1016] px-4 py-2.5 text-xs text-[#D5D0C6]"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#34D399] shrink-0 mt-0.5 sm:mt-0" />
            <span className="leading-relaxed">{explanationText}</span>
          </div>

          {/* DESKTOP (>= lg): Symmetrical Equal-Height 4 → Centered Genes → 4 */}
          <div ref={stageRef} className="hidden lg:block relative" data-loom-desktop="true">
            <svg
              ref={svgRef}
              className="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
              style={{ zIndex: 1 }}
              aria-hidden="true"
            />

            <div className="ps-loom-grid relative" style={{ zIndex: 2 }}>
              {/* LEFT: EQUAL-HEIGHT SEED SIGNALS */}
              <div className="flex flex-col gap-2.5">
                <p className="font-mono text-[9.5px] uppercase tracking-[0.2em] text-[#D8BE94] mb-0.5">
                  {seedColumnLabel}
                </p>
                {loom.seeds.map((s) => renderSeedCard(s, false))}
              </div>

              {/* CENTER: VERTICALLY CENTERED RESONANCE GENES */}
              <div className="flex flex-col justify-center gap-2.5 py-4">
                <div className="flex items-center justify-between mb-0.5">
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

              {/* RIGHT: EQUAL-HEIGHT 1-TO-1 MATCHED RECOMMENDATIONS */}
              <div className="flex flex-col gap-2.5">
                <p className="font-mono text-[9.5px] uppercase tracking-[0.2em] text-[#F4F0E8] mb-0.5">
                  {activeGeneId || lockedSeedKey
                    ? `Filtered Picks (${visibleRecs.length})`
                    : `Matched Picks (${visibleRecs.length})`}
                </p>
                {visibleRecs.length > 0 ? (
                  visibleRecs.map((rec) => renderRecCard(rec, true))
                ) : (
                  <div className="rounded-2xl bg-[#0E1016] p-6 text-xs text-[#A8A39A]">
                    No titles matched this filter. Click{" "}
                    <button
                      type="button"
                      onClick={() => {
                        setActiveGeneId(null);
                        setLockedSeedKey(null);
                      }}
                      className="text-[#34D399] underline cursor-pointer"
                    >
                      All Picks
                    </button>{" "}
                    to restore all matches.
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* MOBILE / TABLET (< lg): Clean Vertical Experience */}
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
                    "rounded-full px-3.5 h-[38px] font-mono text-[10px] cursor-pointer transition-colors",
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
                Matched Picks ({visibleRecs.length})
              </p>
              {visibleRecs.map((rec) => renderRecCard(rec, false))}
            </div>
          </div>
        </>
      ) : null}
    </section>
  );
}
