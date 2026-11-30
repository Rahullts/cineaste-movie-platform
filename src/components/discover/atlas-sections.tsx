"use client";

import * as React from "react";
import {
  ArrowRight,
  Award,
  Bookmark,
  Calendar,
  Check,
  Film,
  Heart,
  Plus,
  Star,
} from "lucide-react";
import { MoviePosterCard, type MovieCardShape } from "@/components/movie-poster-card";
import { PosterCarousel } from "@/components/dashboard/poster-carousel";
import { ProxiedImage } from "@/components/ui/proxied-image";
import { TiltCard3D } from "@/components/ui/tilt-card-3d";
import { TMDB_GENRES } from "@/lib/constants/tmdb-genres";
import { getVerifiedExternalRatings } from "@/lib/external-ratings";
import { formatYear, cn } from "@/lib/utils";
import type { Movie } from "@/types";

const GENRE_NAME_MAP = new Map<number, string>(TMDB_GENRES.map((g) => [g.id, g.name]));

export function resolveGenres(movie: Movie, max = 2): string[] {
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

export function AtlasSectionHeader({
  kicker,
  title,
  subtitle,
  actionLabel,
  onAction,
}: {
  kicker: string;
  title: string;
  subtitle?: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 pb-1">
      <div className="space-y-0.5">
        <span className="text-[11px] font-medium uppercase tracking-[0.16em] text-primary block">
          {kicker}
        </span>
        <h2 className="font-heading font-semibold text-lg sm:text-xl tracking-tight text-foreground">
          {title}
        </h2>
        {subtitle && <p className="text-xs sm:text-[13px] text-muted-foreground">{subtitle}</p>}
      </div>

      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-primary transition-colors cursor-pointer self-start sm:self-auto group shrink-0"
        >
          <span>{actionLabel}</span>
          <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
        </button>
      )}
    </div>
  );
}

/**
 * 1. The Current Conversation — Asymmetric Lead Dossier + 2 Companion Stills
 */
