"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  Bookmark,
  Calendar,
  Check,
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

  const savedEntry = React.useMemo(() => {
    if (!Number.isInteger(tvId) || tvId <= 0) return null;
    return (
      library.movies.find((m) =>
        isSameMedia(m, { tmdb_id: tvId, media_type: "tv" })
      ) || null
    );
  }, [library.movies, tvId]);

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
  const visibleSeasons = (details.seasons || []).filter((s) => s.episode_count > 0);
  const providersRegion =
    details.watch_providers?.IN ||
    details.watch_providers?.US ||
    Object.values(details.watch_providers || {})[0] ||
    null;
  const streamingProviders: any[] = providersRegion?.flatrate || [];

  return (
    <div className="min-h-screen bg-background pb-20">
      {/* Full-bleed TV Backdrop Hero */}
      <section className="relative w-full min-h-[420px] sm:min-h-[500px] overflow-hidden flex items-end">
        {backdropUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={backdropUrl}
            alt={details.title}
            className="absolute inset-0 w-full h-full object-cover object-center opacity-55"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-background via-background/70 to-background/30" />

        <div className="relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 pt-24 pb-10">
          <button
            type="button"
            onClick={() => router.back()}
            className="mb-6 inline-flex items-center gap-1.5 rounded-full bg-black/50 backdrop-blur-md px-3.5 py-1.5 text-xs font-medium text-white hover:bg-black/70 transition cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back</span>
          </button>

          <div className="flex flex-col md:flex-row gap-7 items-start md:items-end">
            <div className="w-36 sm:w-44 md:w-52 shrink-0 aspect-[2/3] rounded-2xl overflow-hidden bg-elevated shadow-2xl grid place-items-center">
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

            <div className="flex-1 min-w-0 space-y-3">
              <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1 rounded-full bg-foreground text-background px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider">
                  <Tv className="w-3 h-3" />
                  TV Series
                </span>
                {details.certification && (
                  <span className="rounded-full bg-foreground/10 px-2.5 py-0.5 text-[11px] font-medium text-foreground">
                    {details.certification}
                  </span>
                )}
                {details.show_status && (
                  <span className="rounded-full bg-foreground/10 px-2.5 py-0.5 text-[11px] text-foreground/90">
                    {details.show_status}
                  </span>
                )}
                {typeof details.vote_average === "number" && details.vote_average > 0 && (
                  <span className="inline-flex items-center gap-1 text-foreground font-semibold tabular-nums">
                    <Star className="w-3.5 h-3.5 fill-current" />
                    {details.vote_average.toFixed(1)}
                  </span>
                )}
              </div>

              <h1 className="font-heading text-3xl sm:text-4xl md:text-5xl font-bold tracking-tight text-foreground leading-[1.08]">
                {details.title}
              </h1>

              {details.tagline && (
                <p className="text-sm italic text-muted-foreground">{details.tagline}</p>
              )}

              {/* TV-specific facts strip */}
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted-foreground tabular-nums">
                {firstAir && (
                  <span className="inline-flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5" />
                    First aired {firstAir}
                  </span>
                )}
                {lastAir && lastAir !== firstAir && (
                  <span>Last aired {lastAir}</span>
                )}
                {typeof details.number_of_seasons === "number" && details.number_of_seasons > 0 && (
                  <span className="inline-flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5" />
                    {details.number_of_seasons} Season{details.number_of_seasons === 1 ? "" : "s"}
                  </span>
                )}
                {typeof details.number_of_episodes === "number" && details.number_of_episodes > 0 && (
                  <span>
                    {details.number_of_episodes} Episode{details.number_of_episodes === 1 ? "" : "s"}
                  </span>
                )}
              </div>

              {details.genres && details.genres.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {details.genres.map((g) => (
                    <span
                      key={g.id}
                      className="rounded-full bg-card/85 backdrop-blur-sm px-3 py-1 text-[11px] font-medium text-foreground/90"
                    >
                      {g.name}
                    </span>
                  ))}
                </div>
              )}

              {/* Save / Watch Status Actions */}
              <div className="flex flex-wrap items-center gap-2.5 pt-3">
                <button
                  type="button"
                  data-testid="tv-watchlist-btn"
                  onClick={() => void handleToggleWatchlist()}
                  className={cn(
                    "inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-semibold transition cursor-pointer",
                    savedEntry?.status === "want"
                      ? "bg-primary text-primary-foreground"
                      : "bg-card text-foreground hover:bg-elevated"
                  )}
                >
                  <Bookmark
                    className="w-3.5 h-3.5"
                    fill={savedEntry?.status === "want" ? "currentColor" : "none"}
                  />
                  <span>
                    {savedEntry?.status === "want" ? "In Watchlist" : "Add to Watchlist"}
                  </span>
                </button>

                <button
                  type="button"
                  data-testid="tv-watching-btn"
                  onClick={() => void handleSetWatching()}
                  className={cn(
                    "inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-xs font-medium transition cursor-pointer",
                    savedEntry?.status === "watching"
                      ? "bg-primary text-primary-foreground"
                      : "bg-card text-foreground hover:bg-elevated"
                  )}
                >
                  <Clock className="w-3.5 h-3.5" />
                  <span>
                    {savedEntry?.status === "watching" ? "Watching" : "Currently Watching"}
                  </span>
                </button>

                <button
                  type="button"
                  data-testid="tv-watched-btn"
                  onClick={() => void handleMarkWatched()}
                  className={cn(
                    "inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-xs font-medium transition cursor-pointer",
                    savedEntry?.status === "watched"
                      ? "bg-primary text-primary-foreground"
                      : "bg-card text-foreground hover:bg-elevated"
                  )}
                >
                  {savedEntry?.status === "watched" ? (
                    <Check className="w-3.5 h-3.5" />
                  ) : (
                    <Eye className="w-3.5 h-3.5" />
                  )}
                  <span>{savedEntry?.status === "watched" ? "Watched" : "Mark Watched"}</span>
                </button>

                <button
                  type="button"
                  data-testid="tv-favorite-btn"
                  onClick={() => void handleToggleFavorite()}
                  aria-label="Toggle Favorite"
                  className={cn(
                    "inline-flex items-center justify-center w-10 h-10 rounded-full transition cursor-pointer",
                    savedEntry?.is_favorite
                      ? "bg-rose-500 text-white"
                      : "bg-card text-foreground hover:bg-elevated"
                  )}
                >
                  <Heart
                    className="w-4 h-4"
                    fill={savedEntry?.is_favorite ? "currentColor" : "none"}
                  />
                </button>

                {trailer && (
                  <button
                    type="button"
                    onClick={() => setTrailerKey(trailer.key)}
                    className="inline-flex items-center gap-2 rounded-full bg-card px-4 py-2.5 text-xs font-medium text-foreground hover:bg-elevated transition cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>Trailer</span>
                  </button>
                )}

                {savedEntry && (
                  <button
                    type="button"
                    data-testid="tv-remove-btn"
                    onClick={() => void handleRemove()}
                    aria-label="Remove from Library"
                    className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-card text-muted-foreground hover:text-foreground hover:bg-elevated transition cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>

              {actionNotice && (
                <p role="status" className="text-xs font-medium text-foreground/90 pt-1">
                  {actionNotice}
                </p>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Main Content Body */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 space-y-12 mt-6">
        {/* Overview + Creators / Networks */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-8 space-y-3">
            <h2 className="font-heading text-lg font-semibold text-foreground">Overview</h2>
            <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
              {details.overview || "No overview available."}
            </p>
          </div>

          <div className="lg:col-span-4 rounded-2xl bg-card p-5 space-y-4">
            {details.created_by && details.created_by.length > 0 && (
              <div>
                <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
                  Created By
                </p>
                <div className="mt-1.5 flex flex-wrap gap-2">
                  {details.created_by.map((c) => (
                    <Link
                      key={c.id}
                      href={`/person/${c.id}`}
                      className="text-xs font-medium text-foreground hover:underline"
                    >
                      {c.name}
                    </Link>
                  ))}
                </div>
              </div>
            )}

            {details.networks && details.networks.length > 0 && (
              <div>
                <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
                  Networks
                </p>
                <div className="mt-1.5 flex flex-wrap gap-2">
                  {details.networks.map((n, idx) => (
                    <span
                      key={n.id || idx}
                      className="rounded-full bg-elevated px-3 py-1 text-xs text-foreground"
                    >
                      {n.name}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {streamingProviders.length > 0 && (
              <div>
                <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
                  Where to Stream
                </p>
                <div className="mt-1.5 flex flex-wrap gap-2">
                  {streamingProviders.slice(0, 5).map((p: any) => (
                    <span
                      key={p.provider_id}
                      className="rounded-full bg-elevated px-3 py-1 text-xs text-foreground"
                    >
                      {p.provider_name}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Interactive Seasons & Episodes */}
        {visibleSeasons.length > 0 && (
          <section aria-label="Seasons and Episodes" className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h2 className="font-heading text-xl font-semibold text-foreground">
                Seasons &amp; Episodes
              </h2>
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
                {visibleSeasons.map((s) => (
                  <button
                    key={s.season_number}
                    type="button"
                    data-testid={`tv-season-tab-${s.season_number}`}
                    aria-pressed={selectedSeasonNum === s.season_number}
                    onClick={() => setSelectedSeasonNum(s.season_number)}
                    className={cn(
                      "shrink-0 rounded-full px-3.5 py-1.5 text-xs font-medium transition cursor-pointer",
                      selectedSeasonNum === s.season_number
                        ? "bg-primary text-primary-foreground"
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
                      className="flex flex-col sm:flex-row gap-4 rounded-2xl bg-card p-4"
                    >
                      <div className="w-full sm:w-44 aspect-video rounded-xl overflow-hidden bg-elevated shrink-0 grid place-items-center">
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
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h3 className="text-sm font-semibold text-foreground">
                            <span className="font-mono text-xs text-muted-foreground mr-2">
                              S{ep.season_number}E{String(ep.episode_number).padStart(2, "0")}
                            </span>
                            {ep.name}
                          </h3>
                          {typeof ep.vote_average === "number" && ep.vote_average > 0 && (
                            <span className="inline-flex items-center gap-1 text-xs font-medium text-foreground tabular-nums">
                              <Star className="w-3 h-3 fill-current" />
                              {ep.vote_average.toFixed(1)}
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-3 text-[11px] text-muted-foreground tabular-nums">
                          {epAir && <span>{epAir}</span>}
                          {typeof ep.runtime === "number" && ep.runtime > 0 && (
                            <span>{ep.runtime} min</span>
                          )}
                        </div>
                        {ep.overview && (
                          <p className="text-xs text-muted-foreground leading-relaxed line-clamp-3">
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

        {/* Main Cast */}
        {details.cast && details.cast.length > 0 && (
          <section aria-label="Main Cast" className="space-y-4">
            <h2 className="font-heading text-xl font-semibold text-foreground">Main Cast</h2>
            <div className="flex gap-4 overflow-x-auto pb-2 no-scrollbar">
              {details.cast.slice(0, 14).map((person) => {
                const avatar = imgUrl(person.profile_path, "w185");
                return (
                  <Link
                    key={`${person.id}-${person.character || ""}`}
                    href={`/person/${person.id}`}
                    className="group w-28 sm:w-32 shrink-0 space-y-2"
                  >
                    <div className="aspect-[2/3] rounded-xl overflow-hidden bg-elevated grid place-items-center">
                      {avatar ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={avatar}
                          alt={person.name}
                          loading="lazy"
                          className="w-full h-full object-cover object-top group-hover:scale-[1.03] transition-transform duration-300"
                        />
                      ) : (
                        <span className="text-xs font-semibold text-muted-foreground">
                          {person.name.slice(0, 2).toUpperCase()}
                        </span>
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-foreground truncate">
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

        {/* Recommended TV Series */}
        {details.recommendations && details.recommendations.length > 0 && (
          <section aria-label="Recommended TV Series" className="space-y-4">
            <h2 className="font-heading text-xl font-semibold text-foreground">
              Similar TV Series
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-4">
              {details.recommendations.slice(0, 6).map((rec) => {
                const recPoster = imgUrl(rec.poster_path, "w300");
                return (
                  <Link
                    key={`tv:${rec.tmdb_id}`}
                    href={`/tv/${rec.tmdb_id}`}
                    className="group space-y-2"
                  >
                    <div className="aspect-[2/3] rounded-xl overflow-hidden bg-elevated grid place-items-center">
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
                      <p className="text-xs font-medium text-foreground truncate">{rec.title}</p>
                      <p className="text-[11px] text-muted-foreground">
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

      {/* Trailer Modal */}
      {trailerKey && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setTrailerKey(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-4xl aspect-video rounded-2xl overflow-hidden bg-black"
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
