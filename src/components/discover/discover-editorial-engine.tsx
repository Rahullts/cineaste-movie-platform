"use client";

import * as React from "react";
import {
  ArrowUpRight,
  Bookmark,
  BookmarkCheck,
  Film,
  Globe,
  Heart,
  Shuffle,
  Sparkles,
  Zap,
} from "lucide-react";
import { filterSafePublicMovies } from "@/lib/content-safety";
import { TMDB_GENRES } from "@/lib/constants/tmdb-genres";
import { getMovieLanguageLabel } from "@/lib/library-metadata";
import { getCompositeKey, isTvSeries } from "@/lib/media-identity";
import { formatYear, cn } from "@/lib/utils";
import type { Movie } from "@/types";

const GENRE_NAME_MAP = new Map<number, string>(TMDB_GENRES.map((g) => [g.id, g.name]));

function getGenres(movie: Movie, max = 2): string[] {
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

function getLangLabel(movie: Movie): string {
  const code = (movie.original_language || "").toLowerCase();
  if (!code) return "World";
  const mapped = getMovieLanguageLabel(code);
  return mapped || code.toUpperCase();
}

function formatDateLabel(dateStr?: string | null): string {
  if (!dateStr) return "Cinema";
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return formatYear(dateStr) || "Cinema";
    return d.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  } catch {
    return formatYear(dateStr) || "Cinema";
  }
}

