import { BASE44_PROXY_URL, getTmdbCache, setTmdbCache } from "@/lib/tmdb-server";
import { TMDB_GENRES } from "@/lib/constants/tmdb-genres";
import { filterSafePublicMovies } from "@/lib/content-safety";
import type { Movie } from "@/types";

export interface LandingMovieItem {
  id: number;
  title: string;
  year: string;
  overview: string;
  posterPath: string;
  backdropPath: string;
  voteAverage: number;
  language: string;
  genres: string[];
  runtime?: number;
}

export interface LandingCatalogBundle {
  heroBackdrop: LandingMovieItem;
  heroPosters: LandingMovieItem[];
  masonryFilms: LandingMovieItem[];
  watchlistPreview: LandingMovieItem[];
  trending: LandingMovieItem[];
  criticallyAcclaimed: LandingMovieItem[];
  hiddenGems: LandingMovieItem[];
  comingSoon: LandingMovieItem[];
  indianCinema: LandingMovieItem[];
  diaryLead: LandingMovieItem;
  collectionFilms: LandingMovieItem[];
}

const GENRE_LOOKUP = new Map<number, string>(TMDB_GENRES.map((g) => [g.id, g.name]));

const VERIFIED_CURATED_SEED: LandingMovieItem[] = [
  {
    id: 157336,
    title: "Interstellar",
    year: "2014",
    overview:
      "Explorers travel through a newly discovered wormhole to ensure humanity's survival across time and gravity.",
    posterPath: "/gEU2QniE6E77NI6lCU6MxlNBvIx.jpg",
    backdropPath: "/xJHokMbljvjADYdit5fK5VQsXEG.jpg",
    voteAverage: 8.4,
    language: "EN",
    genres: ["Sci-Fi", "Drama", "Adventure"],
    runtime: 169,
  },
  {
    id: 872585,
    title: "Oppenheimer",
    year: "2023",
    overview:
      "The story of J. Robert Oppenheimer and the theoretical race that reshaped twentieth-century history.",
    posterPath: "/8Gxv8gSFCU0XGDykEGv7zR1n2ua.jpg",
    backdropPath: "/fm6KqXpk3M2HVveHwCrBSSBaO0V.jpg",
    voteAverage: 8.1,
    language: "EN",
    genres: ["Drama", "History"],
    runtime: 180,
  },
  {
    id: 335984,
    title: "Blade Runner 2049",
    year: "2017",
    overview:
      "Thirty years after the first replicant rebellion, LAPD Officer K exhumes a buried truth capable of shattering society.",
    posterPath: "/gajva2L0rPYkEWjzgFlBXCAVBE5.jpg",
    backdropPath: "/gNdLJU9TxrpGx4dkZidjys3fyy0.jpg",
    voteAverage: 8.0,
    language: "EN",
    genres: ["Sci-Fi", "Mystery", "Thriller"],
    runtime: 164,
  },
  {
    id: 693134,
    title: "Dune: Part Two",
    year: "2024",
    overview:
      "Paul Atreides unites with Chani and the Fremen while stepping onto the prophetic desert path of Arrakis.",
    posterPath: "/6izwz7rsy95ARzTR3poZ8H6c5pp.jpg",
    backdropPath: "/l6b9YZEokZl1nt7q0pprrur6btG.jpg",
    voteAverage: 8.2,
    language: "EN",
    genres: ["Sci-Fi", "Adventure"],
    runtime: 166,
  },
  {
    id: 414906,
    title: "The Batman",
    year: "2022",
    overview:
      "Two years into patrolling rain-soaked Gotham, Bruce Wayne follows a trail of cryptic ciphers into systemic corruption.",
    posterPath: "/74xTEgt7R36Fpooo50r9T25onhq.jpg",
    backdropPath: "/b0PlSFdDwbyK0cf5RxwDpaOJQvQ.jpg",
    voteAverage: 7.7,
    language: "EN",
    genres: ["Crime", "Mystery", "Thriller"],
    runtime: 176,
  },
  {
    id: 76341,
    title: "Mad Max: Fury Road",
    year: "2015",
    overview:
      "Imperator Furiosa and Max Rockatansky ignite a relentless high-speed rebellion across the wasteland.",
    posterPath: "/8tZYtuWezp8JbcsvHYO0O46tFbo.jpg",
    backdropPath: "/nlCHUWjY9XWbuEUQauCBgnY8ymF.jpg",
    voteAverage: 7.6,
    language: "EN",
    genres: ["Action", "Adventure", "Sci-Fi"],
    runtime: 120,
  },
  {
    id: 361743,
    title: "Top Gun: Maverick",
    year: "2022",
    overview:
      "Pete Mitchell trains a detachment of elite aviators for an impossible mountain strike while confronting old ghosts.",
    posterPath: "/62HCnUTziyWcpDaBO2i1DX17ljH.jpg",
    backdropPath: "/odJ4hx6g6vBt4lBWKFD1tI8WS4x.jpg",
    voteAverage: 8.2,
    language: "EN",
    genres: ["Action", "Drama"],
    runtime: 130,
  },
  {
    id: 1400940,
    title: "Clayface",
    year: "2026",
    overview:
      "An ambitious screen actor resorts to an experimental transformation treatment that fractures his reality.",
    posterPath: "/9l1NuFjel2j89hiuiJbsxfblqjy.jpg",
    backdropPath: "/xSDoxv4pHvs4xZjvTb0Iqg1A6ro.jpg",
    voteAverage: 7.5,
    language: "EN",
    genres: ["Action", "Crime", "Drama"],
    runtime: 128,
  },
  {
    id: 1384216,
    title: "The Dog Stars",
    year: "2026",
    overview:
      "In a quiet emptied world, a lone pilot intercepts an unexpected radio transmission that sends him beyond the perimeter.",
    posterPath: "/5O616X9vmRzQdB68PHzBewPittd.jpg",
    backdropPath: "/3k7GzxOdLZkN3eZsuhLi2eRzkXO.jpg",
    voteAverage: 7.1,
    language: "EN",
    genres: ["Drama", "Sci-Fi", "Thriller"],
    runtime: 122,
  },
  {
    id: 1283515,
    title: "Verity",
    year: "2026",
    overview:
      "A struggling writer accepts an assignment inside a quiet estate where an unpublished manuscript unravels every certainty.",
    posterPath: "/rmaNMA1seHqpjtnYKzyynFAr1g8.jpg",
    backdropPath: "/cKetrF2dAnQ0AMV5i4BMOs41I5P.jpg",
    voteAverage: 6.8,
    language: "EN",
    genres: ["Thriller", "Mystery", "Drama"],
    runtime: 114,
  },
  {
    id: 791523,
    title: "Wildwood",
    year: "2026",
    overview:
      "A stop-motion odyssey into an uncharted woodland where folklore and family loyalty collide.",
    posterPath: "/snFM00mpNAfUzUtkdEW0uDEvXA0.jpg",
    backdropPath: "/sl5NJ1vtyhP9Vr88bB4blULsJYp.jpg",
    voteAverage: 8.6,
    language: "EN",
    genres: ["Animation", "Adventure", "Fantasy"],
    runtime: 108,
  },
  {
    id: 1465063,
    title: "Forgotten Island",
    year: "2026",
    overview:
      "Two friends wash ashore on a luminescent archipelago where human memories are traded like currency.",
    posterPath: "/myd1K3gefdNAWFsGNRDdMeiK9Qg.jpg",
    backdropPath: "/cNICUho5uiAGkfCAQq1ihyaMla4.jpg",
    voteAverage: 7.7,
    language: "EN",
    genres: ["Fantasy", "Mystery", "Adventure"],
    runtime: 118,
  },
];

