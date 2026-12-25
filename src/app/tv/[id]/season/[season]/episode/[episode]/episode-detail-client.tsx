"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Clock,
  RotateCcw,
  Star,
  Tv,
  User,
} from "lucide-react";
import {
  tmdbFetchTvDetails,
  tmdbFetchTvEpisode,
  tmdbFetchTvSeason,
  type TvEpisodeDetailsPayload,
  type TvEpisodePersonCredit,
  type TvSeriesDetailsPayload,
} from "@/lib/tmdb-service";
import { useEpisodeProgress } from "@/lib/episode-progress";
import { cn } from "@/lib/utils";
import type { TvSeasonDetail } from "@/types";

function tmdbImg(path?: string | null, size: "w185" | "w342" | "w500" | "w780" | "w1280" = "w780"): string | null {
  if (!path || typeof path !== "string") return null;
  const clean = path.trim();
  if (!clean) return null;
  if (clean.startsWith("http://") || clean.startsWith("https://")) return clean;
  return `https://image.tmdb.org/t/p/${size}${clean.startsWith("/") ? "" : "/"}${clean}`;
}

function formatDate(dateStr?: string | null): string | null {
  if (!dateStr) return null;
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

function PersonRow({
  person,
  subtitle,
}: {
  person: TvEpisodePersonCredit;
  subtitle?: string;
}) {
  const portrait = tmdbImg(person.profile_path, "w185");
  const content = (
    <div className="group flex items-center gap-3 rounded-2xl bg-card hover:bg-elevated p-3 transition-colors min-w-0">
      <div className="w-12 h-12 rounded-xl overflow-hidden bg-elevated shrink-0 grid place-items-center text-muted-foreground">
        {portrait ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={portrait}
            alt={person.name}
            loading="lazy"
            className="w-full h-full object-cover object-top transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <User className="w-5 h-5 opacity-50" />
        )}
      </div>
      <div className="min-w-0 flex-1">
        <div className="text-sm font-semibold text-foreground group-hover:text-brand transition-colors truncate">
          {person.name}
        </div>
        {subtitle && (
          <div className="text-xs text-muted-foreground truncate mt-0.5">{subtitle}</div>
        )}
      </div>
    </div>
  );

  return person.id ? <Link href={`/person/${person.id}`}>{content}</Link> : content;
}