export function TheCurrentConversation({
  movies,
  onOpenDetail,
  onToggleWatchlist,
  onToggleFavorite,
  watchlistMap,
  libraryMap,
}: {
  movies: Movie[];
  onOpenDetail: (m: Movie) => void;
  onToggleWatchlist: (m: Movie) => void;
  onToggleFavorite: (m: Movie) => void;
  watchlistMap: Record<number, Movie>;
  libraryMap: Record<number, Movie>;
}) {
  if (movies.length === 0) return null;
  const lead = movies[0];
  const companions = movies.slice(1, 3);
  const leadId = lead.tmdb_id || lead.id;
  const leadSaved = Boolean(watchlistMap[leadId]);
  const leadFav = Boolean(libraryMap[leadId]?.is_favorite);
  const leadGenres = resolveGenres(lead, 2);

  return (
    <section aria-label="The Current Conversation" className="space-y-3.5">
      <AtlasSectionHeader
        kicker="Featured Dispatch"
        title="The Current Conversation"
        subtitle="Titles sparking global festival talk, theatrical buzz, and critical debate."
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Lead Feature Plate (7 cols) with 3D Tilt */}
        <TiltCard3D maxTilt={6} hoverScale={1.015} className="lg:col-span-7">
          <article
            onClick={() => onOpenDetail(lead)}
            className="group relative h-full min-h-[300px] sm:min-h-[340px] rounded-[28px] overflow-hidden bg-elevated border border-border/60 shadow-[0_20px_48px_-12px_rgba(0,0,0,0.55)] cursor-pointer flex flex-col justify-between p-6 sm:p-7 select-none"
          >
            {(lead.backdrop_path || lead.poster_path) && (
              <ProxiedImage
                src={`/api/image?path=${encodeURIComponent(lead.backdrop_path || lead.poster_path || "")}&w=1280`}
                alt={lead.title}
                loading="eager"
                fetchPriority="high"
                wrapperClassName="!absolute inset-0"
                className="w-full h-full object-cover object-center transition-transform duration-500 ease-out group-hover:scale-[1.03] brightness-[0.95]"
              />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/35 to-black/10 pointer-events-none" />
            <div className="absolute inset-0 bg-gradient-to-r from-black/55 via-transparent to-transparent pointer-events-none" />

            <div className="relative z-10 flex items-center justify-between gap-2">
              <span className="px-3 py-1 rounded-full bg-white/90 dark:bg-[#101118]/90 text-[11px] font-semibold text-foreground border-0 backdrop-blur-md shadow-sm">
                Lead Dispatch
              </span>
              <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                <button
                  type="button"
                  aria-pressed={leadFav}
                  onClick={() => onToggleFavorite(lead)}
                  aria-label={leadFav ? "Remove from Favorites" : "Add to Favorites"}
                  className="min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 grid place-items-center rounded-full cursor-pointer group/leadfav"
                >
                  <span
                    className={cn(
                      "w-8 h-8 rounded-full grid place-items-center backdrop-blur-md transition-colors shadow-sm",
                      leadFav
                        ? "bg-rose-500 text-white"
                        : "bg-white/90 dark:bg-[#101118]/90 group-hover/leadfav:bg-rose-500 group-hover/leadfav:text-white text-foreground"
                    )}
                  >
                    <Heart className={cn("w-4 h-4 stroke-[1.75]", leadFav && "fill-current")} />
                  </span>
                </button>
              </div>
            </div>

            <div className="relative z-10 space-y-2.5 pt-12">
              {(() => {
                const leadExt = getVerifiedExternalRatings(lead).primary;
                const leadYear = formatYear(lead.release_date);
                return (
                  <div className="flex flex-wrap items-center gap-2 text-xs text-white/85 tabular-nums">
                    {leadExt && (
                      <span className="inline-flex items-center gap-1 text-amber-300 font-medium">
                        <Star className="w-3.5 h-3.5 fill-current" />
                        <span>{leadExt.shortLabel} {leadExt.formatted}</span>
                      </span>
                    )}
                    {leadYear && leadYear !== "--" && (
                      <span>{leadExt ? `• ${leadYear}` : leadYear}</span>
                    )}
                    {leadGenres.length > 0 && (
                      <span className="text-primary font-medium">
                        {leadExt || (leadYear && leadYear !== "--") ? "• " : ""}
                        {leadGenres.join(" / ")}
                      </span>
                    )}
                  </div>
                );
              })()}

              <h3 className="font-heading font-bold text-2xl sm:text-[28px] tracking-tight text-white leading-tight group-hover:text-primary transition-colors">
                {lead.title}
              </h3>

              {lead.overview && (
                <p className="text-xs sm:text-[13px] text-white/80 line-clamp-2 leading-relaxed max-w-xl">
                  {lead.overview}
                </p>
              )}

              <div className="pt-1 flex items-center gap-2.5" onClick={(e) => e.stopPropagation()}>
                <button
                  type="button"
                  aria-pressed={leadSaved}
                  onClick={() => onToggleWatchlist(lead)}
                  className={cn(
                    "min-h-[44px] sm:min-h-0 h-10 sm:h-9 px-4 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 transition-all cursor-pointer shadow-md",
                    leadSaved
                      ? "bg-white text-primary"
                      : "bg-primary hover:brightness-110 text-primary-foreground"
                  )}
                >
                  {leadSaved ? <Check className="w-3.5 h-3.5 stroke-[2]" /> : <Plus className="w-3.5 h-3.5 stroke-[2]" />}
                  <span>{leadSaved ? "In Watchlist" : "Add to Watchlist"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onOpenDetail(lead)}
                  className="min-h-[44px] sm:min-h-0 h-10 sm:h-9 px-4 rounded-full bg-white/90 dark:bg-[#101118]/90 hover:bg-white dark:hover:bg-[#161822] text-foreground border-0 text-xs font-medium transition-colors cursor-pointer backdrop-blur-md shadow-sm"
                >
                  Open Dossier
                </button>
              </div>
            </div>
          </article>
        </TiltCard3D>

        {/* Companion Plates (5 cols) */}
        <div className="lg:col-span-5 flex flex-col gap-4">
          {companions.map((movie) => {
            const id = movie.tmdb_id || movie.id;
            const isSaved = Boolean(watchlistMap[id]);
            const isFav = Boolean(libraryMap[id]?.is_favorite);
            const year = formatYear(movie.release_date);
            const genres = resolveGenres(movie, 2);

            return (
              <TiltCard3D key={id} maxTilt={7} hoverScale={1.02} className="flex-1">
                <article
                  onClick={() => onOpenDetail(movie)}
                  className="group h-full flex items-stretch gap-3.5 p-3.5 rounded-[24px] bg-card cinema-surface-soft border-0 transition-shadow cursor-pointer"
                >
                  <div className="w-20 sm:w-24 aspect-[3/4] cinema-notched-frame overflow-hidden bg-elevated shrink-0">
                    <ProxiedImage
                      src={movie.poster_path ? `/api/image?path=${encodeURIComponent(movie.poster_path)}&w=342` : null}
                      alt={movie.title}
                      loading="eager"
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                      fallback={
                        <div className="w-full h-full grid place-items-center text-muted-foreground">
                          <Film className="w-5 h-5" />
                        </div>
                      }
                    />
                  </div>

                  <div className="flex-1 min-w-0 flex flex-col justify-between">
                    <div className="space-y-1">
                      {(() => {
                        const ext = getVerifiedExternalRatings(movie).primary;
                        return (
                          <div className="flex items-center gap-2 text-xs text-muted-foreground tabular-nums">
                            {year && <span>{year}</span>}
                            {ext && (
                              <span className="inline-flex items-center gap-1 text-gold font-medium">
                                <Star className="w-3 h-3 fill-current" />
                                <span>{ext.shortLabel} {ext.formatted}</span>
                              </span>
                            )}
                            {genres[0] && <span className="truncate">• {genres[0]}</span>}
                          </div>
                        );
                      })()}
                      <h3 className="font-heading text-sm sm:text-base font-semibold text-foreground group-hover:text-primary transition-colors truncate">
                        {movie.title}
                      </h3>
                      {movie.overview && (
                        <p className="text-xs text-muted-foreground line-clamp-2 leading-relaxed">
                          {movie.overview}
                        </p>
                      )}
                    </div>

                    <div className="pt-2 flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        aria-pressed={isSaved}
                        onClick={() => onToggleWatchlist(movie)}
                        className="min-h-[44px] sm:min-h-0 inline-flex items-center rounded-full cursor-pointer group/cmpwl"
                      >
                        <span
                          className={cn(
                            "h-8 sm:h-7 px-3 rounded-full text-xs font-medium inline-flex items-center gap-1 transition-colors",
                            isSaved
                              ? "bg-primary/15 text-primary font-semibold"
                              : "bg-secondary text-muted-foreground group-hover/cmpwl:text-foreground"
                          )}
                        >
                          {isSaved ? <Check className="w-3 h-3 stroke-[2]" /> : <Bookmark className="w-3 h-3 stroke-[1.75]" />}
                          <span>{isSaved ? "Saved" : "Watchlist"}</span>
                        </span>
                      </button>
                      <button
                        type="button"
                        aria-pressed={isFav}
                        onClick={() => onToggleFavorite(movie)}
                        aria-label={isFav ? "Remove Favorite" : "Add Favorite"}
                        className="min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 grid place-items-center rounded-full cursor-pointer group/cmpfav"
                      >
                        <span
                          className={cn(
                            "h-8 w-8 sm:h-7 sm:w-7 rounded-full grid place-items-center transition-colors",
                            isFav
                              ? "bg-rose-500 text-white"
                              : "bg-secondary text-muted-foreground group-hover/cmpfav:text-rose-500"
                          )}
                        >
                          <Heart className={cn("w-3.5 h-3.5 stroke-[1.75]", isFav && "fill-current")} />
                        </span>
                      </button>
                    </div>
                  </div>
                </article>
              </TiltCard3D>
            );
          })}
        </div>
      </div>
    </section>
  );
}

/**
 * 2. Trending Horizontal Gallery
 */
export function AtlasPosterRail({
  kicker,
  title,
  subtitle,
  movies,
  shape = "squircle",
  isLoading,
  prioritize = false,
  onSeeAll,
  seeAllLabel = "See All",
  onOpenDetail,
  onToggleWatchlist,
  onToggleFavorite,
  watchlistMap,
  libraryMap,
}: {
  kicker: string;
  title: string;
  subtitle?: string;
  movies: Movie[];
  shape?: MovieCardShape;
  isLoading?: boolean;
  prioritize?: boolean;
  onSeeAll?: () => void;
  seeAllLabel?: string;
  onOpenDetail: (m: Movie) => void;
  onToggleWatchlist: (m: Movie) => void;
  onToggleFavorite: (m: Movie) => void;
  watchlistMap: Record<number, Movie>;
  libraryMap: Record<number, Movie>;
}) {
  if (!isLoading && movies.length === 0) return null;

  return (
    <section className="space-y-3.5 w-full">
      <AtlasSectionHeader
        kicker={kicker}
        title={title}
        subtitle={subtitle}
        actionLabel={onSeeAll ? seeAllLabel : undefined}
        onAction={onSeeAll}
      />

      {isLoading && movies.length === 0 ? (
        <div className="flex gap-4 overflow-hidden pb-2">
          {Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className={cn(
                "shrink-0 w-36 sm:w-44 bg-elevated animate-pulse",
                shape === "circle" ? "aspect-square rounded-full" : "aspect-[4/5] rounded-[26px]"
              )}
            />
          ))}
        </div>
      ) : (
        <PosterCarousel>
          {movies.map((movie, idx) => (
            <MoviePosterCard
              key={movie.tmdb_id || movie.id}
              movie={movie}
              variant="carousel"
              shape={shape}
              index={idx}
              prioritize={prioritize}
              isWatchlist={Boolean(watchlistMap[movie.tmdb_id || movie.id])}
              isFavorite={Boolean(libraryMap[movie.tmdb_id || movie.id]?.is_favorite)}
              onOpenDetail={onOpenDetail}
              onToggleWatchlist={onToggleWatchlist}
              onToggleFavorite={onToggleFavorite}
            />
          ))}
        </PosterCarousel>
      )}
    </section>
  );
}

