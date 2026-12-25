"use client";

import * as React from "react";
import { Globe2, Sparkles, Star, X } from "lucide-react";
import {
  DiscoverActionIcons,
  DiscoverArtwork,
} from "@/components/discover/discover-cinema-shared";
import { useUser } from "@/lib/user-context";
import {
  dismissRecommendationKey,
  loadRecommendationSignals,
} from "@/lib/recommendation-signals";
import { getVerifiedExternalRatings } from "@/lib/external-ratings";
import { useExternalRatingsMap } from "@/lib/use-external-ratings";
import { getCompositeKey } from "@/lib/media-identity";
import { cn, formatYear } from "@/lib/utils";
import type { DiscoverRecommendationsResponse } from "@/lib/recommendation-server";
import type { ScoredRecommendation } from "@/lib/recommendation-engine";
import type { Movie } from "@/types";

type RecTabId = "personalized" | "regional" | "international" | "gems";

const REC_TABS: Array<{ id: RecTabId; label: string; subtitle: string }> = [
  {
    id: "personalized",
    label: "For Your Taste",
    subtitle: "Hybrid picks weighted by genres, themes, languages, and saved signals — zero ratings required.",
  },
  {
    id: "regional",
    label: "Regional Cinema",
    subtitle: "Balanced picks across Tamil, Malayalam, Telugu, Kannada, Hindi, and Bengali cinema.",
  },
  {
    id: "international",
    label: "International",
    subtitle: "Korean, Japanese, Spanish, French, German, and Chinese cinema echoing your taste profile.",
  },
  {
    id: "gems",
    label: "Hidden Gems",
    subtitle: "High-quality, lower-vote-count discoveries calibrated for regional and independent cinema.",
  },
];

export interface DiscoverRecommendationBandProps {
  watchlistMap: Record<string, Movie>;
  libraryMap: Record<string, Movie>;
  onOpenDetail: (movie: Movie) => void;
  onToggleWatchlist: (movie: Movie) => void;
  onToggleFavorite: (movie: Movie) => void;
}

