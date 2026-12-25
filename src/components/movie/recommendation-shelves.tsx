"use client";

import * as React from "react";
import { Bookmark, BookmarkCheck, Film, Globe2, Heart, X } from "lucide-react";
import { getTmdbImageUrl } from "@/lib/image-util";
import { getVerifiedExternalRatings } from "@/lib/external-ratings";
import { useExternalRatingsMap } from "@/lib/use-external-ratings";
import { cn, formatYear } from "@/lib/utils";
import type { ScoredRecommendation } from "@/lib/recommendation-engine";
import type { Movie } from "@/types";

export interface RecommendationShelfConfig {
  id: string;
  testId: string;
  eyebrow: string;
  title: string;
  subtitle: string;
  items: ScoredRecommendation[];
  isLanguageShelf?: boolean;
}

interface RecommendationShelvesProps {
  shelves: RecommendationShelfConfig[];
  watchlistMap: Record<number, Movie>;
  libraryMap: Record<number, Movie>;
  onOpenMovie: (movie: Movie) => void;
  onToggleWatchlist: (movie: Movie) => void;
  onToggleFavorite: (movie: Movie) => void;
  onDismiss?: (compositeKey: string, title: string) => void;
}

/**
 * Differentiated IMDb-depth recommendation shelves rendered strictly when a
 * section contains sufficient relevant, deduplicated titles.
 * Uses borderless obsidian surfaces, IMDb-only verified ratings, and truthful
 * metadata-grounded reasons.
 */
