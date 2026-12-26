"use client";

import * as React from "react";
import { Bookmark, BookmarkCheck, Film, Heart, Star } from "lucide-react";
import { filterSafePublicMovies } from "@/lib/content-safety";
import { TMDB_GENRES } from "@/lib/constants/tmdb-genres";
import { getMovieLanguageLabel } from "@/lib/library-metadata";
import { getCompositeKey, isTvSeries } from "@/lib/media-identity";
import { getVerifiedExternalRatings } from "@/lib/external-ratings";
import { formatYear, cn } from "@/lib/utils";
import type { Movie } from "@/types";

export const GENRE_NAME_MAP = new Map<number, string>(TMDB_GENRES.map((g) => [g.id, g.name]));

export function getGenres(movie: Movie, max = 2): string[] {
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

export function getLangLabel(movie: Movie): string {
  const code = (movie.original_language || "").toLowerCase();
  if (!code) return "World";
  const mapped = getMovieLanguageLabel(code);
  return mapped || code.toUpperCase();
}

export function formatReleaseLabel(dateStr?: string | null): string {
  if (!dateStr) return "Cinema";
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return formatYear(dateStr) || "Cinema";
    return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  } catch {
    return formatYear(dateStr) || "Cinema";
  }
}

export function dedupeSafe(list: Movie[], limit = 18): Movie[] {
  const safe = filterSafePublicMovies(list || []);
  const seen = new Set<string>();
  const out: Movie[] = [];
  for (const m of safe) {
    const id = Number(m.tmdb_id || m.id);
    const key = getCompositeKey(m);
    if (!id || seen.has(key)) continue;
    seen.add(key);
    out.push(m);
    if (out.length >= limit) break;
  }
  return out;
}

export function blendGlobalAndIndian(globalList: Movie[], indianList: Movie[], limit = 12): Movie[] {
  const g = dedupeSafe(globalList, 20);
  const ind = dedupeSafe(indianList, 20);
  const out: Movie[] = [];
  const seen = new Set<string>();
  const maxLen = Math.max(g.length, ind.length);
  for (let i = 0; i < maxLen && out.length < limit; i++) {
    if (g[i]) {
      const ck = getCompositeKey(g[i]);
      if (!seen.has(ck)) {
        seen.add(ck);
        out.push(g[i]);
      }
    }
    if (i % 2 === 1 && ind[Math.floor(i / 2)] && out.length < limit) {
      const m = ind[Math.floor(i / 2)];
      const ck = getCompositeKey(m);
      if (!seen.has(ck)) {
        seen.add(ck);
        out.push(m);
      }
    }
  }
  for (const m of [...g, ...ind]) {
    if (out.length >= limit) break;
    const ck = getCompositeKey(m);
    if (!seen.has(ck)) {
      seen.add(ck);
      out.push(m);
    }
  }
  return out;
}

export function mixMovieAndTv(movies: Movie[], tv: Movie[], limit = 12): Movie[] {
  const mList = dedupeSafe(movies, 24);
  const tList = dedupeSafe(tv, 24);
  if (tList.length === 0) return mList.slice(0, limit);
  if (mList.length === 0) return tList.slice(0, limit);
  const out: Movie[] = [];
  const seen = new Set<string>();
  const maxLen = Math.max(mList.length, tList.length);
  for (let i = 0; i < maxLen && out.length < limit; i++) {
    if (mList[i]) {
      const ck = getCompositeKey(mList[i]);
      if (!seen.has(ck)) {
        seen.add(ck);
        out.push(mList[i]);
      }
    }
    if (tList[i] && out.length < limit) {
      const ck = getCompositeKey(tList[i]);
      if (!seen.has(ck)) {
        seen.add(ck);
        out.push(tList[i]);
      }
    }
  }
  return out;
}

// ============================================================================
// SAFE SERVER-PROXIED TMDB FETCHERS (ZERO API KEYS IN FRONTEND CODE)
// ============================================================================

export async function fetchDiscoverQuery(params: Record<string, any>): Promise<Movie[]> {
  try {
    const res = await fetch("/api/tmdb", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "discover", page: 1, ...params }),
    });
    if (!res.ok) return [];
    const data = await res.json();
    return dedupeSafe(data?.results || [], 18);
  } catch {
    return [];
  }
}

