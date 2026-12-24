"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Compass,
  Film,
  Heart,
  Play,
  Star,
} from "lucide-react";
import { MoviePosterCard } from "@/components/movie-poster-card";
import { RatingDisplay } from "@/components/ui/rating-display";
import {
  formatWatchDuration,
  getMovieGenreNames,
  getMovieLanguageCode,
  getMovieLanguageLabel,
} from "@/lib/library-metadata";
import { getCompositeKey, getMediaType, isTvSeries } from "@/lib/media-identity";
import { isWatchedStatus, isUnwatchedStatus } from "@/lib/status-utils";
import { formatRuntime, formatYear, cn } from "@/lib/utils";
import type { Movie, TimelineActivity } from "@/types";

export type OverviewPrimaryPillar = "overview" | "library" | "tv" | "curated" | "import";

export function LibraryArtworkImg({
  path,
  size = "w780",
  alt,
  loading = "eager",
  className,
  fallback,
}: {
  path?: string | null;
  size?: "w185" | "w342" | "w500" | "w780" | "w1280";
  alt: string;
  loading?: "eager" | "lazy";
  className?: string;
  fallback?: React.ReactNode;
}) {
  const isAbs = Boolean(path && path.startsWith("http"));
  const cleanPath = path && !isAbs ? (path.startsWith("/") ? path : `/${path}`) : null;
  const widthNum = size.replace(/^w/, "");
  const proxySrc = cleanPath ? `/api/image?path=${encodeURIComponent(cleanPath)}&w=${widthNum}` : null;
  const directSrc = isAbs ? path! : cleanPath ? `https://image.tmdb.org/t/p/${size}${cleanPath}` : null;

  const [src, setSrc] = React.useState<string | null>(proxySrc || directSrc);
  const [triedDirect, setTriedDirect] = React.useState(!proxySrc);

  React.useEffect(() => {
    setSrc(proxySrc || directSrc);
    setTriedDirect(!proxySrc);
  }, [proxySrc, directSrc]);

  if (!src) return <>{fallback ?? null}</>;

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      loading={loading}
      decoding="async"
      onError={() => {
        if (!triedDirect && directSrc && directSrc !== src) {
          setTriedDirect(true);
          setSrc(directSrc);
        } else {
          setSrc(null);
        }
      }}
      className={className}
    />
  );
}

function formatShortDate(iso?: string | null): string {
  if (!iso) return "—";
  try {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return iso.slice(0, 10);
    return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  } catch {
    return iso.slice(0, 10);
  }
}

function formatRelativeTime(iso?: string | null): string {
  if (!iso) return "";
  try {
    const diffMs = Date.now() - new Date(iso).getTime();
    if (!Number.isFinite(diffMs) || diffMs < 0) return formatShortDate(iso);
    const diffMins = Math.floor(diffMs / 60000);
    if (diffMins < 60) return `${Math.max(1, diffMins)}m ago`;
    const diffHours = Math.floor(diffMins / 60);
    if (diffHours < 24) return `${diffHours}h ago`;
    const diffDays = Math.floor(diffHours / 24);
    if (diffDays < 7) return `${diffDays}d ago`;
    return formatShortDate(iso);
  } catch {
    return formatShortDate(iso);
  }
}

function getActivityLabel(act: TimelineActivity): string {
  const title = act.title || "a title";
  const collectionName =
    typeof act.metadata?.collection_name === "string"
      ? act.metadata.collection_name
      : undefined;
  switch (act.type) {
    case "watched":
      return `Watched ${title}`;
    case "added":
      return `Saved ${title} to Watchlist`;
    case "favorited":
      return `Favorited ${title}`;
    case "rated":
      return act.rating ? `Rated ${title} ${act.rating}/10` : `Rated ${title}`;
    case "reviewed":
      return `Reviewed ${title}`;
    case "collected":
      return collectionName ? `Added ${title} to ${collectionName}` : `Collected ${title}`;
    case "created_collection":
    case "collection_created":
      return collectionName ? `Created "${collectionName}"` : `Created "${title}"`;
    case "imported":
      return `Imported ${title}`;
    default:
      return `Updated ${title}`;
  }
}

