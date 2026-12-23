"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  Search,
  Sparkles,
  AudioLines,
  X,
  Bookmark,
  Loader2,
  ArrowRight,
  AlertCircle,
} from "lucide-react";
import { tmdbAiSearch, tmdbMultiSearch } from "@/lib/tmdb-service";
import { filterSafePublicMovies } from "@/lib/content-safety";
import { useExternalRatingsMap } from "@/lib/use-external-ratings";
import { getVerifiedExternalRatings } from "@/lib/external-ratings";
import { useVoiceSearch, VOICE_LANGUAGE_OPTIONS } from "@/lib/use-voice-search";
import { useLibrary } from "@/lib/library-store";
import { getCompositeKey, getMediaDetailPath, isSameMedia, isTvSeries } from "@/lib/media-identity";
import { formatYear } from "@/lib/utils";
import {
  LightFilament,
  getFilmGlow,
  getGlassBackdropUrl,
  getGlassPosterUrl,
  useHeaderTrendingPool,
} from "./header-glass-shared";
import type { Movie } from "@/types";

const AI_MOOD_CUES = ["Mind-bending", "Tamil noir", "Slow-burn", "Epic"];

export interface BorderlessSearchVeilProps {
  isOpen: boolean;
  onClose: () => void;
  onToast?: (msg: string) => void;
}

/**
 * UI 1 — Search Icon: "Borderless Light-Veil Spotlight"
 * Chromatic smoked glass with living idle jump orbs, AI mood aurora,
 * real Web Speech voice capture, and live server-proxied TMDB multi-search.
 */
