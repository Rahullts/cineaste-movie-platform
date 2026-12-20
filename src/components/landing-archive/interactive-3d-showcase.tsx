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
  Wand2,
} from "lucide-react";

export interface LandingFilm {
  id: number;
  title: string;
  year: string;
  tag: string;
  language: string;
  poster: string;
  matchReason: string;
}

export const CURATED_TUNNEL_FILMS: LandingFilm[] = [
  {
    id: 157336,
    title: "Interstellar",
    year: "2014",
    tag: "Cosmos & Time",
    language: "EN",
    poster: "/api/image?path=%2FgEU2QniE6E77NI6lCU6MxlNBvIx.jpg&w=w500",
    matchReason: "Because you rate existential sci-fi 9+",
  },
  {
    id: 335984,
    title: "Blade Runner 2049",
    year: "2017",
    tag: "Noir Nocturne",
    language: "EN",
    poster: "/api/image?path=%2Fgajva2L0rPYkEWjzgFlBXCAVBE5.jpg&w=w500",
    matchReason: "Atmospheric rain-slicked cinematography",
  },
  {
    id: 693134,
    title: "Dune: Part Two",
    year: "2024",
    tag: "Widescreen Myth",
    language: "EN",
    poster: "/api/image?path=%2F1pdfLvkbY9ohJlCjQH2CZjjYVvJ.jpg&w=w500",
    matchReason: "Denis Villeneuve filmography watch",
  },
  {
    id: 872585,
    title: "Oppenheimer",
    year: "2023",
    tag: "IMAX Portrait",
    language: "EN",
    poster: "/api/image?path=%2F8Gxv8gSFCU0XGDykEGv7zR1n2ua.jpg&w=w500",
    matchReason: "Logged from 70mm screening notes",
  },
  {
    id: 414906,
    title: "The Batman",
    year: "2022",
    tag: "Shadow Mystery",
    language: "EN",
    poster: "/api/image?path=%2F74xTEgt7R36Fpooo50r9T25onhq.jpg&w=w500",
    matchReason: "Neo-noir detective shelf highlight",
  },
  {
    id: 76341,
    title: "Mad Max: Fury Road",
    year: "2015",
    tag: "Kinetic Velocity",
    language: "EN",
    poster: "/api/image?path=%2F8tZYtuWezp8JbcsvHYO0O46tFbo.jpg&w=w500",
    matchReason: "Pure visual editing mastery",
  },
  {
    id: 361743,
    title: "Top Gun: Maverick",
    year: "2022",
    tag: "Aerial Craft",
    language: "EN",
    poster: "/api/image?path=%2F62HCnUTziyWcpDaBO2i1DX17ljH.jpg&w=w500",
    matchReason: "High-adrenaline theatrical rewatch",
  },
];

const PETAL_FILTERS = [
  {
    id: "all",
    label: "All Spectrum",
    swatch: "from-sky-400 via-violet-400 to-rose-400",
    indices: [0, 1, 2, 3, 4, 5],
  },
  {
    id: "cosmos",
    label: "Cosmos & Sci-Fi",
    swatch: "from-sky-400 to-emerald-400",
    indices: [0, 2, 1, 5, 3],
  },
  {
    id: "noir",
    label: "Noir & Labyrinth",
    swatch: "from-violet-400 to-rose-400",
    indices: [1, 4, 3, 0, 5],
  },
  {
    id: "velocity",
    label: "Kinetic & Myth",
    swatch: "from-amber-400 to-rose-500",
    indices: [5, 6, 2, 4, 0],
  },
] as const;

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

export function Tilt3DCard({
  children,
  className = "",
  maxTilt = 9,
}: {
  children: React.ReactNode;
  className?: string;
  maxTilt?: number;
}) {
  const cardRef = React.useRef<HTMLDivElement | null>(null);
  const [tiltStyle, setTiltStyle] = React.useState({
    transform: "perspective(1100px) rotateX(0deg) rotateY(0deg) scale3d(1,1,1)",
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
      transform: `perspective(1100px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) scale3d(1.025,1.025,1.025)`,
      glowX: Math.round(px * 100),
      glowY: Math.round(py * 100),
      active: true,
    });
  };

  const handleLeave = () => {
    setTiltStyle((p) => ({
      ...p,
      transform: "perspective(1100px) rotateX(0deg) rotateY(0deg) scale3d(1,1,1)",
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
          background: `radial-gradient(circle at ${tiltStyle.glowX}% ${tiltStyle.glowY}%, rgba(255,255,255,0.24), transparent 60%)`,
        }}
      />
    </div>
  );
}

