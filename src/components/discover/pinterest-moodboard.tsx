"use client";

import * as React from "react";
import { Bookmark, Check, ChevronLeft, ChevronRight, Film, Heart, Plus, Sparkles, Calendar, Star } from "lucide-react";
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
  personalizedAnchor,
  personalizedRecs,
  trendingMovies,
  acclaimedMovies,
  hiddenGemsMovies,
  indianMovies,
  indianLang,
  onSelectIndianLang,
  beyondMovies,
  sciFiMovies,
  adrenalineMovies,
  comingSoonMovies,
  isLoading,
  isLoadingIndian,
  watchlistMap,
  libraryMap,
  onOpenDetail,
  onToggleWatchlist,
  onToggleFavorite,
  onSelectCategory,
}: DefaultDiscoverBoardProps) {
  const indianStripRef = React.useRef<HTMLDivElement>(null);
  const comingSoonStripRef = React.useRef<HTMLDivElement>(null);
  const scrollStrip = (ref: React.RefObject<HTMLDivElement | null>, dir: "left" | "right") => {
    ref.current?.scrollBy({ left: dir === "left" ? -520 : 520, behavior: "smooth" });
  };

  const safeIndianMovies = React.useMemo(() => filterSafePublicMovies(indianMovies), [indianMovies]);
  const safeComingSoonMovies = React.useMemo(() => filterSafePublicMovies(comingSoonMovies), [comingSoonMovies]);

  // Interleave diverse streams into a rich, balanced, deduplicated Pinterest discovery wall
  const curatedWallItems = React.useMemo<PinterestPinItem[]>(() => {
    const seen = new Set<number>();
    const streams: { list: Movie[]; kicker: string; anchor?: string }[] = [];

    if (personalizedAnchor && personalizedRecs.length > 0) {
      streams.push({
        list: filterSafePublicMovies(personalizedRecs).slice(0, 6),
        kicker: "For You",
        anchor: `Inspired by ${personalizedAnchor.title}`,
      });
    }
    streams.push({ list: filterSafePublicMovies(trendingMovies), kicker: "Trending" });
    streams.push({ list: filterSafePublicMovies(acclaimedMovies), kicker: "Acclaimed" });
    streams.push({ list: filterSafePublicMovies(hiddenGemsMovies), kicker: "Hidden Gem" });
    streams.push({ list: safeIndianMovies, kicker: "Indian Wave" });
    streams.push({ list: filterSafePublicMovies(sciFiMovies), kicker: "Speculative" });
    streams.push({ list: filterSafePublicMovies(adrenalineMovies), kicker: "High Velocity" });
    streams.push({ list: filterSafePublicMovies(beyondMovies), kicker: "Fresh Horizon" });

    const mixed: PinterestPinItem[] = [];
    const maxLen = Math.max(1, ...streams.map((s) => s.list.length));
    for (let round = 0; round < maxLen && mixed.length < 24; round++) {
      for (const stream of streams) {
        const m = stream.list[round];
        if (!m) continue;
        const id = m.tmdb_id || m.id;
        if (!id || seen.has(id) || (!m.poster_path && !m.backdrop_path)) continue;
        seen.add(id);
        mixed.push({
          movie: m,
          kicker: stream.kicker,
          anchorReason: stream.anchor,
        });
        if (mixed.length >= 24) break;
      }
    }
    return mixed;
  }, [
    personalizedAnchor,
    personalizedRecs,
    trendingMovies,
    acclaimedMovies,
    hiddenGemsMovies,
    safeIndianMovies,
    sciFiMovies,
    adrenalineMovies,
    beyondMovies,
  ]);

  return (
    <div className="space-y-12">
      {/* 1. Primary Pinterest Discovery Waterfall Wall */}
      <section aria-label="Cinema Discovery Wall" className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Sparkles className="w-4 h-4 text-primary shrink-0" />
            <h2 className="font-heading font-semibold text-base sm:text-lg text-foreground">
              {personalizedAnchor && personalizedRecs.length > 0
                ? `Curated for Your Taste & Global Cinema`
                : "Global Visual Feed"}
            </h2>
          </div>

          <button
            type="button"
            onClick={() => onSelectCategory("critically_acclaimed")}
            className="text-xs font-medium text-muted-foreground hover:text-primary transition-colors cursor-pointer"
          >
            Browse Critiques →
          </button>
        </div>

        <PinterestMasonryGrid
          items={curatedWallItems}
          isLoading={isLoading && curatedWallItems.length === 0}
          watchlistMap={watchlistMap}
          libraryMap={libraryMap}
          onOpenDetail={onOpenDetail}
          onToggleWatchlist={onToggleWatchlist}
          onToggleFavorite={onToggleFavorite}
        />
      </section>

      {/* 2. Interactive Indian Regional Wave Strip (Pure 2:3 Posters + Borderless Lang Switcher) */}
      {(safeIndianMovies.length > 0 || isLoadingIndian) && (
        <section aria-label="Indian Cinema Focus" className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-primary">
                Regional Voices
              </p>
              <h2 className="font-heading font-semibold text-lg text-foreground">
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