export function BorderlessSearchVeil({
  isOpen,
  onClose,
  onToast,
}: BorderlessSearchVeilProps) {
  const router = useRouter();
  const library = useLibrary();
  const { pool: trendingPool } = useHeaderTrendingPool(isOpen);

  const [query, setQuery] = React.useState("");
  const [aiMode, setAiMode] = React.useState(false);
  const [results, setResults] = React.useState<Movie[]>([]);
  const [isSearching, setIsSearching] = React.useState(false);
  const [searchError, setSearchError] = React.useState<string | null>(null);
  const [activeIdx, setActiveIdx] = React.useState(0);
  const [spot, setSpot] = React.useState({ x: 50, y: 18 });
  const [failedPosters, setFailedPosters] = React.useState<Record<string, boolean>>({});
  const reqSeqRef = React.useRef(0);

  const navigateToDiscover = React.useCallback(
    (q: string, ai: boolean) => {
      const clean = q.trim();
      if (!clean) return;
      router.push(`/discover?q=${encodeURIComponent(clean)}${ai ? "&ai=1" : ""}`);
      onClose();
    },
    [router, onClose]
  );

  const voice = useVoiceSearch({
    onTranscript: (spoken) => setQuery(spoken),
    onFinalTranscript: (spoken) => setQuery(spoken),
  });

  React.useEffect(() => {
    if (!isOpen) {
      voice.stopVoice();
      setActiveIdx(0);
      setSearchError(null);
    }
  }, [isOpen, voice.stopVoice]);

  React.useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, onClose]);

  // Real debounced server-proxied TMDB search (zero exposed API keys)
  React.useEffect(() => {
    if (!isOpen) return;
    const trimmed = query.trim();
    if (!trimmed) {
      setResults([]);
      setIsSearching(false);
      setSearchError(null);
      return;
    }

    const seq = ++reqSeqRef.current;
    const timer = window.setTimeout(async () => {
      setIsSearching(true);
      setSearchError(null);
      try {
        const res = aiMode
          ? await tmdbAiSearch(trimmed)
          : await tmdbMultiSearch(trimmed, 1);
        if (seq !== reqSeqRef.current) return;
        if (res.error) {
          setSearchError(res.error);
          setResults([]);
        } else {
          const safe = filterSafePublicMovies(res.results || []);
          const seen = new Set<string>();
          const deduped: Movie[] = [];
          for (const m of safe) {
            const k = getCompositeKey(m);
            if (!m.tmdb_id || seen.has(k)) continue;
            seen.add(k);
            deduped.push(m);
            if (deduped.length >= 8) break;
          }
          setResults(deduped);
        }
      } catch {
        if (seq !== reqSeqRef.current) return;
        setSearchError("Unable to reach catalog search right now.");
        setResults([]);
      } finally {
        if (seq === reqSeqRef.current) setIsSearching(false);
      }
    }, 260);

    return () => window.clearTimeout(timer);
  }, [query, aiMode, isOpen]);

  // Hydrate verified IMDb / Letterboxd ratings (never TMDB vote_average)
  const displayStrip = React.useMemo(
    () => (query.trim() ? results.slice(0, 4) : trendingPool.slice(0, 6)),
    [query, results, trendingPool]
  );
  const { enrichMovie } = useExternalRatingsMap(isOpen ? displayStrip : []);

  const ratedResults = React.useMemo(
    () => results.slice(0, 4).map(enrichMovie),
    [results, enrichMovie]
  );

  const idleOrbs = React.useMemo(() => {
    const merged: Movie[] = [];
    const seen = new Set<string>();
    for (const m of [...(library.movies || []).slice(0, 3), ...trendingPool]) {
      const k = getCompositeKey(m);
      if (!m.tmdb_id || seen.has(k)) continue;
      seen.add(k);
      merged.push(m);
      if (merged.length >= 6) break;
    }
    return merged;
  }, [library.movies, trendingPool]);

  const activeList = query.trim() ? ratedResults : idleOrbs;
  const safeIdx = activeList.length > 0 ? Math.min(activeIdx, activeList.length - 1) : 0;
  const focusedItem = activeList[safeIdx] || trendingPool[0] || null;

  React.useEffect(() => {
    setActiveIdx(0);
  }, [query, aiMode]);

  if (!isOpen) return null;

  const focusedGlow = getFilmGlow(focusedItem);
  const activeBackdrop = getGlassBackdropUrl(focusedItem);
  const filamentMode = voice.isListening ? "voice" : aiMode ? "ai" : "idle";
  const showResultsGrid = Boolean(query.trim()) || aiMode || voice.isListening;

  const activeGlow = voice.isListening
    ? "rgba(45, 212, 191, 0.44)"
    : aiMode
      ? "rgba(167, 139, 250, 0.46)"
      : focusedGlow.glow;
  const activeGlow2 = voice.isListening
    ? "rgba(56, 189, 248, 0.32)"
    : aiMode
      ? "rgba(244, 114, 182, 0.32)"
      : focusedGlow.glow2;

  const isSavedInLibrary = (m: Movie) =>
    (library.movies || []).some(
      (entry) => isSameMedia(entry, m) && (entry.status === "want" || entry.status === "watching" || entry.status === "watched")
    );

  const handleToggleWatchlist = async (m: Movie) => {
    const existing = (library.movies || []).find((entry) => isSameMedia(entry, m));
    if (existing) {
      await library.removeFromWatchlist(Number(m.tmdb_id || m.id), m.media_type);
      onToast?.(`Removed ${m.title}`);
    } else {
      await library.addToWatchlist(m);
      onToast?.(`Saved ${m.title}`);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[74px] px-4 bg-black/25 backdrop-blur-[2px]"
      onClick={onClose}
      data-testid="header-search-veil-backdrop"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Search films, series, and directors"
        data-testid="header-search-veil"
        onClick={(e) => e.stopPropagation()}
        onMouseMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          setSpot({
            x: Math.round(((e.clientX - r.left) / r.width) * 100),
            y: Math.round(((e.clientY - r.top) / r.height) * 100),
          });
        }}
        className="glass-veil-in relative w-full max-w-[492px] rounded-[28px] overflow-hidden p-4 text-white"
        style={{
          background:
            "linear-gradient(150deg, rgba(24, 30, 46, 0.78) 0%, rgba(10, 13, 22, 0.90) 100%)",
          backdropFilter: "blur(42px) saturate(195%)",
          WebkitBackdropFilter: "blur(42px) saturate(195%)",
          boxShadow: `0 38px 98px -18px rgba(0, 0, 0, 0.94), 0 0 72px -22px ${activeGlow}`,
        }}
      >
        {/* Refracted Movie Backdrop Wash */}
        {activeBackdrop && (
          <img
            src={activeBackdrop}
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full object-cover scale-125 blur-[46px] opacity-[0.26] transition-all duration-700"
          />
        )}

        {/* Dual-Lobe Breathing Auras */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-16 -left-10 h-44 w-56 rounded-full blur-3xl transition-colors duration-700 aura-float"
          style={{ background: activeGlow }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-16 -right-10 h-44 w-56 rounded-full blur-3xl transition-colors duration-700 aura-float-slow"
          style={{ background: activeGlow2 }}
        />

        {/* Cursor-Tracked Specular Dome */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background: `radial-gradient(circle 190px at ${spot.x}% ${spot.y}%, rgba(255,255,255,0.12), transparent 72%)`,
          }}
        />

        {/* Top Optical Glass Rim Reflection */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-8 top-0 h-[1px]"
          style={{
            background:
              "linear-gradient(90deg, transparent, rgba(255,255,255,0.4), transparent)",
          }}
        />

        {/* Input Bar */}
        <div className="relative z-10 flex items-center gap-2.5">
          <div
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-white/90 transition-colors"
            style={{
              background: voice.isListening
                ? "rgba(45, 212, 191, 0.25)"
                : aiMode
                  ? "rgba(167, 139, 250, 0.25)"
                  : "rgba(255, 255, 255, 0.10)",
            }}
          >
            {isSearching ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Search className="h-4 w-4" strokeWidth={1.75} />
            )}
          </div>

          <input
            type="text"
            autoFocus
            data-testid="header-search-input"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              voice.clearVoiceFeedback();
            }}
            onKeyDown={(e) => {
              if (e.key === "ArrowRight") {
                setActiveIdx((i) => Math.min(Math.max(0, activeList.length - 1), i + 1));
              } else if (e.key === "ArrowLeft") {
                setActiveIdx((i) => Math.max(0, i - 1));
              } else if (e.key === "Enter") {
                if (query.trim()) {
                  navigateToDiscover(query, aiMode);
                } else if (focusedItem) {
                  router.push(getMediaDetailPath(focusedItem));
                  onClose();
                }
              }
            }}
            placeholder={
              voice.isListening
                ? "Listening..."
                : aiMode
                  ? "Ask by mood, twist, or vibe..."
                  : "Search films, series, directors..."
            }
            className="w-full min-w-0 bg-transparent text-[13.5px] font-medium text-white placeholder-white/45 focus:outline-none"
          />

          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={() => setAiMode((v) => !v)}
              aria-label="Toggle AI search mode"
              aria-pressed={aiMode}
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1.5 text-[10.5px] font-bold transition-all cursor-pointer ${
                aiMode
                  ? "bg-gradient-to-r from-violet-400 to-fuchsia-400 text-[#080A0F] shadow-[0_0_16px_rgba(167,139,250,0.6)]"
                  : "bg-white/[0.08] text-white/75 hover:bg-white/[0.14] hover:text-white"
              }`}
            >
              <Sparkles className="h-3 w-3" strokeWidth={2} />
              <span>AI</span>
            </button>

            <button
              type="button"
              onClick={voice.toggleVoice}
              aria-label={voice.isListening ? "Stop voice search" : "Toggle voice search"}
              aria-pressed={voice.isListening}
              className={`flex h-7 w-7 items-center justify-center rounded-full transition-all cursor-pointer ${
                voice.isListening
                  ? "bg-teal-300 text-[#080A0F] shadow-[0_0_16px_rgba(45,212,191,0.75)]"
                  : "bg-white/[0.08] text-white/75 hover:bg-white/[0.14] hover:text-white"
              }`}
            >
              <AudioLines className="h-3.5 w-3.5" strokeWidth={1.85} />
            </button>

            <button
              type="button"
              onClick={() => {
                if (query) {
                  setQuery("");
                  voice.clearVoiceFeedback();
                } else {
                  onClose();
                }
              }}
              aria-label={query ? "Clear search" : "Close search"}
              className="flex h-7 w-7 items-center justify-center rounded-full text-white/50 hover:bg-white/[0.10] hover:text-white transition-colors cursor-pointer"
            >
              <X className="h-3.5 w-3.5" strokeWidth={1.85} />
            </button>
          </div>
        </div>

        {/* Morphing Chromatic Filament */}
        <div className="relative z-10 mt-3">
          <LightFilament
            mode={filamentMode}
            accent={focusedGlow.accent}
            typing={Boolean(query.trim())}
          />
        </div>

        {/* Voice Feedback + Language Selector */}
        {(voice.isListening || voice.voiceError || voice.voiceStatusText) && (
          <div className="relative z-10 mt-2.5 space-y-2">
            {(voice.voiceError || voice.voiceStatusText) && (
              <div
                role="status"
                className={`flex items-center justify-between gap-2 rounded-full px-3 py-1.5 text-[11px] ${
                  voice.voiceError
                    ? "bg-rose-500/20 text-rose-200"
                    : "bg-teal-400/20 text-teal-100"
                }`}
              >
                <span className="truncate flex items-center gap-1.5">
                  {voice.voiceError && <AlertCircle className="h-3 w-3 shrink-0" />}
                  {voice.voiceError || voice.voiceStatusText}
                </span>
                <button
                  type="button"
                  onClick={voice.clearVoiceFeedback}
                  aria-label="Dismiss voice notice"
                  className="opacity-75 hover:opacity-100 cursor-pointer"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            )}
            <div className="flex flex-wrap items-center gap-1 px-1">
              <span className="text-[9.5px] uppercase tracking-wider text-white/45 mr-1">Mic Lang</span>
              {VOICE_LANGUAGE_OPTIONS.map((opt) => (
                <button
                  key={opt.code}
                  type="button"
                  onClick={() => voice.setVoiceLang(opt.code)}
                  className={`rounded-full px-2 py-0.5 text-[9.5px] font-semibold transition-colors cursor-pointer ${
                    voice.voiceLang === opt.code
                      ? "bg-teal-300 text-[#080A0F]"
                      : "bg-white/[0.08] text-white/70 hover:bg-white/[0.15] hover:text-white"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* AI Mood Cues */}
        {aiMode && (
          <div className="relative z-10 mt-3 flex flex-wrap items-center gap-1.5">
            {AI_MOOD_CUES.map((cue) => (
              <button
                key={cue}
                type="button"
                onClick={() => setQuery(cue)}
                className="rounded-full bg-white/[0.08] px-3 py-1 text-[10.5px] font-semibold text-white/85 hover:bg-white hover:text-[#080A0F] transition-colors cursor-pointer"
              >
                {cue}
              </button>
            ))}
          </div>
        )}

        {/* Idle State: Instant-Jump Glowing Cinema Orbs (Live library + trending) */}
        {!showResultsGrid && idleOrbs.length > 0 && (
          <div className="relative z-10 mt-3.5 flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
            {idleOrbs.map((item, idx) => {
              const k = getCompositeKey(item);
              const active = idx === safeIdx;
              const poster = !failedPosters[k] ? getGlassPosterUrl(item, 154) : null;
              const glow = getFilmGlow(item);
              return (
                <button
                  key={k}
                  type="button"
                  onMouseEnter={() => setActiveIdx(idx)}
                  onClick={() => {
                    router.push(getMediaDetailPath(item));
                    onClose();
                  }}
                  title={`${item.title} (${formatYear(item.release_date) || "TBA"})`}
                  className="group flex shrink-0 items-center gap-2 rounded-full py-1 pl-1 pr-3 transition-all duration-200 cursor-pointer"
                  style={{
                    background: active
                      ? "rgba(255, 255, 255, 0.14)"
                      : "rgba(255, 255, 255, 0.06)",
                    boxShadow: active ? `0 0 18px -6px ${glow.glow}` : "none",
                  }}
                >
                  <div
                    className="h-6 w-6 shrink-0 rounded-full overflow-hidden"
                    style={{ background: `linear-gradient(155deg, ${glow.p1}, ${glow.p0})` }}
                  >
                    {poster && (
                      <img
                        src={poster}
                        alt=""
                        onError={() => setFailedPosters((p) => ({ ...p, [k]: true }))}
                        className="h-full w-full object-cover"
                      />
                    )}
                  </div>
                  <span className="max-w-[92px] truncate text-[11px] font-medium text-white/85 group-hover:text-white">
                    {item.title.split(":")[0]}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* Live 4-Poster Borderless Result Strip */}
        {showResultsGrid && query.trim() && (
          <div className="relative z-10 mt-3.5">
            {searchError ? (
              <div className="py-5 text-center text-xs text-rose-200">{searchError}</div>
            ) : isSearching && ratedResults.length === 0 ? (
              <div className="grid grid-cols-4 gap-2.5">
                {[0, 1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="aspect-[2/3] w-full rounded-xl bg-white/[0.06] animate-pulse"
                  />
                ))}
              </div>
            ) : ratedResults.length === 0 ? (
              <div className="py-6 text-center text-xs text-white/55">
                No matches for &ldquo;{query}&rdquo;
              </div>
            ) : (
              <>
                <div className="grid grid-cols-4 gap-2.5">
                  {ratedResults.map((item, idx) => {
                    const k = getCompositeKey(item);
                    const saved = isSavedInLibrary(item);
                    const poster = !failedPosters[k] ? getGlassPosterUrl(item, 342) : null;
                    const active = idx === safeIdx;
                    const glow = getFilmGlow(item);
                    const ext = getVerifiedExternalRatings(item).primary;
                    const yr = formatYear(item.release_date || item.first_air_date);

                    return (
                      <div
                        key={k}
                        onMouseEnter={() => setActiveIdx(idx)}
                        onClick={() => {
                          router.push(getMediaDetailPath(item));
                          onClose();
                        }}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            router.push(getMediaDetailPath(item));
                            onClose();
                          }
                        }}
                        className="group flex flex-col cursor-pointer transition-transform duration-200 hover:-translate-y-1 focus:outline-none"
                      >
                        <div
                          className="relative aspect-[2/3] w-full rounded-xl overflow-hidden transition-shadow duration-300"
                          style={{
                            background: `linear-gradient(155deg, ${glow.p1}, ${glow.p0})`,
                            boxShadow: active
                              ? `0 14px 30px -10px rgba(0,0,0,0.92), 0 0 22px -6px ${glow.glow}`
                              : "0 10px 22px -12px rgba(0,0,0,0.85)",
                          }}
                        >
                          {poster ? (
                            <img
                              src={poster}
                              alt={item.title}
                              onError={() => setFailedPosters((p) => ({ ...p, [k]: true }))}
                              className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                            />
                          ) : (
                            <div className="flex h-full w-full items-end p-2 text-[10px] font-semibold text-white/80">
                              {item.title}
                            </div>
                          )}
                          <button
                            type="button"
                            aria-label={saved ? `Remove ${item.title}` : `Save ${item.title}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              void handleToggleWatchlist(item);
                            }}
                            className={`absolute top-1.5 right-1.5 flex h-6 w-6 items-center justify-center rounded-full backdrop-blur-md transition-all cursor-pointer ${
                              saved
                                ? "bg-white text-[#080A0F]"
                                : "bg-[#080A0F]/70 text-white opacity-100 md:opacity-0 md:group-hover:opacity-100"
                            }`}
                          >
                            <Bookmark
                              className="h-3 w-3"
                              fill={saved ? "currentColor" : "none"}
                              strokeWidth={2}
                            />
                          </button>
                        </div>
                        <div className="mt-1.5 truncate text-[11px] font-semibold text-white/90">
                          {item.title}
                        </div>
                        <div className="text-[9.5px] text-white/50 truncate tabular-nums">
                          {yr || "TBA"} · {isTvSeries(item) ? "TV" : ext ? `${ext.source} ${ext.scoreText}` : "Film"}
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="mt-3 flex items-center justify-end">
                  <button
                    type="button"
                    onClick={() => navigateToDiscover(query, aiMode)}
                    className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.08] px-3 py-1 text-[10.5px] font-semibold text-white/85 hover:bg-white hover:text-[#080A0F] transition-colors cursor-pointer"
                  >
                    <span>All results on Discover</span>
                    <ArrowRight className="h-3 w-3" />
                  </button>
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