export async function fetchMovieTrending(window: "day" | "week"): Promise<Movie[]> {
  try {
    const res = await fetch("/api/tmdb", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "trending", window, page: 1 }),
    });
    if (!res.ok) return [];
    const data = await res.json();
    return dedupeSafe(data?.results || [], 18);
  } catch {
    return [];
  }
}

export async function fetchTvQuery(
  action: "tv_discover" | "tv_trending" | "tv_popular" | "tv_top_rated" | "tv_on_the_air" | "tv_airing_today",
  params: Record<string, any> = {}
): Promise<Movie[]> {
  try {
    const res = await fetch("/api/tmdb", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, page: 1, ...params }),
    });
    if (!res.ok) return [];
    const data = await res.json();
    return dedupeSafe(
      (data?.results || []).map((item: any) => ({ ...item, media_type: "tv" as const })),
      18
    );
  } catch {
    return [];
  }
}

export interface HydratedPerson {
  id: number;
  name: string;
  profile_path: string | null;
  known_for_department: string;
  known_for: Movie[];
}

export async function fetchPersonByName(name: string): Promise<HydratedPerson | null> {
  try {
    const res = await fetch("/api/tmdb", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "search_person", query: name }),
    });
    if (!res.ok) return null;
    const data = await res.json();
    const list = Array.isArray(data?.results) ? data.results : [];
    return (list.find((p: any) => p?.profile_path) || list[0] || null) as HydratedPerson | null;
  } catch {
    return null;
  }
}

export async function fetchTitleById(mediaType: "movie" | "tv", tmdbId: number): Promise<Movie | null> {
  try {
    const res = await fetch("/api/tmdb", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: mediaType === "tv" ? "tv_details" : "details",
        id: tmdbId,
      }),
    });
    if (!res.ok) return null;
    const d = await res.json();
    if (!d || (!d.id && !d.tmdb_id) || d.error) return null;
    return {
      ...d,
      id: Number(d.tmdb_id || d.id),
      tmdb_id: Number(d.tmdb_id || d.id),
      media_type: mediaType,
      title: String(d.title || d.name || "Untitled"),
      release_date: String(d.release_date || d.first_air_date || ""),
    } as Movie;
  } catch {
    return null;
  }
}

// ============================================================================
// TAXONOMY & CURATED EDITORIAL SEEDS (REAL TMDB IDS — NO FAKE RATINGS)
// ============================================================================

export const MOODS = [
  { id: "Thrilling", genres: "28|53|80", accent: "#F5B942", note: "Relentless pacing and high-stakes tension" },
  { id: "Mysterious", genres: "9648|53", accent: "#818CF8", note: "Labyrinths, clues, and slow-burn intrigue" },
  { id: "Mind-Bending", genres: "878|9648|53", accent: "#38BDF8", note: "Fractured realities and speculative brilliance" },
  { id: "Romantic", genres: "10749|18", accent: "#FB7185", note: "Intimate longing and timeless connection" },
  { id: "Inspiring", genres: "18|36|12", accent: "#FBBF24", note: "Resilience, craft, and triumph of spirit" },
  { id: "Gritty Crime", genres: "80|53|27", accent: "#F87171", note: "Underworld sagas, heists, and moral tension" },
  { id: "Epic & Grand", genres: "12|14|878", accent: "#F97316", note: "Sweeping worlds, myth, and widescreen spectacle" },
  { id: "Cult & Surreal", genres: "35|10751|16|9648", accent: "#C084FC", note: "Unconventional, genre-defying cinema" },
];

export const GENRE_OPTIONS = [
  { label: "Thriller", id: "53" },
  { label: "Crime", id: "80" },
  { label: "Mystery", id: "9648" },
  { label: "Sci-Fi", id: "878" },
  { label: "Action", id: "28" },
  { label: "Drama", id: "18" },
  { label: "Romance", id: "10749" },
  { label: "Horror", id: "27" },
  { label: "Comedy", id: "35" },
  { label: "Animation", id: "16" },
];

export const TV_GENRE_OPTIONS = [
  { label: "Action & Adventure", id: "10759" },
  { label: "Drama", id: "18" },
  { label: "Crime", id: "80" },
  { label: "Mystery", id: "9648" },
  { label: "Sci-Fi & Fantasy", id: "10765" },
  { label: "Comedy", id: "35" },
  { label: "Animation", id: "16" },
  { label: "Documentary", id: "99" },
  { label: "War & Politics", id: "10768" },
  { label: "Family", id: "10751" },
];

