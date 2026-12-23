"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  Bookmark,
  BookmarkCheck,
  Calendar,
  CheckCircle2,
  Clock,
  Eye,
  Heart,
  Layers,
  Loader2,
  Play,
  Star,
  Trash2,
  Tv,
  X,
} from "lucide-react";
import { AddToCollectionDialog } from "@/components/library/add-to-collection-dialog";
import { useLibrary } from "@/lib/library-store";
import {
  tmdbFetchTvDetails,
  tmdbFetchTvSeason,
  type TvSeriesDetailsPayload,
} from "@/lib/tmdb-service";
import { isSameMedia } from "@/lib/media-identity";
import { cn, formatYear } from "@/lib/utils";
import type { Movie, TvSeasonDetail } from "@/types";

function imgUrl(path?: string | null, size: "w185" | "w300" | "w500" | "w780" | "w1280" = "w500"): string | null {
  if (!path || typeof path !== "string") return null;
  const clean = path.trim();
  if (!clean) return null;
  if (clean.startsWith("http://") || clean.startsWith("https://")) return clean;
  return `https://image.tmdb.org/t/p/${size}${clean.startsWith("/") ? "" : "/"}${clean}`;
}

function formatDate(dateStr?: string | null): string | null {
  if (!dateStr) return null;
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export default function TvDetailClient({ id }: { id: string }) {
  const router = useRouter();
  const library = useLibrary();
  const tvId = Number(id);

  const [details, setDetails] = React.useState<TvSeriesDetailsPayload | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [requiresDirectTmdb, setRequiresDirectTmdb] = React.useState(false);

  const [selectedSeasonNum, setSelectedSeasonNum] = React.useState<number>(1);
  const [seasonDetail, setSeasonDetail] = React.useState<TvSeasonDetail | null>(null);
  const [seasonLoading, setSeasonLoading] = React.useState(false);
  const [seasonError, setSeasonError] = React.useState<string | null>(null);
  const [trailerKey, setTrailerKey] = React.useState<string | null>(null);
  const [actionNotice, setActionNotice] = React.useState<string | null>(null);
  const [isCollectionDialogOpen, setIsCollectionDialogOpen] = React.useState(false);

  const savedEntry = React.useMemo(() => {
    if (!Number.isInteger(tvId) || tvId <= 0) return null;
    return (
      library.movies.find((m) =>
        isSameMedia(m, { tmdb_id: tvId, media_type: "tv" })
      ) || null
    );
  }, [library.movies, tvId]);

  const collectionCount = React.useMemo(() => {
    if (!Number.isInteger(tvId) || tvId <= 0) return 0;
    let count = 0;
    for (const col of library.collections) {
      if (Array.isArray(col.movies) && col.movies.some((m) => isSameMedia(m, { tmdb_id: tvId, media_type: "tv" }))) {
        count++;
      }
    }
    return count;
  }, [library.collections, tvId]);

  React.useEffect(() => {
    let cancelled = false;
    if (!Number.isInteger(tvId) || tvId <= 0) {
      setError("Invalid TV Series identifier.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    setRequiresDirectTmdb(false);

    tmdbFetchTvDetails(tvId).then((res) => {
      if (cancelled) return;
      if (!res.data) {
        setDetails(null);
        setError(res.error || "Unable to load TV Series details.");
        setRequiresDirectTmdb(Boolean(res.requiresDirectTmdb));
        setLoading(false);
        return;
      }
      setDetails(res.data);
      const regularSeasons = (res.data.seasons || []).filter((s) => s.season_number >= 1);
      const firstSeason = regularSeasons[0] || res.data.seasons?.[0];
      if (firstSeason) {
        setSelectedSeasonNum(firstSeason.season_number);
      }
      setLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, [tvId]);

  React.useEffect(() => {
    if (!details) return;
    let cancelled = false;
    setSeasonLoading(true);
    setSeasonError(null);

    tmdbFetchTvSeason(tvId, selectedSeasonNum).then((res) => {
      if (cancelled) return;
      if (!res.data) {
        setSeasonDetail(null);
        setSeasonError(res.error || `Unable to load Season ${selectedSeasonNum}.`);
      } else {
        setSeasonDetail(res.data);
      }
      setSeasonLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, [details, tvId, selectedSeasonNum]);

  const toLibraryItem = React.useCallback((): Movie | null => {
    if (!details) return null;
    return {
      id: details.tmdb_id,
      tmdb_id: details.tmdb_id,
      media_type: "tv",
      title: details.title,
      original_title: details.original_title,
      overview: details.overview,
      poster_path: details.poster_path,
      backdrop_path: details.backdrop_path,
      release_date: details.first_air_date || details.release_date,
      first_air_date: details.first_air_date,
      last_air_date: details.last_air_date,
      number_of_seasons: details.number_of_seasons,
      number_of_episodes: details.number_of_episodes,
      show_status: details.show_status,
      networks: details.networks,
      created_by: details.created_by,
      genres: details.genres,
      genre_ids: details.genre_ids,
      vote_average: details.vote_average,
      vote_count: details.vote_count,
      original_language: details.original_language,
      origin_country: details.origin_country,
    };
  }, [details]);

  const flashNotice = (msg: string) => {
    setActionNotice(msg);
    setTimeout(() => setActionNotice((prev) => (prev === msg ? null : prev)), 2600);
  };

  const handleToggleWatchlist = async () => {
    const item = toLibraryItem();
    if (!item) return;
    if (savedEntry && savedEntry.status === "want") {
      const res = await library.removeFromWatchlist(item.tmdb_id, "tv");
      if (res.ok) flashNotice("Removed from Watchlist");
    } else {
      const res = await library.addToWatchlist(item);
      if (res.ok) flashNotice("Added to Watchlist");
    }
  };

  const handleSetWatching = async () => {
    const item = toLibraryItem();
    if (!item) return;
    if (!savedEntry) {
      const addRes = await library.addToWatchlist(item);
      if (!addRes.ok) return;
    }
    const res = await library.updateStatus(item.tmdb_id, "watching", undefined, "tv");
    if (res.ok) flashNotice("Marked as Currently Watching");
  };

  const handleMarkWatched = async () => {
    const item = toLibraryItem();
    if (!item) return;
    const res = await library.markWatched(item);
    if (res.ok) flashNotice("Marked as Watched");
  };

  const handleToggleFavorite = async () => {
    const item = toLibraryItem();
    if (!item) return;
    const res = await library.toggleFavorite(item);
    if (res.ok) flashNotice(savedEntry?.is_favorite ? "Removed from Favorites" : "Added to Favorites");
  };

  const handleRemove = async () => {
    if (!details) return;
    const res = await library.removeFromWatchlist(details.tmdb_id, "tv");
    if (res.ok) flashNotice("Removed from My Library");
  };

  const handleToggleInCollection = (collectionId: string, targetItem: Movie) => {
    const resolvedId = library.resolveCollectionId(collectionId);
    const col = library.collections.find(
      (c) => c.id === collectionId || c.id === resolvedId
    );
    if (!col) return;
    const exists = Array.isArray(col.movies)
      ? col.movies.some((m) => isSameMedia(m, { tmdb_id: targetItem.tmdb_id || targetItem.id, media_type: "tv" }))
      : Boolean(col.movie_ids?.includes(targetItem.tmdb_id || targetItem.id));
    if (exists) {
      void library.removeMovieFromCollection(col.id, targetItem.tmdb_id || targetItem.id);
      flashNotice(`Removed from "${col.title}"`);
    } else {
      void library.addMovieToCollection(col.id, targetItem);
      flashNotice(`Added to "${col.title}"`);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[80vh] flex flex-col items-center justify-center gap-3 px-4 pt-24">
        <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
        <p className="text-xs text-muted-foreground">Loading TV Series from TMDB…</p>
      </div>
    );
  }

  if (error || !details) {
    return (
      <div className="mx-auto max-w-2xl px-4 sm:px-6 pt-28 pb-20 space-y-5">
        <button
          type="button"
          onClick={() => router.back()}
          className="inline-flex items-center gap-2 text-xs text-muted-foreground hover:text-foreground transition cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back</span>
        </button>

        <div className="rounded-3xl bg-card p-7 space-y-3">
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-foreground shrink-0 mt-0.5" />
            <div className="space-y-2">
              <h1 className="font-heading text-lg font-bold text-foreground">
                {requiresDirectTmdb
                  ? "Direct TMDB Credentials Required"
                  : "TV Series Unavailable"}
              </h1>
              <p className="text-sm text-muted-foreground leading-relaxed">
                {error || "This TV series could not be loaded right now."}
              </p>
              {requiresDirectTmdb && (
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Add <code className="px-1.5 py-0.5 rounded bg-elevated text-foreground">TMDB_API_KEY</code> or{" "}
                  <code className="px-1.5 py-0.5 rounded bg-elevated text-foreground">TMDB_READ_ACCESS_TOKEN</code>{" "}
                  to your server environment (Render / <code className="text-foreground">.env.local</code>) to enable live TMDB TV details, credits, seasons, and episodes.
                </p>
              )}
              {savedEntry && (
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => void handleRemove()}
                    className="inline-flex items-center gap-1.5 rounded-full bg-elevated px-4 py-2 text-xs font-medium text-foreground hover:bg-accent cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Remove from Library</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  const backdropUrl = imgUrl(details.backdrop_path, "w1280");
  const posterUrl = imgUrl(details.poster_path, "w500");
  const trailer =
    details.videos?.find((v) => v.type === "Trailer") || details.videos?.[0] || null;
  const firstAir = formatDate(details.first_air_date);
  const lastAir = formatDate(details.last_air_date);
  // Order regular seasons chronologically first (Season 1, 2, ...), placing Specials at the end.
  const visibleSeasons = (details.seasons || [])
    .filter((s) => s.episode_count > 0)
    .sort((a, b) => {
      const aSpec = a.season_number === 0 ? 1 : 0;
      const bSpec = b.season_number === 0 ? 1 : 0;
      if (aSpec !== bSpec) return aSpec - bSpec;
      return a.season_number - b.season_number;
    });
  const providersRegion =
    details.watch_providers?.IN ||
    details.watch_providers?.US ||
    Object.values(details.watch_providers || {})[0] ||
    null;
  const streamingProviders: any[] = providersRegion?.flatrate || [];
  const isInWatchlist = Boolean(savedEntry && (savedEntry.status === "want" || savedEntry.status === "watching"));
  const isWatching = savedEntry?.status === "watching";
  const isWatched = savedEntry?.status === "watched";
  const isFavorite = Boolean(savedEntry?.is_favorite);
  const tvItemForCollection = toLibraryItem();

  return (
    <div className="min-h-screen bg-background pb-20">
      {/* Full-bleed TV Backdrop Hero (aligned with Movie Detail edge-to-edge canvas) */}
      <section className="relative w-full min-h-[76svh] sm:min-h-[82svh] flex flex-col justify-between pt-20 sm:pt-24 pb-12 sm:pb-16 overflow-hidden bg-background">
        {backdropUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={backdropUrl}
            alt={details.title}
            loading="eager"
            fetchPriority="high"
            className="absolute inset-0 w-full h-full object-cover object-[center_20%] opacity-85 dark:opacity-90 brightness-[1.03]"
          />
        )}
        {/* Feathered studio scrims */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-background via-background/72 dark:from-[#0E1013]/92 dark:via-[#0E1013]/52 to-transparent"
        />
        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 h-56 bg-gradient-to-t from-background via-background/75 dark:from-[#0E1013] dark:via-[#0E1013]/65 to-transparent"
        />
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-background/70 dark:from-[#0E1013]/60 to-transparent"
        />

        {/* Top Navigation Row */}
        <div className="relative z-10 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => router.back()}
            className="inline-flex items-center gap-1.5 min-h-[40px] h-10 px-3.5 rounded-full bg-background/55 dark:bg-black/35 backdrop-blur-xl border-0 text-xs font-medium text-foreground/90 hover:text-foreground transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back</span>
          </button>
        </div>

        {/* Bottom-Anchored Editorial Hero Content */}
        <div className="relative z-10 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 pt-20 sm:pt-28">
          <div className="flex flex-col md:flex-row gap-7 md:gap-10 items-start md:items-end">
            <div className="w-36 sm:w-44 md:w-52 shrink-0 aspect-[2/3] rounded-2xl overflow-hidden bg-elevated shadow-[0_24px_56px_-12px_rgba(0,0,0,0.85)] grid place-items-center">
              {posterUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={posterUrl}
                  alt={details.title}
                  className="w-full h-full object-cover"
                />
              ) : (
                <Tv className="w-8 h-8 text-muted-foreground" />
              )}
            </div>

            <div className="flex-1 min-w-0 max-w-3xl space-y-4">
              <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1 rounded-full bg-foreground/12 backdrop-blur-sm px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-foreground">
                  <Tv className="w-3 h-3" />
                  TV Series
                </span>
                {details.certification && (
                  <span className="px-2 py-0.5 rounded bg-foreground/12 backdrop-blur-sm text-[11px] font-semibold tracking-wider text-foreground">
                    {details.certification}
                  </span>
                )}
                {details.show_status && (
                  <span className="text-[11px] font-medium text-foreground/80">
                    {details.show_status}
                  </span>
                )}
              </div>

              <div className="space-y-2">
                <h1 className="font-heading text-3xl sm:text-5xl lg:text-[3.25rem] font-extrabold tracking-[-0.03em] leading-[1.04] text-foreground drop-shadow-[0_6px_28px_rgba(0,0,0,0.55)]">
                  {details.title}
                </h1>
                {details.tagline && (
                  <p className="text-base sm:text-lg italic text-foreground/75">{details.tagline}</p>
                )}
              </div>

              {/* Clean Dot-Separated TV Metadata Strip */}
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-xs sm:text-sm text-foreground/85 tabular-nums">
                {typeof details.vote_average === "number" && details.vote_average > 0 && (
                  <span className="inline-flex items-center gap-1 font-semibold text-foreground">
                    <Star className="w-3.5 h-3.5 fill-[#16A34A] text-[#16A34A] dark:fill-[#22C55E] dark:text-[#22C55E]" />
                    <span>{details.vote_average.toFixed(1)}</span>
                    <span className="text-[11px] font-medium text-muted-foreground">TMDB</span>
                  </span>
                )}
                {firstAir && (
                  <span className="inline-flex items-center gap-2.5">
                    <span aria-hidden="true" className="w-1 h-1 rounded-full bg-foreground/35" />
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-muted-foreground" />
                      {firstAir}
                    </span>
                  </span>
                )}
                {typeof details.number_of_seasons === "number" && details.number_of_seasons > 0 && (
                  <span className="inline-flex items-center gap-2.5">
                    <span aria-hidden="true" className="w-1 h-1 rounded-full bg-foreground/35" />
                    <span>
                      {details.number_of_seasons} Season{details.number_of_seasons === 1 ? "" : "s"}
                    </span>
                  </span>
                )}
                {typeof details.number_of_episodes === "number" && details.number_of_episodes > 0 && (
                  <span className="inline-flex items-center gap-2.5">
                    <span aria-hidden="true" className="w-1 h-1 rounded-full bg-foreground/35" />
                    <span>
                      {details.number_of_episodes} Episode{details.number_of_episodes === 1 ? "" : "s"}
                    </span>
                  </span>
                )}
                {details.genres && details.genres.length > 0 && (
                  <span className="inline-flex items-center gap-2.5">
                    <span aria-hidden="true" className="hidden sm:inline-block w-1 h-1 rounded-full bg-foreground/35" />
                    <span className="text-foreground/80">
                      {details.genres.slice(0, 3).map((g) => g.name).join(" · ")}
                    </span>
                  </span>
                )}
              </div>

              {details.overview && (
                <p className="text-sm sm:text-base text-foreground/85 max-w-2xl leading-[1.62] line-clamp-3">
                  {details.overview}
                </p>
              )}

              {/* Minimal Action Row: High-contrast Trailer + 4 Borderless Icon-Only Media Controls */}
              <div className="flex flex-wrap items-center gap-2 sm:gap-3 pt-2">
                {trailer && (
                  <button
                    type="button"
                    onClick={() => setTrailerKey(trailer.key)}
                    className="h-10 sm:h-11 px-5 sm:px-6 rounded-full bg-foreground text-background hover:opacity-90 text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-all cursor-pointer active:scale-[0.98]"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>Play Trailer</span>
                  </button>
                )}

                {/* Four Borderless, Container-Free Icon-Only Media Actions */}
                <div
                  role="group"
                  aria-label="Library actions"
                  className="inline-flex items-center gap-0.5 sm:gap-1 dark:[&_button]:drop-shadow-[0_1px_6px_rgba(0,0,0,0.75)]"
                >
                  <button
                    type="button"
                    data-testid="tv-watchlist-btn"
                    onClick={() => void handleToggleWatchlist()}
                    aria-pressed={isInWatchlist}
                    aria-label={isInWatchlist ? "Remove from Watchlist" : "Add to Watchlist"}
                    title={isInWatchlist ? "In Watchlist" : "Add to Watchlist"}
                    className={cn(
                      "w-10 h-10 sm:w-11 sm:h-11 bg-transparent border-0 shadow-none outline-none grid place-items-center transition-all duration-200 hover:scale-110 active:scale-95 cursor-pointer focus-visible:ring-2 focus-visible:ring-ring rounded-full",
                      isInWatchlist
                        ? "text-[#16A34A] dark:text-[#22C55E]"
                        : "text-foreground/75 hover:text-foreground"
                    )}
                  >
                    {isInWatchlist ? (
                      <BookmarkCheck className="w-[21px] h-[21px] stroke-[1.9] fill-current/20" />
                    ) : (
                      <Bookmark className="w-[21px] h-[21px] stroke-[1.7]" />
                    )}
                  </button>

                  <button
                    type="button"
                    data-testid="tv-watched-btn"
                    onClick={() => void handleMarkWatched()}
                    aria-pressed={isWatched}
                    aria-label={isWatched ? "Watched" : "Mark as Watched"}
                    title={isWatched ? "Watched" : "Mark as Watched"}
                    className={cn(
                      "w-10 h-10 sm:w-11 sm:h-11 bg-transparent border-0 shadow-none outline-none grid place-items-center transition-all duration-200 hover:scale-110 active:scale-95 cursor-pointer focus-visible:ring-2 focus-visible:ring-ring rounded-full",
                      isWatched
                        ? "text-[#16A34A] dark:text-[#22C55E]"
                        : "text-foreground/75 hover:text-foreground"
                    )}
                  >
                    {isWatched ? (
                      <CheckCircle2 className="w-[21px] h-[21px] stroke-[1.9]" />
                    ) : (
                      <Eye className="w-[21px] h-[21px] stroke-[1.7]" />
                    )}
                  </button>

                  <button
                    type="button"
                    data-testid="tv-favorite-btn"
                    onClick={() => void handleToggleFavorite()}
                    aria-pressed={isFavorite}
                    aria-label={isFavorite ? "Remove from Favorites" : "Add to Favorites"}
                    title={isFavorite ? "Favorited" : "Add to Favorites"}
                    className={cn(
                      "w-10 h-10 sm:w-11 sm:h-11 bg-transparent border-0 shadow-none outline-none grid place-items-center transition-all duration-200 hover:scale-110 active:scale-95 cursor-pointer focus-visible:ring-2 focus-visible:ring-ring rounded-full",
                      isFavorite
                        ? "text-rose-500"
                        : "text-foreground/75 hover:text-rose-400"
                    )}
                  >
                    <Heart
                      className={cn(
                        "w-[21px] h-[21px] stroke-[1.7]",
                        isFavorite && "fill-rose-500 text-rose-500"
                      )}
                    />
                  </button>

                  <button
                    type="button"
                    data-testid="tv-collection-btn"
                    onClick={() => setIsCollectionDialogOpen(true)}
                    aria-pressed={collectionCount > 0}
                    aria-label={
                      collectionCount > 0
                        ? `Manage Collections (${collectionCount})`
                        : "Add to Collection"
                    }
                    title={
                      collectionCount > 0
                        ? `In ${collectionCount} collection${collectionCount === 1 ? "" : "s"}`
                        : "Add to Collection"
                    }
                    className={cn(
                      "relative w-10 h-10 sm:w-11 sm:h-11 bg-transparent border-0 shadow-none outline-none grid place-items-center transition-all duration-200 hover:scale-110 active:scale-95 cursor-pointer focus-visible:ring-2 focus-visible:ring-ring rounded-full",
                      collectionCount > 0
                        ? "text-[#16A34A] dark:text-[#22C55E]"
                        : "text-foreground/75 hover:text-foreground"
                    )}
                  >
                    <Layers className="w-[21px] h-[21px] stroke-[1.7]" />
                    {collectionCount > 0 && (
                      <span
                        aria-hidden="true"
                        className="absolute top-1.5 right-1 text-[10px] font-semibold leading-none tabular-nums text-[#16A34A] dark:text-[#22C55E]"
                      >
                        {collectionCount}
                      </span>
                    )}
                  </button>
                </div>

                {/* Subtle Watching status toggle + Remove control */}
                <button
                  type="button"
                  data-testid="tv-watching-btn"
                  onClick={() => void handleSetWatching()}
                  aria-pressed={isWatching}
                  className={cn(
                    "inline-flex items-center gap-1.5 h-9 px-3 rounded-full text-xs font-medium transition-colors cursor-pointer",
                    isWatching
                      ? "text-[#16A34A] dark:text-[#22C55E] bg-foreground/8"
                      : "text-foreground/70 hover:text-foreground hover:bg-foreground/8"
                  )}
                >
                  <Clock className="w-3.5 h-3.5" />
                  <span>{isWatching ? "Watching" : "Mark Watching"}</span>
                </button>

                {savedEntry && (
                  <button
                    type="button"
                    data-testid="tv-remove-btn"
                    onClick={() => void handleRemove()}
                    aria-label="Remove from Library"
                    title="Remove from Library"
                    className="w-9 h-9 bg-transparent border-0 text-muted-foreground hover:text-rose-400 grid place-items-center transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>

              {actionNotice && (
                <p role="status" className="text-xs font-medium text-[#16A34A] dark:text-[#22C55E] pt-0.5">
                  {actionNotice}
                </p>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Main Content Body */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-14 sm:space-y-16 mt-4 sm:mt-6">
        {/* 01 · Overview + Creators / Networks / Streaming Dossier */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          <div className="lg:col-span-7 space-y-3.5">
            <div className="space-y-1">
              <p className="text-[11px] uppercase tracking-[0.22em] text-muted-foreground tabular-nums">
                01 · Series Overview
              </p>
              <h2 className="font-heading text-xl sm:text-2xl font-bold text-foreground">
                The Story
              </h2>
            </div>
            <p className="text-sm sm:text-base text-foreground/85 leading-[1.8] max-w-[62ch]">
              {details.overview || "No overview available."}
            </p>
            {lastAir && lastAir !== firstAir && (
              <p className="text-xs text-muted-foreground tabular-nums pt-1">
                Original run: {firstAir} — {lastAir}
              </p>
            )}
          </div>

          <div className="lg:col-span-5 rounded-2xl bg-card p-6 space-y-5">
            {details.created_by && details.created_by.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
                  Created By
                </p>
                <div className="flex flex-wrap gap-x-2 gap-y-1">
                  {details.created_by.map((c, idx) => (
                    <span key={c.id} className="inline">
                      <Link
                        href={`/person/${c.id}`}
                        className="text-sm font-medium text-foreground hover:text-[#16A34A] dark:hover:text-[#22C55E] transition-colors"
                      >
                        {c.name}
                      </Link>
                      {idx < details.created_by!.length - 1 && (
                        <span className="text-muted-foreground/70">,</span>
                      )}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {details.networks && details.networks.length > 0 && (
              <div className="space-y-2">
                <p className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
                  Networks
                </p>
                <div className="flex flex-wrap gap-2">
                  {details.networks.map((n, idx) => (
                    <span
                      key={n.id || idx}
                      className="rounded-full bg-elevated px-3 py-1 text-xs font-medium text-foreground"
                    >
                      {n.name}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {streamingProviders.length > 0 && (
              <div className="space-y-2">
                <p className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
                  Where to Stream
                </p>
                <div className="flex flex-wrap gap-2">
                  {streamingProviders.slice(0, 5).map((p: any) => (
                    <span
                      key={p.provider_id}
                      className="rounded-full bg-elevated px-3 py-1 text-xs font-medium text-foreground"
                    >
                      {p.provider_name}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>

        {/* 02 · Interactive Seasons & Episodes */}
        {visibleSeasons.length > 0 && (
          <section aria-label="Seasons and Episodes" className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="space-y-1">
                <p className="text-[11px] uppercase tracking-[0.22em] text-muted-foreground tabular-nums">
                  02 · Episode Guide
                </p>
                <h2 className="font-heading text-xl sm:text-2xl font-bold text-foreground">
                  Seasons &amp; Episodes
                </h2>
              </div>
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
                {visibleSeasons.map((s) => (
                  <button
                    key={s.season_number}
                    type="button"
                    data-testid={`tv-season-tab-${s.season_number}`}
                    aria-pressed={selectedSeasonNum === s.season_number}
                    onClick={() => setSelectedSeasonNum(s.season_number)}
                    className={cn(
                      "shrink-0 rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                      selectedSeasonNum === s.season_number
                        ? "bg-foreground text-background"
                        : "bg-card text-muted-foreground hover:text-foreground hover:bg-elevated"
                    )}
                  >
                    {s.name} ({s.episode_count})
                  </button>
                ))}
              </div>
            </div>

            {seasonLoading ? (
              <div className="space-y-3">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="h-24 rounded-2xl bg-card animate-pulse" />
                ))}
              </div>
            ) : seasonError ? (
              <div className="rounded-2xl bg-card p-5 text-xs text-muted-foreground">
                {seasonError}
              </div>
            ) : seasonDetail?.episodes?.length ? (
              <div className="space-y-3">
                {seasonDetail.episodes.map((ep) => {
                  const still = imgUrl(ep.still_path, "w300");
                  const epAir = formatDate(ep.air_date);
                  return (
                    <article
                      key={ep.id}
                      data-testid="tv-episode-row"
                      className="flex flex-col sm:flex-row gap-4 sm:gap-5 rounded-2xl bg-card hover:bg-elevated/80 transition-colors p-4 sm:p-5"
                    >
                      <div className="w-full sm:w-48 aspect-video rounded-xl overflow-hidden bg-elevated shrink-0 grid place-items-center">
                        {still ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={still}
                            alt={ep.name}
                            loading="lazy"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <Tv className="w-5 h-5 text-muted-foreground/50" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1 space-y-2">
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <h3 className="text-sm sm:text-[15px] font-semibold text-foreground leading-snug">
                            <span className="text-xs font-medium text-muted-foreground tabular-nums mr-2.5">
                              S{ep.season_number}E{String(ep.episode_number).padStart(2, "0")}
                            </span>
                            {ep.name}
                          </h3>
                          {typeof ep.vote_average === "number" && ep.vote_average > 0 && (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-foreground tabular-nums">
                              <Star className="w-3 h-3 fill-foreground text-foreground" />
                              {ep.vote_average.toFixed(1)}
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground tabular-nums">
                          {epAir && <span>{epAir}</span>}
                          {typeof ep.runtime === "number" && ep.runtime > 0 && (
                            <span>{ep.runtime} min</span>
                          )}
                        </div>
                        {ep.overview && (
                          <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed line-clamp-3">
                            {ep.overview}
                          </p>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">No episode data available for this season.</p>
            )}
          </section>
        )}

        {/* 03 · Main Cast */}
        {details.cast && details.cast.length > 0 && (
          <section aria-label="Main Cast" className="space-y-5">
            <div className="space-y-1">
              <p className="text-[11px] uppercase tracking-[0.22em] text-muted-foreground tabular-nums">
                03 · Ensemble
              </p>
              <h2 className="font-heading text-xl sm:text-2xl font-bold text-foreground">
                Main Cast
              </h2>
            </div>
            <div className="flex gap-5 overflow-x-auto pb-2 no-scrollbar">
              {details.cast.slice(0, 14).map((person) => {
                const avatar = imgUrl(person.profile_path, "w185");
                return (
                  <Link
                    key={`${person.id}-${person.character || ""}`}
                    href={`/person/${person.id}`}
                    className="group w-28 sm:w-[126px] shrink-0 space-y-2.5 text-center transition-transform duration-200 hover:-translate-y-0.5"
                  >
                    <div className="w-28 h-28 sm:w-[126px] sm:h-[126px] mx-auto rounded-full overflow-hidden bg-elevated shadow-[0_14px_30px_-14px_rgba(0,0,0,0.75)] grid place-items-center">
                      {avatar ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={avatar}
                          alt={person.name}
                          loading="lazy"
                          className="w-full h-full object-cover object-top group-hover:scale-[1.05] transition-transform duration-300"
                        />
                      ) : (
                        <span className="text-xs font-semibold text-muted-foreground">
                          {person.name.slice(0, 2).toUpperCase()}
                        </span>
                      )}
                    </div>
                    <div className="min-w-0 space-y-0.5">
                      <p className="text-xs sm:text-[13px] font-semibold text-foreground truncate">
                        {person.name}
                      </p>
                      {person.character && (
                        <p className="text-[11px] text-muted-foreground truncate">
                          {person.character}
                        </p>
                      )}
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>
        )}

        {/* 04 · Recommended TV Series */}
        {details.recommendations && details.recommendations.length > 0 && (
          <section aria-label="Recommended TV Series" className="space-y-5">
            <div className="space-y-1">
              <p className="text-[11px] uppercase tracking-[0.22em] text-muted-foreground tabular-nums">
                04 · Recommended
              </p>
              <h2 className="font-heading text-xl sm:text-2xl font-bold text-foreground">
                Similar TV Series
              </h2>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-4">
              {details.recommendations.slice(0, 6).map((rec) => {
                const recPoster = imgUrl(rec.poster_path, "w300");
                return (
                  <Link
                    key={`tv:${rec.tmdb_id}`}
                    href={`/tv/${rec.tmdb_id}`}
                    className="group space-y-2"
                  >
                    <div className="aspect-[2/3] rounded-xl overflow-hidden bg-elevated grid place-items-center shadow-[0_10px_28px_-10px_rgba(0,0,0,0.5)]">
                      {recPoster ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={recPoster}
                          alt={rec.title}
                          loading="lazy"
                          className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                        />
                      ) : (
                        <Tv className="w-5 h-5 text-muted-foreground" />
                      )}
                    </div>
                    <div>
                      <p className="text-[13px] font-medium text-foreground truncate group-hover:opacity-80 transition-opacity">
                        {rec.title}
                      </p>
                      <p className="text-[11px] text-muted-foreground tabular-nums">
                        {formatYear(rec.first_air_date || rec.release_date) || "Series"} · TV
                      </p>
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>
        )}
      </div>

      {/* Add to Collection Dialog (reuses existing Cineaste Collections with composite media_type: 'tv') */}
      <AddToCollectionDialog
        isOpen={isCollectionDialogOpen}
        movie={tvItemForCollection}
        collections={library.collections}
        onClose={() => setIsCollectionDialogOpen(false)}
        onCreateCollection={(title, color, desc, initial) =>
          library.createCollection(title, color, desc, initial)
        }
        onToggleInCollection={handleToggleInCollection}
      />

      {/* Trailer Modal */}
      {trailerKey && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setTrailerKey(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-sm p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-4xl aspect-video rounded-2xl overflow-hidden bg-black shadow-2xl"
          >
            <button
              type="button"
              onClick={() => setTrailerKey(null)}
              aria-label="Close trailer"
              className="absolute top-3 right-3 z-10 w-9 h-9 rounded-full bg-black/70 text-white grid place-items-center hover:bg-black cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
            <iframe
              src={`https://www.youtube.com/embed/${encodeURIComponent(trailerKey)}?autoplay=1`}
              title={`${details.title} Trailer`}
              allow="autoplay; encrypted-media; picture-in-picture"
              allowFullScreen
              className="w-full h-full"
            />
          </div>
        </div>
      )}
    </div>
  );
}
