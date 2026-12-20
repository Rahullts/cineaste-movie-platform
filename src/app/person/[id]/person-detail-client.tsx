"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  Clapperboard,
  Film,
  MapPin,
  Sparkles,
  Tv,
  User,
} from "lucide-react";
import { MoviePosterCard } from "@/components/movie-poster-card";
import { useLibrary } from "@/lib/library-store";
import { getTmdbImageUrl } from "@/lib/image-util";
import { tmdbFetchPerson, type PersonProfileDetails } from "@/lib/tmdb-service";
import type { PersonFilmCredit } from "@/lib/tmdb-credits";
import { formatYear, cn } from "@/lib/utils";
import type { Movie } from "@/types";

interface MergedCreditItem extends PersonFilmCredit {
  mergedLabels: string[];
}

function mergeCreditsByMovie(items: PersonFilmCredit[]): MergedCreditItem[] {
  const byMovieId = new Map<number, MergedCreditItem>();

  for (const item of items) {
    const mid = Number(item.tmdb_id || item.id);
    if (!mid) continue;

    const label =
      item.role_type === "cast"
        ? item.character
          ? `as ${item.character}`
          : "Acting"
        : item.job || item.department || "Crew";

    const existing = byMovieId.get(mid);
    if (existing) {
      if (label && !existing.mergedLabels.includes(label)) {
        existing.mergedLabels.push(label);
      }
      if (!existing.poster_path && item.poster_path) {
        existing.poster_path = item.poster_path;
      }
    } else {
      byMovieId.set(mid, {
        ...item,
        mergedLabels: label ? [label] : [],
      });
    }
  }

  return Array.from(byMovieId.values());
}

const DEPARTMENT_DISPLAY_ORDER = [
  "Directing",
  "Writing",
  "Camera",
  "Sound",
  "Production",
  "Editing",
  "Art",
  "Costume & Make-Up",
  "Visual Effects",
];

