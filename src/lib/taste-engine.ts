import { TMDB_GENRES } from "@/lib/constants/tmdb-genres";
import type { Collection, Movie, UserProfile } from "@/types";

const GENRE_ID_TO_NAME = new Map<number, string>(
  TMDB_GENRES.map((g) => [g.id, g.name])
);

const GENRE_NAME_TO_ID = new Map<string, number>(
  TMDB_GENRES.map((g) => [g.name.toLowerCase(), g.id])
);
GENRE_NAME_TO_ID.set("sci-fi", 878);

const LANGUAGE_CODE_LABELS: Record<string, string> = {
  en: "English",
  ta: "Tamil",
  ml: "Malayalam",
  te: "Telugu",
  kn: "Kannada",
  hi: "Hindi",
  bn: "Bengali",
  mr: "Marathi",
  pa: "Punjabi",
  ko: "Korean",
  ja: "Japanese",
  fr: "French",
  es: "Spanish",
};

const LABEL_TO_LANG_CODE = new Map<string, string>(
  Object.entries(LANGUAGE_CODE_LABELS).map(([k, v]) => [v.toLowerCase(), k])
);

export interface GenreAffinity {
  id: number;
  name: string;
  weight: number;
}

export interface LanguageAffinity {
  code: string;
  label: string;
  weight: number;
}

export interface UserTasteProfile {
  topGenres: GenreAffinity[];
  topLanguages: LanguageAffinity[];
  topDirectors: { name: string; count: number }[];
  anchorMovies: Movie[];
  watchedCount: number;
  ratedCount: number;
  favoriteCount: number;
  summaryReason: string;
}

function resolveMovieGenreIds(movie: Movie): number[] {
  const ids = new Set<number>();
  if (Array.isArray(movie.genre_ids)) {
    for (const gid of movie.genre_ids) {
      if (typeof gid === "number" && GENRE_ID_TO_NAME.has(gid)) ids.add(gid);
    }
  }
  if (Array.isArray(movie.genres)) {
    for (const g of movie.genres) {
      if (typeof g === "object" && g?.id && GENRE_ID_TO_NAME.has(g.id)) {
        ids.add(g.id);
      } else {
        const name = typeof g === "string" ? g : g?.name;
        const mapped = name ? GENRE_NAME_TO_ID.get(name.toLowerCase()) : undefined;
        if (mapped) ids.add(mapped);
      }
    }
  }
  return Array.from(ids);
}

function getRecencyMs(m: Movie): number {
  const raw = m.watched_at || m.watched_date || m.updated_date || m.created_date || 0;
  const ts = new Date(raw).getTime();
  return Number.isNaN(ts) ? 0 : ts;
}

