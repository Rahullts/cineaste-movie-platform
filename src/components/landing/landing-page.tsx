"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  CheckCircle2,
  Clapperboard,
  Compass,
  FileSpreadsheet,
  Film,
  Globe2,
  Layers,
  Pause,
  Play,
  ShieldCheck,
  Sparkles,
  Star,
} from "lucide-react";
import { CineasteLogo } from "@/components/ui/cineaste-logo";
import { useUser } from "@/lib/user-context";
import { AuthModal } from "@/components/auth/auth-modal";
import {
  Hero3DStage,
  InteractiveColorPetalShowcase,
  SHOWCASE_FILMS,
  SpotlightHost,
  Tilt3DCard,
} from "./interactive-3d-showcase";
import "./landing-scroll.css";

const LOST_REEL_PAINS = [
  {
    code: "01",
    source: "Reels, Shorts & Video Essays",
    pain: "That 2-minute breakdown of a cult noir thriller vanishes three scrolls later beneath unrelated clips.",
    petalTint: "from-emerald-400 to-cyan-400",
    badgeText: "Saved in Instagram / YouTube",
    animClass: "landing-slab-3d-left",
  },
  {
    code: "02",
    source: "Camera Roll Title Screenshots",
    pain: "Unsearchable title cards sitting inside four thousand photos when Friday movie night actually starts.",
    petalTint: "from-violet-400 to-fuchsia-400",
    badgeText: "Lost in Photos App",
    animClass: "landing-slab-3d",
  },
  {
    code: "03",
    source: "Scattered Chats & Group Threads",
    pain: "Must-watch Indian, Korean, and arthouse tips split across WhatsApp, DMs, and half-open browser tabs.",
    petalTint: "from-amber-400 to-rose-400",
    badgeText: "Fragmented Notes",
    animClass: "landing-slab-3d-right",
  },
];

const VAULT_MODES = [
  {
    id: "watchlist",
    label: "Watchlist Queue",
    badge: "Two-Column Command",
    headline: "Zero duplicate saves. Instant screening triage.",
    points: [
      "Deduplicated TMDB matching when you paste links or film titles",
      "Fast 1-click transition from queued film to logged screening",
      "Synced securely per account with Supabase Row-Level Security",
    ],
    accentClass: "text-[#00D878]",
    floatingTag: "Watchlist • 0 Duplicates",
    floatingStat: "12 Queued • TMDB Verified",
  },
  {
    id: "diary",
    label: "Movie Diary",
    badge: "Chronological Memory",
    headline: "Your screening timeline, notes & honest 1–10 ratings.",
    points: [
      "Log exact watched dates, rewatch milestones, and candid notes",
      "Real hours-watched math & top director stats with zero fake numbers",
      "Seamless Letterboxd watched.csv and ratings.csv import support",
    ],
    accentClass: "text-[#38BDF8]",
    floatingTag: "Screening Log • 9.4 ★",
    floatingStat: "Personal Scale • Honest Notes",
  },
  {
    id: "collections",
    label: "Curated Shelves",
    badge: "Mood Architecture",
    headline: "Organize midnight noir, comfort rewatches & festival runs.",
    points: [
      "Unlimited custom themed collections backed in cloud PostgreSQL",
      "Group films across regional Indian & global waves cleanly",
      "Command Palette quick navigation across every saved title",
    ],
    accentClass: "text-[#A855F7]",
    floatingTag: "Curated Shelf • Cloud Sync",
    floatingStat: "Global + Regional Shelves",
  },
];

