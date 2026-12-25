import type { Movie, TvSeasonDetail, TvSeasonSummary, TvCreator, TvNetwork } from "@/types";
import type { PersonItem } from "@/components/discover/people-rail";
import type {
  CastCredit,
  CategorizedCrewGroup,
  CategorizedCrewMember,
  CrewCredit,
  PersonFilmCredit,
} from "@/lib/tmdb-credits";

export interface MovieCreditsResponse {
  id: number;
  cast: CastCredit[];
  crew: CrewCredit[];
  categorizedCrew: CategorizedCrewGroup[];
  directors: CategorizedCrewMember[];
  writers: CategorizedCrewMember[];
  producers: CategorizedCrewMember[];
  creditsSource?: string;
}

export async function tmdbFetchMovieCredits(
  movieId: number
): Promise<{ data: MovieCreditsResponse | null; error?: string }> {
  try {
    const res = await fetch("/api/tmdb", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "credits", id: movieId }),
    });
    const payload = await res.json();
    if (!res.ok || payload?.error) {
      return {
        data: null,
        error: payload?.error || `Failed to load movie credits (${res.status})`,
      };
    }
    return { data: payload as MovieCreditsResponse };
  } catch (err: any) {
    return {
      data: null,
      error: err?.message || "Network error loading movie credits",
    };
  }
}

export interface TMDBResponse {
  page: number;
  total_pages: number;
  total_results: number;
  results: Movie[];
  people?: PersonItem[];
  interpretation?: string;
  requiresDirectTmdb?: boolean;
  error?: string;
}

export interface TMDBPeopleResponse {
  results: PersonItem[];
}

export interface TMDBGenre {
  id: number;
  name: string;
}

/**
 * Universal client service connecting to the verified discovery gateway
 */
export async function tmdbFetch(payload: Record<string, any>): Promise<TMDBResponse> {
  try {
    const res = await fetch("/api/tmdb", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      let errMsg = `Request failed (${res.status})`;
      try {
        const errData = await res.json();
        if (errData?.error) errMsg = errData.error;
        return {
          page: 1,
          total_pages: 0,
          total_results: 0,
          results: [],
          requiresDirectTmdb: Boolean(errData?.requiresDirectTmdb),
          error: errMsg,
        };
      } catch {}
      return { page: 1, total_pages: 0, total_results: 0, results: [], error: errMsg };
    }

    const data = await res.json();
    const rawResults = data.results || [];

    return {
      ...data,
      page: data.page || 1,
      total_pages: data.total_pages || 1,
      total_results: data.total_results || rawResults.length,
      people: Array.isArray(data.people) ? data.people : undefined,
      interpretation: data.interpretation,
      results: rawResults.map((item: any) => ({
        id: item.tmdb_id || item.id,
        tmdb_id: item.tmdb_id || item.id,
        media_type: item.media_type === "tv" ? "tv" : "movie",
        title: item.title || item.name || "Untitled",
        ...(item.original_title || item.original_name
          ? { original_title: item.original_title || item.original_name }
          : {}),
        ...(typeof item.original_language === "string" && item.original_language.trim()
          ? { original_language: item.original_language.trim().toLowerCase() }
          : {}),
        ...(Array.isArray(item.origin_country) && item.origin_country.length > 0
          ? { origin_country: item.origin_country }
          : {}),
        overview: item.overview || "",
        poster_path: item.poster_path || null,
        backdrop_path: item.backdrop_path || null,
        release_date: item.release_date || item.first_air_date || "",
        ...(item.first_air_date ? { first_air_date: item.first_air_date } : {}),
        ...(item.last_air_date ? { last_air_date: item.last_air_date } : {}),
        ...(typeof item.number_of_seasons === "number" ? { number_of_seasons: item.number_of_seasons } : {}),
        ...(typeof item.number_of_episodes === "number" ? { number_of_episodes: item.number_of_episodes } : {}),
        ...(typeof item.show_status === "string" ? { show_status: item.show_status } : {}),
        vote_average: item.vote_average ?? 0,
        vote_count: item.vote_count ?? 0,
        ...(typeof item.imdb_id === "string" && item.imdb_id ? { imdb_id: item.imdb_id } : {}),
        ...(typeof item.imdb_rating === "number" && item.imdb_rating > 0
          ? { imdb_rating: item.imdb_rating }
          : {}),
        ...(typeof item.letterboxd_rating === "number" && item.letterboxd_rating > 0
          ? { letterboxd_rating: item.letterboxd_rating }
          : {}),
        ...(item.letterboxd_scale === 5 || item.letterboxd_scale === 10
          ? { letterboxd_scale: item.letterboxd_scale }
          : {}),
        ...(typeof item.source_imdb === "string" && item.source_imdb
          ? { source_imdb: item.source_imdb }
          : {}),
        ...(typeof item.rating_updated_at === "string" && item.rating_updated_at
          ? { rating_updated_at: item.rating_updated_at }
          : {}),
        genre_ids: item.genre_ids || [],
        ...(Array.isArray(item.genres) && item.genres.length > 0 ? { genres: item.genres } : {}),
        runtime: item.runtime || null,
      })),
    };
  } catch (err: any) {
    return {
      page: 1,
      total_pages: 0,
      total_results: 0,
      results: [],
      error: err?.message || "Network error contacting discovery service",
    };
  }
}

