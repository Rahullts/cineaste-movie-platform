"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, ArrowLeft, RotateCcw, Tv } from "lucide-react";
import { AddToCollectionDialog } from "@/components/library/add-to-collection-dialog";
import { MovieEditorialHero } from "@/components/movie/movie-editorial-hero";
import { MovieDossierDetails } from "@/components/movie/movie-dossier-details";
import { TrailerModal } from "@/components/movie/trailer-modal";
import { useLibrary } from "@/lib/library-store";
import {
  tmdbFetchTvDetails,
  tmdbFetchTvSeason,
  type TvSeriesDetailsPayload,
} from "@/lib/tmdb-service";
import { isSameMedia, isTvSeries } from "@/lib/media-identity";
import { cn } from "@/lib/utils";
import type { Movie, TvSeasonDetail } from "@/types";

const LANGUAGE_MAP: Record<string, string> = {
  en: "English",
  hi: "Hindi",
  ta: "Tamil",
  ml: "Malayalam",
  te: "Telugu",
  kn: "Kannada",
  fr: "French",
  ja: "Japanese",
  ko: "Korean",
  es: "Spanish",
  de: "German",
  it: "Italian",
  zh: "Chinese",
  pt: "Portuguese",
  bn: "Bengali",
  mr: "Marathi",
  tr: "Turkish",
};

function formatLanguageName(code?: string): string {
  if (!code) return "--";
  const lower = code.toLowerCase();
  return LANGUAGE_MAP[lower] || code.toUpperCase();
}

