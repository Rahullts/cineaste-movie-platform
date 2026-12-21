"use client";

import * as React from "react";
import { Bookmark, Check, ChevronLeft, ChevronRight, Film, Heart, Info, Plus, Calendar, Star } from "lucide-react";
import { ProxiedImage } from "@/components/ui/proxied-image";
import { TMDB_GENRES } from "@/lib/constants/tmdb-genres";
import { filterSafePublicMovies } from "@/lib/content-safety";
import { getVerifiedExternalRatings } from "@/lib/external-ratings";
import { formatYear, cn } from "@/lib/utils";
import type { Movie } from "@/types";

const GENRE_NAME_MAP = new Map<number, string>(TMDB_GENRES.map((g) => [g.id, g.name]));

export function resolvePinGenres(movie: Movie, max = 2): string[] {
  if (Array.isArray(movie.genres) && movie.genres.length > 0) {
    return movie.genres
      .slice(0, max)
      .map((g: any) => (typeof g === "string" ? g : g?.name))
      .filter(Boolean);
  }
  const ids = (movie as any)?.genre_ids;
  if (Array.isArray(ids) && ids.length > 0) {
    return ids
      .slice(0, max)
      .map((id: number) => GENRE_NAME_MAP.get(id))
      .filter((name): name is string => Boolean(name));
  }
  return [];
}

export interface PinterestPinItem {
  movie: Movie;
  kicker?: string;
  anchorReason?: string;
}

interface PinterestPinCardProps {
  movie: Movie;
  index: number;
  kicker?: string;
  anchorReason?: string;
  isWatchlist: boolean;
  isFavorite: boolean;
  onOpenDetail: (movie: Movie) => void;
  onToggleWatchlist: (movie: Movie) => void;
  onToggleFavorite: (movie: Movie) => void;
}

/**
 * Single Pinterest-style cinema pin:
 * - Preserves normal 2:3 uncropped portrait movie posters (never circular or arch)
 * - Uses natural 16:10 landscape backdrop stills sparingly for rhythm when backdrop_path exists
 * - Varies pin footer density organically so columns stagger like a real Pinterest moodboard
 * - Zero borders, zero 3D tilt, semantic <article> with independent action controls
 */
