"use client";

import * as React from "react";
import {
  ArrowUpRight,
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Film,
  Globe,
  Heart,
  Shuffle,
  Sparkles,
  Star,
  Zap,
} from "lucide-react";
import {
  CINEMA_REGIONS,
  MOODS,
  getGenres,
  getLangLabel,
} from "@/components/discover/discover-cinema-shared";
import { getTmdbImageUrl } from "@/lib/image-util";
import { getCompositeKey, isTvSeries } from "@/lib/media-identity";
import { getVerifiedExternalRatings } from "@/lib/external-ratings";
import { cn, formatYear } from "@/lib/utils";
import type { Movie } from "@/types";

export type StageMode = "mood" | "surprise" | "genre" | "cinema" | "quick";
export type QuickPromptId = "unexpected" | "under_2h" | "hidden_gem";

export interface DiscoverCinemaStageProps {
  items: Movie[];
  isLoading: boolean;
  isTvMode: boolean;
  showTvBlocked: boolean;
  tvUnavailableMessage?: string | null;
  contentType: "everything" | "movie" | "tv";
  onChangeContentType?: (type: "everything" | "movie" | "tv") => void;
  mode: StageMode;
  onChangeMode: (mode: StageMode) => void;
  selectedMood: (typeof MOODS)[number];
  onSelectMood: (mood: (typeof MOODS)[number]) => void;
  activeGenreOptions: { id: string; label: string }[];
  activeGenre: { id: string; label: string };
  onSelectGenre: (genre: { id: string; label: string }) => void;
  selectedCinema: (typeof CINEMA_REGIONS)[number];
  onSelectCinema: (region: (typeof CINEMA_REGIONS)[number]) => void;
  quickPrompt: QuickPromptId;
  onSelectQuickPrompt: (prompt: QuickPromptId) => void;
  surpriseGenre: string;
  onChangeSurpriseGenre: (val: string) => void;
  surpriseLang: string;
  onChangeSurpriseLang: (val: string) => void;
  surpriseMinRating: number;
  onChangeSurpriseMinRating: (val: number) => void;
  surpriseLoading: boolean;
  onSpinSurprise: () => void;
  contextEyebrow: string;
  contextNote: string;
  watchlistMap: Record<string, Movie>;
  libraryMap: Record<string, Movie>;
  onOpenDetail: (movie: Movie) => void;
  onToggleWatchlist: (movie: Movie) => void;
  onToggleFavorite: (movie: Movie) => void;
}

function formatDuration(movie: Movie): string {
  if (isTvSeries(movie)) {
    const s = (movie as any).number_of_seasons;
    const e = (movie as any).number_of_episodes;
    if (s && e) return `${s}S · ${e} Eps`;
    if (s) return `${s} Season${s > 1 ? "s" : ""}`;
    return "Series";
  }
  if (typeof movie.runtime === "number" && movie.runtime > 0) {
    return `${movie.runtime} min`;
  }
  return "Feature";
}

function getHeroBackdrop(movie: Movie): string | null {
  return (
    (movie.backdrop_path ? getTmdbImageUrl(movie.backdrop_path, "w1280") : null) ||
    (movie.poster_path ? getTmdbImageUrl(movie.poster_path, "w780") : null)
  );
}

function getPoster(movie: Movie): string | null {
  return (
    (movie.poster_path ? getTmdbImageUrl(movie.poster_path, "w500") : null) ||
    (movie.backdrop_path ? getTmdbImageUrl(movie.backdrop_path, "w780") : null)
  );
}

/**
 * Full-Width Screening Room + Interactive Perspective Poster Deck.
 * - All 5 mode tabs (Mood, Surprise, Genre, Cinema, Quick Pick) span 100% width evenly.
 * - All Mood / Genre / Cinema / Quick Pick sub-controls span 100% width evenly.
 * - Below: A single panoramic w1280 backdrop canvas with a sculpted, interactive 5-poster
 *   perspective carousel embedded cleanly on the right (distinct from Trending & World Cinema).
 */
