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
    indices: [4, 2, 5],
  },
  {
    title: "Modern Masterpieces",
    subtitle: "Visionary soundscapes & uncompromising direction",
    indices: [1, 3, 0],
  },
  {
    title: "Indian Cinema Essentials",
    subtitle: "Landmark storytelling across Tamil, Malayalam, Telugu, Kannada & Hindi",
    indices: [6, 7, 8],
  },
  {
    title: "Films to Watch Someday",
    subtitle: "Patience-rewarding cinema held safely in queue",
    indices: [9, 10, 11],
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
          SECTION 6 — RATE, REVIEW AND REMEMBER (FILM DIARY)
         ================================================================ */}
      <section id="diary" className="relative py-20 sm:py-28 border-t border-white/[0.06]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          {/* Featured Film Journal Frame */}
          <div className="lg:col-span-7 space-y-6">
            <div className="space-y-3">
              <p className="text-[11px] font-medium uppercase tracking-[0.24em] text-[#00D664]">
                05 — Rate, Review &amp; Remember
              </p>
              <h2
                className="text-[#F3F4F6] leading-[1.02]"
                style={{ fontSize: "clamp(2rem, 1.4rem + 2.2vw, 3.4rem)" }}
              >
                <span className="block font-heading font-bold tracking-[-0.03em]">
                  EVERY FILM LEAVES
                </span>
                <span className="block font-cinematic italic font-medium text-[#F3F4F6]/90 mt-1">
                  SOMETHING BEHIND.
                </span>
              </h2>
            </div>

            <article className="landing-scroll-settle rounded-2xl overflow-hidden bg-[#101118] border border-white/[0.07]">
              <Link
                href={`/movie/${diaryLead.id}`}
                className="relative block aspect-[16/9] w-full overflow-hidden bg-[#161822] group"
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
                <div className="absolute inset-0 bg-gradient-to-t from-[#101118] via-[#101118]/20 to-transparent" />
                <div className="absolute bottom-4 left-5 right-5 flex items-center justify-between gap-4">
                  <div>
                    <p className="text-[11px] uppercase tracking-[0.18em] text-[#9CA3AF]">
                      Illustrative Screening Entry • Nov 18
                    </p>
                    <h3 className="font-heading text-xl sm:text-2xl font-bold text-[#F3F4F6]">
                      {diaryLead.title} ({diaryLead.year})
                    </h3>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="w-8 h-8 rounded-full bg-[#0A0B0F]/80 text-[#00D664] grid place-items-center" aria-label="Favorited">
                      <Heart className="w-4 h-4 fill-current" aria-hidden="true" />
                    </span>
                    <span className="px-3 py-1.5 rounded-full bg-[#00D664] text-[#050806] text-xs font-bold inline-flex items-center gap-1">
                      <Star className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                      <span>9.4</span>
                    </span>
                  </div>
                </div>
              </Link>

              <div className="p-6 sm:p-8 space-y-4">
                <blockquote className="font-editorial italic text-lg sm:text-xl text-[#F3F4F6]/90 leading-relaxed">
                  &ldquo;{diaryQuote}&rdquo;
                </blockquote>
                <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-white/[0.06] text-xs text-[#9CA3AF]">
                  <span>Logged in Private Screening Diary • Rewatch #2</span>
                  <button
                    type="button"
                    onClick={() => onAuth("signup")}
                    className="text-[#00D664] font-semibold hover:underline cursor-pointer"
                  >
                    Start Your Movie Diary →
                  </button>
                </div>
              </div>
            </article>
          </div>

          {/* Right: Quiet Chronological Film Diary Timeline */}
          <div className="lg:col-span-5 lg:pt-20 space-y-5">
            <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
              <h3 className="text-xs font-semibold uppercase tracking-[0.2em] text-[#9CA3AF]">
                Screening Timeline Sample
              </h3>
              <span className="text-[11px] text-[#00D664]">Private per account</span>
            </div>

            <ol className="relative space-y-6 pl-5 before:content-[''] before:absolute before:left-1.5 before:top-2 before:bottom-2 before:w-px before:bg-white/[0.1]">
              {DIARY_TIMELINE_ENTRIES.map((entry, idx) => (
                <li key={`${entry.title}-${idx}`} className="relative pl-4 space-y-1.5">
                  <span
                    aria-hidden="true"
                    className={`absolute -left-[19px] top-1.5 w-2.5 h-2.5 rounded-full ring-4 ring-[#0A0B0F] ${
                      entry.favorite ? "bg-[#00D664]" : "bg-[#9CA3AF]"
                    }`}
                  />
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-mono uppercase tracking-widest text-[#9CA3AF]">
                      {entry.date}
                    </span>
                    <span className="text-xs font-semibold text-[#00D664] inline-flex items-center gap-1">
                      <Star className="w-3 h-3 fill-current" aria-hidden="true" />
                      <span>{entry.score}</span>
                    </span>
                  </div>
                  <h4 className="font-heading text-base font-semibold text-[#F3F4F6]">
                    {entry.title}
                  </h4>
                  <p className="font-editorial text-sm text-[#9CA3AF] leading-relaxed">
                    {entry.note}
                  </p>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      {/* ================================================================
          SECTION 7 — YOUR COLLECTIONS, YOUR TASTE
         ================================================================ */}
      <section id="collections" className="relative py-20 sm:py-28 border-t border-white/[0.06]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 space-y-12">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div className="space-y-3 max-w-2xl">
              <p className="text-[11px] font-medium uppercase tracking-[0.24em] text-[#00D664]">
                06 — Custom Collections
              </p>
              <h2
                className="text-[#F3F4F6] leading-[1.02]"
                style={{ fontSize: "clamp(2rem, 1.4rem + 2.2vw, 3.4rem)" }}
              >
                <span className="font-heading font-bold tracking-[-0.03em]">Your collections, </span>
                <span className="font-cinematic italic font-medium text-[#F3F4F6]/90">
                  your taste.
                </span>
              </h2>
            </div>

            <p className="font-editorial text-sm sm:text-base text-[#9CA3AF] max-w-[40ch]">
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
                  className={`landing-collection-fan group rounded-2xl bg-[#101118] border border-white/[0.06] hover:border-white/[0.14] p-6 sm:p-7 flex flex-col justify-between gap-8 transition-colors ${
                    isWideLast ? "sm:col-span-2 lg:col-span-2" : ""
                  }`}
                >
                  {/* Layered Tri-Poster Visual Fan */}
                  <div className="relative h-[190px] sm:h-[210px] flex items-center justify-center overflow-hidden pt-2">
                    <div className="fan-left relative w-[104px] aspect-[2/3] rounded-lg overflow-hidden shadow-xl bg-[#161822]">
                      {leftPoster && (
                        <img
                          src={leftPoster}
                          alt=""
                          loading="lazy"
                          decoding="async"
                          className="w-full h-full object-cover opacity-85"
                        />
                      )}
                    </div>
                    <div className="fan-center relative z-10 w-[118px] aspect-[2/3] rounded-lg overflow-hidden shadow-[0_24px_40px_rgba(0,0,0,0.9)] ring-1 ring-white/15 bg-[#161822]">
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
                    <div className="fan-right relative w-[104px] aspect-[2/3] rounded-lg overflow-hidden shadow-xl bg-[#161822]">
                      {rightPoster && (
                        <img
                          src={rightPoster}
                          alt=""
                          loading="lazy"
                          decoding="async"
                          className="w-full h-full object-cover opacity-85"
                        />
                      )}
                    </div>
                  </div>

                  <div className="flex items-end justify-between gap-4">
                    <div className="space-y-1">
                      <span className="text-[10px] uppercase tracking-[0.2em] text-[#00D664]">
                        Example Shelf • Curated
                      </span>
                      <h3 className="font-heading text-lg sm:text-xl font-semibold text-[#F3F4F6] group-hover:text-[#00D664] transition-colors">
                        {col.title}
                      </h3>
                      <p className="text-xs text-[#9CA3AF]">{col.subtitle}</p>
                    </div>
                    <ArrowUpRight className="w-4 h-4 text-[#9CA3AF] group-hover:text-[#00D664] shrink-0 transition-colors" aria-hidden="true" />
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* ================================================================
          SECTION 8 — THE CINEASTE EXPERIENCE (CONNECTED FLOW)
         ================================================================ */}
      <section id="experience" className="relative py-20 sm:py-28 border-t border-white/[0.06]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 space-y-12">
          <div className="max-w-2xl space-y-3">
            <p className="text-[11px] font-medium uppercase tracking-[0.24em] text-[#00D664]">
              07 — The Cineaste Flow
            </p>
            <h2
              className="text-[#F3F4F6] leading-[1.03]"
              style={{ fontSize: "clamp(1.95rem, 1.4rem + 2vw, 3.1rem)" }}
            >
              <span className="font-heading font-bold tracking-[-0.03em]">
                DISCOVER → SAVE → ORGANIZE → WATCH → RATE → REMEMBER.
              </span>
            </h2>
          </div>

          {/* Connected Sequence Strip (Each stage shows a bespoke micro UI demonstration) */}
          <div className="relative">
            <div
              aria-hidden="true"
              className="hidden lg:block absolute top-1/2 -translate-y-1/2 inset-x-10 h-px bg-gradient-to-r from-[#00D664]/45 via-white/[0.14] to-[#00D664]/45 pointer-events-none"
            />
            <div className="relative grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-5">
            {/* Step 1: Discover */}
            <div className="rounded-xl bg-[#101118] border border-white/[0.06] p-4 flex flex-col justify-between gap-4">
              <div className="text-[11px] font-mono text-[#00D664]">01 • DISCOVER</div>
              <div className="rounded-lg bg-[#0A0B0F] px-3 py-2 text-xs text-[#9CA3AF] flex items-center justify-between">
                <span className="truncate">&ldquo;Tamil neo-noir&rdquo;</span>
                <Compass className="w-3.5 h-3.5 text-[#00D664] shrink-0" aria-hidden="true" />
              </div>
              <p className="text-xs text-[#9CA3AF]">Explore TMDB trending, acclaimed &amp; regional cinema.</p>
            </div>

            {/* Step 2: Save */}
            <div className="rounded-xl bg-[#101118] border border-white/[0.06] p-4 flex flex-col justify-between gap-4">
              <div className="text-[11px] font-mono text-[#00D664]">02 • SAVE</div>
              <div className="rounded-lg bg-[#0A0B0F] px-3 py-2 flex items-center justify-between text-xs">
                <span className="text-[#F3F4F6] font-medium truncate">Blade Runner 2049</span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#00D664]/20 text-[#00D664] text-[10px] font-semibold">
                  <Bookmark className="w-2.5 h-2.5" aria-hidden="true" /> Saved
                </span>
              </div>
              <p className="text-xs text-[#9CA3AF]">Capture recommendations once with zero duplicates.</p>
            </div>

            {/* Step 3: Organize */}
            <div className="rounded-xl bg-[#101118] border border-white/[0.06] p-4 flex flex-col justify-between gap-4">
              <div className="text-[11px] font-mono text-[#00D664]">03 • ORGANIZE</div>
              <div className="rounded-lg bg-[#0A0B0F] px-3 py-2 space-y-1">
                <div className="text-[11px] font-medium text-[#F3F4F6]">Weekend Thrillers</div>
                <div className="text-[10px] text-[#9CA3AF]">Custom Shelf • Sorted by Runtime</div>
              </div>
              <p className="text-xs text-[#9CA3AF]">Group titles cleanly by mood, decade, or shelf.</p>
            </div>

            {/* Step 4: Watch */}
            <div className="rounded-xl bg-[#101118] border border-white/[0.06] p-4 flex flex-col justify-between gap-4">
              <div className="text-[11px] font-mono text-[#00D664]">04 • WATCH</div>
              <div className="rounded-lg bg-[#0A0B0F] px-3 py-2 flex items-center justify-between text-xs">
                <span className="text-[#F3F4F6]">Queued → Watched</span>
                <span className="w-6 h-6 rounded-full bg-[#00D664] text-[#050806] grid place-items-center">
                  <Play className="w-3 h-3 fill-current" aria-hidden="true" />
                </span>
              </div>
              <p className="text-xs text-[#9CA3AF]">One click moves any screening into your watched ledger.</p>
            </div>

            {/* Step 5: Rate */}
            <div className="rounded-xl bg-[#101118] border border-white/[0.06] p-4 flex flex-col justify-between gap-4">
              <div className="text-[11px] font-mono text-[#00D664]">05 • RATE</div>
              <div className="rounded-lg bg-[#0A0B0F] px-3 py-2 flex items-center justify-between">
                <div className="flex items-center gap-0.5 text-[#00D664]" aria-label="Rated 5 stars">
                  {[0, 1, 2, 3, 4].map((n) => (
                    <Star key={n} className="w-3 h-3 fill-current" aria-hidden="true" />
                  ))}
                </div>
                <span className="font-mono text-xs font-semibold text-[#F3F4F6]">9.5</span>
              </div>
              <p className="text-xs text-[#9CA3AF]">Record honest scores and mark personal favorites.</p>
            </div>

            {/* Step 6: Remember */}
            <div className="rounded-xl bg-[#101118] border border-white/[0.06] p-4 flex flex-col justify-between gap-4">
              <div className="text-[11px] font-mono text-[#00D664]">06 • REMEMBER</div>
              <div className="rounded-lg bg-[#0A0B0F] px-3 py-2 text-[11px] font-editorial italic text-[#F3F4F6]/85 truncate flex items-center gap-1.5">
                <Check className="w-3 h-3 text-[#00D664] shrink-0" aria-hidden="true" />
                <span>&ldquo;Unforgettable soundscape.&rdquo;</span>
              </div>
              <p className="text-xs text-[#9CA3AF]">Rediscover why a film mattered months later.</p>
            </div>
            </div>
          </div>
        </div>
      </section>

      {/* ================================================================
          SECTION 9 — FINAL CALL TO ACTION & CLEAN FOOTER
         ================================================================ */}
      <section id="about" className="relative py-24 sm:py-32 border-t border-white/[0.06] overflow-hidden">
        {/* Atmospheric Background Image Strip fading into #0A0B0F */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0">
          <img
            src={buildImageUrl(closingBackdrop.backdropPath, "w780")}
            alt=""
            loading="lazy"
            decoding="async"
            className="w-full h-full object-cover opacity-28 saturate-90"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0A0B0F] via-[#0A0B0F]/80 to-[#0A0B0F]" />
        </div>

        <div className="relative z-10 max-w-4xl mx-auto px-4 sm:px-8 text-center space-y-7">
          <p className="text-[11px] font-medium uppercase tracking-[0.26em] text-[#00D664]">
            Your Personal Cinema Archive
          </p>

          <h2
            className="text-[#F3F4F6] leading-[1.0]"
            style={{ fontSize: "clamp(2.25rem, 1.55rem + 3vw, 4.4rem)" }}
          >
            <span className="block font-heading font-bold tracking-[-0.04em]">
              YOUR NEXT FAVORITE FILM
            </span>
            <span className="block font-cinematic italic font-medium text-[#F3F4F6]/90 mt-1">
              IS OUT THERE.
            </span>
          </h2>

          <p className="font-editorial text-base sm:text-xl text-[#9CA3AF] max-w-[46ch] mx-auto">
            Make every movie count. Start building your personal cinema with Cineaste.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3.5 pt-2">
            <button
              type="button"
              onClick={() => onAuth("signup")}
              className="min-h-[46px] px-7 rounded-full bg-[#00D664] hover:bg-[#00BE58] text-[#050806] text-sm font-semibold inline-flex items-center gap-2 transition cursor-pointer shadow-[0_12px_32px_-8px_rgba(0,214,100,0.45)]"
            >
              <span>Create Your Free Account</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>

            <Link
              href="/discover"
              className="min-h-[46px] px-6 rounded-full bg-[#101118]/90 hover:bg-[#161822] text-[#F3F4F6] text-sm font-medium border border-white/[0.1] inline-flex items-center gap-2 transition"
            >
              <span>Explore Cineaste</span>
            </Link>
          </div>
        </div>
      </section>

      <footer className="relative border-t border-white/[0.06] bg-[#0A0B0F] py-10">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 flex flex-col md:flex-row items-center justify-between gap-6 text-xs text-[#9CA3AF]">
          <div className="flex items-center gap-3">
            <CineasteLogo size={20} showWordmark={true} forceLightWordmark={true} />
            <span aria-hidden="true">•</span>
            <span className="font-editorial italic text-sm text-[#F3F4F6]/80">
              Your Second Brain for Movies
            </span>
          </div>

          <nav aria-label="Footer" className="flex flex-wrap items-center justify-center gap-6">
            <a href="#experience" className="hover:text-[#F3F4F6] transition-colors">
              About
            </a>
            <Link href="/discover" className="hover:text-[#F3F4F6] transition-colors">
              Discover
            </Link>
            <button
              type="button"
              onClick={() => onAuth("signin")}
              className="hover:text-[#F3F4F6] transition-colors cursor-pointer"
            >
              Sign in
            </button>
            <button
              type="button"
              onClick={() => onAuth("signup")}
              className="hover:text-[#00D664] transition-colors cursor-pointer"
            >
              Create account
            </button>
            <Link href="/legal/privacy" className="hover:text-[#F3F4F6] transition-colors">
              Privacy
            </Link>
            <Link href="/legal/terms" className="hover:text-[#F3F4F6] transition-colors">
              Terms
            </Link>
            <a
              href="https://github.com/Rahullts/cineaste-movie-platform"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-[#F3F4F6] transition-colors inline-flex items-center gap-1"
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