/**
 * 3. Indian Cinema Regional Spotlight (interactive language lens)
 */
const INDIAN_REGIONS = [
  { code: "all", label: "All Indian" },
  { code: "ta", label: "Tamil" },
  { code: "ml", label: "Malayalam" },
  { code: "te", label: "Telugu" },
  { code: "hi", label: "Hindi" },
  { code: "kn", label: "Kannada" },
];

export function IndianCinemaShowcase({
  movies,
  activeLang,
  onSelectLang,
  isLoading,
  onSeeAll,
  onOpenDetail,
  onToggleWatchlist,
  onToggleFavorite,
  watchlistMap,
  libraryMap,
}: {
  movies: Movie[];
  activeLang: string;
  onSelectLang: (lang: string) => void;
  isLoading: boolean;
  onSeeAll: () => void;
  onOpenDetail: (m: Movie) => void;
  onToggleWatchlist: (m: Movie) => void;
  onToggleFavorite: (m: Movie) => void;
  watchlistMap: Record<number, Movie>;
  libraryMap: Record<number, Movie>;
}) {
  if (!isLoading && movies.length === 0 && activeLang === "all") return null;

  return (
    <section
      aria-label="Indian Cinema Spotlight"
      className="rounded-[30px] bg-gradient-to-br from-secondary/80 via-card to-secondary/60 cinema-surface-soft border-0 p-5 sm:p-7 space-y-5"
    >
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
        <AtlasSectionHeader
          kicker="Regional Focus"
          title="Indian Cinema"
          subtitle="Standout Tamil, Malayalam, Telugu, Hindi, and Kannada works."
        />

        <div className="flex flex-wrap items-center gap-1.5">
          {INDIAN_REGIONS.map((reg) => {
            const active = activeLang === reg.code;
            return (
              <button
                key={reg.code}
                type="button"
                aria-pressed={active}
                onClick={() => onSelectLang(reg.code)}
                className="min-h-[40px] sm:min-h-0 inline-flex items-center rounded-full cursor-pointer group/reg"
              >
                <span
                  className={cn(
                    "px-3 py-1 rounded-full text-xs font-medium transition-colors",
                    active
                      ? "bg-primary text-primary-foreground font-semibold shadow-sm"
                      : "bg-card text-muted-foreground group-hover/reg:text-foreground shadow-sm"
                  )}
                >
                  {reg.label}
                </span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={onSeeAll}
            className="min-h-[40px] sm:min-h-0 ml-1 px-2 inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline cursor-pointer"
          >
            <span>All</span>
            <ArrowRight className="w-3 h-3" />
          </button>
        </div>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="aspect-[4/5] rounded-[26px] bg-elevated animate-pulse" />
          ))}
        </div>
      ) : movies.length === 0 ? (
        <p className="text-xs text-muted-foreground py-6 text-center">
          No regional selections available right now.
        </p>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
          {movies.slice(0, 6).map((movie, idx) => (
            <MoviePosterCard
              key={movie.tmdb_id || movie.id}
              movie={movie}
              variant="grid"
              shape="arch"
              index={idx}
              isWatchlist={Boolean(watchlistMap[movie.tmdb_id || movie.id])}
              isFavorite={Boolean(libraryMap[movie.tmdb_id || movie.id]?.is_favorite)}
              onOpenDetail={onOpenDetail}
              onToggleWatchlist={onToggleWatchlist}
              onToggleFavorite={onToggleFavorite}
            />
          ))}
        </div>
      )}
    </section>
  );
}

