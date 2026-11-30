"use client";

import * as React from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Bookmark,
  CheckCircle2,
  Clapperboard,
  Compass,
  FolderHeart,
  Globe2,
  Heart,
  History,
  Link2,
  Lock,
  Sparkles,
  Star,
  Upload,
} from "lucide-react";
import { CineasteLogo } from "@/components/ui/cineaste-logo";
import { useUser } from "@/lib/user-context";
import { AuthModal } from "@/components/auth/auth-modal";

const HERO_FILMS = [
  {
    id: 157336,
    title: "Interstellar",
    year: "2014",
    tag: "Mind-Bending Sci-Fi",
    poster: "/api/image?path=%2FgEU2QniE6E77NI6lCU6MxlNBvIx.jpg&w=w500",
    score: "9.4 Personal",
  },
  {
    id: 693134,
    title: "Dune: Part Two",
    year: "2024",
    tag: "Visual Odyssey",
    poster: "/api/image?path=%2F1pdfLvkbY9ohJlCjQH2CZjjYVvJ.jpg&w=w500",
    score: "Watchlist",
  },
  {
    id: 872585,
    title: "Oppenheimer",
    year: "2023",
    tag: "Historical Drama",
    poster: "/api/image?path=%2F8Gxv8gSFCU0XGDykEGv7zR1n2ua.jpg&w=w500",
    score: "Watched",
  },
  {
    id: 335984,
    title: "Blade Runner 2049",
    year: "2017",
    tag: "Neo-Noir Classic",
    poster: "/api/image?path=%2Fgajva2L0rPYkEWjzgFlBXCAVBE5.jpg&w=w500",
    score: "Favorited",
  },
];

const WORKFLOW_STEPS = [
  {
    step: "01",
    title: "Capture From Anywhere",
    desc: "Paste a YouTube essay, Instagram reel link, or film tip directly into Cineaste and verify the match in seconds.",
    icon: Link2,
  },
  {
    step: "02",
    title: "Save Without Duplicates",
    desc: "Build a clean, deduplicated Watchlist that remembers every title you want to screen next.",
    icon: Bookmark,
  },
  {
    step: "03",
    title: "Log Screenings & Notes",
    desc: "Record watched dates, rate 1–10 on your own scale, and keep honest personal screening thoughts.",
    icon: Star,
  },
  {
    step: "04",
    title: "Curate Shelves & Moods",
    desc: "Group films into themed collections or import your full Letterboxd CSV history in under a minute.",
    icon: FolderHeart,
  },
  {
    step: "05",
    title: "Rediscover Your Taste",
    desc: "See transparent recommendations and viewing memories built strictly from films you actually loved.",
    icon: Sparkles,
  },
];

const PROBLEM_CARDS = [
  {
    source: "Reels & Shorts",
    pain: "Bookmarked trailers buried beneath hundreds of unrelated posts you will never scroll back to.",
  },
  {
    source: "Camera Roll Screenshots",
    pain: "Unsearchable title screenshots from tweets and threads lost among thousands of photos.",
  },
  {
    source: "Scattered Chats & Notes",
    pain: "Friend recommendations split across WhatsApp, DMs, browser tabs, and forgotten notes apps.",
  },
];

const CORE_FEATURES = [
  {
    title: "Discover Global & Indian Cinema",
    desc: "Browse live TMDB catalogs with natural-language AI Vibe search plus dedicated filters for Tamil, Telugu, Malayalam, Kannada, Hindi, Bengali, Marathi, Korean, Japanese, and French cinema.",
    icon: Globe2,
  },
  {
    title: "Discovery Link Capture",
    desc: "Turn any shared film URL, social video link, or typed suggestion into a matched Watchlist card—always verified before saving, never duplicated.",
    icon: Link2,
  },
  {
    title: "Personal Vault & Watchlist",
    desc: "Two-column Watchlist command view, Favorites curation, custom Collections, and quick logging anywhere via Command Palette or Quick Add.",
    icon: Clapperboard,
  },
  {
    title: "Personal Movie Memory",
    desc: "Revisit your first logged film, monthly viewing cadence, favorite directors, and highest-rated screenings on a unified Timeline.",
    icon: History,
  },
  {
    title: "Instant Letterboxd Migration",
    desc: "Drop in watched, watchlist, ratings, or list CSV exports to bring your years of film history cleanly into Cineaste.",
    icon: Upload,
  },
  {
    title: "Private Cloud Persistence",
    desc: "Powered by Supabase PostgreSQL with strict Row-Level Security so every vault, review, and collection stays yours.",
    icon: Lock,
  },
];