/**
 * Act III — Vertical-Scroll-Driven Horizontal 3D Movie Tunnel & Color-Petal Dial:
 * Scrolling vertically across Act III automatically scrubs horizontal camera sweep +
 * 3D perspective fan angles across all cards so zero manual clicking is required to animate!
 */
export function InteractiveColorPetalShowcase({
  onLaunchAuth,
}: {
  onLaunchAuth: (mode: "signin" | "signup") => void;
}) {
  const [selectedPetalId, setSelectedPetalId] = React.useState<string>("all");
  const [promptInput, setPromptInput] = React.useState("");
  const [liveFilms, setLiveFilms] = React.useState<LandingFilm[] | null>(null);
  const [interpretation, setInterpretation] = React.useState<string | null>(null);
  const [isQuerying, setIsQuerying] = React.useState(false);

  const sectionWrapperRef = React.useRef<HTMLDivElement | null>(null);
  const scrollerRef = React.useRef<HTMLDivElement | null>(null);
  const manualInteractedRef = React.useRef(false);

  const activeFilter = PETAL_FILTERS.find((f) => f.id === selectedPetalId) || PETAL_FILTERS[0];
  const presetFilms = activeFilter.indices.map((i) => CURATED_TUNNEL_FILMS[i]);
  const displayedFilms = liveFilms && liveFilms.length > 0 ? liveFilms : presetFilms;

  // Vertical scroll automatically translates + rotates the horizontal 3D film strip smoothly!
  React.useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (document.documentElement.classList.contains("reduce-motion")) return;

    let rafPending = false;
    const updateOnScroll = () => {
      rafPending = false;
      const wrapper = sectionWrapperRef.current;
      const scroller = scrollerRef.current;
      if (!wrapper || !scroller || manualInteractedRef.current) return;

      const rect = wrapper.getBoundingClientRect();
      const vh = Math.max(1, window.innerHeight);
      // Scrub smoothly from section entry at bottom of viewport through section mid-exit
      const raw = (vh * 0.92 - rect.top) / Math.max(1, vh * 0.92 + rect.height * 0.35);
      const progress = Math.max(0, Math.min(1, raw));
      const maxScroll = Math.max(0, scroller.scrollWidth - scroller.clientWidth);
      if (maxScroll > 10) {
        scroller.scrollLeft = Math.round(progress * maxScroll);
      }

      // Dynamic 3D depth arc tilt on each card relative to container center
      const sRect = scroller.getBoundingClientRect();
      const sCenter = sRect.left + sRect.width / 2;
      Array.from(scroller.children).forEach((child) => {
        const el = child as HTMLElement;
        const cRect = el.getBoundingClientRect();
        const normOffset = (cRect.left + cRect.width / 2 - sCenter) / Math.max(240, sRect.width * 0.55);
        const clamped = Math.max(-1.2, Math.min(1.2, normOffset));
        const rotateY = (-clamped * 16).toFixed(2);
        const scale = (1 - Math.abs(clamped) * 0.1).toFixed(3);
        const ty = (Math.abs(clamped) * 14).toFixed(1);
        el.style.transform = `perspective(1100px) translateY(${ty}px) rotateY(${rotateY}deg) scale(${scale})`;
      });
    };

    const onScroll = () => {
      if (!rafPending) {
        rafPending = true;
        window.requestAnimationFrame(updateOnScroll);
      }
    };

    updateOnScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    scrollerRef.current?.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      scrollerRef.current?.removeEventListener("scroll", onScroll);
    };
  }, [displayedFilms]);

  const runLiveQuery = async (queryText: string) => {
    const clean = queryText.trim();
    if (!clean) {
      setLiveFilms(null);
      setInterpretation(null);
      return;
    }
    manualInteractedRef.current = true;
    setIsQuerying(true);
    try {
      let res = await fetch("/api/tmdb", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "ai_search", query: clean }),
      });
      if (!res.ok) {
        await new Promise((r) => setTimeout(r, 450));
        res = await fetch("/api/tmdb", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "ai_search", query: clean }),
        });
      }
      if (!res.ok) throw new Error("Unavailable");
      const data = await res.json();
      const raw = Array.isArray(data?.results) ? data.results : [];
      const mapped: LandingFilm[] = raw
        .filter((m: any) => m?.poster_path && m?.title)
        .slice(0, 6)
        .map((m: any) => ({
          id: Number(m.tmdb_id || m.id),
          title: String(m.title),
          year: m.release_date ? String(m.release_date).slice(0, 4) : "Featured",
          tag: clean.length > 22 ? `${clean.slice(0, 20)}...` : clean,
          language: String(m.original_language || "INT").toUpperCase(),
          poster: `/api/image?path=${encodeURIComponent(m.poster_path)}&w=w500`,
          matchReason: data.interpretation || "Matched via Cineaste Live Index",
        }));

      if (mapped.length > 0) {
        setLiveFilms(mapped);
        setInterpretation(data.interpretation || `Matched "${clean}"`);
      } else {
        setLiveFilms(null);
        setInterpretation(`Showing curated selections for "${clean}".`);
      }
    } catch {
      setLiveFilms(null);
      setInterpretation(`Explore "${clean}" inside your unlocked Cineaste account.`);
    } finally {
      setIsQuerying(false);
    }
  };

  return (
    <div ref={sectionWrapperRef} className="relative landing-petal-stage space-y-8">
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute -top-12 left-1/3 w-[560px] h-[280px] rounded-full blur-[110px] opacity-28 transition-all duration-700 bg-gradient-to-r ${activeFilter.swatch}`}
      />

      {/* Filter Bar + Inline Live Signal Search */}
      <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-white/15 pb-6">
        <div className="flex flex-wrap items-center gap-2">
          {PETAL_FILTERS.map((petal) => {
            const active = petal.id === selectedPetalId && !liveFilms;
            return (
              <button
                key={petal.id}
                type="button"
                onClick={() => {
                  manualInteractedRef.current = false;
                  setSelectedPetalId(petal.id);
                  setLiveFilms(null);
                  setInterpretation(null);
                  setPromptInput("");
                }}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-medium transition cursor-pointer ${
                  active
                    ? "landing-white-pill font-semibold"
                    : "bg-[#0B0E18]/85 hover:bg-[#13182A] border border-white/15 backdrop-blur-md text-white/95"
                }`}
              >
                <span className={`w-2.5 h-2.5 rounded-full bg-gradient-to-tr ${petal.swatch}`} />
                <span>{petal.label}</span>
              </button>
            );
          })}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void runLiveQuery(promptInput);
          }}
          className="flex items-center gap-2 w-full lg:w-[440px]"
        >
          <div className="relative flex-1 min-w-0">
            <Link2 className="w-3.5 h-3.5 text-sky-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={promptInput}
              onChange={(e) => setPromptInput(e.target.value)}
              placeholder="Try 'Atmospheric Tamil cinema' or paste a tip..."
              aria-label="Test live cinema index"
              className="w-full h-10 pl-9 pr-3 rounded-full bg-[#0B0E18]/85 border border-white/15 backdrop-blur-md text-xs text-white placeholder:text-white/65 outline-none focus:ring-1 focus:ring-white/45 transition"
            />
          </div>
          <button
            type="submit"
            disabled={isQuerying}
            className="h-10 px-4 rounded-full bg-white text-[#090D16] hover:bg-sky-200 text-xs font-bold inline-flex items-center gap-1.5 shrink-0 transition cursor-pointer disabled:opacity-60 shadow-lg"
          >
            {isQuerying ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Wand2 className="w-3.5 h-3.5" />}
            <span>Match</span>
          </button>
        </form>
      </div>

      {/* Raised-Contrast Signals Row + Tunnel Scroll Buttons */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="font-mono text-[11px] uppercase tracking-widest text-white/85 font-semibold px-2.5 py-1 rounded-full bg-[#0B0E18]/75">
            Signals:
          </span>
          {["Atmospheric Tamil cinema", "Malayalam thriller", "Neo-noir mystery", "Sci-fi space"].map(
            (q) => (
              <button
                key={q}
                type="button"
                onClick={() => {
                  setPromptInput(q);
                  void runLiveQuery(q);
                }}
                className="px-3 py-1 rounded-full bg-[#0B0E18]/85 border border-white/15 backdrop-blur-md hover:bg-white hover:text-[#090D16] text-white/95 transition cursor-pointer"
              >
                {q}
              </button>
            )
          )}
          {interpretation && <span className="text-sky-300 font-semibold pl-2">{interpretation}</span>}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              manualInteractedRef.current = true;
              scrollerRef.current?.scrollBy({ left: -320, behavior: "smooth" });
            }}
            aria-label="Scroll 3D film tunnel left"
            className="w-9 h-9 rounded-full bg-white/[0.1] hover:bg-white hover:text-[#090D16] text-white grid place-items-center transition cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              manualInteractedRef.current = true;
              scrollerRef.current?.scrollBy({ left: 320, behavior: "smooth" });
            }}
            aria-label="Scroll 3D film tunnel right"
            className="w-9 h-9 rounded-full bg-white/[0.1] hover:bg-white hover:text-[#090D16] text-white grid place-items-center transition cursor-pointer"
          >
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Scroll-Swept Horizontal 3D Film Monolith Tunnel */}
      <div
        ref={scrollerRef}
        tabIndex={0}
        role="region"
        aria-label="3D Film Discovery Tunnel"
        className="landing-carousel-3d no-scrollbar relative z-10 flex gap-6 overflow-x-auto snap-x snap-mandatory py-6 px-2 focus-visible:outline-none"
      >
        {displayedFilms.map((film) => (
          <Tilt3DCard
            key={`${film.id}-${film.title}`}
            maxTilt={7}
            className="snap-center shrink-0 w-[235px] sm:w-[255px] group transition-transform duration-150 ease-out"
          >
            <SpotlightHost className="rounded-[24px] landing-glass-card p-2.5 space-y-3">
              <Link
                href={`/movie/${film.id}`}
                className="relative block aspect-[2/3] w-full rounded-[18px] overflow-hidden bg-[#0F121D] shadow-2xl"
              >
                {film.poster ? (
                  <img
                    src={film.poster}
                    alt={film.title}
                    loading="eager"
                    decoding="async"
                    onError={(e) => {
                      const el = e.currentTarget;
                      if (!el.dataset.retried) {
                        el.dataset.retried = "1";
                        el.src = `${film.poster}&retry=1`;
                      }
                    }}
                    className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                  />
                ) : null}
                <div className="absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-black/95 via-black/45 to-transparent flex items-center justify-between text-[11px]">
                  <span className="font-mono text-white/90">{film.year}</span>
                  <span className="px-2 py-0.5 rounded-full bg-white/20 backdrop-blur-md font-semibold text-white">
                    {film.language}
                  </span>
                </div>
              </Link>

              <div className="px-1.5 pb-1 space-y-1.5">
                <Link href={`/movie/${film.id}`} className="block">
                  <h3 className="font-cinematic text-xl font-semibold text-white group-hover:text-sky-300 transition-colors truncate">
                    {film.title}
                  </h3>
                </Link>
                <p className="text-[11px] text-white/80 truncate">{film.matchReason}</p>
                <div className="pt-1 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onLaunchAuth("signup")}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-white hover:text-sky-300 transition cursor-pointer"
                  >
                    <Bookmark className="w-3 h-3" />
                    <span>Save to Vault</span>
                  </button>
                  <Link
                    href={`/movie/${film.id}`}
                    className="inline-flex items-center gap-1 text-[11px] text-white/80 hover:text-white transition"
                  >
                    <Compass className="w-3 h-3" />
                    <span>Inspect</span>
                  </Link>
                </div>
              </div>
            </SpotlightHost>
          </Tilt3DCard>
        ))}
      </div>
    </div>
  );
}