/**
 * 4. Hidden Gems — 3-Column Editorial Index Cards
 */
export function HiddenGemsIndex({
  movies,
  isLoading,
  onSeeAll,
  onOpenDetail,
  onToggleWatchlist,
  onToggleFavorite,
  watchlistMap,
  libraryMap,
}: {
  movies: Movie[];
  isLoading: boolean;
  onSeeAll: () => void;
  onOpenDetail: (m: Movie) => void;
  onToggleWatchlist: (m: Movie) => void;
  onToggleFavorite: (m: Movie) => void;
  watchlistMap: Record<number, Movie>;
  libraryMap: Record<number, Movie>;
}) {
  if (!isLoading && movies.length === 0) return null;
  const items = movies.slice(0, 6);

  return (
    <section aria-label="Hidden Gems" className="space-y-3.5">
      <AtlasSectionHeader
        kicker="Underseen Works"
        title="Hidden Gems"
        subtitle="Overlooked independent cinema and high-consensus lesser-known titles."
        actionLabel="Explore Gems"
        onAction={onSeeAll}
      />

      {isLoading && items.length === 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-32 rounded-[24px] bg-card cinema-surface-soft animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {items.map((movie) => {
            const id = movie.tmdb_id || movie.id;
            const isSaved = Boolean(watchlistMap[id]);
            const isFav = Boolean(libraryMap[id]?.is_favorite);
            const year = formatYear(movie.release_date);
            const genres = resolveGenres(movie, 2);

            return (
              <TiltCard3D key={id} maxTilt={7} hoverScale={1.02}>
                <article
                  onClick={() => onOpenDetail(movie)}
                  className="group h-full flex items-stretch gap-3.5 p-3.5 rounded-[24px] bg-card cinema-surface-soft border-0 transition-shadow cursor-pointer"
                >
                  <div className="w-20 aspect-[3/4] cinema-arch-frame overflow-hidden bg-elevated shrink-0">
                    <ProxiedImage
                      src={movie.poster_path ? `/api/image?path=${encodeURIComponent(movie.poster_path)}&w=342` : null}
                      alt={movie.title}
                      loading="lazy"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      fallback={
                        <div className="w-full h-full grid place-items-center text-muted-foreground">
                          <Film className="w-5 h-5" />
                        </div>
                      }
                    />
                  </div>

                  <div className="flex-1 min-w-0 flex flex-col justify-between py-0.5">
                    <div className="space-y-1">
                      {(() => {
                        const ext = getVerifiedExternalRatings(movie).primary;
                        return (
                          <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground tabular-nums">
                            <span className="truncate">{[year, genres.join(" / ")].filter(Boolean).join(" • ")}</span>
                            {ext && (
                              <span className="text-gold font-medium shrink-0">
                                {ext.shortLabel} {ext.formatted}
                              </span>
                            )}
                          </div>
                        );
                      })()}
                      <h3 className="font-heading text-sm font-semibold text-foreground group-hover:text-primary transition-colors truncate">
                        {movie.title}
                      </h3>
                      {movie.overview && (
                        <p className="text-xs text-muted-foreground line-clamp-2 leading-relaxed">
                          {movie.overview}
                        </p>
                      )}
                    </div>

                    <div className="pt-2 flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        aria-pressed={isSaved}
                        onClick={() => onToggleWatchlist(movie)}
                        className="min-h-[40px] sm:min-h-0 inline-flex items-center rounded-full cursor-pointer group/hgwl"
                      >
                        <span
                          className={cn(
                            "h-8 sm:h-7 px-3 rounded-full text-xs font-medium inline-flex items-center gap-1 transition-colors",
                            isSaved
                              ? "bg-primary/15 text-primary font-semibold"
                              : "bg-secondary text-muted-foreground group-hover/hgwl:text-foreground"
                          )}
                        >
                          {isSaved ? <Check className="w-3 h-3 stroke-[2]" /> : <Bookmark className="w-3 h-3 stroke-[1.75]" />}
                          <span>{isSaved ? "Saved" : "Watchlist"}</span>
                        </span>
                      </button>
                      <button
                        type="button"
                        aria-pressed={isFav}
                        onClick={() => onToggleFavorite(movie)}
                        aria-label={isFav ? "Remove Favorite" : "Add Favorite"}
                        className="min-w-[40px] min-h-[40px] sm:min-w-0 sm:min-h-0 grid place-items-center rounded-full cursor-pointer group/hgfav"
                      >
                        <span
                          className={cn(
                            "h-8 w-8 sm:h-7 sm:w-7 rounded-full grid place-items-center transition-colors",
                            isFav
                              ? "bg-rose-500 text-white"
                              : "bg-secondary text-muted-foreground group-hover/hgfav:text-rose-500"
                          )}
                        >
                          <Heart className={cn("w-3.5 h-3.5 stroke-[1.75]", isFav && "fill-current")} />
                        </span>
                      </button>
                    </div>
                  </div>
                </article>
              </TiltCard3D>
            );
          })}
        </div>
      )}
    </section>
  );
}

