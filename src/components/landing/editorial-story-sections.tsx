"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, Bookmark, Check, Compass, Heart, Play, Star } from "lucide-react";
import { CineasteLogo } from "@/components/ui/cineaste-logo";
import { buildImageUrl, type LandingMovieItem } from "@/lib/landing-catalog";

interface EditorialStorySectionsProps {
  diaryLead: LandingMovieItem;
  collectionFilms: LandingMovieItem[];
  closingBackdrop: LandingMovieItem;
  onAuth: (mode: "signin" | "signup") => void;
}

const DIARY_TIMELINE_ENTRIES = [
  {
    date: "Nov 18",
    title: "Blade Runner 2049",
    score: "9.4",
    favorite: true,
    note: "Every snow-lit frame lingers like a memory you weren't ready to close.",
  },
  {
    date: "Nov 09",
    title: "Interstellar",
    score: "9.6",
    favorite: true,
    note: "Rewatched in late evening solitude. The docking sequence never loses its pulse.",
  },
  {
    date: "Oct 27",
    title: "Dune: Part Two",
    score: "9.0",
    favorite: false,
    note: "Monumental sound architecture; built for the quietest room and largest screen.",
  },
  {
    date: "Oct 12",
    title: "Oppenheimer",
    score: "9.2",
    favorite: true,
    note: "Editing cuts like chamber music tightening toward dawn.",
  },
] as const;

const COLLECTION_DEFINITIONS = [
  {
    title: "Films That Changed Me",
    subtitle: "Personal touchstones worth revisiting every winter",
    indices: [0, 1, 2],
  },
  {
    title: "Weekend Thrillers",
    subtitle: "Rain-slicked mysteries, tension & late-night momentum",
    indices: [3, 4, 5],
  },
  {
    title: "Modern Masterpieces",
    subtitle: "Visionary soundscapes & uncompromising direction",
    indices: [6, 7, 8],
  },
  {
    title: "Indian Cinema Essentials",
    subtitle: "Landmark storytelling across Tamil, Malayalam, Telugu, Kannada & Hindi",
    indices: [9, 10, 11],
  },
  {
    title: "Films to Watch Someday",
    subtitle: "Patience-rewarding cinema held safely in queue",
    indices: [12, 13, 14],
  },
] as const;

const DIARY_QUOTES_BY_ID: Record<number, string> = {
  335984:
    "Roger Deakins frames memory itself—amber haze dissolving into quiet ash. You don't just watch it once; you log it so you can return to how the night felt.",
  872585:
    "Every close-up feels like a countdown ticking beneath the skin. Three hours vanish like a single held breath.",
  157336:
    "Grand scale built around one simple human promise across time. Still hits just as hard years after opening night.",
};

