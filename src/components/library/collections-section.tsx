"use client";

import * as React from "react";
import Image from "next/image";
import {
  FolderHeart,
  Plus,
  Search,
  SlidersHorizontal,
  Calendar,
  Film,
  Edit2,
  Trash2,
  ChevronRight,
  Layers,
} from "lucide-react";
import { getTmdbImageUrl } from "@/lib/image-util";
import { BrandedSelect } from "@/components/ui/branded-select";
import type { Movie, Collection } from "@/types";

interface CollectionsSectionProps {
  collections: Collection[];
  allMovies: Movie[];
  externalSearch?: string;
  onOpenCreate: () => void;
  onOpenEdit: (collection: Collection) => void;
  onDeleteCollection: (collectionId: string) => void;
  onSelectCollection: (collection: Collection) => void;
}

export function CollectionsSection({
  collections,
  allMovies,
  externalSearch,
  onOpenCreate,
  onOpenEdit,
  onDeleteCollection,
  onSelectCollection,
}: CollectionsSectionProps) {
  const [internalSearchQuery, setInternalSearchQuery] = React.useState("");
  const searchQuery = externalSearch !== undefined ? externalSearch : internalSearchQuery;
  const isSearchControlled = externalSearch !== undefined;
  const [sortBy, setSortBy] = React.useState<"updated" | "count" | "alpha">("updated");
  const [confirmDeleteCollection, setConfirmDeleteCollection] = React.useState<Collection | null>(null);
  const confirmDialogRef = React.useRef<HTMLDialogElement>(null);

  React.useEffect(() => {
    const dialog = confirmDialogRef.current;
    if (!dialog) return;
    if (confirmDeleteCollection) {
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [confirmDeleteCollection]);

  // Movie map for rapid lookup of poster paths
  const movieMap = React.useMemo(() => {
    const map = new Map<number, Movie>();
    allMovies.forEach((m) => map.set(m.tmdb_id || m.id, m));
    return map;
  }, [allMovies]);

  // Filter & Sort
  const processedCollections = React.useMemo(() => {
    let result = collections.filter((c) => {
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        c.title.toLowerCase().includes(q) ||
        (c.description && c.description.toLowerCase().includes(q))
      );
    });

    result.sort((a, b) => {
      if (sortBy === "count") {
        const countA = (a.movie_ids || a.movies || []).length;
        const countB = (b.movie_ids || b.movies || []).length;
        return countB - countA;
      }
      if (sortBy === "alpha") {
        return a.title.localeCompare(b.title);
      }
      // default: updated / created
      const dateA = new Date(a.updated_at || a.created_at).getTime();
      const dateB = new Date(b.updated_at || b.created_at).getTime();
      return dateB - dateA;
    });

    return result;
  }, [collections, searchQuery, sortBy]);

  return (
    <div className="space-y-6">
      {/* Command & Filter Bar (Airy Floating Controls) */}
      <div className="py-1 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        {/* Left: Collection count & optional standalone search */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 flex-1">
          <div className="flex items-center gap-2 text-xs sm:text-sm font-medium text-muted-foreground tabular-nums shrink-0">
            <FolderHeart className="w-4 h-4 text-primary" />
            <span>
              <strong className="text-foreground font-semibold">{collections.length}</strong>{" "}
              {collections.length === 1 ? "Collection" : "Collections"}
            </span>
          </div>

          {!isSearchControlled && (
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-primary" />
              <input
                type="text"
                placeholder="Search collections..."
                value={internalSearchQuery}
                onChange={(e) => setInternalSearchQuery(e.target.value)}
                className="w-full h-10 pl-9 pr-3 rounded-full bg-elevated border-0 focus:ring-2 focus:ring-primary/35 text-xs sm:text-sm text-foreground placeholder:text-muted-foreground outline-none transition-all"
              />
            </div>
          )}
        </div>

        {/* Right: Sort & Single Create Collection Action */}
        <div className="flex items-center gap-2.5 justify-end">
          <BrandedSelect
            label="Sort Collections"
            value={sortBy}
            onChange={(v) => setSortBy(v as any)}
            options={[
              { value: "updated", label: "Recently Updated" },
              { value: "count", label: "Most Films" },
              { value: "alpha", label: "Title (A-Z)" },
            ]}
          />

          <button
            type="button"
            onClick={onOpenCreate}
            className="h-9 px-4 rounded-full bg-primary text-primary-foreground font-semibold text-xs sm:text-sm inline-flex items-center gap-1.5 hover:brightness-110 transition select-none cursor-pointer shadow-sm"
          >
            <Plus className="w-4 h-4 stroke-[2.25]" />
            <span>Create Collection</span>
          </button>
        </div>
      </div>

      {/* Collections Grid or Clean Borderless Empty State */}
      {processedCollections.length === 0 ? (
        <div className="py-12 text-center p-6 space-y-3">
          <span className="w-12 h-12 rounded-full bg-primary/15 grid place-items-center text-primary mx-auto">
            <Layers className="w-6 h-6" />
          </span>
          <div className="space-y-1.5 max-w-md mx-auto">
            <h3 className="font-heading text-lg font-semibold text-foreground">
              {searchQuery ? "No matching collections" : "Your Curated Lists Are Empty"}
            </h3>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              {searchQuery
                ? `No collections found matching "${searchQuery}". Try a different keyword.`
                : "Create thematic lists, director retrospectives, festival rankings, or personal series shelves using the button above."}
            </p>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
          {processedCollections.map((collection) => {
            const movieIds =
              collection.movie_ids ||
              (collection.movies || []).map((m) => m.tmdb_id || m.id);

            // Collect posters for collage
            const collagePosters = movieIds
              .map((id) => {
                const found =
                  movieMap.get(id) ||
                  (collection.movies || []).find((m) => (m.tmdb_id || m.id) === id);
                return found?.poster_path || null;
              })
              .filter((p): p is string => Boolean(p))
              .slice(0, 4);

            const accentColor = collection.color || "#F2F4F7";

            return (
              <div
                key={collection.id}
                className="group relative rounded-[26px] bg-card cinema-surface-soft border-0 hover:-translate-y-1 transition-all duration-200 overflow-hidden flex flex-col"
              >
                {/* Accent Color Header Stripe */}
                <div
                  className="h-1.5 w-full transition-colors"
                  style={{ backgroundColor: accentColor }}
                />

                {/* Intelligent Poster Collage Header */}
                <div
                  className="relative aspect-[16/10] w-full bg-[#141520] cursor-pointer overflow-hidden"
                  onClick={() => onSelectCollection(collection)}
                >
                  {collagePosters.length >= 4 ? (
                    /* 2x2 Poster Collage */
                    <div className="grid grid-cols-2 grid-rows-2 w-full h-full gap-0.5 bg-black">
                      {collagePosters.map((poster, idx) => (
                        <div key={idx} className="relative w-full h-full overflow-hidden">
                          <Image
                            src={getTmdbImageUrl(poster, "w185") || ""}
                            alt={collection.title}
                            fill
                            sizes="120px"
                            className="object-cover group-hover:scale-105 transition-transform duration-300"
                          />
                        </div>
                      ))}
                    </div>
                  ) : collagePosters.length > 0 ? (
                    /* 1 to 3 Posters with Fan Layout */
                    <div className="relative w-full h-full flex items-center justify-center overflow-hidden bg-gradient-to-br from-[#181922] to-[#0D0E14]">
                      {collagePosters.map((poster, idx) => (
                        <div
                          key={idx}
                          className="relative w-24 h-36 rounded-md shadow-2xl overflow-hidden"
                          style={{
                            transform: `translateX(${(idx - (collagePosters.length - 1) / 2) * 28}px) rotate(${
                              (idx - (collagePosters.length - 1) / 2) * 8
                            }deg)`,
                            zIndex: idx + 1,
                          }}
                        >
                          <Image
                            src={getTmdbImageUrl(poster, "w185") || ""}
                            alt={collection.title}
                            fill
                            sizes="96px"
                            className="object-cover"
                          />
                        </div>
                      ))}
                    </div>
                  ) : (
                    /* Empty Collection Placeholder with glowing icon */
                    <div className="w-full h-full flex flex-col items-center justify-center gap-2 bg-gradient-to-br from-[#141520] to-[#0E1013]">
                      <span
                        className="w-12 h-12 rounded-2xl grid place-items-center text-white shadow-lg"
                        style={{ backgroundColor: `${accentColor}25` }}
                      >
                        <Film className="w-6 h-6" style={{ color: accentColor }} />
                      </span>
                      <span className="text-[11px] text-[#9496A1]">Empty Shelf</span>
                    </div>
                  )}

                  {/* Dark gradient overlay at bottom */}
                  <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#15181D] via-[#15181D]/80 to-transparent pointer-events-none" />

                  {/* Top Film Count Badge */}
                  <div className="absolute top-2.5 left-2.5 px-2.5 py-1 rounded-full bg-black/80 backdrop-blur-md text-[10px] tabular-nums text-white font-bold flex items-center gap-1.5 shadow-md">
                    <span
                      className="w-2 h-2 rounded-full"
                      style={{ backgroundColor: accentColor }}
                    />
                    <span>{movieIds.length} {movieIds.length === 1 ? "film" : "films"}</span>
                  </div>

                  {/* Quick Action Overlay: Edit & Delete */}
                  <div className="absolute top-2 right-2 flex items-center gap-1 opacity-100 md:opacity-0 md:group-hover:opacity-100 transition duration-200">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenEdit(collection);
                      }}
                      aria-label={`Edit collection ${collection.title}`}
                      title="Edit Collection"
                      className="min-w-[44px] min-h-[44px] md:min-w-0 md:min-h-0 md:w-7 md:h-7 rounded-lg grid place-items-center cursor-pointer"
                    >
                      <span className="w-7 h-7 rounded-lg bg-black/80 hover:bg-white/20 text-[#9496A1] hover:text-white grid place-items-center transition shadow-lg">
                        <Edit2 className="w-3.5 h-3.5" />
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setConfirmDeleteCollection(collection);
                      }}
                      aria-label={`Delete collection ${collection.title}`}
                      title="Delete Collection"
                      className="min-w-[44px] min-h-[44px] md:min-w-0 md:min-h-0 md:w-7 md:h-7 rounded-lg grid place-items-center cursor-pointer"
                    >
                      <span className="w-7 h-7 rounded-lg bg-black/80 hover:bg-red-600 text-[#9496A1] hover:text-white grid place-items-center transition shadow-lg">
                        <Trash2 className="w-3.5 h-3.5" />
                      </span>
                    </button>
                  </div>
                </div>

                {/* Card Body */}
                <div
                  className="p-4 flex-1 flex flex-col justify-between space-y-3 cursor-pointer bg-card"
                  onClick={() => onSelectCollection(collection)}
                >
                  <div className="space-y-1.5">
                    <h3 className="font-heading text-base font-semibold text-foreground group-hover:text-primary transition-colors truncate">
                      {collection.title}
                    </h3>
                    <p className="text-xs sm:text-sm text-muted-foreground line-clamp-2 leading-relaxed">
                      {collection.description || "A curated selection of memorable cinema."}
                    </p>
                  </div>

                  {/* Card Footer */}
                  <div className="flex items-center justify-between pt-2 text-xs text-muted-foreground">
                    <span>
                      {(() => {
                        const raw = (collection as any).created_date || collection.created_at || collection.updated_at;
                        const d = raw ? new Date(raw) : null;
                        return d && !isNaN(d.getTime())
                          ? d.toLocaleDateString(undefined, {
                              month: "short",
                              day: "numeric",
                              year: "numeric",
                            })
                          : "Curated Shelf";
                      })()}
                    </span>
                    <span className="flex items-center gap-1 text-primary font-medium group-hover:translate-x-0.5 transition-transform">
                      <span>Open</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Native Accessible Confirmation Dialog (MWG pattern: autoFocus on Cancel) */}
      <dialog
        ref={confirmDialogRef}
        aria-labelledby="delete-collection-title"
        onCancel={(e) => {
          e.preventDefault();
          setConfirmDeleteCollection(null);
        }}
        onClick={(e) => {
          if (e.target === confirmDialogRef.current) {
            setConfirmDeleteCollection(null);
          }
        }}
        className="m-auto w-[min(92vw,400px)] rounded-[24px] bg-card border-0 p-6 text-foreground shadow-2xl backdrop:bg-black/75 backdrop:backdrop-blur-sm"
      >
        {confirmDeleteCollection && (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <h3
                id="delete-collection-title"
                className="font-heading text-lg font-semibold text-foreground"
              >
                Delete &ldquo;{confirmDeleteCollection.title}&rdquo;?
              </h3>
              <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                This removes the custom collection shelf. Your saved films remain safely in your library.
              </p>
            </div>
            <div className="flex items-center justify-end gap-2.5 pt-1">
              <button
                type="button"
                autoFocus
                onClick={() => setConfirmDeleteCollection(null)}
                className="min-h-[44px] sm:min-h-0 sm:h-9 px-4 rounded-full bg-elevated hover:bg-accent text-foreground text-xs sm:text-sm font-medium transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const id = confirmDeleteCollection.id;
                  setConfirmDeleteCollection(null);
                  onDeleteCollection(id);
                }}
                className="min-h-[44px] sm:min-h-0 sm:h-9 px-4 rounded-full bg-rose-600 hover:bg-rose-500 text-white text-xs sm:text-sm font-semibold transition cursor-pointer"
              >
                Delete Collection
              </button>
            </div>
          </div>
        )}
      </dialog>
    </div>
  );
}
