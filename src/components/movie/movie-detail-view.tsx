"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, ArrowLeft, RotateCcw } from "lucide-react";
import { AddToCollectionDialog } from "@/components/library/add-to-collection-dialog";
import { MovieEditorialHero } from "@/components/movie/movie-editorial-hero";
import { MovieFilmJournal } from "@/components/movie/movie-film-journal";
import { MovieDossierDetails } from "@/components/movie/movie-dossier-details";
import { TrailerModal } from "@/components/movie/trailer-modal";
import { useLibrary } from "@/lib/library-store";
import { isSameMedia, isTvSeries } from "@/lib/media-identity";
import type { Movie, MovieStatus } from "@/types";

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
  pa: "Punjabi",
};

function formatMovieStatusLabel(movie: any): string {
  const raw = movie?.release_status || movie?.status;
  if (!raw || ["want", "watched", "watching", "dropped"].includes(String(raw))) {
    return "Released";
  }
  return String(raw);
}

function formatLanguageName(code: string | null | undefined): string {
  if (!code) return "--";
  const cleaned = code.trim().toLowerCase();
  if (!cleaned) return "--";
  return LANGUAGE_MAP[cleaned] || cleaned.toUpperCase();
}

export interface MovieDetailViewProps {
  movie: any;
  isLoading?: boolean;
  isLoadingDetails?: boolean;
  loadError?: string | null;
  onRetry?: () => void;
}

