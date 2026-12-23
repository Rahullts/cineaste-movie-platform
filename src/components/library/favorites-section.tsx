"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import {
  Heart,
  Search,
  SlidersHorizontal,
  Grid3X3,
  List,
  Film,
  Star,
  FolderPlus,
  Compass,
  ArrowUpDown,
} from "lucide-react";
import { getTmdbImageUrl } from "@/lib/image-util";
import { getVerifiedExternalRatings } from "@/lib/external-ratings";
import { BrandedSelect } from "@/components/ui/branded-select";
import { formatRuntime } from "@/lib/utils";
import {
  INDIAN_LANGUAGE_SET,
  getMovieLanguageCode,
  getMovieLanguageLabel,
} from "@/lib/library-metadata";
import { getCompositeKey, isTvSeries } from "@/lib/media-identity";
import type { Movie } from "@/types";

interface FavoritesSectionProps {
  favoriteMovies: Movie[];
  externalSearch?: string;
  onToggleFavorite: (movie: Movie) => void;
  onOpenDetail: (movie: Movie) => void;
  onOpenAddToCollection: (movie: Movie) => void;
}

export function FavoritesSection({
  favoriteMovies,
  externalSearch,
  onToggleFavorite,
  onOpenDetail,
  onOpenAddToCollection,
}: FavoritesSectionProps) {
  const [internalSearchQuery, setInternalSearchQuery] = React.useState("");
  const searchQuery = externalSearch !== undefined ? externalSearch : internalSearchQuery;
  const isSearchControlled = externalSearch !== undefined;
  const [selectedGenre, setSelectedGenre] = React.useState<string>("all");
  const [selectedLanguage, setSelectedLanguage] = React.useState<string>("all");
  const [selectedDecade, setSelectedDecade] = React.useState<string>("all");
  const [sortBy, setSortBy] = React.useState<"title" | "rating" | "release" | "recent">("recent");
  const [viewMode, setViewMode] = React.useState<"grid" | "list">("grid");

  // Extract available genres from favorites
  const availableGenres = React.useMemo(() => {
    const genreSet = new Set<string>();
    favoriteMovies.forEach((m) => {
      (m.genres || []).forEach((g) => {
        const name = typeof g === "string" ? g : g.name;
        if (name) genreSet.add(name);
      });
    });
    return Array.from(genreSet).sort();
  }, [favoriteMovies]);

  const { availableLanguages, hasIndianCinema } = React.useMemo(() => {
    const counts = new Map<string, number>();
    let indian = false;
    favoriteMovies.forEach((m) => {
      const code = getMovieLanguageCode(m);
      if (code) {
        counts.set(code, (counts.get(code) || 0) + 1);
        if (INDIAN_LANGUAGE_SET.has(code)) indian = true;
      }
    });
    const list = Array.from(counts.entries())
      .map(([code, count]) => ({
        code,
        label: getMovieLanguageLabel(code) || code.toUpperCase(),
        count,
      }))
      .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
    return { availableLanguages: list, hasIndianCinema: indian };
  }, [favoriteMovies]);

  // Filter & Sort
  const processedFavorites = React.useMemo(() => {
    let result = favoriteMovies.filter((m) => {
      // Search
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchTitle = m.title.toLowerCase().includes(q);
        const matchDirector = m.director && m.director.toLowerCase().includes(q);
        if (!matchTitle && !matchDirector) return false;
      }
      // Genre
      if (selectedGenre !== "all") {
        const hasGenre = (m.genres || []).some((g) => {
          const name = typeof g === "string" ? g : g.name;
          return name === selectedGenre;
        });
        if (!hasGenre) return false;
      }
      // Original Language / Regional Cinema (strictly from real TMDB metadata)
      if (selectedLanguage !== "all") {
        const code = getMovieLanguageCode(m);
        if (selectedLanguage === "indian") {
          if (!code || !INDIAN_LANGUAGE_SET.has(code)) return false;
        } else if (code !== selectedLanguage) {
          return false;
        }
      }
      // Decade
      if (selectedDecade !== "all" && m.release_date) {
        const year = parseInt(m.release_date.split("-")[0], 10);
        if (selectedDecade === "2020s" && year < 2020) return false;
        if (selectedDecade === "2010s" && (year < 2010 || year > 2019)) return false;
        if (selectedDecade === "2000s" && (year < 2000 || year > 2009)) return false;
        if (selectedDecade === "1990s" && (year < 1990 || year > 1999)) return false;
        if (selectedDecade === "classic" && year >= 1990) return false;
      }
      return true;
    });

    // Sort
    result.sort((a, b) => {
      if (sortBy === "title") {
        return a.title.localeCompare(b.title);
      }
      if (sortBy === "rating") {
        const ratingA = Number(a.rating) || 0;
        const ratingB = Number(b.rating) || 0;
        return ratingB - ratingA;
      }
      if (sortBy === "release") {
        const yearA = a.release_date ? parseInt(a.release_date.split("-")[0], 10) : 0;
        const yearB = b.release_date ? parseInt(b.release_date.split("-")[0], 10) : 0;
        return yearB - yearA;
      }
      // Default: recent (updated_date or created_date)
      const dateA = new Date(a.updated_date || a.created_date || 0).getTime();
      const dateB = new Date(b.updated_date || b.created_date || 0).getTime();
      return dateB - dateA;
    });

    return result;
  }, [favoriteMovies, searchQuery, selectedGenre, selectedLanguage, selectedDecade, sortBy]);

  return (
    <div className="space-y-6">
      {/* Command & Filter Bar (Airy Floating Controls directly on Canvas) */}
      <div className="py-1 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
        {/* Left: Summary & optional standalone search */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 flex-1">
          <div className="flex items-center gap-2 text-xs sm:text-sm font-medium text-muted-foreground tabular-nums shrink-0">
            <Heart className="w-4 h-4 text-rose-500 fill-rose-500" />
            <span>
              <strong className="text-foreground font-semibold">{favoriteMovies.length}</strong>{" "}
              {favoriteMovies.length === 1 ? "Favorite" : "Favorites"}
            </span>
          </div>

          {!isSearchControlled && (
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-primary" />
              <input
                type="text"
                placeholder="Search favorites by title or director..."
                value={internalSearchQuery}
                onChange={(e) => setInternalSearchQuery(e.target.value)}
                className="w-full h-10 pl-9 pr-3 rounded-full bg-elevated border-0 focus:ring-2 focus:ring-primary/35 text-xs sm:text-sm text-foreground placeholder:text-muted-foreground outline-none transition-all"
              />
            </div>
          )}
        </div>

        {/* Right: Filters, Sorting & View Toggle */}
        <div className="flex flex-wrap items-center gap-2 justify-start lg:justify-end">
          {availableGenres.length > 0 && (
            <BrandedSelect
              label="Genre"
              value={selectedGenre}
              onChange={setSelectedGenre}
              options={[
                { value: "all", label: "All Genres" },
                ...availableGenres.map((g) => ({ value: g, label: g })),
              ]}
            />
          )}

          {availableLanguages.length > 0 && (
            <BrandedSelect
              label="Language"
              value={selectedLanguage}
              onChange={setSelectedLanguage}
              options={[
                { value: "all", label: "All Languages" },
                ...(hasIndianCinema
                  ? [{ value: "indian", label: "Indian Regional" }]
                  : []),
                ...availableLanguages.map((l) => ({
                  value: l.code,
                  label: `${l.label} (${l.count})`,
                })),
              ]}
            />
          )}

          <BrandedSelect
            label="Era"
            value={selectedDecade}
            onChange={setSelectedDecade}
            options={[
              { value: "all", label: "All Eras" },
              { value: "2020s", label: "2020s" },
              { value: "2010s", label: "2010s" },
              { value: "2000s", label: "2000s" },
              { value: "1990s", label: "1990s" },
              { value: "classic", label: "Classics (< 1990)" },
            ]}
          />

          <BrandedSelect
            label="Sort Favorites"
            value={sortBy}
            onChange={(v) => setSortBy(v as any)}
            options={[
              { value: "recent", label: "Recently Added" },
              { value: "rating", label: "Personal Rating" },
              { value: "release", label: "Release Year" },
              { value: "title", label: "Title (A-Z)" },
            ]}
          />

          {/* Borderless View Switcher */}
          <div
            role="group"
            aria-label="Favorites View Mode"
            className="flex items-center rounded-full bg-elevated border-0 p-1 gap-0.5"
          >
            <button
              type="button"
              onClick={() => setViewMode("grid")}
              aria-label="Favorites Grid View"
              aria-pressed={viewMode === "grid"}
              title="Grid View"
              className={`min-w-[44px] min-h-[44px] md:min-w-0 md:min-h-0 md:p-1.5 grid place-items-center rounded-full transition cursor-pointer ${
                viewMode === "grid"
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Grid3X3 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode("list")}
              aria-label="Favorites List View"
              aria-pressed={viewMode === "list"}
              title="List View"
              className={`min-w-[44px] min-h-[44px] md:min-w-0 md:min-h-0 md:p-1.5 grid place-items-center rounded-md transition cursor-pointer ${
                viewMode === "list"
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <List className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Grid, List, or Open Borderless Empty State */}
      {processedFavorites.length === 0 ? (
        <div className="py-12 text-center p-6 space-y-4">
          <span className="w-12 h-12 rounded-full bg-primary/15 grid place-items-center text-primary mx-auto">
            <Heart className="w-6 h-6 fill-current" />
          </span>
          <div className="space-y-1.5 max-w-md mx-auto">
            <h3 className="font-heading text-lg font-semibold text-foreground">
              {searchQuery || selectedGenre !== "all" || selectedLanguage !== "all" || selectedDecade !== "all"
                ? "No matching favorites"
                : "No favorites saved yet"}
            </h3>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              {searchQuery || selectedGenre !== "all" || selectedLanguage !== "all" || selectedDecade !== "all"
                ? "No films match those current criteria. Reset search or filters to restore your favorites."
                : "Heart any film across Discover or My Cinema to gather the titles you return to most."}
            </p>
          </div>
          <div className="flex items-center justify-center gap-3 pt-1">
            <Link
              href="/discover"
              className="px-4 py-2 rounded-lg bg-primary text-primary-foreground font-semibold text-xs sm:text-sm inline-flex items-center gap-2 transition hover:brightness-110"
            >
              <Compass className="w-4 h-4" />
              <span>Explore Discover</span>
            </Link>
            <Link
              href="/library?tab=watchlist"
              className="px-4 py-2 rounded-lg bg-elevated hover:bg-accent text-foreground font-medium text-xs sm:text-sm inline-flex items-center gap-2 transition"
            >
              <Film className="w-4 h-4" />
              <span>Browse Watchlist</span>
            </Link>
          </div>
        </div>
      ) : viewMode === "grid" ? (
        /* Compact Responsive Poster Grid (150-190px cards on desktop) */
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-7 gap-4">
          {processedFavorites.map((movie) => {
            const posterUrl = getTmdbImageUrl(movie.poster_path, "w500");
            const langLabel = getMovieLanguageLabel(getMovieLanguageCode(movie));

            return (
              <div
                key={getCompositeKey(movie)}
                className="group relative flex flex-col gap-2"
              >
                {/* Poster Artwork */}
                <div
                  className="relative aspect-[2/3] w-full rounded-2xl bg-elevated border-0 cursor-pointer overflow-hidden shadow-[0_12px_30px_rgba(0,0,0,0.45)]"
                  onClick={() => onOpenDetail(movie)}
                >
                  {posterUrl ? (
                    <Image
                      src={posterUrl}
                      alt={movie.title}
                      fill
                      sizes="(max-width: 640px) 48vw, (max-width: 1024px) 24vw, 16vw"
                      className="object-cover group-hover:scale-[1.03] transition-transform duration-300"
                    />
                  ) : (
                    <div className="w-full h-full grid place-items-center text-xs text-muted-foreground">
                      No Poster
                    </div>
                  )}

                  <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#0E1013]/90 via-[#0E1013]/40 to-transparent pointer-events-none" />

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleFavorite(movie);
                    }}
                    aria-label={`Remove ${movie.title} from Favorites`}
                    title="Remove from favorites"
                    className="absolute top-2 right-2 w-8 h-8 rounded-full bg-[#0E1013]/80 text-rose-400 hover:text-rose-300 grid place-items-center transition cursor-pointer"
                  >
                    <Heart className="w-3.5 h-3.5 fill-current" />
                  </button>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenAddToCollection(movie);
                    }}
                    aria-label={`Add ${movie.title} to Collection`}
                    title="Add to Collection"
                    className="absolute top-2 left-2 w-8 h-8 rounded-full bg-[#0E1013]/80 text-[#F3F4F6]/85 hover:text-primary grid place-items-center opacity-100 md:opacity-0 md:group-hover:opacity-100 transition cursor-pointer"
                  >
                    <FolderPlus className="w-3.5 h-3.5" />
                  </button>

                  {(() => {
                    const ext = getVerifiedExternalRatings(movie).primary;
                    if (movie.rating) {
                      return (
                        <div
                          title="Your Personal Rating"
                          className="absolute bottom-2 left-2 px-2 py-0.5 rounded bg-[#0E1013]/85 text-[11px] font-medium text-primary flex items-center gap-1 tabular-nums"
                        >
                          <Star className="w-3 h-3 fill-current" />
                          <span>{movie.rating}/10</span>
                        </div>
                      );
                    }
                    if (ext) {
                      return (
                        <div
                          title={`Verified ${ext.source} Rating`}
                          className="absolute bottom-2 left-2 px-2 py-0.5 rounded bg-[#0E1013]/85 text-[11px] font-medium text-foreground flex items-center gap-1 tabular-nums"
                        >
                          <Star className="w-3 h-3 fill-current" />
                          <span>{ext.shortLabel} {ext.formatted}</span>
                        </div>
                      );
                    }
                    return null;
                  })()}
                </div>

                {/* Metadata Body */}
                <div
                  className="px-0.5 space-y-0.5 cursor-pointer"
                  onClick={() => onOpenDetail(movie)}
                >
                  <p className="text-[13px] sm:text-sm font-medium text-foreground truncate group-hover:text-primary transition-colors">
                    {movie.title}
                  </p>
                  <p className="text-xs text-muted-foreground truncate tabular-nums">
                    {movie.release_date ? movie.release_date.split("-")[0] : "Cinema"}
                    {langLabel ? ` • ${langLabel}` : ""}
                    {movie.runtime ? ` • ${formatRuntime(movie.runtime)}` : ""}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* List View */
        <div className="space-y-2">
          {processedFavorites.map((movie) => {
            const posterUrl = getTmdbImageUrl(movie.poster_path, "w185");
            const langLabel = getMovieLanguageLabel(getMovieLanguageCode(movie));

            return (
              <div
                key={getCompositeKey(movie)}
                className="group flex items-center justify-between p-3 rounded-2xl bg-card cinema-surface-soft border-0 hover:bg-muted/50 transition gap-4"
              >
                <div
                  className="flex items-center gap-3.5 min-w-0 flex-1 cursor-pointer"
                  onClick={() => onOpenDetail(movie)}
                >
                  <div className="relative w-12 aspect-[2/3] rounded-lg overflow-hidden bg-elevated shrink-0">
                    {posterUrl && (
                      <Image
                        src={posterUrl}
                        alt={movie.title}
                        fill
                        sizes="48px"
                        className="object-cover"
                      />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm sm:text-base font-semibold text-foreground truncate group-hover:text-primary transition-colors inline-flex items-center gap-2 max-w-full">
                      <span className="truncate">{movie.title}</span>
                      {isTvSeries(movie) && (
                        <span className="shrink-0 rounded bg-elevated px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                          TV
                        </span>
                      )}
                    </p>
                    <p className="text-xs sm:text-sm text-muted-foreground mt-0.5 tabular-nums">
                      {movie.release_date ? movie.release_date.split("-")[0] : "Cinema"}
                      {langLabel ? ` • ${langLabel}` : ""}
                      {movie.director ? ` • Dir. ${movie.director}` : ""}
                      {movie.runtime ? ` • ${formatRuntime(movie.runtime)}` : ""}
                    </p>
                  </div>
                </div>

                {(() => {
                  const ext = getVerifiedExternalRatings(movie).primary;
                  if (movie.rating) {
                    return (
                      <div
                        title="Your Personal Rating"
                        className="px-2.5 py-1 rounded-lg bg-primary/10 text-xs font-medium text-primary flex items-center gap-1 shrink-0 tabular-nums"
                      >
                        <Star className="w-3.5 h-3.5 fill-current" />
                        <span>{movie.rating}/10</span>
                      </div>
                    );
                  }
                  if (ext) {
                    return (
                      <div
                        title={`Verified ${ext.source} Rating`}
                        className="px-2.5 py-1 rounded-lg bg-elevated text-xs font-medium text-foreground flex items-center gap-1 shrink-0 tabular-nums"
                      >
                        <Star className="w-3.5 h-3.5 fill-current" />
                        <span>{ext.shortLabel} {ext.formatted}</span>
                      </div>
                    );
                  }
                  return null;
                })()}

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => onOpenAddToCollection(movie)}
                    aria-label={`Add ${movie.title} to Collection`}
                    title="Add to Collection"
                    className="min-w-[44px] min-h-[44px] md:min-w-0 md:min-h-0 md:p-2 grid place-items-center rounded-lg text-muted-foreground hover:text-primary hover:bg-elevated transition cursor-pointer"
                  >
                    <FolderPlus className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleFavorite(movie)}
                    aria-label={`Remove ${movie.title} from Favorites`}
                    title="Remove from favorites"
                    className="min-w-[44px] min-h-[44px] md:min-w-0 md:min-h-0 md:p-2 grid place-items-center rounded-lg text-rose-400 hover:text-rose-300 hover:bg-rose-500/10 transition cursor-pointer"
                  >
                    <Heart className="w-4 h-4 fill-current" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
