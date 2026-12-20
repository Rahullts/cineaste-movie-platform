"use client";

import * as React from "react";
import Link from "next/link";
import {
  Clapperboard,
  Film,
  Award,
  Compass,
  ArrowRight,
  TrendingUp,
  ChevronRight,
} from "lucide-react";
import { MoviePosterCard } from "@/components/movie-poster-card";
import { PosterCarousel } from "@/components/dashboard/poster-carousel";
import { tmdbFetch } from "@/lib/tmdb-service";
import { cn } from "@/lib/utils";
import type { Movie } from "@/types";

interface YourNextGreatWatchSectionProps {
  onOpenDetail: (movie: Movie) => void;
  onToggleWatchlist: (movie: Movie) => void;
  onToggleWatched: (movie: Movie) => void;
  onToggleFavorite: (movie: Movie) => void;
}

type CategoryKey = "trending" | "acclaimed" | "gems" | "popular";

interface CategoryConfig {
  key: CategoryKey;
  label: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  payload: Record<string, any>;
  viewAllHref: string;
}

const CATEGORIES: CategoryConfig[] = [
  {
    key: "trending",
    label: "Trending Now",
    icon: TrendingUp,
    payload: { action: "trending", window: "week", page: 1 },
    viewAllHref: "/discover?filter=trending",
  },
  {
    key: "acclaimed",
    label: "Critically Acclaimed",
    icon: Award,
    payload: { action: "discover", sort_by: "vote_average.desc", min_votes: 1500, page: 1 },
    viewAllHref: "/discover?sort=vote_average.desc",
  },
  {
    key: "gems",
    label: "Hidden Gems",
    icon: Compass,
    payload: { action: "discover", sort_by: "vote_average.desc", min_votes: 400, max_votes: 1600, page: 1 },
    viewAllHref: "/discover?category=hidden_gems",
  },
  {
    key: "popular",
    label: "Popular Picks",
    icon: Film,
    payload: { action: "discover", sort_by: "popularity.desc", page: 1 },
    viewAllHref: "/discover?sort=popularity.desc",
  },
];

