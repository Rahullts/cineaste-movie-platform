"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { MoviePosterCard } from "@/components/movie-poster-card";
import { PosterCarousel } from "@/components/dashboard/poster-carousel";
import { tmdbFetch } from "@/lib/tmdb-service";
import { filterSafePublicMovies } from "@/lib/content-safety";
import type { Movie } from "@/types";

interface YourNextGreatWatchSectionProps {
  onOpenDetail: (movie: Movie) => void;
  onToggleWatchlist: (movie: Movie) => void;
  onToggleWatched: (movie: Movie) => void;
  onToggleFavorite: (movie: Movie) => void;
}

type ShelfKey = "trending" | "acclaimed" | "gems" | "popular";

interface ShelfConfig {
  key: ShelfKey;
  title: string;
  layout: "landscape-ranked" | "landscape" | "poster";
  payload: Record<string, any>;
  viewAllHref: string;
  limit: number;
}

const SHELVES: ShelfConfig[] = [
  {
    key: "trending",
    title: "Top 10 Trending This Week",
    layout: "landscape-ranked",
    payload: { action: "trending", window: "week", page: 1 },
    viewAllHref: "/discover?filter=trending",
    limit: 10,
  },
  {
    key: "acclaimed",
    title: "Critically Acclaimed",
    layout: "poster",
    payload: { action: "discover", sort_by: "vote_average.desc", min_votes: 1500, page: 1 },
    viewAllHref: "/discover?sort=vote_average.desc",
    limit: 16,
  },
  {
    key: "gems",
    title: "Hidden Gems",
    layout: "poster",
    payload: { action: "discover", sort_by: "vote_average.desc", min_votes: 400, max_votes: 1600, page: 1 },
    viewAllHref: "/discover?category=hidden_gems",
    limit: 16,
  },
  {
    key: "popular",
    title: "Popular Right Now",
    layout: "landscape",
    payload: { action: "discover", sort_by: "popularity.desc", page: 1 },
    viewAllHref: "/discover?sort=popularity.desc",
    limit: 14,
  },
];

function LandscapeShelfCard({
  movie,
  index,
  ranked,
  onOpenDetail,
}: {
  movie: Movie;
  index: number;
  ranked: boolean;
  onOpenDetail: (movie: Movie) => void;
}) {
  const artPath = movie.backdrop_path || movie.poster_path;
  const primarySrc = artPath
    ? `/api/image?path=${encodeURIComponent(artPath)}&w=780`
    : null;
  const [src, setSrc] = React.useState<string | null>(primarySrc);

  React.useEffect(() => {
    setSrc(primarySrc);
  }, [primarySrc]);

  const year = movie.release_date ? movie.release_date.slice(0, 4) : "";

  return (
    <div className="shrink-0 w-[268px] sm:w-[308px] group space-y-2">
      <button
        type="button"
        onClick={() => onOpenDetail(movie)}
        className="relative block w-full aspect-[16/9] rounded-2xl overflow-hidden bg-elevated glass-rim cursor-pointer text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
      >
        {src && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={src}
            alt={movie.title}
            loading={index < 5 ? "eager" : "lazy"}
            onError={() => {
              if (artPath && src && !src.startsWith("https://image.tmdb.org/")) {
                setSrc(`https://image.tmdb.org/t/p/w780${artPath}`);
              } else {
                setSrc(null);
              }
            }}
            className="w-full h-full object-cover object-center transition-transform duration-500 ease-out group-hover:scale-[1.06]"
          />
        )}
        <div className="absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-black/35 to-transparent pointer-events-none" />
      </button>
      <div className="flex items-center gap-2.5 px-1">
        {ranked && (
          <span className="font-heading text-2xl font-black leading-none text-foreground/50 tabular-nums select-none">
            {index + 1}
          </span>
        )}
        <div className="min-w-0">
          <p className="text-xs font-semibold text-foreground group-hover:text-primary transition-colors truncate">
            {movie.title}
          </p>
          <p className="text-[11px] text-muted-foreground tabular-nums truncate">
            {year || "Cinema"}
            {typeof movie.vote_average === "number" && movie.vote_average > 0
              ? ` · ★ ${movie.vote_average.toFixed(1)}`
              : ""}
          </p>
        </div>
      </div>
    </div>
  );
}

/**
 * Stacked Editorial Shelves (beta.cno.to infinite vertical feed rhythm)
 * Alternates 16:9 widescreen rows (with Top-10 rank numerals) and 2:3 portrait poster rows.
 */
