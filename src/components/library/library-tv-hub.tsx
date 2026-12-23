"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowUpRight, CheckCircle2, Compass, Tv } from "lucide-react";
import { MoviePosterCard } from "@/components/movie-poster-card";
import { LibraryArtworkImg } from "@/components/library/library-overview";
import { getMovieLanguageCode, getMovieLanguageLabel } from "@/lib/library-metadata";
import { getCompositeKey, isTvSeries } from "@/lib/media-identity";
import { formatYear } from "@/lib/utils";
import type { Movie } from "@/types";

export type TvHubSub = "watching" | "watchlist" | "completed" | "all";

interface LibraryTvHubProps {
  sub: TvHubSub;
  allMovies: Movie[];
  onOpenDetail: (movie: Movie) => void;
  onToggleWatched: (movie: Movie) => void;
  onToggleFavorite: (movie: Movie) => void;
  onAddToCollection: (movie: Movie) => void;
  onRemove: (id: number, mediaType?: "movie" | "tv") => void;
  onUpdateStatus: (movie: Movie, status: Movie["status"]) => void;
}

export function LibraryTvHub({
  sub,
  allMovies,
  onOpenDetail,
  onToggleWatched,
  onToggleFavorite,
  onAddToCollection,
  onRemove,
  onUpdateStatus,
}: LibraryTvHubProps) {
  const tvRecords = React.useMemo(
    () => allMovies.filter((m) => isTvSeries(m)),
    [allMovies]
  );

  const filtered = React.useMemo(() => {
    if (sub === "watching") return tvRecords.filter((m) => m.status === "watching");
    if (sub === "watchlist") return tvRecords.filter((m) => (m.status || "want") === "want");
    if (sub === "completed") return tvRecords.filter((m) => m.status === "watched");
    return tvRecords;
  }, [tvRecords, sub]);

  if (tvRecords.length === 0) {
    return (
      <div className="rounded-2xl bg-[#11141C] p-10 text-center space-y-4">
        <span className="w-12 h-12 rounded-2xl bg-emerald-500/15 text-emerald-300 grid place-items-center mx-auto">
          <Tv className="h-6 w-6" />
        </span>
        <div className="space-y-1.5 max-w-md mx-auto">
          <h3 className="font-heading text-lg font-bold text-white">No TV Series Saved Yet</h3>
          <p className="text-xs sm:text-sm text-[#8A93A2] leading-relaxed">
            Explore global TV series in Discover, inspect full season &amp; episode guides, and add shows straight to your Library.
          </p>
        </div>
        <Link
          href="/discover"
          className="inline-flex items-center gap-1.5 rounded-full bg-white px-5 py-2 text-xs font-bold text-[#090B10] hover:bg-neutral-200 transition-colors"
        >
          <Compass className="h-3.5 w-3.5" />
          <span>Browse Discover</span>
        </Link>
      </div>
    );
  }

  if (filtered.length === 0) {
    return (
      <div className="rounded-2xl bg-[#11141C] p-8 text-center text-xs sm:text-sm text-[#8A93A2]">
        No TV series found in this category yet.
      </div>
    );
  }

  if (sub === "watching") {
    return (
      <div className="space-y-4">
        {filtered.map((series) => {
          const yr = formatYear(series.release_date);
          const lang = getMovieLanguageLabel(getMovieLanguageCode(series));
          return (
            <article
              key={getCompositeKey(series)}
              className="rounded-2xl bg-[#11141C] shadow-[0_18px_44px_-22px_rgba(0,0,0,0.85)] p-5 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center"
            >
              <button
                type="button"
                onClick={() => onOpenDetail(series)}
                className="lg:col-span-4 aspect-video rounded-xl overflow-hidden bg-[#161A24] cursor-pointer group"
              >
                <LibraryArtworkImg
                  path={series.backdrop_path || series.poster_path}
                  size="w780"
                  alt={series.title}
                  loading="lazy"
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                  fallback={
                    <div className="h-full w-full grid place-items-center text-[#6E7787]">
                      <Tv className="h-6 w-6 opacity-40" />
                    </div>
                  }
                />
              </button>

              <div className="lg:col-span-8 space-y-3.5">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-[#8A93A2]">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                    <span>
                      {[
                        series.show_status || "Watching",
                        lang,
                        yr && yr !== "--" ? yr : null,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                  </div>
                  <h3
                    onClick={() => onOpenDetail(series)}
                    className="mt-1 font-heading text-2xl font-bold text-white cursor-pointer hover:text-emerald-300 transition-colors"
                  >
                    {series.title}
                  </h3>
                  {(series.number_of_seasons || series.number_of_episodes) && (
                    <p className="mt-1 text-xs text-[#8A93A2] tabular-nums">
                      {[
                        series.number_of_seasons
                          ? `${series.number_of_seasons} ${series.number_of_seasons === 1 ? "Season" : "Seasons"}`
                          : null,
                        series.number_of_episodes ? `${series.number_of_episodes} Episodes` : null,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  )}
                </div>

                {series.overview && (
                  <p className="text-xs sm:text-sm text-[#8A93A2] line-clamp-2 leading-relaxed">
                    {series.overview}
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => onOpenDetail(series)}
                    className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-bold text-[#090B10] hover:bg-neutral-200 transition-colors cursor-pointer"
                  >
                    <span>Seasons &amp; Episodes</span>
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdateStatus(series, "watched")}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#161A25] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E2432] transition-colors cursor-pointer"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>Mark Completed</span>
                  </button>
                  <select
                    aria-label={`Change status for ${series.title}`}
                    value={series.status || "watching"}
                    onChange={(e) => onUpdateStatus(series, e.target.value as Movie["status"])}
                    className="rounded-full bg-[#161A25] pl-3.5 pr-8 py-2 text-xs font-semibold text-[#8A93A2] focus:outline-none cursor-pointer"
                  >
                    <option value="want">Plan to Watch</option>
                    <option value="watching">Watching</option>
                    <option value="watched">Completed</option>
                    <option value="dropped">Dropped</option>
                  </select>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4 sm:gap-5">
      {filtered.map((series, idx) => (
        <div key={getCompositeKey(series)} className="space-y-2">
          <MoviePosterCard
            movie={series}
            variant="grid"
            shape="poster"
            index={idx}
            isWatchlist={(series.status || "want") === "want" || series.status === "watching"}
            isWatched={series.status === "watched"}
            isFavorite={Boolean(series.is_favorite)}
            personalRating={typeof series.rating === "number" ? series.rating : undefined}
            enableWatchedAction={true}
            onOpenDetail={onOpenDetail}
            onToggleWatched={onToggleWatched}
            onToggleFavorite={onToggleFavorite}
            onAddToCollection={onAddToCollection}
            onRemove={(id) => onRemove(id, "tv")}
          />
          {sub === "watchlist" && (
            <button
              type="button"
              onClick={() => onUpdateStatus(series, "watching")}
              className="w-full rounded-full bg-[#161A25] py-1.5 text-[11px] font-semibold text-white hover:bg-white hover:text-[#090B10] transition-colors cursor-pointer"
            >
              Start Watching
            </button>
          )}
        </div>
      ))}
    </div>
  );
}