function formatIsoDateLong(raw?: string | null): string | null {
  if (!raw) return null;
  const iso = raw.trim().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return raw;
  const d = new Date(`${iso}T00:00:00`);
  if (isNaN(d.getTime())) return raw;
  return d.toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

function getFriendlyDepartmentLabel(dept: string): string {
  if (dept === "Directing") return "Directing";
  if (dept === "Writing") return "Writing";
  if (dept === "Camera") return "Cinematography & Camera";
  if (dept === "Sound") return "Music & Sound";
  if (dept === "Production") return "Production";
  if (dept === "Editing") return "Editing";
  if (dept === "Art") return "Production Design & Art";
  if (dept === "Costume & Make-Up") return "Costume & Make-Up";
  if (dept === "Visual Effects") return "Visual Effects";
  return dept;
}

export default function PersonDetailClient({ id }: { id: string }) {
  const router = useRouter();
  const library = useLibrary();
  const personId = Number(id);

  const [person, setPerson] = React.useState<PersonProfileDetails | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [bioExpanded, setBioExpanded] = React.useState(false);
  const [includeCombined, setIncludeCombined] = React.useState(false);
  const [roleFilter, setRoleFilter] = React.useState<string>("all");
  const [visibleLimit, setVisibleLimit] = React.useState(48);

  // Reset all state cleanly when switching between person IDs
  React.useEffect(() => {
    setPerson(null);
    setBioExpanded(false);
    setRoleFilter("all");
    setVisibleLimit(48);
    setIncludeCombined(false);
  }, [personId]);

  React.useEffect(() => {
    let cancelled = false;
    async function load() {
      if (!Number.isInteger(personId) || personId <= 0) {
        setErrorMsg("Invalid person identifier.");
        setIsLoading(false);
        return;
      }
      setIsLoading(true);
      setErrorMsg(null);
      const res = await tmdbFetchPerson(personId, { includeCombined });
      if (cancelled) return;
      if (res.data && Number(res.data.id) === personId) {
        setPerson(res.data);
      } else {
        setErrorMsg(res.error || "Unable to find this filmmaker or artist.");
      }
      setIsLoading(false);
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [personId, includeCombined]);

  const { castCredits, crewCredits, crewDepartments, defaultSelectedRole } = React.useMemo(() => {
    if (!person) {
      return {
        castCredits: [] as PersonFilmCredit[],
        crewCredits: [] as PersonFilmCredit[],
        crewDepartments: [] as string[],
        defaultSelectedRole: "all",
      };
    }

    const rawCast: PersonFilmCredit[] =
      Array.isArray(person.castCredits) && person.castCredits.length > 0
        ? person.castCredits
        : (person.filmography || []).filter(
            (item) => item.role_type === "cast" || (!item.job && Boolean(item.character))
          );

    const rawCrew: PersonFilmCredit[] =
      Array.isArray(person.crewCredits) && person.crewCredits.length > 0
        ? person.crewCredits
        : (person.filmography || []).filter(
            (item) => item.role_type === "crew" || Boolean(item.job)
          );

    const deptSet = new Set<string>();
    for (const c of rawCrew) {
      const d = (c.department || "").trim();
      if (d) deptSet.add(d);
    }

    const sortedDepts = Array.from(deptSet).sort((a, b) => {
      const ia = DEPARTMENT_DISPLAY_ORDER.indexOf(a);
      const ib = DEPARTMENT_DISPLAY_ORDER.indexOf(b);
      if (ia !== -1 && ib !== -1) return ia - ib;
      if (ia !== -1) return -1;
      if (ib !== -1) return 1;
      return a.localeCompare(b);
    });

    const knownDept = (person.known_for_department || "").trim();
    const preferred =
      knownDept === "Acting" && rawCast.length > 0
        ? "acting"
        : knownDept && sortedDepts.includes(knownDept)
        ? `dept:${knownDept}`
        : "all";

    return {
      castCredits: rawCast,
      crewCredits: rawCrew,
      crewDepartments: sortedDepts,
      defaultSelectedRole: preferred,
    };
  }, [person]);

  // Pre-select person's primary department tab cleanly when both cast & crew exist
  React.useEffect(() => {
    if (
      person &&
      roleFilter === "all" &&
      castCredits.length > 0 &&
      crewCredits.length > 0 &&
      defaultSelectedRole !== "all"
    ) {
      setRoleFilter(defaultSelectedRole);
    }
  }, [person?.id, castCredits.length, crewCredits.length, defaultSelectedRole]);

  const filterOptions = React.useMemo(() => {
    const opts: { id: string; label: string; count: number }[] = [];
    const hasBothCastAndCrew = castCredits.length > 0 && crewCredits.length > 0;
    const hasMultiDeptCrew = crewDepartments.length > 1;
    if (hasBothCastAndCrew || hasMultiDeptCrew) {
      opts.push({
        id: "all",
        label: "All Credits",
        count: mergeCreditsByMovie([...crewCredits, ...castCredits]).length,
      });
    }
    if (castCredits.length > 0) {
      opts.push({
        id: "acting",
        label: "Acting",
        count: mergeCreditsByMovie(castCredits).length,
      });
    }
    if (crewCredits.length > 0 && hasMultiDeptCrew) {
      opts.push({
        id: "crew",
        label: "All Crew",
        count: mergeCreditsByMovie(crewCredits).length,
      });
    }
    for (const dept of crewDepartments) {
      const subset = crewCredits.filter((c) => c.department === dept);
      if (subset.length > 0) {
        opts.push({
          id: `dept:${dept}`,
          label: getFriendlyDepartmentLabel(dept),
          count: mergeCreditsByMovie(subset).length,
        });
      }
    }
    return opts;
  }, [castCredits, crewCredits, crewDepartments]);

  const filteredCredits = React.useMemo(() => {
    let source: PersonFilmCredit[];
    if (roleFilter === "acting") {
      source = castCredits;
    } else if (roleFilter === "crew") {
      source = crewCredits;
    } else if (roleFilter.startsWith("dept:")) {
      const targetDept = roleFilter.slice(5);
      source = crewCredits.filter((c) => c.department === targetDept);
    } else {
      // Order known_for_department credits first so merged job labels prioritize primary role
      const knownDept = (person?.known_for_department || "").toLowerCase();
      if (knownDept === "acting") {
        source = [...castCredits, ...crewCredits];
      } else {
        const primaryCrew = crewCredits.filter(
          (c) => (c.department || "").toLowerCase() === knownDept
        );
        const otherCrew = crewCredits.filter(
          (c) => (c.department || "").toLowerCase() !== knownDept
        );
        source = [...primaryCrew, ...otherCrew, ...castCredits];
      }
    }
    return mergeCreditsByMovie(source);
  }, [roleFilter, castCredits, crewCredits, person?.known_for_department]);

  const handleOpenMovie = (m: Movie) => {
    const mid = Number(m.tmdb_id || m.id);
    if (mid) router.push(`/movie/${mid}`);
  };

  const handleToggleWatchlist = async (m: Movie) => {
    const mid = Number(m.tmdb_id || m.id);
    const existing = library.movies.find((x) => (x.tmdb_id || x.id) === mid);
    if (existing && (existing.status === "want" || existing.status === "watching")) {
      await library.removeFromWatchlist(mid);
    } else {
      await library.addToWatchlist({ ...m, status: "want" });
    }
  };

  const handleToggleWatched = async (m: Movie) => {
    const mid = Number(m.tmdb_id || m.id);
    const existing = library.movies.find((x) => (x.tmdb_id || x.id) === mid);
    if (existing?.status === "watched") {
      await library.updateStatus(mid, "want");
    } else {
      await library.markWatched(m);
    }
  };

  const portraitCandidates = React.useMemo(() => {
    if (!person?.profile_path) return [];
    return [
      getTmdbImageUrl(person.profile_path, "h632"),
      getTmdbImageUrl(person.profile_path, "original"),
      `https://image.tmdb.org/t/p/h632${person.profile_path.startsWith("/") ? person.profile_path : `/${person.profile_path}`}`,
    ].filter(Boolean) as string[];
  }, [person?.profile_path]);
  const [portraitIdx, setPortraitIdx] = React.useState(0);
  React.useEffect(() => {
    setPortraitIdx(0);
  }, [person?.profile_path]);
  const portraitUrl = portraitCandidates[portraitIdx] || null;

  if (isLoading) {
    return (
      <div className="w-full max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-12 py-8 animate-pulse space-y-8">
        <div className="w-24 h-9 rounded-full bg-white/10" />
        <div className="flex flex-col md:flex-row gap-8">
          <div className="w-48 sm:w-60 aspect-[3/4] rounded-2xl bg-white/10 shrink-0" />
          <div className="flex-1 space-y-4">
            <div className="h-10 w-72 rounded bg-white/10" />
            <div className="h-4 w-48 rounded bg-white/10" />
            <div className="h-24 w-full max-w-2xl rounded bg-white/10" />
          </div>
        </div>
      </div>
    );
  }

  if (errorMsg || !person) {
    return (
      <div className="w-full max-w-3xl mx-auto px-4 sm:px-6 py-20 text-center space-y-4">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-card cinema-surface-soft grid place-items-center text-primary">
          <User className="w-7 h-7" />
        </div>
        <h1 className="font-heading text-2xl font-bold text-foreground">
          {errorMsg || "Profile unavailable"}
        </h1>
        <p className="text-sm text-muted-foreground max-w-md mx-auto">
          We could not retrieve this person&apos;s filmography right now.
        </p>
        <button
          type="button"
          onClick={() => router.back()}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-primary text-primary-foreground text-xs font-semibold hover:brightness-110 transition cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Go Back</span>
        </button>
      </div>
    );
  }

  const hasLongBio = (person.biography || "").length > 360;
  const totalUniqueFilmCount = mergeCreditsByMovie([...crewCredits, ...castCredits]).length;
  const knownAliases = (person.also_known_as || []).filter(
    (aka) => aka && aka.trim() && aka.trim().toLowerCase() !== person.name.trim().toLowerCase()
  );

  return (
    <div className="w-full max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-12 py-6 sm:py-8 pb-28 space-y-10">
      <div>
        <button
          type="button"
          onClick={() => router.back()}
          className="min-h-[44px] sm:min-h-0 inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-secondary hover:bg-accent text-foreground text-xs sm:text-sm font-medium transition cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4 text-primary" />
          <span>Back</span>
        </button>
      </div>

      {/* Header Biography Block */}
      <section className="flex flex-col md:flex-row gap-6 sm:gap-8 lg:gap-10 items-start">
        <div className="relative w-44 sm:w-56 md:w-64 aspect-[3/4] rounded-2xl overflow-hidden bg-elevated shrink-0 shadow-2xl shadow-black/60 mx-auto md:mx-0">
          {portraitUrl ? (
            <img
              src={portraitUrl}
              alt={person.name}
              loading="eager"
              fetchPriority="high"
              onError={() => {
                if (portraitIdx < portraitCandidates.length - 1) {
                  setPortraitIdx((i) => i + 1);
                }
              }}
              className="w-full h-full object-cover object-top"
            />
          ) : (
            <div className="w-full h-full grid place-items-center text-4xl font-heading font-bold text-primary/70">
              {person.name.slice(0, 2).toUpperCase()}
            </div>
          )}
        </div>

        <div className="flex-1 min-w-0 space-y-4 text-center md:text-left">
          <div className="flex flex-wrap items-center justify-center md:justify-start gap-2">
            {person.known_for_department && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary/15 text-primary text-xs font-semibold">
                <Clapperboard className="w-3.5 h-3.5" />
                <span>{person.known_for_department}</span>
              </span>
            )}
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-secondary text-xs font-medium text-muted-foreground">
              <Film className="w-3.5 h-3.5 text-primary" />
              <span>{totalUniqueFilmCount} film credits</span>
            </span>
          </div>

          <h1 className="font-heading text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-foreground">
            {person.name}
          </h1>

          <div className="flex flex-wrap items-center justify-center md:justify-start gap-x-5 gap-y-2 text-xs sm:text-sm text-muted-foreground">
            {person.birthday && (
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-primary" />
                <span>
                  Born {formatIsoDateLong(person.birthday)}
                  {person.deathday ? ` • Died ${formatIsoDateLong(person.deathday)}` : ""}
                </span>
              </span>
            )}
            {person.place_of_birth && (
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-primary" />
                <span>{person.place_of_birth}</span>
              </span>
            )}
          </div>

          {knownAliases.length > 0 && (
            <p className="text-xs text-muted-foreground">
              <span className="uppercase tracking-[0.12em] font-medium text-foreground/70 mr-1.5">
                Also credited as:
              </span>
              <span>{knownAliases.slice(0, 4).join(" • ")}</span>
            </p>
          )}

          {person.biography ? (
            <div className="max-w-3xl space-y-2 pt-1">
              <p
                className={cn(
                  "text-sm sm:text-[15px] leading-relaxed text-foreground/85 whitespace-pre-line",
                  !bioExpanded && hasLongBio && "line-clamp-5"
                )}
              >
                {person.biography}
              </p>
              {hasLongBio && (
                <button
                  type="button"
                  onClick={() => setBioExpanded((prev) => !prev)}
                  className="text-xs font-semibold text-primary hover:underline cursor-pointer"
                >
                  {bioExpanded ? "Show less" : "Read full biography"}
                </button>
              )}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              No biography metadata available from TMDB for this filmmaker or artist.
            </p>
          )}
        </div>
      </section>

      {/* Honest upstream status banner if non-acting crew credits require server TMDB_API_KEY */}
      {person.creditsMeta?.notice && (
        <div
          role="status"
          data-testid="person-crew-notice"
          className="rounded-2xl bg-card cinema-surface-soft px-4 py-3.5 flex items-start gap-3 text-xs sm:text-sm text-muted-foreground"
        >
          <AlertCircle className="w-4 h-4 text-primary shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <p className="text-foreground font-medium">
              Partial {person.known_for_department || "Crew"} filmography
            </p>
            <p className="text-xs leading-relaxed">
              {person.creditsMeta.notice}
            </p>
          </div>
        </div>
      )}

      {/* Known For Highlights (Strictly department-matched, never documentary "Self" clips for directors/composers) */}
      {person.known_for && person.known_for.length > 0 && (
        <section aria-label="Known For" className="space-y-4">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-primary" />
            <h2 className="font-heading text-xl font-semibold text-foreground">
              Signature Works
            </h2>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4 sm:gap-5">
            {person.known_for.slice(0, 6).map((m, idx) => (
              <MoviePosterCard
                key={`kf-${m.tmdb_id || m.id}-${idx}`}
                movie={m}
                index={idx}
                prioritize={true}
                variant="grid"
                editorialDashboard={true}
                strictRatingSource={true}
                enableWatchedAction={true}
                subLabel={
                  m.job
                    ? m.job
                    : m.character
                    ? `as ${m.character}`
                    : formatYear(m.release_date)
                }
                onOpenDetail={handleOpenMovie}
                onToggleWatchlist={handleToggleWatchlist}
                onToggleWatched={handleToggleWatched}
                onToggleFavorite={library.toggleFavorite}
              />
            ))}
          </div>
        </section>
      )}

      {/* Full Filmography */}
      <section aria-label="Complete Filmography" className="space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h2 className="font-heading text-xl sm:text-2xl font-semibold text-foreground">
              Filmography
            </h2>
            <p className="text-xs sm:text-sm text-muted-foreground">
              Verified credits from the film catalog.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {person.creditsMeta?.combinedCreditsSupported && (
              <button
                type="button"
                aria-pressed={includeCombined}
                onClick={() => setIncludeCombined((v) => !v)}
                className={cn(
                  "min-h-[40px] sm:min-h-0 px-3.5 py-1.5 rounded-full text-xs font-medium inline-flex items-center gap-1.5 transition cursor-pointer",
                  includeCombined
                    ? "bg-primary/15 text-primary ring-1 ring-primary/40"
                    : "bg-secondary text-muted-foreground hover:text-foreground"
                )}
              >
                <Tv className="w-3.5 h-3.5" />
                <span>{includeCombined ? "Movies + TV" : "Movies Only"}</span>
              </button>
            )}

            {filterOptions.length > 1 && (
              <div
                role="tablist"
                aria-label="Filter filmography by department"
                className="flex items-center gap-1.5 overflow-x-auto no-scrollbar bg-card cinema-surface-soft p-1 rounded-full max-w-full"
              >
                {filterOptions.map((tab) => {
                  const selected = roleFilter === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      onClick={() => {
                        setRoleFilter(tab.id);
                        setVisibleLimit(48);
                      }}
                      className={cn(
                        "relative shrink-0 min-h-[40px] sm:min-h-0 px-3.5 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer whitespace-nowrap",
                        selected
                          ? "bg-primary text-primary-foreground shadow-sm after:content-[''] after:absolute after:inset-x-3.5 after:bottom-0.5 after:border-b-2 after:border-current"
                          : "text-muted-foreground hover:text-foreground"
                      )}
                    >
                      <span>{tab.label}</span>
                      <span className="ml-1.5 opacity-75 tabular-nums">({tab.count})</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {filteredCredits.length === 0 ? (
          <div className="rounded-2xl bg-card cinema-surface-soft py-12 px-4 text-center text-sm text-muted-foreground">
            {person.creditsMeta?.notice
              ? "No credits available in this category without a server TMDB API key."
              : "No credits found in this category."}
          </div>
        ) : (
          <div className="space-y-6">
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4 sm:gap-5">
              {filteredCredits.slice(0, visibleLimit).map((item, idx) => {
                const roleLabel =
                  item.mergedLabels.length > 0
                    ? item.mergedLabels.slice(0, 2).join(" • ")
                    : formatYear(item.release_date);

                return (
                  <MoviePosterCard
                    key={`credit-${roleFilter}-${item.tmdb_id || item.id}-${idx}`}
                    movie={item}
                    variant="grid"
                    editorialDashboard={true}
                    strictRatingSource={true}
                    enableWatchedAction={true}
                    subLabel={roleLabel}
                    onOpenDetail={handleOpenMovie}
                    onToggleWatchlist={handleToggleWatchlist}
                    onToggleWatched={handleToggleWatched}
                    onToggleFavorite={library.toggleFavorite}
                  />
                );
              })}
            </div>

            {visibleLimit < filteredCredits.length && (
              <div className="flex justify-center">
                <button
                  type="button"
                  onClick={() => setVisibleLimit((n) => n + 48)}
                  className="min-h-[44px] sm:min-h-0 px-6 py-2 rounded-full bg-secondary hover:bg-accent text-xs sm:text-sm font-semibold text-foreground transition cursor-pointer"
                >
                  Show More Credits ({filteredCredits.length - visibleLimit} remaining)
                </button>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
