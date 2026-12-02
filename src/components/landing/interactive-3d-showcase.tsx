"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowRight,
  Bookmark,
  Compass,
  Link2,
  Loader2,
  Sparkles,
  Wand2,
} from "lucide-react";
import { ProxiedImage } from "@/components/ui/proxied-image";
import { CinemaPrismCanvas, type PetalPaletteKey } from "./cinema-prism-canvas";

export interface LandingFilm {
  id: number;
  title: string;
  year: string;
  tag: string;
  language: string;
  poster: string;
  backdrop: string;
  matchReason: string;
  palette: PetalPaletteKey;
}

export const SHOWCASE_FILMS: LandingFilm[] = [
  {
    id: 157336,
    title: "Interstellar",
    year: "2014",
    tag: "Mind-Bending Sci-Fi",
    language: "English",
    poster: "/api/image?path=%2FgEU2QniE6E77NI6lCU6MxlNBvIx.jpg&w=w500",
    backdrop: "/api/image?path=%2FxJHokMbljvjADYdit5fK5VQsXEG.jpg&w=w1280",
    matchReason: "Matched from saved Sci-Fi video essay • 169m",
    palette: "emerald",
  },
  {
    id: 335984,
    title: "Blade Runner 2049",
    year: "2017",
    tag: "Neo-Noir Classic",
    language: "English",
    poster: "/api/image?path=%2Fgajva2L0rPYkEWjzgFlBXCAVBE5.jpg&w=w500",
    backdrop: "/api/image?path=%2FilRyAZwNGoA9NcnMe09j8MNE90I.jpg&w=w1280",
    matchReason: "Luminous Nocturne Affinity • 9.4 Personal",
    palette: "violet",
  },
  {
    id: 693134,
    title: "Dune: Part Two",
    year: "2024",
    tag: "Mythic Visual Odyssey",
    language: "English",
    poster: "/api/image?path=%2F1pdfLvkbY9ohJlCjQH2CZjjYVvJ.jpg&w=w500",
    backdrop: "/api/image?path=%2FxOMo8BRK7PfcJv9JCnx7s520gh0.jpg&w=w1280",
    matchReason: "Queued from Denis Villeneuve Collection",
    palette: "amber",
  },
  {
    id: 872585,
    title: "Oppenheimer",
    year: "2023",
    tag: "Historical Portrait",
    language: "English",
    poster: "/api/image?path=%2F8Gxv8gSFCU0XGDykEGv7zR1n2ua.jpg&w=w500",
    backdrop: "/api/image?path=%2Ffm6KqXpk3M2HVveHwCrBSSBaO0V.jpg&w=w1280",
    matchReason: "Logged Screening • IMAX 70mm Diary Note",
    palette: "rose",
  },
  {
    id: 414906,
    title: "The Batman",
    year: "2022",
    tag: "Rainy Detective Noir",
    language: "English",
    poster: "/api/image?path=%2F74xTEgt7R36Fpooo50r9T25onhq.jpg&w=w500",
    backdrop: "/api/image?path=%2Fb0PlSFdDwbyK0cf5RxwDpaOJQvQ.jpg&w=w1280",
    matchReason: "Noir & Labyrinth Vault Shelf",
    palette: "violet",
  },
  {
    id: 76341,
    title: "Mad Max: Fury Road",
    year: "2015",
    tag: "High-Velocity Kinetic",
    language: "English",
    poster: "/api/image?path=%2F8tZYtuWezp8JbcsvHYO0O46tFbo.jpg&w=w500",
    backdrop: "/api/image?path=%2FnlCHUWjY9XWbuEUQauCBgnY8ymF.jpg&w=w1280",
    matchReason: "Favorite Cinematography Study",
    palette: "amber",
  },
];

interface Tilt3DCardProps {
  children: React.ReactNode;
  className?: string;
  maxTilt?: number;
}

/**
 * Interactive pointer-tracking 3D depth card with white specular sheen.
 * Respects reduced-motion and leaves clean resting elevation when blurred.
 */
