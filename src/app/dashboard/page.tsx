"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/layout/app-shell";
import { PrivateScreeningHero } from "@/components/dashboard/private-screening-hero";
import { WatchedKineticBlades } from "@/components/dashboard/watched-kinetic-blades";
import { TasteResonanceLoom } from "@/components/dashboard/taste-resonance-loom";
import { CinemaTrailerLightbox } from "@/components/dashboard/cinema-trailer-lightbox";
import { MovieRatingModal } from "@/components/dashboard/movie-rating-modal";
import { WatchlistToast } from "@/components/dashboard/watchlist-toast";
import {
  OnboardingModal,
  getOnboardingStorageKey,
} from "@/components/onboarding/onboarding-modal";
import { useLibrary } from "@/lib/library-store";
import { useUser } from "@/lib/user-context";
import { useExternalRatingsMap } from "@/lib/use-external-ratings";
import { loadRecommendationSignals } from "@/lib/recommendation-signals";
import { analyzeUserTaste } from "@/lib/taste-engine";
import { isWatchedStatus, isUnwatchedStatus } from "@/lib/status-utils";
import {
  fetchTasteLoomRecommendations,
  fetchUpdatedAndRewatchPools,
  type TasteLoomData,
  type UpdatedAndRewatchPools,
} from "@/lib/updated-rewatch-service";
import {
  getCompositeKey,
  getMediaDetailPath,
  getMediaType,
  isSameMedia,
  isTvSeries,
} from "@/lib/media-identity";
import type { Movie } from "@/types";
import "@/components/dashboard/private-screening.css";

