"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowUpRight,
  Bell,
  Bookmark,
  BookmarkCheck,
  Calendar,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Edit3,
  Film,
  Heart,
  Maximize2,
  Play,
  RotateCcw,
  Star,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  Tv,
  User,
  X,
} from "lucide-react";
import { ProxiedImage } from "@/components/ui/proxied-image";
import { getTmdbImageUrl } from "@/lib/image-util";
import { getVerifiedExternalRatings } from "@/lib/external-ratings";
import { useExternalRatingsMap } from "@/lib/use-external-ratings";
import { RatingDisplay } from "@/components/ui/rating-display";
import { isWatchedStatus } from "@/lib/status-utils";
import {
  categorizeMovieCrew,
  normalizeMovieCast,
  normalizeMovieCrew,
  sortCrewByAuthority,
  type CategorizedCrewGroup,
} from "@/lib/tmdb-credits";
import { useUser } from "@/lib/user-context";
import { formatRuntime, formatYear, cn } from "@/lib/utils";
import type { Movie, MovieStatus } from "@/types";

const STATUS_OPTIONS: { value: MovieStatus; label: string }[] = [
  { value: "want", label: "Unwatched" },
  { value: "watched", label: "Watched" },
];

const GENRE_NAME_MAP: Record<number, string> = {
  28: "Action",
  12: "Adventure",
  16: "Animation",
  35: "Comedy",
  80: "Crime",
  99: "Documentary",
  18: "Drama",
  10751: "Family",
  14: "Fantasy",
  36: "History",
  27: "Horror",
  10402: "Music",
  9648: "Mystery",
  10749: "Romance",
  878: "Science Fiction",
  10770: "TV Movie",
  53: "Thriller",
  10752: "War",
  37: "Western",
};

const LANG_NAME_MAP: Record<string, string> = {
  en: "English",
  hi: "Hindi",
  ta: "Tamil",
  ml: "Malayalam",
  te: "Telugu",
  kn: "Kannada",
  fr: "French",
  ja: "Japanese",
  ko: "Korean",
  es: "Spanish",
  de: "German",
  it: "Italian",
  zh: "Chinese",
  pt: "Portuguese",
  bn: "Bengali",
  mr: "Marathi",
};

interface MediaArchiveItem {
  id: string;
  category: "Videos" | "Stills" | "Posters";
  type: string;
  isVideo: boolean;
  youtubeKey?: string;
  title: string;
  caption: string;
  image: string | null;
  spanClass: string;
  aspectClass: string;
}

export interface MovieDossierDetailsProps {
  movie: any;
  isLoadingDetails?: boolean;
  statusLabel: string;
  languageLabel: string;
  watchlistMap: Record<number, Movie>;
  libraryMap: Record<number, Movie>;
  // Personal Log & Review (synced with Supabase via movie-detail-view)
  hasLibraryEntry: boolean;
  currentStatus: MovieStatus;
  onStatusChange: (status: MovieStatus) => void;
  personalRating: number;
  onRatingCommit: (score: number) => void;
  onClearRating: () => void;
  watchedDate: string;
  onWatchedDateChange: (dateStr: string) => void;
  remindOn: string;
  onReminderChange: (remindOn: string | null) => void;
  personalReview: string;
  onReviewChange: (value: string) => void;
  onSaveReview: (overrideWatchedDate?: string) => void;
  onClearReview: () => void;
  isSavingReview: boolean;
  reviewSaveState: "idle" | "saving" | "saved" | "error";
  reviewError: string | null;
  journalSyncError: string | null;
  savedTimestamp?: string | null;
  // Navigation & Actions
  onOpenMovie: (movie: Movie) => void;
  onToggleWatchlist: (movie: Movie) => void;
  onToggleFavorite: (movie: Movie) => void;
  onNotify: (title: string, detail?: string) => void;
  onLightboxChange?: (open: boolean) => void;
  externalOpenLightboxNonce?: number;
}

function formatMoney(amount?: number): string | null {
  if (!amount || amount <= 0) return null;
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(amount);
}

function formatVotes(n?: number): string | null {
  if (!n || n <= 0) return null;
  return `${new Intl.NumberFormat("en-US").format(n)} votes`;
}

function formatReleaseDateLong(raw?: string): string | null {
  if (!raw) return null;
  const d = new Date(raw);
  if (isNaN(d.getTime())) return raw;
  return d.toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

function getTodayIsoLocal(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate()
  ).padStart(2, "0")}`;
}

function getDefaultTomorrowIso(): string {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate()
  ).padStart(2, "0")}`;
}