export const CINEMA_REGIONS = [
  { id: "ta", label: "Tamil", lang: "ta" },
  { id: "ml", label: "Malayalam", lang: "ml" },
  { id: "te", label: "Telugu", lang: "te" },
  { id: "hi", label: "Hindi", lang: "hi" },
  { id: "kn", label: "Kannada", lang: "kn" },
  { id: "en", label: "Hollywood", lang: "en" },
  { id: "ko", label: "Korean", lang: "ko" },
  { id: "ja", label: "Japanese", lang: "ja" },
  { id: "intl", label: "European & Global", lang: "fr|es|de|it|fa|pt" },
];

export const INDIAN_TABS = [
  { code: "all", label: "All Indian", script: "भारत", tag: "Pan-Indian Curated", accent: "#F5B942", note: "Acclaimed contemporary and classic cinema across India." },
  { code: "ta", label: "Tamil", script: "தமிழ்", tag: "Kollywood", accent: "#F97316", note: "Rooted realism, nocturnal thrillers, and bold Tamil auteurs." },
  { code: "ml", label: "Malayalam", script: "മലയാളം", tag: "Mollywood", accent: "#34D399", note: "Intimate character craft, monochrome folklore, and new-wave brilliance." },
  { code: "te", label: "Telugu", script: "తెలుగు", tag: "Tollywood", accent: "#FBBF24", note: "Mythic widescreen spectacle and deeply humane coastal dramas." },
  { code: "hi", label: "Hindi", script: "हिन्दी", tag: "Cinema & OTT", accent: "#FB7185", note: "Gothic folklore, noir comedies, and landmark serialized storytelling." },
  { code: "kn", label: "Kannada", script: "ಕನ್ನಡ", tag: "Sandalwood", accent: "#2DD4BF", note: "Coastal myth, neo-noir puzzles, and fearless independent voices." },
];

export const BEST_TABS = [
  { id: "top_rated", label: "All-Time Top Rated" },
  { id: "acclaimed", label: "Critically Acclaimed" },
  { id: "hidden_gem", label: "Hidden Gems" },
  { id: "intl_masterpiece", label: "International Masterpieces" },
];

export const FRESH_TABS = [
  { id: "theaters", label: "New Release in Theaters" },
  { id: "ott", label: "New Release in OTT Platform" },
  { id: "coming_soon", label: "Coming Soon" },
];

export const WORLD_TABS = [
  { id: "all_world", label: "All World", lang: "ko|ja|fr|de|it|es", note: "Auteur landmarks across Seoul, Tokyo, Paris, Berlin, and beyond." },
  { id: "ko", label: "Korean", lang: "ko", note: "Architectural tension, tonal alchemy, and masterworks of suspense." },
  { id: "ja", label: "Japanese", lang: "ja", note: "Feudal epics, cyberpunk monuments, and quiet human grace." },
  { id: "eu", label: "European & Global", lang: "fr|de|it|es", note: "Courtroom dramas, sci-fi labyrinths, and modern festival staples." },
  { id: "en", label: "Hollywood Auteurs", lang: "en", note: "Widescreen visionaries and landmark prestige television." },
];

export const EXPLORE_COLLECTIONS = [
  { id: "director", label: "Director & Creator Collections", note: "Auteur-driven works with unmistakable visual signatures." },
  { id: "under_120", label: "Under 120m & Mini-Series", note: "Tightly paced, complete experiences you can finish cleanly." },
  { id: "cult", label: "Cult Classics", note: "Unconventional, influential works with devoted followings." },
  { id: "weekend", label: "Weekend Watches", note: "Engaging, crowd-pleasing picks ideal for an evening watch." },
  { id: "decades", label: "Decade Collections", note: "Travel through cinema and television history across defining eras." },
  { id: "intl", label: "International Discoveries", note: "Essential global voices beyond Hollywood." },
];

export interface ActressSeed {
  id: string;
  name: string;
  origin: string;
  acclaim: string;
  bio: string;
  palette: [string, string];
}

