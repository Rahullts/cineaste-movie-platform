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

function getCurtainPoster(movie: Movie): string | null {
  return (
    (movie.poster_path ? getTmdbImageUrl(movie.poster_path, "w500") : null) ||
    (movie.backdrop_path ? getTmdbImageUrl(movie.backdrop_path, "w780") : null)
  );
}

/**
 * Kinetic Cinema Aperture — replaces the boxy 5-mode pill dock and 1+2x2 bento grid
 * with a borderless editorial mode strip and a 5-slice expanding screening room deck.
 * Hovering or selecting any film curtain glides the widescreen aperture open to that title.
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
    // Preload all 5 widescreen backdrops and poster curtains so expanding any slice is instantaneous.
    for (const item of deck) {
      const h = getHeroBackdrop(item);
      if (h) {
        const img = new window.Image();
        img.decoding = "async";
        img.src = h;
      }
      const p = getCurtainPoster(item);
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

  return (
    <section
      aria-label="Your Next Movie Starts Here"
      data-testid="discover-cinema-stage"
      className="pt-1 sm:pt-2"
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
          <p className="mt-1.5 text-xs sm:text-[13px] text-[#8D969E] max-w-xl">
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
          {/* ── Borderless Single-Row Hairline Mode Strip ── */}
          <div className="mb-5 space-y-3.5">
            <div
              role="tablist"
              aria-label="Discovery curation mode"
              className="flex items-center gap-6 sm:gap-8 overflow-x-auto no-scrollbar pb-1"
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
                      "relative flex-none inline-flex items-center gap-2 pb-2.5 text-[13px] font-semibold whitespace-nowrap border-b-2 transition-colors motion-reduce:transition-none cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#00C878]",
                      active
                        ? "text-[#F4F5F7] border-[#00C878]"
                        : "text-[#8D969E] border-transparent hover:text-[#E5E7EB]"
                    )}
                  >
                    <Icon
                      className={cn(
                        "h-3.5 w-3.5 transition-colors",
                        active ? "text-[#00C878]" : "text-[#6E7780]"
                      )}
                    />
                    <span>{m.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Active Mode Inline Sub-Rail (No boxy container, pure typographic flow) */}
            <div className="min-h-[36px] flex items-center">
              {mode === "mood" && (
                <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5 w-full">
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
                          "flex-none rounded-full px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors motion-reduce:transition-none cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#00C878]",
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
                <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5 w-full">
                  {activeGenreOptions.map((g) => {
                    const active = activeGenre.id === g.id;
                    return (
                      <button
                        key={g.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => onSelectGenre(g)}
                        className={cn(
                          "flex-none rounded-full px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#00C878]",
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
                <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5 w-full">
                  {CINEMA_REGIONS.map((region) => {
                    const active = selectedCinema.id === region.id;
                    return (
                      <button
                        key={region.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => onSelectCinema(region)}
                        className={cn(
                          "flex-none rounded-full px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#00C878]",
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
                <div className="flex flex-wrap items-center gap-2.5 w-full">
                  {[
                    { id: "unexpected" as const, label: "Something Unexpected", hint: "Surreal & off-path" },
                    {
                      id: "under_2h" as const,
                      label: isTvMode ? "Gripping Mini-Series" : "Under 2 Hours",
                      hint: "Tightly paced",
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
                          "inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-semibold transition-colors cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#00C878]",
                          active
                            ? "bg-[#F4F5F7] text-[#0A0B0F]"
                            : "bg-white/[0.04] text-[#9BA4AD] hover:bg-white/[0.09] hover:text-[#F4F5F7]"
                        )}
                      >
                        <span>{q.label}</span>
                        <span className={cn("hidden sm:inline text-[11px]", active ? "text-[#0A0B0F]/65" : "text-[#6E7780]")}>
                          · {q.hint}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              {mode === "surprise" && (
                <div className="flex flex-wrap items-center justify-between gap-3 w-full">
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      aria-label="Surprise Genre"
                      value={surpriseGenre}
                      onChange={(e) => onChangeSurpriseGenre(e.target.value)}
                      className="rounded-full bg-white/[0.06] px-4 py-1.5 text-xs font-semibold text-[#F4F5F7] hover:bg-white/[0.1] outline-none cursor-pointer"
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
                      className="rounded-full bg-white/[0.06] px-4 py-1.5 text-xs font-semibold text-[#F4F5F7] hover:bg-white/[0.1] outline-none cursor-pointer"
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
                      className="rounded-full bg-white/[0.06] px-4 py-1.5 text-xs font-semibold text-[#F4F5F7] hover:bg-white/[0.1] outline-none cursor-pointer"
                    >
                      <option value={6.5} className="bg-[#111514]">6.5+ Acclaimed</option>
                      <option value={7.5} className="bg-[#111514]">7.5+ High Score</option>
                      <option value={8.0} className="bg-[#111514]">8.0+ Masterworks</option>
                    </select>
                  </div>

                  <button
                    type="button"
                    onClick={onSpinSurprise}
                    disabled={surpriseLoading}
                    className="inline-flex items-center gap-2 rounded-full bg-[#F4F5F7] px-5 py-1.5 text-xs font-bold text-[#0A0B0F] hover:bg-white transition-colors cursor-pointer disabled:opacity-60"
                  >
                    <Shuffle className={cn("h-3.5 w-3.5", surpriseLoading && "animate-spin")} />
                    <span>{surpriseLoading ? "Picking..." : "Shuffle Pick"}</span>
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* ── Loading Skeleton ── */}
          {!activeItem && isLoading ? (
            <div className="space-y-4 animate-pulse">
              <div className="hidden lg:flex gap-2.5 h-[520px]">
                <div className="flex-[5.4] rounded-[24px] bg-[#141918]" />
                {Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="flex-[1] rounded-[20px] bg-[#111615]" />
                ))}
              </div>
              <div className="lg:hidden h-[400px] rounded-[22px] bg-[#141918]" />
            </div>
          ) : activeItem ? (
            <div
              className={cn(
                "space-y-3.5 transition-opacity duration-200 motion-reduce:transition-none",
                isLoading && "opacity-75"
              )}
              onKeyDown={handleStageKeyDown}
            >
              {/* ── DESKTOP (lg+): Kinetic 5-Slice Expanding Cinema Aperture ── */}
              <div
                className="hidden lg:flex items-stretch gap-2.5 h-[530px] w-full"
                role="region"
                aria-label="Interactive 5-film screening aperture"
              >
                {deck.map((item, idx) => {
                  const ck = getCompositeKey(item);
                  const isActive = idx === safeIdx;
                  const heroSrc = getHeroBackdrop(item);
                  const curtainSrc = getCurtainPoster(item);
                  const imgKey = `${isActive ? "h" : "c"}:${ck}`;
                  const genres = getGenres(item, 3);
                  const inWl = Boolean(watchlistMap[ck]);
                  const inFav = Boolean(libraryMap[ck]?.is_favorite);
                  const imdb = getVerifiedExternalRatings(item).imdb;
                  const numLabel = String(idx + 1).padStart(2, "0");

                  return (
                    <article
                      key={ck}
                      data-testid={`aperture-slice-${idx}`}
                      data-active={isActive ? "true" : "false"}
                      role="button"
                      tabIndex={0}
                      aria-label={isActive ? `Open ${item.title}` : `Focus ${item.title}`}
                      onMouseEnter={() => {
                        if (!isActive) setActiveIdx(idx);
                      }}
                      onFocus={() => {
                        if (!isActive) setActiveIdx(idx);
                      }}
                      onClick={(e) => {
                        if ((e.target as HTMLElement)?.closest("button, a")) return;
                        if (isActive) {
                          onOpenDetail(item);
                        } else {
                          setActiveIdx(idx);
                        }
                      }}
                      onKeyDown={(e) => {
                        if (e.target !== e.currentTarget) return;
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          if (isActive) onOpenDetail(item);
                          else setActiveIdx(idx);
                        }
                      }}
                      className={cn(
                        "group relative overflow-hidden bg-[#0E1211] cursor-pointer select-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#00C878]",
                        "transition-[flex-grow,filter] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
                        isActive
                          ? "flex-[5.6] rounded-[24px] shadow-[0_28px_70px_-28px_rgba(0,0,0,0.92)]"
                          : "flex-[0.95] hover:flex-[1.12] rounded-[20px]"
                      )}
                    >
                      {/* Artwork Layer — w1280 backdrop when open, crisp vivid w500 poster when closed */}
                      <div className="absolute inset-0">
                        {(isActive ? heroSrc : curtainSrc) && !failedImages[imgKey] ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            key={imgKey}
                            src={(isActive ? heroSrc : curtainSrc)!}
                            alt={item.title}
                            loading="eager"
                            decoding="async"
                            onError={() => markImgFailed(imgKey)}
                            className={cn(
                              "h-full w-full object-cover transition-transform duration-700 ease-out motion-reduce:transition-none",
                              isActive
                                ? "object-center scale-[1.01] group-hover:scale-[1.035]"
                                : "object-top brightness-[0.86] saturate-[1.05] group-hover:brightness-100 group-hover:scale-[1.04]"
                            )}
                          />
                        ) : (
                          <div className="h-full w-full grid place-items-center bg-[#141918] text-[#6E7780]">
                            <Film className="h-8 w-8 opacity-40" />
                          </div>
                        )}

                        {/* Clean directional matte vignette — preserves top/right image vibrancy */}
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-0"
                          style={{
                            background: isActive
                              ? "linear-gradient(180deg, rgba(10,12,11,0.28) 0%, rgba(10,12,11,0.06) 36%, rgba(10,12,11,0.58) 68%, rgba(10,12,11,0.94) 100%), linear-gradient(90deg, rgba(10,12,11,0.72) 0%, rgba(10,12,11,0.22) 48%, rgba(10,12,11,0) 78%)"
                              : "linear-gradient(180deg, rgba(10,12,11,0.26) 0%, rgba(10,12,11,0.04) 40%, rgba(10,12,11,0.88) 100%)",
                          }}
                        />
                      </div>

                      {/* Subtle top emerald hairline on active screening frame */}
                      {isActive && (
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-[#00C878] via-[#00C878]/50 to-transparent"
                        />
                      )}

                      {isActive ? (
                        /* Expanded Screening Room Overlay */
                        <div className="relative z-10 flex h-full flex-col justify-between p-7 xl:p-8">
                          <div className="flex items-start justify-between gap-4">
                            <div className="inline-flex items-center gap-2.5 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#E6ECE9]/90">
                              <span className="tabular-nums text-[#00C878]">{numLabel}</span>
                              <span className="opacity-40">/</span>
                              <span>{isTvSeries(item) ? "Series" : "Feature Film"}</span>
                              <span className="opacity-40">·</span>
                              <span className="text-[#CBD2D9]">{getLangLabel(item)}</span>
                            </div>

                            {/* Borderless Icon-Only Actions */}
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                aria-pressed={inWl}
                                aria-label={inWl ? `Remove ${item.title} from Watchlist` : `Add ${item.title} to Watchlist`}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onToggleWatchlist(item);
                                }}
                                className={cn(
                                  "grid h-9 w-9 place-items-center rounded-full backdrop-blur-md transition-colors cursor-pointer",
                                  inWl
                                    ? "bg-[#00C878]/20 text-[#00C878]"
                                    : "bg-black/40 text-[#F4F5F7] hover:bg-black/60"
                                )}
                              >
                                <Bookmark className="h-4 w-4" fill={inWl ? "currentColor" : "none"} />
                              </button>
                              <button
                                type="button"
                                aria-pressed={inFav}
                                aria-label={inFav ? `Remove ${item.title} from Favorites` : `Add ${item.title} to Favorites`}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onToggleFavorite(item);
                                }}
                                className={cn(
                                  "grid h-9 w-9 place-items-center rounded-full backdrop-blur-md transition-colors cursor-pointer",
                                  inFav
                                    ? "bg-[#00C878]/20 text-[#00C878]"
                                    : "bg-black/40 text-[#F4F5F7] hover:bg-black/60"
                                )}
                              >
                                <Heart className="h-4 w-4" fill={inFav ? "currentColor" : "none"} />
                              </button>
                            </div>
                          </div>

                          <div className="max-w-[540px] space-y-3">
                            {genres.length > 0 && (
                              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#CBD2D9]/85">
                                {genres.join("  ·  ")}
                              </p>
                            )}

                            <h3 className="font-heading text-3xl xl:text-[44px] font-extrabold tracking-[-0.025em] text-[#F4F5F7] leading-[1.04] line-clamp-2">
                              {item.title}
                            </h3>

                            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs sm:text-[13px] text-[#CBD2D9] tabular-nums">
                              <span>{formatYear(item.release_date || item.first_air_date) || "Cinema"}</span>
                              <span className="opacity-40">·</span>
                              <span>{formatDuration(item)}</span>
                              {imdb && (
                                <>
                                  <span className="opacity-40">·</span>
                                  <span className="inline-flex items-center gap-1 font-semibold text-[#F4F5F7]">
                                    <Star className="h-3.5 w-3.5 text-[#F5B942]" fill="currentColor" />
                                    <span>IMDb {imdb.scoreText}</span>
                                  </span>
                                </>
                              )}
                            </div>

                            {item.overview && (
                              <p className="font-serif italic text-[17px] xl:text-[18px] text-[#E6ECE9]/90 leading-[1.45] line-clamp-2 pt-0.5">
                                &ldquo;{item.overview}&rdquo;
                              </p>
                            )}

                            <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
                              <div className="flex items-center gap-2.5">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onOpenDetail(item);
                                  }}
                                  className="inline-flex items-center gap-1.5 rounded-full bg-[#F4F5F7] px-5 py-2.5 text-xs font-extrabold text-[#0A0B0F] hover:bg-white transition-colors cursor-pointer"
                                >
                                  <span>Explore {isTvSeries(item) ? "Series" : "Film"}</span>
                                  <ArrowUpRight className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onToggleWatchlist(item);
                                  }}
                                  className={cn(
                                    "inline-flex items-center gap-1.5 rounded-full px-4 py-2.5 text-xs font-semibold backdrop-blur-md transition-colors cursor-pointer",
                                    inWl
                                      ? "bg-[#00C878]/20 text-[#00C878]"
                                      : "bg-white/[0.1] text-[#F4F5F7] hover:bg-white/[0.18]"
                                  )}
                                >
                                  <Bookmark className="h-3.5 w-3.5" fill={inWl ? "currentColor" : "none"} />
                                  <span>{inWl ? "Saved" : "Watchlist"}</span>
                                </button>
                              </div>

                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  aria-label="Previous film"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    stepDeck(-1);
                                  }}
                                  className="grid h-9 w-9 place-items-center rounded-full bg-black/40 backdrop-blur-md text-[#F4F5F7] hover:bg-black/65 transition-colors cursor-pointer"
                                >
                                  <ChevronLeft className="h-4 w-4" />
                                </button>
                                <button
                                  type="button"
                                  aria-label="Next film"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    stepDeck(1);
                                  }}
                                  className="grid h-9 w-9 place-items-center rounded-full bg-black/40 backdrop-blur-md text-[#F4F5F7] hover:bg-black/65 transition-colors cursor-pointer"
                                >
                                  <ChevronRight className="h-4 w-4" />
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>
                      ) : (
                        /* Vertical Film-Strip Curtain Overlay */
                        <div className="relative z-10 flex h-full flex-col justify-between p-4">
                          <span className="text-[11px] font-bold tabular-nums text-[#F4F5F7]/85 drop-shadow">
                            {numLabel}
                          </span>
                          <div className="space-y-1">
                            <p className="text-[9.5px] font-semibold uppercase tracking-[0.18em] text-[#CBD2D9]/80 truncate">
                              {getLangLabel(item)}
                            </p>
                            <h4 className="font-heading text-[13px] font-bold text-[#F4F5F7] leading-tight line-clamp-2 drop-shadow">
                              {item.title}
                            </h4>
                          </div>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>

              {/* ── Desktop Film Cue Scrub Index ── */}
              <div className="hidden lg:grid grid-cols-5 gap-2.5 pt-1" aria-label="Screening queue">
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
                            "text-[11.5px] truncate transition-colors",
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

              {/* ── MOBILE & TABLET (< lg): Full-Bleed Spotlight + 5-Poster Filmstrip ── */}
              <div className="lg:hidden space-y-3">
                <article
                  role="button"
                  tabIndex={0}
                  onClick={(e) => {
                    if ((e.target as HTMLElement)?.closest("button, a")) return;
                    onOpenDetail(activeItem);
                  }}
                  onKeyDown={(e) => {
                    if (e.target !== e.currentTarget) return;
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      onOpenDetail(activeItem);
                    }
                  }}
                  className="relative min-h-[390px] sm:min-h-[430px] rounded-[22px] overflow-hidden bg-[#0E1211] cursor-pointer"
                >
                  <div className="absolute inset-0">
                    {getHeroBackdrop(activeItem) && !failedImages[`m:${activeKey}`] ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        key={`m:${activeKey}`}
                        src={getHeroBackdrop(activeItem)!}
                        alt={activeItem.title}
                        loading="eager"
                        decoding="async"
                        onError={() => markImgFailed(`m:${activeKey}`)}
                        className="h-full w-full object-cover object-center"
                      />
                    ) : (
                      <div className="h-full w-full grid place-items-center bg-[#141918] text-[#6E7780]">
                        <Film className="h-8 w-8 opacity-40" />
                      </div>
                    )}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0"
                      style={{
                        background:
                          "linear-gradient(180deg, rgba(10,12,11,0.25) 0%, rgba(10,12,11,0.08) 38%, rgba(10,12,11,0.92) 100%)",
                      }}
                    />
                  </div>

                  <div className="relative z-10 flex h-full min-h-[390px] sm:min-h-[430px] flex-col justify-between p-5">
                    <div className="flex items-start justify-between">
                      <span className="text-[10.5px] font-semibold uppercase tracking-[0.2em] text-[#E6ECE9]/90 tabular-nums">
                        <span className="text-[#00C878]">{String(safeIdx + 1).padStart(2, "0")}</span> / {String(deck.length).padStart(2, "0")} · {getLangLabel(activeItem)}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          aria-pressed={activeInWatchlist}
                          aria-label={activeInWatchlist ? "Remove from Watchlist" : "Add to Watchlist"}
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleWatchlist(activeItem);
                          }}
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
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleFavorite(activeItem);
                          }}
                          className={cn(
                            "grid h-9 w-9 place-items-center rounded-full backdrop-blur-md cursor-pointer",
                            activeInFavorite ? "bg-[#00C878]/20 text-[#00C878]" : "bg-black/45 text-[#F4F5F7]"
                          )}
                        >
                          <Heart className="h-4 w-4" fill={activeInFavorite ? "currentColor" : "none"} />
                        </button>
                      </div>
                    </div>

                    <div className="space-y-2.5">
                      <p className="text-[10.5px] font-semibold uppercase tracking-[0.16em] text-[#CBD2D9]/85">
                        {getGenres(activeItem, 2).join("  ·  ") || (isTvSeries(activeItem) ? "Series" : "Cinema")}
                      </p>
                      <h3 className="font-heading text-2xl sm:text-3xl font-extrabold tracking-tight text-[#F4F5F7] leading-[1.08] line-clamp-2">
                        {activeItem.title}
                      </h3>
                      <div className="flex flex-wrap items-center gap-x-2 text-xs text-[#CBD2D9] tabular-nums">
                        <span>{formatYear(activeItem.release_date || activeItem.first_air_date) || "Cinema"}</span>
                        <span className="opacity-40">·</span>
                        <span>{formatDuration(activeItem)}</span>
                        {activeImdb && (
                          <>
                            <span className="opacity-40">·</span>
                            <span className="inline-flex items-center gap-1 font-semibold text-[#F4F5F7]">
                              <Star className="h-3 w-3 text-[#F5B942]" fill="currentColor" />
                              <span>IMDb {activeImdb.scoreText}</span>
                            </span>
                          </>
                        )}
                      </div>
                      <div className="pt-1.5 flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenDetail(activeItem);
                          }}
                          className="inline-flex items-center gap-1.5 rounded-full bg-[#F4F5F7] px-4 py-2 text-xs font-extrabold text-[#0A0B0F] cursor-pointer"
                        >
                          <span>Explore {isTvSeries(activeItem) ? "Series" : "Film"}</span>
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </button>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            aria-label="Previous film"
                            onClick={(e) => {
                              e.stopPropagation();
                              stepDeck(-1);
                            }}
                            className="grid h-9 w-9 place-items-center rounded-full bg-black/45 backdrop-blur-md text-[#F4F5F7] cursor-pointer"
                          >
                            <ChevronLeft className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            aria-label="Next film"
                            onClick={(e) => {
                              e.stopPropagation();
                              stepDeck(1);
                            }}
                            className="grid h-9 w-9 place-items-center rounded-full bg-black/45 backdrop-blur-md text-[#F4F5F7] cursor-pointer"
                          >
                            <ChevronRight className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </article>

                {/* Horizontal Snap Filmstrip */}
                <div className="flex gap-2.5 overflow-x-auto no-scrollbar snap-x snap-mandatory pb-1">
                  {deck.map((item, idx) => {
                    const ck = getCompositeKey(item);
                    const active = idx === safeIdx;
                    const pUrl = getCurtainPoster(item);
                    return (
                      <button
                        key={`strip-${ck}`}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setActiveIdx(idx)}
                        className={cn(
                          "group relative w-[86px] sm:w-[104px] shrink-0 snap-start aspect-[2/3] rounded-xl overflow-hidden bg-[#141918] cursor-pointer transition-opacity motion-reduce:transition-none",
                          active ? "opacity-100" : "opacity-65 hover:opacity-95"
                        )}
                      >
                        {pUrl && !failedImages[`s:${ck}`] ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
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
            </div>
          ) : null}
        </>
      )}
    </section>
  );
}
