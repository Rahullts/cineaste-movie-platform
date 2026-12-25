"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  Search,
  Sparkles,
  AudioLines,
  Link2,
  X,
  Eye,
  Heart,
  FolderPlus,
  Plus,
  Check,
  Loader2,
  AlertCircle,
} from "lucide-react";
import { tmdbAiSearch, tmdbMultiSearch } from "@/lib/tmdb-service";
import { filterSafePublicMovies } from "@/lib/content-safety";
import { useExternalRatingsMap } from "@/lib/use-external-ratings";
import { getVerifiedExternalRatings } from "@/lib/external-ratings";
import { useVoiceSearch, VOICE_LANGUAGE_OPTIONS } from "@/lib/use-voice-search";
import { useLibrary } from "@/lib/library-store";
import { isWatchedStatus } from "@/lib/status-utils";
import { getCompositeKey, getMediaDetailPath, isSameMedia, isTvSeries } from "@/lib/media-identity";
import { formatYear } from "@/lib/utils";
import {
  LightFilament,
  SMOKED_GLASS_STYLE,
  getFilmGlow,
  getGlassBackdropUrl,
  getGlassPosterUrl,
  getMovieGenreLabels,
  useHeaderTrendingPool,
} from "./header-glass-shared";
import type { Movie } from "@/types";

export interface MagneticQuickAddDeckProps {
  isOpen: boolean;
  onClose: () => void;
  onToast?: (msg: string) => void;
}

/**
 * UI 2 — Add Title (+) Icon: "Magnetic 3D Fanned Glass Deck"
 * Compact borderless smoked glass with AI, real Voice, server-side Capture Link
 * (`/api/capture`), curved 3D poster fan, and live Library actions.
 */