export const CURATED_ACTRESSES: ActressSeed[] = [
  {
    id: "sai-pallavi",
    name: "Sai Pallavi",
    origin: "Indian Cinema · Tamil / Malayalam / Telugu",
    acclaim: "Naturalistic Grace & Emotional Depth",
    bio: "Celebrated across South Indian cinema for disarmingly authentic performances anchored in raw emotional honesty.",
    palette: ["#19161E", "#3B3147"],
  },
  {
    id: "aishwarya-rajesh",
    name: "Aishwarya Rajesh",
    origin: "Tamil & Malayalam Cinema / TV",
    acclaim: "Anchored Realism Across Film & Series",
    bio: "A fearless dramatic presence seamlessly commanding gritty North Madras sagas and atmospheric mystery television alike.",
    palette: ["#161A24", "#2E3A54"],
  },
  {
    id: "sandra-huller",
    name: "Sandra Hüller",
    origin: "European & World Cinema",
    acclaim: "Surgical Precision & Composure",
    bio: "Captivated global audiences with luminous, razor-sharp ambiguity across modern European courtroom and psychological drama.",
    palette: ["#151D22", "#2D424D"],
  },
  {
    id: "anna-sawai",
    name: "Anna Sawai",
    origin: "Japanese & International Television",
    acclaim: "Emmy-Winning Poise & Quiet Steel",
    bio: "Brought unforgettable stillness, poetry, and inner fire to landmark contemporary historical television.",
    palette: ["#1F1517", "#4A2A30"],
  },
  {
    id: "tabu",
    name: "Tabu",
    origin: "Hindi & Pan-Indian Cinema",
    acclaim: "Master of Noir Ambiguity",
    bio: "Three decades of incandescent versatility, effortlessly shifting from pitch-black thriller wit to haunting tragic gravitas.",
    palette: ["#1C1914", "#43382A"],
  },
  {
    id: "zendaya",
    name: "Zendaya",
    origin: "Hollywood & Global Cinema",
    acclaim: "Commanding Widescreen Presence",
    bio: "Combines fierce vulnerability with magnetic command across monumental science fiction and intimate character drama.",
    palette: ["#1F1814", "#4B3527"],
  },
  {
    id: "greta-lee",
    name: "Greta Lee",
    origin: "American & Korean-Diaspora Cinema",
    acclaim: "Luminous Modern Classicism",
    bio: "Delivered one of the decade's most quietly devastating portraits of migration, timing, and unspoken memory.",
    palette: ["#151924", "#2C3854"],
  },
  {
    id: "britt-lower",
    name: "Britt Lower",
    origin: "Prestige Television",
    acclaim: "Electric Dual-Identity Craft",
    bio: "Anchors acclaimed surrealist corporate sci-fi television with razor-sharp wit, defiance, and emotional fracture.",
    palette: ["#141D1B", "#26443F"],
  },
];

export interface DoubleFeatureSeed {
  id: string;
  theme: string;
  note: string;
  left: { mediaType: "movie" | "tv"; tmdbId: number };
  right: { mediaType: "movie" | "tv"; tmdbId: number };
}

export const DOUBLE_FEATURES: DoubleFeatureSeed[] = [
  {
    id: "df-class",
    theme: "The Architecture of Class & Ambition",
    note: "Bong Joon-ho's razor-sharp Seoul masterpiece paired with Vetrimaaran's sprawling North Madras chronicle.",
    left: { mediaType: "movie", tmdbId: 496243 }, // Parasite (verified)
    right: { mediaType: "movie", tmdbId: 410331 }, // Vada Chennai (verified)
  },
  {
    id: "df-memory",
    theme: "Labyrinths of Memory & Identity",
    note: "Corporate sci-fi mystery paired with a rain-slicked sci-fi neo-noir puzzle across fractured waking dreams.",
    left: { mediaType: "tv", tmdbId: 95396 }, // Severance (verified)
    right: { mediaType: "movie", tmdbId: 219343 }, // Lucia (verified)
  },
  {
    id: "df-myth",
    theme: "Monochrome Myth & Monsoon Gothic",
    note: "Two landmark Indian folk-horror masterworks steeped in ancient curses, shadows, and greed.",
    left: { mediaType: "movie", tmdbId: 1166133 }, // Bramayugam (verified)
    right: { mediaType: "movie", tmdbId: 538858 }, // Tumbbad (verified)
  },
  {
    id: "df-longing",
    theme: "Unspoken Longing Across Time",
    note: "Wong Kar-wai's velvet 1962 Hong Kong corridors paired with Tamil cinema's tender golden-hour reunion.",
    left: { mediaType: "movie", tmdbId: 843 }, // In the Mood for Love (verified)
    right: { mediaType: "movie", tmdbId: 441717 }, // 96 (verified)
  },
  {
    id: "df-crime-saga",
    theme: "Empires of Crime & Consequence",
    note: "Prestige serialized storytelling paired with an iconic Korean investigative masterpiece.",
    left: { mediaType: "tv", tmdbId: 1396 }, // Breaking Bad (verified)
    right: { mediaType: "movie", tmdbId: 11423 }, // Memories of Murder (verified)
  },
  {
    id: "df-twin-mysteries",
    theme: "Small Towns & Surreal Shadows",
    note: "A landmark mystery series paired with a bold South Indian thriller of folklore and dread.",
    left: { mediaType: "tv", tmdbId: 1920 }, // Twin Peaks (verified)
    right: { mediaType: "movie", tmdbId: 1166133 }, // Bramayugam (verified)
  },
];

