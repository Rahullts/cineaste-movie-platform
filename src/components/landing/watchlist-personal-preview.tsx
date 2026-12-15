"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowRight,
  Bookmark,
  Check,
  Clock,
  FolderHeart,
  Heart,
  History,
  Star,
} from "lucide-react";
import { buildImageUrl, type LandingMovieItem } from "@/lib/landing-catalog";

interface WatchlistPersonalPreviewProps {
  watchlistFilms: LandingMovieItem[];
  personalFilms: LandingMovieItem[];
  onAuth: (mode: "signin" | "signup") => void;
}

type WorkspaceTab = "added" | "watched" | "favorites" | "ratings";

export function WatchlistPersonalPreview({
  watchlistFilms,
  personalFilms,
  onAuth,
}: WatchlistPersonalPreviewProps) {
  const [genreFilter, setGenreFilter] = React.useState<string>("All");
  const [queuedIds, setQueuedIds] = React.useState<number[]>(() =>
    watchlistFilms.slice(0, 2).map((m) => m.id)
  );
  const [activeWorkspaceTab, setActiveWorkspaceTab] = React.useState<WorkspaceTab>("added");

  const genreTabs = ["All", "Sci-Fi", "Drama", "Thriller"];

  const visibleQueue = React.useMemo(() => {
    if (genreFilter === "All") return watchlistFilms.slice(0, 5);
    const filtered = watchlistFilms.filter((m) =>
      m.genres.some((g) => g.toLowerCase().includes(genreFilter.toLowerCase()))
    );
    return (filtered.length > 0 ? filtered : watchlistFilms).slice(0, 5);
  }, [genreFilter, watchlistFilms]);

  const toggleQueued = (id: number) => {
    setQueuedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const tabFilms: Record<WorkspaceTab, LandingMovieItem[]> = {
    added: personalFilms.slice(0, 4),
    watched: personalFilms.slice(2, 6),
    favorites: personalFilms.slice(1, 5),
    ratings: personalFilms.slice(3, 7),
  };

  const activeShelf = tabFilms[activeWorkspaceTab];

  return (
    <>
      {/* ================================================================
          SECTION 3 — YOUR PERSONAL WATCHLIST (ARCHIVAL LINEN BONE #EAE5DA)
         ================================================================ */}
      <section
        id="watchlist"
        className="relative py-20 sm:py-28 bg-[#EAE5DA] text-[#111115] border-t border-[#111115]/10"
      >
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center">
          {/* Editorial Left Column */}
          <div className="lg:col-span-5 space-y-6">
            <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[#C43118]">
              Plate II — Personal Watchlist
            </p>
            <h2
              className="text-[#111115] leading-[1.0]"
              style={{ fontSize: "clamp(2rem, 1.4rem + 2.2vw, 3.35rem)" }}
            >
              <span className="block font-heading font-bold tracking-[-0.03em]">
                YOUR NEXT GREAT WATCH.
              </span>
              <span className="block font-cinematic italic font-medium text-[#111115]/85 mt-1">
                ALREADY SAVED.
              </span>
            </h2>
            <p className="font-editorial text-base sm:text-lg text-[#4A4945] leading-relaxed max-w-[44ch]">
              Collect the films you want to see. Keep everything organized. Never lose a movie
              recommendation again.
            </p>

            <div className="pt-2 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => onAuth("signup")}
                className="min-h-[46px] px-6 rounded-md bg-[#C43118] hover:bg-[#A62612] text-[#FAF8F5] text-xs font-semibold inline-flex items-center gap-2 transition cursor-pointer shadow-[0_12px_28px_-8px_rgba(196,49,24,0.4)]"
              >
                <span>Start Building Your Queue</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
              <span className="text-xs font-medium text-[#4A4945]">
                {queuedIds.length} in interactive preview
              </span>
            </div>
          </div>

          {/* Realistic White Paper Archival Watchlist Ledger Preview */}
          <div className="lg:col-span-7 landing-scroll-settle">
            <div className="rounded-xl bg-[#FAF8F5] border border-[#111115]/15 p-5 sm:p-7 shadow-[0_30px_64px_-22px_rgba(17,17,21,0.22)] space-y-5">
              {/* Ledger Header Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#111115]/10">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-[#C43118]" aria-hidden="true" />
                  <span className="text-xs font-bold tracking-wide uppercase text-[#111115]">
                    Watchlist Ledger
                  </span>
                  <span className="text-[11px] text-[#4A4945]">• Interactive Demo Preview</span>
                </div>

                <div
                  className="flex flex-wrap items-center gap-1.5"
                  role="group"
                  aria-label="Filter preview watchlist by genre"
                >
                  {genreTabs.map((tab) => {
                    const active = genreFilter === tab;
                    return (
                      <button
                        key={tab}
                        type="button"
                        onClick={() => setGenreFilter(tab)}
                        aria-pressed={active}
                        className={`min-h-[32px] px-3 rounded-md text-xs font-medium transition cursor-pointer ${
                          active
                            ? "bg-[#111115] text-[#FAF8F5] font-semibold"
                            : "border border-[#111115]/20 text-[#4A4945] hover:text-[#111115] hover:border-[#111115]"
                        }`}
                      >
                        {tab}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Clean Paper Rows */}
              <div className="divide-y divide-[#111115]/10">
                {visibleQueue.map((movie) => {
                  const posterUrl = buildImageUrl(movie.posterPath, "w342");
                  const isSaved = queuedIds.includes(movie.id);

                  return (
                    <div
                      key={movie.id}
                      className="py-3.5 first:pt-1 last:pb-1 flex items-center justify-between gap-4 group"
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <Link
                          href={`/movie/${movie.id}`}
                          className="w-11 h-16 rounded-md overflow-hidden bg-[#E5DFD3] shrink-0 shadow-sm"
                        >
                          {posterUrl && (
                            <img
                              src={posterUrl}
                              alt={`${movie.title} poster`}
                              loading="lazy"
                              decoding="async"
                              className="w-full h-full object-cover"
                            />
                          )}
                        </Link>
                        <div className="min-w-0 space-y-1">
                          <Link
                            href={`/movie/${movie.id}`}
                            className="block text-sm font-bold text-[#111115] group-hover:text-[#C43118] transition-colors truncate"
                          >
                            {movie.title}
                          </Link>
                          <div className="flex flex-wrap items-center gap-2 text-xs text-[#4A4945]">
                            <span>{movie.year}</span>
                            <span>•</span>
                            <span className="truncate">{movie.genres.slice(0, 2).join(", ")}</span>
                            {movie.runtime && (
                              <>
                                <span>•</span>
                                <span>{movie.runtime}m</span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2.5 shrink-0">
                        <span
                          className={`hidden sm:inline-flex px-2.5 py-0.5 rounded-sm text-[10px] font-semibold uppercase tracking-wider ${
                            isSaved
                              ? "bg-[#C43118]/15 text-[#C43118]"
                              : "bg-[#EAE5DA] text-[#4A4945]"
                          }`}
                        >
                          {isSaved ? "Queued" : "Ready"}
                        </span>

                        <button
                          type="button"
                          onClick={() => toggleQueued(movie.id)}
                          aria-label={
                            isSaved
                              ? `Remove ${movie.title} from preview queue`
                              : `Add ${movie.title} to preview queue`
                          }
                          className={`min-h-[34px] px-3.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer ${
                            isSaved
                              ? "bg-[#C43118] text-[#FAF8F5]"
                              : "border border-[#111115]/25 text-[#111115] hover:bg-[#111115] hover:text-[#FAF8F5]"
                          }`}
                        >
                          {isSaved ? (
                            <>
                              <Check className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Saved</span>
                            </>
                          ) : (
                            <>
                              <Bookmark className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Save</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ================================================================
          SECTION 4 — YOUR PERSONAL CINEMA (WARM DARKROOM #141210 + BRASS GOLD)
         ================================================================ */}
      <section
        id="personal-cinema"
        className="relative py-20 sm:py-28 bg-[#141210] text-[#FAF8F5] border-t border-white/[0.06]"
      >
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 space-y-10">
          <div className="max-w-2xl space-y-4">
            <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-[#E2A83C]">
              Plate III — Personal Darkroom &amp; Library
            </p>
            <h2
              className="text-[#FAF8F5] leading-[1.02]"
              style={{ fontSize: "clamp(2rem, 1.4rem + 2.2vw, 3.4rem)" }}
            >
              <span className="block font-heading font-bold tracking-[-0.03em]">
                MORE THAN A WATCHLIST.
              </span>
              <span className="block font-cinematic italic font-medium text-[#E2A83C] mt-1">
                YOUR PERSONAL CINEMA.
              </span>
            </h2>
            <p className="font-editorial text-base sm:text-lg text-[#D6D0C4] max-w-[48ch]">
              Watchlists become screenings, screenings become ratings, and your taste evolves into
              a living chronological archive.
            </p>
          </div>

          {/* Warm Charcoal-Brass Workspace Preview */}
          <div className="landing-scroll-settle rounded-xl bg-[#1C1916] border border-[#E2A83C]/20 overflow-hidden shadow-[0_36px_72px_-20px_rgba(0,0,0,0.85)]">
            <div className="px-5 sm:px-8 py-4 bg-[#171412] border-b border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div
                className="flex flex-wrap items-center gap-2"
                role="tablist"
                aria-label="Personal cinema workspace views"
              >
                {(
                  [
                    { id: "added", label: "Recently Added", icon: Clock },
                    { id: "watched", label: "Recently Watched", icon: History },
                    { id: "favorites", label: "Favorites", icon: Heart },
                    { id: "ratings", label: "Collections & Ratings", icon: FolderHeart },
                  ] as const
                ).map((item) => {
                  const Icon = item.icon;
                  const active = activeWorkspaceTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setActiveWorkspaceTab(item.id)}
                      className={`min-h-[36px] px-3.5 rounded-md text-xs font-medium inline-flex items-center gap-1.5 transition cursor-pointer ${
                        active
                          ? "bg-[#E2A83C] text-[#111115] font-semibold"
                          : "border border-white/15 text-[#D6D0C4] hover:border-[#E2A83C]/50 hover:text-[#FAF8F5]"
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>

              <span className="text-[11px] uppercase tracking-[0.18em] text-[#E2A83C]/85">
                Illustrative Library Workspace
              </span>
            </div>

            <div className="p-5 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              <div className="lg:col-span-8 flex lg:grid lg:grid-cols-4 gap-4 overflow-x-auto landing-no-scrollbar pb-2 lg:pb-0">
                {activeShelf.map((movie, idx) => {
                  const url = buildImageUrl(movie.posterPath, "w342");
                  const exampleScores = ["9.2", "8.8", "9.5", "8.6"];
                  const score = exampleScores[idx % exampleScores.length];
                  return (
                    <Link
                      key={`${activeWorkspaceTab}-${movie.id}`}
                      href={`/movie/${movie.id}`}
                      className="shrink-0 w-[160px] lg:w-auto group space-y-2.5"
                    >
                      <div className="relative aspect-[2/3] w-full rounded-lg overflow-hidden bg-[#24201C] shadow-lg">
                        {url && (
                          <img
                            src={url}
                            alt={`${movie.title} poster`}
                            loading="lazy"
                            decoding="async"
                            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                          />
                        )}
                        <div className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-sm bg-[#E2A83C] text-[11px] font-bold text-[#111115] inline-flex items-center gap-1">
                          <Star className="w-2.5 h-2.5 fill-current" aria-hidden="true" />
                          <span>{score}</span>
                        </div>
                      </div>
                      <div className="space-y-0.5">
                        <p className="text-xs font-semibold text-[#FAF8F5] group-hover:text-[#E2A83C] transition-colors truncate">
                          {movie.title}
                        </p>
                        <p className="text-[11px] text-[#B8B3AA] truncate">
                          {activeWorkspaceTab === "added"
                            ? `Queued • ${movie.year}`
                            : activeWorkspaceTab === "watched"
                              ? "Logged Screening"
                              : activeWorkspaceTab === "favorites"
                                ? "Marked Favorite"
                                : "In Custom Collection"}
                        </p>
                      </div>
                    </Link>
                  );
                })}
              </div>

              <div className="lg:col-span-4 rounded-lg bg-[#141210] border border-white/[0.08] p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold uppercase tracking-[0.18em] text-[#D6D0C4]">
                    Recent Screening Ledger
                  </h3>
                  <span className="text-[11px] text-[#E2A83C]">Sample Entries</span>
                </div>

                <ul className="space-y-3 text-xs">
                  {personalFilms.slice(0, 3).map((film, i) => (
                    <li
                      key={`ledger-${film.id}`}
                      className="flex items-center justify-between gap-3 py-2 border-b border-white/[0.08] last:border-b-0"
                    >
                      <div className="min-w-0">
                        <Link
                          href={`/movie/${film.id}`}
                          className="font-medium text-[#FAF8F5] hover:text-[#E2A83C] truncate block"
                        >
                          {film.title}
                        </Link>
                        <span className="text-[11px] text-[#B8B3AA]">
                          {["Late Evening Log", "Weekend Watchlist Pick", "Rewatch Note"][i]}
                        </span>
                      </div>
                      <span className="font-mono text-[11px] text-[#E2A83C] shrink-0">
                        {["9/10", "8.5/10", "10/10"][i]}
                      </span>
                    </li>
                  ))}
                </ul>

                <button
                  type="button"
                  onClick={() => onAuth("signup")}
                  className="w-full min-h-[42px] rounded-md bg-[#FAF8F5] hover:bg-white text-xs font-semibold text-[#111115] transition cursor-pointer"
                >
                  Create Your Personal Archive
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