/**
 * Cineaste Personal Cinema Dashboard — "Your Private Screening"
 *
 * Strictly 3 Borderless Obsidian Vertical Bands using Discover/Library typography
 * (Sora headings + Inter body + monospace tabular numbers):
 * 01. Full-Bleed Cinematic Hero + 2D Anamorphic Shutter + Watchlist Queue Dock
 * 02. Recently Watched — Full-Width Zero-Gap 2D Kinetic Expanding Blades
 * 03. Because You Watched — Standalone 3-Column Taste Resonance Loom
 *
 * (Updated Movies / Top 10 showcase lives exclusively on /discover.)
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
  const [shutterNonce, setShutterNonce] = React.useState(0);
  const swapTimerRef = React.useRef<number | null>(null);

  const [returnScrollY, setReturnScrollY] = React.useState<number | null>(null);
  const returnTimerRef = React.useRef<number | null>(null);

  const [lightboxMovie, setLightboxMovie] = React.useState<Movie | null>(null);
  const [lightboxTrailerKey, setLightboxTrailerKey] = React.useState<string | null>(null);
  const [lightboxLoading, setLightboxLoading] = React.useState(false);

  const [pools, setPools] = React.useState<UpdatedAndRewatchPools | null>(null);
  const [loom, setLoom] = React.useState<TasteLoomData | null>(null);
  const [isLoadingLoom, setIsLoadingLoom] = React.useState(false);
  const [loomRefreshNonce, setLoomRefreshNonce] = React.useState(0);
  const [isRefreshingLoom, setIsRefreshingLoom] = React.useState(false);

  React.useEffect(() => {
    try {
      const uid = isAuthenticated && user.id && !user.id.startsWith("guest-") ? user.id : null;
      void localStorage.getItem(getOnboardingStorageKey(uid));
    } catch {}
  }, [isAuthenticated, user.id]);

  // Fetch live pools strictly for empty-watchlist hero fallback & Band 03 Loom fallback
  React.useEffect(() => {
    let cancelled = false;
    fetchUpdatedAndRewatchPools()
      .then((res) => {
        if (!cancelled) setPools(res);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  React.useEffect(() => {
    return () => {
      if (swapTimerRef.current) window.clearTimeout(swapTimerRef.current);
      if (returnTimerRef.current) window.clearTimeout(returnTimerRef.current);
    };
  }, []);

  const taste = React.useMemo(
    () => analyzeUserTaste(library.movies || [], library.collections || [], user),
    [library.movies, library.collections, user]
  );

  // Recompute Loom automatically only when watched seeds change or initial library hydrates;
  // toggling Watchlist/Favorite on a recommended card updates its button state in place without vanishing.
  const loomSeedSignature = React.useMemo(() => {
    const all = library.movies || [];
    if (all.length === 0) return "empty";
    const watched = all
      .filter((m) => isWatchedStatus(m.status))
      .map((m) => `${getCompositeKey(m)}:${m.is_favorite ? 1 : 0}`)
      .sort()
      .join("|");
    return watched ? `w:${watched}` : `u:${all.slice(0, 6).map(getCompositeKey).sort().join("|")}`;
  }, [library.movies]);

  // Fetch authoritative cineaste-hybrid-v3 recommendations for Band 03 Loom.
  // For guests or empty accounts, automatically falls back to live 50/50 Indian &
  // international public discovery (zero dead end, zero fabricated personalization).
  React.useEffect(() => {
    let cancelled = false;
    if (loomRefreshNonce > 0) setIsRefreshingLoom(true);
    else setIsLoadingLoom(true);
    const updatedFallback = [
      ...(pools?.updatedMovies || []),
      ...(pools?.updatedSeries || []),
    ];
    const storedSignals = loadRecommendationSignals(user?.id);
    const hasExplicitPrefs =
      isAuthenticated ||
      (user?.favorite_languages || []).some(
        (l) => l.toLowerCase() !== "en" && l.toLowerCase() !== "english"
      );
    fetchTasteLoomRecommendations(library.movies || [], taste, updatedFallback, loomRefreshNonce, {
      preferredLanguages: hasExplicitPrefs ? user?.favorite_languages || [] : [],
      preferredGenres: isAuthenticated ? user?.favorite_genres || [] : [],
      dismissedKeys: storedSignals.dismissed,
      detailVisitCounts: storedSignals.visits,
      trailerKeys: storedSignals.trailers,
      searchTerms: storedSignals.searches,
      watchRegion: "IN",
    })
      .then((data) => {
        if (!cancelled) setLoom(data);
      })
      .catch(() => {
        if (!cancelled && loomRefreshNonce === 0) setLoom(null);
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoadingLoom(false);
          setIsRefreshingLoom(false);
        }
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loomSeedSignature, loomRefreshNonce, isAuthenticated, user?.id]);

  const loomWatchlistKeys = React.useMemo(() => {
    const map: Record<string, boolean> = {};
    for (const m of library.movies || []) {
      if (isUnwatchedStatus(m.status)) map[getCompositeKey(m)] = true;
    }
    return map;
  }, [library.movies]);

  const loomFavoriteKeys = React.useMemo(() => {
    const map: Record<string, boolean> = {};
    for (const m of library.movies || []) {
      if (m.is_favorite) map[getCompositeKey(m)] = true;
    }
    return map;
  }, [library.movies]);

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
    // For guests / empty watchlists, blend 50/50 Indian & international public seeds + live pools
    const seedMovies = loom?.seedMode === "public" ? loom.seeds.map((s) => s.item) : [];
    const poolMovies: Movie[] = [];
    if (pools) {
      const maxLen = Math.max(pools.updatedMovies.length, pools.updatedSeries.length);
      for (let i = 0; i < maxLen && poolMovies.length < 10; i++) {
        if (pools.updatedMovies[i]) poolMovies.push(pools.updatedMovies[i]);
        if (pools.updatedSeries[i] && poolMovies.length < 10) poolMovies.push(pools.updatedSeries[i]);
      }
      if (poolMovies.length === 0) poolMovies.push(...pools.rewatchMovies.slice(0, 10));
    }
    const merged: Movie[] = [];
    const seen = new Set<string>();
    for (const m of [...seedMovies, ...poolMovies]) {
      const ck = getCompositeKey(m);
      if (seen.has(ck)) continue;
      seen.add(ck);
      merged.push(m);
      if (merged.length >= 10) break;
    }
    return merged;
  }, [savedWatchlist, pools, loom]);

  // Hydrate verified IMDb & Letterboxd ratings for hero & watched reel items
  const { enrichMovie } = useExternalRatingsMap([
    ...heroPoolRaw,
    ...(library.movies || []).slice(0, 16),
  ]);

  const heroPool = React.useMemo(
    () => heroPoolRaw.map(enrichMovie),
    [heroPoolRaw, enrichMovie]
  );
  const enrichedLibrary = React.useMemo(
    () => (library.movies || []).map(enrichMovie),
    [library.movies, enrichMovie]
  );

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
    : 0;

  const activeEntry = activeHeroMovie
    ? (library.movies || []).find((m) => isSameMedia(m, activeHeroMovie)) || null
    : null;

  // Fetch official YouTube trailer lazily via server proxy (/api/tmdb)
  const fetchTrailerKey = React.useCallback(async (m: Movie): Promise<string | null> => {
    try {
      const id = Number(m.tmdb_id || m.id);
      if (!id) return null;
      const action = isTvSeries(m) ? "tv_details" : "details";
      const res = await fetch("/api/tmdb", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, id }),
      });
      if (!res.ok) return null;
      const data = await res.json();
      if (typeof data?.trailer_key === "string" && data.trailer_key) return data.trailer_key;
      const vids = Array.isArray(data?.videos) ? data.videos : [];
      const yt = vids.find(
        (v: { site?: string; key?: string; type?: string }) =>
          v?.site === "YouTube" &&
          v?.key &&
          (v?.type === "Trailer" || v?.type === "Teaser")
      );
      return yt?.key || null;
    } catch {
      return null;
    }
  }, []);

  const handleOpenLightbox = React.useCallback(
    async (movie: Movie) => {
      setLightboxMovie(movie);
      setLightboxTrailerKey(null);
      setLightboxLoading(true);
      const key = await fetchTrailerKey(movie);
      setLightboxTrailerKey(key);
      setLightboxLoading(false);
    },
    [fetchTrailerKey]
  );

  const handleCloseLightbox = React.useCallback(() => {
    setLightboxMovie(null);
    setLightboxTrailerKey(null);
    setLightboxLoading(false);
  }, []);

  const handleOpenDetail = React.useCallback(
    (movie: Movie) => {
      router.push(getMediaDetailPath(movie));
    },
    [router]
  );

  // Trigger 2D anamorphic shutter curtain & swap hero movie at peak (~220ms)
  const projectWithShutter = React.useCallback((nextKey: string, fromLowerBand: boolean) => {
    if (fromLowerBand && typeof window !== "undefined") {
      const prevY = window.scrollY;
      if (prevY > 140) {
        setReturnScrollY(prevY);
        if (returnTimerRef.current) window.clearTimeout(returnTimerRef.current);
        returnTimerRef.current = window.setTimeout(() => setReturnScrollY(null), 6500);
        document
          .getElementById("hero-stage")
          ?.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }

    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (reduced) {
      setSelectedHeroKey(nextKey);
      return;
    }

    setShutterNonce((n) => n + 1);
    if (swapTimerRef.current) window.clearTimeout(swapTimerRef.current);
    swapTimerRef.current = window.setTimeout(() => {
      setSelectedHeroKey(nextKey);
    }, 220);
  }, []);

  const handleProjectFromBlade = React.useCallback(
    (movie: Movie) => {
      projectWithShutter(getCompositeKey(movie), true);
    },
    [projectWithShutter]
  );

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
      const res = await library.markWatched(existing ? { ...movie, ...existing } : movie, undefined);
      if (res.ok) setToastMessage(`Marked "${movie.title}" as Watched`);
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
      <div className="ps-dashboard">
        {/* Ambient Obsidian Room Lighting & Subtle 35mm Film Grain */}
        <div className="ps-ambient-room" aria-hidden="true">
          <div className="ps-ambient-glow-primary" />
          <div className="ps-ambient-glow-secondary" />
        </div>
        <div className="ps-film-grain" aria-hidden="true" />

        <div className="relative z-10 w-full pb-12">
          {/* BAND 01 — FULL-BLEED CINEMATIC HERO + 2D SHUTTER + WATCHLIST QUEUE DOCK */}
          <PrivateScreeningHero
            movies={effectiveHeroList}
            activeIndex={effectiveHeroIndex}
            shutterNonce={shutterNonce}
            isWatchlistQueue={isWatchlistQueue}
            userName={user.display_name || user.handle || null}
            onSelectIndex={(idx) => {
              const picked = effectiveHeroList[idx];
              if (picked) projectWithShutter(getCompositeKey(picked), false);
            }}
            isInWatchlist={Boolean(activeEntry && isUnwatchedStatus(activeEntry.status))}
            isWatched={Boolean(activeEntry && isWatchedStatus(activeEntry.status))}
            isFavorite={Boolean(activeEntry?.is_favorite)}
            onToggleWatchlist={handleToggleWatchlist}
            onToggleWatched={handleToggleWatched}
            onToggleFavorite={handleToggleFavorite}
            onOpenDetail={handleOpenDetail}
            onOpenLightbox={handleOpenLightbox}
            fetchTrailerKey={fetchTrailerKey}
          />

          {/* BAND 02 — FULL-WIDTH ZERO-GAP 2D KINETIC EXPANDING BLADES */}
          {enrichedLibrary.length > 0 && (
            <WatchedKineticBlades
              movies={enrichedLibrary}
              onProjectToHero={handleProjectFromBlade}
              onOpenLightbox={handleOpenLightbox}
              onToggleFavorite={handleToggleFavorite}
              onOpenDetail={handleOpenDetail}
            />
          )}

          {/* BAND 03 — STANDALONE "BECAUSE YOU WATCHED" (OR LIVE PUBLIC 50/50 DISCOVERY FOR GUESTS) */}
          {(isLoadingLoom || (loom && loom.recs.length > 0)) && (
            <TasteResonanceLoom
              loom={loom}
              isLoading={isLoadingLoom}
              isRefreshing={isRefreshingLoom}
              watchlistKeys={loomWatchlistKeys}
              favoriteKeys={loomFavoriteKeys}
              onSaveToWatchlist={handleToggleWatchlist}
              onToggleFavorite={handleToggleFavorite}
              onOpenDetail={handleOpenDetail}
              onRefresh={() => setLoomRefreshNonce((n) => n + 1)}
            />
          )}
        </div>
      </div>

      {/* Shared Borderless Full-Screen Cinema Trailer Lightbox */}
      <CinemaTrailerLightbox
        movie={lightboxMovie}
        trailerKey={lightboxTrailerKey}
        isLoading={lightboxLoading}
        onClose={handleCloseLightbox}
      />

      {/* Floating Return Pill after projecting from Watched Reel up to Hero */}
      {returnScrollY !== null && (
        <button
          type="button"
          onClick={() => {
            window.scrollTo({ top: returnScrollY, behavior: "smooth" });
            setReturnScrollY(null);
          }}
          className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-50 inline-flex items-center gap-2 rounded-full px-5 py-2.5 font-sans text-xs font-medium text-[#F4F0E8] hover:bg-[#24293A] cursor-pointer transition-all"
          style={{
            background: "rgba(21,24,34,0.94)",
            backdropFilter: "blur(14px)",
            boxShadow: "0 32px 84px -18px rgba(0,0,0,0.94)",
          }}
        >
          <span style={{ color: "#D8BE94" }}>↓</span>
          <span>Back to Recent Reel</span>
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
    <React.Suspense fallback={<div className="min-h-screen bg-[#060709]" />}>
      <DashboardContent />
    </React.Suspense>
  );
}
