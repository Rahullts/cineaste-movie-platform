"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Archive,
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  Compass,
  Film,
  Heart,
  Layers,
  Plus,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { useLibrary } from "@/lib/library-store";
import { useExternalRatingsMap } from "@/lib/use-external-ratings";
import { getVerifiedExternalRatings } from "@/lib/external-ratings";
import {
  getCompositeKey,
  getMediaDetailPath,
  getMediaType,
  isTvSeries,
} from "@/lib/media-identity";
import { isWatchedStatus, isUnwatchedStatus } from "@/lib/status-utils";
import {
  PosterArt,
  getArtworkUrl,
  getCollectionMovies,
  getFinishTimeLabel,
  getItemCredit,
  getItemLanguage,
  getItemYear,
  getTvTotals,
  loadTvProgressMap,
  saveTvProgressMap,
} from "@/components/library/living-archive-shared";
import {
  AnamorphicCinemaGates,
  CollectorClosetShelf,
  DarkroomLightTable,
} from "@/components/library/living-archive-views";
import {
  NewCollectionModal,
  VaultStudioModal,
} from "@/components/library/living-archive-overlays";
import type { Movie } from "@/types";

type MediaScope = "everything" | "movie" | "tv";
type ShelfId = "watchlist" | "watched" | "favorites" | "collections";
type ViewMode = "closet" | "lighttable" | "anamorphic";

function resolveInitialTab(raw: string | null): {
  shelf: ShelfId;
  scope: MediaScope;
  openVault: boolean;
} {
  const clean = (raw || "").toLowerCase();
  if (clean === "watched") return { shelf: "watched", scope: "everything", openVault: false };
  if (clean === "favorites") return { shelf: "favorites", scope: "everything", openVault: false };
  if (clean === "collections") return { shelf: "collections", scope: "everything", openVault: false };
  if (clean === "tv" || clean === "series") return { shelf: "watchlist", scope: "tv", openVault: false };
  if (clean === "import" || clean === "export") return { shelf: "watchlist", scope: "everything", openVault: true };
  return { shelf: "watchlist", scope: "everything", openVault: false };
}

function LibraryContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const library = useLibrary();

  const tabParam = searchParams.get("tab");
  const init = React.useMemo(() => resolveInitialTab(tabParam), [tabParam]);

  const [mediaScope, setMediaScope] = React.useState<MediaScope>(init.scope);
  const [activeShelf, setActiveShelf] = React.useState<ShelfId>(init.shelf);
  const [selectedCollectionId, setSelectedCollectionId] = React.useState<string | null>(null);
  const [viewMode, setViewMode] = React.useState<ViewMode>("closet");
  const [activeIndex, setActiveIndex] = React.useState(0);

  const [rouletteIndex, setRouletteIndex] = React.useState<number | null>(null);
  const [tonightPick, setTonightPick] = React.useState<Movie | null>(null);

  const [newColOpen, setNewColOpen] = React.useState(false);
  const [vaultModalOpen, setVaultModalOpen] = React.useState(init.openVault);

  const [toast, setToast] = React.useState<string | null>(null);
  const toastTimerRef = React.useRef<number | null>(null);
  const [progressMap, setProgressMap] = React.useState<Record<string, number>>({});

  // Cache lazily-hydrated TMDB w1280 backdrop URLs for any library item missing backdrop_path
  const [backdropCache, setBackdropCache] = React.useState<Record<string, string>>({});
  const backdropFetchedRef = React.useRef<Set<string>>(new Set());

  React.useEffect(() => {
    setProgressMap(loadTvProgressMap());
  }, []);

  React.useEffect(() => {
    const next = resolveInitialTab(tabParam);
    setActiveShelf(next.shelf);
    setMediaScope(next.scope);
    if (next.openVault) setVaultModalOpen(true);
  }, [tabParam]);

  const showToast = React.useCallback((msg: string) => {
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    setToast(msg);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2400);
  }, []);

  const handleOpenDetail = React.useCallback(
    (movie: Movie) => {
      router.push(getMediaDetailPath(movie));
    },
    [router]
  );

  // Hydrate verified IMDb & Letterboxd ratings across the user's real library
  const { enrichMovie } = useExternalRatingsMap(library.movies);
  const catalog = React.useMemo(
    () => (library.movies || []).map(enrichMovie),
    [library.movies, enrichMovie]
  );

  const matchesScope = React.useCallback(
    (item: Movie | undefined) =>
      Boolean(item) &&
      (mediaScope === "everything" || getMediaType(item!) === mediaScope),
    [mediaScope]
  );

  const scopedCatalog = React.useMemo(
    () => catalog.filter(matchesScope),
    [catalog, matchesScope]
  );

  const activeCollection = React.useMemo(
    () =>
      (library.collections || []).find((c) => c.id === selectedCollectionId) || null,
    [library.collections, selectedCollectionId]
  );

  const shelfItems = React.useMemo(() => {
    if (activeShelf === "collections" && activeCollection) {
      return getCollectionMovies(activeCollection, catalog).filter(matchesScope);
    }
    if (activeShelf === "watchlist") {
      return scopedCatalog.filter((c) => isUnwatchedStatus(c.status));
    }
    if (activeShelf === "watched") {
      return scopedCatalog.filter((c) => isWatchedStatus(c.status));
    }
    if (activeShelf === "favorites") {
      return scopedCatalog.filter((c) => Boolean(c.is_favorite));
    }
    return [];
  }, [activeShelf, activeCollection, catalog, matchesScope, scopedCatalog]);

  const hasAutoSelectedRef = React.useRef(false);
  React.useEffect(() => {
    if (!library.isLoaded || hasAutoSelectedRef.current || tabParam) return;
    hasAutoSelectedRef.current = true;
    const wlCount = catalog.filter((c) => isUnwatchedStatus(c.status)).length;
    const wCount = catalog.filter((c) => isWatchedStatus(c.status)).length;
    if (wlCount === 0 && wCount > 0) setActiveShelf("watched");
  }, [library.isLoaded, catalog, tabParam]);

  React.useEffect(() => {
    setActiveIndex(0);
  }, [mediaScope, activeShelf, selectedCollectionId]);

  const safeIndex = shelfItems.length > 0 ? Math.min(activeIndex, shelfItems.length - 1) : 0;
  const focusedItem = shelfItems[safeIndex] || null;
  const focusedKey = focusedItem ? getCompositeKey(focusedItem) : "";

  // Ensure every focused movie/series gets a real high-res w1280 backdrop via /api/tmdb
  React.useEffect(() => {
    if (!focusedItem) return;
    const ck = getCompositeKey(focusedItem);
    if (focusedItem.backdrop_path || backdropCache[ck] || backdropFetchedRef.current.has(ck)) {
      return;
    }
    const id = Number(focusedItem.tmdb_id || focusedItem.id);
    if (!id) return;
    backdropFetchedRef.current.add(ck);
    let cancelled = false;
    fetch("/api/tmdb", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: isTvSeries(focusedItem) ? "tv_details" : "details", id }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (cancelled || !data) return;
        const bp = data?.backdrop_path;
        if (typeof bp === "string" && bp) {
          const url = bp.startsWith("http")
            ? bp
            : `https://image.tmdb.org/t/p/w1280${bp.startsWith("/") ? bp : `/${bp}`}`;
          setBackdropCache((prev) => ({ ...prev, [ck]: url }));
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [focusedItem, focusedKey, backdropCache]);

  const ambientBackdrop = React.useMemo(() => {
    if (!focusedItem) return null;
    if (focusedItem.backdrop_path) return getArtworkUrl(focusedItem, "backdrop");
    if (backdropCache[focusedKey]) return backdropCache[focusedKey];
    return getArtworkUrl(focusedItem, "poster");
  }, [focusedItem, focusedKey, backdropCache]);

  const archiveWhisper = React.useMemo(() => {
    const queued = catalog.filter((c) => isUnwatchedStatus(c.status)).length;
    const watched = catalog.filter((c) => isWatchedStatus(c.status)).length;
    return `${queued} WATCHLIST · ${watched} WATCHED`;
  }, [catalog]);

  // Keyboard shortcuts
  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setNewColOpen(false);
        setVaultModalOpen(false);
        setTonightPick(null);
        return;
      }
      const tag = (document.activeElement as HTMLElement | null)?.tagName || "";
      if (
        ["INPUT", "TEXTAREA", "SELECT"].includes(tag) ||
        newColOpen ||
        vaultModalOpen ||
        tonightPick
      ) {
        return;
      }
      if (e.key === "ArrowRight" && shelfItems.length > 0) {
        setActiveIndex((i) => Math.min(shelfItems.length - 1, i + 1));
      } else if (e.key === "ArrowLeft" && shelfItems.length > 0) {
        setActiveIndex((i) => Math.max(0, i - 1));
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [shelfItems.length, newColOpen, vaultModalOpen, tonightPick]);

  // Real Supabase mutations
  const handleToggleFavorite = React.useCallback(
    async (item: Movie) => {
      const willBeFav = !item.is_favorite;
      const res = await library.toggleFavorite(item);
      if (res.ok) {
        showToast(
          willBeFav
            ? `Added "${item.title}" to Favorites`
            : `Removed "${item.title}" from Favorites`
        );
      }
    },
    [library, showToast]
  );

  const handleRateOrWatch = React.useCallback(
    async (item: Movie, score?: number) => {
      const res = await library.markWatched(
        item,
        score !== undefined ? score : item.rating,
        item.review
      );
      if (res.ok) {
        showToast(
          score
            ? `Logged "${item.title}" · ${score}/10`
            : `Marked "${item.title}" as Watched`
        );
      }
    },
    [library, showToast]
  );

  const handleToggleWatched = React.useCallback(
    async (item: Movie) => {
      const id = item.tmdb_id || item.id;
      if (isWatchedStatus(item.status)) {
        const res = await library.updateStatus(id, "want", undefined, getMediaType(item));
        if (res.ok) showToast(`Moved "${item.title}" to Watchlist`);
      } else {
        await handleRateOrWatch(item, item.rating);
      }
    },
    [library, handleRateOrWatch, showToast]
  );

  const handleStepEpisode = React.useCallback(
    async (series: Movie, delta: number) => {
      if (!isTvSeries(series)) return;
      const k = getCompositeKey(series);
      const { total, watched } = getTvTotals(series, progressMap);
      const nextCount = Math.max(0, Math.min(total, watched + delta));
      const updated = { ...progressMap, [k]: nextCount };
      setProgressMap(updated);
      saveTvProgressMap(updated);

      if (nextCount >= total) {
        await library.markWatched(series, series.rating, series.review);
        showToast(`Completed "${series.title}" (${total}/${total} eps)`);
      } else {
        if (isWatchedStatus(series.status)) {
          await library.updateStatus(series.tmdb_id || series.id, "want", undefined, "tv");
        }
        showToast(`${series.title} · ${nextCount}/${total} eps`);
      }
    },
    [progressMap, library, showToast]
  );

  const handleRemoveItem = React.useCallback(
    async (item: Movie) => {
      const res = await library.removeFromWatchlist(
        item.tmdb_id || item.id,
        getMediaType(item)
      );
      if (res.ok) showToast(`Removed "${item.title}" from My Library`);
    },
    [library, showToast]
  );

  const handleCreateCollection = React.useCallback(
    (title: string, description: string, selectedMovies: Movie[]) => {
      library.createCollection(title, "#D8BE94", description, selectedMovies);
      setNewColOpen(false);
      showToast(`Created "${title}"`);
    },
    [library, showToast]
  );

  // Choreographed ~1.5s Decaying Shelf-Wave Roulette
  const triggerPickTonight = React.useCallback(() => {
    const candidates = catalog.filter(
      (c) => isUnwatchedStatus(c.status) && matchesScope(c)
    );
    if (candidates.length === 0) {
      showToast("Add at least one title to Watchlist to spin");
      return;
    }

    setTonightPick(null);
    setActiveShelf("watchlist");
    setSelectedCollectionId(null);
    setViewMode("closet");

    const winnerIdx = Math.floor(Math.random() * candidates.length);
    const totalSteps = 12;
    let step = 0;

    const runStep = () => {
      const idx = step === totalSteps ? winnerIdx : step % candidates.length;
      setRouletteIndex(idx);
      setActiveIndex(idx);
      if (step >= totalSteps) {
        window.setTimeout(() => {
          setRouletteIndex(null);
          setTonightPick(candidates[winnerIdx]);
        }, 280);
        return;
      }
      step += 1;
      window.setTimeout(runStep, 65 + step * 16);
    };

    runStep();
  }, [catalog, matchesScope, showToast]);

  const showingBoxSets = activeShelf === "collections" && !activeCollection;
  const focusedRatings = focusedItem ? getVerifiedExternalRatings(focusedItem) : null;
  const focusedIsTV = focusedItem ? isTvSeries(focusedItem) : false;
  const focusedTvInfo =
    focusedItem && focusedIsTV ? getTvTotals(focusedItem, progressMap) : null;
  const focusedWatched = focusedItem ? isWatchedStatus(focusedItem.status) : false;

  return (
    <AppShell>
      <div className="relative min-h-[calc(100vh-4rem)] flex flex-col overflow-x-clip bg-[#040507] text-[#F4F0E8] -mx-4 sm:-mx-6 lg:-mx-8 px-4 sm:px-6 lg:px-8 -mt-4 sm:-mt-5 pt-4 sm:pt-6">
        {/* VIVID LIVING WIDESCREEN BACKDROP — CLEARLY VISIBLE FOR EVERY TITLE */}
        <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#040507]">
          {ambientBackdrop && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={ambientBackdrop}
              src={ambientBackdrop}
              alt=""
              className="h-full w-full object-cover object-[center_22%] opacity-[0.68] brightness-[0.94] contrast-[1.06] scale-[1.02] transition-opacity duration-500"
            />
          )}
          <div
            className="absolute inset-0"
            style={{
              background:
                "linear-gradient(180deg, rgba(4,5,7,0.62) 0%, rgba(4,5,7,0.12) 28%, rgba(4,5,7,0.22) 62%, rgba(4,5,7,0.86) 88%, #040507 100%), radial-gradient(ellipse 80% 65% at 50% 38%, rgba(4,5,7,0.04) 0%, rgba(4,5,7,0.56) 100%)",
            }}
          />
        </div>

        {/* LIBRARY CONTROL BAR — ZERO SEARCH BAR, ZERO ADD ICON */}
        <div className="relative z-20 mx-auto w-full max-w-[1380px] flex flex-wrap items-center justify-between gap-3 pt-1 pb-3">
          <div className="flex items-center gap-3">
            <h1 className="font-heading text-xl sm:text-2xl font-bold tracking-tight text-[#F4F0E8] drop-shadow-[0_2px_10px_rgba(0,0,0,0.8)]">
              My Library
            </h1>
            <span className="hidden xl:inline font-mono text-[10.5px] tracking-[0.14em] text-[#D5D0C6]/80 tabular-nums drop-shadow-[0_2px_8px_rgba(0,0,0,0.85)]">
              {archiveWhisper}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-0.5 rounded-full bg-[#0A0B0F]/82 backdrop-blur-xl p-1">
              {(
                [
                  { id: "everything", label: "Everything" },
                  { id: "movie", label: "Movies" },
                  { id: "tv", label: "TV Series" },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMediaScope(m.id)}
                  className={`rounded-full px-3 py-1.5 font-sans text-[11.5px] font-medium transition-colors cursor-pointer ${
                    mediaScope === m.id
                      ? "bg-[#1B1E29] text-[#F4F0E8]"
                      : "text-[#A8A39A] hover:text-[#F4F0E8]"
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-0.5 rounded-full bg-[#0A0B0F]/82 backdrop-blur-xl p-1">
              {(
                [
                  { id: "watchlist", label: "Watchlist" },
                  { id: "watched", label: "Watched" },
                  { id: "favorites", label: "Favorites" },
                  { id: "collections", label: "Collections" },
                ] as const
              ).map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    setActiveShelf(s.id);
                    setSelectedCollectionId(null);
                  }}
                  className={`rounded-full px-3 py-1.5 font-sans text-[11.5px] font-medium transition-colors cursor-pointer ${
                    activeShelf === s.id
                      ? "bg-[#F4F0E8] text-[#040507] font-semibold"
                      : "text-[#A8A39A] hover:text-[#F4F0E8]"
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          {/* Right Controls: Pick Tonight + Import/Export Icon ONLY */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={triggerPickTonight}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#1B1E29]/90 backdrop-blur-xl px-3.5 py-1.5 font-sans text-xs font-medium text-[#D8BE94] hover:bg-[#D8BE94] hover:text-[#040507] transition-colors cursor-pointer"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Pick Tonight</span>
            </button>

            <button
              type="button"
              onClick={() => setVaultModalOpen(true)}
              aria-label="Import and Export"
              title="Import / Export"
              className="flex h-8 w-8 items-center justify-center rounded-full bg-[#0A0B0F]/85 backdrop-blur-xl text-[#D5D0C6] hover:bg-[#1B1E29] hover:text-[#D8BE94] transition-colors cursor-pointer"
            >
              <Archive className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* FLOATING 3-WAY VIEW SWITCHER + COLLECTION BREADCRUMB */}
        <div className="relative z-20 mx-auto w-full max-w-[1380px] pt-1 pb-2 flex flex-wrap items-center justify-between gap-3">
          <div>
            {activeShelf === "collections" && activeCollection ? (
              <button
                type="button"
                onClick={() => setSelectedCollectionId(null)}
                className="inline-flex items-center gap-2 rounded-full bg-[#12141C]/90 backdrop-blur-md px-4 py-1.5 font-sans text-xs font-medium text-[#F4F0E8] hover:bg-[#1B1E29] transition-colors cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5 text-[#D8BE94]" />
                <span className="text-[#8E8B82]">Back to Collections</span>
                <span className="text-[#8E8B82]">·</span>
                <span className="font-semibold">{activeCollection.title}</span>
              </button>
            ) : (
              <span className="font-mono text-[10.5px] uppercase tracking-[0.2em] text-[#D5D0C6]/85 tabular-nums drop-shadow-[0_2px_8px_rgba(0,0,0,0.85)]">
                {showingBoxSets
                  ? "COLLECTIONS"
                  : `${activeShelf.toUpperCase()} · ${shelfItems.length} ${shelfItems.length === 1 ? "TITLE" : "TITLES"}`}
              </span>
            )}
          </div>

          {!showingBoxSets && (
            <div className="inline-flex items-center gap-1 rounded-full bg-[#0A0B0F]/82 backdrop-blur-xl p-1">
              {(
                [
                  { id: "closet", label: "The Closet", icon: Layers },
                  { id: "lighttable", label: "Light Table", icon: Compass },
                  { id: "anamorphic", label: "Anamorphic", icon: Film },
                ] as const
              ).map((mode) => {
                const ModeIcon = mode.icon;
                const active = viewMode === mode.id;
                return (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => setViewMode(mode.id)}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 font-sans text-[11.5px] font-medium transition-colors cursor-pointer ${
                      active
                        ? "bg-[#1B1E29] text-[#D8BE94]"
                        : "text-[#A8A39A] hover:text-[#F4F0E8]"
                    }`}
                  >
                    <ModeIcon className="h-3.5 w-3.5" />
                    <span>{mode.label}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* MAIN STAGE */}
        <div className="relative z-10 flex-1 flex flex-col justify-center mx-auto w-full max-w-[1380px] pb-16">
          {!library.isLoaded ? (
            <div className="py-28 text-center font-mono text-xs uppercase tracking-[0.2em] text-[#D5D0C6]">
              Loading My Library…
            </div>
          ) : showingBoxSets ? (
            <section className="py-6 space-y-8">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <div className="font-mono text-[10.5px] uppercase tracking-[0.22em] text-[#D8BE94] tabular-nums">
                    CURATED LISTS · {library.collections.length} COLLECTIONS
                  </div>
                  <h2 className="font-heading mt-1 text-2xl sm:text-3xl font-bold text-[#F4F0E8]">
                    Collections
                  </h2>
                </div>

                <button
                  type="button"
                  onClick={() => setNewColOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#F4F0E8] px-4 py-2 font-sans text-xs font-semibold text-[#040507] hover:bg-white transition-colors cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>New Collection</span>
                </button>
              </div>

              {library.collections.length === 0 ? (
                <div className="py-20 text-center space-y-3 rounded-[26px] bg-[#0A0B0F]/80 backdrop-blur-md">
                  <p className="font-heading text-lg font-semibold text-[#F4F0E8]">
                    No collections yet
                  </p>
                  <p className="font-sans text-xs text-[#8E8B82]">
                    Group your movies and TV series into custom curated box sets.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-7">
                  {library.collections.map((col, idx) => {
                    const matched = getCollectionMovies(col, catalog).filter(matchesScope);
                    const trio = matched.slice(0, 3);
                    return (
                      <button
                        key={col.id}
                        type="button"
                        onClick={() => {
                          setSelectedCollectionId(col.id);
                          setViewMode("closet");
                        }}
                        className="group relative rounded-[26px] bg-[#0A0B0F]/85 backdrop-blur-md p-7 text-left hover:bg-[#12141C]/90 transition-colors cursor-pointer flex flex-col justify-between gap-6"
                        style={{ boxShadow: "0 28px 70px rgba(0,0,0,0.75)" }}
                      >
                        <div className="relative h-48 flex items-end justify-center pt-4">
                          {trio.length === 0 ? (
                            <span className="font-mono text-xs text-[#8E8B82] mb-16">
                              Empty collection
                            </span>
                          ) : (
                            trio.map((item, i) => {
                              const offset = i - Math.floor(trio.length / 2);
                              return (
                                <div
                                  key={getCompositeKey(item)}
                                  className="absolute bottom-6 w-24 sm:w-28 rounded-[12px] overflow-hidden bg-[#12141C] transition-transform duration-500 ease-out group-hover:-translate-y-3"
                                  style={{
                                    transform: `translateX(${offset * 46}px) rotate(${offset * 7}deg)`,
                                    zIndex: i === 1 ? 20 : 10,
                                    boxShadow: "0 22px 48px rgba(0,0,0,0.92)",
                                  }}
                                >
                                  <PosterArt item={item} />
                                </div>
                              );
                            })
                          )}
                          <div
                            className="relative z-30 w-full max-w-[260px] h-12 rounded-[14px] bg-[#12141C] flex items-center justify-between px-4"
                            style={{
                              boxShadow:
                                "0 -12px 30px rgba(0,0,0,0.85), 0 18px 36px rgba(0,0,0,0.9)",
                            }}
                          >
                            <span className="font-mono text-[9.5px] uppercase tracking-[0.2em] text-[#D8BE94] tabular-nums">
                              BOX {String(idx + 1).padStart(2, "0")}
                            </span>
                            <span className="font-mono text-[9.5px] text-[#8E8B82] tabular-nums">
                              {matched.length} {matched.length === 1 ? "TITLE" : "TITLES"}
                            </span>
                          </div>
                        </div>

                        <div>
                          <h3 className="font-heading text-xl font-bold text-[#F4F0E8]">
                            {col.title}
                          </h3>
                          {col.description && (
                            <p className="mt-1.5 font-sans text-xs sm:text-sm text-[#8E8B82] leading-relaxed">
                              {col.description}
                            </p>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </section>
          ) : shelfItems.length === 0 ? (
            <div className="py-24 text-center space-y-4">
              <p className="font-heading text-xl font-semibold text-[#F4F0E8]">
                No titles on this shelf
              </p>
              <p className="font-sans text-sm text-[#A8A39A]">
                Explore Discover to queue movies and TV series into My Library.
              </p>
              <Link
                href="/discover"
                className="inline-flex items-center gap-1.5 rounded-full bg-[#F4F0E8] px-5 py-2.5 font-sans text-xs font-semibold text-[#040507] hover:bg-white"
              >
                <span>Explore Discover</span>
              </Link>
            </div>
          ) : (
            <div className="space-y-6">
              {viewMode === "closet" && (
                <CollectorClosetShelf
                  items={shelfItems}
                  activeIndex={safeIndex}
                  rouletteIndex={rouletteIndex}
                  progressMap={progressMap}
                  onSelectIndex={setActiveIndex}
                  onInspect={handleOpenDetail}
                />
              )}

              {viewMode === "lighttable" && (
                <DarkroomLightTable
                  items={shelfItems}
                  activeIndex={safeIndex}
                  onSelectIndex={setActiveIndex}
                  onInspect={handleOpenDetail}
                  onToggleFavorite={handleToggleFavorite}
                  onMarkWatched={(item) => void handleToggleWatched(item)}
                />
              )}

              {viewMode === "anamorphic" && (
                <AnamorphicCinemaGates
                  items={shelfItems}
                  activeIndex={safeIndex}
                  progressMap={progressMap}
                  onSelectIndex={setActiveIndex}
                  onInspect={handleOpenDetail}
                  onMarkWatched={(item) => void handleToggleWatched(item)}
                  onStepEpisode={(item, d) => void handleStepEpisode(item, d)}
                  onToggleFavorite={handleToggleFavorite}
                />
              )}

              {/* FLOATING PROJECTIONIST'S COMPANION BAR */}
              {viewMode !== "anamorphic" && focusedItem && (
                <section
                  className="mx-auto w-full max-w-4xl rounded-[24px] bg-[#0A0B0F]/84 backdrop-blur-xl px-6 py-5 space-y-4"
                  style={{ boxShadow: "0 28px 72px rgba(0,0,0,0.82)" }}
                >
                  <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                    <div className="min-w-0 flex-1">
                      <div className="font-mono text-[10.5px] uppercase tracking-[0.16em] text-[#D8BE94] tabular-nums">
                        {String(safeIndex + 1).padStart(2, "0")} /{" "}
                        {String(shelfItems.length).padStart(2, "0")} ·{" "}
                        {getItemYear(focusedItem)} ·{" "}
                        {getItemLanguage(focusedItem).toUpperCase()} ·{" "}
                        {focusedIsTV && focusedTvInfo
                          ? focusedTvInfo.nextCode
                          : `${focusedItem.runtime || 120} MIN`}
                        {focusedRatings?.imdb
                          ? ` · IMDB ${focusedRatings.imdb.formatted}`
                          : ""}
                      </div>
                      <div className="mt-1 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                        <h2
                          onClick={() => handleOpenDetail(focusedItem)}
                          className="font-heading text-2xl sm:text-3xl font-bold text-[#F4F0E8] tracking-tight cursor-pointer hover:text-[#D8BE94] transition-colors"
                        >
                          {focusedItem.title}
                        </h2>
                        <span className="font-sans text-sm text-[#D8BE94]">
                          {focusedIsTV
                            ? `Created by ${getItemCredit(focusedItem)}`
                            : `Directed by ${getItemCredit(focusedItem)}`}
                        </span>
                      </div>
                      {(focusedItem.review || focusedItem.overview) && (
                        <p className="mt-1 font-sans text-xs sm:text-sm text-[#A8A39A] line-clamp-1">
                          {focusedItem.review
                            ? `"${focusedItem.review}"`
                            : focusedItem.overview}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        aria-label="Previous title"
                        disabled={safeIndex === 0}
                        onClick={() => setActiveIndex((i) => Math.max(0, i - 1))}
                        className="flex h-8 w-8 items-center justify-center rounded-full bg-[#12141C] text-[#F4F0E8] disabled:opacity-25 hover:bg-[#1B1E29] cursor-pointer"
                      >
                        <ChevronLeft className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        aria-label="Next title"
                        disabled={safeIndex >= shelfItems.length - 1}
                        onClick={() =>
                          setActiveIndex((i) => Math.min(shelfItems.length - 1, i + 1))
                        }
                        className="flex h-8 w-8 items-center justify-center rounded-full bg-[#12141C] text-[#F4F0E8] disabled:opacity-25 hover:bg-[#1B1E29] cursor-pointer"
                      >
                        <ChevronRight className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {/* Inline TV Episode Progress */}
                  {focusedIsTV && !focusedWatched && focusedTvInfo && (
                    <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-[#12141C] px-4 py-2.5">
                      <div className="flex-1 min-w-[180px]">
                        <div className="flex items-center justify-between font-mono text-[10.5px] text-[#8E8B82] tabular-nums">
                          <span>NEXT: {focusedTvInfo.nextCode}</span>
                          <span className="text-[#D8BE94]">
                            {focusedTvInfo.watched}/{focusedTvInfo.total} EPS
                          </span>
                        </div>
                        <div className="mt-1.5 h-[3px] w-full rounded-full bg-[#040507] overflow-hidden">
                          <div
                            className="h-full bg-[#D8BE94] transition-all duration-300"
                            style={{ width: `${focusedTvInfo.pct}%` }}
                          />
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => void handleStepEpisode(focusedItem, -1)}
                          className="rounded-full bg-[#0A0B0F] px-3 py-1 font-mono text-[11px] text-[#8E8B82] hover:text-[#F4F0E8] cursor-pointer"
                        >
                          -1
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleStepEpisode(focusedItem, 1)}
                          className="rounded-full bg-[#1B1E29] px-3.5 py-1 font-mono text-[11px] font-medium text-[#D8BE94] hover:bg-[#D8BE94] hover:text-[#040507] transition-colors cursor-pointer"
                        >
                          +1 Ep
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Bottom Row: 1–10 Score Rail + Actions */}
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pt-1">
                    <div className="flex items-center gap-1 rounded-full bg-[#12141C] px-2.5 py-1.5 overflow-x-auto no-scrollbar">
                      <span className="px-2 font-mono text-[10px] uppercase tracking-wider text-[#8E8B82]">
                        SCORE
                      </span>
                      {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
                        <button
                          key={n}
                          type="button"
                          onClick={() => void handleRateOrWatch(focusedItem, n)}
                          className={`h-7 w-7 shrink-0 rounded-full font-mono text-xs transition-colors cursor-pointer tabular-nums ${
                            Math.round(Number(focusedItem.rating || 0)) === n
                              ? "bg-[#D8BE94] text-[#040507] font-semibold"
                              : "text-[#8E8B82] hover:bg-[#1B1E29] hover:text-[#F4F0E8]"
                          }`}
                        >
                          {n}
                        </button>
                      ))}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void handleToggleWatched(focusedItem)}
                        className="inline-flex items-center gap-1.5 rounded-full bg-[#F4F0E8] px-4 py-2 font-sans text-xs font-semibold text-[#040507] hover:bg-white transition-colors cursor-pointer"
                      >
                        <Check className="h-3.5 w-3.5" />
                        <span>{focusedWatched ? "Watched" : "Mark Watched"}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => void handleToggleFavorite(focusedItem)}
                        className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 font-sans text-xs font-medium transition-colors cursor-pointer ${
                          focusedItem.is_favorite
                            ? "bg-[#1B1E29] text-[#D8BE94]"
                            : "bg-[#12141C] text-[#F4F0E8] hover:bg-[#1B1E29]"
                        }`}
                      >
                        <Heart
                          className={`h-3.5 w-3.5 ${focusedItem.is_favorite ? "fill-current" : ""}`}
                        />
                        <span>{focusedItem.is_favorite ? "Favorited" : "Favorite"}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleOpenDetail(focusedItem)}
                        className="inline-flex items-center gap-1.5 rounded-full bg-[#12141C] px-3.5 py-2 font-sans text-xs font-medium text-[#F4F0E8] hover:bg-[#1B1E29] transition-colors cursor-pointer"
                      >
                        <SlidersHorizontal className="h-3.5 w-3.5" />
                        <span>Details</span>
                      </button>

                      <button
                        type="button"
                        aria-label={`Remove ${focusedItem.title}`}
                        onClick={() => void handleRemoveItem(focusedItem)}
                        className="flex h-8 w-8 items-center justify-center rounded-full bg-[#12141C] text-[#8E8B82] hover:bg-[#1B1E29] hover:text-[#F4F0E8] transition-colors cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </section>
              )}
            </div>
          )}
        </div>
      </div>

      {/* TONIGHT'S SCREENING OVERLAY */}
      {tonightPick && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md"
          onClick={() => setTonightPick(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-xl rounded-[28px] overflow-hidden bg-[#0A0B0F]"
            style={{ boxShadow: "0 40px 100px rgba(0,0,0,0.96)" }}
          >
            <div className="relative h-56 w-full overflow-hidden">
              <PosterArt
                item={tonightPick}
                aspect="backdrop"
                className="h-full w-full !aspect-auto"
              />
              <div
                className="absolute inset-0"
                style={{
                  background: "linear-gradient(180deg, rgba(4,5,7,0.2) 0%, #0A0B0F 100%)",
                }}
              />
              <button
                type="button"
                aria-label="Close"
                onClick={() => setTonightPick(null)}
                className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full bg-[#040507]/80 text-[#F4F0E8] hover:bg-[#12141C] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="px-6 sm:px-8 pb-8 -mt-16 relative z-10 flex flex-col sm:flex-row gap-6 items-start">
              <div
                className="w-28 sm:w-32 shrink-0 rounded-[14px] overflow-hidden bg-[#12141C]"
                style={{ boxShadow: "0 24px 54px rgba(0,0,0,0.92)" }}
              >
                <PosterArt item={tonightPick} />
              </div>

              <div className="flex-1 space-y-3">
                <div className="inline-flex items-center gap-1.5 rounded-full bg-[#1B1E29] px-3 py-1 font-mono text-[10px] uppercase tracking-[0.18em] text-[#D8BE94]">
                  <Sparkles className="h-3 w-3" />
                  <span>TONIGHT&rsquo;S PICK</span>
                </div>

                <div>
                  <h2 className="font-heading text-2xl sm:text-3xl font-bold text-[#F4F0E8]">
                    {tonightPick.title}
                  </h2>
                  <div className="mt-1 font-mono text-xs text-[#D8BE94] tabular-nums">
                    {getFinishTimeLabel(tonightPick.runtime)}
                  </div>
                </div>

                {tonightPick.overview && (
                  <p className="font-sans text-xs sm:text-sm text-[#8E8B82] leading-relaxed line-clamp-3">
                    {tonightPick.overview}
                  </p>
                )}

                <div className="pt-2 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      void handleRateOrWatch(tonightPick, tonightPick.rating);
                      setTonightPick(null);
                    }}
                    className="rounded-full bg-[#F4F0E8] px-4 py-2 font-sans text-xs font-semibold text-[#040507] hover:bg-white cursor-pointer"
                  >
                    Mark as Watched
                  </button>
                  <button
                    type="button"
                    onClick={triggerPickTonight}
                    className="rounded-full bg-[#1B1E29] px-4 py-2 font-sans text-xs font-medium text-[#D8BE94] hover:bg-[#D8BE94] hover:text-[#040507] transition-colors cursor-pointer"
                  >
                    Spin Again
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const pick = tonightPick;
                      setTonightPick(null);
                      handleOpenDetail(pick);
                    }}
                    className="rounded-full bg-[#12141C] px-4 py-2 font-sans text-xs font-medium text-[#F4F0E8] cursor-pointer"
                  >
                    Open Details
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* + NEW COLLECTION */}
      {newColOpen && (
        <NewCollectionModal
          catalog={catalog}
          onClose={() => setNewColOpen(false)}
          onCreate={handleCreateCollection}
        />
      )}

      {/* POLISHED 3-TAB IMPORT / EXPORT & MANAGE IMPORTS MODAL */}
      {vaultModalOpen && (
        <VaultStudioModal
          movies={library.movies}
          collections={library.collections}
          activities={library.activities}
          onBatchImport={library.batchImportMovies}
          onCreateCollection={library.createCollection}
          onClose={() => setVaultModalOpen(false)}
        />
      )}

      {/* FLOATING TOAST */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-[70] rounded-full bg-[#F4F0E8] px-5 py-2.5 font-sans text-xs font-semibold text-[#040507]"
          style={{ boxShadow: "0 18px 44px rgba(0,0,0,0.85)" }}
        >
          {toast}
        </div>
      )}
    </AppShell>
  );
}

export default function LibraryPage() {
  return (
    <React.Suspense fallback={<div className="min-h-screen bg-[#040507]" />}>
      <LibraryContent />
    </React.Suspense>
  );
}
