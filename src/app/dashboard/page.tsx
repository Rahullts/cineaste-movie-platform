"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Compass, Plus } from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { CinemaSpotlightHero } from "@/components/dashboard/cinema-spotlight-hero";
import { MoviePosterCard } from "@/components/movie-poster-card";
import { RecentlyWatchedSection } from "@/components/dashboard/recently-watched-section";
import { BecauseYouWatchedSection } from "@/components/dashboard/because-you-watched-section";
import { MovieRatingModal } from "@/components/dashboard/movie-rating-modal";
import { WatchlistToast } from "@/components/dashboard/watchlist-toast";
import {
  OnboardingModal,
  getOnboardingStorageKey,
} from "@/components/onboarding/onboarding-modal";
import { DiscoveryCaptureDialog } from "@/components/capture/discovery-capture-dialog";
import { useLibrary } from "@/lib/library-store";
import { useUser } from "@/lib/user-context";
import { tmdbFetch } from "@/lib/tmdb-service";
import { getGreeting } from "@/lib/utils";
import { getCompositeKey, getMediaDetailPath, getMediaType, isSameMedia } from "@/lib/media-identity";
import type { Movie } from "@/types";

/**
 * Cineaste Personal Cinema Dashboard
 *
 * Hierarchy & Section Order:
 * 1. Cinema Spotlight Hero (full-width backdrop + matched vertical desktop poster)
 * 2. Your Next Great Watch (Trending Now, Critically Acclaimed, Hidden Gems, Popular Picks)
 * 3. Adaptive Personal Sections (in exact order, hidden cleanly when empty):
 *    a. Recently Added
 *    b. Recently Watched
 *    c. Because You Watched
 */
