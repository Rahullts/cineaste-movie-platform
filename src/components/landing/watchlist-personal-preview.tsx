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
          SECTION 3 — YOUR PERSONAL WATCHLIST
         ================================================================ */}
      <section id="watchlist" className="relative py-20 sm:py-28 border-t border-white/[0.06]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center">
          {/* Editorial Left Column */}
          <div className="lg:col-span-5 space-y-6">
            <p className="text-[11px] font-medium uppercase tracking-[0.24em] text-[#00D664]">
              02 — Personal Watchlist
            </p>
            <h2
              className="text-[#F3F4F6] leading-[1.02]"
              style={{ fontSize: "clamp(2rem, 1.4rem + 2.1vw, 3.3rem)" }}
            >
              <span className="block font-heading font-bold tracking-[-0.03em]">
                YOUR NEXT GREAT WATCH.
              </span>
              <span className="block font-cinematic italic font-medium text-[#F3F4F6]/90 mt-1">
                ALREADY SAVED.
              </span>
            </h2>
            <p className="font-editorial text-base sm:text-lg text-[#9CA3AF] leading-relaxed max-w-[44ch]">
              Collect the films you want to see. Keep everything organized. Never lose a movie
              recommendation again.
            </p>

            <div className="pt-2 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onAuth("signup")}
                className="min-h-[44px] px-5 rounded-full bg-[#00D664] hover:bg-[#00BE58] text-[#050806] text-xs font-semibold inline-flex items-center gap-2 transition cursor-pointer"
              >
                <span>Start Building Your Queue</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
              <span className="text-xs text-[#9CA3AF]">
                {queuedIds.length} in interactive preview
              </span>
            </div>
          </div>

          {/* Realistic Interactive Cineaste Watchlist Workbench Preview */}
          <div className="lg:col-span-7 landing-scroll-settle">
            <div className="rounded-2xl bg-[#101118] border border-white/[0.07] p-5 sm:p-7 shadow-[0_32px_64px_-20px_rgba(0,0,0,0.85)] space-y-5">
              {/* Top UI Chrome Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-white/[0.06]">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-[#00D664]" aria-hidden="true" />
                  <span className="text-xs font-semibold tracking-wide text-[#F3F4F6]">
                    Watchlist Queue
                  </span>
                  <span className="text-[11px] text-[#9CA3AF]">• Interactive Demo Preview</span>
                </div>

                <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter preview watchlist by genre">
                  {genreTabs.map((tab) => {
                    const active = genreFilter === tab;
                    return (
                      <button
                        key={tab}
                        type="button"
                        onClick={() => setGenreFilter(tab)}
                        aria-pressed={active}
                        className={`min-h-[32px] px-3 rounded-full text-xs font-medium transition cursor-pointer ${
                          active
                            ? "bg-[#F3F4F6] text-[#0A0B0F] font-semibold"
                            : "bg-[#161822] text-[#9CA3AF] hover:text-[#F3F4F6]"
                        }`}
                      >
                        {tab}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Clean Product Rows */}
              <div className="divide-y divide-white/[0.05]">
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
                          className="w-11 h-16 rounded-lg overflow-hidden bg-[#161822] shrink-0 shadow-md"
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
                            className="block text-sm font-semibold text-[#F3F4F6] group-hover:text-[#00D664] transition-colors truncate"
                          >
                            {movie.title}
                          </Link>
                          <div className="flex flex-wrap items-center gap-2 text-xs text-[#9CA3AF]">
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
                          className={`hidden sm:inline-flex px-2.5 py-1 rounded-full text-[11px] font-medium ${
                            isSaved
                              ? "bg-[#00D664]/15 text-[#00D664]"
                              : "bg-[#161822] text-[#9CA3AF]"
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
                          className={`min-h-[34px] px-3.5 rounded-full text-xs font-medium inline-flex items-center gap-1.5 transition cursor-pointer ${
                            isSaved
                              ? "bg-[#00D664] text-[#050806] font-semibold"
                              : "bg-[#161822] hover:bg-white/[0.1] text-[#F3F4F6]"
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
                              <span>Add</span>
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
          SECTION 4 — YOUR PERSONAL CINEMA
         ================================================================ */}
      <section id="personal-cinema" className="relative py-20 sm:py-28 border-t border-white/[0.06]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 space-y-10">
          <div className="max-w-2xl space-y-4">
            <p className="text-[11px] font-medium uppercase tracking-[0.24em] text-[#00D664]">
              03 — Personal Dashboard &amp; Library
            </p>
            <h2
              className="text-[#F3F4F6] leading-[1.02]"
              style={{ fontSize: "clamp(2rem, 1.4rem + 2.2vw, 3.4rem)" }}
            >
              <span className="block font-heading font-bold tracking-[-0.03em]">
                MORE THAN A WATCHLIST.
              </span>
              <span className="block font-cinematic italic font-medium text-[#F3F4F6]/90 mt-1">
                YOUR PERSONAL CINEMA.
              </span>
            </h2>
            <p className="font-editorial text-base sm:text-lg text-[#9CA3AF] max-w-[48ch]">
              Watchlists become screenings, screenings become ratings, and your taste becomes a
              living chronological archive.
            </p>
          </div>

          {/* Layered Product Interface Workspace Preview */}
          <div className="landing-scroll-settle rounded-2xl bg-[#101118] border border-white/[0.07] overflow-hidden shadow-[0_36px_72px_-20px_rgba(0,0,0,0.85)]">
            {/* Workspace Sub-Navigation Header */}
            <div className="px-5 sm:px-8 py-4 bg-[#161822]/75 border-b border-white/[0.06] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Personal cinema workspace views">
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
                      className={`min-h-[36px] px-3.5 rounded-full text-xs font-medium inline-flex items-center gap-1.5 transition cursor-pointer ${
                        active
                          ? "bg-[#00D664] text-[#050806] font-semibold"
                          : "bg-white/[0.04] hover:bg-white/[0.08] text-[#9CA3AF] hover:text-[#F3F4F6]"
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>

              <span className="text-[11px] uppercase tracking-[0.18em] text-[#9CA3AF]">
                Illustrative Library Workspace
              </span>
            </div>

            {/* Active Workspace Stage Content */}
            <div className="p-5 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              {/* Left Shelf Grid (Horizontally scrollable on narrow screens) */}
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
                      <div className="relative aspect-[2/3] w-full rounded-xl overflow-hidden bg-[#161822]">
                        {url && (
                          <img
                            src={url}
                            alt={`${movie.title} poster`}
                            loading="lazy"
                            decoding="async"
                            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                          />
                        )}
                        <div className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-full bg-[#0A0B0F]/85 text-[11px] font-semibold text-[#00D664] inline-flex items-center gap-1">
                          <Star className="w-2.5 h-2.5 fill-current" aria-hidden="true" />
                          <span>{score}</span>
                        </div>
                      </div>
                      <div className="space-y-0.5">
                        <p className="text-xs font-semibold text-[#F3F4F6] group-hover:text-[#00D664] transition-colors truncate">
                          {movie.title}
                        </p>
                        <p className="text-[11px] text-[#9CA3AF] truncate">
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

              {/* Right Structured Screening History & Collections Column */}
              <div className="lg:col-span-4 rounded-xl bg-[#0A0B0F]/85 border border-white/[0.06] p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold uppercase tracking-[0.18em] text-[#9CA3AF]">
                    Recent Screening Ledger
                  </h3>
                  <span className="text-[11px] text-[#00D664]">Demo Preview</span>
                </div>

                <ul className="space-y-3 text-xs">
                  {personalFilms.slice(0, 3).map((film, i) => (
                    <li
                      key={`ledger-${film.id}`}
                      className="flex items-center justify-between gap-3 py-2 border-b border-white/[0.05] last:border-b-0"
                    >
                      <div className="min-w-0">
                        <Link
                          href={`/movie/${film.id}`}
                          className="font-medium text-[#F3F4F6] hover:text-[#00D664] truncate block"
                        >
                          {film.title}
                        </Link>
                        <span className="text-[11px] text-[#9CA3AF]">
                          {["Late Evening Log", "Weekend Watchlist Pick", "Rewatch Note"][i]}
                        </span>
                      </div>
                      <span className="font-mono text-[11px] text-[#F3F4F6]/80 shrink-0">
                        {["9/10", "8.5/10", "10/10"][i]}
                      </span>
                    </li>
                  ))}
                </ul>

                <button
                  type="button"
                  onClick={() => onAuth("signup")}
                  className="w-full min-h-[40px] rounded-full bg-white/[0.06] hover:bg-[#00D664] hover:text-[#050806] text-xs font-semibold text-[#F3F4F6] transition cursor-pointer"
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
