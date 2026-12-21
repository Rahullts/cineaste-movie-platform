"use client";

import * as React from "react";
import { ArrowUpRight, Bookmark, Check, Film, Heart, Plus, Star } from "lucide-react";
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
 * Calm, Stationary Archival Poster Card (Criterion / MUBI / Letterboxd HQ Aesthetic)
 * - ZERO bounce, ZERO card lift, ZERO zoom, ZERO diagonal sheen, ZERO neon glow
 * - Subtle flat dark action bar fades cleanly at the bottom edge on hover/focus
 * - Always-visible minimal bookmark button beside the title for instant touch/desktop save
 */
function ArchivePosterCard({
  movie,
  inWatchlist,
  inFavorite,
  onOpenDetail,
  onToggleWatchlist,
  onToggleFavorite,
}: {
  movie: Movie;
  inWatchlist: boolean;
  inFavorite: boolean;
  onOpenDetail: (movie: Movie) => void;
  onToggleWatchlist: (movie: Movie) => void;
  onToggleFavorite: (movie: Movie) => void;
}) {
  const yr = formatYear(movie.release_date);
  const rating =
    typeof movie.vote_average === "number" && movie.vote_average > 0
      ? movie.vote_average.toFixed(1)
      : null;

  return (
    <article
      data-testid="movie-card"
      data-movie-id={movie.tmdb_id || movie.id}
      onClick={(e) => {
        if ((e.target as HTMLElement)?.closest("button, a")) return;
        onOpenDetail(movie);
      }}
      className="group space-y-2 cursor-pointer min-w-0"
    >
      {/* Razor-Clean Stationary 2:3 Frame */}
      <div className="relative w-full aspect-[2/3] rounded-md overflow-hidden bg-elevated border border-border/70 dark:border-white/10 transition-colors duration-150 group-hover:border-foreground/35">
        <button
          type="button"
          onClick={() => onOpenDetail(movie)}
          aria-label={`Open ${movie.title}`}
          className="block w-full h-full cursor-pointer focus:outline-none"
        >
          <DirectTmdbImg
            path={movie.poster_path}
            size="w342"
            alt={movie.title}
            loading="eager"
            className="w-full h-full object-cover"
            fallback={
              <div className="w-full h-full grid place-items-center text-muted-foreground">
                <Film className="w-5 h-5 opacity-40" />
              </div>
            }
          />
        </button>

        {/* Quiet Top-Right Saved Marker (only when saved/favorited) */}
        {(inWatchlist || inFavorite) && (
          <div className="pointer-events-none absolute top-1.5 right-1.5 z-10 flex items-center gap-1 group-hover:opacity-0 transition-opacity duration-150">
            {inFavorite && (
              <span className="w-5 h-5 rounded-sm bg-rose-500 text-white grid place-items-center">
                <Heart className="w-2.5 h-2.5 fill-current" />
              </span>
            )}
            {inWatchlist && (
              <span className="w-5 h-5 rounded-sm bg-primary text-primary-foreground grid place-items-center">
                <Check className="w-3 h-3 stroke-[2.5]" />
              </span>
            )}
          </div>
        )}

        {/* Flat Matte Bottom Action Bar — Pure Opacity Fade (No Slide/Bounce) */}
        <div className="absolute inset-x-0 bottom-0 z-20 p-1.5 bg-[#0E121B]/90 border-t border-white/10 flex items-center gap-1 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity duration-150 pointer-events-none group-hover:pointer-events-auto group-focus-within:pointer-events-auto">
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
              "flex-1 h-7 px-2 rounded-sm text-[11px] font-semibold inline-flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap",
              inWatchlist
                ? "bg-primary text-primary-foreground"
                : "bg-white text-[#14181C] hover:bg-primary hover:text-primary-foreground"
            )}
          >
            {inWatchlist ? (
              <>
                <Check className="w-3 h-3 stroke-[2.5]" />
                <span>Saved</span>
              </>
            ) : (
              <>
                <Plus className="w-3 h-3 stroke-[2.5]" />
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
            className={cn(
              "w-7 h-7 rounded-sm grid place-items-center transition-colors cursor-pointer shrink-0",
              inFavorite
                ? "bg-rose-500 text-white"
                : "bg-white/10 hover:bg-rose-500 text-white"
            )}
          >
            <Heart className={cn("w-3 h-3", inFavorite && "fill-current")} />
          </button>
        </div>
      </div>

      {/* Minimal Archival Caption + Always-Accessible Quick Bookmark */}
      <div className="flex items-start justify-between gap-1.5 min-w-0">
        <div className="min-w-0">
          <p className="text-[12.5px] font-semibold text-foreground leading-snug line-clamp-1 group-hover:text-primary transition-colors">
            {movie.title}
          </p>
          <p className="text-[11px] text-muted-foreground tabular-nums truncate">
            {yr !== "--" ? yr : "—"}
            {rating ? ` · ${rating}` : ""}
          </p>
        </div>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleWatchlist(movie);
          }}
          aria-pressed={inWatchlist}
          aria-label={inWatchlist ? `Remove ${movie.title} from Watchlist` : `Add ${movie.title} to Watchlist`}
          title={inWatchlist ? "In Watchlist" : "Add to Watchlist"}
          className={cn(
            "w-6 h-6 rounded-sm grid place-items-center transition-colors shrink-0 cursor-pointer mt-0.5",
            inWatchlist
              ? "text-primary bg-primary/15"
              : "text-muted-foreground/75 hover:text-foreground hover:bg-elevated"
          )}
        >
          {inWatchlist ? <Check className="w-3.5 h-3.5 stroke-[2.5]" /> : <Bookmark className="w-3.5 h-3.5" />}
        </button>
      </div>
    </article>
  );
}