/**
 * Fetch AI semantic vibe search
 */
export async function tmdbAiSearch(query: string): Promise<TMDBResponse> {
  return tmdbFetch({ action: "ai_search", query });
}

/**
 * Fetch genres list
 */
export async function tmdbFetchGenres(): Promise<TMDBGenre[]> {
  try {
    const res = await fetch("/api/tmdb", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "genres" }),
    });
    if (!res.ok) return [];
    const data = await res.json();
    return data.genres || [];
  } catch {
    return [];
  }
}

export interface TvSeriesDetailsPayload extends Omit<Movie, "production_countries"> {
  media_type: "tv";
  tagline?: string;
  in_production?: boolean;
  type?: string;
  homepage?: string;
  certification?: string | null;
  release_status?: string;
  logo_path?: string | null;
  logo_url?: string | null;
  trailer_key?: string | null;
  stills?: string[];
  posters?: string[];
  keywords?: string[];
  production_countries?: (string | { iso_3166_1?: string; name?: string })[];
  production_companies?: any[];
  networks: TvNetwork[];
  created_by: TvCreator[];
  directors?: { id: number; name: string; job?: string; department?: string }[];
  seasons: TvSeasonSummary[];
  cast: CastCredit[];
  crew: CrewCredit[];
  videos: { key: string; name?: string; type?: string; site?: string }[];
  recommendations: Movie[];
  similar?: Movie[];
  watch_providers: Record<string, any>;
  providers?: Record<string, any>;
}

export async function tmdbCheckTvStatus(): Promise<{ tvSupported: boolean; message?: string }> {
  try {
    const res = await fetch("/api/tmdb", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "tv_status" }),
    });
    if (!res.ok) return { tvSupported: false };
    return await res.json();
  } catch {
    return { tvSupported: false };
  }
}

export async function tmdbFetchTvGenres(): Promise<TMDBGenre[]> {
  try {
    const res = await fetch("/api/tmdb", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "tv_genres" }),
    });
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data.genres) ? data.genres : [];
  } catch {
    return [];
  }
}

export async function tmdbFetchTvDetails(
  tvId: number
): Promise<{ data: TvSeriesDetailsPayload | null; error?: string; requiresDirectTmdb?: boolean; status?: number }> {
  try {
    const res = await fetch("/api/tmdb", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "tv_details", id: tvId }),
    });
    const payload = await res.json();
    if (!res.ok || payload?.error) {
      return {
        data: null,
        error: payload?.error || `Failed to load TV series (${res.status})`,
        requiresDirectTmdb: Boolean(payload?.requiresDirectTmdb),
        status: res.status,
      };
    }
    return { data: payload as TvSeriesDetailsPayload };
  } catch (err: any) {
    return { data: null, error: err?.message || "Network error loading TV series details" };
  }
}

