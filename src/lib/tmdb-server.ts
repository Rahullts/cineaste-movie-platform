import {
  categorizeMovieCrew,
  normalizeMovieCast,
  normalizeMovieCrew,
  normalizePersonFilmCredit,
  sortCrewByAuthority,
  type CastCredit,
  type CategorizedCrewGroup,
  type CategorizedCrewMember,
  type CrewCredit,
  type PersonFilmCredit,
} from "@/lib/tmdb-credits";
import { resolveExternalRatingsServer } from "@/lib/ratings-server";

const BASE44_APP_ID = "6a60f806337b57053bc5bc05";
export const BASE44_PROXY_URL = `https://eminent-cine-vault-flow.base44.app/api/apps/${BASE44_APP_ID}/functions/tmdbProxy`;

const CACHE_TTL_MS = 1000 * 60 * 15; // 15 minutes
const MAX_CACHE_ENTRIES = 400;
const memoryCache = new Map<string, { data: any; expiry: number }>();

export function getTmdbCache<T = any>(key: string): T | null {
  const hit = memoryCache.get(key);
  if (!hit) return null;
  if (hit.expiry <= Date.now()) {
    memoryCache.delete(key);
    return null;
  }
  memoryCache.delete(key);
  memoryCache.set(key, hit);
  return hit.data as T;
}

export function setTmdbCache(key: string, data: any, ttlMs: number = CACHE_TTL_MS) {
  if (memoryCache.size >= MAX_CACHE_ENTRIES) {
    const oldest = memoryCache.keys().next().value;
    if (oldest) memoryCache.delete(oldest);
  }
  const safeTtl = Number.isFinite(ttlMs) && ttlMs > 0 ? ttlMs : CACHE_TTL_MS;
  memoryCache.set(key, { data, expiry: Date.now() + safeTtl });
}

function stripWrappingQuotes(value: string): string {
  const trimmed = value.trim();
  if (
    trimmed.length >= 2 &&
    ((trimmed.startsWith('"') && trimmed.endsWith('"')) ||
      (trimmed.startsWith("'") && trimmed.endsWith("'")))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

function isLikelyJwtToken(value: string): boolean {
  return value.split(".").length === 3 && value.length > 60;
}

function getTmdbCredentials() {
  const rawApiKey = stripWrappingQuotes(process.env.TMDB_API_KEY || "");
  const rawReadToken = stripWrappingQuotes(
    process.env.TMDB_READ_ACCESS_TOKEN ||
      process.env.TMDB_BEARER_TOKEN ||
      ""
  );
  const baseUrl = stripWrappingQuotes(
    process.env.TMDB_BASE_URL || "https://api.themoviedb.org/3"
  ).replace(/\/+$/, "");

  // Support either env var regardless of whether a user pasted the v3 API Key or v4 Read Access Token (JWT)
  let apiKey = rawApiKey;
  let readToken = rawReadToken;
  if (!readToken && apiKey && isLikelyJwtToken(apiKey)) {
    readToken = apiKey;
    apiKey = "";
  } else if (!apiKey && readToken && !isLikelyJwtToken(readToken)) {
    apiKey = readToken;
    readToken = "";
  }

  return {
    apiKey,
    readToken,
    baseUrl,
    hasDirectCredentials: Boolean(apiKey || readToken),
  };
}

export interface UpstreamResult<T = any> {
  ok: boolean;
  status: number;
  data?: T;
  error?: string;
}

/**
 * Queries official TMDB v3 REST API endpoints cleanly with server-side credentials,
 * v3/v4 auth auto-detection, rate-limit (429 Retry-After) handling, and timeout guards.
 */
export async function fetchOfficialTmdb<T = any>(
  endpointPath: string,
  params: Record<string, string | number | undefined> = {}
): Promise<UpstreamResult<T>> {
  const { apiKey, readToken, baseUrl, hasDirectCredentials } = getTmdbCredentials();
  if (!hasDirectCredentials) {
    return { ok: false, status: 501, error: "TMDB direct API credentials are not configured." };
  }

  // Build candidate auth modes so misnamed v3/v4 env vars or a stale secondary var never break live requests
  const authModes: Array<{ mode: "bearer" | "api_key"; value: string }> = [];
  if (readToken) {
    authModes.push(
      isLikelyJwtToken(readToken)
        ? { mode: "bearer", value: readToken }
        : { mode: "api_key", value: readToken }
    );
  }
  if (apiKey) {
    authModes.push(
      isLikelyJwtToken(apiKey)
        ? { mode: "bearer", value: apiKey }
        : { mode: "api_key", value: apiKey }
    );
  }

  let sawAuthError = false;
  for (const auth of authModes) {
    const url = new URL(`${baseUrl}${endpointPath.startsWith("/") ? endpointPath : `/${endpointPath}`}`);
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== "") {
        url.searchParams.set(k, String(v));
      }
    }
    const headers: Record<string, string> = {
      Accept: "application/json",
    };
    if (auth.mode === "bearer") {
      headers.Authorization = `Bearer ${auth.value}`;
    } else {
      url.searchParams.set("api_key", auth.value);
    }

    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const res = await fetch(url.toString(), {
          method: "GET",
          headers,
          signal: AbortSignal.timeout(8500),
        });

        if (res.status === 429 && attempt === 0) {
          const retrySec = Number(res.headers.get("retry-after") || "1");
          const delayMs = Math.min(2500, Math.max(300, (Number.isFinite(retrySec) ? retrySec : 1) * 1000));
          await new Promise((r) => setTimeout(r, delayMs));
          continue;
        }

        if (res.status === 404) {
          return { ok: false, status: 404, error: "Record not found on TMDB." };
        }
        if (res.status === 401 || res.status === 403) {
          sawAuthError = true;
          break; // Try alternate configured credential if available
        }
        if (!res.ok) {
          return { ok: false, status: 502, error: `TMDB returned status ${res.status}.` };
        }

        const json = await res.json().catch(() => null);
        if (!json || typeof json !== "object") {
          return { ok: false, status: 502, error: "Malformed JSON returned by TMDB." };
        }
        return { ok: true, status: 200, data: json as T };
      } catch (err: any) {
        if (attempt === 1) {
          return {
            ok: false,
            status: 502,
            error: err?.name === "TimeoutError" ? "TMDB request timed out." : "Unable to reach TMDB.",
          };
        }
      }
    }
  }

  if (sawAuthError) {
    return {
      ok: false,
      status: 502,
      error: "TMDB rejected the configured API key/token (HTTP 401/403). Please verify TMDB_API_KEY or TMDB_READ_ACCESS_TOKEN in TMDB Settings → API.",
    };
  }
  return { ok: false, status: 502, error: "Unable to reach TMDB." };
}

export function hasDirectTmdbCredentials(): boolean {
  return getTmdbCredentials().hasDirectCredentials;
}

function classifyProxyError(errorText: string, detailText?: string): number {
  const combined = `${errorText} ${detailText || ""}`.toLowerCase();
  if (combined.includes("429") || combined.includes("too many requests") || combined.includes("rate limit")) {
    return 429;
  }
  if (combined.includes("timeout") || combined.includes("timed out")) {
    return 504;
  }
  if (combined.includes("not found") || /\b404\b/.test(combined)) {
    return 404;
  }
  if (/\b50[0234]\b/.test(combined) || combined.includes("upstream") || combined.includes("unavailable")) {
    return 502;
  }
  return 502;
}

export async function searchOfficialTmdbPeople(query: string): Promise<UpstreamResult<any[]>> {
  const trimmed = query.trim();
  if (!trimmed) return { ok: true, status: 200, data: [] };
  const res = await fetchOfficialTmdb<{ results?: any[] }>("/search/person", {
    query: trimmed,
    include_adult: "false",
    language: "en-US",
    page: 1,
  });
  if (!res.ok || !res.data) {
    return { ok: false, status: res.status, error: res.error };
  }
  return {
    ok: true,
    status: 200,
    data: Array.isArray(res.data.results) ? res.data.results : [],
  };
}

export async function fetchBase44Proxy<T = any>(
  payload: Record<string, any>,
  timeoutMs: number = 10000
): Promise<UpstreamResult<T>> {
  let lastErr: UpstreamResult<T> = { ok: false, status: 502, error: "Catalog proxy unavailable." };
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(BASE44_PROXY_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (res.status === 429) {
        lastErr = { ok: false, status: 429, error: "Catalog rate limit reached. Please retry in a moment." };
        if (attempt < 2) {
          const retrySec = Number(res.headers.get("retry-after") || "1");
          const waitMs = Math.min(2400, Math.max(600, (Number.isFinite(retrySec) ? retrySec : 1) * 900 * (attempt + 1)));
          await new Promise((r) => setTimeout(r, waitMs));
          continue;
        }
        return lastErr;
      }
      if (res.status === 404) {
        return { ok: false, status: 404, error: "Record not found." };
      }
      if (!res.ok) {
        const status = res.status >= 500 ? 502 : res.status;
        lastErr = { ok: false, status, error: `Catalog proxy error (${res.status}).` };
        // Do not retry non-429 4xx client errors
        if (res.status < 500) {
          return lastErr;
        }
        if (attempt < 2) {
          await new Promise((r) => setTimeout(r, 450 * (attempt + 1)));
          continue;
        }
        return lastErr;
      }
      const json = await res.json().catch(() => null);
      if (!json || typeof json !== "object") {
        lastErr = { ok: false, status: 502, error: "Malformed response from catalog proxy." };
        continue;
      }
      if (json.error) {
        const errStr = String(json.error);
        const detailStr = typeof json.detail === "string" ? json.detail : "";
        const status = classifyProxyError(errStr, detailStr);
        if (status === 429) {
          lastErr = { ok: false, status: 429, error: "Catalog rate limit reached. Please retry shortly." };
          if (attempt < 2) {
            await new Promise((r) => setTimeout(r, 850 * (attempt + 1)));
            continue;
          }
          return lastErr;
        }
        return { ok: false, status, error: errStr };
      }
      return { ok: true, status: 200, data: json as T };
    } catch (err: any) {
      lastErr = {
        ok: false,
        status: err?.name === "TimeoutError" ? 504 : 502,
        error: err?.name === "TimeoutError" ? "Catalog proxy request timed out." : "Network error contacting catalog proxy.",
      };
      if (attempt < 2) {
        await new Promise((r) => setTimeout(r, 450 * (attempt + 1)));
      }
    }
  }
  return lastErr;
}

