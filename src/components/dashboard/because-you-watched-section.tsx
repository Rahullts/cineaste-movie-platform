"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, Sparkles, Loader2 } from "lucide-react";
import { MoviePosterCard } from "@/components/movie-poster-card";
import { PosterCarousel } from "@/components/dashboard/poster-carousel";
import { tmdbFetch } from "@/lib/tmdb-service";
import { useLibrary } from "@/lib/library-store";
import { useUser } from "@/lib/user-context";
import { getCompositeKey, isTvSeries } from "@/lib/media-identity";
import { analyzeUserTaste, buildReasonForRecommendation } from "@/lib/taste-engine";
import { useExternalRatingsMap } from "@/lib/use-external-ratings";
import type { Movie } from "@/types";

interface BecauseYouWatchedSectionProps {
  movies: Movie[];
  onOpenDetail: (movie: Movie) => void;
  onToggleWatchlist?: (movie: Movie) => void;
  onToggleWatched?: (movie: Movie) => void;
  onToggleFavorite?: (movie: Movie) => void;
}

type RecommendedMovie = Movie & { _reason?: string };

/**
 * Personal Movie Intelligence ("Because You Watched")
 * Synthesizes multi-signal recommendations across the user's watched history,
 * high personal ratings, favorites, collections, genres, and cinema languages,
 * explaining transparently why each film was recommended.
 */
