"use client";

import * as React from "react";
import { ArrowUpRight, Bookmark, Check, ChevronLeft, ChevronRight, Film, Flame, Heart, Plus, Sparkles, Star, Ticket } from "lucide-react";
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

function DirectTmdbImg({
  path,
  size,
  alt,
  loading = "eager",
  className,
  fallback,
}: {
  path?: string | null;
  size: "w185" | "w342" | "w500" | "w780" | "w1280";
  alt: string;
  loading?: "eager" | "lazy";
  className?: string;
  fallback: React.ReactNode;
}) {
  const isAbs = Boolean(path && path.startsWith("http"));
  const directSrc = path ? (isAbs ? path : `https://image.tmdb.org/t/p/${size}${path}`) : null;
  const proxySrc =
    path && !isAbs ? `/api/image?path=${encodeURIComponent(path)}&w=${size.replace(/^w/, "")}` : null;
  const [src, setSrc] = React.useState<string | null>(directSrc);
  const [triedProxy, setTriedProxy] = React.useState(false);

  React.useEffect(() => {
    setSrc(directSrc);
    setTriedProxy(false);
  }, [directSrc]);

  if (!src) return <>{fallback}</>;

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      loading={loading}
      decoding="async"
      onError={() => {
        if (!triedProxy && proxySrc) {
          setTriedProxy(true);
          setSrc(proxySrc);
        } else {
          setSrc(null);
        }
      }}
      className={className}
    />
  );
}

/**
 * Tactile 2:3 Portrait Card — Frosted Hover Action Tray + Always-Visible Quick Bookmark
 */
function ZinePosterCard({
  movie,
  rank,
  inWatchlist,
  inFavorite,
  onOpenDetail,
  onToggleWatchlist,
  onToggleFavorite,
  fluid = false,
  bigNumeral = false,
}: {
  movie: Movie;
  rank?: number;
  inWatchlist: boolean;
  inFavorite: boolean;
  onOpenDetail: (movie: Movie) => void;
  onToggleWatchlist: (movie: Movie) => void;
  onToggleFavorite: (movie: Movie) => void;
  fluid?: boolean;
  bigNumeral?: boolean;
}) {
  const yr = formatYear(movie.release_date);
  const genres = resolvePinGenres(movie, 1);

  return (
    <article
      data-testid="movie-card"
      data-movie-id={movie.tmdb_id || movie.id}
      onClick={(e) => {
        if ((e.target as HTMLElement)?.closest("button, a")) return;
        onOpenDetail(movie);
      }}
      className={cn(
        "group relative space-y-2 cursor-pointer",
        fluid ? "w-full min-w-0" : bigNumeral ? "w-[180px] sm:w-[198px] shrink-0 pl-6 sm:pl-7" : "w-[156px] sm:w-[172px] lg:w-[180px] shrink-0"
      )}
    >
      {/* Oversized Hollow-Stroke Chart Numeral (Apple/Spotify Gen Z Editorial Style) */}
      {bigNumeral && typeof rank === "number" && (
        <span
          aria-hidden="true"
          style={{
            WebkitTextStroke: "2px rgba(186, 196, 214, 0.42)",
            color: "transparent",
          }}
          className="pointer-events-none select-none absolute -left-0.5 bottom-11 z-0 font-heading text-[68px] sm:text-[78px] font-black leading-none tracking-[-0.06em] tabular-nums transition-all duration-300 group-hover:scale-105 group-hover:[color:rgba(0,220,104,0.16)]"
        >
          {rank}
        </span>
      )}

      {/* Elevated 2:3 Poster Frame with Subtle Optical Sheen & Frosted Hover Action Tray */}
      <div className="relative z-10 w-full aspect-[2/3] rounded-2xl overflow-hidden bg-elevated ring-1 ring-black/[0.06] dark:ring-white/10 shadow-[0_12px_30px_-12px_rgba(5,8,15,0.55)] transition-all duration-300 ease-out group-hover:-translate-y-1.5 group-hover:ring-primary/60 group-hover:shadow-[0_24px_42px_-16px_rgba(5,8,15,0.8),0_0_24px_-8px_rgba(0,220,104,0.35)]">
        <button
          type="button"
          onClick={() => onOpenDetail(movie)}
          aria-label={`Open ${movie.title}`}
          className="block w-full h-full cursor-pointer"
        >
          <DirectTmdbImg
            path={movie.poster_path}
            size="w342"
            alt={movie.title}
            loading="eager"
            className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.06]"
            fallback={
              <div className="w-full h-full grid place-items-center text-muted-foreground">
                <Film className="w-6 h-6 opacity-40" />
              </div>
            }
          />
        </button>

        {/* Subtle Diagonal Optical Sheen on Hover */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-transparent via-white/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300"
        />

        {/* Compact Corner Rank (non-chart rails) */}
        {!bigNumeral && typeof rank === "number" && (
          <span className="pointer-events-none absolute top-2 left-2 z-10 min-w-[24px] h-6 px-1.5 rounded-lg bg-[#141923]/90 backdrop-blur-md text-xs font-bold text-primary grid place-items-center tabular-nums ring-1 ring-white/15 shadow-md">
            {rank}
          </span>
        )}

        {/* Active Rating Dot (Top-Left when non-ranked) */}
        {typeof rank !== "number" && typeof movie.vote_average === "number" && movie.vote_average >= 6 && (
          <span className="pointer-events-none absolute top-2 left-2 z-10 inline-flex items-center gap-0.5 h-5 px-2 rounded-full bg-[#141923]/85 backdrop-blur-md text-[10px] font-bold text-amber-300 tabular-nums ring-1 ring-white/10">
            <Star className="w-2.5 h-2.5 fill-current stroke-none" />
            {movie.vote_average.toFixed(1)}
          </span>
        )}

        {/* Active Saved / Favorite Indicator */}
        {(inWatchlist || inFavorite) && (
          <div className="pointer-events-none absolute top-2 right-2 z-10 flex items-center gap-1 group-hover:opacity-0 transition-opacity duration-150">
            {inFavorite && (
              <span className="w-6 h-6 rounded-full bg-rose-500 text-white grid place-items-center shadow">
                <Heart className="w-3 h-3 fill-current" />
              </span>
            )}
            {inWatchlist && (
              <span className="w-6 h-6 rounded-full bg-primary text-primary-foreground grid place-items-center shadow">
                <Check className="w-3 h-3 stroke-[2.6]" />
              </span>
            )}
          </div>
        )}

        {/* Smooth Frosted Glass Bottom Action Tray (Reveals on Hover/Focus) */}
        <div className="absolute inset-x-0 bottom-0 z-20 p-2 bg-gradient-to-t from-[#0D111A]/95 via-[#0D111A]/75 to-transparent flex items-center gap-1.5 opacity-0 translate-y-1.5 group-hover:opacity-100 group-hover:translate-y-0 group-focus-within:opacity-100 group-focus-within:translate-y-0 transition-all duration-200 pointer-events-none group-hover:pointer-events-auto group-focus-within:pointer-events-auto">
          <button
            type="button"
            data-testid="card-watchlist-btn"
            onClick={(e) => {
              e.stopPropagation();
              onToggleWatchlist(movie);
            }}
            aria-pressed={inWatchlist}
            aria-label={inWatchlist ? "Remove from Watchlist" : "Add to Watchlist"}
            className={cn(
              "flex-1 h-8 px-2.5 rounded-full text-[11px] font-bold inline-flex items-center justify-center gap-1 transition cursor-pointer shadow-md whitespace-nowrap",
              inWatchlist
                ? "bg-white text-[#141923] hover:bg-white/90"
                : "bg-primary text-primary-foreground hover:brightness-110"
            )}
          >
            {inWatchlist ? (
              <>
                <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                <span>Saved</span>
              </>
            ) : (
              <>
                <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                <span>Watchlist</span>
              </>
            )}
          </button>

          <button
            type="button"
            data-testid="card-favorite-btn"
            onClick={(e) => {
              e.stopPropagation();
              onToggleFavorite(movie);
            }}
            aria-pressed={inFavorite}
            aria-label={inFavorite ? "Remove from Favorites" : "Add to Favorites"}
            title={inFavorite ? "Favorited" : "Favorite"}
            className={cn(
              "w-8 h-8 rounded-full grid place-items-center transition cursor-pointer shrink-0 shadow-md",
              inFavorite
                ? "bg-rose-500 text-white"
                : "bg-[#283144]/95 hover:bg-rose-500 text-white"
            )}
          >
            <Heart className={cn("w-3.5 h-3.5", inFavorite && "fill-current")} />
          </button>
        </div>
      </div>

      {/* Title + Always-Accessible Quick Watchlist Micro-Button */}
      <div className="relative z-10 px-0.5 flex items-start justify-between gap-1.5">
        <div className="min-w-0">
          <p className="font-heading text-xs sm:text-[13px] font-semibold text-foreground line-clamp-1 group-hover:text-primary transition-colors">
            {movie.title}
          </p>
          <p className="text-[11px] text-muted-foreground tabular-nums truncate">
            {yr !== "--" ? yr : "Film"}
            {genres[0] ? ` · ${genres[0]}` : ""}
          </p>
        </div>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleWatchlist(movie);
          }}
          aria-pressed={inWatchlist}
          aria-label={inWatchlist ? `Remove ${movie.title} from Watchlist` : `Quick add ${movie.title} to Watchlist`}
          title={inWatchlist ? "In Watchlist" : "Add to Watchlist"}
          className={cn(
            "w-7 h-7 rounded-full grid place-items-center transition shrink-0 cursor-pointer mt-0.5",
            inWatchlist
              ? "bg-primary/20 text-primary ring-1 ring-primary/40"
              : "bg-elevated hover:bg-primary hover:text-primary-foreground text-muted-foreground"
          )}
        >
          {inWatchlist ? <Check className="w-3.5 h-3.5 stroke-[2.5]" /> : <Bookmark className="w-3.5 h-3.5" />}
        </button>
      </div>
    </article>
  );
}

