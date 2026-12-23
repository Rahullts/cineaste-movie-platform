import { NextResponse } from "next/server";
import { resolveExternalRatingsServer } from "@/lib/ratings-server";
import type { ExternalRatingPayload } from "@/lib/external-ratings";

interface BatchRequestItem {
  key?: string;
  tmdb_id?: number;
  media_type?: "movie" | "tv";
  title?: string;
  release_date?: string;
  imdb_id?: string | null;
}

export async function POST(request: Request) {
  let body: { items?: BatchRequestItem[] };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Malformed JSON body." }, { status: 400 });
  }

  const rawItems = Array.isArray(body?.items) ? body.items.slice(0, 32) : [];
  if (rawItems.length === 0) {
    return NextResponse.json({ ratings: {} });
  }

  const results: Record<string, ExternalRatingPayload> = {};
  const CONCURRENCY = 6;

  for (let i = 0; i < rawItems.length; i += CONCURRENCY) {
    const slice = rawItems.slice(i, i + CONCURRENCY);
    await Promise.all(
      slice.map(async (item) => {
        const tmdbId = Number(item.tmdb_id);
        if (!Number.isInteger(tmdbId) || tmdbId <= 0) return;
        const mediaType: "movie" | "tv" = item.media_type === "tv" ? "tv" : "movie";
        const key = item.key || `${mediaType}:${tmdbId}`;
        const resolved = await resolveExternalRatingsServer({
          tmdbId,
          mediaType,
          title: typeof item.title === "string" ? item.title : null,
          releaseDate: typeof item.release_date === "string" ? item.release_date : null,
          imdbId: typeof item.imdb_id === "string" ? item.imdb_id : null,
        });
        results[key] = resolved;
      })
    );
  }

  return NextResponse.json({ ratings: results });
}
