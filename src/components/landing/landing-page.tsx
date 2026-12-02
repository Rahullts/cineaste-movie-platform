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
  CinemaWebGLStage,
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
  },
  {
    num: "02",
    label: "Screening Diary",
    title: "Chronological personal cinema memory.",
    desc: "Record watched dates, rewatches, candid screening notes, and real runtime hours.",
    highlight: "9.4 ★ • IMAX Log",
    note: "\"Honest reflections isolated privately per account.\"",
  },
  {
    num: "03",
    label: "Curated Shelves",
    title: "Build atmospheric mood collections.",
    desc: "Organize midnight thrillers, architectural sci-fi, or Tamil & Malayalam classics.",
    highlight: "Cloud Synced • RLS",
    note: "\"Instant command palette jump across all shelves.\"",
  },
  {
    num: "04",
    label: "Letterboxd Import",
    title: "One-minute CSV migration.",
    desc: "Drop watched.csv, ratings.csv, or watchlist.csv into My Library after signing in.",
    highlight: "watched • ratings • lists",
    note: "\"Bring years of cinema logs seamlessly.\"",
  },
];

const CINEMA_WAVES = [
  { name: "Tamil New Wave", style: "font-cinematic italic text-2xl sm:text-3xl text-white" },
  { name: "Malayalam Cinema", style: "font-heading font-light text-lg sm:text-xl text-white/75" },
  { name: "Korean Thrillers", style: "font-cinematic italic text-2xl sm:text-3xl text-sky-300" },
  { name: "Telugu Epics", style: "font-heading font-light text-lg sm:text-xl text-white/75" },
  { name: "French Arthouse", style: "font-cinematic italic text-2xl sm:text-3xl text-violet-300" },
  { name: "Japanese Anime", style: "font-heading font-light text-lg sm:text-xl text-white/75" },
  { name: "Hindi Classics", style: "font-cinematic italic text-2xl sm:text-3xl text-amber-200" },
  { name: "Bengali & Marathi", style: "font-heading font-light text-lg sm:text-xl text-white/75" },
];