export function normalizeLandingMovie(raw: any): LandingMovieItem | null {
  const id = Number(raw?.tmdb_id || raw?.id);
  const title = typeof raw?.title === "string" ? raw.title.trim() : "";
  const posterPath = typeof raw?.poster_path === "string" ? raw.poster_path.trim() : "";
  const backdropPath =
    typeof raw?.backdrop_path === "string" && raw.backdrop_path.trim()
      ? raw.backdrop_path.trim()
      : posterPath;

  if (!id || !title || !posterPath) return null;

  const year =
    typeof raw?.release_date === "string" && raw.release_date.length >= 4
      ? raw.release_date.slice(0, 4)
      : "Featured";

  const genres: string[] = Array.isArray(raw?.genres)
    ? raw.genres
        .map((g: any) => (typeof g === "string" ? g : g?.name))
        .filter(Boolean)
        .slice(0, 3)
    : Array.isArray(raw?.genre_ids)
      ? raw.genre_ids
          .map((gid: number) => GENRE_LOOKUP.get(gid))
          .filter((name: string | undefined): name is string => Boolean(name))
          .slice(0, 3)
      : [];

  return {
    id,
    title,
    year,
    overview: typeof raw?.overview === "string" && raw.overview.trim() ? raw.overview.trim() : "Curated in Cineaste TMDB Index.",
    posterPath,
    backdropPath,
    voteAverage: Number(raw?.vote_average) || 0,
    language: String(raw?.original_language || "en").toUpperCase(),
    genres: genres.length > 0 ? genres : ["Cinema"],
    runtime: typeof raw?.runtime === "number" && raw.runtime > 0 ? raw.runtime : undefined,
  };
}

function dedupeItems(list: LandingMovieItem[], fallback: LandingMovieItem[], minCount: number): LandingMovieItem[] {
  const seen = new Set<number>();
  const out: LandingMovieItem[] = [];
  for (const item of [...list, ...fallback]) {
    if (!item || seen.has(item.id) || !item.posterPath) continue;
    seen.add(item.id);
    out.push(item);
    if (out.length >= minCount) break;
  }
  return out;
}