export async function tmdbFetchTvSeason(
  tvId: number,
  seasonNumber: number
): Promise<{ data: TvSeasonDetail | null; error?: string }> {
  try {
    const res = await fetch("/api/tmdb", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "tv_season", id: tvId, season_number: seasonNumber }),
    });
    const payload = await res.json();
    if (!res.ok || payload?.error) {
      return { data: null, error: payload?.error || `Failed to load season ${seasonNumber}` };
    }
    return { data: payload as TvSeasonDetail };
  } catch (err: any) {
    return { data: null, error: err?.message || "Network error loading season episodes" };
  }
}

export interface TvEpisodePersonCredit {
  id: number;
  name: string;
  job?: string;
  department?: string;
  character?: string;
  profile_path?: string | null;
  order?: number;
}

export interface TvEpisodeDetailsPayload {
  id: number;
  season_number: number;
  episode_number: number;
  name: string;
  overview: string;
  air_date: string | null;
  runtime: number | null;
  still_path: string | null;
  vote_average: number;
  vote_count: number;
  production_code?: string;
  crew: TvEpisodePersonCredit[];
  guest_stars: TvEpisodePersonCredit[];
  cast: TvEpisodePersonCredit[];
  stills: string[];
  videos: Array<{ key: string; name: string; type: string }>;
}

export async function tmdbFetchTvEpisode(
  tvId: number,
  seasonNumber: number,
  episodeNumber: number
): Promise<{ data: TvEpisodeDetailsPayload | null; error?: string; requiresDirectTmdb?: boolean }> {
  try {
    const res = await fetch("/api/tmdb", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "tv_episode",
        id: tvId,
        season_number: seasonNumber,
        episode_number: episodeNumber,
      }),
    });
    const payload = await res.json();
    if (!res.ok || payload?.error) {
      return {
        data: null,
        error: payload?.error || `Failed to load S${seasonNumber}E${episodeNumber}`,
        requiresDirectTmdb: Boolean(payload?.requiresDirectTmdb),
      };
    }
    return { data: payload as TvEpisodeDetailsPayload };
  } catch (err: any) {
    return { data: null, error: err?.message || "Network error loading episode details" };
  }
}

export async function tmdbMultiSearch(query: string, page = 1): Promise<TMDBResponse> {
  return tmdbFetch({ action: "multi_search", query, page });
}

/**
 * Fetch trending people
 */
export async function tmdbFetchPeople(window: string = "week"): Promise<PersonItem[]> {
  try {
    const res = await fetch("/api/tmdb", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "trendingPeople", window }),
    });

    if (!res.ok) return [];

    const data = await res.json();
    return (data.results || []).slice(0, 12).map((p: any) => ({
      id: p.id,
      name: p.name || "Unknown",
      profile_path: p.profile_path || null,
      known_for_department: p.known_for_department || p.department || "",
    }));
  } catch {
    return [];
  }
}

export interface PersonProfileDetails {
  id: number;
  name: string;
  profile_path: string | null;
  biography: string;
  birthday: string | null;
  deathday: string | null;
  place_of_birth: string | null;
  known_for_department: string | null;
  imdb_id: string | null;
  also_known_as: string[];
  known_for: PersonFilmCredit[];
  castCredits?: PersonFilmCredit[];
  crewCredits?: PersonFilmCredit[];
  filmography: PersonFilmCredit[];
  creditsMeta?: {
    source: "tmdb_v3" | "base44_proxy_partial";
    hasMovieCastCredits: boolean;
    hasMovieCrewCredits: boolean;
    combinedCreditsSupported: boolean;
    notice?: string;
  };
}

export async function tmdbFetchPerson(
  personId: number,
  options?: { includeCombined?: boolean }
): Promise<{ data: PersonProfileDetails | null; error?: string }> {
  try {
    const res = await fetch("/api/tmdb", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "person",
        id: personId,
        includeCombined: Boolean(options?.includeCombined),
      }),
    });
    const payload = await res.json();
    if (!res.ok || payload?.error) {
      return {
        data: null,
        error: payload?.error || `Failed to load person details (${res.status})`,
      };
    }
    return { data: payload as PersonProfileDetails };
  } catch (err: any) {
    return {
      data: null,
      error: err?.message || "Network error loading person details",
    };
  }
}
