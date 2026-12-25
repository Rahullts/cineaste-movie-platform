import { NextResponse } from "next/server";
import {
  getDiscoverRecommendations,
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
      if (Number.isInteger(gid) && Number.isFinite(val) && val > 0) {
        genreAffinities[gid] = Math.min(100, val);
      }
    }
  }

  const languageAffinities: Record<string, number> = {};
  if (raw.languageAffinities && typeof raw.languageAffinities === "object") {
    for (const [k, v] of Object.entries(raw.languageAffinities).slice(0, 20)) {
      const val = Number(v);
      if (typeof k === "string" && k.length <= 8 && Number.isFinite(val) && val > 0) {
        languageAffinities[k.toLowerCase()] = Math.min(100, val);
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

  return {
    preferredLanguages: arrStr(raw.preferredLanguages, 15),
    preferredGenres: Array.isArray(raw.preferredGenres) ? raw.preferredGenres.slice(0, 20) : [],
    watchedKeys: arrStr(raw.watchedKeys, 120),
    watchlistKeys: arrStr(raw.watchlistKeys, 120),
    favoriteKeys: arrStr(raw.favoriteKeys, 80),
    dismissedKeys: arrStr(raw.dismissedKeys, 120),
    detailVisitCounts,
    genreAffinities,
    languageAffinities,
    directorIds: arrNum(raw.directorIds, 25),
    actorIds: arrNum(raw.actorIds, 30),
  };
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
