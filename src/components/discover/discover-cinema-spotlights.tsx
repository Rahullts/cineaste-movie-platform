"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowUpRight, Award, Shuffle, Star } from "lucide-react";
import {
  CURATED_ACTRESSES,
  DOUBLE_FEATURES,
  DiscoverActionIcons,
  DiscoverArtwork,
  DiscoverPosterCard,
  fetchPersonByName,
  fetchTitleById,
  getLangLabel,
  type HydratedPerson,
} from "@/components/discover/discover-cinema-shared";
import { getCompositeKey, isTvSeries } from "@/lib/media-identity";
import { getVerifiedExternalRatings } from "@/lib/external-ratings";
import { useExternalRatingsMap } from "@/lib/use-external-ratings";
import { cn, formatYear } from "@/lib/utils";
import type { Movie } from "@/types";

// ============================================================================
// BEST ACTRESSES — INTERACTIVE 8-PORTRAIT GALLERY + EDITORIAL DOSSIER
// Hydrated via /api/tmdb `search_person` (zero frontend API keys, real TMDB).
// ============================================================================

export function BestActressesSection({
  fallbackPool,
  watchlistMap,
  libraryMap,
  onOpenDetail,
  onToggleWatchlist,
  onToggleFavorite,
}: {
  fallbackPool: Movie[];
  watchlistMap: Record<string, Movie>;
  libraryMap: Record<string, Movie>;
  onOpenDetail: (movie: Movie) => void;
  onToggleWatchlist: (movie: Movie) => void;
  onToggleFavorite: (movie: Movie) => void;
}) {
  const [activeId, setActiveId] = React.useState(CURATED_ACTRESSES[0].id);
  const [personMap, setPersonMap] = React.useState<Record<string, HydratedPerson>>({});
  const fetchedRef = React.useRef(false);

  React.useEffect(() => {
    if (fetchedRef.current) return;
    fetchedRef.current = true;
    let cancelled = false;

    // Hydrate in gentle 4-item batches to respect upstream rate limits
    const loadAll = async () => {
      for (let i = 0; i < CURATED_ACTRESSES.length; i += 4) {
        const batch = CURATED_ACTRESSES.slice(i, i + 4);
        const results = await Promise.all(
          batch.map(async (seed) => {
            const p = await fetchPersonByName(seed.name);
            return p ? ([seed.id, p] as const) : null;
          })
        );
        if (cancelled) return;
        const updates: Record<string, HydratedPerson> = {};
        for (const pair of results) {
          if (pair) updates[pair[0]] = pair[1];
        }
        if (Object.keys(updates).length > 0) {
          setPersonMap((prev) => ({ ...prev, ...updates }));
        }
      }
    };

    void loadAll();
    return () => {
      cancelled = true;
    };
  }, []);

  const activeSeed = CURATED_ACTRESSES.find((a) => a.id === activeId) || CURATED_ACTRESSES[0];
  const activePerson = personMap[activeSeed.id] || null;

  const standoutTitles = React.useMemo(() => {
    if (activePerson?.known_for && activePerson.known_for.length > 0) {
      return activePerson.known_for.slice(0, 3);
    }
    return fallbackPool.slice(0, 3);
  }, [activePerson, fallbackPool]);

  const getInitials = (name: string) =>
    name
      .split(" ")
      .map((part) => part[0])
      .join("")
      .slice(0, 2)
      .toUpperCase();

  return (
    <section aria-label="Best Actresses" className="mx-auto max-w-[1380px] py-10 sm:py-12">
      <div className="mb-7 space-y-1">
        <p className="inline-flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-[0.22em] text-muted-foreground">
          <Award className="h-3.5 w-3.5 text-[#16A34A] dark:text-[#22C55E]" />
          <span>Spotlight on Performance</span>
        </p>
        <h2 className="font-heading text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
          Best Actresses
        </h2>
        <p className="text-sm text-muted-foreground">
          Select a performer to explore her signature craft and essential titles from TMDB.
        </p>
      </div>

      {/* 8-Portrait Interactive Selector Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3 sm:gap-3.5 mb-7">
        {CURATED_ACTRESSES.map((seed) => {
          const active = seed.id === activeSeed.id;
          const person = personMap[seed.id];
          const portraitSrc = person?.profile_path
            ? `https://image.tmdb.org/t/p/w342${person.profile_path}`
            : null;
          return (
            <button
              key={seed.id}
              type="button"
              aria-pressed={active}
              data-testid={`actress-btn-${seed.id}`}
              onClick={() => setActiveId(seed.id)}
              className={cn(
                "group flex flex-col items-center text-center rounded-2xl p-2 transition-all duration-300 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                active
                  ? "bg-elevated shadow-[0_16px_40px_-14px_rgba(0,0,0,0.85)] -translate-y-1 opacity-100"
                  : "bg-card/85 opacity-75 hover:opacity-100 hover:bg-card"
              )}
            >
              <div
                className="relative w-full aspect-[3/4] rounded-xl overflow-hidden mb-2"
                style={{
                  background: `linear-gradient(155deg, ${seed.palette[1]} 0%, ${seed.palette[0]} 100%)`,
                }}
              >
                {portraitSrc ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={portraitSrc}
                    alt={seed.name}
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover object-top transition-transform duration-500 group-hover:scale-105"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-base font-bold tracking-widest text-white/75">
                    {getInitials(seed.name)}
                  </div>
                )}
              </div>
              <span
                className={cn(
                  "text-xs font-semibold truncate w-full",
                  active ? "text-foreground" : "text-muted-foreground group-hover:text-foreground"
                )}
              >
                {seed.name}
              </span>
            </button>
          );
        })}
      </div>

      {/* Active Actress Dossier */}
      <div className="rounded-2xl bg-card p-6 sm:p-8 shadow-[0_24px_64px_-24px_rgba(0,0,0,0.85)] grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        <div className="lg:col-span-5 space-y-3">
          <div className="text-[11px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
            {activeSeed.origin}
          </div>
          <h3 className="font-heading text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground">
            {activeSeed.name}
          </h3>
          <p className="text-xs font-semibold text-[#16A34A] dark:text-[#22C55E]">
            {activeSeed.acclaim}
          </p>
          <p className="text-sm text-muted-foreground leading-relaxed">{activeSeed.bio}</p>

          {activePerson?.id ? (
            <div className="pt-2">
              <Link
                href={`/person/${activePerson.id}`}
                className="inline-flex items-center gap-1.5 rounded-full bg-elevated hover:bg-accent px-4 py-2 text-xs font-semibold text-foreground transition-colors"
              >
                <span>View Full Filmography</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          ) : null}
        </div>

        <div className="lg:col-span-7">
          <div className="text-[10.5px] font-semibold uppercase tracking-[0.2em] text-muted-foreground mb-3.5">
            {activePerson?.known_for?.length
              ? `Known For · Verified TMDB Titles`
              : "Essential Screenings"}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            {standoutTitles.map((item) => {
              const ck = getCompositeKey(item);
              return (
                <DiscoverPosterCard
                  key={ck}
                  movie={item}
                  inWatchlist={Boolean(watchlistMap[ck])}
                  inFavorite={Boolean(libraryMap[ck]?.is_favorite)}
                  onSelect={onOpenDetail}
                  onToggleWatchlist={onToggleWatchlist}
                  onToggleFavorite={onToggleFavorite}
                />
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}

// ============================================================================
// CURATOR'S DOUBLE BILL — LIVE TMDB THEMATIC PAIRING SHUFFLE
// ============================================================================

export function DoubleFeatureSection({
  fallbackPool,
  tvSupported,
  watchlistMap,
  libraryMap,
  onOpenDetail,
  onToggleWatchlist,
  onToggleFavorite,
}: {
  fallbackPool: Movie[];
  tvSupported: boolean;
  watchlistMap: Record<string, Movie>;
  libraryMap: Record<string, Movie>;
  onOpenDetail: (movie: Movie) => void;
  onToggleWatchlist: (movie: Movie) => void;
  onToggleFavorite: (movie: Movie) => void;
}) {
  const [pairIdx, setPairIdx] = React.useState(0);
  const [resolvedPair, setResolvedPair] = React.useState<Record<string, Movie>>({});

  const availablePairs = React.useMemo(
    () =>
      DOUBLE_FEATURES.filter((p) =>
        tvSupported ? true : p.left.mediaType === "movie" && p.right.mediaType === "movie"
      ),
    [tvSupported]
  );

  const current = availablePairs[pairIdx % Math.max(1, availablePairs.length)] || DOUBLE_FEATURES[0];

  React.useEffect(() => {
    let cancelled = false;
    const targets = [current.left, current.right];
    const missing = targets.filter((t) => !resolvedPair[`${t.mediaType}:${t.tmdbId}`]);
    if (missing.length === 0) return;

    Promise.all(missing.map((t) => fetchTitleById(t.mediaType, t.tmdbId))).then((items) => {
      if (cancelled) return;
      const updates: Record<string, Movie> = {};
      items.forEach((m, i) => {
        if (m) updates[`${missing[i].mediaType}:${missing[i].tmdbId}`] = m;
      });
      if (Object.keys(updates).length > 0) {
        setResolvedPair((prev) => ({ ...prev, ...updates }));
      }
    });

    return () => {
      cancelled = true;
    };
  }, [current, resolvedPair]);

  const leftItemRaw = resolvedPair[`${current.left.mediaType}:${current.left.tmdbId}`] || fallbackPool[0] || null;
  const rightItemRaw = resolvedPair[`${current.right.mediaType}:${current.right.tmdbId}`] || fallbackPool[1] || null;

  const { enrichMovie } = useExternalRatingsMap([leftItemRaw, rightItemRaw]);
  const leftItem = leftItemRaw ? enrichMovie(leftItemRaw) : null;
  const rightItem = rightItemRaw ? enrichMovie(rightItemRaw) : null;

  if (!leftItem || !rightItem) return null;

  return (
    <section aria-label="Curator's Double Bill" className="mx-auto max-w-[1380px] py-10 sm:py-12">
      <div className="rounded-2xl bg-card p-6 sm:p-8 shadow-[0_24px_64px_-24px_rgba(0,0,0,0.85)]">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
          <div className="space-y-1">
            <p className="text-[10.5px] font-semibold uppercase tracking-[0.22em] text-muted-foreground">
              Curator&rsquo;s Double Bill · Thematic Pairing
            </p>
            <h2 className="font-heading text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
              {current.theme}
            </h2>
            <p className="text-sm text-muted-foreground max-w-2xl">{current.note}</p>
          </div>
          <button
            type="button"
            data-testid="next-pairing-btn"
            onClick={() => setPairIdx((i) => (i + 1) % availablePairs.length)}
            className="self-start sm:self-auto inline-flex items-center gap-2 rounded-full bg-elevated hover:bg-primary hover:text-primary-foreground px-4 py-2 text-xs font-semibold text-foreground transition-colors cursor-pointer shrink-0"
          >
            <Shuffle className="h-3.5 w-3.5" />
            <span>Next Pairing</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 sm:gap-6">
          {[leftItem, rightItem].map((item, slot) => {
            const ck = getCompositeKey(item);
            const yr = formatYear(item.release_date);
            const { imdb, letterboxd } = getVerifiedExternalRatings(item);
            return (
              <article
                key={`${current.id}-${slot}-${ck}`}
                role="button"
                tabIndex={0}
                onClick={(e) => {
                  if ((e.target as HTMLElement)?.closest("button, a")) return;
                  onOpenDetail(item);
                }}
                onKeyDown={(e) => {
                  if (e.target !== e.currentTarget) return;
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onOpenDetail(item);
                  }
                }}
                className="group relative flex flex-col sm:flex-row gap-4 rounded-2xl bg-elevated/70 hover:bg-elevated p-4 transition-colors cursor-pointer"
              >
                <div className="relative w-full sm:w-28 md:w-32 shrink-0 rounded-xl overflow-hidden bg-background">
                  <DiscoverArtwork movie={item} aspect="poster" showOverlay={false} />
                  <DiscoverActionIcons
                    movie={item}
                    inWatchlist={Boolean(watchlistMap[ck])}
                    inFavorite={Boolean(libraryMap[ck]?.is_favorite)}
                    onToggleWatchlist={onToggleWatchlist}
                    onToggleFavorite={onToggleFavorite}
                    className="absolute top-1.5 right-1.5 z-20"
                  />
                </div>
                <div className="flex flex-col justify-between min-w-0 flex-1">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-brand">
                      Feature 0{slot + 1} · {isTvSeries(item) ? "TV Series" : "Film"}
                    </span>
                    <h3 className="mt-1 font-heading text-xl font-bold text-foreground truncate">
                      {item.title}
                    </h3>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground tabular-nums">
                      <span>{yr && yr !== "--" ? yr : "Cinema"}</span>
                      <span>·</span>
                      <span>{getLangLabel(item)}</span>
                      {imdb && (
                        <>
                          <span>·</span>
                          <span className="text-foreground font-semibold">
                            IMDb {imdb.formatted}
                          </span>
                        </>
                      )}
                      {letterboxd && (
                        <>
                          <span>·</span>
                          <span className="text-foreground font-semibold">
                            Letterboxd {letterboxd.formatted}
                          </span>
                        </>
                      )}
                    </div>
                    {item.overview && (
                      <p className="mt-2.5 text-xs text-muted-foreground leading-relaxed line-clamp-3">
                        {item.overview}
                      </p>
                    )}
                  </div>
                  <div className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-foreground">
                    <span>Open Details</span>
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
