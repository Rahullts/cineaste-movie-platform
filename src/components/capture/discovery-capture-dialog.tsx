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
      className="fixed inset-0 m-auto w-[94vw] max-w-2xl rounded-[28px] bg-popover text-popover-foreground border border-border shadow-[0_28px_84px_-14px_rgba(0,0,0,0.75)] p-0 backdrop:bg-black/65 backdrop:backdrop-blur-md overflow-hidden"
    >
      <div className="p-5 sm:p-7 space-y-5 max-h-[88vh] overflow-y-auto overscroll-contain">
        {/* Header */}
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary">
              <Link2 className="w-4 h-4" />
              <span>Discovery Capture</span>
            </div>
            <h1 id="capture-dialog-title" className="font-heading text-xl font-bold text-foreground">
              Capture Film Recommendation
            </h1>
            <p className="text-xs sm:text-[13px] text-muted-foreground">
              Paste a YouTube video, Letterboxd/TMDB link, Instagram reel caption, or friend tip—confirm the match and save without duplicates.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close capture dialog"
            className="min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 sm:w-9 sm:h-9 rounded-full bg-secondary hover:bg-accent border-0 text-muted-foreground hover:text-foreground grid place-items-center transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Input Form */}
        <form onSubmit={handleAnalyzeSubmit} className="space-y-3">
          <label htmlFor="capture-input" className="block text-xs font-medium text-foreground">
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
              className="flex-1 min-h-[44px] px-4 rounded-full bg-elevated border-0 focus:ring-2 focus:ring-primary/35 text-sm text-foreground placeholder:text-muted-foreground outline-none"
            />
            <button
              type="submit"
              disabled={isLoading}
              className="min-h-[44px] px-5 rounded-full bg-primary hover:brightness-110 disabled:opacity-60 text-primary-foreground text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 shrink-0 cursor-pointer transition shadow-sm"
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

          <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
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
                className="min-h-[36px] sm:min-h-0 px-3 py-1 rounded-full bg-secondary hover:bg-primary hover:text-primary-foreground border-0 text-foreground transition cursor-pointer inline-flex items-center"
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
            className="p-3.5 rounded-2xl bg-rose-500/15 border-0 text-rose-600 dark:text-rose-300 text-xs flex items-center gap-2"
          >
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {statusNotice && (
          <div
            role="status"
            aria-live="polite"
            className="p-3.5 rounded-2xl bg-primary/15 border-0 text-primary text-xs font-medium flex items-center gap-2"
          >
            <Check className="w-4 h-4 shrink-0 stroke-[2.5]" />
            <span>{statusNotice}</span>
          </div>
        )}

        {/* Capture Results Stage */}
        {result && (
          <div className="space-y-4 pt-1">
            {result.platformNote && (
              <div className="p-3 rounded-2xl bg-elevated border-0 text-xs text-muted-foreground">
                {result.platformNote}
              </div>
            )}

            {/* Refine Title Form (always lets user adjust extraction) */}
            <form onSubmit={handleRefineSearch} className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  aria-label="Refine matched title"
                  value={refineQuery}
                  onChange={(e) => setRefineQuery(e.target.value)}
                  placeholder="Edit or clarify film title..."
                  className="w-full h-10 pl-9 pr-3 rounded-full bg-elevated border-0 focus:ring-2 focus:ring-primary/35 text-xs sm:text-sm text-foreground outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={isLoading}
                className="h-10 px-4 rounded-full bg-secondary hover:bg-accent border-0 text-xs font-semibold text-foreground transition cursor-pointer"
              >
                Re-match
              </button>
              <span
                className={cn(
                  "px-3 py-1 rounded-full text-[10px] font-semibold uppercase tracking-wide shrink-0",
                  result.confidence === "exact" || result.confidence === "high"
                    ? "bg-primary/15 text-primary"
                    : "bg-amber-500/15 text-amber-600 dark:text-amber-300"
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
              <div className="py-8 text-center text-xs text-muted-foreground rounded-2xl bg-elevated/70 border-0">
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
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-[22px] bg-elevated/85 border-0 shadow-sm transition"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          router.push(`/movie/${mid}`);
                        }}
                        className="flex items-center gap-3 min-w-0 text-left cursor-pointer"
                      >
                        <div className="relative w-11 h-15 cinema-notched-frame overflow-hidden bg-card shrink-0">
                          {poster ? (
                            <Image src={poster} alt={cand.title} fill sizes="44px" loading="eager" className="object-cover" />
                          ) : (
                            <div className="w-full h-full grid place-items-center text-muted-foreground">
                              <Film className="w-4 h-4" />
                            </div>
                          )}
                        </div>
                        <div className="min-w-0 space-y-0.5">
                          <p className="text-sm font-semibold text-foreground truncate hover:text-primary transition-colors">
                            {cand.title}
                          </p>
                          <p className="text-xs text-muted-foreground truncate">
                            {formatYear(cand.release_date)}
                            {(cand as any).original_language
                              ? ` • ${String((cand as any).original_language).toUpperCase()}`
                              : ""}
                            {existing ? (
                              <span className="text-primary font-medium">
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
                            "min-h-[44px] sm:min-h-0 h-10 sm:h-8 px-3.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer",
                            inWatchlist
                              ? "bg-primary/15 text-primary cursor-default"
                              : "bg-primary hover:brightness-110 text-primary-foreground shadow-sm"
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
                            "min-h-[44px] sm:min-h-0 h-10 sm:h-8 px-3.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 border-0 transition cursor-pointer",
                            isWatched
                              ? "bg-primary/15 text-primary cursor-default"
                              : "bg-card hover:bg-secondary text-foreground shadow-sm"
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