export function DiscoverCinemaStage({
  items,
  isLoading,
  isTvMode,
  showTvBlocked,
  tvUnavailableMessage,
  contentType,
  onChangeContentType,
  mode,
  onChangeMode,
  selectedMood,
  onSelectMood,
  activeGenreOptions,
  activeGenre,
  onSelectGenre,
  selectedCinema,
  onSelectCinema,
  quickPrompt,
  onSelectQuickPrompt,
  surpriseGenre,
  onChangeSurpriseGenre,
  surpriseLang,
  onChangeSurpriseLang,
  surpriseMinRating,
  onChangeSurpriseMinRating,
  surpriseLoading,
  onSpinSurprise,
  contextEyebrow,
  contextNote,
  watchlistMap,
  libraryMap,
  onOpenDetail,
  onToggleWatchlist,
  onToggleFavorite,
}: DiscoverCinemaStageProps) {
  const deck = items.slice(0, 5);
  const [activeIdx, setActiveIdx] = React.useState(0);
  const [failedImages, setFailedImages] = React.useState<Record<string, boolean>>({});
  const stageKey = deck.map((m) => getCompositeKey(m)).join("|");

  React.useEffect(() => {
    setActiveIdx(0);
    if (typeof window === "undefined") return;
    for (const item of deck) {
      const h = getHeroBackdrop(item);
      if (h) {
        const img = new window.Image();
        img.decoding = "async";
        img.src = h;
      }
      const p = getPoster(item);
      if (p) {
        const img = new window.Image();
        img.decoding = "async";
        img.src = p;
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stageKey]);

  const safeIdx = deck.length > 0 ? Math.min(activeIdx, deck.length - 1) : 0;
  const activeItem = deck[safeIdx] || null;
  const activeKey = activeItem ? getCompositeKey(activeItem) : "";
  const activeInWatchlist = Boolean(activeKey && watchlistMap[activeKey]);
  const activeInFavorite = Boolean(activeKey && libraryMap[activeKey]?.is_favorite);
  const activeImdb = activeItem ? getVerifiedExternalRatings(activeItem).imdb : null;
  const activeHeroSrc = activeItem ? getHeroBackdrop(activeItem) : null;

  const stepDeck = React.useCallback(
    (delta: number) => {
      if (deck.length <= 1) return;
      setActiveIdx((prev) => (prev + delta + deck.length) % deck.length);
    },
    [deck.length]
  );

  const handleStageKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowRight") {
      e.preventDefault();
      stepDeck(1);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      stepDeck(-1);
    }
  };

  const modes: { id: StageMode; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: "mood", label: "Mood", icon: Sparkles },
    { id: "surprise", label: "Surprise", icon: Shuffle },
    { id: "genre", label: "Genre", icon: Film },
    { id: "cinema", label: "Cinema", icon: Globe },
    { id: "quick", label: "Quick Pick", icon: Zap },
  ];

  const markImgFailed = (id: string) => {
    setFailedImages((prev) => (prev[id] ? prev : { ...prev, [id]: true }));
  };

  // Circular offset so active poster sits in slot 0 (center-front) of the 3D fan
  const getRelativeOffset = (idx: number) => {
    const n = deck.length;
    if (n <= 1) return 0;
    let diff = idx - safeIdx;
    if (diff > n / 2) diff -= n;
    if (diff < -n / 2) diff += n;
    return diff;
  };

  return (
    <section
      aria-label="Your Next Movie Starts Here"
      data-testid="discover-cinema-stage"
      className="pt-1 sm:pt-2 w-full"
    >
      {/* ── Editorial Title & Content Type Underline Switch ── */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5">
        <div className="min-w-0">
          <div className="flex items-center gap-2.5 text-[10.5px] font-semibold uppercase tracking-[0.22em] text-[#8A949E] mb-2">
            <span className="inline-block h-1.5 w-1.5 rounded-full bg-[#00C878]" />
            <span>{contextEyebrow}</span>
            {deck.length > 0 && (
              <>
                <span className="opacity-35">·</span>
                <span className="tabular-nums text-[#C8CDD4]">
                  {String(safeIdx + 1).padStart(2, "0")} / {String(deck.length).padStart(2, "0")}
                </span>
              </>
            )}
          </div>
          <h2 className="font-heading text-[28px] sm:text-[36px] font-extrabold tracking-[-0.025em] text-[#F4F5F7] leading-[1.06]">
            {isTvMode ? "Your Next Series " : "Your Next Movie "}
            <span className="font-serif italic font-normal text-[31px] sm:text-[42px] text-[#E6ECE9]/90">
              Starts Here
            </span>
          </h2>
          <p className="mt-1.5 text-xs sm:text-[13px] text-[#8D969E] max-w-2xl">
            {contextNote}
          </p>
        </div>

        {onChangeContentType && (
          <div
            role="tablist"
            aria-label="Content Type"
            className="inline-flex self-start sm:self-end items-center gap-6 shrink-0"
          >
            {[
              { id: "everything" as const, label: "All" },
              { id: "movie" as const, label: "Movies" },
              { id: "tv" as const, label: "Series" },
            ].map((opt) => {
              const active = contentType === opt.id;
              return (
                <button
                  key={opt.id}
                  role="tab"
                  aria-selected={active}
                  data-testid={`content-type-${opt.id}`}
                  type="button"
                  onClick={() => onChangeContentType(opt.id)}
                  className={cn(
                    "relative pb-2 text-xs sm:text-[13px] font-semibold tracking-wide transition-colors cursor-pointer whitespace-nowrap border-b-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#00C878]",
                    active
                      ? "text-[#F4F5F7] border-[#00C878]"
                      : "text-[#8D969E] border-transparent hover:text-[#E5E7EB]"
                  )}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {showTvBlocked ? (
        <div
          data-testid="tv-credentials-notice"
          className="rounded-3xl bg-[#111514] p-8 sm:p-10 text-center space-y-3"
        >
          <p className="text-[11px] font-medium uppercase tracking-[0.22em] text-[#8D969E]">
            Live TV Series Data Unavailable
          </p>
          <h3 className="font-heading text-xl font-semibold text-[#F4F5F7]">
            Direct TMDB Credentials Required
          </h3>
          <p className="text-sm text-[#8D969E] max-w-xl mx-auto">
            {tvUnavailableMessage ||
              "Live TV Series discovery requires TMDB_API_KEY or TMDB_READ_ACCESS_TOKEN on the server."}
          </p>
          {onChangeContentType && (
            <button
              type="button"
              onClick={() => onChangeContentType("movie")}
              className="mt-2 rounded-full bg-[#F4F5F7] px-5 py-2 text-xs font-bold text-[#0A0B0F] cursor-pointer"
            >
              Browse Movies
            </button>
          )}
        </div>
      ) : (
        <>
          {/* ── Full-Width Balanced 5-Mode Bar (spans entire screen edge-to-edge) ── */}
          <div className="mb-5 w-full space-y-3.5">
            <div
              role="tablist"
              aria-label="Discovery curation mode"
              data-testid="stage-mode-bar"
              className="w-full flex overflow-x-auto no-scrollbar sm:grid sm:grid-cols-5 border-b border-white/[0.08]"
            >
              {modes.map((m) => {
                const Icon = m.icon;
                const active = mode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    data-testid={`stage-mode-${m.id}`}
                    onClick={() => onChangeMode(m.id)}
                    className={cn(
                      "relative flex-none sm:flex-1 inline-flex items-center justify-center gap-2 px-4 sm:px-3 py-3 text-[13px] font-semibold whitespace-nowrap border-b-2 -mb-[1px] transition-colors motion-reduce:transition-none cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#00C878]",
                      active
                        ? "text-[#F4F5F7] border-[#00C878]"
                        : "text-[#8D969E] border-transparent hover:text-[#E5E7EB]"
                    )}
                  >
                    <Icon
                      className={cn(
                        "h-3.5 w-3.5 shrink-0 transition-colors",
                        active ? "text-[#00C878]" : "text-[#6E7780]"
                      )}
                    />
                    <span>{m.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Full-Width Balanced Sub-Rail (evenly distributed across 100% width) */}
            <div className="min-h-[38px] w-full flex items-center" data-testid="stage-sub-bar">
              {mode === "mood" && (
                <div className="w-full flex overflow-x-auto no-scrollbar sm:grid sm:grid-cols-4 lg:grid-cols-8 gap-2 pb-0.5">
                  {MOODS.map((mood) => {
                    const active = selectedMood.id === mood.id;
                    return (
                      <button
                        key={mood.id}
                        type="button"
                        aria-pressed={active}
                        data-testid={`stage-mood-${mood.id.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`}
                        onClick={() => onSelectMood(mood)}
                        className={cn(
                          "flex-none sm:w-full rounded-full px-4 sm:px-3 py-2 text-xs font-semibold text-center whitespace-nowrap transition-colors motion-reduce:transition-none cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#00C878]",
                          active
                            ? "bg-[#F4F5F7] text-[#0A0B0F]"
                            : "bg-white/[0.04] text-[#9BA4AD] hover:bg-white/[0.09] hover:text-[#F4F5F7]"
                        )}
                      >
                        {mood.id}
                      </button>
                    );
                  })}
                </div>
              )}

              {mode === "genre" && (
                <div className="w-full flex overflow-x-auto no-scrollbar sm:grid sm:grid-cols-5 lg:grid-cols-10 gap-2 pb-0.5">
                  {activeGenreOptions.map((g) => {
                    const active = activeGenre.id === g.id;
                    return (
                      <button
                        key={g.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => onSelectGenre(g)}
                        className={cn(
                          "flex-none sm:w-full rounded-full px-4 sm:px-2.5 py-2 text-xs font-semibold text-center whitespace-nowrap transition-colors cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#00C878]",
                          active
                            ? "bg-[#F4F5F7] text-[#0A0B0F]"
                            : "bg-white/[0.04] text-[#9BA4AD] hover:bg-white/[0.09] hover:text-[#F4F5F7]"
                        )}
                      >
                        {g.label}
                      </button>
                    );
                  })}
                </div>
              )}

              {mode === "cinema" && (
                <div className="w-full flex overflow-x-auto no-scrollbar sm:grid sm:grid-cols-3 lg:grid-cols-9 gap-2 pb-0.5">
                  {CINEMA_REGIONS.map((region) => {
                    const active = selectedCinema.id === region.id;
                    return (
                      <button
                        key={region.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => onSelectCinema(region)}
                        className={cn(
                          "flex-none sm:w-full rounded-full px-4 sm:px-2 py-2 text-xs font-semibold text-center whitespace-nowrap truncate transition-colors cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#00C878]",
                          active
                            ? "bg-[#F4F5F7] text-[#0A0B0F]"
                            : "bg-white/[0.04] text-[#9BA4AD] hover:bg-white/[0.09] hover:text-[#F4F5F7]"
                        )}
                      >
                        {region.label}
                      </button>
                    );
                  })}
                </div>
              )}

              {mode === "quick" && (
                <div className="w-full grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {[
                    { id: "unexpected" as const, label: "Something Unexpected", hint: "Surreal & genre-bending" },
                    {
                      id: "under_2h" as const,
                      label: isTvMode ? "Gripping Mini-Series" : "Under 2 Hours",
                      hint: "Tightly paced & complete",
                    },
                    { id: "hidden_gem" as const, label: "Hidden Gem", hint: "Overlooked acclaim" },
                  ].map((q) => {
                    const active = quickPrompt === q.id;
                    return (
                      <button
                        key={q.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => onSelectQuickPrompt(q.id)}
                        className={cn(
                          "w-full flex items-center justify-center gap-2 rounded-full px-5 py-2 text-xs font-semibold transition-colors cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#00C878]",
                          active
                            ? "bg-[#F4F5F7] text-[#0A0B0F]"
                            : "bg-white/[0.04] text-[#9BA4AD] hover:bg-white/[0.09] hover:text-[#F4F5F7]"
                        )}
                      >
                        <span>{q.label}</span>
                        <span className={cn("hidden md:inline text-[11px]", active ? "text-[#0A0B0F]/65" : "text-[#6E7780]")}>
                          · {q.hint}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              {mode === "surprise" && (
                <div className="w-full grid grid-cols-1 sm:grid-cols-4 gap-2.5 items-center">
                  <select
                    aria-label="Surprise Genre"
                    value={surpriseGenre}
                    onChange={(e) => onChangeSurpriseGenre(e.target.value)}
                    className="w-full rounded-full bg-white/[0.06] px-4 py-2 text-xs font-semibold text-[#F4F5F7] hover:bg-white/[0.1] outline-none cursor-pointer"
                  >
                    <option value="" className="bg-[#111514]">Any Genre</option>
                    {activeGenreOptions.map((g) => (
                      <option key={g.id} value={g.id} className="bg-[#111514]">{g.label}</option>
                    ))}
                  </select>
                  <select
                    aria-label="Surprise Language"
                    value={surpriseLang}
                    onChange={(e) => onChangeSurpriseLang(e.target.value)}
                    className="w-full rounded-full bg-white/[0.06] px-4 py-2 text-xs font-semibold text-[#F4F5F7] hover:bg-white/[0.1] outline-none cursor-pointer"
                  >
                    <option value="" className="bg-[#111514]">Any Language</option>
                    {CINEMA_REGIONS.filter((c) => c.id !== "intl").map((c) => (
                      <option key={c.id} value={c.lang} className="bg-[#111514]">{c.label}</option>
                    ))}
                  </select>
                  <select
                    aria-label="Surprise Min Rating"
                    value={surpriseMinRating}
                    onChange={(e) => onChangeSurpriseMinRating(Number(e.target.value))}
                    className="w-full rounded-full bg-white/[0.06] px-4 py-2 text-xs font-semibold text-[#F4F5F7] hover:bg-white/[0.1] outline-none cursor-pointer"
                  >
                    <option value={6.5} className="bg-[#111514]">6.5+ Acclaimed</option>
                    <option value={7.5} className="bg-[#111514]">7.5+ High Score</option>
                    <option value={8.0} className="bg-[#111514]">8.0+ Masterworks</option>
                  </select>
                  <button
                    type="button"
                    onClick={onSpinSurprise}
                    disabled={surpriseLoading}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#F4F5F7] px-5 py-2 text-xs font-bold text-[#0A0B0F] hover:bg-white transition-colors cursor-pointer disabled:opacity-60"
                  >
                    <Shuffle className={cn("h-3.5 w-3.5", surpriseLoading && "animate-spin")} />
                    <span>{surpriseLoading ? "Picking..." : "Shuffle New Pick"}</span>
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* ── Loading Skeleton ── */}
          {!activeItem && isLoading ? (
            <div className="h-[430px] lg:h-[520px] w-full rounded-[28px] bg-[#111615] animate-pulse" />
          ) : activeItem ? (
            <div
              onKeyDown={handleStageKeyDown}
              className={cn(
                "space-y-4 transition-opacity duration-200 motion-reduce:transition-none",
                isLoading && "opacity-75"
              )}
            >
              {/* ── PANORAMIC THEATER CANVAS + SCULPTED 3D PERSPECTIVE POSTER FAN ── */}
              <div
                data-testid="panoramic-stage"
                className="relative w-full overflow-hidden rounded-[26px] sm:rounded-[30px] bg-[#0C100F] shadow-[0_32px_90px_-34px_rgba(0,0,0,0.95)]"
              >
                {/* Full-Bleed Widescreen Backdrop */}
                <div className="absolute inset-0">
                  {activeHeroSrc && !failedImages[`bg:${activeKey}`] ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      key={`bg:${activeKey}`}
                      src={activeHeroSrc}
                      alt=""
                      aria-hidden="true"
                      loading="eager"
                      decoding="async"
                      onError={() => markImgFailed(`bg:${activeKey}`)}
                      className="h-full w-full object-cover object-center scale-[1.03] transition-transform duration-700 motion-reduce:transition-none"
                    />
                  ) : (
                    <div className="h-full w-full bg-[#121716]" />
                  )}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0"
                    style={{
                      background:
                        "linear-gradient(90deg, rgba(8,10,9,0.95) 0%, rgba(8,10,9,0.82) 38%, rgba(8,10,9,0.34) 68%, rgba(8,10,9,0.58) 100%), linear-gradient(180deg, rgba(8,10,9,0.28) 0%, rgba(8,10,9,0.12) 40%, rgba(8,10,9,0.88) 100%)",
                    }}
                  />
                  {/* Subtle top emerald hairline */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-[#00C878] via-[#00C878]/35 to-transparent"
                  />
                </div>

                {/* Inner Asymmetric Layout: Editorial Dossier (Left) + Floating Poster Fan (Right) */}
                <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 items-center gap-8 lg:gap-6 px-6 py-8 sm:px-10 sm:py-10 lg:px-12 lg:min-h-[520px]">
                  {/* Left 5 cols: Pure Editorial Feature Spotlight */}
                  <div className="lg:col-span-5 space-y-4">
                    <div className="flex items-center justify-between gap-3">
                      <div className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.22em] text-[#E6ECE9]/85 tabular-nums">
                        <span className="text-[#00C878] font-bold">
                          {String(safeIdx + 1).padStart(2, "0")}
                        </span>
                        <span className="opacity-35">/</span>
                        <span>{isTvSeries(activeItem) ? "Series" : "Feature Film"}</span>
                        <span className="opacity-35">·</span>
                        <span>{getLangLabel(activeItem)}</span>
                      </div>

                      {/* Mobile borderless quick actions */}
                      <div className="flex lg:hidden items-center gap-1.5">
                        <button
                          type="button"
                          aria-pressed={activeInWatchlist}
                          aria-label={activeInWatchlist ? "Remove from Watchlist" : "Add to Watchlist"}
                          onClick={() => onToggleWatchlist(activeItem)}
                          className={cn(
                            "grid h-9 w-9 place-items-center rounded-full backdrop-blur-md cursor-pointer",
                            activeInWatchlist ? "bg-[#00C878]/20 text-[#00C878]" : "bg-black/45 text-[#F4F5F7]"
                          )}
                        >
                          <Bookmark className="h-4 w-4" fill={activeInWatchlist ? "currentColor" : "none"} />
                        </button>
                        <button
                          type="button"
                          aria-pressed={activeInFavorite}
                          aria-label={activeInFavorite ? "Remove from Favorites" : "Add to Favorites"}
                          onClick={() => onToggleFavorite(activeItem)}
                          className={cn(
                            "grid h-9 w-9 place-items-center rounded-full backdrop-blur-md cursor-pointer",
                            activeInFavorite ? "bg-[#00C878]/20 text-[#00C878]" : "bg-black/45 text-[#F4F5F7]"
                          )}
                        >
                          <Heart className="h-4 w-4" fill={activeInFavorite ? "currentColor" : "none"} />
                        </button>
                      </div>
                    </div>

                    {getGenres(activeItem, 3).length > 0 && (
                      <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#CBD2D9]/80">
                        {getGenres(activeItem, 3).join("  ·  ")}
                      </p>
                    )}

                    <h3
                      data-testid="stage-active-title"
                      className="font-heading text-3xl sm:text-4xl xl:text-[50px] font-extrabold tracking-[-0.03em] text-[#F4F5F7] leading-[1.03] line-clamp-2"
                    >
                      {activeItem.title}
                    </h3>

                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs sm:text-[13px] text-[#CBD2D9] tabular-nums">
                      <span>{formatYear(activeItem.release_date || activeItem.first_air_date) || "Cinema"}</span>
                      <span className="opacity-35">·</span>
                      <span>{formatDuration(activeItem)}</span>
                      {activeImdb && (
                        <>
                          <span className="opacity-35">·</span>
                          <span className="inline-flex items-center gap-1 font-semibold text-[#F4F5F7]">
                            <Star className="h-3.5 w-3.5 text-[#F5B942]" fill="currentColor" />
                            <span>IMDb {activeImdb.scoreText}</span>
                          </span>
                        </>
                      )}
                    </div>

                    {activeItem.overview && (
                      <p className="font-serif italic text-[17px] sm:text-[18px] text-[#E6ECE9]/90 leading-[1.48] line-clamp-3 max-w-[46ch]">
                        &ldquo;{activeItem.overview}&rdquo;
                      </p>
                    )}

                    <div className="pt-2 flex flex-wrap items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => onOpenDetail(activeItem)}
                        className="inline-flex items-center gap-1.5 rounded-full bg-[#F4F5F7] px-5 py-2.5 text-xs font-extrabold text-[#0A0B0F] hover:bg-white transition-colors cursor-pointer"
                      >
                        <span>Explore {isTvSeries(activeItem) ? "Series" : "Film"}</span>
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </button>

                      {/* Borderless icon-only actions on desktop */}
                      <button
                        type="button"
                        aria-pressed={activeInWatchlist}
                        aria-label={activeInWatchlist ? `Remove ${activeItem.title} from Watchlist` : `Add ${activeItem.title} to Watchlist`}
                        onClick={() => onToggleWatchlist(activeItem)}
                        className={cn(
                          "hidden lg:grid h-10 w-10 place-items-center rounded-full backdrop-blur-md transition-colors cursor-pointer",
                          activeInWatchlist
                            ? "bg-[#00C878]/20 text-[#00C878]"
                            : "bg-white/[0.08] text-[#F4F5F7] hover:bg-white/[0.16]"
                        )}
                      >
                        <Bookmark className="h-4 w-4" fill={activeInWatchlist ? "currentColor" : "none"} />
                      </button>
                      <button
                        type="button"
                        aria-pressed={activeInFavorite}
                        aria-label={activeInFavorite ? `Remove ${activeItem.title} from Favorites` : `Add ${activeItem.title} to Favorites`}
                        onClick={() => onToggleFavorite(activeItem)}
                        className={cn(
                          "hidden lg:grid h-10 w-10 place-items-center rounded-full backdrop-blur-md transition-colors cursor-pointer",
                          activeInFavorite
                            ? "bg-[#00C878]/20 text-[#00C878]"
                            : "bg-white/[0.08] text-[#F4F5F7] hover:bg-white/[0.16]"
                        )}
                      >
                        <Heart className="h-4 w-4" fill={activeInFavorite ? "currentColor" : "none"} />
                      </button>

                      <div className="flex items-center gap-1.5 ml-auto lg:ml-2">
                        <button
                          type="button"
                          aria-label="Previous film"
                          onClick={() => stepDeck(-1)}
                          className="grid h-9 w-9 place-items-center rounded-full bg-white/[0.08] backdrop-blur-md text-[#F4F5F7] hover:bg-white/[0.18] transition-colors cursor-pointer"
                        >
                          <ChevronLeft className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          aria-label="Next film"
                          onClick={() => stepDeck(1)}
                          className="grid h-9 w-9 place-items-center rounded-full bg-white/[0.08] backdrop-blur-md text-[#F4F5F7] hover:bg-white/[0.18] transition-colors cursor-pointer"
                        >
                          <ChevronRight className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Right 7 cols: Desktop Sculpted 3D Perspective Poster Fan */}
                  <div
                    className="hidden lg:flex lg:col-span-7 relative h-[410px] items-center justify-center"
                    style={{ perspective: "1200px" }}
                    aria-label="Interactive 5-poster showcase fan"
                  >
                    {deck.map((item, idx) => {
                      const ck = getCompositeKey(item);
                      const offset = getRelativeOffset(idx); // -2, -1, 0, 1, 2
                      const isCenter = offset === 0;
                      const pSrc = getPoster(item);
                      const absOff = Math.abs(offset);

                      const translateX = offset * 124;
                      const translateZ = isCenter ? 60 : absOff === 1 ? -40 : -140;
                      const rotateY = offset * -14;
                      const scale = isCenter ? 1 : absOff === 1 ? 0.84 : 0.72;
                      const opacity = isCenter ? 1 : absOff === 1 ? 0.82 : 0.48;
                      const zIndex = isCenter ? 30 : absOff === 1 ? 20 : 10;

                      return (
                        <button
                          key={`fan-${ck}`}
                          type="button"
                          data-testid={`fan-poster-${idx}`}
                          data-active={isCenter ? "true" : "false"}
                          aria-label={isCenter ? `Open ${item.title}` : `Spotlight ${item.title}`}
                          onMouseEnter={() => {
                            if (!isCenter) setActiveIdx(idx);
                          }}
                          onFocus={() => {
                            if (!isCenter) setActiveIdx(idx);
                          }}
                          onClick={() => {
                            if (isCenter) onOpenDetail(item);
                            else setActiveIdx(idx);
                          }}
                          className="group absolute w-[240px] aspect-[2/3] rounded-[20px] overflow-hidden bg-[#141918] cursor-pointer transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#00C878]"
                          style={{
                            transform: `translateX(${translateX}px) translateZ(${translateZ}px) rotateY(${rotateY}deg) scale(${scale})`,
                            opacity,
                            zIndex,
                            boxShadow: isCenter
                              ? "0 30px 70px -18px rgba(0,0,0,0.92)"
                              : "0 18px 40px -20px rgba(0,0,0,0.8)",
                          }}
                        >
                          {pSrc && !failedImages[`p:${ck}`] ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              key={`p:${ck}`}
                              src={pSrc}
                              alt={item.title}
                              loading="eager"
                              decoding="async"
                              onError={() => markImgFailed(`p:${ck}`)}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <div className="h-full w-full grid place-items-center text-[#6E7780]">
                              <Film className="h-7 w-7 opacity-40" />
                            </div>
                          )}

                          {/* Subtle index + emerald active footbar */}
                          <span
                            className={cn(
                              "absolute top-2.5 left-2.5 rounded-full px-2 py-0.5 text-[10px] font-bold tabular-nums backdrop-blur-md",
                              isCenter
                                ? "bg-black/70 text-[#00C878]"
                                : "bg-black/55 text-[#F4F5F7]/85"
                            )}
                          >
                            {String(idx + 1).padStart(2, "0")}
                          </span>
                          {isCenter && (
                            <span
                              aria-hidden="true"
                              className="absolute inset-x-0 bottom-0 h-[3px] bg-[#00C878]"
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* ── Full-Width Film Cue Reel (Desktop 5-col scrub + Mobile snap poster strip) ── */}
              <div className="hidden lg:grid grid-cols-5 gap-4 pt-1 w-full" aria-label="Screening queue">
                {deck.map((item, idx) => {
                  const active = idx === safeIdx;
                  return (
                    <button
                      key={`cue-${getCompositeKey(item)}`}
                      type="button"
                      aria-current={active ? "true" : undefined}
                      onClick={() => setActiveIdx(idx)}
                      className="group text-left cursor-pointer space-y-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00C878]"
                    >
                      <div className="h-[2px] w-full rounded-full bg-white/[0.1] overflow-hidden">
                        <div
                          className={cn(
                            "h-full rounded-full transition-all duration-300 motion-reduce:transition-none",
                            active ? "w-full bg-[#00C878]" : "w-0 bg-white/40 group-hover:w-1/2"
                          )}
                        />
                      </div>
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={cn(
                            "text-[10.5px] font-bold tabular-nums shrink-0",
                            active ? "text-[#00C878]" : "text-[#6E7780]"
                          )}
                        >
                          {String(idx + 1).padStart(2, "0")}
                        </span>
                        <span
                          className={cn(
                            "text-xs truncate transition-colors",
                            active
                              ? "font-semibold text-[#F4F5F7]"
                              : "text-[#8D969E] group-hover:text-[#D1D5DB]"
                          )}
                        >
                          {item.title}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Mobile 5-Poster Horizontal Reel */}
              <div className="flex lg:hidden gap-2.5 overflow-x-auto no-scrollbar snap-x snap-mandatory pb-1">
                {deck.map((item, idx) => {
                  const ck = getCompositeKey(item);
                  const active = idx === safeIdx;
                  const pUrl = getPoster(item);
                  return (
                    <button
                      key={`strip-${ck}`}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setActiveIdx(idx)}
                      className={cn(
                        "relative w-[86px] sm:w-[104px] shrink-0 snap-start aspect-[2/3] rounded-xl overflow-hidden bg-[#141918] cursor-pointer transition-opacity motion-reduce:transition-none",
                        active ? "opacity-100" : "opacity-60 hover:opacity-95"
                      )}
                    >
                      {pUrl && !failedImages[`s:${ck}`] ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          key={`s:${ck}`}
                          src={pUrl}
                          alt={item.title}
                          loading="eager"
                          decoding="async"
                          onError={() => markImgFailed(`s:${ck}`)}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="h-full w-full grid place-items-center text-[#6E7780]">
                          <Film className="h-5 w-5 opacity-40" />
                        </div>
                      )}
                      {active && (
                        <span
                          aria-hidden="true"
                          className="absolute inset-x-0 bottom-0 h-[3px] bg-[#00C878]"
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}
        </>
      )}
    </section>
  );
}