export interface MovieCreditsBundle {
  id: number;
  cast: CastCredit[];
  crew: CrewCredit[];
  categorizedCrew: CategorizedCrewGroup[];
  directors: CategorizedCrewMember[];
  writers: CategorizedCrewMember[];
  producers: CategorizedCrewMember[];
  composers: CategorizedCrewMember[];
  creditsSource: "tmdb_v3_credits" | "base44_details_credits";
}

function buildMovieCreditsBundle(
  movieId: number,
  rawCast: unknown,
  rawCrew: unknown,
  creditsSource: "tmdb_v3_credits" | "base44_details_credits"
): MovieCreditsBundle {
  const cast = normalizeMovieCast(rawCast);
  const normalizedCrew = normalizeMovieCrew(rawCrew);
  const crew = sortCrewByAuthority(normalizedCrew);
  const categorizedCrew = categorizeMovieCrew(normalizedCrew);

  const byKey = new Map(categorizedCrew.map((g) => [g.key, g.members]));
  return {
    id: movieId,
    cast,
    crew,
    categorizedCrew,
    directors: byKey.get("director") || [],
    writers: byKey.get("writers") || [],
    producers: byKey.get("producers") || [],
    composers: byKey.get("music") || [],
    creditsSource,
  };
}

/**
 * Fetches authentic, movie-specific credits (`GET /movie/{movie_id}/credits` when direct TMDB key is configured,
 * or verified Base44 `details` response filtered strictly by `movieId`) and caches canonically per movie ID.
 */
export async function fetchMovieCredits(movieId: number): Promise<UpstreamResult<MovieCreditsBundle>> {
  const cacheKey = `v3:movie:credits:${movieId}`;
  const cached = getTmdbCache<MovieCreditsBundle>(cacheKey);
  if (cached && cached.id === movieId) {
    return { ok: true, status: 200, data: cached };
  }

  const creds = getTmdbCredentials();
  if (creds.hasDirectCredentials) {
    const res = await fetchOfficialTmdb<any>(`/movie/${movieId}/credits`, { language: "en-US" });
    if (res.ok && res.data) {
      const returnedId = Number(res.data.id || movieId);
      if (returnedId !== movieId) {
        return { ok: false, status: 502, error: "Upstream credits ID mismatch detected." };
      }
      const bundle = buildMovieCreditsBundle(movieId, res.data.cast, res.data.crew, "tmdb_v3_credits");
      setTmdbCache(cacheKey, bundle);
      return { ok: true, status: 200, data: bundle };
    }
    if (res.status === 404) return res;
  }

  // Fallback to Base44 proxy `details`, which embeds genuine TMDB movie credits
  const b44 = await fetchBase44Proxy<any>({ action: "details", id: movieId });
  if (!b44.ok || !b44.data) {
    return { ok: false, status: b44.status || 502, error: b44.error || "Unable to retrieve movie credits." };
  }
  const returnedId = Number(b44.data.tmdb_id || b44.data.id || 0);
  if (returnedId !== movieId) {
    return { ok: false, status: 502, error: "Upstream movie ID mismatch." };
  }

  const bundle = buildMovieCreditsBundle(movieId, b44.data.cast, b44.data.crew, "base44_details_credits");
  setTmdbCache(cacheKey, bundle);
  return { ok: true, status: 200, data: bundle };
}

/**
 * Fetches full movie dossier + canonical normalized credits (`GET /movie/{id}` + `GET /movie/{id}/credits`).
 */