export interface LibraryOverviewProps {
  allMovies: Movie[];
  activities: TimelineActivity[];
  mediaFilter: "all" | "movie" | "tv";
  vibeBadge: string;
  onChangeMediaFilter: (f: "all" | "movie" | "tv") => void;
  onOpenDetail: (movie: Movie) => void;
  onToggleWatched: (movie: Movie) => void;
  onToggleFavorite: (movie: Movie) => void;
  onAddToCollection: (movie: Movie) => void;
  onRemove: (id: number, mediaType?: "movie" | "tv") => void;
  onUpdateStatus: (movie: Movie, status: Movie["status"]) => void;
  onJump: (pillar: OverviewPrimaryPillar, sub?: string) => void;
}

/**
 * Unified Library Overview using Cineaste design tokens, verified IMDb/Letterboxd ratings only,
 * and simplified Watched / Unwatched viewing statuses (legacy "watching" classified safely as Unwatched).
 */
export function LibraryOverview({
  allMovies,
  activities,
  mediaFilter,
  vibeBadge,
  onOpenDetail,
  onToggleWatched,
  onToggleFavorite,
  onAddToCollection,
  onRemove,
  onJump,
}: LibraryOverviewProps) {
  const [spotlightIdx, setSpotlightIdx] = React.useState(0);

  React.useEffect(() => {
    setSpotlightIdx(0);
  }, [mediaFilter]);

  const matchesMedia = React.useCallback(
    (m: Movie) => mediaFilter === "all" || getMediaType(m) === mediaFilter,
    [mediaFilter]
  );

  const scopedMovies = React.useMemo(
    () => allMovies.filter(matchesMedia),
    [allMovies, matchesMedia]
  );

  const scopedStats = React.useMemo(() => {
    let unwatched = 0;
    let unwatchedMovies = 0;
    let unwatchedTv = 0;
    let watched = 0;
    let watchedMovies = 0;
    let watchedTv = 0;
    let favorites = 0;
    let favMovies = 0;
    let favTv = 0;
    let totalMinutes = 0;
    let ratingSum = 0;
    let ratingCount = 0;

    for (const m of scopedMovies) {
      const mt = getMediaType(m);
      if (isWatchedStatus(m.status)) {
        watched += 1;
        if (mt === "tv") watchedTv += 1;
        else watchedMovies += 1;
        if (typeof m.runtime === "number" && m.runtime > 0) totalMinutes += m.runtime;
      } else {
        unwatched += 1;
        if (mt === "tv") unwatchedTv += 1;
        else unwatchedMovies += 1;
      }
      if (m.is_favorite) {
        favorites += 1;
        if (mt === "tv") favTv += 1;
        else favMovies += 1;
      }
      if (typeof m.rating === "number" && m.rating > 0) {
        ratingSum += m.rating;
        ratingCount += 1;
      }
    }

    const movieCount = allMovies.filter((m) => getMediaType(m) === "movie").length;
    const tvCount = allMovies.filter((m) => getMediaType(m) === "tv").length;

    return {
      movieCount,
      tvCount,
      unwatched,
      unwatchedMovies,
      unwatchedTv,
      watched,
      watchedMovies,
      watchedTv,
      favorites,
      favMovies,
      favTv,
      runtimeLabel: formatWatchDuration(totalMinutes > 0 ? totalMinutes : null) || "0m",
      avgRating: ratingCount > 0 ? (ratingSum / ratingCount).toFixed(1) : "—",
    };
  }, [scopedMovies, allMovies]);

  const topFavorites = React.useMemo(
    () => scopedMovies.filter((m) => Boolean(m.is_favorite)).slice(0, 3),
    [scopedMovies]
  );

  const topGenres = React.useMemo(() => {
    const counts = new Map<string, number>();
    for (const m of scopedMovies) {
      for (const g of getMovieGenreNames(m)) {
        if (g) counts.set(g, (counts.get(g) || 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([name]) => name);
  }, [scopedMovies]);

  const spotlightPicks = React.useMemo(() => {
    const unwatchedList = scopedMovies
      .filter((m) => isUnwatchedStatus(m.status))
      .sort(
        (a, b) =>
          new Date(b.created_date || b.updated_date || 0).getTime() -
          new Date(a.created_date || a.updated_date || 0).getTime()
      );
    const fallback = scopedMovies.filter((m) => isWatchedStatus(m.status));
    return [...unwatchedList, ...fallback].slice(0, 6);
  }, [scopedMovies]);

  const currentSpotlight =
    spotlightPicks.length > 0 ? spotlightPicks[spotlightIdx % spotlightPicks.length] : null;
  const spotlightIsTv = isTvSeries(currentSpotlight);

  const recentlyAdded = React.useMemo(
    () =>
      [...scopedMovies]
        .sort(
          (a, b) =>
            new Date(b.created_date || b.updated_date || 0).getTime() -
            new Date(a.created_date || a.updated_date || 0).getTime()
        )
        .slice(0, 12),
    [scopedMovies]
  );

  const recentlyWatched = React.useMemo(
    () =>
      scopedMovies
        .filter((m) => isWatchedStatus(m.status))
        .sort(
          (a, b) =>
            new Date(b.watched_date || b.watched_at || b.updated_date || 0).getTime() -
            new Date(a.watched_date || a.watched_at || a.updated_date || 0).getTime()
        )
        .slice(0, 5),
    [scopedMovies]
  );

  const movieLookup = React.useMemo(() => {
    const map = new Map<string, Movie>();
    for (const m of allMovies) {
      map.set(getCompositeKey(m), m);
    }
    return map;
  }, [allMovies]);

  const filteredActivity = React.useMemo(() => {
    const list = activities
      .filter((act) => {
        if (mediaFilter === "all") return true;
        if (!act.media_type) return mediaFilter === "movie";
        return act.media_type === mediaFilter;
      })
      .sort(
        (a, b) =>
          new Date(b.occurred_at || 0).getTime() - new Date(a.occurred_at || 0).getTime()
      );
    return list.slice(0, 6);
  }, [activities, mediaFilter]);

  return (
    <div className="space-y-10 sm:space-y-11">
      {/* SECTION 1 — UP NEXT TONIGHT (8 cols) + TASTE PROFILE (4 cols) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-stretch">
        <div className="lg:col-span-8 flex">
          {currentSpotlight ? (
            <div className="group relative w-full rounded-2xl overflow-hidden bg-card shadow-[0_28px_70px_-28px_rgba(0,0,0,0.92)] min-h-[340px] sm:min-h-[365px] flex flex-col justify-end">
              {/* Backdrop Artwork */}
              <div className="absolute inset-0">
                <LibraryArtworkImg
                  path={currentSpotlight.backdrop_path || currentSpotlight.poster_path}
                  size="w1280"
                  alt=""
                  loading="eager"
                  className="h-full w-full object-cover object-[center_24%] transition-transform duration-700 ease-out group-hover:scale-[1.02]"
                  fallback={
                    currentSpotlight.poster_path ? (
                      <LibraryArtworkImg
                        path={currentSpotlight.poster_path}
                        size="w780"
                        alt=""
                        loading="eager"
                        className="h-full w-full object-cover object-[center_20%] opacity-60"
                      />
                    ) : (
                      <div className="h-full w-full bg-gradient-to-br from-elevated via-card to-background" />
                    )
                  }
                />
                <div
                  className="absolute inset-0"
                  style={{
                    background:
                      "linear-gradient(180deg, rgba(16,18,15,0.22) 0%, rgba(16,18,15,0.48) 44%, rgba(16,18,15,0.94) 100%), linear-gradient(90deg, rgba(16,18,15,0.78) 0%, transparent 62%)",
                  }}
                />
              </div>

              {/* Top Row: Badge + Prev/Next */}
              <div className="relative z-10 flex items-center justify-between gap-2 p-4 sm:p-6 pb-0 mb-auto">
                <div className="inline-flex items-center gap-2 rounded-full bg-black/60 backdrop-blur-md px-3 py-1 min-w-0">
                  <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-brand" />
                  <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-white/90 truncate whitespace-nowrap">
                    {isWatchedStatus(currentSpotlight.status) ? "RECENTLY WATCHED" : "UP NEXT TONIGHT"}
                  </span>
                  <span className="shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider bg-white/15 text-white">
                    {spotlightIsTv ? "TV" : "MOVIE"}
                  </span>
                </div>

                {spotlightPicks.length > 1 && (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      aria-label="Previous spotlight"
                      onClick={() =>
                        setSpotlightIdx((i) => (i - 1 + spotlightPicks.length) % spotlightPicks.length)
                      }
                      className="p-2 rounded-full bg-black/65 backdrop-blur-md text-white hover:bg-white hover:text-[#10120F] transition-colors cursor-pointer"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      aria-label="Next spotlight"
                      onClick={() => setSpotlightIdx((i) => (i + 1) % spotlightPicks.length)}
                      className="p-2 rounded-full bg-black/65 backdrop-blur-md text-white hover:bg-white hover:text-[#10120F] transition-colors cursor-pointer"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>
                )}
              </div>

              {/* Bottom Hero Info */}
              <div className="relative z-10 p-5 sm:p-7 space-y-4">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-white/80 mb-1.5 tabular-nums">
                    {formatYear(currentSpotlight.release_date) &&
                      formatYear(currentSpotlight.release_date) !== "--" && (
                        <span>{formatYear(currentSpotlight.release_date)}</span>
                      )}
                    {getMovieLanguageLabel(getMovieLanguageCode(currentSpotlight)) && (
                      <>
                        <span className="opacity-40">·</span>
                        <span>{getMovieLanguageLabel(getMovieLanguageCode(currentSpotlight))}</span>
                      </>
                    )}
                    {!spotlightIsTv && currentSpotlight.runtime && currentSpotlight.runtime > 0 && (
                      <>
                        <span className="opacity-40">·</span>
                        <span>{formatRuntime(currentSpotlight.runtime)}</span>
                      </>
                    )}
                    {spotlightIsTv &&
                      typeof currentSpotlight.number_of_seasons === "number" &&
                      currentSpotlight.number_of_seasons > 0 && (
                        <>
                          <span className="opacity-40">·</span>
                          <span>
                            {currentSpotlight.number_of_seasons}{" "}
                            {currentSpotlight.number_of_seasons === 1 ? "Season" : "Seasons"}
                          </span>
                        </>
                      )}
                    <RatingDisplay
                      sourceData={currentSpotlight}
                      variant="compact"
                      className="[&_span]:text-white/90"
                    />
                  </div>

                  <h2 className="font-heading text-2xl sm:text-4xl font-extrabold tracking-tight text-white leading-tight">
                    {currentSpotlight.title}
                  </h2>

                  {currentSpotlight.overview && (
                    <p className="mt-1.5 text-xs sm:text-sm text-white/75 line-clamp-2 max-w-xl leading-relaxed">
                      {currentSpotlight.overview}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2.5 pt-0.5">
                  <button
                    type="button"
                    onClick={() => onOpenDetail(currentSpotlight)}
                    className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-xs font-bold text-[#10120F] hover:bg-[#F2F0E8] transition-colors cursor-pointer"
                  >
                    <Play className="h-3.5 w-3.5 fill-current" />
                    <span>{spotlightIsTv ? "Open Series" : "Open Film"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleWatched(currentSpotlight)}
                    className="inline-flex items-center gap-1.5 rounded-full bg-white/15 backdrop-blur-md px-5 py-2.5 text-xs font-semibold text-white hover:bg-white/25 transition-colors cursor-pointer"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>
                      {isWatchedStatus(currentSpotlight.status) ? "Mark Unwatched" : "Mark Watched"}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="w-full min-h-[280px] rounded-2xl bg-card p-6 sm:p-8 flex flex-col justify-center gap-3">
              <p className="text-[10.5px] font-bold uppercase tracking-[0.2em] text-brand">
                Up Next Tonight
              </p>
              <h2 className="font-heading text-2xl font-bold text-foreground tracking-tight">
                No {mediaFilter === "tv" ? "TV series" : mediaFilter === "movie" ? "movies" : "titles"} queued yet.
              </h2>
              <p className="text-xs sm:text-sm text-muted-foreground max-w-sm leading-relaxed">
                Save titles from Discover or use the + icon in the header to stage tonight&apos;s watch here.
              </p>
              <div className="pt-1">
                <Link
                  href="/discover"
                  className="inline-flex items-center gap-1.5 rounded-full bg-primary px-5 py-2 text-xs font-bold text-primary-foreground hover:opacity-90 transition-opacity"
                >
                  <Compass className="h-3.5 w-3.5" />
                  <span>Explore Discover</span>
                </Link>
              </div>
            </div>
          )}
        </div>

        {/* Right (4 cols): Taste Profile */}
        <aside
          aria-label="Taste Profile"
          className="lg:col-span-4 rounded-2xl bg-card shadow-[0_24px_60px_-28px_rgba(0,0,0,0.45)] p-6 flex flex-col justify-between gap-6"
        >
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-brand">
                Taste Profile
              </p>
              <h2 className="mt-1.5 font-heading text-2xl font-bold tracking-tight text-foreground leading-tight">
                {vibeBadge}
              </h2>
              <p className="mt-1 text-xs text-muted-foreground">
                {mediaFilter === "all"
                  ? `${scopedStats.movieCount} films & ${scopedStats.tvCount} series indexed`
                  : mediaFilter === "movie"
                    ? `${scopedStats.movieCount} movies in archive`
                    : `${scopedStats.tvCount} TV series in archive`}
              </p>
            </div>

            {topFavorites.length > 0 && (
              <div className="flex -space-x-3 shrink-0 pt-1">
                {topFavorites.map((fav) => (
                  <button
                    key={getCompositeKey(fav)}
                    type="button"
                    title={fav.title}
                    aria-label={`Open ${fav.title}`}
                    onClick={() => onOpenDetail(fav)}
                    className="w-11 aspect-[2/3] rounded-lg overflow-hidden bg-elevated shadow-lg cursor-pointer hover:-translate-y-1 transition-transform"
                  >
                    <LibraryArtworkImg
                      path={fav.poster_path}
                      size="w185"
                      alt={fav.title}
                      loading="eager"
                      className="h-full w-full object-cover"
                      fallback={
                        <div className="h-full w-full grid place-items-center text-muted-foreground">
                          <Film className="h-3.5 w-3.5" />
                        </div>
                      }
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-elevated p-4">
                <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground">
                  Total Runtime
                </div>
                <div className="mt-1.5 font-heading text-xl font-bold text-foreground tabular-nums">
                  {scopedStats.runtimeLabel}
                </div>
              </div>
              <div className="rounded-xl bg-elevated p-4">
                <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground">
                  Avg Score
                </div>
                <div className="mt-1.5 font-heading text-2xl font-bold text-foreground tabular-nums">
                  {scopedStats.avgRating}
                  <span className="text-xs font-medium text-muted-foreground">/10</span>
                </div>
              </div>
            </div>

            {topGenres.length > 0 && (
              <div className="rounded-xl bg-elevated px-4 py-3 flex items-center justify-between gap-2">
                <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground shrink-0">
                  Top Genres
                </span>
                <div className="flex flex-wrap justify-end gap-1.5">
                  {topGenres.map((g) => (
                    <span
                      key={g}
                      className="rounded-full bg-background px-2.5 py-0.5 text-[10.5px] font-semibold text-foreground/90"
                    >
                      {g}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </aside>
      </section>

      {/* SECTION 2 — RECENTLY ADDED */}
      {recentlyAdded.length > 0 && (
        <section aria-label="Recently Added" className="pt-8 cineaste-divider">
          <div className="flex items-center justify-between mb-5">
            <h2 className="font-heading text-xl sm:text-2xl font-bold tracking-tight text-foreground">
              Recently Added
            </h2>
            <button
              type="button"
              onClick={() => onJump("library", "all")}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground transition-colors cursor-pointer group"
            >
              <span>All Titles</span>
              <ArrowRight className="h-3.5 w-3.5 group-hover:translate-x-0.5 transition-transform" />
            </button>
          </div>

          <div className="flex gap-4 sm:gap-5 overflow-x-auto pb-2 no-scrollbar snap-x">
            {recentlyAdded.map((movie, idx) => (
              <div key={getCompositeKey(movie)} className="w-[44vw] sm:w-[176px] md:w-[186px] shrink-0 snap-start">
                <MoviePosterCard
                  movie={movie}
                  variant="grid"
                  shape="poster"
                  index={idx}
                  isWatchlist={isUnwatchedStatus(movie.status)}
                  isWatched={isWatchedStatus(movie.status)}
                  isFavorite={Boolean(movie.is_favorite)}
                  personalRating={typeof movie.rating === "number" ? movie.rating : undefined}
                  enableWatchedAction={true}
                  onOpenDetail={onOpenDetail}
                  onToggleWatched={onToggleWatched}
                  onToggleFavorite={onToggleFavorite}
                  onAddToCollection={onAddToCollection}
                  onRemove={(id) => onRemove(id, getMediaType(movie))}
                />
              </div>
            ))}
          </div>
        </section>
      )}

      {/* SECTION 3 — SIMPLIFIED 3-COLUMN STATS ROW (Unwatched / Watched / Favorites) */}
      <section aria-label="Library Statistics">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[
            {
              id: "unwatched",
              label: "Unwatched",
              value: scopedStats.unwatched,
              detail:
                mediaFilter === "all"
                  ? `${scopedStats.unwatchedMovies} ${scopedStats.unwatchedMovies === 1 ? "movie" : "movies"} · ${scopedStats.unwatchedTv} series`
                  : mediaFilter === "movie"
                    ? "Saved movies to watch"
                    : "Saved TV series to watch",
              onClick: () =>
                onJump(mediaFilter === "tv" ? "tv" : "library", mediaFilter === "tv" ? "unwatched" : "unwatched"),
            },
            {
              id: "watched",
              label: "Watched",
              value: scopedStats.watched,
              detail:
                mediaFilter === "all"
                  ? `${scopedStats.watchedMovies} ${scopedStats.watchedMovies === 1 ? "movie" : "movies"} · ${scopedStats.watchedTv} series`
                  : mediaFilter === "movie"
                    ? "Watched movies"
                    : "Watched series",
              onClick: () => onJump(mediaFilter === "tv" ? "tv" : "library", "watched"),
            },
            {
              id: "favorites",
              label: "Favorites",
              value: scopedStats.favorites,
              detail:
                mediaFilter === "all"
                  ? `${scopedStats.favMovies} ${scopedStats.favMovies === 1 ? "movie" : "movies"} · ${scopedStats.favTv} series`
                  : mediaFilter === "movie"
                    ? "Favorite movies"
                    : "Favorite series",
              onClick: () => onJump("curated", "favorites"),
            },
          ].map((stat) => (
            <button
              key={stat.id}
              type="button"
              onClick={stat.onClick}
              className="group text-left rounded-2xl bg-card hover:bg-elevated p-5 transition-colors duration-200 flex flex-col justify-between min-h-[120px] cursor-pointer"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10.5px] font-bold uppercase tracking-[0.16em] text-muted-foreground">
                  {stat.label}
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-muted-foreground group-hover:text-brand group-hover:translate-x-0.5 transition-all" />
              </div>

              <div className="mt-3">
                <div className="font-heading text-3xl font-extrabold tracking-tight text-foreground tabular-nums">
                  {stat.value}
                </div>
                <div className="mt-1 text-[11px] font-medium text-muted-foreground truncate">
                  {stat.detail}
                </div>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* SECTION 4 — RECENTLY WATCHED (7 cols) & RECENT ACTIVITY (5 cols) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-2xl bg-card p-6">
          <div className="flex items-center justify-between mb-5">
            <h2 className="font-heading text-lg font-bold text-foreground">Recently Watched</h2>
            <button
              type="button"
              onClick={() => onJump("curated", "diary")}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground transition-colors cursor-pointer group"
            >
              <span>Viewing Diary</span>
              <ArrowRight className="h-3.5 w-3.5 group-hover:translate-x-0.5 transition-transform" />
            </button>
          </div>

          {recentlyWatched.length === 0 ? (
            <p className="text-xs text-muted-foreground py-6 text-center">
              Mark a film or series as Watched to start populating your screening log.
            </p>
          ) : (
            <div className="space-y-2.5">
              {recentlyWatched.map((movie) => {
                const isTv = isTvSeries(movie);
                return (
                  <button
                    key={getCompositeKey(movie)}
                    type="button"
                    onClick={() => onOpenDetail(movie)}
                    className="w-full flex items-center gap-3.5 rounded-xl bg-elevated/80 p-2.5 hover:bg-elevated transition-colors cursor-pointer text-left"
                  >
                    <div className="w-11 aspect-[2/3] shrink-0 rounded-lg overflow-hidden bg-background">
                      <LibraryArtworkImg
                        path={movie.poster_path}
                        size="w185"
                        alt={movie.title}
                        loading="lazy"
                        className="h-full w-full object-cover"
                        fallback={
                          <div className="h-full w-full grid place-items-center text-muted-foreground">
                            <Film className="h-3.5 w-3.5 opacity-45" />
                          </div>
                        }
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-sm font-semibold text-foreground truncate">
                          {movie.title}
                        </span>
                        <span
                          className={cn(
                            "shrink-0 rounded-full px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider",
                            isTv
                              ? "bg-brand/15 text-brand"
                              : "bg-foreground/[0.08] text-muted-foreground"
                          )}
                        >
                          {isTv ? "TV" : "FILM"}
                        </span>
                        {movie.is_favorite && (
                          <Heart className="h-3 w-3 text-rose-500 fill-rose-500 shrink-0" />
                        )}
                      </div>
                      <div className="text-[11px] text-muted-foreground tabular-nums">
                        {formatShortDate(movie.watched_date || movie.watched_at || movie.updated_date)}
                      </div>
                      {movie.review && (
                        <p className="mt-0.5 text-[11px] text-muted-foreground italic truncate">
                          &ldquo;{movie.review}&rdquo;
                        </p>
                      )}
                    </div>
                    {typeof movie.rating === "number" && movie.rating > 0 && (
                      <div className="shrink-0 inline-flex items-center gap-1 rounded-full bg-background px-2.5 py-1 text-xs font-bold text-foreground tabular-nums">
                        <Star className="h-3 w-3 text-brand fill-current" />
                        <span>{movie.rating.toFixed(1)}</span>
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 rounded-2xl bg-card p-6">
          <h2 className="font-heading text-lg font-bold text-foreground mb-5">Recent Activity</h2>
          {filteredActivity.length === 0 ? (
            <p className="text-xs text-muted-foreground py-6 text-center">
              Activity updates automatically as you save, rate, and organize titles.
            </p>
          ) : (
            <div className="space-y-2.5">
              {filteredActivity.map((act) => {
                const mediaType = act.media_type === "tv" ? "tv" : "movie";
                const target = act.tmdb_id ? movieLookup.get(`${mediaType}:${act.tmdb_id}`) : undefined;
                return (
                  <button
                    key={act.id}
                    type="button"
                    disabled={!target}
                    onClick={() => target && onOpenDetail(target)}
                    className={cn(
                      "w-full flex items-center justify-between gap-3 rounded-xl bg-elevated/80 px-3.5 py-3 text-left transition-colors",
                      target ? "hover:bg-elevated cursor-pointer" : "cursor-default"
                    )}
                  >
                    <span className="text-xs font-medium text-foreground truncate">
                      {getActivityLabel(act)}
                    </span>
                    <span className="shrink-0 text-[10.5px] text-muted-foreground tabular-nums">
                      {formatRelativeTime(act.occurred_at)}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
