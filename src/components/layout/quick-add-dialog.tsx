"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  X,
  Plus,
  Check,
  Film,
  Loader2,
  RotateCcw,
  AlertCircle,
  Clock,
  ArrowUpRight,
  Link2,
  Eye,
  Heart,
  FolderPlus,
} from "lucide-react";
import { CinematicSearchEmblem } from "@/components/icons/cinematic-icons";
import { DiscoveryCaptureDialog } from "@/components/capture/discovery-capture-dialog";
import { tmdbFetch } from "@/lib/tmdb-service";
import { getTmdbImageUrl } from "@/lib/image-util";
import { TMDB_GENRES } from "@/lib/constants/tmdb-genres";
import { useLibrary } from "@/lib/library-store";
import { CineasteLogo } from "@/components/ui/cineaste-logo";
import { ProxiedImage } from "@/components/ui/proxied-image";
import { getVerifiedExternalRatings } from "@/lib/external-ratings";
import type { Movie } from "@/types";
import { cn } from "@/lib/utils";

const QUICK_RECENT_KEY = "cineaste_quick_add_recent_v1";

const GENRE_NAME_MAP = new Map<number, string>(
  TMDB_GENRES.map((g) => [g.id, g.name])
);

function getFilmGenreText(film: Movie): string | null {
  if (Array.isArray(film.genres) && film.genres.length > 0) {
    const names = film.genres
      .slice(0, 2)
      .map((g: any) => (typeof g === "string" ? g : g?.name))
      .filter(Boolean);
    if (names.length > 0) return names.join(", ");
  }
  const ids = (film as any)?.genre_ids;
  if (Array.isArray(ids) && ids.length > 0) {
    const names = ids
      .slice(0, 2)
      .map((id: number) => GENRE_NAME_MAP.get(id))
      .filter(Boolean);
    if (names.length > 0) return names.join(", ");
  }
  return null;
}

function readRecentQueries(): string[] {
  try {
    const raw = localStorage.getItem(QUICK_RECENT_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, 4) : [];
  } catch {
    return [];
  }
}

function recordRecentQuery(term: string) {
  const clean = term.trim();
  if (!clean) return;
  try {
    const existing = readRecentQueries().filter(
      (q) => q.toLowerCase() !== clean.toLowerCase()
    );
    localStorage.setItem(
      QUICK_RECENT_KEY,
      JSON.stringify([clean, ...existing].slice(0, 4))
    );
  } catch {
    // ignore storage errors
  }
}

export interface QuickAddDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenCommandPalette?: () => void;
}

export function QuickAddDialog({
  isOpen,
  onClose,
}: QuickAddDialogProps) {
  const [isCaptureOpen, setIsCaptureOpen] = React.useState(false);

  return (
    <>
      {isOpen && (
        <MovieCommandDockContent
          onClose={onClose}
          onSwitchToCapture={() => {
            onClose();
            setIsCaptureOpen(true);
          }}
        />
      )}
      <DiscoveryCaptureDialog
        isOpen={isCaptureOpen}
        onClose={() => setIsCaptureOpen(false)}
      />
    </>
  );
}

/**
 * CINEASTE — MOVIE COMMAND DOCK
 *
 * Compact, keyboard-first vertical command surface (560-680px desktop,
 * mobile bottom-sheet) powered cleanly by LibraryProvider + TMDB live search.
 */
