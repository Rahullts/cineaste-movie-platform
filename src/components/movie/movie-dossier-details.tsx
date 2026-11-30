"use client";

import * as React from "react";
import Link from "next/link";
import {
  ChevronLeft,
  ChevronRight,
  Tv,
  User,
  Users,
  X,
} from "lucide-react";
import { MoviePosterCard } from "@/components/movie-poster-card";
import { ProxiedImage } from "@/components/ui/proxied-image";
import { TiltCard3D } from "@/components/ui/tilt-card-3d";
import { getTmdbImageUrl } from "@/lib/image-util";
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
    const dirNames: string[] = [];
    if (movie?.director) dirNames.push(movie.director);
    if (Array.isArray(movie?.directors)) {
      for (const d of movie.directors) {
        const name = typeof d === "string" ? d : d?.name;
        if (name && !dirNames.includes(name)) dirNames.push(name);
      }
    }
    if (dirNames.length === 0 && Array.isArray(movie?.crew)) {
      for (const c of movie.crew) {
        if (c?.job === "Director" && c?.name && !dirNames.includes(c.name)) {
          dirNames.push(c.name);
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
    const writerSource = Array.isArray(movie?.writers) && movie.writers.length > 0
      ? movie.writers
      : Array.isArray(movie?.crew)
        ? movie.crew.filter((c: any) => c?.department === "Writing")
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

  // Cast & Grouped Crew
  const fullCast: any[] = movie?.cast || [];
  const fullCrew: any[] = movie?.crew || [];
  const topCast = fullCast.slice(0, 18);

  const groupedCrew = React.useMemo(() => {
    const groups: { role: string; members: { id?: number; name: string }[] }[] = [];
    const addGroup = (role: string, matchFn: (c: any) => boolean) => {
      const matched = fullCrew.filter(matchFn);
      const unique = new Map<string, { id?: number; name: string }>();
      for (const m of matched) {
        if (!m?.name) continue;
        if (!unique.has(m.name)) {
          unique.set(m.name, { id: m.id ? Number(m.id) : undefined, name: m.name });
        }
      }
      if (unique.size > 0) {
        groups.push({ role, members: Array.from(unique.values()).slice(0, 5) });
      }
    };

    const dirList = Array.isArray(movie?.directors) && movie.directors.length > 0
      ? movie.directors.map((d: any) => ({
          id: typeof d === "object" && d.id ? Number(d.id) : undefined,
          name: typeof d === "string" ? d : d?.name,
        })).filter((d: any) => Boolean(d.name))
      : fullCrew
          .filter((c) => c.job === "Director")
          .map((c) => ({ id: c.id ? Number(c.id) : undefined, name: c.name }));
    if (dirList.length > 0) groups.push({ role: "Directors", members: dirList });

    addGroup("Writers", (c) => c.department === "Writing");
    addGroup("Producers", (c) => c.job === "Producer" || c.job === "Executive Producer");
    addGroup("Cinematography", (c) => c.job === "Director of Photography" || c.department === "Camera");
    addGroup("Editing", (c) => c.job === "Editor" || c.department === "Editing");
    addGroup("Music", (c) => c.department === "Sound" && /composer|music/i.test(c.job || ""));

    return groups;
  }, [movie?.directors, fullCrew]);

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
    <div className="space-y-11">
      {/* 1. Editorial Synopsis */}
      {overview && (
        <section aria-label="Synopsis" className="max-w-3xl space-y-2.5">
          <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-primary">
            Synopsis
          </p>
          <p className="font-editorial text-base sm:text-[17px] leading-[1.75] text-foreground/95">
            {displayedOverview}
          </p>
          {isLongOverview && (
            <button
              type="button"
              aria-expanded={isOverviewExpanded}
              onClick={onToggleOverview}
              className="min-h-[36px] sm:min-h-0 -my-1.5 sm:my-0 py-1.5 sm:py-0 text-xs font-medium text-primary hover:underline cursor-pointer inline-flex items-center"
            >
              {isOverviewExpanded ? "Show less" : "Read full synopsis"}
            </button>
          )}
        </section>
      )}

      {/* 2. Structured Production Information (Borderless Editorial Ledger) */}
      {productionFacts.length > 0 && (
        <section aria-label="Production Information" className="space-y-3">
          <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-primary">
            Production Dossier
          </p>
          <dl className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-x-6 gap-y-4 p-5 sm:p-6 rounded-[26px] bg-card cinema-surface-soft border-0">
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

      {/* 3. Where to Watch */}
      <section aria-label="Where to Watch" className="space-y-3.5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div className="space-y-0.5">
            <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-primary">
              Availability ({regionCode})
            </p>
            <h2 className="font-heading text-lg sm:text-xl font-semibold text-foreground">
              Where to Watch
            </h2>
          </div>
          <p className="text-[11px] text-muted-foreground">
            Regional catalog via TMDB &amp; JustWatch
          </p>
        </div>

        {!hasProviders ? (
          <div className="rounded-[24px] bg-card cinema-surface-soft border-0 p-5 flex items-center gap-3 text-xs sm:text-sm text-muted-foreground">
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
                  className="rounded-[24px] bg-card cinema-surface-soft border-0 p-4 sm:p-5 space-y-2.5"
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

      {/* 4. Cast & Crew */}
      {isLoadingDetails && topCast.length === 0 && groupedCrew.length === 0 && (
        <section aria-label="Loading Cast and Crew" className="space-y-4">
          <div className="space-y-1">
            <div className="h-3 w-16 rounded bg-elevated animate-pulse" />
            <div className="h-6 w-32 rounded bg-elevated animate-pulse" />
          </div>
          <div className="flex gap-3.5 overflow-hidden">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div key={idx} className="shrink-0 w-[132px] sm:w-[146px] space-y-2">
                <div className="aspect-square rounded-full bg-elevated animate-pulse" />
                <div className="h-3.5 w-24 mx-auto rounded bg-elevated animate-pulse" />
              </div>
            ))}
          </div>
        </section>
      )}
      {(topCast.length > 0 || groupedCrew.length > 0) && (
        <section aria-label="Cast and Crew" className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-0.5">
              <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-primary">
                Credits
              </p>
              <h2 className="font-heading text-lg sm:text-xl font-semibold text-foreground">
                Cast &amp; Crew
              </h2>
            </div>

            <div className="flex items-center gap-2">
              {topCast.length > 4 && (
                <div className="hidden sm:flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => scrollCast("left")}
                    aria-label="Scroll cast left"
                    className="w-8 h-8 rounded-full bg-card cinema-surface-soft border-0 text-muted-foreground hover:text-primary grid place-items-center cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => scrollCast("right")}
                    aria-label="Scroll cast right"
                    className="w-8 h-8 rounded-full bg-card cinema-surface-soft border-0 text-muted-foreground hover:text-primary grid place-items-center cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              )}

              {(fullCast.length > 0 || fullCrew.length > 0) && (
                <button
                  type="button"
                  data-testid="view-all-cast-btn"
                  onClick={() => setIsCastModalOpen(true)}
                  className="min-h-[44px] sm:min-h-0 sm:h-8 px-3.5 rounded-full bg-card cinema-surface-soft border-0 hover:bg-secondary text-xs font-medium text-foreground inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Users className="w-3.5 h-3.5 text-primary" />
                  <span>View All Cast &amp; Crew</span>
                </button>
              )}
            </div>
          </div>

          {topCast.length > 0 && (
            <div
              ref={castScrollRef}
              className="flex gap-4 overflow-x-auto no-scrollbar pb-2 pt-1 scroll-smooth"
            >
              {topCast.map((actor, idx) => {
                const profileUrl = actor.profile_path
                  ? getTmdbImageUrl(actor.profile_path, "w185")
                  : null;
                const billing = String(idx + 1).padStart(2, "0");

                const cardInner = (
                  <TiltCard3D maxTilt={9} hoverScale={1.04} className="shrink-0 w-[132px] sm:w-[146px]">
                    <div className="group space-y-2.5 text-center">
                      <div className="relative aspect-square rounded-full overflow-hidden bg-elevated border-0 cinema-shape-disc-shadow">
                        <ProxiedImage
                          src={profileUrl}
                          alt={actor.name}
                          loading="lazy"
                          className="w-full h-full object-cover object-top group-hover:scale-[1.05] transition-transform duration-300"
                          fallback={
                            <div className="w-full h-full grid place-items-center text-muted-foreground">
                              <User className="w-6 h-6 opacity-40" />
                            </div>
                          }
                        />
                        <span className="absolute bottom-2 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-full bg-white/90 dark:bg-[#221A18]/90 text-[10px] font-semibold text-foreground tabular-nums shadow-sm">
                          {billing}
                        </span>
                      </div>
                      <div className="space-y-0.5 px-1">
                        <p className="text-xs sm:text-[13px] font-medium text-foreground group-hover:text-primary transition-colors truncate">
                          {actor.name}
                        </p>
                        {actor.character && (
                          <p className="text-[11px] text-muted-foreground truncate">
                            {actor.character}
                          </p>
                        )}
                      </div>
                    </div>
                  </TiltCard3D>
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
          )}

          {/* Grouped Crew Directory (Borderless Pill Directory) */}
          {groupedCrew.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-4 p-5 rounded-[24px] bg-card cinema-surface-soft">
              {groupedCrew.map((group) => (
                <div key={group.role} className="space-y-1">
                  <span className="text-[11px] uppercase tracking-[0.12em] text-muted-foreground block">
                    {group.role}
                  </span>
                  <div className="flex flex-wrap gap-x-2 gap-y-1 text-xs sm:text-sm">
                    {group.members.map((m, i) => (
                      <React.Fragment key={`${m.name}-${i}`}>
                        {m.id ? (
                          <Link
                            href={`/person/${m.id}`}
                            className="font-medium text-foreground hover:text-primary underline decoration-border underline-offset-4 transition-colors"
                          >
                            {m.name}
                          </Link>
                        ) : (
                          <span className="font-medium text-foreground">{m.name}</span>
                        )}
                        {i < group.members.length - 1 && (
                          <span className="text-muted-foreground">,</span>
                        )}
                      </React.Fragment>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* 5. More Like This Recommendations */}
      {recommendationsList.length > 0 && (
        <section aria-label="More Like This" className="space-y-4 pt-2 border-t border-border">
          <div className="space-y-0.5 pt-2">
            <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-primary">
              Related Cinema
            </p>
            <h2 className="font-heading text-lg sm:text-xl font-semibold text-foreground">
              More Like This
            </h2>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
            {recommendationsList.map((rec, idx) => {
              const rId = rec.tmdb_id || rec.id;
              return (
                <MoviePosterCard
                  key={rId}
                  movie={rec}
                  variant="grid"
                  index={idx}
                  isWatchlist={Boolean(watchlistMap[rId])}
                  isFavorite={Boolean(libraryMap[rId]?.is_favorite)}
                  onOpenDetail={onOpenMovie}
                  onToggleWatchlist={onToggleWatchlist}
                  onToggleFavorite={onToggleFavorite}
                />
              );
            })}
          </div>
        </section>
      )}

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
              <h1
                id="cast-crew-dialog-title"
                className="font-heading text-base sm:text-lg font-semibold truncate text-[#E9E7DE]"
              >
                {movie?.title}
              </h1>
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
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {fullCast.map((actor, idx) => {
                  const img = actor.profile_path
                    ? getTmdbImageUrl(actor.profile_path, "w185")
                    : null;
                  const rowContent = (
                    <div className="flex items-center gap-3 p-2.5 rounded-xl bg-[#171F1C] border border-[rgba(233,231,222,0.09)] hover:border-[#35D18A]/40 transition-colors">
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
                      key={`${actor.id}-${idx}`}
                      href={`/person/${actor.id}`}
                      onClick={() => castDialogRef.current?.close()}
                    >
                      {rowContent}
                    </Link>
                  ) : (
                    <div key={`${actor.name}-${idx}`}>{rowContent}</div>
                  );
                })}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {fullCrew.map((member, idx) => {
                  const item = (
                    <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#171F1C] border border-[rgba(233,231,222,0.09)] hover:border-[#35D18A]/40 transition-colors">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[#E9E7DE] truncate">
                          {member.name}
                        </p>
                        <p className="text-xs text-[#A6B2A8] truncate">
                          {member.job || member.department || "Crew"}
                        </p>
                      </div>
                    </div>
                  );

                  return member.id ? (
                    <Link
                      key={`${member.id}-${member.job}-${idx}`}
                      href={`/person/${member.id}`}
                      onClick={() => castDialogRef.current?.close()}
                    >
                      {item}
                    </Link>
                  ) : (
                    <div key={`${member.name}-${idx}`}>{item}</div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </dialog>
    </div>
  );
}