export function YourNextGreatWatchSection({
  onOpenDetail,
  onToggleWatchlist,
  onToggleWatched,
  onToggleFavorite,
}: YourNextGreatWatchSectionProps) {
  const [cache, setCache] = React.useState<Record<ShelfKey, Movie[]>>({
    trending: [],
    acclaimed: [],
    gems: [],
    popular: [],
  });
  const [loadingMap, setLoadingMap] = React.useState<Record<ShelfKey, boolean>>({
    trending: true,
    acclaimed: true,
    gems: true,
    popular: true,
  });

  React.useEffect(() => {
    let cancelled = false;

    const loadShelf = async (shelf: ShelfConfig) => {
      try {
        const res = await tmdbFetch(shelf.payload);
        if (!cancelled && res.results && res.results.length > 0) {
          const valid = filterSafePublicMovies(
            res.results.filter((m) =>
              shelf.layout === "poster"
                ? Boolean(m.poster_path)
                : Boolean(m.backdrop_path || m.poster_path)
            )
          );
          setCache((prev) => ({
            ...prev,
            [shelf.key]: valid.slice(0, shelf.limit),
          }));
        }
      } catch {
        // Leave empty on transient upstream error without blocking other shelves
      } finally {
        if (!cancelled) {
          setLoadingMap((prev) => ({ ...prev, [shelf.key]: false }));
        }
      }
    };

    // Immediate first wave (above/near the fold)
    loadShelf(SHELVES[0]);
    loadShelf(SHELVES[1]);

    // Gently stagger secondary shelves to avoid TMDB burst limits
    const timer = window.setTimeout(() => {
      if (!cancelled) {
        loadShelf(SHELVES[2]);
        loadShelf(SHELVES[3]);
      }
    }, 280);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, []);

  return (
    <div id="section-next-great-watch" className="space-y-10 sm:space-y-12 w-full select-none">
      {SHELVES.map((shelf, shelfIdx) => {
        const movies = cache[shelf.key];
        const isLoading = loadingMap[shelf.key];
        const isLandscape = shelf.layout !== "poster";

        if (!isLoading && movies.length === 0) return null;

        return (
          <section
            key={shelf.key}
            aria-label={shelf.title}
            className="space-y-3 sm:space-y-4 w-full"
          >
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="section-accent-bar" aria-hidden="true" />
                <h2 className="font-heading text-lg sm:text-xl md:text-[1.35rem] font-bold tracking-[-0.02em] leading-snug text-foreground truncate">
                  {shelf.title}
                </h2>
              </div>

              <Link
                href={shelf.viewAllHref}
                className="text-xs sm:text-[13px] text-muted-foreground hover:text-primary font-semibold transition inline-flex items-center gap-1 group shrink-0"
              >
                <span>View All</span>
                <ArrowRight className="w-3.5 h-3.5 stroke-[1.9] group-hover:translate-x-0.5 transition-transform" />
              </Link>
            </div>

            {isLoading && movies.length === 0 ? (
              <div className="flex items-start gap-3.5 sm:gap-4 overflow-hidden py-1">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div
                    key={i}
                    className={
                      isLandscape
                        ? "shrink-0 w-[268px] sm:w-[308px] space-y-2.5 animate-pulse"
                        : "shrink-0 w-[150px] sm:w-[170px] md:w-[182px] lg:w-[190px] xl:w-[202px] space-y-2.5 animate-pulse"
                    }
                  >
                    <div
                      className={
                        isLandscape
                          ? "w-full aspect-[16/9] rounded-2xl bg-elevated"
                          : "w-full aspect-[2/3] rounded-2xl bg-elevated"
                      }
                    />
                    <div className="h-3.5 w-3/4 rounded bg-elevated" />
                  </div>
                ))}
              </div>
            ) : isLandscape ? (
              <PosterCarousel>
                {movies.map((movie, idx) => (
                  <LandscapeShelfCard
                    key={movie.tmdb_id || movie.id}
                    movie={movie}
                    index={idx}
                    ranked={shelf.layout === "landscape-ranked"}
                    onOpenDetail={onOpenDetail}
                  />
                ))}
              </PosterCarousel>
            ) : (
              <PosterCarousel>
                {movies.map((movie, idx) => (
                  <MoviePosterCard
                    key={movie.tmdb_id || movie.id}
                    movie={movie}
                    variant="carousel"
                    shape="poster"
                    index={idx}
                    editorialDashboard={true}
                    strictRatingSource={true}
                    enableWatchedAction={true}
                    prioritize={shelfIdx < 2 && idx < 6}
                    onOpenDetail={onOpenDetail}
                    onToggleWatchlist={onToggleWatchlist}
                    onToggleWatched={onToggleWatched}
                    onToggleFavorite={onToggleFavorite}
                  />
                ))}
              </PosterCarousel>
            )}
          </section>
        );
      })}
    </div>
  );
}
