"use client";

import * as React from "react";
import Link from "next/link";
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Tv,
  User,
  Users,
  X,
} from "lucide-react";
import { MoviePosterCard } from "@/components/movie-poster-card";
import { ProxiedImage } from "@/components/ui/proxied-image";
import { getTmdbImageUrl } from "@/lib/image-util";
import {
  categorizeMovieCrew,
  normalizeMovieCast,
  normalizeMovieCrew,
  sortCrewByAuthority,
  type CategorizedCrewGroup,
} from "@/lib/tmdb-credits";
import { useUser } from "@/lib/user-context";
import { formatRuntime, cn } from "@/lib/utils";
import type { Movie } from "@/types";

interface MovieDossierDetailsProps {
  movie: any;
  isLoadingDetails?: boolean;
  statusLabel: string;
  languageLabel: string;
  isOverviewExpanded: boolean;
  onToggleOverview: () => void;
  watchlistMap: Record<number, Movie>;
  libraryMap: Record<number, Movie>;
  onOpenMovie: (movie: Movie) => void;
  onToggleWatchlist: (movie: Movie) => void;
  onToggleFavorite: (movie: Movie) => void;
}

function formatMoney(amount?: number): string | null {
  if (!amount || amount <= 0) return null;
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(amount);
}

function formatReleaseDateLong(raw?: string): string | null {
  if (!raw) return null;
  const d = new Date(raw);
  if (isNaN(d.getTime())) return raw;
  return d.toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

export function MovieDossierDetails({
  movie,
  isLoadingDetails = false,
  statusLabel,
  languageLabel,
  isOverviewExpanded,
  onToggleOverview,
  watchlistMap,
  libraryMap,
  onOpenMovie,
  onToggleWatchlist,
  onToggleFavorite,
}: MovieDossierDetailsProps) {
  const { user } = useUser();
  const castScrollRef = React.useRef<HTMLDivElement>(null);
  const castDialogRef = React.useRef<HTMLDialogElement>(null);
  const pointerDownInsideRef = React.useRef(false);

  const [isCastModalOpen, setIsCastModalOpen] = React.useState(false);
  const [modalTab, setModalTab] = React.useState<"cast" | "crew">("cast");
  const [showFullCastInline, setShowFullCastInline] = React.useState(false);
  const [inlineCastLimit, setInlineCastLimit] = React.useState(36);
  const [modalCastLimit, setModalCastLimit] = React.useState(48);
  const [showMoreCrew, setShowMoreCrew] = React.useState(false);

  // Reset expansion/modal pagination whenever active movie changes
  const activeMovieId = Number(movie?.tmdb_id || movie?.id || 0);
  React.useEffect(() => {
    setShowFullCastInline(false);
    setInlineCastLimit(36);
    setModalCastLimit(48);
    setShowMoreCrew(false);
    setModalTab("cast");
  }, [activeMovieId]);

  const overview: string = movie?.overview || "";
  const isLongOverview = overview.length > 340;
  const displayedOverview =
    isLongOverview && !isOverviewExpanded
      ? `${overview.slice(0, 340).trim()}...`
      : overview;

  // Strict zero-noise production facts
  const productionFacts = React.useMemo(() => {
    const items: { label: string; value: string }[] = [];
    const rel = formatReleaseDateLong(movie?.release_date);
    if (rel) items.push({ label: "Release Date", value: rel });
    if (movie?.runtime && Number(movie.runtime) > 0) {
      items.push({ label: "Runtime", value: formatRuntime(movie.runtime) });
    }
    if (languageLabel && languageLabel !== "--") {
      items.push({ label: "Original Language", value: languageLabel });
    }
    if (statusLabel) {
      items.push({ label: "Release Status", value: statusLabel });
    }
    const budgetStr = formatMoney(Number(movie?.budget));
    if (budgetStr) items.push({ label: "Budget", value: budgetStr });
    const revStr = formatMoney(Number(movie?.revenue));
    if (revStr) items.push({ label: "Box Office", value: revStr });
    if (Array.isArray(movie?.production_companies) && movie.production_companies.length > 0) {
      const studioNames = movie.production_companies
        .slice(0, 3)
        .map((c: any) => c?.name)
        .filter(Boolean)
        .join(", ");
      if (studioNames) items.push({ label: "Production", value: studioNames });
    }
    const categorizedFallback = Array.isArray(movie?.crew) && movie.crew.length > 0
      ? categorizeMovieCrew(normalizeMovieCrew(movie.crew))
      : [];
    const crewDirGroup = categorizedFallback.find((g) => g.key === "director");
    const crewWriterGroup = categorizedFallback.find((g) => g.key === "writers");

    const dirNames: string[] = [];
    if (crewDirGroup && crewDirGroup.members.length > 0) {
      for (const m of crewDirGroup.members) {
        if (m.name && !dirNames.includes(m.name)) dirNames.push(m.name);
      }
    } else {
      if (movie?.director) dirNames.push(movie.director);
      if (Array.isArray(movie?.directors)) {
        for (const d of movie.directors) {
          const name = typeof d === "string" ? d : d?.name;
          if (name && !dirNames.includes(name)) dirNames.push(name);
        }
      }
    }
    if (dirNames.length > 0) {
      items.push({
        label: dirNames.length > 1 ? "Directors" : "Director",
        value: dirNames.slice(0, 3).join(", "),
      });
    }
    const writerNames: string[] = [];
    const writerSource =
      crewWriterGroup && crewWriterGroup.members.length > 0
        ? crewWriterGroup.members
        : Array.isArray(movie?.writers)
        ? movie.writers
        : [];
    for (const w of writerSource) {
      const name = typeof w === "string" ? w : w?.name;
      if (name && !writerNames.includes(name)) writerNames.push(name);
    }
    if (writerNames.length > 0) {
      items.push({
        label: writerNames.length > 1 ? "Writers" : "Writer",
        value: writerNames.slice(0, 3).join(", "),
      });
    }
    return items;
  }, [movie, languageLabel, statusLabel]);

  // Providers honoring user settings region cleanly
  const { regionCode, flatrate, rent, buy } = React.useMemo(() => {
    const map = movie?.providers || {};
    const keys = Object.keys(map);
    const preferred = user?.settings?.region || "IN";
    const resolvedKey = map[preferred]
      ? preferred
      : map.US
        ? "US"
        : map.IN
          ? "IN"
          : keys[0] || preferred;
    const obj = map[resolvedKey] || {};
    return {
      regionCode: resolvedKey,
      flatrate: obj.flatrate || [],
      rent: obj.rent || [],
      buy: obj.buy || [],
    };
  }, [movie?.providers, user?.settings?.region]);

  const hasProviders = flatrate.length > 0 || rent.length > 0 || buy.length > 0;

  // Strictly ordered TMDB cast & accurately categorized movie-specific crew (all 11 roles)
  const fullCast = React.useMemo(() => normalizeMovieCast(movie?.cast), [movie?.cast]);
  const fullCrew = React.useMemo(
    () => sortCrewByAuthority(normalizeMovieCrew(movie?.crew)),
    [movie?.crew]
  );
  const topCast = fullCast.slice(0, 18);

  const groupedCrew: CategorizedCrewGroup[] = React.useMemo(() => {
    if (fullCrew.length > 0) {
      return categorizeMovieCrew(fullCrew);
    }
    if (Array.isArray(movie?.categorizedCrew) && movie.categorizedCrew.length > 0) {
      return movie.categorizedCrew as CategorizedCrewGroup[];
    }
    const fallbackGroups: CategorizedCrewGroup[] = [];
    if (Array.isArray(movie?.directors) && movie.directors.length > 0) {
      fallbackGroups.push({
        key: "director",
        role: "Director",
        priority: "primary",
        members: movie.directors
          .map((d: any) => ({
            id: Number(d?.id || 0),
            name: typeof d === "string" ? d : d?.name || "",
            jobs: ["Director"],
            primaryJob: "Director",
            department: "Directing",
            profile_path: d?.profile_path || null,
          }))
          .filter((d: any) => d.id > 0 && d.name),
      });
    }
    return fallbackGroups;
  }, [fullCrew, movie?.categorizedCrew, movie?.directors]);

  const primaryCrewGroups = React.useMemo(
    () => groupedCrew.filter((g) => g.priority === "primary"),
    [groupedCrew]
  );
  const secondaryCrewGroups = React.useMemo(
    () => groupedCrew.filter((g) => g.priority === "secondary"),
    [groupedCrew]
  );
  const visibleCrewGroups = showMoreCrew ? groupedCrew : primaryCrewGroups;

  const additionalOtherCrew = React.useMemo(() => {
    const categorizedIdsAndJobs = new Set<string>();
    for (const g of groupedCrew) {
      for (const m of g.members) {
        for (const j of m.jobs) {
          categorizedIdsAndJobs.add(`${m.id}::${j.toLowerCase()}`);
        }
      }
    }
    return fullCrew.filter(
      (c) => !categorizedIdsAndJobs.has(`${c.id}::${c.job.toLowerCase()}`)
    );
  }, [groupedCrew, fullCrew]);

  const recommendationsList: Movie[] = React.useMemo(
    () => (movie?.recommendations || movie?.similar || []).slice(0, 12),
    [movie?.recommendations, movie?.similar]
  );

  const scrollCast = (dir: "left" | "right") => {
    castScrollRef.current?.scrollBy({
      left: dir === "left" ? -380 : 380,
      behavior: "smooth",
    });
  };

  // Native <dialog> sync for Complete Cast & Crew Modal
  React.useEffect(() => {
    const dialog = castDialogRef.current;
    if (!dialog) return;
    if (isCastModalOpen) {
      if (!dialog.open) {
        try {
          dialog.showModal();
        } catch {
          // Ignore invalid state errors
        }
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [isCastModalOpen]);

  React.useEffect(() => {
    const dialog = castDialogRef.current;
    if (!dialog) return;
    const onClose = () => setIsCastModalOpen(false);
    dialog.addEventListener("close", onClose);
    return () => dialog.removeEventListener("close", onClose);
  }, []);

  const handleDialogPointerDown = (e: React.PointerEvent<HTMLDialogElement>) => {
    const rect = castDialogRef.current?.getBoundingClientRect();
    if (!rect) return;
    pointerDownInsideRef.current =
      e.clientX >= rect.left &&
      e.clientX <= rect.right &&
      e.clientY >= rect.top &&
      e.clientY <= rect.bottom;
  };

  const handleDialogPointerUp = (e: React.PointerEvent<HTMLDialogElement>) => {
    const dialog = castDialogRef.current;
    if (!dialog || "closedBy" in HTMLDialogElement.prototype) return;
    const rect = dialog.getBoundingClientRect();
    const inside =
      e.clientX >= rect.left &&
      e.clientX <= rect.right &&
      e.clientY >= rect.top &&
      e.clientY <= rect.bottom;
    if (!pointerDownInsideRef.current && !inside && e.target === dialog) {
      dialog.close();
    }
  };

  return (
    <div className="space-y-12">
      {/* 1. Extended Synopsis (only when hero 4-line clamp would truncate long text) */}
      {overview && overview.trim().length > 260 && (
        <section aria-label="Synopsis" className="max-w-3xl space-y-3">
          <div className="flex items-center gap-2.5">
            <span className="section-accent-bar" aria-hidden="true" />
            <h2 className="font-heading text-xl sm:text-2xl font-bold text-foreground">
              Full Synopsis
            </h2>
          </div>
          <p className="text-sm sm:text-base leading-[1.75] text-foreground/85">
            {displayedOverview}
          </p>
          {isLongOverview && (
            <button
              type="button"
              aria-expanded={isOverviewExpanded}
              onClick={onToggleOverview}
              className="min-h-[36px] sm:min-h-0 -my-1.5 sm:my-0 py-1.5 sm:py-0 text-xs font-semibold text-primary hover:underline cursor-pointer inline-flex items-center"
            >
              {isOverviewExpanded ? "Show less" : "Read full synopsis"}
            </button>
          )}
        </section>
      )}

      {/* 2. Cast & Crew (Primeflix Circular Cast Portraits + Cineaste Full Crew Directory) */}
      {isLoadingDetails && topCast.length === 0 && groupedCrew.length === 0 && (
        <section aria-label="Loading Cast and Crew" className="space-y-4">
          <div className="flex items-center gap-2.5">
            <span className="section-accent-bar" aria-hidden="true" />
            <div className="h-6 w-28 rounded bg-elevated animate-pulse" />
          </div>
          <div className="flex gap-4 overflow-hidden">
            {Array.from({ length: 8 }).map((_, idx) => (
              <div key={idx} className="shrink-0 w-[120px] space-y-2.5">
                <div className="w-[120px] h-[120px] rounded-full bg-elevated animate-pulse" />
                <div className="h-3.5 w-20 mx-auto rounded bg-elevated animate-pulse" />
              </div>
            ))}
          </div>
        </section>
      )}
      {(topCast.length > 0 || groupedCrew.length > 0) && (
        <section aria-label="Cast and Crew" className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="section-accent-bar" aria-hidden="true" />
              <h2 className="font-heading text-xl sm:text-2xl font-bold text-foreground">
                Cast &amp; Crew
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {topCast.length > 4 && !showFullCastInline && (
                <div className="hidden sm:flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => scrollCast("left")}
                    aria-label="Scroll cast left"
                    className="w-8 h-8 rounded-full bg-card glass-rim border-0 text-muted-foreground hover:text-primary grid place-items-center cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => scrollCast("right")}
                    aria-label="Scroll cast right"
                    className="w-8 h-8 rounded-full bg-card glass-rim border-0 text-muted-foreground hover:text-primary grid place-items-center cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              )}

              {fullCast.length > 18 && (
                <button
                  type="button"
                  data-testid="toggle-full-cast-btn"
                  aria-expanded={showFullCastInline}
                  onClick={() => setShowFullCastInline((prev) => !prev)}
                  className="min-h-[44px] sm:min-h-0 sm:h-8 px-3.5 rounded-full bg-secondary hover:bg-accent border-0 text-xs font-medium text-foreground inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <span>
                    {showFullCastInline ? "Show Top Cast" : `Full Cast (${fullCast.length})`}
                  </span>
                  {showFullCastInline ? (
                    <ChevronUp className="w-3.5 h-3.5 text-primary" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5 text-primary" />
                  )}
                </button>
              )}

              {(fullCast.length > 0 || fullCrew.length > 0) && (
                <button
                  type="button"
                  data-testid="view-all-cast-btn"
                  onClick={() => setIsCastModalOpen(true)}
                  className="min-h-[44px] sm:min-h-0 sm:h-8 px-3.5 rounded-full bg-card glass-rim border-0 hover:bg-secondary text-xs font-medium text-foreground inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Users className="w-3.5 h-3.5 text-primary" />
                  <span>All Credits</span>
                </button>
              )}
            </div>
          </div>

          {topCast.length > 0 && !showFullCastInline && (
            <div className="relative">
              <div
                ref={castScrollRef}
                className="flex gap-4 overflow-x-auto no-scrollbar pb-2 pt-1 pr-8 scroll-smooth"
              >
                {topCast.map((actor, idx) => {
                  const profileUrl = actor.profile_path
                    ? getTmdbImageUrl(actor.profile_path, "w185")
                    : null;

                  const cardInner = (
                    <div className="shrink-0 w-[112px] sm:w-[124px] group space-y-2.5 text-center transition-transform duration-200 hover:-translate-y-0.5">
                      <div className="relative w-[112px] h-[112px] sm:w-[124px] sm:h-[124px] mx-auto rounded-full overflow-hidden bg-elevated glass-rim shadow-[0_12px_28px_-10px_rgba(0,0,0,0.7)]">
                        <ProxiedImage
                          src={profileUrl}
                          alt={actor.name}
                          loading="lazy"
                          className="w-full h-full object-cover object-top group-hover:scale-[1.06] transition-transform duration-300"
                          fallback={
                            <div className="w-full h-full grid place-items-center text-muted-foreground">
                              <User className="w-7 h-7 opacity-40" />
                            </div>
                          }
                        />
                      </div>
                      <div className="space-y-0.5 px-0.5">
                        <p className="text-xs sm:text-[13px] font-semibold text-foreground group-hover:text-primary transition-colors line-clamp-1">
                          {actor.name}
                        </p>
                        {actor.character && (
                          <p className="text-[11px] text-muted-foreground line-clamp-1">
                            {actor.character}
                          </p>
                        )}
                      </div>
                    </div>
                  );

                  return actor.id ? (
                    <Link key={`${actor.id}-${idx}`} href={`/person/${actor.id}`}>
                      {cardInner}
                    </Link>
                  ) : (
                    <div key={`${actor.name}-${idx}`}>{cardInner}</div>
                  );
                })}
              </div>
              <div
                aria-hidden="true"
                className="pointer-events-none hidden sm:block absolute inset-y-0 right-0 w-14 bg-gradient-to-l from-background to-transparent"
              />
            </div>
          )}

          {fullCast.length > 0 && showFullCastInline && (
            <div className="space-y-5">
              <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-x-4 gap-y-6">
                {fullCast.slice(0, inlineCastLimit).map((actor, idx) => {
                  const profileUrl = actor.profile_path
                    ? getTmdbImageUrl(actor.profile_path, "w185")
                    : null;

                  const cardInner = (
                    <div className="group space-y-2 text-center transition-transform duration-200 hover:-translate-y-0.5">
                      <div className="relative aspect-square max-w-[116px] mx-auto rounded-full overflow-hidden bg-elevated glass-rim">
                        <ProxiedImage
                          src={profileUrl}
                          alt={actor.name}
                          loading="lazy"
                          className="w-full h-full object-cover object-top group-hover:scale-[1.06] transition-transform duration-300"
                          fallback={
                            <div className="w-full h-full grid place-items-center text-muted-foreground">
                              <User className="w-6 h-6 opacity-40" />
                            </div>
                          }
                        />
                      </div>
                      <div className="space-y-0.5 px-0.5">
                        <p className="text-xs font-semibold text-foreground group-hover:text-primary transition-colors line-clamp-1">
                          {actor.name}
                        </p>
                        {actor.character && (
                          <p className="text-[11px] text-muted-foreground line-clamp-1">
                            {actor.character}
                          </p>
                        )}
                      </div>
                    </div>
                  );

                  return actor.id ? (
                    <Link key={`inline-${actor.id}-${idx}`} href={`/person/${actor.id}`}>
                      {cardInner}
                    </Link>
                  ) : (
                    <div key={`inline-${actor.name}-${idx}`}>{cardInner}</div>
                  );
                })}
              </div>

              {inlineCastLimit < fullCast.length && (
                <div className="flex justify-center pt-1">
                  <button
                    type="button"
                    onClick={() => setInlineCastLimit((n) => n + 36)}
                    className="min-h-[44px] sm:min-h-0 px-5 py-2 rounded-full bg-secondary hover:bg-accent text-xs font-semibold text-foreground transition cursor-pointer"
                  >
                    Load More Cast ({fullCast.length - inlineCastLimit} remaining)
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Grouped Crew Directory (Accurate Departments & Exact Jobs) */}
          {groupedCrew.length > 0 && (
            <div className="rounded-[24px] bg-card glass-rim p-5 sm:p-6 space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-5">
                {visibleCrewGroups.map((group) => {
                  const shownMembers = group.members.slice(0, 6);
                  const hiddenCount = group.members.length - shownMembers.length;
                  return (
                    <div key={group.key} className="space-y-1.5">
                      <span className="text-[11px] uppercase tracking-[0.12em] text-muted-foreground block">
                        {group.role}
                      </span>
                      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1.5 text-xs sm:text-sm">
                        {shownMembers.map((m, i) => {
                          const showJobTag =
                            group.key !== "director" &&
                            m.jobs.length > 0 &&
                            m.jobs[0].toLowerCase() !== group.role.toLowerCase();
                          const jobText = showJobTag ? m.jobs.slice(0, 2).join(" / ") : null;

                          return (
                            <span
                              key={`${group.key}-${m.id}-${i}`}
                              className="inline"
                            >
                              <Link
                                href={`/person/${m.id}`}
                                className="font-medium text-foreground hover:text-primary underline decoration-border underline-offset-4 transition-colors"
                              >
                                {m.name}
                              </Link>
                              {jobText && (
                                <span className="text-[11px] text-muted-foreground ml-1">
                                  ({jobText})
                                </span>
                              )}
                              {i < shownMembers.length - 1 && (
                                <span className="text-muted-foreground">,</span>
                              )}
                            </span>
                          );
                        })}
                        {hiddenCount > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              setModalTab("crew");
                              setIsCastModalOpen(true);
                            }}
                            className="text-[11px] font-medium text-primary hover:underline cursor-pointer"
                          >
                            +{hiddenCount} more
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {secondaryCrewGroups.length > 0 && (
                <div className="pt-1 flex items-center justify-between flex-wrap gap-2">
                  <button
                    type="button"
                    data-testid="toggle-more-crew-btn"
                    aria-expanded={showMoreCrew}
                    onClick={() => setShowMoreCrew((prev) => !prev)}
                    className="min-h-[44px] sm:min-h-0 px-3.5 py-1.5 rounded-full bg-secondary hover:bg-accent text-xs font-medium text-foreground inline-flex items-center gap-1.5 transition cursor-pointer"
                  >
                    <span>
                      {showMoreCrew
                        ? "Hide Additional Departments"
                        : `Show More Crew (${secondaryCrewGroups.map((g) => g.role).join(", ")})`}
                    </span>
                    {showMoreCrew ? (
                      <ChevronUp className="w-3.5 h-3.5 text-primary" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5 text-primary" />
                    )}
                  </button>
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* 3. Similar Films Horizontal Carousel (#similars — Primeflix Rhythm) */}
      {recommendationsList.length > 0 && (
        <section id="similars" aria-label="More Like This" className="space-y-4 scroll-mt-24">
          <div className="flex items-center gap-2.5">
            <span className="section-accent-bar" aria-hidden="true" />
            <h2 className="font-heading text-xl sm:text-2xl font-bold text-foreground">
              Similars
            </h2>
          </div>

          <div className="relative">
            <div className="flex gap-3.5 overflow-x-auto no-scrollbar pb-2 pr-10 scroll-smooth">
              {recommendationsList.map((rec, idx) => {
                const rId = rec.tmdb_id || rec.id;
                return (
                  <div key={rId} className="shrink-0 w-[156px] sm:w-[176px]">
                    <MoviePosterCard
                      movie={rec}
                      variant="grid"
                      index={idx}
                      isWatchlist={Boolean(watchlistMap[rId])}
                      isFavorite={Boolean(libraryMap[rId]?.is_favorite)}
                      onOpenDetail={onOpenMovie}
                      onToggleWatchlist={onToggleWatchlist}
                      onToggleFavorite={onToggleFavorite}
                    />
                  </div>
                );
              })}
            </div>
            <div
              aria-hidden="true"
              className="pointer-events-none hidden sm:block absolute inset-y-0 right-0 w-16 bg-gradient-to-l from-background to-transparent"
            />
          </div>
        </section>
      )}

      {/* 4. Structured Production Dossier (Borderless OLED Surface) */}
      {productionFacts.length > 0 && (
        <section aria-label="Production Information" className="space-y-4">
          <div className="flex items-center gap-2.5">
            <span className="section-accent-bar" aria-hidden="true" />
            <h2 className="font-heading text-xl sm:text-2xl font-bold text-foreground">
              Details &amp; Facts
            </h2>
          </div>
          <dl className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-x-6 gap-y-4 p-5 sm:p-6 rounded-[24px] bg-card glass-rim border-0">
            {productionFacts.map((fact) => (
              <div key={fact.label} className="space-y-1">
                <dt className="text-[11px] uppercase tracking-[0.12em] text-muted-foreground">
                  {fact.label}
                </dt>
                <dd className="text-sm font-medium text-foreground tabular-nums">
                  {fact.value}
                </dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      {/* 5. Where to Watch */}
      <section aria-label="Where to Watch" className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="section-accent-bar" aria-hidden="true" />
            <h2 className="font-heading text-xl sm:text-2xl font-bold text-foreground">
              Where to Watch ({regionCode})
            </h2>
          </div>
          <p className="text-[11px] text-muted-foreground">
            Regional catalog via TMDB &amp; JustWatch
          </p>
        </div>

        {!hasProviders ? (
          <div className="rounded-[24px] bg-card glass-rim border-0 p-5 flex items-center gap-3 text-xs sm:text-sm text-muted-foreground">
            <Tv className="w-4 h-4 shrink-0 text-primary" />
            <span>
              No streaming, rental, or purchase listings are currently reported for {regionCode}.
            </span>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            {[
              { label: "Stream", list: flatrate },
              { label: "Rent", list: rent },
              { label: "Purchase", list: buy },
            ]
              .filter((row) => row.list.length > 0)
              .map((row) => (
                <div
                  key={row.label}
                  className="rounded-[24px] bg-card glass-rim border-0 p-4 sm:p-5 space-y-2.5"
                >
                  <h3 className="text-[11px] font-medium uppercase tracking-[0.14em] text-muted-foreground">
                    {row.label}
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {row.list.slice(0, 6).map((p: any) => {
                      const logoUrl = p.logo_path
                        ? getTmdbImageUrl(p.logo_path, "w92")
                        : null;
                      return (
                        <div
                          key={p.provider_id || p.provider_name}
                          className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-elevated border-0 text-xs text-foreground"
                        >
                          {logoUrl && (
                            <span className="w-5 h-5 rounded-full overflow-hidden shrink-0">
                              <ProxiedImage
                                src={logoUrl}
                                alt={p.provider_name}
                                loading="lazy"
                                className="w-full h-full object-cover"
                              />
                            </span>
                          )}
                          <span className="font-medium truncate max-w-[120px]">
                            {p.provider_name}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
          </div>
        )}
      </section>

      {/* Native <dialog> — Complete Cast & Crew Directory */}
      <dialog
        ref={castDialogRef}
        {...({ closedby: "any" } as Record<string, string>)}
        aria-labelledby="cast-crew-dialog-title"
        onPointerDown={handleDialogPointerDown}
        onPointerUp={handleDialogPointerUp}
        className="m-auto w-[min(94vw,860px)] max-h-[84vh] rounded-2xl bg-[#101715] text-[#E9E7DE] border border-[rgba(233,231,222,0.14)] p-0 overflow-hidden shadow-[0_24px_80px_rgba(0,0,0,0.75)] backdrop:bg-[#090C0D]/80 backdrop:backdrop-blur-md"
      >
        <div className="flex flex-col max-h-[84vh]">
          <div className="px-5 py-4 border-b border-[rgba(233,231,222,0.09)] bg-[#171F1C] flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[11px] uppercase tracking-[0.14em] text-[#35D18A] font-medium">
                Full Production Credits
              </p>
              <h2
                id="cast-crew-dialog-title"
                className="font-heading text-base sm:text-lg font-semibold truncate text-[#E9E7DE]"
              >
                {movie?.title}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => castDialogRef.current?.close()}
              aria-label="Close credits modal"
              className="min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 sm:w-9 sm:h-9 rounded-lg bg-[#101715] hover:bg-[#090C0D] text-[#A6B2A8] hover:text-[#E9E7DE] border border-[rgba(233,231,222,0.09)] grid place-items-center cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Modal Tab Strip */}
          <div
            role="tablist"
            aria-label="Credits Section"
            className="px-5 pt-2 border-b border-[rgba(233,231,222,0.09)] flex items-center gap-2 bg-[#101715]"
          >
            <button
              type="button"
              role="tab"
              aria-selected={modalTab === "cast"}
              onClick={() => setModalTab("cast")}
              className={cn(
                "min-h-[44px] sm:min-h-0 px-3 py-2 text-xs sm:text-sm font-medium border-b-2 transition-colors cursor-pointer",
                modalTab === "cast"
                  ? "border-[#35D18A] text-[#35D18A]"
                  : "border-transparent text-[#A6B2A8] hover:text-[#E9E7DE]"
              )}
            >
              Cast ({fullCast.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={modalTab === "crew"}
              onClick={() => setModalTab("crew")}
              className={cn(
                "min-h-[44px] sm:min-h-0 px-3 py-2 text-xs sm:text-sm font-medium border-b-2 transition-colors cursor-pointer",
                modalTab === "crew"
                  ? "border-[#35D18A] text-[#35D18A]"
                  : "border-transparent text-[#A6B2A8] hover:text-[#E9E7DE]"
              )}
            >
              Crew ({fullCrew.length})
            </button>
          </div>

          {/* Scrollable Body */}
          <div className="p-5 overflow-y-auto overscroll-contain flex-1">
            {modalTab === "cast" ? (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {fullCast.slice(0, modalCastLimit).map((actor, idx) => {
                    const img = actor.profile_path
                      ? getTmdbImageUrl(actor.profile_path, "w185")
                      : null;
                    const rowContent = (
                      <div className="flex items-center gap-3 p-2.5 rounded-xl bg-[#171F1C] border border-[rgba(233,231,222,0.09)] hover:border-primary/50 transition-colors">
                        <div className="w-11 h-14 rounded-lg overflow-hidden bg-[#090C0D] shrink-0">
                          <ProxiedImage
                            src={img}
                            alt={actor.name}
                            loading="lazy"
                            className="w-full h-full object-cover object-top"
                            fallback={
                              <div className="w-full h-full grid place-items-center text-[#A6B2A8]">
                                <User className="w-4 h-4 opacity-50" />
                              </div>
                            }
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium text-[#E9E7DE] truncate">
                            {actor.name}
                          </p>
                          {actor.character && (
                            <p className="text-xs text-[#A6B2A8] truncate">
                              as {actor.character}
                            </p>
                          )}
                        </div>
                        <span className="text-[11px] text-[#A6B2A8] tabular-nums pr-1">
                          {String(idx + 1).padStart(2, "0")}
                        </span>
                      </div>
                    );

                    return actor.id ? (
                      <Link
                        key={`modal-${actor.id}-${idx}`}
                        href={`/person/${actor.id}`}
                        onClick={() => castDialogRef.current?.close()}
                      >
                        {rowContent}
                      </Link>
                    ) : (
                      <div key={`modal-${actor.name}-${idx}`}>{rowContent}</div>
                    );
                  })}
                </div>
                {modalCastLimit < fullCast.length && (
                  <div className="flex justify-center pt-1">
                    <button
                      type="button"
                      onClick={() => setModalCastLimit((n) => n + 48)}
                      className="min-h-[44px] sm:min-h-0 px-5 py-2 rounded-full bg-[#171F1C] hover:bg-[#1E2A25] text-xs font-semibold text-[#E9E7DE] border border-[rgba(233,231,222,0.14)] cursor-pointer transition"
                    >
                      Show More Cast ({fullCast.length - modalCastLimit} remaining)
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-6">
                {groupedCrew.map((group) => (
                  <div key={`modal-grp-${group.key}`} className="space-y-2.5">
                    <h3 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-primary">
                      {group.role} ({group.members.length})
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {group.members.map((member, idx) => (
                        <Link
                          key={`modal-crew-${group.key}-${member.id}-${idx}`}
                          href={`/person/${member.id}`}
                          onClick={() => castDialogRef.current?.close()}
                          className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#171F1C] border border-[rgba(233,231,222,0.09)] hover:border-primary/50 transition-colors"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-[#E9E7DE] truncate">
                              {member.name}
                            </p>
                            <p className="text-xs text-[#A6B2A8] truncate">
                              {member.jobs.join(" • ")}
                            </p>
                          </div>
                        </Link>
                      ))}
                    </div>
                  </div>
                ))}

                {additionalOtherCrew.length > 0 && (
                  <details className="pt-2">
                    <summary className="cursor-pointer text-xs font-semibold text-[#A6B2A8] hover:text-[#E9E7DE] py-2 select-none">
                      Additional Technical &amp; Production Crew ({additionalOtherCrew.length})
                    </summary>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2">
                      {additionalOtherCrew.slice(0, 100).map((member, idx) => (
                        <Link
                          key={`other-${member.id}-${member.job}-${idx}`}
                          href={`/person/${member.id}`}
                          onClick={() => castDialogRef.current?.close()}
                          className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#171F1C] border border-[rgba(233,231,222,0.09)] hover:border-primary/50 transition-colors"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-[#E9E7DE] truncate">
                              {member.name}
                            </p>
                            <p className="text-xs text-[#A6B2A8] truncate">
                              {member.job} ({member.department})
                            </p>
                          </div>
                        </Link>
                      ))}
                    </div>
                  </details>
                )}
              </div>
            )}
          </div>
        </div>
      </dialog>
    </div>
  );
}