function normalizeMatchTitle(raw?: string): string {
  return String(raw || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function pickBestTmdbLogoPath(
  logos: any[] | undefined,
  originalLanguage?: string | null
): string | null {
  if (!Array.isArray(logos) || logos.length === 0) return null;
  const preferredLangs = ["en"];
  if (originalLanguage && originalLanguage !== "en") {
    preferredLangs.push(originalLanguage);
  }

  const scoreLogo = (l: any): number => {
    const lang = l?.iso_639_1 || null;
    let score = 0;
    if (lang === "en") score += 100;
    else if (originalLanguage && lang === originalLanguage) score += 70;
    else if (lang === null) score += 45;
    else return -1;

    const aspect = Number(l?.aspect_ratio || 0);
    if (aspect >= 1.4 && aspect <= 6.5) score += 15;
    else if (aspect > 1) score += 5;

    if (String(l?.file_path || "").toLowerCase().endsWith(".png")) score += 10;
    score += Math.min(20, Number(l?.vote_average || 0) * 2);
    score += Math.min(10, Math.log10(Math.max(1, Number(l?.vote_count || 0))) * 4);
    return score;
  };

  const ranked = logos
    .filter((l) => Boolean(l?.file_path))
    .map((l) => ({ logo: l, score: scoreLogo(l) }))
    .filter((item) => item.score >= 0)
    .sort((a, b) => b.score - a.score);

  return ranked[0]?.logo?.file_path || null;
}

/**
 * Resolves a verified public transparent PNG movie title logo when official TMDB
 * `images.logos` is unavailable (e.g. Base44 proxy fallback without direct TMDB keys).
 * Strictly validates exact normalized title + release year (±1) + image content type.
 */
async function resolvePublicMovieLogoUrl(opts: {
  tmdbId: number;
  title?: string | null;
  releaseDate?: string | null;
  imdbId?: string | null;
}): Promise<string | null> {
  const cacheKey = `v1:movie:logo:${opts.tmdbId}`;
  const cached = getTmdbCache<{ url: string | null }>(cacheKey);
  if (cached) return cached.url;

  try {
    let imdbId = opts.imdbId && /^tt\d+$/.test(opts.imdbId) ? opts.imdbId : null;

    if (!imdbId && opts.title) {
      const targetTitle = normalizeMatchTitle(opts.title);
      const targetYear = opts.releaseDate ? Number(String(opts.releaseDate).slice(0, 4)) : 0;

      const searchRes = await fetch(
        `https://v3-cinemeta.strem.io/catalog/movie/top/search=${encodeURIComponent(opts.title)}.json`,
        { signal: AbortSignal.timeout(3000) }
      );
      if (searchRes.ok) {
        const json = await searchRes.json();
        const metas = Array.isArray(json?.metas) ? json.metas : [];
        const match = metas.find((m: any) => {
          if (!m?.id || !/^tt\d+$/.test(String(m.id))) return false;
          if (normalizeMatchTitle(m.name) !== targetTitle) return false;
          const metaYear = m.releaseInfo ? Number(String(m.releaseInfo).slice(0, 4)) : 0;
          if (targetYear > 1880 && metaYear > 1880 && Math.abs(metaYear - targetYear) > 1) {
            return false;
          }
          return true;
        });
        if (match?.id) imdbId = String(match.id);
      }
    }

    if (!imdbId) {
      setTmdbCache(cacheKey, { url: null });
      return null;
    }

    const candidateUrl = `https://images.metahub.space/logo/medium/${imdbId}/img`;
    const headRes = await fetch(candidateUrl, {
      method: "HEAD",
      signal: AbortSignal.timeout(2500),
    });
    const contentType = headRes.headers.get("content-type") || "";
    const contentLen = Number(headRes.headers.get("content-length") || 0);
    const valid = headRes.ok && contentType.startsWith("image/") && contentLen !== 0;

    const resolvedUrl = valid ? candidateUrl : null;
    setTmdbCache(cacheKey, { url: resolvedUrl });
    return resolvedUrl;
  } catch {
    setTmdbCache(cacheKey, { url: null });
    return null;
  }
}

export async function fetchMovieDetailsWithCredits(movieId: number): Promise<UpstreamResult<any>> {
  const cacheKey = `v4:movie:details:${movieId}`;
  const cached = getTmdbCache<any>(cacheKey);
  if (cached && Number(cached.tmdb_id || cached.id) === movieId) {
    return { ok: true, status: 200, data: cached };
  }

  const creds = getTmdbCredentials();
  if (creds.hasDirectCredentials) {
    const [movieRes, creditsRes] = await Promise.all([
      fetchOfficialTmdb<any>(`/movie/${movieId}`, {
        language: "en-US",
        append_to_response: "videos,release_dates,recommendations,similar,watch/providers,images,keywords",
        include_image_language: "en,null",
      }),
      fetchMovieCredits(movieId),
    ]);

    if (movieRes.ok && movieRes.data) {
      const m = movieRes.data;
      const returnedId = Number(m.id);
      if (returnedId !== movieId) {
        return { ok: false, status: 502, error: "Upstream movie ID mismatch." };
      }

      const videos = Array.isArray(m.videos?.results) ? m.videos.results : [];
      const ytVideos = videos.filter((v: any) => v?.site === "YouTube" && v?.key);
      const trailer =
        ytVideos.find((v: any) => v.type === "Trailer" && v.official) ||
        ytVideos.find((v: any) => v.type === "Trailer") ||
        ytVideos.find((v: any) => v.type === "Teaser") ||
        ytVideos[0];

      const normalizedVideos = ytVideos.slice(0, 6).map((v: any) => ({
        key: String(v.key),
        name: String(v.name || "Official Video"),
        type: String(v.type || "Video"),
        official: Boolean(v.official),
        site: "YouTube",
      }));

      const rawBackdrops = Array.isArray(m.images?.backdrops) ? m.images.backdrops : [];
      const stills = rawBackdrops
        .map((b: any) => (typeof b?.file_path === "string" ? b.file_path : null))
        .filter((p: string | null): p is string => Boolean(p))
        .slice(0, 8);

      const rawPosters = Array.isArray(m.images?.posters) ? m.images.posters : [];
      const posters = rawPosters
        .map((p: any) => (typeof p?.file_path === "string" ? p.file_path : null))
        .filter((p: string | null): p is string => Boolean(p))
        .slice(0, 6);

      const keywordObjects = Array.isArray(m.keywords?.keywords)
        ? m.keywords.keywords
            .filter((k: any) => k && Number.isInteger(Number(k.id)) && typeof k.name === "string" && k.name.trim())
            .slice(0, 20)
            .map((k: any) => ({ id: Number(k.id), name: k.name.trim() }))
        : [];
      const keywords = keywordObjects.map((k: { id: number; name: string }) => k.name).slice(0, 12);

      const productionCountries = Array.isArray(m.production_countries)
        ? m.production_countries
            .map((c: any) => (typeof c?.name === "string" ? c.name.trim() : ""))
            .filter(Boolean)
        : [];

      const usRel = Array.isArray(m.release_dates?.results)
        ? m.release_dates.results.find((r: any) => r.iso_3166_1 === "US")
        : null;
      const certObj = usRel?.release_dates?.find((d: any) => d.certification);

      // Extract genuine TMDB Digital/OTT release date (type === 4), preferring IN then US.
      // Never substitutes theatrical release date when digital date is unavailable.
      const relGroups = Array.isArray(m.release_dates?.results) ? m.release_dates.results : [];
      const inRel = relGroups.find((r: any) => r.iso_3166_1 === "IN");
      const pickDigitalDate = (group: any): string | null => {
        const list = Array.isArray(group?.release_dates) ? group.release_dates : [];
        const dates = list
          .filter((entry: any) => Number(entry?.type) === 4 && typeof entry?.release_date === "string")
          .map((entry: any) => entry.release_date.slice(0, 10))
          .filter((d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d))
          .sort();
        return dates[0] || null;
      };
      const digitalReleaseDate =
        pickDigitalDate(inRel) ||
        pickDigitalDate(usRel) ||
        relGroups.map(pickDigitalDate).filter(Boolean).sort()[0] ||
        null;

      const rawProviders = m["watch/providers"]?.results || {};
      const providers: Record<string, any> = {};
      for (const [cc, info] of Object.entries<any>(rawProviders)) {
        providers[cc] = {
          flatrate: Array.isArray(info?.flatrate) ? info.flatrate : [],
          rent: Array.isArray(info?.rent) ? info.rent : [],
          buy: Array.isArray(info?.buy) ? info.buy : [],
        };
      }

      const logoPath = pickBestTmdbLogoPath(m.images?.logos, m.original_language);
      const [logoUrl, externalRatings] = await Promise.all([
        logoPath
          ? Promise.resolve(`https://image.tmdb.org/t/p/w500${logoPath}`)
          : resolvePublicMovieLogoUrl({
              tmdbId: movieId,
              title: m.title,
              releaseDate: m.release_date,
              imdbId: m.imdb_id || null,
            }),
        resolveExternalRatingsServer({
          tmdbId: movieId,
          mediaType: "movie",
          title: m.title,
          releaseDate: m.release_date,
          imdbId: m.imdb_id || null,
        }),
      ]);

      const bundle = creditsRes.ok && creditsRes.data
        ? creditsRes.data
        : buildMovieCreditsBundle(movieId, [], [], "tmdb_v3_credits");

      const normalized = {
        id: movieId,
        tmdb_id: movieId,
        imdb_id: externalRatings.imdb_id || m.imdb_id || null,
        title: m.title,
        original_title: m.original_title,
        tagline: m.tagline || "",
        overview: m.overview || "",
        poster_path: m.poster_path || null,
        backdrop_path: m.backdrop_path || null,
        logo_path: logoPath,
        logo_url: logoUrl,
        release_date: m.release_date || "",
        runtime: m.runtime || 0,
        genres: Array.isArray(m.genres) ? m.genres : [],
        genre_ids: Array.isArray(m.genres) ? m.genres.map((g: any) => g.id).filter(Boolean) : [],
        vote_average: m.vote_average ?? 0,
        vote_count: m.vote_count ?? 0,
        imdb_rating: externalRatings.imdb_rating,
        letterboxd_rating: externalRatings.letterboxd_rating,
        letterboxd_scale: externalRatings.letterboxd_scale,
        source_imdb: externalRatings.source_imdb,
        rating_updated_at: externalRatings.rating_updated_at,
        status: m.status || "Released",
        budget: m.budget || 0,
        revenue: m.revenue || 0,
        production_companies: Array.isArray(m.production_companies) ? m.production_companies : [],
        production_countries: productionCountries,
        belongs_to_collection: m.belongs_to_collection || null,
        keywords,
        keyword_objects: keywordObjects,
        original_language: m.original_language || "",
        certification: certObj?.certification || null,
        digital_release_date: digitalReleaseDate,
        trailer_key: trailer?.key || null,
        videos: normalizedVideos,
        stills,
        posters,
        similar: Array.isArray(m.similar?.results) ? m.similar.results : [],
        recommendations: Array.isArray(m.recommendations?.results) ? m.recommendations.results : [],
        providers,
        cast: bundle.cast,
        crew: bundle.crew,
        categorizedCrew: bundle.categorizedCrew,
        directors: bundle.directors,
        director: bundle.directors[0]?.name || null,
        writers: bundle.writers,
        producers: bundle.producers,
        composers: bundle.composers,
        creditsSource: bundle.creditsSource,
      };

      setTmdbCache(cacheKey, normalized);
      return { ok: true, status: 200, data: normalized };
    }
    if (movieRes.status === 404) return movieRes;
  }

  // Fallback to Base44 proxy `details`, strictly validating movie ID and re-normalizing credits
  const b44 = await fetchBase44Proxy<any>({ action: "details", id: movieId });
  if (!b44.ok || !b44.data || !b44.data.title) {
    return {
      ok: false,
      status: b44.status || 502,
      error: b44.error || "Unable to fetch film details from catalog upstream right now.",
    };
  }

  const returnedId = Number(b44.data.tmdb_id || b44.data.id || 0);
  if (returnedId !== movieId) {
    return { ok: false, status: 502, error: "Upstream movie ID mismatch." };
  }

  const bundle = buildMovieCreditsBundle(movieId, b44.data.cast, b44.data.crew, "base44_details_credits");
  setTmdbCache(`v2:movie:credits:${movieId}`, bundle);

  const [fallbackLogoUrl, fallbackRatings] = await Promise.all([
    b44.data.logo_url
      ? Promise.resolve(b44.data.logo_url)
      : resolvePublicMovieLogoUrl({
          tmdbId: movieId,
          title: b44.data.title,
          releaseDate: b44.data.release_date,
          imdbId: b44.data.imdb_id || null,
        }),
    resolveExternalRatingsServer({
      tmdbId: movieId,
      mediaType: "movie",
      title: b44.data.title,
      releaseDate: b44.data.release_date,
      imdbId: b44.data.imdb_id || null,
    }),
  ]);

  const normalized = {
    ...b44.data,
    id: movieId,
    tmdb_id: movieId,
    imdb_id: fallbackRatings.imdb_id || b44.data.imdb_id || null,
    imdb_rating: fallbackRatings.imdb_rating ?? b44.data.imdb_rating ?? null,
    letterboxd_rating: fallbackRatings.letterboxd_rating ?? b44.data.letterboxd_rating ?? null,
    letterboxd_scale: fallbackRatings.letterboxd_scale ?? null,
    source_imdb: fallbackRatings.source_imdb,
    rating_updated_at: fallbackRatings.rating_updated_at,
    logo_path: b44.data.logo_path || null,
    logo_url: fallbackLogoUrl,
    cast: bundle.cast,
    crew: bundle.crew,
    categorizedCrew: bundle.categorizedCrew,
    directors: bundle.directors.length > 0 ? bundle.directors : b44.data.directors || [],
    director:
      bundle.directors[0]?.name ||
      b44.data.director ||
      b44.data.directors?.[0]?.name ||
      null,
    writers: bundle.writers.length > 0 ? bundle.writers : b44.data.writers || [],
    producers: bundle.producers.length > 0 ? bundle.producers : b44.data.producers || [],
    composers: bundle.composers.length > 0 ? bundle.composers : [],
    creditsSource: bundle.creditsSource,
  };

  setTmdbCache(cacheKey, normalized);
  return { ok: true, status: 200, data: normalized };
}

export interface PersonCreditsMeta {
  source: "tmdb_v3" | "base44_proxy_partial";
  hasMovieCastCredits: boolean;
  hasMovieCrewCredits: boolean;
  combinedCreditsSupported: boolean;
  notice?: string;
}

export interface NormalizedPersonPayload {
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
  castCredits: PersonFilmCredit[];
  crewCredits: PersonFilmCredit[];
  filmography: PersonFilmCredit[];
  creditsMeta: PersonCreditsMeta;
}

function isDocumentarySelfRole(c: PersonFilmCredit): boolean {
  const ch = (c.character || "").trim().toLowerCase();
  return (
    ch === "self" ||
    ch.startsWith("self ") ||
    ch.startsWith("self-") ||
    ch.includes("(archive footage)") ||
    ch === "himself" ||
    ch === "herself"
  );
}

function sortPersonCredits(credits: PersonFilmCredit[]): PersonFilmCredit[] {
  return [...credits].sort((a, b) => {
    const da = a.release_date ? Date.parse(a.release_date) || 0 : 0;
    const db = b.release_date ? Date.parse(b.release_date) || 0 : 0;
    if (db !== da) return db - da;
    return (b.popularity || 0) - (a.popularity || 0);
  });
}

function pickSignatureWorks(
  knownForDept: string | null,
  castCredits: PersonFilmCredit[],
  crewCredits: PersonFilmCredit[],
  source: "tmdb_v3" | "base44_proxy_partial"
): PersonFilmCredit[] {
  const dept = (knownForDept || "").toLowerCase();

  // Rank candidates strictly by role relevance & audience vote_count/popularity (excluding Self docs unless pure documentary figure)
  const scoreCredit = (c: PersonFilmCredit): number => {
    const pop = Math.log10(Math.max(10, c.vote_count || 10)) * 3 + Math.min(8, (c.popularity || 0) / 15);
    const hasPoster = c.poster_path ? 2 : 0;
    const isDocSelf = c.role_type === "cast" && isDocumentarySelfRole(c) ? -12 : 0;
    return pop + hasPoster + isDocSelf;
  };

  let pool: PersonFilmCredit[] = [];
  if (dept === "acting") {
    const realActing = castCredits.filter((c) => !isDocumentarySelfRole(c));
    pool = realActing.length > 0 ? realActing : castCredits;
  } else if (crewCredits.length > 0) {
    // Prefer crew credits in the person's known_for_department first
    const deptMatches = crewCredits.filter((c) => {
      const cd = (c.department || "").toLowerCase();
      const cj = (c.job || "").toLowerCase();
      if (dept === "directing") return cd === "directing" && cj === "director";
      if (dept === "camera") return cj.includes("director of photography") || cd === "camera";
      if (dept === "sound") return cd === "sound" && /composer|music|score|director/i.test(cj);
      if (dept === "writing") return cd === "writing";
      if (dept === "production") return cd === "production";
      if (dept === "editing") return cd === "editing";
      return cd === dept;
    });
    pool = deptMatches.length > 0 ? deptMatches : crewCredits;
  } else if (source === "tmdb_v3") {
    pool = castCredits;
  } else {
    // Base44 proxy dropped crew credits: NEVER present documentary "Self" clips as Signature Works for directors/composers/DPs
    return [];
  }

  const deduped = new Map<number, PersonFilmCredit>();
  for (const item of [...pool].sort((a, b) => scoreCredit(b) - scoreCredit(a))) {
    if (!deduped.has(item.tmdb_id)) {
      deduped.set(item.tmdb_id, item);
    }
    if (deduped.size >= 6) break;
  }
  return Array.from(deduped.values());
}

/**
 * Fetches explicit TMDB `/person/{id}/movie_credits` or `/combined_credits`
 * (or honest partial data when only Base44 proxy is available without server TMDB_API_KEY).
 */
export async function fetchPersonCreditsOnly(
  personId: number,
  endpoint: "movie_credits" | "combined_credits" = "movie_credits"
): Promise<UpstreamResult<{ id: number; cast: PersonFilmCredit[]; crew: PersonFilmCredit[]; creditsMeta: PersonCreditsMeta }>> {
  const cacheKey = `v2:person:${endpoint}:${personId}`;
  const cached = getTmdbCache<any>(cacheKey);
  if (cached && cached.id === personId) {
    return { ok: true, status: 200, data: cached };
  }

  const creds = getTmdbCredentials();
  if (creds.hasDirectCredentials) {
    const res = await fetchOfficialTmdb<any>(`/person/${personId}/${endpoint}`, { language: "en-US" });
    if (res.ok && res.data) {
      if (Number(res.data.id || personId) !== personId) {
        return { ok: false, status: 502, error: "Upstream person credits ID mismatch." };
      }
      const castCredits = sortPersonCredits(
        (Array.isArray(res.data.cast) ? res.data.cast : [])
          .filter((item: any) => endpoint === "combined_credits" ? item?.media_type === "movie" || item?.media_type === "tv" : true)
          .map((item: any) => normalizePersonFilmCredit(item, "cast"))
          .filter(Boolean) as PersonFilmCredit[]
      );
      const crewCredits = sortPersonCredits(
        (Array.isArray(res.data.crew) ? res.data.crew : [])
          .filter((item: any) => endpoint === "combined_credits" ? item?.media_type === "movie" || item?.media_type === "tv" : true)
          .map((item: any) => normalizePersonFilmCredit(item, "crew"))
          .filter(Boolean) as PersonFilmCredit[]
      );

      const out = {
        id: personId,
        cast: castCredits,
        crew: crewCredits,
        creditsMeta: {
          source: "tmdb_v3" as const,
          hasMovieCastCredits: castCredits.length > 0,
          hasMovieCrewCredits: crewCredits.length > 0,
          combinedCreditsSupported: true,
        },
      };
      setTmdbCache(cacheKey, out);
      return { ok: true, status: 200, data: out };
    }
    if (res.status === 404) return res;
  }

  const profileRes = await fetchPersonProfile(personId, endpoint === "combined_credits");
  if (!profileRes.ok || !profileRes.data) {
    return { ok: false, status: profileRes.status, error: profileRes.error };
  }
  return {
    ok: true,
    status: 200,
    data: {
      id: personId,
      cast: profileRes.data.castCredits,
      crew: profileRes.data.crewCredits,
      creditsMeta: profileRes.data.creditsMeta,
    },
  };
}

/**
 * Fetches full TMDB person profile + movie_credits + optional combined_credits keyed strictly by personId.
 */
export async function fetchPersonProfile(
  personId: number,
  includeCombined: boolean = false
): Promise<UpstreamResult<NormalizedPersonPayload>> {
  const cacheKey = `v2:person:profile:${personId}:${includeCombined ? "combined" : "movies"}`;
  const cached = getTmdbCache<NormalizedPersonPayload>(cacheKey);
  if (cached && cached.id === personId) {
    return { ok: true, status: 200, data: cached };
  }

  const creds = getTmdbCredentials();
  if (creds.hasDirectCredentials) {
    const endpoint = includeCombined ? "combined_credits" : "movie_credits";
    const [personRes, creditsRes] = await Promise.all([
      fetchOfficialTmdb<any>(`/person/${personId}`, { language: "en-US" }),
      fetchPersonCreditsOnly(personId, endpoint),
    ]);

    if (personRes.ok && personRes.data) {
      const p = personRes.data;
      if (Number(p.id) !== personId) {
        return { ok: false, status: 502, error: "Upstream person ID mismatch." };
      }
      const castCredits = creditsRes.ok && creditsRes.data ? creditsRes.data.cast : [];
      const crewCredits = creditsRes.ok && creditsRes.data ? creditsRes.data.crew : [];
      const dept = p.known_for_department || null;

      // Order combined list putting primary department credits prominently before sorted dates
      const filmography = sortPersonCredits([...crewCredits, ...castCredits]);
      const knownFor = pickSignatureWorks(dept, castCredits, crewCredits, "tmdb_v3");

      const payload: NormalizedPersonPayload = {
        id: personId,
        name: p.name || "Unknown",
        profile_path: p.profile_path || null,
        biography: p.biography || "",
        birthday: p.birthday || null,
        deathday: p.deathday || null,
        place_of_birth: p.place_of_birth || null,
        known_for_department: dept,
        imdb_id: p.imdb_id || null,
        also_known_as: Array.isArray(p.also_known_as) ? p.also_known_as : [],
        known_for: knownFor,
        castCredits,
        crewCredits,
        filmography,
        creditsMeta: {
          source: "tmdb_v3",
          hasMovieCastCredits: castCredits.length > 0,
          hasMovieCrewCredits: crewCredits.length > 0,
          combinedCreditsSupported: true,
        },
      };
      setTmdbCache(cacheKey, payload);
      return { ok: true, status: 200, data: payload };
    }
    if (personRes.status === 404) return personRes;
  }

  // Fallback to Base44 proxy `action: "person"` when server lacks TMDB_API_KEY
  const b44 = await fetchBase44Proxy<any>({ action: "person", id: personId });
  if (!b44.ok || !b44.data || !b44.data.id || !b44.data.name) {
    return {
      ok: false,
      status: b44.status || 404,
      error: b44.error || "Person not found.",
    };
  }

  const p = b44.data;
  if (Number(p.id) !== personId) {
    return { ok: false, status: 502, error: "Upstream person ID mismatch." };
  }

  const rawFilmography = Array.isArray(p.filmography) ? p.filmography : [];
  const rawCrew = Array.isArray(p.crew) ? p.crew : [];
  const rawCast = Array.isArray(p.cast) ? p.cast : [];

  const castCredits: PersonFilmCredit[] = [];
  const crewCredits: PersonFilmCredit[] = [];

  for (const item of rawCrew) {
    const n = normalizePersonFilmCredit(item, "crew");
    if (n) crewCredits.push(n);
  }
  for (const item of rawCast) {
    const n = normalizePersonFilmCredit(item, "cast");
    if (n) castCredits.push(n);
  }
  for (const item of rawFilmography) {
    const looksCrew = item?.role_type === "crew" || Boolean(item?.job);
    const n = normalizePersonFilmCredit(item, looksCrew ? "crew" : "cast");
    if (!n) continue;
    if (n.role_type === "crew") {
      if (!crewCredits.some((c) => c.tmdb_id === n.tmdb_id && c.job === n.job)) {
        crewCredits.push(n);
      }
    } else if (!castCredits.some((c) => c.tmdb_id === n.tmdb_id && c.character === n.character)) {
      castCredits.push(n);
    }
  }

  const sortedCast = sortPersonCredits(castCredits);
  const sortedCrew = sortPersonCredits(crewCredits);
  const dept = p.known_for_department || null;
  const hasCrewCredits = sortedCrew.length > 0;
  const knownFor = pickSignatureWorks(dept, sortedCast, sortedCrew, hasCrewCredits ? "tmdb_v3" : "base44_proxy_partial");

  const payload: NormalizedPersonPayload = {
    id: personId,
    name: p.name,
    profile_path: p.profile_path || null,
    biography: p.biography || "",
    birthday: p.birthday || null,
    deathday: p.deathday || null,
    place_of_birth: p.place_of_birth || null,
    known_for_department: dept,
    imdb_id: p.imdb_id || null,
    also_known_as: Array.isArray(p.also_known_as) ? p.also_known_as : [],
    known_for: knownFor,
    castCredits: sortedCast,
    crewCredits: sortedCrew,
    filmography: sortPersonCredits([...sortedCrew, ...sortedCast]),
    creditsMeta: {
      source: hasCrewCredits ? "tmdb_v3" : "base44_proxy_partial",
      hasMovieCastCredits: sortedCast.length > 0,
      hasMovieCrewCredits: hasCrewCredits,
      combinedCreditsSupported: hasCrewCredits,
      ...(!hasCrewCredits && dept && dept !== "Acting"
        ? {
            notice:
              "Showing available acting and documentary appearances. Additional behind-the-camera credits are currently unavailable from the catalog provider.",
          }
        : {}),
    },
  };

  setTmdbCache(cacheKey, payload);
  return { ok: true, status: 200, data: payload };
}

// ==============================================================================
// OFFICIAL TMDB V3 TV SERIES ENDPOINTS (Server-side only — never uses Base44 proxy
// because Base44 silently ignores media_type='tv' and returns Movie records.)
// ==============================================================================

export const TV_CREDENTIALS_REQUIRED_ERROR =
  "Live TV Series data requires TMDB_API_KEY or TMDB_READ_ACCESS_TOKEN configured on the server.";

export function normalizeTmdbTvItem(raw: any) {
  if (!raw || typeof raw !== "object") return null;
  const id = Number(raw.id || raw.tmdb_id);
  if (!Number.isInteger(id) || id <= 0) return null;
  const title = String(raw.name || raw.title || raw.original_name || "").trim() || "Untitled Series";
  const firstAirDate = typeof raw.first_air_date === "string" ? raw.first_air_date : typeof raw.release_date === "string" ? raw.release_date : "";
  return {
    id,
    tmdb_id: id,
    media_type: "tv" as const,
    title,
    original_title: raw.original_name || raw.original_title || title,
    overview: typeof raw.overview === "string" ? raw.overview : "",
    poster_path: raw.poster_path || null,
    backdrop_path: raw.backdrop_path || null,
    first_air_date: firstAirDate,
    release_date: firstAirDate,
    last_air_date: typeof raw.last_air_date === "string" ? raw.last_air_date : undefined,
    vote_average: typeof raw.vote_average === "number" ? raw.vote_average : 0,
    vote_count: typeof raw.vote_count === "number" ? raw.vote_count : 0,
    popularity: typeof raw.popularity === "number" ? raw.popularity : 0,
    genre_ids: Array.isArray(raw.genre_ids) ? raw.genre_ids : Array.isArray(raw.genres) ? raw.genres.map((g: any) => Number(g?.id)).filter(Boolean) : [],
    genres: Array.isArray(raw.genres) ? raw.genres : undefined,
    original_language: typeof raw.original_language === "string" ? raw.original_language.toLowerCase() : undefined,
    origin_country: Array.isArray(raw.origin_country) ? raw.origin_country : undefined,
    adult: Boolean(raw.adult),
    number_of_seasons: typeof raw.number_of_seasons === "number" ? raw.number_of_seasons : undefined,
    number_of_episodes: typeof raw.number_of_episodes === "number" ? raw.number_of_episodes : undefined,
    episode_run_time: Array.isArray(raw.episode_run_time) ? raw.episode_run_time : undefined,
    show_status: typeof raw.status === "string" ? raw.status : undefined,
  };
}

export async function fetchOfficialTvDiscover(params: Record<string, any> = {}): Promise<UpstreamResult<any>> {
  if (!hasDirectTmdbCredentials()) {
    return { ok: false, status: 503, error: TV_CREDENTIALS_REQUIRED_ERROR };
  }
  const queryParams: Record<string, string | number | undefined> = {
    include_adult: "false",
    language: "en-US",
    page: Math.max(1, Number(params.page) || 1),
    sort_by: typeof params.sort_by === "string" ? params.sort_by : "popularity.desc",
  };
  if (params.with_genres) queryParams.with_genres = String(params.with_genres);
  if (params.without_genres) queryParams.without_genres = String(params.without_genres);
  if (params.with_origin_country) queryParams.with_origin_country = String(params.with_origin_country);
  if (params.with_original_language || params.language) {
    queryParams.with_original_language = String(params.with_original_language || params.language);
  }
  if (params.min_votes || params["vote_count.gte"]) {
    queryParams["vote_count.gte"] = Number(params.min_votes || params["vote_count.gte"]);
  }
  if (params.max_votes || params["vote_count.lte"]) {
    queryParams["vote_count.lte"] = Number(params.max_votes || params["vote_count.lte"]);
  }
  if (params.min_rating || params["vote_average.gte"]) {
    queryParams["vote_average.gte"] = Number(params.min_rating || params["vote_average.gte"]);
  }
  if (params.year || params.first_air_date_year) {
    queryParams.first_air_date_year = Number(params.year || params.first_air_date_year);
  }
  const airDateGte = params.first_air_date_gte || params["first_air_date.gte"];
  const airDateLte = params.first_air_date_lte || params["first_air_date.lte"];
  if (typeof airDateGte === "string" && /^\d{4}-\d{2}-\d{2}$/.test(airDateGte)) {
    queryParams["first_air_date.gte"] = airDateGte;
  }
  if (typeof airDateLte === "string" && /^\d{4}-\d{2}-\d{2}$/.test(airDateLte)) {
    queryParams["first_air_date.lte"] = airDateLte;
  }

  const res = await fetchOfficialTmdb<any>("/discover/tv", queryParams);
  if (!res.ok || !res.data) return res;
  return {
    ok: true,
    status: 200,
    data: {
      page: res.data.page || 1,
      total_pages: Math.min(500, res.data.total_pages || 1),
      total_results: res.data.total_results || 0,
      results: (Array.isArray(res.data.results) ? res.data.results : [])
        .map(normalizeTmdbTvItem)
        .filter(Boolean),
    },
  };
}

export async function fetchOfficialMovieDiscover(params: Record<string, any> = {}): Promise<UpstreamResult<any>> {
  if (!hasDirectTmdbCredentials()) {
    return { ok: false, status: 503, error: "TMDB direct API credentials are not configured." };
  }
  const queryParams: Record<string, string | number | undefined> = {
    include_adult: "false",
    language: "en-US",
    page: Math.max(1, Number(params.page) || 1),
    sort_by: typeof params.sort_by === "string" ? params.sort_by : "popularity.desc",
  };
  if (params.with_genres) queryParams.with_genres = String(params.with_genres);
  if (params.without_genres) queryParams.without_genres = String(params.without_genres);
  if (params.with_origin_country) queryParams.with_origin_country = String(params.with_origin_country);
  if (params.with_original_language || params.language) {
    queryParams.with_original_language = String(params.with_original_language || params.language);
  }
  if (params.min_votes || params["vote_count.gte"]) {
    queryParams["vote_count.gte"] = Number(params.min_votes || params["vote_count.gte"]);
  }
  if (params.max_votes || params["vote_count.lte"]) {
    queryParams["vote_count.lte"] = Number(params.max_votes || params["vote_count.lte"]);
  }
  if (params.min_rating || params["vote_average.gte"]) {
    queryParams["vote_average.gte"] = Number(params.min_rating || params["vote_average.gte"]);
  }
  if (params.year || params.primary_release_year) {
    queryParams.primary_release_year = Number(params.year || params.primary_release_year);
  }
  if (params.min_runtime || params["with_runtime.gte"]) {
    queryParams["with_runtime.gte"] = Number(params.min_runtime || params["with_runtime.gte"]);
  }
  if (params.max_runtime || params["with_runtime.lte"]) {
    queryParams["with_runtime.lte"] = Number(params.max_runtime || params["with_runtime.lte"]);
  }
  const relGte = params.primary_release_date_gte || params["primary_release_date.gte"];
  const relLte = params.primary_release_date_lte || params["primary_release_date.lte"];
  if (typeof relGte === "string" && /^\d{4}-\d{2}-\d{2}$/.test(relGte)) {
    queryParams["primary_release_date.gte"] = relGte;
  }
  if (typeof relLte === "string" && /^\d{4}-\d{2}-\d{2}$/.test(relLte)) {
    queryParams["primary_release_date.lte"] = relLte;
  }
  if (params.region) queryParams.region = String(params.region);
  if (params.with_release_type) queryParams.with_release_type = String(params.with_release_type);
  if (params.watch_region) queryParams.watch_region = String(params.watch_region);
  if (params.with_watch_monetization_types) {
    queryParams.with_watch_monetization_types = String(params.with_watch_monetization_types);
  }
  if (params.with_watch_providers) queryParams.with_watch_providers = String(params.with_watch_providers);
  const wRelGte = params.release_date_gte || params["release_date.gte"];
  const wRelLte = params.release_date_lte || params["release_date.lte"];
  if (typeof wRelGte === "string" && /^\d{4}-\d{2}-\d{2}$/.test(wRelGte)) {
    queryParams["release_date.gte"] = wRelGte;
  }
  if (typeof wRelLte === "string" && /^\d{4}-\d{2}-\d{2}$/.test(wRelLte)) {
    queryParams["release_date.lte"] = wRelLte;
  }

  const res = await fetchOfficialTmdb<any>("/discover/movie", queryParams);
  if (!res.ok || !res.data) return res;
  return {
    ok: true,
    status: 200,
    data: {
      page: res.data.page || 1,
      total_pages: Math.min(500, res.data.total_pages || 1),
      total_results: res.data.total_results || 0,
      results: (Array.isArray(res.data.results) ? res.data.results : []).map((raw: any) => ({
        ...raw,
        id: Number(raw.id),
        tmdb_id: Number(raw.id),
        media_type: "movie" as const,
      })),
    },
  };
}

function shiftIsoDate(baseIso: string, deltaDays: number): string {
  const d = new Date(`${baseIso}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return baseIso;
  d.setUTCDate(d.getUTCDate() + deltaDays);
  return d.toISOString().slice(0, 10);
}

/**
 * Dedicated server-side aggregator v2 for Discover's "Fresh & Upcoming" 3-tab shelf:
 * 1. theaters: strictly THIS WEEK / recent Friday releases (<= 10d primary, <= 21d fallback)
 *    — 1 main popular theatrical film per language (ta, ml, te, kn, hi, en, ko, ja) + bonus Dec 25 Tamil hits
 * 2. ott: STRICTLY NEW verified digital/OTT releases (real TMDB type===4 digital date <= 45d OR
 *    primary_release_date <= 90d with verified IN flatrate provider — zero 1997/2025/early-2026 catalog films!)
 * 3. comingSoon: STRICTLY within next 1-2 months (today+1 .. today+62), prioritizing the #1-#2
 *    most anticipated upcoming theatrical movies per language (ta, ml, te, kn, hi, en, ko, ja)
 */
export async function fetchFreshReleasesBundle(watchRegion = "IN"): Promise<UpstreamResult<{
  todayIso: string;
  theaters: any[];
  ott: any[];
  comingSoon: any[];
}>> {
  if (!hasDirectTmdbCredentials()) {
    return { ok: false, status: 503, error: "TMDB direct API credentials are not configured." };
  }
  const todayIso = new Date().toISOString().slice(0, 10);
  const tomorrowIso = shiftIsoDate(todayIso, 1);
  const twoMonthsIso = shiftIsoDate(todayIso, 62);
  // Strict Friday/weekly window for In Theaters so November films never overshadow Dec 24-25 releases!
  const theaterStrictFloor = shiftIsoDate(todayIso, -10);
  const theaterFallbackFloor = shiftIsoDate(todayIso, -21);
  // Strict hard caps for OTT so old catalog re-releases (1997, 2025, Feb 2026) can NEVER sneak in!
  const ottDigitalFloor = shiftIsoDate(todayIso, -45);
  const ottPrimaryCapFloor = shiftIsoDate(todayIso, -90);

  const cacheKey = `fresh_releases:v3:${watchRegion}:${todayIso}`;
  const cached = getTmdbCache<any>(cacheKey);
  if (cached) return { ok: true, status: 200, data: cached };

  const orderedLangs = ["ta", "ml", "te", "kn", "hi", "en", "ko", "ja"] as const;

  const mapMovie = (raw: any) => ({
    ...raw,
    id: Number(raw.id),
    tmdb_id: Number(raw.id),
    media_type: "movie" as const,
  });

  const cleanRecentMovie = (items: any[], floorIso: string): any[] =>
    items
      .filter((m) => {
        if (!m || m.adult || !m.poster_path) return false;
        const gids: number[] = Array.isArray(m.genre_ids) ? m.genre_ids : [];
        if (gids.includes(99)) return false; // skip documentaries
        const rd = String(m.release_date || "").slice(0, 10);
        return Boolean(rd) && rd >= floorIso && rd <= todayIso;
      })
      .sort((a, b) => {
        // Rank current-week theatrical picks by TMDB audience score (when voted) + live popularity + recency
        const score = (x: any) => {
          const votes = Number(x?.vote_count) || 0;
          const avg = votes >= 5 ? Number(x?.vote_average) || 0 : 0;
          return avg * 8 + (Number(x?.popularity) || 0);
        };
        const diff = score(b) - score(a);
        if (Math.abs(diff) > 2) return diff;
        return String(b.release_date || "").localeCompare(String(a.release_date || ""));
      })
      .map(mapMovie);

  const extractDigitalDate = (releaseDatesNode: any): string | null => {
    const rows: any[] = Array.isArray(releaseDatesNode?.results) ? releaseDatesNode.results : [];
    const pickFromCountry = (entry: any): string | null => {
      const list: any[] = Array.isArray(entry?.release_dates) ? entry.release_dates : [];
      const digital = list
        .filter((d) => Number(d?.type) === 4 && typeof d?.release_date === "string")
        .map((d) => String(d.release_date).slice(0, 10))
        .filter((iso) => /^\d{4}-\d{2}-\d{2}$/.test(iso) && iso <= todayIso)
        .sort()
        .reverse();
      return digital[0] || null;
    };
    const inEntry = rows.find((r) => String(r?.iso_3166_1 || "").toUpperCase() === watchRegion);
    const inDate = inEntry ? pickFromCountry(inEntry) : null;
    if (inDate) return inDate;
    const allDates = rows
      .map(pickFromCountry)
      .filter((d): d is string => Boolean(d))
      .sort()
      .reverse();
    return allDates[0] || null;
  };

  const cleanProviders = (providersNode: any): string[] => {
    const regionEntry = providersNode?.results?.[watchRegion];
    const flatrate: any[] = Array.isArray(regionEntry?.flatrate) ? regionEntry.flatrate : [];
    const out: string[] = [];
    for (const p of flatrate) {
      const rawName = String(p?.provider_name || "").trim();
      if (!rawName) continue;
      // Avoid noisy duplicate "Amazon Prime Video with Ads" when main provider is already present
      const normalized = rawName.replace(/\s+with Ads$/i, "").replace(/\s+Free with Ads$/i, "").trim();
      if (normalized && !out.some((x) => x.toLowerCase() === normalized.toLowerCase())) {
        out.push(normalized);
      }
      if (out.length >= 2) break;
    }
    return out;
  };

  // 1. THEATERS: Strictly last 10 days (last Friday + this Friday), fallback 21 days max (NEVER November!)
  const theaterJobs = orderedLangs.map(async (lang) => {
    const first = await fetchOfficialTmdb<any>("/discover/movie", {
      include_adult: "false",
      language: "en-US",
      with_original_language: lang,
      "primary_release_date.gte": theaterStrictFloor,
      "primary_release_date.lte": todayIso,
      sort_by: "popularity.desc",
      page: 1,
    });
    let picks = first.ok && Array.isArray(first.data?.results)
      ? cleanRecentMovie(first.data.results, theaterStrictFloor)
      : [];

    if (picks.length < 2) {
      const retry = await fetchOfficialTmdb<any>("/discover/movie", {
        include_adult: "false",
        language: "en-US",
        with_original_language: lang,
        "primary_release_date.gte": theaterFallbackFloor,
        "primary_release_date.lte": todayIso,
        sort_by: "popularity.desc",
        page: 1,
      });
      if (retry.ok && Array.isArray(retry.data?.results)) {
        const extra = cleanRecentMovie(retry.data.results, theaterFallbackFloor);
        const seenIds = new Set(picks.map((p) => p.id));
        for (const m of extra) {
          if (!seenIds.has(m.id)) {
            seenIds.add(m.id);
            picks.push(m);
            if (picks.length >= 2) break;
          }
        }
      }
    }
    return picks.slice(0, 2);
  });

  // 2. OTT: Strictly recent verified flatrate releases (real type===4 digital date <= 45d OR primary_release_date <= 90d!)
  const ottJobs = orderedLangs.map(async (lang) => {
    const [byDateRes, byPopRes] = await Promise.all([
      fetchOfficialTmdb<any>("/discover/movie", {
        include_adult: "false",
        language: "en-US",
        with_original_language: lang,
        watch_region: watchRegion,
        with_watch_monetization_types: "flatrate",
        "primary_release_date.gte": ottPrimaryCapFloor,
        "primary_release_date.lte": todayIso,
        sort_by: "primary_release_date.desc",
        page: 1,
      }),
      fetchOfficialTmdb<any>("/discover/movie", {
        include_adult: "false",
        language: "en-US",
        with_original_language: lang,
        watch_region: watchRegion,
        with_watch_monetization_types: "flatrate",
        "primary_release_date.gte": ottPrimaryCapFloor,
        "primary_release_date.lte": todayIso,
        sort_by: "popularity.desc",
        page: 1,
      }),
    ]);

    const seenCand = new Set<number>();
    const candidates: any[] = [];
    for (const r of [
      ...(byPopRes.ok && Array.isArray(byPopRes.data?.results) ? byPopRes.data.results : []),
      ...(byDateRes.ok && Array.isArray(byDateRes.data?.results) ? byDateRes.data.results : []),
    ]) {
      const id = Number(r?.id);
      if (!id || seenCand.has(id) || r?.adult || !r?.poster_path) continue;
      const prd = String(r?.release_date || "").slice(0, 10);
      // Hard ceiling: NEVER allow old catalog films (> 90 days old) onto New Release in OTT Platform!
      if (!prd || prd < ottPrimaryCapFloor || prd > todayIso) continue;
      const gids: number[] = Array.isArray(r?.genre_ids) ? r.genre_ids : [];
      if (gids.includes(99)) continue;
      seenCand.add(id);
      candidates.push(mapMovie(r));
      if (candidates.length >= 6) break;
    }

    const enriched: any[] = [];
    for (const m of candidates) {
      const det = await fetchOfficialTmdb<any>(`/movie/${m.id}`, {
        append_to_response: "watch/providers,release_dates",
      });
      if (!det.ok || !det.data) continue;
      const providers = cleanProviders(det.data["watch/providers"]);
      if (providers.length === 0) continue;
      const digitalDate = extractDigitalDate(det.data.release_dates);
      // If TMDB explicitly knows the digital date, enforce it's within the last 45 days!
      if (digitalDate && digitalDate < ottDigitalFloor) continue;
      enriched.push({
        ...m,
        ott_providers: providers,
        digital_release_date: digitalDate || m.release_date,
      });
      if (enriched.length >= 2) break;
    }
    return enriched.sort((a, b) =>
      String(b.digital_release_date || b.release_date || "").localeCompare(
        String(a.digital_release_date || a.release_date || "")
      )
    );
  });

  // 3. COMING SOON: Fetch #1-#2 most anticipated movies per language strictly within (todayIso, today+62]
  const upcomingLangJobs = orderedLangs.map(async (lang) => {
    const res = await fetchOfficialTmdb<any>("/discover/movie", {
      include_adult: "false",
      language: "en-US",
      with_original_language: lang,
      "primary_release_date.gte": tomorrowIso,
      "primary_release_date.lte": twoMonthsIso,
      sort_by: "popularity.desc",
      page: 1,
    });
    if (!res.ok || !Array.isArray(res.data?.results)) return [];
    return res.data.results
      .filter((m: any) => {
        if (!m || m.adult || !m.poster_path) return false;
        const gids: number[] = Array.isArray(m.genre_ids) ? m.genre_ids : [];
        if (gids.includes(99)) return false;
        const d = String(m.release_date || "").slice(0, 10);
        return Boolean(d) && d > todayIso && d <= twoMonthsIso;
      })
      .slice(0, 2)
      .map(mapMovie);
  });

  const upTvJob = fetchOfficialTmdb<any>("/discover/tv", {
    include_adult: "false",
    language: "en-US",
    "first_air_date.gte": tomorrowIso,
    "first_air_date.lte": twoMonthsIso,
    without_genres: "10767|10763|10764|10766|99",
    sort_by: "popularity.desc",
    page: 1,
  });

  const [theaterPicksRaw, ottBucketsRaw, upcomingBucketsRaw, upTv] = await Promise.all([
    Promise.all(theaterJobs),
    Promise.all(ottJobs),
    Promise.all(upcomingLangJobs),
    upTvJob,
  ]);

  // 2 movies per language grouped cleanly (Tamil #1 & #2 right at the front, e.g. Thagappan + Irandu Vaanam)
  const theaters = theaterPicksRaw.flat().filter(Boolean);

  // Order OTT starting Tamil -> Malayalam -> Telugu -> Kannada -> Hindi -> Hollywood -> Korean -> Japanese
  const ott: any[] = [];
  const ottSeen = new Set<number>();
  for (let pass = 0; pass < 2; pass++) {
    for (const bucket of ottBucketsRaw) {
      const m = bucket[pass];
      if (m && !ottSeen.has(m.id)) {
        ottSeen.add(m.id);
        ott.push(m);
      }
    }
  }

  // Order Coming Soon: #1 anticipated movie per language (Tamil -> ... -> Japanese), then #2, then top 2 anticipated TV series!
  const comingSoon: any[] = [];
  const upSeen = new Set<string>();
  const addUp = (item: any) => {
    if (!item) return;
    const ck = `${item.media_type}:${item.id}`;
    if (upSeen.has(ck)) return;
    upSeen.add(ck);
    comingSoon.push(item);
  };
  for (let pass = 0; pass < 2; pass++) {
    for (const bucket of upcomingBucketsRaw) {
      if (bucket[pass]) addUp(bucket[pass]);
    }
  }
  const topTvUp = (upTv.ok && Array.isArray(upTv.data?.results) ? upTv.data.results : [])
    .map(normalizeTmdbTvItem)
    .filter((t: any) => {
      if (!t || t.adult || !t.poster_path) return false;
      const d = String(t.first_air_date || t.release_date || "").slice(0, 10);
      return Boolean(d) && d > todayIso && d <= twoMonthsIso;
    })
    .slice(0, 2);
  topTvUp.forEach(addUp);

  const bundle = { todayIso, theaters, ott, comingSoon };
  setTmdbCache(cacheKey, bundle);
  return { ok: true, status: 200, data: bundle };
}

export async function fetchOfficialTvList(
  kind: "trending" | "popular" | "top_rated" | "on_the_air" | "airing_today",
  page = 1,
  timeWindow: "day" | "week" = "week"
): Promise<UpstreamResult<any>> {
  if (!hasDirectTmdbCredentials()) {
    return { ok: false, status: 503, error: TV_CREDENTIALS_REQUIRED_ERROR };
  }
  const path =
    kind === "trending"
      ? `/trending/tv/${timeWindow === "day" ? "day" : "week"}`
      : `/tv/${kind}`;
  const res = await fetchOfficialTmdb<any>(path, {
    language: "en-US",
    page: Math.max(1, Number(page) || 1),
  });
  if (!res.ok || !res.data) return res;
  return {
    ok: true,
    status: 200,
    data: {
      page: res.data.page || 1,
      total_pages: Math.min(500, res.data.total_pages || 1),
      total_results: res.data.total_results || 0,
      results: (Array.isArray(res.data.results) ? res.data.results : [])
        .map(normalizeTmdbTvItem)
        .filter(Boolean),
    },
  };
}

export async function fetchOfficialTvGenres(): Promise<UpstreamResult<{ genres: { id: number; name: string }[] }>> {
  if (!hasDirectTmdbCredentials()) {
    return { ok: false, status: 503, error: TV_CREDENTIALS_REQUIRED_ERROR };
  }
  const res = await fetchOfficialTmdb<{ genres?: { id: number; name: string }[] }>("/genre/tv/list", {
    language: "en-US",
  });
  if (!res.ok || !res.data) return res as UpstreamResult<any>;
  return {
    ok: true,
    status: 200,
    data: { genres: Array.isArray(res.data.genres) ? res.data.genres : [] },
  };
}

export async function fetchOfficialTvSearch(query: string, page = 1): Promise<UpstreamResult<any>> {
  if (!hasDirectTmdbCredentials()) {
    return { ok: false, status: 503, error: TV_CREDENTIALS_REQUIRED_ERROR };
  }
  const q = query.trim();
  if (!q) {
    return { ok: true, status: 200, data: { page: 1, total_pages: 1, total_results: 0, results: [] } };
  }
  const res = await fetchOfficialTmdb<any>("/search/tv", {
    query: q,
    include_adult: "false",
    language: "en-US",
    page: Math.max(1, Number(page) || 1),
  });
  if (!res.ok || !res.data) return res;
  return {
    ok: true,
    status: 200,
    data: {
      page: res.data.page || 1,
      total_pages: Math.min(500, res.data.total_pages || 1),
      total_results: res.data.total_results || 0,
      results: (Array.isArray(res.data.results) ? res.data.results : [])
        .map(normalizeTmdbTvItem)
        .filter(Boolean),
    },
  };
}

export async function fetchOfficialMultiSearch(query: string, page = 1): Promise<UpstreamResult<any>> {
  if (!hasDirectTmdbCredentials()) {
    return { ok: false, status: 503, error: TV_CREDENTIALS_REQUIRED_ERROR };
  }
  const q = query.trim();
  if (!q) {
    return { ok: true, status: 200, data: { page: 1, total_pages: 1, total_results: 0, results: [], people: [] } };
  }
  const res = await fetchOfficialTmdb<any>("/search/multi", {
    query: q,
    include_adult: "false",
    language: "en-US",
    page: Math.max(1, Number(page) || 1),
  });
  if (!res.ok || !res.data) return res;

  const rawItems = Array.isArray(res.data.results) ? res.data.results : [];
  const results: any[] = [];
  const people: any[] = [];

  for (const item of rawItems) {
    if (!item || typeof item !== "object") continue;
    if (item.media_type === "person") {
      if (item.id && item.name) {
        people.push({
          id: Number(item.id),
          name: String(item.name),
          profile_path: item.profile_path || null,
          known_for_department: String(item.known_for_department || ""),
        });
      }
    } else if (item.media_type === "tv") {
      const normalized = normalizeTmdbTvItem(item);
      if (normalized) results.push(normalized);
    } else if (item.media_type === "movie") {
      const id = Number(item.id);
      if (Number.isInteger(id) && id > 0) {
        results.push({
          ...item,
          id,
          tmdb_id: id,
          media_type: "movie",
          title: item.title || item.original_title || "Untitled Film",
        });
      }
    }
  }

  return {
    ok: true,
    status: 200,
    data: {
      page: res.data.page || 1,
      total_pages: Math.min(500, res.data.total_pages || 1),
      total_results: res.data.total_results || results.length,
      results,
      people,
    },
  };
}

export async function fetchOfficialTvDetails(tvId: number): Promise<UpstreamResult<any>> {
  if (!hasDirectTmdbCredentials()) {
    return { ok: false, status: 503, error: TV_CREDENTIALS_REQUIRED_ERROR };
  }
  const cacheKey = `v2:tv:details:${tvId}`;
  const cached = getTmdbCache<any>(cacheKey);
  if (cached && cached.tmdb_id === tvId) {
    return { ok: true, status: 200, data: cached };
  }

  const res = await fetchOfficialTmdb<any>(`/tv/${tvId}`, {
    language: "en-US",
    include_image_language: "en,null",
    append_to_response:
      "credits,videos,recommendations,similar,watch/providers,content_ratings,external_ids,images,keywords",
  });
  if (!res.ok || !res.data) return res;

  const d = res.data;
  const base = normalizeTmdbTvItem(d);
  if (!base) return { ok: false, status: 404, error: "TV series not found." };

  const tvImdbId =
    typeof d.external_ids?.imdb_id === "string" && /^tt\d+$/.test(d.external_ids.imdb_id)
      ? d.external_ids.imdb_id
      : null;
  const logoPath = pickBestTmdbLogoPath(d.images?.logos, d.original_language);
  const [logoUrl, tvRatings] = await Promise.all([
    logoPath
      ? Promise.resolve(`https://image.tmdb.org/t/p/w500${logoPath}`)
      : resolvePublicMovieLogoUrl({
          tmdbId: tvId,
          title: base.title,
          releaseDate: base.first_air_date || base.release_date,
          imdbId: tvImdbId,
        }),
    resolveExternalRatingsServer({
      tmdbId: tvId,
      mediaType: "tv",
      title: base.title,
      releaseDate: base.first_air_date || base.release_date,
      imdbId: tvImdbId,
    }),
  ]);

  const rawVideos: any[] = Array.isArray(d.videos?.results) ? d.videos.results : [];
  const ytVideos = rawVideos.filter((v: any) => v?.site === "YouTube" && v?.key);
  const trailer =
    ytVideos.find((v: any) => v.type === "Trailer" && v.official) ||
    ytVideos.find((v: any) => v.type === "Trailer") ||
    ytVideos.find((v: any) => v.type === "Teaser" && v.official) ||
    ytVideos.find((v: any) => v.type === "Teaser") ||
    ytVideos[0] ||
    null;
  const normalizedVideos = ytVideos.slice(0, 8).map((v: any) => ({
    key: String(v.key),
    name: String(v.name || "Official Video"),
    type: String(v.type || "Video"),
    official: Boolean(v.official),
    site: "YouTube",
  }));

  const rawBackdrops = Array.isArray(d.images?.backdrops) ? d.images.backdrops : [];
  const stills = rawBackdrops
    .map((b: any) => (typeof b?.file_path === "string" ? b.file_path : null))
    .filter((p: string | null): p is string => Boolean(p))
    .slice(0, 8);
  const rawPosters = Array.isArray(d.images?.posters) ? d.images.posters : [];
  const posters = rawPosters
    .map((p: any) => (typeof p?.file_path === "string" ? p.file_path : null))
    .filter((p: string | null): p is string => Boolean(p))
    .slice(0, 6);

  const keywords = Array.isArray(d.keywords?.results)
    ? d.keywords.results
        .map((k: any) => (typeof k?.name === "string" ? k.name.trim() : ""))
        .filter(Boolean)
        .slice(0, 8)
    : [];
  const productionCountries = Array.isArray(d.production_countries)
    ? d.production_countries
        .map((c: any) => (typeof c?.name === "string" ? c.name.trim() : ""))
        .filter(Boolean)
    : [];

  const rawProviders = d["watch/providers"]?.results || {};
  const providers: Record<string, any> = {};
  for (const [cc, info] of Object.entries<any>(rawProviders)) {
    providers[cc] = {
      flatrate: Array.isArray(info?.flatrate) ? info.flatrate : [],
      rent: Array.isArray(info?.rent) ? info.rent : [],
      buy: Array.isArray(info?.buy) ? info.buy : [],
    };
  }

  const contentRatings: any[] = Array.isArray(d.content_ratings?.results)
    ? d.content_ratings.results
    : [];
  const inCert = contentRatings.find((c) => c.iso_3166_1 === "IN")?.rating;
  const usCert = contentRatings.find((c) => c.iso_3166_1 === "US")?.rating;

  const creators = Array.isArray(d.created_by)
    ? d.created_by.map((c: any) => ({
        id: Number(c.id),
        name: String(c.name || ""),
        profile_path: c.profile_path || null,
      }))
    : [];

  const normalizedRecs = (Array.isArray(d.recommendations?.results) ? d.recommendations.results : [])
    .map(normalizeTmdbTvItem)
    .filter(Boolean)
    .slice(0, 12);
  const normalizedSimilar = (Array.isArray(d.similar?.results) ? d.similar.results : [])
    .map(normalizeTmdbTvItem)
    .filter(Boolean)
    .slice(0, 12);

  const normalizedCast = normalizeMovieCast(d.credits?.cast);
  const normalizedCrew = sortCrewByAuthority(normalizeMovieCrew(d.credits?.crew));
  const mergedCrewForBundle = [
    ...creators.map((c: any) => ({
      id: c.id,
      name: c.name,
      job: "Creator",
      department: "Writing",
      profile_path: c.profile_path,
    })),
    ...normalizedCrew,
  ];

  const payload = {
    ...base,
    imdb_id: tvRatings.imdb_id || tvImdbId,
    imdb_rating: tvRatings.imdb_rating,
    letterboxd_rating: tvRatings.letterboxd_rating,
    letterboxd_scale: tvRatings.letterboxd_scale,
    source_imdb: tvRatings.source_imdb,
    rating_updated_at: tvRatings.rating_updated_at,
    logo_path: logoPath,
    logo_url: logoUrl,
    trailer_key: trailer?.key || null,
    stills,
    posters,
    keywords,
    production_countries: productionCountries,
    production_companies: Array.isArray(d.production_companies) ? d.production_companies : [],
    tagline: typeof d.tagline === "string" ? d.tagline : "",
    in_production: Boolean(d.in_production),
    type: typeof d.type === "string" ? d.type : undefined,
    homepage: typeof d.homepage === "string" ? d.homepage : undefined,
    certification: inCert || usCert || null,
    release_status: base.show_status || (d.status ? String(d.status) : "Released"),
    networks: Array.isArray(d.networks)
      ? d.networks.map((n: any) => ({
          id: n.id,
          name: String(n.name || ""),
          logo_path: n.logo_path || null,
          origin_country: n.origin_country,
        }))
      : [],
    created_by: creators,
    directors: creators.map((c: any) => ({ id: c.id, name: c.name, job: "Creator", department: "Directing" })),
    director: creators[0]?.name || undefined,
    seasons: Array.isArray(d.seasons)
      ? d.seasons.map((s: any) => ({
          id: s.id,
          season_number: Number(s.season_number ?? 0),
          name: String(s.name || `Season ${s.season_number ?? 0}`),
          overview: typeof s.overview === "string" ? s.overview : "",
          air_date: s.air_date || null,
          episode_count: Number(s.episode_count ?? 0),
          poster_path: s.poster_path || null,
          vote_average: typeof s.vote_average === "number" ? s.vote_average : 0,
        }))
      : [],
    cast: normalizedCast,
    crew: mergedCrewForBundle,
    videos: normalizedVideos,
    recommendations: normalizedRecs.length > 0 ? normalizedRecs : normalizedSimilar,
    similar: normalizedSimilar.length > 0 ? normalizedSimilar : normalizedRecs,
    watch_providers: rawProviders,
    providers,
  };

  setTmdbCache(cacheKey, payload);
  return { ok: true, status: 200, data: payload };
}

export async function fetchOfficialTvCredits(tvId: number): Promise<UpstreamResult<any>> {
  if (!hasDirectTmdbCredentials()) {
    return { ok: false, status: 503, error: TV_CREDENTIALS_REQUIRED_ERROR };
  }
  const res = await fetchOfficialTmdb<any>(`/tv/${tvId}/credits`, { language: "en-US" });
  if (!res.ok || !res.data) return res;
  const cast = normalizeMovieCast(res.data.cast);
  const crew = sortCrewByAuthority(normalizeMovieCrew(res.data.crew));
  return {
    ok: true,
    status: 200,
    data: { id: tvId, media_type: "tv", cast, crew, categorizedCrew: categorizeMovieCrew(crew) },
  };
}

export async function fetchOfficialTvSeason(tvId: number, seasonNumber: number): Promise<UpstreamResult<any>> {
  if (!hasDirectTmdbCredentials()) {
    return { ok: false, status: 503, error: TV_CREDENTIALS_REQUIRED_ERROR };
  }
  const cacheKey = `v1:tv:season:${tvId}:${seasonNumber}`;
  const cached = getTmdbCache<any>(cacheKey);
  if (cached) return { ok: true, status: 200, data: cached };

  const res = await fetchOfficialTmdb<any>(`/tv/${tvId}/season/${seasonNumber}`, {
    language: "en-US",
  });
  if (!res.ok || !res.data) return res;

  const s = res.data;
  const payload = {
    id: s.id,
    season_number: Number(s.season_number ?? seasonNumber),
    name: String(s.name || `Season ${seasonNumber}`),
    overview: typeof s.overview === "string" ? s.overview : "",
    air_date: s.air_date || null,
    poster_path: s.poster_path || null,
    episodes: (Array.isArray(s.episodes) ? s.episodes : []).map((ep: any) => ({
      id: Number(ep.id),
      episode_number: Number(ep.episode_number ?? 0),
      season_number: Number(ep.season_number ?? seasonNumber),
      name: String(ep.name || `Episode ${ep.episode_number ?? 0}`),
      overview: typeof ep.overview === "string" ? ep.overview : "",
      air_date: ep.air_date || null,
      runtime: typeof ep.runtime === "number" ? ep.runtime : null,
      still_path: ep.still_path || null,
      vote_average: typeof ep.vote_average === "number" ? ep.vote_average : 0,
    })),
  };

  setTmdbCache(cacheKey, payload);
  return { ok: true, status: 200, data: payload };
}

export async function fetchOfficialTvEpisode(
  tvId: number,
  seasonNumber: number,
  episodeNumber: number
): Promise<UpstreamResult<any>> {
  if (!hasDirectTmdbCredentials()) {
    return { ok: false, status: 503, error: TV_CREDENTIALS_REQUIRED_ERROR };
  }
  const cacheKey = `v1:tv:episode:${tvId}:${seasonNumber}:${episodeNumber}`;
  const cached = getTmdbCache<any>(cacheKey);
  if (cached) return { ok: true, status: 200, data: cached };

  const res = await fetchOfficialTmdb<any>(
    `/tv/${tvId}/season/${seasonNumber}/episode/${episodeNumber}`,
    {
      language: "en-US",
      append_to_response: "credits,images,videos",
      include_image_language: "en,null",
    }
  );
  if (!res.ok || !res.data) return res;

  const ep = res.data;
  const crewRaw: any[] = Array.isArray(ep.credits?.crew)
    ? ep.credits.crew
    : Array.isArray(ep.crew)
      ? ep.crew
      : [];
  const guestRaw: any[] = Array.isArray(ep.credits?.guest_stars)
    ? ep.credits.guest_stars
    : Array.isArray(ep.guest_stars)
      ? ep.guest_stars
      : [];
  const episodeCastRaw: any[] = Array.isArray(ep.credits?.cast) ? ep.credits.cast : [];
  const stillsRaw: any[] = Array.isArray(ep.images?.stills) ? ep.images.stills : [];
  const videosRaw: any[] = Array.isArray(ep.videos?.results) ? ep.videos.results : [];

  const payload = {
    id: Number(ep.id),
    season_number: Number(ep.season_number ?? seasonNumber),
    episode_number: Number(ep.episode_number ?? episodeNumber),
    name: String(ep.name || `Episode ${episodeNumber}`),
    overview: typeof ep.overview === "string" ? ep.overview : "",
    air_date: ep.air_date || null,
    runtime: typeof ep.runtime === "number" ? ep.runtime : null,
    still_path: ep.still_path || null,
    vote_average: typeof ep.vote_average === "number" ? ep.vote_average : 0,
    vote_count: typeof ep.vote_count === "number" ? ep.vote_count : 0,
    production_code: typeof ep.production_code === "string" ? ep.production_code : "",
    crew: crewRaw.map((c: any) => ({
      id: Number(c.id),
      name: String(c.name || ""),
      job: String(c.job || ""),
      department: String(c.department || ""),
      profile_path: c.profile_path || null,
    })),
    guest_stars: guestRaw.map((p: any) => ({
      id: Number(p.id),
      name: String(p.name || ""),
      character: String(p.character || ""),
      profile_path: p.profile_path || null,
      order: typeof p.order === "number" ? p.order : 999,
    })),
    cast: episodeCastRaw.map((p: any) => ({
      id: Number(p.id),
      name: String(p.name || ""),
      character: String(p.character || ""),
      profile_path: p.profile_path || null,
      order: typeof p.order === "number" ? p.order : 999,
    })),
    stills: stillsRaw
      .slice(0, 8)
      .map((img: any) => img?.file_path)
      .filter((p: any): p is string => typeof p === "string" && p.length > 0),
    videos: videosRaw
      .filter((v: any) => v?.site === "YouTube" && v?.key)
      .slice(0, 4)
      .map((v: any) => ({
        key: String(v.key),
        name: String(v.name || "Clip"),
        type: String(v.type || "Clip"),
      })),
  };

  setTmdbCache(cacheKey, payload);
  return { ok: true, status: 200, data: payload };
}

export async function fetchOfficialTvRecommendations(tvId: number): Promise<UpstreamResult<any>> {
  if (!hasDirectTmdbCredentials()) {
    return { ok: false, status: 503, error: TV_CREDENTIALS_REQUIRED_ERROR };
  }
  const res = await fetchOfficialTmdb<any>(`/tv/${tvId}/recommendations`, { language: "en-US", page: 1 });
  if (!res.ok || !res.data) return res;
  return {
    ok: true,
    status: 200,
    data: {
      page: res.data.page || 1,
      total_pages: res.data.total_pages || 1,
      total_results: res.data.total_results || 0,
      results: (Array.isArray(res.data.results) ? res.data.results : [])
        .map(normalizeTmdbTvItem)
        .filter(Boolean),
    },
  };
}
