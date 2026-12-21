"use client";

import * as React from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { Upload, Calendar, Gem } from "lucide-react";
import { useLibrary } from "@/lib/library-store";
import { AppShell } from "@/components/layout/app-shell";
import { ImportSection } from "@/components/activity/import-section";
import { TimelineSection } from "@/components/activity/timeline-section";
import { CollectionsSection } from "@/components/library/collections-section";
import { CreateCollectionDialog } from "@/components/library/create-collection-dialog";
import { AddToCollectionDialog } from "@/components/library/add-to-collection-dialog";
import { CollectionDetailSheet } from "@/components/library/collection-detail-sheet";
import type { Movie, Collection } from "@/types";

type ActivityTab = "overview" | "timeline" | "collections" | "import";

function ActivityHubContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const library = useLibrary();

  // Active Tab state synced with URL ?tab=overview|timeline|collections|import
  const tabParam = searchParams.get("tab");
  const activeTab: ActivityTab =
    tabParam === "import"
      ? "import"
      : tabParam === "collections"
      ? "collections"
      : tabParam === "timeline"
      ? "timeline"
      : "overview";

  const handleTabChange = (tab: ActivityTab) => {
    const params = new URLSearchParams(searchParams.toString());
    if (tab === "overview") {
      params.delete("tab");
    } else {
      params.set("tab", tab);
    }
    const qs = params.toString();
    router.replace(qs ? `/activity?${qs}` : "/activity", { scroll: false });
  };

  const handleOpenMovieDetail = (movie: Movie) => {
    router.push(`/movie/${movie.tmdb_id || movie.id}`);
  };

  // Collections dialog and sheet states
  const [isCreateOpen, setIsCreateOpen] = React.useState(false);
  const [editingCollection, setEditingCollection] = React.useState<Collection | null>(null);
  const [selectedCollection, setSelectedCollection] = React.useState<Collection | null>(null);
  const [addToColMovie, setAddToColMovie] = React.useState<Movie | null>(null);
  const [detailMovie, setDetailMovie] = React.useState<Movie | null>(null);

  // Keep selectedCollection in sync with library updates (including temp->UUID resolution)
  React.useEffect(() => {
    if (selectedCollection) {
      const resolvedId = library.resolveCollectionId(selectedCollection.id);
      const refreshed = library.collections.find(
        (c) => c.id === selectedCollection.id || c.id === resolvedId
      );
      if (refreshed) {
        if (refreshed !== selectedCollection) {
          setSelectedCollection(refreshed);
        }
      } else {
        setSelectedCollection(null);
      }
    }
  }, [library, selectedCollection]);

  const handleSaveCollection = (
    title: string,
    color: string,
    description: string,
    selectedMovies: Movie[]
  ) => {
    if (editingCollection) {
      library.updateCollection(editingCollection.id, {
        title,
        color,
        description,
        movie_ids: selectedMovies.map((m) => m.tmdb_id || m.id),
        movies: selectedMovies,
        movie_count: selectedMovies.length,
      });
      setEditingCollection(null);
    } else {
      library.createCollection(title, color, description, selectedMovies);
    }
  };

  const handleToggleInCollection = (collectionId: string, movie: Movie) => {
    const resolvedId = library.resolveCollectionId(collectionId);
    const col = library.collections.find(
      (c) => c.id === collectionId || c.id === resolvedId
    );
    if (!col) return;
    const movieId = movie.tmdb_id || movie.id;
    const currentIds =
      col.movie_ids || (col.movies || []).map((m) => m.tmdb_id || m.id);

    if (currentIds.includes(movieId)) {
      void library.removeMovieFromCollection(col.id, movieId);
    } else {
      void library.addMovieToCollection(col.id, movie);
    }
  };

  return (
    <div className="w-full space-y-6 pb-12 select-none">
      {/* Shared Page Header */}
      <div className="flex flex-col md:flex-row items-start md:items-end justify-between gap-4 pb-6">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2">
            <span className="text-xs font-mono font-bold uppercase tracking-widest text-[#F2F4F7] bg-[#F2F4F7]/10 px-3 py-1 rounded-full">
              Cinema Chronicle
            </span>
          </div>
          <h1 className="font-heading text-3xl sm:text-4xl font-black tracking-tight text-foreground uppercase">
            Activity Hub
          </h1>
          <p className="text-sm sm:text-base text-muted-foreground">
            Everything you add, import and experience — in one place.
          </p>
        </div>

        {/* Unified Segmented Internal Navigation */}
        <div className="flex items-center flex-wrap gap-1 p-1 rounded-2xl bg-card dark:bg-[#141520] shadow-inner">
          {/* Tab 0: Activity Overview */}
          <button
            type="button"
            aria-current={activeTab === "overview" ? "page" : undefined}
            onClick={() => handleTabChange("overview")}
            className={`flex items-center gap-2 px-3.5 sm:px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all duration-200 cursor-pointer ${
              activeTab === "overview"
                ? "bg-[#F2F4F7] text-black shadow-lg shadow-[#F2F4F7]/25"
                : "text-muted-foreground hover:text-foreground hover:bg-white/5"
            }`}
          >
            <span>Activity</span>
          </button>

          {/* Tab 1: Timeline */}
          <button
            type="button"
            aria-current={activeTab === "timeline" ? "page" : undefined}
            onClick={() => handleTabChange("timeline")}
            className={`flex items-center gap-2 px-3.5 sm:px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all duration-200 cursor-pointer ${
              activeTab === "timeline"
                ? "bg-[#F2F4F7] text-black shadow-lg shadow-[#F2F4F7]/25"
                : "text-muted-foreground hover:text-foreground hover:bg-white/5"
            }`}
          >
            <Calendar className="w-4 h-4" />
            <span>Timeline</span>
          </button>

          {/* Tab 2: Import */}
          <button
            type="button"
            aria-current={activeTab === "import" ? "page" : undefined}
            onClick={() => handleTabChange("import")}
            className={`flex items-center gap-2 px-3.5 sm:px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all duration-200 cursor-pointer ${
              activeTab === "import"
                ? "bg-[#F2F4F7] text-black shadow-lg shadow-[#F2F4F7]/25"
                : "text-muted-foreground hover:text-foreground hover:bg-white/5"
            }`}
          >
            <Upload className="w-4 h-4" />
            <span>Import</span>
          </button>

          {/* Tab 3: Collections (Identified with Gem icon) */}
          <button
            type="button"
            aria-current={activeTab === "collections" ? "page" : undefined}
            onClick={() => handleTabChange("collections")}
            className={`flex items-center gap-2 px-3.5 sm:px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all duration-200 cursor-pointer ${
              activeTab === "collections"
                ? "bg-[#F2F4F7] text-black shadow-lg shadow-[#F2F4F7]/25"
                : "text-muted-foreground hover:text-foreground hover:bg-white/5"
            }`}
          >
            <Gem className="w-4 h-4" />
            <span>Collections</span>
            <span
              className={`px-2 py-0.5 rounded-full text-xs font-mono font-black ${
                activeTab === "collections"
                  ? "bg-black/20 text-black"
                  : "bg-muted dark:bg-white/10 text-foreground"
              }`}
            >
              {library.collections.length}
            </span>
          </button>
        </div>
      </div>

      {/* Main Tab 1: Import Section */}
      <div className={activeTab === "import" ? "block" : "hidden"}>
        <ImportSection
          existingMovies={library.movies}
          onBatchImport={library.batchImportMovies}
          onCreateCollection={library.createCollection}
        />
      </div>

      {/* Main Tab 2: Collections Section */}
      <div className={activeTab === "collections" ? "block" : "hidden"}>
        <CollectionsSection
          collections={library.collections}
          allMovies={library.movies}
          onOpenCreate={() => {
            setEditingCollection(null);
            setIsCreateOpen(true);
          }}
          onOpenEdit={(col) => {
            setEditingCollection(col);
            setIsCreateOpen(true);
          }}
          onDeleteCollection={library.deleteCollection}
          onSelectCollection={(col) => setSelectedCollection(col)}
        />
      </div>

      {/* Main Tab 3: Activity Overview (with MemoryInsights) & Focused Timeline */}
      <div className={activeTab === "overview" || activeTab === "timeline" ? "block" : "hidden"}>
        <TimelineSection
          movies={library.movies}
          activities={library.activities}
          collections={library.collections}
          showInsights={activeTab === "overview"}
          onOpenDetail={handleOpenMovieDetail}
          onNavigateToImport={() => handleTabChange("import")}
        />
      </div>

      {/* Create / Edit Collection Dialog */}
      <CreateCollectionDialog
        isOpen={isCreateOpen}
        onClose={() => {
          setIsCreateOpen(false);
          setEditingCollection(null);
        }}
        onSave={handleSaveCollection}
        availableMovies={library.movies}
        editCollection={editingCollection}
      />

      {/* Add to Collection Dialog */}
      <AddToCollectionDialog
        isOpen={Boolean(addToColMovie)}
        onClose={() => setAddToColMovie(null)}
        movie={addToColMovie}
        collections={library.collections}
        onToggleInCollection={handleToggleInCollection}
        onCreateCollection={(title, color, desc, initial) =>
          library.createCollection(title, color, desc, initial)
        }
      />

      {/* Collection Detail Slide-Over Sheet */}
      <CollectionDetailSheet
        collection={selectedCollection}
        onClose={() => setSelectedCollection(null)}
        onEdit={(col) => {
          setSelectedCollection(null);
          setEditingCollection(col);
          setIsCreateOpen(true);
        }}
        onDelete={(colId) => {
          library.deleteCollection(colId);
          setSelectedCollection(null);
        }}
        onRemoveMovie={library.removeMovieFromCollection}
        onAddMovie={library.addMovieToCollection}
        onSelectMovieForDetail={handleOpenMovieDetail}
        allLibraryMovies={library.movies}
      />
    </div>
  );
}

export default function ActivityHubPage() {
  return (
    <AppShell>
      <React.Suspense
        fallback={
          <div className="w-full py-16 text-center text-xs text-[#9496A1]">
            Loading Activity Hub...
          </div>
        }
      >
        <ActivityHubContent />
      </React.Suspense>
    </AppShell>
  );
}