async function fetchProxySlice(payload: Record<string, any>, cacheKey: string): Promise<LandingMovieItem[]> {
  const cached = getTmdbCache<LandingMovieItem[]>(cacheKey);
  if (cached && cached.length > 0) return cached;

  try {
    const res = await fetch(BASE44_PROXY_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(2200),
    });
    if (!res.ok) return [];
    const data = await res.json();
    const rawList = filterSafePublicMovies(Array.isArray(data?.results) ? data.results : []);
    const normalized = rawList
      .map(normalizeLandingMovie)
      .filter((x: LandingMovieItem | null): x is LandingMovieItem => Boolean(x));
    if (normalized.length > 0) {
      setTmdbCache(cacheKey, normalized);
    }
    return normalized;
  } catch {
    return [];
  }
}

export function buildImageUrl(path: string | null | undefined, width: "w342" | "w500" | "w780" | "w1280" = "w500"): string {
  if (!path) return "";
  if (path.startsWith("http")) return path;
  return `/api/image?path=${encodeURIComponent(path)}&w=${width}`;
}

export async function getLandingCatalog(): Promise<LandingCatalogBundle> {
  const CACHE_KEY = "landing:ssr:catalog:v2";
  const cached = getTmdbCache<LandingCatalogBundle>(CACHE_KEY);
  if (cached) return cached;

  const [trendingRaw, acclaimedRaw, hiddenRaw, upcomingRaw, indianRaw] = await Promise.all([
    fetchProxySlice({ action: "trending", window: "week", page: 1, include_adult: false }, "landing:v2:trending"),
    fetchProxySlice({ action: "discover", sort_by: "vote_average.desc", min_votes: 4500, page: 1, include_adult: false }, "landing:v2:acclaimed"),
    fetchProxySlice({ action: "discover", sort_by: "vote_average.desc", min_votes: 120, max_votes: 900, page: 1, include_adult: false }, "landing:v2:hidden"),
    fetchProxySlice({ action: "upcoming", page: 1, include_adult: false }, "landing:v2:upcoming"),
    fetchProxySlice({ action: "discover", language: "ta|ml|te|kn|hi", sort_by: "popularity.desc", min_votes: 40, page: 1, include_adult: false }, "landing:v2:indian"),
  ]);

  const trending = dedupeItems(trendingRaw, VERIFIED_CURATED_SEED, 12);
  const criticallyAcclaimed = dedupeItems(acclaimedRaw, [VERIFIED_CURATED_SEED[1], VERIFIED_CURATED_SEED[0], VERIFIED_CURATED_SEED[2], VERIFIED_CURATED_SEED[3], ...VERIFIED_CURATED_SEED], 12);
  const hiddenGems = dedupeItems(hiddenRaw, [VERIFIED_CURATED_SEED[8], VERIFIED_CURATED_SEED[9], VERIFIED_CURATED_SEED[10], ...VERIFIED_CURATED_SEED], 12);
  const comingSoon = dedupeItems(upcomingRaw, [VERIFIED_CURATED_SEED[7], VERIFIED_CURATED_SEED[10], VERIFIED_CURATED_SEED[11], ...VERIFIED_CURATED_SEED], 12);
  const indianCinema = dedupeItems(indianRaw, VERIFIED_CURATED_SEED, 12);

  // Combine distinct visual highlights for hero, masonry wall, watchlist preview & collections
  const combinedPool = dedupeItems(
    [...trending, ...criticallyAcclaimed, ...indianCinema.slice(0, 4), ...hiddenGems.slice(0, 4)],
    VERIFIED_CURATED_SEED,
    24
  );

  const heroBackdrop =
    criticallyAcclaimed.find((m) => m.backdropPath && m.backdropPath !== m.posterPath) ||
    combinedPool.find((m) => m.backdropPath && m.backdropPath !== m.posterPath) ||
    VERIFIED_CURATED_SEED[1];

  const diaryPreferredIds = [335984, 872585, 157336];
  const diaryLead =
    diaryPreferredIds
      .map((targetId) => combinedPool.find((m) => m.id === targetId))
      .find(Boolean) ||
    VERIFIED_CURATED_SEED[2];

  const masonrySeedPool = dedupeItems(
    [
      ...criticallyAcclaimed.slice(0, 5),
      ...indianCinema.slice(0, 4),
      ...hiddenGems.slice(0, 4),
      ...trending.slice(3, 8),
    ],
    VERIFIED_CURATED_SEED,
    14
  );

  const bundle: LandingCatalogBundle = {
    heroBackdrop,
    heroPosters: combinedPool.slice(0, 5),
    masonryFilms: masonrySeedPool.slice(0, 12),
    watchlistPreview: dedupeItems(criticallyAcclaimed.slice(0, 6), VERIFIED_CURATED_SEED, 8),
    trending,
    criticallyAcclaimed,
    hiddenGems,
    comingSoon,
    indianCinema,
    diaryLead,
    collectionFilms: dedupeItems(
      [...criticallyAcclaimed, ...indianCinema.slice(0, 5), ...hiddenGems.slice(0, 5)],
      VERIFIED_CURATED_SEED,
      15
    ),
  };

  if (trendingRaw.length > 0 || acclaimedRaw.length > 0) {
    setTmdbCache(CACHE_KEY, bundle);
  }

  return bundle;
}
