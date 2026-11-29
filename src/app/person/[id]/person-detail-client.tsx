"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Calendar,
  Clapperboard,
  Film,
  MapPin,
  Sparkles,
  User,
} from "lucide-react";
import { MoviePosterCard } from "@/components/movie-poster-card";
import { useLibrary } from "@/lib/library-store";
import { getTmdbImageUrl } from "@/lib/image-util";
import { tmdbFetchPerson, type PersonProfileDetails } from "@/lib/tmdb-service";
import { formatYear, cn } from "@/lib/utils";
import type { Movie } from "@/types";

export default function PersonDetailClient({ id }: { id: string }) {
  const router = useRouter();
  const library = useLibrary();
  const personId = Number(id);

  const [person, setPerson] = React.useState<PersonProfileDetails | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [bioExpanded, setBioExpanded] = React.useState(false);
  const [roleFilter, setRoleFilter] = React.useState<"all" | "acting" | "crew">("all");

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
      const res = await tmdbFetchPerson(personId);
      if (cancelled) return;
      if (res.data) {
        setPerson(res.data);
      } else {
        setErrorMsg(res.error || "Unable to find this filmmaker or actor.");
      }
      setIsLoading(false);
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [personId]);

  const { hasActingCredits, hasCrewCredits } = React.useMemo(() => {
    const raw = person?.filmography || [];
    return {
      hasActingCredits: raw.some((item) => item.role_type === "cast" || Boolean(item.character)),
      hasCrewCredits: raw.some((item) => item.role_type === "crew" || Boolean(item.job)),
    };
  }, [person]);

  const filteredCredits = React.useMemo(() => {
    const raw = person?.filmography || [];
    const filtered = raw.filter((item) => {
      if (roleFilter === "acting") return item.role_type === "cast" || Boolean(item.character);
      if (roleFilter === "crew") return item.role_type === "crew" || Boolean(item.job);
      return true;
    });

    // Deduplicate same movie when user clicks "All"
    const seen = new Map<number, typeof raw[0]>();
    for (const item of filtered) {
      const mid = Number(item.tmdb_id || item.id);
      if (!mid) continue;
      if (!seen.has(mid)) {
        seen.set(mid, item);
      }
    }
    return Array.from(seen.values());
  }, [person, roleFilter]);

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
        <div className="w-14 h-14 mx-auto rounded-2xl bg-[#141622] grid place-items-center text-[#00D878]">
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
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#00D878] text-black text-xs font-semibold hover:bg-[#00B855] transition cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Go Back</span>
        </button>
      </div>
    );
  }

  const hasLongBio = (person.biography || "").length > 360;

  return (
    <div className="w-full max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-12 py-6 sm:py-8 pb-28 space-y-10">
      <div>
        <button
          type="button"
          onClick={() => router.back()}
          className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-secondary dark:bg-[#151722] hover:bg-accent text-foreground text-xs sm:text-sm font-medium transition cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4 text-[#00D878]" />
          <span>Back</span>
        </button>
      </div>

      {/* Header Biography Block */}
      <section className="flex flex-col md:flex-row gap-6 sm:gap-8 lg:gap-10 items-start">
        <div className="relative w-44 sm:w-56 md:w-64 aspect-[3/4] rounded-2xl overflow-hidden bg-[#141520] shrink-0 shadow-2xl shadow-black/60 mx-auto md:mx-0">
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
            <div className="w-full h-full grid place-items-center text-4xl font-heading font-bold text-[#00D878]/60">
              {person.name.slice(0, 2).toUpperCase()}
            </div>
          )}
        </div>

        <div className="flex-1 min-w-0 space-y-4 text-center md:text-left">
          <div className="flex flex-wrap items-center justify-center md:justify-start gap-2">
            {person.known_for_department && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#00D878]/15 text-[#00D878] text-xs font-semibold">
                <Clapperboard className="w-3.5 h-3.5" />
                <span>{person.known_for_department}</span>
              </span>
            )}
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-secondary dark:bg-white/[0.06] text-xs font-medium text-muted-foreground">
              <Film className="w-3.5 h-3.5 text-[#00D878]" />
              <span>{person.filmography?.length || 0} film credits</span>
            </span>
          </div>

          <h1 className="font-heading text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-foreground">
            {person.name}
          </h1>

          <div className="flex flex-wrap items-center justify-center md:justify-start gap-x-5 gap-y-2 text-xs sm:text-sm text-muted-foreground">
            {person.birthday && (
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-[#00D878]" />
                <span>
                  Born {person.birthday}
                  {person.deathday ? ` • Died ${person.deathday}` : ""}
                </span>
              </span>
            )}
            {person.place_of_birth && (
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-[#00D878]" />
                <span>{person.place_of_birth}</span>
              </span>
            )}
          </div>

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
                  className="text-xs font-semibold text-[#00D878] hover:underline cursor-pointer"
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

      {/* Known For Highlights */}
      {person.known_for && person.known_for.length > 0 && (
        <section aria-label="Known For" className="space-y-4">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#00D878]" />
            <h2 className="font-heading text-xl font-semibold text-foreground">
              Signature Works
            </h2>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4 sm:gap-5">
            {person.known_for.slice(0, 6).map((m, idx) => (
              <MoviePosterCard
                key={`kf-${m.tmdb_id || m.id}-${idx}`}
                movie={m}
                variant="grid"
                editorialDashboard={true}
                strictRatingSource={true}
                enableWatchedAction={true}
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
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-heading text-xl sm:text-2xl font-semibold text-foreground">
              Filmography
            </h2>
            <p className="text-xs sm:text-sm text-muted-foreground">
              Click any film to explore full details, save to your Watchlist, or log your rating.
            </p>
          </div>

          {hasActingCredits && hasCrewCredits && (
            <div className="inline-flex items-center gap-1.5 bg-secondary dark:bg-[#141622] p-1 rounded-full self-start">
              {(
                [
                  { id: "all", label: "All Credits" },
                  { id: "acting", label: "Acting" },
                  { id: "crew", label: "Directing & Crew" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  aria-pressed={roleFilter === tab.id}
                  onClick={() => setRoleFilter(tab.id)}
                  className={cn(
                    "min-h-[40px] sm:min-h-0 px-3.5 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer",
                    roleFilter === tab.id
                      ? "bg-[#00D878] text-black"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {filteredCredits.length === 0 ? (
          <div className="rounded-2xl bg-secondary/40 dark:bg-[#101118] py-12 text-center text-sm text-muted-foreground">
            No credits found in this category.
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4 sm:gap-5">
            {filteredCredits.slice(0, 48).map((item, idx) => (
              <MoviePosterCard
                key={`credit-${item.tmdb_id || item.id}-${idx}`}
                movie={item}
                variant="grid"
                editorialDashboard={true}
                strictRatingSource={true}
                enableWatchedAction={true}
                subLabel={
                  item.character
                    ? `as ${item.character}`
                    : item.job
                    ? item.job
                    : formatYear(item.release_date)
                }
                onOpenDetail={handleOpenMovie}
                onToggleWatchlist={handleToggleWatchlist}
                onToggleWatched={handleToggleWatched}
                onToggleFavorite={library.toggleFavorite}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