export function RecommendationShelves({
  shelves,
  watchlistMap,
  libraryMap,
  onOpenMovie,
  onToggleWatchlist,
  onToggleFavorite,
  onDismiss,
}: RecommendationShelvesProps) {
  const nonEmpty = React.useMemo(
    () => shelves.filter((s) => s.items.length >= 2),
    [shelves]
  );

  const allMovies = React.useMemo(() => {
    const out: Movie[] = [];
    for (const s of nonEmpty) {
      for (const r of s.items) out.push(r.item);
    }
    return out;
  }, [nonEmpty]);

  const { enrichMovie } = useExternalRatingsMap(allMovies);
  const [failedPosters, setFailedPosters] = React.useState<Record<string, boolean>>({});

  if (nonEmpty.length === 0) return null;

  return (
    <div className="space-y-16 pt-6" data-testid="differentiated-rec-shelves">
      {nonEmpty.map((shelf) => (
        <section
          key={shelf.id}
          id={`rec-${shelf.id}`}
          data-testid={shelf.testId}
          aria-label={shelf.title}
          className="scroll-mt-24"
        >
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 mb-6">
            <div>
              <div className="text-[11px] tracking-[0.14em] uppercase text-muted-foreground mb-2 flex items-center gap-2">
                {shelf.isLanguageShelf && (
                  <Globe2 className="w-3.5 h-3.5 text-brand" strokeWidth={1.8} />
                )}
                <span className="text-brand font-semibold">{shelf.eyebrow}</span>
              </div>
              <h2 className="font-heading text-2xl sm:text-3xl font-bold text-foreground tracking-tight">
                {shelf.title}
              </h2>
              <p className="text-xs sm:text-sm text-muted-foreground mt-1">
                {shelf.subtitle}
              </p>
            </div>
          </div>

          <div className="flex gap-4 overflow-x-auto no-scrollbar pb-2 -mx-1 px-1 snap-x snap-mandatory">
            {shelf.items.map((rec) => {
              const enriched = enrichMovie(rec.item);
              const mid = Number(enriched.tmdb_id || enriched.id);
              const poster = enriched.poster_path
                ? getTmdbImageUrl(enriched.poster_path, "w342")
                : null;
              const imdb = getVerifiedExternalRatings(enriched).imdb;
              const yr = formatYear(enriched.release_date || enriched.first_air_date);
              const isSaved = Boolean(watchlistMap[mid]);
              const isFav = Boolean(libraryMap[mid]?.is_favorite);

              return (
                <article
                  key={`${shelf.id}-${rec.key}`}
                  data-testid={`${shelf.testId}-card`}
                  className="group relative w-[184px] sm:w-[200px] shrink-0 snap-start flex flex-col gap-2.5"
                >
                  <div className="relative aspect-[2/3] w-full rounded-2xl overflow-hidden bg-elevated shadow-[0_14px_34px_-12px_rgba(0,0,0,0.75)]">
                    <button
                      type="button"
                      onClick={() => onOpenMovie(enriched)}
                      className="block w-full h-full cursor-pointer"
                      aria-label={`Open ${enriched.title}`}
                    >
                      {poster && !failedPosters[rec.key] ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={poster}
                          alt={enriched.title}
                          loading="eager"
                          decoding="async"
                          onError={() =>
                            setFailedPosters((prev) => ({ ...prev, [rec.key]: true }))
                          }
                          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                        />
                      ) : (
                        <div className="w-full h-full grid place-items-center text-muted-foreground/40">
                          <Film className="w-7 h-7" />
                        </div>
                      )}
                    </button>

                    {/* Top corner subtle language + dismiss */}
                    <div className="pointer-events-none absolute top-2.5 inset-x-2.5 flex items-start justify-between gap-2">
                      {rec.isCrossLanguage || shelf.isLanguageShelf ? (
                        <span className="rounded-full bg-black/75 backdrop-blur-md px-2.5 py-0.5 text-[10px] font-semibold text-white">
                          {rec.languageLabel}
                        </span>
                      ) : (
                        <span />
                      )}
                      {onDismiss && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDismiss(rec.key, enriched.title);
                          }}
                          aria-label={`Dismiss ${enriched.title}`}
                          title="Not interested"
                          className="pointer-events-auto opacity-0 group-hover:opacity-100 focus-visible:opacity-100 w-6 h-6 rounded-full bg-black/75 text-white/80 hover:text-white grid place-items-center transition cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    {/* Hover quick actions */}
                    <div className="absolute bottom-2.5 right-2.5 flex items-center gap-1.5 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                      <button
                        type="button"
                        onClick={() => onToggleWatchlist(enriched)}
                        aria-label={isSaved ? "Remove from Watchlist" : "Add to Watchlist"}
                        aria-pressed={isSaved}
                        className={cn(
                          "w-8 h-8 rounded-full bg-black/80 backdrop-blur-md grid place-items-center cursor-pointer transition",
                          isSaved ? "text-brand" : "text-white/90 hover:text-white"
                        )}
                      >
                        {isSaved ? (
                          <BookmarkCheck className="w-4 h-4" />
                        ) : (
                          <Bookmark className="w-4 h-4" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleFavorite(enriched)}
                        aria-label={isFav ? "Unfavorite" : "Favorite"}
                        aria-pressed={isFav}
                        className={cn(
                          "w-8 h-8 rounded-full bg-black/80 backdrop-blur-md grid place-items-center cursor-pointer transition",
                          isFav ? "text-rose-500" : "text-white/90 hover:text-rose-400"
                        )}
                      >
                        <Heart className={cn("w-4 h-4", isFav && "fill-rose-500")} />
                      </button>
                    </div>
                  </div>

                  <div className="min-w-0 px-0.5 space-y-0.5">
                    <button
                      type="button"
                      onClick={() => onOpenMovie(enriched)}
                      className="block w-full text-left font-heading text-sm font-semibold text-foreground truncate hover:text-brand transition-colors cursor-pointer"
                    >
                      {enriched.title}
                    </button>
                    <p className="text-[11px] text-muted-foreground tabular-nums truncate">
                      {[yr || null, rec.languageLabel || null, imdb ? `IMDb ${imdb.formatted}` : null]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                    <p className="text-[11px] text-brand/90 leading-snug line-clamp-2 pt-0.5">
                      {rec.reason}
                    </p>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