function PinterestPinCard({
  movie,
  index,
  kicker,
  anchorReason,
  isWatchlist,
  isFavorite,
  onOpenDetail,
  onToggleWatchlist,
  onToggleFavorite,
}: PinterestPinCardProps) {
  const tmdbId = movie.tmdb_id || movie.id;
  const year = formatYear(movie.release_date);
  const genres = resolvePinGenres(movie, 2);
  const { imdb, letterboxd } = getVerifiedExternalRatings(movie);
  const imdbScore = imdb !== null ? imdb.toFixed(1) : null;
  const letterboxdScore = letterboxd !== null ? letterboxd.toFixed(1) : null;

  const posterUrl = movie.poster_path
    ? movie.poster_path.startsWith("http")
      ? movie.poster_path
      : `/api/image?path=${encodeURIComponent(movie.poster_path)}&w=342`
    : null;

  const backdropUrl = movie.backdrop_path
    ? movie.backdrop_path.startsWith("http")
      ? movie.backdrop_path
      : `/api/image?path=${encodeURIComponent(movie.backdrop_path)}&w=780`
    : null;

  // Rhythm across pins: every 7th pin with a genuine landscape still uses 16:10 editorial still;
  // every ~3rd pin carries a rich curator overview card footer; remaining pins stay pure crisp 2:3 poster + caption.
  const isBackdropStillPin = Boolean(backdropUrl && index > 1 && index % 7 === 4);
  const isNotePin =
    !isBackdropStillPin && Boolean((movie.overview && movie.overview.trim().length > 35) || anchorReason) && (index % 3 === 1 || Boolean(anchorReason));

  const mediaSrc = isBackdropStillPin ? backdropUrl : posterUrl || backdropUrl;

  return (
    <article
      data-testid="movie-card"
      data-movie-id={tmdbId}
      onClick={(e) => {
        if ((e.target as HTMLElement)?.closest("button, a, input")) return;
        onOpenDetail(movie);
      }}
      className={cn(
        "group relative break-inside-avoid mb-4 sm:mb-5 rounded-2xl border-0 cursor-pointer transition-all duration-300",
        isNotePin
          ? "bg-card/85 dark:bg-[#11131C] shadow-[0_12px_32px_-12px_rgba(0,0,0,0.45)] overflow-hidden"
          : "bg-transparent"
      )}
    >
      {/* Visual Artwork Slot + Independent Pin Overlays */}
      <div
        className={cn(
          "relative w-full overflow-hidden bg-elevated border-0",
          isNotePin ? "rounded-t-2xl" : "rounded-2xl shadow-[0_14px_34px_-12px_rgba(0,0,0,0.55)]",
          isBackdropStillPin ? "aspect-[16/10]" : "aspect-[2/3]"
        )}
      >
        <button
          type="button"
          onClick={() => onOpenDetail(movie)}
          aria-label={`Open ${movie.title}${year && year !== "--" ? ` (${year})` : ""}`}
          className="block w-full h-full text-left cursor-pointer focus:outline-none"
        >
          {mediaSrc ? (
            <ProxiedImage
              src={mediaSrc}
              alt={movie.title}
              loading={index < 24 ? "eager" : "lazy"}
              fetchPriority={index < 8 ? "high" : undefined}
              className="block w-full h-full object-cover object-[center_22%] transition-transform duration-500 ease-out group-hover:scale-[1.03]"
              fallback={
                <div className="w-full h-full grid place-items-center bg-elevated text-muted-foreground">
                  <Film className="w-7 h-7 opacity-40" />
                </div>
              }
            />
          ) : (
            <div className="w-full h-full grid place-items-center bg-elevated p-4 text-center text-muted-foreground">
              <div className="space-y-1.5">
                <Film className="w-6 h-6 mx-auto opacity-45" />
                <p className="text-xs font-medium text-foreground line-clamp-2">{movie.title}</p>
              </div>
            </div>
          )}
        </button>

        {/* Subtle Dark Gradient ONLY at bottom on hover or backdrop still pins */}
        <div
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/35 to-transparent transition-opacity duration-200",
            isBackdropStillPin ? "h-28 opacity-95" : "h-20 opacity-0 group-hover:opacity-100"
          )}
        />

        {/* Top-Left Verified Rating Pill (ONLY genuine IMDb/Letterboxd — clean poster art otherwise) */}
        {(imdbScore || letterboxdScore) && (
          <div className="pointer-events-none absolute top-2.5 left-2.5 z-10 flex items-center gap-1.5">
            {imdbScore ? (
              <span
                data-testid="card-rating-badge"
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold tabular-nums bg-black/70 backdrop-blur-md text-amber-300"
              >
                <Star className="w-2.5 h-2.5 fill-current stroke-none" />
                <span>IMDb {imdbScore}</span>
              </span>
            ) : letterboxdScore ? (
              <span
                data-testid="card-rating-badge"
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold tabular-nums bg-black/70 backdrop-blur-md text-white"
              >
                <span>LB {letterboxdScore}</span>
              </span>
            ) : null}
          </div>
        )}

        {/* Desktop Pinterest-Style Top-Right Save Pill + Favorite Heart (Sibling buttons) */}
        <div
          className={cn(
            "hidden md:flex items-center gap-1.5 absolute top-2.5 right-2.5 z-20 transition-opacity duration-200",
            isWatchlist || isFavorite
              ? "opacity-100"
              : "opacity-0 group-hover:opacity-100 group-focus-within:opacity-100"
          )}
        >
          <button
            type="button"
            data-testid="card-favorite-btn"
            onClick={(e) => {
              e.stopPropagation();
              onToggleFavorite(movie);
            }}
            aria-pressed={isFavorite}
            aria-label={isFavorite ? "Remove from Favorites" : "Add to Favorites"}
            title={isFavorite ? "Favorited" : "Favorite"}
            className={cn(
              "w-8 h-8 rounded-full grid place-items-center transition-all cursor-pointer backdrop-blur-md shadow-md",
              isFavorite
                ? "bg-rose-500 text-white"
                : "bg-black/65 hover:bg-rose-500 text-white"
            )}
          >
            <Heart className={cn("w-3.5 h-3.5", isFavorite && "fill-current")} />
          </button>

          <button
            type="button"
            data-testid="card-watchlist-btn"
            onClick={(e) => {
              e.stopPropagation();
              onToggleWatchlist(movie);
            }}
            aria-pressed={isWatchlist}
            aria-label={isWatchlist ? "Remove from Watchlist" : "Add to Watchlist"}
            className={cn(
              "h-8 px-3 rounded-full inline-flex items-center gap-1 text-[11px] font-semibold transition-all cursor-pointer shadow-md backdrop-blur-md",
              isWatchlist
                ? "bg-white/95 text-[#0A0B0F]"
                : "bg-primary hover:brightness-110 text-primary-foreground"
            )}
          >
            {isWatchlist ? (
              <>
                <Check className="w-3.5 h-3.5 stroke-[2.4]" />
                <span>Saved</span>
              </>
            ) : (
              <>
                <Plus className="w-3.5 h-3.5 stroke-[2.2]" />
                <span>Save</span>
              </>
            )}
          </button>
        </div>

        {/* Backdrop Still Overlay Caption */}
        {isBackdropStillPin && (
          <div className="pointer-events-none absolute inset-x-3 bottom-3 z-10 space-y-0.5 text-white">
            <p className="font-heading font-semibold text-sm leading-snug line-clamp-1">
              {movie.title}
            </p>
            <p className="text-[11px] text-white/80 line-clamp-1">
              {[year !== "--" ? year : null, genres[0]].filter(Boolean).join(" • ")}
            </p>
          </div>
        )}
      </div>

      {/* Footer Outside Image (Staggers Height Organically on Pinterest Note Pins vs Compact Pins) */}
      {!isBackdropStillPin && (
        <div
          className={cn(
            isNotePin ? "p-3 sm:p-3.5 space-y-1.5" : "pt-2.5 px-0.5 space-y-1"
          )}
        >
          {anchorReason && (
            <p className="text-[10px] font-semibold uppercase tracking-wider text-primary truncate">
              {anchorReason}
            </p>
          )}

          <button
            type="button"
            onClick={() => onOpenDetail(movie)}
            className="block w-full text-left cursor-pointer group/title"
          >
            <h3 className="font-heading font-semibold text-[13px] sm:text-sm text-foreground group-hover/title:text-primary transition-colors line-clamp-1 leading-snug">
              {movie.title}
            </h3>
          </button>

          <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground tabular-nums">
            <span>{year !== "--" ? year : "Film"}</span>
            {genres.length > 0 && <span className="truncate">{genres.join(" • ")}</span>}
          </div>

          {isNotePin && movie.overview && (
            <p className="text-[11px] text-muted-foreground/90 leading-relaxed line-clamp-2 pt-0.5">
              {movie.overview}
            </p>
          )}
        </div>
      )}

      {/* Mobile Compact 44x44px Touch Actions */}
      <div
        className={cn(
          "flex md:hidden items-center justify-between gap-1.5",
          isNotePin ? "px-3 pb-2.5" : "pt-1"
        )}
      >
        <button
          type="button"
          data-testid="card-mobile-watchlist-btn"
          onClick={() => onToggleWatchlist(movie)}
          aria-pressed={isWatchlist}
          aria-label={isWatchlist ? "Remove from Watchlist" : "Add to Watchlist"}
          className="flex-1 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg active:scale-95 transition group/mwl"
        >
          <span
            className={cn(
              "w-full h-8 rounded-full grid place-items-center transition-colors",
              isWatchlist
                ? "bg-primary text-primary-foreground"
                : "bg-secondary text-foreground group-hover/mwl:bg-accent"
            )}
          >
            <Bookmark className={cn("w-3.5 h-3.5", isWatchlist && "fill-current")} />
          </span>
        </button>

        <button
          type="button"
          data-testid="card-mobile-favorite-btn"
          onClick={() => onToggleFavorite(movie)}
          aria-pressed={isFavorite}
          aria-label={isFavorite ? "Remove from Favorites" : "Add to Favorites"}
          className="flex-1 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg active:scale-95 transition group/mfv"
        >
          <span
            className={cn(
              "w-full h-8 rounded-full grid place-items-center transition-colors",
              isFavorite
                ? "bg-rose-500/20 text-rose-400"
                : "bg-secondary text-foreground group-hover/mfv:bg-accent"
            )}
          >
            <Heart className={cn("w-3.5 h-3.5", isFavorite && "fill-current")} />
          </span>
        </button>
      </div>
    </article>
  );
}

