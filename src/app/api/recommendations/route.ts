import { NextResponse } from "next/server";
import {
  getDiscoverRecommendations,
  getMarketSnapshot,
  getMovieRecommendations,
} from "@/lib/recommendation-server";
import type { UserBehaviorSignals } from "@/lib/recommendation-engine";

export const dynamic = "force-dynamic";

function sanitizeUserSignals(raw: any): UserBehaviorSignals | null {
  if (!raw || typeof raw !== "object") return null;
  const arrStr = (v: unknown, max = 60): string[] =>
    Array.isArray(v)
      ? v.filter((x): x is string => typeof x === "string" && x.length <= 64).slice(0, max)
      : [];
  const arrNum = (v: unknown, max = 40): number[] =>
    Array.isArray(v)
      ? v.map(Number).filter((n) => Number.isInteger(n) && n > 0).slice(0, max)
      : [];

  const genreAffinities: Record<number, number> = {};
  if (raw.genreAffinities && typeof raw.genreAffinities === "object") {
    for (const [k, v] of Object.entries(raw.genreAffinities).slice(0, 25)) {
      const gid = Number(k);
      const val = Number(v);
      if (Number.isInteger(gid) && Number.isFinite(val)) {
        genreAffinities[gid] = Math.max(-50, Math.min(100, val));
      }
    }
  }

  const languageAffinities: Record<string, number> = {};
  if (raw.languageAffinities && typeof raw.languageAffinities === "object") {
    for (const [k, v] of Object.entries(raw.languageAffinities).slice(0, 20)) {
      const val = Number(v);
      if (typeof k === "string" && k.length <= 8 && Number.isFinite(val)) {
        languageAffinities[k.toLowerCase()] = Math.max(-50, Math.min(100, val));
      }
    }
  }

  const detailVisitCounts: Record<string, number> = {};
  if (raw.detailVisitCounts && typeof raw.detailVisitCounts === "object") {
    for (const [k, v] of Object.entries(raw.detailVisitCounts).slice(0, 80)) {
      const val = Number(v);
      if (typeof k === "string" && k.length <= 32 && Number.isFinite(val) && val > 0) {
        detailVisitCounts[k] = Math.min(99, Math.round(val));
      }
    }
  }

  const ratingMap: Record<string, number> = {};
  if (raw.ratingMap && typeof raw.ratingMap === "object") {
    for (const [k, v] of Object.entries(raw.ratingMap).slice(0, 120)) {
      const val = Number(v);
      if (typeof k === "string" && k.length <= 32 && Number.isFinite(val) && val > 0 && val <= 10) {
        ratingMap[k] = val;
      }
    }
  }

  const watchRegion =
    typeof raw.watchRegion === "string" && /^[A-Za-z]{2}$/.test(raw.watchRegion)
      ? raw.watchRegion.toUpperCase()
      : "IN";

  return {
    preferredLanguages: arrStr(raw.preferredLanguages, 15),
    preferredGenres: Array.isArray(raw.preferredGenres) ? raw.preferredGenres.slice(0, 20) : [],
    watchedKeys: arrStr(raw.watchedKeys, 120),
    watchlistKeys: arrStr(raw.watchlistKeys, 120),
    favoriteKeys: arrStr(raw.favoriteKeys, 80),
    trailerKeys: arrStr(raw.trailerKeys, 60),
    searchTerms: arrStr(raw.searchTerms, 25),
    dismissedKeys: arrStr(raw.dismissedKeys, 120),
    detailVisitCounts,
    genreAffinities,
    languageAffinities,
    directorIds: arrNum(raw.directorIds, 25),
    composerIds: arrNum(raw.composerIds, 25),
    actorIds: arrNum(raw.actorIds, 30),
    ratingMap,
    watchRegion,
  };
}

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const mode = url.searchParams.get("mode") || "market";
    if (mode !== "market") {
      return NextResponse.json({ error: `Unsupported GET mode: ${mode}` }, { status: 400 });
    }
    const regionParam = url.searchParams.get("region") || "IN";
    const snapshot = await getMarketSnapshot(regionParam);
    return NextResponse.json(
      {
        watchRegion: snapshot.watchRegion,
        refreshedForDate: snapshot.refreshedForDate,
        refreshPolicy: "Daily YYYY-MM-DD rollover + 6h server cache TTL",
        hasViewershipData: false,
        sourcesAvailable: snapshot.sourcesAvailable,
        ottProvidersChecked: snapshot.ottProvidersChecked,
        releasedCount: snapshot.releasedCandidates.length,
        upcomingCount: snapshot.upcomingCandidates.length,
        trendingSample: snapshot.releasedCandidates
          .filter((c) => c._market?.trendingDay || c._market?.trendingWeek)
          .slice(0, 10)
          .map((c) => ({
            id: c.tmdb_id || c.id,
            media_type: c.media_type,
            title: c.title,
            language: c.original_language,
            release_date: c.release_date,
            popularity: c.popularity,
            vote_average: c.vote_average,
            vote_count: c.vote_count,
            trendingDay: Boolean(c._market?.trendingDay),
            trendingWeek: Boolean(c._market?.trendingWeek),
            ottProviders: c._market?.ottProviders || [],
            digitalReleaseDate: c._market?.digitalReleaseDate || null,
          })),
        recentOttSample: snapshot.releasedCandidates
          .filter((c) => c._market?.recentOtt)
          .slice(0, 12)
          .map((c) => ({
            id: c.tmdb_id || c.id,
            title: c.title,
            language: c.original_language,
            theatrical_release_date: c.release_date,
            digital_release_date: c._market?.digitalReleaseDate || null,
            ottProviders: c._market?.ottProviders || [],
            popularity: c.popularity,
          })),
        upcomingSample: snapshot.upcomingCandidates.slice(0, 10).map((c) => ({
          id: c.tmdb_id || c.id,
          title: c.title,
          language: c.original_language,
          release_date: c.release_date,
        })),
      },
      {
        headers: {
          "Cache-Control": "public, max-age=300, stale-while-revalidate=600",
        },
      }
    );
  } catch (err: any) {
    console.error("[GET /api/recommendations]", err?.message || err);
    return NextResponse.json(
      { error: "Unable to read live market snapshot." },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
    }

    const mode = body.mode || "movie";
    const userSignals = sanitizeUserSignals(body.userSignals);

    if (mode === "movie" || mode === "tv") {
      const id = Number(body.id);
      if (!Number.isInteger(id) || id <= 0) {
        return NextResponse.json({ error: "Valid TMDB identifier required." }, { status: 400 });
      }
      const mediaType: "movie" | "tv" = body.media_type === "tv" || mode === "tv" ? "tv" : "movie";
      const data = await getMovieRecommendations(id, mediaType, userSignals);
      if (!data) {
        return NextResponse.json(
          { error: "Unable to generate recommendations for this title right now." },
          { status: 502 }
        );
      }
      return NextResponse.json(data, {
        headers: {
          "Cache-Control": "private, max-age=180, stale-while-revalidate=300",
        },
      });
    }

    if (mode === "discover") {
      const excludeOwnedKeys = Array.isArray(body.excludeOwnedKeys)
        ? body.excludeOwnedKeys.filter((x: unknown): x is string => typeof x === "string").slice(0, 200)
        : [];
      const data = await getDiscoverRecommendations(userSignals, excludeOwnedKeys);
      return NextResponse.json(data, {
        headers: {
          "Cache-Control": "private, max-age=180, stale-while-revalidate=300",
        },
      });
    }

    return NextResponse.json({ error: `Unsupported recommendation mode: ${String(mode)}` }, { status: 400 });
  } catch (err: any) {
    console.error("[/api/recommendations]", err?.message || err);
    return NextResponse.json(
      { error: "Recommendation engine encountered an error." },
      { status: 500 }
    );
  }
}
