"use client";

import * as React from "react";
import { ArrowUpRight, Check, ChevronLeft, ChevronRight, Film, Heart, Plus, Star } from "lucide-react";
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
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold tabular-nums bg-black/75 backdrop-blur-md text-white border border-white/10"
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

        {/* In-Poster Save & Favorite Controls — identical inside the poster on desktop & mobile */}
        <div
          className={cn(
            "flex items-center gap-1 absolute top-2 right-2 z-20 transition-opacity duration-150",
            isWatchlist || isFavorite
              ? "opacity-100"
              : "opacity-95 md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100"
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
 * Minimal In-Frame Action Buttons (shared across posters, stills & editorial cards)
 * Guarantees Watchlist / Save / Favorite sit strictly INSIDE the artwork frame on every viewport.
 */
function InFrameActions({
  movie,
  inWatchlist,
  inFavorite,
  onToggleWatchlist,
  onToggleFavorite,
  alwaysVisible = false,
  compact = false,
}: {
  movie: Movie;
  inWatchlist: boolean;
  inFavorite: boolean;
  onToggleWatchlist: (movie: Movie) => void;
  onToggleFavorite: (movie: Movie) => void;
  alwaysVisible?: boolean;
  compact?: boolean;
}) {
  return (
    <div
      className={cn(
        "absolute inset-x-0 bottom-0 z-20 p-2 sm:p-2.5 flex items-center gap-1.5 bg-gradient-to-t from-black/90 via-black/45 to-transparent transition-opacity duration-200",
        alwaysVisible
          ? "opacity-100"
          : "opacity-100 md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100"
      )}
    >
      <button
        type="button"
        data-testid="card-watchlist-btn"
        aria-label={inWatchlist ? `Remove ${movie.title} from Watchlist` : `Add ${movie.title} to Watchlist`}
        aria-pressed={inWatchlist}
        onClick={(e) => {
          e.stopPropagation();
          onToggleWatchlist(movie);
        }}
        className={cn(
          "flex-1 min-w-0 inline-flex items-center justify-center gap-1 rounded-full font-semibold transition-colors cursor-pointer backdrop-blur-md",
          compact ? "h-7 px-2 text-[10.5px]" : "h-8 px-2.5 text-[11px]",
          inWatchlist
            ? "bg-white text-[#111316]"
            : "bg-black/60 text-white border border-white/25 hover:bg-white hover:text-[#111316]"
        )}
      >
        {inWatchlist ? <Check className="w-3 h-3 shrink-0 stroke-[2.6]" /> : <Plus className="w-3 h-3 shrink-0 stroke-[2.4]" />}
        <span className="truncate">{inWatchlist ? "Saved" : "Watchlist"}</span>
      </button>
      <button
        type="button"
        data-testid="card-favorite-btn"
        aria-label={inFavorite ? `Unfavorite ${movie.title}` : `Favorite ${movie.title}`}
        aria-pressed={inFavorite}
        onClick={(e) => {
          e.stopPropagation();
          onToggleFavorite(movie);
        }}
        className={cn(
          "shrink-0 rounded-full grid place-items-center transition-colors cursor-pointer backdrop-blur-md border",
          compact ? "w-7 h-7" : "w-8 h-8",
          inFavorite
            ? "bg-rose-500 text-white border-rose-500"
            : "bg-black/60 text-white border-white/25 hover:bg-white/20"
        )}
      >
        <Heart className={cn("w-3.5 h-3.5", inFavorite && "fill-current")} />
      </button>
    </div>
  );
}

/**
 * Pure Monochrome Poster Card (MUBI / Criterion gallery style)
 * - Zero bouncing hover zoom, zero yellow/green badges, actions live inside artwork frame
 */
function DiscoverPosterCard({
  movie,
  inWatchlist,
  inFavorite,
  onOpenDetail,
  onToggleWatchlist,
  onToggleFavorite,
  className,
}: {
  movie: Movie;
  inWatchlist: boolean;
  inFavorite: boolean;
  onOpenDetail: (movie: Movie) => void;
  onToggleWatchlist: (movie: Movie) => void;
  onToggleFavorite: (movie: Movie) => void;
  className?: string;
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
      className={cn("group flex flex-col gap-2 cursor-pointer shrink-0", className || "w-[144px] sm:w-[162px]")}
    >
      <div className="relative aspect-[2/3] w-full rounded-xl overflow-hidden bg-elevated border border-border/60 dark:border-white/[0.08]">
        <DirectTmdbImg
          path={movie.poster_path}
          size="w342"
          alt={movie.title}
          className="w-full h-full object-cover object-top"
          fallback={
            <div className="w-full h-full grid place-items-center text-muted-foreground p-3 text-center">
              <Film className="w-6 h-6 opacity-40" />
            </div>
          }
        />
        <InFrameActions
          movie={movie}
          inWatchlist={inWatchlist}
          inFavorite={inFavorite}
          onToggleWatchlist={onToggleWatchlist}
          onToggleFavorite={onToggleFavorite}
          compact
        />
      </div>
      <div className="min-w-0 space-y-0.5 px-0.5">
        <p className="text-[13px] font-medium text-foreground truncate leading-snug group-hover:opacity-75 transition-opacity">
          {movie.title}
        </p>
        <p className="text-[11px] text-muted-foreground tabular-nums truncate">
          {yr && yr !== "--" ? yr : "Film"}
          {rating ? ` · ★ ${rating}` : ""}
        </p>
      </div>
    </article>
  );
}

/**
 * Band 1: Full-Bleed Widescreen Featured Spotlight (MUBI × Apple TV Editorial Stage)
 */
function FeaturedSpotlightHero({
  movies,
  watchlistMap,
  libraryMap,
  onOpenDetail,
  onToggleWatchlist,
  onToggleFavorite,
}: {
  movies: Movie[];
  watchlistMap: Record<number, Movie>;
  libraryMap: Record<number, Movie>;
  onOpenDetail: (movie: Movie) => void;
  onToggleWatchlist: (movie: Movie) => void;
  onToggleFavorite: (movie: Movie) => void;
}) {
  const [activeIdx, setActiveIdx] = React.useState(0);
  if (movies.length === 0) {
    return <div className="w-full h-[380px] sm:h-[460px] rounded-2xl bg-elevated animate-pulse" />;
  }
  const safeIdx = activeIdx % movies.length;
  const active = movies[safeIdx];
  const activeId = active.tmdb_id || active.id;
  const inWatchlist = Boolean(watchlistMap[activeId]);
  const inFavorite = Boolean(libraryMap[activeId]?.is_favorite);
  const yr = formatYear(active.release_date);
  const genres = resolvePinGenres(active, 3);
  const rating =
    typeof active.vote_average === "number" && active.vote_average > 0
      ? active.vote_average.toFixed(1)
      : null;

  return (
    <section
      aria-label="Featured Spotlight"
      className="relative w-full min-h-[400px] sm:min-h-[450px] lg:min-h-[500px] rounded-2xl overflow-hidden bg-[#14171B] border border-white/[0.08] flex flex-col justify-end"
    >
      {/* Full-bleed film backdrop */}
      <DirectTmdbImg
        key={activeId}
        path={active.backdrop_path || active.poster_path}
        size="w1280"
        alt=""
        loading="eager"
        className="absolute inset-0 w-full h-full object-cover object-[center_24%] transition-opacity duration-500"
        fallback={<div className="absolute inset-0 bg-[#14171B]" />}
      />

      {/* Editorial charcoal gradient scrims so text stays ultra-crisp */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0D0F12] via-[#0D0F12]/45 to-[#0D0F12]/20"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0D0F12]/90 via-[#0D0F12]/45 to-transparent"
      />

      {/* Top editorial counter */}
      <div className="relative z-10 flex items-center justify-between px-5 pt-5 sm:px-8 sm:pt-7 mb-auto">
        <span className="font-mono text-[10.5px] uppercase tracking-[0.2em] text-white/80">
          Spotlight · {String(safeIdx + 1).padStart(2, "0")} / {String(movies.length).padStart(2, "0")}
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            aria-label="Previous spotlight film"
            onClick={() => setActiveIdx((p) => (p - 1 + movies.length) % movies.length)}
            className="w-8 h-8 rounded-full bg-black/45 hover:bg-white/20 text-white border border-white/15 backdrop-blur-md grid place-items-center transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            aria-label="Next spotlight film"
            onClick={() => setActiveIdx((p) => (p + 1) % movies.length)}
            className="w-8 h-8 rounded-full bg-black/45 hover:bg-white/20 text-white border border-white/15 backdrop-blur-md grid place-items-center transition-colors cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Bottom split: copy + CTAs on left, film selector thumbnails on right */}
      <div className="relative z-10 px-5 pb-5 sm:px-8 sm:pb-8 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <div className="max-w-xl space-y-3">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] font-medium text-white/75 tabular-nums">
            {yr && yr !== "--" && <span>{yr}</span>}
            {genres.length > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span>{genres.join(" / ")}</span>
              </>
            )}
            {rating && (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 text-white">
                  <Star className="w-3 h-3 fill-white stroke-none" />
                  {rating}
                </span>
              </>
            )}
          </div>

          <h2 className="font-heading text-3xl sm:text-5xl font-bold tracking-[-0.035em] leading-[1.04] text-white">
            {active.title}
          </h2>

          {active.overview && (
            <p className="text-xs sm:text-sm text-white/80 leading-relaxed line-clamp-2 max-w-lg">
              {active.overview}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => onOpenDetail(active)}
              className="h-10 px-5 rounded-full bg-white text-[#111316] hover:bg-white/90 text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer"
            >
              <span>Explore Film</span>
              <ArrowUpRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onToggleWatchlist(active)}
              className={cn(
                "h-10 px-4 rounded-full text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer backdrop-blur-md border",
                inWatchlist
                  ? "bg-white/25 text-white border-white/40"
                  : "bg-black/45 text-white border-white/20 hover:bg-white/15"
              )}
            >
              {inWatchlist ? <Check className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
              <span>{inWatchlist ? "In Watchlist" : "Watchlist"}</span>
            </button>
            <button
              type="button"
              aria-label={inFavorite ? `Unfavorite ${active.title}` : `Favorite ${active.title}`}
              onClick={() => onToggleFavorite(active)}
              className={cn(
                "h-10 w-10 rounded-full grid place-items-center transition-colors cursor-pointer backdrop-blur-md border",
                inFavorite
                  ? "bg-rose-500 text-white border-rose-500"
                  : "bg-black/45 text-white border-white/20 hover:bg-white/15"
              )}
            >
              <Heart className={cn("w-4 h-4", inFavorite && "fill-current")} />
            </button>
          </div>
        </div>

        {/* Selector thumbnail strip */}
        <div
          aria-label="Spotlight Film Selector"
          className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5 shrink-0"
        >
          {movies.map((m, idx) => {
            const isActive = idx === safeIdx;
            return (
              <button
                key={m.tmdb_id || m.id}
                type="button"
                aria-label={`Preview ${m.title}`}
                aria-pressed={isActive}
                onClick={() => setActiveIdx(idx)}
                className={cn(
                  "relative w-16 sm:w-20 aspect-[16/10] rounded-lg overflow-hidden shrink-0 cursor-pointer transition-all border",
                  isActive
                    ? "border-white opacity-100 ring-1 ring-white/50"
                    : "border-white/15 opacity-55 hover:opacity-90"
                )}
              >
                <DirectTmdbImg
                  path={m.backdrop_path || m.poster_path}
                  size="w342"
                  alt={m.title}
                  className="w-full h-full object-cover"
                  fallback={<div className="w-full h-full bg-[#20252C]" />}
                />
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}

/**
 * Band 2: Asymmetric Editorial Triple Feature (1 large 16:10 + 2 side landscape notes)
 */
function EditorialTripleFeature({
  movies,
  watchlistMap,
  libraryMap,
  onOpenDetail,
  onToggleWatchlist,
  onToggleFavorite,
  onViewAll,
}: {
  movies: Movie[];
  watchlistMap: Record<number, Movie>;
  libraryMap: Record<number, Movie>;
  onOpenDetail: (movie: Movie) => void;
  onToggleWatchlist: (movie: Movie) => void;
  onToggleFavorite: (movie: Movie) => void;
  onViewAll: () => void;
}) {
  if (movies.length < 3) return null;
  const [lead, ...rest] = movies;
  const side = rest.slice(0, 2);
  const leadId = lead.tmdb_id || lead.id;
  const leadGenres = resolvePinGenres(lead, 2);

  return (
    <section aria-label="Editor's Picks" className="space-y-4">
      <div className="flex items-end justify-between gap-4 border-b border-border pb-3">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground mb-1">
            Curated Selection
          </p>
          <h2 className="font-heading text-xl sm:text-2xl font-bold tracking-[-0.025em] text-foreground leading-none">
            Editor&apos;s Triple Feature
          </h2>
        </div>
        <button
          type="button"
          onClick={onViewAll}
          className="text-xs font-medium text-muted-foreground hover:text-foreground inline-flex items-center gap-1 cursor-pointer transition-colors shrink-0"
        >
          <span>Full selection</span>
          <ArrowUpRight className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5">
        {/* Large left editorial still */}
        <article
          data-testid="movie-card"
          data-movie-id={leadId}
          onClick={(e) => {
            if ((e.target as HTMLElement)?.closest("button, a")) return;
            onOpenDetail(lead);
          }}
          className="group lg:col-span-7 relative min-h-[280px] sm:min-h-[340px] rounded-2xl overflow-hidden bg-elevated border border-border/60 dark:border-white/[0.08] cursor-pointer flex flex-col justify-end"
        >
          <DirectTmdbImg
            path={lead.backdrop_path || lead.poster_path}
            size="w1280"
            alt={lead.title}
            className="absolute inset-0 w-full h-full object-cover object-center"
            fallback={<div className="absolute inset-0 bg-elevated" />}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/95 via-black/45 to-transparent"
          />
          <div className="relative z-10 p-5 sm:p-6 pb-14 sm:pb-16 space-y-1.5">
            <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-white/70">
              {formatYear(lead.release_date) || "Essential"}
              {leadGenres.length > 0 ? ` · ${leadGenres.join(" · ")}` : ""}
            </span>
            <h3 className="font-heading text-2xl sm:text-3xl font-bold text-white tracking-[-0.025em] leading-tight">
              {lead.title}
            </h3>
            {lead.overview && (
              <p className="text-xs sm:text-sm text-white/75 line-clamp-2 max-w-lg leading-relaxed">
                {lead.overview}
              </p>
            )}
          </div>
          <InFrameActions
            movie={lead}
            inWatchlist={Boolean(watchlistMap[leadId])}
            inFavorite={Boolean(libraryMap[leadId]?.is_favorite)}
            onToggleWatchlist={onToggleWatchlist}
            onToggleFavorite={onToggleFavorite}
            alwaysVisible
          />
        </article>

        {/* 2 stacked horizontal editorial stills */}
        <div className="lg:col-span-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-4 sm:gap-5">
          {side.map((m) => {
            const id = m.tmdb_id || m.id;
            const genres = resolvePinGenres(m, 2);
            return (
              <article
                key={id}
                data-testid="movie-card"
                data-movie-id={id}
                onClick={(e) => {
                  if ((e.target as HTMLElement)?.closest("button, a")) return;
                  onOpenDetail(m);
                }}
                className="group relative min-h-[160px] flex-1 rounded-2xl overflow-hidden bg-elevated border border-border/60 dark:border-white/[0.08] cursor-pointer flex flex-col justify-end"
              >
                <DirectTmdbImg
                  path={m.backdrop_path || m.poster_path}
                  size="w780"
                  alt={m.title}
                  className="absolute inset-0 w-full h-full object-cover object-center"
                  fallback={<div className="absolute inset-0 bg-elevated" />}
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/95 via-black/40 to-transparent"
                />
                <div className="relative z-10 p-4 pb-12 space-y-1">
                  <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-white/70">
                    {formatYear(m.release_date) || "Pick"}
                    {genres.length > 0 ? ` · ${genres[0]}` : ""}
                  </p>
                  <h3 className="font-heading text-lg font-bold text-white leading-tight truncate">
                    {m.title}
                  </h3>
                </div>
                <InFrameActions
                  movie={m}
                  inWatchlist={Boolean(watchlistMap[id])}
                  inFavorite={Boolean(libraryMap[id]?.is_favorite)}
                  onToggleWatchlist={onToggleWatchlist}
                  onToggleFavorite={onToggleFavorite}
                  compact
                />
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}

/**
 * Band 3: Architectural Ranked Top 10 (giant ghosted editorial numerals, ZERO yellow circles)
 */
function RankedTopTenShelf({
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
  const railRef = React.useRef<HTMLDivElement>(null);
  const scrollRail = (dir: number) => {
    railRef.current?.scrollBy({ left: dir * 680, behavior: "smooth" });
  };

  return (
    <section aria-label="Top 10 Trending" className="space-y-4">
      <div className="flex items-end justify-between gap-4 border-b border-border pb-3">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground mb-1">
            Daily Global Chart
          </p>
          <h2 className="font-heading text-xl sm:text-2xl font-bold tracking-[-0.025em] text-foreground leading-none">
            Top 10 Trending
          </h2>
        </div>
        <div className="hidden sm:flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            aria-label="Scroll Top 10 left"
            onClick={() => scrollRail(-1)}
            className="w-8 h-8 rounded-full bg-elevated hover:bg-accent text-foreground border border-border grid place-items-center transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            aria-label="Scroll Top 10 right"
            onClick={() => scrollRail(1)}
            className="w-8 h-8 rounded-full bg-elevated hover:bg-accent text-foreground border border-border grid place-items-center transition-colors cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div ref={railRef} className="flex items-start gap-5 sm:gap-7 overflow-x-auto no-scrollbar pb-2">
        {isLoading && movies.length === 0
          ? Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="flex items-end gap-1 shrink-0">
                <div className="w-10 h-16 bg-elevated/60 rounded animate-pulse" />
                <div className="w-[144px] aspect-[2/3] rounded-xl bg-elevated animate-pulse" />
              </div>
            ))
          : movies.slice(0, 10).map((movie, idx) => {
              const id = movie.tmdb_id || movie.id;
              return (
                <div key={id} className="flex items-end shrink-0">
                  <span
                    aria-hidden="true"
                    className="font-heading text-[64px] sm:text-[82px] font-black leading-[0.82] tracking-[-0.06em] text-foreground/[0.14] select-none pr-1.5 pb-6 tabular-nums"
                  >
                    {idx + 1}
                  </span>
                  <DiscoverPosterCard
                    movie={movie}
                    inWatchlist={Boolean(watchlistMap[id])}
                    inFavorite={Boolean(libraryMap[id]?.is_favorite)}
                    onOpenDetail={onOpenDetail}
                    onToggleWatchlist={onToggleWatchlist}
                    onToggleFavorite={onToggleFavorite}
                    className="w-[138px] sm:w-[154px]"
                  />
                </div>
              );
            })}
      </div>
    </section>
  );
}

/**
 * Band 4: Indian Cinema Spotlight (widescreen lead card + horizontal poster rail + monochrome language tabs)
 */
function IndianCinemaSpotlight({
  movies,
  activeLang,
  isLoading,
  watchlistMap,
  libraryMap,
  onSelectLang,
  onOpenDetail,
  onToggleWatchlist,
  onToggleFavorite,
  onViewAll,
}: {
  movies: Movie[];
  activeLang: string;
  isLoading: boolean;
  watchlistMap: Record<number, Movie>;
  libraryMap: Record<number, Movie>;
  onSelectLang: (code: string) => void;
  onOpenDetail: (movie: Movie) => void;
  onToggleWatchlist: (movie: Movie) => void;
  onToggleFavorite: (movie: Movie) => void;
  onViewAll: () => void;
}) {
  const railRef = React.useRef<HTMLDivElement>(null);
  const lead = movies[0] || null;
  const rest = movies.slice(1, 14);
  const leadId = lead ? lead.tmdb_id || lead.id : 0;

  return (
    <section aria-label="Indian Cinema" className="space-y-4">
      <div className="flex flex-col gap-3 border-b border-border pb-3">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground mb-1">
              Regional Spotlight
            </p>
            <h2 className="font-heading text-xl sm:text-2xl font-bold tracking-[-0.025em] text-foreground leading-none">
              Indian Cinema
            </h2>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onViewAll}
              className="text-xs font-medium text-muted-foreground hover:text-foreground inline-flex items-center gap-1 cursor-pointer transition-colors"
            >
              <span>All films</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
            <div className="hidden sm:flex items-center gap-1">
              <button
                type="button"
                aria-label="Scroll Indian Cinema left"
                onClick={() => railRef.current?.scrollBy({ left: -560, behavior: "smooth" })}
                className="w-7 h-7 rounded-full bg-elevated hover:bg-accent text-foreground border border-border grid place-items-center transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                aria-label="Scroll Indian Cinema right"
                onClick={() => railRef.current?.scrollBy({ left: 560, behavior: "smooth" })}
                className="w-7 h-7 rounded-full bg-elevated hover:bg-accent text-foreground border border-border grid place-items-center transition-colors cursor-pointer"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-4 overflow-x-auto no-scrollbar">
          {INDIAN_REGIONAL_TABS.map((lang) => {
            const active = activeLang === lang.code;
            return (
              <button
                key={lang.code}
                type="button"
                aria-pressed={active}
                onClick={() => onSelectLang(lang.code)}
                className={cn(
                  "pb-1.5 text-xs whitespace-nowrap transition-colors cursor-pointer shrink-0 border-b-2 -mb-[13px]",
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

      {isLoading && movies.length === 0 ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-4 h-[260px] rounded-2xl bg-elevated animate-pulse" />
          <div className="lg:col-span-8 flex gap-4 overflow-hidden">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="w-[144px] aspect-[2/3] rounded-xl bg-elevated animate-pulse shrink-0" />
            ))}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          {lead && (
            <article
              data-testid="movie-card"
              data-movie-id={leadId}
              onClick={(e) => {
                if ((e.target as HTMLElement)?.closest("button, a")) return;
                onOpenDetail(lead);
              }}
              className="group lg:col-span-4 relative min-h-[250px] lg:min-h-full rounded-2xl overflow-hidden bg-elevated border border-border/60 dark:border-white/[0.08] cursor-pointer flex flex-col justify-end"
            >
              <DirectTmdbImg
                path={lead.backdrop_path || lead.poster_path}
                size="w780"
                alt={lead.title}
                className="absolute inset-0 w-full h-full object-cover object-center"
                fallback={<div className="absolute inset-0 bg-elevated" />}
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/95 via-black/45 to-transparent"
              />
              <div className="relative z-10 p-5 pb-14 space-y-1.5">
                <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-white/75">
                  Featured · {formatYear(lead.release_date) || "India"}
                </span>
                <h3 className="font-heading text-2xl font-bold text-white leading-tight">
                  {lead.title}
                </h3>
                {lead.overview && (
                  <p className="text-xs text-white/75 line-clamp-2 leading-relaxed">
                    {lead.overview}
                  </p>
                )}
              </div>
              <InFrameActions
                movie={lead}
                inWatchlist={Boolean(watchlistMap[leadId])}
                inFavorite={Boolean(libraryMap[leadId]?.is_favorite)}
                onToggleWatchlist={onToggleWatchlist}
                onToggleFavorite={onToggleFavorite}
                alwaysVisible
              />
            </article>
          )}

          <div ref={railRef} className="lg:col-span-8 flex items-start gap-3.5 sm:gap-4 overflow-x-auto no-scrollbar pb-1">
            {rest.map((movie) => {
              const id = movie.tmdb_id || movie.id;
              return (
                <DiscoverPosterCard
                  key={id}
                  movie={movie}
                  inWatchlist={Boolean(watchlistMap[id])}
                  inFavorite={Boolean(libraryMap[id]?.is_favorite)}
                  onOpenDetail={onOpenDetail}
                  onToggleWatchlist={onToggleWatchlist}
                  onToggleFavorite={onToggleFavorite}
                  className="w-[138px] sm:w-[152px]"
                />
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}

/**
 * Band 5: Visual Mood & Genre Discovery Bento (real backdrop photography, zero colored gradients)
 */
function MoodDiscoveryBento({
  tiles,
  onSelectCategory,
}: {
  tiles: { id: string; title: string; subtitle: string; backdrop?: string | null }[];
  onSelectCategory: (id: string) => void;
}) {
  return (
    <section aria-label="Explore by Mood" className="space-y-4">
      <div className="border-b border-border pb-3">
        <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground mb-1">
          Curated Chapters
        </p>
        <h2 className="font-heading text-xl sm:text-2xl font-bold tracking-[-0.025em] text-foreground leading-none">
          Explore by Mood &amp; World
        </h2>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {tiles.map((tile) => (
          <button
            key={tile.id}
            type="button"
            onClick={() => onSelectCategory(tile.id)}
            className="group relative aspect-[16/9] rounded-2xl overflow-hidden bg-elevated border border-border/60 dark:border-white/[0.08] text-left cursor-pointer flex items-end p-5"
          >
            {tile.backdrop && (
              <DirectTmdbImg
                path={tile.backdrop}
                size="w780"
                alt=""
                loading="lazy"
                className="absolute inset-0 w-full h-full object-cover object-center opacity-70 group-hover:opacity-90 transition-opacity duration-300"
                fallback={<div className="absolute inset-0 bg-elevated" />}
              />
            )}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/95 via-black/45 to-black/15"
            />
            <div className="relative z-10 w-full flex items-end justify-between gap-3">
              <div className="space-y-0.5 min-w-0">
                <h3 className="font-heading text-lg font-bold text-white tracking-[-0.02em] leading-tight">
                  {tile.title}
                </h3>
                <p className="text-xs text-white/75 line-clamp-1">{tile.subtitle}</p>
              </div>
              <span className="w-8 h-8 rounded-full bg-white/15 group-hover:bg-white text-white group-hover:text-[#111316] grid place-items-center shrink-0 transition-colors">
                <ArrowUpRight className="w-4 h-4" />
              </span>
            </div>
          </button>
        ))}
      </div>
    </section>
  );
}

/**
 * Band 6: Arriving Soon Widescreen Cinema Stills (16:9 landscape stills break poster monotony)
 */
function ArrivingSoonStills({
  movies,
  watchlistMap,
  libraryMap,
  onOpenDetail,
  onToggleWatchlist,
  onToggleFavorite,
}: {
  movies: Movie[];
  watchlistMap: Record<number, Movie>;
  libraryMap: Record<number, Movie>;
  onOpenDetail: (movie: Movie) => void;
  onToggleWatchlist: (movie: Movie) => void;
  onToggleFavorite: (movie: Movie) => void;
}) {
  const railRef = React.useRef<HTMLDivElement>(null);
  if (movies.length === 0) return null;

  return (
    <section aria-label="Arriving Soon" className="space-y-4">
      <div className="flex items-end justify-between gap-4 border-b border-border pb-3">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground mb-1">
            Upcoming Theatrical Slate
          </p>
          <h2 className="font-heading text-xl sm:text-2xl font-bold tracking-[-0.025em] text-foreground leading-none">
            Arriving Soon
          </h2>
        </div>
        <div className="hidden sm:flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            aria-label="Scroll Arriving Soon left"
            onClick={() => railRef.current?.scrollBy({ left: -640, behavior: "smooth" })}
            className="w-8 h-8 rounded-full bg-elevated hover:bg-accent text-foreground border border-border grid place-items-center transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            aria-label="Scroll Arriving Soon right"
            onClick={() => railRef.current?.scrollBy({ left: 640, behavior: "smooth" })}
            className="w-8 h-8 rounded-full bg-elevated hover:bg-accent text-foreground border border-border grid place-items-center transition-colors cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div ref={railRef} className="flex items-start gap-4 overflow-x-auto no-scrollbar pb-1">
        {movies.slice(0, 12).map((movie) => {
          const id = movie.tmdb_id || movie.id;
          const releaseLabel = movie.release_date
            ? (() => {
                try {
                  const d = new Date(movie.release_date);
                  return isNaN(d.getTime())
                    ? formatYear(movie.release_date)
                    : d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
                } catch {
                  return formatYear(movie.release_date);
                }
              })()
            : "Coming Soon";
          return (
            <article
              key={id}
              data-testid="movie-card"
              data-movie-id={id}
              onClick={(e) => {
                if ((e.target as HTMLElement)?.closest("button, a")) return;
                onOpenDetail(movie);
              }}
              className="group w-[264px] sm:w-[304px] shrink-0 space-y-2 cursor-pointer"
            >
              <div className="relative aspect-[16/9] w-full rounded-xl overflow-hidden bg-elevated border border-border/60 dark:border-white/[0.08]">
                <DirectTmdbImg
                  path={movie.backdrop_path || movie.poster_path}
                  size="w780"
                  alt={movie.title}
                  loading="lazy"
                  className="w-full h-full object-cover object-center"
                  fallback={
                    <div className="w-full h-full grid place-items-center text-muted-foreground">
                      <Film className="w-6 h-6 opacity-40" />
                    </div>
                  }
                />
                <InFrameActions
                  movie={movie}
                  inWatchlist={Boolean(watchlistMap[id])}
                  inFavorite={Boolean(libraryMap[id]?.is_favorite)}
                  onToggleWatchlist={onToggleWatchlist}
                  onToggleFavorite={onToggleFavorite}
                  compact
                />
              </div>
              <div className="space-y-0.5 px-0.5">
                <p className="text-[13px] font-medium text-foreground truncate group-hover:opacity-75 transition-opacity">
                  {movie.title}
                </p>
                <p className="text-[11px] font-mono text-muted-foreground tabular-nums">
                  {releaseLabel}
                </p>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}

/**
 * Default Discover Editorial Hub (MUBI × Apple TV × Criterion × Letterboxd)
 * Replaces 6 monotonous poster rows with 6 visually distinct editorial bands.
 * Zero neon green, zero loud orange, zero hover bounce, zero external button rows.
 */
export function DefaultDiscoverPinterestBoard({
  personalizedRecs,
  trendingMovies,
  acclaimedMovies,
  hiddenGemsMovies,
  indianMovies,
  indianLang,
  onSelectIndianLang,
  beyondMovies,
  beyondSubtitle,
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
  const safeBeyond = React.useMemo(() => filterSafePublicMovies(beyondMovies), [beyondMovies]);
  const safeSciFi = React.useMemo(() => filterSafePublicMovies(sciFiMovies), [sciFiMovies]);
  const safeAdrenaline = React.useMemo(() => filterSafePublicMovies(adrenalineMovies), [adrenalineMovies]);
  const safeComingSoon = React.useMemo(() => filterSafePublicMovies(comingSoonMovies), [comingSoonMovies]);
  const safePersonalized = React.useMemo(() => filterSafePublicMovies(personalizedRecs), [personalizedRecs]);

  const spotlightFilms = React.useMemo(() => {
    const pool = [...safePersonalized, ...safeAcclaimed, ...safeTrending];
    const seen = new Set<number>();
    const picks: Movie[] = [];
    for (const m of pool) {
      const id = Number(m.tmdb_id || m.id);
      if (!m.backdrop_path || seen.has(id)) continue;
      seen.add(id);
      picks.push(m);
      if (picks.length >= 5) break;
    }
    return picks.length > 0 ? picks : safeTrending.slice(0, 5);
  }, [safePersonalized, safeAcclaimed, safeTrending]);

  const editorialTriple = React.useMemo(() => {
    const spotlightIds = new Set(spotlightFilms.map((m) => Number(m.tmdb_id || m.id)));
    const pool = [...safeAcclaimed, ...safeGems, ...safeBeyond];
    const seen = new Set<number>();
    const out: Movie[] = [];
    for (const m of pool) {
      const id = Number(m.tmdb_id || m.id);
      if (spotlightIds.has(id) || seen.has(id) || !m.backdrop_path) continue;
      seen.add(id);
      out.push(m);
      if (out.length >= 3) break;
    }
    return out.length >= 3 ? out : safeAcclaimed.slice(0, 3);
  }, [spotlightFilms, safeAcclaimed, safeGems, safeBeyond]);

  const moodTiles = React.useMemo(() => {
    const used = new Set<string>();
    const pickUnique = (lists: (Movie[] | undefined)[]) => {
      for (const list of lists) {
        if (!list) continue;
        for (const m of list) {
          if (m?.backdrop_path && !used.has(m.backdrop_path)) {
            used.add(m.backdrop_path);
            return m.backdrop_path;
          }
        }
      }
      return undefined;
    };
    return [
      {
        id: "critically_acclaimed",
        title: "Critically Acclaimed",
        subtitle: "Highest-rated classics & modern essentials",
        backdrop: pickUnique([safeAcclaimed.slice(1), safeAcclaimed, safeTrending]),
      },
      {
        id: "hidden_gems",
        title: "Hidden Gems",
        subtitle: "Underseen festival & cult discoveries",
        backdrop: pickUnique([safeGems, safeAcclaimed]),
      },
      {
        id: "sci_fi",
        title: "Sci-Fi Worlds",
        subtitle: "Speculative cinema & vast horizons",
        backdrop: pickUnique([safeSciFi, safeTrending]),
      },
      {
        id: "adrenaline",
        title: "High Velocity",
        subtitle: "Precision thrillers & kinetic action",
        backdrop: pickUnique([safeAdrenaline, safeTrending]),
      },
      {
        id: "blockbusters",
        title: "Widescreen Epics",
        subtitle: "Grand theatrical spectacles & auteur picks",
        backdrop: pickUnique([safeBeyond, safeTrending, safeAcclaimed]),
      },
      {
        id: "indian_cinema",
        title: "Indian Cinema",
        subtitle: "Tamil, Hindi, Malayalam, Telugu & more",
        backdrop: pickUnique([safeIndian.slice(1), safeIndian]),
      },
    ];
  }, [safeAcclaimed, safeGems, safeSciFi, safeAdrenaline, safeBeyond, safeIndian, safeTrending]);

  return (
    <div className="space-y-12 sm:space-y-14 pb-10">
      <FeaturedSpotlightHero
        movies={spotlightFilms}
        watchlistMap={watchlistMap}
        libraryMap={libraryMap}
        onOpenDetail={onOpenDetail}
        onToggleWatchlist={onToggleWatchlist}
        onToggleFavorite={onToggleFavorite}
      />

      <EditorialTripleFeature
        movies={editorialTriple}
        watchlistMap={watchlistMap}
        libraryMap={libraryMap}
        onOpenDetail={onOpenDetail}
        onToggleWatchlist={onToggleWatchlist}
        onToggleFavorite={onToggleFavorite}
        onViewAll={() => onSelectCategory("critically_acclaimed")}
      />

      <RankedTopTenShelf
        movies={safeTrending}
        isLoading={isLoading}
        watchlistMap={watchlistMap}
        libraryMap={libraryMap}
        onOpenDetail={onOpenDetail}
        onToggleWatchlist={onToggleWatchlist}
        onToggleFavorite={onToggleFavorite}
      />

      <IndianCinemaSpotlight
        movies={safeIndian}
        activeLang={indianLang}
        isLoading={isLoadingIndian}
        watchlistMap={watchlistMap}
        libraryMap={libraryMap}
        onSelectLang={onSelectIndianLang}
        onOpenDetail={onOpenDetail}
        onToggleWatchlist={onToggleWatchlist}
        onToggleFavorite={onToggleFavorite}
        onViewAll={() => onSelectCategory("indian_cinema")}
      />

      <MoodDiscoveryBento tiles={moodTiles} onSelectCategory={onSelectCategory} />

      <ArrivingSoonStills
        movies={safeComingSoon}
        watchlistMap={watchlistMap}
        libraryMap={libraryMap}
        onOpenDetail={onOpenDetail}
        onToggleWatchlist={onToggleWatchlist}
        onToggleFavorite={onToggleFavorite}
      />
    </div>
  );
}