/**
 * 1. Hero Asymmetric Bento Spotlight Stage (Real 16:9 Backdrops — Zero SaaS Fluff)
 */
function BentoSpotlightStage({
  movies,
  isLoading,
  watchlistMap,
  libraryMap,
  onOpenDetail,
  onToggleWatchlist,
  onToggleFavorite,
}: {
  movies: Movie[];
  isLoading: boolean;
  watchlistMap: Record<number, Movie>;
  libraryMap: Record<number, Movie>;
  onOpenDetail: (movie: Movie) => void;
  onToggleWatchlist: (movie: Movie) => void;
  onToggleFavorite: (movie: Movie) => void;
}) {
  const pool = React.useMemo(() => movies.filter((m) => m.backdrop_path || m.poster_path).slice(0, 6), [movies]);
  const [activeIdx, setActiveIdx] = React.useState(0);

  if (isLoading && pool.length === 0) {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 min-h-[340px] lg:min-h-[410px] rounded-3xl bg-elevated animate-pulse" />
        <div className="lg:col-span-5 flex flex-col gap-4">
          <div className="flex-1 min-h-[168px] rounded-3xl bg-elevated animate-pulse" />
          <div className="flex-1 min-h-[168px] rounded-3xl bg-elevated animate-pulse" />
        </div>
      </div>
    );
  }
  if (pool.length === 0) return null;

  const mainIdx = activeIdx % pool.length;
  const main = pool[mainIdx];
  const sideA = pool[(mainIdx + 1) % pool.length];
  const sideB = pool[(mainIdx + 2) % pool.length];

  const mainId = Number(main.tmdb_id || main.id);
  const mainInWl = Boolean(mainId && watchlistMap[mainId]);
  const mainInFav = Boolean(mainId && libraryMap[mainId]?.is_favorite);
  const mainYr = formatYear(main.release_date);
  const mainGenres = resolvePinGenres(main, 2);

  return (
    <section aria-label="Spotlight Stage" className="grid grid-cols-1 lg:grid-cols-12 gap-4">
      {/* Left Dominant Interactive Feature Card */}
      <article
        data-testid="movie-card"
        data-movie-id={mainId}
        onClick={(e) => {
          if ((e.target as HTMLElement)?.closest("button, a")) return;
          onOpenDetail(main);
        }}
        className="group relative lg:col-span-7 min-h-[340px] sm:min-h-[390px] lg:min-h-[420px] rounded-3xl overflow-hidden bg-elevated border border-border/60 dark:border-white/10 shadow-[0_24px_60px_-24px_rgba(5,8,15,0.75)] flex flex-col justify-end p-5 sm:p-8 cursor-pointer"
      >
        <DirectTmdbImg
          path={main.backdrop_path || main.poster_path}
          size="w1280"
          alt={main.title}
          loading="eager"
          className="absolute inset-0 w-full h-full object-cover object-[center_24%] transition-transform duration-700 ease-out group-hover:scale-[1.04]"
          fallback={<div className="absolute inset-0 bg-elevated" />}
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0D111A]/95 via-[#0D111A]/50 to-[#0D111A]/15" />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0D111A]/85 via-transparent to-transparent" />

        {/* Top Bar: Rank + Switcher */}
        <div className="absolute top-4 sm:top-5 inset-x-4 sm:inset-x-6 z-10 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary text-primary-foreground text-[10.5px] font-extrabold uppercase tracking-[0.14em] shadow-md">
              <Flame className="w-3 h-3" />
              #{String(mainIdx + 1).padStart(2, "0")} Trending
            </span>
            {typeof main.vote_average === "number" && main.vote_average > 0 && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#0D111A]/75 backdrop-blur-md text-amber-300 text-[11px] font-bold tabular-nums ring-1 ring-white/15">
                <Star className="w-3 h-3 fill-current stroke-none" />
                {main.vote_average.toFixed(1)}
              </span>
            )}
          </div>

          {pool.length > 1 && (
            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label="Previous spotlight film"
                onClick={(e) => {
                  e.stopPropagation();
                  setActiveIdx((i) => (i - 1 + pool.length) % pool.length);
                }}
                className="w-8 h-8 rounded-full bg-[#0D111A]/70 hover:bg-[#0D111A]/95 backdrop-blur-md text-white ring-1 ring-white/15 grid place-items-center cursor-pointer transition"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label="Next spotlight film"
                onClick={(e) => {
                  e.stopPropagation();
                  setActiveIdx((i) => (i + 1) % pool.length);
                }}
                className="w-8 h-8 rounded-full bg-[#0D111A]/70 hover:bg-[#0D111A]/95 backdrop-blur-md text-white ring-1 ring-white/15 grid place-items-center cursor-pointer transition"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>

        {/* Bottom Editorial Stack */}
        <div className="relative z-10 max-w-xl space-y-3">
          <div className="flex flex-wrap items-center gap-2 text-xs text-white/80 font-medium">
            {mainYr !== "--" && <span className="tabular-nums">{mainYr}</span>}
            {mainGenres.map((g) => (
              <span
                key={g}
                className="px-2 py-0.5 rounded-md bg-white/10 backdrop-blur-sm ring-1 ring-white/15 text-[11px]"
              >
                {g}
              </span>
            ))}
          </div>

          <h2 className="font-heading text-2xl sm:text-4xl font-extrabold text-white tracking-[-0.03em] leading-[1.05]">
            {main.title}
          </h2>

          {main.overview && (
            <p className="text-xs sm:text-[13.5px] text-white/80 leading-relaxed line-clamp-2 max-w-lg">
              {main.overview}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpenDetail(main);
              }}
              className="h-10 px-5 rounded-full bg-white text-[#141923] hover:bg-white/90 text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-lg transition"
            >
              <span>Open Film</span>
              <ArrowUpRight className="w-4 h-4" />
            </button>

            <button
              type="button"
              data-testid="card-watchlist-btn"
              onClick={(e) => {
                e.stopPropagation();
                onToggleWatchlist(main);
              }}
              aria-pressed={mainInWl}
              aria-label={mainInWl ? "Remove from Watchlist" : "Add to Watchlist"}
              className={cn(
                "h-10 px-4 rounded-full text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer backdrop-blur-md transition",
                mainInWl
                  ? "bg-primary text-primary-foreground shadow-[0_8px_22px_-8px_rgba(0,220,104,0.55)]"
                  : "bg-white/15 hover:bg-white/25 text-white ring-1 ring-white/20"
              )}
            >
              {mainInWl ? <Check className="w-4 h-4 stroke-[2.5]" /> : <Plus className="w-4 h-4 stroke-[2.5]" />}
              <span>{mainInWl ? "Saved" : "Watchlist"}</span>
            </button>

            <button
              type="button"
              data-testid="card-favorite-btn"
              onClick={(e) => {
                e.stopPropagation();
                onToggleFavorite(main);
              }}
              aria-pressed={mainInFav}
              aria-label={mainInFav ? "Remove from Favorites" : "Add to Favorites"}
              className={cn(
                "w-10 h-10 rounded-full grid place-items-center cursor-pointer backdrop-blur-md transition",
                mainInFav
                  ? "bg-rose-500 text-white"
                  : "bg-white/15 hover:bg-rose-500 text-white ring-1 ring-white/20"
              )}
            >
              <Heart className={cn("w-4 h-4", mainInFav && "fill-current")} />
            </button>
          </div>

          {pool.length > 1 && (
            <div className="flex items-center gap-1.5 pt-1">
              {pool.map((item, idx) => (
                <button
                  key={item.tmdb_id || item.id || idx}
                  type="button"
                  aria-label={`Spotlight film ${idx + 1}: ${item.title}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    setActiveIdx(idx);
                  }}
                  className={cn(
                    "h-1.5 rounded-full transition-all cursor-pointer",
                    idx === mainIdx ? "w-7 bg-primary" : "w-2 bg-white/35 hover:bg-white/60"
                  )}
                />
              ))}
            </div>
          )}
        </div>
      </article>

      {/* Right Stacked Widescreen Duo */}
      <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-4">
        {[
          { movie: sideA, rank: ((mainIdx + 1) % pool.length) + 1 },
          { movie: sideB, rank: ((mainIdx + 2) % pool.length) + 1 },
        ]
          .filter((item) => item.movie && item.movie !== main)
          .map(({ movie, rank }) => {
            const id = Number(movie.tmdb_id || movie.id);
            const inWl = Boolean(id && watchlistMap[id]);
            const inFav = Boolean(id && libraryMap[id]?.is_favorite);
            const yr = formatYear(movie.release_date);
            return (
              <article
                key={id}
                data-testid="movie-card"
                data-movie-id={id}
                onClick={(e) => {
                  if ((e.target as HTMLElement)?.closest("button, a")) return;
                  onOpenDetail(movie);
                }}
                className="group relative min-h-[180px] lg:min-h-[202px] rounded-3xl overflow-hidden bg-elevated border border-border/60 dark:border-white/10 shadow-[0_18px_40px_-20px_rgba(5,8,15,0.65)] flex flex-col justify-end p-4 sm:p-5 cursor-pointer transition-all hover:border-primary/50"
              >
                <DirectTmdbImg
                  path={movie.backdrop_path || movie.poster_path}
                  size="w780"
                  alt={movie.title}
                  loading="eager"
                  className="absolute inset-0 w-full h-full object-cover object-[center_22%] transition-transform duration-500 ease-out group-hover:scale-[1.06]"
                  fallback={<div className="absolute inset-0 bg-elevated" />}
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0D111A]/95 via-[#0D111A]/45 to-[#0D111A]/15" />

                <div className="absolute top-3.5 inset-x-4 z-10 flex items-center justify-between gap-2">
                  <span className="px-2.5 py-0.5 rounded-full bg-[#0D111A]/75 backdrop-blur-md text-[10.5px] font-bold text-primary tabular-nums ring-1 ring-white/15">
                    #{String(rank).padStart(2, "0")} Pick
                  </span>
                  <button
                    type="button"
                    data-testid="card-favorite-btn"
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleFavorite(movie);
                    }}
                    aria-pressed={inFav}
                    aria-label={inFav ? "Remove from Favorites" : "Add to Favorites"}
                    className={cn(
                      "w-8 h-8 rounded-full grid place-items-center cursor-pointer backdrop-blur-md transition",
                      inFav ? "bg-rose-500 text-white" : "bg-[#0D111A]/65 hover:bg-rose-500 text-white ring-1 ring-white/15"
                    )}
                  >
                    <Heart className={cn("w-3.5 h-3.5", inFav && "fill-current")} />
                  </button>
                </div>

                <div className="relative z-10 flex items-end justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="font-heading text-lg sm:text-xl font-extrabold text-white leading-tight line-clamp-1 group-hover:text-primary transition-colors">
                      {movie.title}
                    </h3>
                    <p className="text-[11.5px] text-white/75 tabular-nums mt-0.5">
                      {yr !== "--" ? yr : "Film"}
                      {typeof movie.vote_average === "number" && movie.vote_average > 0
                        ? ` · ★ ${movie.vote_average.toFixed(1)}`
                        : ""}
                    </p>
                  </div>
                  <button
                    type="button"
                    data-testid="card-watchlist-btn"
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleWatchlist(movie);
                    }}
                    aria-pressed={inWl}
                    aria-label={inWl ? "Remove from Watchlist" : "Add to Watchlist"}
                    className={cn(
                      "h-8 px-3 rounded-full text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer shrink-0 transition shadow-md",
                      inWl
                        ? "bg-primary text-primary-foreground"
                        : "bg-white/90 hover:bg-primary text-[#141923] hover:text-primary-foreground"
                    )}
                  >
                    {inWl ? <Check className="w-3.5 h-3.5 stroke-[2.5]" /> : <Plus className="w-3.5 h-3.5 stroke-[2.5]" />}
                    <span>{inWl ? "Saved" : "Watchlist"}</span>
                  </button>
                </div>
              </article>
            );
          })}
      </div>
    </section>
  );
}

/**
 * 2. 4-Up "Tonight's Vibe" Tilted Poster-Fan Deck (Gen Z Interactive Category Cards)
 */
function MoodVibeDeck({
  sciFi,
  noir,
  action,
  indian,
  onSelectCategory,
}: {
  sciFi: Movie[];
  noir: Movie[];
  action: Movie[];
  indian: Movie[];
  onSelectCategory: (id: string) => void;
}) {
  const tiles = [
    {
      id: "sci_fi",
      tag: "COSMIC",
      title: "Sci-Fi Worlds",
      subtitle: "Big futures & mind-benders",
      glow: "from-sky-500/20 via-sky-500/5 to-transparent",
      pill: "text-sky-400 bg-sky-500/15 ring-sky-400/25",
      posters: sciFi.slice(0, 3),
    },
    {
      id: "mind_bending",
      tag: "TWISTED",
      title: "Noir & Mystery",
      subtitle: "Sleek puzzles & late nights",
      glow: "from-violet-500/20 via-violet-500/5 to-transparent",
      pill: "text-violet-300 bg-violet-500/15 ring-violet-400/25",
      posters: noir.slice(0, 3),
    },
    {
      id: "adrenaline",
      tag: "KINETIC",
      title: "High Velocity",
      subtitle: "Action, heists & pure adrenaline",
      glow: "from-amber-500/20 via-amber-500/5 to-transparent",
      pill: "text-amber-300 bg-amber-500/15 ring-amber-400/25",
      posters: action.slice(0, 3),
    },
    {
      id: "indian_cinema",
      tag: "REGIONAL",
      title: "Indian Waves",
      subtitle: "Tamil, Malayalam, Hindi & more",
      glow: "from-primary/25 via-primary/5 to-transparent",
      pill: "text-primary bg-primary/15 ring-primary/25",
      posters: indian.slice(0, 3),
    },
  ];

  return (
    <section aria-label="Pick Tonight's Vibe" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
      {tiles.map((tile) => (
        <button
          key={tile.id}
          type="button"
          onClick={() => onSelectCategory(tile.id)}
          className="group relative text-left rounded-2xl bg-card/90 glass-rim border border-border/70 dark:border-white/[0.08] hover:border-primary/45 p-4 overflow-hidden flex items-center justify-between gap-3 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_16px_32px_-16px_rgba(5,8,15,0.6)] cursor-pointer"
        >
          <div
            aria-hidden="true"
            className={cn("pointer-events-none absolute inset-0 bg-gradient-to-br opacity-80 group-hover:opacity-100 transition-opacity", tile.glow)}
          />
          <div className="relative z-10 min-w-0 space-y-1.5">
            <span className={cn("inline-flex px-2 py-0.5 rounded-md ring-1 text-[9.5px] font-bold tracking-[0.14em]", tile.pill)}>
              {tile.tag}
            </span>
            <h3 className="font-heading text-sm sm:text-[15px] font-bold text-foreground group-hover:text-primary transition-colors truncate">
              {tile.title}
            </h3>
            <p className="text-[11px] text-muted-foreground line-clamp-1">{tile.subtitle}</p>
          </div>

          {/* Fanned Mini Poster Stack */}
          <div className="relative z-10 w-[72px] h-[64px] shrink-0">
            {tile.posters.slice(0, 3).map((m, idx) => {
              const poses = [
                "left-0 top-1.5 -rotate-12 group-hover:-rotate-[18deg] z-10",
                "left-4 top-0 rotate-0 z-20 group-hover:-translate-y-1",
                "left-8 top-2 rotate-12 group-hover:rotate-[18deg] z-10",
              ];
              return (
                <div
                  key={m.tmdb_id || m.id || idx}
                  className={cn(
                    "absolute w-9 h-[54px] rounded-md overflow-hidden bg-elevated ring-1 ring-white/20 shadow-md transition-transform duration-300",
                    poses[idx]
                  )}
                >
                  <DirectTmdbImg
                    path={m.poster_path}
                    size="w185"
                    alt=""
                    loading="eager"
                    className="w-full h-full object-cover"
                    fallback={<div className="w-full h-full bg-elevated" />}
                  />
                </div>
              );
            })}
          </div>
        </button>
      ))}
    </section>
  );
}

/**
 * Reusable Editorial Rail Section
 */
function ZineRailSection({
  title,
  subtitle,
  movies,
  ranked = false,
  bigNumeral = false,
  isLoading = false,
  watchlistMap,
  libraryMap,
  onOpenDetail,
  onToggleWatchlist,
  onToggleFavorite,
  headerSlot,
}: {
  title: string;
  subtitle?: string;
  movies: Movie[];
  ranked?: boolean;
  bigNumeral?: boolean;
  isLoading?: boolean;
  watchlistMap: Record<number, Movie>;
  libraryMap: Record<number, Movie>;
  onOpenDetail: (movie: Movie) => void;
  onToggleWatchlist: (movie: Movie) => void;
  onToggleFavorite: (movie: Movie) => void;
  headerSlot?: React.ReactNode;
}) {
  const ref = React.useRef<HTMLDivElement>(null);
  const scroll = (dir: "left" | "right") =>
    ref.current?.scrollBy({ left: dir === "left" ? -600 : 600, behavior: "smooth" });

  if (!isLoading && movies.length === 0) return null;

  return (
    <section aria-label={title} className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2.5">
        <div className="flex items-start gap-2.5">
          <span className="section-accent-bar mt-0.5" aria-hidden="true" />
          <div>
            <h2 className="font-heading font-extrabold text-xl sm:text-2xl tracking-[-0.02em] text-foreground leading-tight">
              {title}
            </h2>
            {subtitle && (
              <p className="text-[11.5px] sm:text-xs text-muted-foreground mt-0.5">
                {subtitle}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 min-w-0">
          {headerSlot}
          <div className="hidden sm:flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => scroll("left")}
              aria-label={`Scroll ${title} left`}
              className="w-8 h-8 rounded-full bg-card/90 glass-rim hover:bg-elevated text-foreground grid place-items-center cursor-pointer transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => scroll("right")}
              aria-label={`Scroll ${title} right`}
              className="w-8 h-8 rounded-full bg-card/90 glass-rim hover:bg-elevated text-foreground grid place-items-center cursor-pointer transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {isLoading && movies.length === 0 ? (
        <div className="flex gap-4 overflow-x-auto no-scrollbar pb-2">
          {Array.from({ length: 8 }).map((_, i) => (
            <div
              key={i}
              className="w-[156px] sm:w-[172px] aspect-[2/3] rounded-2xl bg-elevated animate-pulse shrink-0"
            />
          ))}
        </div>
      ) : (
        <div className="relative">
          <div ref={ref} className={cn("flex overflow-x-auto no-scrollbar py-2 pr-10 scroll-smooth", bigNumeral ? "gap-5 sm:gap-6" : "gap-4")}>
            {movies.map((m, idx) => {
              const id = Number(m.tmdb_id || m.id);
              return (
                <ZinePosterCard
                  key={id || idx}
                  movie={m}
                  rank={ranked ? idx + 1 : undefined}
                  bigNumeral={bigNumeral}
                  inWatchlist={Boolean(id && watchlistMap[id])}
                  inFavorite={Boolean(id && libraryMap[id]?.is_favorite)}
                  onOpenDetail={onOpenDetail}
                  onToggleWatchlist={onToggleWatchlist}
                  onToggleFavorite={onToggleFavorite}
                />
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
  );
}

/**
 * Sticky Tabbed Leaderboard ("Live Pulse · Sci-Fi | Action")
 */
function TabbedPulseLeaderboard({
  sciFiMovies,
  actionMovies,
  watchlistMap,
  libraryMap,
  onOpenDetail,
  onToggleWatchlist,
  onToggleFavorite,
  onSelectCategory,
}: {
  sciFiMovies: Movie[];
  actionMovies: Movie[];
  watchlistMap: Record<number, Movie>;
  libraryMap: Record<number, Movie>;
  onOpenDetail: (movie: Movie) => void;
  onToggleWatchlist: (movie: Movie) => void;
  onToggleFavorite: (movie: Movie) => void;
  onSelectCategory: (id: string) => void;
}) {
  const [tab, setTab] = React.useState<"sci_fi" | "adrenaline">("sci_fi");
  const activeList = tab === "sci_fi" ? sciFiMovies.slice(0, 6) : actionMovies.slice(0, 6);

  if (sciFiMovies.length === 0 && actionMovies.length === 0) return null;

  return (
    <aside
      aria-label="Live Pulse Leaderboard"
      className="xl:sticky xl:top-24 rounded-3xl bg-gradient-to-b from-card to-card/80 glass-rim border border-border/70 dark:border-white/[0.08] p-5 space-y-4 shadow-[0_20px_44px_-22px_rgba(5,8,15,0.6)]"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="space-y-0.5">
          <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-[0.14em] text-primary">
            <Sparkles className="w-3 h-3" />
            Live Pulse
          </span>
          <h3 className="font-heading text-lg font-extrabold text-foreground tracking-[-0.02em]">
            Hot Lists
          </h3>
        </div>

        <button
          type="button"
          onClick={() => onSelectCategory(tab)}
          className="h-7 px-3 rounded-full bg-elevated hover:bg-primary hover:text-primary-foreground text-[11px] font-semibold text-foreground transition cursor-pointer shrink-0"
        >
          View all
        </button>
      </div>

      {/* Segmented Toggle Pill */}
      <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-elevated/90 border border-border/60 dark:border-white/[0.06]">
        <button
          type="button"
          aria-pressed={tab === "sci_fi"}
          onClick={() => setTab("sci_fi")}
          className={cn(
            "h-8 rounded-lg text-xs font-bold transition cursor-pointer",
            tab === "sci_fi"
              ? "bg-primary text-primary-foreground shadow-sm"
              : "text-muted-foreground hover:text-foreground"
          )}
        >
          Sci-Fi
        </button>
        <button
          type="button"
          aria-pressed={tab === "adrenaline"}
          onClick={() => setTab("adrenaline")}
          className={cn(
            "h-8 rounded-lg text-xs font-bold transition cursor-pointer",
            tab === "adrenaline"
              ? "bg-primary text-primary-foreground shadow-sm"
              : "text-muted-foreground hover:text-foreground"
          )}
        >
          Action
        </button>
      </div>

      <div className="divide-y divide-border/50">
        {activeList.map((m, idx) => {
          const id = Number(m.tmdb_id || m.id);
          const inWatchlist = Boolean(id && watchlistMap[id]);
          const inFavorite = Boolean(id && libraryMap[id]?.is_favorite);
          const yr = formatYear(m.release_date);
          return (
            <div
              key={id || idx}
              onClick={(e) => {
                if ((e.target as HTMLElement)?.closest("button")) return;
                onOpenDetail(m);
              }}
              className="flex items-center gap-2.5 py-2.5 px-1.5 -mx-1.5 rounded-2xl hover:bg-elevated/70 transition cursor-pointer group"
            >
              <span className="w-5 text-xs font-extrabold text-foreground/45 group-hover:text-primary tabular-nums text-center shrink-0 transition-colors">
                {String(idx + 1).padStart(2, "0")}
              </span>
              <div className="w-10 h-[58px] rounded-lg overflow-hidden bg-elevated shrink-0 ring-1 ring-black/[0.06] dark:ring-white/10 shadow">
                <DirectTmdbImg
                  path={m.poster_path}
                  size="w185"
                  alt={m.title}
                  loading="eager"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  fallback={
                    <div className="w-full h-full grid place-items-center text-muted-foreground/40">
                      <Film className="w-3.5 h-3.5" />
                    </div>
                  }
                />
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-heading text-xs sm:text-[13px] font-semibold text-foreground line-clamp-1 group-hover:text-primary transition-colors">
                  {m.title}
                </p>
                <p className="text-[11px] text-muted-foreground tabular-nums mt-0.5">
                  {yr !== "--" ? yr : "Film"}
                  {typeof m.vote_average === "number" && m.vote_average > 0
                    ? ` · ★ ${m.vote_average.toFixed(1)}`
                    : ""}
                </p>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  aria-pressed={inFavorite}
                  aria-label={inFavorite ? "Remove from Favorites" : "Add to Favorites"}
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleFavorite(m);
                  }}
                  className={cn(
                    "w-7 h-7 rounded-full grid place-items-center transition cursor-pointer",
                    inFavorite
                      ? "bg-rose-500 text-white"
                      : "bg-elevated hover:bg-rose-500 text-muted-foreground hover:text-white"
                  )}
                >
                  <Heart className={cn("w-3 h-3", inFavorite && "fill-current")} />
                </button>
                <button
                  type="button"
                  aria-pressed={inWatchlist}
                  aria-label={inWatchlist ? "Remove from Watchlist" : "Add to Watchlist"}
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleWatchlist(m);
                  }}
                  className={cn(
                    "h-7 px-2.5 rounded-full text-[10.5px] font-bold inline-flex items-center gap-1 transition cursor-pointer",
                    inWatchlist
                      ? "bg-primary/20 text-primary ring-1 ring-primary/40"
                      : "bg-elevated hover:bg-primary hover:text-primary-foreground text-foreground"
                  )}
                >
                  {inWatchlist ? <Check className="w-3 h-3 stroke-[2.5]" /> : <Plus className="w-3 h-3 stroke-[2.5]" />}
                  <span>{inWatchlist ? "Saved" : "Add"}</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </aside>
  );
}

/**
 * 5. Widescreen 16:10 Backdrop Stills Gallery ("Critically Acclaimed")
 */
function WidescreenStillsSection({
  title,
  subtitle,
  movies,
  isLoading,
  watchlistMap,
  libraryMap,
  onOpenDetail,
  onToggleWatchlist,
  onToggleFavorite,
  onViewAll,
}: {
  title: string;
  subtitle: string;
  movies: Movie[];
  isLoading: boolean;
  watchlistMap: Record<number, Movie>;
  libraryMap: Record<number, Movie>;
  onOpenDetail: (movie: Movie) => void;
  onToggleWatchlist: (movie: Movie) => void;
  onToggleFavorite: (movie: Movie) => void;
  onViewAll: () => void;
}) {
  const picks = React.useMemo(() => movies.filter((m) => m.backdrop_path || m.poster_path).slice(0, 6), [movies]);
  if (!isLoading && picks.length === 0) return null;

  return (
    <section aria-label={title} className="space-y-4">
      <div className="flex items-end justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <span className="section-accent-bar mt-0.5" aria-hidden="true" />
          <div>
            <h2 className="font-heading font-extrabold text-xl sm:text-2xl tracking-[-0.02em] text-foreground leading-tight">
              {title}
            </h2>
            <p className="text-[11.5px] sm:text-xs text-muted-foreground mt-0.5">{subtitle}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onViewAll}
          className="text-xs font-semibold text-primary hover:underline inline-flex items-center gap-1 cursor-pointer shrink-0"
        >
          <span>See all</span>
          <ArrowUpRight className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {picks.map((m) => {
          const id = Number(m.tmdb_id || m.id);
          const inWl = Boolean(id && watchlistMap[id]);
          const inFav = Boolean(id && libraryMap[id]?.is_favorite);
          const yr = formatYear(m.release_date);
          return (
            <article
              key={id}
              data-testid="movie-card"
              data-movie-id={id}
              onClick={(e) => {
                if ((e.target as HTMLElement)?.closest("button")) return;
                onOpenDetail(m);
              }}
              className="group relative aspect-[16/10] rounded-2xl overflow-hidden bg-elevated border border-border/60 dark:border-white/[0.08] hover:border-primary/50 shadow-[0_14px_34px_-16px_rgba(5,8,15,0.65)] flex flex-col justify-end p-4 cursor-pointer transition-all hover:-translate-y-0.5"
            >
              <DirectTmdbImg
                path={m.backdrop_path || m.poster_path}
                size="w780"
                alt={m.title}
                loading="eager"
                className="absolute inset-0 w-full h-full object-cover object-[center_24%] transition-transform duration-500 ease-out group-hover:scale-[1.06]"
                fallback={<div className="absolute inset-0 bg-elevated" />}
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0D111A]/95 via-[#0D111A]/40 to-transparent" />

              <div className="absolute top-3 inset-x-3 z-10 flex items-center justify-between gap-2">
                {typeof m.vote_average === "number" && m.vote_average > 0 ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#0D111A]/80 backdrop-blur-md text-amber-300 text-[11px] font-bold tabular-nums ring-1 ring-white/15">
                    <Star className="w-3 h-3 fill-current stroke-none" />
                    {m.vote_average.toFixed(1)}
                  </span>
                ) : (
                  <span />
                )}
                <button
                  type="button"
                  data-testid="card-favorite-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleFavorite(m);
                  }}
                  aria-pressed={inFav}
                  aria-label={inFav ? "Remove from Favorites" : "Add to Favorites"}
                  className={cn(
                    "w-8 h-8 rounded-full grid place-items-center cursor-pointer backdrop-blur-md transition",
                    inFav ? "bg-rose-500 text-white" : "bg-[#0D111A]/65 hover:bg-rose-500 text-white ring-1 ring-white/15"
                  )}
                >
                  <Heart className={cn("w-3.5 h-3.5", inFav && "fill-current")} />
                </button>
              </div>

              <div className="relative z-10 flex items-end justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="font-heading text-base font-bold text-white line-clamp-1 group-hover:text-primary transition-colors">
                    {m.title}
                  </h3>
                  <p className="text-[11px] text-white/75 tabular-nums">
                    {yr !== "--" ? yr : "Classic"}
                    {resolvePinGenres(m, 1)[0] ? ` · ${resolvePinGenres(m, 1)[0]}` : ""}
                  </p>
                </div>
                <button
                  type="button"
                  data-testid="card-watchlist-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleWatchlist(m);
                  }}
                  aria-pressed={inWl}
                  aria-label={inWl ? "Remove from Watchlist" : "Add to Watchlist"}
                  className={cn(
                    "h-7 px-2.5 rounded-full text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer shrink-0 transition",
                    inWl ? "bg-primary text-primary-foreground" : "bg-white/90 hover:bg-primary text-[#141923] hover:text-primary-foreground"
                  )}
                >
                  {inWl ? <Check className="w-3 h-3 stroke-[2.5]" /> : <Plus className="w-3 h-3 stroke-[2.5]" />}
                  <span>{inWl ? "Saved" : "Watchlist"}</span>
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}

/**
 * 8. Cinema Ticket-Stub Strip ("Arriving Soon")
 */
function TicketStubComingSoon({
  movies,
  isLoading,
  watchlistMap,
  onOpenDetail,
  onToggleWatchlist,
}: {
  movies: Movie[];
  isLoading: boolean;
  watchlistMap: Record<number, Movie>;
  onOpenDetail: (movie: Movie) => void;
  onToggleWatchlist: (movie: Movie) => void;
}) {
  const ref = React.useRef<HTMLDivElement>(null);
  const scroll = (dir: "left" | "right") =>
    ref.current?.scrollBy({ left: dir === "left" ? -560 : 560, behavior: "smooth" });

  if (!isLoading && movies.length === 0) return null;

  return (
    <section aria-label="Arriving Soon" className="space-y-4">
      <div className="flex items-end justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <span className="section-accent-bar mt-0.5" aria-hidden="true" />
          <div>
            <h2 className="font-heading font-extrabold text-xl sm:text-2xl tracking-[-0.02em] text-foreground leading-tight inline-flex items-center gap-2">
              <span>Arriving Soon</span>
              <Ticket className="w-5 h-5 text-primary" />
            </h2>
            <p className="text-[11.5px] sm:text-xs text-muted-foreground mt-0.5">
              Tear-stub theatrical drops to queue early
            </p>
          </div>
        </div>
        <div className="hidden sm:flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => scroll("left")}
            aria-label="Scroll Arriving Soon left"
            className="w-8 h-8 rounded-full bg-card/90 glass-rim hover:bg-elevated text-foreground grid place-items-center cursor-pointer transition"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => scroll("right")}
            aria-label="Scroll Arriving Soon right"
            className="w-8 h-8 rounded-full bg-card/90 glass-rim hover:bg-elevated text-foreground grid place-items-center cursor-pointer transition"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div ref={ref} className="flex gap-3.5 overflow-x-auto no-scrollbar pb-2 scroll-smooth">
        {movies.slice(0, 12).map((m) => {
          const id = Number(m.tmdb_id || m.id);
          const inWl = Boolean(id && watchlistMap[id]);
          const yr = formatYear(m.release_date);
          return (
            <article
              key={id}
              data-testid="movie-card"
              data-movie-id={id}
              onClick={(e) => {
                if ((e.target as HTMLElement)?.closest("button")) return;
                onOpenDetail(m);
              }}
              className="group relative w-[236px] shrink-0 rounded-2xl bg-card/90 glass-rim border border-border/70 dark:border-white/[0.08] hover:border-primary/50 overflow-hidden cursor-pointer transition-all hover:-translate-y-0.5 flex flex-col"
            >
              <div className="flex items-center gap-3 p-3">
                <div className="w-14 h-20 rounded-xl overflow-hidden bg-elevated shrink-0 ring-1 ring-white/10">
                  <DirectTmdbImg
                    path={m.poster_path}
                    size="w185"
                    alt={m.title}
                    loading="eager"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    fallback={<div className="w-full h-full bg-elevated" />}
                  />
                </div>
                <div className="min-w-0 space-y-1">
                  <span className="inline-flex px-2 py-0.5 rounded bg-primary/15 text-primary text-[10px] font-bold uppercase tracking-wider tabular-nums">
                    {yr !== "--" ? yr : "Soon"}
                  </span>
                  <h3 className="font-heading text-xs sm:text-[13px] font-bold text-foreground line-clamp-2 leading-snug group-hover:text-primary transition-colors">
                    {m.title}
                  </h3>
                </div>
              </div>

              {/* Ticket Perforation Divider */}
              <div className="relative flex items-center">
                <span className="w-3 h-3 rounded-full bg-background -ml-1.5 border border-border/60 dark:border-white/10" />
                <div className="flex-1 border-t border-dashed border-border/80 dark:border-white/15" />
                <span className="w-3 h-3 rounded-full bg-background -mr-1.5 border border-border/60 dark:border-white/10" />
              </div>

              <div className="px-3 py-2.5 flex items-center justify-between gap-2">
                <span className="text-[10.5px] font-medium text-muted-foreground uppercase tracking-wider">
                  Admit One
                </span>
                <button
                  type="button"
                  data-testid="card-watchlist-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleWatchlist(m);
                  }}
                  aria-pressed={inWl}
                  aria-label={inWl ? `Remove ${m.title} from Watchlist` : `Queue ${m.title} in Watchlist`}
                  className={cn(
                    "h-7 px-2.5 rounded-full text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer transition",
                    inWl
                      ? "bg-primary text-primary-foreground"
                      : "bg-elevated hover:bg-primary hover:text-primary-foreground text-foreground"
                  )}
                >
                  {inWl ? <Check className="w-3 h-3 stroke-[2.5]" /> : <Plus className="w-3 h-3 stroke-[2.5]" />}
                  <span>{inWl ? "Queued" : "Queue"}</span>
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}

/**
 * Gen Z Editorial Cinema Zine & Bento Discovery Board
 */
export function DefaultDiscoverPinterestBoard({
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
  const safeTrending = React.useMemo(() => filterSafePublicMovies(trendingMovies), [trendingMovies]);
  const safeAcclaimed = React.useMemo(() => filterSafePublicMovies(acclaimedMovies), [acclaimedMovies]);
  const safeGems = React.useMemo(() => filterSafePublicMovies(hiddenGemsMovies), [hiddenGemsMovies]);
  const safeIndian = React.useMemo(() => filterSafePublicMovies(indianMovies), [indianMovies]);
  const safeSciFi = React.useMemo(() => filterSafePublicMovies(sciFiMovies), [sciFiMovies]);
  const safeAdrenaline = React.useMemo(() => filterSafePublicMovies(adrenalineMovies), [adrenalineMovies]);
  const safeBeyond = React.useMemo(() => filterSafePublicMovies(beyondMovies), [beyondMovies]);
  const safeComingSoon = React.useMemo(() => filterSafePublicMovies(comingSoonMovies), [comingSoonMovies]);

  const uniqueActionMovies = React.useMemo(() => {
    const sciFiIds = new Set(safeSciFi.slice(0, 6).map((m) => Number(m.tmdb_id || m.id)));
    return safeAdrenaline.filter((m) => !sciFiIds.has(Number(m.tmdb_id || m.id)));
  }, [safeSciFi, safeAdrenaline]);

  const popularThisWeek = React.useMemo(() => {
    const trendingIds = new Set(safeTrending.slice(0, 10).map((m) => Number(m.tmdb_id || m.id)));
    const seen = new Set<number>();
    const combined = [...safeAdrenaline, ...safeSciFi, ...safeBeyond, ...safeAcclaimed];
    return combined
      .filter((m) => {
        const id = Number(m.tmdb_id || m.id);
        if (!id || seen.has(id) || trendingIds.has(id) || !m.poster_path) return false;
        seen.add(id);
        return true;
      })
      .sort((a, b) => Number((b as any).popularity || 0) - Number((a as any).popularity || 0))
      .slice(0, 12);
  }, [safeTrending, safeAdrenaline, safeSciFi, safeBeyond, safeAcclaimed]);

  return (
    <div className="space-y-10 sm:space-y-12">
      {/* 1. Asymmetric 3-Tile Widescreen Bento Spotlight */}
      <BentoSpotlightStage
        movies={safeTrending}
        isLoading={isLoading}
        watchlistMap={watchlistMap}
        libraryMap={libraryMap}
        onOpenDetail={onOpenDetail}
        onToggleWatchlist={onToggleWatchlist}
        onToggleFavorite={onToggleFavorite}
      />

      {/* 2. Interactive 4-Up Mood Vibe Poster-Fan Deck */}
      <MoodVibeDeck
        sciFi={safeSciFi}
        noir={safeBeyond.length >= 3 ? safeBeyond : safeGems}
        action={uniqueActionMovies.length >= 3 ? uniqueActionMovies : safeAdrenaline}
        indian={safeIndian}
        onSelectCategory={onSelectCategory}
      />

      {/* 3. Hollow-Stroke Numeral Trending Chart */}
      <ZineRailSection
        title="Top Trending"
        subtitle="The films everyone is logging & talking about today"
        movies={safeTrending.slice(0, 10)}
        ranked={true}
        bigNumeral={true}
        isLoading={isLoading}
        watchlistMap={watchlistMap}
        libraryMap={libraryMap}
        onOpenDetail={onOpenDetail}
        onToggleWatchlist={onToggleWatchlist}
        onToggleFavorite={onToggleFavorite}
      />

      {/* 4. Asymmetric 8+4 Split: Popular This Week Grid + Sticky Hot Lists Leaderboard */}
      <section aria-label="Popular This Week" className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-8 space-y-4 min-w-0">
          <div className="flex items-start gap-2.5">
            <span className="section-accent-bar mt-0.5" aria-hidden="true" />
            <div>
              <h2 className="font-heading font-extrabold text-xl sm:text-2xl tracking-[-0.02em] text-foreground leading-tight">
                Popular This Week
              </h2>
              <p className="text-[11.5px] sm:text-xs text-muted-foreground mt-0.5">
                Breakout crowd favorites &amp; buzzy releases right now
              </p>
            </div>
          </div>

          {isLoading && popularThisWeek.length === 0 ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
              {Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="aspect-[2/3] rounded-2xl bg-elevated animate-pulse" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
              {popularThisWeek.slice(0, 8).map((m) => {
                const id = Number(m.tmdb_id || m.id);
                return (
                  <ZinePosterCard
                    key={id}
                    movie={m}
                    fluid={true}
                    inWatchlist={Boolean(id && watchlistMap[id])}
                    inFavorite={Boolean(id && libraryMap[id]?.is_favorite)}
                    onOpenDetail={onOpenDetail}
                    onToggleWatchlist={onToggleWatchlist}
                    onToggleFavorite={onToggleFavorite}
                  />
                );
              })}
            </div>
          )}
        </div>

        <div className="xl:col-span-4 min-w-0">
          <TabbedPulseLeaderboard
            sciFiMovies={safeSciFi}
            actionMovies={uniqueActionMovies}
            watchlistMap={watchlistMap}
            libraryMap={libraryMap}
            onOpenDetail={onOpenDetail}
            onToggleWatchlist={onToggleWatchlist}
            onToggleFavorite={onToggleFavorite}
            onSelectCategory={onSelectCategory}
          />
        </div>
      </section>

      {/* 5. Widescreen 16:10 Backdrop Stills Showcase */}
      <WidescreenStillsSection
        title="Critically Acclaimed"
        subtitle="Timeless frames & consensus modern classics"
        movies={safeAcclaimed}
        isLoading={isLoading}
        watchlistMap={watchlistMap}
        libraryMap={libraryMap}
        onOpenDetail={onOpenDetail}
        onToggleWatchlist={onToggleWatchlist}
        onToggleFavorite={onToggleFavorite}
        onViewAll={() => onSelectCategory("critically_acclaimed")}
      />

      {/* 6. Hidden Gems Portrait Rail */}
      <ZineRailSection
        title="Hidden Gems"
        subtitle="Under-the-radar picks worth bragging about first"
        movies={safeGems.slice(0, 14)}
        isLoading={isLoading}
        watchlistMap={watchlistMap}
        libraryMap={libraryMap}
        onOpenDetail={onOpenDetail}
        onToggleWatchlist={onToggleWatchlist}
        onToggleFavorite={onToggleFavorite}
      />

      {/* 7. Regional Wave: Indian Cinema */}
      <ZineRailSection
        title="Indian Cinema"
        subtitle="Tamil, Hindi, Malayalam, Telugu, Kannada & more"
        movies={safeIndian.slice(0, 14)}
        isLoading={isLoadingIndian}
        watchlistMap={watchlistMap}
        libraryMap={libraryMap}
        onOpenDetail={onOpenDetail}
        onToggleWatchlist={onToggleWatchlist}
        onToggleFavorite={onToggleFavorite}
        headerSlot={
          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar py-0.5 min-w-0">
            {INDIAN_REGIONAL_TABS.map((lang) => {
              const active = indianLang === lang.code;
              return (
                <button
                  key={lang.code}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onSelectIndianLang(lang.code)}
                  className={cn(
                    "h-7 px-2.5 rounded-full text-[11px] font-medium transition cursor-pointer shrink-0",
                    active
                      ? "bg-primary text-primary-foreground font-bold shadow-sm"
                      : "bg-card/85 hover:bg-elevated text-muted-foreground hover:text-foreground"
                  )}
                >
                  {lang.label}
                </button>
              );
            })}
          </div>
        }
      />

      {/* 8. Ticket-Stub Upcoming Drops */}
      <TicketStubComingSoon
        movies={safeComingSoon}
        isLoading={isLoading}
        watchlistMap={watchlistMap}
        onOpenDetail={onOpenDetail}
        onToggleWatchlist={onToggleWatchlist}
      />
    </div>
  );
}