function dedupeSafe(list: Movie[], limit = 16): Movie[] {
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

/**
 * Interleave global and Indian arrays so blended shelves never become Tamil/Indian-only or Hollywood-only.
 */
function blendGlobalAndIndian(globalList: Movie[], indianList: Movie[], limit = 12): Movie[] {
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
  // Fill remaining slots if one side ran short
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

function mixMovieAndTv(movies: Movie[], tv: Movie[], limit = 12): Movie[] {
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

async function fetchDiscoverQuery(params: Record<string, any>): Promise<Movie[]> {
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

async function fetchTvQuery(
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

const TV_GENRE_OPTIONS = [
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

// ============================================================================
// TAXONOMY — GLOBAL + INDIAN CINEMA
// ============================================================================

const MOODS = [
  { id: "Happy", genres: "35|10751|16", note: "Warmth, wit, and uplifting human stories from around the world." },
  { id: "Dark", genres: "80|53|27", note: "Noir shadows, psychological weight, and late-night grit." },
  { id: "Emotional", genres: "18|10749", note: "Deeply felt global and Indian cinema that lingers after the credits." },
  { id: "Thrilling", genres: "28|53|80", note: "Relentless pacing and high-stakes tension across continents." },
  { id: "Mysterious", genres: "9648|53", note: "Labyrinths, clues, and slow-burn intrigue." },
  { id: "Romantic", genres: "10749|18", note: "Intimate longing and timeless connection." },
  { id: "Inspiring", genres: "18|36|12", note: "Resilience, craft, and stories of human triumph." },
  { id: "Mind-Bending", genres: "878|9648|53", note: "Fractured realities and speculative brilliance." },
];

const GENRE_OPTIONS = [
  { label: "Action", id: "28" },
  { label: "Thriller", id: "53" },
  { label: "Drama", id: "18" },
  { label: "Romance", id: "10749" },
  { label: "Sci-Fi", id: "878" },
  { label: "Horror", id: "27" },
  { label: "Crime", id: "80" },
  { label: "Comedy", id: "35" },
  { label: "Mystery", id: "9648" },
  { label: "Animation", id: "16" },
];

const CINEMA_REGIONS = [
  { id: "all_global", label: "All Global", lang: "" },
  { id: "en", label: "Hollywood", lang: "en" },
  { id: "ko", label: "Korean", lang: "ko" },
  { id: "ja", label: "Japanese", lang: "ja" },
  { id: "fr", label: "French", lang: "fr" },
  { id: "es", label: "Spanish", lang: "es" },
  { id: "de", label: "German", lang: "de" },
  { id: "it", label: "Italian", lang: "it" },
  { id: "ta", label: "Tamil", lang: "ta" },
  { id: "ml", label: "Malayalam", lang: "ml" },
  { id: "te", label: "Telugu", lang: "te" },
  { id: "hi", label: "Hindi", lang: "hi" },
  { id: "kn", label: "Kannada", lang: "kn" },
  { id: "bn", label: "Bengali", lang: "bn" },
  { id: "mr", label: "Marathi", lang: "mr" },
  { id: "intl", label: "World Cinema", lang: "ko|ja|fr|es|de|it|fa|pt" },
];

const INDIAN_TABS = [
  { code: "all", label: "All Indian", note: "Acclaimed contemporary and classic films across India." },
  { code: "ta", label: "Tamil", note: "Kollywood storytelling — from rooted realism to nocturnal craft." },
  { code: "ml", label: "Malayalam", note: "Intimate character studies and celebrated new-wave narratives." },
  { code: "te", label: "Telugu", note: "Ambitious spectacle and emotionally resonant drama." },
  { code: "hi", label: "Hindi", note: "Enduring dramas, thrillers, and contemporary auteurs." },
  { code: "kn", label: "Kannada", note: "Coastal folklore, neo-noir, and bold regional voices." },
  { code: "bn", label: "Bengali", note: "Poetic realism and humanist landmarks of world cinema." },
  { code: "mr", label: "Marathi", note: "Sharp, grounded storytelling from western India." },
];

const BEST_TABS = [
  { id: "top_rated", label: "All-Time Top Rated" },
  { id: "acclaimed", label: "Critically Acclaimed" },
  { id: "hidden_gem", label: "Hidden Gems" },
  { id: "intl_masterpiece", label: "International Masterpieces" },
];

const FRESH_TABS = [
  { id: "trending", label: "Trending This Week" },
  { id: "new_release", label: "New Releases" },
  { id: "coming_soon", label: "Coming Soon" },
];

const EXPLORE_COLLECTIONS = [
  { id: "global_mix", label: "Global & World Picks", note: "Essential voices spanning Hollywood, Europe, East Asia, and India." },
  { id: "under_120", label: "Movies Under 120 Minutes", note: "Tightly paced, complete cinematic experiences under two hours." },
  { id: "scifi", label: "Sci-Fi & Speculative", note: "Vast horizons, dystopian epics, and mind-bending concepts." },
  { id: "weekend", label: "Weekend Thrillers", note: "Gripping, crowd-pleasing tension ideal for an evening watch." },
  { id: "intl", label: "International Discoveries", note: "Acclaimed non-English cinema from around the globe." },
  { id: "indian", label: "Indian Essentials", note: "Landmark Tamil, Malayalam, Telugu, Hindi, Kannada & Bengali films." },
];

// ============================================================================
// REAL TMDB ARTWORK (Direct CDN with /api/image fallback)
// ============================================================================

function TmdbArtwork({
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
            hoverScale && "group-hover:scale-[1.03] motion-reduce:group-hover:scale-100",
            aspect === "poster" ? "object-top" : "object-center",
            imgClassName
          )}
        />
      ) : (
        <div className="h-full w-full grid place-items-center text-muted-foreground p-3 text-center">
          <Film className="w-6 h-6 opacity-40" />
        </div>
      )}
      {showOverlay && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-60"
        />
      )}
    </div>
  );
}

// ============================================================================
// BORDERLESS 2:3 POSTER CARD (IN-POSTER ACTIONS ON DESKTOP & MOBILE)
// ============================================================================

function EditorialPosterCard({
  movie,
  inWatchlist,
  inFavorite,
  onSelect,
  onToggleWatchlist,
  onToggleFavorite,
  loading = "lazy",
}: {
  movie: Movie;
  inWatchlist: boolean;
  inFavorite: boolean;
  onSelect: (m: Movie) => void;
  onToggleWatchlist: (m: Movie) => void;
  onToggleFavorite: (m: Movie) => void;
  loading?: "eager" | "lazy";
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
      <div className="relative overflow-hidden rounded-xl bg-elevated">
        <TmdbArtwork movie={movie} aspect="poster" loading={loading} />
        {/* Borderless Icon-Only In-Poster Actions (always inside poster on desktop, tablet & mobile) */}
        <div
          className={cn(
            "absolute top-2 right-2 z-20 flex items-center gap-0.5 transition-opacity duration-150",
            inWatchlist || inFavorite
              ? "opacity-100"
              : "opacity-100 md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100"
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
              "w-8 h-8 bg-transparent border-0 shadow-none outline-none grid place-items-center transition-transform duration-150 hover:scale-110 active:scale-95 cursor-pointer drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)] focus-visible:ring-2 focus-visible:ring-white/80 rounded-full",
              inWatchlist ? "text-[#22C55E]" : "text-white/90 hover:text-white"
            )}
          >
            {inWatchlist ? (
              <BookmarkCheck className="h-[18px] w-[18px] stroke-[2] fill-[#22C55E]/25" />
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
              "w-8 h-8 bg-transparent border-0 shadow-none outline-none grid place-items-center transition-transform duration-150 hover:scale-110 active:scale-95 cursor-pointer drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)] focus-visible:ring-2 focus-visible:ring-white/80 rounded-full",
              inFavorite ? "text-rose-500" : "text-white/90 hover:text-rose-400"
            )}
          >
            <Heart
              className={cn("h-[18px] w-[18px] stroke-[1.8]", inFavorite && "fill-rose-500")}
            />
          </button>
        </div>
      </div>

      <div className="mt-2.5 pr-1 min-w-0">
        <h3 className="text-[13px] font-medium text-foreground leading-snug line-clamp-1 group-hover:opacity-80 transition-opacity">
          {movie.title}
        </h3>
        <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-muted-foreground tabular-nums truncate">
          <span>{yr && yr !== "--" ? yr : isTvSeries(movie) ? "Series" : "Film"}</span>
          {isTvSeries(movie) && (
            <>
              <span className="opacity-40">·</span>
              <span className="font-semibold text-foreground/85">TV</span>
            </>
          )}
          {rating && (
            <>
              <span className="opacity-40">·</span>
              <span>TMDB {rating}</span>
            </>
          )}
        </div>
      </div>
    </article>
  );
}

// ============================================================================
// MAIN EXPORT — DISCOVER EDITORIAL ENGINE (GLOBAL + INDIAN CINEMA)
// ============================================================================

export interface DiscoverEditorialEngineProps {
  contentType?: "everything" | "movie" | "tv";
  onChangeContentType?: (type: "everything" | "movie" | "tv") => void;
  tvSupported?: boolean;
  tvUnavailableMessage?: string | null;
  personalizedAnchor: Movie | null;
  personalizedRecs: Movie[];
  trendingMovies: Movie[];
  acclaimedMovies: Movie[];
  hiddenGemsMovies: Movie[];
  indianMovies: Movie[];
  indianLang: string;
  onSelectIndianLang: (code: string) => void;
  beyondMovies: Movie[];
  beyondSubtitle?: string;
  sciFiMovies: Movie[];
  adrenalineMovies: Movie[];
  comingSoonMovies: Movie[];
  isLoading: boolean;
  isLoadingIndian: boolean;
  watchlistMap: Record<string, Movie>;
  libraryMap: Record<string, Movie>;
  onOpenDetail: (movie: Movie) => void;
  onToggleWatchlist: (movie: Movie) => void;
  onToggleFavorite: (movie: Movie) => void;
  onSelectCategory?: (id: string) => void;
}

export function DiscoverEditorialEngine({
  contentType = "everything",
  onChangeContentType,
  tvSupported = false,
  tvUnavailableMessage = null,
  personalizedAnchor,
  personalizedRecs,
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
}: DiscoverEditorialEngineProps) {
  // Real TMDB v3 TV Series state (empty when direct TMDB credentials are not configured)
  const [tvTrending, setTvTrending] = React.useState<Movie[]>([]);
  const [tvTopRated, setTvTopRated] = React.useState<Movie[]>([]);
  const [tvOnTheAir, setTvOnTheAir] = React.useState<Movie[]>([]);
  const [tvPopular, setTvPopular] = React.useState<Movie[]>([]);
  const [tvLoading, setTvLoading] = React.useState(false);

  React.useEffect(() => {
    if (!tvSupported || contentType === "movie") return;
    if (tvTrending.length > 0 && tvTopRated.length > 0) return;
    let cancelled = false;
    setTvLoading(true);
    Promise.all([
      fetchTvQuery("tv_trending"),
      fetchTvQuery("tv_top_rated"),
      fetchTvQuery("tv_on_the_air"),
      fetchTvQuery("tv_popular"),
    ])
      .then(([tr, top, air, pop]) => {
        if (cancelled) return;
        setTvTrending(tr);
        setTvTopRated(top);
        setTvOnTheAir(air);
        setTvPopular(pop);
      })
      .finally(() => {
        if (!cancelled) setTvLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [tvSupported, contentType, tvTrending.length, tvTopRated.length]);
  // Cleaned base feeds (content-safety filtered & deduped)
  const safeTrending = React.useMemo(() => dedupeSafe(trendingMovies, 18), [trendingMovies]);
  const safeAcclaimed = React.useMemo(() => dedupeSafe(acclaimedMovies, 16), [acclaimedMovies]);
  const safeGems = React.useMemo(() => dedupeSafe(hiddenGemsMovies, 16), [hiddenGemsMovies]);
  const safeIndian = React.useMemo(() => dedupeSafe(indianMovies, 16), [indianMovies]);
  const safeBeyond = React.useMemo(() => dedupeSafe(beyondMovies, 16), [beyondMovies]);
  const safeSciFi = React.useMemo(() => dedupeSafe(sciFiMovies, 16), [sciFiMovies]);
  const safeAdrenaline = React.useMemo(() => dedupeSafe(adrenalineMovies, 16), [adrenalineMovies]);
  const safeComingSoon = React.useMemo(() => dedupeSafe(comingSoonMovies, 14), [comingSoonMovies]);
  const safePersonalized = React.useMemo(() => dedupeSafe(personalizedRecs, 12), [personalizedRecs]);

  // Combined Global + Indian pool for ambient columns & instant fallback
  const safeTvTrending = React.useMemo(() => dedupeSafe(tvTrending, 18), [tvTrending]);
  const safeTvTopRated = React.useMemo(() => dedupeSafe(tvTopRated, 18), [tvTopRated]);
  const safeTvOnTheAir = React.useMemo(() => dedupeSafe(tvOnTheAir, 18), [tvOnTheAir]);
  const safeTvPopular = React.useMemo(() => dedupeSafe(tvPopular, 18), [tvPopular]);
  const isTvMode = contentType === "tv";
  const showTvBlocked = isTvMode && !tvSupported;
  const tvPool = React.useMemo(
    () => dedupeSafe([...safeTvTrending, ...safeTvTopRated, ...safeTvPopular, ...safeTvOnTheAir], 36),
    [safeTvTrending, safeTvTopRated, safeTvPopular, safeTvOnTheAir]
  );
  const movieBlendedPool = React.useMemo(
    () => blendGlobalAndIndian([...safeTrending, ...safeAcclaimed, ...safeSciFi], safeIndian, 36),
    [safeTrending, safeAcclaimed, safeSciFi, safeIndian]
  );
  const blendedPool = React.useMemo(() => {
    if (isTvMode) return tvSupported ? tvPool : [];
    if (contentType === "everything" && tvSupported && tvPool.length > 0) {
      return mixMovieAndTv(movieBlendedPool, tvPool, 36);
    }
    return movieBlendedPool;
  }, [isTvMode, contentType, tvSupported, tvPool, movieBlendedPool]);

  const activeGenreOptions = isTvMode ? TV_GENRE_OPTIONS : GENRE_OPTIONS;

  // Cache live TMDB queries by key so switching tabs feels instant
  const cacheRef = React.useRef<Map<string, Movie[]>>(new Map());
  const [mode, setMode] = React.useState<"mood" | "surprise" | "genre" | "cinema" | "quick">("mood");
  const [selectedMood, setSelectedMood] = React.useState(MOODS[0]);
  const [selectedGenre, setSelectedGenre] = React.useState(GENRE_OPTIONS[1]); // Thriller
  const [selectedCinema, setSelectedCinema] = React.useState(CINEMA_REGIONS[0]); // All Global!
  const [quickPrompt, setQuickPrompt] = React.useState<"unexpected" | "under_2h" | "hidden_gem">("under_2h");
  const [canvasResults, setCanvasResults] = React.useState<Movie[]>([]);
  const [canvasLoading, setCanvasLoading] = React.useState(false);

  // Surprise Me state (Global + Indian languages!)
  const [surpriseGenre, setSurpriseGenre] = React.useState("");
  const [surpriseLang, setSurpriseLang] = React.useState("");
  const [surpriseMinRating, setSurpriseMinRating] = React.useState(7.5);
  const [surpriseFilm, setSurpriseFilm] = React.useState<Movie | null>(null);
  const [surpriseLoading, setSurpriseLoading] = React.useState(false);

  // Best Movies section tabs (includes real International Masterpieces fetch!)
  const [bestTab, setBestTab] = React.useState(BEST_TABS[0].id);
  const [intlMasterpieces, setIntlMasterpieces] = React.useState<Movie[]>([]);

  // Fresh & Upcoming tabs
  const [freshTab, setFreshTab] = React.useState(FRESH_TABS[0].id);
  const [newReleases, setNewReleases] = React.useState<Movie[]>([]);

  // More to Explore tabs
  const [exploreCol, setExploreCol] = React.useState(EXPLORE_COLLECTIONS[0]);
  const [under120Films, setUnder120Films] = React.useState<Movie[]>([]);

  // Reset genre selection cleanly when switching between Movie and TV genres
  const activeGenre = React.useMemo(() => {
    const found = activeGenreOptions.find((g) => g.id === selectedGenre.id);
    return found || activeGenreOptions[0];
  }, [activeGenreOptions, selectedGenre.id]);

  // Reset surprise selection if contentType switches to TV while holding a Movie (or vice versa)
  React.useEffect(() => {
    if (isTvMode && surpriseFilm && !isTvSeries(surpriseFilm)) {
      setSurpriseFilm(null);
      setSurpriseGenre("");
    } else if (contentType === "movie" && surpriseFilm && isTvSeries(surpriseFilm)) {
      setSurpriseFilm(null);
      setSurpriseGenre("");
    }
  }, [isTvMode, contentType, surpriseFilm]);

  // Initialize Surprise preview with a real title matching the active content type
  React.useEffect(() => {
    if (!surpriseFilm && blendedPool.length > 0) {
      const highRated = blendedPool.find((m) => (Number(m.vote_average) || 0) >= 7.5);
      setSurpriseFilm(highRated || (isTvMode ? safeTvTopRated[0] : safeAcclaimed[0]) || blendedPool[0]);
    }
  }, [blendedPool, safeAcclaimed, safeTvTopRated, isTvMode, surpriseFilm]);

  // Fetch live Global + Indian films or TV Series whenever Discovery Canvas mode/selection changes
  React.useEffect(() => {
    if (mode === "surprise") return;
    if (showTvBlocked) {
      setCanvasResults([]);
      setCanvasLoading(false);
      return;
    }
    let cancelled = false;

    const loadCanvas = async () => {
      if (isTvMode) {
        if (!tvSupported) return;
        let tvKey = "";
        let tvParams: Record<string, any> | null = null;
        if (mode === "mood") {
          tvKey = `tv:mood:${selectedMood.id}`;
          const mappedGenres =
            selectedMood.id === "Mind-Bending" ? "10765|9648" : selectedMood.id === "Thrilling" ? "10759|80|9648" : selectedMood.genres;
          tvParams = { with_genres: mappedGenres, without_genres: "10767|10763", sort_by: "popularity.desc", min_votes: 120 };
        } else if (mode === "genre") {
          tvKey = `tv:genre:${activeGenre.id}`;
          tvParams = { with_genres: activeGenre.id, sort_by: "popularity.desc", min_votes: 100 };
        } else if (mode === "cinema") {
          if (selectedCinema.id === "all_global") {
            setCanvasResults(tvPool.slice(0, 6));
            return;
          }
          tvKey = `tv:cinema:${selectedCinema.id}`;
          tvParams = {
            language: selectedCinema.lang,
            sort_by: "popularity.desc",
            min_votes: selectedCinema.id === "en" ? 200 : 15,
          };
        } else if (mode === "quick") {
          if (quickPrompt === "hidden_gem") {
            tvKey = "tv:quick:hidden_gem";
            tvParams = { sort_by: "vote_average.desc", min_votes: 80, max_votes: 900 };
          } else if (quickPrompt === "under_2h") {
            tvKey = "tv:quick:top_rated";
            tvParams = { sort_by: "vote_average.desc", min_votes: 500 };
          } else {
            tvKey = "tv:quick:unexpected";
            tvParams = { with_genres: "10765|9648", sort_by: "vote_average.desc", min_votes: 100 };
          }
        }
        if (!tvParams) return;
        if (cacheRef.current.has(tvKey)) {
          setCanvasResults(cacheRef.current.get(tvKey)!);
          return;
        }
        setCanvasLoading(true);
        const tvRes = await fetchTvQuery("tv_discover", tvParams);
        if (cancelled) return;
        const list = tvRes.slice(0, 6);
        if (list.length > 0) {
          cacheRef.current.set(tvKey, list);
          setCanvasResults(list);
        } else {
          setCanvasResults(tvPool.slice(0, 6));
        }
        setCanvasLoading(false);
        return;
      }

      let key = "";
      let params: Record<string, any> | null = null;

      if (mode === "mood") {
        key = `mood:${selectedMood.id}`;
        params = { with_genres: selectedMood.genres, sort_by: "popularity.desc", min_votes: 250 };
      } else if (mode === "genre") {
        key = `genre:${activeGenre.id}`;
        params = { with_genres: activeGenre.id, sort_by: "popularity.desc", min_votes: 250 };
      } else if (mode === "cinema") {
        if (selectedCinema.id === "all_global") {
          setCanvasResults(blendedPool.slice(0, 6));
          return;
        }
        key = `cinema:${selectedCinema.id}`;
        params = {
          language: selectedCinema.lang,
          sort_by: "popularity.desc",
          min_votes: selectedCinema.id === "en" ? 500 : 25,
        };
      } else if (mode === "quick") {
        if (quickPrompt === "hidden_gem") {
          setCanvasResults(safeGems.slice(0, 6));
          return;
        }
        if (quickPrompt === "under_2h") {
          key = "quick:under_2h";
          params = { max_runtime: 120, sort_by: "vote_average.desc", min_votes: 1200 };
        } else {
          key = "quick:unexpected";
          params = { with_genres: "9648|878|14", sort_by: "vote_average.desc", min_votes: 150, max_votes: 2500 };
        }
      }

      if (!params) return;
      if (cacheRef.current.has(key)) {
        setCanvasResults(cacheRef.current.get(key)!);
        return;
      }

      setCanvasLoading(true);
      const res = await fetchDiscoverQuery(params);
      if (cancelled) return;
      const finalList =
        mode === "mood" || mode === "genre"
          ? blendGlobalAndIndian(res, safeIndian.filter((m) => {
              if (mode === "genre") return ((m as any).genre_ids || []).includes(Number(activeGenre.id));
              return true;
            }), 6)
          : res.slice(0, 6);
      if (finalList.length > 0) {
        cacheRef.current.set(key, finalList);
        setCanvasResults(finalList);
      } else {
        setCanvasResults(blendedPool.slice(0, 6));
      }
      setCanvasLoading(false);
    };

    loadCanvas();
    return () => {
      cancelled = true;
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [contentType, tvSupported, mode, selectedMood.id, activeGenre.id, selectedCinema.id, quickPrompt]);

  // Lazy fetch International Masterpieces when tab is selected (Movies)
  React.useEffect(() => {
    if (isTvMode || bestTab !== "intl_masterpiece" || intlMasterpieces.length > 0) return;
    let cancelled = false;
    fetchDiscoverQuery({
      language: "ko|ja|fr|es|de|it|hi|ta|ml|bn",
      sort_by: "vote_average.desc",
      min_votes: 600,
    }).then((res) => {
      if (!cancelled && res.length > 0) setIntlMasterpieces(res);
    });
    return () => {
      cancelled = true;
    };
  }, [isTvMode, bestTab, intlMasterpieces.length]);

  // Lazy fetch New Releases (global + Indian Movies)
  React.useEffect(() => {
    if (isTvMode || freshTab !== "new_release" || newReleases.length > 0) return;
    let cancelled = false;
    const today = new Date().toISOString().slice(0, 10);
    fetchDiscoverQuery({
      sort_by: "primary_release_date.desc",
      min_votes: 40,
    }).then((res) => {
      if (!cancelled) {
        const released = res.filter((m) => !m.release_date || m.release_date <= today);
        setNewReleases(released.length >= 4 ? released.slice(0, 12) : res.slice(0, 12));
      }
    });
    return () => {
      cancelled = true;
    };
  }, [isTvMode, freshTab, newReleases.length]);

  // Lazy fetch Under 120 Minutes for More to Explore (Movies)
  React.useEffect(() => {
    if (isTvMode || exploreCol.id !== "under_120" || under120Films.length > 0) return;
    let cancelled = false;
    fetchDiscoverQuery({
      max_runtime: 120,
      sort_by: "vote_average.desc",
      min_votes: 1200,
    }).then((res) => {
      if (!cancelled && res.length > 0) setUnder120Films(res);
    });
    return () => {
      cancelled = true;
    };
  }, [isTvMode, exploreCol.id, under120Films.length]);

  // Spin real TMDB Surprise Me across Movies or TV Series
  const handleSpinSurprise = async () => {
    if (showTvBlocked) return;
    setSurpriseLoading(true);
    try {
      const params: Record<string, any> = {
        sort_by: "vote_average.desc",
        min_rating: surpriseMinRating,
        min_votes: surpriseLang && surpriseLang !== "en" ? 20 : isTvMode ? 120 : 250,
        page: Math.floor(Math.random() * 3) + 1,
      };
      if (surpriseGenre) params.with_genres = surpriseGenre;
      if (surpriseLang) params.language = surpriseLang;
      const pool = isTvMode
        ? await fetchTvQuery("tv_discover", params)
        : await fetchDiscoverQuery(params);
      const candidates = pool.length > 0 ? pool : blendedPool;
      if (candidates.length > 0) {
        const currentKey = surpriseFilm ? getCompositeKey(surpriseFilm) : "";
        const filtered = candidates.filter((m) => getCompositeKey(m) !== currentKey);
        const pickFrom = filtered.length > 0 ? filtered : candidates;
        setSurpriseFilm(pickFrom[Math.floor(Math.random() * pickFrom.length)]);
      }
    } finally {
      setSurpriseLoading(false);
    }
  };

  // Ambient columns (left/right real TMDB global + Indian mix; never leak movies when TV is blocked)
  const ambientLeft = React.useMemo(() => blendedPool.slice(0, 4), [blendedPool]);
  const ambientRight = React.useMemo(() => blendedPool.slice(4, 8), [blendedPool]);

  const previewStrip = showTvBlocked
    ? []
    : canvasResults.length > 0
      ? canvasResults.slice(0, 6)
      : blendedPool.slice(0, 6);

  // Best Movies / Best TV Series ranked list
  const rankedFilms = React.useMemo(() => {
    if (isTvMode) {
      if (!tvSupported) return [];
      const tvSource =
        bestTab === "top_rated"
          ? safeTvTopRated
          : bestTab === "acclaimed"
            ? [...safeTvTopRated].reverse()
            : bestTab === "hidden_gem"
              ? safeTvOnTheAir
              : safeTvPopular;
      return [...tvSource]
        .sort((a, b) => (Number(b.vote_average) || 0) - (Number(a.vote_average) || 0))
        .slice(0, 8);
    }
    let source: Movie[] = [];
    if (bestTab === "top_rated") {
      source = blendGlobalAndIndian(safeAcclaimed, safeIndian, 16);
    } else if (bestTab === "acclaimed") {
      source = blendGlobalAndIndian([...safeAcclaimed].reverse(), safeGems, 16);
    } else if (bestTab === "hidden_gem") {
      source = safeGems;
    } else {
      source = intlMasterpieces.length > 0 ? intlMasterpieces : safeIndian;
    }
    if (contentType === "everything" && tvSupported && safeTvTopRated.length > 0) {
      source = mixMovieAndTv(source, safeTvTopRated, 16);
    }
    return [...source]
      .sort((a, b) => (Number(b.vote_average) || 0) - (Number(a.vote_average) || 0))
      .slice(0, 8);
  }, [isTvMode, contentType, tvSupported, bestTab, safeTvTopRated, safeTvOnTheAir, safeTvPopular, safeAcclaimed, safeIndian, safeGems, intlMasterpieces]);

  // Fresh & Upcoming 16:9 widescreen row
  const freshItems = React.useMemo(() => {
    if (isTvMode) {
      if (!tvSupported) return [];
      if (freshTab === "trending") return safeTvTrending.slice(0, 10);
      if (freshTab === "new_release") return safeTvOnTheAir.slice(0, 10);
      return safeTvPopular.slice(0, 10);
    }
    let movieFresh: Movie[];
    if (freshTab === "trending") movieFresh = blendGlobalAndIndian(safeTrending, safeIndian, 10);
    else if (freshTab === "new_release") {
      movieFresh = newReleases.length > 0 ? newReleases.slice(0, 10) : safeTrending.slice(0, 8);
    } else {
      movieFresh = safeComingSoon.slice(0, 10);
    }
    if (contentType === "everything" && tvSupported && safeTvTrending.length > 0) {
      return mixMovieAndTv(movieFresh, freshTab === "new_release" ? safeTvOnTheAir : safeTvTrending, 10);
    }
    return movieFresh;
  }, [isTvMode, contentType, tvSupported, freshTab, safeTvTrending, safeTvOnTheAir, safeTvPopular, safeTrending, safeIndian, newReleases, safeComingSoon]);

  // More to Explore 6-poster row
  const exploreItems = React.useMemo(() => {
    if (isTvMode) {
      if (!tvSupported) return [];
      if (exploreCol.id === "scifi") {
        return safeTvPopular.filter((s) => ((s as any).genre_ids || []).includes(10765)).slice(0, 6).length > 0
          ? safeTvPopular.filter((s) => ((s as any).genre_ids || []).includes(10765)).slice(0, 6)
          : safeTvPopular.slice(0, 6);
      }
      if (exploreCol.id === "weekend") return safeTvTrending.slice(0, 6);
      if (exploreCol.id === "intl") return safeTvTopRated.slice(0, 6);
      return safeTvOnTheAir.slice(0, 6);
    }
    if (exploreCol.id === "global_mix") return blendGlobalAndIndian(safeBeyond, safeIndian, 6);
    if (exploreCol.id === "under_120") {
      return under120Films.length > 0 ? under120Films.slice(0, 6) : safeGems.slice(0, 6);
    }
    if (exploreCol.id === "scifi") return safeSciFi.slice(0, 6);
    if (exploreCol.id === "weekend") return blendGlobalAndIndian(safeAdrenaline, safeIndian, 6);
    if (exploreCol.id === "intl") {
      return (intlMasterpieces.length > 0 ? intlMasterpieces : safeIndian).slice(0, 6);
    }
    return safeIndian.slice(0, 6);
  }, [isTvMode, tvSupported, exploreCol.id, safeTvPopular, safeTvTrending, safeTvTopRated, safeTvOnTheAir, safeBeyond, safeIndian, under120Films, safeGems, safeSciFi, safeAdrenaline, intlMasterpieces]);

  const activeIndianTab = INDIAN_TABS.find((t) => t.code === indianLang) || INDIAN_TABS[0];
  const indianLead = safeIndian[0] || null;
  const indianGrid = safeIndian.slice(1, 5);

  const modes = [
    { id: "mood" as const, label: "Pick Your Mood", icon: Sparkles },
    { id: "surprise" as const, label: "Surprise Me", icon: Shuffle },
    { id: "genre" as const, label: "Explore by Genre", icon: Film },
    { id: "cinema" as const, label: isTvMode ? "Choose Your Origin" : "Choose Your Cinema", icon: Globe },
    { id: "quick" as const, label: "Quick Discovery", icon: Zap },
  ];

  return (
    <div className="space-y-14 sm:space-y-16 pb-14">
      {/* ================================================================= */}
      {/* PART 1 — "YOUR NEXT MOVIE STARTS HERE" INTERACTIVE DISCOVERY HUB  */}
      {/* ================================================================= */}
      <section aria-label="Interactive Discovery Canvas" className="relative overflow-hidden pt-4 pb-6 md:pt-8 md:pb-10">
        {/* Ambient staggered peripheral poster groups (real TMDB global + Indian posters) */}
        {ambientLeft.length >= 4 && ambientRight.length >= 4 && (
          <div
            data-testid="ambient-hero-posters"
            className="pointer-events-none hidden min-[1360px]:flex justify-between absolute inset-x-0 top-6 bottom-6 px-1 select-none"
          >
            <div
              data-testid="ambient-posters-left"
              className="grid grid-cols-2 gap-3.5 w-44 min-[1440px]:w-48 2xl:w-52 content-start"
            >
              {ambientLeft.map((m, idx) => {
                const yr = formatYear(m.release_date);
                return (
                  <button
                    key={getCompositeKey(m)}
                    type="button"
                    data-testid="ambient-poster-btn"
                    onClick={() => onOpenDetail(m)}
                    aria-label={`Open ${m.title}`}
                    title={yr && yr !== "--" ? `${m.title} (${yr})` : m.title}
                    className={cn(
                      "pointer-events-auto group relative rounded-xl overflow-hidden opacity-100 shadow-[0_18px_40px_-10px_rgba(0,0,0,0.65)] hover:shadow-[0_24px_48px_-10px_rgba(0,0,0,0.75)] transition-[transform,box-shadow] duration-300 ease-out hover:scale-[1.03] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer",
                      idx % 2 === 1 && "translate-y-8"
                    )}
                  >
                    <TmdbArtwork
                      movie={m}
                      aspect="poster"
                      imageSize="w500"
                      loading="eager"
                      showOverlay={false}
                      hoverScale={false}
                      imgClassName="opacity-100 brightness-[1.15] contrast-[1.08] saturate-[1.05] duration-300 group-hover:brightness-[1.20]"
                    />
                  </button>
                );
              })}
            </div>
            <div
              data-testid="ambient-posters-right"
              className="grid grid-cols-2 gap-3.5 w-44 min-[1440px]:w-48 2xl:w-52 content-start"
            >
              {ambientRight.map((m, idx) => {
                const yr = formatYear(m.release_date);
                return (
                  <button
                    key={getCompositeKey(m)}
                    type="button"
                    data-testid="ambient-poster-btn"
                    onClick={() => onOpenDetail(m)}
                    aria-label={`Open ${m.title}`}
                    title={yr && yr !== "--" ? `${m.title} (${yr})` : m.title}
                    className={cn(
                      "pointer-events-auto group relative rounded-xl overflow-hidden opacity-100 shadow-[0_18px_40px_-10px_rgba(0,0,0,0.65)] hover:shadow-[0_24px_48px_-10px_rgba(0,0,0,0.75)] transition-[transform,box-shadow] duration-300 ease-out hover:scale-[1.03] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer",
                      idx % 2 === 0 && "translate-y-8"
                    )}
                  >
                    <TmdbArtwork
                      movie={m}
                      aspect="poster"
                      imageSize="w500"
                      loading="eager"
                      showOverlay={false}
                      hoverScale={false}
                      imgClassName="opacity-100 brightness-[1.15] contrast-[1.08] saturate-[1.05] duration-300 group-hover:brightness-[1.20]"
                    />
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="relative z-10 mx-auto max-w-5xl min-[1360px]:max-w-[920px] min-[1440px]:max-w-[928px] 2xl:max-w-5xl">
          <div className="text-center max-w-2xl mx-auto px-2">
            <p className="text-[11px] font-medium uppercase tracking-[0.26em] text-muted-foreground">
              Cineaste Discovery Engine
            </p>
            <h2 className="mt-2.5 font-heading text-3xl sm:text-4xl md:text-5xl font-semibold tracking-tight text-foreground leading-[1.08]">
              {isTvMode ? "YOUR NEXT SERIES STARTS HERE" : "YOUR NEXT MOVIE STARTS HERE"}
            </h2>
            <p className="mt-3 text-sm sm:text-base text-muted-foreground leading-relaxed">
              {isTvMode
                ? "Explore global and acclaimed television — browse genres, airing schedules, and full season guides."
                : "Explore Hollywood, world, and Indian cinema — follow a mood, cross borders, or let serendipity choose tonight's watch."}
            </p>

            {/* Everything / Movies / TV Series Content Selector */}
            {onChangeContentType && (
              <div
                role="tablist"
                aria-label="Content type"
                className="mt-5 inline-flex items-center gap-1 rounded-full bg-card/90 p-1 backdrop-blur-sm"
              >
                {[
                  { id: "everything" as const, label: "Everything" },
                  { id: "movie" as const, label: "Movies" },
                  { id: "tv" as const, label: "TV Series" },
                ].map((tab) => {
                  const active = contentType === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      data-testid={`content-type-${tab.id}`}
                      onClick={() => onChangeContentType(tab.id)}
                      className={cn(
                        "rounded-full px-4 py-1.5 text-xs font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                        active
                          ? "bg-primary text-primary-foreground"
                          : "text-muted-foreground hover:text-foreground"
                      )}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Honest Direct TMDB Credentials Notice when TV Series selected without server credentials */}
          {showTvBlocked ? (
            <div
              data-testid="tv-credentials-notice"
              className="mt-7 rounded-2xl bg-card/95 p-7 sm:p-10 text-center max-w-2xl mx-auto space-y-3"
            >
              <p className="text-[11px] font-medium uppercase tracking-[0.22em] text-muted-foreground">
                Live TV Series Data Unavailable
              </p>
              <h3 className="font-heading text-xl sm:text-2xl font-semibold text-foreground">
                Direct TMDB Credentials Required
              </h3>
              <p className="text-sm text-muted-foreground leading-relaxed">
                {tvUnavailableMessage ||
                  "Live TV Series discovery, search, seasons, and episode guides require TMDB_API_KEY or TMDB_READ_ACCESS_TOKEN configured on the server. Cineaste will never display Movie records disguised as TV shows."}
              </p>
              <p className="text-xs text-muted-foreground/85 leading-relaxed">
                Add <code className="font-mono text-foreground">TMDB_API_KEY</code> or{" "}
                <code className="font-mono text-foreground">TMDB_READ_ACCESS_TOKEN</code> to your server environment (Render / <code className="font-mono text-foreground">.env.local</code>) and restart to activate live TV Series immediately.
              </p>
              <div className="pt-2 flex flex-wrap justify-center gap-2.5">
                {onChangeContentType && (
                  <button
                    type="button"
                    onClick={() => onChangeContentType("movie")}
                    className="rounded-full bg-primary px-5 py-2 text-xs font-semibold text-primary-foreground hover:opacity-90 transition-opacity cursor-pointer"
                  >
                    Browse Movies
                  </button>
                )}
              </div>
            </div>
          ) : (
            <>
              {/* 5-Mode Switcher */}
              <div className="mt-7 flex items-center justify-start lg:justify-center gap-2 overflow-x-auto pb-1 no-scrollbar">
                {modes.map((m) => {
                  const Icon = m.icon;
                  const active = mode === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setMode(m.id)}
                      className={cn(
                        "flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-xs sm:text-sm font-medium transition-colors duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                        active
                          ? "bg-foreground/[0.14] text-foreground font-semibold"
                          : "bg-card text-muted-foreground hover:bg-elevated hover:text-foreground"
                      )}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      <span>{m.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Interactive Borderless Tonal Surface */}
              <div className="mt-5 rounded-2xl bg-card/95 p-5 sm:p-7 backdrop-blur-sm">
                {/* 1. PICK YOUR MOOD */}
                {mode === "mood" && (
                  <div>
                    <div className="flex flex-wrap gap-2">
                      {MOODS.map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          aria-pressed={selectedMood.id === m.id}
                          onClick={() => setSelectedMood(m)}
                          className={cn(
                            "rounded-full px-3.5 py-2 text-xs sm:text-sm font-medium transition-colors cursor-pointer",
                            selectedMood.id === m.id
                              ? "bg-foreground/[0.16] text-foreground font-semibold"
                              : "bg-elevated text-muted-foreground hover:bg-accent hover:text-foreground"
                          )}
                        >
                          {m.id}
                        </button>
                      ))}
                    </div>
                    <p className="mt-3.5 text-xs sm:text-sm text-muted-foreground">{selectedMood.note}</p>
                  </div>
                )}

                {/* 2. SURPRISE ME — GLOBAL + INDIAN */}
                {mode === "surprise" && (
                  <div>
                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
                      <div>
                        <label className="block text-[11px] uppercase tracking-wider text-muted-foreground mb-1.5">
                          Genre
                        </label>
                        <select
                          value={surpriseGenre}
                          onChange={(e) => setSurpriseGenre(e.target.value)}
                          className="w-full rounded-xl bg-elevated pl-3 pr-8 py-2.5 text-sm text-foreground outline-none cursor-pointer"
                        >
                          <option value="">Any Genre</option>
                          {activeGenreOptions.map((g) => (
                            <option key={g.id} value={g.id}>
                              {g.label}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] uppercase tracking-wider text-muted-foreground mb-1.5">
                          {isTvMode ? "Origin / Language" : "Cinema / Language"}
                        </label>
                        <select
                          value={surpriseLang}
                          onChange={(e) => setSurpriseLang(e.target.value)}
                          className="w-full rounded-xl bg-elevated pl-3 pr-8 py-2.5 text-sm text-foreground outline-none cursor-pointer"
                        >
                          <option value="">Global &amp; Indian (Any)</option>
                          {CINEMA_REGIONS.filter((c) => c.lang).map((c) => (
                            <option key={c.id} value={c.lang}>
                              {c.label}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] uppercase tracking-wider text-muted-foreground mb-1.5">
                          Min Rating
                        </label>
                        <select
                          value={surpriseMinRating}
                          onChange={(e) => setSurpriseMinRating(Number(e.target.value))}
                          className="w-full rounded-xl bg-elevated pl-3 pr-8 py-2.5 text-sm text-foreground outline-none cursor-pointer"
                        >
                          <option value={6.0}>6.0+ TMDB</option>
                          <option value={7.0}>7.0+ TMDB</option>
                          <option value={7.5}>7.5+ TMDB</option>
                          <option value={8.0}>8.0+ TMDB</option>
                        </select>
                      </div>
                      <button
                        type="button"
                        onClick={handleSpinSurprise}
                        disabled={surpriseLoading}
                        className="flex items-center justify-center gap-2 rounded-full bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground hover:opacity-90 transition-opacity cursor-pointer disabled:opacity-60"
                      >
                        <Shuffle className="h-4 w-4" />
                        <span>{surpriseLoading ? "Picking..." : "Surprise Me"}</span>
                      </button>
                    </div>

                    {surpriseFilm && (
                      <div className="mt-6 flex flex-col sm:flex-row gap-5 rounded-2xl bg-elevated/70 p-4 sm:p-5">
                        <div className="w-28 sm:w-32 shrink-0 rounded-xl overflow-hidden">
                          <TmdbArtwork movie={surpriseFilm} aspect="poster" loading="eager" />
                        </div>
                        <div className="flex flex-col justify-between min-w-0">
                          <div>
                            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground tabular-nums">
                              <span>{formatYear(surpriseFilm.release_date) || (isTvSeries(surpriseFilm) ? "Series" : "Film")}</span>
                              {isTvSeries(surpriseFilm) && (
                                <>
                                  <span>·</span>
                                  <span className="font-semibold text-foreground/85">TV</span>
                                </>
                              )}
                              <span>·</span>
                              <span>{getLangLabel(surpriseFilm)}</span>
                              {typeof surpriseFilm.vote_average === "number" && surpriseFilm.vote_average > 0 && (
                                <>
                                  <span>·</span>
                                  <span className="text-foreground font-medium">
                                    TMDB {surpriseFilm.vote_average.toFixed(1)}
                                  </span>
                                </>
                              )}
                            </div>
                            <h3 className="mt-1.5 font-heading text-xl font-semibold text-foreground">
                              {surpriseFilm.title}
                            </h3>
                            {surpriseFilm.overview && (
                              <p className="mt-2 text-sm text-muted-foreground leading-relaxed line-clamp-3">
                                {surpriseFilm.overview}
                              </p>
                            )}
                          </div>
                          <div className="mt-4 flex flex-wrap items-center gap-2.5">
                            <button
                              type="button"
                              onClick={() => onOpenDetail(surpriseFilm)}
                              className="inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground hover:opacity-90 transition-opacity cursor-pointer"
                            >
                              <span>{isTvSeries(surpriseFilm) ? "Open Series" : "Open Film"}</span>
                              <ArrowUpRight className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onToggleWatchlist(surpriseFilm)}
                              className="inline-flex items-center gap-1.5 rounded-full bg-card px-4 py-2 text-xs font-medium text-foreground hover:bg-accent transition-colors cursor-pointer"
                            >
                              <Bookmark
                                className="h-3.5 w-3.5"
                                fill={watchlistMap[getCompositeKey(surpriseFilm)] ? "currentColor" : "none"}
                              />
                              <span>
                                {watchlistMap[getCompositeKey(surpriseFilm)] ? "In Watchlist" : "Watchlist"}
                              </span>
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* 3. EXPLORE BY GENRE */}
                {mode === "genre" && (
                  <div className="flex flex-wrap gap-2">
                    {activeGenreOptions.map((g) => (
                      <button
                        key={g.id}
                        type="button"
                        aria-pressed={activeGenre.id === g.id}
                        onClick={() => setSelectedGenre(g)}
                        className={cn(
                          "rounded-full px-3.5 py-2 text-xs sm:text-sm font-medium transition-colors cursor-pointer",
                          activeGenre.id === g.id
                            ? "bg-foreground/[0.16] text-foreground font-semibold"
                            : "bg-elevated text-muted-foreground hover:bg-accent hover:text-foreground"
                        )}
                      >
                        {g.label}
                      </button>
                    ))}
                  </div>
                )}

                {/* 4. CHOOSE YOUR CINEMA — GLOBAL + INDIAN */}
                {mode === "cinema" && (
                  <div className="flex flex-wrap gap-2">
                    {CINEMA_REGIONS.map((region) => (
                      <button
                        key={region.id}
                        type="button"
                        aria-pressed={selectedCinema.id === region.id}
                        onClick={() => setSelectedCinema(region)}
                        className={cn(
                          "rounded-full px-3.5 py-2 text-xs sm:text-sm font-medium transition-colors cursor-pointer",
                          selectedCinema.id === region.id
                            ? "bg-foreground/[0.16] text-foreground font-semibold"
                            : "bg-elevated text-muted-foreground hover:bg-accent hover:text-foreground"
                        )}
                      >
                        {region.label}
                      </button>
                    ))}
                  </div>
                )}

                {/* 5. QUICK DISCOVERY */}
                {mode === "quick" && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {[
                      {
                        id: "unexpected" as const,
                        title: "Give me something unexpected",
                        sub: isTvMode ? "Genre-bending mystery & sci-fi series" : "Genre-bending global & indie cinema",
                      },
                      {
                        id: "under_2h" as const,
                        title: isTvMode ? "Highest-rated acclaimed TV" : "A masterpiece under 2 hours",
                        sub: isTvMode ? "Consensus prestige television" : "Tightly paced classics under 120 minutes",
                      },
                      {
                        id: "hidden_gem" as const,
                        title: "A hidden gem",
                        sub: "Acclaimed, under-the-radar discoveries",
                      },
                    ].map((item) => {
                      const active = quickPrompt === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => setQuickPrompt(item.id)}
                          className={cn(
                            "rounded-xl p-4 text-left transition-colors cursor-pointer",
                            active
                              ? "bg-foreground/[0.14] text-foreground"
                              : "bg-elevated text-foreground/85 hover:bg-accent hover:text-foreground"
                          )}
                        >
                          <div className="text-sm font-semibold">{item.title}</div>
                          <div
                            className={cn(
                              "mt-1 text-xs",
                              active ? "text-foreground/75" : "text-muted-foreground"
                            )}
                          >
                            {item.sub}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Live 6-Poster Preview Strip */}
                {mode !== "surprise" && (
                  <div
                    className={cn(
                      "mt-6 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 transition-opacity duration-200",
                      (canvasLoading || (isTvMode && tvLoading)) && previewStrip.length > 0 && "opacity-60"
                    )}
                  >
                    {previewStrip.length === 0
                      ? Array.from({ length: 6 }).map((_, i) => (
                          <div key={i} className="space-y-2">
                            <div className="aspect-[2/3] rounded-xl bg-elevated animate-pulse" />
                            <div className="h-3 w-3/4 rounded bg-elevated animate-pulse" />
                          </div>
                        ))
                      : previewStrip.map((movie, idx) => {
                          const ck = getCompositeKey(movie);
                          return (
                            <EditorialPosterCard
                              key={ck}
                              movie={movie}
                              inWatchlist={Boolean(watchlistMap[ck])}
                              inFavorite={Boolean(libraryMap[ck]?.is_favorite)}
                              onSelect={onOpenDetail}
                              onToggleWatchlist={onToggleWatchlist}
                              onToggleFavorite={onToggleFavorite}
                              loading={idx < 6 ? "eager" : "lazy"}
                            />
                          );
                        })}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </section>

      {/* ================================================================= */}
      {/* DYNAMIC PERSONALIZED ROW — Unlocks from real saved films          */}
      {/* ================================================================= */}
      {!isTvMode && personalizedAnchor && safePersonalized.length > 0 && (
        <section aria-label="Recommended For You" className="space-y-6">
          <div>
            <p className="text-[11px] uppercase tracking-[0.22em] text-muted-foreground">
              Unlocked From Your Library
            </p>
            <h2 className="mt-1 font-heading text-2xl sm:text-3xl font-semibold tracking-tight text-foreground">
              Because You Saved {personalizedAnchor.title}
            </h2>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-4">
            {safePersonalized.slice(0, 6).map((movie) => {
              const ck = getCompositeKey(movie);
              return (
                <EditorialPosterCard
                  key={ck}
                  movie={movie}
                  inWatchlist={Boolean(watchlistMap[ck])}
                  inFavorite={Boolean(libraryMap[ck]?.is_favorite)}
                  onSelect={onOpenDetail}
                  onToggleWatchlist={onToggleWatchlist}
                  onToggleFavorite={onToggleFavorite}
                />
              );
            })}
          </div>
        </section>
      )}

      {/* ================================================================= */}
      {/* 1. INDIAN CINEMA — Asymmetric Editorial Showcase (Movies only)    */}
      {/* ================================================================= */}
      {!isTvMode && (
        <section aria-label="Indian Cinema" className="space-y-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <p className="text-[11px] uppercase tracking-[0.22em] text-muted-foreground">
                Featured Regional Showcase
              </p>
              <h2 className="mt-1 font-heading text-2xl sm:text-3xl font-semibold tracking-tight text-foreground">
                Indian Cinema
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">{activeIndianTab.note}</p>
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
              {INDIAN_TABS.map((tab) => {
                const active = indianLang === tab.code;
                return (
                  <button
                    key={tab.code}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onSelectIndianLang(tab.code)}
                    className={cn(
                      "shrink-0 rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                      active
                        ? "bg-primary text-primary-foreground"
                        : "bg-card text-muted-foreground hover:text-foreground hover:bg-elevated"
                    )}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          {isLoadingIndian && safeIndian.length === 0 ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-7 aspect-video rounded-2xl bg-card animate-pulse" />
              <div className="lg:col-span-5 grid grid-cols-2 gap-4">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="aspect-[2/3] rounded-xl bg-card animate-pulse" />
                ))}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {indianLead && (
                <article
                  data-testid="movie-card"
                  data-movie-id={indianLead.tmdb_id || indianLead.id}
                  onClick={(e) => {
                    if ((e.target as HTMLElement)?.closest("button, a")) return;
                    onOpenDetail(indianLead);
                  }}
                  className="group lg:col-span-7 flex flex-col rounded-2xl bg-card overflow-hidden cursor-pointer"
                >
                  <div className="relative">
                    <TmdbArtwork movie={indianLead} aspect="still" />
                    <div className="absolute top-3 right-3 z-20 flex items-center gap-0.5">
                      <button
                        type="button"
                        data-testid="card-watchlist-btn"
                        aria-pressed={Boolean(watchlistMap[getCompositeKey(indianLead)])}
                        aria-label={watchlistMap[getCompositeKey(indianLead)] ? "Remove from Watchlist" : "Add to Watchlist"}
                        title={watchlistMap[getCompositeKey(indianLead)] ? "In Watchlist" : "Add to Watchlist"}
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleWatchlist(indianLead);
                        }}
                        className={cn(
                          "w-9 h-9 bg-transparent border-0 shadow-none outline-none grid place-items-center transition-transform duration-150 hover:scale-110 active:scale-95 cursor-pointer drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)] focus-visible:ring-2 focus-visible:ring-white/80 rounded-full",
                          watchlistMap[getCompositeKey(indianLead)]
                            ? "text-[#22C55E]"
                            : "text-white/90 hover:text-white"
                        )}
                      >
                        {watchlistMap[getCompositeKey(indianLead)] ? (
                          <BookmarkCheck className="h-5 w-5 stroke-[2] fill-[#22C55E]/25" />
                        ) : (
                          <Bookmark className="h-5 w-5 stroke-[1.8]" />
                        )}
                      </button>
                      <button
                        type="button"
                        data-testid="card-favorite-btn"
                        aria-pressed={Boolean(libraryMap[getCompositeKey(indianLead)]?.is_favorite)}
                        aria-label={libraryMap[getCompositeKey(indianLead)]?.is_favorite ? "Unfavorite" : "Favorite"}
                        title={libraryMap[getCompositeKey(indianLead)]?.is_favorite ? "Favorited" : "Add to Favorites"}
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleFavorite(indianLead);
                        }}
                        className={cn(
                          "w-9 h-9 bg-transparent border-0 shadow-none outline-none grid place-items-center transition-transform duration-150 hover:scale-110 active:scale-95 cursor-pointer drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)] focus-visible:ring-2 focus-visible:ring-white/80 rounded-full",
                          libraryMap[getCompositeKey(indianLead)]?.is_favorite
                            ? "text-rose-500"
                            : "text-white/90 hover:text-rose-400"
                        )}
                      >
                        <Heart
                          className={cn(
                            "h-5 w-5 stroke-[1.8]",
                            libraryMap[getCompositeKey(indianLead)]?.is_favorite && "fill-rose-500"
                          )}
                        />
                      </button>
                    </div>
                  </div>
                  <div className="p-6 sm:p-7">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground tabular-nums">
                      <span className="uppercase tracking-wider">{getLangLabel(indianLead)}</span>
                      <span>·</span>
                      <span>{formatYear(indianLead.release_date) || "India"}</span>
                      {typeof indianLead.vote_average === "number" && indianLead.vote_average > 0 && (
                        <>
                          <span>·</span>
                          <span className="text-foreground font-medium">
                            TMDB {indianLead.vote_average.toFixed(1)}
                          </span>
                        </>
                      )}
                    </div>
                    <h3 className="mt-2 font-heading text-2xl font-semibold text-foreground group-hover:opacity-85 transition-opacity">
                      {indianLead.title}
                    </h3>
                    {indianLead.overview && (
                      <p className="mt-2 text-sm text-muted-foreground leading-relaxed line-clamp-3">
                        {indianLead.overview}
                      </p>
                    )}
                    <div className="mt-5 inline-flex items-center gap-1.5 text-xs font-medium text-foreground">
                      <span>Explore Film</span>
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </div>
                  </div>
                </article>
              )}

              <div className="lg:col-span-5 grid grid-cols-2 gap-4">
                {indianGrid.map((movie) => {
                  const ck = getCompositeKey(movie);
                  return (
                    <EditorialPosterCard
                      key={ck}
                      movie={movie}
                      inWatchlist={Boolean(watchlistMap[ck])}
                      inFavorite={Boolean(libraryMap[ck]?.is_favorite)}
                      onSelect={onOpenDetail}
                      onToggleWatchlist={onToggleWatchlist}
                      onToggleFavorite={onToggleFavorite}
                    />
                  );
                })}
              </div>
            </div>
          )}
        </section>
      )}

      {/* ================================================================= */}
      {/* 2. BEST MOVIES / BEST TV SERIES — Ranked List (01 to 08)          */}
      {/* ================================================================= */}
      {!showTvBlocked && rankedFilms.length > 0 && (
        <section aria-label={isTvMode ? "Best TV Series" : "Best Movies"} className="space-y-6">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div>
              <p className="text-[11px] uppercase tracking-[0.22em] text-muted-foreground">
                {isTvMode ? "Acclaimed Global Television · TMDB Scores" : "Curated Global & Indian Rankings · TMDB Scores"}
              </p>
              <h2 className="mt-1 font-heading text-2xl sm:text-3xl font-semibold tracking-tight text-foreground">
                {isTvMode ? "Best TV Series" : "Best Movies"}
              </h2>
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
              {BEST_TABS.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  aria-pressed={bestTab === tab.id}
                  onClick={() => setBestTab(tab.id)}
                  className={cn(
                    "shrink-0 rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                    bestTab === tab.id
                      ? "bg-primary text-primary-foreground"
                      : "bg-card text-muted-foreground hover:text-foreground hover:bg-elevated"
                  )}
                >
                  {isTvMode && tab.id === "hidden_gem"
                    ? "On The Air"
                    : isTvMode && tab.id === "intl_masterpiece"
                      ? "Popular TV"
                      : tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {rankedFilms.map((movie, idx) => {
              const ck = getCompositeKey(movie);
              const genres = getGenres(movie, 2);
              return (
                <button
                  key={ck}
                  type="button"
                  onClick={() => onOpenDetail(movie)}
                  className="group flex items-center gap-4 rounded-xl bg-card p-3 hover:bg-elevated transition-colors duration-200 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span className="w-8 shrink-0 text-center font-heading text-lg font-semibold tabular-nums text-muted-foreground/55 group-hover:text-foreground transition-colors">
                    {String(idx + 1).padStart(2, "0")}
                  </span>
                  <div className="w-12 shrink-0 rounded-md overflow-hidden">
                    <TmdbArtwork movie={movie} aspect="poster" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="text-sm font-medium text-foreground truncate">
                      {movie.title}
                    </h3>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground truncate">
                      <span>{formatYear(movie.release_date) || (isTvSeries(movie) ? "Series" : "Film")}</span>
                      {isTvSeries(movie) && (
                        <>
                          <span className="opacity-40">·</span>
                          <span className="font-semibold text-foreground/85">TV</span>
                        </>
                      )}
                      <span className="opacity-40">·</span>
                      <span>{getLangLabel(movie)}</span>
                      {genres.length > 0 && (
                        <>
                          <span className="opacity-40">·</span>
                          <span className="truncate">{genres.join(", ")}</span>
                        </>
                      )}
                    </div>
                  </div>
                  <div className="shrink-0 pr-2 text-right">
                    <div className="text-sm font-semibold text-foreground tabular-nums">
                      {typeof movie.vote_average === "number" && movie.vote_average > 0
                        ? movie.vote_average.toFixed(1)
                        : "—"}
                    </div>
                    <div className="text-[10px] uppercase tracking-wider text-muted-foreground">TMDB</div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* ================================================================= */}
      {/* 3. FRESH & UPCOMING — Horizontal 16:9 Widescreen Stills           */}
      {/* ================================================================= */}
      {!showTvBlocked && freshItems.length > 0 && (
        <section aria-label={isTvMode ? "On The Air & Trending TV" : "Fresh & Upcoming"} className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <p className="text-[11px] uppercase tracking-[0.22em] text-muted-foreground">
                {isTvMode ? "Now Airing & Trending Worldwide" : "Now & Next in Global Cinema"}
              </p>
              <h2 className="mt-1 font-heading text-2xl sm:text-3xl font-semibold tracking-tight text-foreground">
                {isTvMode ? "On The Air & Trending TV" : "Fresh & Upcoming"}
              </h2>
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
              {FRESH_TABS.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  aria-pressed={freshTab === tab.id}
                  onClick={() => setFreshTab(tab.id)}
                  className={cn(
                    "shrink-0 rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                    freshTab === tab.id
                      ? "bg-primary text-primary-foreground"
                      : "bg-card text-muted-foreground hover:text-foreground hover:bg-elevated"
                  )}
                >
                  {isTvMode && tab.id === "new_release"
                    ? "On The Air"
                    : isTvMode && tab.id === "coming_soon"
                      ? "Popular TV"
                      : tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex gap-5 overflow-x-auto pb-2 no-scrollbar snap-x">
            {freshItems.map((movie) => {
              const ck = getCompositeKey(movie);
              return (
                <article
                  key={ck}
                  onClick={() => onOpenDetail(movie)}
                  className="group w-[82vw] sm:w-[340px] md:w-[380px] shrink-0 snap-start cursor-pointer"
                >
                  <div className="relative overflow-hidden rounded-xl">
                    <TmdbArtwork movie={movie} aspect="still" />
                    <div className="absolute bottom-2.5 left-2.5 flex items-center gap-2">
                      <span className="rounded-md bg-black/80 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur-sm">
                        {formatDateLabel(movie.release_date)}
                      </span>
                      {isTvSeries(movie) && (
                        <span className="rounded-md bg-black/80 px-2 py-1 text-[11px] font-semibold text-white backdrop-blur-sm">
                          TV
                        </span>
                      )}
                      <span className="rounded-md bg-black/70 px-2 py-1 text-[11px] text-white/85 backdrop-blur-sm">
                        {getLangLabel(movie)}
                      </span>
                    </div>
                  </div>
                  <div className="mt-2.5 flex items-baseline justify-between gap-2">
                    <h3 className="text-sm font-medium text-foreground truncate">
                      {movie.title}
                    </h3>
                    {typeof movie.vote_average === "number" && movie.vote_average > 0 && (
                      <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                        TMDB {movie.vote_average.toFixed(1)}
                      </span>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* ================================================================= */}
      {/* 4. MORE TO EXPLORE — Curated Path Pills + 6-Poster Shelf          */}
      {/* ================================================================= */}
      {!showTvBlocked && exploreItems.length > 0 && (
        <section aria-label="More to Explore" className="space-y-5">
          <div>
            <p className="text-[11px] uppercase tracking-[0.22em] text-muted-foreground">Curated Paths</p>
            <h2 className="mt-1 font-heading text-2xl sm:text-3xl font-semibold tracking-tight text-foreground">
              {isTvMode ? "More Series to Explore" : "More to Explore"}
            </h2>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
            {EXPLORE_COLLECTIONS.filter((col) => !(isTvMode && (col.id === "under_120" || col.id === "indian"))).map((col) => (
              <button
                key={col.id}
                type="button"
                aria-pressed={exploreCol.id === col.id}
                onClick={() => setExploreCol(col)}
                className={cn(
                  "shrink-0 rounded-full px-3.5 py-2 text-xs sm:text-sm font-medium transition-colors cursor-pointer",
                  exploreCol.id === col.id
                    ? "bg-primary text-primary-foreground"
                    : "bg-card text-muted-foreground hover:text-foreground hover:bg-elevated"
                )}
              >
                {col.label}
              </button>
            ))}
          </div>

          <p className="text-sm text-muted-foreground">{exploreCol.note}</p>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-4">
            {exploreItems.map((movie) => {
              const ck = getCompositeKey(movie);
              return (
                <EditorialPosterCard
                  key={ck}
                  movie={movie}
                  inWatchlist={Boolean(watchlistMap[ck])}
                  inFavorite={Boolean(libraryMap[ck]?.is_favorite)}
                  onSelect={onOpenDetail}
                  onToggleWatchlist={onToggleWatchlist}
                  onToggleFavorite={onToggleFavorite}
                />
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