export default function EpisodeDetailClient({
  id,
  season,
  episode,
}: {
  id: string;
  season: string;
  episode: string;
}) {
  const tvId = Number(id);
  const seasonNum = Number(season);
  const episodeNum = Number(episode);
  const episodeProgress = useEpisodeProgress();

  const [ep, setEp] = React.useState<TvEpisodeDetailsPayload | null>(null);
  const [series, setSeries] = React.useState<TvSeriesDetailsPayload | null>(null);
  const [seasonDetail, setSeasonDetail] = React.useState<TvSeasonDetail | null>(null);
  const [prevSeasonLastEp, setPrevSeasonLastEp] = React.useState<{ season: number; episode: number; name: string } | null>(null);
  const [nextSeasonFirstEp, setNextSeasonFirstEp] = React.useState<{ season: number; episode: number; name: string } | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = React.useState(0);

  React.useEffect(() => {
    let cancelled = false;
    setPrevSeasonLastEp(null);
    setNextSeasonFirstEp(null);

    if (
      !Number.isInteger(tvId) ||
      tvId <= 0 ||
      !Number.isInteger(seasonNum) ||
      seasonNum < 0 ||
      !Number.isInteger(episodeNum) ||
      episodeNum < 1
    ) {
      setError("Invalid TV episode URL parameters.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    Promise.all([
      tmdbFetchTvEpisode(tvId, seasonNum, episodeNum),
      tmdbFetchTvDetails(tvId),
      tmdbFetchTvSeason(tvId, seasonNum),
    ]).then(async ([epRes, seriesRes, seasonRes]) => {
      if (cancelled) return;
      if (!epRes.data) {
        setError(epRes.error || "Unable to load episode details from TMDB.");
        setLoading(false);
        return;
      }

      setEp(epRes.data);
      if (seriesRes.data) setSeries(seriesRes.data);
      if (seasonRes.data) setSeasonDetail(seasonRes.data);
      setLoading(false);

      // Resolve cross-season Previous / Next links cleanly
      const orderedSeasons = (seriesRes.data?.seasons || [])
        .filter((s) => s.episode_count > 0 && s.season_number >= 1)
        .sort((a, b) => a.season_number - b.season_number);
      const curSIdx = orderedSeasons.findIndex((s) => s.season_number === seasonNum);
      const epsInCur = seasonRes.data?.episodes || [];
      const curEIdx = epsInCur.findIndex((e) => e.episode_number === episodeNum);

      if (curEIdx === 0 && curSIdx > 0) {
        const prevS = orderedSeasons[curSIdx - 1];
        const prevRes = await tmdbFetchTvSeason(tvId, prevS.season_number);
        const last = prevRes.data?.episodes?.[prevRes.data.episodes.length - 1];
        if (!cancelled && last) {
          setPrevSeasonLastEp({
            season: prevS.season_number,
            episode: last.episode_number,
            name: last.name,
          });
        }
      }

      if (curEIdx === epsInCur.length - 1 && curSIdx >= 0 && curSIdx < orderedSeasons.length - 1) {
        const nextS = orderedSeasons[curSIdx + 1];
        const nextRes = await tmdbFetchTvSeason(tvId, nextS.season_number);
        const first = nextRes.data?.episodes?.[0];
        if (!cancelled && first) {
          setNextSeasonFirstEp({
            season: nextS.season_number,
            episode: first.episode_number,
            name: first.name,
          });
        }
      }
    });

    return () => {
      cancelled = true;
    };
  }, [tvId, seasonNum, episodeNum, reloadNonce]);

  const { prevEp, nextEp } = React.useMemo(() => {
    const eps = seasonDetail?.episodes || [];
    const idx = eps.findIndex((e) => e.episode_number === episodeNum);
    const prev =
      idx > 0
        ? {
            season: eps[idx - 1].season_number,
            episode: eps[idx - 1].episode_number,
            name: eps[idx - 1].name,
          }
        : prevSeasonLastEp;
    const next =
      idx >= 0 && idx < eps.length - 1
        ? {
            season: eps[idx + 1].season_number,
            episode: eps[idx + 1].episode_number,
            name: eps[idx + 1].name,
          }
        : nextSeasonFirstEp;
    return { prevEp: prev, nextEp: next };
  }, [seasonDetail, episodeNum, prevSeasonLastEp, nextSeasonFirstEp]);

  const watched = ep ? episodeProgress.isWatched(tvId, ep.season_number, ep.episode_number) : false;

  const directors = React.useMemo(
    () =>
      (ep?.crew || []).filter((c) =>
        /^(director|co-director|series director)$/i.test((c.job || "").trim())
      ),
    [ep?.crew]
  );
  const writers = React.useMemo(
    () =>
      (ep?.crew || []).filter((c) =>
        /writer|teleplay|screenplay|story/i.test(c.job || "")
      ),
    [ep?.crew]
  );

  if (loading) {
    return (
      <div className="max-w-[1280px] mx-auto px-5 sm:px-10 pt-24 pb-20 space-y-8 animate-pulse">
        <div className="h-8 w-44 rounded-full bg-card" />
        <div className="w-full aspect-video max-h-[500px] rounded-3xl bg-card" />
        <div className="space-y-3 max-w-2xl">
          <div className="h-10 w-3/4 rounded-xl bg-card" />
          <div className="h-4 w-full rounded bg-card" />
          <div className="h-4 w-2/3 rounded bg-card" />
        </div>
      </div>
    );
  }

  if (error || !ep) {
    return (
      <div className="max-w-xl mx-auto px-5 py-28 text-center space-y-5">
        <div className="w-12 h-12 rounded-2xl bg-card grid place-items-center mx-auto text-muted-foreground">
          <AlertCircle className="w-5 h-5" />
        </div>
        <h1 className="font-heading text-2xl font-bold text-foreground">
          Episode Unavailable
        </h1>
        <p className="text-sm text-muted-foreground leading-relaxed">
          {error || "This episode could not be retrieved from TMDB."}
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => setReloadNonce((n) => n + 1)}
            className="h-9 px-4 rounded-full bg-foreground text-background text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Retry
          </button>
          <Link
            href={tvId > 0 ? `/tv/${tvId}#seasons` : "/discover"}
            className="h-9 px-4 rounded-full bg-card text-xs font-medium text-foreground inline-flex items-center gap-1.5"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Series
          </Link>
        </div>
      </div>
    );
  }

  const heroStill = tmdbImg(ep.still_path, "w1280");
  const airDateText = formatDate(ep.air_date);
  const seasonNums = (seasonDetail?.episodes || []).map((e) => e.episode_number);
  const seasonWatchedCount = episodeProgress.countSeasonWatched(tvId, ep.season_number, seasonNums);
  const seasonPct =
    seasonNums.length > 0 ? Math.round((seasonWatchedCount / seasonNums.length) * 100) : 0;

  return (
    <div className="w-full min-w-0 overflow-x-clip pb-20">
      {/* Episode Hero Still (Unclipped, Real TMDB Episode Still) */}
      <section className="relative w-full pt-20 sm:pt-24 pb-10 sm:pb-12 overflow-x-clip bg-background">
        <div className="absolute inset-0 overflow-hidden pointer-events-none select-none">
          {heroStill && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={heroStill}
              alt=""
              loading="eager"
              fetchPriority="high"
              className="w-full h-full object-cover object-center opacity-45 blur-[2px] scale-[1.03]"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-background via-background/85 to-background/60" />
        </div>

        <div className="relative z-10 max-w-[1280px] mx-auto px-5 sm:px-10 space-y-6">
          {/* Breadcrumb Navigation */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <Link
                href={`/tv/${tvId}#seasons`}
                className="inline-flex items-center gap-1.5 h-9 px-4 rounded-full bg-card/85 hover:bg-elevated backdrop-blur-xl text-foreground font-medium transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>{series?.title || "Back to Series"}</span>
              </Link>
              <Link
                href={`/tv/${tvId}?season=${ep.season_number}#seasons`}
                className="inline-flex items-center h-9 px-3.5 rounded-full bg-card/70 hover:bg-elevated text-muted-foreground hover:text-foreground transition-colors tabular-nums"
              >
                Season {ep.season_number}
              </Link>
            </div>

            <button
              type="button"
              data-testid="episode-watched-btn"
              onClick={() => episodeProgress.toggleEpisode(tvId, ep.season_number, ep.episode_number)}
              aria-pressed={watched}
              className={cn(
                "inline-flex items-center gap-2 h-9 px-4 rounded-full text-xs font-semibold transition-colors cursor-pointer",
                watched
                  ? "bg-brand text-[#050608]"
                  : "bg-card/90 hover:bg-elevated text-foreground backdrop-blur-xl"
              )}
            >
              {watched ? <CheckCircle2 className="w-4 h-4" /> : <Circle className="w-4 h-4" />}
              <span>{watched ? "Watched" : "Mark Episode Watched"}</span>
            </button>
          </div>

          {/* 12-Col Episode Header Stage */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 lg:gap-10 items-center">
            <div className="lg:col-span-7">
              <div className="aspect-video w-full rounded-2xl overflow-hidden bg-elevated shadow-[0_24px_64px_-16px_rgba(0,0,0,0.85)] grid place-items-center">
                {heroStill ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={heroStill}
                    alt={`${series?.title || "Series"} S${ep.season_number}E${ep.episode_number}: ${ep.name}`}
                    loading="eager"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <Tv className="w-10 h-10 text-muted-foreground/40" />
                )}
              </div>
            </div>

            <div className="lg:col-span-5 space-y-4 min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-xs font-mono uppercase tracking-[0.18em] text-brand tabular-nums">
                <span>
                  Season {ep.season_number} &middot; Episode {ep.episode_number}
                </span>
                {series?.title && (
                  <>
                    <span className="text-muted-foreground">&middot;</span>
                    <Link
                      href={`/tv/${tvId}`}
                      className="text-muted-foreground hover:text-foreground transition-colors"
                    >
                      {series.title}
                    </Link>
                  </>
                )}
              </div>

              <h1 className="font-heading text-3xl sm:text-4xl font-bold tracking-tight text-foreground leading-[1.1] break-words">
                {ep.name}
              </h1>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs sm:text-sm text-muted-foreground tabular-nums">
                {airDateText && (
                  <span className="inline-flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5" />
                    <span>{airDateText}</span>
                  </span>
                )}
                {typeof ep.runtime === "number" && ep.runtime > 0 && (
                  <span className="inline-flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5" />
                    <span>{ep.runtime} min</span>
                  </span>
                )}
              </div>

              {/* Episode Rating (TMDB episode score + exact vote count) */}
              {typeof ep.vote_average === "number" && ep.vote_average > 0 && (
                <div className="inline-flex items-center gap-3 rounded-2xl bg-card px-4 py-3 tabular-nums">
                  <Star className="w-5 h-5 text-[#F5B942] fill-current shrink-0" />
                  <div>
                    <div className="flex items-baseline gap-1.5">
                      <span className="font-heading text-xl font-bold text-foreground">
                        {ep.vote_average.toFixed(1)}
                      </span>
                      <span className="text-xs text-muted-foreground">/10</span>
                      <span className="text-[10px] font-mono uppercase tracking-[0.14em] text-muted-foreground ml-1">
                        TMDB Episode Score
                      </span>
                    </div>
                    {ep.vote_count > 0 && (
                      <div className="text-[11px] text-muted-foreground">
                        {ep.vote_count.toLocaleString()} votes
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Season Progress Bar */}
              {seasonNums.length > 0 && (
                <div className="space-y-1.5 pt-1 max-w-xs">
                  <div className="flex items-center justify-between text-[11px] text-muted-foreground tabular-nums">
                    <span>Season {ep.season_number} Progress</span>
                    <span className="text-foreground font-semibold">
                      {seasonWatchedCount}/{seasonNums.length} watched
                    </span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-card overflow-hidden">
                    <div
                      className="h-full rounded-full bg-brand transition-all duration-300"
                      style={{ width: `${seasonPct}%` }}
                    />
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Main Content */}
      <div className="max-w-[1280px] mx-auto px-5 sm:px-10 space-y-14 pt-6">
        {/* Full Episode Overview */}
        <section aria-label="Episode Synopsis" className="max-w-3xl space-y-3">
          <div className="text-[11px] tracking-[0.14em] uppercase text-muted-foreground flex items-center gap-3">
            <span className="text-brand font-semibold">01</span>
            <span>SYNOPSIS</span>
          </div>
          <p className="text-sm sm:text-base text-foreground/90 leading-relaxed break-words">
            {ep.overview || "No episode overview has been published on TMDB for this episode yet."}
          </p>
        </section>

        {/* Director & Writer Credits */}
        {(directors.length > 0 || writers.length > 0) && (
          <section aria-label="Episode Credits" className="space-y-5">
            <div className="text-[11px] tracking-[0.14em] uppercase text-muted-foreground flex items-center gap-3">
              <span className="text-brand font-semibold">02</span>
              <span>DIRECTOR &amp; WRITERS</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {directors.length > 0 && (
                <div className="space-y-3">
                  <h2 className="font-heading text-lg font-semibold text-foreground">
                    Directed by
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {directors.map((p, idx) => (
                      <PersonRow key={`dir-${p.id}-${idx}`} person={p} subtitle={p.job} />
                    ))}
                  </div>
                </div>
              )}
              {writers.length > 0 && (
                <div className="space-y-3">
                  <h2 className="font-heading text-lg font-semibold text-foreground">
                    Written by
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {writers.map((p, idx) => (
                      <PersonRow key={`wri-${p.id}-${idx}`} person={p} subtitle={p.job} />
                    ))}
                  </div>
                </div>
              )}
            </div>
          </section>
        )}

        {/* Guest Stars (Strictly Episode-Level TMDB Data) */}
        {ep.guest_stars.length > 0 && (
          <section aria-label="Guest Stars" className="space-y-5">
            <div className="text-[11px] tracking-[0.14em] uppercase text-muted-foreground flex items-center gap-3">
              <span className="text-brand font-semibold">03</span>
              <span>GUEST STARS ({ep.guest_stars.length})</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
              {ep.guest_stars.map((p, idx) => (
                <PersonRow
                  key={`gs-${p.id}-${idx}`}
                  person={p}
                  subtitle={p.character ? `as ${p.character}` : "Guest Star"}
                />
              ))}
            </div>
          </section>
        )}

        {/* Episode Cast (Strictly Episode-Level TMDB Credits — Never Series-Level Fallback) */}
        {ep.cast.length > 0 && (
          <section aria-label="Episode Cast" className="space-y-5">
            <div className="text-[11px] tracking-[0.14em] uppercase text-muted-foreground flex items-center gap-3">
              <span className="text-brand font-semibold">04</span>
              <span>EPISODE CAST ({ep.cast.length})</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
              {ep.cast.slice(0, 16).map((p, idx) => (
                <PersonRow
                  key={`cast-${p.id}-${idx}`}
                  person={p}
                  subtitle={p.character ? `as ${p.character}` : "Cast"}
                />
              ))}
            </div>
          </section>
        )}

        {/* Episode Stills Gallery */}
        {ep.stills.length > 1 && (
          <section aria-label="Episode Stills" className="space-y-5">
            <div className="text-[11px] tracking-[0.14em] uppercase text-muted-foreground flex items-center gap-3">
              <span className="text-brand font-semibold">05</span>
              <span>EPISODE STILLS</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {ep.stills.map((path, idx) => {
                const src = tmdbImg(path, "w780");
                if (!src) return null;
                return (
                  <div
                    key={`${path}-${idx}`}
                    className="aspect-video rounded-2xl overflow-hidden bg-elevated"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={src}
                      alt={`${ep.name} still ${idx + 1}`}
                      loading="lazy"
                      className="w-full h-full object-cover"
                    />
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Previous / Next Episode Navigation */}
        <nav
          aria-label="Episode Navigation"
          className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4"
        >
          {prevEp ? (
            <Link
              href={`/tv/${tvId}/season/${prevEp.season}/episode/${prevEp.episode}`}
              className="group flex items-center gap-3.5 rounded-2xl bg-card hover:bg-elevated p-5 transition-colors min-w-0"
            >
              <ChevronLeft className="w-5 h-5 text-muted-foreground group-hover:text-brand shrink-0 transition-colors" />
              <div className="min-w-0">
                <div className="text-[10px] font-mono uppercase tracking-[0.16em] text-muted-foreground">
                  Previous Episode &middot; S{prevEp.season}E{String(prevEp.episode).padStart(2, "0")}
                </div>
                <div className="text-sm sm:text-base font-semibold text-foreground group-hover:text-brand truncate mt-0.5 transition-colors">
                  {prevEp.name}
                </div>
              </div>
            </Link>
          ) : (
            <div />
          )}

          {nextEp && (
            <Link
              href={`/tv/${tvId}/season/${nextEp.season}/episode/${nextEp.episode}`}
              className="group flex items-center justify-end gap-3.5 rounded-2xl bg-card hover:bg-elevated p-5 transition-colors text-right min-w-0"
            >
              <div className="min-w-0">
                <div className="text-[10px] font-mono uppercase tracking-[0.16em] text-muted-foreground">
                  Next Episode &middot; S{nextEp.season}E{String(nextEp.episode).padStart(2, "0")}
                </div>
                <div className="text-sm sm:text-base font-semibold text-foreground group-hover:text-brand truncate mt-0.5 transition-colors">
                  {nextEp.name}
                </div>
              </div>
              <ChevronRight className="w-5 h-5 text-muted-foreground group-hover:text-brand shrink-0 transition-colors" />
            </Link>
          )}
        </nav>

        {/* Footer Return Link */}
        <div className="pt-2">
          <Link
            href={`/tv/${tvId}#seasons`}
            className="inline-flex items-center gap-2 text-xs font-semibold text-muted-foreground hover:text-foreground transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>View all seasons &amp; episodes of {series?.title || "this series"}</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