export function BecauseYouWatchedSection({
  movies,
  onOpenDetail,
  onToggleWatchlist,
  onToggleWatched,
  onToggleFavorite,
}: BecauseYouWatchedSectionProps) {
  const library = useLibrary();
  const { user } = useUser();

  const taste = React.useMemo(
    () => analyzeUserTaste(movies, library.collections, user),
    [movies, library.collections, user]
  );

  const referenceMovie = React.useMemo(() => {
    const movieAnchors = taste.anchorMovies.filter((m) => !isTvSeries(m));
    if (movieAnchors.length > 0) return movieAnchors[0];
    const firstMovie = movies.find((m) => !isTvSeries(m));
    if (firstMovie) return firstMovie;
    return null;
  }, [taste.anchorMovies, movies]);

  const refId = referenceMovie ? Number(referenceMovie.tmdb_id || referenceMovie.id) : null;
  const movieAnchorsList = React.useMemo(
    () => taste.anchorMovies.filter((m) => !isTvSeries(m)),
    [taste.anchorMovies]
  );
  const secondaryAnchor = movieAnchorsList[1] || null;
  const secId = secondaryAnchor ? Number(secondaryAnchor.tmdb_id || secondaryAnchor.id) : null;
  const topGenreKey = taste.topGenres.slice(0, 2).map((g) => g.id).join("|");
  const topLangKey =
    taste.topLanguages.find((l) => l.code !== "en")?.code ||
    taste.topLanguages[0]?.code ||
    "";

  const libraryIdsKey = React.useMemo(() => {
    return movies
      .map((m) => getCompositeKey(m))
      .sort()
      .join(",");
  }, [movies]);

  const [taggedPool, setTaggedPool] = React.useState<RecommendedMovie[]>([]);
  const [isLoading, setIsLoading] = React.useState(false);

  React.useEffect(() => {
    let cancelled = false;

    if (movies.length === 0 && taste.topGenres.length === 0) {
      setTaggedPool([]);
      setIsLoading(false);
      return;
    }

    const fetchMultiSignalRecs = async () => {
      setIsLoading(true);
      try {
        const jobs: Promise<{ tag: "anchor" | "genre" | "language"; anchor: Movie | null; res: any }>[] = [];

        if (refId) {
          jobs.push(
            tmdbFetch({ action: "recommendations", id: refId }).then((res) => ({
              tag: "anchor" as const,
              anchor: referenceMovie,
              res,
            }))
          );
        }

        if (secId && secId !== refId) {
          jobs.push(
            tmdbFetch({ action: "recommendations", id: secId }).then((res) => ({
              tag: "anchor" as const,
              anchor: secondaryAnchor,
              res,
            }))
          );
        }

        if (topGenreKey) {
          jobs.push(
            tmdbFetch({
              action: "discover",
              with_genres: topGenreKey,
              sort_by: "vote_average.desc",
              min_votes: 250,
              page: 1,
            }).then((res) => ({
              tag: "genre" as const,
              anchor: referenceMovie,
              res,
            }))
          );
        }

        if (topLangKey && topLangKey !== "en") {
          jobs.push(
            tmdbFetch({
              action: "discover",
              language: topLangKey,
              sort_by: "vote_average.desc",
              min_votes: 80,
              page: 1,
            }).then((res) => ({
              tag: "language" as const,
              anchor: referenceMovie,
              res,
            }))
          );
        }

        const results = await Promise.allSettled(jobs);
        if (cancelled) return;

        const collected: RecommendedMovie[] = [];
        for (const item of results) {
          if (item.status === "fulfilled" && item.value.res?.results) {
            const { tag, anchor, res } = item.value;
            for (const m of res.results) {
              collected.push({
                ...m,
                _reason: buildReasonForRecommendation(m, anchor, taste, tag),
              });
            }
          }
        }
        setTaggedPool(collected);
      } catch {
        if (!cancelled) setTaggedPool([]);
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };

    fetchMultiSignalRecs();
    return () => {
      cancelled = true;
    };
  }, [refId, secId, topGenreKey, topLangKey, movies.length]);

  const recommendations = React.useMemo(() => {
    if (taggedPool.length === 0) return [];

    const libraryKeys = new Set(
      movies.map((m) => getCompositeKey(m))
    );
    const libraryTitles = new Set(
      movies.map((m) => m.title?.toLowerCase().trim()).filter(Boolean)
    );

    const seenKeys = new Set<string>();
    const filtered: RecommendedMovie[] = [];

    for (const m of taggedPool) {
      const mId = Number(m.tmdb_id || m.id);
      const ck = getCompositeKey(m);
      const title = m.title?.toLowerCase().trim();

      if (!mId || seenKeys.has(ck)) continue;
      if (!m.poster_path) continue;
      if (libraryKeys.has(ck)) continue;
      if (title && libraryTitles.has(title)) continue;

      seenKeys.add(ck);
      filtered.push(m);
      if (filtered.length >= 16) break;
    }

    return filtered;
  }, [taggedPool, libraryIdsKey]);

  const { enrichMovie } = useExternalRatingsMap(recommendations);
  const ratedRecommendations = React.useMemo(
    () => recommendations.map(enrichMovie),
    [recommendations, enrichMovie]
  );

  if ((movies.length === 0 && !isLoading) || (!isLoading && recommendations.length === 0)) {
    return null;
  }

  return (
    <section
      id="section-because-you-watched"
      aria-label="Personal Movie Intelligence Recommendations"
      className="space-y-2.5 sm:space-y-3 w-full"
    >
      <div className="flex items-end justify-between gap-4">
        <div className="min-w-0 space-y-1">
          <div className="flex items-center gap-2.5 flex-wrap">
            <Sparkles className="w-[18px] h-[18px] text-primary shrink-0" strokeWidth={1.9} />
            <h2 className="font-heading text-lg sm:text-xl md:text-[1.375rem] font-semibold tracking-[-0.015em] leading-snug text-foreground flex items-baseline gap-2 min-w-0">
              <span>
                {referenceMovie ? `Because You Watched` : "Picked For Your Taste"}
              </span>
              {referenceMovie && (
                <span className="text-primary truncate max-w-[200px] sm:max-w-xs md:max-w-md font-medium">
                  &bull; {referenceMovie.title}
                </span>
              )}
            </h2>
          </div>

          <p className="text-xs sm:text-[13px] text-muted-foreground font-normal">
            {taste.summaryReason}
          </p>

          {(taste.topGenres.length > 0 || taste.topDirectors.length > 0) && (
            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
              {taste.topGenres.slice(0, 3).map((g) => (
                <span
                  key={g.id}
                  className="px-2.5 py-0.5 rounded-full bg-primary/15 text-primary text-[11px] font-medium"
                >
                  {g.name}
                </span>
              ))}
              {taste.topLanguages
                .filter((l) => l.code !== "en")
                .slice(0, 2)
                .map((l) => (
                  <span
                    key={l.code}
                    className="px-2.5 py-0.5 rounded-full bg-secondary text-foreground/85 text-[11px]"
                  >
                    {l.label} Cinema
                  </span>
                ))}
              {taste.topDirectors.slice(0, 1).map((d) => (
                <span
                  key={d.name}
                  className="px-2.5 py-0.5 rounded-full bg-secondary text-foreground/85 text-[11px]"
                >
                  Dir. {d.name}
                </span>
              ))}
            </div>
          )}
        </div>

        <Link
          href="/discover"
          className="text-[13px] text-foreground/80 hover:text-primary font-semibold transition inline-flex items-center gap-1.5 group shrink-0"
        >
          <span>Explore Discover</span>
          <ArrowRight className="w-3.5 h-3.5 stroke-[1.9] group-hover:translate-x-0.5 transition-transform" />
        </Link>
      </div>

      {isLoading ? (
        <div className="flex items-start gap-3 sm:gap-4 lg:gap-5 overflow-hidden py-1">
          {Array.from({ length: 7 }).map((_, i) => (
            <div
              key={i}
              className="w-[152px] sm:w-[172px] md:w-[186px] lg:w-[194px] shrink-0 space-y-2.5 animate-pulse"
            >
              <div className="w-full aspect-[2/3] rounded-2xl bg-elevated" />
              <div className="h-3.5 w-4/5 rounded bg-elevated" />
              <div className="h-2.5 w-1/2 rounded bg-elevated" />
            </div>
          ))}
          <span className="sr-only">
            <Loader2 className="animate-spin" /> Loading recommendations
          </span>
        </div>
      ) : (
        <PosterCarousel>
          {ratedRecommendations.map((movie, idx) => (
            <MoviePosterCard
              key={getCompositeKey(movie)}
              movie={movie}
              variant="carousel"
              shape="poster"
              index={idx}
              editorialDashboard={true}
              strictRatingSource={true}
              enableWatchedAction={true}
              recommendationReason={movie._reason}
              onOpenDetail={onOpenDetail}
              onToggleWatchlist={onToggleWatchlist}
              onToggleWatched={onToggleWatched}
              onToggleFavorite={onToggleFavorite}
              subLabel={
                Array.isArray(movie.genres) && movie.genres[0]
                  ? typeof movie.genres[0] === "string"
                    ? movie.genres[0]
                    : (movie.genres[0] as any)?.name
                  : undefined
              }
            />
          ))}
        </PosterCarousel>
      )}
    </section>
  );
}

export { BecauseYouWatchedSection as ContinueExploringSection };
