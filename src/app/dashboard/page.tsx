"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/layout/app-shell";
import { PrivateScreeningHero } from "@/components/dashboard/private-screening-hero";
import { SuspendedArchiveLine } from "@/components/dashboard/suspended-archive-line";
import { TasteResonanceLoom } from "@/components/dashboard/taste-resonance-loom";
import { UpdatedRewatchShowcase } from "@/components/shared/updated-rewatch-showcase";
import { MovieRatingModal } from "@/components/dashboard/movie-rating-modal";
import { WatchlistToast } from "@/components/dashboard/watchlist-toast";
import {
  OnboardingModal,
  getOnboardingStorageKey,
} from "@/components/onboarding/onboarding-modal";
import { useLibrary } from "@/lib/library-store";
import { useUser } from "@/lib/user-context";
import { useExternalRatingsMap } from "@/lib/use-external-ratings";
import { analyzeUserTaste } from "@/lib/taste-engine";
import { isWatchedStatus, isUnwatchedStatus } from "@/lib/status-utils";
import {
  fetchTasteLoomRecommendations,
  fetchUpdatedAndRewatchPools,
  type TasteLoomData,
  type UpdatedAndRewatchPools,
} from "@/lib/updated-rewatch-service";
import { getCompositeKey, getMediaDetailPath, getMediaType, isSameMedia } from "@/lib/media-identity";
import type { Movie } from "@/types";

/**
 * Cineaste Personal Cinema Dashboard — "Your Private Screening"
 *
 * 4 Borderless Editorial Bands powered 100% by real library + live /api/tmdb + /api/ratings:
 * 01. Hero Projection Stage + 3D Watchlist Optical Prism (or live 2025–26 releases when queue empty)
 * 02. Recently Added — The Suspended Archive Line (quadratic Bezier cable + spotlight stage)
 * 03. Because You Watched — The Taste Resonance Loom (SVG photon threads + 3 fresh unowned picks)
 * 04. New & Updated Releases / High Repeat Value (IMDb & Letterboxd 10-point scale)
 */
