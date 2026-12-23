"use client";

import * as React from "react";
import {
  fetchExternalRatingsBatch,
  getCachedExternalRating,
  type ExternalRatingPayload,
} from "@/lib/external-ratings";
import { getCompositeKey, getMediaType } from "@/lib/media-identity";
import type { Movie } from "@/types";

/**
 * Hydrates verified IMDb & Letterboxd ratings via /api/ratings for a list of titles.
 * Keyed strictly by composite (media_type, tmdb_id) so no title ever inherits another film's rating.
 */
export function useExternalRatingsMap(movies: Array<Movie | null | undefined>) {
  const [ratingsMap, setRatingsMap] = React.useState<Record<string, ExternalRatingPayload>>({});

  const requestKey = React.useMemo(() => {
    const seen = new Set<string>();
    const keys: string[] = [];
    for (const m of movies) {
      if (!m) continue;
      const tmdbId = Number(m.tmdb_id || m.id);
      if (!Number.isInteger(tmdbId) || tmdbId <= 0) continue;
      const ck = getCompositeKey(m);
      if (seen.has(ck)) continue;
      seen.add(ck);
      keys.push(ck);
    }
    return keys.sort().join("|");
  }, [movies]);

  React.useEffect(() => {
    if (!requestKey) return;
    let cancelled = false;

    const batch = [];
    const seen = new Set<string>();
    const immediate: Record<string, ExternalRatingPayload> = {};

    for (const m of movies) {
      if (!m) continue;
      const tmdbId = Number(m.tmdb_id || m.id);
      if (!Number.isInteger(tmdbId) || tmdbId <= 0) continue;
      const ck = getCompositeKey(m);
      if (seen.has(ck)) continue;
      seen.add(ck);

      if (typeof m.imdb_rating === "number" && m.imdb_rating > 0) {
        immediate[ck] = {
          imdb_rating: m.imdb_rating,
          letterboxd_rating:
            typeof m.letterboxd_rating === "number" && m.letterboxd_rating > 0
              ? m.letterboxd_rating
              : null,
          letterboxd_scale: m.letterboxd_scale ?? null,
          imdb_id: m.imdb_id ?? null,
          source_imdb: m.source_imdb ?? null,
          source_letterboxd: null,
          rating_updated_at: m.rating_updated_at ?? null,
        };
        continue;
      }

      const hit = getCachedExternalRating(ck);
      if (hit) {
        immediate[ck] = hit;
        continue;
      }

      batch.push({
        key: ck,
        tmdb_id: tmdbId,
        media_type: getMediaType(m),
        title: m.title,
        release_date: m.release_date || m.first_air_date,
        imdb_id: m.imdb_id ?? null,
      });
    }

    if (Object.keys(immediate).length > 0) {
      setRatingsMap((prev) => ({ ...prev, ...immediate }));
    }

    if (batch.length === 0) return;

    void fetchExternalRatingsBatch(batch).then((fetched) => {
      if (cancelled || Object.keys(fetched).length === 0) return;
      setRatingsMap((prev) => ({ ...prev, ...fetched }));
    });

    return () => {
      cancelled = true;
    };
  }, [requestKey]);

  const enrichMovie = React.useCallback(
    <T extends Movie>(movie: T): T => {
      const ck = getCompositeKey(movie);
      const hit = ratingsMap[ck] ?? getCachedExternalRating(ck);
      if (!hit) return movie;
      return {
        ...movie,
        imdb_rating: movie.imdb_rating ?? hit.imdb_rating ?? undefined,
        letterboxd_rating: movie.letterboxd_rating ?? hit.letterboxd_rating ?? undefined,
        letterboxd_scale: movie.letterboxd_scale ?? hit.letterboxd_scale ?? undefined,
        imdb_id: movie.imdb_id ?? hit.imdb_id ?? undefined,
        source_imdb: movie.source_imdb ?? hit.source_imdb ?? undefined,
        rating_updated_at: movie.rating_updated_at ?? hit.rating_updated_at ?? undefined,
      };
    },
    [ratingsMap]
  );

  return { ratingsMap, enrichMovie };
}
