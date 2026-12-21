"use client";

import * as React from "react";
import { Bookmark, Check, ChevronLeft, ChevronRight, Film, Heart, Plus, Star } from "lucide-react";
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
  size: "w185" | "w342" | "w500" | "w780";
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

function PremiumDiscoverCard({
  movie,
  rank,
  inWatchlist,
  inFavorite,
  onOpenDetail,
  onToggleWatchlist,
  onToggleFavorite,
}: {
  movie: Movie;
  rank?: number;
  inWatchlist: boolean;
  inFavorite: boolean;
  onOpenDetail: (movie: Movie) => void;
  onToggleWatchlist: (movie: Movie) => void;
  onToggleFavorite: (movie: Movie) => void;
}) {
  const yr = formatYear(movie.release_date);

  return (
    <article
      data-testid="movie-card"
      data-movie-id={movie.tmdb_id || movie.id}
      onClick={(e) => {
        if ((e.target as HTMLElement)?.closest("button, a")) return;
        onOpenDetail(movie);
      }}
      className="w-[152px] sm:w-[168px] lg:w-[178px] shrink-0 space-y-2 group cursor-pointer"
    >
      {/* Elevated 2:3 Poster Frame with Subtle Sheen & Frosted Hover Action Tray */}
      <div className="relative w-full aspect-[2/3] rounded-2xl overflow-hidden bg-elevated ring-1 ring-black/[0.06] dark:ring-white/[0.08] shadow-[0_10px_28px_-10px_rgba(5,8,15,0.55)] transition-all duration-300 ease-out group-hover:-translate-y-1 group-hover:ring-primary/55 group-hover:shadow-[0_22px_40px_-14px_rgba(5,8,15,0.75),0_0_24px_-8px_rgba(0,220,104,0.3)]">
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

        {/* Crisp Corner Rank Numeral */}
        {typeof rank === "number" && (
          <span className="pointer-events-none absolute top-2 left-2 z-10 min-w-[24px] h-6 px-1.5 rounded-lg bg-[#141923]/90 backdrop-blur-md text-xs font-bold text-primary grid place-items-center tabular-nums ring-1 ring-white/10 shadow-md">
            {rank}
          </span>
        )}

        {/* Saved / Favorite Active Corner Indicator */}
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

      {/* Title + Always-Accessible Quick Watchlist Micro-Button (works on touch & non-hover too!) */}
      <div className="px-0.5 flex items-start justify-between gap-1.5">
        <div className="min-w-0">
          <p className="font-heading text-xs sm:text-[13px] font-semibold text-foreground line-clamp-1 group-hover:text-primary transition-colors">
            {movie.title}
          </p>
          <p className="text-[11px] text-muted-foreground tabular-nums truncate">
            {yr !== "--" ? yr : "Film"}
            {typeof movie.vote_average === "number" && movie.vote_average > 0
              ? ` · ★ ${movie.vote_average.toFixed(1)}`
              : ""}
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

function PremiumRailSection({
  title,
  subtitle,
  movies,
  ranked = false,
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
    ref.current?.scrollBy({ left: dir === "left" ? -560 : 560, behavior: "smooth" });

  if (!isLoading && movies.length === 0) return null;

  return (
    <section aria-label={title} className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2.5">
        <div className="flex items-start gap-2.5">
          <span className="section-accent-bar mt-0.5" aria-hidden="true" />
          <div>
            <h2 className="font-heading font-bold text-lg sm:text-xl tracking-[-0.015em] text-foreground leading-tight">
              {title}
            </h2>
            {subtitle && (
              <p className="text-[11px] sm:text-xs text-muted-foreground mt-0.5">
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
              className="w-[152px] sm:w-[168px] lg:w-[178px] aspect-[2/3] rounded-2xl bg-elevated animate-pulse shrink-0"
            />
          ))}
        </div>
      ) : (
        <div className="relative">
          <div ref={ref} className="flex gap-4 overflow-x-auto no-scrollbar py-1.5 pr-10 scroll-smooth">
            {movies.map((m, idx) => {
              const id = Number(m.tmdb_id || m.id);
              return (
                <PremiumDiscoverCard
                  key={id || idx}
                  movie={m}
                  rank={ranked ? idx + 1 : undefined}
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

function EditorialColumnPanel({
  title,
  subtitle,
  movies,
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
  watchlistMap: Record<number, Movie>;
  libraryMap: Record<number, Movie>;
  onOpenDetail: (movie: Movie) => void;
  onToggleWatchlist: (movie: Movie) => void;
  onToggleFavorite: (movie: Movie) => void;
  onViewAll: () => void;
}) {
  if (movies.length === 0) return null;

  return (
    <section
      aria-label={title}
      className="relative rounded-3xl bg-gradient-to-b from-card to-card/75 glass-rim border border-border/60 dark:border-white/[0.06] p-5 sm:p-6 space-y-4 overflow-hidden shadow-[0_18px_40px_-18px_rgba(5,8,15,0.4)] dark:shadow-[0_18px_40px_-18px_rgba(5,8,15,0.55)]"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5 min-w-0">
          <span className="section-accent-bar mt-0.5" aria-hidden="true" />
          <div className="min-w-0">
            <h2 className="font-heading font-bold text-base sm:text-lg text-foreground truncate">
              {title}
            </h2>
            <p className="text-[11px] text-muted-foreground truncate">{subtitle}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onViewAll}
          className="h-8 px-3 rounded-full bg-elevated hover:bg-primary hover:text-primary-foreground text-xs font-semibold text-foreground transition cursor-pointer shrink-0"
        >
          View all
        </button>
      </div>

      <div className="divide-y divide-border/50">
        {movies.slice(0, 6).map((m, idx) => {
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
              className="flex items-center gap-3 py-2.5 px-2 -mx-2 rounded-2xl hover:bg-elevated/70 transition-all cursor-pointer group"
            >
              <span className="w-5 text-xs font-bold text-foreground/45 group-hover:text-primary tabular-nums text-center shrink-0 transition-colors">
                {String(idx + 1).padStart(2, "0")}
              </span>
              <div className="w-10 h-[60px] rounded-lg overflow-hidden bg-elevated shrink-0 ring-1 ring-black/[0.06] dark:ring-white/[0.08] shadow">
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
                <p className="font-heading text-xs sm:text-sm font-semibold text-foreground line-clamp-1 group-hover:text-primary transition-colors">
                  {m.title}
                </p>
                <p className="text-[11px] text-muted-foreground tabular-nums mt-0.5">
                  {yr !== "--" ? yr : "Film"}
                  {typeof m.vote_average === "number" && m.vote_average > 0
                    ? ` · ★ ${m.vote_average.toFixed(1)}`
                    : ""}
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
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
                      : "bg-elevated/80 hover:bg-rose-500 text-muted-foreground hover:text-white"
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
                    "h-7 px-2.5 rounded-full text-[11px] font-semibold inline-flex items-center gap-1 transition cursor-pointer",
                    inWatchlist
                      ? "bg-primary/20 text-primary ring-1 ring-primary/40"
                      : "bg-elevated hover:bg-primary hover:text-primary-foreground text-foreground"
                  )}
                >
                  {inWatchlist ? (
                    <>
                      <Check className="w-3 h-3 stroke-[2.5]" />
                      <span className="hidden sm:inline">Saved</span>
                    </>
                  ) : (
                    <>
                      <Plus className="w-3 h-3 stroke-[2.5]" />
                      <span className="hidden sm:inline">Add</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

/**
 * Premium Editorial Discovery Showcase
 * Instant TMDB CDN posters, optical hover sheen, frosted glass Watchlist/Favorite
 * bottom tray + always-accessible quick-add button, Popular This Week, and dual
 * side-by-side curated index columns.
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
      .slice(0, 14);
  }, [safeTrending, safeAdrenaline, safeSciFi, safeBeyond, safeAcclaimed]);

  return (
    <div className="space-y-10 sm:space-y-12">
      <PremiumRailSection
        title="Top Trending"
        subtitle="Films drawing the strongest momentum right now"
        movies={safeTrending.slice(0, 12)}
        ranked={true}
        isLoading={isLoading}
        watchlistMap={watchlistMap}
        libraryMap={libraryMap}
        onOpenDetail={onOpenDetail}
        onToggleWatchlist={onToggleWatchlist}
        onToggleFavorite={onToggleFavorite}
      />

      <PremiumRailSection
        title="Popular This Week"
        subtitle="Most-saved & discussed releases beyond the top chart"
        movies={popularThisWeek}
        isLoading={isLoading}
        watchlistMap={watchlistMap}
        libraryMap={libraryMap}
        onOpenDetail={onOpenDetail}
        onToggleWatchlist={onToggleWatchlist}
        onToggleFavorite={onToggleFavorite}
      />

      {/* Mid-Page Split Editorial Columns */}
      {(safeSciFi.length > 0 || uniqueActionMovies.length > 0) && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <EditorialColumnPanel
            title="Sci-Fi & Speculative"
            subtitle="Cosmic worlds, futures & bold ideas"
            movies={safeSciFi}
            watchlistMap={watchlistMap}
            libraryMap={libraryMap}
            onOpenDetail={onOpenDetail}
            onToggleWatchlist={onToggleWatchlist}
            onToggleFavorite={onToggleFavorite}
            onViewAll={() => onSelectCategory("sci_fi")}
          />
          <EditorialColumnPanel
            title="Action & Thrillers"
            subtitle="High-velocity craft & taut tension"
            movies={uniqueActionMovies}
            watchlistMap={watchlistMap}
            libraryMap={libraryMap}
            onOpenDetail={onOpenDetail}
            onToggleWatchlist={onToggleWatchlist}
            onToggleFavorite={onToggleFavorite}
            onViewAll={() => onSelectCategory("high_velocity")}
          />
        </div>
      )}

      <PremiumRailSection
        title="Critically Acclaimed"
        subtitle="Highest-rated essentials recognized globally"
        movies={safeAcclaimed.slice(0, 14)}
        isLoading={isLoading}
        watchlistMap={watchlistMap}
        libraryMap={libraryMap}
        onOpenDetail={onOpenDetail}
        onToggleWatchlist={onToggleWatchlist}
        onToggleFavorite={onToggleFavorite}
      />

      <PremiumRailSection
        title="Hidden Gems"
        subtitle="Under-the-radar standouts worth discovering"
        movies={safeGems.slice(0, 14)}
        isLoading={isLoading}
        watchlistMap={watchlistMap}
        libraryMap={libraryMap}
        onOpenDetail={onOpenDetail}
        onToggleWatchlist={onToggleWatchlist}
        onToggleFavorite={onToggleFavorite}
      />

      <PremiumRailSection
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
                      ? "bg-primary text-primary-foreground font-semibold shadow-sm"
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

      <PremiumRailSection
        title="Arriving Soon"
        subtitle="Upcoming theatrical releases to queue early"
        movies={safeComingSoon.slice(0, 14)}
        isLoading={isLoading}
        watchlistMap={watchlistMap}
        libraryMap={libraryMap}
        onOpenDetail={onOpenDetail}
        onToggleWatchlist={onToggleWatchlist}
        onToggleFavorite={onToggleFavorite}
      />
    </div>
  );
}
