"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Aperture,
  ArrowLeft,
  Clapperboard,
  Film,
  LayoutGrid,
  Tv,
  Upload,
} from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { useLibrary } from "@/lib/library-store";
import { useExternalRatingsMap } from "@/lib/use-external-ratings";
import {
  getCompositeKey,
  getMediaDetailPath,
  getMediaType,
  isTvSeries,
} from "@/lib/media-identity";
import { isUnwatchedStatus, isWatchedStatus } from "@/lib/status-utils";
import {
  getCollectionMovies,
  getTvTotals,
  loadTvProgressMap,
  saveTvProgressMap,
} from "@/components/library/living-archive-shared";
import {
  NewCollectionModal,
  VaultStudioModal,
} from "@/components/library/living-archive-overlays";
import {
  DarkCinematicBackdrop,
  FavoritesGalleryWall,
  FloatingCollectionsView,
  FloatingDiaryView,
  LogScreeningModal,
  OverviewObservatoryView,
  PickTonightBookOverlay,
  WatchedStrataView,
  WatchlistWaveStage,
  buildDiaryRows,
  type ObservatoryTelemetry,
} from "@/components/library/observatory-views";
import { cn } from "@/lib/utils";
import type { Movie } from "@/types";

type MediaScope = "everything" | "movie" | "tv";
type ShelfId =
  | "overview"
  | "watchlist"
  | "watched"
  | "favorites"
  | "diary"
  | "collections";

function formatHM(totalMins: number): string {
  const m = Math.max(0, Math.round(totalMins || 0));
  const h = Math.floor(m / 60);
  const rem = m % 60;
  if (h === 0) return `${rem}m`;
  if (rem === 0) return `${h}h`;
  return `${h}h ${rem}m`;
}

