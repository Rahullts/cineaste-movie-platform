import { TMDB_GENRES } from "@/lib/constants/tmdb-genres";
import { tmdbFetch } from "@/lib/tmdb-service";
import type { Collection, Genre, Movie } from "@/types";

const GENRE_NAME_BY_ID = new Map<number, string>(
  TMDB_GENRES.map((g) => [g.id, g.name])
);

export const LANGUAGE_LABELS: Record<string, string> = {
  ta: "Tamil",
  te: "Telugu",
  ml: "Malayalam",
  kn: "Kannada",
  hi: "Hindi",
  bn: "Bengali",
  mr: "Marathi",
  pa: "Punjabi",
  gu: "Gujarati",
  en: "English",
  ko: "Korean",
  ja: "Japanese",
  fr: "French",
  es: "Spanish",
  de: "German",
  it: "Italian",
  zh: "Chinese",
  pt: "Portuguese",
  ar: "Arabic",
  fa: "Persian",
  ru: "Russian",
  sv: "Swedish",
  da: "Danish",
  no: "Norwegian",
  pl: "Polish",
  tr: "Turkish",
};

export const INDIAN_REGIONAL_OPTIONS: { code: string; label: string }[] = [
  { code: "ta", label: "Tamil" },
  { code: "te", label: "Telugu" },
  { code: "ml", label: "Malayalam" },
  { code: "kn", label: "Kannada" },
  { code: "hi", label: "Hindi" },
];

export const INDIAN_LANGUAGE_SET = new Set(["ta", "te", "ml", "kn", "hi", "bn", "mr", "pa", "gu"]);

/**
 * Returns authentic TMDB original_language ISO code strictly when present.
 * Never infers language from movie titles.
 */
export function getMovieLanguageCode(movie: Movie): string | null {
  const raw = typeof movie.original_language === "string" ? movie.original_language.trim().toLowerCase() : "";
  if (!raw || !/^[a-z]{2,3}$/.test(raw)) return null;
  return raw;
}

export function getMovieLanguageLabel(code?: string | null): string | null {
  if (!code) return null;
  const clean = code.trim().toLowerCase();
  return LANGUAGE_LABELS[clean] || clean.toUpperCase();
}

export function getMovieGenreNames(movie: Movie): string[] {
  if (Array.isArray(movie.genres) && movie.genres.length > 0) {
    const names = movie.genres
      .map((g) => (typeof g === "string" ? g : g?.name))
      .filter((n): n is string => Boolean(n && n.trim()));
    if (names.length > 0) return names;
  }
  if (Array.isArray(movie.genre_ids) && movie.genre_ids.length > 0) {
    return movie.genre_ids
      .map((id) => GENRE_NAME_BY_ID.get(id))
      .filter((n): n is string => Boolean(n));
  }
  return [];
}

export interface LibraryComputedStats {
  totalMovies: number;
  watchedCount: number;
  watchlistCount: number;
  favoritesCount: number;
  collectionsCount: number;
  totalWatchMinutes: number | null;
  watchedRuntimeCoverage: number;
  averagePersonalRating: number | null;
  ratedCount: number;
  addedThisMonth: number | null;
}

export function computeLibraryStats(
  movies: Movie[],
  collections: Collection[]
): LibraryComputedStats {
  const watched = movies.filter((m) => m.status === "watched");
  const watchlist = movies.filter(
    (m) => (m.status || "want") === "want" || m.status === "watching"
  );
  const favorites = movies.filter((m) => Boolean(m.is_favorite));

  const watchedWithRuntime = watched.filter(
    (m) => typeof m.runtime === "number" && Number.isFinite(m.runtime) && m.runtime > 0
  );
  const totalWatchMinutes =
    watchedWithRuntime.length > 0
      ? watchedWithRuntime.reduce((sum, m) => sum + Number(m.runtime || 0), 0)
      : null;

  const ratedMovies = movies.filter(
    (m) => typeof m.rating === "number" && Number.isFinite(m.rating) && m.rating > 0
  );
  const averagePersonalRating =
    ratedMovies.length > 0
      ? Math.round(
          (ratedMovies.reduce((sum, m) => sum + Number(m.rating || 0), 0) /
            ratedMovies.length) *
            10
        ) / 10
      : null;

  const moviesWithCreatedDate = movies.filter((m) => Boolean(m.created_date));
  const now = new Date();
  const currentMonthPrefix = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  const addedThisMonth =
    moviesWithCreatedDate.length > 0
      ? moviesWithCreatedDate.filter((m) =>
          (m.created_date || "").startsWith(currentMonthPrefix)
        ).length
      : null;

  return {
    totalMovies: movies.length,
    watchedCount: watched.length,
    watchlistCount: watchlist.length,
    favoritesCount: favorites.length,
    collectionsCount: collections.length,
    totalWatchMinutes,
    watchedRuntimeCoverage: watchedWithRuntime.length,
    averagePersonalRating,
    ratedCount: ratedMovies.length,
    addedThisMonth,
  };
}

export function formatWatchDuration(totalMinutes: number | null): string | null {
  if (totalMinutes === null || totalMinutes <= 0) return null;
  const hrs = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  if (hrs <= 0) return `${mins}m`;
  if (mins === 0) return `${hrs}h`;
  return `${hrs}h ${mins}m`;
}

export async function fetchMissingTmdbMovieMetadata(
  tmdbId: number
): Promise<Partial<Movie> | null> {
  if (!Number.isInteger(tmdbId) || tmdbId <= 0) return null;
  try {
    const details: any = await tmdbFetch({ action: "details", id: tmdbId });
    if (!details || details.error || (!details.title && !details.id)) return null;

    const patch: Partial<Movie> = {};
    if (typeof details.original_language === "string" && details.original_language.trim()) {
      patch.original_language = details.original_language.trim().toLowerCase();
    }
    if (Array.isArray(details.origin_country) && details.origin_country.length > 0) {
      patch.origin_country = details.origin_country;
    }
    if (Array.isArray(details.production_countries) && details.production_countries.length > 0) {
      patch.production_countries = details.production_countries;
    }
    if (typeof details.runtime === "number" && details.runtime > 0) {
      patch.runtime = details.runtime;
    }
    if (Array.isArray(details.genres) && details.genres.length > 0) {
      patch.genres = details.genres
        .map((g: any, idx: number) =>
          typeof g === "string"
            ? { id: -(idx + 1), name: g }
            : g?.name
              ? { id: Number(g.id) || -(idx + 1), name: String(g.name) }
              : null
        )
        .filter((g: any): g is Genre => Boolean(g && g.name));
    }
    if (Array.isArray(details.crew)) {
      const director = details.crew.find(
        (c: any) => String(c?.job || "").toLowerCase() === "director"
      );
      if (director?.name) {
        patch.director = String(director.name);
      }
    }
    return Object.keys(patch).length > 0 ? patch : null;
  } catch {
    return null;
  }
}