/**
 * Reusable Multi-Column CSS Masonry Waterfall Grid (Follows MWG css-layout Pattern 8)
 */
export function PinterestMasonryGrid({
  items,
  isLoading,
  watchlistMap,
  libraryMap,
  onOpenDetail,
  onToggleWatchlist,
  onToggleFavorite,
}: {
  items: PinterestPinItem[];
  isLoading?: boolean;
  watchlistMap: Record<number, Movie>;
  libraryMap: Record<number, Movie>;
  onOpenDetail: (movie: Movie) => void;
  onToggleWatchlist: (movie: Movie) => void;
  onToggleFavorite: (movie: Movie) => void;
}) {
  if (isLoading) {
    const skeletonHeights = ["aspect-[2/3]", "aspect-[2/3] pb-14", "aspect-[16/10]", "aspect-[2/3]"];
    return (
      <div className="columns-2 sm:columns-3 md:columns-4 lg:columns-5 xl:columns-6 gap-4 sm:gap-5">
        {Array.from({ length: 18 }).map((_, idx) => (
          <div
            key={idx}
            className={cn(
              "break-inside-avoid mb-4 sm:mb-5 rounded-2xl bg-elevated animate-pulse",
              skeletonHeights[idx % skeletonHeights.length]
            )}
          />
        ))}
      </div>
    );
  }

  return (
    <div
      data-testid="pinterest-masonry-grid"
      className="columns-2 sm:columns-3 md:columns-4 lg:columns-5 xl:columns-6 gap-4 sm:gap-5"
    >
      {items.map((item, idx) => {
        const id = item.movie.tmdb_id || item.movie.id;
        return (
          <PinterestPinCard
            key={id}
            movie={item.movie}
            index={idx}
            kicker={item.kicker}
            anchorReason={item.anchorReason}
            isWatchlist={Boolean(watchlistMap[id])}
            isFavorite={Boolean(libraryMap[id]?.is_favorite)}
            onOpenDetail={onOpenDetail}
            onToggleWatchlist={onToggleWatchlist}
            onToggleFavorite={onToggleFavorite}
          />
        );
      })}
    </div>
  );
}

const INDIAN_REGIONAL_TABS = [
  { label: "All Indian", code: "all" },
  { label: "Tamil", code: "ta" },
  { label: "Hindi", code: "hi" },
  { label: "Malayalam", code: "ml" },
  { label: "Telugu", code: "te" },
  { label: "Kannada", code: "kn" },
  { label: "Bengali", code: "bn" },
  { label: "Marathi", code: "mr" },
];