export function Tilt3DCard({ children, className = "", maxTilt = 10 }: Tilt3DCardProps) {
  const cardRef = React.useRef<HTMLDivElement | null>(null);
  const [tiltStyle, setTiltStyle] = React.useState<{
    transform: string;
    glowX: number;
    glowY: number;
    active: boolean;
  }>({
    transform: "perspective(1000px) rotateX(0deg) rotateY(0deg) scale3d(1,1,1)",
    glowX: 50,
    glowY: 30,
    active: false,
  });

  const handleMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "touch") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (document.documentElement.classList.contains("reduce-motion")) return;

    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const px = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)));
    const py = Math.max(0, Math.min(1, (e.clientY - rect.top) / Math.max(1, rect.height)));
    const rx = (0.5 - py) * maxTilt * 2;
    const ry = (px - 0.5) * maxTilt * 2;

    setTiltStyle({
      transform: `perspective(1000px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) scale3d(1.02,1.02,1.02)`,
      glowX: Math.round(px * 100),
      glowY: Math.round(py * 100),
      active: true,
    });
  };

  const handleLeave = () => {
    setTiltStyle((prev) => ({
      ...prev,
      transform: "perspective(1000px) rotateX(0deg) rotateY(0deg) scale3d(1,1,1)",
      active: false,
    }));
  };

  return (
    <div
      ref={cardRef}
      onPointerMove={handleMove}
      onPointerLeave={handleLeave}
      style={{ transform: tiltStyle.transform }}
      className={`relative transition-transform duration-300 ease-out will-change-transform ${className}`}
    >
      {children}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-[inherit] transition-opacity duration-300"
        style={{
          opacity: tiltStyle.active ? 1 : 0,
          background: `radial-gradient(circle at ${tiltStyle.glowX}% ${tiltStyle.glowY}%, rgba(255,255,255,0.22), transparent 58%)`,
        }}
      />
    </div>
  );
}

interface Hero3DStageProps {
  onLaunchAuth: (mode: "signin" | "signup") => void;
}

/**
 * Hero right composition: combines real-time 3D Crystal Prism model +
 * interactive CSS preserve-3d stacked movie archive + frosted 3D white dock.
 */
