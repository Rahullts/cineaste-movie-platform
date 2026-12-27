"use client";

import * as React from "react";
import {
  Bookmark,
  Check,
  ChevronLeft,
  Heart,
  Loader2,
  Play,
  Tv,
  X,
} from "lucide-react";
import {
  CimaArtwork,
  getCimaLanguageLabel,
  getCimaMoodTags,
  getCimaRatingDisplay,
  getCimaRuntimeLabel,
  getCimaYear,
} from "@/components/cima/cima-visuals";
import {
  loadTvProgressMap,
  saveTvProgressMap,
} from "@/components/library/living-archive-shared";
import { filterSafePublicMovies } from "@/lib/content-safety";
import { getTmdbImageUrl } from "@/lib/image-util";
import { getCompositeKey, getMediaType, isSameMedia } from "@/lib/media-identity";
import { isUnwatchedStatus, isWatchedStatus } from "@/lib/status-utils";
import { useLibrary } from "@/lib/library-store";
import { useUser } from "@/lib/user-context";
import { useExternalRatingsMap } from "@/lib/use-external-ratings";
import type { MediaType, Movie } from "@/types";

const TV_EPISODES_KEY = "cineaste:library:tv_episodes:v1";

function loadEpisodeChecksMap(): Record<string, string[]> {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(TV_EPISODES_KEY);
    return raw ? (JSON.parse(raw) as Record<string, string[]>) : {};
  } catch {
    return {};
  }
}

function saveEpisodeChecksMap(map: Record<string, string[]>): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(TV_EPISODES_KEY, JSON.stringify(map));
  } catch {
    // Non-fatal quota error
  }
}

interface CrewInfo {
  director: string;
  directorId: number | null;
  writer: string;
  composer: string;
  cinematographer: string;
}

function extractCrewInfo(detail: any, isTv: boolean): CrewInfo {
  const crewList: any[] = Array.isArray(detail?.crew) ? detail.crew : [];
  const categorized: any[] = Array.isArray(detail?.categorizedCrew) ? detail.categorizedCrew : [];

  const findInCrew = (pattern: RegExp): { name: string; id: number | null } | null => {
    const hit = crewList.find((c) => pattern.test(String(c?.job || "")));
    if (hit?.name) return { name: String(hit.name), id: Number(hit.id) || null };
    for (const grp of categorized) {
      const members = Array.isArray(grp?.members) ? grp.members : [];
      const mHit = members.find((m: any) => pattern.test(String(m?.job || m?.role || "")));
      if (mHit?.name) return { name: String(mHit.name), id: Number(mHit.id) || null };
    }
    return null;
  };

  let director = "";
  let directorId: number | null = null;
  if (Array.isArray(detail?.directors) && detail.directors[0]?.name) {
    director = String(detail.directors[0].name);
    directorId = Number(detail.directors[0].id) || null;
  } else if (typeof detail?.director === "string" && detail.director.trim()) {
    director = detail.director.trim();
  } else if (isTv && Array.isArray(detail?.created_by) && detail.created_by[0]?.name) {
    director = String(detail.created_by[0].name);
    directorId = Number(detail.created_by[0].id) || null;
  } else {
    const dHit = findInCrew(/^director$/i);
    if (dHit) {
      director = dHit.name;
      directorId = dHit.id;
    }
  }

  const writer =
    (Array.isArray(detail?.writers) && detail.writers[0]?.name) ||
    findInCrew(/screenplay|writer|story|creator/i)?.name ||
    "—";

  const composer =
    (Array.isArray(detail?.composers) && detail.composers[0]?.name) ||
    findInCrew(/original music composer|music|composer/i)?.name ||
    "—";

  const cinematographer =
    findInCrew(/director of photography|cinematography/i)?.name || "—";

  return {
    director: director || "—",
    directorId,
    writer: String(writer),
    composer: String(composer),
    cinematographer: String(cinematographer),
  };
}

interface ProviderChip {
  platform: string;
  type: "Streaming" | "Rent / Buy";
}

function extractProviders(detail: any, preferredRegion: string): ProviderChip[] {
  const providersMap = detail?.providers;
  if (!providersMap || typeof providersMap !== "object") return [];
  const regionData = providersMap[preferredRegion.toUpperCase()];
  if (!regionData || typeof regionData !== "object") return [];

  const seen = new Set<string>();
  const out: ProviderChip[] = [];

  if (Array.isArray(regionData.flatrate)) {
    for (const p of regionData.flatrate) {
      const name = String(p?.provider_name || "").trim();
      if (name && !seen.has(name.toLowerCase())) {
        seen.add(name.toLowerCase());
        out.push({ platform: name, type: "Streaming" });
      }
    }
  }
  const rentBuy = [
    ...(Array.isArray(regionData.rent) ? regionData.rent : []),
    ...(Array.isArray(regionData.buy) ? regionData.buy : []),
  ];
  for (const p of rentBuy) {
    const name = String(p?.provider_name || "").trim();
    if (name && !seen.has(name.toLowerCase())) {
      seen.add(name.toLowerCase());
      out.push({ platform: name, type: "Rent / Buy" });
    }
  }
  return out.slice(0, 8);
}