function DashboardContent() {
  const router = useRouter();
  const library = useLibrary();
  const { user, isAuthenticated } = useUser();

  const [toastMessage, setToastMessage] = React.useState<string | null>(null);
  const [ratingModalMovie, setRatingModalMovie] = React.useState<Movie | null>(null);
  const [isRatingModalOpen, setIsRatingModalOpen] = React.useState(false);
  const [isOnboardingOpen, setIsOnboardingOpen] = React.useState(false);
  const [isCaptureOpen, setIsCaptureOpen] = React.useState(false);
  const [onboardingDone, setOnboardingDone] = React.useState(true);
  const [timeGreeting, setTimeGreeting] = React.useState<string>("");

  React.useEffect(() => {
    setTimeGreeting(getGreeting());
  }, []);

  React.useEffect(() => {
    try {
      const uid = isAuthenticated && user.id && !user.id.startsWith("guest-") ? user.id : null;
      const done = localStorage.getItem(getOnboardingStorageKey(uid)) === "done";
      setOnboardingDone(done);
    } catch {
      setOnboardingDone(true);
    }
  }, [isAuthenticated, user.id]);

  const greetingName = React.useMemo(() => {
    if (isAuthenticated && user?.display_name && !user.display_name.toLowerCase().includes("guest")) {
      return user.display_name;
    }
    if (isAuthenticated && user?.handle && user.handle !== "guest") {
      return user.handle;
    }
    return null;
  }, [isAuthenticated, user?.display_name, user?.handle]);

  // Trending spotlight candidate pool for interactive multi-film carousel
  const [spotlightGlobalMovies, setSpotlightGlobalMovies] = React.useState<Movie[]>([]);
  const [trendingSettled, setTrendingSettled] = React.useState(false);
  const [spotlightIndex, setSpotlightIndex] = React.useState(0);

  React.useEffect(() => {
    let cancelled = false;
    const fallbackTimer = setTimeout(() => {
      if (!cancelled) setTrendingSettled(true);
    }, 1500);

    tmdbFetch({ action: "trending", time_window: "week" })
      .then((res) => {
        if (!cancelled && res.results && res.results.length > 0) {
          const valid = res.results.filter((m: Movie) =>
            Boolean(m.backdrop_path && m.poster_path && m.title)
          );
          if (valid.length > 0) {
            setSpotlightGlobalMovies(valid.slice(0, 8));
          }
        }
      })
      .catch(() => {})
      .finally(() => {
        clearTimeout(fallbackTimer);
        if (!cancelled) setTrendingSettled(true);
      });

    return () => {
      cancelled = true;
      clearTimeout(fallbackTimer);
    };
  }, []);

  const handleOpenDetail = React.useCallback(
    (movie: Movie) => {
      router.push(getMediaDetailPath(movie));
    },
    [router]
  );

  // Real user library segments (includes both Movies & TV Series)
  const watchingItems = React.useMemo(() => {
    return (library.movies || []).filter((m) => m?.status === "watching");
  }, [library.movies]);

  const recentlyAddedItems = React.useMemo(() => {
    return [...(library.movies || [])]
      .filter((m) => m?.status === "want" || m?.status === "watching")
      .sort((a, b) => {
        const at = new Date(a.created_date || a.updated_date || 0).getTime();
        const bt = new Date(b.created_date || b.updated_date || 0).getTime();
        return bt - at;
      })
      .slice(0, 12);
  }, [library.movies]);

  const savedMovies = React.useMemo(() => {
    return (library.movies || []).filter(
      (m) => m?.status === "want" || m?.status === "watching"
    );
  }, [library.movies]);

  const watchedMovies = React.useMemo(() => {
    return (library.movies || []).filter((m) => m?.status === "watched");
  }, [library.movies]);

  // Existing 4-state adaptive state detection
  const dashboardState = React.useMemo<"new_user" | "saved_only" | "watched_only" | "established">(() => {
    if (savedMovies.length === 0 && watchedMovies.length === 0) {
      return "new_user";
    }
    if (savedMovies.length > 0 && watchedMovies.length === 0) {
      return "saved_only";
    }
    if (savedMovies.length === 0 && watchedMovies.length > 0) {
      return "watched_only";
    }
    return "established";
  }, [savedMovies.length, watchedMovies.length]);

  // Curated spotlight candidate pool:
  // 1) When the user has movies in their Watchlist, show ONLY their Watchlist movies cleanly.
  // 2) When Watchlist is empty, showcase 5-6 Trending movies from TMDB instead.
  const spotlightCandidates = React.useMemo<Movie[]>(() => {
    if (!library.isLoaded && savedMovies.length === 0) {
      return [];
    }

    if (savedMovies.length > 0) {
      return [...savedMovies]
        .sort((a, b) => {
          const scoreA = (a.status === "watching" ? 2 : 0) + (a.is_favorite ? 1 : 0);
          const scoreB = (b.status === "watching" ? 2 : 0) + (b.is_favorite ? 1 : 0);
          if (scoreA !== scoreB) return scoreB - scoreA;
          const tA = new Date(a.created_date || a.updated_date || 0).getTime();
          const tB = new Date(b.created_date || b.updated_date || 0).getTime();
          return tB - tA;
        })
        .slice(0, 12);
    }

    if (spotlightGlobalMovies.length > 0) {
      return spotlightGlobalMovies.slice(0, 6);
    }

    if (!trendingSettled) {
      return [];
    }

    // Fallback curated showcase only when Watchlist is empty and TMDB trending is still loading/offline
    return [
      {
        id: 693134,
        tmdb_id: 693134,
        title: "Dune: Part Two",
        release_date: "2024-03-01",
        vote_average: 8.2,
        overview:
          "Follow the mythic journey of Paul Atreides as he unites with Chani and the Fremen while on a warpath of revenge against the conspirators who destroyed his family.",
        backdrop_path: "/1pdfLvkbY9ohJlCjQH2CZjjYVvJ.jpg",
        poster_path: "/1pdfLvkbY9ohJlCjQH2CZjjYVvJ.jpg",
      },
      {
        id: 157336,
        tmdb_id: 157336,
        title: "Interstellar",
        release_date: "2014-11-05",
        vote_average: 8.4,
        overview:
          "The adventures of a group of explorers who make use of a newly discovered wormhole to surpass the limitations on human space travel and conquer the vast distances involved in an interstellar voyage.",
        backdrop_path: "/xJHokMbljvjADYdit5fK5VQsXEG.jpg",
        poster_path: "/gEU2QniE6E77NI6lCU6MxlNBvIx.jpg",
      },
      {
        id: 275,
        tmdb_id: 275,
        title: "Fargo",
        release_date: "1996-03-08",
        vote_average: 7.8,
        overview:
          "Jerry, a small-town Minnesota car salesman is bursting at the seams with debt... but he's got a plan. He's going to hire two thugs to kidnap his wife in a scheme to collect a hefty ransom from his wealthy father-in-law.",
        backdrop_path: "/747dgDfL5d8esobk7h4odaOFhUq.jpg",
        poster_path: "/rt7cpEr1uP6RTZykBFhBTcRaKvG.jpg",
      },
    ];
  }, [library.isLoaded, savedMovies, spotlightGlobalMovies, trendingSettled]);

  const activeIndex = spotlightIndex % (spotlightCandidates.length || 1);
  const spotlightMovie = spotlightCandidates[activeIndex] || null;

  const spotlightMode = React.useMemo<"spotlight" | "watchlist" | "watched">(() => {
    if (!spotlightMovie) return "spotlight";
    if (savedMovies.some((m) => isSameMedia(m, spotlightMovie))) return "watchlist";
    if (watchedMovies.some((m) => isSameMedia(m, spotlightMovie))) return "watched";
    return "spotlight";
  }, [spotlightMovie, savedMovies, watchedMovies]);

  // Live library status lookup for featured spotlight title (composite media_type + tmdb_id)
  const spotlightLibraryEntry = React.useMemo(() => {
    if (!spotlightMovie || !library.movies) return null;
    return library.movies.find((m) => isSameMedia(m, spotlightMovie)) || null;
  }, [spotlightMovie, library.movies]);

  const isSpotlightInWatchlist = Boolean(
    spotlightLibraryEntry &&
      (spotlightLibraryEntry.status === "want" || spotlightLibraryEntry.status === "watching")
  );
  const isSpotlightWatched = spotlightLibraryEntry?.status === "watched";
  const isSpotlightFavorite = Boolean(spotlightLibraryEntry?.is_favorite);
  const spotlightUserRating =
    typeof spotlightLibraryEntry?.rating === "number" && spotlightLibraryEntry.rating > 0
      ? spotlightLibraryEntry.rating
      : null;

  // Watchlist interaction using composite (media_type, tmdb_id) identity
  const handleToggleWatchlist = React.useCallback(
    async (movie: Movie) => {
      const id = movie.tmdb_id || movie.id;
      const mediaType = getMediaType(movie);
      const isAlreadySaved = (library.movies || []).some(
        (m) => isSameMedia(m, movie) && (m.status === "want" || m.status === "watching")
      );

      if (isAlreadySaved) {
        const res = await library.removeFromWatchlist(id, mediaType);
        if (res.ok) {
          setToastMessage(`Removed "${movie.title}" from your Watchlist`);
        }
      } else {
        const res = await library.addToWatchlist(movie);
        if (res.ok) {
          setToastMessage(`Added "${movie.title}" to your Watchlist`);
        }
      }
    },
    [library]
  );

  // Favorite interaction with verified feedback toast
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

  // Watched & Personal Rating toggle workflow (composite media_type + tmdb_id identity)
  const handleToggleWatchedIcon = React.useCallback(
    async (movie: Movie) => {
      const id = movie.tmdb_id || movie.id;
      const mediaType = getMediaType(movie);
      const existing = (library.movies || []).find((m) => isSameMedia(m, movie));
      if (existing?.status === "watched") {
        const res = await library.updateStatus(id, "want", undefined, mediaType);
        if (res.ok) {
          setToastMessage(`Removed "${movie.title}" from Watched`);
        }
        return;
      }
      setRatingModalMovie(existing ? { ...movie, ...existing } : movie);
      setIsRatingModalOpen(true);
    },
    [library]
  );

  const handleUnmarkWatched = React.useCallback(
    async (movie: Movie) => {
      const id = movie.tmdb_id || movie.id;
      const mediaType = getMediaType(movie);
      setIsRatingModalOpen(false);
      const res = await library.updateStatus(id, "want", undefined, mediaType);
      if (res.ok) {
        setToastMessage(`Removed "${movie.title}" from Watched`);
      }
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
            ? `Screening logged for "${movie.title}" • Rated ${rating.toFixed(1)}/10`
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
      if (res.ok) {
        setToastMessage(`Marked "${movie.title}" as Watched`);
      }
    },
    [library]
  );

  const handleDiscoverMore = React.useCallback(() => {
    const el = document.getElementById("section-next-great-watch");
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    } else {
      router.push("/discover");
    }
  }, [router]);

  return (
    <AppShell>
      {/* 1. CINEMA SPOTLIGHT HERO BANNER (Full-Bleed, Multi-Film Carousel) */}
      <CinemaSpotlightHero
        movie={spotlightMovie}
        movies={spotlightCandidates}
        currentIndex={activeIndex}
        onSelectIndex={(idx) => setSpotlightIndex(idx)}
        onNextMovie={() =>
          setSpotlightIndex((prev) => (prev + 1) % spotlightCandidates.length)
        }
        onPrevMovie={() =>
          setSpotlightIndex(
            (prev) => (prev - 1 + spotlightCandidates.length) % spotlightCandidates.length
          )
        }
        mode={spotlightMode}
        greeting={timeGreeting}
        userName={greetingName}
        isWatchlist={isSpotlightInWatchlist}
        isWatched={isSpotlightWatched}
        isFavorite={isSpotlightFavorite}
        userRating={spotlightUserRating}
        onOpenDetail={handleOpenDetail}
        onToggleWatchlist={handleToggleWatchlist}
        onMarkWatchedRequest={handleToggleWatchedIcon}
        onToggleFavorite={handleToggleFavorite}
        onDiscoverMore={handleDiscoverMore}
      />

      {/* 2. PERSONAL CINEMA SECTIONS (Strictly Recently Watched + Because You Watched) */}
      <div className="w-full max-w-[1920px] mx-auto px-4 sm:px-6 lg:px-12 pb-10 -mt-10 sm:-mt-12 pt-0 space-y-10 sm:space-y-12 select-none relative z-20">
        {watchedMovies.length === 0 && dashboardState === "new_user" && (
          <div className="rounded-2xl bg-card/85 glass-rim p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <h2 className="font-heading text-lg font-bold text-foreground">
                Start Your Personal Feed
              </h2>
              <p className="text-xs sm:text-sm text-muted-foreground max-w-xl">
                Mark a film as watched or save a favorite to unlock your Recently Watched shelf and tailored Because You Watched recommendations.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <Link
                href="/discover"
                className="h-9 px-4 rounded-full bg-primary text-primary-foreground text-xs font-semibold inline-flex items-center gap-1.5 hover:brightness-110 transition whitespace-nowrap"
              >
                <Compass className="w-3.5 h-3.5" />
                <span>Explore Movies</span>
              </Link>
              <button
                type="button"
                onClick={() => window.dispatchEvent(new Event("open-quick-add"))}
                className="h-9 px-4 rounded-full bg-secondary hover:bg-accent text-foreground text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Quick Add</span>
              </button>
            </div>
          </div>
        )}

        {/* Continue Watching (Movies & TV Series in progress) */}
        {watchingItems.length > 0 && (
          <section aria-label="Continue Watching" data-testid="dashboard-continue-watching" className="space-y-4">
            <div className="flex items-end justify-between gap-4">
              <div>
                <h2 className="font-heading text-xl sm:text-2xl font-bold tracking-tight text-foreground">
                  Continue Watching
                </h2>
                <p className="text-xs sm:text-sm text-muted-foreground">
                  Pick up where you left off across movies and TV series.
                </p>
              </div>
              <Link href="/library?tab=watchlist" className="text-xs font-medium text-muted-foreground hover:text-foreground transition shrink-0">
                View Library
              </Link>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
              {watchingItems.slice(0, 6).map((item, idx) => (
                <MoviePosterCard
                  key={getCompositeKey(item)}
                  movie={item}
                  variant="grid"
                  shape="poster"
                  index={idx}
                  editorialDashboard
                  enableWatchedAction
                  onOpenDetail={handleOpenDetail}
                  onToggleWatchlist={handleToggleWatchlist}
                  onToggleWatched={handleToggleWatchedIcon}
                  onToggleFavorite={handleToggleFavorite}
                />
              ))}
            </div>
          </section>
        )}

        {/* Recently Added (includes saved Movies & TV Series) */}
        {recentlyAddedItems.length > 0 && (
          <section aria-label="Recently Added" data-testid="dashboard-recently-added" className="space-y-4">
            <div className="flex items-end justify-between gap-4">
              <div>
                <h2 className="font-heading text-xl sm:text-2xl font-bold tracking-tight text-foreground">
                  Recently Added
                </h2>
                <p className="text-xs sm:text-sm text-muted-foreground">
                  Latest movies and TV series saved to your watchlist.
                </p>
              </div>
              <Link href="/library?tab=watchlist" className="text-xs font-medium text-muted-foreground hover:text-foreground transition shrink-0">
                View All
              </Link>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
              {recentlyAddedItems.slice(0, 6).map((item, idx) => (
                <MoviePosterCard
                  key={getCompositeKey(item)}
                  movie={item}
                  variant="grid"
                  shape="poster"
                  index={idx}
                  editorialDashboard
                  enableWatchedAction
                  onOpenDetail={handleOpenDetail}
                  onToggleWatchlist={handleToggleWatchlist}
                  onToggleWatched={handleToggleWatchedIcon}
                  onToggleFavorite={handleToggleFavorite}
                />
              ))}
            </div>
          </section>
        )}

        {/* Personal Section 1: Recently Watched */}
        {(dashboardState === "watched_only" || dashboardState === "established") && (
          <RecentlyWatchedSection
            movies={watchedMovies}
            onOpenDetail={handleOpenDetail}
            onToggleWatchlist={handleToggleWatchlist}
            onToggleWatched={handleToggleWatchedIcon}
            onToggleFavorite={handleToggleFavorite}
          />
        )}

        {/* Personal Section 2: Because You Watched */}
        {dashboardState !== "new_user" && (
          <BecauseYouWatchedSection
            movies={library.movies}
            onOpenDetail={handleOpenDetail}
            onToggleWatchlist={handleToggleWatchlist}
            onToggleWatched={handleToggleWatchedIcon}
            onToggleFavorite={handleToggleFavorite}
          />
        )}
      </div>

      {/* 3. PERSONAL CINEASTE RATING MODAL */}
      <MovieRatingModal
        movie={ratingModalMovie}
        isOpen={isRatingModalOpen}
        onClose={() => setIsRatingModalOpen(false)}
        onSaveRating={handleSaveRating}
        onSkipRating={handleSkipRating}
        onUnmarkWatched={handleUnmarkWatched}
      />

      {/* 4. PERSONALIZATION ONBOARDING & DISCOVERY CAPTURE */}
      <OnboardingModal
        isOpen={isOnboardingOpen}
        onClose={() => {
          setIsOnboardingOpen(false);
          setOnboardingDone(true);
        }}
        onComplete={(addedCount) => {
          setOnboardingDone(true);
          setToastMessage(
            addedCount > 0
              ? `Saved preferences and added ${addedCount} film${addedCount > 1 ? "s" : ""} to Watchlist`
              : "Your cinema taste profile is saved"
          );
        }}
      />

      <DiscoveryCaptureDialog
        isOpen={isCaptureOpen}
        onClose={() => setIsCaptureOpen(false)}
      />

      {/* 4. WATCHLIST & RATING FLOATING TOAST */}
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