export function EditorialStorySections({
  diaryLead,
  collectionFilms,
  closingBackdrop,
  onAuth,
}: EditorialStorySectionsProps) {
  const safePool = (idx: number) => collectionFilms[idx % collectionFilms.length] || diaryLead;
  const diaryQuote =
    DIARY_QUOTES_BY_ID[diaryLead.id] ||
    "Some films stay long after the credits fade—logged with your own words, rating, and quiet evening context.";

  return (
    <>
      {/* ================================================================
          SECTION 6 — RATE, REVIEW & REMEMBER (NOCTURNAL ROSE-BURGUNDY #170E14)
         ================================================================ */}
      <section
        id="diary"
        className="landing-petal-stage relative py-20 sm:py-28 bg-[#261823] text-[#FAF8F5] border-t border-white/[0.08] overflow-clip"
      >
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
          <div
            className="landing-color-glow -top-16 right-1/4 absolute w-[440px] h-[440px] opacity-20"
            style={{ background: "radial-gradient(circle, #FB7185 0%, transparent 72%)" }}
          />
        </div>

        <div className="relative z-10 max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          {/* Dark Nocturnal Film Diary Entry */}
          <div className="lg:col-span-7 space-y-6 landing-unfold-left">
            <div className="space-y-3">
              <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[#FB7185]">
                Plate V — Rate, Review &amp; Remember
              </p>
              <h2
                className="text-[#FAF8F5] leading-[1.0]"
                style={{ fontSize: "clamp(2rem, 1.4rem + 2.2vw, 3.4rem)" }}
              >
                <span className="block font-heading font-bold tracking-[-0.03em]">
                  EVERY FILM LEAVES
                </span>
                <span className="block font-cinematic italic font-medium text-[#FB7185] mt-1">
                  SOMETHING BEHIND.
                </span>
              </h2>
            </div>

            <article className="landing-spotlight-host rounded-xl overflow-hidden bg-[#34212F] border border-white/[0.1] shadow-[0_32px_64px_-22px_rgba(0,0,0,0.88)]">
              <div className="landing-spotlight-rim" aria-hidden="true" />
              <Link
                href={`/movie/${diaryLead.id}`}
                className="relative block aspect-[16/9] w-full overflow-hidden bg-[#1A1016] group"
              >
                <img
                  src={buildImageUrl(diaryLead.backdropPath, "w780")}
                  alt={`${diaryLead.title} diary entry still`}
                  loading="lazy"
                  decoding="async"
                  onError={(e) => {
                    const img = e.currentTarget;
                    if (!img.dataset.fallbackUsed && diaryLead.posterPath) {
                      img.dataset.fallbackUsed = "1";
                      img.src = buildImageUrl(diaryLead.posterPath, "w780");
                    }
                  }}
                  className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-[1.03]"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#261823]/88 via-[#261823]/22 to-transparent" />
                <div className="absolute bottom-4 left-5 right-5 flex items-center justify-between gap-4">
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#C8C3B8]">
                      Illustrative Screening Entry • Nov 18
                    </p>
                    <h3 className="font-heading text-xl sm:text-2xl font-bold text-[#FAF8F5]">
                      {diaryLead.title} ({diaryLead.year})
                    </h3>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className="w-8 h-8 rounded-md bg-white/10 border border-white/15 text-[#FB7185] grid place-items-center"
                      aria-label="Favorited"
                    >
                      <Heart className="w-4 h-4 fill-current" aria-hidden="true" />
                    </span>
                    <span className="px-3 py-1.5 rounded-md bg-[#E04826] text-[#FAF8F5] text-xs font-bold inline-flex items-center gap-1">
                      <Star className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                      <span>9.4</span>
                    </span>
                  </div>
                </div>
              </Link>

              <div className="p-6 sm:p-8 space-y-4">
                <blockquote className="font-editorial italic text-lg sm:text-xl text-[#FAF8F5]/90 leading-relaxed">
                  &ldquo;{diaryQuote}&rdquo;
                </blockquote>
                <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-white/[0.1] text-xs text-[#C8C3B8]">
                  <span>Logged in Private Screening Diary • Rewatch #2</span>
                  <button
                    type="button"
                    onClick={() => onAuth("signup")}
                    className="text-[#E2A83C] font-bold hover:underline cursor-pointer"
                  >
                    Start Your Movie Diary →
                  </button>
                </div>
              </div>
            </article>
          </div>

          {/* Luminous Screening Timeline Sample */}
          <div className="lg:col-span-5 lg:pt-20 space-y-5 landing-unfold-right">
            <div className="flex items-center justify-between border-b border-white/[0.12] pb-3">
              <h3 className="text-xs font-bold uppercase tracking-[0.2em] text-[#C8C3B8]">
                Screening Timeline Sample
              </h3>
              <span className="text-[11px] font-semibold text-[#FB7185]">Private per account</span>
            </div>

            <ol className="relative space-y-6 pl-5 before:content-[''] before:absolute before:left-1.5 before:top-2 before:bottom-2 before:w-px before:bg-white/20">
              {DIARY_TIMELINE_ENTRIES.map((entry, idx) => (
                <li key={`${entry.title}-${idx}`} className="relative pl-4 space-y-1.5">
                  <span
                    aria-hidden="true"
                    className={`absolute -left-[19px] top-1.5 w-2.5 h-2.5 rounded-full ring-4 ring-[#170E14] ${
                      entry.favorite ? "bg-[#FB7185]" : "bg-[#FAF8F5]"
                    }`}
                  />
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-mono uppercase tracking-widest text-[#C8C3B8]">
                      {entry.date}
                    </span>
                    <span className="text-xs font-bold text-[#E2A83C] inline-flex items-center gap-1">
                      <Star className="w-3 h-3 fill-current" aria-hidden="true" />
                      <span>{entry.score}</span>
                    </span>
                  </div>
                  <h4 className="font-heading text-base font-bold text-[#FAF8F5]">
                    {entry.title}
                  </h4>
                  <p className="font-editorial text-sm text-[#C8C3B8] leading-relaxed">
                    {entry.note}
                  </p>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      {/* ================================================================
          SECTION 7 — YOUR COLLECTIONS, YOUR TASTE (DEEP PETROL OBSIDIAN #0A1417)
         ================================================================ */}
      <section
        id="collections"
        className="landing-petal-stage relative py-20 sm:py-28 bg-[#15272C] text-[#FAF8F5] border-t border-white/[0.08] overflow-clip"
      >
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
          <div
            className="landing-color-glow -bottom-16 -right-16 absolute w-[480px] h-[480px] opacity-25"
            style={{ background: "radial-gradient(circle, #34D399 0%, transparent 72%)" }}
          />
        </div>

        <div className="relative z-10 max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 space-y-12">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div className="space-y-3 max-w-2xl">
              <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[#34D399]">
                Plate VI — Custom Collections
              </p>
              <h2
                className="text-[#FAF8F5] leading-[1.0]"
                style={{ fontSize: "clamp(2rem, 1.4rem + 2.2vw, 3.4rem)" }}
              >
                <span className="font-heading font-bold tracking-[-0.03em]">Your collections, </span>
                <span className="font-cinematic italic font-medium text-[#34D399]">
                  your taste.
                </span>
              </h2>
            </div>

            <p className="font-editorial text-sm sm:text-base text-[#C8C3B8] max-w-[40ch]">
              Illustrative editorial shelves showing how your saved cinema gathers around mood,
              memory, and directors.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
            {COLLECTION_DEFINITIONS.map((col, idx) => {
              const leftPoster = buildImageUrl(safePool(col.indices[0]).posterPath, "w342");
              const centerPoster = buildImageUrl(safePool(col.indices[1]).posterPath, "w342");
              const rightPoster = buildImageUrl(safePool(col.indices[2]).posterPath, "w342");
              const isWideLast = idx === 4;

              return (
                <Link
                  key={col.title}
                  href="/discover"
                  className={`landing-card-rise landing-spotlight-host landing-collection-fan group rounded-xl bg-[#1F343B] border border-white/[0.08] hover:border-[#34D399]/45 p-6 sm:p-7 flex flex-col justify-between gap-8 transition-all shadow-[0_24px_50px_-20px_rgba(0,0,0,0.88)] ${
                    isWideLast ? "sm:col-span-2 lg:col-span-2" : ""
                  }`}
                >
                  <div className="landing-spotlight-rim" aria-hidden="true" />
                  <div className="relative h-[190px] sm:h-[210px] flex items-center justify-center overflow-hidden pt-2">
                    <div className="fan-left relative w-[104px] aspect-[2/3] rounded-md overflow-hidden shadow-xl bg-[#18282D]">
                      {leftPoster && (
                        <img
                          src={leftPoster}
                          alt=""
                          loading="lazy"
                          decoding="async"
                          className="w-full h-full object-cover"
                        />
                      )}
                    </div>
                    <div className="fan-center relative z-10 w-[118px] aspect-[2/3] rounded-md overflow-hidden shadow-[0_24px_40px_rgba(0,0,0,0.65)] ring-1 ring-white/20 bg-[#18282D]">
                      {centerPoster && (
                        <img
                          src={centerPoster}
                          alt=""
                          loading="lazy"
                          decoding="async"
                          className="w-full h-full object-cover"
                        />
                      )}
                    </div>
                    <div className="fan-right relative w-[104px] aspect-[2/3] rounded-md overflow-hidden shadow-xl bg-[#18282D]">
                      {rightPoster && (
                        <img
                          src={rightPoster}
                          alt=""
                          loading="lazy"
                          decoding="async"
                          className="w-full h-full object-cover"
                        />
                      )}
                    </div>
                  </div>

                  <div className="flex items-end justify-between gap-4">
                    <div className="space-y-1">
                      <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#34D399]">
                        Example Shelf • Curated
                      </span>
                      <h3 className="font-heading text-lg sm:text-xl font-bold text-[#FAF8F5] group-hover:text-[#34D399] transition-colors">
                        {col.title}
                      </h3>
                      <p className="text-xs text-[#C8C3B8]">{col.subtitle}</p>
                    </div>
                    <ArrowUpRight className="w-4 h-4 text-[#C8C3B8] group-hover:text-[#34D399] shrink-0 transition-colors" aria-hidden="true" />
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* ================================================================
          SECTION 8 — THE CINEASTE EXPERIENCE (VELVET BURGUNDY 35MM STRIP #160C16)
         ================================================================ */}
      <section
        id="experience"
        className="relative py-20 sm:py-28 bg-[#261728] text-[#FAF8F5] border-t border-white/[0.08]"
      >
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 space-y-12">
          <div className="max-w-3xl space-y-3 landing-card-rise">
            <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[#E2A83C]">
              Plate VII — The Cineaste Flow
            </p>
            <h2
              className="text-[#FAF8F5] leading-[1.04]"
              style={{ fontSize: "clamp(1.9rem, 1.4rem + 1.9vw, 3rem)" }}
            >
              <span className="font-heading font-bold tracking-[-0.03em]">
                DISCOVER → SAVE → ORGANIZE → WATCH → RATE → REMEMBER.
              </span>
            </h2>
          </div>

          {/* Continuous 35mm Storyboard Strip Separated by Editorial Hairlines */}
          <div className="border-y border-[#E2A83C]/30 divide-y md:divide-y-0 md:grid md:grid-cols-2 lg:grid-cols-6 lg:divide-x divide-white/[0.12]">
            <div className="landing-card-rise py-6 lg:px-5 first:pl-0 flex flex-col justify-between gap-5">
              <div className="font-cinematic italic text-3xl text-[#E2A83C]/85">01</div>
              <div className="space-y-2">
                <p className="text-xs font-bold tracking-widest uppercase text-[#FAF8F5]">Discover</p>
                <div className="border-b border-[#E2A83C]/50 pb-1.5 text-xs text-[#E5DFD3] flex items-center justify-between">
                  <span>&ldquo;Tamil neo-noir&rdquo;</span>
                  <Compass className="w-3.5 h-3.5 text-[#E2A83C]" aria-hidden="true" />
                </div>
              </div>
              <p className="text-xs text-[#D6D0C4]">Explore TMDB trending, acclaimed &amp; regional cinema.</p>
            </div>

            <div className="landing-card-rise py-6 lg:px-5 flex flex-col justify-between gap-5">
              <div className="font-cinematic italic text-3xl text-[#E2A83C]/85">02</div>
              <div className="space-y-2">
                <p className="text-xs font-bold tracking-widest uppercase text-[#FAF8F5]">Save</p>
                <div className="flex items-center justify-between text-xs border-b border-white/15 pb-1.5">
                  <span className="truncate text-[#FAF8F5]">Blade Runner 2049</span>
                  <span className="inline-flex items-center gap-1 text-[#E2A83C] font-semibold shrink-0">
                    <Bookmark className="w-3 h-3" aria-hidden="true" /> Queued
                  </span>
                </div>
              </div>
              <p className="text-xs text-[#D6D0C4]">Capture tips cleanly with zero duplicates.</p>
            </div>

            <div className="landing-card-rise py-6 lg:px-5 flex flex-col justify-between gap-5">
              <div className="font-cinematic italic text-3xl text-[#E2A83C]/85">03</div>
              <div className="space-y-2">
                <p className="text-xs font-bold tracking-widest uppercase text-[#FAF8F5]">Organize</p>
                <div className="border-l-2 border-[#E2A83C] pl-2.5 space-y-0.5">
                  <p className="text-xs font-semibold text-[#FAF8F5]">Weekend Thrillers</p>
                  <p className="text-[11px] text-[#D6D0C4]">Mood Shelf • Sorted</p>
                </div>
              </div>
              <p className="text-xs text-[#D6D0C4]">Group films by director, decade, or mood.</p>
            </div>

            <div className="landing-card-rise py-6 lg:px-5 flex flex-col justify-between gap-5">
              <div className="font-cinematic italic text-3xl text-[#E2A83C]/85">04</div>
              <div className="space-y-2">
                <p className="text-xs font-bold tracking-widest uppercase text-[#FAF8F5]">Watch</p>
                <div className="flex items-center justify-between text-xs border-b border-white/15 pb-1.5">
                  <span>Queued → Watched</span>
                  <Play className="w-3.5 h-3.5 text-[#E2A83C] fill-current" aria-hidden="true" />
                </div>
              </div>
              <p className="text-xs text-[#D6D0C4]">Flip titles cleanly into your watched ledger.</p>
            </div>

            <div className="landing-card-rise py-6 lg:px-5 flex flex-col justify-between gap-5">
              <div className="font-cinematic italic text-3xl text-[#E2A83C]/85">05</div>
              <div className="space-y-2">
                <p className="text-xs font-bold tracking-widest uppercase text-[#FAF8F5]">Rate</p>
                <div className="flex items-center justify-between text-xs border-b border-white/15 pb-1.5">
                  <span className="flex items-center gap-0.5 text-[#E2A83C]" aria-label="5 stars">
                    {[0, 1, 2, 3, 4].map((n) => (
                      <Star key={n} className="w-3 h-3 fill-current" aria-hidden="true" />
                    ))}
                  </span>
                  <span className="font-mono font-bold text-[#FAF8F5]">9.5</span>
                </div>
              </div>
              <p className="text-xs text-[#D6D0C4]">Record honest scores and mark favorites.</p>
            </div>

            <div className="landing-card-rise py-6 lg:px-5 last:pr-0 flex flex-col justify-between gap-5">
              <div className="font-cinematic italic text-3xl text-[#E2A83C]/85">06</div>
              <div className="space-y-2">
                <p className="text-xs font-bold tracking-widest uppercase text-[#FAF8F5]">Remember</p>
                <p className="font-editorial italic text-xs text-[#E5DFD3] flex items-center gap-1.5">
                  <Check className="w-3.5 h-3.5 text-[#E2A83C] shrink-0" aria-hidden="true" />
                  <span>&ldquo;Unforgettable final act.&rdquo;</span>
                </p>
              </div>
              <p className="text-xs text-[#D6D0C4]">Rediscover why each film mattered later.</p>
            </div>
          </div>
        </div>
      </section>

      {/* ================================================================
          SECTION 9 — FINAL CALL TO ACTION (DARK NOCTURNAL FINALE #08090F)
         ================================================================ */}
      <section
        id="about"
        className="relative py-24 sm:py-32 bg-[#141923] text-[#FAF8F5] border-t border-white/[0.08] overflow-clip"
      >
        <div aria-hidden="true" className="pointer-events-none absolute inset-0">
          <img
            src={buildImageUrl(closingBackdrop.backdropPath, "w780")}
            alt=""
            loading="lazy"
            decoding="async"
            className="w-full h-full object-cover opacity-30 brightness-[0.65]"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#141923] via-[#141923]/60 to-[#141923]" />
          <div
            className="absolute inset-0 opacity-35"
            style={{
              background: "radial-gradient(ellipse at 50% 45%, rgba(226,168,60,0.28), transparent 64%)",
            }}
          />
        </div>

        <div className="landing-card-rise relative z-10 max-w-4xl mx-auto px-4 sm:px-8 text-center space-y-7">
          <p className="text-[11px] font-semibold uppercase tracking-[0.26em] text-[#E2A83C]">
            Your Personal Cinema Archive
          </p>

          <h2
            className="text-[#FAF8F5] leading-[0.98]"
            style={{ fontSize: "clamp(2.3rem, 1.55rem + 3vw, 4.45rem)" }}
          >
            <span className="block font-heading font-bold tracking-[-0.04em]">
              YOUR NEXT FAVORITE FILM
            </span>
            <span className="block font-cinematic italic font-medium text-[#E2A83C] mt-1">
              IS OUT THERE.
            </span>
          </h2>

          <p className="font-editorial text-base sm:text-xl text-[#D6D0C4] max-w-[46ch] mx-auto">
            Make every movie count. Start building your personal cinema with Cineaste.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
            <button
              type="button"
              onClick={() => onAuth("signup")}
              className="min-h-[48px] px-7 rounded-md bg-[#FAF8F5] hover:bg-white text-[#08090F] text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer shadow-[0_18px_36px_-10px_rgba(255,255,255,0.26)]"
            >
              <span>Create Your Free Account</span>
              <ArrowRight className="w-4 h-4 text-[#E04826]" aria-hidden="true" />
            </button>

            <Link
              href="/discover"
              className="min-h-[48px] px-6 rounded-md border border-white/25 hover:border-[#E2A83C] text-[#FAF8F5] hover:text-[#E2A83C] text-sm font-semibold inline-flex items-center gap-2 transition-colors"
            >
              <span>Explore Cineaste</span>
            </Link>
          </div>
        </div>
      </section>

      <footer className="relative border-t border-white/[0.08] bg-[#10151F] text-[#B8B3AA] py-10">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 flex flex-col md:flex-row items-center justify-between gap-6 text-xs">
          <div className="flex items-center gap-3">
            <CineasteLogo size={20} showWordmark={true} forceLightWordmark={true} />
            <span aria-hidden="true">•</span>
            <span className="font-editorial italic text-sm text-[#FAF8F5]/85">
              Your Second Brain for Movies
            </span>
          </div>

          <nav aria-label="Footer" className="flex flex-wrap items-center justify-center gap-6">
            <a href="#experience" className="hover:text-[#FAF8F5] transition-colors">
              About
            </a>
            <Link href="/discover" className="hover:text-[#FAF8F5] transition-colors">
              Discover
            </Link>
            <button
              type="button"
              onClick={() => onAuth("signin")}
              className="hover:text-[#FAF8F5] transition-colors cursor-pointer"
            >
              Sign in
            </button>
            <button
              type="button"
              onClick={() => onAuth("signup")}
              className="hover:text-[#E2A83C] transition-colors cursor-pointer"
            >
              Create account
            </button>
            <Link href="/legal/privacy" className="hover:text-[#FAF8F5] transition-colors">
              Privacy
            </Link>
            <Link href="/legal/terms" className="hover:text-[#FAF8F5] transition-colors">
              Terms
            </Link>
            <a
              href="https://github.com/Rahullts/cineaste-movie-platform"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-[#FAF8F5] transition-colors inline-flex items-center gap-1"
            >
              <span>GitHub</span>
              <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
            </a>
          </nav>
        </div>
      </footer>
    </>
  );
}