export function LandingPage() {
  const router = useRouter();
  const { isAuthenticated, isLoaded } = useUser();
  const [sculptureMode, setSculptureMode] = React.useState<SculptureMode>("helix");
  const [authModalOpen, setAuthModalOpen] = React.useState(false);
  const [authMode, setAuthMode] = React.useState<"signin" | "signup">("signup");
  const [activeVaultIdx, setActiveVaultIdx] = React.useState(0);
  const [marqueePaused, setMarqueePaused] = React.useState(false);
  const progressBarRef = React.useRef<HTMLDivElement | null>(null);

  React.useEffect(() => {
    if (isLoaded && isAuthenticated) {
      router.replace("/dashboard");
    }
  }, [isLoaded, isAuthenticated, router]);

  // Progressive fallback for scroll progress indicator (MWG scroll-progress-indicator)
  React.useEffect(() => {
    if (typeof window === "undefined") return;
    const supportsNative =
      typeof CSS !== "undefined" &&
      typeof CSS.supports === "function" &&
      CSS.supports("animation-timeline", "scroll()");
    const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (supportsNative || prefersReduced) return;

    let rafPending = false;
    const updateProgress = () => {
      rafPending = false;
      const el = progressBarRef.current;
      if (!el) return;
      const scrollable = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const pct = Math.max(0, Math.min(1, (window.scrollY || 0) / scrollable));
      el.style.transform = `scaleX(${pct.toFixed(4)})`;
    };

    const onScroll = () => {
      if (!rafPending) {
        rafPending = true;
        window.requestAnimationFrame(updateProgress);
      }
    };
    updateProgress();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const launchAuth = (mode: "signin" | "signup") => {
    setAuthMode(mode);
    setAuthModalOpen(true);
  };

  const activeVault = VAULT_MODES[activeVaultIdx] || VAULT_MODES[0];

  return (
    <div className="landing-root min-h-screen relative selection:bg-sky-300 selection:text-black">
      {/* Iridescent Top Scroll Progress Hairline */}
      <div ref={progressBarRef} className="landing-scroll-progress" aria-hidden="true" />

      {/* ================================================================
          FULL-WIDTH ARCHITECTURAL HEADER (Minimalist Edge-to-Edge Translucent)
         ================================================================ */}
      <header className="sticky top-0 z-40 w-full bg-[#050509]/[0.88] backdrop-blur-2xl border-b border-white/[0.08]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <Link href="/" className="shrink-0 focus:outline-none">
              <CineasteLogo size={23} showWordmark={true} forceLightWordmark={true} />
            </Link>
            <span className="hidden lg:inline-block h-3.5 w-px bg-white/15" aria-hidden="true" />
            <span className="hidden lg:inline-block font-mono text-[10px] uppercase tracking-[0.22em] text-white/45 whitespace-nowrap">
              Archive Edition • Spatial 3D
            </span>
          </div>

          <nav
            aria-label="Primary landing sections"
            className="hidden md:flex items-center gap-7 text-xs font-medium tracking-wide text-white/70"
          >
            <a href="#why-cineaste" className="hover:text-white transition-colors">
              01. Clarity
            </a>
            <a href="#color-petals" className="hover:text-white transition-colors">
              02. Spectrum
            </a>
            <a href="#vault-bento" className="hover:text-white transition-colors">
              03. Atelier
            </a>
            <Link href="/discover" className="hover:text-sky-300 transition-colors inline-flex items-center gap-1">
              <span>Catalog</span>
              <ArrowUpRight className="w-3 h-3" />
            </Link>
          </nav>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={() => launchAuth("signin")}
              className="min-h-[40px] px-3.5 sm:px-4 rounded-full text-xs font-semibold text-white/85 hover:text-white hover:bg-white/[0.08] transition cursor-pointer whitespace-nowrap"
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => launchAuth("signup")}
              className="min-h-[40px] px-4 sm:px-5 rounded-full landing-white-pill text-xs font-bold hover:scale-[1.02] transition cursor-pointer whitespace-nowrap"
            >
              Enter Vault
            </button>
          </div>
        </div>
      </header>

      <main>
        {/* ================================================================
            ACT I — FULL-BLEED THREE.JS WEBGL 3D HERO (NO RECTANGULAR BOXES!)
           ================================================================ */}
        <section
          id="hero-stage"
          className="relative landing-petal-stage min-h-[calc(100vh-4rem)] flex items-center overflow-hidden py-10 lg:py-0"
        >
          {/* Background Luminous Chromatic Color Petals */}
          <div className="pointer-events-none absolute inset-0" aria-hidden="true">
            <div className="landing-color-petal landing-petal-iridescent landing-float-ambient absolute -top-24 right-1/4 w-[520px] h-[520px] opacity-65" />
            <div className="landing-color-petal landing-petal-iridescent landing-float-ambient-alt absolute -bottom-32 -left-20 w-[420px] h-[420px] opacity-40" />
          </div>

          {/* Right Full-Bleed Real-Time Three.js WebGL 3D Cinema Stage */}
          <div className="hidden lg:block lg:absolute lg:inset-y-0 lg:right-0 lg:w-[60%] z-0">
            <CinemaWebGLStage
              mode={sculptureMode}
              onModeChange={setSculptureMode}
              className="w-full h-full"
            />
            {/* Soft Left Feather Blending WebGL Seamlessly Behind Foreground Typography */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 left-0 w-44 bg-gradient-to-r from-[#050509] via-[#050509]/70 to-transparent"
            />
          </div>

          {/* Foreground Editorial Luxury Display Hero Content */}
          <div className="relative z-10 max-w-[1440px] w-full mx-auto px-4 sm:px-8 lg:px-12">
            <div className="max-w-2xl space-y-6 lg:space-y-7">
              <div className="font-mono text-[11px] uppercase tracking-[0.26em] text-sky-300/90 flex items-center gap-2">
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

              <p className="font-editorial text-lg sm:text-xl text-white/75 leading-relaxed max-w-[46ch]">
                Your quiet second brain for cinema—transform scattered reels, midnight screenshots,
                and video essays into an enduring archive with{" "}
                <em className="text-white">real-time 3D spatial exploration</em>.
              </p>

              {/* Magnetic Conversion CTAs */}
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
                  className="min-h-[50px] px-6 rounded-full bg-white/[0.08] hover:bg-white/[0.15] backdrop-blur-xl text-white text-sm font-semibold inline-flex items-center gap-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.2)] transition cursor-pointer"
                >
                  <span>Sign In</span>
                </button>

                <Link
                  href="/discover"
                  className="min-h-[50px] px-4 text-sm font-medium text-white/70 hover:text-sky-300 inline-flex items-center gap-1.5 transition"
                >
                  <Compass className="w-4 h-4" />
                  <span>Explore Catalog</span>
                </Link>
              </div>

              {/* Clean Verification Signal Strip */}
              <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-3 border-t border-white/10 text-xs text-white/55">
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

            {/* Mobile/Tablet Interactive Three.js WebGL Stage */}
            <div className="lg:hidden mt-10 h-[360px] sm:h-[430px] w-full rounded-3xl overflow-hidden bg-black/30">
              <CinemaWebGLStage
                mode={sculptureMode}
                onModeChange={setSculptureMode}
                className="w-full h-full"
              />
            </div>
          </div>
        </section>

        {/* ================================================================
            ACT II — PURE DAYLIGHT "3D WHITES" STICKY EDITORIAL SCROLL CHAPTER
           ================================================================ */}
        <section
          id="why-cineaste"
          className="relative landing-daylight-grid text-[#090B10] py-24 sm:py-32"
        >
          {/* Pastel Watercolor Petals floating softly behind Pure White 3D Cards */}
          <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
            <div className="landing-petal-pastel landing-petal-bloom absolute top-16 left-1/4 w-[480px] h-[480px] opacity-65" />
            <div className="landing-petal-pastel landing-petal-bloom absolute bottom-12 right-1/6 w-[440px] h-[380px] opacity-55" />
            <div className="landing-giant-type-light hidden lg:block absolute top-12 right-8 text-[10rem]">
              Clarity.
            </div>
          </div>

          <div className="relative z-10 max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start">
            {/* STICKY PINNED EDITORIAL LEFT COLUMN (TDA / MachinaFusion Sticky Scroll Rhythm!) */}
            <div className="lg:col-span-5 lg:sticky lg:top-28 space-y-6">
              <p className="font-mono text-[11px] uppercase tracking-[0.24em] text-slate-500">
                Act II • Sculpted In Daylight White
              </p>

              <h2
                className="leading-[1.03] text-[#090B10]"
                style={{ fontSize: "clamp(2.1rem, 1.5rem + 2.5vw, 3.6rem)" }}
              >
                <span className="block font-heading font-light tracking-[-0.03em]">
                  No more great films
                </span>
                <span className="block font-cinematic italic font-medium">
                  buried in your camera roll.
                </span>
              </h2>

              <p className="font-editorial text-base sm:text-lg text-slate-600 leading-relaxed max-w-[44ch]">
                Most discovery apps feed endless noise. Cineaste is an{" "}
                <em className="text-[#090B10]">intentional vessel</em> for what actually moved you—before
                you lose the link on movie night.
              </p>

              <div className="pt-2 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => launchAuth("signup")}
                  className="min-h-[48px] px-6 rounded-full bg-[#090B10] hover:bg-black text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 shadow-[0_18px_36px_-10px_rgba(9,11,16,0.4)] transition cursor-pointer"
                >
                  <span>Claim Your Quiet Vault</span>
                  <ArrowRight className="w-4 h-4 text-[#00D878]" />
                </button>
              </div>
            </div>

            {/* RIGHT COLUMN — STAGGERED 3D PORCELAIN CARDS UNFOLDING ON SCROLL */}
            <div className="lg:col-span-7 landing-perspective space-y-8">
              {ARCHITECTURAL_CHAPTERS.map((step) => (
                <div
                  key={step.code}
                  className={`landing-ceramic-card ${step.anim} rounded-[30px] p-7 sm:p-9 space-y-4`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-mono text-[11px] font-semibold tracking-widest text-slate-400">
                      {step.code}
                    </span>
                    <span className="px-3 py-1 rounded-full bg-slate-900/[0.06] text-[11px] font-semibold text-slate-700">
                      {step.tag}
                    </span>
                  </div>

                  <h3 className="font-cinematic text-2xl sm:text-3xl font-semibold text-[#090B10] leading-tight">
                    {step.title}
                  </h3>

                  <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                    {step.desc}
                  </p>
                </div>
              ))}

              {/* Daylight -> Nocturnal Convergence Card */}
              <div className="landing-slab-daylight-b rounded-[32px] bg-[#090B12] text-white p-7 sm:p-9 shadow-[0_38px_80px_-20px_rgba(15,23,42,0.45)] flex flex-col sm:flex-row sm:items-center justify-between gap-6">
                <div className="flex items-center gap-4 min-w-0">
                  <div className="w-14 h-20 rounded-xl overflow-hidden shrink-0 ring-1 ring-white/25 bg-[#121624]">
                    <img
                      src={WEBGL_HERO_FILMS[0].poster}
                      alt={WEBGL_HERO_FILMS[0].title}
                      loading="lazy"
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
                    <p className="text-xs text-white/65 truncate">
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
            ACT III — COLOR-PETAL SPECTRUM & 3D POSTER MONOLITH TUNNEL
           ================================================================ */}
        <section id="color-petals" className="relative py-24 sm:py-32 overflow-hidden">
          <div
            aria-hidden="true"
            className="landing-giant-type hidden lg:block absolute top-14 right-10 text-[10rem]"
          >
            Spectrum.
          </div>

          <div className="relative z-10 max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 space-y-10">
            <div className="max-w-2xl space-y-4">
              <p className="font-mono text-[11px] uppercase tracking-[0.24em] text-sky-300/85">
                Act III • Live Discovery Tunnel
              </p>
              <h2
                className="text-white leading-[1.03]"
                style={{ fontSize: "clamp(2.1rem, 1.5rem + 2.4vw, 3.5rem)" }}
              >
                <span className="font-heading font-light tracking-[-0.03em]">Taste by </span>
                <span className="font-cinematic italic font-medium text-sky-200">
                  Color &amp; Mood
                </span>
                <span className="font-heading font-light tracking-[-0.03em]">, never clickbait.</span>
              </h2>
            </div>

            <InteractiveColorPetalShowcase onLaunchAuth={launchAuth} />
          </div>
        </section>

        {/* ================================================================
            ACT IV — EDITORIAL VAULT ATELIER & MULTILINGUAL CINEMA RIBBON
           ================================================================ */}
        <section id="vault-bento" className="relative py-24 sm:py-32 border-t border-white/[0.06]">
          <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 space-y-16">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
              {/* Left 6 Cols: Architectural Hairline Selector Index */}
              <div className="lg:col-span-6 space-y-4">
                <p className="font-mono text-[11px] uppercase tracking-[0.24em] text-white/45 pb-2">
                  Act IV • Vault Architecture
                </p>

                <div className="divide-y divide-white/10 border-y border-white/10">
                  {VAULT_MODES.map((item, idx) => {
                    const active = idx === activeVaultIdx;
                    return (
                      <button
                        key={item.num}
                        type="button"
                        onClick={() => setActiveVaultIdx(idx)}
                        className="w-full py-5 text-left flex items-start justify-between gap-4 group cursor-pointer transition"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-3">
                            <span className="font-mono text-xs text-white/40">{item.num}</span>
                            <span
                              className={`font-cinematic text-2xl sm:text-3xl transition-colors ${
                                active ? "text-white font-semibold italic" : "text-white/55 group-hover:text-white/85"
                              }`}
                            >
                              {item.label}
                            </span>
                          </div>
                          {active && (
                            <p className="text-sm text-white/65 pl-7 pt-1 max-w-[46ch] leading-relaxed">
                              {item.desc}
                            </p>
                          )}
                        </div>
                        <ArrowRight
                          className={`w-4 h-4 shrink-0 mt-2 transition-transform ${
                            active ? "text-sky-300 translate-x-1" : "text-white/25 group-hover:text-white/60"
                          }`}
                        />
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Right 6 Cols: Floating Tilted 3D Perspective Layer Preview */}
              <div className="lg:col-span-6 landing-perspective">
                <Tilt3DCard maxTilt={6}>
                  <SpotlightHost className="landing-glass-card rounded-[34px] p-7 sm:p-10 space-y-8">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-mono uppercase tracking-widest text-sky-300">
                        {activeVault.highlight}
                      </span>
                      <FileSpreadsheet className="w-4 h-4 text-white/45" />
                    </div>

                    <div className="space-y-3">
                      <h3 className="font-heading text-2xl sm:text-3xl font-light tracking-[-0.02em] text-white">
                        {activeVault.title}
                      </h3>
                      <p className="font-editorial italic text-lg text-white/70">
                        {activeVault.note}
                      </p>
                    </div>

                    {/* Floating 3D Poster & Badge Cluster */}
                    <div className="flex items-center justify-between gap-4 pt-2">
                      <div className="flex -space-x-3">
                        {WEBGL_HERO_FILMS.slice(0, 4).map((f) => (
                          <div
                            key={f.id}
                            className="w-12 h-[72px] rounded-xl overflow-hidden shadow-2xl ring-1 ring-white/25 bg-[#0F1322]"
                          >
                            <img
                              src={f.poster}
                              alt={f.title}
                              loading="lazy"
                              className="w-full h-full object-cover"
                            />
                          </div>
                        ))}
                      </div>

                      <button
                        type="button"
                        onClick={() => launchAuth("signup")}
                        className="min-h-[44px] px-5 rounded-full landing-white-pill text-xs font-bold inline-flex items-center gap-2 transition hover:scale-[1.03] cursor-pointer"
                      >
                        <span>Start Using This</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </SpotlightHost>
                </Tilt3DCard>
              </div>
            </div>

            {/* Kinetic Mixed-Serif World & Regional Indian Cinema Marquee */}
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.2em] text-white/50">
                  <Globe2 className="w-3.5 h-3.5 text-sky-300" />
                  <span>First-Class Regional &amp; Global Catalog Coverage</span>
                </div>
                <button
                  type="button"
                  onClick={() => setMarqueePaused((p) => !p)}
                  aria-label={
                    marqueePaused ? "Play language index marquee" : "Pause language index marquee"
                  }
                  className="inline-flex items-center gap-1.5 min-h-[32px] px-3 rounded-full bg-white/[0.08] hover:bg-white/[0.15] text-[11px] font-medium text-white transition cursor-pointer shrink-0"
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

              <div className="overflow-hidden py-3 border-y border-white/[0.07]">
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
            ACT V — APERTURE ECLIPSE CLOSING INVITATION
           ================================================================ */}
        <section className="relative py-28 sm:py-36 overflow-hidden landing-petal-stage">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[560px] h-[560px] rounded-full bg-[radial-gradient(circle,rgba(255,255,255,0.12)_0%,rgba(96,165,250,0.16)_32%,rgba(192,132,252,0.14)_58%,transparent_76%)] blur-2xl"
          />

          <div className="relative z-10 max-w-4xl mx-auto px-4 sm:px-6 text-center space-y-7">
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

            <p className="font-editorial text-lg text-white/70 max-w-[44ch] mx-auto">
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
                className="min-h-[52px] px-7 rounded-full bg-white/[0.08] hover:bg-white/[0.15] backdrop-blur-xl text-white text-sm font-semibold transition cursor-pointer"
              >
                Log In
              </button>

              <Link
                href="/discover"
                className="min-h-[52px] px-5 text-sm font-medium text-white/75 hover:text-sky-300 inline-flex items-center gap-1.5 transition"
              >
                <Compass className="w-4 h-4" />
                <span>Open Guest Index</span>
              </Link>
            </div>
          </div>
        </section>
      </main>

      {/* Architectural Legal Footer */}
      <footer className="py-10 border-t border-white/[0.07] bg-[#040407]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-white/50">
          <div className="flex items-center gap-3">
            <CineasteLogo size={20} showWordmark={true} forceLightWordmark={true} />
            <span>•</span>
            <span className="font-editorial italic text-sm text-white/60">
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