const CINEMA_LANGUAGES = [
  { name: "Tamil Cinema", dot: "bg-emerald-400" },
  { name: "Malayalam New Wave", dot: "bg-cyan-400" },
  { name: "Telugu Epics", dot: "bg-amber-400" },
  { name: "Kannada Cinema", dot: "bg-rose-400" },
  { name: "Hindi Classics", dot: "bg-violet-400" },
  { name: "Bengali & Marathi", dot: "bg-emerald-300" },
  { name: "Korean Thrillers", dot: "bg-sky-400" },
  { name: "Japanese Animation", dot: "bg-fuchsia-400" },
  { name: "French Arthouse", dot: "bg-amber-300" },
  { name: "Spanish & Latin Noir", dot: "bg-rose-300" },
  { name: "Global Independent", dot: "bg-white" },
];

export function LandingPage() {
  const router = useRouter();
  const { isAuthenticated, isLoaded } = useUser();
  const [authModalOpen, setAuthModalOpen] = React.useState(false);
  const [authMode, setAuthMode] = React.useState<"signin" | "signup">("signup");
  const [activeVaultTab, setActiveVaultTab] = React.useState(0);
  const [marqueePaused, setMarqueePaused] = React.useState(false);
  const progressBarRef = React.useRef<HTMLDivElement | null>(null);

  React.useEffect(() => {
    if (isLoaded && isAuthenticated) {
      router.replace("/dashboard");
    }
  }, [isLoaded, isAuthenticated, router]);

  // Progressive fallback for scroll progress indicator when CSS scroll() timeline is unsupported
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
      const scrollable = Math.max(
        1,
        document.documentElement.scrollHeight - window.innerHeight
      );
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

  const activeVault = VAULT_MODES[activeVaultTab] || VAULT_MODES[0];

  return (
    <div className="landing-root min-h-screen relative selection:bg-[#00D878] selection:text-black">
      {/* Scroll-Driven Spectral Progress Bar */}
      <div ref={progressBarRef} className="landing-scroll-progress" aria-hidden="true" />

      {/* Floating Glassmorphic Pill Header */}
      <header className="sticky top-0 z-40 px-3 sm:px-6 lg:px-10 pt-3 pointer-events-none">
        <div className="max-w-7xl mx-auto pointer-events-auto rounded-full bg-[#090B12]/[0.92] backdrop-blur-2xl shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_20px_50px_-15px_rgba(0,0,0,0.85)] px-3.5 sm:px-5 h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <Link href="/" className="shrink-0 focus:outline-none">
              <CineasteLogo size={24} showWordmark={true} forceLightWordmark={true} />
            </Link>
            <span className="hidden lg:inline-flex items-center px-2.5 py-0.5 rounded-full bg-white/[0.08] text-[11px] font-medium text-white/75 whitespace-nowrap">
              3D Spatial Film Vault
            </span>
          </div>

          <nav
            aria-label="Landing navigation"
            className="hidden md:flex items-center gap-5 lg:gap-7 text-xs lg:text-sm font-medium text-white/75"
          >
            <a href="#why-cineaste" className="hover:text-white transition-colors whitespace-nowrap">
              3D Story
            </a>
            <a href="#color-petals" className="hover:text-white transition-colors whitespace-nowrap">
              Vibe Petals
            </a>
            <a href="#vault-bento" className="hover:text-white transition-colors whitespace-nowrap">
              Your Vault
            </a>
            <Link
              href="/discover"
              className="text-[#00D878] hover:text-white transition-colors whitespace-nowrap"
            >
              Live Index
            </Link>
          </nav>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => launchAuth("signin")}
              className="min-h-[40px] sm:min-h-[42px] px-3 sm:px-4 rounded-full text-xs sm:text-sm font-semibold text-white/85 hover:text-white hover:bg-white/[0.08] transition cursor-pointer whitespace-nowrap"
            >
              Log In
            </button>
            <button
              type="button"
              onClick={() => launchAuth("signup")}
              className="min-h-[40px] sm:min-h-[42px] px-3.5 sm:px-5 rounded-full bg-white hover:bg-[#00D878] text-[#090D16] text-xs sm:text-sm font-bold shadow-[0_8px_24px_-6px_rgba(255,255,255,0.4)] transition cursor-pointer whitespace-nowrap"
            >
              Get Started
            </button>
          </div>
        </div>
      </header>

      <main>
        {/* ================================================================
            SCREEN 3 / ACT I — HERO 3D SPATIAL STAGE + MONUMENTAL DEPTH TYPE
           ================================================================ */}
        <section
          id="hero-stage"
          className="relative landing-petal-stage pt-6 sm:pt-8 lg:pt-11 pb-14 sm:pb-20"
        >
          {/* Floating Atmospheric Color Petals */}
          <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
            <div className="landing-color-petal landing-petal-petal landing-float-ambient absolute -top-24 -left-24 w-[420px] h-[420px] opacity-80" />
            <div className="landing-color-petal landing-petal-spectrum-a landing-float-ambient-alt absolute top-12 left-1/3 w-[520px] h-[340px] opacity-55" />
            <div className="landing-giant-type hidden xl:block absolute top-14 -left-8 text-[9.5rem] opacity-40">
              CINEASTE
            </div>
          </div>

          <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-9 items-center">
            {/* Hero Left Copy & Eager Conversion CTAs */}
            <div className="lg:col-span-5 space-y-5 text-center lg:text-left">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#0B0F1A]/85 backdrop-blur-xl text-xs font-semibold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.22)]">
                <Clapperboard className="w-3.5 h-3.5 text-[#00D878]" />
                <span>Personal Cinema Memory • Reimagined in 3D</span>
              </div>

              <h1
                className="font-heading font-extrabold tracking-[-0.035em] leading-[1.03] text-white"
                style={{ fontSize: "clamp(2.35rem, 1.45rem + 3.1vw, 4.15rem)" }}
              >
                Every Frame You Love.{" "}
                <span className="bg-gradient-to-r from-[#00D878] via-[#7CE8FF] to-[#FFFFFF] bg-clip-text text-transparent">
                  Held in Living Light.
                </span>
              </h1>

              <p className="text-base sm:text-lg text-[#C4C9D8] leading-relaxed max-w-[54ch] mx-auto lg:mx-0">
                Turn fleeting Instagram reels, screenshots, YouTube essays, and midnight tips into an
                interactive spatial movie vault—with explainable taste intelligence, regional Indian
                &amp; world cinema discovery, and instant Letterboxd sync.
              </p>

              {/* Eager Pre-Login CTA Row */}
              <div className="flex flex-wrap items-center justify-center lg:justify-start gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => launchAuth("signup")}
                  className="min-h-[48px] px-6 sm:px-7 rounded-full bg-[#00D878] hover:bg-[#00EB84] text-[#050806] font-heading text-sm font-bold inline-flex items-center gap-2 shadow-[0_18px_40px_-10px_rgba(0,216,120,0.55)] transition cursor-pointer"
                >
                  <span>Start Your Free Vault</span>
                  <ArrowRight className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() => launchAuth("signin")}
                  className="min-h-[48px] px-6 rounded-full landing-white-3d text-sm font-bold inline-flex items-center gap-2 hover:scale-[1.02] transition cursor-pointer"
                >
                  <span>Sign In</span>
                </button>

                <Link
                  href="/discover"
                  className="min-h-[48px] px-4 rounded-full text-sm font-semibold text-white/80 hover:text-[#00D878] inline-flex items-center gap-1.5 transition"
                >
                  <Compass className="w-4 h-4" />
                  <span>Explore Catalog</span>
                </Link>
              </div>

              {/* Clean Verification Signal Strip */}
              <div className="flex flex-wrap items-center justify-center lg:justify-start gap-x-5 gap-y-2 pt-2 text-xs text-white/65">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#00D878]" />
                  <span>Live TMDB + Indian Index</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#38BDF8]" />
                  <span>Zero Fabricated Stats</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#A855F7]" />
                  <span>Private PostgreSQL Vault</span>
                </span>
              </div>
            </div>

            {/* Hero Right Stage: Volumetric Dual-Shell 3D Crystal + Fanned Poster Deck */}
            <div className="lg:col-span-7">
              <Hero3DStage onLaunchAuth={launchAuth} />
            </div>
          </div>
        </section>

        {/* ================================================================
            SCREEN 2 & SCREEN 1 / ACT II — "3D WHITES" SCROLLYTELLING & SPLIT BRIDGE
           ================================================================ */}
        <section
          id="why-cineaste"
          className="relative py-20 sm:py-28 landing-petal-stage overflow-hidden"
        >
          {/* Scroll-Driven Color Petals & Monumental Parallax Wordmark behind 3D White Slabs */}
          <div className="pointer-events-none absolute inset-0" aria-hidden="true">
            <div className="landing-color-petal landing-petal-bloom landing-petal-spectrum-a absolute top-12 -left-16 w-[440px] h-[440px] opacity-65" />
            <div className="landing-color-petal landing-petal-bloom landing-petal-spectrum-b absolute bottom-8 -right-20 w-[460px] h-[400px] opacity-70" />
            <div className="landing-giant-type landing-giant-parallax hidden lg:block absolute top-28 inset-x-0 text-center text-[10rem] opacity-45">
              CAPTURE
            </div>
          </div>

          <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 space-y-12">
            {/* Editorial Floating Header with TDA-inspired telemetry marker */}
            <div className="max-w-3xl mx-auto text-center space-y-4">
              <div className="inline-flex items-center gap-3 px-4 py-1.5 rounded-full landing-white-3d text-[11px] font-bold uppercase tracking-[0.18em]">
                <Layers className="w-3.5 h-3.5 text-emerald-600" />
                <span>Act II • From Scroll Chaos To Sculpted Clarity</span>
                <span className="font-mono text-slate-400">01/03</span>
              </div>
              <h2
                className="font-heading font-extrabold tracking-tight text-white"
                style={{ fontSize: "clamp(1.85rem, 1.3rem + 2.4vw, 3.2rem)" }}
              >
                Stop losing great cinema inside noisy feeds.
              </h2>
              <p className="text-sm sm:text-base text-white/75 max-w-[58ch] mx-auto">
                Scroll down to watch every scattered movie tip unfold in 3D space—collapsing noisy
                reels, screenshots, and chats into one crystal-clear vault.
              </p>
            </div>

            {/* SCREEN 2: Three Staggered 3D White Architectural Slabs with Concave Edge Accents */}
            <div className="landing-perspective grid grid-cols-1 md:grid-cols-3 gap-6 sm:gap-7">
              {LOST_REEL_PAINS.map((item, idx) => (
                <div
                  key={item.code}
                  className={`flex rounded-[28px] overflow-hidden shadow-2xl ${item.animClass} ${
                    idx === 1 ? "md:translate-y-4" : ""
                  }`}
                >
                  {/* Safe unmasked text body inside sculptural 3D porcelain white surface */}
                  <div className="flex-1 landing-white-3d p-6 sm:p-7 flex flex-col justify-between gap-6">
                    <div className="space-y-4">
                      <div className="flex items-center justify-between gap-3">
                        <span className="font-mono text-xs font-bold tracking-widest text-slate-400">
                          SIGNAL {item.code}
                        </span>
                        <span
                          className={`inline-block w-9 h-3 rounded-full bg-gradient-to-r ${item.petalTint}`}
                        />
                      </div>
                      <h3 className="font-heading text-xl font-bold text-[#090D16] leading-snug">
                        {item.source}
                      </h3>
                      <p className="text-sm text-slate-600 leading-relaxed">{item.pain}</p>
                    </div>

                    <div className="pt-3 flex items-center justify-between text-xs font-semibold text-slate-500">
                      <span>{item.badgeText}</span>
                      <span className="text-emerald-700 font-bold">→ Captured cleanly</span>
                    </div>
                  </div>
                  {/* Dedicated adjacent concave ticket cutout accent (MWG shaped-cutouts pattern) */}
                  <div
                    aria-hidden="true"
                    className={`w-4 sm:w-5 bg-gradient-to-b ${item.petalTint} landing-notch-accent shrink-0`}
                  />
                </div>
              ))}
            </div>

            {/* SCREEN 1: MachinaFusion-Inspired Porcelain White <-> Obsidian Split Convergence Slab */}
            <div className="landing-slab-3d rounded-[34px] overflow-hidden shadow-[0_38px_84px_-20px_rgba(0,0,0,0.85)] grid grid-cols-1 lg:grid-cols-12">
              {/* Left 7 Cols: Sculpted 3D White Editorial Half */}
              <div className="lg:col-span-7 landing-white-3d p-6 sm:p-9 space-y-4 flex flex-col justify-between">
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-700">
                      <Sparkles className="w-4 h-4" />
                      <span>One Unified Cineaste Vault</span>
                    </span>
                    <span className="font-mono text-[11px] font-bold text-slate-400">0 duplicates</span>
                  </div>
                  <h3 className="font-heading text-2xl sm:text-3xl font-extrabold text-[#090D16] tracking-tight">
                    One paste verifies the exact TMDB film, stores it once, and remembers why you saved it.
                  </h3>
                  <p className="text-sm text-slate-600 max-w-[58ch]">
                    No messy folders, no duplicate titles, and zero algorithmic clutter pushing ads over your own personal watchlist.
                  </p>
                </div>
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => launchAuth("signup")}
                    className="min-h-[48px] px-6 rounded-full bg-[#090D16] hover:bg-black text-white text-sm font-bold inline-flex items-center gap-2 shadow-xl transition cursor-pointer"
                  >
                    <span>Claim Your Vault</span>
                    <ArrowRight className="w-4 h-4 text-[#00D878]" />
                  </button>
                </div>
              </div>

              {/* Right 5 Cols: Contrast Obsidian Glass Capture Simulation Half */}
              <SpotlightHost className="lg:col-span-5 landing-glass-card p-6 sm:p-8 flex flex-col justify-between gap-5">
                <div className="flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[#00D878]">
                    <Film className="w-3.5 h-3.5" />
                    <span>LIVE CAPTURE OUTPUT</span>
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full bg-white/10 text-[10px] font-mono text-white/80">
                    TMDB VERIFIED
                  </span>
                </div>

                <div className="rounded-2xl bg-black/45 p-4 flex items-center gap-3.5 shadow-inner">
                  <div className="w-14 h-20 rounded-xl overflow-hidden shrink-0 bg-[#121624] ring-1 ring-white/20">
                    <img
                      src={SHOWCASE_FILMS[0].poster}
                      alt={SHOWCASE_FILMS[0].title}
                      loading="lazy"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="min-w-0 space-y-1">
                    <p className="font-heading text-sm font-bold text-white truncate">
                      Interstellar (2014)
                    </p>
                    <p className="text-xs text-white/65 truncate">Source: Saved YouTube essay</p>
                    <span className="inline-block px-2 py-0.5 rounded-full bg-[#00D878]/20 text-[#00D878] text-[10px] font-bold">
                      Queued in Watchlist • Synced
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between text-[11px] text-white/65">
                  <span>Isolated PostgreSQL Storage</span>
                  <Link href="/discover" className="text-white font-semibold hover:text-[#00D878] transition">
                    Test in Catalog →
                  </Link>
                </div>
              </SpotlightHost>
            </div>
          </div>
        </section>

        {/* ================================================================
            SCREEN 4 / ACT III — COLOR-PETAL EXPLORER & 3D POP CAROUSEL
           ================================================================ */}
        <section id="color-petals" className="relative py-20 sm:py-28">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 space-y-10">
            <div className="max-w-2xl space-y-3">
              <span className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-[#00D878]">
                <span>Act III • Color-Petal Mood Spectrum</span>
              </span>
              <h2
                className="font-heading font-extrabold tracking-tight text-white"
                style={{ fontSize: "clamp(1.8rem, 1.25rem + 2.2vw, 3rem)" }}
              >
                Pick a mood petal. Watch the cinema index shift live.
              </h2>
              <p className="text-sm sm:text-base text-white/70">
                Scroll the 3D carousel shelf horizontally, test live AI Vibe discovery right here, or
                click any color petal to shift the cinema spectrum.
              </p>
            </div>

            <InteractiveColorPetalShowcase onLaunchAuth={launchAuth} />
          </div>
        </section>

        {/* ================================================================
            SCREEN 5 / ACT IV — TILTABLE 3D VAULT BENTO & LANGUAGE RIBBON
           ================================================================ */}
        <section id="vault-bento" className="relative py-20 sm:py-28 landing-petal-stage">
          <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
            <div className="landing-color-petal landing-petal-bloom landing-petal-petal absolute top-1/3 right-0 w-[440px] h-[440px] opacity-55" />
          </div>

          <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 space-y-8">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div className="max-w-2xl space-y-3">
                <span className="text-xs font-bold uppercase tracking-[0.2em] text-[#38BDF8]">
                  ACT IV • ARCHITECTURE OF YOUR ARCHIVE
                </span>
                <h2
                  className="font-heading font-extrabold tracking-tight text-white"
                  style={{ fontSize: "clamp(1.75rem, 1.25rem + 2vw, 2.9rem)" }}
                >
                  Built for deep movie lovers, not doomscrolling feeds.
                </h2>
              </div>
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-2 text-sm font-semibold text-[#00D878] hover:text-white transition shrink-0"
              >
                <span>Open Dashboard Preview</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            {/* Asymmetric Bento Grid with Spotlight Rims & Tilted 3D Depth Planes */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              {/* Left 7 Cols: Interactive Vault + Tilted 3D Pop Layer */}
              <SpotlightHost className="lg:col-span-7 landing-glass-card landing-card-rise-3d rounded-[30px] p-6 sm:p-8 flex flex-col justify-between gap-6">
                <div className="space-y-5">
                  <div className="flex flex-wrap gap-2">
                    {VAULT_MODES.map((tab, idx) => {
                      const active = idx === activeVaultTab;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setActiveVaultTab(idx)}
                          className={`min-h-[38px] px-4 rounded-full text-xs font-bold transition cursor-pointer ${
                            active
                              ? "bg-white text-[#090D16] shadow-md"
                              : "bg-white/[0.07] hover:bg-white/[0.14] text-white/80"
                          }`}
                        >
                          {tab.label}
                        </button>
                      );
                    })}
                  </div>

                  <div className="space-y-2.5 pt-1">
                    <span className={`text-xs font-bold uppercase tracking-wider ${activeVault.accentClass}`}>
                      {activeVault.badge}
                    </span>
                    <h3 className="font-heading text-2xl sm:text-3xl font-bold text-white leading-tight">
                      {activeVault.headline}
                    </h3>
                  </div>

                  <ul className="space-y-3">
                    {activeVault.points.map((pt) => (
                      <li key={pt} className="flex items-start gap-2.5 text-sm text-white/80">
                        <CheckCircle2 className="w-4 h-4 text-[#00D878] shrink-0 mt-0.5" />
                        <span>{pt}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Tilted 3D Perspective Mini UI Showcase popping off plane (3D Fashion/UI pin motif) */}
                <div className="pt-2 flex flex-wrap items-center justify-between gap-4">
                  <Tilt3DCard
                    maxTilt={6}
                    className="rounded-2xl bg-black/50 p-3 pr-4 flex items-center gap-3.5 shadow-[0_18px_40px_-10px_rgba(0,0,0,0.8)]"
                  >
                    <div className="flex -space-x-3">
                      {SHOWCASE_FILMS.slice(0, 4).map((f) => (
                        <div
                          key={f.id}
                          className="w-11 h-16 rounded-lg overflow-hidden shadow-lg ring-2 ring-white/25 bg-[#101320]"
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
                    <div className="space-y-0.5">
                      <p className="text-[11px] font-bold text-[#00D878]">{activeVault.floatingTag}</p>
                      <p className="text-xs font-semibold text-white">{activeVault.floatingStat}</p>
                    </div>
                  </Tilt3DCard>

                  <button
                    type="button"
                    onClick={() => launchAuth("signup")}
                    className="min-h-[42px] px-5 rounded-full bg-[#00D878] hover:bg-[#00EC84] text-[#050806] text-xs font-bold inline-flex items-center gap-2 transition cursor-pointer"
                  >
                    <span>Start Building This Vault</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </SpotlightHost>

              {/* Right 5 Cols: 3D White Letterboxd Slab (with concave edge) + RLS Card */}
              <div className="lg:col-span-5 flex flex-col gap-6">
                <div className="flex-1 flex rounded-[30px] overflow-hidden shadow-2xl landing-slab-3d">
                  <Tilt3DCard className="flex-1 landing-white-3d p-6 sm:p-7 flex flex-col justify-between gap-4">
                    <div className="space-y-3">
                      <div className="w-10 h-10 rounded-2xl bg-[#090D16] text-white grid place-items-center shadow-md">
                        <FileSpreadsheet className="w-5 h-5 text-[#00D878]" />
                      </div>
                      <h3 className="font-heading text-xl font-extrabold text-[#090D16]">
                        1-Minute Letterboxd Migration
                      </h3>
                      <p className="text-sm text-slate-600 leading-relaxed">
                        Drop your full export history directly into My Library right after signing in:
                      </p>
                      <div className="flex flex-wrap gap-1.5 pt-0.5">
                        {["watched.csv", "ratings.csv", "watchlist.csv"].map((csv) => (
                          <span
                            key={csv}
                            className="px-2.5 py-0.5 rounded-full bg-emerald-600/10 text-emerald-800 font-mono text-[11px] font-bold"
                          >
                            {csv}
                          </span>
                        ))}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => launchAuth("signup")}
                      className="self-start text-xs font-bold text-[#090D16] hover:text-emerald-700 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <span>Import after sign-up</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </Tilt3DCard>
                  <div
                    aria-hidden="true"
                    className="w-4 bg-gradient-to-b from-emerald-400 to-cyan-400 landing-notch-accent shrink-0"
                  />
                </div>

                <SpotlightHost className="landing-glass-card rounded-[30px] p-6 sm:p-7 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="w-10 h-10 rounded-2xl bg-[#00D878]/15 grid place-items-center text-[#00D878]">
                      <ShieldCheck className="w-5 h-5" />
                    </div>
                    <span className="px-2.5 py-0.5 rounded-full bg-white/10 text-[10px] font-semibold text-white/80">
                      PostgreSQL RLS
                    </span>
                  </div>
                  <h3 className="font-heading text-lg font-bold text-white">
                    Isolated Private Cloud Persistence
                  </h3>
                  <p className="text-xs sm:text-sm text-white/75 leading-relaxed">
                    Every watchlist item, personal rating, screening diary note, and custom collection
                    is isolated per user account with email + Google OAuth support.
                  </p>
                </SpotlightHost>
              </div>
            </div>

            {/* Pausable Kinetic Regional & Global Cinema Language Ribbon */}
            <SpotlightHost className="landing-glass-card rounded-3xl p-4 sm:p-5 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div className="inline-flex items-center gap-2 text-xs font-semibold text-white/85">
                  <Globe2 className="w-4 h-4 text-[#00D878]" />
                  <span>First-Class Regional Indian &amp; World Cinema Coverage</span>
                </div>
                <button
                  type="button"
                  onClick={() => setMarqueePaused((p) => !p)}
                  aria-label={
                    marqueePaused
                      ? "Play language index marquee"
                      : "Pause language index marquee"
                  }
                  className="inline-flex items-center gap-1.5 min-h-[32px] px-3 rounded-full bg-white/10 hover:bg-white/20 text-[11px] font-semibold text-white transition cursor-pointer shrink-0"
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

              <div className="overflow-hidden">
                <div className={`landing-marquee-track ${marqueePaused ? "is-paused" : ""}`}>
                  {[...CINEMA_LANGUAGES, ...CINEMA_LANGUAGES].map((lang, idx) => (
                    <Link
                      key={`${lang.name}-${idx}`}
                      href="/discover"
                      className="shrink-0 px-4 py-2 rounded-full bg-white/[0.07] hover:bg-white hover:text-[#090D16] text-xs font-semibold text-white/85 inline-flex items-center gap-2 transition"
                    >
                      <span className={`w-2 h-2 rounded-full ${lang.dot}`} />
                      <span>{lang.name}</span>
                    </Link>
                  ))}
                </div>
              </div>
            </SpotlightHost>
          </div>
        </section>

        {/* ================================================================
            ACT V — GRAND PRE-LOGIN CONVERSION CHAMBER
           ================================================================ */}
        <section className="py-20 sm:py-28">
          <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-10">
            <SpotlightHost className="relative landing-petal-stage rounded-[36px] landing-glass-card p-8 sm:p-14 text-center overflow-hidden">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-20 left-1/2 -translate-x-1/2 w-[540px] h-[270px] rounded-full bg-gradient-to-r from-[#00D878]/30 via-[#38BDF8]/25 to-[#A855F7]/30 blur-[80px]"
              />

              <div className="relative z-10 space-y-6">
                <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full landing-white-3d text-[11px] font-bold uppercase tracking-[0.16em]">
                  <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                  <span>Ready When Movie Night Begins</span>
                </span>

                <h2
                  className="font-heading font-extrabold tracking-tight text-white max-w-2xl mx-auto"
                  style={{ fontSize: "clamp(2rem, 1.35rem + 2.6vw, 3.4rem)" }}
                >
                  Your Movie Life Deserves Its Own Velvet Archive.
                </h2>

                <p className="text-sm sm:text-base text-white/75 max-w-[54ch] mx-auto">
                  Join free in seconds with Email or Google OAuth to sync your Watchlist, personal
                  ratings, collections, and taste insights across every screen.
                </p>

                <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => launchAuth("signup")}
                    className="min-h-[50px] px-7 rounded-full bg-[#00D878] hover:bg-[#00EC84] text-[#050806] font-heading text-sm font-bold inline-flex items-center gap-2 shadow-[0_18px_40px_-10px_rgba(0,216,120,0.55)] transition cursor-pointer"
                  >
                    <span>Create Free Vault</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => launchAuth("signin")}
                    className="min-h-[50px] px-7 rounded-full landing-white-3d text-sm font-bold inline-flex items-center gap-2 hover:scale-[1.02] transition cursor-pointer"
                  >
                    <span>Log In to Account</span>
                  </button>

                  <Link
                    href="/discover"
                    className="min-h-[50px] px-5 rounded-full bg-white/[0.08] hover:bg-white/[0.15] text-white text-sm font-semibold inline-flex items-center gap-2 transition"
                  >
                    <Compass className="w-4 h-4 text-[#00D878]" />
                    <span>Explore Guest Index</span>
                  </Link>
                </div>
              </div>
            </SpotlightHost>
          </div>
        </section>
      </main>

      {/* Clean Architectural Footer */}
      <footer className="py-10 bg-[#05060A]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-white/55">
          <div className="flex items-center gap-3">
            <CineasteLogo size={22} showWordmark={true} forceLightWordmark={true} />
            <span>•</span>
            <span>Your Second Brain for Movies</span>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-5">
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