function isSelfOrMakingOfCredit(c: any): boolean {
  const title = String(c?.title || c?.name || "");
  const char = String(c?.character || c?.role || "");
  const genres: number[] = Array.isArray(c?.genre_ids) ? c.genre_ids : [];
  if (genres.includes(99) && /\b(self|himself|herself|narrator)\b/i.test(char)) return true;
  if (/\b(making of|behind the scenes|featurette|inside .*'s|special look)\b/i.test(title)) {
    return true;
  }
  if (/^\s*self(\s*[-–—]|$)/i.test(char)) return true;
  return false;
}

function normalizeRelatedCredits(
  data: any,
  excludeId: number,
  excludeType: MediaType,
  treatAsActor: boolean
): Movie[] {
  const source: string = String(data?.creditsMeta?.source || "");
  const isPartialProxy = source === "base44_proxy_partial";

  const pools: any[] = [
    ...(Array.isArray(data?.signatureWorks) ? data.signatureWorks : []),
    ...(Array.isArray(data?.crewCredits) ? data.crewCredits : []),
    ...(Array.isArray(data?.known_for) ? data.known_for : []),
  ];
  if (treatAsActor || !isPartialProxy) {
    const actorCredits = Array.isArray(data?.castCredits)
      ? data.castCredits.filter((c: any) => !isSelfOrMakingOfCredit(c))
      : [];
    pools.push(...actorCredits);
  }

  const seen = new Set<string>();
  const normalized: Movie[] = [];
  for (const c of pools) {
    const cid = Number(c?.tmdb_id || c?.id);
    if (!Number.isInteger(cid) || cid <= 0) continue;
    const ct: MediaType = c?.media_type === "tv" ? "tv" : "movie";
    if (cid === excludeId && ct === excludeType) continue;
    const ck = `${ct}:${cid}`;
    if (seen.has(ck)) continue;
    if (!c?.title && !c?.name) continue;
    if (isSelfOrMakingOfCredit(c)) continue;
    seen.add(ck);
    normalized.push({
      id: cid,
      tmdb_id: cid,
      media_type: ct,
      title: String(c.title || c.name),
      overview: String(c.overview || ""),
      poster_path: c.poster_path || undefined,
      backdrop_path: c.backdrop_path || undefined,
      release_date: String(c.release_date || c.first_air_date || ""),
      original_language: c.original_language || undefined,
      vote_average: Number(c.vote_average) || 0,
      vote_count: Number(c.vote_count) || 0,
      genre_ids: Array.isArray(c.genre_ids) ? c.genre_ids : [],
      status: "want",
    });
  }

  return (filterSafePublicMovies(normalized) as Movie[])
    .sort((a, b) => (b.vote_count || 0) - (a.vote_count || 0))
    .slice(0, 12);
}

interface NormalizedSeasonEpisode {
  episode_number: number;
  name: string;
  overview: string;
  runtime: number | null;
  air_date: string;
}

function CastAvatar({ name, profilePath }: { name: string; profilePath?: string | null }) {
  const [failed, setFailed] = React.useState(false);
  const url = !failed && profilePath ? getTmdbImageUrl(profilePath, "w185") : null;
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .map((n) => n[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  if (url) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={url}
        alt={name}
        onError={() => setFailed(true)}
        loading="lazy"
        className="w-11 h-11 rounded-full object-cover bg-[#1B1B21] shrink-0"
      />
    );
  }

  return (
    <div className="w-11 h-11 rounded-full bg-[#1B1B21] flex items-center justify-center cima-display text-[13px] font-semibold text-[#E0A958] shrink-0">
      {initials || "·"}
    </div>
  );
}

export function CimaDetailView({
  tmdbId,
  mediaType,
  seedMovie,
  onBack,
  onOpenDetail,
  onToast,
}: {
  tmdbId: number;
  mediaType: MediaType;
  seedMovie?: Partial<Movie> | null;
  onBack: () => void;
  onOpenDetail: (movie: Partial<Movie>, type: MediaType) => void;
  onToast: (msg: string) => void;
}) {
  const library = useLibrary();
  const { user } = useUser();
  const isTv = mediaType === "tv";
  const region = (user?.settings?.region || "IN").toUpperCase();

  const [detail, setDetail] = React.useState<any | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [trailerModalId, setTrailerModalId] = React.useState<string | null>(null);

  // TV Season state
  const [activeSeason, setActiveSeason] = React.useState<number>(1);
  const [seasonEpisodes, setSeasonEpisodes] = React.useState<NormalizedSeasonEpisode[]>([]);
  const [seasonLoading, setSeasonLoading] = React.useState(false);
  const [seasonError, setSeasonError] = React.useState<string | null>(null);
  const [episodeChecksMap, setEpisodeChecksMap] = React.useState<Record<string, string[]>>({});

  // More from Director & Cast
  const [relatedWorks, setRelatedWorks] = React.useState<Movie[]>([]);
  const [relatedHeading, setRelatedHeading] = React.useState<string>("More from the Director & Cast");

  React.useEffect(() => {
    setEpisodeChecksMap(loadEpisodeChecksMap());
  }, []);

  // Close trailer modal with Escape key
  React.useEffect(() => {
    if (!trailerModalId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setTrailerModalId(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [trailerModalId]);

  React.useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setLoadError(null);
    setDetail(null);
    setRelatedWorks([]);
    setRelatedHeading("More from the Director & Cast");
    setSeasonEpisodes([]);
    setSeasonError(null);

    void (async () => {
      try {
        const res = await fetch("/api/tmdb", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: isTv ? "tv_details" : "details",
            id: tmdbId,
          }),
        });
        const data = await res.json().catch(() => null);
        if (cancelled) return;
        if (!res.ok || !data || data.error) {
          setLoadError(
            data?.error ||
              (isTv
                ? "Live TV details require TMDB API credentials on the server."
                : "Could not load details right now.")
          );
          setLoading(false);
          return;
        }
        setDetail(data);
        if (isTv && Array.isArray(data.seasons)) {
          const firstRegular =
            data.seasons.find((s: any) => Number(s?.season_number) >= 1) ||
            data.seasons[0];
          if (firstRegular) setActiveSeason(Number(firstRegular.season_number) || 1);
        }
        setLoading(false);
      } catch {
        if (!cancelled) {
          setLoadError("Network error while loading details.");
          setLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [tmdbId, isTv]);

  // Fetch season episodes for TV
  React.useEffect(() => {
    if (!isTv || !detail) return;
    let cancelled = false;
    setSeasonLoading(true);
    setSeasonError(null);
    void (async () => {
      try {
        const res = await fetch("/api/tmdb", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "tv_season",
            id: tmdbId,
            season_number: activeSeason,
          }),
        });
        const data = await res.json().catch(() => null);
        if (cancelled) return;
        if (!res.ok || !data || data.error) {
          setSeasonError(data?.error || "Unable to load episodes for this season.");
          setSeasonEpisodes([]);
        } else {
          const eps = Array.isArray(data.episodes) ? data.episodes : [];
          setSeasonEpisodes(
            eps.map((ep: any) => ({
              episode_number: Number(ep.episode_number) || 0,
              name: String(ep.name || `Episode ${ep.episode_number}`),
              overview: String(ep.overview || ""),
              runtime: typeof ep.runtime === "number" && ep.runtime > 0 ? ep.runtime : null,
              air_date: String(ep.air_date || ""),
            }))
          );
        }
      } catch {
        if (!cancelled) setSeasonError("Network error while loading episodes.");
      } finally {
        if (!cancelled) setSeasonLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isTv, detail, tmdbId, activeSeason]);

  const crewInfo = React.useMemo(() => extractCrewInfo(detail, isTv), [detail, isTv]);

  // Fetch verified filmography: prefer Director/Creator when full credits exist,
  // and cleanly fall back to lead cast member when proxy drops director crew credits
  // (preventing "Self"/making-of documentary clips from polluting the rail).
  React.useEffect(() => {
    if (!detail) return;
    let cancelled = false;
    const firstCast = Array.isArray(detail?.cast) ? detail.cast[0] : null;
    const firstCastId = firstCast?.id ? Number(firstCast.id) : null;
    const firstCastName = firstCast?.name ? String(firstCast.name) : "";

    const fetchPerson = async (personId: number) => {
      const res = await fetch("/api/tmdb", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "person",
          id: personId,
          includeCombined: isTv,
        }),
      });
      if (!res.ok) return null;
      return res.json().catch(() => null);
    };

    void (async () => {
      try {
        if (crewInfo.directorId) {
          const dData = await fetchPerson(crewInfo.directorId);
          if (cancelled) return;
          if (dData) {
            const items = normalizeRelatedCredits(dData, tmdbId, mediaType, false);
            if (items.length > 0) {
              setRelatedWorks(items);
              setRelatedHeading(`More from ${crewInfo.director}`);
              return;
            }
          }
        }

        if (firstCastId) {
          const cData = await fetchPerson(firstCastId);
          if (cancelled) return;
          if (cData) {
            const items = normalizeRelatedCredits(cData, tmdbId, mediaType, true);
            if (items.length > 0) {
              setRelatedWorks(items);
              setRelatedHeading(firstCastName ? `More with ${firstCastName}` : "More from the Cast");
            }
          }
        }
      } catch {
        // Hide gracefully when unavailable
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [detail, crewInfo.directorId, crewInfo.director, isTv, tmdbId, mediaType]);

  const existing = React.useMemo(
    () => (library.movies || []).find((m) => isSameMedia(m, { id: tmdbId, tmdb_id: tmdbId, media_type: mediaType })) || null,
    [library.movies, tmdbId, mediaType]
  );

  const canonical: Movie = React.useMemo(() => {
    const base = detail || seedMovie || {};
    return {
      id: tmdbId,
      tmdb_id: tmdbId,
      media_type: mediaType,
      title: String(base.title || base.name || existing?.title || "Untitled"),
      original_title: base.original_title || base.original_name || existing?.original_title || undefined,
      overview: String(base.overview || existing?.overview || ""),
      poster_path: base.poster_path || seedMovie?.poster_path || existing?.poster_path || undefined,
      backdrop_path: base.backdrop_path || seedMovie?.backdrop_path || existing?.backdrop_path || undefined,
      release_date: base.release_date || seedMovie?.release_date || existing?.release_date || "",
      first_air_date: base.first_air_date || seedMovie?.first_air_date || existing?.first_air_date || undefined,
      runtime: typeof base.runtime === "number" && base.runtime > 0 ? base.runtime : seedMovie?.runtime ?? existing?.runtime,
      number_of_seasons:
        typeof base.number_of_seasons === "number"
          ? base.number_of_seasons
          : seedMovie?.number_of_seasons ?? existing?.number_of_seasons,
      number_of_episodes:
        typeof base.number_of_episodes === "number"
          ? base.number_of_episodes
          : seedMovie?.number_of_episodes ?? existing?.number_of_episodes,
      genres: Array.isArray(base.genres) && base.genres.length > 0 ? base.genres : seedMovie?.genres ?? existing?.genres,
      genre_ids: Array.isArray(base.genre_ids) && base.genre_ids.length > 0 ? base.genre_ids : seedMovie?.genre_ids ?? existing?.genre_ids,
      original_language: base.original_language || seedMovie?.original_language || existing?.original_language || undefined,
      vote_average: Number(base.vote_average ?? seedMovie?.vote_average ?? existing?.vote_average ?? 0),
      vote_count: Number(base.vote_count ?? seedMovie?.vote_count ?? existing?.vote_count ?? 0),
      imdb_id: base.imdb_id ?? seedMovie?.imdb_id ?? existing?.imdb_id ?? null,
      imdb_rating:
        typeof base.imdb_rating === "number" && base.imdb_rating > 0
          ? base.imdb_rating
          : seedMovie?.imdb_rating ?? existing?.imdb_rating ?? null,
      letterboxd_rating:
        typeof base.letterboxd_rating === "number" && base.letterboxd_rating > 0
          ? base.letterboxd_rating
          : seedMovie?.letterboxd_rating ?? existing?.letterboxd_rating ?? null,
      letterboxd_scale: base.letterboxd_scale ?? seedMovie?.letterboxd_scale ?? existing?.letterboxd_scale ?? null,
      director: crewInfo.director !== "—" ? crewInfo.director : seedMovie?.director ?? existing?.director,
      status: existing?.status || "want",
      is_favorite: existing?.is_favorite,
      rating: existing?.rating,
      review: existing?.review,
      watched_date: existing?.watched_date,
      watched_at: existing?.watched_at,
    };
  }, [detail, seedMovie, existing, tmdbId, mediaType, crewInfo.director]);

  const ratingsTargets = React.useMemo(() => [canonical], [canonical]);
  const { enrichMovie } = useExternalRatingsMap(ratingsTargets);
  const ratedMovie = enrichMovie(canonical);

  const inWatchlist = existing ? isUnwatchedStatus(existing.status) : false;
  const isWatched = existing ? isWatchedStatus(existing.status) : false;
  const isFavorite = Boolean(existing?.is_favorite);

  const handleToggleWatchlist = async () => {
    if (isWatched) {
      onToast("Already in Watched — Diary preserved");
      return;
    }
    if (inWatchlist) {
      const res = await library.removeFromWatchlist(tmdbId, mediaType);
      if (res.ok) onToast(`Removed ${canonical.title} from Watchlist`);
      else onToast(res.error || "Could not update Watchlist");
      return;
    }
    if (existing) {
      const res = await library.updateStatus(tmdbId, "want", undefined, mediaType);
      if (res.ok) onToast(`Moved ${canonical.title} to Watchlist`);
      else onToast(res.error || "Could not update Watchlist");
      return;
    }
    const res = await library.addToWatchlist(ratedMovie);
    if (res.ok) onToast(`Added ${canonical.title} to Watchlist`);
    else onToast(res.error || "Could not save to Watchlist");
  };

  const handleToggleWatched = async () => {
    if (isWatched) {
      const res = await library.updateStatus(tmdbId, "want", undefined, mediaType);
      if (res.ok) onToast("Moved back to Watchlist");
      else onToast(res.error || "Could not update status");
      return;
    }
    const res = await library.markWatched(ratedMovie);
    if (res.ok) onToast(`Marked ${canonical.title} as watched`);
    else onToast(res.error || "Could not mark watched");
  };

  const handleToggleFavorite = async () => {
    const res = await library.toggleFavorite(ratedMovie);
    if (res.ok) {
      onToast(isFavorite ? "Removed from Favorites" : "Added to Favorites");
    } else {
      onToast(res.error || "Could not update Favorites");
    }
  };

  const tvCompositeKey = getCompositeKey(canonical);
  const checkedEpisodes = episodeChecksMap[tvCompositeKey] || [];

  const toggleEpisodeWatched = (seasonNum: number, epNum: number, epTitle: string) => {
    const epKey = `S${seasonNum}E${epNum}`;
    const already = checkedEpisodes.includes(epKey);
    const nextList = already
      ? checkedEpisodes.filter((x) => x !== epKey)
      : [...checkedEpisodes, epKey];
    const nextMap = { ...episodeChecksMap, [tvCompositeKey]: nextList };
    setEpisodeChecksMap(nextMap);
    saveEpisodeChecksMap(nextMap);

    // Sync total episode count with existing Library TV progress map
    const countMap = loadTvProgressMap();
    countMap[tvCompositeKey] = nextList.length;
    saveTvProgressMap(countMap);

    if (!already) {
      void library.addActivity({
        type: "watched",
        tmdb_id: tmdbId,
        title: canonical.title,
        poster_path: canonical.poster_path,
        media_type: "tv",
        review: `Watched ${epKey} — ${epTitle}`,
      });
      onToast(`Logged ${epKey} · ${epTitle}`);
    } else {
      onToast(`Unchecked ${epKey}`);
    }
  };

  const similarList = React.useMemo(() => {
    const recs: any[] = Array.isArray(detail?.recommendations) ? detail.recommendations : [];
    const sims: any[] = Array.isArray(detail?.similar) ? detail.similar : [];
    const seen = new Set<string>();
    const out: Movie[] = [];
    for (const s of [...recs, ...sims]) {
      const sid = Number(s?.tmdb_id || s?.id);
      if (!Number.isInteger(sid) || sid <= 0) continue;
      const st: MediaType = s?.media_type === "tv" || (isTv && !s?.media_type) ? "tv" : "movie";
      if (sid === tmdbId && st === mediaType) continue;
      const key = `${st}:${sid}`;
      if (seen.has(key)) continue;
      seen.add(key);
      if (!s?.title && !s?.name) continue;
      out.push({
        id: sid,
        tmdb_id: sid,
        media_type: st,
        title: String(s.title || s.name),
        overview: String(s.overview || ""),
        poster_path: s.poster_path || undefined,
        backdrop_path: s.backdrop_path || undefined,
        release_date: String(s.release_date || s.first_air_date || ""),
        original_language: s.original_language || undefined,
        vote_average: Number(s.vote_average) || 0,
        vote_count: Number(s.vote_count) || 0,
        genre_ids: Array.isArray(s.genre_ids) ? s.genre_ids : [],
        status: "want",
      });
    }
    return (filterSafePublicMovies(out) as Movie[]).slice(0, 12);
  }, [detail?.recommendations, detail?.similar, isTv, tmdbId, mediaType]);

  const castList = React.useMemo(
    () => (Array.isArray(detail?.cast) ? detail.cast.slice(0, 14) : []),
    [detail?.cast]
  );

  const providers = React.useMemo(
    () => extractProviders(detail, region),
    [detail, region]
  );

  const seasonsList: any[] = React.useMemo(
    () =>
      isTv && Array.isArray(detail?.seasons)
        ? detail.seasons.filter((s: any) => Number(s?.season_number) >= 1)
        : [],
    [isTv, detail?.seasons]
  );

  const trailerKey: string | null =
    (typeof detail?.trailer_key === "string" && detail.trailer_key.trim()) ||
    (Array.isArray(detail?.videos) && detail.videos[0]?.key) ||
    null;

  const moodTags = getCimaMoodTags(canonical, 5);
  const year = getCimaYear(canonical);
  const runtime = getCimaRuntimeLabel(canonical);
  const langLabel = getCimaLanguageLabel(canonical.original_language);
  const imdbVal =
    typeof ratedMovie.imdb_rating === "number" && ratedMovie.imdb_rating > 0
      ? ratedMovie.imdb_rating
      : null;
  const lbVal =
    typeof ratedMovie.letterboxd_rating === "number" && ratedMovie.letterboxd_rating > 0
      ? ratedMovie.letterboxd_rating
      : null;
  const tmdbVal =
    typeof canonical.vote_average === "number" && canonical.vote_average > 0
      ? canonical.vote_average
      : null;

  return (
    <div className="min-h-full bg-[#08080A] pb-12">
      {/* 1. FULL-BLEED HERO BACKDROP */}
      <div className="relative w-full h-[300px] sm:h-[340px] md:h-[400px] lg:h-[440px] overflow-hidden bg-[#08080A]">
        <div className="w-full h-full cima-ambient-hero">
          <CimaArtwork item={canonical} variant="backdrop" />
        </div>
        <div className="absolute inset-0 bg-gradient-to-b from-[#08080A]/60 via-[#08080A]/15 to-[#08080A]" />
        <div className="hidden lg:block absolute inset-0 bg-gradient-to-r from-[#08080A]/65 via-transparent to-[#08080A]/65 pointer-events-none" />

        <div className="absolute inset-x-0 top-0 h-full max-w-[1160px] mx-auto pointer-events-none">
          <button
            type="button"
            onClick={onBack}
            className="pointer-events-auto absolute top-[max(1.25rem,env(safe-area-inset-top))] left-4 md:left-8 z-20 w-10 h-10 rounded-full bg-[#1B1B21]/85 hover:bg-[#24242C] backdrop-blur-md flex items-center justify-center text-[#F5F5F7] active:scale-95 transition-all cursor-pointer"
            aria-label="Back"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>

          <div className="absolute top-[max(1.5rem,env(safe-area-inset-top))] right-4 md:right-8 z-20 flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#1B1B21]/80 backdrop-blur-md">
            <span className="w-1.5 h-1.5 rounded-full bg-[#E0A958] animate-pulse" />
            <span className="text-[10px] font-medium tracking-wider uppercase text-[#F5F5F7]/85">
              Preview
            </span>
          </div>

          {trailerKey ? (
            <button
              type="button"
              onClick={() => setTrailerModalId(trailerKey)}
              className="pointer-events-auto absolute bottom-5 right-4 md:right-8 z-20 px-4 py-2 rounded-full bg-[#1B1B21]/90 hover:bg-[#24242C] backdrop-blur-md text-[12px] font-medium text-[#F5F5F7] flex items-center gap-1.5 active:scale-95 transition-all cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 fill-[#E0A958] text-[#E0A958]" />
              <span>Play Trailer</span>
            </button>
          ) : !loading ? (
            <div className="absolute bottom-5 right-4 md:right-8 z-20 px-3.5 py-1.5 rounded-full bg-[#1B1B21]/70 backdrop-blur-md text-[11.5px] font-medium text-[#A1A1AA]">
              No Trailer Listed
            </div>
          ) : null}
        </div>
      </div>

      {/* 2. POSTER + ESSENTIAL HEADER */}
      <div className="max-w-[1160px] mx-auto px-5 md:px-8 -mt-16 md:-mt-24 relative z-10">
        <div className="flex flex-col md:flex-row md:items-end gap-4 md:gap-7">
          <div className="flex gap-4 md:gap-7 items-end flex-1 min-w-0">
            <div className="w-[106px] sm:w-[124px] md:w-[160px] aspect-[2/3] rounded-2xl overflow-hidden shrink-0 shadow-[0_18px_40px_rgba(0,0,0,0.78)] bg-[#121216]">
              <CimaArtwork item={canonical} variant="poster" />
            </div>

            <div className="flex-1 min-w-0 pb-1">
              <h1 className="cima-display text-[26px] sm:text-[30px] md:text-[40px] font-semibold leading-[1.08] text-[#F5F5F7]">
                {canonical.title}
              </h1>
              {canonical.original_title && canonical.original_title !== canonical.title && (
                <p className="text-[12.5px] md:text-[14px] text-[#A1A1AA] mt-0.5 truncate">
                  {canonical.original_title}
                </p>
              )}
              <p className="text-[12px] md:text-[13.5px] text-[#A1A1AA] mt-1.5">
                {[year, runtime, langLabel].filter(Boolean).join(" · ")}
              </p>
              <div className="flex flex-wrap items-center gap-3.5 mt-2 text-[12.5px] md:text-[13.5px] tabular-nums">
                {imdbVal !== null && (
                  <span className="font-medium text-[#E0A958]">
                    IMDb {imdbVal.toFixed(1)}
                  </span>
                )}
                {lbVal !== null && (
                  <span className="text-[#F5F5F7]/85">
                    LB {lbVal.toFixed(1)}
                  </span>
                )}
                {tmdbVal !== null && (
                  <span className={imdbVal === null ? "font-medium text-[#E0A958]" : "text-[#A1A1AA]"}>
                    TMDB {tmdbVal.toFixed(1)}
                  </span>
                )}
              </div>

              {/* Mood / Genre Tags on desktop inline */}
              {moodTags.length > 0 && (
                <div className="hidden md:flex mt-3.5 flex-wrap gap-2">
                  {moodTags.map((tag) => (
                    <span
                      key={tag}
                      className="px-3 py-1 rounded-full bg-[#121216] text-[12px] font-medium text-[#F5F5F7]/90"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Borderless Action Row (side-by-side on desktop) */}
          <div className="grid grid-cols-3 gap-2.5 md:w-[360px] shrink-0">
            <button
              type="button"
              onClick={() => void handleToggleWatchlist()}
              className={`py-2.5 md:py-3 rounded-2xl flex items-center justify-center gap-1.5 text-[12.5px] font-medium transition-colors cursor-pointer ${
                inWatchlist ? "bg-[#24242C] text-[#E0A958]" : "bg-[#121216] hover:bg-[#1B1B21] text-[#F5F5F7]"
              }`}
            >
              <Bookmark className={`w-4 h-4 ${inWatchlist ? "fill-[#E0A958]" : ""}`} />
              <span>Watchlist</span>
            </button>

            <button
              type="button"
              onClick={() => void handleToggleWatched()}
              className={`py-2.5 md:py-3 rounded-2xl flex items-center justify-center gap-1.5 text-[12.5px] font-medium transition-colors cursor-pointer ${
                isWatched ? "bg-[#24242C] text-[#E0A958]" : "bg-[#121216] hover:bg-[#1B1B21] text-[#F5F5F7]"
              }`}
            >
              <Check className="w-4 h-4" />
              <span>Watched</span>
            </button>

            <button
              type="button"
              onClick={() => void handleToggleFavorite()}
              className={`py-2.5 md:py-3 rounded-2xl flex items-center justify-center gap-1.5 text-[12.5px] font-medium transition-colors cursor-pointer ${
                isFavorite ? "bg-[#24242C] text-[#E0A958]" : "bg-[#121216] hover:bg-[#1B1B21] text-[#F5F5F7]"
              }`}
            >
              <Heart className={`w-4 h-4 ${isFavorite ? "fill-[#E0A958]" : ""}`} />
              <span>Favorite</span>
            </button>
          </div>
        </div>

        {/* Mood / Genre Tags on mobile */}
        {moodTags.length > 0 && (
          <div className="md:hidden mt-4 flex flex-wrap gap-2">
            {moodTags.map((tag) => (
              <span
                key={tag}
                className="px-3 py-1 rounded-full bg-[#121216] text-[12px] font-medium text-[#F5F5F7]/90"
              >
                {tag}
              </span>
            ))}
          </div>
        )}

        {/* Honest loading / error feedback for details */}
        {loading && (
          <div className="mt-6 flex items-center gap-2 text-[12.5px] text-[#A1A1AA]">
            <Loader2 className="w-4 h-4 animate-spin text-[#E0A958]" />
            <span>Loading cinema details…</span>
          </div>
        )}
        {!loading && loadError && (
          <div className="mt-5 p-3.5 rounded-2xl bg-[#121216] text-[12.5px] text-[#A1A1AA] max-w-2xl">
            {loadError}
          </div>
        )}

        {/* 3. DESCRIPTION (SYNOPSIS) */}
        <section className="mt-6 md:mt-8 max-w-3xl">
          <p className="text-[14.5px] md:text-[15.5px] leading-[1.65] text-[#F5F5F7]/85">
            {canonical.overview || "No synopsis available yet."}
          </p>
        </section>

        {/* 4. WHERE TO WATCH */}
        <section className="mt-6 md:mt-8">
          <div className="flex items-center gap-2 mb-2.5">
            <h2 className="cima-display text-[17px] md:text-[19px] font-semibold text-[#F5F5F7]">
              Where to Watch
            </h2>
            <span className="px-2 py-0.5 rounded-full bg-[#121216] text-[10.5px] font-medium text-[#A1A1AA]">
              {region}
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {providers.length > 0 ? (
              providers.map((o) => (
                <div
                  key={`${o.platform}-${o.type}`}
                  className="px-3.5 py-2 rounded-2xl bg-[#121216] flex items-center gap-2"
                >
                  <Tv className="w-3.5 h-3.5 text-[#E0A958]" />
                  <span className="text-[13px] font-medium text-[#F5F5F7]">
                    {o.platform}
                  </span>
                  <span className="text-[11px] text-[#A1A1AA]">· {o.type}</span>
                </div>
              ))
            ) : (
              <span className="px-3.5 py-2 rounded-2xl bg-[#121216] text-[12.5px] text-[#A1A1AA]">
                Not Reported ({region})
              </span>
            )}
          </div>
        </section>

        {/* 5. SEASONS & EPISODES (TV SERIES ONLY) */}
        {isTv && (seasonsList.length > 0 || seasonError) && (
          <section className="mt-7 md:mt-9">
            <div className="flex items-center justify-between gap-2 mb-3">
              <h2 className="cima-display text-[17px] md:text-[19px] font-semibold text-[#F5F5F7]">
                Episodes
              </h2>
              {seasonsList.length > 0 && (
                <div className="flex gap-1.5 overflow-x-auto no-scrollbar max-w-[70%]">
                  {seasonsList.map((s: any) => {
                    const num = Number(s.season_number);
                    return (
                      <button
                        key={num}
                        type="button"
                        onClick={() => setActiveSeason(num)}
                        className={`px-3 py-1 rounded-full text-[11.5px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          activeSeason === num
                            ? "bg-[#E0A958] text-[#08080A]"
                            : "bg-[#121216] text-[#A1A1AA]"
                        }`}
                      >
                        Season {num}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {seasonLoading ? (
              <div className="p-4 rounded-2xl bg-[#121216] flex items-center gap-2 text-[12.5px] text-[#A1A1AA]">
                <Loader2 className="w-4 h-4 animate-spin text-[#E0A958]" />
                <span>Loading Season {activeSeason}…</span>
              </div>
            ) : seasonError ? (
              <div className="p-4 rounded-2xl bg-[#121216] text-[12.5px] text-[#A1A1AA]">
                {seasonError}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {seasonEpisodes.map((ep) => {
                  const epKey = `S${activeSeason}E${ep.episode_number}`;
                  const checked = checkedEpisodes.includes(epKey);
                  return (
                    <div
                      key={ep.episode_number}
                      className="p-3.5 rounded-2xl bg-[#121216] flex items-start justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-[11.5px] text-[#A1A1AA]">
                          <span className="text-[#E0A958] font-medium">
                            E{String(ep.episode_number).padStart(2, "0")}
                          </span>
                          {ep.runtime ? ` · ${ep.runtime}m` : ""}
                          {ep.air_date ? ` · ${ep.air_date}` : ""}
                        </p>
                        <h4 className="text-[14px] font-medium text-[#F5F5F7] mt-0.5">
                          {ep.name}
                        </h4>
                        {ep.overview && (
                          <p className="text-[12.5px] text-[#A1A1AA] mt-1 leading-relaxed line-clamp-3">
                            {ep.overview}
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => toggleEpisodeWatched(activeSeason, ep.episode_number, ep.name)}
                        className={`w-8 h-8 rounded-full shrink-0 flex items-center justify-center transition-colors cursor-pointer ${
                          checked ? "bg-[#E0A958] text-[#08080A]" : "bg-[#1B1B21] text-[#A1A1AA]"
                        }`}
                        aria-label={`Toggle ${epKey}`}
                      >
                        <Check className="w-4 h-4" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* 6. CAST & CREW */}
        <section className="mt-7 md:mt-9">
          <h2 className="cima-display text-[17px] md:text-[19px] font-semibold text-[#F5F5F7] mb-3">
            Cast &amp; Crew
          </h2>

          <div className="p-4 rounded-2xl bg-[#121216] grid grid-cols-2 md:grid-cols-4 gap-4 text-[12.5px] md:text-[13px] mb-4">
            <div className="min-w-0">
              <span className="text-[11px] text-[#6E6E78] block">
                {isTv ? "Creator" : "Director"}
              </span>
              <span className="text-[#F5F5F7] font-medium truncate block">
                {crewInfo.director}
              </span>
            </div>
            <div className="min-w-0">
              <span className="text-[11px] text-[#6E6E78] block">Writer</span>
              <span className="text-[#F5F5F7] truncate block">{crewInfo.writer}</span>
            </div>
            <div className="min-w-0">
              <span className="text-[11px] text-[#6E6E78] block">Music</span>
              <span className="text-[#F5F5F7] truncate block">{crewInfo.composer}</span>
            </div>
            <div className="min-w-0">
              <span className="text-[11px] text-[#6E6E78] block">Cinematography</span>
              <span className="text-[#F5F5F7] truncate block">{crewInfo.cinematographer}</span>
            </div>
          </div>

          {castList.length > 0 && (
            <div className="flex gap-3 overflow-x-auto no-scrollbar pb-1">
              {castList.map((c: any) => {
                const name = String(c?.name || "Unknown");
                const role = String(c?.character || c?.role || "");
                return (
                  <div
                    key={`${c?.id || name}-${role}`}
                    className="w-[120px] md:w-[138px] shrink-0 p-3 rounded-2xl bg-[#121216] flex flex-col gap-2"
                  >
                    <CastAvatar name={name} profilePath={c?.profile_path} />
                    <div className="min-w-0">
                      <p className="text-[13px] font-medium text-[#F5F5F7] truncate">{name}</p>
                      <p className="text-[11.5px] text-[#A1A1AA] truncate">{role || "Cast"}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* 7. SIMILAR STORIES */}
        {similarList.length > 0 && (
          <section className="mt-7 md:mt-9">
            <h2 className="cima-display text-[17px] md:text-[19px] font-semibold text-[#F5F5F7] mb-3">
              Similar Stories
            </h2>
            <div className="flex gap-3.5 md:gap-4 overflow-x-auto no-scrollbar">
              {similarList.map((sim) => {
                const simYear = getCimaYear(sim);
                const badge = getCimaRatingDisplay(sim);
                return (
                  <button
                    key={getCompositeKey(sim)}
                    type="button"
                    onClick={() => onOpenDetail(sim, getMediaType(sim))}
                    className="w-[128px] md:w-[152px] shrink-0 text-left active:scale-[0.98] transition-transform cursor-pointer"
                  >
                    <div className="aspect-[2/3] w-full rounded-2xl overflow-hidden bg-[#121216]">
                      <CimaArtwork item={sim} variant="poster" />
                    </div>
                    <p className="text-[13px] font-medium text-[#F5F5F7] truncate mt-2">
                      {sim.title}
                    </p>
                    <p className="text-[11.5px] text-[#A1A1AA] mt-0.5 tabular-nums truncate">
                      {[simYear, badge ? `${badge.source} ${badge.value}` : null].filter(Boolean).join(" · ")}
                    </p>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* 8. MORE FROM THE DIRECTOR & CAST */}
        {relatedWorks.length > 0 && (
          <section className="mt-7 md:mt-9 pb-6">
            <h2 className="cima-display text-[17px] md:text-[19px] font-semibold text-[#F5F5F7] mb-3">
              {relatedHeading}
            </h2>
            <div className="flex gap-3.5 md:gap-4 overflow-x-auto no-scrollbar">
              {relatedWorks.map((rel) => {
                const relYear = getCimaYear(rel);
                const badge = getCimaRatingDisplay(rel);
                return (
                  <button
                    key={getCompositeKey(rel)}
                    type="button"
                    onClick={() => onOpenDetail(rel, getMediaType(rel))}
                    className="w-[116px] md:w-[144px] shrink-0 text-left active:scale-[0.98] transition-transform cursor-pointer"
                  >
                    <div className="aspect-[2/3] w-full rounded-2xl overflow-hidden bg-[#121216]">
                      <CimaArtwork item={rel} variant="poster" />
                    </div>
                    <p className="text-[13px] font-medium text-[#F5F5F7] truncate mt-2">
                      {rel.title}
                    </p>
                    <p className="text-[11.5px] text-[#A1A1AA] mt-0.5 tabular-nums truncate">
                      {[relYear, badge ? `${badge.source} ${badge.value}` : null].filter(Boolean).join(" · ")}
                    </p>
                  </button>
                );
              })}
            </div>
          </section>
        )}
      </div>

      {/* OFFICIAL TRAILER MODAL */}
      {trailerModalId && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Official Trailer"
          className="fixed inset-0 z-50 bg-black/92 backdrop-blur-sm flex flex-col items-center justify-center p-4 md:p-8"
          onClick={(e) => {
            if (e.target === e.currentTarget) setTrailerModalId(null);
          }}
        >
          <div className="w-full max-w-[920px] flex justify-end mb-3">
            <button
              type="button"
              onClick={() => setTrailerModalId(null)}
              className="w-10 h-10 rounded-full bg-[#1B1B21] hover:bg-[#24242C] flex items-center justify-center text-[#F5F5F7] cursor-pointer"
              aria-label="Close Trailer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="w-full max-w-[920px] aspect-video rounded-2xl overflow-hidden bg-black shadow-2xl">
            <iframe
              className="w-full h-full"
              src={`https://www.youtube.com/embed/${encodeURIComponent(trailerModalId)}?rel=0&modestbranding=1`}
              title="Official Trailer"
              allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          </div>
        </div>
      )}
    </div>
  );
}