function resolveInitialTab(raw: string | null): {
  shelf: ShelfId;
  scope: MediaScope;
  openVault: boolean;
} {
  const clean = (raw || "").toLowerCase();
  if (clean === "watchlist") return { shelf: "watchlist", scope: "everything", openVault: false };
  if (clean === "watched") return { shelf: "watched", scope: "everything", openVault: false };
  if (clean === "favorites") return { shelf: "favorites", scope: "everything", openVault: false };
  if (clean === "diary" || clean === "history") return { shelf: "diary", scope: "everything", openVault: false };
  if (clean === "collections") return { shelf: "collections", scope: "everything", openVault: false };
  if (clean === "tv" || clean === "series") return { shelf: "watchlist", scope: "tv", openVault: false };
  if (clean === "import" || clean === "export") return { shelf: "overview", scope: "everything", openVault: true };
  return { shelf: "overview", scope: "everything", openVault: false };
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
  const [focusedIdx, setFocusedIdx] = React.useState(0);
  const [pace, setPace] = React.useState(2);

  const [oracleOpen, setOracleOpen] = React.useState(false);
  const [logModalOpen, setLogModalOpen] = React.useState(false);
  const [newColOpen, setNewColOpen] = React.useState(false);
  const [vaultModalOpen, setVaultModalOpen] = React.useState(init.openVault);

  const [toast, setToast] = React.useState<string | null>(null);
  const toastTimerRef = React.useRef<number | null>(null);
  const [progressMap, setProgressMap] = React.useState<Record<string, number>>({});

  // Sliding underline refs for scope switcher
  const scopeContainerRef = React.useRef<HTMLDivElement | null>(null);
  const scopeBtnRefs = React.useRef<Record<string, HTMLButtonElement | null>>({});
  const [scopeIndicator, setScopeIndicator] = React.useState({ left: 0, width: 0 });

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

  // Hydrate verified IMDb ratings across real library items
  const { enrichMovie } = useExternalRatingsMap(library.movies);
  const catalog = React.useMemo(
    () => (library.movies || []).map(enrichMovie),
    [library.movies, enrichMovie]
  );

  const matchesScope = React.useCallback(
    (item: Movie | undefined) =>
      Boolean(item) && (mediaScope === "everything" || getMediaType(item!) === mediaScope),
    [mediaScope]
  );

  const scopeCounts = React.useMemo(
    () => ({
      everything: catalog.length,
      movie: catalog.filter((c) => getMediaType(c) === "movie").length,
      tv: catalog.filter((c) => getMediaType(c) === "tv").length,
    }),
    [catalog]
  );

  const scopedCatalog = React.useMemo(
    () => catalog.filter(matchesScope),
    [catalog, matchesScope]
  );

  const activeCollection = React.useMemo(
    () => (library.collections || []).find((c) => c.id === selectedCollectionId) || null,
    [library.collections, selectedCollectionId]
  );

  const watchlistItems = React.useMemo(
    () => scopedCatalog.filter((c) => isUnwatchedStatus(c.status)),
    [scopedCatalog]
  );

  const watchedItems = React.useMemo(
    () => scopedCatalog.filter((c) => isWatchedStatus(c.status)),
    [scopedCatalog]
  );

  const shelfItems = React.useMemo(() => {
    if (activeShelf === "collections" && activeCollection) {
      return getCollectionMovies(activeCollection, catalog).filter(matchesScope);
    }
    if (activeShelf === "watchlist") return watchlistItems;
    if (activeShelf === "watched") return watchedItems;
    if (activeShelf === "favorites") return scopedCatalog.filter((c) => Boolean(c.is_favorite));
    return scopedCatalog;
  }, [activeShelf, activeCollection, catalog, matchesScope, watchlistItems, watchedItems, scopedCatalog]);

  const diaryRows = React.useMemo(
    () => buildDiaryRows(library.activities || [], catalog, matchesScope),
    [library.activities, catalog, matchesScope]
  );

  React.useEffect(() => {
    setFocusedIdx(0);
  }, [mediaScope, activeShelf, selectedCollectionId]);

  React.useEffect(() => {
    const updateScopeBar = () => {
      const btn = scopeBtnRefs.current[mediaScope];
      const box = scopeContainerRef.current;
      if (!btn || !box) return;
      const br = btn.getBoundingClientRect();
      const cr = box.getBoundingClientRect();
      setScopeIndicator({ left: br.left - cr.left, width: br.width });
    };
    updateScopeBar();
    window.addEventListener("resize", updateScopeBar);
    return () => window.removeEventListener("resize", updateScopeBar);
  }, [mediaScope, scopeCounts]);

  const telemetry = React.useMemo<ObservatoryTelemetry>(() => {
    let movieMins = 0;
    let tvMins = 0;
    let queueMins = 0;
    let episodesLogged = 0;
    let scoreSum = 0;
    let scoreCount = 0;

    scopedCatalog.forEach((it) => {
      if (it.rating && it.rating > 0) {
        scoreSum += it.rating;
        scoreCount += 1;
      }
      if (!isTvSeries(it)) {
        const rt = it.runtime && it.runtime > 0 ? it.runtime : 120;
        if (isWatchedStatus(it.status)) movieMins += rt;
        else queueMins += rt;
      } else {
        const { watched, total } = getTvTotals(it, progressMap);
        const epLen = it.episode_run_time?.[0] || 48;
        episodesLogged += watched;
        tvMins += watched * epLen;
        queueMins += Math.max(0, total - watched) * epLen;
      }
    });

    const totalWatchedMins = movieMins + tvMins;
    const filmRatio = totalWatchedMins > 0 ? Math.round((movieMins / totalWatchedMins) * 100) : 50;
    const watchlistCount = watchlistItems.length;
    const weeks = watchlistCount === 0 ? 0 : Math.max(1, Math.ceil(watchlistCount / pace));

    return {
      watchlistCount,
      watchedCount: watchedItems.length,
      favCount: scopedCatalog.filter((c) => Boolean(c.is_favorite)).length,
      episodesLogged,
      filmRatio,
      screenTimeLabel: formatHM(totalWatchedMins),
      queueTimeLabel: formatHM(queueMins),
      weeks,
      avgScore: scoreCount > 0 ? (scoreSum / scoreCount).toFixed(1) : "—",
    };
  }, [scopedCatalog, watchlistItems.length, watchedItems.length, progressMap, pace]);

  const safeIdx = shelfItems.length > 0 ? Math.min(focusedIdx, shelfItems.length - 1) : 0;

  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setLogModalOpen(false);
        setNewColOpen(false);
        setVaultModalOpen(false);
        setOracleOpen(false);
        return;
      }
      const tag = (document.activeElement as HTMLElement | null)?.tagName || "";
      if (
        activeShelf === "watchlist" &&
        !oracleOpen &&
        !vaultModalOpen &&
        !logModalOpen &&
        !newColOpen &&
        !["INPUT", "TEXTAREA", "SELECT"].includes(tag)
      ) {
        if (e.key === "ArrowRight") {
          setFocusedIdx((i) => Math.min(Math.max(0, shelfItems.length - 1), i + 1));
        } else if (e.key === "ArrowLeft") {
          setFocusedIdx((i) => Math.max(0, i - 1));
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeShelf, shelfItems.length, oracleOpen, vaultModalOpen, logModalOpen, newColOpen]);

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

  const handleLogDiaryEntry = React.useCallback(
    async ({
      movie,
      isoDate,
      rating,
      rewatch,
      note,
    }: {
      movie: Movie;
      isoDate: string;
      rating: number;
      rewatch: boolean;
      note: string;
    }) => {
      const cleanNote = note.trim() || movie.review || undefined;
      await library.markWatched(movie, rating, cleanNote);
      await library.updateRating(
        movie.tmdb_id || movie.id,
        rating,
        cleanNote,
        isoDate,
        getMediaType(movie)
      );
      if (rewatch) {
        await library.addActivity({
          type: "watched",
          tmdb_id: Number(movie.tmdb_id || movie.id),
          media_type: getMediaType(movie),
          title: movie.title,
          poster_path: movie.poster_path,
          rating,
          review: cleanNote,
          metadata: { rewatch: true, tag: "Rewatch", watched_date: isoDate },
        });
      }
      setLogModalOpen(false);
      showToast(`Logged "${movie.title}" to Diary`);
    },
    [library, showToast]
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
      library.createCollection(title, "#8CB8F0", description, selectedMovies);
      setNewColOpen(false);
      showToast(`Created "${title}"`);
    },
    [library, showToast]
  );

  const showingOverview = activeShelf === "overview";
  const showingDiary = activeShelf === "diary";
  const showingCollectionsGrid = activeShelf === "collections" && !activeCollection;

  return (
    <AppShell>
      <div className="relative min-h-[calc(100vh-4rem)] overflow-x-clip bg-[#030304] text-[#F8F7F4] antialiased -mx-4 sm:-mx-6 lg:-mx-8 px-5 sm:px-10 lg:px-14 pt-8 sm:pt-10 pb-28">
        <DarkCinematicBackdrop />

        <div className="relative z-10 mx-auto w-full max-w-[1320px]">
          {/* 1. FLOATING EDITORIAL MASTHEAD + PURE FLOATING PICK TONIGHT & IMPORT */}
          <header className="space-y-8 pb-6">
            <div className="flex flex-wrap items-end justify-between gap-6">
              <div className="space-y-5">
                <h1 className="font-heading text-4xl sm:text-6xl font-extrabold tracking-[-0.03em] text-white leading-none">
                  My Library
                </h1>

                {/* Everything / Movies / TV Series Switcher with Icons */}
                <div
                  ref={scopeContainerRef}
                  role="tablist"
                  aria-label="Filter Library Scope"
                  className="relative inline-flex items-center gap-6 sm:gap-8 pb-2.5"
                >
                  {(
                    [
                      { id: "everything", label: "Everything", count: scopeCounts.everything, IconComp: LayoutGrid },
                      { id: "movie", label: "Movies", count: scopeCounts.movie, IconComp: Film },
                      { id: "tv", label: "TV Series", count: scopeCounts.tv, IconComp: Tv },
                    ] as const
                  ).map((s) => {
                    const active = mediaScope === s.id;
                    const ScopeIcon = s.IconComp;
                    return (
                      <button
                        key={s.id}
                        ref={(el) => {
                          scopeBtnRefs.current[s.id] = el;
                        }}
                        role="tab"
                        aria-selected={active}
                        data-testid={`library-scope-${s.id}`}
                        type="button"
                        onClick={() => setMediaScope(s.id)}
                        className={cn(
                          "inline-flex items-center gap-2 text-sm sm:text-[15px] tracking-wide transition-colors cursor-pointer whitespace-nowrap",
                          active ? "text-white font-semibold" : "text-[#A8B0BF] hover:text-white"
                        )}
                      >
                        <ScopeIcon
                          className={cn("h-4 w-4", active ? "text-[#8CB8F0]" : "text-[#8C94A4]")}
                        />
                        <span>{s.label}</span>
                        <span
                          className={cn(
                            "font-sans text-xs tabular-nums",
                            active ? "text-[#8CB8F0]" : "text-[#7C8494]"
                          )}
                        >
                          {s.count}
                        </span>
                      </button>
                    );
                  })}
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute bottom-0 h-[2px] bg-[#8CB8F0] transition-all duration-300 ease-out"
                    style={{
                      left: `${scopeIndicator.left}px`,
                      width: `${scopeIndicator.width}px`,
                    }}
                  />
                </div>
              </div>

              {/* Pure Floating Pick Tonight & Import Actions (Zero Pill Boxes · Zero Borders) */}
              <div className="flex items-center gap-7 text-sm">
                <button
                  type="button"
                  data-testid="library-pick-tonight"
                  onClick={() => {
                    if (catalog.length === 0) {
                      showToast("Add titles to My Library first");
                      return;
                    }
                    setOracleOpen(true);
                  }}
                  className="group inline-flex items-center gap-2 text-white hover:text-[#8CB8F0] transition-colors cursor-pointer"
                >
                  <Aperture className="h-4 w-4 text-[#8CB8F0] transition-transform duration-500 ease-out group-hover:rotate-90" />
                  <span className="font-semibold tracking-wide">Pick Tonight</span>
                </button>

                <button
                  type="button"
                  data-testid="library-import-btn"
                  onClick={() => setVaultModalOpen(true)}
                  className="group inline-flex items-center gap-2 text-[#D4D8E2] hover:text-white transition-colors cursor-pointer"
                >
                  <Upload className="h-4 w-4 text-[#8CB8F0] transition-transform duration-300 ease-out group-hover:-translate-y-0.5" />
                  <span className="font-medium tracking-wide">Import</span>
                </button>
              </div>
            </div>

            {/* 2. SEAMLESS FLOATING SHELF BAR */}
            <div className="pt-2 pb-2 flex flex-wrap items-center justify-between gap-4">
              {activeShelf === "collections" && activeCollection ? (
                <button
                  type="button"
                  onClick={() => setSelectedCollectionId(null)}
                  className="inline-flex items-center gap-2 text-sm text-white hover:text-[#8CB8F0] transition-colors cursor-pointer"
                >
                  <ArrowLeft className="h-4 w-4 text-[#8CB8F0]" />
                  <span className="text-[#A8B0BF]">Collections</span>
                  <span className="text-[#6E7687]">/</span>
                  <span className="font-semibold">{activeCollection.title}</span>
                </button>
              ) : (
                <div className="flex items-center gap-6 sm:gap-8 overflow-x-auto no-scrollbar">
                  {(
                    [
                      { id: "overview", label: "Overview", count: null },
                      { id: "watchlist", label: "Watchlist", count: telemetry.watchlistCount },
                      { id: "watched", label: "Watched", count: telemetry.watchedCount },
                      { id: "favorites", label: "Favorites", count: telemetry.favCount },
                      { id: "diary", label: "Diary", count: diaryRows.length },
                      { id: "collections", label: "Collections", count: (library.collections || []).length },
                    ] as const
                  ).map((s) => {
                    const active = activeShelf === s.id;
                    return (
                      <button
                        key={s.id}
                        type="button"
                        data-testid={`library-shelf-${s.id}`}
                        onClick={() => {
                          setActiveShelf(s.id);
                          setSelectedCollectionId(null);
                        }}
                        className={cn(
                          "relative pb-2 inline-flex items-baseline gap-2 text-sm sm:text-[15px] transition-colors cursor-pointer shrink-0",
                          active ? "text-white font-semibold" : "text-[#A8B0BF] hover:text-white"
                        )}
                      >
                        <span>{s.label}</span>
                        {s.count !== null && (
                          <span
                            className={cn(
                              "font-sans text-xs tabular-nums",
                              active ? "text-[#8CB8F0]" : "text-[#7C8494]"
                            )}
                          >
                            {s.count}
                          </span>
                        )}
                        {active && <span className="absolute inset-x-0 bottom-0 h-[2px] bg-[#8CB8F0]" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </header>

          {/* 3. ACTIVE EXHIBITION STAGE */}
          {!library.isLoaded ? (
            <div className="py-24 grid place-items-center">
              <Clapperboard className="h-7 w-7 text-[#8CB8F0] animate-pulse" />
            </div>
          ) : showingOverview ? (
            <OverviewObservatoryView
              scopedCatalog={scopedCatalog}
              watchlistItems={watchlistItems}
              watchedItems={watchedItems}
              recentLogs={diaryRows}
              progressMap={progressMap}
              telemetry={telemetry}
              pace={pace}
              onCyclePace={() => setPace((p) => (p >= 3 ? 1 : p + 1))}
              onInspect={handleOpenDetail}
              onRateOrWatch={handleRateOrWatch}
              onStepEpisode={handleStepEpisode}
              onToggleFavorite={handleToggleFavorite}
              onJumpShelf={(shelf) => {
                setActiveShelf(shelf);
                setSelectedCollectionId(null);
              }}
            />
          ) : showingDiary ? (
            <FloatingDiaryView
              logs={diaryRows}
              onInspect={handleOpenDetail}
              onOpenLogModal={() => {
                if (catalog.length === 0) {
                  showToast("Add a title to My Library first");
                  return;
                }
                setLogModalOpen(true);
              }}
            />
          ) : showingCollectionsGrid ? (
            <FloatingCollectionsView
              collections={library.collections || []}
              catalog={catalog}
              matchesScope={matchesScope}
              onSelectCollection={(id) => setSelectedCollectionId(id)}
              onOpenNewCol={() => setNewColOpen(true)}
            />
          ) : shelfItems.length === 0 ? (
            <div className="py-28 text-center space-y-3">
              <p className="font-heading text-3xl font-bold text-[#F3F1EC]">This shelf is quiet.</p>
              <p className="text-xs text-[#69707E]">
                Switch scope, explore Discover, or import titles to populate this view.
              </p>
            </div>
          ) : activeShelf === "watched" ? (
            <WatchedStrataView
              items={shelfItems}
              onInspect={handleOpenDetail}
              onRateOrWatch={handleRateOrWatch}
              onToggleFavorite={handleToggleFavorite}
            />
          ) : activeShelf === "favorites" ? (
            <FavoritesGalleryWall
              items={shelfItems}
              onInspect={handleOpenDetail}
              onToggleFavorite={handleToggleFavorite}
            />
          ) : (
            <WatchlistWaveStage
              items={shelfItems}
              progressMap={progressMap}
              focusedIdx={safeIdx}
              onFocusedChange={setFocusedIdx}
              onInspect={handleOpenDetail}
              onRateOrWatch={handleRateOrWatch}
              onStepEpisode={handleStepEpisode}
              onToggleFavorite={handleToggleFavorite}
              onRemove={handleRemoveItem}
            />
          )}
        </div>
      </div>

      {/* 3D OPEN-BOOK PICK TONIGHT ORACLE */}
      {oracleOpen && (
        <PickTonightBookOverlay
          watchlistItems={
            watchlistItems.length > 0
              ? watchlistItems
              : catalog.filter((c) => isUnwatchedStatus(c.status)).length > 0
                ? catalog.filter((c) => isUnwatchedStatus(c.status))
                : catalog
          }
          progressMap={progressMap}
          onClose={() => setOracleOpen(false)}
          onOpenDossier={(item) => {
            setOracleOpen(false);
            handleOpenDetail(item);
          }}
          onMarkWatched={(item) => handleRateOrWatch(item, item.rating)}
        />
      )}

      {/* LOG SCREENING MODAL */}
      {logModalOpen && (
        <LogScreeningModal
          catalog={scopedCatalog.length > 0 ? scopedCatalog : catalog}
          onClose={() => setLogModalOpen(false)}
          onSave={handleLogDiaryEntry}
        />
      )}

      {/* + NEW COLLECTION */}
      {newColOpen && (
        <NewCollectionModal
          catalog={catalog}
          onClose={() => setNewColOpen(false)}
          onCreate={handleCreateCollection}
        />
      )}

      {/* REAL 3-TAB IMPORT / EXPORT & MANAGE IMPORTS MODAL (WITH REMOVE IMPORTED MOVIES) */}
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
          className="fixed bottom-20 md:bottom-7 left-1/2 -translate-x-1/2 z-[70] rounded-full bg-[#141720]/92 backdrop-blur-xl px-5 py-2.5 font-sans text-xs font-medium text-[#F3F1EC]"
        >
          {toast}
        </div>
      )}
    </AppShell>
  );
}

export default function LibraryPage() {
  return (
    <React.Suspense fallback={<div className="min-h-screen bg-[#030304]" />}>
      <LibraryContent />
    </React.Suspense>
  );
}
