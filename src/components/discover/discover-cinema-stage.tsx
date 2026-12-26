"use client";

import * as React from "react";
import {
  ArrowUpRight,
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Clapperboard,
  Compass,
  Dices,
  Film,
  Heart,
  Palette,
  Star,
  Ticket,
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
import { useDragScroll } from "@/lib/use-drag-scroll";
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
 * Calm, Borderless Screening Stage.
 * - Zero divider lines, zero borders, zero top/bottom accent bars, zero heavy 3D tilts.
 * - Full-width balanced mode bar (Mood/Surprise/Genre/Cinema/Quick Pick) with fresh icons.
 * - Compact widescreen banner (~380px) paired with a simple, classy 5-poster strip underneath.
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
  const stageStripDrag = useDragScroll<HTMLDivElement>();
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
    { id: "mood", label: "Mood", icon: Palette },
    { id: "surprise", label: "Surprise", icon: Dices },
    { id: "genre", label: "Genre", icon: Clapperboard },
    { id: "cinema", label: "Cinema", icon: Compass },
    { id: "quick", label: "Quick Pick", icon: Ticket },
  ];

  const markImgFailed = (id: string) => {
    setFailedImages((prev) => (prev[id] ? prev : { ...prev, [id]: true }));
  };

  return (
    <section
      aria-label="Your Next Movie Starts Here"
      data-testid="discover-cinema-stage"
      className="pt-1 w-full"
    >
      {/* ── Editorial Title & Borderless Content Type Switch ── */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-[10.5px] font-semibold uppercase tracking-[0.2em] text-[#8A949E] mb-1.5 whitespace-nowrap">
            <span className="inline-block h-1.5 w-1.5 rounded-full bg-[#00C878] shrink-0" />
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
          <h2 className="font-heading text-2xl sm:text-[32px] font-extrabold tracking-[-0.02em] text-[#F4F5F7] leading-tight">
            {isTvMode ? "Your Next Series " : "Your Next Movie "}
            <span className="font-serif italic font-normal text-[27px] sm:text-[36px] text-[#E6ECE9]/90">
              Starts Here
            </span>
          </h2>
          <p className="mt-1 text-xs sm:text-[13px] text-[#8D969E] max-w-2xl">
            {contextNote}
          </p>
        </div>

        {onChangeContentType && (
          <div
            role="tablist"
            aria-label="Content Type"
            className="inline-flex self-start sm:self-end items-center gap-1 shrink-0"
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
                    "rounded-full px-4 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#00C878]",
                    active
                      ? "bg-[#F4F5F7] text-[#0A0B0F]"
                      : "text-[#8D969E] hover:bg-white/[0.06] hover:text-[#F4F5F7]"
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
          className="rounded-2xl bg-[#111514] p-8 text-center space-y-3"
        >
          <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-[#8D969E]">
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
          {/* ── Full-Width Borderless 5-Mode Selector (No Lines, Fresh Icons) ── */}
          <div className="mb-4 w-full space-y-2.5">
            <div
              role="tablist"
              aria-label="Discovery curation mode"
              data-testid="stage-mode-bar"
              className="w-full flex overflow-x-auto no-scrollbar sm:grid sm:grid-cols-5 gap-2"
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
                      "flex-none sm:w-full inline-flex items-center justify-center gap-2 rounded-full px-4 py-2 text-[13px] font-semibold whitespace-nowrap transition-colors motion-reduce:transition-none cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#00C878]",
                      active
                        ? "bg-white/[0.12] text-[#F4F5F7]"
                        : "bg-transparent text-[#8D969E] hover:bg-white/[0.05] hover:text-[#E5E7EB]"
                    )}
                  >
                    <Icon
                      className={cn(
                        "h-4 w-4 shrink-0 transition-colors",
                        active ? "text-[#00C878]" : "text-[#6E7780]"
                      )}
                    />
                    <span>{m.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Full-Width Borderless Sub-Rail */}
            <div className="min-h-[34px] w-full flex items-center" data-testid="stage-sub-bar">
              {mode === "mood" && (
                <div className="w-full flex overflow-x-auto no-scrollbar sm:grid sm:grid-cols-4 lg:grid-cols-8 gap-2">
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
                          "flex-none sm:w-full rounded-full px-3.5 sm:px-2.5 py-1.5 text-xs font-semibold text-center whitespace-nowrap transition-colors motion-reduce:transition-none cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#00C878]",
                          active
                            ? "bg-[#F4F5F7] text-[#0A0B0F]"
                            : "bg-white/[0.04] text-[#9BA4AD] hover:bg-white/[0.08] hover:text-[#F4F5F7]"
                        )}
                      >
                        {mood.id}
                      </button>
                    );
                  })}
                </div>
              )}

              {mode === "genre" && (
                <div className="w-full flex overflow-x-auto no-scrollbar sm:grid sm:grid-cols-5 lg:grid-cols-10 gap-2">
                  {activeGenreOptions.map((g) => {
                    const active = activeGenre.id === g.id;
                    return (
                      <button
                        key={g.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => onSelectGenre(g)}
                        className={cn(
                          "flex-none sm:w-full rounded-full px-3.5 sm:px-2 py-1.5 text-xs font-semibold text-center whitespace-nowrap transition-colors cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#00C878]",
                          active
                            ? "bg-[#F4F5F7] text-[#0A0B0F]"
                            : "bg-white/[0.04] text-[#9BA4AD] hover:bg-white/[0.08] hover:text-[#F4F5F7]"
                        )}
                      >
                        {g.label}
                      </button>
                    );
                  })}
                </div>
              )}

              {mode === "cinema" && (
                <div className="w-full flex overflow-x-auto no-scrollbar sm:grid sm:grid-cols-3 lg:grid-cols-9 gap-2">
                  {CINEMA_REGIONS.map((region) => {
                    const active = selectedCinema.id === region.id;
                    return (
                      <button
                        key={region.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => onSelectCinema(region)}
                        className={cn(
                          "flex-none sm:w-full rounded-full px-3.5 sm:px-2 py-1.5 text-xs font-semibold text-center whitespace-nowrap truncate transition-colors cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#00C878]",
                          active
                            ? "bg-[#F4F5F7] text-[#0A0B0F]"
                            : "bg-white/[0.04] text-[#9BA4AD] hover:bg-white/[0.08] hover:text-[#F4F5F7]"
                        )}
                      >
                        {region.label}
                      </button>
                    );
                  })}
                </div>
              )}

              {mode === "quick" && (
                <div className="w-full grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {[
                    { id: "unexpected" as const, label: "Something Unexpected", hint: "Surreal & genre-bending" },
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
                          "w-full flex items-center justify-center gap-2 rounded-full px-4 py-1.5 text-xs font-semibold transition-colors cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#00C878]",
                          active
                            ? "bg-[#F4F5F7] text-[#0A0B0F]"
                            : "bg-white/[0.04] text-[#9BA4AD] hover:bg-white/[0.08] hover:text-[#F4F5F7]"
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
                <div className="w-full grid grid-cols-1 sm:grid-cols-4 gap-2 items-center">
                  <select
                    aria-label="Surprise Genre"
                    value={surpriseGenre}
                    onChange={(e) => onChangeSurpriseGenre(e.target.value)}
                    className="w-full rounded-full bg-white/[0.05] px-4 py-1.5 text-xs font-semibold text-[#F4F5F7] hover:bg-white/[0.09] outline-none cursor-pointer"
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
                    className="w-full rounded-full bg-white/[0.05] px-4 py-1.5 text-xs font-semibold text-[#F4F5F7] hover:bg-white/[0.09] outline-none cursor-pointer"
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
                    className="w-full rounded-full bg-white/[0.05] px-4 py-1.5 text-xs font-semibold text-[#F4F5F7] hover:bg-white/[0.09] outline-none cursor-pointer"
                  >
                    <option value={6.5} className="bg-[#111514]">6.5+ Acclaimed</option>
                    <option value={7.5} className="bg-[#111514]">7.5+ High Score</option>
                    <option value={8.0} className="bg-[#111514]">8.0+ Masterworks</option>
                  </select>
                  <button
                    type="button"
                    onClick={onSpinSurprise}
                    disabled={surpriseLoading}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#F4F5F7] px-5 py-1.5 text-xs font-bold text-[#0A0B0F] hover:bg-white transition-colors cursor-pointer disabled:opacity-60"
                  >
                    <Dices className={cn("h-3.5 w-3.5", surpriseLoading && "animate-spin")} />
                    <span>{surpriseLoading ? "Picking..." : "Shuffle New Pick"}</span>
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* ── Loading Skeleton ── */}
          {!activeItem && isLoading ? (
            <div className="space-y-4 animate-pulse">
              <div className="h-[320px] sm:h-[360px] w-full rounded-2xl bg-[#111615]" />
              <div className="grid grid-cols-5 gap-3.5">
                {Array.from({ length: 5 }).map((_, i) => (
                  <div key={i} className="aspect-[2/3] rounded-xl bg-[#111514]" />
                ))}
              </div>
            </div>
          ) : activeItem ? (
            <div
              onKeyDown={handleStageKeyDown}
              className={cn(
                "space-y-4 transition-opacity duration-200 motion-reduce:transition-none",
                isLoading && "opacity-75"
              )}
            >
              {/* ── Compact, Calm, Borderless Widescreen Banner (~360px) ── */}
              <article
                data-testid="panoramic-stage"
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
                className="group relative w-full h-[330px] sm:h-[360px] lg:h-[380px] overflow-hidden rounded-2xl bg-[#0C100F] cursor-pointer"
              >
                {/* Full-Bleed Backdrop */}
                <div className="absolute inset-0">
                  {activeHeroSrc && !failedImages[`bg:${activeKey}`] ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      key={`bg:${activeKey}`}
                      src={activeHeroSrc}
                      alt={activeItem.title}
                      loading="eager"
                      decoding="async"
                      onError={() => markImgFailed(`bg:${activeKey}`)}
                      className="h-full w-full object-cover object-center transition-transform duration-500 ease-out group-hover:scale-[1.02] motion-reduce:transition-none"
                    />
                  ) : (
                    <div className="h-full w-full bg-[#121716]" />
                  )}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0"
                    style={{
                      background:
                        "linear-gradient(90deg, rgba(8,10,9,0.92) 0%, rgba(8,10,9,0.68) 42%, rgba(8,10,9,0.16) 76%, rgba(8,10,9,0.22) 100%), linear-gradient(180deg, rgba(8,10,9,0.18) 0%, rgba(8,10,9,0.08) 46%, rgba(8,10,9,0.82) 100%)",
                    }}
                  />
                </div>

                {/* Inner Overlay Content */}
                <div className="relative z-10 flex h-full flex-col justify-between p-5 sm:p-8 lg:p-9">
                  <div className="flex items-center justify-between gap-3">
                    <div className="inline-flex items-center gap-2 text-[10.5px] font-semibold uppercase tracking-[0.2em] text-[#E6ECE9]/85 whitespace-nowrap tabular-nums">
                      <span className="text-[#00C878]">{String(safeIdx + 1).padStart(2, "0")}</span>
                      <span className="opacity-35">/</span>
                      <span>{isTvSeries(activeItem) ? "Series" : "Feature Film"}</span>
                      <span className="opacity-35">·</span>
                      <span>{getLangLabel(activeItem)}</span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        aria-pressed={activeInWatchlist}
                        aria-label={activeInWatchlist ? `Remove ${activeItem.title} from Watchlist` : `Add ${activeItem.title} to Watchlist`}
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleWatchlist(activeItem);
                        }}
                        className={cn(
                          "grid h-9 w-9 place-items-center rounded-full backdrop-blur-md transition-colors cursor-pointer",
                          activeInWatchlist
                            ? "bg-[#00C878]/20 text-[#00C878]"
                            : "bg-black/40 text-[#F4F5F7] hover:bg-black/65"
                        )}
                      >
                        <Bookmark className="h-4 w-4" fill={activeInWatchlist ? "currentColor" : "none"} />
                      </button>
                      <button
                        type="button"
                        aria-pressed={activeInFavorite}
                        aria-label={activeInFavorite ? `Remove ${activeItem.title} from Favorites` : `Add ${activeItem.title} to Favorites`}
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleFavorite(activeItem);
                        }}
                        className={cn(
                          "grid h-9 w-9 place-items-center rounded-full backdrop-blur-md transition-colors cursor-pointer",
                          activeInFavorite
                            ? "bg-[#00C878]/20 text-[#00C878]"
                            : "bg-black/40 text-[#F4F5F7] hover:bg-black/65"
                        )}
                      >
                        <Heart className="h-4 w-4" fill={activeInFavorite ? "currentColor" : "none"} />
                      </button>
                    </div>
                  </div>

                  <div className="max-w-xl space-y-2.5">
                    {getGenres(activeItem, 3).length > 0 && (
                      <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-[#CBD2D9]/85">
                        {getGenres(activeItem, 3).join(" · ")}
                      </p>
                    )}

                    <h3
                      data-testid="stage-active-title"
                      className="font-heading text-2xl sm:text-3xl lg:text-[38px] font-extrabold tracking-[-0.02em] text-[#F4F5F7] leading-[1.06] line-clamp-2"
                    >
                      {activeItem.title}
                    </h3>

                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#CBD2D9] tabular-nums">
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
                      <p className="text-xs sm:text-[13.5px] text-[#E6ECE9]/85 leading-relaxed line-clamp-2 max-w-[54ch]">
                        {activeItem.overview}
                      </p>
                    )}

                    <div className="pt-1.5 flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenDetail(activeItem);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-full bg-[#F4F5F7] px-4 py-2 text-xs font-extrabold text-[#0A0B0F] hover:bg-white transition-colors cursor-pointer"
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
                          className="grid h-8 w-8 place-items-center rounded-full bg-black/45 backdrop-blur-md text-[#F4F5F7] hover:bg-black/70 transition-colors cursor-pointer"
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
                          className="grid h-8 w-8 place-items-center rounded-full bg-black/45 backdrop-blur-md text-[#F4F5F7] hover:bg-black/70 transition-colors cursor-pointer"
                        >
                          <ChevronRight className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </article>

              {/* ── Simple, Classy Borderless 5-Poster Selector Row ── */}
              <div
                ref={stageStripDrag.ref}
                {...stageStripDrag.handlers}
                className={cn(
                  "flex gap-3 overflow-x-auto no-scrollbar sm:grid sm:grid-cols-5 sm:gap-4",
                  stageStripDrag.className
                )}
                aria-label="Featured lineup"
              >
                {deck.map((item, idx) => {
                  const ck = getCompositeKey(item);
                  const active = idx === safeIdx;
                  const pSrc = getPoster(item);
                  const imdb = getVerifiedExternalRatings(item).imdb;

                  return (
                    <button
                      key={`pick-${ck}`}
                      type="button"
                      data-testid={`stage-thumb-${idx}`}
                      data-active={active ? "true" : "false"}
                      aria-pressed={active}
                      onMouseEnter={() => {
                        if (!active) setActiveIdx(idx);
                      }}
                      onFocus={() => {
                        if (!active) setActiveIdx(idx);
                      }}
                      onClick={() => {
                        if (active) onOpenDetail(item);
                        else setActiveIdx(idx);
                      }}
                      className={cn(
                        "group flex-none w-[124px] sm:w-auto text-left flex flex-col gap-2 cursor-pointer transition-opacity duration-200 motion-reduce:transition-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#00C878]",
                        active ? "opacity-100" : "opacity-60 hover:opacity-95"
                      )}
                    >
                      <div className="relative aspect-[16/10] w-full rounded-xl overflow-hidden bg-[#121615]">
                        {pSrc && !failedImages[`t:${ck}`] ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            key={`t:${ck}`}
                            src={(item.backdrop_path ? getTmdbImageUrl(item.backdrop_path, "w500") : null) || pSrc}
                            alt={item.title}
                            loading="eager"
                            decoding="async"
                            onError={() => markImgFailed(`t:${ck}`)}
                            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03] motion-reduce:transition-none"
                          />
                        ) : (
                          <div className="h-full w-full grid place-items-center text-[#6E7780]">
                            <Film className="h-5 w-5 opacity-40" />
                          </div>
                        )}
                      </div>
                      <div className="flex items-center justify-between gap-2 px-0.5 min-w-0">
                        <span
                          className={cn(
                            "text-xs truncate",
                            active ? "font-bold text-[#F4F5F7]" : "font-medium text-[#9BA4AD]"
                          )}
                        >
                          {item.title}
                        </span>
                        {imdb && (
                          <span className="shrink-0 inline-flex items-center gap-0.5 text-[10.5px] font-semibold text-[#CBD2D9] tabular-nums">
                            <Star className="h-2.5 w-2.5 text-[#F5B942]" fill="currentColor" />
                            <span>{imdb.scoreText}</span>
                          </span>
                        )}
                      </div>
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