// ============================================================================
// ARTWORK, BORDERLESS ACTION ICONS & POSTER CARD PRIMITIVES
// ============================================================================

export function DiscoverArtwork({
  movie,
  aspect = "poster",
  loading = "lazy",
  className,
  imgClassName,
  imageSize,
  showOverlay = true,
  hoverScale = true,
}: {
  movie: Movie;
  aspect?: "poster" | "still";
  loading?: "eager" | "lazy";
  className?: string;
  imgClassName?: string;
  imageSize?: "w342" | "w500" | "w780";
  showOverlay?: boolean;
  hoverScale?: boolean;
}) {
  const path =
    aspect === "still"
      ? movie.backdrop_path || movie.poster_path
      : movie.poster_path || movie.backdrop_path;
  const size = imageSize ?? (aspect === "still" ? "w780" : "w342");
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

  return (
    <div
      className={cn(
        "relative overflow-hidden bg-elevated select-none",
        aspect === "poster" ? "aspect-[2/3]" : "aspect-video",
        className
      )}
    >
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt={movie.title}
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
          className={cn(
            "h-full w-full object-cover transition-[transform,filter] duration-500 ease-out motion-reduce:transition-none",
            hoverScale && "group-hover:scale-[1.035] motion-reduce:group-hover:scale-100",
            aspect === "poster" ? "object-top" : "object-center",
            imgClassName
          )}
        />
      ) : (
        <div className="h-full w-full grid place-items-center text-muted-foreground p-3 text-center">
          <Film className="w-6 h-6 opacity-35" />
        </div>
      )}
      {showOverlay && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-transparent"
        />
      )}
    </div>
  );
}

/**
 * Borderless icon-only media actions unified with Movie Details, TV Details & Dashboard.
 */
export function DiscoverActionIcons({
  movie,
  inWatchlist,
  inFavorite,
  onToggleWatchlist,
  onToggleFavorite,
  className,
}: {
  movie: Movie;
  inWatchlist: boolean;
  inFavorite: boolean;
  onToggleWatchlist: (m: Movie) => void;
  onToggleFavorite: (m: Movie) => void;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex items-center gap-0.5 transition-opacity duration-150",
        inWatchlist || inFavorite
          ? "opacity-100"
          : "opacity-100 md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100",
        className
      )}
    >
      <button
        type="button"
        data-testid="card-watchlist-btn"
        aria-label={inWatchlist ? `Remove ${movie.title} from Watchlist` : `Add ${movie.title} to Watchlist`}
        title={inWatchlist ? "In Watchlist" : "Add to Watchlist"}
        aria-pressed={inWatchlist}
        onClick={(e) => {
          e.stopPropagation();
          onToggleWatchlist(movie);
        }}
        className={cn(
          "w-8 h-8 bg-transparent border-0 shadow-none outline-none grid place-items-center transition-transform duration-150 hover:scale-110 active:scale-95 cursor-pointer drop-shadow-[0_2px_6px_rgba(0,0,0,0.92)] focus-visible:ring-2 focus-visible:ring-white/80 rounded-full",
          inWatchlist ? "text-brand" : "text-white/90 hover:text-white"
        )}
      >
        {inWatchlist ? (
          <BookmarkCheck className="h-[18px] w-[18px] stroke-[2] fill-brand/25" />
        ) : (
          <Bookmark className="h-[18px] w-[18px] stroke-[1.8]" />
        )}
      </button>
      <button
        type="button"
        data-testid="card-favorite-btn"
        aria-label={inFavorite ? `Unfavorite ${movie.title}` : `Favorite ${movie.title}`}
        title={inFavorite ? "Favorited" : "Add to Favorites"}
        aria-pressed={inFavorite}
        onClick={(e) => {
          e.stopPropagation();
          onToggleFavorite(movie);
        }}
        className={cn(
          "w-8 h-8 bg-transparent border-0 shadow-none outline-none grid place-items-center transition-transform duration-150 hover:scale-110 active:scale-95 cursor-pointer drop-shadow-[0_2px_6px_rgba(0,0,0,0.92)] focus-visible:ring-2 focus-visible:ring-white/80 rounded-full",
          inFavorite ? "text-rose-500" : "text-white/90 hover:text-rose-400"
        )}
      >
        <Heart className={cn("h-[18px] w-[18px] stroke-[1.8]", inFavorite && "fill-rose-500")} />
      </button>
    </div>
  );
}

