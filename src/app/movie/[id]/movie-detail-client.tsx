"use client";

import * as React from "react";
import { MovieDetailView } from "@/components/movie/movie-detail-view";
import { useLibrary } from "@/lib/library-store";

interface MovieDetailClientProps {
  id: string;
}

export default function MovieDetailClient({ id }: MovieDetailClientProps) {
  const library = useLibrary();
  const parsedId = Number(id);

  // Live reactive lookup from shared LibraryContext
  const libraryMovie = React.useMemo(() => {
    if (!library.movies || library.movies.length === 0) return null;
    return (
      library.movies.find(
        (m) =>
          m.tmdb_id === parsedId ||
          m.id === parsedId ||
          String(m.id) === id
      ) || null
    );
  }, [library.movies, parsedId, id]);

  const [tmdbDetails, setTmdbDetails] = React.useState<any | null>(null);
  const [isLoading, setIsLoading] = React.useState<boolean>(true);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = React.useState(0);
  const libraryMovieRef = React.useRef(libraryMovie);
  libraryMovieRef.current = libraryMovie;

  React.useEffect(() => {
    let isCancelled = false;

    async function loadMovieDetails() {
      setIsLoading(true);
      setLoadError(null);
      try {
        const currentLib = libraryMovieRef.current;
        const targetId = isNaN(parsedId)
          ? currentLib?.tmdb_id || 157336
          : parsedId;
        const res = await fetch("/api/tmdb", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "details", id: targetId }),
        });

        const details = await res.json();
        if (!isCancelled) {
          if (res.ok && details && details.title) {
            setTmdbDetails(details);
          } else {
            setLoadError(
              details?.error || "Unable to retrieve film dossier right now."
            );
          }
        }
      } catch (err: any) {
        if (!isCancelled) {
          setLoadError(err?.message || "Network error loading film dossier.");
        }
      } finally {
        if (!isCancelled) {
          setIsLoading(false);
        }
      }
    }

    loadMovieDetails();

    return () => {
      isCancelled = true;
    };
  }, [parsedId, id, reloadNonce]);

  // Dynamically merge TMDB catalog metadata with reactive library state
  const mergedMovie = React.useMemo(() => {
    if (tmdbDetails) {
      return {
        ...tmdbDetails,
        id: libraryMovie?.id || tmdbDetails.tmdb_id || parsedId,
        tmdb_id: tmdbDetails.tmdb_id || parsedId,
        release_status: tmdbDetails.status || "Released",
        status: tmdbDetails.status || "Released",
        user_status: libraryMovie?.status,
        rating: libraryMovie?.rating ?? tmdbDetails.rating,
        review: libraryMovie?.review ?? tmdbDetails.review,
        watched_date: libraryMovie?.watched_date || libraryMovie?.watched_at,
        watched_at: libraryMovie?.watched_at || libraryMovie?.watched_date,
        remind_on: libraryMovie?.remind_on,
        is_favorite: libraryMovie?.is_favorite ?? false,
      };
    }
    return libraryMovie;
  }, [tmdbDetails, libraryMovie, parsedId]);

  return (
    <MovieDetailView
      movie={mergedMovie}
      isLoading={isLoading && !mergedMovie}
      isLoadingDetails={isLoading && !tmdbDetails}
      loadError={loadError}
      onRetry={() => setReloadNonce((n) => n + 1)}
    />
  );
}
