"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Compass,
  FileSpreadsheet,
  Globe2,
  Lock,
  Pause,
  Play,
  Sparkles,
} from "lucide-react";
import { CineasteLogo } from "@/components/ui/cineaste-logo";
import { useUser } from "@/lib/user-context";
import { AuthModal } from "@/components/auth/auth-modal";
import {
  PersistentCinemaWorld3D,
  WEBGL_HERO_FILMS,
  type SculptureMode,
} from "./cinema-webgl-stage";
import {
  InteractiveColorPetalShowcase,
  SpotlightHost,
  Tilt3DCard,
} from "./interactive-3d-showcase";
import "./landing-scroll.css";

const ARCHITECTURAL_CHAPTERS = [
  {
    code: "01 // FLEETING REELS & VIDEO ESSAYS",
    title: "Your best recommendations shouldn't vanish two scrolls later.",
    desc: "Paste any Instagram reel, YouTube video essay, or friend recommendation straight into Cineaste. Live TMDB matching verifies the exact film before adding it cleanly—never twice.",
    tag: "Deduplicated Capture",
    anim: "landing-slab-daylight-a",
  },
  {
    code: "02 // CAMERA ROLL SCREENSHOTS",
    title: "Stop hunting through four thousand photos on Friday night.",
    desc: "Convert forgotten screenshots and scattered notes into a calm personal archive sorted by runtime, release decade, language, and personal mood.",
    tag: "Instant Triage",
    anim: "landing-slab-daylight-b",
  },
  {
    code: "03 // UNIFIED PRIVATE FILM MEMORY",
    title: "Keep every screening date, candid thought, and personal score.",
    desc: "Rate 1–10 on your own scale, browse your historical Timeline, and get transparent Watch Next recommendations computed strictly from what you loved.",
    tag: "Zero Fake Stats",
    anim: "landing-slab-daylight-a",
  },
];

const VAULT_MODES = [
  {
    num: "01",
    label: "Watchlist Queue",
    title: "Two-column screening triage.",
    desc: "Clean grid and tabular views synced directly with private PostgreSQL persistence.",
    highlight: "Queue • 0 Duplicates",
    note: "\"Every title verified live before touching your list.\"",
    posters: [0, 1, 2],
    metricLabel: "Watched vs Queued",
  },
  {
    num: "02",
    label: "Screening Diary",
    title: "Chronological personal cinema memory.",
    desc: "Record watched dates, rewatches, candid screening notes, and real runtime hours.",
    highlight: "9.4 ★ • IMAX Log",
    note: "\"Honest reflections isolated privately per account.\"",
    posters: [3, 0, 4],
    metricLabel: "70mm Print • Screening Log",
  },
  {
    num: "03",
    label: "Curated Shelves",
    title: "Build atmospheric mood collections.",
    desc: "Organize midnight thrillers, architectural sci-fi, or Tamil & Malayalam classics.",
    highlight: "Cloud Synced • RLS",
    note: "\"Instant command palette jump across all shelves.\"",
    posters: [1, 4, 5],
    metricLabel: "Custom Mood Collections",
  },
  {
    num: "04",
    label: "Letterboxd Import",
    title: "One-minute CSV migration.",
    desc: "Drop watched.csv, ratings.csv, or watchlist.csv into My Library after signing in.",
    highlight: "watched • ratings • lists",
    note: "\"Bring years of cinema logs seamlessly.\"",
    posters: [2, 3, 5],
    metricLabel: "Instant CSV Archive Import",
  },
];