export function DiscoverPosterCard({
  movie,
  rank,
  inWatchlist,
  inFavorite,
  onSelect,
  onToggleWatchlist,
  onToggleFavorite,
  loading = "lazy",
}: {
  movie: Movie;
  rank?: number;
  inWatchlist: boolean;
  inFavorite: boolean;
  onSelect: (m: Movie) => void;
  onToggleWatchlist: (m: Movie) => void;
  onToggleFavorite: (m: Movie) => void;
  loading?: "eager" | "lazy";
}) {
  const yr = formatYear(movie.release_date);
  const { primary: extRating } = getVerifiedExternalRatings(movie);

  return (
    <article
      data-testid="movie-card"
      data-movie-id={movie.tmdb_id || movie.id}
      role="button"
      tabIndex={0}
      onClick={(e) => {
        if ((e.target as HTMLElement)?.closest("button, a")) return;
        onSelect(movie);
      }}
      onKeyDown={(e) => {
        if (e.target !== e.currentTarget) return;
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onSelect(movie);
        }
      }}
      className="group flex flex-col text-left cursor-pointer rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
    >
      <div className="relative overflow-hidden rounded-xl bg-elevated shadow-[0_18px_38px_-18px_rgba(0,0,0,0.85)] transition-transform duration-300 ease-out group-hover:-translate-y-1">
        <DiscoverArtwork movie={movie} aspect="poster" loading={loading} showOverlay={false} />

        {(rank !== undefined || isTvSeries(movie)) && (
          <div className="absolute top-2 left-2 z-10 flex items-center gap-1">
            {rank !== undefined && (
              <span className="rounded-md bg-black/75 backdrop-blur-md px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-white">
                #{rank}
              </span>
            )}
            {isTvSeries(movie) && (
              <span className="rounded-md bg-black/75 backdrop-blur-md px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-white/95">
                TV
              </span>
            )}
          </div>
        )}

        <DiscoverActionIcons
          movie={movie}
          inWatchlist={inWatchlist}
          inFavorite={inFavorite}
          onToggleWatchlist={onToggleWatchlist}
          onToggleFavorite={onToggleFavorite}
          className="absolute top-1.5 right-1.5 z-20"
        />
      </div>

      <div className="mt-2.5 px-0.5 min-w-0">
        <h3 className="text-[13px] font-semibold text-foreground leading-snug line-clamp-1 group-hover:opacity-80 transition-opacity">
          {movie.title}
        </h3>
        <div className="mt-0.5 flex items-center justify-between gap-1.5 text-[11px] text-muted-foreground tabular-nums">
          <span className="truncate">
            {yr && yr !== "--" ? yr : isTvSeries(movie) ? "Series" : "Film"} · {getLangLabel(movie)}
          </span>
          {extRating && (
            <span
              title={`${extRating.source} rating (10-point scale)`}
              className="shrink-0 inline-flex items-center gap-1 font-medium text-foreground/90"
            >
              <span className="text-[10px] text-muted-foreground">{extRating.shortLabel}</span>
              <span>{extRating.scoreText}</span>
            </span>
          )}
        </div>
      </div>
    </article>
  );
}