/**
 * 5. Critically Acclaimed Split Canon Ledger
 */
export function CriticallyAcclaimedLedger({
  movies,
  isLoading,
  onSeeAll,
  onOpenDetail,
  onToggleWatchlist,
  onToggleFavorite,
  watchlistMap,
  libraryMap,
}: {
  movies: Movie[];
  isLoading: boolean;
  onSeeAll: () => void;
  onOpenDetail: (m: Movie) => void;
  onToggleWatchlist: (m: Movie) => void;
  onToggleFavorite: (m: Movie) => void;
  watchlistMap: Record<number, Movie>;
  libraryMap: Record<number, Movie>;
}) {
  if (!isLoading && movies.length === 0) return null;
  const feature = movies[0];
  const entries = movies.slice(1, 7);

  return (
    <section aria-label="Critically Acclaimed" className="space-y-3.5">
      <AtlasSectionHeader
        kicker="Critical Canon"
        title="Critically Acclaimed"
        subtitle="Enduring festival landmarks and consensus masterpieces."
        actionLabel="View Canon"
        onAction={onSeeAll}
      />

      {isLoading && movies.length === 0 ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-4 h-72 rounded-[28px] bg-card cinema-surface-soft animate-pulse" />
          <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-24 rounded-[22px] bg-card cinema-surface-soft animate-pulse" />
            ))}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          {feature && (
            <TiltCard3D maxTilt={6} hoverScale={1.015} className="lg:col-span-4">
              <article
                onClick={() => onOpenDetail(feature)}
                className="group relative h-full min-h-[290px] rounded-[28px] overflow-hidden bg-elevated border border-border/60 shadow-[0_20px_48px_-12px_rgba(0,0,0,0.55)] cursor-pointer flex flex-col justify-between p-5 select-none"
              >
                {(feature.backdrop_path || feature.poster_path) && (
                  <ProxiedImage
                    src={`/api/image?path=${encodeURIComponent(feature.backdrop_path || feature.poster_path || "")}&w=780`}
                    alt={feature.title}
                    loading="lazy"
                    wrapperClassName="!absolute inset-0"
                    className="w-full h-full object-cover object-center transition-transform duration-500 ease-out group-hover:scale-[1.03] brightness-[0.95]"
                  />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/35 to-transparent pointer-events-none" />

                <div className="relative z-10 flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/90 dark:bg-[#101118]/90 text-xs font-semibold text-primary border-0 shadow-sm">
                    <Award className="w-3.5 h-3.5" />
                    <span>01 • Essential Canon</span>
                  </span>
                  <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      aria-pressed={Boolean(watchlistMap[feature.tmdb_id || feature.id])}
                      onClick={() => onToggleWatchlist(feature)}
                      aria-label={watchlistMap[feature.tmdb_id || feature.id] ? "In Watchlist" : "Add to Watchlist"}
                      className="min-w-[40px] min-h-[40px] sm:min-w-0 sm:min-h-0 grid place-items-center rounded-full cursor-pointer"
                    >
                      <span
                        className={cn(
                          "w-8 h-8 rounded-full grid place-items-center backdrop-blur-md transition-colors shadow-sm",
                          watchlistMap[feature.tmdb_id || feature.id]
                            ? "bg-primary text-primary-foreground"
                            : "bg-white/90 dark:bg-[#101118]/90 text-foreground"
                        )}
                      >
                        {watchlistMap[feature.tmdb_id || feature.id] ? (
                          <Check className="w-3.5 h-3.5 stroke-[2]" />
                        ) : (
                          <Plus className="w-3.5 h-3.5 stroke-[2]" />
                        )}
                      </span>
                    </button>
                  </div>
                </div>

                <div className="relative z-10 space-y-1.5 pt-16">
                  {(() => {
                    const ext = getVerifiedExternalRatings(feature).primary;
                    const featYear = formatYear(feature.release_date);
                    return (
                      <div className="flex items-center gap-2 text-xs text-white/85 tabular-nums">
                        {ext && (
                          <span className="text-amber-300 font-medium">
                            {ext.shortLabel} {ext.formatted}
                          </span>
                        )}
                        {featYear && featYear !== "--" && (
                          <span>{ext ? `• ${featYear}` : featYear}</span>
                        )}
                      </div>
                    );
                  })()}
                  <h3 className="font-heading font-bold text-xl text-white group-hover:text-primary transition-colors">
                    {feature.title}
                  </h3>
                  {feature.overview && (
                    <p className="text-xs text-white/80 line-clamp-2 leading-relaxed">
                      {feature.overview}
                    </p>
                  )}
                </div>
              </article>
            </TiltCard3D>
          )}

          <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {entries.map((movie, idx) => {
              const id = movie.tmdb_id || movie.id;
              const isSaved = Boolean(watchlistMap[id]);
              const isFav = Boolean(libraryMap[id]?.is_favorite);
              const year = formatYear(movie.release_date);
              const genres = resolveGenres(movie, 2);

              return (
                <TiltCard3D key={id} maxTilt={6} hoverScale={1.015}>
                  <div
                    onClick={() => onOpenDetail(movie)}
                    className="group h-full flex items-center justify-between gap-3 p-3 rounded-[22px] bg-card cinema-surface-soft border-0 transition-shadow cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <div className="w-14 h-[72px] cinema-notched-frame overflow-hidden bg-elevated shrink-0">
                        <ProxiedImage
                          src={movie.poster_path ? `/api/image?path=${encodeURIComponent(movie.poster_path)}&w=185` : null}
                          alt={movie.title}
                          loading="lazy"
                          className="w-full h-full object-cover"
                          fallback={
                            <div className="w-full h-full grid place-items-center text-muted-foreground">
                              <Film className="w-4 h-4" />
                            </div>
                          }
                        />
                      </div>

                      <div className="min-w-0 space-y-1 flex-1">
                        {(() => {
                          const ext = getVerifiedExternalRatings(movie).primary;
                          return (
                            <div className="flex items-center gap-1.5 text-xs text-muted-foreground tabular-nums">
                              <span className="text-primary font-semibold">0{idx + 2}</span>
                              {year && <span>• {year}</span>}
                              {ext && (
                                <span className="text-gold">• {ext.shortLabel} {ext.formatted}</span>
                              )}
                            </div>
                          );
                        })()}
                        <p className="font-heading text-sm font-semibold text-foreground group-hover:text-primary transition-colors truncate">
                          {movie.title}
                        </p>
                        {genres.length > 0 && (
                          <p className="text-xs text-muted-foreground truncate">
                            {genres.join(" • ")}
                          </p>
                        )}
                      </div>
                    </div>

                    <div onClick={(e) => e.stopPropagation()} className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        aria-pressed={isSaved}
                        onClick={() => onToggleWatchlist(movie)}
                        aria-label={isSaved ? "Remove from Watchlist" : "Add to Watchlist"}
                        className="min-w-[40px] min-h-[40px] sm:min-w-0 sm:min-h-0 grid place-items-center rounded-full cursor-pointer group/acwl"
                      >
                        <span
                          className={cn(
                            "w-8 h-8 rounded-full grid place-items-center transition-colors",
                            isSaved
                              ? "bg-primary text-primary-foreground"
                              : "bg-secondary text-muted-foreground group-hover/acwl:text-foreground"
                          )}
                        >
                          {isSaved ? <Check className="w-3.5 h-3.5 stroke-[2]" /> : <Plus className="w-3.5 h-3.5 stroke-[1.75]" />}
                        </span>
                      </button>
                      <button
                        type="button"
                        aria-pressed={isFav}
                        onClick={() => onToggleFavorite(movie)}
                        aria-label={isFav ? "Remove Favorite" : "Add Favorite"}
                        className="min-w-[40px] min-h-[40px] sm:min-w-0 sm:min-h-0 grid place-items-center rounded-full cursor-pointer group/acfav"
                      >
                        <span
                          className={cn(
                            "w-8 h-8 rounded-full grid place-items-center transition-colors",
                            isFav
                              ? "bg-rose-500 text-white"
                              : "bg-secondary text-muted-foreground group-hover/acfav:text-rose-500"
                          )}
                        >
                          <Heart className={cn("w-3.5 h-3.5 stroke-[1.75]", isFav && "fill-current")} />
                        </span>
                      </button>
                    </div>
                  </div>
                </TiltCard3D>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}

/**
 * 6. Coming Soon Calendar Grid
 */
export function ComingSoonStrip({
  movies,
  onOpenDetail,
  onToggleWatchlist,
  watchlistMap,
}: {
  movies: Movie[];
  onOpenDetail: (m: Movie) => void;
  onToggleWatchlist: (m: Movie) => void;
  watchlistMap: Record<number, Movie>;
}) {
  if (movies.length === 0) return null;

  return (
    <section aria-label="Coming Soon" className="space-y-3.5">
      <AtlasSectionHeader
        kicker="Release Calendar"
        title="Coming Soon"
        subtitle="Forthcoming premieres and upcoming theatrical releases."
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {movies.slice(0, 8).map((movie) => {
          const id = movie.tmdb_id || movie.id;
          const isSaved = Boolean(watchlistMap[id]);
          const dateLabel = movie.release_date
            ? new Date(movie.release_date).toLocaleDateString("en-US", {
                month: "short",
                day: "numeric",
                year: "numeric",
              })
            : "Upcoming";

          return (
            <TiltCard3D key={id} maxTilt={7} hoverScale={1.02}>
              <article
                onClick={() => onOpenDetail(movie)}
                className="group h-full flex items-center gap-3.5 p-3.5 rounded-[24px] bg-card cinema-surface-soft border-0 transition-shadow cursor-pointer"
              >
                <div className="w-16 h-16 rounded-full overflow-hidden bg-elevated shrink-0 cinema-shape-disc-shadow">
                  <ProxiedImage
                    src={movie.poster_path ? `/api/image?path=${encodeURIComponent(movie.poster_path)}&w=185` : null}
                    alt={movie.title}
                    loading="lazy"
                    className="w-full h-full object-cover object-[center_20%]"
                    fallback={
                      <div className="w-full h-full grid place-items-center text-muted-foreground">
                        <Film className="w-4 h-4" />
                      </div>
                    }
                  />
                </div>

              <div className="min-w-0 flex-1 space-y-1">
                <div className="inline-flex items-center gap-1 text-[11px] font-medium text-primary tabular-nums">
                  <Calendar className="w-3 h-3 shrink-0" />
                  <span>{dateLabel}</span>
                </div>
                <h3 className="font-heading text-sm font-semibold text-foreground group-hover:text-primary transition-colors truncate">
                  {movie.title}
                </h3>
                <div className="pt-0.5" onClick={(e) => e.stopPropagation()}>
                  <button
                    type="button"
                    aria-pressed={isSaved}
                    onClick={() => onToggleWatchlist(movie)}
                    className={cn(
                      "min-h-[36px] sm:min-h-0 -my-1.5 sm:my-0 py-1.5 sm:py-0 text-xs font-medium inline-flex items-center gap-1 cursor-pointer transition-colors",
                      isSaved ? "text-primary" : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {isSaved ? <Check className="w-3 h-3" /> : <Plus className="w-3 h-3" />}
                    <span>{isSaved ? "On Watchlist" : "Save Release"}</span>
                  </button>
                </div>
              </div>
            </article>
            </TiltCard3D>
          );
        })}
      </div>
    </section>
  );
}