function MovieCommandDockContent({
  onClose,
  onSwitchToCapture,
}: {
  onClose: () => void;
  onSwitchToCapture: () => void;
}) {
  const router = useRouter();
  const dialogRef = React.useRef<HTMLDialogElement>(null);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const listRef = React.useRef<HTMLDivElement>(null);
  const pressedOutsideRef = React.useRef(false);

  const {
    movies: libraryMovies,
    collections,
    addToWatchlist,
    markWatched,
    updateStatus,
    toggleFavorite,
    addMovieToCollection,
  } = useLibrary();

  const [query, setQuery] = React.useState("");
  const [recentQueries, setRecentQueries] = React.useState<string[]>([]);
  const [popularSuggestions, setPopularSuggestions] = React.useState<Movie[]>([]);
  const [results, setResults] = React.useState<Movie[]>([]);
  const [isLoadingPopular, setIsLoadingPopular] = React.useState(true);
  const [isSearching, setIsSearching] = React.useState(false);
  const [searchError, setSearchError] = React.useState<string | null>(null);
  const [searchAttempt, setSearchAttempt] = React.useState(0);

  const [activeIndex, setActiveIndex] = React.useState(0);
  const [savingId, setSavingId] = React.useState<number | null>(null);
  const [collectionPickerFilmId, setCollectionPickerFilmId] = React.useState<number | null>(null);
  const [actionStatus, setActionStatus] = React.useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Show modal in top layer & focus input immediately
  React.useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (!dialog.open) {
      dialog.showModal();
    }
    setRecentQueries(readRecentQueries());

    const timer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 20);

    return () => {
      window.clearTimeout(timer);
      if (dialog.open) dialog.close();
    };
  }, []);

  // Load compact default film suggestions when idle
  React.useEffect(() => {
    let active = true;
    setIsLoadingPopular(true);

    tmdbFetch({ action: "trending", window: "week", page: 1 })
      .then((res) => {
        if (!active) return;
        const picked = (res.results || [])
          .filter((m) => Boolean(m.title))
          .slice(0, 5);
        setPopularSuggestions(picked);
      })
      .catch(() => {
        if (active) setPopularSuggestions([]);
      })
      .finally(() => {
        if (active) setIsLoadingPopular(false);
      });

    return () => {
      active = false;
    };
  }, []);

  // Debounced live TMDB search
  React.useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setResults([]);
      setIsSearching(false);
      setSearchError(null);
      setActiveIndex(0);
      return;
    }

    let cancelled = false;
    setIsSearching(true);
    setSearchError(null);

    const timer = window.setTimeout(async () => {
      try {
        const res = await tmdbFetch({
          action: "search",
          query: trimmed,
          page: 1,
        });
        if (cancelled) return;
        if (res.error) {
          setSearchError(res.error);
          setResults([]);
        } else {
          setResults((res.results || []).slice(0, 10));
          setActiveIndex(0);
        }
      } catch {
        if (!cancelled) {
          setSearchError("Unable to reach film catalog. Check your connection and retry.");
          setResults([]);
        }
      } finally {
        if (!cancelled) {
          setIsSearching(false);
        }
      }
    }, 220);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [query, searchAttempt]);

  // Auto-dismiss transient feedback
  React.useEffect(() => {
    if (!actionStatus) return;
    const t = window.setTimeout(() => setActionStatus(null), 3200);
    return () => window.clearTimeout(t);
  }, [actionStatus]);

  const trimmedQuery = query.trim();
  const visibleMovies = trimmedQuery ? results : popularSuggestions;

  // Keep active row visible while stepping with ArrowUp / ArrowDown
  React.useEffect(() => {
    if (!listRef.current) return;
    const activeEl = listRef.current.querySelector(
      `[data-dock-index="${activeIndex}"]`
    ) as HTMLElement | null;
    activeEl?.scrollIntoView({ block: "nearest" });
  }, [activeIndex, visibleMovies.length]);

  const getLibraryEntry = React.useCallback(
    (tmdbId: number) =>
      libraryMovies.find((m) => (m.tmdb_id || m.id) === tmdbId),
    [libraryMovies]
  );

  const handleOpenDetail = React.useCallback(
    (film: Movie) => {
      const id = film.tmdb_id || film.id;
      if (trimmedQuery) {
        recordRecentQuery(trimmedQuery);
      }
      onClose();
      router.push(`/movie/${id}`);
    },
    [onClose, router, trimmedQuery]
  );

  const handleAddFilm = React.useCallback(
    async (film: Movie) => {
      const id = film.tmdb_id || film.id;
      if (!id || savingId === id) return;

      // Prevent duplicate additions when already saved in Vault
      const existing = getLibraryEntry(id);
      if (
        existing &&
        (existing.status === "want" ||
          existing.status === "watching" ||
          existing.status === "watched")
      ) {
        setActionStatus({
          type: "success",
          text: `"${film.title}" is already in your ${
            existing.status === "watched" ? "Watched archive" : "Watchlist"
          }`,
        });
        return;
      }

      if (trimmedQuery) {
        recordRecentQuery(trimmedQuery);
        setRecentQueries(readRecentQueries());
      }

      setSavingId(id);
      setActionStatus(null);
      try {
        const res = await addToWatchlist(film);
        if (res.ok) {
          setActionStatus({
            type: "success",
            text: `Saved "${film.title}" to Watchlist`,
          });
        } else {
          setActionStatus({
            type: "error",
            text: res.error || `Failed to save "${film.title}".`,
          });
        }
      } catch {
        setActionStatus({
          type: "error",
          text: `Failed to save "${film.title}".`,
        });
      } finally {
        setSavingId(null);
      }
    },
    [addToWatchlist, getLibraryEntry, savingId, trimmedQuery]
  );

  const handleToggleWatched = React.useCallback(
    async (film: Movie) => {
      const id = film.tmdb_id || film.id;
      if (!id || savingId === id) return;
      const existing = getLibraryEntry(id);
      const alreadyWatched = existing?.status === "watched";

      if (trimmedQuery) {
        recordRecentQuery(trimmedQuery);
        setRecentQueries(readRecentQueries());
      }

      setSavingId(id);
      setActionStatus(null);
      try {
        const res = alreadyWatched
          ? await updateStatus(id, "want")
          : await markWatched(existing || film);
        if (res.ok) {
          setActionStatus({
            type: "success",
            text: alreadyWatched
              ? `Moved "${film.title}" back to Watchlist`
              : `Marked "${film.title}" as Watched`,
          });
        } else {
          setActionStatus({
            type: "error",
            text: res.error || `Failed to update "${film.title}".`,
          });
        }
      } catch {
        setActionStatus({
          type: "error",
          text: `Failed to update "${film.title}".`,
        });
      } finally {
        setSavingId(null);
      }
    },
    [getLibraryEntry, markWatched, savingId, trimmedQuery, updateStatus]
  );

  const handleToggleFavorite = React.useCallback(
    async (film: Movie) => {
      const id = film.tmdb_id || film.id;
      if (!id || savingId === id) return;
      const existing = getLibraryEntry(id);
      const wasFavorite = Boolean(existing?.is_favorite);

      if (trimmedQuery) {
        recordRecentQuery(trimmedQuery);
        setRecentQueries(readRecentQueries());
      }

      setSavingId(id);
      setActionStatus(null);
      try {
        const res = await toggleFavorite(existing || film);
        if (res.ok) {
          setActionStatus({
            type: "success",
            text: wasFavorite
              ? `Removed "${film.title}" from Favorites`
              : `Added "${film.title}" to Favorites`,
          });
        } else {
          setActionStatus({
            type: "error",
            text: res.error || `Failed to update favorites for "${film.title}".`,
          });
        }
      } catch {
        setActionStatus({
          type: "error",
          text: `Failed to update favorites for "${film.title}".`,
        });
      } finally {
        setSavingId(null);
      }
    },
    [getLibraryEntry, savingId, toggleFavorite, trimmedQuery]
  );

  const handleAssignToCollection = React.useCallback(
    async (collectionId: string, collectionTitle: string, film: Movie) => {
      const id = film.tmdb_id || film.id;
      if (!id || savingId === id) return;

      setSavingId(id);
      setActionStatus(null);
      try {
        const existing = getLibraryEntry(id);
        const res = await addMovieToCollection(collectionId, existing || film);
        if (res.ok) {
          setActionStatus({
            type: "success",
            text: `Added "${film.title}" to ${collectionTitle}`,
          });
          setCollectionPickerFilmId(null);
        } else {
          setActionStatus({
            type: "error",
            text: res.error || `Failed to add "${film.title}" to collection.`,
          });
        }
      } catch {
        setActionStatus({
          type: "error",
          text: `Failed to add "${film.title}" to collection.`,
        });
      } finally {
        setSavingId(null);
      }
    },
    [addMovieToCollection, getLibraryEntry, savingId]
  );

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      if (visibleMovies.length > 0) {
        e.preventDefault();
        setActiveIndex((prev) => (prev + 1) % visibleMovies.length);
      }
    } else if (e.key === "ArrowUp") {
      if (visibleMovies.length > 0) {
        e.preventDefault();
        setActiveIndex(
          (prev) => (prev - 1 + visibleMovies.length) % visibleMovies.length
        );
      }
    } else if (e.key === "Enter") {
      const selected = visibleMovies[activeIndex];
      if (!selected) return;
      e.preventDefault();
      if (e.ctrlKey || e.metaKey) {
        handleOpenDetail(selected);
      } else {
        const id = selected.tmdb_id || selected.id;
        const existing = getLibraryEntry(id);
        if (
          existing &&
          (existing.status === "want" ||
            existing.status === "watching" ||
            existing.status === "watched")
        ) {
          handleOpenDetail(selected);
        } else {
          void handleAddFilm(selected);
        }
      }
    }
  };

  return (
    <dialog
      ref={dialogRef}
      data-testid="quick-add-dialog"
      aria-labelledby="quick-add-title"
      {...({ closedby: "any" } as any)}
      onClose={onClose}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onPointerDown={(e) => {
        if ("closedBy" in HTMLDialogElement.prototype || !dialogRef.current) return;
        const r = dialogRef.current.getBoundingClientRect();
        pressedOutsideRef.current =
          e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
      }}
      onPointerUp={(e) => {
        if ("closedBy" in HTMLDialogElement.prototype || !dialogRef.current) return;
        const r = dialogRef.current.getBoundingClientRect();
        const releasedOutside =
          e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
        if (pressedOutsideRef.current && releasedOutside) {
          onClose();
        }
        pressedOutsideRef.current = false;
      }}
      className={cn(
        "fixed p-0 border-0 bg-transparent text-foreground overflow-visible backdrop:bg-black/45 backdrop:backdrop-blur-md",
        "max-sm:inset-x-0 max-sm:bottom-0 max-sm:top-auto max-sm:m-0 max-sm:w-full max-sm:max-w-full max-sm:max-h-[82vh]",
        "sm:inset-0 sm:m-auto sm:w-[min(92vw,600px)] sm:max-h-[465px]",
        "open:flex open:flex-col animate-in fade-in slide-in-from-bottom-4 sm:slide-in-from-top-2 duration-150"
      )}
    >
      <div className="w-full max-h-[82vh] sm:max-h-[465px] flex flex-col rounded-t-3xl sm:rounded-[28px] bg-popover border-0 text-popover-foreground shadow-[0_28px_80px_-14px_rgba(110,52,24,0.32)] overflow-hidden">
        {/* Minimal Command Dock Header */}
        <div className="px-2.5 sm:px-5 py-2 sm:py-3 flex items-center justify-between gap-1.5 sm:gap-3 bg-popover shrink-0">
          <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
            <CineasteLogo size={15} />
            <h1
              id="quick-add-title"
              className="text-[9.5px] sm:text-[11px] font-semibold uppercase tracking-[0.04em] sm:tracking-[0.16em] text-muted-foreground whitespace-nowrap"
            >
              Quick Add to Watchlist
            </h1>
          </div>

          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={onSwitchToCapture}
              className="min-h-[38px] sm:min-h-0 h-9 sm:h-7 px-2 sm:px-3 rounded-full bg-primary/15 hover:bg-primary hover:text-primary-foreground border-0 text-[10px] sm:text-[11px] font-semibold text-primary inline-flex items-center gap-1 sm:gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Link2 className="w-3 h-3 shrink-0" />
              <span>Capture Link</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close quick add"
              className="min-h-[38px] min-w-[38px] sm:min-h-0 sm:min-w-0 h-9 sm:h-7 px-1.5 sm:px-2 rounded-full text-[10px] sm:text-[11px] text-muted-foreground hover:text-foreground hover:bg-secondary inline-flex items-center justify-center gap-0.5 sm:gap-1 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
            >
              <span>ESC</span>
              <X className="w-3.5 h-3.5 shrink-0" />
            </button>
          </div>
        </div>

        {/* Focused Borderless Search Field */}
        <div className="px-4 py-3 bg-elevated/75 shrink-0">
          <div className="flex items-center gap-2.5">
            {isSearching ? (
              <Loader2 className="w-4 h-4 text-primary animate-spin shrink-0" />
            ) : (
              <CinematicSearchEmblem size={16} className="text-primary shrink-0" />
            )}

            <input
              ref={inputRef}
              type="text"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={handleInputKeyDown}
              aria-label="Search films to add"
              placeholder="Type a film title, director, or release year..."
              className="flex-1 min-w-0 bg-transparent text-sm text-foreground placeholder:text-muted-foreground outline-none border-0"
            />

            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  inputRef.current?.focus();
                }}
                aria-label="Clear search"
                className="px-2.5 py-0.5 rounded-full text-[11px] font-medium text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors cursor-pointer shrink-0"
              >
                Clear
              </button>
            )}
          </div>

          {/* Idle Recent Search Chips */}
          {!trimmedQuery && recentQueries.length > 0 && (
            <div className="flex items-center flex-wrap gap-1.5 mt-2.5 pt-2">
              <span className="inline-flex items-center gap-1 text-[10px] uppercase tracking-[0.14em] text-muted-foreground mr-1">
                <Clock className="w-3 h-3" />
                Recent
              </span>
              {recentQueries.map((term) => (
                <button
                  key={term}
                  type="button"
                  onClick={() => {
                    setQuery(term);
                    inputRef.current?.focus();
                  }}
                  className="px-2.5 py-0.5 rounded-full bg-card shadow-sm border-0 hover:bg-primary hover:text-primary-foreground text-[11px] text-muted-foreground transition-colors cursor-pointer"
                >
                  {term}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Vertical Index Results Area — Borderless */}
        <div
          ref={listRef}
          role="listbox"
          aria-label={trimmedQuery ? "Search results" : "Suggested films"}
          className="flex-1 overflow-y-auto space-y-0.5 p-1.5"
        >
          {searchError ? (
            <div className="px-5 py-10 text-center space-y-3">
              <div className="inline-flex items-center gap-2 text-xs text-rose-500">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{searchError}</span>
              </div>
              <div>
                <button
                  type="button"
                  onClick={() => setSearchAttempt((c) => c + 1)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-secondary hover:bg-accent border-0 text-xs font-medium text-foreground transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Retry Search</span>
                </button>
              </div>
            </div>
          ) : isSearching && results.length === 0 ? (
            <div className="px-4 py-3 space-y-2.5">
              {Array.from({ length: 4 }).map((_, idx) => (
                <div
                  key={idx}
                  className="h-12 flex items-center gap-3 animate-pulse"
                >
                  <div className="w-8 h-11 rounded-lg bg-elevated shrink-0" />
                  <div className="flex-1 space-y-1.5">
                    <div className="h-3.5 w-2/5 rounded bg-elevated" />
                    <div className="h-2.5 w-1/4 rounded bg-elevated" />
                  </div>
                </div>
              ))}
            </div>
          ) : trimmedQuery && results.length === 0 ? (
            <div className="px-5 py-10 text-center space-y-1">
              <p className="text-sm font-medium text-foreground">
                No matching films found for &ldquo;{trimmedQuery}&rdquo;
              </p>
              <p className="text-xs text-muted-foreground">
                Check spelling or paste a supported film link with Capture Link above.
              </p>
            </div>
          ) : !trimmedQuery && isLoadingPopular && popularSuggestions.length === 0 ? (
            <div className="px-4 py-3 space-y-2.5">
              {Array.from({ length: 4 }).map((_, idx) => (
                <div
                  key={idx}
                  className="h-12 flex items-center gap-3 animate-pulse"
                >
                  <div className="w-8 h-11 rounded-lg bg-elevated shrink-0" />
                  <div className="flex-1 space-y-1.5">
                    <div className="h-3.5 w-2/5 rounded bg-elevated" />
                    <div className="h-2.5 w-1/4 rounded bg-elevated" />
                  </div>
                </div>
              ))}
            </div>
          ) : visibleMovies.length === 0 ? (
            <div className="px-5 py-10 text-center text-xs text-muted-foreground">
              Type any film title above to save it directly to your Watchlist.
            </div>
          ) : (
            <div>
              <div className="px-3 py-1.5 text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                {trimmedQuery
                  ? `${results.length} matching ${results.length === 1 ? "title" : "titles"}`
                  : "Trending This Week — Quick Log"}
              </div>
              {visibleMovies.map((film, idx) => {
                const filmId = film.tmdb_id || film.id;
                const entry = getLibraryEntry(filmId);
                const isSaving = savingId === filmId;
                const isWatched = entry?.status === "watched";
                const isFavorite = Boolean(entry?.is_favorite);
                const isAdded =
                  !isSaving &&
                  Boolean(
                    entry &&
                      (entry.status === "want" ||
                        entry.status === "watching" ||
                        entry.status === "watched")
                  );
                const isPickerOpen = collectionPickerFilmId === filmId;
                const isActive = idx === activeIndex;
                const posterUrl = getTmdbImageUrl(film.poster_path, "w92");
                const year = film.release_date?.slice(0, 4);
                const genreText = getFilmGenreText(film);

                return (
                  <div
                    key={filmId}
                    data-dock-index={idx}
                    role="option"
                    aria-selected={isActive}
                    onMouseEnter={() => setActiveIndex(idx)}
                    className={cn(
                      "relative rounded-2xl transition-colors",
                      isActive ? "bg-elevated" : "hover:bg-elevated/60"
                    )}
                  >
                    {isActive && (
                      <span
                        aria-hidden="true"
                        className="absolute left-1 inset-y-2 w-[3px] rounded-full bg-primary"
                      />
                    )}

                    <div className="flex items-center justify-between gap-2 sm:gap-3 px-3 py-2 min-h-[56px]">
                      {/* Left: Normal 2:3 Thumbnail + Title + Metadata */}
                      <button
                        type="button"
                        onClick={() => handleOpenDetail(film)}
                        className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer group pl-1"
                      >
                        <div className="w-8 aspect-[2/3] rounded-md overflow-hidden bg-elevated shrink-0 shadow-sm">
                          <ProxiedImage
                            src={posterUrl}
                            alt={film.title}
                            loading="eager"
                            className="w-full h-full object-cover"
                            fallback={
                              <div className="w-full h-full grid place-items-center text-muted-foreground">
                                <Film className="w-3.5 h-3.5" />
                              </div>
                            }
                          />
                        </div>

                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium text-foreground group-hover:text-primary transition-colors truncate flex items-center gap-1.5">
                            <span className="truncate">{film.title}</span>
                            <ArrowUpRight className="w-3 h-3 opacity-0 group-hover:opacity-70 shrink-0 transition-opacity" />
                          </p>
                          <p className="text-xs text-muted-foreground truncate mt-0.5 tabular-nums">
                            {(() => {
                              const ext = getVerifiedExternalRatings(film).primary;
                              return [
                                year,
                                genreText,
                                ext ? `${ext.shortLabel} ${ext.formatted}` : null,
                              ]
                                .filter(Boolean)
                                .join(" • ") || "Feature Film";
                            })()}
                          </p>
                        </div>
                      </button>

                      {/* Right: Inline Library Actions (Watched, Favorite, Collection, Watchlist) */}
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          disabled={isSaving}
                          onClick={() => void handleToggleWatched(film)}
                          aria-label={isWatched ? `Mark ${film.title} as Unwatched` : `Mark ${film.title} as Watched`}
                          aria-pressed={isWatched}
                          title={isWatched ? "Watched" : "Mark as Watched"}
                          className={cn(
                            "w-8 h-8 rounded-full grid place-items-center transition-colors cursor-pointer disabled:opacity-50",
                            isWatched
                              ? "bg-primary/20 text-primary"
                              : "bg-secondary/80 text-muted-foreground hover:text-primary hover:bg-secondary"
                          )}
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>

                        <button
                          type="button"
                          disabled={isSaving}
                          onClick={() => void handleToggleFavorite(film)}
                          aria-label={isFavorite ? `Remove ${film.title} from Favorites` : `Add ${film.title} to Favorites`}
                          aria-pressed={isFavorite}
                          title={isFavorite ? "Favorited" : "Add to Favorites"}
                          className={cn(
                            "w-8 h-8 rounded-full grid place-items-center transition-colors cursor-pointer disabled:opacity-50",
                            isFavorite
                              ? "bg-rose-500/20 text-rose-400"
                              : "bg-secondary/80 text-muted-foreground hover:text-rose-400 hover:bg-secondary"
                          )}
                        >
                          <Heart className={cn("w-3.5 h-3.5", isFavorite && "fill-current")} />
                        </button>

                        <button
                          type="button"
                          disabled={isSaving}
                          onClick={() =>
                            setCollectionPickerFilmId((prev) =>
                              prev === filmId ? null : filmId
                            )
                          }
                          aria-label={`Add ${film.title} to Collection`}
                          aria-expanded={isPickerOpen}
                          title="Add to Collection"
                          className={cn(
                            "w-8 h-8 rounded-full grid place-items-center transition-colors cursor-pointer disabled:opacity-50",
                            isPickerOpen
                              ? "bg-primary/20 text-primary"
                              : "bg-secondary/80 text-muted-foreground hover:text-primary hover:bg-secondary"
                          )}
                        >
                          <FolderPlus className="w-3.5 h-3.5" />
                        </button>

                        {isSaving ? (
                          <span className="inline-flex items-center gap-1.5 h-8 px-2.5 sm:px-3 rounded-full bg-secondary text-xs font-medium text-muted-foreground">
                            <Loader2 className="w-3.5 h-3.5 animate-spin text-primary" />
                            <span className="hidden sm:inline">Saving...</span>
                          </span>
                        ) : isAdded ? (
                          <span
                            aria-label={`${film.title} is ${isWatched ? "Watched" : "Added"}`}
                            className="inline-flex items-center gap-1 h-8 px-2.5 sm:px-3 rounded-full bg-primary/15 text-primary text-xs font-semibold"
                          >
                            <Check className="w-3.5 h-3.5 stroke-[2.25]" />
                            <span className="hidden sm:inline">
                              {isWatched ? "Watched" : "Saved"}
                            </span>
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => void handleAddFilm(film)}
                            className={cn(
                              "h-8 px-2.5 sm:px-3.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 transition-all cursor-pointer",
                              isActive
                                ? "bg-primary text-primary-foreground hover:brightness-110 shadow-sm"
                                : "bg-secondary text-foreground hover:bg-primary hover:text-primary-foreground"
                            )}
                          >
                            <Plus className="w-3.5 h-3.5 stroke-[2.25]" />
                            <span className="hidden sm:inline">Add to Watchlist</span>
                            <span className="sm:hidden">Save</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Inline Collection Picker Strip */}
                    {isPickerOpen && (
                      <div className="px-4 pb-2.5 pt-1 flex flex-wrap items-center gap-1.5 text-xs">
                        <span className="text-[11px] text-muted-foreground mr-1">
                          Add to collection:
                        </span>
                        {collections.length === 0 ? (
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              router.push("/library?tab=collections");
                            }}
                            className="text-[11px] text-primary hover:underline cursor-pointer"
                          >
                            Create your first collection →
                          </button>
                        ) : (
                          collections.map((col) => {
                            const inCol = (
                              col.movie_ids || (col.movies || []).map((m) => m.tmdb_id || m.id)
                            ).includes(filmId);
                            return (
                              <button
                                key={col.id}
                                type="button"
                                disabled={inCol || isSaving}
                                onClick={() =>
                                  void handleAssignToCollection(col.id, col.title, film)
                                }
                                className={cn(
                                  "px-2.5 py-1 rounded-full text-[11px] font-medium transition cursor-pointer",
                                  inCol
                                    ? "bg-primary/20 text-primary cursor-default"
                                    : "bg-secondary text-foreground hover:bg-primary hover:text-primary-foreground"
                                )}
                              >
                                {inCol ? `✓ ${col.title}` : col.title}
                              </button>
                            );
                          })
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Keyboard-Navigation Status & Hint Footer */}
        <div className="px-4 py-2.5 bg-elevated/75 flex items-center justify-between gap-3 text-[11px] text-muted-foreground shrink-0">
          {actionStatus ? (
            <span
              role="status"
              className={cn(
                "inline-flex items-center gap-1.5 font-medium truncate",
                actionStatus.type === "error"
                  ? "text-rose-500"
                  : "text-primary"
              )}
            >
              {actionStatus.type === "error" ? (
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <Check className="w-3.5 h-3.5 shrink-0 stroke-[2.5]" />
              )}
              <span className="truncate">{actionStatus.text}</span>
            </span>
          ) : (
            <div className="flex items-center gap-3 text-[11px]">
              <span>↑↓ Navigate</span>
              <span>↵ Watchlist</span>
              <span className="hidden sm:inline">⌘↵ Details</span>
            </div>
          )}

          <span className="text-[11px] opacity-75 shrink-0">⌘K</span>
        </div>
      </div>
    </dialog>
  );
}