export function analyzeUserTaste(
  movies: Movie[],
  collections: Collection[] = [],
  profile?: Partial<UserProfile> | null
): UserTasteProfile {
  const genreWeights = new Map<number, number>();
  const languageWeights = new Map<string, number>();
  const directorCounts = new Map<string, number>();
  const collectionMovieIds = new Set<number>();

  collections.forEach((col) => {
    (col.movie_ids || []).forEach((id) => collectionMovieIds.add(Number(id)));
    (col.movies || []).forEach((m) => collectionMovieIds.add(Number(m.tmdb_id || m.id)));
  });

  const watched = movies.filter((m) => m.status === "watched");
  const favorites = movies.filter((m) => Boolean(m.is_favorite));
  const rated = movies.filter((m) => typeof m.rating === "number" && m.rating > 0);

  for (const m of movies) {
    const mid = Number(m.tmdb_id || m.id);
    let weight = 1;
    if (m.status === "watched") weight += 2;
    if (m.is_favorite) weight += 3;
    if (typeof m.rating === "number" && m.rating >= 8) weight += 3;
    else if (typeof m.rating === "number" && m.rating >= 6) weight += 1;
    if (collectionMovieIds.has(mid)) weight += 1.5;

    for (const gid of resolveMovieGenreIds(m)) {
      genreWeights.set(gid, (genreWeights.get(gid) || 0) + weight);
    }

    const rawLang = ((m as any).original_language || "").toLowerCase().trim();
    if (rawLang && rawLang.length <= 5) {
      languageWeights.set(rawLang, (languageWeights.get(rawLang) || 0) + weight);
    }

    if (m.director && typeof m.director === "string" && m.director.trim()) {
      const dName = m.director.trim();
      directorCounts.set(dName, (directorCounts.get(dName) || 0) + 1);
    }
  }

  // Incorporate explicit onboarding / profile genre & language choices cleanly as secondary boost
  (profile?.favorite_genres || []).forEach((gName) => {
    const gid = GENRE_NAME_TO_ID.get(gName.toLowerCase());
    if (gid) genreWeights.set(gid, (genreWeights.get(gid) || 0) + 2);
  });
  (profile?.favorite_languages || []).forEach((lName) => {
    const lower = lName.toLowerCase().trim();
    const code = LANGUAGE_CODE_LABELS[lower] ? lower : LABEL_TO_LANG_CODE.get(lower);
    if (code) languageWeights.set(code, (languageWeights.get(code) || 0) + 2);
  });

  const topGenres: GenreAffinity[] = Array.from(genreWeights.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
    .map(([id, weight]) => ({
      id,
      name: GENRE_ID_TO_NAME.get(id) || "Drama",
      weight: Math.round(weight * 10) / 10,
    }));

  const topLanguages: LanguageAffinity[] = Array.from(languageWeights.entries())
    .filter(([code]) => Boolean(LANGUAGE_CODE_LABELS[code]))
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([code, weight]) => ({
      code,
      label: LANGUAGE_CODE_LABELS[code] || code.toUpperCase(),
      weight: Math.round(weight * 10) / 10,
    }));

  const topDirectors = Array.from(directorCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([name, count]) => ({ name, count }));

  // Anchor movies prioritize highly rated / favorited / most recent watched
  const anchorMovies = [...watched]
    .sort((a, b) => {
      const scoreA = (a.is_favorite ? 5 : 0) + (a.rating || 0);
      const scoreB = (b.is_favorite ? 5 : 0) + (b.rating || 0);
      if (scoreB !== scoreA) return scoreB - scoreA;
      return getRecencyMs(b) - getRecencyMs(a);
    })
    .slice(0, 3);

  const genreLabel = topGenres
    .slice(0, 2)
    .map((g) => g.name)
    .join(" & ");
  const nonEnglishLang = topLanguages.find((l) => l.code !== "en");
  const parts: string[] = [];
  if (watched.length > 0) parts.push(`${watched.length} screened film${watched.length > 1 ? "s" : ""}`);
  if (genreLabel) parts.push(`${genreLabel} affinity`);
  if (nonEnglishLang) parts.push(`${nonEnglishLang.label} cinema`);
  if (topDirectors[0]) parts.push(`${topDirectors[0].name} craft`);

  const summaryReason =
    parts.length > 0
      ? `Synthesized from your ${parts.join(" • ")}`
      : "Personalized suggestions tailored to your library.";

  return {
    topGenres,
    topLanguages,
    topDirectors,
    anchorMovies,
    watchedCount: watched.length,
    ratedCount: rated.length,
    favoriteCount: favorites.length,
    summaryReason,
  };
}

export function buildReasonForRecommendation(
  candidate: Movie,
  anchorMovie: Movie | null,
  taste: UserTasteProfile,
  sourceTag?: "anchor" | "genre" | "language"
): string {
  const candGenres = resolveMovieGenreIds(candidate);
  const candLang = ((candidate as any).original_language || "").toLowerCase();

  if (sourceTag === "language") {
    const langMatch = taste.topLanguages.find((l) => l.code === candLang);
    if (langMatch) {
      return `Matches your ${langMatch.label} cinema taste`;
    }
  }

  if (anchorMovie && sourceTag !== "genre") {
    const sharedGenreId = candGenres.find((gid) =>
      resolveMovieGenreIds(anchorMovie).includes(gid)
    );
    const sharedGenre = sharedGenreId ? GENRE_ID_TO_NAME.get(sharedGenreId) : null;
    if (anchorMovie.rating && anchorMovie.rating >= 8) {
      return sharedGenre
        ? `Because you rated ${anchorMovie.title} ${anchorMovie.rating}/10 • ${sharedGenre}`
        : `Because you rated ${anchorMovie.title} ${anchorMovie.rating}/10`;
    }
    return sharedGenre
      ? `Because you watched ${anchorMovie.title} • ${sharedGenre}`
      : `Similar tone to ${anchorMovie.title}`;
  }

  const matchedGenre = taste.topGenres.find((g) => candGenres.includes(g.id));
  if (matchedGenre) {
    return `Matches your top genre: ${matchedGenre.name}`;
  }

  if (anchorMovie) {
    return `Recommended from ${anchorMovie.title}`;
  }

  return "Matches your library taste signals";
}