export function MagneticQuickAddDeck({
  isOpen,
  onClose,
  onToast,
}: MagneticQuickAddDeckProps) {
  const router = useRouter();
  const library = useLibrary();
  const { pool: trendingPool } = useHeaderTrendingPool(isOpen);

  const [query, setQuery] = React.useState("");
  const [aiMode, setAiMode] = React.useState(false);
  const [linkMode, setLinkMode] = React.useState(false);
  const [results, setResults] = React.useState<Movie[]>([]);
  const [isLoading, setIsLoading] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [activeIdx, setActiveIdx] = React.useState(2);
  const [showCollections, setShowCollections] = React.useState(false);
  const [spot, setSpot] = React.useState({ x: 50, y: 15 });
  const [failedPosters, setFailedPosters] = React.useState<Record<string, boolean>>({});
  const reqSeqRef = React.useRef(0);

  const voice = useVoiceSearch({
    onTranscript: (spoken) => {
      setLinkMode(false);
      setQuery(spoken);
    },
    onFinalTranscript: (spoken) => {
      setLinkMode(false);
      setQuery(spoken);
    },
  });

  React.useEffect(() => {
    if (!isOpen) {
      voice.stopVoice();
      setShowCollections(false);
      setLinkMode(false);
      setErrorMsg(null);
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

  // Real debounced TMDB search or `/api/capture` link resolution
  React.useEffect(() => {
    if (!isOpen) return;
    const trimmed = query.trim();
    if (!trimmed) {
      setResults([]);
      setIsLoading(false);
      setErrorMsg(null);
      return;
    }

    const seq = ++reqSeqRef.current;
    const timer = window.setTimeout(async () => {
      setIsLoading(true);
      setErrorMsg(null);
      try {
        if (linkMode) {
          const res = await fetch("/api/capture", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ input: trimmed }),
          });
          const data = await res.json().catch(() => null);
          if (seq !== reqSeqRef.current) return;
          if (!res.ok || data?.error) {
            setErrorMsg(data?.error || "Could not parse link.");
            setResults([]);
          } else {
            const rawCands = (Array.isArray(data?.candidates) ? data.candidates : []) as Movie[];
            const cands = filterSafePublicMovies(rawCands) as Movie[];
            setResults(cands.slice(0, 5));
            if (cands.length === 0 && data?.platformNote) {
              setErrorMsg(data.platformNote);
            }
          }
        } else {
          const res = aiMode
            ? await tmdbAiSearch(trimmed)
            : await tmdbMultiSearch(trimmed, 1);
          if (seq !== reqSeqRef.current) return;
          if (res.error) {
            setErrorMsg(res.error);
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
              if (deduped.length >= 5) break;
            }
            setResults(deduped);
          }
        }
      } catch {
        if (seq !== reqSeqRef.current) return;
        setErrorMsg("Unable to reach catalog service right now.");
        setResults([]);
      } finally {
        if (seq === reqSeqRef.current) setIsLoading(false);
      }
    }, 300);

    return () => window.clearTimeout(timer);
  }, [query, aiMode, linkMode, isOpen]);

  const rawDeck = React.useMemo(() => {
    if (query.trim()) return results.slice(0, 5);
    return trendingPool.slice(0, 5);
  }, [query, results, trendingPool]);

  const { enrichMovie } = useExternalRatingsMap(isOpen ? rawDeck : []);
  const deckItems = React.useMemo(() => rawDeck.map(enrichMovie), [rawDeck, enrichMovie]);

  React.useEffect(() => {
    setActiveIdx(Math.floor(Math.max(deckItems.length - 1, 0) / 2));
  }, [query, aiMode, linkMode, deckItems.length]);

  if (!isOpen) return null;

  const safeIdx = deckItems.length > 0 ? Math.min(activeIdx, deckItems.length - 1) : 0;
  const focusedItem = deckItems[safeIdx] || null;
  const focusedId = focusedItem ? Number(focusedItem.tmdb_id || focusedItem.id) : 0;
  const focusedGlow = getFilmGlow(focusedItem);
  const activeBackdrop = getGlassBackdropUrl(focusedItem);
  const filamentMode = voice.isListening ? "voice" : aiMode ? "ai" : "idle";

  const userEntry = focusedItem
    ? (library.movies || []).find((m) => isSameMedia(m, focusedItem)) || null
    : null;
  const isSaved = Boolean(userEntry);
  const isWatched = Boolean(userEntry && isWatchedStatus(userEntry.status));
  const isFav = Boolean(userEntry?.is_favorite);

  const focusedExt = focusedItem ? getVerifiedExternalRatings(focusedItem).primary : null;
  const focusedGenres = getMovieGenreLabels(focusedItem, 2).join(" · ");
  const focusedYear = focusedItem
    ? formatYear(focusedItem.release_date || focusedItem.first_air_date)
    : "";

  const isInCollection = (colId: string, movieIds?: number[]) =>
    focusedId > 0 && Array.isArray(movieIds) && movieIds.includes(focusedId);

  const handleToggleWatchlist = async (item: Movie) => {
    const existing = (library.movies || []).find((m) => isSameMedia(m, item));
    if (existing) {
      await library.removeFromWatchlist(Number(item.tmdb_id || item.id), item.media_type);
      onToast?.(`Removed ${item.title}`);
    } else {
      await library.addToWatchlist(item);
      onToast?.(`Saved ${item.title}`);
    }
  };

  const handleToggleWatched = async () => {
    if (!focusedItem) return;
    if (isWatched) {
      await library.updateStatus(focusedId, "want", undefined, focusedItem.media_type);
      onToast?.(`Marked ${focusedItem.title} unwatched`);
    } else {
      await library.markWatched(userEntry || focusedItem);
      onToast?.(`Watched ${focusedItem.title}`);
    }
  };

  const handleToggleFavorite = async () => {
    if (!focusedItem) return;
    await library.toggleFavorite(userEntry || focusedItem);
    onToast?.(isFav ? `Removed favorite` : `Favorited ${focusedItem.title}`);
  };

  const handleToggleCollection = async (colId: string, colTitle: string, movieIds?: number[]) => {
    if (!focusedItem) return;
    if (isInCollection(colId, movieIds)) {
      await library.removeMovieFromCollection(colId, focusedId);
      onToast?.(`Removed from ${colTitle}`);
    } else {
      await library.addMovieToCollection(colId, userEntry || focusedItem);
      onToast?.(`Added to ${colTitle}`);
    }
  };

  const handlePrimaryAction = async () => {
    if (!focusedItem) return;
    if (linkMode) {
      if (!isSaved) {
        await library.addToWatchlist(focusedItem);
      }
      onToast?.(`Captured ${focusedItem.title}`);
      setLinkMode(false);
      setQuery("");
    } else {
      await handleToggleWatchlist(focusedItem);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[74px] px-4 bg-black/45 backdrop-blur-[2px]"
      onClick={onClose}
      data-testid="header-quick-add-backdrop"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Add Title to Library"
        data-testid="quick-add-dialog"
        onClick={(e) => e.stopPropagation()}
        onMouseMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          setSpot({
            x: Math.round(((e.clientX - r.left) / r.width) * 100),
            y: Math.round(((e.clientY - r.top) / r.height) * 100),
          });
        }}
        className="glass-veil-in relative w-full max-w-[468px] rounded-[30px] overflow-hidden p-4 text-white transition-all duration-300"
        style={SMOKED_GLASS_STYLE}
      >
        {/* Ultra-Muted Poster Wash (prevents warm/teal bleed through pure black glass) */}
        {activeBackdrop && (
          <img
            src={activeBackdrop}
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full object-cover scale-125 blur-[44px] opacity-[0.045] grayscale-[0.85] transition-all duration-700"
          />
        )}

        {/* Whisper Corner Auras */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-20 -right-12 h-40 w-48 rounded-full blur-3xl opacity-[0.09] transition-colors duration-700 aura-float"
          style={{ background: focusedGlow.glow }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-20 -left-12 h-40 w-48 rounded-full blur-3xl opacity-[0.09] transition-colors duration-700 aura-float-slow"
          style={{ background: focusedGlow.glow2 }}
        />

        {/* Cursor-Tracked Liquid Sheen */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background: `radial-gradient(circle 180px at ${spot.x}% ${spot.y}%, rgba(255, 255, 255, 0.055), transparent 72%)`,
          }}
        />

        {/* Top Glass Rim Reflection */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-10 top-0 h-[1px]"
          style={{
            background:
              "linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.22), transparent)",
          }}
        />

        {/* Top Input Row: Search / Link + AI + Voice + Capture Link + Close */}
        <div className="relative z-10 flex items-center gap-2">
          <div
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-slate-100"
            style={{ background: "rgba(255, 255, 255, 0.06)" }}
          >
            {isLoading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : linkMode ? (
              <Link2 className="h-3.5 w-3.5" />
            ) : (
              <Search className="h-3.5 w-3.5" />
            )}
          </div>

          <input
            type="text"
            autoFocus
            data-testid="quick-add-input"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              voice.clearVoiceFeedback();
            }}
            onKeyDown={(e) => {
              if (e.key === "ArrowRight") {
                setActiveIdx((i) => Math.min(Math.max(0, deckItems.length - 1), i + 1));
              } else if (e.key === "ArrowLeft") {
                setActiveIdx((i) => Math.max(0, i - 1));
              } else if (e.key === "Enter" && focusedItem) {
                void handlePrimaryAction();
              }
            }}
            placeholder={
              linkMode
                ? "Paste IMDb, TMDB, or Letterboxd link..."
                : voice.isListening
                  ? "Listening..."
                  : aiMode
                    ? "Describe tonight’s mood..."
                    : "Quick add film or series..."
            }
            className="w-full min-w-0 bg-transparent text-[13px] font-medium text-white placeholder-slate-400/50 focus:outline-none"
          />

          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={() => {
                setLinkMode(false);
                setAiMode((v) => !v);
              }}
              aria-label="Toggle AI mode"
              aria-pressed={aiMode && !linkMode}
              className={`flex h-7 w-7 items-center justify-center rounded-full transition-all cursor-pointer ${
                aiMode && !linkMode
                  ? "bg-gradient-to-r from-blue-500 to-sky-400 text-[#020617] shadow-[0_0_16px_rgba(56,189,248,0.45)]"
                  : "bg-blue-400/[0.10] text-slate-200/75 hover:bg-blue-400/[0.18] hover:text-white"
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={voice.toggleVoice}
              aria-label={voice.isListening ? "Stop voice input" : "Toggle voice input"}
              aria-pressed={voice.isListening}
              className={`flex h-7 w-7 items-center justify-center rounded-full transition-all cursor-pointer ${
                voice.isListening
                  ? "bg-sky-400 text-[#020617] shadow-[0_0_16px_rgba(56,189,248,0.60)]"
                  : "bg-blue-400/[0.10] text-slate-200/75 hover:bg-blue-400/[0.18] hover:text-white"
              }`}
            >
              <AudioLines className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={() => {
                setAiMode(false);
                setLinkMode((v) => !v);
              }}
              aria-label="Capture Link"
              aria-pressed={linkMode}
              title="Capture Link"
              className={`flex h-7 w-7 items-center justify-center rounded-full transition-all cursor-pointer ${
                linkMode
                  ? "bg-white text-[#020617]"
                  : "bg-blue-400/[0.10] text-slate-200/75 hover:bg-blue-400/[0.18] hover:text-white"
              }`}
            >
              <Link2 className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close Add Title"
              className="flex h-7 w-7 items-center justify-center rounded-full text-slate-400/60 hover:bg-blue-400/[0.12] hover:text-white transition-colors cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Shared Sapphire / Ice-Blue Filament */}
        <div className="relative z-10 mt-3">
          <LightFilament
            mode={filamentMode}
            accent={focusedGlow.accent}
            typing={Boolean(query.trim())}
          />
        </div>

        {(errorMsg || voice.isListening || voice.voiceError || voice.voiceStatusText) && (
          <div className="relative z-10 mt-2.5 space-y-2">
            {(errorMsg || voice.voiceError || voice.voiceStatusText) && (
              <div
                role="status"
                className={`flex items-start justify-between gap-2 rounded-2xl px-3.5 py-2 text-[11px] leading-snug ${
                  voice.voiceError || errorMsg
                    ? "bg-rose-500/20 text-rose-100"
                    : "bg-sky-400/[0.16] text-sky-100"
                }`}
              >
                <span className="flex items-start gap-1.5 min-w-0">
                  {(voice.voiceError || errorMsg) && (
                    <AlertCircle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                  )}
                  <span>{voice.voiceError || errorMsg || voice.voiceStatusText}</span>
                </span>
                <div className="flex items-center gap-1.5 shrink-0">
                  {voice.needsMicPermission && !errorMsg && (
                    <button
                      type="button"
                      onClick={voice.requestMicPermission}
                      className="rounded-full bg-white/90 px-2.5 py-0.5 text-[10px] font-bold text-[#050608] hover:bg-white cursor-pointer"
                    >
                      Allow Mic
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      voice.clearVoiceFeedback();
                      setErrorMsg(null);
                    }}
                    aria-label="Dismiss notice"
                    className="opacity-75 hover:opacity-100 cursor-pointer shrink-0 mt-0.5"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              </div>
            )}
            {(voice.isListening || voice.voiceError || voice.voiceStatusText) && (
              <div className="flex flex-wrap items-center gap-1 px-1">
                <span className="text-[9.5px] uppercase tracking-wider text-slate-400/60 mr-1">
                  Mic Lang
                </span>
                {VOICE_LANGUAGE_OPTIONS.map((opt) => (
                  <button
                    key={opt.code}
                    type="button"
                    onClick={() => voice.setVoiceLang(opt.code)}
                    className={`rounded-full px-2 py-0.5 text-[9.5px] font-semibold transition-colors cursor-pointer ${
                      voice.voiceLang === opt.code
                        ? "bg-sky-400 text-[#020617]"
                        : "bg-blue-400/[0.10] text-slate-200/75 hover:bg-blue-400/[0.18] hover:text-white"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Curved 3D Fanned Glass Poster Deck */}
        <div
          className="relative z-10 mt-4 flex h-[176px] items-center justify-center"
          style={{ perspective: "980px" }}
        >
          {deckItems.length === 0 ? (
            <div className="text-xs text-slate-400/60">
              {isLoading ? "Finding matches..." : query.trim() ? "No matching titles found." : "Loading trending cinema..."}
            </div>
          ) : (
            deckItems.map((item, idx) => {
              const k = getCompositeKey(item);
              const diff = idx - safeIdx;
              const isCenter = diff === 0;
              const poster = !failedPosters[k] ? getGlassPosterUrl(item, 342) : null;
              const glow = getFilmGlow(item);
              const tx = diff * 62;
              const ty = Math.abs(diff) * 10;
              const rot = diff * 6.5;
              const scale = isCenter ? 1.07 : Math.max(0.76, 1 - Math.abs(diff) * 0.12);

              return (
                <button
                  key={k}
                  type="button"
                  aria-label={`Select ${item.title}`}
                  onMouseEnter={() => setActiveIdx(idx)}
                  onClick={() => {
                    if (isCenter) {
                      router.push(getMediaDetailPath(item));
                      onClose();
                    } else {
                      setActiveIdx(idx);
                    }
                  }}
                  className="absolute w-[100px] aspect-[2/3] rounded-[18px] overflow-hidden transition-all duration-300 ease-out focus:outline-none cursor-pointer"
                  style={{
                    transform: `translateX(${tx}px) translateY(${ty}px) rotate(${rot}deg) scale(${scale})`,
                    zIndex: 30 - Math.abs(diff),
                    opacity: isCenter ? 1 : Math.max(0.42, 0.85 - Math.abs(diff) * 0.18),
                    background: `linear-gradient(155deg, ${glow.p1}, ${glow.p0})`,
                    boxShadow: isCenter
                      ? "0 22px 44px -10px rgba(0,0,0,0.96), 0 0 32px -10px rgba(59,130,246,0.42)"
                      : "0 14px 28px -12px rgba(0,0,0,0.90)",
                  }}
                >
                  {poster ? (
                    <img
                      src={poster}
                      alt={item.title}
                      onError={() => setFailedPosters((p) => ({ ...p, [k]: true }))}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-end p-2.5 text-left text-[10px] font-bold text-slate-200/85">
                      {item.title}
                    </div>
                  )}
                </button>
              );
            })
          )}
        </div>

        {/* Focused Title Summary (Verified IMDb / Letterboxd only — zero TMDB vote_average) */}
        {focusedItem && (
          <div className="relative z-10 mt-2 text-center px-2">
            <div className="text-[14.5px] font-bold tracking-tight text-white truncate">
              {focusedItem.title}
            </div>
            <div className="mt-0.5 text-[10.5px] text-slate-300/60 truncate tabular-nums">
              {[
                focusedYear || "TBA",
                isTvSeries(focusedItem) ? "TV Series" : "Film",
                focusedGenres,
                focusedExt ? `${focusedExt.source} ${focusedExt.formatted}` : null,
              ]
                .filter(Boolean)
                .join(" · ")}
            </div>
          </div>
        )}

        {/* Inline Collection Pills (Real Library Collections) */}
        {showCollections && focusedItem && (
          <div className="relative z-10 mt-3 flex flex-wrap items-center justify-center gap-1.5">
            {(library.collections || []).length === 0 ? (
              <span className="text-[10.5px] text-slate-400/60">
                No collections yet — create one in My Library.
              </span>
            ) : (
              library.collections.map((col) => {
                const active = isInCollection(col.id, col.movie_ids);
                return (
                  <button
                    key={col.id}
                    type="button"
                    onClick={() => void handleToggleCollection(col.id, col.title, col.movie_ids)}
                    className={`rounded-full px-3 py-1 text-[10.5px] font-semibold transition-all cursor-pointer ${
                      active
                        ? "bg-white text-[#020617]"
                        : "bg-blue-400/[0.10] text-slate-200/80 hover:bg-blue-400/[0.20] hover:text-white"
                    }`}
                  >
                    {col.title}
                  </button>
                );
              })
            )}
          </div>
        )}

        {/* Bottom Action Dock */}
        <div className="relative z-10 mt-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={!focusedItem}
              aria-label={isWatched ? "Mark as Unwatched" : "Mark as Watched"}
              aria-pressed={isWatched}
              onClick={() => void handleToggleWatched()}
              className={`flex h-9 w-9 items-center justify-center rounded-full transition-all cursor-pointer disabled:opacity-40 ${
                isWatched
                  ? "bg-emerald-400/20 text-emerald-300 shadow-[0_0_16px_rgba(52,211,153,0.22)]"
                  : "bg-blue-400/[0.09] text-slate-300/75 hover:bg-blue-400/[0.16] hover:text-white"
              }`}
            >
              <Eye className="h-4 w-4" />
            </button>

            <button
              type="button"
              disabled={!focusedItem}
              aria-label={isFav ? "Remove Favorite" : "Add to Favorites"}
              aria-pressed={isFav}
              onClick={() => void handleToggleFavorite()}
              className={`flex h-9 w-9 items-center justify-center rounded-full transition-all cursor-pointer disabled:opacity-40 ${
                isFav
                  ? "bg-rose-500/20 text-rose-300 shadow-[0_0_16px_rgba(244,63,94,0.24)]"
                  : "bg-blue-400/[0.09] text-slate-300/75 hover:bg-blue-400/[0.16] hover:text-white"
              }`}
            >
              <Heart className="h-4 w-4" fill={isFav ? "currentColor" : "none"} />
            </button>

            <button
              type="button"
              disabled={!focusedItem}
              aria-label="Toggle Collections"
              aria-pressed={showCollections}
              onClick={() => setShowCollections((v) => !v)}
              className={`flex h-9 w-9 items-center justify-center rounded-full transition-all cursor-pointer disabled:opacity-40 ${
                showCollections
                  ? "bg-blue-400/25 text-blue-100"
                  : "bg-blue-400/[0.09] text-slate-300/75 hover:bg-blue-400/[0.16] hover:text-white"
              }`}
            >
              <FolderPlus className="h-4 w-4" />
            </button>
          </div>

          <button
            type="button"
            disabled={!focusedItem}
            onClick={() => void handlePrimaryAction()}
            className={`inline-flex h-9 flex-1 max-w-[196px] items-center justify-center gap-1.5 rounded-full px-4 text-[12px] font-bold transition-all cursor-pointer disabled:opacity-40 ${
              isSaved && !linkMode
                ? "bg-blue-500/20 text-blue-100 hover:bg-blue-500/30"
                : "bg-white text-[#020617] hover:bg-slate-200 shadow-[0_0_24px_rgba(147,197,253,0.24)]"
            }`}
          >
            {isSaved && !linkMode ? (
              <>
                <Check className="h-3.5 w-3.5" />
                <span>Saved</span>
              </>
            ) : linkMode ? (
              <>
                <Link2 className="h-3.5 w-3.5" />
                <span>Capture Link</span>
              </>
            ) : (
              <>
                <Plus className="h-3.5 w-3.5" />
                <span>Add to Watchlist</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