export function DiscoverRecommendationBand({
  watchlistMap,
  libraryMap,
  onOpenDetail,
  onToggleWatchlist,
  onToggleFavorite,
}: DiscoverRecommendationBandProps) {
  const { user, isAuthenticated } = useUser();
  const [activeTab, setActiveTab] = React.useState<RecTabId>("personalized");
  const [bundle, setBundle] = React.useState<DiscoverRecommendationsResponse | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [dismissedKeys, setDismissedKeys] = React.useState<string[]>([]);

  React.useEffect(() => {
    setDismissedKeys(loadRecommendationSignals(user?.id).dismissed);
  }, [user?.id]);

  // Build non-intrusive user behavior signals (Watchlist = intent, Favorite = strong positive)
  const ownedKeys = React.useMemo(
    () => Object.keys(libraryMap || {}).slice(0, 150),
    [libraryMap]
  );

  React.useEffect(() => {
    let cancelled = false;
    setLoading(true);
    const stored = loadRecommendationSignals(user?.id);

    const genreAffinities: Record<number, number> = {};
    const languageAffinities: Record<string, number> = {};
    const watchedKeys: string[] = [];
    const watchlistKeys: string[] = [];
    const favoriteKeys: string[] = [];
    const ratingMap: Record<string, number> = {};
    for (const m of Object.values(libraryMap || {})) {
      const ck = getCompositeKey(m);
      const userRating = Number((m as any).user_rating ?? (m as any).rating ?? 0);
      if (Number.isFinite(userRating) && userRating > 0 && userRating <= 10) {
        ratingMap[ck] = userRating;
      }
      if (m.is_favorite) favoriteKeys.push(ck);
      if (m.status === "watched") watchedKeys.push(ck);
      else watchlistKeys.push(ck);

      // Weight strictly by sentiment: Favorites strong positive, low explicit ratings negative,
      // unrated watched neutral/mild history, watchlist = intention (never proof of liking).
      const w = m.is_favorite
        ? 3
        : userRating >= 8
          ? 2.8
          : userRating > 0 && userRating < 5.5
            ? -1.2
            : m.status === "watched"
              ? 1.0
              : 0.65;
      for (const gid of m.genre_ids || []) {
        if (typeof gid === "number") genreAffinities[gid] = (genreAffinities[gid] || 0) + w;
      }
      const lc = String(m.original_language || "").toLowerCase().trim();
      if (lc) languageAffinities[lc] = (languageAffinities[lc] || 0) + w;
    }

    const hasCustomLangs =
      isAuthenticated ||
      (user?.favorite_languages || []).some((l) => l.toLowerCase() !== "en" && l.toLowerCase() !== "english");
    fetch("/api/recommendations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mode: "discover",
        excludeOwnedKeys: ownedKeys,
        userSignals: {
          preferredLanguages: hasCustomLangs ? user?.favorite_languages || [] : [],
          preferredGenres: isAuthenticated ? user?.favorite_genres || [] : [],
          watchedKeys: watchedKeys.slice(0, 120),
          watchlistKeys: watchlistKeys.slice(0, 120),
          favoriteKeys: favoriteKeys.slice(0, 80),
          ratingMap,
          trailerKeys: stored.trailers,
          searchTerms: stored.searches,
          dismissedKeys: stored.dismissed,
          detailVisitCounts: stored.visits,
          genreAffinities,
          languageAffinities,
          watchRegion: "IN",
        },
      }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: DiscoverRecommendationsResponse | null) => {
        if (!cancelled && data) setBundle(data);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
    // Re-fetch only when explicit preferences or user ID change (keeps Discover snappy!)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, (user?.favorite_languages || []).join(","), (user?.favorite_genres || []).join(",")]);

  const tabItems = React.useMemo<ScoredRecommendation[]>(() => {
    if (!bundle) return [];
    const dis = new Set(dismissedKeys);
    const list =
      activeTab === "regional"
        ? bundle.regionalDiscoveries
        : activeTab === "international"
          ? bundle.internationalMatches
          : activeTab === "gems"
            ? bundle.hiddenGems
            : bundle.personalizedPicks;
    return (list || []).filter((r) => !dis.has(r.key));
  }, [bundle, activeTab, dismissedKeys]);

  const moviesForRatings = React.useMemo(() => tabItems.map((r) => r.item), [tabItems]);
  const { enrichMovie } = useExternalRatingsMap(moviesForRatings);

  const activeMeta = REC_TABS.find((t) => t.id === activeTab) || REC_TABS[0];

  const handleDismiss = React.useCallback(
    (compositeKey: string) => {
      dismissRecommendationKey(compositeKey, user?.id);
      setDismissedKeys((prev) => (prev.includes(compositeKey) ? prev : [compositeKey, ...prev]));
    },
    [user?.id]
  );

  if (!loading && (!bundle || bundle.personalizedPicks.length === 0)) return null;

  return (
    <section
      id="discover-hybrid-recommendations"
      data-testid="discover-hybrid-rec-band"
      aria-label="Recommended For You"
      className="space-y-6 py-4"
    >
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 text-[10.5px] font-semibold uppercase tracking-[0.2em] text-[#34D399]">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Cineaste Hybrid Intelligence</span>
          </div>
          <h2 className="font-heading text-2xl sm:text-3xl font-bold tracking-tight text-[#F4F5F7]">
            Discover Beyond the Usual
          </h2>
          <p className="text-xs sm:text-sm text-[#8B94A8] max-w-2xl">
            {activeMeta.subtitle}
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Recommendation categories"
          className="flex flex-wrap items-center gap-2"
        >
          {REC_TABS.map((tab) => {
            const on = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={on}
                data-testid={`discover-rec-tab-${tab.id}`}
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  "rounded-full px-4 py-2 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap",
                  on
                    ? "bg-[#F4F5F7] text-[#07090E] font-semibold"
                    : "bg-[#111520] text-[#9AA2B2] hover:bg-[#191F2E] hover:text-[#F4F5F7]"
                )}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {loading && !bundle ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="aspect-[2/3] rounded-2xl bg-[#0E121B] animate-pulse" />
          ))}
        </div>
      ) : tabItems.length > 0 ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5">
          {tabItems.slice(0, 8).map((rec) => {
            const item = enrichMovie(rec.item);
            const ck = getCompositeKey(item);
            const imdb = getVerifiedExternalRatings(item).imdb;
            const yr = formatYear(item.release_date || item.first_air_date);

            return (
              <article
                key={`${activeTab}-${rec.key}`}
                data-testid="discover-rec-card"
                onClick={(e) => {
                  if ((e.target as HTMLElement)?.closest("button")) return;
                  onOpenDetail(item);
                }}
                className="group cursor-pointer flex flex-col gap-2.5"
              >
                <div className="relative aspect-[2/3] rounded-2xl overflow-hidden bg-[#0E121B] shadow-[0_18px_40px_-16px_rgba(0,0,0,0.92)]">
                  <DiscoverArtwork movie={item} aspect="poster" showOverlay={false} />

                  <div className="pointer-events-none absolute top-2.5 left-2.5 z-10 flex items-center gap-1.5">
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#07090E]/82 backdrop-blur-md px-2.5 py-0.5 text-[10px] font-semibold text-[#F4F5F7]">
                      {rec.isIndianRegional || activeTab === "international" ? (
                        <Globe2 className="w-2.5 h-2.5 text-[#D8BE94]" />
                      ) : null}
                      {rec.languageLabel}
                    </span>
                  </div>

                  <DiscoverActionIcons
                    movie={item}
                    inWatchlist={Boolean(watchlistMap[ck])}
                    inFavorite={Boolean(libraryMap[ck]?.is_favorite)}
                    onToggleWatchlist={onToggleWatchlist}
                    onToggleFavorite={onToggleFavorite}
                    className="absolute top-2 right-2 z-20"
                  />

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDismiss(rec.key);
                    }}
                    aria-label={`Dismiss ${item.title}`}
                    title="Not interested"
                    className="absolute bottom-2.5 right-2.5 z-20 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 w-7 h-7 rounded-full bg-[#07090E]/85 text-[#D5D0C6] hover:text-white grid place-items-center transition cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="px-0.5 space-y-0.5">
                  <h4 className="text-[13.5px] font-bold text-[#F4F5F7] leading-snug line-clamp-1 group-hover:text-white">
                    {item.title}
                  </h4>
                  <div className="flex items-center justify-between gap-2 text-[11px] text-[#8B94A8] tabular-nums">
                    <span className="truncate">
                      {yr || "Cinema"} · {rec.languageLabel}
                    </span>
                    {imdb && (
                      <span className="shrink-0 inline-flex items-center gap-1 font-bold text-[#F4F5F7]">
                        <Star className="h-3 w-3 text-[#F5B942]" fill="currentColor" />
                        {imdb.scoreText}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-[#34D399]/90 leading-snug line-clamp-1">
                    {rec.reason}
                  </p>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="rounded-2xl bg-[#0E121B] px-6 py-8 text-xs text-[#8B94A8]">
          All titles in this tab are already saved or dismissed. Switch tabs to explore more cinema.
        </div>
      )}
    </section>
  );
}