interface DefaultDiscoverBoardProps {
  personalizedAnchor: Movie | null;
  personalizedRecs: Movie[];
  trendingMovies: Movie[];
  acclaimedMovies: Movie[];
  hiddenGemsMovies: Movie[];
  indianMovies: Movie[];
  indianLang: string;
  onSelectIndianLang: (code: string) => void;
  beyondMovies: Movie[];
  beyondSubtitle: string;
  sciFiMovies: Movie[];
  adrenalineMovies: Movie[];
  comingSoonMovies: Movie[];
  isLoading: boolean;
  isLoadingIndian: boolean;
  watchlistMap: Record<number, Movie>;
  libraryMap: Record<number, Movie>;
  onOpenDetail: (movie: Movie) => void;
  onToggleWatchlist: (movie: Movie) => void;
  onToggleFavorite: (movie: Movie) => void;
  onSelectCategory: (id: string) => void;
}

export function DefaultDiscoverPinterestBoard({
  trendingMovies,
  acclaimedMovies,
  hiddenGemsMovies,
  indianMovies,
  indianLang,
  onSelectIndianLang,
  personalizedRecs,
  comingSoonMovies,
  isLoading,
  isLoadingIndian,
  watchlistMap,
  libraryMap,
  onOpenDetail,
  onToggleWatchlist,
  onToggleFavorite,
}: DefaultDiscoverBoardProps) {
  const trendingStripRef = React.useRef<HTMLDivElement>(null);
  const acclaimedStripRef = React.useRef<HTMLDivElement>(null);
  const gemsStripRef = React.useRef<HTMLDivElement>(null);
  const indianStripRef = React.useRef<HTMLDivElement>(null);
  const comingSoonStripRef = React.useRef<HTMLDivElement>(null);
  const [spotlightCursor, setSpotlightCursor] = React.useState(0);

  const scrollStrip = (ref: React.RefObject<HTMLDivElement | null>, dir: "left" | "right") => {
    ref.current?.scrollBy({ left: dir === "left" ? -520 : 520, behavior: "smooth" });
  };

  const safeTrendingMovies = React.useMemo(() => filterSafePublicMovies(trendingMovies), [trendingMovies]);
  const safeAcclaimedMovies = React.useMemo(() => filterSafePublicMovies(acclaimedMovies), [acclaimedMovies]);
  const safeHiddenGemsMovies = React.useMemo(() => filterSafePublicMovies(hiddenGemsMovies), [hiddenGemsMovies]);
  const safePersonalizedRecs = React.useMemo(() => filterSafePublicMovies(personalizedRecs), [personalizedRecs]);
  const safeIndianMovies = React.useMemo(() => filterSafePublicMovies(indianMovies), [indianMovies]);
  const safeComingSoonMovies = React.useMemo(() => filterSafePublicMovies(comingSoonMovies), [comingSoonMovies]);

  // Minimal full-bleed showcase hero pool (MUBI / Apple TV+ visual stillness)
  const spotlightPool = React.useMemo<Movie[]>(() => {
    const seen = new Set<number>();
    const pool: Movie[] = [];
    for (const m of [
      ...safeAcclaimedMovies,
      ...safePersonalizedRecs,
      ...safeTrendingMovies,
      ...safeHiddenGemsMovies,
    ]) {
      const id = Number(m?.tmdb_id || m?.id);
      if (!id || seen.has(id) || !m.backdrop_path) continue;
      seen.add(id);
      pool.push(m);
      if (pool.length >= 6) break;
    }
    return pool;
  }, [safePersonalizedRecs, safeAcclaimedMovies, safeTrendingMovies, safeHiddenGemsMovies]);

  const activeSpotlight = spotlightPool.length > 0 ? spotlightPool[spotlightCursor % spotlightPool.length] : null;
  const spotlightId = activeSpotlight ? Number(activeSpotlight.tmdb_id || activeSpotlight.id) : 0;
  const spotlightInWatchlist = Boolean(spotlightId && watchlistMap[spotlightId]);
  const spotlightBackdropPrimary = activeSpotlight?.backdrop_path
    ? `/api/image?path=${encodeURIComponent(activeSpotlight.backdrop_path)}&w=1280`
    : null;
  const [heroBackdropSrc, setHeroBackdropSrc] = React.useState<string | null>(spotlightBackdropPrimary);

  React.useEffect(() => {
    setHeroBackdropSrc(spotlightBackdropPrimary);
  }, [spotlightBackdropPrimary]);

  return (
    <div className="space-y-12">
      {/* 1. Full-Bleed Minimal Visual Showcase Hero (Zero clutter, zero eyebrow pills, zero paragraphs) */}
      {isLoading && !activeSpotlight ? (
        <div className="w-full h-[340px] sm:h-[420px] lg:h-[480px] rounded-3xl bg-elevated animate-pulse" />
      ) : activeSpotlight ? (
        <section
          aria-label="Featured Cinema"
          className="relative w-full min-h-[340px] sm:min-h-[420px] lg:min-h-[480px] rounded-3xl overflow-hidden bg-[#1D2432] flex items-end shadow-[0_24px_60px_-20px_rgba(5,8,15,0.6)]"
        >
          {heroBackdropSrc && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={spotlightId}
              src={heroBackdropSrc}
              alt=""
              loading="eager"
              fetchPriority="high"
              onError={() => {
                if (
                  activeSpotlight.backdrop_path &&
                  !heroBackdropSrc.startsWith("https://image.tmdb.org/")
                ) {
                  setHeroBackdropSrc(`https://image.tmdb.org/t/p/w1280${activeSpotlight.backdrop_path}`);
                } else {
                  setHeroBackdropSrc(null);
                }
              }}
              className="absolute inset-0 w-full h-full object-cover object-[center_20%] opacity-92 brightness-[1.06] transition-opacity duration-500"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-r from-[#141923]/78 via-[#141923]/30 to-transparent pointer-events-none" />
          <div className="absolute inset-x-0 bottom-0 h-44 bg-gradient-to-t from-[#141923]/88 via-[#141923]/34 to-transparent pointer-events-none" />

          {/* Subtle right chevron to advance showcase */}
          {spotlightPool.length > 1 && (
            <button
              type="button"
              onClick={() => setSpotlightCursor((c) => (c + 1) % spotlightPool.length)}
              aria-label="Next featured film"
              className="absolute right-4 sm:right-6 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-[#141923]/60 hover:bg-[#141923]/85 backdrop-blur-md text-white/95 hover:text-white grid place-items-center transition cursor-pointer"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          )}

          <div className="relative z-10 w-full p-6 pb-14 sm:p-9 sm:pb-12 lg:p-12 lg:pb-12 flex flex-col items-start gap-3">
            <h1 className="font-heading text-3xl sm:text-5xl font-extrabold tracking-[-0.03em] leading-[1.04] text-white max-w-2xl">
              {activeSpotlight.title}
            </h1>

            <div className="flex items-center gap-2.5 text-xs sm:text-sm text-white/80 tabular-nums">
              {activeSpotlight.release_date && (
                <span>{formatYear(activeSpotlight.release_date)}</span>
              )}
              {typeof activeSpotlight.vote_average === "number" && activeSpotlight.vote_average > 0 && (
                <span className="inline-flex items-center gap-1 font-semibold text-white">
                  <span className="w-1 h-1 rounded-full bg-white/40 mr-1" aria-hidden="true" />
                  <Star className="w-3.5 h-3.5 text-[#FFD60A] fill-[#FFD60A]" />
                  {activeSpotlight.vote_average.toFixed(1)}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => onToggleWatchlist(activeSpotlight)}
                aria-pressed={spotlightInWatchlist}
                className={cn(
                  "h-10 px-5 rounded-full text-xs sm:text-sm font-bold inline-flex items-center gap-2 transition cursor-pointer",
                  spotlightInWatchlist
                    ? "bg-primary text-primary-foreground"
                    : "bg-white text-black hover:bg-white/90"
                )}
              >
                {spotlightInWatchlist ? <Check className="w-4 h-4 stroke-[2.5]" /> : <Bookmark className="w-4 h-4" />}
                <span>{spotlightInWatchlist ? "In Watchlist" : "Watchlist"}</span>
              </button>

              <button
                type="button"
                onClick={() => onOpenDetail(activeSpotlight)}
                className="h-10 px-5 rounded-full bg-white/15 hover:bg-white/25 backdrop-blur-xl text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition cursor-pointer"
              >
                <Info className="w-4 h-4" />
                <span>Details</span>
              </button>
            </div>
          </div>

          {spotlightPool.length > 1 && (
            <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 inline-flex items-center gap-1.5 px-2.5 h-6 rounded-full bg-black/45 backdrop-blur-md">
              {spotlightPool.map((m, idx) => {
                const isSelected = idx === spotlightCursor % spotlightPool.length;
                return (
                  <button
                    key={m.tmdb_id || m.id || idx}
                    type="button"
                    aria-label={`Show featured film ${idx + 1}: ${m.title}`}
                    aria-current={isSelected ? "true" : undefined}
                    onClick={() => setSpotlightCursor(idx)}
                    className="h-4 px-0.5 grid place-items-center cursor-pointer"
                  >
                    <span
                      className={cn(
                        "h-1.5 rounded-full transition-all duration-300 block",
                        isSelected ? "w-5 bg-white" : "w-1.5 bg-white/40 hover:bg-white/70"
                      )}
                    />
                  </button>
                );
              })}
            </div>
          )}
        </section>
      ) : null}

      {/* 2. Top 10 Trending This Week (16:9 Widescreen Strip) */}
      {safeTrendingMovies.length > 0 && (
        <section aria-label="Top 10 Trending" className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="section-accent-bar" aria-hidden="true" />
              <h2 className="font-heading font-bold text-lg sm:text-xl text-foreground">
                Top 10 Trending
              </h2>
            </div>
            <div className="hidden sm:flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => scrollStrip(trendingStripRef, "left")}
                aria-label="Scroll Trending left"
                className="w-8 h-8 rounded-full bg-secondary hover:bg-accent text-foreground grid place-items-center cursor-pointer transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => scrollStrip(trendingStripRef, "right")}
                aria-label="Scroll Trending right"
                className="w-8 h-8 rounded-full bg-secondary hover:bg-accent text-foreground grid place-items-center cursor-pointer transition-colors"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="relative">
            <div ref={trendingStripRef} className="flex gap-4 overflow-x-auto no-scrollbar pb-2 pr-10 scroll-smooth">
              {safeTrendingMovies.slice(0, 10).map((m, idx) => {
                const id = m.tmdb_id || m.id;
                const artPath = m.backdrop_path || m.poster_path;
                const artUrl = artPath
                  ? `/api/image?path=${encodeURIComponent(artPath)}&w=780`
                  : null;
                const yr = formatYear(m.release_date);
                return (
                  <article
                    key={id}
                    data-testid="movie-card"
                    data-movie-id={id}
                    onClick={() => onOpenDetail(m)}
                    className="w-[264px] sm:w-[300px] shrink-0 space-y-2 group cursor-pointer"
                  >
                    <div className="relative w-full aspect-[16/9] rounded-2xl overflow-hidden bg-elevated glass-rim">
                      {artUrl && (
                        <ProxiedImage
                          src={artUrl}
                          alt={m.title}
                          loading="eager"
                          className="w-full h-full object-cover object-center transition-transform duration-500 group-hover:scale-[1.06]"
                        />
                      )}
                      <div className="absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-black/55 to-transparent pointer-events-none" />
                    </div>
                    <div className="flex items-center gap-2.5 px-1">
                      <span className="font-heading text-2xl font-black leading-none text-foreground/50 tabular-nums select-none">
                        {idx + 1}
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-foreground group-hover:text-primary transition-colors truncate">
                          {m.title}
                        </p>
                        <p className="text-[11px] text-muted-foreground tabular-nums">
                          {yr !== "--" ? yr : "Cinema"}
                        </p>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
            <div
              aria-hidden="true"
              className="pointer-events-none hidden sm:block absolute inset-y-0 right-0 w-14 bg-gradient-to-l from-background to-transparent"
            />
          </div>
        </section>
      )}

      {/* 3. Critically Acclaimed (2:3 Poster Strip) */}
      {safeAcclaimedMovies.length > 0 && (
        <section aria-label="Critically Acclaimed" className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="section-accent-bar" aria-hidden="true" />
              <h2 className="font-heading font-bold text-lg sm:text-xl text-foreground">
                Critically Acclaimed
              </h2>
            </div>
            <div className="hidden sm:flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => scrollStrip(acclaimedStripRef, "left")}
                aria-label="Scroll Critically Acclaimed left"
                className="w-8 h-8 rounded-full bg-secondary hover:bg-accent text-foreground grid place-items-center cursor-pointer transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => scrollStrip(acclaimedStripRef, "right")}
                aria-label="Scroll Critically Acclaimed right"
                className="w-8 h-8 rounded-full bg-secondary hover:bg-accent text-foreground grid place-items-center cursor-pointer transition-colors"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="relative">
            <div ref={acclaimedStripRef} className="flex gap-4 overflow-x-auto no-scrollbar pb-2 pr-10 scroll-smooth">
              {safeAcclaimedMovies.slice(0, 14).map((m) => {
                const id = m.tmdb_id || m.id;
                const posterUrl = m.poster_path
                  ? `/api/image?path=${encodeURIComponent(m.poster_path)}&w=342`
                  : null;
                const yr = formatYear(m.release_date);
                return (
                  <article
                    key={id}
                    onClick={() => onOpenDetail(m)}
                    className="w-[152px] sm:w-[172px] shrink-0 space-y-2 group cursor-pointer"
                  >
                    <div className="relative w-full aspect-[2/3] rounded-2xl overflow-hidden bg-elevated glass-rim">
                      {posterUrl ? (
                        <ProxiedImage
                          src={posterUrl}
                          alt={m.title}
                          loading="eager"
                          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                      ) : (
                        <div className="w-full h-full grid place-items-center text-muted-foreground">
                          <Film className="w-6 h-6 opacity-40" />
                        </div>
                      )}
                    </div>
                    <div className="px-0.5">
                      <p className="font-heading text-xs font-semibold text-foreground line-clamp-1 group-hover:text-primary transition-colors">
                        {m.title}
                      </p>
                      <p className="text-[11px] text-muted-foreground tabular-nums">
                        {yr !== "--" ? yr : "Film"}
                      </p>
                    </div>
                  </article>
                );
              })}
            </div>
            <div
              aria-hidden="true"
              className="pointer-events-none hidden sm:block absolute inset-y-0 right-0 w-12 bg-gradient-to-l from-background to-transparent"
            />
          </div>
        </section>
      )}

      {/* 4. Hidden Gems Worth Uncovering (2:3 Poster Strip) */}
      {safeHiddenGemsMovies.length > 0 && (
        <section aria-label="Hidden Gems" className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="section-accent-bar" aria-hidden="true" />
              <h2 className="font-heading font-bold text-lg sm:text-xl text-foreground">
                Hidden Gems Worth Uncovering
              </h2>
            </div>
            <div className="hidden sm:flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => scrollStrip(gemsStripRef, "left")}
                aria-label="Scroll Hidden Gems left"
                className="w-8 h-8 rounded-full bg-secondary hover:bg-accent text-foreground grid place-items-center cursor-pointer transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => scrollStrip(gemsStripRef, "right")}
                aria-label="Scroll Hidden Gems right"
                className="w-8 h-8 rounded-full bg-secondary hover:bg-accent text-foreground grid place-items-center cursor-pointer transition-colors"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="relative">
            <div ref={gemsStripRef} className="flex gap-4 overflow-x-auto no-scrollbar pb-2 pr-10 scroll-smooth">
              {safeHiddenGemsMovies.slice(0, 12).map((m) => {
                const id = m.tmdb_id || m.id;
                const posterUrl = m.poster_path
                  ? `/api/image?path=${encodeURIComponent(m.poster_path)}&w=342`
                  : null;
                const yr = formatYear(m.release_date);
                return (
                  <article
                    key={id}
                    onClick={() => onOpenDetail(m)}
                    className="w-[152px] sm:w-[172px] shrink-0 space-y-2 group cursor-pointer"
                  >
                    <div className="relative w-full aspect-[2/3] rounded-2xl overflow-hidden bg-elevated glass-rim">
                      {posterUrl ? (
                        <ProxiedImage
                          src={posterUrl}
                          alt={m.title}
                          loading="eager"
                          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                      ) : (
                        <div className="w-full h-full grid place-items-center text-muted-foreground">
                          <Film className="w-6 h-6 opacity-40" />
                        </div>
                      )}
                    </div>
                    <div className="px-0.5">
                      <p className="font-heading text-xs font-semibold text-foreground line-clamp-1 group-hover:text-primary transition-colors">
                        {m.title}
                      </p>
                      <p className="text-[11px] text-muted-foreground tabular-nums">
                        {yr !== "--" ? yr : "Film"}
                        {typeof m.vote_average === "number" && m.vote_average > 0 ? ` · ★ ${m.vote_average.toFixed(1)}` : ""}
                      </p>
                    </div>
                  </article>
                );
              })}
            </div>
            <div
              aria-hidden="true"
              className="pointer-events-none hidden sm:block absolute inset-y-0 right-0 w-12 bg-gradient-to-l from-background to-transparent"
            />
          </div>
        </section>
      )}

      {/* 5. Interactive Indian Regional Wave Strip (Pure 2:3 Posters + Borderless Lang Switcher) */}
      {(safeIndianMovies.length > 0 || isLoadingIndian) && (
        <section aria-label="Indian Cinema Focus" className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="section-accent-bar" aria-hidden="true" />
              <h2 className="font-heading font-bold text-lg sm:text-xl text-foreground">
                Indian Cinema Spotlight
              </h2>
            </div>

            <div className="flex items-center gap-2 min-w-0">
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-1 min-w-0">
                {INDIAN_REGIONAL_TABS.map((lang) => {
                  const active = indianLang === lang.code;
                  return (
                    <button
                      key={lang.code}
                      type="button"
                      aria-pressed={active}
                      onClick={() => onSelectIndianLang(lang.code)}
                      className={cn(
                        "min-h-[40px] sm:min-h-0 px-3.5 py-1.5 rounded-full text-xs font-medium border-0 transition-all cursor-pointer shrink-0",
                        active
                          ? "bg-primary text-primary-foreground font-semibold shadow-sm"
                          : "bg-secondary/70 hover:bg-secondary text-muted-foreground hover:text-foreground"
                      )}
                    >
                      {lang.label}
                    </button>
                  );
                })}
              </div>
              <div className="hidden sm:flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => scrollStrip(indianStripRef, "left")}
                  aria-label="Scroll Indian Cinema left"
                  className="w-8 h-8 rounded-full bg-secondary hover:bg-accent text-foreground grid place-items-center cursor-pointer transition-colors"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => scrollStrip(indianStripRef, "right")}
                  aria-label="Scroll Indian Cinema right"
                  className="w-8 h-8 rounded-full bg-secondary hover:bg-accent text-foreground grid place-items-center cursor-pointer transition-colors"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {isLoadingIndian && safeIndianMovies.length === 0 ? (
            <div className="flex gap-4 overflow-x-auto no-scrollbar pb-2">
              {Array.from({ length: 8 }).map((_, idx) => (
                <div key={idx} className="w-[152px] sm:w-[172px] aspect-[2/3] rounded-2xl bg-elevated animate-pulse shrink-0" />
              ))}
            </div>
          ) : (
            <div className="relative">
              <div ref={indianStripRef} className="flex gap-4 overflow-x-auto no-scrollbar pb-2 pr-8 scroll-smooth">
                {safeIndianMovies.slice(0, 14).map((m) => {
                const id = m.tmdb_id || m.id;
                const posterUrl = m.poster_path
                  ? `/api/image?path=${encodeURIComponent(m.poster_path)}&w=342`
                  : null;
                const inWatchlist = Boolean(watchlistMap[id]);
                const inFavorite = Boolean(libraryMap[id]?.is_favorite);
                const yr = formatYear(m.release_date);
                return (
                  <article
                    key={id}
                    data-testid="movie-card"
                    data-movie-id={id}
                    onClick={(e) => {
                      if ((e.target as HTMLElement)?.closest("button, a")) return;
                      onOpenDetail(m);
                    }}
                    className="w-[152px] sm:w-[172px] shrink-0 space-y-2 group cursor-pointer"
                  >
                    <div className="relative w-full aspect-[2/3] rounded-2xl overflow-hidden bg-elevated border-0 shadow-md">
                      <button
                        type="button"
                        onClick={() => onOpenDetail(m)}
                        aria-label={`Open ${m.title}`}
                        className="block w-full h-full cursor-pointer"
                      >
                        {posterUrl ? (
                          <ProxiedImage
                            src={posterUrl}
                            alt={m.title}
                            loading="eager"
                            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                          />
                        ) : (
                          <div className="w-full h-full grid place-items-center text-muted-foreground">
                            <Film className="w-6 h-6 opacity-40" />
                          </div>
                        )}
                      </button>

                      <div
                        className={cn(
                          "hidden md:flex items-center gap-1.5 absolute top-2 right-2 z-20 transition-opacity duration-200",
                          inWatchlist || inFavorite
                            ? "opacity-100"
                            : "opacity-0 group-hover:opacity-100 group-focus-within:opacity-100"
                        )}
                      >
                        <button
                          type="button"
                          data-testid="card-favorite-btn"
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleFavorite(m);
                          }}
                          aria-pressed={inFavorite}
                          aria-label={inFavorite ? "Remove from Favorites" : "Add to Favorites"}
                          className={cn(
                            "w-7 h-7 rounded-full grid place-items-center cursor-pointer backdrop-blur-md shadow",
                            inFavorite ? "bg-rose-500 text-white" : "bg-black/65 hover:bg-rose-500 text-white"
                          )}
                        >
                          <Heart className={cn("w-3 h-3", inFavorite && "fill-current")} />
                        </button>
                        <button
                          type="button"
                          data-testid="card-watchlist-btn"
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleWatchlist(m);
                          }}
                          aria-pressed={inWatchlist}
                          aria-label={inWatchlist ? "Remove from Watchlist" : "Add to Watchlist"}
                          className={cn(
                            "w-7 h-7 rounded-full grid place-items-center cursor-pointer backdrop-blur-md shadow",
                            inWatchlist ? "bg-white text-[#0A0B0F]" : "bg-primary text-primary-foreground"
                          )}
                        >
                          {inWatchlist ? <Check className="w-3 h-3" /> : <Plus className="w-3 h-3" />}
                        </button>
                      </div>
                    </div>

                    <div className="px-0.5">
                      <p className="font-heading text-xs font-semibold text-foreground line-clamp-1 group-hover:text-primary transition-colors">
                        {m.title}
                      </p>
                      <p className="text-[11px] text-muted-foreground tabular-nums">
                        {yr !== "--" ? yr : "Film"}
                      </p>
                    </div>
                  </article>
                );
              })}
              </div>
              <div
                aria-hidden="true"
                className="pointer-events-none hidden sm:block absolute inset-y-0 right-0 w-12 bg-gradient-to-l from-background to-transparent"
              />
            </div>
          )}
        </section>
      )}

      {/* 3. Upcoming Theatrical Calendar (Compact Borderless 2:3 Strip) */}
      {safeComingSoonMovies.length > 0 && (
        <section aria-label="Upcoming Releases" className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-primary shrink-0" />
              <h2 className="font-heading font-semibold text-base sm:text-lg text-foreground">
                Arriving Soon
              </h2>
            </div>
            <div className="hidden sm:flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => scrollStrip(comingSoonStripRef, "left")}
                aria-label="Scroll Arriving Soon left"
                className="w-8 h-8 rounded-full bg-secondary hover:bg-accent text-foreground grid place-items-center cursor-pointer transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => scrollStrip(comingSoonStripRef, "right")}
                aria-label="Scroll Arriving Soon right"
                className="w-8 h-8 rounded-full bg-secondary hover:bg-accent text-foreground grid place-items-center cursor-pointer transition-colors"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="relative">
            <div ref={comingSoonStripRef} className="flex gap-4 overflow-x-auto no-scrollbar pb-2 pr-8 scroll-smooth">
              {safeComingSoonMovies.slice(0, 12).map((m) => {
              const id = m.tmdb_id || m.id;
              const posterUrl = m.poster_path
                ? `/api/image?path=${encodeURIComponent(m.poster_path)}&w=342`
                : null;
              return (
                <div key={id} className="w-[140px] sm:w-[156px] shrink-0 space-y-2 group">
                  <button
                    type="button"
                    onClick={() => onOpenDetail(m)}
                    className="block w-full aspect-[2/3] rounded-2xl overflow-hidden bg-elevated border-0 shadow-md cursor-pointer focus:outline-none"
                  >
                    {posterUrl ? (
                      <ProxiedImage
                        src={posterUrl}
                        alt={m.title}
                        loading="eager"
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                    ) : (
                      <div className="w-full h-full grid place-items-center text-muted-foreground">
                        <Film className="w-5 h-5 opacity-40" />
                      </div>
                    )}
                  </button>
                  <div className="px-0.5">
                    <p className="font-heading text-xs font-semibold text-foreground line-clamp-1 group-hover:text-primary transition-colors">
                      {m.title}
                    </p>
                    <p className="text-[11px] text-muted-foreground tabular-nums">
                      {m.release_date || formatYear(m.release_date)}
                    </p>
                  </div>
                </div>
              );
            })}
            </div>
            <div
              aria-hidden="true"
              className="pointer-events-none hidden sm:block absolute inset-y-0 right-0 w-12 bg-gradient-to-l from-background to-transparent"
            />
          </div>
        </section>
      )}
    </div>
  );
}