export function MovieDetailView({
  movie,
  isLoading = false,
  isLoadingDetails = false,
  loadError = null,
  onRetry,
}: MovieDetailViewProps) {
  const router = useRouter();
  const library = useLibrary();

  const [isTrailerOpen, setIsTrailerOpen] = React.useState(false);
  const [isCollectionDialogOpen, setIsCollectionDialogOpen] = React.useState(false);
  const [isOverviewExpanded, setIsOverviewExpanded] = React.useState(false);
  const [shareFeedback, setShareFeedback] = React.useState<string | null>(null);

  const tmdbId = Number(movie?.tmdb_id || movie?.id || 0);

  const userMovie = React.useMemo(() => {
    if (!tmdbId) return null;
    return (
      library.movies.find(
        (m) =>
          !isTvSeries(m) && (m.tmdb_id === tmdbId || m.id === tmdbId)
      ) || null
    );
  }, [library.movies, tmdbId]);

  const { libraryMap, watchlistMap } = React.useMemo(() => {
    const lib: Record<number, Movie> = {};
    const wl: Record<number, Movie> = {};
    for (const m of library.movies) {
      if (isTvSeries(m)) continue;
      const id = m.tmdb_id || m.id;
      if (!id) continue;
      lib[id] = m;
      if (m.status === "want" || m.status === "watching") wl[id] = m;
    }
    return { libraryMap: lib, watchlistMap: wl };
  }, [library.movies]);

  const collectionCount = React.useMemo(() => {
    if (!tmdbId) return 0;
    let count = 0;
    for (const col of library.collections) {
      const hasMovies = Array.isArray(col.movies) && col.movies.length > 0;
      const found = hasMovies
        ? col.movies!.some((m) => isSameMedia(m, { tmdb_id: tmdbId, media_type: "movie" }))
        : Boolean(col.movie_ids?.includes(tmdbId));
      if (found) count++;
    }
    return count;
  }, [library.collections, tmdbId]);

  const isInWatchlist = Boolean(
    userMovie && (userMovie.status === "want" || userMovie.status === "watching")
  );
  const isWatched = userMovie?.status === "watched";
  const isFavorite = Boolean(userMovie?.is_favorite);
  const currentStatus: MovieStatus = userMovie?.status || "want";

  const [personalRating, setPersonalRating] = React.useState<number>(0);
  const [personalReview, setPersonalReview] = React.useState<string>("");
  const [watchedDate, setWatchedDate] = React.useState<string>("");
  const [remindOn, setRemindOn] = React.useState<string>("");
  const [isSavingReview, setIsSavingReview] = React.useState(false);
  const [reviewSaveState, setReviewSaveState] = React.useState<
    "idle" | "saving" | "saved" | "error"
  >("idle");
  const [reviewError, setReviewError] = React.useState<string | null>(null);
  const [journalSyncError, setJournalSyncError] = React.useState<string | null>(null);
  const [pendingAction, setPendingAction] = React.useState<
    "watchlist" | "watched" | "favorite" | null
  >(null);

  const personalRatingRef = React.useRef<number>(personalRating);
  personalRatingRef.current = personalRating;
  const personalReviewRef = React.useRef<string>(personalReview);
  personalReviewRef.current = personalReview;
  const watchedDateRef = React.useRef<string>(watchedDate);
  watchedDateRef.current = watchedDate;

  React.useEffect(() => {
    setPersonalRating(typeof userMovie?.rating === "number" ? userMovie.rating : 0);
  }, [tmdbId, userMovie?.rating]);

  React.useEffect(() => {
    setPersonalReview(userMovie?.review || "");
  }, [tmdbId, userMovie?.review]);

  React.useEffect(() => {
    const rawDate = userMovie?.watched_date || userMovie?.watched_at || "";
    setWatchedDate(rawDate ? String(rawDate).slice(0, 10) : "");
  }, [tmdbId, userMovie?.watched_date, userMovie?.watched_at]);

  React.useEffect(() => {
    setRemindOn(userMovie?.remind_on ? String(userMovie.remind_on).slice(0, 10) : "");
  }, [tmdbId, userMovie?.remind_on]);

  const ensureMovieInLibrary = React.useCallback(
    async (defaultStatus: MovieStatus = "want") => {
      if (userMovie || !movie || !tmdbId) return true;
      if (defaultStatus === "watched") {
        const res = await library.markWatched(
          {
            ...movie,
            tmdb_id: tmdbId,
            id: tmdbId,
            watched_date: watchedDateRef.current || new Date().toISOString().slice(0, 10),
          },
          personalRatingRef.current > 0 ? personalRatingRef.current : undefined,
          personalReviewRef.current.trim() || undefined
        );
        if (!res.ok) {
          setJournalSyncError(res.error || "Unable to save film to your archive.");
          return false;
        }
        return true;
      }
      const res = await library.addToWatchlist({
        ...movie,
        tmdb_id: tmdbId,
        id: tmdbId,
        status: defaultStatus,
      });
      if (!res.ok) {
        setJournalSyncError(res.error || "Unable to save film to your archive.");
        return false;
      }
      if (defaultStatus !== "want") {
        const statusRes = await library.updateStatus(tmdbId, defaultStatus);
        if (!statusRes.ok) {
          setJournalSyncError(statusRes.error || "Unable to save watch status.");
          return false;
        }
      }
      return true;
    },
    [library, movie, tmdbId, userMovie]
  );

  const handleToggleWatchlist = async () => {
    if (!movie || !tmdbId || pendingAction === "watchlist") return;
    setJournalSyncError(null);
    setPendingAction("watchlist");
    try {
      if (isInWatchlist) {
        const res = await library.removeFromWatchlist(tmdbId, "movie");
        if (!res.ok) setJournalSyncError(res.error || "Could not update watchlist.");
      } else {
        const res = await library.addToWatchlist({
          ...movie,
          media_type: "movie",
          tmdb_id: tmdbId,
          id: tmdbId,
          status: "want",
        });
        if (!res.ok) setJournalSyncError(res.error || "Could not add to watchlist.");
      }
    } finally {
      setPendingAction((cur) => (cur === "watchlist" ? null : cur));
    }
  };

  const handleToggleWatched = async () => {
    if (!movie || !tmdbId || pendingAction === "watched") return;
    setJournalSyncError(null);
    setPendingAction("watched");
    try {
      if (isWatched) {
        const res = await library.updateStatus(tmdbId, "want", undefined, "movie");
        if (!res.ok) setJournalSyncError(res.error || "Could not update watch status.");
      } else {
        const dateStr = watchedDateRef.current || new Date().toISOString().slice(0, 10);
        setWatchedDate(dateStr);
        if (userMovie) {
          const res = await library.updateStatus(tmdbId, "watched", dateStr, "movie");
          if (!res.ok) setJournalSyncError(res.error || "Could not mark film watched.");
        } else {
          const res = await library.markWatched(
            { ...movie, media_type: "movie", tmdb_id: tmdbId, id: tmdbId, watched_date: dateStr },
            personalRatingRef.current > 0 ? personalRatingRef.current : undefined,
            personalReviewRef.current.trim() || undefined
          );
          if (!res.ok) setJournalSyncError(res.error || "Could not mark film watched.");
        }
      }
    } finally {
      setPendingAction((cur) => (cur === "watched" ? null : cur));
    }
  };

  const handleToggleFavorite = async () => {
    if (!movie || !tmdbId || pendingAction === "favorite") return;
    setJournalSyncError(null);
    setPendingAction("favorite");
    try {
      const res = await library.toggleFavorite({ ...movie, tmdb_id: tmdbId, id: tmdbId });
      if (!res.ok) setJournalSyncError(res.error || "Could not update favorite status.");
    } finally {
      setPendingAction((cur) => (cur === "favorite" ? null : cur));
    }
  };

  const handleStatusChange = async (status: MovieStatus) => {
    if (!movie || !tmdbId) return;
    setJournalSyncError(null);
    const effectiveDate =
      status === "watched"
        ? watchedDateRef.current || new Date().toISOString().slice(0, 10)
        : watchedDateRef.current || undefined;
    if (status === "watched" && !watchedDateRef.current) {
      setWatchedDate(effectiveDate || "");
    }
    if (!userMovie) {
      if (status === "watched") {
        const res = await library.markWatched(
          {
            ...movie,
            tmdb_id: tmdbId,
            id: tmdbId,
            watched_date: effectiveDate,
          },
          personalRatingRef.current > 0 ? personalRatingRef.current : undefined,
          personalReviewRef.current.trim() || undefined
        );
        if (!res.ok) setJournalSyncError(res.error || "Could not save watch status.");
        return;
      }
      const res = await library.addToWatchlist({
        ...movie,
        tmdb_id: tmdbId,
        id: tmdbId,
        status,
        watched_date: effectiveDate,
      });
      if (!res.ok) {
        setJournalSyncError(res.error || "Could not save watch status.");
        return;
      }
      if (status !== "want") {
        const statusRes = await library.updateStatus(tmdbId, status, effectiveDate);
        if (!statusRes.ok) setJournalSyncError(statusRes.error || "Could not save watch status.");
      }
      return;
    }
    const res = await library.updateStatus(tmdbId, status, effectiveDate);
    if (!res.ok) setJournalSyncError(res.error || "Could not update watch status.");
  };

  const handleRatingCommit = async (score: number) => {
    if (!movie || !tmdbId) return;
    setJournalSyncError(null);
    setPersonalRating(score);

    if (!userMovie) {
      const res = await library.markWatched(
        {
          ...movie,
          tmdb_id: tmdbId,
          id: tmdbId,
          watched_date: watchedDateRef.current || new Date().toISOString().slice(0, 10),
        },
        score,
        personalReviewRef.current.trim() || undefined
      );
      if (!res.ok) setJournalSyncError(res.error || "Could not save rating.");
      return;
    }

    const res = await library.updateRating(tmdbId, score, undefined, undefined);
    if (!res.ok) setJournalSyncError(res.error || "Could not save rating.");
  };

  const handleClearRating = async () => {
    if (!tmdbId) return;
    setJournalSyncError(null);
    setPersonalRating(0);
    if (!userMovie) return;
    const res = await library.updateRating(tmdbId, 0, undefined, undefined);
    if (!res.ok) setJournalSyncError(res.error || "Could not clear rating.");
  };

  const handleWatchedDateChange = async (nextDate: string) => {
    setWatchedDate(nextDate);
    if (!movie || !tmdbId) return;
    setJournalSyncError(null);
    const ensured = await ensureMovieInLibrary("watched");
    if (!ensured) return;
    const res = await library.updateRating(tmdbId, undefined, undefined, nextDate);
    if (!res.ok) setJournalSyncError(res.error || "Could not update screening date.");
  };

  const handleReminderChange = async (nextRemind: string | null) => {
    setRemindOn(nextRemind || "");
    if (!movie || !tmdbId) return;
    setJournalSyncError(null);
    const res = await library.setMovieReminder(
      { ...movie, tmdb_id: tmdbId, id: tmdbId },
      nextRemind
    );
    if (!res.ok) setJournalSyncError(res.error || "Could not update reminder.");
  };

  const handleSaveReview = async (overrideWatchedDate?: string) => {
    if (!movie || !tmdbId) return;
    const latestReview = personalReviewRef.current.trim();
    const latestRating = personalRatingRef.current;
    const effectiveDate =
      overrideWatchedDate !== undefined ? overrideWatchedDate : watchedDateRef.current;
    if (overrideWatchedDate !== undefined && overrideWatchedDate !== watchedDateRef.current) {
      setWatchedDate(overrideWatchedDate);
    }
    setIsSavingReview(true);
    setReviewSaveState("saving");
    setReviewError(null);
    setJournalSyncError(null);

    try {
      if (!userMovie) {
        const res = await library.markWatched(
          {
            ...movie,
            tmdb_id: tmdbId,
            id: tmdbId,
            watched_date: effectiveDate || new Date().toISOString().slice(0, 10),
          },
          latestRating > 0 ? latestRating : undefined,
          latestReview
        );
        if (!res.ok) {
          setReviewSaveState("error");
          setReviewError(res.error || "Could not save impressions.");
        } else {
          setReviewSaveState("saved");
        }
      } else {
        const res = await library.updateRating(
          tmdbId,
          latestRating > 0 ? latestRating : undefined,
          latestReview,
          effectiveDate || undefined
        );
        if (!res.ok) {
          setReviewSaveState("error");
          setReviewError(res.error || "Could not save impressions.");
        } else {
          setReviewSaveState("saved");
        }
      }
    } finally {
      setIsSavingReview(false);
    }
  };

  const handleClearReview = async () => {
    setPersonalReview("");
    if (!userMovie || !tmdbId) {
      setReviewSaveState("idle");
      return;
    }
    setIsSavingReview(true);
    setReviewSaveState("saving");
    const res = await library.updateRating(tmdbId, undefined, "", undefined);
    setIsSavingReview(false);
    setReviewSaveState(res.ok ? "saved" : "error");
    if (!res.ok) setReviewError(res.error || "Could not clear impressions.");
  };

  const handleShare = async () => {
    if (typeof window === "undefined") return;
    const url = window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({ title: movie?.title || "Cineaste", url });
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(url);
        setShareFeedback("Copied");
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

  const handleToggleInCollection = (collectionId: string, targetMovie: Movie) => {
    const resolvedId = library.resolveCollectionId(collectionId);
    const col = library.collections.find(
      (c) => c.id === collectionId || c.id === resolvedId
    );
    if (!col) return;
    const mId = targetMovie.tmdb_id || targetMovie.id;
    const currentIds = col.movie_ids || (col.movies || []).map((m) => m.tmdb_id || m.id);
    if (currentIds.includes(mId)) {
      void library.removeMovieFromCollection(col.id, mId);
    } else {
      void library.addMovieToCollection(col.id, targetMovie);
    }
  };

  if (isLoading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
        <div className="h-9 w-24 rounded-lg bg-card animate-pulse" />
        <div className="flex flex-col md:flex-row gap-8">
          <div className="w-48 aspect-[2/3] rounded-xl bg-card animate-pulse shrink-0" />
          <div className="flex-1 space-y-4">
            <div className="h-4 w-32 rounded bg-card animate-pulse" />
            <div className="h-10 w-2/3 rounded bg-card animate-pulse" />
            <div className="h-5 w-1/2 rounded bg-card animate-pulse" />
            <div className="flex gap-2.5 pt-2">
              <div className="h-10 w-36 rounded-lg bg-card animate-pulse" />
              <div className="h-10 w-32 rounded-lg bg-card animate-pulse" />
            </div>
          </div>
        </div>
        <div className="h-56 rounded-2xl bg-card animate-pulse" />
      </div>
    );
  }

  if (!movie) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-20 text-center space-y-4">
        <span className="w-12 h-12 rounded-xl bg-rose-500/10 text-rose-400 grid place-items-center mx-auto">
          <AlertCircle className="w-6 h-6" />
        </span>
        <div className="space-y-1.5">
          <h1 className="font-heading text-xl font-semibold text-foreground">
            Film Dossier Unavailable
          </h1>
          <p className="text-sm text-muted-foreground">
            {loadError || "We could not locate details for this title right now."}
          </p>
        </div>
        <div className="flex items-center justify-center gap-2.5 pt-2">
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="h-9 px-4 rounded-lg bg-primary text-primary-foreground text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Retry
            </button>
          )}
          <Link
            href="/discover"
            className="h-9 px-4 rounded-lg bg-card text-xs font-medium text-foreground inline-flex items-center gap-1.5"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Return to Discover
          </Link>
        </div>
      </div>
    );
  }

  const genreList: string[] = (movie?.genres || [])
    .map((g: any) => (typeof g === "string" ? g : g?.name))
    .filter(Boolean);

  const directorCrewObj =
    movie?.directors?.[0] ||
    movie?.crew?.find((c: any) => c.job === "Director") ||
    null;
  const directorName: string | null =
    movie?.director || directorCrewObj?.name || null;
  const directorPersonId: number | null = directorCrewObj?.id
    ? Number(directorCrewObj.id)
    : null;

  const statusLabel = formatMovieStatusLabel(movie);
  const languageLabel = formatLanguageName(movie?.original_language);

  return (
    <div className="pb-14">
      <MovieEditorialHero
        movie={movie}
        isInWatchlist={isInWatchlist}
        isWatched={isWatched}
        isFavorite={isFavorite}
        collectionCount={collectionCount}
        pendingAction={pendingAction}
        personalRating={personalRating}
        directorName={directorName}
        directorPersonId={directorPersonId}
        genreList={genreList}
        statusLabel={statusLabel}
        languageLabel={languageLabel}
        onBack={handleBack}
        onShare={handleShare}
        shareFeedback={shareFeedback}
        onToggleWatchlist={handleToggleWatchlist}
        onToggleWatched={handleToggleWatched}
        onToggleFavorite={handleToggleFavorite}
        onOpenCollection={() => setIsCollectionDialogOpen(true)}
        onOpenTrailer={() => setIsTrailerOpen(true)}
      />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8 sm:space-y-10 pt-2">
        <MovieFilmJournal
          currentStatus={currentStatus}
          onStatusChange={handleStatusChange}
          personalRating={personalRating}
          onRatingCommit={handleRatingCommit}
          onClearRating={handleClearRating}
          watchedDate={watchedDate}
          onWatchedDateChange={handleWatchedDateChange}
          remindOn={remindOn}
          onReminderChange={handleReminderChange}
          personalReview={personalReview}
          onReviewChange={(val) => {
            setPersonalReview(val);
            if (reviewSaveState === "saved") setReviewSaveState("idle");
          }}
          onSaveReview={handleSaveReview}
          onClearReview={handleClearReview}
          isSavingReview={isSavingReview}
          reviewSaveState={reviewSaveState}
          reviewError={reviewError}
          journalSyncError={journalSyncError}
          savedTimestamp={userMovie?.updated_date || null}
        />

        <MovieDossierDetails
          movie={movie}
          isLoadingDetails={isLoadingDetails}
          statusLabel={statusLabel}
          languageLabel={languageLabel}
          isOverviewExpanded={isOverviewExpanded}
          onToggleOverview={() => setIsOverviewExpanded((prev) => !prev)}
          watchlistMap={watchlistMap}
          libraryMap={libraryMap}
          onOpenMovie={(m) => {
            const id = m.tmdb_id || m.id;
            if (id) router.push(`/movie/${id}`);
          }}
          onToggleWatchlist={(m) => {
            const id = m.tmdb_id || m.id;
            if (!id) return;
            if (watchlistMap[id]) {
              library.removeFromWatchlist(id);
            } else {
              library.addToWatchlist(m);
            }
          }}
          onToggleFavorite={(m) => library.toggleFavorite(m)}
        />
      </div>

      <TrailerModal
        isOpen={isTrailerOpen}
        onClose={() => setIsTrailerOpen(false)}
        trailerKey={movie?.trailer_key}
        movieTitle={movie?.title || "Film"}
      />

      <AddToCollectionDialog
        isOpen={isCollectionDialogOpen}
        movie={movie}
        collections={library.collections}
        onClose={() => setIsCollectionDialogOpen(false)}
        onCreateCollection={(title, color, desc, initial) =>
          library.createCollection(title, color, desc, initial)
        }
        onToggleInCollection={handleToggleInCollection}
      />
    </div>
  );
}