export function Hero3DStage({ onLaunchAuth }: Hero3DStageProps) {
  const [activeIdx, setActiveIdx] = React.useState(0);
  const heroSet = React.useMemo(() => SHOWCASE_FILMS.slice(0, 4), []);
  const activeFilm = heroSet[activeIdx] || heroSet[0];

  return (
    <div className="relative landing-perspective">
      {/* Chromatic Color-Petal Aura Layers */}
      <div className="landing-petal-stage pointer-events-none absolute -inset-6 sm:-inset-10">
        <div className="landing-color-petal landing-petal-spectrum-a landing-float-ambient absolute -top-4 -right-4 w-72 h-72 sm:w-88 sm:h-88 opacity-70" />
        <div className="landing-color-petal landing-petal-spectrum-b landing-float-ambient-alt absolute -bottom-8 left-4 w-64 h-64 opacity-75" />
      </div>

      {/* Main Frosted Glassmorphic 3D Stage Frame */}
      <div className="relative landing-glass-card rounded-[30px] p-3.5 sm:p-5 overflow-hidden">
        {/* Top stage bar */}
        <div className="relative z-10 flex items-center justify-between gap-2 pb-2.5">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-black/45 backdrop-blur-md text-[11px] font-semibold text-white">
            <span className="w-2 h-2 rounded-full bg-[#00D878]" />
            <span>3D SPATIAL ARCHIVE • LIVE STAGE</span>
          </div>
          <span className="text-[11px] font-medium text-white/80 tabular-nums">
            {activeIdx + 1} / {heroSet.length} Focus
          </span>
        </div>

        {/* Center 3D Diorama: Interactive 3D Crystal Prism + Stacked 3D Film Cards */}
        <div className="relative grid grid-cols-1 sm:grid-cols-12 gap-3.5 items-center py-1.5">
          {/* Left half of Stage: Interactive 3D Crystal Model */}
          <div className="sm:col-span-5 relative h-[230px] sm:h-[290px] rounded-2xl bg-black/40 overflow-hidden">
            <CinemaPrismCanvas palette={activeFilm.palette} className="w-full h-full" />
          </div>

          {/* Right half of Stage: Interactive 3D Layered Poster Fan */}
          <div className="sm:col-span-7 landing-preserve-3d">
            <div className="grid grid-cols-2 gap-3">
              {heroSet.map((film, idx) => {
                const isSelected = idx === activeIdx;
                return (
                  <button
                    key={film.id}
                    type="button"
                    onClick={() => setActiveIdx(idx)}
                    className={`group text-left rounded-2xl p-1.5 transition-all duration-300 cursor-pointer ${
                      isSelected
                        ? "bg-white text-[#090D16] shadow-[0_24px_48px_-12px_rgba(255,255,255,0.34)] -translate-y-1 scale-[1.02]"
                        : "bg-white/[0.06] hover:bg-white/[0.12] text-white"
                    }`}
                  >
                    <div className="relative aspect-[2/3] w-full rounded-xl overflow-hidden bg-[#101320]">
                      <ProxiedImage
                        src={film.poster}
                        alt={film.title}
                        fetchPriority={idx === 0 ? "high" : undefined}
                        loading="eager"
                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                      <div className="absolute inset-x-0 bottom-0 p-2 bg-gradient-to-t from-black/85 via-black/35 to-transparent">
                        <span
                          className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            isSelected ? "bg-[#00D878] text-black" : "bg-black/75 text-white"
                          }`}
                        >
                          {film.year}
                        </span>
                      </div>
                    </div>
                    <div className="px-1 pt-2 pb-0.5">
                      <p
                        className={`font-heading text-xs font-bold truncate ${
                          isSelected ? "text-[#090D16]" : "text-white"
                        }`}
                      >
                        {film.title}
                      </p>
                      <p
                        className={`text-[10px] truncate ${
                          isSelected ? "text-slate-600 font-medium" : "text-white/70"
                        }`}
                      >
                        {film.tag}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Foreground Sculptural "3D White" Frosted Alabaster Conversion Dock */}
        <div className="relative z-10 mt-4 landing-white-3d rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0 space-y-0.5">
            <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-emerald-700">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Focused Film • {activeFilm.title}</span>
            </div>
            <p className="text-xs sm:text-[13px] font-medium text-slate-700 leading-snug">
              {activeFilm.matchReason}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Link
              href={`/movie/${activeFilm.id}`}
              className="min-h-[38px] px-3.5 rounded-full bg-slate-900/10 hover:bg-slate-900/15 text-[#090D16] text-xs font-semibold inline-flex items-center gap-1 transition"
            >
              <span>Inspect</span>
            </Link>
            <button
              type="button"
              onClick={() => onLaunchAuth("signup")}
              className="min-h-[38px] px-4 rounded-full bg-[#090D16] hover:bg-black text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-md transition cursor-pointer"
            >
              <Bookmark className="w-3.5 h-3.5 text-[#00D878]" />
              <span>Save to Vault</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

interface PetalPreset {
  key: PetalPaletteKey;
  title: string;
  subtitle: string;
  swatchClass: string;
  chipQuery: string;
  films: LandingFilm[];
}

const PETAL_PRESETS: PetalPreset[] = [
  {
    key: "emerald",
    title: "Cosmos & Time",
    subtitle: "Grand sci-fi worlds, existential journeys & IMAX spectacles.",
    swatchClass: "from-[#00D878] to-[#38BDF8]",
    chipQuery: "Mind-bending sci-fi space odyssey",
    films: [SHOWCASE_FILMS[0], SHOWCASE_FILMS[2], SHOWCASE_FILMS[3]],
  },
  {
    key: "violet",
    title: "Neon & Labyrinth",
    subtitle: "Rain-slicked detectives, synth horizons & layered mysteries.",
    swatchClass: "from-[#A855F7] to-[#38BDF8]",
    chipQuery: "Atmospheric neo-noir cyberpunk mystery",
    films: [SHOWCASE_FILMS[1], SHOWCASE_FILMS[4], SHOWCASE_FILMS[0]],
  },
  {
    key: "amber",
    title: "Kinetic Velocity",
    subtitle: "Precision filmmaking, desert mythology & relentless momentum.",
    swatchClass: "from-[#FBBF24] to-[#FB7185]",
    chipQuery: "High adrenaline desert spectacle",
    films: [SHOWCASE_FILMS[5], SHOWCASE_FILMS[2], SHOWCASE_FILMS[3]],
  },
  {
    key: "rose",
    title: "World & Regional Soul",
    subtitle: "Indian New Wave, Korean thrillers & acclaimed global cinema.",
    swatchClass: "from-[#FB7185] to-[#A855F7]",
    chipQuery: "Acclaimed Tamil & Malayalam cinema",
    films: [SHOWCASE_FILMS[3], SHOWCASE_FILMS[1], SHOWCASE_FILMS[4]],
  },
];

interface InteractiveColorPetalShowcaseProps {
  onLaunchAuth: (mode: "signin" | "signup") => void;
}

/**
 * Act III: Color-Petal Mood Selector + Live AI Vibe / Link Capture Simulator
 * wired smoothly to Cineaste's existing /api/tmdb backend.
 */
export function InteractiveColorPetalShowcase({
  onLaunchAuth,
}: InteractiveColorPetalShowcaseProps) {
  const [selectedKey, setSelectedKey] = React.useState<PetalPaletteKey>("emerald");
  const [promptInput, setPromptInput] = React.useState("Atmospheric Tamil cinema");
  const [liveFilms, setLiveFilms] = React.useState<LandingFilm[] | null>(null);
  const [interpretation, setInterpretation] = React.useState<string | null>(null);
  const [isQuerying, setIsQuerying] = React.useState(false);

  const activePreset =
    PETAL_PRESETS.find((p) => p.key === selectedKey) || PETAL_PRESETS[0];

  const displayedFilms = liveFilms && liveFilms.length > 0 ? liveFilms : activePreset.films;

  const runLivePreview = async (queryText: string, forceKey?: PetalPaletteKey) => {
    const clean = queryText.trim();
    if (!clean) {
      setLiveFilms(null);
      setInterpretation(null);
      return;
    }
    setIsQuerying(true);
    try {
      const res = await fetch("/api/tmdb", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "ai_search", query: clean }),
      });
      if (!res.ok) throw new Error("Catalog lookup unavailable");
      const data = await res.json();
      const rawResults = Array.isArray(data?.results) ? data.results : [];
      const mapped: LandingFilm[] = rawResults
        .filter((m: any) => m?.poster_path && m?.title)
        .slice(0, 3)
        .map((m: any) => ({
          id: Number(m.tmdb_id || m.id),
          title: String(m.title),
          year: m.release_date ? String(m.release_date).slice(0, 4) : "Featured",
          tag: clean.length > 26 ? `${clean.slice(0, 24)}...` : clean,
          language: String(m.original_language || "global").toUpperCase(),
          poster: `/api/image?path=${encodeURIComponent(m.poster_path)}&w=w500`,
          backdrop: m.backdrop_path
            ? `/api/image?path=${encodeURIComponent(m.backdrop_path)}&w=w1280`
            : "",
          matchReason: data.interpretation || `Matched via Cineaste Live Index`,
          palette: forceKey || selectedKey,
        }));

      if (mapped.length > 0) {
        setLiveFilms(mapped);
        setInterpretation(data.interpretation || `Showing live matches for "${clean}"`);
      } else {
        setLiveFilms(null);
        setInterpretation(`Curated matches ready inside Cineaste for "${clean}".`);
      }
    } catch {
      setLiveFilms(null);
      setInterpretation(`Curated highlight matches for "${clean}" — sign in to save & explore all.`);
    } finally {
      setIsQuerying(false);
    }
  };

  return (
    <div className="relative landing-petal-stage">
      {/* Dynamic Spectral Petals reacting to selected mood */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute -top-12 left-1/2 -translate-x-1/2 w-[540px] h-[280px] rounded-full blur-[95px] opacity-35 transition-all duration-700 bg-gradient-to-r ${activePreset.swatchClass}`}
      />

      <div className="relative z-10 space-y-8">
        {/* 4 Color Petal Mood Triggers */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          {PETAL_PRESETS.map((preset) => {
            const isActive = preset.key === selectedKey;
            return (
              <button
                key={preset.key}
                type="button"
                onClick={() => {
                  setSelectedKey(preset.key);
                  setLiveFilms(null);
                  setInterpretation(null);
                  setPromptInput(preset.chipQuery);
                }}
                className={`group text-left rounded-2xl p-4 transition-all duration-300 cursor-pointer ${
                  isActive
                    ? "landing-white-3d scale-[1.02]"
                    : "landing-glass-card hover:bg-white/[0.08] text-white"
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-2.5">
                  <span
                    className={`w-7 h-7 rounded-[62%_38%_58%_42%/44%_56%_44%_56%] bg-gradient-to-br ${preset.swatchClass} shadow-md transition-transform duration-300 group-hover:rotate-12`}
                  />
                  <span
                    className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                      isActive
                        ? "bg-[#090D16] text-white"
                        : "bg-white/10 text-white/75"
                    }`}
                  >
                    {isActive ? "Active Petal" : "Shift"}
                  </span>
                </div>
                <p
                  className={`font-heading text-sm font-bold ${
                    isActive ? "text-[#090D16]" : "text-white"
                  }`}
                >
                  {preset.title}
                </p>
                <p
                  className={`text-xs mt-1 leading-relaxed ${
                    isActive ? "text-slate-600" : "text-white/70"
                  }`}
                >
                  {preset.subtitle}
                </p>
              </button>
            );
          })}
        </div>

        {/* Live AI Vibe / Film Link Capture Bar */}
        <div className="landing-glass-card rounded-3xl p-4 sm:p-6 space-y-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void runLivePreview(promptInput);
            }}
            className="flex flex-col sm:flex-row gap-3"
          >
            <div className="relative flex-1 min-w-0">
              <Link2 className="w-4 h-4 text-[#00D878] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={promptInput}
                onChange={(e) => setPromptInput(e.target.value)}
                placeholder="Try 'Atmospheric Tamil cinema', 'Sci-fi time travel', or paste a film tip..."
                aria-label="Test Cineaste live discovery or film link match"
                className="w-full h-12 pl-11 pr-4 rounded-2xl bg-black/45 text-sm text-white placeholder:text-white/45 outline-none focus:ring-2 focus:ring-[#00D878]/70 transition"
              />
            </div>
            <button
              type="submit"
              disabled={isQuerying}
              className="h-12 px-6 rounded-2xl bg-[#00D878] hover:bg-[#00BE68] text-[#050806] font-heading font-bold text-sm inline-flex items-center justify-center gap-2 shrink-0 shadow-lg shadow-[#00D878]/20 transition cursor-pointer disabled:opacity-60"
            >
              {isQuerying ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Matching Index...</span>
                </>
              ) : (
                <>
                  <Wand2 className="w-4 h-4" />
                  <span>Preview Live Match</span>
                </>
              )}
            </button>
          </form>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-white/55 font-medium">Try signal:</span>
              {[
                "Atmospheric Tamil cinema",
                "Neo-noir mystery",
                "Malayalam thriller",
                "Sci-fi space",
              ].map((sample) => (
                <button
                  key={sample}
                  type="button"
                  onClick={() => {
                    setPromptInput(sample);
                    void runLivePreview(sample);
                  }}
                  className="px-3 py-1 rounded-full bg-white/[0.08] hover:bg-white/[0.16] text-white/90 text-xs font-medium transition cursor-pointer"
                >
                  {sample}
                </button>
              ))}
            </div>
            {interpretation && (
              <span className="text-[#00D878] font-medium">{interpretation}</span>
            )}
          </div>
        </div>

        {/* 3D Tilted Showcase Cards reacting to Petal Choice / Live Search */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 sm:gap-6">
          {displayedFilms.map((film) => (
            <Tilt3DCard
              key={`${film.id}-${film.title}`}
              className="landing-glass-card rounded-3xl overflow-hidden group"
            >
              <div className="p-4 flex gap-4 items-center">
                <Link
                  href={`/movie/${film.id}`}
                  className="relative w-24 sm:w-28 aspect-[2/3] shrink-0 rounded-2xl overflow-hidden bg-[#121624] shadow-xl"
                >
                  <ProxiedImage
                    src={film.poster}
                    alt={film.title}
                    loading="lazy"
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                </Link>

                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex items-center gap-2 text-[11px] font-semibold">
                    <span className="px-2 py-0.5 rounded-full bg-white/10 text-white">
                      {film.year}
                    </span>
                    <span className="text-[#00D878] uppercase">{film.language}</span>
                  </div>

                  <Link href={`/movie/${film.id}`} className="block">
                    <h3 className="font-heading text-base font-bold text-white group-hover:text-[#00D878] transition-colors line-clamp-2">
                      {film.title}
                    </h3>
                  </Link>

                  <p className="text-xs text-white/70 line-clamp-2 leading-relaxed">
                    {film.matchReason}
                  </p>

                  <div className="pt-1 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onLaunchAuth("signup")}
                      className="min-h-[34px] px-3 rounded-full bg-white text-[#090D16] hover:bg-[#00D878] text-[11px] font-bold inline-flex items-center gap-1 transition cursor-pointer"
                    >
                      <Bookmark className="w-3 h-3" />
                      <span>Save Film</span>
                    </button>
                    <Link
                      href={`/movie/${film.id}`}
                      className="min-h-[34px] px-2.5 rounded-full text-[11px] font-semibold text-white/80 hover:text-white inline-flex items-center gap-1"
                    >
                      <Compass className="w-3 h-3" />
                      <span>Open</span>
                    </Link>
                  </div>
                </div>
              </div>
            </Tilt3DCard>
          ))}
        </div>

        <div className="flex justify-center">
          <button
            type="button"
            onClick={() => onLaunchAuth("signup")}
            className="min-h-[46px] px-6 rounded-full bg-white/10 hover:bg-white text-white hover:text-[#090D16] text-xs sm:text-sm font-bold inline-flex items-center gap-2 transition cursor-pointer"
          >
            <span>Unlock Unlimited Vibe Searches &amp; Instant Link Capture</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