const CINEMA_WAVES = [
  { name: "Tamil New Wave", style: "font-cinematic italic text-2xl sm:text-3xl text-white" },
  { name: "Malayalam Cinema", style: "font-heading font-light text-lg sm:text-xl text-white/85" },
  { name: "Korean Thrillers", style: "font-cinematic italic text-2xl sm:text-3xl text-sky-300" },
  { name: "Telugu Epics", style: "font-heading font-light text-lg sm:text-xl text-white/85" },
  { name: "French Arthouse", style: "font-cinematic italic text-2xl sm:text-3xl text-violet-300" },
  { name: "Japanese Anime", style: "font-heading font-light text-lg sm:text-xl text-white/85" },
  { name: "Hindi Classics", style: "font-cinematic italic text-2xl sm:text-3xl text-amber-200" },
  { name: "Bengali & Marathi", style: "font-heading font-light text-lg sm:text-xl text-white/85" },
];

export function LandingArchivePage({
  allowAuthenticatedPreview = true,
}: {
  allowAuthenticatedPreview?: boolean;
} = {}) {
  const router = useRouter();
  const { isAuthenticated, isLoaded } = useUser();
  const [sculptureMode, setSculptureMode] = React.useState<SculptureMode>("auto");
  const [authModalOpen, setAuthModalOpen] = React.useState(false);
  const [authMode, setAuthMode] = React.useState<"signin" | "signup">("signup");
  const [activeVaultIdx, setActiveVaultIdx] = React.useState(0);
  const [marqueePaused, setMarqueePaused] = React.useState(false);
  const [scrollState, setScrollState] = React.useState({
    percent: 0,
    chapter: "ACT I • 3D STAGE",
  });

  const progressBarRef = React.useRef<HTMLDivElement | null>(null);
  const vaultSectionRef = React.useRef<HTMLElement | null>(null);
  const manualVaultLockRef = React.useRef<number>(0);

  React.useEffect(() => {
    if (!allowAuthenticatedPreview && isLoaded && isAuthenticated) {
      router.replace("/dashboard");
    }
  }, [allowAuthenticatedPreview, isLoaded, isAuthenticated, router]);

  // Unified passive scroll orchestrator: drives Act IV chapter flip in 3D + Telemetry HUD + Progress fallback
  React.useEffect(() => {
    if (typeof window === "undefined") return;
    const supportsNativeProgress =
      typeof CSS !== "undefined" &&
      typeof CSS.supports === "function" &&
      CSS.supports("animation-timeline", "scroll()");
    const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let rafPending = false;
    const updateOnScroll = () => {
      rafPending = false;
      const y = window.scrollY || 0;
      const scrollable = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const p = Math.max(0, Math.min(1, y / scrollable));
      const pct = Math.round(p * 100);

      if (!supportsNativeProgress && !prefersReduced && progressBarRef.current) {
        progressBarRef.current.style.transform = `scaleX(${p.toFixed(4)})`;
      }

      // Compute chapter label for persistent 3D telemetry HUD
      let chapter = "ACT I • 3D STAGE";
      if (p >= 0.84) chapter = "ACT V • APERTURE GATE";
      else if (p >= 0.63) chapter = "ACT IV • VAULT STACK";
      else if (p >= 0.42) chapter = "ACT III • 3D TUNNEL";
      else if (p >= 0.17) chapter = "ACT II • 3D WHITES";

      setScrollState((prev) =>
        prev.percent === pct && prev.chapter === chapter ? prev : { percent: pct, chapter }
      );

      // Drive Act IV 01->04 Vault cards automatically by vertical scroll inside #vault-bento!
      const vaultEl = vaultSectionRef.current;
      if (vaultEl && Date.now() > manualVaultLockRef.current) {
        const rect = vaultEl.getBoundingClientRect();
        const vh = Math.max(1, window.innerHeight);
        // Active travel span inside the 220vh container: from top==0 down to bottom==vh
        const travel = Math.max(1, rect.height - vh);
        if (rect.top <= vh * 0.35 && rect.bottom >= vh * 0.4) {
          const vaultProgress = Math.max(0, Math.min(0.999, (-rect.top + vh * 0.15) / Math.max(1, travel + vh * 0.2)));
          const autoIdx = Math.min(VAULT_MODES.length - 1, Math.floor(vaultProgress * VAULT_MODES.length));
          setActiveVaultIdx((prev) => (prev === autoIdx ? prev : autoIdx));
        }
      }
    };

    const onScroll = () => {
      if (!rafPending) {
        rafPending = true;
        window.requestAnimationFrame(updateOnScroll);
      }
    };

    updateOnScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const launchAuth = (mode: "signin" | "signup") => {
    setAuthMode(mode);
    setAuthModalOpen(true);
  };

  const isDaylightPhase = scrollState.percent >= 14 && scrollState.percent <= 32;

  return (
    <div className="landing-root min-h-screen relative selection:bg-sky-300 selection:text-black">
      {/* Persistent Full-Viewport Three.js WebGL 3D World across ALL 5 Acts */}
      <PersistentCinemaWorld3D
        mode={sculptureMode}
        onModeChange={setSculptureMode}
        activeChapterLabel={scrollState.chapter}
        scrollPercent={scrollState.percent}
      />

      {/* Iridescent Top Scroll Progress Hairline */}
      <div ref={progressBarRef} className="landing-scroll-progress" aria-hidden="true" />

      {/* ================================================================
          FULL-WIDTH ARCHITECTURAL HEADER (Adapts cleanly across Night & Daylight White)
         ================================================================ */}
      <header
        className={`sticky top-0 z-40 w-full backdrop-blur-2xl border-b transition-colors duration-500 ${
          isDaylightPhase
            ? "bg-[#F4F6FA]/[0.88] text-[#090B10] border-slate-900/10"
            : "bg-[#050509]/[0.88] text-white border-white/10"
        }`}
      >
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <Link href="/" className="shrink-0 focus:outline-none">
              <CineasteLogo
                size={23}
                showWordmark={true}
                forceLightWordmark={!isDaylightPhase}
                themeMode={isDaylightPhase ? "light" : "dark"}
              />
            </Link>
            <span
              className={`hidden lg:inline-block h-3.5 w-px ${
                isDaylightPhase ? "bg-slate-900/20" : "bg-white/20"
              }`}
              aria-hidden="true"
            />
            <span
              className={`hidden lg:inline-block font-mono text-[10px] uppercase tracking-[0.22em] whitespace-nowrap ${
                isDaylightPhase ? "text-slate-600" : "text-white/60"
              }`}
            >
              Archive Edition • Scroll 3D
            </span>
          </div>

          <nav
            aria-label="Primary landing sections"
            className={`hidden md:flex items-center gap-7 text-xs font-medium tracking-wide ${
              isDaylightPhase ? "text-slate-700" : "text-white/80"
            }`}
          >
            <a href="#why-cineaste" className="hover:opacity-100 opacity-85 transition">
              01. Clarity
            </a>
            <a href="#color-petals" className="hover:opacity-100 opacity-85 transition">
              02. Spectrum
            </a>
            <a href="#vault-bento" className="hover:opacity-100 opacity-85 transition">
              03. Atelier
            </a>
            <Link href="/discover" className="hover:text-sky-400 transition inline-flex items-center gap-1">
              <span>Catalog</span>
              <ArrowUpRight className="w-3 h-3" />
            </Link>
          </nav>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={() => launchAuth("signin")}
              className={`min-h-[40px] px-3.5 sm:px-4 rounded-full text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
                isDaylightPhase
                  ? "text-slate-800 hover:bg-slate-900/10"
                  : "text-white/90 hover:text-white hover:bg-white/10"
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => launchAuth("signup")}
              className={`min-h-[40px] px-4 sm:px-5 rounded-full text-xs font-bold hover:scale-[1.02] transition cursor-pointer whitespace-nowrap ${
                isDaylightPhase
                  ? "bg-[#090B10] text-white shadow-lg"
                  : "landing-white-pill"
              }`}
            >
              Enter Vault
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Layer floating seamlessly OVER the Fixed Three.js World (`relative z-10`) */}
      <main className="relative z-10">
        {/* ================================================================
            ACT I — FULL-BLEED WEBGL 3D HERO
           ================================================================ */}
        <section
          id="hero-stage"
          className="relative min-h-[calc(100vh-4rem)] flex items-center py-12 lg:py-0"
        >
          <div className="max-w-[1440px] w-full mx-auto px-4 sm:px-8 lg:px-12">
            <div className="max-w-xl space-y-6 lg:space-y-7 rounded-[28px] bg-[#050509]/75 lg:bg-transparent backdrop-blur-md lg:backdrop-blur-none p-5 sm:p-7 lg:p-0 border border-white/10 lg:border-none shadow-2xl lg:shadow-none">
              <div className="font-mono text-[11px] uppercase tracking-[0.26em] text-sky-300 flex items-center gap-2">
                <span className="inline-block w-2 h-2 rounded-full bg-[#00D878]" />
                <span>00 // Personal Cinema Memory</span>
              </div>

              <h1
                className="text-white leading-[0.98]"
                style={{ fontSize: "clamp(2.85rem, 2.1rem + 3.4vw, 5.15rem)" }}
              >
                <span className="block font-heading font-light tracking-[-0.04em]">
                  Every Frame
                </span>
                <span className="block font-cinematic italic font-medium tracking-[-0.02em] bg-gradient-to-r from-white via-sky-200 to-violet-300 bg-clip-text text-transparent">
                  Held in Living 3D Light.
                </span>
              </h1>

              <p className="font-editorial text-lg sm:text-xl text-white/80 leading-relaxed max-w-[44ch]">
                Your quiet second brain for cinema—transform scattered reels, midnight screenshots,
                and video essays into an enduring archive synchronized in{" "}
                <em className="text-white">continuous 3D scroll motion</em>.
              </p>

              <div className="flex flex-wrap items-center gap-3.5 pt-2">
                <button
                  type="button"
                  onClick={() => launchAuth("signup")}
                  className="min-h-[50px] px-7 rounded-full landing-white-pill text-sm font-bold inline-flex items-center gap-2 hover:scale-[1.03] transition cursor-pointer"
                >
                  <span>Start Your Vault — Free</span>
                  <ArrowRight className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() => launchAuth("signin")}
                  className="min-h-[50px] px-6 rounded-full bg-white/[0.1] hover:bg-white/[0.18] backdrop-blur-xl text-white text-sm font-semibold inline-flex items-center gap-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.22)] transition cursor-pointer"
                >
                  <span>Sign In</span>
                </button>

                <Link
                  href="/discover"
                  className="min-h-[50px] px-4 text-sm font-medium text-white/85 hover:text-sky-300 inline-flex items-center gap-1.5 transition"
                >
                  <Compass className="w-4 h-4" />
                  <span>Explore Catalog</span>
                </Link>
              </div>

              {/* Crisp readable Trust Strip */}
              <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-3 border-t border-white/15 text-xs text-white/75">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#00D878]" />
                  <span>TMDB Global + Indian Cinema</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-sky-400" />
                  <span>Letterboxd CSV Sync</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-violet-300" />
                  <span>Private Row-Level Security</span>
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* ================================================================
            ACT II — "3D WHITES" FLOATING DAYLIGHT CARDS OVER DAYLIGHT WEBGL WORLD
           ================================================================ */}
        <section id="why-cineaste" className="relative text-[#090B10] pt-28 pb-36">
          <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start">
            {/* Sticky Left Heading (offset safely below header with generous bottom travel so it never clips) */}
            <div className="lg:col-span-5 lg:sticky lg:top-24 space-y-6 bg-[#F4F6FA]/70 backdrop-blur-md rounded-3xl p-5 sm:p-7">
              <p className="font-mono text-[11px] uppercase tracking-[0.24em] text-slate-600 font-semibold">
                Act II • Sculpted In Daylight White
              </p>

              <h2
                className="leading-[1.03] text-[#090B10]"
                style={{ fontSize: "clamp(2rem, 1.4rem + 2.3vw, 3.35rem)" }}
              >
                <span className="block font-heading font-light tracking-[-0.03em]">
                  No more great films
                </span>
                <span className="block font-cinematic italic font-medium">
                  buried in your camera roll.
                </span>
              </h2>

              <p className="font-editorial text-base sm:text-lg text-slate-700 leading-relaxed max-w-[44ch]">
                Most apps bury tips inside noisy algorithms. Here the 3D prism opens around you in
                daylight as scattered captures align into one permanent film vault.
              </p>

              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => launchAuth("signup")}
                  className="min-h-[48px] px-6 rounded-full bg-[#090B10] hover:bg-black text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 shadow-[0_18px_36px_-10px_rgba(9,11,16,0.45)] transition cursor-pointer"
                >
                  <span>Claim Your Quiet Vault</span>
                  <ArrowRight className="w-4 h-4 text-[#00D878]" />
                </button>
              </div>
            </div>

            {/* Right Column: Translucent Ceramic-White 3D Cards + Live Match Card */}
            <div className="lg:col-span-7 landing-perspective space-y-8">
              {ARCHITECTURAL_CHAPTERS.map((step) => (
                <div
                  key={step.code}
                  className={`landing-ceramic-card ${step.anim} rounded-[30px] p-7 sm:p-9 space-y-4`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-mono text-[11px] font-semibold tracking-widest text-slate-500">
                      {step.code}
                    </span>
                    <span className="px-3 py-1 rounded-full bg-slate-900/[0.07] text-[11px] font-semibold text-slate-800">
                      {step.tag}
                    </span>
                  </div>

                  <h3 className="font-cinematic text-2xl sm:text-3xl font-semibold text-[#090B10] leading-tight">
                    {step.title}
                  </h3>

                  <p className="text-sm sm:text-base text-slate-700 leading-relaxed">
                    {step.desc}
                  </p>
                </div>
              ))}

              <div className="landing-slab-daylight-b rounded-[32px] bg-[#090B12] text-white p-7 sm:p-9 shadow-[0_38px_80px_-20px_rgba(15,23,42,0.5)] flex flex-col sm:flex-row sm:items-center justify-between gap-6">
                <div className="flex items-center gap-4 min-w-0">
                  <div className="w-14 h-20 rounded-xl overflow-hidden shrink-0 ring-1 ring-white/25 bg-[#121624]">
                    <img
                      src={WEBGL_HERO_FILMS[0].poster}
                      alt={WEBGL_HERO_FILMS[0].title}
                      loading="eager"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="min-w-0 space-y-1">
                    <span className="inline-block font-mono text-[10px] uppercase tracking-widest text-[#00D878]">
                      Verified Capture Match
                    </span>
                    <p className="font-cinematic text-2xl font-semibold text-white truncate">
                      Interstellar (2014)
                    </p>
                    <p className="text-xs text-white/75 truncate">
                      1 Paste → Watchlist Synced • 0 Duplicates
                    </p>
                  </div>
                </div>

                <Link
                  href="/discover"
                  className="shrink-0 min-h-[42px] px-5 rounded-full landing-white-pill text-xs font-bold inline-flex items-center gap-1.5 transition hover:scale-[1.02]"
                >
                  <span>Test Live Index</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* ================================================================
            ACT III — VERTICAL-SCROLL-SWEPT 3D TUNNEL & COLOR-PETAL SPECTRUM
           ================================================================ */}
        <section
          id="color-petals"
          className="relative py-28 sm:py-36 overflow-hidden bg-gradient-to-b from-[#050509]/90 via-[#070812]/58 to-[#050509]/88"
        >
          <div
            aria-hidden="true"
            className="landing-giant-type hidden lg:block absolute top-14 right-10 text-[9.5rem]"
          >
            Spectrum.
          </div>

          <div className="relative z-10 max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 space-y-10">
            <div className="max-w-2xl space-y-4">
              <p className="font-mono text-[11px] uppercase tracking-[0.24em] text-sky-300 font-semibold">
                Act III • Scroll-Driven Discovery Tunnel
              </p>
              <h2
                className="text-white leading-[1.03]"
                style={{ fontSize: "clamp(2.1rem, 1.5rem + 2.4vw, 3.5rem)" }}
              >
                <span className="font-heading font-light tracking-[-0.03em]">Taste by </span>
                <span className="font-cinematic italic font-medium text-sky-200">
                  Color &amp; Mood
                </span>
                <span className="font-heading font-light tracking-[-0.03em]">, propelled by scroll.</span>
              </h2>
            </div>

            <InteractiveColorPetalShowcase onLaunchAuth={launchAuth} />
          </div>
        </section>

        {/* ================================================================
            ACT IV — STICKY 220VH AUTO-SCROLLING VAULT 3D LAYER STACK
           ================================================================ */}
        <section
          ref={vaultSectionRef}
          id="vault-bento"
          className="relative min-h-[210vh] py-20 border-t border-white/[0.08]"
        >
          <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 lg:sticky lg:top-24 space-y-14">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
              {/* Left 5 Cols: Auto-Advancing Scroll Telemetry Index (Frosted obsidian backing for crisp legibility) */}
              <div className="lg:col-span-5 space-y-5 rounded-[28px] bg-[#060812]/82 backdrop-blur-xl p-5 sm:p-7 border border-white/10 shadow-2xl">
                <div className="flex items-center justify-between">
                  <p className="font-mono text-[11px] uppercase tracking-[0.24em] text-sky-300 font-semibold">
                    Act IV • Scroll-Driven Vault Stack
                  </p>
                  <span className="font-mono text-xs text-white/80 tabular-nums">
                    0{activeVaultIdx + 1} / 0{VAULT_MODES.length}
                  </span>
                </div>

                <div className="divide-y divide-white/15 border-y border-white/15">
                  {VAULT_MODES.map((item, idx) => {
                    const active = idx === activeVaultIdx;
                    return (
                      <button
                        key={item.num}
                        type="button"
                        onClick={() => {
                          manualVaultLockRef.current = Date.now() + 2400;
                          setActiveVaultIdx(idx);
                        }}
                        className="w-full py-4 text-left flex items-start justify-between gap-4 cursor-pointer transition"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-3">
                            <span
                              className={`font-mono text-xs font-semibold ${
                                active ? "text-[#00D878]" : "text-white/65"
                              }`}
                            >
                              {item.num}
                            </span>
                            <span
                              className={`font-cinematic text-2xl sm:text-3xl transition-colors ${
                                active ? "text-white font-semibold italic" : "text-white/75 hover:text-white"
                              }`}
                            >
                              {item.label}
                            </span>
                          </div>
                          {active && (
                            <p className="text-xs sm:text-sm text-white/85 pl-7 pt-1 leading-relaxed max-w-[42ch]">
                              {item.desc}
                            </p>
                          )}
                        </div>
                        <span
                          aria-hidden="true"
                          className={`mt-2 w-2 h-2 rounded-full shrink-0 transition ${
                            active ? "bg-[#00D878] scale-125" : "bg-white/25"
                          }`}
                        />
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Right 7 Cols: 3D Stacked Perspective Card Fan cycling on scroll (`perspective(1400px)`) */}
              <div className="lg:col-span-7 landing-perspective">
                <div className="relative h-[370px] sm:h-[400px] landing-preserve-3d">
                  {VAULT_MODES.map((card, idx) => {
                    const delta = idx - activeVaultIdx;
                    const isFront = delta === 0;
                    const translateY = delta < 0 ? -36 + delta * 12 : delta * 24;
                    const translateZ = isFront ? 36 : -Math.abs(delta) * 70;
                    const rotateX = isFront ? 0 : delta > 0 ? -8 : 10;
                    const rotateY = isFront ? 0 : -5;
                    const opacity = Math.max(0.32, 1 - Math.abs(delta) * 0.25);

                    return (
                      <div
                        key={card.num}
                        style={{
                          transform: `perspective(1400px) translate3d(0, ${translateY}px, ${translateZ}px) rotateX(${rotateX}deg) rotateY(${rotateY}deg)`,
                          opacity,
                          zIndex: VAULT_MODES.length - Math.abs(delta),
                          pointerEvents: isFront ? "auto" : "none",
                        }}
                        className="absolute inset-0 transition-all duration-500 ease-out"
                      >
                        <Tilt3DCard maxTilt={5} className="h-full">
                          <SpotlightHost
                            className={`h-full rounded-[32px] p-6 sm:p-9 flex flex-col justify-between transition-colors duration-300 border ${
                              isFront
                                ? "bg-[#0B0E18]/[0.96] backdrop-blur-2xl border-white/20 shadow-[0_32px_70px_-15px_rgba(0,0,0,0.92)]"
                                : "bg-[#080B14]/[0.88] border-white/10 shadow-2xl"
                            }`}
                          >
                            <div className="flex items-center justify-between text-xs">
                              <span
                                className={`font-mono uppercase tracking-widest font-semibold ${
                                  isFront ? "text-[#00D878]" : "text-white/40"
                                }`}
                              >
                                {card.num} // {card.highlight}
                              </span>
                              <FileSpreadsheet className="w-4 h-4 text-white/60" />
                            </div>

                            <div
                              className={`flex-1 flex flex-col justify-between pt-5 transition-opacity duration-300 ${
                                isFront ? "opacity-100" : "opacity-0 pointer-events-none select-none"
                              }`}
                            >
                              <div className="space-y-3">
                                <h3 className="font-heading text-2xl sm:text-3xl font-light tracking-[-0.02em] text-white">
                                  {card.title}
                                </h3>
                                <p className="font-editorial italic text-base sm:text-lg text-white/80">
                                  {card.note}
                                </p>
                                <p className="font-mono text-[11px] uppercase tracking-wider text-sky-300">
                                  {card.metricLabel}
                                </p>
                              </div>

                              <div className="flex items-center justify-between gap-4 pt-2">
                                <div className="flex -space-x-3">
                                  {card.posters.map((pIdx) => {
                                    const f = WEBGL_HERO_FILMS[pIdx];
                                    return (
                                      <div
                                        key={`${card.num}-${f.id}`}
                                        className="w-12 h-[72px] rounded-xl overflow-hidden shadow-2xl ring-1 ring-white/30 bg-[#0F1322]"
                                      >
                                        <img
                                          src={f.poster}
                                          alt={f.title}
                                          loading="eager"
                                          className="w-full h-full object-cover"
                                        />
                                      </div>
                                    );
                                  })}
                                </div>

                                <button
                                  type="button"
                                  onClick={() => launchAuth("signup")}
                                  className="min-h-[44px] px-5 rounded-full landing-white-pill text-xs font-bold inline-flex items-center gap-2 transition hover:scale-[1.03] cursor-pointer"
                                >
                                  <span>Unlock Step {card.num}</span>
                                  <ArrowRight className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          </SpotlightHost>
                        </Tilt3DCard>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Kinetic Mixed-Serif World & Regional Indian Cinema Marquee */}
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.2em] text-white/75">
                  <Globe2 className="w-3.5 h-3.5 text-sky-300" />
                  <span>First-Class Regional &amp; Global Catalog Coverage</span>
                </div>
                <button
                  type="button"
                  onClick={() => setMarqueePaused((p) => !p)}
                  aria-label={
                    marqueePaused ? "Play language index marquee" : "Pause language index marquee"
                  }
                  className="inline-flex items-center gap-1.5 min-h-[32px] px-3 rounded-full bg-white/[0.1] hover:bg-white/[0.2] text-[11px] font-medium text-white transition cursor-pointer shrink-0"
                >
                  {marqueePaused ? (
                    <>
                      <Play className="w-3 h-3 fill-current" />
                      <span>Play</span>
                    </>
                  ) : (
                    <>
                      <Pause className="w-3 h-3 fill-current" />
                      <span>Pause</span>
                    </>
                  )}
                </button>
              </div>

              <div className="overflow-hidden py-3.5 px-3 rounded-2xl bg-[#06070D]/85 backdrop-blur-xl border border-white/10 shadow-[0_18px_40px_-14px_rgba(0,0,0,0.8)]">
                <div className={`landing-marquee-track items-center ${marqueePaused ? "is-paused" : ""}`}>
                  {[...CINEMA_WAVES, ...CINEMA_WAVES].map((wave, idx) => (
                    <Link
                      key={`${wave.name}-${idx}`}
                      href="/discover"
                      className={`shrink-0 hover:text-sky-300 transition ${wave.style}`}
                    >
                      {wave.name}
                    </Link>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ================================================================
            ACT V — APERTURE ECLIPSE CLOSING INVITATION OVER LIVE WEBGL 3D CROWN
           ================================================================ */}
        <section className="relative py-28 sm:py-36">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 text-center">
            <div className="landing-glass-card rounded-[38px] p-8 sm:p-14 space-y-7">
              <div className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.26em] text-sky-300">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Your Personal Cinema Archive Awaits</span>
              </div>

              <h2
                className="text-white leading-[1.02]"
                style={{ fontSize: "clamp(2.35rem, 1.7rem + 3vw, 4.4rem)" }}
              >
                <span className="block font-heading font-light tracking-[-0.04em]">
                  Your Movie Life,
                </span>
                <span className="block font-cinematic italic font-medium text-sky-200">
                  Curated Forever.
                </span>
              </h2>

              <p className="font-editorial text-lg text-white/80 max-w-[44ch] mx-auto">
                Sign in with Email or Google to carry your watchlist, screening notes, ratings, and
                collections seamlessly across every screen.
              </p>

              <div className="flex flex-wrap items-center justify-center gap-3.5 pt-2">
                <button
                  type="button"
                  onClick={() => launchAuth("signup")}
                  className="min-h-[52px] px-8 rounded-full landing-white-pill text-sm font-bold inline-flex items-center gap-2 hover:scale-[1.03] transition cursor-pointer"
                >
                  <span>Create Free Account</span>
                  <ArrowRight className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() => launchAuth("signin")}
                  className="min-h-[52px] px-7 rounded-full bg-white/[0.1] hover:bg-white/[0.18] backdrop-blur-xl text-white text-sm font-semibold transition cursor-pointer"
                >
                  Log In
                </button>

                <Link
                  href="/discover"
                  className="min-h-[52px] px-5 text-sm font-medium text-white/85 hover:text-sky-300 inline-flex items-center gap-1.5 transition"
                >
                  <Compass className="w-4 h-4" />
                  <span>Open Guest Index</span>
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Architectural Legal Footer */}
      <footer className="relative z-10 py-10 border-t border-white/10 bg-[#040407]/95 backdrop-blur-xl">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-white/70">
          <div className="flex items-center gap-3">
            <CineasteLogo size={20} showWordmark={true} forceLightWordmark={true} />
            <span>•</span>
            <span className="font-editorial italic text-sm text-white/80">
              Your Second Brain for Movies
            </span>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-6">
            <Link href="/discover" className="hover:text-white transition">
              Discover
            </Link>
            <Link href="/dashboard" className="hover:text-white transition">
              Dashboard
            </Link>
            <Link href="/legal/privacy" className="hover:text-white transition">
              Privacy
            </Link>
            <Link href="/legal/terms" className="hover:text-white transition">
              Terms
            </Link>
            <Link href="/legal/cookies" className="hover:text-white transition">
              Cookies
            </Link>
            <Link href="/legal/data" className="hover:text-white transition">
              Data
            </Link>
          </div>
        </div>
      </footer>

      <AuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        defaultMode={authMode}
        onSuccess={() => {
          setAuthModalOpen(false);
          router.push("/dashboard");
        }}
      />
    </div>
  );
}
