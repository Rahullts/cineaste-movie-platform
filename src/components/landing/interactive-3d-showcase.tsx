"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowLeft,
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
  {
    id: 361743,
    title: "Top Gun: Maverick",
    year: "2022",
    tag: "Aerial Kinetic Craft",
    language: "English",
    poster: "/api/image?path=%2F62HCnUTziyWcpDaBO2i1DX17ljH.jpg&w=w500",
    backdrop: "/api/image?path=%2FodJ4hx6g6vBt4lBWKFD1tI8WS4x.jpg&w=w1280",
    matchReason: "Screenings Shelf • High Frame Energy",
    palette: "amber",
  },
];

/**
 * Tracks pointer coordinates with ResizeObserver caching (no layout thrashing)
 * for non-essential 1px hairline spotlight rims per MWG interactive-content-reveal.
 */
export function SpotlightHost({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const hostRef = React.useRef<HTMLDivElement | null>(null);
  const rectRef = React.useRef<DOMRect | null>(null);

  React.useEffect(() => {
    const el = hostRef.current;
    if (!el) return;
    rectRef.current = el.getBoundingClientRect();
    const ro = new ResizeObserver(() => {
      if (hostRef.current) rectRef.current = hostRef.current.getBoundingClientRect();
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "touch") return;
    const el = hostRef.current;
    if (!el) return;
    const rect = rectRef.current || el.getBoundingClientRect();
    rectRef.current = rect;
    const x = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 100;
    const y = ((e.clientY - rect.top) / Math.max(1, rect.height)) * 100;
    el.style.setProperty("--mouse-x", `${x.toFixed(1)}%`);
    el.style.setProperty("--mouse-y", `${y.toFixed(1)}%`);
  };

  return (
    <div
      ref={hostRef}
      onPointerMove={handlePointerMove}
      className={`landing-spotlight-host ${className}`}
    >
      {children}
      <span aria-hidden="true" className="landing-spotlight-rim" />
    </div>
  );
}

interface Tilt3DCardProps {
  children: React.ReactNode;
  className?: string;
  maxTilt?: number;
}

/**
 * Interactive pointer-tracking 3D depth card with white specular sheen.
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
 * Screen 3 Hero Stage (Pinterest 3D Hero Architecture):
 * Giant background outlined typography + Dual-Shell 3D Crystal/Cube Helix sculpture +
 * 3D Perspective Fanned Poster Deck + Frosted 3D White Alabaster Telemetry Dock.
 */
export function Hero3DStage({ onLaunchAuth }: Hero3DStageProps) {
  const [activeIdx, setActiveIdx] = React.useState(0);
  const heroSet = React.useMemo(() => SHOWCASE_FILMS.slice(0, 4), []);
  const activeFilm = heroSet[activeIdx] || heroSet[0];

  return (
    <div className="relative landing-perspective">
      {/* Chromatic Color-Petal Aura Layers */}
      <div className="landing-petal-stage pointer-events-none absolute -inset-6 sm:-inset-10">
        <div className="landing-color-petal landing-petal-spectrum-a landing-float-ambient absolute -top-6 -right-4 w-72 h-72 sm:w-96 sm:h-96 opacity-75" />
        <div className="landing-color-petal landing-petal-spectrum-b landing-float-ambient-alt absolute -bottom-8 left-2 w-64 h-64 opacity-75" />
      </div>

      {/* Main Frosted Glassmorphic 3D Stage Frame with Spotlight Rim */}
      <SpotlightHost className="landing-glass-card rounded-[32px] p-4 sm:p-5 overflow-hidden">
        {/* Background Giant Depth Typography behind the 3D Stage (ANIMATE / Nike style) */}
        <div
          aria-hidden="true"
          className="landing-giant-type absolute -top-2 right-4 text-[4.5rem] sm:text-[6.2rem] opacity-70 whitespace-nowrap overflow-hidden max-w-[92%]"
        >
          {activeFilm.title.split(":")[0].toUpperCase()}
        </div>

        {/* Top Telemetry Bar */}
        <div className="relative z-10 flex items-center justify-between gap-2 pb-2.5">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-black/55 backdrop-blur-md text-[11px] font-semibold text-white min-w-0">
            <span className="w-2 h-2 rounded-full bg-[#00D878] shrink-0" />
            <span className="truncate">3D SPATIAL ARCHIVE • LIVE STAGE</span>
          </div>
          <span className="shrink-0 whitespace-nowrap px-2.5 py-0.5 rounded-full bg-white/15 font-mono text-[11px] font-semibold text-white/95 tabular-nums">
            0{activeIdx + 1} / 0{heroSet.length}
          </span>
        </div>

        {/* Center 3D Diorama: Expansive Volumetric 3D Sculpture + Tilted Fanned Poster Deck */}
        <div className="relative z-10 grid grid-cols-1 sm:grid-cols-12 gap-3.5 items-center py-1">
          {/* Interactive Dual-Shell 3D Crystal & Cube Helix Canvas */}
          <div className="sm:col-span-6 relative h-[240px] sm:h-[315px] rounded-2xl bg-black/35 overflow-hidden">
            <CinemaPrismCanvas
              palette={activeFilm.palette}
              compactControls={true}
              className="w-full h-full"
            />
          </div>

          {/* Right Fanned Perspective 3D Movie Cards */}
          <div className="sm:col-span-6 landing-preserve-3d space-y-2.5">
            {/* Active Center-Focus Hero Poster Card */}
            <Tilt3DCard maxTilt={8} className="rounded-2xl landing-white-3d p-2 shadow-2xl">
              <div className="flex items-center gap-3">
                <div className="relative w-20 sm:w-24 aspect-[2/3] shrink-0 rounded-xl overflow-hidden bg-[#101320] shadow-md">
                  <ProxiedImage
                    src={activeFilm.poster}
                    alt={activeFilm.title}
                    fetchPriority="high"
                    loading="eager"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="min-w-0 flex-1 pr-1 space-y-1">
                  <span className="inline-block px-2 py-0.5 rounded-full bg-[#00D878] text-[#050806] text-[10px] font-extrabold uppercase tracking-wide">
                    {activeFilm.year} Focus
                  </span>
                  <h2 className="font-heading text-sm sm:text-base font-extrabold text-[#090D16] leading-tight line-clamp-2">
                    {activeFilm.title}
                  </h2>
                  <p className="text-[11px] font-medium text-slate-600 line-clamp-2">
                    {activeFilm.tag}
                  </p>
                </div>
              </div>
            </Tilt3DCard>

            {/* 3D Tilted Selector Cards row */}
            <div className="grid grid-cols-4 gap-2 pt-0.5">
              {heroSet.map((film, idx) => {
                const isSelected = idx === activeIdx;
                return (
                  <button
                    key={film.id}
                    type="button"
                    onClick={() => setActiveIdx(idx)}
                    aria-label={`Focus ${film.title}`}
                    className={`group relative text-left rounded-xl p-1 transition-all duration-300 cursor-pointer ${
                      isSelected
                        ? "bg-white ring-2 ring-[#00D878] -translate-y-1 shadow-lg"
                        : "bg-white/[0.08] hover:bg-white/[0.18] hover:-translate-y-0.5 opacity-85 hover:opacity-100"
                    }`}
                  >
                    <div className="relative aspect-[2/3] w-full rounded-lg overflow-hidden bg-[#101320]">
                      <ProxiedImage
                        src={film.poster}
                        alt={film.title}
                        loading="eager"
                        className="w-full h-full object-cover"
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Foreground Sculptural "3D White" Frosted Alabaster Conversion Dock */}
        <div className="relative z-10 mt-3.5 landing-white-3d rounded-2xl p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0 space-y-0.5">
            <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-emerald-700">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Focused • {activeFilm.title}</span>
            </div>
            <p className="text-xs sm:text-[13px] font-medium text-slate-700 leading-snug truncate">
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
      </SpotlightHost>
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
    chipQuery: "Mind-bending sci-fi space",
    films: [
      SHOWCASE_FILMS[0],
      SHOWCASE_FILMS[2],
      SHOWCASE_FILMS[3],
      SHOWCASE_FILMS[1],
      SHOWCASE_FILMS[5],
    ],
  },
  {
    key: "violet",
    title: "Neon & Labyrinth",
    subtitle: "Rain-slicked detectives, synth horizons & layered mysteries.",
    swatchClass: "from-[#A855F7] to-[#38BDF8]",
    chipQuery: "Neo-noir mystery",
    films: [
      SHOWCASE_FILMS[1],
      SHOWCASE_FILMS[4],
      SHOWCASE_FILMS[0],
      SHOWCASE_FILMS[3],
      SHOWCASE_FILMS[2],
    ],
  },
  {
    key: "amber",
    title: "Kinetic Velocity",
    subtitle: "Precision filmmaking, desert mythology & relentless momentum.",
    swatchClass: "from-[#FBBF24] to-[#FB7185]",
    chipQuery: "High adrenaline spectacle",
    films: [
      SHOWCASE_FILMS[5],
      SHOWCASE_FILMS[6],
      SHOWCASE_FILMS[2],
      SHOWCASE_FILMS[3],
      SHOWCASE_FILMS[4],
    ],
  },
  {
    key: "rose",
    title: "World & Regional Soul",
    subtitle: "Indian New Wave, Korean thrillers & acclaimed global cinema.",
    swatchClass: "from-[#FB7185] to-[#A855F7]",
    chipQuery: "Atmospheric Tamil cinema",
    films: [
      SHOWCASE_FILMS[3],
      SHOWCASE_FILMS[1],
      SHOWCASE_FILMS[4],
      SHOWCASE_FILMS[0],
      SHOWCASE_FILMS[6],
    ],
  },
];

interface InteractiveColorPetalShowcaseProps {
  onLaunchAuth: (mode: "signin" | "signup") => void;
}

/**
 * Screen 4 — Act III:
 * Color-Petal Mood Selector + Live AI Vibe Simulator +
 * Horizontal Scroll-Driven 3D Snap Carousel (MWG carousel-slide-effects).
 */
export function InteractiveColorPetalShowcase({
  onLaunchAuth,
}: InteractiveColorPetalShowcaseProps) {
  const [selectedKey, setSelectedKey] = React.useState<PetalPaletteKey>("emerald");
  const [promptInput, setPromptInput] = React.useState("");
  const [liveFilms, setLiveFilms] = React.useState<LandingFilm[] | null>(null);
  const [interpretation, setInterpretation] = React.useState<string | null>(null);
  const [isQuerying, setIsQuerying] = React.useState(false);
  const scrollerRef = React.useRef<HTMLDivElement | null>(null);

  const activePreset =
    PETAL_PRESETS.find((p) => p.key === selectedKey) || PETAL_PRESETS[0];

  const displayedFilms = liveFilms && liveFilms.length > 0 ? liveFilms : activePreset.films;

  // Fallback WAAPI scroll animation for browsers without CSS view(inline) (MWG carousel-slide-effects)
  React.useEffect(() => {
    const scroller = scrollerRef.current;
    if (!scroller) return;
    if (
      typeof CSS !== "undefined" &&
      typeof CSS.supports === "function" &&
      CSS.supports("(animation-timeline: view()) and (animation-range: entry)")
    ) {
      return;
    }
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const entries = Array.from(scroller.children) as HTMLElement[];
    const animations = new Map<HTMLElement, Animation>();
    entries.forEach((entry) => {
      const anim = entry.animate(
        { transform: ["scale(0.92)", "scale(1)", "scale(0.92)"] },
        { duration: 1, fill: "both" }
      );
      anim.pause();
      animations.set(entry, anim);
    });

    const tick = () => {
      const rect = scroller.getBoundingClientRect();
      entries.forEach((entry) => {
        const anim = animations.get(entry);
        if (!anim) return;
        const r = entry.getBoundingClientRect();
        const p = Math.max(0, Math.min(1, (r.left + r.width / 2 - rect.left) / Math.max(1, rect.width)));
        anim.currentTime = p;
      });
    };
    scroller.addEventListener("scroll", tick, { passive: true });
    tick();
    return () => {
      scroller.removeEventListener("scroll", tick);
      animations.forEach((a) => a.cancel());
    };
  }, [displayedFilms]);

  const scrollCarouselBy = (delta: number) => {
    const scroller = scrollerRef.current;
    if (!scroller) return;
    scroller.scrollBy({ left: delta, behavior: "smooth" });
  };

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
        .slice(0, 6)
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
          matchReason: data.interpretation || "Matched via Cineaste Live Index",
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
      setInterpretation(`Curated highlight matches for "${clean}" — sign in to explore all.`);
    } finally {
      setIsQuerying(false);
    }
  };

  return (
    <div className="relative landing-petal-stage">
      {/* Dynamic Spectral Petals reacting to selected mood */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute -top-12 left-1/2 -translate-x-1/2 w-[560px] h-[280px] rounded-full blur-[100px] opacity-35 transition-all duration-700 bg-gradient-to-r ${activePreset.swatchClass}`}
      />

      <div className="relative z-10 space-y-7">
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
                  setPromptInput("");
                  scrollerRef.current?.scrollTo({ left: 0, behavior: "smooth" });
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
                      isActive ? "bg-[#090D16] text-white" : "bg-white/10 text-white/75"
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

        {/* Live AI Vibe / Film Link Capture Bar with Hairline Spotlight Rim */}
        <SpotlightHost className="landing-glass-card rounded-3xl p-4 sm:p-5 space-y-3.5">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void runLivePreview(promptInput || activePreset.chipQuery);
            }}
            className="flex flex-col sm:flex-row gap-3"
          >
            <div className="relative flex-1 min-w-0">
              <Link2 className="w-4 h-4 text-[#00D878] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={promptInput}
                onChange={(e) => setPromptInput(e.target.value)}
                placeholder="Search or try 'Atmospheric Tamil cinema', 'Neo-noir mystery', or paste a link..."
                aria-label="Test Cineaste live discovery or film link match"
                className="w-full h-12 pl-11 pr-4 rounded-2xl bg-black/50 text-sm text-white placeholder:text-white/50 outline-none focus:ring-2 focus:ring-[#00D878]/70 transition"
              />
            </div>
            <button
              type="submit"
              disabled={isQuerying}
              className="h-12 px-6 rounded-2xl bg-[#00D878] hover:bg-[#00EC84] text-[#050806] font-heading font-bold text-sm inline-flex items-center justify-center gap-2 shrink-0 shadow-lg shadow-[#00D878]/20 transition cursor-pointer disabled:opacity-60"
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
              <span className="text-white/55 font-medium">Try live signal:</span>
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
                  className="px-3 py-1 rounded-full bg-white/[0.08] hover:bg-white hover:text-[#090D16] text-white/90 text-xs font-medium transition cursor-pointer"
                >
                  {sample}
                </button>
              ))}
            </div>
            {interpretation && (
              <span className="text-[#00D878] font-semibold">{interpretation}</span>
            )}
          </div>
        </SpotlightHost>

        {/* Horizontal 3D Pop-Out Carousel Shelf (MWG carousel-slide-effects + Pinterest 3D Frame Pop) */}
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-white/60">
              {liveFilms ? "Live TMDB Index Results" : `${activePreset.title} • Interactive 3D Shelf`}
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => scrollCarouselBy(-340)}
                aria-label="Scroll carousel left"
                className="w-9 h-9 rounded-full bg-white/[0.08] hover:bg-white text-white hover:text-[#090D16] grid place-items-center transition cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => scrollCarouselBy(340)}
                aria-label="Scroll carousel right"
                className="w-9 h-9 rounded-full bg-white/[0.08] hover:bg-white text-white hover:text-[#090D16] grid place-items-center transition cursor-pointer"
              >
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div
            ref={scrollerRef}
            tabIndex={0}
            role="region"
            aria-label="Interactive 3D Film Shelf"
            className="landing-carousel-3d no-scrollbar flex gap-5 overflow-x-auto snap-x snap-mandatory pt-5 pb-3 px-1 focus-visible:outline-none"
          >
            {displayedFilms.map((film) => (
              <Tilt3DCard
                key={`${film.id}-${film.title}`}
                maxTilt={8}
                className="snap-center shrink-0 w-[290px] sm:w-[330px] landing-glass-card rounded-[28px] p-4 group"
              >
                <div className="flex gap-4 items-center">
                  {/* Pop-out 3D poster breaking slightly above card plane (Pinterest 3D Frame Pop) */}
                  <Link
                    href={`/movie/${film.id}`}
                    className="relative -mt-6 w-24 sm:w-28 aspect-[2/3] shrink-0 rounded-2xl overflow-hidden bg-[#121624] shadow-[0_24px_45px_-12px_rgba(0,0,0,0.9)] ring-1 ring-white/25 transition-transform duration-300 group-hover:-translate-y-1.5"
                  >
                    <ProxiedImage
                      src={film.poster}
                      alt={film.title}
                      loading={liveFilms ? "eager" : "lazy"}
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                  </Link>

                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex items-center gap-2 text-[11px] font-semibold">
                      <span className="px-2 py-0.5 rounded-full bg-white/15 text-white">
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
                        <span>Save</span>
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
        </div>

        <div className="flex justify-center pt-1">
          <button
            type="button"
            onClick={() => onLaunchAuth("signup")}
            className="min-h-[46px] px-6 rounded-full landing-white-3d text-xs sm:text-sm font-bold inline-flex items-center gap-2 hover:scale-[1.02] transition cursor-pointer"
          >
            <span>Unlock Unlimited Vibe Searches &amp; Instant Link Capture</span>
            <ArrowRight className="w-4 h-4 text-emerald-700" />
          </button>
        </div>
      </div>
    </div>
  );
}