function DashboardContent() {
  const router = useRouter();
  const library = useLibrary();
  const { user, isAuthenticated } = useUser();

  const [toastMessage, setToastMessage] = React.useState<string | null>(null);
  const [ratingModalMovie, setRatingModalMovie] = React.useState<Movie | null>(null);
  const [isRatingModalOpen, setIsRatingModalOpen] = React.useState(false);
  const [isOnboardingOpen, setIsOnboardingOpen] = React.useState(false);
  const [selectedHeroKey, setSelectedHeroKey] = React.useState<string>("");
  const [returnScrollY, setReturnScrollY] = React.useState<number | null>(null);
  const returnTimerRef = React.useRef<number | null>(null);

  const [pools, setPools] = React.useState<UpdatedAndRewatchPools | null>(null);
  const [isLoadingPools, setIsLoadingPools] = React.useState(true);
  const [loom, setLoom] = React.useState<TasteLoomData | null>(null);
  const [isLoadingLoom, setIsLoadingLoom] = React.useState(false);

  React.useEffect(() => {
    try {
      const uid = isAuthenticated && user.id && !user.id.startsWith("guest-") ? user.id : null;
      void localStorage.getItem(getOnboardingStorageKey(uid));
    } catch {}
  }, [isAuthenticated, user.id]);

  // Fetch live 2025–2026 Updated Movies, New Series & High Repeat-Value Rewatchables
  React.useEffect(() => {
    let cancelled = false;
    setIsLoadingPools(true);
    fetchUpdatedAndRewatchPools()
      .then((res) => {
        if (!cancelled) setPools(res);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setIsLoadingPools(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const taste = React.useMemo(
    () => analyzeUserTaste(library.movies || [], library.collections || [], user),
    [library.movies, library.collections, user]
  );

  const librarySignature = React.useMemo(
    () =>
      (library.movies || [])
        .map((m) => `${getCompositeKey(m)}:${m.status}:${m.rating || 0}:${m.is_favorite ? 1 : 0}`)
        .sort()
        .join("|"),
    [library.movies]
  );

  // Fetch genuinely fresh, unowned Movie & TV recommendations for Band 03 DNA Loom
  React.useEffect(() => {
    let cancelled = false;
    if ((library.movies || []).length === 0) {
      setLoom(null);
      setIsLoadingLoom(false);
      return;
    }
    setIsLoadingLoom(true);
    const updatedFallback = [
      ...(pools?.updatedMovies || []),
      ...(pools?.updatedSeries || []),
    ];
    fetchTasteLoomRecommendations(library.movies || [], taste, updatedFallback)
      .then((data) => {
        if (!cancelled) setLoom(data);
      })
      .catch(() => {
        if (!cancelled) setLoom(null);
      })
      .finally(() => {
        if (!cancelled) setIsLoadingLoom(false);
      });
    return () => {
      cancelled = true;
    };
  }, [librarySignature, pools?.updatedMovies?.length, pools?.updatedSeries?.length]);

  const savedWatchlist = React.useMemo(() => {
    return (library.movies || [])
      .filter((m) => isUnwatchedStatus(m.status))
      .sort((a, b) => {
        const tA = new Date(a.created_date || a.updated_date || 0).getTime();
        const tB = new Date(b.created_date || b.updated_date || 0).getTime();
        return tB - tA;
      });
  }, [library.movies]);

  const isWatchlistQueue = savedWatchlist.length > 0;
  const heroPoolRaw = React.useMemo<Movie[]>(() => {
    if (savedWatchlist.length > 0) return savedWatchlist.slice(0, 12);
    if (pools) {
      const mixed: Movie[] = [];
      const maxLen = Math.max(pools.updatedMovies.length, pools.updatedSeries.length);
      for (let i = 0; i < maxLen && mixed.length < 10; i++) {
        if (pools.updatedMovies[i]) mixed.push(pools.updatedMovies[i]);
        if (pools.updatedSeries[i] && mixed.length < 10) mixed.push(pools.updatedSeries[i]);
      }
      if (mixed.length > 0) return mixed;
      return pools.rewatchMovies.slice(0, 10);
    }
    return [];
  }, [savedWatchlist, pools]);

  // Hydrate verified IMDb & Letterboxd ratings for hero & archive items
  const { enrichMovie } = useExternalRatingsMap([
    ...heroPoolRaw,
    ...(library.movies || []).slice(0, 12),
  ]);

  const heroPool = React.useMemo(
    () => heroPoolRaw.map(enrichMovie),
    [heroPoolRaw, enrichMovie]
  );
  const enrichedLibrary = React.useMemo(
    () => (library.movies || []).map(enrichMovie),
    [library.movies, enrichMovie]
  );

  // Build composite lookup maps for shared showcase
  const { watchlistMap, libraryMap } = React.useMemo(() => {
    const wl: Record<string, Movie> = {};
    const lib: Record<string, Movie> = {};
    for (const m of library.movies || []) {
      const ck = getCompositeKey(m);
      lib[ck] = m;
      if (isUnwatchedStatus(m.status)) wl[ck] = m;
    }
    return { watchlistMap: wl, libraryMap: lib };
  }, [library.movies]);

  // Allow projecting any title from the Archive Line back up to Band 01 Hero
  const activeHeroIndex = React.useMemo(() => {
    if (!selectedHeroKey || heroPool.length === 0) return 0;
    const idx = heroPool.findIndex((m) => getCompositeKey(m) === selectedHeroKey);
    return idx >= 0 ? idx : 0;
  }, [selectedHeroKey, heroPool]);

  const activeHeroMovie = React.useMemo(() => {
    if (selectedHeroKey) {
      const inPool = heroPool.find((m) => getCompositeKey(m) === selectedHeroKey);
      if (inPool) return inPool;
      const inLib = enrichedLibrary.find((m) => getCompositeKey(m) === selectedHeroKey);
      if (inLib) return inLib;
    }
    return heroPool[0] || null;
  }, [selectedHeroKey, heroPool, enrichedLibrary]);

  const effectiveHeroList = React.useMemo(() => {
    if (
      activeHeroMovie &&
      !heroPool.some((m) => getCompositeKey(m) === getCompositeKey(activeHeroMovie))
    ) {
      return [activeHeroMovie, ...heroPool.slice(0, 9)];
    }
    return heroPool;
  }, [activeHeroMovie, heroPool]);

  const effectiveHeroIndex = activeHeroMovie
    ? Math.max(
        0,
        effectiveHeroList.findIndex(
          (m) => getCompositeKey(m) === getCompositeKey(activeHeroMovie)
        )
      )
    : activeHeroIndex;

  const activeEntry = activeHeroMovie
    ? (library.movies || []).find((m) => isSameMedia(m, activeHeroMovie)) || null
    : null;

  const handleOpenDetail = React.useCallback(
    (movie: Movie) => {
      router.push(getMediaDetailPath(movie));
    },
    [router]
  );

  const handleProjectToHero = React.useCallback((movie: Movie) => {
    const prevY = window.scrollY;
    setSelectedHeroKey(getCompositeKey(movie));
    if (prevY > 120) {
      setReturnScrollY(prevY);
      if (returnTimerRef.current) window.clearTimeout(returnTimerRef.current);
      returnTimerRef.current = window.setTimeout(() => setReturnScrollY(null), 6500);
    }
    document.getElementById("hero-stage")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, []);

  const handleToggleWatchlist = React.useCallback(
    async (movie: Movie) => {
      const id = movie.tmdb_id || movie.id;
      const mediaType = getMediaType(movie);
      const isAlreadySaved = (library.movies || []).some(
        (m) => isSameMedia(m, movie) && isUnwatchedStatus(m.status)
      );
      if (isAlreadySaved) {
        const res = await library.removeFromWatchlist(id, mediaType);
        if (res.ok) setToastMessage(`Removed "${movie.title}" from Watchlist`);
      } else {
        const res = await library.addToWatchlist(movie);
        if (res.ok) setToastMessage(`Saved "${movie.title}" to Watchlist`);
      }
    },
    [library]
  );

  const handleToggleFavorite = React.useCallback(
    async (movie: Movie) => {
      const existing = (library.movies || []).find((m) => isSameMedia(m, movie));
      const willBeFav = !existing?.is_favorite;
      const res = await library.toggleFavorite(existing || movie);
      if (res.ok) {
        setToastMessage(
          willBeFav
            ? `Added "${movie.title}" to Favorites`
            : `Removed "${movie.title}" from Favorites`
        );
      }
    },
    [library]
  );

  const handleToggleWatched = React.useCallback(
    async (movie: Movie) => {
      const id = movie.tmdb_id || movie.id;
      const mediaType = getMediaType(movie);
      const existing = (library.movies || []).find((m) => isSameMedia(m, movie));
      if (existing && isWatchedStatus(existing.status)) {
        const res = await library.updateStatus(id, "want", undefined, mediaType);
        if (res.ok) setToastMessage(`Moved "${movie.title}" back to Unwatched`);
        return;
      }
      setRatingModalMovie(existing ? { ...movie, ...existing } : movie);
      setIsRatingModalOpen(true);
    },
    [library]
  );

  const handleSaveRating = React.useCallback(
    async (movie: Movie, rating?: number, review?: string) => {
      setIsRatingModalOpen(false);
      const res = await library.markWatched(movie, rating, review);
      if (res.ok) {
        setToastMessage(
          rating
            ? `Logged "${movie.title}" · Rated ${rating.toFixed(1)}/10`
            : `Marked "${movie.title}" as Watched`
        );
      }
    },
    [library]
  );

  const handleSkipRating = React.useCallback(
    async (movie: Movie) => {
      setIsRatingModalOpen(false);
      const res = await library.markWatched(movie, undefined);
      if (res.ok) setToastMessage(`Marked "${movie.title}" as Watched`);
    },
    [library]
  );

  const handleUnmarkWatched = React.useCallback(
    async (movie: Movie) => {
      const id = movie.tmdb_id || movie.id;
      const mediaType = getMediaType(movie);
      setIsRatingModalOpen(false);
      const res = await library.updateStatus(id, "want", undefined, mediaType);
      if (res.ok) setToastMessage(`Moved "${movie.title}" back to Unwatched`);
    },
    [library]
  );

  return (
    <AppShell>
      <div className="relative z-10 w-full pb-2">
        {/* BAND 01 — HERO PROJECTION STAGE + 3D WATCHLIST OPTICAL PRISM */}
        <PrivateScreeningHero
          movies={effectiveHeroList}
          activeIndex={effectiveHeroIndex}
          isWatchlistQueue={isWatchlistQueue}
          userName={user.display_name || user.handle || null}
          onSelectIndex={(idx) => {
            const picked = effectiveHeroList[idx];
            if (picked) setSelectedHeroKey(getCompositeKey(picked));
          }}
          isInWatchlist={Boolean(activeEntry && isUnwatchedStatus(activeEntry.status))}
          isWatched={Boolean(activeEntry && isWatchedStatus(activeEntry.status))}
          isFavorite={Boolean(activeEntry?.is_favorite)}
          onToggleWatchlist={handleToggleWatchlist}
          onToggleWatched={handleToggleWatched}
          onToggleFavorite={handleToggleFavorite}
          onOpenDetail={handleOpenDetail}
        />

        {/* BAND 02 — STANDALONE "RECENTLY ADDED" — THE SUSPENDED ARCHIVE LINE */}
        {enrichedLibrary.length > 0 && (
          <SuspendedArchiveLine
            movies={enrichedLibrary}
            onProjectToHero={handleProjectToHero}
            onOpenDetail={handleOpenDetail}
          />
        )}

        {/* BAND 03 — STANDALONE "BECAUSE YOU WATCHED" — 3-COL DNA LOOM */}
        {enrichedLibrary.length > 0 && (
          <TasteResonanceLoom
            loom={loom}
            isLoading={isLoadingLoom}
            onSaveToWatchlist={handleToggleWatchlist}
            onOpenDetail={handleOpenDetail}
          />
        )}

        {/* BAND 04 — TOP 10: UPDATED MOVIES, NEW TV SERIES, REPEAT VALUE & REWATCHABLE SERIES */}
        <div className="mx-auto max-w-[1380px] px-4 sm:px-6 lg:px-8 pt-4 mt-8">
          <UpdatedRewatchShowcase
            pools={pools}
            isLoading={isLoadingPools}
            watchlistMap={watchlistMap}
            libraryMap={libraryMap}
            onOpenDetail={handleOpenDetail}
            onToggleWatchlist={handleToggleWatchlist}
            onToggleFavorite={handleToggleFavorite}
            sectionIndexLabel={enrichedLibrary.length > 0 ? "04" : "02"}
            limit={10}
            gridCols="5"
            showRankBadge={true}
          />
        </div>
      </div>

      {/* Return Pill after projecting from Archive Line up to Hero */}
      {returnScrollY !== null && (
        <button
          type="button"
          onClick={() => {
            window.scrollTo({ top: returnScrollY, behavior: "smooth" });
            setReturnScrollY(null);
          }}
          className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-50 inline-flex items-center gap-2 rounded-full bg-elevated/95 backdrop-blur-md px-5 py-2.5 text-xs font-medium text-foreground shadow-[0_24px_60px_rgba(0,0,0,0.8)] cursor-pointer"
        >
          <span className="text-brand">↓</span>
          <span>Back to Archive Line</span>
        </button>
      )}

      <MovieRatingModal
        movie={ratingModalMovie}
        isOpen={isRatingModalOpen}
        onClose={() => setIsRatingModalOpen(false)}
        onSaveRating={handleSaveRating}
        onSkipRating={handleSkipRating}
        onUnmarkWatched={handleUnmarkWatched}
      />

      <OnboardingModal
        isOpen={isOnboardingOpen}
        onClose={() => setIsOnboardingOpen(false)}
        onComplete={(addedCount) => {
          setToastMessage(
            addedCount > 0
              ? `Saved preferences and added ${addedCount} film${addedCount > 1 ? "s" : ""} to Watchlist`
              : "Your cinema taste profile is saved"
          );
        }}
      />

      <WatchlistToast
        message={toastMessage}
        onDismiss={() => setToastMessage(null)}
      />
    </AppShell>
  );
}

export default function DashboardPage() {
  return (
    <React.Suspense fallback={<div className="min-h-screen bg-background" />}>
      <DashboardContent />
    </React.Suspense>
  );
}