export function YourNextGreatWatchSection({
  onOpenDetail,
  onToggleWatchlist,
  onToggleWatched,
  onToggleFavorite,
}: YourNextGreatWatchSectionProps) {
  const [activeCategory, setActiveCategory] = React.useState<CategoryKey>("trending");
  const tabsRef = React.useRef<HTMLDivElement>(null);
  const [canScrollTabsRight, setCanScrollTabsRight] = React.useState(false);

  const checkTabsOverflow = React.useCallback(() => {
    const el = tabsRef.current;
    if (!el) return;
    setCanScrollTabsRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 8);
  }, []);

  React.useEffect(() => {
    checkTabsOverflow();
    window.addEventListener("resize", checkTabsOverflow);
    return () => window.removeEventListener("resize", checkTabsOverflow);
  }, [checkTabsOverflow]);

  const [cache, setCache] = React.useState<Record<CategoryKey, Movie[]>>({
    trending: [],
    acclaimed: [],
    gems: [],
    popular: [],
  });
  const [loadingMap, setLoadingMap] = React.useState<Record<CategoryKey, boolean>>({
    trending: false,
    acclaimed: false,
    gems: false,
    popular: false,
  });

  const activeConfig = CATEGORIES.find((c) => c.key === activeCategory) || CATEGORIES[0];
  const activeMovies = cache[activeCategory] || [];
  const isLoading = loadingMap[activeCategory];

  // Fetch active category movies if not cached
  React.useEffect(() => {
    let cancelled = false;

    if (cache[activeCategory].length > 0) return;

    setLoadingMap((prev) => ({ ...prev, [activeCategory]: true }));

    tmdbFetch(activeConfig.payload)
      .then((res) => {
        if (!cancelled && res.results && res.results.length > 0) {
          // Strict portrait poster filter so 2:3 cards never show cropped landscape backdrops
          const valid = res.results.filter((m) => Boolean(m.poster_path));
          setCache((prev) => ({ ...prev, [activeCategory]: valid.slice(0, 16) }));
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) {
          setLoadingMap((prev) => ({ ...prev, [activeCategory]: false }));
        }
      });

    return () => {
      cancelled = true;
    };
  }, [activeCategory, activeConfig]);

  // Background pre-fetch of remaining tabs for instant switching
  React.useEffect(() => {
    const prefetch = async () => {
      for (const cat of CATEGORIES) {
        if (cat.key !== "trending") {
          try {
            const res = await tmdbFetch(cat.payload);
            if (res.results && res.results.length > 0) {
              const valid = res.results.filter((m) => Boolean(m.poster_path));
              setCache((prev) => ({
                ...prev,
                [cat.key]: prev[cat.key].length > 0 ? prev[cat.key] : valid.slice(0, 16),
              }));
            }
          } catch {}
        }
      }
    };
    const timer = setTimeout(prefetch, 1200);
    return () => clearTimeout(timer);
  }, []);

  return (
    <section
      id="section-next-great-watch"
      aria-label="Your Next Great Watch"
      className="space-y-2.5 sm:space-y-3 w-full select-none"
    >
      {/* Unified Editorial Section Header (beta.cno.to Accent Bar Rhythm) */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 sm:gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="section-accent-bar" aria-hidden="true" />
            <h2 className="font-heading text-lg sm:text-xl md:text-[1.4rem] font-bold tracking-[-0.02em] leading-snug text-foreground">
              {activeCategory === "trending" ? "Top 10 Trending This Week" : "Your Next Great Watch"}
            </h2>
          </div>
          <p className="text-xs sm:text-[13px] text-muted-foreground font-normal mt-0.5 pl-3.5">
            {activeCategory === "trending"
              ? "Widescreen picks drawing the strongest momentum right now."
              : "Curated films ready to save to your personal cinema."}
          </p>
        </div>

        <Link
          href={activeConfig.viewAllHref}
          className="text-[13px] text-foreground/80 hover:text-primary font-semibold transition inline-flex items-center gap-1.5 group self-start sm:self-auto shrink-0"
        >
          <span>View Catalog</span>
          <ArrowRight className="w-3.5 h-3.5 stroke-[1.9] group-hover:translate-x-0.5 transition-transform" />
        </Link>
      </div>

      {/* Category Switcher Tabs (Borderless Warm Tonal Pills) */}
      <div className="relative">
        <div
          ref={tabsRef}
          onScroll={checkTabsOverflow}
          className="flex items-center sm:flex-wrap gap-2 overflow-x-auto sm:overflow-visible no-scrollbar py-0.5 pr-8 sm:pr-0"
        >
          {CATEGORIES.map((cat) => {
            const isActive = cat.key === activeCategory;
            const Icon = cat.icon;
            return (
              <button
                key={cat.key}
                type="button"
                onClick={() => setActiveCategory(cat.key)}
                className={cn(
                  "h-9 px-4 rounded-full text-xs tracking-[-0.01em] inline-flex items-center gap-2 transition shrink-0 cursor-pointer whitespace-nowrap",
                  isActive
                    ? "bg-primary text-primary-foreground font-semibold shadow-sm"
                    : "bg-secondary hover:bg-accent text-muted-foreground hover:text-foreground font-medium"
                )}
              >
                <Icon
                  className={cn("w-3.5 h-3.5", isActive ? "text-primary-foreground" : "text-muted-foreground")}
                  strokeWidth={1.85}
                />
                <span>{cat.label}</span>
              </button>
            );
          })}
        </div>
        {canScrollTabsRight && (
          <div className="sm:hidden pointer-events-none absolute right-0 top-0 bottom-0 w-12 bg-gradient-to-l from-background via-background/85 to-transparent flex items-center justify-end">
            <button
              type="button"
              aria-label="Scroll discovery categories right"
              onClick={() => tabsRef.current?.scrollBy({ left: 160, behavior: "smooth" })}
              className="pointer-events-auto w-7 h-7 rounded-full bg-card text-foreground grid place-items-center shadow-md cursor-pointer"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Alternating Shelf Geometry: 16:9 Top-10 Widescreen vs 2:3 Portrait Poster */}
      {isLoading && activeMovies.length === 0 ? (
        <div className="flex items-start gap-3.5 sm:gap-4 overflow-hidden py-1">
          {Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className={cn(
                "shrink-0 space-y-2.5 animate-pulse",
                activeCategory === "trending" || activeCategory === "popular"
                  ? "w-[268px] sm:w-[304px]"
                  : "w-[150px] sm:w-[170px] md:w-[182px] lg:w-[190px] xl:w-[202px]"
              )}
            >
              <div
                className={cn(
                  "w-full rounded-2xl bg-elevated",
                  activeCategory === "trending" || activeCategory === "popular"
                    ? "aspect-[16/9]"
                    : "aspect-[2/3]"
                )}
              />
              <div className="h-3.5 w-3/4 rounded bg-elevated" />
            </div>
          ))}
        </div>
      ) : activeCategory === "trending" || activeCategory === "popular" ? (
        <PosterCarousel>
          {activeMovies.slice(0, activeCategory === "trending" ? 10 : 14).map((movie, idx) => {
            const mId = movie.tmdb_id || movie.id;
            const artPath = movie.backdrop_path || movie.poster_path;
            const artUrl = artPath
              ? `/api/image?path=${encodeURIComponent(artPath)}&w=780`
              : null;
            const year = movie.release_date ? movie.release_date.slice(0, 4) : "";
            return (
              <div
                key={mId}
                className="shrink-0 w-[272px] sm:w-[308px] group space-y-2"
              >
                <button
                  type="button"
                  onClick={() => onOpenDetail(movie)}
                  className="relative block w-full aspect-[16/9] rounded-2xl overflow-hidden bg-elevated glass-rim cursor-pointer text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
                >
                  {artUrl && (
                    <img
                      src={artUrl}
                      alt={movie.title}
                      loading={idx < 5 ? "eager" : "lazy"}
                      className="w-full h-full object-cover object-center transition-transform duration-500 ease-out group-hover:scale-[1.06]"
                    />
                  )}
                  <div className="absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-black/50 to-transparent pointer-events-none" />
                </button>
                <div className="flex items-center gap-2.5 px-1">
                  {activeCategory === "trending" && (
                    <span className="font-heading text-2xl font-black leading-none text-foreground/25 tabular-nums select-none">
                      {idx + 1}
                    </span>
                  )}
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-foreground group-hover:text-primary transition-colors truncate">
                      {movie.title}
                    </p>
                    <p className="text-[11px] text-muted-foreground tabular-nums truncate">
                      {year || "Cinema"}
                      {movie.original_language ? ` · ${movie.original_language.toUpperCase()}` : ""}
                    </p>
                  </div>
                </div>
              </div>
            );
          })}
        </PosterCarousel>
      ) : (
        <PosterCarousel>
          {activeMovies.map((movie, idx) => (
            <MoviePosterCard
              key={movie.tmdb_id || movie.id}
              movie={movie}
              variant="carousel"
              shape="poster"
              index={idx}
              editorialDashboard={true}
              strictRatingSource={true}
              enableWatchedAction={true}
              prioritize={idx < 8}
              onOpenDetail={onOpenDetail}
              onToggleWatchlist={onToggleWatchlist}
              onToggleWatched={onToggleWatched}
              onToggleFavorite={onToggleFavorite}
            />
          ))}
        </PosterCarousel>
      )}
    </section>
  );
}