function getInitials(name: string): string {
  const parts = (name || "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "??";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function getMovieGenreNames(m: any): string[] {
  if (Array.isArray(m?.genres) && m.genres.length > 0) {
    return m.genres
      .map((g: any) => (typeof g === "string" ? g : g?.name))
      .filter(Boolean);
  }
  if (Array.isArray(m?.genre_ids) && m.genre_ids.length > 0) {
    return m.genre_ids.map((id: number) => GENRE_NAME_MAP[id]).filter(Boolean);
  }
  return [];
}

function buildConnectionRationale(source: any, candidate: any): string {
  const srcGenres = getMovieGenreNames(source);
  const candGenres = getMovieGenreNames(candidate);
  const shared = candGenres.filter((g) => srcGenres.includes(g));
  const sameLang =
    source?.original_language &&
    candidate?.original_language &&
    source.original_language === candidate.original_language;
  const langName = LANG_NAME_MAP[candidate?.original_language] || "";

  if (shared.length >= 2) {
    return `Shares ${source?.title}'s ${shared.slice(0, 2).join(" & ").toLowerCase()} tone${
      sameLang && langName && langName !== "English" ? ` and ${langName} cinematic roots` : ""
    }.`;
  }
  if (shared.length === 1 && sameLang && langName && langName !== "English") {
    return `Matches ${source?.title}'s ${shared[0].toLowerCase()} sensibility within ${langName} cinema.`;
  }
  if (shared.length === 1) {
    return `Recommended alongside ${source?.title} for its ${shared[0].toLowerCase()} storytelling.`;
  }
  if (sameLang && langName) {
    return `Paired with ${source?.title} from ${langName} cinema via TMDB recommendations.`;
  }
  return candidate?.overview || `Selected from TMDB recommendations linked to ${source?.title}.`;
}

export function MovieDossierDetails({
  movie,
  isLoadingDetails = false,
  statusLabel,
  languageLabel,
  watchlistMap,
  libraryMap,
  hasLibraryEntry,
  currentStatus,
  onStatusChange,
  personalRating,
  onRatingCommit,
  onClearRating,
  watchedDate,
  onWatchedDateChange,
  remindOn,
  onReminderChange,
  personalReview,
  onReviewChange,
  onSaveReview,
  onClearReview,
  isSavingReview,
  reviewSaveState,
  reviewError,
  journalSyncError,
  savedTimestamp,
  onOpenMovie,
  onToggleWatchlist,
  onToggleFavorite,
  onNotify,
  onLightboxChange,
  externalOpenLightboxNonce = 0,
}: MovieDossierDetailsProps) {
  const { user } = useUser();
  const ratingSystem = user?.settings?.rating_system || "stars5";

  const activeMovieId = Number(movie?.tmdb_id || movie?.id || 0);

  // Interactive UI states
  const [hoverRating, setHoverRating] = React.useState<number>(0);
  const [showAllCredits, setShowAllCredits] = React.useState(false);
  const [drawerTab, setDrawerTab] = React.useState<"cast" | "crew">("cast");
  const [drawerCastLimit, setDrawerCastLimit] = React.useState(48);
  const [showMoreCrew, setShowMoreCrew] = React.useState(false);
  const [showAllCastGrid, setShowAllCastGrid] = React.useState(false);

  // Media archive & Lightbox
  const [mediaFilter, setMediaFilter] = React.useState<"All" | "Videos" | "Stills" | "Posters">("All");
  const [lightboxIndex, setLightboxIndex] = React.useState<number | null>(null);

  // Review Editor & Log inputs
  const [isEditingReview, setIsEditingReview] = React.useState(false);
  const [draftDate, setDraftDate] = React.useState(watchedDate);
  const [draftRemindOn, setDraftRemindOn] = React.useState(remindOn);
  const [dateError, setDateError] = React.useState<string | null>(null);
  const [reminderError, setReminderError] = React.useState<string | null>(null);

  // Curated Discovery Spotlight (#similars)
  const [activeSimilarId, setActiveSimilarId] = React.useState<number | null>(null);

  // Sync resets on movie switch
  React.useEffect(() => {
    setShowAllCredits(false);
    setDrawerTab("cast");
    setDrawerCastLimit(48);
    setShowMoreCrew(false);
    setShowAllCastGrid(false);
    setMediaFilter("All");
    setLightboxIndex(null);
    setIsEditingReview(false);
    setActiveSimilarId(null);
  }, [activeMovieId]);

  React.useEffect(() => {
    setDraftDate(watchedDate);
  }, [watchedDate]);

  React.useEffect(() => {
    setDraftRemindOn(remindOn);
  }, [remindOn]);

  React.useEffect(() => {
    onLightboxChange?.(lightboxIndex !== null);
  }, [lightboxIndex, onLightboxChange]);

  // Close editor automatically after successful save
  React.useEffect(() => {
    if (reviewSaveState === "saved" && isEditingReview) {
      setIsEditingReview(false);
    }
  }, [reviewSaveState, isEditingReview]);

  // Verified external ratings only (IMDb & Letterboxd on 10-point scale — never TMDB)

  // Theme pills: real genres + real TMDB keywords (deduped)
  const themePills = React.useMemo(() => {
    const out: string[] = [];
    const seen = new Set<string>();
    const add = (label: string) => {
      const clean = label.trim();
      const key = clean.toLowerCase();
      if (!clean || seen.has(key)) return;
      seen.add(key);
      out.push(clean);
    };
    for (const g of getMovieGenreNames(movie)) add(g);
    if (Array.isArray(movie?.keywords)) {
      for (const kw of movie.keywords) {
        if (typeof kw === "string") add(kw);
        else if (kw?.name) add(String(kw.name));
      }
    }
    return out.slice(0, 8);
  }, [movie]);

  // Cast & Crew
  const fullCast = React.useMemo(() => normalizeMovieCast(movie?.cast), [movie?.cast]);
  const fullCrew = React.useMemo(
    () => sortCrewByAuthority(normalizeMovieCrew(movie?.crew)),
    [movie?.crew]
  );
  const displayedCast = showAllCastGrid ? fullCast.slice(0, 18) : fullCast.slice(0, 6);

  const groupedCrew: CategorizedCrewGroup[] = React.useMemo(() => {
    if (fullCrew.length > 0) return categorizeMovieCrew(fullCrew);
    if (Array.isArray(movie?.categorizedCrew) && movie.categorizedCrew.length > 0) {
      return movie.categorizedCrew as CategorizedCrewGroup[];
    }
    return [];
  }, [fullCrew, movie?.categorizedCrew]);

  // Merge multi-role crew entries by person.id so e.g. Bong Joon Ho appears once as "Director · Screenplay"
  const primaryCraftCards = React.useMemo(() => {
    const byPerson = new Map<number, { id: number; name: string; roles: string[]; key: string }>();
    const targetGroups = showMoreCrew
      ? groupedCrew
      : groupedCrew.filter((g) => g.priority === "primary");
    for (const g of targetGroups) {
      const maxPerGroup = g.key === "director" ? 2 : g.key === "writers" ? 2 : 1;
      for (const m of g.members.slice(0, maxPerGroup)) {
        if (!m.id) continue;
        const roleLabel = m.jobs[0] || g.role;
        const existing = byPerson.get(m.id);
        if (existing) {
          if (roleLabel && !existing.roles.some((r) => r.toLowerCase() === roleLabel.toLowerCase())) {
            existing.roles.push(roleLabel);
          }
        } else {
          byPerson.set(m.id, {
            id: m.id,
            name: m.name,
            roles: roleLabel ? [roleLabel] : [],
            key: `person-${m.id}`,
          });
        }
      }
    }
    const merged = Array.from(byPerson.values()).map((entry) => ({
      id: entry.id,
      name: entry.name,
      role: entry.roles.join(" · "),
      key: entry.key,
    }));
    return showMoreCrew ? merged : merged.slice(0, 6);
  }, [groupedCrew, showMoreCrew]);

  const hasSecondaryCrew = React.useMemo(
    () => groupedCrew.some((g) => g.priority === "secondary"),
    [groupedCrew]
  );

  // Vertical Technical Dossier specs (strictly real TMDB values)
  const dossierRows = React.useMemo(() => {
    const rows: { label: string; value: string }[] = [];
    if (movie?.original_title) rows.push({ label: "Original Title", value: movie.original_title });
    const rel = formatReleaseDateLong(movie?.release_date);
    if (rel) rows.push({ label: "Release Date", value: rel });
    if (statusLabel) rows.push({ label: "Status", value: statusLabel });
    if (movie?.runtime && Number(movie.runtime) > 0) {
      rows.push({
        label: "Runtime",
        value: `${formatRuntime(movie.runtime)} (${movie.runtime} min)`,
      });
    }
    if (languageLabel && languageLabel !== "--") {
      rows.push({ label: "Original Language", value: languageLabel });
    }
    if (Array.isArray(movie?.production_countries) && movie.production_countries.length > 0) {
      rows.push({
        label: movie.production_countries.length > 1 ? "Production Countries" : "Production Country",
        value: movie.production_countries
          .map((c: any) => (typeof c === "string" ? c : c?.name))
          .filter(Boolean)
          .slice(0, 3)
          .join(", "),
      });
    }
    if (Array.isArray(movie?.production_companies) && movie.production_companies.length > 0) {
      const companies = movie.production_companies
        .slice(0, 3)
        .map((c: any) => c?.name)
        .filter(Boolean)
        .join(", ");
      if (companies) rows.push({ label: "Production Companies", value: companies });
    }
    const budget = formatMoney(Number(movie?.budget));
    if (budget) rows.push({ label: "Budget", value: budget });
    const revenue = formatMoney(Number(movie?.revenue));
    if (revenue) rows.push({ label: "Revenue", value: revenue });
    return rows;
  }, [movie, statusLabel, languageLabel]);

  // Where to Watch (honors user region preference)
  const { regionCode, flatrate, rent, buy } = React.useMemo(() => {
    const map = movie?.providers || {};
    const keys = Object.keys(map);
    const preferred = user?.settings?.region || "IN";
    const resolvedKey = map[preferred]
      ? preferred
      : map.IN
        ? "IN"
        : map.US
          ? "US"
          : keys[0] || preferred;
    const obj = map[resolvedKey] || {};
    return {
      regionCode: resolvedKey,
      flatrate: Array.isArray(obj.flatrate) ? obj.flatrate : [],
      rent: Array.isArray(obj.rent) ? obj.rent : [],
      buy: Array.isArray(obj.buy) ? obj.buy : [],
    };
  }, [movie?.providers, user?.settings?.region]);
  const hasProviders = flatrate.length > 0 || rent.length > 0 || buy.length > 0;

  // Real Cinematic Media Archive (uses TMDB stills, posters & videos when present; never fakes media)
  const stillUrlForStory = React.useMemo(() => {
    const s1 = Array.isArray(movie?.stills) ? movie.stills[1] || movie.stills[0] : null;
    const path = s1 || movie?.backdrop_path || null;
    return path ? getTmdbImageUrl(path, "w1280") : null;
  }, [movie?.stills, movie?.backdrop_path]);

  const mediaList = React.useMemo<MediaArchiveItem[]>(() => {
    const items: MediaArchiveItem[] = [];
    const yr = formatYear(movie?.release_date);
    const videos: any[] = Array.isArray(movie?.videos) && movie.videos.length > 0
      ? movie.videos
      : movie?.trailer_key
        ? [{ key: movie.trailer_key, name: `${movie.title} — Official Trailer`, type: "Trailer" }]
        : [];
    const primaryVideo = videos[0] || null;
    const secondaryVideo = videos[1] || null;
    const backdropPaths: string[] = [];
    if (Array.isArray(movie?.stills)) {
      for (const p of movie.stills) {
        if (typeof p === "string" && p && !backdropPaths.includes(p)) backdropPaths.push(p);
      }
    }
    if (movie?.backdrop_path && !backdropPaths.includes(movie.backdrop_path)) {
      backdropPaths.unshift(movie.backdrop_path);
    }
    const posterPaths: string[] = [];
    if (movie?.poster_path) posterPaths.push(movie.poster_path);
    if (Array.isArray(movie?.posters)) {
      for (const p of movie.posters) {
        if (typeof p === "string" && p && !posterPaths.includes(p)) posterPaths.push(p);
      }
    }

    if (primaryVideo?.key) {
      const thumb = backdropPaths[0]
        ? getTmdbImageUrl(backdropPaths[0], "w1280")
        : `https://img.youtube.com/vi/${primaryVideo.key}/hqdefault.jpg`;
      items.push({
        id: "media-trailer-1",
        category: "Videos",
        type: primaryVideo.type || "Official Trailer",
        isVideo: true,
        youtubeKey: String(primaryVideo.key),
        title: primaryVideo.name || `${movie?.title} — Official Trailer`,
        caption: `${yr && yr !== "--" ? `${yr} · ` : ""}YouTube Official Video`,
        image: thumb,
        spanClass: "md:col-span-7 md:row-span-2",
        aspectClass: "aspect-video md:aspect-auto md:h-full min-h-[260px]",
      });
    }

    if (posterPaths[0]) {
      items.push({
        id: "media-poster-1",
        category: "Posters",
        type: "Collector Poster",
        isVideo: false,
        title: "Theatrical Key Art",
        caption: `${movie?.title}${yr && yr !== "--" ? ` (${yr})` : ""} — Official Poster`,
        image: getTmdbImageUrl(posterPaths[0], "w780"),
        spanClass: primaryVideo?.key ? "md:col-span-5 md:row-span-2" : "md:col-span-5",
        aspectClass: "aspect-[2/3] md:aspect-auto md:h-full min-h-[280px]",
      });
    }

    if (backdropPaths[1]) {
      items.push({
        id: "media-still-1",
        category: "Stills",
        type: "Widescreen Still",
        isVideo: false,
        title: `${movie?.title} — Film Still`,
        caption: `Official backdrop archive${yr && yr !== "--" ? ` · ${yr}` : ""}`,
        image: getTmdbImageUrl(backdropPaths[1], "w1280"),
        spanClass: secondaryVideo?.key || posterPaths[1] || backdropPaths[2] ? "md:col-span-8" : "md:col-span-12",
        aspectClass: "aspect-[21/9]",
      });
    } else if (!primaryVideo?.key && backdropPaths[0]) {
      items.push({
        id: "media-still-1",
        category: "Stills",
        type: "Widescreen Still",
        isVideo: false,
        title: `${movie?.title} — Film Still`,
        caption: `Official backdrop archive${yr && yr !== "--" ? ` · ${yr}` : ""}`,
        image: getTmdbImageUrl(backdropPaths[0], "w1280"),
        spanClass: "md:col-span-7",
        aspectClass: "aspect-video",
      });
    }

    if (secondaryVideo?.key) {
      items.push({
        id: "media-video-2",
        category: "Videos",
        type: secondaryVideo.type || "Featurette",
        isVideo: true,
        youtubeKey: String(secondaryVideo.key),
        title: secondaryVideo.name || `Inside ${movie?.title}`,
        caption: `Official ${secondaryVideo.type || "video"}`,
        image: backdropPaths[2]
          ? getTmdbImageUrl(backdropPaths[2], "w780")
          : `https://img.youtube.com/vi/${secondaryVideo.key}/hqdefault.jpg`,
        spanClass: "md:col-span-4",
        aspectClass: "aspect-video md:aspect-auto md:h-full min-h-[180px]",
      });
    } else if (backdropPaths[2]) {
      items.push({
        id: "media-still-2",
        category: "Stills",
        type: "Production Still",
        isVideo: false,
        title: "Archival Frame II",
        caption: `${movie?.title} — TMDB Backdrop`,
        image: getTmdbImageUrl(backdropPaths[2], "w780"),
        spanClass: "md:col-span-4",
        aspectClass: "aspect-video md:aspect-auto md:h-full min-h-[180px]",
      });
    } else if (posterPaths[1]) {
      items.push({
        id: "media-poster-2",
        category: "Posters",
        type: "Alternate Poster",
        isVideo: false,
        title: "Alternate Theatrical Art",
        caption: `${movie?.title} — Alternate Edition`,
        image: getTmdbImageUrl(posterPaths[1], "w500"),
        spanClass: "md:col-span-4",
        aspectClass: "aspect-[2/3] md:aspect-auto md:h-full min-h-[220px]",
      });
    }

    return items;
  }, [movie]);

  const availableMediaTabs = React.useMemo(() => {
    const tabs: ("All" | "Videos" | "Stills" | "Posters")[] = ["All"];
    if (mediaList.some((m) => m.category === "Videos")) tabs.push("Videos");
    if (mediaList.some((m) => m.category === "Stills")) tabs.push("Stills");
    if (mediaList.some((m) => m.category === "Posters")) tabs.push("Posters");
    return tabs;
  }, [mediaList]);

  const filteredMedia =
    mediaFilter === "All"
      ? mediaList
      : mediaList.filter((m) => m.category === mediaFilter);
  const activeLightboxItem =
    lightboxIndex !== null ? filteredMedia[lightboxIndex] || null : null;

  // Open primary trailer inside lightbox when parent triggers Play Trailer
  React.useEffect(() => {
    if (!externalOpenLightboxNonce) return;
    const vidIdx = mediaList.findIndex((m) => m.isVideo);
    if (vidIdx >= 0) {
      setMediaFilter("All");
      setLightboxIndex(vidIdx);
    }
  }, [externalOpenLightboxNonce, mediaList]);

  // Keyboard shortcuts for Lightbox & Slide-Over Drawer
  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setLightboxIndex(null);
        setShowAllCredits(false);
      } else if (lightboxIndex !== null && filteredMedia.length > 0) {
        if (e.key === "ArrowRight") setLightboxIndex((i) => ((i ?? 0) + 1) % filteredMedia.length);
        if (e.key === "ArrowLeft")
          setLightboxIndex((i) => ((i ?? 0) - 1 + filteredMedia.length) % filteredMedia.length);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [lightboxIndex, filteredMedia.length]);

  // Similar / Resonated Spotlight
  const similarMovies: Movie[] = React.useMemo(() => {
    const raw = movie?.recommendations || movie?.similar || [];
    const seen = new Set<number>();
    const out: Movie[] = [];
    for (const item of raw) {
      const id = Number(item?.tmdb_id || item?.id);
      if (!id || id === activeMovieId || seen.has(id)) continue;
      seen.add(id);
      out.push(item);
      if (out.length >= 6) break;
    }
    return out;
  }, [movie?.recommendations, movie?.similar, activeMovieId]);

  const { enrichMovie: enrichSimilarRating } = useExternalRatingsMap(similarMovies);
  const ratedSimilarMovies = React.useMemo(
    () => similarMovies.map(enrichSimilarRating),
    [similarMovies, enrichSimilarRating]
  );

  const activeSimilar = React.useMemo(() => {
    if (ratedSimilarMovies.length === 0) return null;
    return (
      ratedSimilarMovies.find((f) => Number(f.tmdb_id || f.id) === activeSimilarId) ||
      ratedSimilarMovies[0]
    );
  }, [ratedSimilarMovies, activeSimilarId]);

  const activeSimilarIdNum = activeSimilar ? Number(activeSimilar.tmdb_id || activeSimilar.id) : 0;
  const activeSimilarGenres = activeSimilar ? getMovieGenreNames(activeSimilar) : [];
  const activeSimilarPoster = activeSimilar?.poster_path
    ? getTmdbImageUrl(activeSimilar.poster_path, "w500")
    : null;

  const formattedSavedAt = React.useMemo(() => {
    if (!savedTimestamp) return null;
    const d = new Date(savedTimestamp);
    return isNaN(d.getTime())
      ? null
      : d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  }, [savedTimestamp]);

  const handleSaveReviewClick = () => {
    if (draftDate && draftDate > getTodayIsoLocal()) {
      setDateError("Screening date cannot be in the future.");
      return;
    }
    setDateError(null);
    onSaveReview(draftDate || undefined);
    onNotify("Review saved", movie?.title);
  };

  const handleReminderSaveClick = () => {
    if (!draftRemindOn) {
      setReminderError(null);
      onReminderChange(null);
      onNotify("Reminder cleared", movie?.title);
      return;
    }
    if (draftRemindOn < getTodayIsoLocal()) {
      setReminderError("Pick today or a future date.");
      return;
    }
    setReminderError(null);
    onReminderChange(draftRemindOn);
    onNotify("Watch reminder set", draftRemindOn);
  };

  const renderRatingControls = (compact = false) => {
    if (ratingSystem === "thumbs") {
      return (
        <div className="inline-flex items-center gap-1.5">
          <button
            type="button"
            aria-label="Recommend film"
            aria-pressed={personalRating >= 6}
            onClick={() => {
              onRatingCommit(8);
              onNotify("Rated Liked", movie?.title);
            }}
            className={cn(
              "h-8 px-3 rounded-full inline-flex items-center gap-1.5 text-xs font-medium transition cursor-pointer",
              personalRating >= 6
                ? "bg-brand/15 text-brand"
                : "bg-foreground/[0.06] text-muted-foreground hover:text-foreground"
            )}
          >
            <ThumbsUp className="w-3.5 h-3.5" />
            <span>Liked</span>
          </button>
          <button
            type="button"
            aria-label="Do not recommend film"
            aria-pressed={personalRating > 0 && personalRating < 6}
            onClick={() => {
              onRatingCommit(3);
              onNotify("Rated Pass", movie?.title);
            }}
            className={cn(
              "h-8 px-3 rounded-full inline-flex items-center gap-1.5 text-xs font-medium transition cursor-pointer",
              personalRating > 0 && personalRating < 6
                ? "bg-rose-500/20 text-rose-500"
                : "bg-foreground/[0.06] text-muted-foreground hover:text-foreground"
            )}
          >
            <ThumbsDown className="w-3.5 h-3.5" />
            <span>Pass</span>
          </button>
        </div>
      );
    }
    if (ratingSystem === "stars5" && compact) {
      return (
        <div
          className="inline-flex items-center gap-0.5"
          onMouseLeave={() => setHoverRating(0)}
          role="group"
          aria-label="Star rating"
        >
          {[1, 2, 3, 4, 5].map((starIdx) => {
            const scoreVal = starIdx * 2;
            const active = (hoverRating || personalRating) >= scoreVal;
            return (
              <button
                key={starIdx}
                type="button"
                aria-label={`Rate ${starIdx} out of 5 stars`}
                aria-pressed={personalRating === scoreVal}
                onMouseEnter={() => setHoverRating(scoreVal)}
                onClick={() => {
                  onRatingCommit(scoreVal);
                  onNotify(`Rated ${starIdx} / 5`, movie?.title);
                }}
                className="w-7 h-7 rounded-full grid place-items-center transition-transform hover:scale-110 cursor-pointer"
              >
                <Star
                  className={cn(
                    "w-[18px] h-[18px] transition-colors",
                    active
                      ? "text-[#16A34A] fill-[#16A34A] dark:text-[#00C878] dark:fill-[#00C878]"
                      : "text-muted-foreground/60 hover:text-foreground/80"
                  )}
                />
              </button>
            );
          })}
        </div>
      );
    }
    return (
      <div
        className="flex flex-wrap items-center gap-1"
        onMouseLeave={() => setHoverRating(0)}
        role="group"
        aria-label="1 to 10 rating"
      >
        {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((num) => {
          const active = (hoverRating || personalRating) >= num;
          return (
            <button
              key={num}
              type="button"
              aria-label={`Rate ${num} out of 10`}
              aria-pressed={personalRating === num}
              onMouseEnter={() => setHoverRating(num)}
              onClick={() => {
                onRatingCommit(num);
                onNotify(`Rated ${num} / 10`, "Synced with Your Review & Log");
              }}
              className={cn(
                "w-8 h-8 rounded-full text-xs font-semibold tabular-nums transition-all cursor-pointer border",
                active
                  ? "bg-brand text-brand-foreground border-brand shadow-[0_0_14px_-4px_rgba(0,200,120,0.65)]"
                  : "bg-background border-[var(--divider)] text-muted-foreground hover:text-foreground hover:bg-interactive"
              )}
            >
              {num}
            </button>
          );
        })}
      </div>
    );
  };

  return (
    <div className="space-y-14 sm:space-y-16 pt-10 sm:pt-12 pb-6 sm:pb-8">
      {/* ==================================================================
          01 · THE STORY (12-col Asymmetric Split + Widescreen Still + Reception Panel)
         ================================================================== */}
      <section data-testid="section-the-story" aria-label="The Story">
        <div className="text-[11px] tracking-[0.14em] uppercase text-muted-foreground mb-10 flex items-center gap-3 tabular-nums">
          <span className="text-brand font-semibold">01</span>
          <span>THE STORY</span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start">
          {/* Left: Tagline Quote + Full Overview + Theme Pills */}
          <div className="lg:col-span-6 space-y-7">
            {movie?.tagline ? (
              <blockquote className="font-heading italic text-2xl sm:text-4xl font-semibold text-foreground leading-[1.2] tracking-[-0.02em]">
                &ldquo;{movie.tagline}&rdquo;
              </blockquote>
            ) : (
              <h2 className="font-heading text-2xl sm:text-4xl font-bold text-foreground leading-[1.15]">
                {movie?.title}
              </h2>
            )}

            {movie?.overview && (
              <p className="text-base sm:text-[17px] leading-[1.85] text-foreground/80 max-w-[58ch]">
                {movie.overview}
              </p>
            )}

            {themePills.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                {themePills.map((theme) => (
                  <span
                    key={theme}
                    className="px-3.5 py-1.5 rounded-full bg-card text-xs font-medium text-muted-foreground capitalize"
                  >
                    {theme}
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Right: Widescreen 21:10 Still Figure + Borderless Reception Panel */}
          <div className="lg:col-span-6 space-y-8">
            {stillUrlForStory && (
              <figure className="space-y-3">
                <button
                  type="button"
                  onClick={() => {
                    const idx = mediaList.findIndex((m) => m.category === "Stills");
                    if (idx >= 0) {
                      setMediaFilter("All");
                      setLightboxIndex(idx);
                    }
                  }}
                  aria-label="Inspect film still in lightbox"
                  className="group relative block aspect-[21/10] w-full rounded-2xl overflow-hidden bg-elevated shadow-[0_20px_50px_rgba(0,0,0,0.45)] cursor-pointer text-left"
                >
                  <ProxiedImage
                    src={stillUrlForStory}
                    alt={`${movie?.title} film still`}
                    loading="lazy"
                    className="w-full h-full object-cover object-[center_28%] transition-transform duration-700 group-hover:scale-[1.03]"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity"
                  />
                  <Maximize2
                    className="pointer-events-none absolute top-3.5 right-3.5 w-4 h-4 text-white opacity-0 group-hover:opacity-100 transition-opacity drop-shadow"
                    strokeWidth={1.7}
                  />
                </button>
                <figcaption className="text-[11px] text-muted-foreground">
                  Archival still frame · {movie?.title}
                  {movie?.release_date ? ` (${formatYear(movie.release_date)})` : ""}
                </figcaption>
              </figure>
            )}

            {/* Borderless Reception Panel + Docked Synced Personal Rating */}
            <div className="rounded-2xl bg-card overflow-hidden">
              <RatingDisplay sourceData={movie} variant="panel" className="p-6" />

              <div className="bg-elevated px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="text-[11px] font-medium tracking-[0.16em] uppercase text-foreground/80">
                    Your Rating
                  </span>
                  {personalRating > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        onClearRating();
                        onNotify("Rating cleared", movie?.title);
                      }}
                      title="Clear rating"
                      aria-label="Clear rating"
                      className="text-[11px] text-muted-foreground hover:text-foreground inline-flex items-center gap-1 cursor-pointer transition-colors"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Clear</span>
                    </button>
                  )}
                </div>
                {renderRatingControls(true)}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ==================================================================
          02 · WHERE TO WATCH (Horizontal 3-Column Tier Bar)
         ================================================================== */}
      <section data-testid="section-where-to-watch" aria-label="Where to Watch">
        <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2 mb-6">
          <div className="flex items-center gap-3 text-[11px] tracking-[0.14em] uppercase text-muted-foreground tabular-nums">
            <span className="text-brand font-semibold">02</span>
            <span>WHERE TO WATCH</span>
          </div>
          <span className="text-[11px] text-muted-foreground">
            Availability · {regionCode}
          </span>
        </div>

        {!hasProviders ? (
          <div className="rounded-2xl bg-card px-5 py-4 flex items-center gap-3 text-xs sm:text-sm text-muted-foreground">
            <Tv className="w-4 h-4 shrink-0 text-muted-foreground" />
            <span>
              No streaming, rental, or purchase listings are currently reported for {regionCode}.
            </span>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[
              { label: "Stream", items: flatrate },
              { label: "Rent", items: rent },
              { label: "Buy", items: buy },
            ].map((tier) => (
              <div
                key={tier.label}
                className="flex items-center justify-between gap-4 py-4 px-5 rounded-2xl bg-card min-h-[64px]"
              >
                <span className="text-[11px] font-medium tracking-[0.2em] uppercase text-muted-foreground shrink-0">
                  {tier.label}
                </span>
                <div className="flex flex-wrap gap-2 justify-end">
                  {tier.items.length > 0 ? (
                    tier.items.slice(0, 4).map((p: any) => {
                      const logoUrl = p.logo_path
                        ? getTmdbImageUrl(p.logo_path, "w92")
                        : null;
                      return (
                        <button
                          key={p.provider_id || p.provider_name}
                          type="button"
                          onClick={() =>
                            onNotify(
                              `${tier.label} on ${p.provider_name}`,
                              `${movie?.title} · ${regionCode}`
                            )
                          }
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-elevated hover:bg-[#16A34A]/15 hover:text-[#16A34A] dark:hover:bg-brand/15 dark:hover:text-brand text-xs font-medium text-foreground transition-colors cursor-pointer"
                        >
                          {logoUrl && (
                            <span className="w-4 h-4 rounded-full overflow-hidden shrink-0">
                              <ProxiedImage
                                src={logoUrl}
                                alt={p.provider_name}
                                loading="lazy"
                                className="w-full h-full object-cover"
                              />
                            </span>
                          )}
                          <span className="whitespace-nowrap">{p.provider_name}</span>
                        </button>
                      );
                    })
                  ) : (
                    <span className="text-xs text-muted-foreground/70">Unavailable</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* ==================================================================
          03 · PRINCIPAL CAST (6-Col Staggered 3:4 Portrait Grid)
         ================================================================== */}
      {(isLoadingDetails || fullCast.length > 0) && (
        <section data-testid="section-principal-cast" aria-label="Principal Cast">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-12">
            <div>
              <div className="text-[11px] tracking-[0.14em] uppercase text-muted-foreground mb-3 flex items-center gap-3 tabular-nums">
                <span className="text-brand font-semibold">03</span>
                <span>ENSEMBLE &amp; PERFORMANCE</span>
              </div>
              <h2 className="font-heading text-3xl sm:text-4xl font-bold text-foreground tracking-tight">
                Principal Cast
              </h2>
            </div>

            {(fullCast.length > 0 || fullCrew.length > 0) && (
              <button
                type="button"
                data-testid="view-all-cast-btn"
                onClick={() => {
                  setDrawerTab("cast");
                  setShowAllCredits(true);
                }}
                className="text-xs font-semibold tracking-wide text-brand hover:text-foreground transition-colors cursor-pointer self-start sm:self-auto"
              >
                Full Cast &amp; All Credits &rarr;
              </button>
            )}
          </div>

          {isLoadingDetails && fullCast.length === 0 ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-6">
              {Array.from({ length: 6 }).map((_, idx) => (
                <div key={idx} className={cn("space-y-3", idx % 2 === 1 && "lg:mt-6")}>
                  <div className="aspect-[3/4] rounded-2xl bg-card animate-pulse" />
                  <div className="h-3.5 w-2/3 rounded bg-card animate-pulse" />
                  <div className="h-3 w-1/2 rounded bg-card animate-pulse" />
                </div>
              ))}
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-6">
                {displayedCast.map((actor, idx) => {
                  const profileUrl = actor.profile_path
                    ? getTmdbImageUrl(actor.profile_path, "w342")
                    : null;
                  const cardContent = (
                    <div className={cn("group text-left", idx % 2 === 1 && "lg:mt-6")}>
                      <div className="relative aspect-[3/4] rounded-2xl overflow-hidden bg-gradient-to-b from-elevated to-card mb-3.5 shadow-[0_14px_36px_rgba(0,0,0,0.4)]">
                        <ProxiedImage
                          src={profileUrl}
                          alt={actor.name}
                          loading={idx < 6 ? "eager" : "lazy"}
                          className="w-full h-full object-cover object-top transition-transform duration-500 group-hover:scale-105"
                          fallback={
                            <div className="w-full h-full grid place-items-center bg-gradient-to-b from-elevated to-card">
                              <span className="font-heading text-2xl font-semibold tracking-widest text-foreground/40">
                                {getInitials(actor.name)}
                              </span>
                            </div>
                          }
                        />
                      </div>
                      <h3 className="text-sm font-semibold text-foreground group-hover:text-[#16A34A] dark:group-hover:text-brand transition-colors line-clamp-1">
                        {actor.name}
                      </h3>
                      {actor.character && (
                        <p className="italic text-xs sm:text-[13px] text-muted-foreground leading-snug line-clamp-1 mt-0.5">
                          {actor.character}
                        </p>
                      )}
                    </div>
                  );
                  return actor.id ? (
                    <Link key={`${actor.id}-${idx}`} href={`/person/${actor.id}`}>
                      {cardContent}
                    </Link>
                  ) : (
                    <div key={`${actor.name}-${idx}`}>{cardContent}</div>
                  );
                })}
              </div>

              {fullCast.length > 6 && (
                <div className="mt-10 flex justify-center sm:justify-start">
                  <button
                    type="button"
                    data-testid="toggle-full-cast-btn"
                    onClick={() => setShowAllCastGrid((p) => !p)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-card hover:bg-elevated text-xs font-medium text-foreground transition-colors cursor-pointer"
                  >
                    <span>
                      {showAllCastGrid
                        ? "Show Principal Six"
                        : `Expand Ensemble (${Math.min(fullCast.length, 18)} of ${fullCast.length})`}
                    </span>
                    {showAllCastGrid ? (
                      <ChevronUp className="w-3.5 h-3.5 text-muted-foreground" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5 text-muted-foreground" />
                    )}
                  </button>
                </div>
              )}
            </>
          )}
        </section>
      )}

      {/* ==================================================================
          04 · BEHIND THE FILM & TECHNICAL DOSSIER (12-Col 7/5 Split)
         ================================================================== */}
      {(primaryCraftCards.length > 0 || dossierRows.length > 0) && (
        <section
          data-testid="section-behind-the-film"
          aria-label="Behind the Film and Technical Dossier"
          className="grid grid-cols-1 lg:grid-cols-12 gap-14 lg:gap-16"
        >
          {/* Left 7 cols: Clickable Crew Role Cards */}
          <div className="lg:col-span-7 space-y-8">
            <div>
              <div className="text-[11px] tracking-[0.14em] uppercase text-muted-foreground mb-3 flex items-center gap-3 tabular-nums">
                <span className="text-brand font-semibold">04</span>
                <span>THE CRAFT</span>
              </div>
              <h2 className="font-heading text-3xl sm:text-4xl font-bold text-foreground tracking-tight">
                Behind the Film
              </h2>
            </div>

            {primaryCraftCards.length > 0 ? (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {primaryCraftCards.map((c) => (
                    <Link
                      key={c.key}
                      href={`/person/${c.id}`}
                      className="group text-left p-5 rounded-2xl bg-card hover:bg-elevated transition-colors block"
                    >
                      <span className="block text-[10px] font-medium tracking-[0.18em] uppercase text-muted-foreground mb-1.5">
                        {c.role}
                      </span>
                      <span className="inline-flex items-center gap-1.5 font-heading text-lg sm:text-xl font-semibold text-foreground group-hover:text-[#16A34A] dark:group-hover:text-brand transition-colors">
                        <span>{c.name}</span>
                        <ArrowUpRight
                          className="w-4 h-4 opacity-0 group-hover:opacity-100 transition-opacity shrink-0"
                          strokeWidth={1.7}
                        />
                      </span>
                    </Link>
                  ))}
                </div>

                {hasSecondaryCrew && (
                  <button
                    type="button"
                    data-testid="toggle-more-crew-btn"
                    onClick={() => setShowMoreCrew((p) => !p)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-card hover:bg-elevated text-xs font-medium text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                  >
                    <span>{showMoreCrew ? "Show Key Departments Only" : "Show Additional Departments"}</span>
                    {showMoreCrew ? (
                      <ChevronUp className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5" />
                    )}
                  </button>
                )}
              </>
            ) : (
              <p className="text-sm text-muted-foreground">Crew credits unavailable for this title.</p>
            )}
          </div>

          {/* Right 5 cols: Vertical Alternating Technical Dossier */}
          <div className="lg:col-span-5">
            <span className="block text-[11px] tracking-[0.14em] uppercase text-muted-foreground mb-6 lg:mt-1">
              TECHNICAL DOSSIER
            </span>
            {dossierRows.length > 0 && (
              <dl className="rounded-2xl bg-card overflow-hidden">
                {dossierRows.map((row, idx) => (
                  <div
                    key={row.label}
                    className={cn(
                      "py-3.5 px-5 flex items-baseline justify-between gap-4 text-xs sm:text-[13px]",
                      idx % 2 === 1 && "bg-foreground/[0.025]"
                    )}
                  >
                    <dt className="text-muted-foreground shrink-0">{row.label}</dt>
                    <dd className="text-foreground font-medium text-right tabular-nums">
                      {row.value}
                    </dd>
                  </div>
                ))}
              </dl>
            )}
          </div>
        </section>
      )}

      {/* ==================================================================
          05 · CINEMATIC MEDIA (Bento Grid + Filter Tabs + Lightbox)
         ================================================================== */}
      {mediaList.length > 0 && (
        <section data-testid="section-cinematic-media" aria-label="Cinematic Media">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 mb-10">
            <div>
              <div className="text-[11px] tracking-[0.14em] uppercase text-muted-foreground mb-3 flex items-center gap-3 tabular-nums">
                <span className="text-brand font-semibold">05</span>
                <span>VISUAL ARCHIVE</span>
              </div>
              <h2 className="font-heading text-3xl sm:text-4xl font-bold text-foreground tracking-tight">
                Cinematic Media
              </h2>
            </div>

            {availableMediaTabs.length > 1 && (
              <div
                role="tablist"
                aria-label="Media category"
                className="inline-flex p-1 rounded-full bg-card gap-1 self-start sm:self-auto"
              >
                {availableMediaTabs.map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    role="tab"
                    aria-selected={mediaFilter === tab}
                    data-testid={`media-tab-${tab.toLowerCase()}`}
                    onClick={() => setMediaFilter(tab)}
                    className={cn(
                      "px-4 py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer",
                      mediaFilter === tab
                        ? "bg-elevated text-foreground"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {tab}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredMedia
              .filter((m) => m.category !== "Posters")
              .map((item) => {
                const idx = filteredMedia.findIndex((f) => f.id === item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    data-testid={`media-tile-${idx}`}
                    onClick={() => setLightboxIndex(idx)}
                    className="group relative text-left rounded-2xl overflow-hidden bg-card aspect-video flex flex-col justify-between p-5 cursor-pointer shadow-[0_18px_46px_rgba(0,0,0,0.42)]"
                  >
                    {item.image && (
                      <div className="pointer-events-none absolute inset-0 overflow-hidden">
                        <ProxiedImage
                          src={item.image}
                          alt={item.title}
                          loading="lazy"
                          className="block w-full h-full object-cover object-center opacity-85 group-hover:scale-105 transition-transform duration-700"
                        />
                      </div>
                    )}
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/25 to-black/25"
                    />
                    <div className="relative z-10 flex items-center justify-between w-full">
                      <span className="text-[10px] font-medium tracking-[0.18em] uppercase px-3 py-1 rounded-full bg-black/55 backdrop-blur-md text-white">
                        {item.type}
                      </span>
                      {!item.isVideo && (
                        <Maximize2 className="w-4 h-4 text-white opacity-0 group-hover:opacity-100 transition-opacity" strokeWidth={1.7} />
                      )}
                    </div>
                    {item.isVideo && (
                      <div className="relative z-10 self-center my-auto w-12 h-12 rounded-full bg-white/20 backdrop-blur-md flex items-center justify-center text-white group-hover:scale-110 group-hover:bg-brand group-hover:text-brand-foreground transition-all">
                        <Play className="w-5 h-5 fill-current ml-0.5" strokeWidth={1.7} />
                      </div>
                    )}
                    <div className="relative z-10 mt-auto pt-4">
                      <h3 className="font-heading text-sm sm:text-base font-bold text-white leading-snug line-clamp-2">
                        {item.title}
                      </h3>
                      <p className="text-[11px] text-white/75 mt-1">{item.caption}</p>
                    </div>
                  </button>
                );
              })}
          </div>
          {filteredMedia.some((m) => m.category === "Posters") && (
            <div className="mt-5 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-5">
              {filteredMedia
                .filter((m) => m.category === "Posters")
                .map((item) => {
                  const idx = filteredMedia.findIndex((f) => f.id === item.id);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      data-testid={`media-tile-${idx}`}
                      onClick={() => setLightboxIndex(idx)}
                      className="group relative text-left rounded-2xl overflow-hidden bg-card aspect-[2/3] flex flex-col justify-between p-4 cursor-pointer shadow-[0_18px_46px_rgba(0,0,0,0.42)]"
                    >
                      {item.image && (
                        <div className="pointer-events-none absolute inset-0 overflow-hidden">
                          <ProxiedImage
                            src={item.image}
                            alt={item.title}
                            loading="lazy"
                            className="block w-full h-full object-cover object-top opacity-90 group-hover:scale-105 transition-transform duration-700"
                          />
                        </div>
                      )}
                      <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-black/90 via-transparent to-black/25" />
                      <span className="relative z-10 self-start text-[10px] font-medium tracking-[0.16em] uppercase px-2.5 py-1 rounded-full bg-black/55 backdrop-blur-md text-white">
                        {item.type}
                      </span>
                      <div className="relative z-10 mt-auto">
                        <h3 className="font-heading text-sm font-bold text-white leading-snug line-clamp-2">
                          {item.title}
                        </h3>
                      </div>
                    </button>
                  );
                })}
            </div>
          )}
        </section>
      )}

      {/* ==================================================================
          06 · YOUR REVIEW & LOG (Prominent 12-Col Editorial Log Card)
         ================================================================== */}
      <section
        data-testid="section-review-log"
        aria-label="Your Review and Log"
        className="rounded-2xl bg-card border border-[var(--divider)] p-6 sm:p-9 shadow-[0_24px_60px_-24px_rgba(0,0,0,0.65)]"
      >
        {(journalSyncError || reviewError) && (
          <div
            role="alert"
            className="mb-6 rounded-xl bg-rose-500/10 border border-rose-500/25 px-4 py-2.5 flex items-center gap-2 text-xs text-rose-400"
          >
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{journalSyncError || reviewError}</span>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-0 items-stretch">
          {/* Left 5 cols: Unified Dark Log Controls (zero nested grey boxes) */}
          <div className="lg:col-span-5 lg:pr-10 space-y-6">
            <div>
              <div className="text-[11px] font-semibold tracking-[0.14em] uppercase text-muted-foreground mb-2 flex items-center gap-2 tabular-nums">
                <span className="text-brand">06</span>
                <span>· Personal Log</span>
              </div>
              <h2 className="font-heading text-2xl sm:text-3xl font-bold text-foreground tracking-tight">
                Your Review &amp; Log
              </h2>
            </div>

            <div className="space-y-5">
              {/* Single Unified Status Segmented Control */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold tracking-[0.12em] uppercase text-muted-foreground">
                    Viewing Status
                  </span>
                  <span
                    className={cn(
                      "text-xs font-semibold",
                      hasLibraryEntry && isWatchedStatus(currentStatus)
                        ? "text-brand"
                        : "text-text-secondary"
                    )}
                  >
                    {!hasLibraryEntry
                      ? "Not Logged"
                      : isWatchedStatus(currentStatus)
                        ? "Watched"
                        : "Unwatched"}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-1 rounded-xl bg-background border border-[var(--divider)] p-1">
                  {STATUS_OPTIONS.map((opt) => {
                    const active =
                      hasLibraryEntry &&
                      (opt.value === "watched"
                        ? isWatchedStatus(currentStatus)
                        : !isWatchedStatus(currentStatus));
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        aria-pressed={active}
                        onClick={() => {
                          onStatusChange(opt.value);
                          onNotify(`Status: ${opt.label}`, movie?.title);
                        }}
                        className={cn(
                          "py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer",
                          active
                            ? opt.value === "watched"
                              ? "bg-brand/20 text-brand"
                              : "bg-primary text-primary-foreground"
                            : "text-muted-foreground hover:text-foreground hover:bg-elevated"
                        )}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Logged Date */}
              <div>
                <label
                  htmlFor="log-date-input"
                  className="block text-[11px] font-semibold tracking-[0.12em] uppercase text-muted-foreground mb-2"
                >
                  Logged Date
                </label>
                <div className="relative flex items-center">
                  <Calendar
                    className="w-4 h-4 text-muted-foreground absolute left-3.5 pointer-events-none"
                    strokeWidth={1.7}
                  />
                  <input
                    id="log-date-input"
                    type="date"
                    max={getTodayIsoLocal()}
                    value={draftDate}
                    onChange={(e) => {
                      const next = e.target.value;
                      setDraftDate(next);
                      if (next && next > getTodayIsoLocal()) {
                        setDateError("Cannot be in the future.");
                      } else {
                        setDateError(null);
                        onWatchedDateChange(next);
                        if (next) onNotify("Log date updated", next);
                      }
                    }}
                    className="w-full h-10 rounded-xl bg-background border border-[var(--divider)] pl-10 pr-4 text-xs sm:text-[13px] font-medium text-foreground tabular-nums focus:outline-none focus:border-brand focus:ring-1 focus:ring-brand/40 transition-colors"
                  />
                </div>
                {dateError && <p className="text-[11px] text-rose-400 mt-1.5">{dateError}</p>}
              </div>

              {/* Watch Reminder */}
              <div>
                <label
                  htmlFor="log-reminder-input"
                  className="block text-[11px] font-semibold tracking-[0.12em] uppercase text-muted-foreground mb-2"
                >
                  Remind Me To Watch
                </label>
                <div className="flex items-center gap-2">
                  <div className="relative flex-1 flex items-center">
                    <Bell
                      className="w-4 h-4 text-muted-foreground absolute left-3.5 pointer-events-none"
                      strokeWidth={1.7}
                    />
                    <input
                      id="log-reminder-input"
                      type="date"
                      min={getTodayIsoLocal()}
                      value={draftRemindOn}
                      onChange={(e) => setDraftRemindOn(e.target.value)}
                      className="w-full h-10 rounded-xl bg-background border border-[var(--divider)] pl-10 pr-3 text-xs sm:text-[13px] font-medium text-foreground tabular-nums focus:outline-none focus:border-brand focus:ring-1 focus:ring-brand/40 transition-colors"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleReminderSaveClick}
                    className="h-10 px-4 rounded-xl bg-interactive hover:bg-elevated border border-[var(--divider)] text-xs font-semibold text-foreground cursor-pointer shrink-0 transition-colors"
                  >
                    {draftRemindOn ? "Set" : "Clear"}
                  </button>
                </div>
                {reminderError ? (
                  <p className="text-[11px] text-rose-400 mt-1.5">{reminderError}</p>
                ) : (
                  !draftRemindOn && (
                    <button
                      type="button"
                      onClick={() => {
                        const tmr = getDefaultTomorrowIso();
                        setDraftRemindOn(tmr);
                        onReminderChange(tmr);
                        onNotify("Watch reminder set", tmr);
                      }}
                      className="mt-2 text-xs font-medium text-brand hover:underline cursor-pointer"
                    >
                      Quick set for tomorrow
                    </button>
                  )
                )}
              </div>

              {/* Personal Rating 1–10 (synced with 01 · THE STORY) */}
              <div>
                <div className="flex items-center justify-between mb-2.5">
                  <span className="text-[11px] font-semibold tracking-[0.12em] uppercase text-muted-foreground">
                    Personal Rating
                  </span>
                  <span className="text-xs font-bold text-brand tabular-nums">
                    {personalRating > 0 ? `${personalRating} / 10` : "Unrated"}
                  </span>
                </div>
                {renderRatingControls(false)}
              </div>
            </div>
          </div>

          {/* Right 7 cols: Calm Border-Separated Editorial Review Canvas (zero grey slab box) */}
          <div className="lg:col-span-7 pt-8 border-t lg:pt-0 lg:border-t-0 lg:border-l border-[var(--divider)] lg:pl-10 flex flex-col justify-center">
            {isEditingReview ? (
              <div className="space-y-4 w-full">
                <label
                  htmlFor="personal-movie-review"
                  className="block text-[11px] font-semibold tracking-[0.12em] uppercase text-muted-foreground"
                >
                  Write Your Review
                </label>
                <textarea
                  id="personal-movie-review"
                  rows={6}
                  value={personalReview}
                  onChange={(e) => onReviewChange(e.target.value)}
                  placeholder={`Share your thoughts on ${movie?.title}...`}
                  className="w-full rounded-xl bg-background border border-[var(--divider)] p-4 sm:p-5 text-sm leading-relaxed text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-brand focus:ring-1 focus:ring-brand/40 resize-y transition-colors"
                />
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    disabled={isSavingReview}
                    onClick={handleSaveReviewClick}
                    className="h-10 px-5 rounded-full bg-brand text-brand-foreground text-xs font-bold cursor-pointer disabled:opacity-60 hover:brightness-110 transition"
                  >
                    {isSavingReview ? "Saving..." : "Save Review"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsEditingReview(false)}
                    className="h-10 px-4 rounded-full bg-interactive hover:bg-elevated text-xs font-semibold text-foreground cursor-pointer transition-colors"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : personalReview.trim() ? (
              <div className="space-y-5 w-full">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="text-xs font-medium text-muted-foreground tabular-nums">
                    {watchedDate
                      ? `Logged on ${watchedDate}`
                      : formattedSavedAt
                        ? `Updated ${formattedSavedAt}`
                        : "Personal note"}
                  </span>
                  <div className="flex items-center gap-4">
                    <button
                      type="button"
                      onClick={() => setIsEditingReview(true)}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-text-secondary hover:text-foreground cursor-pointer transition-colors"
                    >
                      <Edit3 className="w-3.5 h-3.5" strokeWidth={1.7} />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onClearReview();
                        onNotify("Review deleted", movie?.title);
                      }}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-text-secondary hover:text-rose-400 cursor-pointer transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" strokeWidth={1.7} />
                      <span>Delete</span>
                    </button>
                  </div>
                </div>
                <p className="font-heading text-lg sm:text-xl font-medium leading-[1.6] text-foreground max-w-[56ch]">
                  {personalReview.trim()}
                </p>
              </div>
            ) : (
              <div className="py-6 sm:py-10 flex flex-col sm:flex-row sm:items-center justify-between gap-6 w-full">
                <div className="space-y-2 max-w-md">
                  <p className="font-heading text-xl sm:text-2xl font-bold text-foreground tracking-tight">
                    No review logged for {movie?.title} yet.
                  </p>
                  <p className="text-sm text-text-secondary leading-relaxed">
                    Record a brief impression alongside your watch date to remember why this film stayed with you.
                  </p>
                </div>
                <button
                  type="button"
                  data-testid="write-review-btn"
                  onClick={() => setIsEditingReview(true)}
                  className="h-10 px-6 rounded-full bg-primary text-primary-foreground text-xs font-bold hover:opacity-90 cursor-pointer shrink-0 transition"
                >
                  Write Review
                </button>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* ==================================================================
          07 · IF [TITLE] RESONATED (Interactive Spotlight + Numbered Index)
         ================================================================== */}
      {similarMovies.length > 0 && activeSimilar && (
        <section
          id="similars"
          data-testid="section-resonated"
          aria-label={`If ${movie?.title} Resonated`}
          className="scroll-mt-24"
        >
          <div className="text-[11px] tracking-[0.14em] uppercase text-muted-foreground mb-3 flex items-center gap-3 tabular-nums">
            <span className="text-brand font-semibold">07</span>
            <span>CURATED DISCOVERY</span>
          </div>
          <h2 className="font-heading text-3xl sm:text-4xl font-bold text-foreground tracking-tight mb-12">
            If {movie?.title} Resonated
          </h2>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
            {/* Left 7 cols: Active Spotlight */}
            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-12 gap-7 items-center">
              <button
                type="button"
                onClick={() => onOpenMovie(activeSimilar)}
                className="sm:col-span-5 relative aspect-[2/3] w-full rounded-2xl overflow-hidden bg-elevated group cursor-pointer text-left shadow-[0_20px_50px_rgba(0,0,0,0.55)]"
              >
                <ProxiedImage
                  src={activeSimilarPoster}
                  alt={activeSimilar.title}
                  loading="lazy"
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                  fallback={
                    <div className="w-full h-full grid place-items-center text-muted-foreground">
                      <Film className="w-8 h-8 opacity-40" />
                    </div>
                  }
                />
              </button>

              <div className="sm:col-span-7 space-y-4">
                <span className="text-[10px] font-semibold tracking-[0.22em] uppercase text-brand">
                  WHY IT CONNECTS
                </span>
                <h3
                  data-testid="spotlight-title"
                  className="font-heading text-2xl sm:text-3xl font-bold text-foreground leading-tight"
                >
                  {activeSimilar.title}
                </h3>
                <p className="text-xs text-muted-foreground tabular-nums">
                  {formatYear(activeSimilar.release_date) || "Film"}
                  {activeSimilar.original_language && LANG_NAME_MAP[activeSimilar.original_language]
                    ? ` · ${LANG_NAME_MAP[activeSimilar.original_language]}`
                    : ""}
                  {activeSimilarGenres[0] ? ` · ${activeSimilarGenres[0]}` : ""}
                </p>
                <p className="text-sm leading-relaxed text-foreground/80 line-clamp-4">
                  {buildConnectionRationale(movie, activeSimilar)}
                </p>
                <div className="pt-2 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => onOpenMovie(activeSimilar)}
                    className="inline-flex items-center gap-2 h-10 px-5 rounded-full bg-foreground text-background text-xs font-semibold cursor-pointer hover:opacity-90 transition"
                  >
                    <span>Open Film Page</span>
                    <ArrowUpRight className="w-3.5 h-3.5" strokeWidth={1.8} />
                  </button>

                  {/* Borderless Icon-Only Quick Actions on Spotlight */}
                  <button
                    type="button"
                    aria-pressed={Boolean(watchlistMap[activeSimilarIdNum])}
                    aria-label={
                      watchlistMap[activeSimilarIdNum]
                        ? `Remove ${activeSimilar.title} from Watchlist`
                        : `Add ${activeSimilar.title} to Watchlist`
                    }
                    title={watchlistMap[activeSimilarIdNum] ? "In Watchlist" : "Add to Watchlist"}
                    onClick={() => onToggleWatchlist(activeSimilar)}
                    className={cn(
                      "w-10 h-10 bg-transparent border-0 shadow-none grid place-items-center transition-transform hover:scale-110 cursor-pointer",
                      watchlistMap[activeSimilarIdNum]
                        ? "text-brand"
                        : "text-foreground/70 hover:text-foreground"
                    )}
                  >
                    {watchlistMap[activeSimilarIdNum] ? (
                      <BookmarkCheck className="w-5 h-5 stroke-[1.9] fill-current/20" />
                    ) : (
                      <Bookmark className="w-5 h-5 stroke-[1.7]" />
                    )}
                  </button>

                  <button
                    type="button"
                    aria-pressed={Boolean(libraryMap[activeSimilarIdNum]?.is_favorite)}
                    aria-label={
                      libraryMap[activeSimilarIdNum]?.is_favorite
                        ? `Unfavorite ${activeSimilar.title}`
                        : `Favorite ${activeSimilar.title}`
                    }
                    title={
                      libraryMap[activeSimilarIdNum]?.is_favorite ? "Favorited" : "Add to Favorites"
                    }
                    onClick={() => onToggleFavorite(activeSimilar)}
                    className={cn(
                      "w-10 h-10 bg-transparent border-0 shadow-none grid place-items-center transition-transform hover:scale-110 cursor-pointer",
                      libraryMap[activeSimilarIdNum]?.is_favorite
                        ? "text-rose-500"
                        : "text-foreground/70 hover:text-rose-400"
                    )}
                  >
                    <Heart
                      className={cn(
                        "w-5 h-5 stroke-[1.7]",
                        libraryMap[activeSimilarIdNum]?.is_favorite && "fill-rose-500"
                      )}
                    />
                  </button>
                </div>
              </div>
            </div>

            {/* Right 5 cols: Numbered Interactive Editorial Index */}
            <div className="lg:col-span-5 space-y-2">
              {ratedSimilarMovies.map((film, idx) => {
                const fid = Number(film.tmdb_id || film.id);
                const isSelected = fid === activeSimilarIdNum;
                const fGenre = getMovieGenreNames(film)[0];
                const fExt = getVerifiedExternalRatings(film).primary;
                return (
                  <button
                    key={fid}
                    type="button"
                    data-testid={`similar-index-row-${idx}`}
                    aria-pressed={isSelected}
                    onClick={() => setActiveSimilarId(fid)}
                    onDoubleClick={() => onOpenMovie(film)}
                    className={cn(
                      "w-full text-left py-4 px-5 rounded-2xl flex items-center justify-between gap-4 transition-colors cursor-pointer",
                      isSelected ? "bg-elevated" : "bg-card/65 hover:bg-card"
                    )}
                  >
                    <div className="flex items-baseline gap-4 min-w-0">
                      <span
                        className={cn(
                          "text-xs font-semibold tabular-nums shrink-0",
                          isSelected
                            ? "text-brand"
                            : "text-muted-foreground"
                        )}
                      >
                        {String(idx + 1).padStart(2, "0")}
                      </span>
                      <div className="min-w-0">
                        <div className="font-heading text-base sm:text-lg font-semibold text-foreground leading-tight truncate">
                          {film.title}
                        </div>
                        <div className="text-[11px] text-muted-foreground mt-0.5 tabular-nums truncate">
                          {formatYear(film.release_date) || "Film"}
                          {fGenre ? ` · ${fGenre}` : ""}
                        </div>
                      </div>
                    </div>
                    {fExt && (
                      <span
                        title={`${fExt.source} rating (10-point scale)`}
                        className="inline-flex items-center gap-1 text-xs text-muted-foreground tabular-nums shrink-0"
                      >
                        <span>{fExt.shortLabel}</span>
                        <span className="font-semibold text-foreground">{fExt.formatted}</span>
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* ==================================================================
          RIGHT-SIDE SLIDE-OVER DRAWER: FULL CAST & ALL CREDITS
         ================================================================== */}
      {showAllCredits && (
        <div
          data-testid="credits-slideover-drawer"
          role="dialog"
          aria-modal="true"
          aria-label="Full Cast and Credits"
          className="fixed inset-0 z-[60] bg-black/75 backdrop-blur-md flex justify-end"
          onClick={() => setShowAllCredits(false)}
        >
          <div
            className="w-full max-w-lg bg-card h-full overflow-y-auto p-7 sm:p-9 space-y-6 shadow-[0_0_80px_rgba(0,0,0,0.85)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <span className="text-[10px] font-semibold tracking-[0.2em] uppercase text-brand">
                  {movie?.title}
                  {movie?.release_date ? ` (${formatYear(movie.release_date)})` : ""}
                </span>
                <h3 className="font-heading text-2xl sm:text-3xl font-bold text-foreground mt-1">
                  Full Cast &amp; Credits
                </h3>
              </div>
              <button
                type="button"
                aria-label="Close credits drawer"
                onClick={() => setShowAllCredits(false)}
                className="w-9 h-9 rounded-full bg-elevated hover:bg-accent flex items-center justify-center text-muted-foreground hover:text-foreground cursor-pointer shrink-0 transition-colors"
              >
                <X className="w-4 h-4" strokeWidth={1.7} />
              </button>
            </div>

            <div role="tablist" className="inline-flex p-1 rounded-full bg-elevated gap-1">
              <button
                type="button"
                role="tab"
                aria-selected={drawerTab === "cast"}
                onClick={() => setDrawerTab("cast")}
                className={cn(
                  "px-4 py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer",
                  drawerTab === "cast"
                    ? "bg-card text-foreground"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                Cast ({fullCast.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={drawerTab === "crew"}
                onClick={() => setDrawerTab("crew")}
                className={cn(
                  "px-4 py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer",
                  drawerTab === "crew"
                    ? "bg-card text-foreground"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                Crew ({fullCrew.length})
              </button>
            </div>

            {drawerTab === "cast" ? (
              <div className="space-y-2">
                {fullCast.slice(0, drawerCastLimit).map((c, idx) => (
                  <Link
                    key={`dr-cast-${c.id}-${idx}`}
                    href={c.id ? `/person/${c.id}` : "#"}
                    onClick={() => setShowAllCredits(false)}
                    className="w-full py-3 px-4 rounded-xl bg-elevated/60 hover:bg-elevated flex items-baseline justify-between gap-4 text-sm hover:text-[#16A34A] dark:hover:text-brand transition-colors"
                  >
                    <span className="font-medium text-foreground truncate">{c.name}</span>
                    {c.character && (
                      <span className="text-xs text-muted-foreground text-right truncate max-w-[50%]">
                        {c.character}
                      </span>
                    )}
                  </Link>
                ))}
                {drawerCastLimit < fullCast.length && (
                  <button
                    type="button"
                    onClick={() => setDrawerCastLimit((n) => n + 48)}
                    className="w-full mt-2 py-2.5 rounded-full bg-elevated hover:bg-accent text-xs font-semibold text-foreground cursor-pointer transition-colors"
                  >
                    Load More Cast ({fullCast.length - drawerCastLimit} remaining)
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-6">
                {groupedCrew.map((group) => (
                  <div key={`dr-grp-${group.key}`} className="space-y-2">
                    <h4 className="text-[10px] font-semibold tracking-[0.2em] uppercase text-brand">
                      {group.role} ({group.members.length})
                    </h4>
                    {group.members.map((m, idx) => (
                      <Link
                        key={`dr-crew-${group.key}-${m.id}-${idx}`}
                        href={`/person/${m.id}`}
                        onClick={() => setShowAllCredits(false)}
                        className="w-full py-3 px-4 rounded-xl bg-elevated/60 hover:bg-elevated flex items-baseline justify-between gap-4 text-sm transition-colors"
                      >
                        <span className="font-medium text-foreground truncate">{m.name}</span>
                        <span className="text-xs text-muted-foreground text-right truncate max-w-[48%]">
                          {m.jobs.join(" · ")}
                        </span>
                      </Link>
                    ))}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================================================================
          FULL-SCREEN BORDERLESS CINEMA LIGHTBOX
         ================================================================== */}
      {activeLightboxItem && lightboxIndex !== null && (
        <div
          data-testid="cinema-lightbox"
          role="dialog"
          aria-modal="true"
          aria-label={activeLightboxItem.title}
          className="fixed inset-0 z-[60] bg-black/90 backdrop-blur-xl flex items-center justify-center p-4 sm:p-8"
          onClick={() => setLightboxIndex(null)}
        >
          <div
            className="w-full max-w-5xl rounded-3xl bg-[#10120F] overflow-hidden shadow-[0_32px_100px_rgba(0,0,0,0.9)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-6 py-4">
              <div className="flex items-center gap-2.5 text-xs font-medium text-white min-w-0">
                <Film className="w-4 h-4 text-brand shrink-0" strokeWidth={1.7} />
                <span className="truncate">{activeLightboxItem.title}</span>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <span className="text-[11px] text-white/60 tabular-nums">
                  {lightboxIndex + 1} / {filteredMedia.length}
                </span>
                <button
                  type="button"
                  aria-label="Close lightbox"
                  onClick={() => setLightboxIndex(null)}
                  className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer"
                >
                  <X className="w-4 h-4" strokeWidth={1.7} />
                </button>
              </div>
            </div>

            <div className="relative aspect-video w-full bg-black flex items-center justify-center overflow-hidden">
              {activeLightboxItem.isVideo && activeLightboxItem.youtubeKey ? (
                <iframe
                  title={activeLightboxItem.title}
                  src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(
                    activeLightboxItem.youtubeKey
                  )}?autoplay=1&rel=0&modestbranding=1`}
                  allow="autoplay; encrypted-media; fullscreen"
                  allowFullScreen
                  className="w-full h-full border-0"
                />
              ) : (
                <ProxiedImage
                  src={activeLightboxItem.image}
                  alt={activeLightboxItem.title}
                  className="w-full h-full object-contain"
                />
              )}

              {filteredMedia.length > 1 && (
                <>
                  <button
                    type="button"
                    aria-label="Previous media"
                    onClick={() =>
                      setLightboxIndex((i) => ((i ?? 0) - 1 + filteredMedia.length) % filteredMedia.length)
                    }
                    className="absolute left-4 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/65 hover:bg-black/85 backdrop-blur-md flex items-center justify-center text-white cursor-pointer"
                  >
                    <ChevronLeft className="w-5 h-5" strokeWidth={1.7} />
                  </button>
                  <button
                    type="button"
                    aria-label="Next media"
                    onClick={() => setLightboxIndex((i) => ((i ?? 0) + 1) % filteredMedia.length)}
                    className="absolute right-4 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/65 hover:bg-black/85 backdrop-blur-md flex items-center justify-center text-white cursor-pointer"
                  >
                    <ChevronRight className="w-5 h-5" strokeWidth={1.7} />
                  </button>
                </>
              )}
            </div>

            <div className="px-6 py-3.5 flex items-center justify-between gap-4 text-[11px] text-white/60">
              <span>{activeLightboxItem.caption}</span>
              <span className="uppercase tracking-widest hidden sm:inline">ESC to close</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
