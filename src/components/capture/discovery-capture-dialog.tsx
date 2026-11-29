"use client";

import * as React from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Bookmark,
  Check,
  Eye,
  Film,
  Link2,
  Loader2,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import { useLibrary } from "@/lib/library-store";
import { getTmdbImageUrl } from "@/lib/image-util";
import { formatYear, cn } from "@/lib/utils";
import type { Movie } from "@/types";

interface CaptureResponse {
  platform: string;
  sourceUrl: string | null;
  extractedTitle: string;
  confidence: "exact" | "high" | "medium" | "needs_clarification";
  platformNote?: string | null;
  candidates: Movie[];
  error?: string;
}

interface DiscoveryCaptureDialogProps {
  isOpen: boolean;
  onClose: () => void;
}

export function DiscoveryCaptureDialog({ isOpen, onClose }: DiscoveryCaptureDialogProps) {
  const router = useRouter();
  const library = useLibrary();
  const dialogRef = React.useRef<HTMLDialogElement>(null);

  const [rawInput, setRawInput] = React.useState("");
  const [refineQuery, setRefineQuery] = React.useState("");
  const [isLoading, setIsLoading] = React.useState(false);
  const [result, setResult] = React.useState<CaptureResponse | null>(null);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [savingId, setSavingId] = React.useState<number | null>(null);
  const [statusNotice, setStatusNotice] = React.useState<string | null>(null);

  React.useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (isOpen) {
      if (!dialog.open) {
        try {
          dialog.showModal();
        } catch {}
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [isOpen]);

  React.useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const handleCancel = (e: Event) => {
      e.preventDefault();
      onClose();
    };
    let pressedOutside = false;
    const isOutside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    const onDown = (e: PointerEvent) => {
      pressedOutside = isOutside(e);
    };
    const onUp = (e: PointerEvent) => {
      if (pressedOutside && isOutside(e)) onClose();
    };
    dialog.addEventListener("cancel", handleCancel);
    dialog.addEventListener("pointerdown", onDown);
    dialog.addEventListener("pointerup", onUp);
    return () => {
      dialog.removeEventListener("cancel", handleCancel);
      dialog.removeEventListener("pointerdown", onDown);
      dialog.removeEventListener("pointerup", onUp);
    };
  }, [onClose]);

  const runCapture = async (payload: { input?: string; overrideQuery?: string }) => {
    setIsLoading(true);
    setErrorMsg(null);
    setStatusNotice(null);
    try {
      const res = await fetch("/api/capture", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data: CaptureResponse = await res.json();
      if (!res.ok || data.error) {
        setErrorMsg(data.error || "Could not inspect that link or tip.");
        setResult(null);
      } else {
        setResult(data);
        setRefineQuery(data.extractedTitle || "");
      }
    } catch {
      setErrorMsg("Network error analyzing your film recommendation.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleAnalyzeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!rawInput.trim()) {
      setErrorMsg("Paste a link or film mention first.");
      return;
    }
    void runCapture({ input: rawInput.trim() });
  };

  const handleRefineSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!refineQuery.trim()) return;
    void runCapture({ input: rawInput.trim() || refineQuery.trim(), overrideQuery: refineQuery.trim() });
  };

  const handleSaveFilm = async (movie: Movie, asWatched: boolean) => {
    const mid = Number(movie.tmdb_id || movie.id);
    if (!mid) return;
    setSavingId(mid);
    setErrorMsg(null);

    const existing = library.movies.find((m) => (m.tmdb_id || m.id) === mid);
    if (existing && !asWatched && (existing.status === "want" || existing.status === "watching")) {
      setStatusNotice(`"${movie.title}" is already in your Watchlist (no duplicate created).`);
      setSavingId(null);
      return;
    }

    const res = asWatched
      ? await library.markWatched(movie)
      : await library.addToWatchlist({ ...movie, status: "want" });

    setSavingId(null);
    if (res.ok) {
      setStatusNotice(
        asWatched
          ? `Logged "${movie.title}" as Watched!`
          : `Saved "${movie.title}" to your Watchlist!`
      );
    } else {
      setErrorMsg(res.error || "Failed to save film to your vault.");
    }
  };

  if (!isOpen) {
    return <dialog ref={dialogRef} className="hidden" aria-hidden="true" />;
  }

  return (
    <dialog
      ref={dialogRef}
      {...({ closedby: "any" } as Record<string, string>)}
      aria-labelledby="capture-dialog-title"
      className="fixed inset-0 m-auto w-[94vw] max-w-2xl rounded-2xl bg-[#101715] text-[#E9E7DE] border border-[rgba(233,231,222,0.12)] shadow-[0_32px_96px_-16px_rgba(0,0,0,0.92)] p-0 backdrop:bg-[#090C0D]/80 backdrop:backdrop-blur-sm overflow-hidden"
    >
      <div className="p-5 sm:p-7 space-y-5 max-h-[88vh] overflow-y-auto overscroll-contain">
        {/* Header */}
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#35D18A]">
              <Link2 className="w-4 h-4" />
              <span>Discovery Capture</span>
            </div>
            <h1 id="capture-dialog-title" className="font-heading text-xl font-bold text-[#E9E7DE]">
              Capture Film Recommendation
            </h1>
            <p className="text-xs sm:text-[13px] text-[#A6B2A8]">
              Paste a YouTube video, Letterboxd/TMDB link, Instagram reel caption, or friend tip—confirm the match and save without duplicates.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close capture dialog"
            className="min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 sm:w-9 sm:h-9 rounded-lg bg-[#171F1C] border border-[rgba(233,231,222,0.09)] hover:border-[#35D18A]/40 text-[#A6B2A8] hover:text-[#E9E7DE] grid place-items-center transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Input Form */}
        <form onSubmit={handleAnalyzeSubmit} className="space-y-3">
          <label htmlFor="capture-input" className="block text-xs font-medium text-[#E9E7DE]">
            Link or movie mention
          </label>
          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              id="capture-input"
              type="text"
              value={rawInput}
              onChange={(e) => {
                setRawInput(e.target.value);
                if (errorMsg) setErrorMsg(null);
              }}
              placeholder="https://letterboxd.com/film/dune-part-two/ or 'Saw reel on Maharaja 2024'..."
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              className="flex-1 min-h-[44px] px-4 rounded-xl bg-[#090C0D] border border-[rgba(233,231,222,0.12)] text-sm text-[#E9E7DE] placeholder:text-[#A6B2A8]/65 outline-none focus:border-[#35D18A]/60"
            />
            <button
              type="submit"
              disabled={isLoading}
              className="min-h-[44px] px-5 rounded-xl bg-[#35D18A] hover:brightness-110 disabled:opacity-60 text-[#07140E] text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 shrink-0 cursor-pointer transition"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Matching...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>Match Film</span>
                </>
              )}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#A6B2A8]">
            <span>Try:</span>
            {[
              "Maharaja 2024 Tamil",
              "https://letterboxd.com/film/past-lives/",
              "https://www.themoviedb.org/movie/157336-interstellar",
            ].map((sample) => (
              <button
                key={sample}
                type="button"
                onClick={() => {
                  setRawInput(sample);
                  void runCapture({ input: sample });
                }}
                className="min-h-[36px] sm:min-h-0 px-2.5 py-1.5 sm:py-1 rounded-lg bg-[#171F1C] border border-[rgba(233,231,222,0.09)] hover:border-[#35D18A]/40 text-[#E9E7DE] transition cursor-pointer inline-flex items-center"
              >
                {sample}
              </button>
            ))}
          </div>
        </form>

        {/* Feedback Banners */}
        {errorMsg && (
          <div
            role="alert"
            className="p-3.5 rounded-xl bg-rose-500/12 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2"
          >
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {statusNotice && (
          <div
            role="status"
            aria-live="polite"
            className="p-3.5 rounded-xl bg-[#35D18A]/12 border border-[#35D18A]/30 text-[#35D18A] text-xs font-medium flex items-center gap-2"
          >
            <Check className="w-4 h-4 shrink-0 stroke-[2.5]" />
            <span>{statusNotice}</span>
          </div>
        )}

        {/* Capture Results Stage */}
        {result && (
          <div className="space-y-4 pt-1">
            {result.platformNote && (
              <div className="p-3 rounded-xl bg-[#171F1C] border border-[rgba(233,231,222,0.09)] text-xs text-[#A6B2A8]">
                {result.platformNote}
              </div>
            )}

            {/* Refine Title Form (always lets user adjust extraction) */}
            <form onSubmit={handleRefineSearch} className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 text-[#A6B2A8] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  aria-label="Refine matched title"
                  value={refineQuery}
                  onChange={(e) => setRefineQuery(e.target.value)}
                  placeholder="Edit or clarify film title..."
                  className="w-full h-10 pl-9 pr-3 rounded-xl bg-[#090C0D] border border-[rgba(233,231,222,0.12)] text-xs sm:text-sm text-[#E9E7DE] outline-none focus:border-[#35D18A]"
                />
              </div>
              <button
                type="submit"
                disabled={isLoading}
                className="h-10 px-4 rounded-xl bg-[#171F1C] border border-[rgba(233,231,222,0.12)] hover:border-[#35D18A]/40 text-xs font-semibold text-[#E9E7DE] transition cursor-pointer"
              >
                Re-match
              </button>
              <span
                className={cn(
                  "px-2.5 py-1 rounded-md text-[10px] font-semibold uppercase tracking-wide shrink-0",
                  result.confidence === "exact" || result.confidence === "high"
                    ? "bg-[#35D18A]/15 text-[#35D18A]"
                    : "bg-amber-400/15 text-amber-300"
                )}
              >
                {result.confidence === "exact"
                  ? "Exact Match"
                  : result.confidence === "high"
                  ? "High Match"
                  : result.confidence === "medium"
                  ? "Confirm Title"
                  : "Clarify Title"}
              </span>
            </form>

            {/* Matched Film Candidates */}
            {result.candidates.length === 0 ? (
              <div className="py-8 text-center text-xs text-[#A6B2A8] rounded-xl bg-[#171F1C]/60 border border-[rgba(233,231,222,0.09)]">
                No TMDB matches found for &ldquo;{result.extractedTitle || rawInput}&rdquo;. Edit the title above and click Re-match.
              </div>
            ) : (
              <div className="space-y-2.5">
                {result.candidates.map((cand) => {
                  const mid = Number(cand.tmdb_id || cand.id);
                  const existing = library.movies.find((m) => (m.tmdb_id || m.id) === mid);
                  const isWatched = existing?.status === "watched";
                  const inWatchlist = Boolean(
                    existing && (existing.status === "want" || existing.status === "watching")
                  );
                  const poster = cand.poster_path ? getTmdbImageUrl(cand.poster_path, "w185") : null;
                  const isSaving = savingId === mid;

                  return (
                    <div
                      key={mid}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-xl bg-[#171F1C] border border-[rgba(233,231,222,0.09)] hover:border-[#35D18A]/30 transition"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          router.push(`/movie/${mid}`);
                        }}
                        className="flex items-center gap-3 min-w-0 text-left cursor-pointer"
                      >
                        <div className="relative w-11 h-16 rounded-lg overflow-hidden bg-[#090C0D] shrink-0">
                          {poster ? (
                            <Image src={poster} alt={cand.title} fill sizes="44px" loading="eager" className="object-cover" />
                          ) : (
                            <div className="w-full h-full grid place-items-center text-[#A6B2A8]">
                              <Film className="w-4 h-4" />
                            </div>
                          )}
                        </div>
                        <div className="min-w-0 space-y-0.5">
                          <p className="text-sm font-semibold text-[#E9E7DE] truncate hover:text-[#35D18A] transition-colors">
                            {cand.title}
                          </p>
                          <p className="text-xs text-[#A6B2A8] truncate">
                            {formatYear(cand.release_date)}
                            {(cand as any).original_language
                              ? ` • ${String((cand as any).original_language).toUpperCase()}`
                              : ""}
                            {existing ? (
                              <span className="text-[#35D18A] font-medium">
                                {isWatched ? " • Already Watched" : " • Already in Watchlist"}
                              </span>
                            ) : null}
                          </p>
                        </div>
                      </button>

                      <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                        <button
                          type="button"
                          disabled={isSaving || inWatchlist}
                          aria-pressed={inWatchlist}
                          onClick={() => void handleSaveFilm(cand, false)}
                          className={cn(
                            "min-h-[44px] sm:min-h-0 h-10 sm:h-8 px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer",
                            inWatchlist
                              ? "bg-[#35D18A]/15 text-[#35D18A] cursor-default"
                              : "bg-[#35D18A] hover:brightness-110 text-[#07140E]"
                          )}
                        >
                          {isSaving ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : inWatchlist ? (
                            <>
                              <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                              <span>In Watchlist</span>
                            </>
                          ) : (
                            <>
                              <Bookmark className="w-3.5 h-3.5" />
                              <span>Watchlist</span>
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          disabled={isSaving || isWatched}
                          aria-pressed={isWatched}
                          onClick={() => void handleSaveFilm(cand, true)}
                          className={cn(
                            "min-h-[44px] sm:min-h-0 h-10 sm:h-8 px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 border border-[rgba(233,231,222,0.12)] transition cursor-pointer",
                            isWatched
                              ? "bg-[#101715] text-[#35D18A] border-[#35D18A]/30 cursor-default"
                              : "bg-[#101715] hover:border-[#35D18A]/40 text-[#E9E7DE]"
                          )}
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Watched</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </dialog>
  );
}
