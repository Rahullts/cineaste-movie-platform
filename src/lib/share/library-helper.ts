import type { LibraryMutationResult, LibraryState } from "@/lib/library-provider";
import { getCompositeKey, getMediaType, isSameMedia } from "@/lib/media-identity";
import { getBrowserClient, isSupabaseConfigured } from "@/lib/supabase/client";
import type { Movie } from "@/types";
import type { RecognitionConfidence, SharePlatform } from "./types";
import { recordShareImportLocal } from "./preferences";

export interface ShareSaveOutcome {
  status: "saved" | "already_in_library" | "error";
  existingStatus?: Movie["status"];
  isFavorite?: boolean;
  error?: string;
}

/**
 * Safely adds a recognized movie or TV series to the user's Watchlist WITHOUT
 * ever overwriting existing watched, watching, dropped, favorite, rating,
 * review, or diary records.
 *
 * Also records the source link and import date locally (scoped per user) and
 * persists an audit row into `public.discovery_captures` when authenticated.
 */
export async function saveSharedMediaToWatchlist(opts: {
  library: Pick<LibraryState, "movies" | "addToWatchlist">;
  userId: string | null;
  isAuthenticated: boolean;
  movie: Movie;
  sourceUrl: string | null;
  sourcePlatform: SharePlatform;
  extractedTitle: string;
  confidence: RecognitionConfidence;
  shareId?: string;
}): Promise<ShareSaveOutcome> {
  const {
    library,
    userId,
    isAuthenticated,
    movie,
    sourceUrl,
    sourcePlatform,
    extractedTitle,
    confidence,
    shareId,
  } = opts;

  const tmdbId = Number(movie.tmdb_id || movie.id);
  const mediaType = getMediaType(movie);
  if (!Number.isInteger(tmdbId) || tmdbId <= 0) {
    return { status: "error", error: "Invalid movie identifier." };
  }

  // Strictly prevent duplicates and NEVER overwrite existing watched/favorite/diary state
  const existing = (library.movies || []).find((m) => isSameMedia(m, { tmdb_id: tmdbId, media_type: mediaType }));
  if (existing) {
    return {
      status: "already_in_library",
      existingStatus: existing.status,
      isFavorite: Boolean(existing.is_favorite),
    };
  }

  const normalizedMovie: Movie = {
    ...movie,
    id: tmdbId,
    tmdb_id: tmdbId,
    media_type: mediaType,
    status: "want",
  };

  const res: LibraryMutationResult = await library.addToWatchlist(normalizedMovie);
  if (!res.ok) {
    return {
      status: "error",
      error: res.error || "Could not save this title to your Watchlist.",
    };
  }

  const importedAt = new Date().toISOString();
  recordShareImportLocal(userId, {
    id: `share-${getCompositeKey(mediaType, tmdbId)}-${Date.now()}`,
    tmdb_id: tmdbId,
    media_type: mediaType,
    title: normalizedMovie.title,
    source_url: sourceUrl,
    source_platform: sourcePlatform,
    confidence,
    imported_at: importedAt,
    share_id: shareId,
  });

  // Non-blocking persistence into existing Supabase `discovery_captures` table (migration 06)
  if (isAuthenticated && userId && userId !== "guest-cinephile" && isSupabaseConfigured) {
    try {
      const supabase = getBrowserClient();
      if (supabase) {
        await (supabase as any)
          .from("discovery_captures")
          .insert({
            user_id: userId,
            source_url: sourceUrl,
            source_platform: sourcePlatform,
            extracted_title: (extractedTitle || normalizedMovie.title).slice(0, 200),
            tmdb_id: tmdbId,
            matched_movie_title: normalizedMovie.title.slice(0, 200),
            confidence,
            note: sourceUrl ? `Shared via ${sourcePlatform}` : `Shared text via ${sourcePlatform}`,
            status: "saved",
            created_at: importedAt,
          });
      }
    } catch {
      // Ignore if migration 06 has not been applied on the target Supabase database
    }
  }

  return { status: "saved" };
}