/**
 * Sharp Swiss-Editorial Print Column (Critically Acclaimed | Hidden Gems | Arriving Soon)
 */
function ArchivalSheetColumn({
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
  onViewAll?: () => void;
}) {
  if (movies.length === 0) return null;

  return (
    <section aria-label={title} className="border-t border-foreground/20 dark:border-white/20 pt-4 space-y-3">
      <div className="flex items-baseline justify-between gap-2 pb-1">
        <div className="min-w-0">
          <h2 className="font-heading text-base font-bold tracking-[-0.015em] text-foreground">
            {title}
          </h2>
          <p className="text-[11px] text-muted-foreground truncate">{subtitle}</p>
        </div>
        {onViewAll && (
          <button
            type="button"
            onClick={onViewAll}
            className="text-[11px] font-medium text-muted-foreground hover:text-primary inline-flex items-center gap-0.5 cursor-pointer shrink-0 transition-colors"
          >
            <span>All</span>
            <ArrowUpRight className="w-3 h-3" />
          </button>
        )}
      </div>

      <div className="divide-y divide-border">
        {movies.slice(0, 6).map((m, idx) => {
          const id = Number(m.tmdb_id || m.id);
          const inWl = Boolean(id && watchlistMap[id]);
          const inFav = Boolean(id && libraryMap[id]?.is_favorite);
          const yr = formatYear(m.release_date);
          const genre = resolvePinGenres(m, 1)[0];
          return (
            <div
              key={id || idx}
              data-testid="movie-card"
              data-movie-id={id}
              onClick={(e) => {
                if ((e.target as HTMLElement)?.closest("button")) return;
                onOpenDetail(m);
              }}
              className="flex items-center gap-3 py-2.5 px-1.5 -mx-1.5 hover:bg-card transition-colors cursor-pointer group"
            >
              <span className="w-5 font-mono text-[11px] text-muted-foreground tabular-nums shrink-0">
                {String(idx + 1).padStart(2, "0")}
              </span>
              <div className="w-8 h-12 rounded-sm overflow-hidden bg-elevated border border-border/70 shrink-0">
                <DirectTmdbImg
                  path={m.poster_path}
                  size="w185"
                  alt={m.title}
                  loading="eager"
                  className="w-full h-full object-cover"
                  fallback={
                    <div className="w-full h-full grid place-items-center text-muted-foreground/40">
                      <Film className="w-3 h-3" />
                    </div>
                  }
                />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-[12.5px] font-semibold text-foreground line-clamp-1 group-hover:text-primary transition-colors">
                  {m.title}
                </p>
                <p className="text-[11px] text-muted-foreground tabular-nums truncate">
                  {yr !== "--" ? yr : "TBA"}
                  {genre ? ` · ${genre}` : ""}
                  {typeof m.vote_average === "number" && m.vote_average > 0
                    ? ` · ★ ${m.vote_average.toFixed(1)}`
                    : ""}
                </p>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  data-testid="card-favorite-btn"
                  aria-pressed={inFav}
                  aria-label={inFav ? "Remove from Favorites" : "Add to Favorites"}
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleFavorite(m);
                  }}
                  className={cn(
                    "w-6 h-6 rounded-sm grid place-items-center transition-colors cursor-pointer",
                    inFav ? "text-rose-500" : "text-muted-foreground/60 hover:text-rose-500"
                  )}
                >
                  <Heart className={cn("w-3 h-3", inFav && "fill-current")} />
                </button>
                <button
                  type="button"
                  data-testid="card-watchlist-btn"
                  aria-pressed={inWl}
                  aria-label={inWl ? "Remove from Watchlist" : "Add to Watchlist"}
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleWatchlist(m);
                  }}
                  className={cn(
                    "h-6 px-2 rounded-sm text-[10.5px] font-semibold border transition-colors cursor-pointer",
                    inWl
                      ? "bg-primary/15 border-primary/40 text-primary"
                      : "border-border text-foreground hover:border-primary hover:text-primary"
                  )}
                >
                  {inWl ? "Saved" : "+ List"}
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
 * Calm, Criterion / Letterboxd HQ Editorial Discovery Board
 * - Zero redundant hero banner (Dashboard owns the hero)
 * - Zero moving/bouncing/glowing card hover gimmicks
 * - Flat architectural typography, 1px hairlines, crisp uncropped 2:3 posters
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

  const popularGrid = React.useMemo(() => {
    const trendingIds = new Set(safeTrending.slice(0, 10).map((m) => Number(m.tmdb_id || m.id)));
    const seen = new Set<number>();
    return [...safeAdrenaline, ...safeSciFi, ...safeBeyond, ...safeAcclaimed]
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
    <div className="space-y-12 pb-6">
      {/* 1. Immediate Above-the-Fold 6-Column Gallery Poster Index */}
      <section aria-label="Popular This Week" className="space-y-4">
        <div className="flex items-baseline justify-between gap-4">
          <div className="space-y-0.5">
            <h2 className="font-heading text-lg sm:text-xl font-bold tracking-[-0.02em] text-foreground">
              Popular This Week
            </h2>
            <p className="text-xs text-muted-foreground">
              Clean archival index of what audiences are saving and screening right now
            </p>
          </div>
          <span className="hidden sm:inline font-mono text-[11px] text-muted-foreground tabular-nums">
            {popularGrid.length} films
          </span>
        </div>

        {isLoading && popularGrid.length === 0 ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-x-4 gap-y-6">
            {Array.from({ length: 12 }).map((_, i) => (
              <div key={i} className="aspect-[2/3] rounded-md bg-elevated animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-x-4 gap-y-6">
            {popularGrid.map((m) => {
              const id = Number(m.tmdb_id || m.id);
              return (
                <ArchivePosterCard
                  key={id}
                  movie={m}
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
      </section>

      {/* 2. Swiss-Editorial Ranked Ledger Table ("Top Trending") */}
      <section aria-label="Top Trending" className="space-y-3">
        <div className="flex items-baseline justify-between gap-4 border-b border-foreground/20 dark:border-white/20 pb-3">
          <div className="space-y-0.5">
            <h2 className="font-heading text-lg sm:text-xl font-bold tracking-[-0.02em] text-foreground">
              Top Trending
            </h2>
            <p className="text-xs text-muted-foreground">
              Ranked daily index — hover or tap any row to inspect or save
            </p>
          </div>
          <span className="hidden sm:inline font-mono text-[10.5px] uppercase tracking-widest text-muted-foreground">
            Ranked 01–10
          </span>
        </div>

        {/* Column Header (Desktop Only) */}
        <div className="hidden md:grid grid-cols-[36px_44px_minmax(0,1fr)_76px_84px_140px] gap-4 px-2 py-1.5 text-[10.5px] font-mono uppercase tracking-widest text-muted-foreground border-b border-border">
          <span>#</span>
          <span aria-hidden="true" />
          <span>Film</span>
          <span>Year</span>
          <span>Score</span>
          <span className="text-right">Action</span>
        </div>

        {isLoading && safeTrending.length === 0 ? (
          <div className="space-y-2 pt-1">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-14 rounded-sm bg-elevated animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="divide-y divide-border">
            {safeTrending.slice(0, 10).map((m, idx) => {
              const id = Number(m.tmdb_id || m.id);
              const inWl = Boolean(id && watchlistMap[id]);
              const inFav = Boolean(id && libraryMap[id]?.is_favorite);
              const yr = formatYear(m.release_date);
              const genres = resolvePinGenres(m, 2).join(" / ");
              const score =
                typeof m.vote_average === "number" && m.vote_average > 0
                  ? m.vote_average.toFixed(1)
                  : "—";
              return (
                <article
                  key={id || idx}
                  data-testid="movie-card"
                  data-movie-id={id}
                  onClick={(e) => {
                    if ((e.target as HTMLElement)?.closest("button")) return;
                    onOpenDetail(m);
                  }}
                  className="grid grid-cols-[28px_40px_minmax(0,1fr)_auto] md:grid-cols-[36px_44px_minmax(0,1fr)_76px_84px_140px] items-center gap-3 md:gap-4 px-2 py-2.5 hover:bg-card transition-colors cursor-pointer group"
                >
                  <span className="font-mono text-xs font-semibold text-muted-foreground group-hover:text-primary tabular-nums transition-colors">
                    {String(idx + 1).padStart(2, "0")}
                  </span>
                  <div className="w-9 h-[54px] rounded-sm overflow-hidden bg-elevated border border-border/70 shrink-0">
                    <DirectTmdbImg
                      path={m.poster_path}
                      size="w185"
                      alt={m.title}
                      loading="eager"
                      className="w-full h-full object-cover"
                      fallback={
                        <div className="w-full h-full grid place-items-center text-muted-foreground/40">
                          <Film className="w-3 h-3" />
                        </div>
                      }
                    />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-foreground line-clamp-1 group-hover:text-primary transition-colors">
                      {m.title}
                    </p>
                    <p className="text-[11.5px] text-muted-foreground truncate">
                      {genres || "Feature Film"}
                      <span className="md:hidden tabular-nums">
                        {yr !== "--" ? ` · ${yr}` : ""}
                        {score !== "—" ? ` · ★ ${score}` : ""}
                      </span>
                    </p>
                  </div>
                  <span className="hidden md:block text-xs text-muted-foreground tabular-nums">
                    {yr !== "--" ? yr : "—"}
                  </span>
                  <span className="hidden md:inline-flex items-center gap-1 text-xs font-semibold text-foreground tabular-nums">
                    {score !== "—" && <Star className="w-3 h-3 text-amber-400 fill-amber-400 stroke-none" />}
                    {score}
                  </span>
                  <div className="flex items-center justify-end gap-1.5">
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
                        "w-7 h-7 rounded-sm grid place-items-center border transition-colors cursor-pointer",
                        inFav
                          ? "bg-rose-500 border-rose-500 text-white"
                          : "border-border text-muted-foreground hover:text-rose-500 hover:border-rose-500/50"
                      )}
                    >
                      <Heart className={cn("w-3.5 h-3.5", inFav && "fill-current")} />
                    </button>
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
                        "h-7 px-2.5 rounded-sm text-[11px] font-semibold inline-flex items-center gap-1 border transition-colors cursor-pointer whitespace-nowrap",
                        inWl
                          ? "bg-primary border-primary text-primary-foreground"
                          : "border-border text-foreground hover:border-primary hover:text-primary"
                      )}
                    >
                      {inWl ? <Check className="w-3 h-3 stroke-[2.5]" /> : <Plus className="w-3 h-3 stroke-[2.5]" />}
                      <span className="hidden sm:inline">{inWl ? "Saved" : "Watchlist"}</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* 3. Indian Cinema Regional Index (Clean Underline Language Tabs) */}
      <section aria-label="Indian Cinema" className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-border pb-2.5">
          <div className="space-y-0.5">
            <h2 className="font-heading text-lg sm:text-xl font-bold tracking-[-0.02em] text-foreground">
              Indian Cinema
            </h2>
            <p className="text-xs text-muted-foreground">
              Regional and contemporary waves across eight languages
            </p>
          </div>
          <div className="flex items-center gap-4 overflow-x-auto no-scrollbar py-0.5 min-w-0">
            {INDIAN_REGIONAL_TABS.map((lang) => {
              const active = indianLang === lang.code;
              return (
                <button
                  key={lang.code}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onSelectIndianLang(lang.code)}
                  className={cn(
                    "relative pb-1 text-xs whitespace-nowrap transition-colors cursor-pointer shrink-0 border-b-2",
                    active
                      ? "border-primary text-foreground font-semibold"
                      : "border-transparent text-muted-foreground hover:text-foreground"
                  )}
                >
                  {lang.label}
                </button>
              );
            })}
          </div>
        </div>

        {isLoadingIndian && safeIndian.length === 0 ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-x-4 gap-y-6">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="aspect-[2/3] rounded-md bg-elevated animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-x-4 gap-y-6">
            {safeIndian.slice(0, 6).map((m) => {
              const id = Number(m.tmdb_id || m.id);
              return (
                <ArchivePosterCard
                  key={id}
                  movie={m}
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
      </section>

      {/* 4. Three-Column Archival Print Sheets */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-x-8 gap-y-10">
        <ArchivalSheetColumn
          title="Critically Acclaimed"
          subtitle="Consensus classics & essentials"
          movies={safeAcclaimed}
          watchlistMap={watchlistMap}
          libraryMap={libraryMap}
          onOpenDetail={onOpenDetail}
          onToggleWatchlist={onToggleWatchlist}
          onToggleFavorite={onToggleFavorite}
          onViewAll={() => onSelectCategory("critically_acclaimed")}
        />
        <ArchivalSheetColumn
          title="Hidden Gems"
          subtitle="Underseen festival & cult finds"
          movies={safeGems}
          watchlistMap={watchlistMap}
          libraryMap={libraryMap}
          onOpenDetail={onOpenDetail}
          onToggleWatchlist={onToggleWatchlist}
          onToggleFavorite={onToggleFavorite}
          onViewAll={() => onSelectCategory("hidden_gems")}
        />
        <ArchivalSheetColumn
          title="Arriving Soon"
          subtitle="Upcoming theatrical releases"
          movies={safeComingSoon}
          watchlistMap={watchlistMap}
          libraryMap={libraryMap}
          onOpenDetail={onOpenDetail}
          onToggleWatchlist={onToggleWatchlist}
          onToggleFavorite={onToggleFavorite}
        />
      </div>

      {/* 5. Minimal Editorial Directory Strip */}
      <section aria-label="Explore Shelves" className="border-t border-border pt-6 space-y-3">
        <p className="font-mono text-[10.5px] uppercase tracking-widest text-muted-foreground">
          Jump to Shelf
        </p>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-x-6 gap-y-2">
          {[
            { id: "sci_fi", label: "Sci-Fi Worlds" },
            { id: "mind_bending", label: "Noir & Labyrinth" },
            { id: "adrenaline", label: "High Velocity" },
            { id: "blockbusters", label: "Widescreen Epics" },
            { id: "cozy", label: "Warm & Human" },
            { id: "horror", label: "Midnight & Horror" },
          ].map((shelf) => (
            <button
              key={shelf.id}
              type="button"
              onClick={() => onSelectCategory(shelf.id)}
              className="flex items-center justify-between py-2 border-b border-border/70 text-xs font-medium text-foreground hover:text-primary hover:border-primary transition-colors cursor-pointer"
            >
              <span>{shelf.label}</span>
              <ArrowUpRight className="w-3.5 h-3.5 text-muted-foreground" />
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