export function LandingPage() {
  const router = useRouter();
  const { isAuthenticated, isLoaded } = useUser();
  const [authModalOpen, setAuthModalOpen] = React.useState(false);
  const [authMode, setAuthMode] = React.useState<"signin" | "signup">("signup");

  React.useEffect(() => {
    if (isLoaded && isAuthenticated) {
      router.replace("/dashboard");
    }
  }, [isLoaded, isAuthenticated, router]);

  const launchAuth = (mode: "signin" | "signup") => {
    setAuthMode(mode);
    setAuthModalOpen(true);
  };

  return (
    <div className="min-h-screen bg-[#08090D] text-[#F3F4F6] selection:bg-[#00D878] selection:text-black">
      {/* Sticky Minimal Header */}
      <header className="sticky top-0 z-40 w-full bg-[#08090D]/85 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 h-16 sm:h-18 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <Link href="/" className="shrink-0 focus:outline-none">
              <CineasteLogo size={26} showWordmark={true} forceLightWordmark={true} />
            </Link>
            <span className="hidden md:inline-flex items-center px-2.5 py-0.5 rounded-full bg-white/[0.06] text-[11px] font-medium text-[#9CA3AF]">
              Your Second Brain for Movies
            </span>
          </div>

          <nav aria-label="Landing navigation" className="hidden lg:flex items-center gap-7 text-sm font-medium text-[#9CA3AF]">
            <a href="#problem" className="hover:text-white transition-colors">
              Why Cineaste
            </a>
            <a href="#workflow" className="hover:text-white transition-colors">
              How It Works
            </a>
            <a href="#features" className="hover:text-white transition-colors">
              Features
            </a>
            <Link href="/discover" className="hover:text-[#00D878] transition-colors">
              Discover Index
            </Link>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => launchAuth("signin")}
              className="px-3 sm:px-3.5 py-2 rounded-full text-xs sm:text-sm font-semibold text-[#D1D5DB] hover:text-white hover:bg-white/[0.06] transition cursor-pointer whitespace-nowrap"
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => launchAuth("signup")}
              className="px-3.5 sm:px-5 py-2 rounded-full bg-[#00D878] hover:bg-[#00B855] text-black text-xs sm:text-sm font-bold shadow-lg shadow-[#00D878]/20 transition cursor-pointer whitespace-nowrap"
            >
              Start Your Vault
            </button>
          </div>
        </div>
      </header>

      <main>
        {/* 1. HERO SECTION */}
        <section className="relative overflow-hidden pt-12 sm:pt-16 lg:pt-24 pb-16 sm:pb-24">
          {/* Subtle atmospheric ambient washes */}
          <div className="pointer-events-none absolute -top-32 left-1/4 w-[520px] h-[520px] rounded-full bg-[#00D878]/[0.06] blur-[120px]" />
          <div className="pointer-events-none absolute top-20 right-1/6 w-[420px] h-[420px] rounded-full bg-amber-400/[0.04] blur-[120px]" />

          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-10 items-center">
            <div className="lg:col-span-6 space-y-6 text-center lg:text-left">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#00D878]/15 text-[#00D878] text-xs font-semibold tracking-wide">
                <Clapperboard className="w-3.5 h-3.5" />
                <span>Personal Cinema Memory &amp; Discovery</span>
              </div>

              <h1
                className="font-heading font-extrabold tracking-[-0.03em] leading-[1.05] text-white"
                style={{ fontSize: "clamp(2.25rem, 1.5rem + 3.2vw, 4.15rem)" }}
              >
                Every Movie You Love.{" "}
                <span className="text-[#00D878]">Never Lost.</span>
              </h1>

              <p className="text-base sm:text-lg text-[#B5BAC9] leading-relaxed max-w-[58ch] mx-auto lg:mx-0">
                Cineaste is your second brain for cinema—turn scattered Instagram reels, screenshots,
                YouTube video essays, and friend tips into one calm, permanent archive with explainable
                discovery built from your real taste.
              </p>

              <div className="flex flex-wrap items-center justify-center lg:justify-start gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => launchAuth("signup")}
                  className="min-h-[48px] px-6 rounded-full bg-[#00D878] hover:bg-[#00B855] text-black text-sm font-bold inline-flex items-center gap-2 shadow-xl shadow-[#00D878]/25 transition cursor-pointer"
                >
                  <span>Create Your Film Vault</span>
                  <ArrowRight className="w-4 h-4" />
                </button>

                <Link
                  href="/discover"
                  className="min-h-[48px] px-6 rounded-full bg-[#141724] hover:bg-[#1B1F30] text-white text-sm font-semibold inline-flex items-center gap-2 transition"
                >
                  <Compass className="w-4 h-4 text-[#00D878]" />
                  <span>Explore Catalog</span>
                </Link>

                <Link
                  href="/dashboard"
                  className="min-h-[48px] px-5 rounded-full text-sm font-semibold text-[#9CA3AF] hover:text-white inline-flex items-center gap-1.5 transition"
                >
                  <span>Try Guest Mode</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>

              <div className="flex flex-wrap items-center justify-center lg:justify-start gap-x-6 gap-y-2 pt-2 text-xs text-[#9496A1]">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#00D878]" />
                  <span>Live TMDB global + Indian cinema index</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#00D878]" />
                  <span>Zero fabricated ratings</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#00D878]" />
                  <span>Letterboxd CSV compatible</span>
                </span>
              </div>
            </div>

            {/* Right Visual Showcase: Clean 4-film Personal Archive Preview */}
            <div className="lg:col-span-6">
              <div className="rounded-3xl bg-[#0F111A] p-4 sm:p-6 shadow-[0_32px_90px_-24px_rgba(0,0,0,0.85)] space-y-5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[#00D878]">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>PERSONAL ARCHIVE SNAPSHOT</span>
                  </span>
                  <span className="text-[#9496A1] tabular-nums">Synced • Private RLS</span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-3.5">
                  {HERO_FILMS.map((f) => (
                    <Link
                      key={f.id}
                      href={`/movie/${f.id}`}
                      className="group block space-y-2"
                    >
                      <div className="relative aspect-[2/3] w-full rounded-2xl overflow-hidden bg-[#161926] shadow-lg group-hover:-translate-y-1 transition-transform duration-300">
                        <Image
                          src={f.poster}
                          alt={f.title}
                          fill
                          sizes="(max-width: 640px) 44vw, 180px"
                          className="object-cover"
                        />
                        <div className="absolute inset-x-0 bottom-0 p-2 bg-gradient-to-t from-black/90 via-black/40 to-transparent">
                          <span className="inline-block px-2 py-0.5 rounded-full bg-black/75 text-[10px] font-semibold text-[#00D878]">
                            {f.score}
                          </span>
                        </div>
                      </div>
                      <div>
                        <p className="font-heading text-xs font-semibold text-white truncate group-hover:text-[#00D878] transition-colors">
                          {f.title}
                        </p>
                        <p className="text-[11px] text-[#9496A1] truncate">
                          {f.year} • {f.tag}
                        </p>
                      </div>
                    </Link>
                  ))}
                </div>

                {/* Live Explainability Preview Card */}
                <div className="rounded-2xl bg-[#151824] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <p className="text-xs font-semibold text-[#00D878]">
                      Personal Movie Intelligence
                    </p>
                    <p className="text-xs sm:text-[13px] text-[#D1D5DB] leading-relaxed">
                      &ldquo;Because you gave <strong className="text-white">9+</strong> to high-concept
                      Sci-Fi and frequently save Denis Villeneuve &amp; Christopher Nolan films.&rdquo;
                    </p>
                  </div>
                  <Link
                    href="/discover"
                    className="shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white/[0.06] hover:bg-[#00D878] hover:text-black text-xs font-semibold text-white transition"
                  >
                    <span>See Live</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 2. THE PROBLEM SECTION */}
        <section id="problem" className="py-16 sm:py-20 bg-[#0B0C13]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 space-y-10">
            <div className="max-w-2xl space-y-3">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#00D878]">
                THE EVERYDAY PROBLEM
              </p>
              <h2
                className="font-heading font-bold tracking-tight text-white"
                style={{ fontSize: "clamp(1.65rem, 1.2rem + 1.8vw, 2.5rem)" }}
              >
                Great film recommendations disappear the moment you scroll past them.
              </h2>
              <p className="text-sm sm:text-base text-[#9CA3AF] max-w-[60ch]">
                By Friday night, you spend thirty minutes scrolling streaming menus instead of
                watching the masterpieces you already meant to remember.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5 sm:gap-6">
              {PROBLEM_CARDS.map((card) => (
                <div
                  key={card.source}
                  className="rounded-2xl bg-[#11131E] p-6 space-y-2.5 shadow-lg"
                >
                  <h3 className="font-heading text-lg font-semibold text-white">
                    {card.source}
                  </h3>
                  <p className="text-sm text-[#A1A6B8] leading-relaxed">
                    {card.pain}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 3. HOW CINEASTE WORKS (5-STEP WORKFLOW) */}
        <section id="workflow" className="py-16 sm:py-24">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 space-y-10">
            <div className="max-w-2xl space-y-3">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#00D878]">
                5-STEP WORKFLOW
              </p>
              <h2
                className="font-heading font-bold tracking-tight text-white"
                style={{ fontSize: "clamp(1.65rem, 1.2rem + 1.8vw, 2.5rem)" }}
              >
                From fleeting discovery to lifelong cinema memory.
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 sm:gap-5">
              {WORKFLOW_STEPS.map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.step}
                    className="rounded-2xl bg-[#10121C] p-5 flex flex-col justify-between gap-4 shadow-md"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-mono font-bold text-[#00D878]">
                        STEP {item.step}
                      </span>
                      <div className="w-9 h-9 rounded-xl bg-[#00D878]/15 grid place-items-center text-[#00D878]">
                        <Icon className="w-4 h-4" />
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <h3 className="font-heading text-base font-semibold text-white">
                        {item.title}
                      </h3>
                      <p className="text-xs sm:text-[13px] text-[#9CA3AF] leading-relaxed">
                        {item.desc}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* 4. FEATURE STORYTELLING */}
        <section id="features" className="py-16 sm:py-24 bg-[#0B0C13]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 space-y-10">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div className="max-w-2xl space-y-3">
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#00D878]">
                  BUILT FOR CINEPHILES
                </p>
                <h2
                  className="font-heading font-bold tracking-tight text-white"
                  style={{ fontSize: "clamp(1.65rem, 1.2rem + 1.8vw, 2.5rem)" }}
                >
                  Everything your personal movie archive actually needs.
                </h2>
              </div>
              <Link
                href="/discover"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#00D878] hover:underline shrink-0"
              >
                <span>Open Live Cinema Index</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
              {CORE_FEATURES.map((feat) => {
                const Icon = feat.icon;
                return (
                  <div
                    key={feat.title}
                    className="rounded-2xl bg-[#11131E] p-6 space-y-3 shadow-lg"
                  >
                    <div className="w-10 h-10 rounded-xl bg-[#00D878]/15 grid place-items-center text-[#00D878]">
                      <Icon className="w-5 h-5" />
                    </div>
                    <h3 className="font-heading text-lg font-semibold text-white">
                      {feat.title}
                    </h3>
                    <p className="text-sm text-[#9CA3AF] leading-relaxed">
                      {feat.desc}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* 5. PERSONALIZATION & COMPETITIVE DIFFERENTIATION SHOWCASE */}
        <section className="py-16 sm:py-24">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-6 space-y-5">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#00D878]">
                BEYOND GENERIC STAR GRIDS
              </p>
              <h2
                className="font-heading font-bold tracking-tight text-white"
                style={{ fontSize: "clamp(1.65rem, 1.2rem + 1.8vw, 2.5rem)" }}
              >
                Your taste is not a billboard.
              </h2>
              <p className="text-sm sm:text-base text-[#9CA3AF] leading-relaxed max-w-[58ch]">
                IMDb maps encyclopedic trivia, TMDB serves metadata, and Letterboxd logs social diaries.
                Cineaste focuses on <strong className="text-white">personal retention and quiet intelligence</strong>:
                capturing fleeting tips before you lose them and recommending what fits your actual mood tonight.
              </p>

              <ul className="space-y-3 text-sm text-[#D1D5DB]">
                <li className="flex items-start gap-2.5">
                  <Heart className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                  <span>Learns from your ratings, favorites, directors, and languages—not clickbait popularity.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Globe2 className="w-4 h-4 text-[#00D878] shrink-0 mt-0.5" />
                  <span>First-class Indian Cinema discovery across Tamil, Telugu, Malayalam, Kannada, Hindi, Bengali, and Marathi.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <History className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  <span>Honest Personal Memory timeline computing hours screened, favorite filmmakers, and milestones without fake stats.</span>
                </li>
              </ul>
            </div>

            <div className="lg:col-span-6">
              <div className="rounded-3xl bg-[#10121C] p-6 sm:p-8 space-y-5 shadow-2xl">
                <div className="flex items-center justify-between text-xs text-[#9496A1]">
                  <span className="font-semibold text-white">Sample Taste &amp; Memory Signal</span>
                  <span>Computed From Your Real Library</span>
                </div>

                <div className="grid grid-cols-2 gap-3.5">
                  <div className="rounded-2xl bg-[#161926] p-4 space-y-1">
                    <span className="text-[11px] uppercase tracking-wider text-[#9496A1]">
                      Top Affinity Genre
                    </span>
                    <p className="font-heading text-lg font-bold text-white">
                      Sci-Fi &amp; Neo-Noir
                    </p>
                  </div>
                  <div className="rounded-2xl bg-[#161926] p-4 space-y-1">
                    <span className="text-[11px] uppercase tracking-wider text-[#9496A1]">
                      Cinema Languages
                    </span>
                    <p className="font-heading text-lg font-bold text-[#00D878]">
                      Tamil • Malayalam • English
                    </p>
                  </div>
                </div>

                <div className="rounded-2xl bg-[#161926] p-4 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-white">Discovery Link Capture</span>
                    <span className="px-2 py-0.5 rounded-full bg-[#00D878]/15 text-[#00D878] font-semibold">
                      Instant Match
                    </span>
                  </div>
                  <p className="text-xs text-[#9CA3AF]">
                    Paste a link or film title from a friend or social reel—Cineaste matches live TMDB metadata, lets you confirm, and stores it once in your Watchlist.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 6. FINAL CTA SECTION */}
        <section className="py-16 sm:py-24 bg-[#0B0C13]">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 text-center space-y-6">
            <h2
              className="font-heading font-extrabold tracking-tight text-white"
              style={{ fontSize: "clamp(2rem, 1.35rem + 2.5vw, 3.25rem)" }}
            >
              Your Movie Life Deserves a Home.
            </h2>
            <p className="text-sm sm:text-base text-[#9CA3AF] max-w-[52ch] mx-auto">
              Start free with unlimited Watchlist tracking, personal ratings, multi-language discovery,
              and Letterboxd import—or sign in anytime to keep your vault synced across every screen.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => launchAuth("signup")}
                className="min-h-[48px] px-7 rounded-full bg-[#00D878] hover:bg-[#00B855] text-black text-sm font-bold inline-flex items-center gap-2 shadow-xl shadow-[#00D878]/25 transition cursor-pointer"
              >
                <span>Create Free Account</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <Link
                href="/dashboard"
                className="min-h-[48px] px-6 rounded-full bg-[#151824] hover:bg-[#1E2233] text-white text-sm font-semibold inline-flex items-center gap-2 transition"
              >
                <span>Open Dashboard</span>
              </Link>
            </div>
          </div>
        </section>
      </main>

      {/* Clean Footer */}
      <footer className="bg-[#08090D] py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#9496A1]">
          <div className="flex items-center gap-3">
            <CineasteLogo size={22} showWordmark={true} />
            <span>•</span>
            <span>Your Second Brain for Movies</span>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-5">
            <Link href="/discover" className="hover:text-white transition">Discover</Link>
            <Link href="/dashboard" className="hover:text-white transition">Dashboard</Link>
            <Link href="/legal/privacy" className="hover:text-white transition">Privacy</Link>
            <Link href="/legal/terms" className="hover:text-white transition">Terms</Link>
            <Link href="/legal/cookies" className="hover:text-white transition">Cookies</Link>
            <Link href="/legal/data" className="hover:text-white transition">Data</Link>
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