function imgUrl(path?: string | null, size: "w300" | "w500" = "w300"): string | null {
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
  const [reloadNonce, setReloadNonce] = React.useState(0);

  const [selectedSeasonNum, setSelectedSeasonNum] = React.useState<number>(1);
  const [seasonDetail, setSeasonDetail] = React.useState<TvSeasonDetail | null>(null);
  const [seasonLoading, setSeasonLoading] = React.useState(false);
  const [seasonError, setSeasonError] = React.useState<string | null>(null);

  const [isTrailerOpen, setIsTrailerOpen] = React.useState(false);
  const [isCollectionDialogOpen, setIsCollectionDialogOpen] = React.useState(false);
  const [isLightboxOpen, setIsLightboxOpen] = React.useState(false);
  const [lightboxTriggerNonce, setLightboxTriggerNonce] = React.useState(0);
  const [shareFeedback, setShareFeedback] = React.useState<string | null>(null);
  const [pendingAction, setPendingAction] = React.useState<
    "watchlist" | "watched" | "favorite" | null
  >(null);

  const [actionWhisper, setActionWhisper] = React.useState("");
  const [toast, setToast] = React.useState<{ title: string; detail?: string; id: number } | null>(
    null
  );
  const whisperTimerRef = React.useRef<number | null>(null);
  const toastTimerRef = React.useRef<number | null>(null);

  const showWhisper = React.useCallback((msg: string) => {
    if (whisperTimerRef.current !== null) window.clearTimeout(whisperTimerRef.current);
    setActionWhisper(msg);
    whisperTimerRef.current = window.setTimeout(() => setActionWhisper(""), 2400);
  }, []);

  const showToast = React.useCallback((title: string, detail?: string) => {
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    setToast({ title, detail, id: Date.now() });
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2800);
  }, []);

  React.useEffect(() => {
    return () => {
      if (whisperTimerRef.current !== null) window.clearTimeout(whisperTimerRef.current);
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const savedEntry = React.useMemo(() => {
    if (!Number.isInteger(tvId) || tvId <= 0) return null;
    return (
      library.movies.find((m) =>
        isSameMedia(m, { tmdb_id: tvId, media_type: "tv" })
      ) || null
    );
  }, [library.movies, tvId]);

  const { libraryMap, watchlistMap } = React.useMemo(() => {
    const lib: Record<number, Movie> = {};
    const wl: Record<number, Movie> = {};
    for (const m of library.movies) {
      if (!isTvSeries(m)) continue;
      const mId = m.tmdb_id || m.id;
      if (!mId) continue;
      lib[mId] = m;
      if (m.status === "want" || m.status === "watching") wl[mId] = m;
    }
    return { libraryMap: lib, watchlistMap: wl };
  }, [library.movies]);

  const collectionCount = React.useMemo(() => {
    if (!Number.isInteger(tvId) || tvId <= 0) return 0;
    let count = 0;
    for (const col of library.collections) {
      if (
        Array.isArray(col.movies) &&
        col.movies.some((m) => isSameMedia(m, { tmdb_id: tvId, media_type: "tv" }))
      ) {
        count++;
      }
    }
    return count;
  }, [library.collections, tvId]);

  const [personalRating, setPersonalRating] = React.useState<number>(0);

  React.useEffect(() => {
    setPersonalRating(typeof savedEntry?.rating === "number" ? savedEntry.rating : 0);
  }, [tvId, savedEntry?.rating]);

  React.useEffect(() => {
    let cancelled = false;
    if (!Number.isInteger(tvId) || tvId <= 0) {
      setError("Invalid TV Series identifier.");
      setLoading(false);
      return;
    }

    setDetails(null);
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
  }, [tvId, reloadNonce]);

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
      imdb_id: details.imdb_id,
      imdb_rating: details.imdb_rating,
      letterboxd_rating: details.letterboxd_rating,
      letterboxd_scale: details.letterboxd_scale,
      source_imdb: details.source_imdb,
      rating_updated_at: details.rating_updated_at,
      original_language: details.original_language,
      origin_country: details.origin_country,
    };
  }, [details]);

  const isInWatchlist = Boolean(
    savedEntry && (savedEntry.status === "want" || savedEntry.status === "watching")
  );
  const isWatched = savedEntry?.status === "watched";
  const isFavorite = Boolean(savedEntry?.is_favorite);

  const handleToggleWatchlist = async () => {
    const item = toLibraryItem();
    if (!item || pendingAction === "watchlist") return;
    setPendingAction("watchlist");
    try {
      if (isInWatchlist) {
        const res = await library.removeFromWatchlist(item.tmdb_id, "tv");
        if (res.ok) {
          showWhisper("Removed from Watchlist");
          showToast("Removed from Watchlist", item.title);
        }
      } else {
        const res = await library.addToWatchlist(item);
        if (res.ok) {
          showWhisper("Saved to Watchlist");
          showToast("Saved to Watchlist", item.title);
        }
      }
    } finally {
      setPendingAction((cur) => (cur === "watchlist" ? null : cur));
    }
  };

  const handleToggleWatched = async () => {
    const item = toLibraryItem();
    if (!item || pendingAction === "watched") return;
    setPendingAction("watched");
    try {
      if (isWatched) {
        const res = await library.updateStatus(item.tmdb_id, "want", undefined, "tv");
        if (res.ok) {
          showWhisper("Removed Watched status");
          showToast("Moved back to Watchlist", item.title);
        }
      } else {
        const dateStr = new Date().toISOString().slice(0, 10);
        const res = savedEntry
          ? await library.updateStatus(item.tmdb_id, "watched", dateStr, "tv")
          : await library.markWatched({ ...item, watched_date: dateStr }, personalRating > 0 ? personalRating : undefined);
        if (res.ok) {
          showWhisper(`Logged as Watched · ${dateStr}`);
          showToast("Logged as Watched", item.title);
        }
      }
    } finally {
      setPendingAction((cur) => (cur === "watched" ? null : cur));
    }
  };

  const handleToggleFavorite = async () => {
    const item = toLibraryItem();
    if (!item || pendingAction === "favorite") return;
    setPendingAction("favorite");
    try {
      const nextFav = !isFavorite;
      const res = await library.toggleFavorite(item);
      if (res.ok) {
        showWhisper(nextFav ? "Added to Favorites" : "Removed from Favorites");
        showToast(nextFav ? "Added to Favorites" : "Removed from Favorites", item.title);
      }
    } finally {
      setPendingAction((cur) => (cur === "favorite" ? null : cur));
    }
  };

  const handleRatingCommit = async (score: number) => {
    const item = toLibraryItem();
    if (!item) return;
    setPersonalRating(score);
    if (!savedEntry) {
      await library.markWatched(
        { ...item, watched_date: new Date().toISOString().slice(0, 10) },
        score
      );
      return;
    }
    await library.updateRating(item.tmdb_id, score, undefined, undefined);
  };

  const handleClearRating = async () => {
    if (!details) return;
    setPersonalRating(0);
    if (!savedEntry) return;
    await library.updateRating(details.tmdb_id, 0, undefined, undefined);
  };

  const handleShare = async () => {
    if (typeof window === "undefined") return;
    const url = window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({ title: details?.title || "Cineaste", url });
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(url);
        setShareFeedback("Copied");
        showWhisper("Link copied to clipboard");
        showToast("Link copied", url);
        setTimeout(() => setShareFeedback(null), 2000);
      }
    } catch {
      // Ignore canceled share sheet
    }
  };

  const handleBack = () => {
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
    } else {
      router.push("/discover");
    }
  };

  const handleToggleInCollection = (collectionId: string, targetItem: Movie) => {
    const resolvedId = library.resolveCollectionId(collectionId);
    const col = library.collections.find(
      (c) => c.id === collectionId || c.id === resolvedId
    );
    if (!col) return;
    const exists = Array.isArray(col.movies)
      ? col.movies.some((m) =>
          isSameMedia(m, { tmdb_id: targetItem.tmdb_id || targetItem.id, media_type: "tv" })
        )
      : Boolean(col.movie_ids?.includes(targetItem.tmdb_id || targetItem.id));
    if (exists) {
      void library.removeMovieFromCollection(col.id, targetItem.tmdb_id || targetItem.id);
      showToast(`Removed from "${col.title}"`, targetItem.title);
    } else {
      void library.addMovieToCollection(col.id, targetItem);
      showToast(`Added to "${col.title}"`, targetItem.title);
    }
  };

  // Merge catalog data with live library entry (identical shape to MovieDetailClient)
  const mergedShow = React.useMemo(() => {
    if (!details) return null;
    const primaryTrailer =
      details.trailer_key ||
      details.videos?.find((v) => v.type === "Trailer")?.key ||
      details.videos?.[0]?.key ||
      null;
    const normalizedProviders =
      details.providers ||
      Object.fromEntries(
        Object.entries<any>(details.watch_providers || {}).map(([cc, info]) => [
          cc,
          {
            flatrate: Array.isArray(info?.flatrate) ? info.flatrate : [],
            rent: Array.isArray(info?.rent) ? info.rent : [],
            buy: Array.isArray(info?.buy) ? info.buy : [],
          },
        ])
      );
    return {
      ...details,
      media_type: "tv",
      release_date: details.first_air_date || details.release_date,
      trailer_key: primaryTrailer,
      providers: normalizedProviders,
      similar: details.similar || details.recommendations || [],
      recommendations: details.recommendations || details.similar || [],
      rating: savedEntry?.rating ?? details.rating,
      is_favorite: savedEntry?.is_favorite ?? false,
    };
  }, [details, savedEntry]);

  if (loading && !mergedShow) {
    return (
      <div className="max-w-[1380px] mx-auto px-5 sm:px-10 py-24 space-y-8">
        <div className="h-9 w-24 rounded-full bg-card animate-pulse" />
        <div className="space-y-4 max-w-2xl">
          <div className="h-14 w-3/4 rounded-2xl bg-card animate-pulse" />
          <div className="h-5 w-1/2 rounded-lg bg-card animate-pulse" />
          <div className="h-24 w-full rounded-2xl bg-card animate-pulse" />
        </div>
      </div>
    );
  }

  if (error || !details || !mergedShow) {
    return (
      <div className="max-w-xl mx-auto px-4 py-24 text-center space-y-5">
        <div className="w-12 h-12 rounded-2xl bg-card grid place-items-center mx-auto text-muted-foreground">
          <AlertCircle className="w-5 h-5" />
        </div>
        <div className="space-y-2">
          <h1 className="font-heading text-xl font-bold text-foreground">
            {requiresDirectTmdb
              ? "Direct TMDB Credentials Required"
              : "TV Series Unavailable"}
          </h1>
          <p className="text-sm text-muted-foreground leading-relaxed">
            {error || "This TV series could not be loaded right now."}
          </p>
        </div>
        <div className="flex items-center justify-center gap-3">
          {!requiresDirectTmdb && (
            <button
              type="button"
              onClick={() => setReloadNonce((n) => n + 1)}
              className="h-9 px-4 rounded-full bg-foreground text-background text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Retry
            </button>
          )}
          <Link
            href="/discover"
            className="h-9 px-4 rounded-full bg-card text-xs font-medium text-foreground inline-flex items-center gap-1.5"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Return to Discover
          </Link>
        </div>
      </div>
    );
  }

  const genreList: string[] = (details.genres || [])
    .map((g: any) => (typeof g === "string" ? g : g?.name))
    .filter(Boolean);
  const creatorObj = details.created_by?.[0] || null;
  const statusLabel = details.show_status || details.release_status || "Released";
  const languageLabel = formatLanguageName(details.original_language);
  const tvItemForCollection = toLibraryItem();

  // Order regular seasons chronologically first, placing Specials at the end.
  const visibleSeasons = (details.seasons || [])
    .filter((s) => s.episode_count > 0)
    .sort((a, b) => {
      const aSpec = a.season_number === 0 ? 1 : 0;
      const bSpec = b.season_number === 0 ? 1 : 0;
      if (aSpec !== bSpec) return aSpec - bSpec;
      return a.season_number - b.season_number;
    });

  // Only extra section on TV Series compared to Movie Details: Episode List (zero TMDB vote_average)
  const episodeGuide =
    visibleSeasons.length > 0 ? (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <div className="text-[11px] tracking-[0.14em] uppercase text-muted-foreground mb-3 flex items-center gap-3 tabular-nums">
              <span className="text-brand font-semibold">03</span>
              <span>EPISODE LIST</span>
            </div>
            <h2 className="font-heading text-3xl sm:text-4xl font-bold text-foreground tracking-tight">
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
                    <h3 className="text-sm sm:text-[15px] font-semibold text-foreground leading-snug">
                      <span className="text-xs font-semibold text-brand tabular-nums mr-2.5">
                        S{ep.season_number}E{String(ep.episode_number).padStart(2, "0")}
                      </span>
                      {ep.name}
                    </h3>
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
          <p className="text-xs text-muted-foreground">
            No episode data available for this season.
          </p>
        )}
      </div>
    ) : null;

  return (
    <div className="pb-0">
      <MovieEditorialHero
        movie={mergedShow}
        isTv={true}
        isInWatchlist={isInWatchlist}
        isWatched={isWatched}
        isFavorite={isFavorite}
        collectionCount={collectionCount}
        pendingAction={pendingAction}
        actionWhisper={actionWhisper}
        personalRating={personalRating}
        directorName={creatorObj?.name || null}
        directorPersonId={creatorObj?.id ? Number(creatorObj.id) : null}
        genreList={genreList}
        statusLabel={statusLabel}
        languageLabel={languageLabel}
        isLightboxOpen={isLightboxOpen}
        onBack={handleBack}
        onShare={handleShare}
        shareFeedback={shareFeedback}
        onToggleWatchlist={() => void handleToggleWatchlist()}
        onToggleWatched={() => void handleToggleWatched()}
        onToggleFavorite={() => void handleToggleFavorite()}
        onOpenCollection={() => setIsCollectionDialogOpen(true)}
        onOpenTrailer={() => {
          if (mergedShow.trailer_key) {
            setLightboxTriggerNonce((n) => n + 1);
          } else {
            setIsTrailerOpen(true);
          }
        }}
        onWhisper={showWhisper}
      />

      <div className="max-w-[1380px] mx-auto px-5 sm:px-10">
        <MovieDossierDetails
          movie={mergedShow}
          isTv={true}
          episodeGuide={episodeGuide}
          isLoadingDetails={loading && !details}
          statusLabel={statusLabel}
          languageLabel={languageLabel}
          watchlistMap={watchlistMap}
          libraryMap={libraryMap}
          personalRating={personalRating}
          onRatingCommit={(score) => void handleRatingCommit(score)}
          onClearRating={() => void handleClearRating()}
          onOpenMovie={(m) => {
            const targetId = m.tmdb_id || m.id;
            if (targetId) router.push(`/tv/${targetId}`);
          }}
          onToggleWatchlist={(m) => {
            const targetId = m.tmdb_id || m.id;
            if (!targetId) return;
            if (watchlistMap[targetId]) {
              void library.removeFromWatchlist(targetId, "tv");
              showToast("Removed from Watchlist", m.title);
            } else {
              void library.addToWatchlist({ ...m, media_type: "tv" });
              showToast("Saved to Watchlist", m.title);
            }
          }}
          onToggleFavorite={(m) => {
            const targetId = m.tmdb_id || m.id;
            const nextFav = !libraryMap[targetId]?.is_favorite;
            void library.toggleFavorite({ ...m, media_type: "tv" });
            showToast(nextFav ? "Added to Favorites" : "Removed from Favorites", m.title);
          }}
          onNotify={showToast}
          onLightboxChange={setIsLightboxOpen}
          externalOpenLightboxNonce={lightboxTriggerNonce}
        />
      </div>

      <TrailerModal
        isOpen={isTrailerOpen}
        onClose={() => setIsTrailerOpen(false)}
        trailerKey={mergedShow.trailer_key}
        movieTitle={details.title}
      />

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

      {toast && (
        <div
          key={toast.id}
          role="status"
          aria-live="polite"
          data-testid="tv-toast"
          className="fixed bottom-6 right-6 z-40 flex items-center gap-3 px-5 py-3.5 rounded-2xl bg-popover/95 dark:bg-[#171B17]/95 backdrop-blur-xl shadow-[0_20px_50px_rgba(0,0,0,0.65)] animate-fadeIn"
        >
          <span className="w-2 h-2 rounded-full bg-brand shrink-0" />
          <div>
            <div className="text-xs font-medium text-foreground">{toast.title}</div>
            {toast.detail && (
              <div className="text-[11px] text-muted-foreground mt-0.5">{toast.detail}</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
