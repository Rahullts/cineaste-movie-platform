import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";
import type { MediaType, Movie, Collection, TimelineActivity } from "@/types";
import { getMediaType } from "@/lib/media-identity";
import {
  isImportCreatedCollection,
  isUuid,
  parseIsoMs,
  type ImportBatchRecord,
  type ImportBatchStatus,
  type ImportMovieSnapshot,
} from "@/lib/import-batches";

export interface FetchResult<T> {
  data: T[];
  error: Error | null;
}

export interface RepoResult<T = void> {
  ok: boolean;
  data?: T;
  error?: string;
  code?: string;
  isAuthError?: boolean;
}

export function isSupabaseAuthFailure(err: {
  code?: string;
  message?: string;
  status?: number;
} | null | undefined): boolean {
  if (!err) return false;
  const code = String(err.code || "");
  const msg = String(err.message || "").toLowerCase();
  return (
    err.status === 401 ||
    code === "PGRST301" ||
    code === "PGRST302" ||
    msg.includes("jwt expired") ||
    msg.includes("invalid jwt") ||
    msg.includes("auth session missing") ||
    msg.includes("not authenticated")
  );
}

/**
 * Resolves the UUID in public.movies for a TMDB film cleanly without violating RLS:
 * 1. Existing SELECT check
 * 2. SECURITY DEFINER RPC ensure_movie_catalog_entry
 * 3. Server /api/library/catalog fallback (admin/service role when configured)
 * 4. Direct insert fallback (for admin accounts)
 */
export async function ensureCatalogMovieId(
  supabase: SupabaseClient<Database>,
  movie: Pick<
    Movie,
    | "id"
    | "tmdb_id"
    | "media_type"
    | "title"
    | "original_title"
    | "overview"
    | "poster_path"
    | "backdrop_path"
    | "release_date"
    | "first_air_date"
    | "runtime"
    | "vote_average"
    | "vote_count"
    | "genres"
  >
): Promise<RepoResult<string>> {
  const tmdbId = Number(movie.tmdb_id || movie.id);
  const mediaType: MediaType = getMediaType(movie);
  if (!tmdbId || Number.isNaN(tmdbId) || tmdbId <= 0) {
    return { ok: false, error: "Invalid TMDB ID." };
  }

  // 1. Reuse existing catalog entry strictly scoped by (media_type, tmdb_id)
  const { data: existing, error: selErr } = await supabase
    .from("movies")
    .select("id")
    .eq("tmdb_id", tmdbId)
    .eq("media_type", mediaType)
    .maybeSingle();

  if (existing?.id) {
    return { ok: true, data: existing.id };
  }
  if (selErr && isSupabaseAuthFailure(selErr)) {
    return {
      ok: false,
      error: selErr.message,
      code: selErr.code,
      isAuthError: true,
    };
  }

  const title = (movie.title || (mediaType === "tv" ? "Untitled Series" : "Untitled Film")).trim() || (mediaType === "tv" ? "Untitled Series" : "Untitled Film");
  const releaseOrAir = movie.first_air_date || movie.release_date || null;

  // 2. Authenticated SECURITY DEFINER RPC (safe, atomic, non-destructive; tries 12-arg TV-aware signature first)
  let rpcRes = await supabase.rpc("ensure_movie_catalog_entry", {
    p_tmdb_id: tmdbId,
    p_title: title,
    p_original_title: movie.original_title || title,
    p_overview: movie.overview || null,
    p_poster_path: movie.poster_path || null,
    p_backdrop_path: movie.backdrop_path || null,
    p_release_date: releaseOrAir,
    p_runtime: movie.runtime ?? null,
    p_vote_average: movie.vote_average ?? null,
    p_vote_count: movie.vote_count ?? null,
    p_genres: movie.genres ? (movie.genres as any) : null,
    p_media_type: mediaType,
  });

  if (rpcRes.error && mediaType === "movie" && (rpcRes.error.code === "PGRST202" || rpcRes.error.code === "42883")) {
    // Graceful fallback before migration 09 is run for Movie records only
    rpcRes = await supabase.rpc("ensure_movie_catalog_entry", {
      p_tmdb_id: tmdbId,
      p_title: title,
      p_original_title: movie.original_title || title,
      p_overview: movie.overview || null,
      p_poster_path: movie.poster_path || null,
      p_backdrop_path: movie.backdrop_path || null,
      p_release_date: releaseOrAir,
      p_runtime: movie.runtime ?? null,
      p_vote_average: movie.vote_average ?? null,
      p_vote_count: movie.vote_count ?? null,
      p_genres: movie.genres ? (movie.genres as any) : null,
    });
  }

  const { data: rpcId, error: rpcErr } = rpcRes;

  if (!rpcErr && rpcId) {
    return { ok: true, data: rpcId };
  }
  if (rpcErr && isSupabaseAuthFailure(rpcErr)) {
    return {
      ok: false,
      error: rpcErr.message,
      code: rpcErr.code,
      isAuthError: true,
    };
  }

  // 3. Direct insert attempt (succeeds if caller is admin or table permits insert)
  const payload = {
    tmdb_id: tmdbId,
    media_type: mediaType,
    title,
    original_title: movie.original_title || title,
    overview: movie.overview || null,
    poster_path: movie.poster_path || null,
    backdrop_path: movie.backdrop_path || null,
    release_date: releaseOrAir,
    runtime: movie.runtime ?? null,
    vote_average: movie.vote_average ?? null,
    vote_count: movie.vote_count ?? null,
    genres: movie.genres ? (movie.genres as any) : null,
    metadata_updated_at: new Date().toISOString(),
  };

  const { data: directIns, error: directErr } = await supabase
    .from("movies")
    .insert(payload)
    .select("id")
    .single();

  if (!directErr && directIns?.id) {
    return { ok: true, data: directIns.id };
  }

  if (directErr?.code === "23505") {
    const { data: raced } = await supabase
      .from("movies")
      .select("id")
      .eq("tmdb_id", tmdbId)
      .maybeSingle();
    if (raced?.id) {
      return { ok: true, data: raced.id };
    }
  }

  // 4. Server route fallback in browser context
  if (typeof window !== "undefined") {
    try {
      const apiRes = await fetch("/api/library/catalog", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await apiRes.json().catch(() => null);
      if (apiRes.ok && json?.id) {
        return { ok: true, data: json.id };
      }
      if (apiRes.status === 401) {
        return {
          ok: false,
          error: json?.error || "Authentication session expired.",
          code: "401",
          isAuthError: true,
        };
      }
      if (json?.error) {
        return {
          ok: false,
          error: json.error,
          code: json.code || String(apiRes.status),
        };
      }
    } catch {
      // Fall through to report exact Postgres error below
    }
  }

  const finalErr = directErr || rpcErr || selErr;
  return {
    ok: false,
    error: finalErr?.message || "Failed to catalog movie in Supabase.",
    code: finalErr?.code,
    isAuthError: isSupabaseAuthFailure(finalErr),
  };
}

/**
 * Fetches all user library movies from Supabase joined with cached movie metadata,
 * preserving error distinction so callers do not confuse network failure with an empty vault.
 */
export async function fetchUserLibraryResult(
  supabase: SupabaseClient<Database>,
  userId: string
): Promise<FetchResult<Movie>> {
  const { data, error } = await supabase
    .from("user_movies")
    .select(
      `
      id,
      tmdb_id,
      status,
      is_favorite,
      personal_rating,
      review,
      watched_date,
      added_at,
      updated_at,
      movies:movie_id (
        id,
        media_type,
        title,
        original_title,
        overview,
        poster_path,
        backdrop_path,
        release_date,
        runtime,
        vote_average,
        vote_count,
        genres
      )
    `
    )
    .eq("user_id", userId)
    .order("updated_at", { ascending: false });

  if (error || !data) {
    console.error("Error fetching user library from Supabase:", error);
    return {
      data: [],
      error: error ? new Error(error.message) : new Error("Failed to fetch user library"),
    };
  }

  return {
    error: null,
    data: data.map((row: any) => {
      const meta = row.movies || {};
      const resolvedMediaType: MediaType =
        row.media_type === "tv" || meta.media_type === "tv" ? "tv" : "movie";
      return {
        id: row.tmdb_id,
        tmdb_id: row.tmdb_id,
        media_type: resolvedMediaType,
        title: meta.title || (resolvedMediaType === "tv" ? "Untitled Series" : "Untitled Film"),
        original_title: meta.original_title,
        overview: meta.overview,
        poster_path: meta.poster_path,
        backdrop_path: meta.backdrop_path,
        release_date: meta.release_date,
        ...(resolvedMediaType === "tv" && meta.release_date ? { first_air_date: meta.release_date } : {}),
        runtime: meta.runtime,
        vote_average: meta.vote_average ? Number(meta.vote_average) : undefined,
        vote_count: meta.vote_count,
        genres: meta.genres || [],
        status: row.status,
        is_favorite: row.is_favorite,
        rating: row.personal_rating !== null ? Number(row.personal_rating) : undefined,
        review: row.review || undefined,
        watched_date: row.watched_date || undefined,
        watched_at: row.status === "watched" ? row.updated_at : undefined,
        created_date: row.added_at,
        updated_date: row.updated_at,
      };
    }),
  };
}

export async function fetchUserLibrary(
  supabase: SupabaseClient<Database>,
  userId: string
): Promise<Movie[]> {
  const res = await fetchUserLibraryResult(supabase, userId);
  return res.data;
}

/**
 * Fetches all collections for the user with nested collection movies.
 */
export async function fetchUserCollectionsResult(
  supabase: SupabaseClient<Database>,
  userId: string
): Promise<FetchResult<Collection>> {
  const { data: collections, error: colErr } = await supabase
    .from("collections")
    .select("*")
    .eq("user_id", userId)
    .order("updated_at", { ascending: false });

  if (colErr || !collections) {
    console.error("Error fetching user collections from Supabase:", colErr);
    return {
      data: [],
      error: colErr
        ? new Error(colErr.message)
        : new Error("Failed to fetch user collections"),
    };
  }

  if (collections.length === 0) {
    return { data: [], error: null };
  }

  const colIds = collections.map((c) => c.id);
  const { data: allColMovies, error: colMoviesErr } = await supabase
    .from("collection_movies")
    .select(
      `
      collection_id,
      tmdb_id,
      position,
      movies:movie_id (
        id,
        title,
        poster_path,
        backdrop_path,
        release_date,
        runtime,
        vote_average
      )
    `
    )
    .in("collection_id", colIds)
    .order("position", { ascending: true });

  if (colMoviesErr) {
    console.error("Error fetching collection movies batch:", colMoviesErr);
    return {
      data: [],
      error: new Error(colMoviesErr.message),
    };
  }

  const grouped = new Map<string, any[]>();
  (allColMovies || []).forEach((row: any) => {
    const cid = row.collection_id;
    const bucket = grouped.get(cid);
    if (bucket) bucket.push(row);
    else grouped.set(cid, [row]);
  });

  const results: Collection[] = collections.map((col) => {
    const colMovies = grouped.get(col.id) || [];
    const movieIds: number[] = [];
    const movies: Movie[] = [];

    colMovies.forEach((cm: any) => {
      movieIds.push(cm.tmdb_id);
      const meta = cm.movies || {};
      movies.push({
        id: cm.tmdb_id,
        tmdb_id: cm.tmdb_id,
        title: meta.title || "Film",
        poster_path: meta.poster_path,
        backdrop_path: meta.backdrop_path,
        release_date: meta.release_date,
        runtime: meta.runtime,
        vote_average: meta.vote_average ? Number(meta.vote_average) : undefined,
      });
    });

    return {
      id: col.id,
      title: col.name,
      description: col.description || undefined,
      color: col.color,
      is_public: col.is_public,
      cover_url: col.cover_url || undefined,
      movie_count: movieIds.length,
      movie_ids: movieIds,
      movies,
      created_at: col.created_at,
      updated_at: col.updated_at,
    };
  });

  return { data: results, error: null };
}

export async function fetchUserCollections(
  supabase: SupabaseClient<Database>,
  userId: string
): Promise<Collection[]> {
  const res = await fetchUserCollectionsResult(supabase, userId);
  return res.data;
}

/**
 * Fetches user movie journey timeline activities.
 */
export async function fetchUserActivitiesResult(
  supabase: SupabaseClient<Database>,
  userId: string
): Promise<FetchResult<TimelineActivity>> {
  const { data, error } = await supabase
    .from("movie_activities")
    .select(
      `
      id,
      activity_type,
      tmdb_id,
      occurred_at,
      metadata,
      movies:movie_id (
        title,
        poster_path
      )
    `
    )
    .eq("user_id", userId)
    .order("occurred_at", { ascending: false })
    .limit(300);

  if (error || !data) {
    console.error("Error fetching user activities:", error);
    return {
      data: [],
      error: error
        ? new Error(error.message)
        : new Error("Failed to fetch user activities"),
    };
  }

  return {
    error: null,
    data: data.map((row: any) => {
      const meta = row.movies || {};
      const resolvedType = (row.metadata?.event_type || row.activity_type) as TimelineActivity["type"];
      return {
        id: row.id,
        type: resolvedType,
        tmdb_id: row.tmdb_id,
        title: meta.title || row.metadata?.title || "Movie Event",
        poster_path: meta.poster_path || row.metadata?.poster_path,
        rating: row.metadata?.rating,
        review: row.metadata?.review,
        metadata: row.metadata || undefined,
        occurred_at: row.occurred_at,
      };
    }),
  };
}

export async function fetchUserActivities(
  supabase: SupabaseClient<Database>,
  userId: string
): Promise<TimelineActivity[]> {
  const res = await fetchUserActivitiesResult(supabase, userId);
  return res.data;
}

/**
 * Upserts a movie record into the user's Supabase library with full error propagation.
 */
export async function upsertUserMovieResult(
  supabase: SupabaseClient<Database>,
  userId: string,
  movie: Movie
): Promise<RepoResult> {
  const tmdbId = Number(movie.tmdb_id || movie.id);
  if (!Number.isInteger(tmdbId) || tmdbId <= 0) {
    return { ok: false, error: "Invalid TMDB movie ID." };
  }

  const allowedStatuses = new Set(["want", "watching", "watched", "dropped"]);
  const validStatus =
    movie.status && allowedStatuses.has(movie.status) ? movie.status : "want";

  let normalizedRating: number | null = null;
  if (typeof movie.rating === "number" && Number.isFinite(movie.rating) && movie.rating > 0) {
    if (movie.rating < 0.5 || movie.rating > 10) {
      return { ok: false, error: "Personal rating must be between 0.5 and 10." };
    }
    normalizedRating = Math.round(movie.rating * 10) / 10;
  }

  let normalizedReview: string | null = null;
  if (typeof movie.review === "string") {
    const trimmed = movie.review.trim();
    normalizedReview = trimmed.length > 0 ? trimmed.slice(0, 8000) : null;
  }

  const catalogRes = await ensureCatalogMovieId(supabase, movie);
  if (!catalogRes.ok || !catalogRes.data) {
    return {
      ok: false,
      error: catalogRes.error || "Failed to catalog movie in Supabase.",
      code: catalogRes.code,
      isAuthError: catalogRes.isAuthError,
    };
  }

  const mediaType: MediaType = getMediaType(movie);
  const nowIso = new Date().toISOString();

  // Attempt composite-key upsert (requires migration 09); gracefully fall back before migration 09
  let userMovieErr: any = null;
  const primaryRes = await supabase.from("user_movies").upsert(
    {
      user_id: userId,
      movie_id: catalogRes.data,
      tmdb_id: tmdbId,
      media_type: mediaType,
      status: validStatus,
      is_favorite: Boolean(movie.is_favorite),
      personal_rating: normalizedRating,
      review: normalizedReview,
      watched_date: movie.watched_date ?? null,
      added_at: movie.created_date || nowIso,
      updated_at: nowIso,
    },
    { onConflict: "user_id,media_type,tmdb_id" }
  );
  userMovieErr = primaryRes.error;

  if (
    userMovieErr &&
    (userMovieErr.code === "PGRST204" ||
      userMovieErr.code === "42703" ||
      userMovieErr.code === "42P10" ||
      String(userMovieErr.message || "").toLowerCase().includes("media_type"))
  ) {
    if (mediaType === "tv") {
      return {
        ok: false,
        error: "Run Supabase migration 20261223_09_tv_series_support.sql to save TV Series without colliding with Movie IDs.",
        code: userMovieErr.code,
      };
    }
    const legacyRes = await supabase.from("user_movies").upsert(
      {
        user_id: userId,
        movie_id: catalogRes.data,
        tmdb_id: tmdbId,
        status: validStatus,
        is_favorite: Boolean(movie.is_favorite),
        personal_rating: normalizedRating,
        review: normalizedReview,
        watched_date: movie.watched_date ?? null,
        added_at: movie.created_date || nowIso,
        updated_at: nowIso,
      },
      { onConflict: "user_id,tmdb_id" }
    );
    userMovieErr = legacyRes.error;
  }

  if (userMovieErr) {
    return {
      ok: false,
      error: userMovieErr.message,
      code: userMovieErr.code,
      isAuthError: isSupabaseAuthFailure(userMovieErr),
    };
  }

  return { ok: true };
}

export async function upsertUserMovie(
  supabase: SupabaseClient<Database>,
  userId: string,
  movie: Movie
): Promise<boolean> {
  const res = await upsertUserMovieResult(supabase, userId, movie);
  return res.ok;
}

export async function deleteUserMovieResult(
  supabase: SupabaseClient<Database>,
  userId: string,
  tmdbId: number,
  mediaType: MediaType = "movie"
): Promise<RepoResult> {
  let { error } = await supabase
    .from("user_movies")
    .delete()
    .eq("user_id", userId)
    .eq("tmdb_id", tmdbId)
    .eq("media_type", mediaType);

  if (
    error &&
    mediaType === "movie" &&
    (error.code === "PGRST204" || error.code === "42703" || String(error.message || "").toLowerCase().includes("media_type"))
  ) {
    const legacyRes = await supabase
      .from("user_movies")
      .delete()
      .eq("user_id", userId)
      .eq("tmdb_id", tmdbId);
    error = legacyRes.error;
  }

  if (error) {
    return {
      ok: false,
      error: error.message,
      code: error.code,
      isAuthError: isSupabaseAuthFailure(error),
    };
  }

  return { ok: true };
}

export async function deleteUserMovie(
  supabase: SupabaseClient<Database>,
  userId: string,
  tmdbId: number
): Promise<boolean> {
  const res = await deleteUserMovieResult(supabase, userId, tmdbId);
  return res.ok;
}

/**
 * Creates a collection in Supabase and ensures all initial films exist in public.movies
 * before writing collection_movies associations.
 */
export async function createUserCollectionResult(
  supabase: SupabaseClient<Database>,
  userId: string,
  collection: Collection
): Promise<RepoResult<string>> {
  const moviesList = collection.movies || [];
  const movieIds = collection.movie_ids || moviesList.map((m) => m.tmdb_id || m.id);
  const resolvedCatalogIds: { tmdbId: number; catalogId: string }[] = [];

  for (const tmdbId of movieIds) {
    const movieObj = moviesList.find((m) => (m.tmdb_id || m.id) === tmdbId) || {
      id: tmdbId,
      tmdb_id: tmdbId,
      title: `Film #${tmdbId}`,
    };
    const catRes = await ensureCatalogMovieId(supabase, movieObj);
    if (!catRes.ok || !catRes.data) {
      return {
        ok: false,
        error: catRes.error || `Failed to catalog film ${movieObj.title}`,
        code: catRes.code,
        isAuthError: catRes.isAuthError,
      };
    }
    resolvedCatalogIds.push({ tmdbId, catalogId: catRes.data });
  }

  const cleanName = (collection.title || "").trim().slice(0, 120);
  if (!cleanName) {
    return { ok: false, error: "Collection title is required." };
  }

  const { data, error } = await supabase
    .from("collections")
    .insert({
      user_id: userId,
      name: cleanName,
      description: collection.description ? collection.description.trim().slice(0, 600) : null,
      color: collection.color || "#00D664",
      is_public: collection.is_public ?? true,
      cover_url: collection.cover_url || null,
      created_at: collection.created_at || new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .select("id")
    .single();

  if (error || !data) {
    return {
      ok: false,
      error: error?.message || "Failed to create collection.",
      code: error?.code,
      isAuthError: isSupabaseAuthFailure(error),
    };
  }

  const newId = data.id;

  if (resolvedCatalogIds.length > 0) {
    const rows = resolvedCatalogIds.map((item, idx) => ({
      collection_id: newId,
      movie_id: item.catalogId,
      tmdb_id: item.tmdbId,
      position: idx,
      added_at: new Date().toISOString(),
    }));

    const { error: linkErr } = await supabase
      .from("collection_movies")
      .upsert(rows, { onConflict: "collection_id,movie_id", ignoreDuplicates: true });

    if (linkErr) {
      await supabase.from("collections").delete().eq("id", newId).eq("user_id", userId);
      return {
        ok: false,
        error: linkErr.message,
        code: linkErr.code,
        isAuthError: isSupabaseAuthFailure(linkErr),
      };
    }
  }

  return { ok: true, data: newId };
}

export async function createUserCollection(
  supabase: SupabaseClient<Database>,
  userId: string,
  collection: Collection
): Promise<string | null> {
  const res = await createUserCollectionResult(supabase, userId, collection);
  return res.ok ? res.data || null : null;
}

export async function addMovieToUserCollectionResult(
  supabase: SupabaseClient<Database>,
  userId: string,
  collectionId: string,
  movie: Movie,
  position: number
): Promise<RepoResult> {
  const tmdbId = Number(movie.tmdb_id || movie.id);
  const catRes = await ensureCatalogMovieId(supabase, movie);
  if (!catRes.ok || !catRes.data) {
    return {
      ok: false,
      error: catRes.error || "Failed to catalog film for collection.",
      code: catRes.code,
      isAuthError: catRes.isAuthError,
    };
  }

  const { error: insertErr } = await supabase.from("collection_movies").upsert(
    {
      collection_id: collectionId,
      movie_id: catRes.data,
      tmdb_id: tmdbId,
      position,
      added_at: new Date().toISOString(),
    },
    { onConflict: "collection_id,movie_id", ignoreDuplicates: true }
  );

  if (insertErr) {
    return {
      ok: false,
      error: insertErr.message,
      code: insertErr.code,
      isAuthError: isSupabaseAuthFailure(insertErr),
    };
  }

  await supabase
    .from("collections")
    .update({ updated_at: new Date().toISOString() })
    .eq("id", collectionId)
    .eq("user_id", userId);

  return { ok: true };
}

export async function removeMovieFromUserCollectionResult(
  supabase: SupabaseClient<Database>,
  userId: string,
  collectionId: string,
  tmdbId: number
): Promise<RepoResult> {
  const { error } = await supabase
    .from("collection_movies")
    .delete()
    .eq("collection_id", collectionId)
    .eq("tmdb_id", tmdbId);

  if (error) {
    return {
      ok: false,
      error: error.message,
      code: error.code,
      isAuthError: isSupabaseAuthFailure(error),
    };
  }

  await supabase
    .from("collections")
    .update({ updated_at: new Date().toISOString() })
    .eq("id", collectionId)
    .eq("user_id", userId);

  return { ok: true };
}

export async function updateUserCollectionResult(
  supabase: SupabaseClient<Database>,
  userId: string,
  collectionId: string,
  updates: Partial<Collection>
): Promise<RepoResult> {
  let resolvedCatalogIds: { tmdbId: number; catalogId: string }[] | null = null;
  if (updates.movie_ids !== undefined) {
    resolvedCatalogIds = [];
    const movieObjs = updates.movies || [];
    for (const tmdbId of updates.movie_ids) {
      const mObj = movieObjs.find((m) => (m.tmdb_id || m.id) === tmdbId) || {
        id: tmdbId,
        tmdb_id: tmdbId,
        title: `Film #${tmdbId}`,
      };
      const catRes = await ensureCatalogMovieId(supabase, mObj);
      if (!catRes.ok || !catRes.data) {
        return {
          ok: false,
          error: catRes.error || "Failed to resolve collection film metadata.",
          code: catRes.code,
          isAuthError: catRes.isAuthError,
        };
      }
      resolvedCatalogIds.push({ tmdbId, catalogId: catRes.data });
    }
  }

  const payload: any = {
    updated_at: new Date().toISOString(),
  };
  if (updates.title !== undefined) {
    const cleanTitle = updates.title.trim().slice(0, 120);
    if (!cleanTitle) {
      return { ok: false, error: "Collection title cannot be empty." };
    }
    payload.name = cleanTitle;
  }
  if (updates.description !== undefined) {
    payload.description = updates.description ? updates.description.trim().slice(0, 600) : null;
  }
  if (updates.color) payload.color = updates.color;
  if (updates.is_public !== undefined) payload.is_public = updates.is_public;
  if (updates.cover_url !== undefined) payload.cover_url = updates.cover_url;

  const { error } = await supabase
    .from("collections")
    .update(payload)
    .eq("id", collectionId)
    .eq("user_id", userId);

  if (error) {
    return {
      ok: false,
      error: error.message,
      code: error.code,
      isAuthError: isSupabaseAuthFailure(error),
    };
  }

  if (resolvedCatalogIds !== null) {
    const { error: delErr } = await supabase
      .from("collection_movies")
      .delete()
      .eq("collection_id", collectionId);
    if (delErr) {
      return {
        ok: false,
        error: delErr.message,
        code: delErr.code,
        isAuthError: isSupabaseAuthFailure(delErr),
      };
    }

    if (resolvedCatalogIds.length > 0) {
      const rows = resolvedCatalogIds.map((item, idx) => ({
        collection_id: collectionId,
        movie_id: item.catalogId,
        tmdb_id: item.tmdbId,
        position: idx,
        added_at: new Date().toISOString(),
      }));
      const { error: insErr } = await supabase
        .from("collection_movies")
        .upsert(rows, { onConflict: "collection_id,movie_id", ignoreDuplicates: true });
      if (insErr) {
        return {
          ok: false,
          error: insErr.message,
          code: insErr.code,
          isAuthError: isSupabaseAuthFailure(insErr),
        };
      }
    }
  }

  return { ok: true };
}

export async function updateUserCollection(
  supabase: SupabaseClient<Database>,
  userId: string,
  collectionId: string,
  updates: Partial<Collection>
): Promise<boolean> {
  const res = await updateUserCollectionResult(supabase, userId, collectionId, updates);
  return res.ok;
}

export async function deleteUserCollectionResult(
  supabase: SupabaseClient<Database>,
  userId: string,
  collectionId: string
): Promise<RepoResult> {
  const { error } = await supabase
    .from("collections")
    .delete()
    .eq("id", collectionId)
    .eq("user_id", userId);

  if (error) {
    return {
      ok: false,
      error: error.message,
      code: error.code,
      isAuthError: isSupabaseAuthFailure(error),
    };
  }

  return { ok: true };
}

export async function deleteUserCollection(
  supabase: SupabaseClient<Database>,
  userId: string,
  collectionId: string
): Promise<boolean> {
  const res = await deleteUserCollectionResult(supabase, userId, collectionId);
  return res.ok;
}

export async function recordMovieActivityResult(
  supabase: SupabaseClient<Database>,
  userId: string,
  activity: Omit<TimelineActivity, "id">
): Promise<RepoResult> {
  let catalogMovieId: string | null = null;
  if (activity.tmdb_id) {
    const { data: m } = await supabase
      .from("movies")
      .select("id")
      .eq("tmdb_id", activity.tmdb_id)
      .maybeSingle();
    if (m) catalogMovieId = m.id;
  }

  const metadataPayload = {
    ...(activity.metadata || {}),
    event_type: activity.type,
    ...(activity.title ? { title: activity.title } : {}),
    ...(activity.poster_path ? { poster_path: activity.poster_path } : {}),
    ...(activity.rating !== undefined ? { rating: activity.rating } : {}),
    ...(activity.review !== undefined ? { review: activity.review } : {}),
  };

  // Map rich client timeline events onto the base SQL CHECK constraint ('viewed' | 'added' | 'watched')
  // while preserving exact semantic `event_type` in metadata across reloads.
  const dbActivityType: "viewed" | "added" | "watched" =
    activity.type === "viewed"
      ? "viewed"
      : activity.type === "watched" || activity.type === "rated" || activity.type === "reviewed"
      ? "watched"
      : "added";

  const { error } = await supabase.from("movie_activities").insert({
    user_id: userId,
    movie_id: catalogMovieId,
    tmdb_id: activity.tmdb_id || null,
    activity_type: dbActivityType,
    occurred_at: activity.occurred_at || new Date().toISOString(),
    metadata: Object.keys(metadataPayload).length > 0 ? (metadataPayload as any) : null,
    created_at: new Date().toISOString(),
  });

  if (error) {
    return {
      ok: false,
      error: error.message,
      code: error.code,
      isAuthError: isSupabaseAuthFailure(error),
    };
  }

  return { ok: true };
}

export async function recordMovieActivity(
  supabase: SupabaseClient<Database>,
  userId: string,
  activity: Omit<TimelineActivity, "id">
): Promise<boolean> {
  const res = await recordMovieActivityResult(supabase, userId, activity);
  return res.ok;
}

export function isMissingImportSchemaError(err: {
  code?: string;
  message?: string;
} | null | undefined): boolean {
  if (!err) return false;
  const code = String(err.code || "");
  const msg = String(err.message || "").toLowerCase();
  return (
    code === "42P01" ||
    code === "42883" ||
    code === "PGRST202" ||
    code === "PGRST205" ||
    msg.includes("import_batches") && (msg.includes("does not exist") || msg.includes("could not find")) ||
    msg.includes("undo_import_batch") && (msg.includes("does not exist") || msg.includes("could not find"))
  );
}

/**
 * Fetches tracked import batches for the authenticated user.
 * Gracefully reports unsupported=true if migration 08 has not been run yet.
 */
export async function fetchUserImportBatchesResult(
  supabase: SupabaseClient<Database>,
  userId: string
): Promise<FetchResult<ImportBatchRecord> & { unsupported?: boolean }> {
  const { data, error } = await supabase
    .from("import_batches")
    .select("*")
    .eq("user_id", userId)
    .order("imported_at", { ascending: false })
    .limit(100);

  if (error) {
    if (isMissingImportSchemaError(error)) {
      return { data: [], error: null, unsupported: true };
    }
    return { data: [], error: new Error(error.message) };
  }

  return {
    error: null,
    data: (data || []).map((row) => ({
      id: row.id,
      user_id: row.user_id,
      filename: row.filename,
      imported_at: row.imported_at,
      added_tmdb_ids: Array.isArray(row.added_tmdb_ids) ? row.added_tmdb_ids : [],
      updated_tmdb_ids: Array.isArray(row.updated_tmdb_ids) ? row.updated_tmdb_ids : [],
      updated_snapshots: Array.isArray(row.updated_snapshots)
        ? (row.updated_snapshots as unknown as ImportMovieSnapshot[])
        : [],
      skipped_tmdb_ids: Array.isArray(row.skipped_tmdb_ids) ? row.skipped_tmdb_ids : [],
      collection_ids: Array.isArray(row.collection_ids) ? row.collection_ids : [],
      activity_ids: Array.isArray(row.activity_ids) ? row.activity_ids : [],
      total_parsed: row.total_parsed ?? 0,
      unmatched_count: row.unmatched_count ?? 0,
      status: (row.status as ImportBatchStatus) || "completed",
      source: "tracked",
      confidence: "exact",
      removed_count: row.removed_count ?? 0,
      undone_at: row.undone_at || undefined,
      error_message: row.error_message || undefined,
    })),
  };
}

/**
 * Inserts or updates a tracked import batch for the authenticated user.
 * Never throws if migration 08 is not deployed yet.
 */
export async function upsertImportBatchResult(
  supabase: SupabaseClient<Database>,
  userId: string,
  batch: ImportBatchRecord
): Promise<RepoResult<{ unsupported?: boolean }>> {
  if (!isUuid(batch.id)) {
    return { ok: true, data: { unsupported: true } };
  }

  const uuidCollections = (batch.collection_ids || []).filter(isUuid);
  const { error } = await supabase.from("import_batches").upsert(
    {
      id: batch.id,
      user_id: userId,
      filename: batch.filename || null,
      imported_at: batch.imported_at,
      added_tmdb_ids: batch.added_tmdb_ids,
      updated_tmdb_ids: batch.updated_tmdb_ids,
      updated_snapshots: (batch.updated_snapshots || []) as any,
      skipped_tmdb_ids: batch.skipped_tmdb_ids,
      collection_ids: uuidCollections,
      activity_ids: batch.activity_ids,
      total_parsed: batch.total_parsed,
      unmatched_count: batch.unmatched_count,
      status: batch.status,
      removed_count: batch.removed_count ?? 0,
      undone_at: batch.undone_at || null,
      error_message: batch.error_message || null,
    },
    { onConflict: "id" }
  );

  if (error) {
    if (isMissingImportSchemaError(error)) {
      return { ok: true, data: { unsupported: true } };
    }
    return {
      ok: false,
      error: error.message,
      code: error.code,
      isAuthError: isSupabaseAuthFailure(error),
    };
  }

  return { ok: true, data: {} };
}

/**
 * Deletes strictly specified user_movies rows owned by userId in chunks of 50.
 * Never touches shared public.movies catalog rows. Returns exact deleted tmdb_ids.
 */
export async function deleteUserMoviesBatchResult(
  supabase: SupabaseClient<Database>,
  userId: string,
  tmdbIds: number[]
): Promise<{
  deletedIds: number[];
  failedIds: number[];
  error?: string;
  isAuthError?: boolean;
}> {
  const uniqueIds = Array.from(
    new Set(tmdbIds.filter((n) => Number.isInteger(n) && n > 0))
  );
  const deletedIds: number[] = [];
  const failedIds: number[] = [];
  let firstError: string | undefined;
  let isAuthError = false;

  for (let i = 0; i < uniqueIds.length; i += 50) {
    const chunk = uniqueIds.slice(i, i + 50);
    const { data, error } = await supabase
      .from("user_movies")
      .delete()
      .eq("user_id", userId)
      .in("tmdb_id", chunk)
      .select("tmdb_id");

    if (error) {
      failedIds.push(...chunk);
      if (!firstError) firstError = error.message;
      if (isSupabaseAuthFailure(error)) {
        isAuthError = true;
        // Stop further attempts on auth failure
        failedIds.push(...uniqueIds.slice(i + 50));
        break;
      }
      continue;
    }

    for (const row of data || []) {
      const id = Number(row.tmdb_id);
      if (Number.isInteger(id) && id > 0) deletedIds.push(id);
    }
  }

  return {
    deletedIds,
    failedIds,
    error: firstError,
    isAuthError,
  };
}

/**
 * Finds and removes only movie_activities rows belonging to userId created by the
 * given import batch. Never deletes independent rated/reviewed/favorited diary events.
 */
export async function deleteMatchingImportActivitiesResult(
  supabase: SupabaseClient<Database>,
  userId: string,
  params: {
    batch: ImportBatchRecord;
    tmdbIds: number[];
  }
): Promise<{ removedCount: number; error?: string }> {
  const { batch, tmdbIds } = params;
  const uniqueIds = Array.from(
    new Set(tmdbIds.filter((n) => Number.isInteger(n) && n > 0))
  );
  if (uniqueIds.length === 0) return { removedCount: 0 };

  const windowStartMs = parseIsoMs(batch.imported_at) - 2 * 60 * 1000;
  const windowEndMs =
    parseIsoMs(batch.imported_end_at || batch.imported_at) + 15 * 60 * 1000;
  const preserveEventTypes = new Set([
    "rated",
    "reviewed",
    "favorited",
    "collected",
    "created_collection",
    "collection_created",
  ]);

  const matchedActivityIds: string[] = [];

  for (let i = 0; i < uniqueIds.length; i += 50) {
    const chunk = uniqueIds.slice(i, i + 50);
    const { data, error } = await supabase
      .from("movie_activities")
      .select("id, tmdb_id, activity_type, created_at, metadata")
      .eq("user_id", userId)
      .in("tmdb_id", chunk);

    if (error) {
      return { removedCount: 0, error: error.message };
    }

    for (const row of data || []) {
      const meta =
        row.metadata && typeof row.metadata === "object"
          ? (row.metadata as Record<string, unknown>)
          : {};
      const eventType = String(meta.event_type || row.activity_type || "");
      const metaBatchId =
        typeof meta.import_batch_id === "string" ? meta.import_batch_id : "";

      if (metaBatchId && metaBatchId === batch.id) {
        matchedActivityIds.push(row.id);
        continue;
      }

      if (batch.source === "tracked") {
        // Tracked batches only delete activities stamped with their exact batch ID
        continue;
      }

      if (eventType === "imported") {
        matchedActivityIds.push(row.id);
        continue;
      }

      // Legacy fallback: only match 'added'/'watched' rows created inside the import burst window
      if (preserveEventTypes.has(eventType)) continue;
      if (row.activity_type !== "added" && row.activity_type !== "watched") continue;

      const createdMs = parseIsoMs(row.created_at);
      if (createdMs > 0 && createdMs >= windowStartMs && createdMs <= windowEndMs) {
        matchedActivityIds.push(row.id);
      }
    }
  }

  let removedCount = 0;
  for (let i = 0; i < matchedActivityIds.length; i += 100) {
    const idChunk = matchedActivityIds.slice(i, i + 100);
    const { data, error } = await supabase
      .from("movie_activities")
      .delete()
      .eq("user_id", userId)
      .in("id", idChunk)
      .select("id");

    if (error) {
      return { removedCount, error: error.message };
    }
    removedCount += (data || []).length;
  }

  return { removedCount };
}

/**
 * Deletes only import-created collections owned by userId.
 * Double-checks that legacy candidates carry the Letterboxd import description prefix.
 */
export async function deleteImportCollectionsResult(
  supabase: SupabaseClient<Database>,
  userId: string,
  collections: Collection[],
  collectionIds: string[],
  isTracked: boolean
): Promise<{ removedIds: string[]; error?: string }> {
  const removedIds: string[] = [];
  const byId = new Map(collections.map((c) => [c.id, c]));

  for (const colId of collectionIds) {
    if (!isUuid(colId)) continue;
    const col = byId.get(colId);
    if (!isTracked && (!col || !isImportCreatedCollection(col))) {
      continue;
    }

    const { data, error } = await supabase
      .from("collections")
      .delete()
      .eq("user_id", userId)
      .eq("id", colId)
      .select("id");

    if (error) {
      return { removedIds, error: error.message };
    }
    if (data && data.length > 0) {
      removedIds.push(colId);
    }
  }

  return { removedIds };
}

/**
 * Calls atomic undo_import_batch Postgres RPC when migration 08 is deployed.
 * Returns unsupported=true when the RPC does not yet exist so callers fall back cleanly.
 */
export async function undoImportBatchRpcResult(
  supabase: SupabaseClient<Database>,
  params: {
    batchId: string;
    tmdbIds: number[];
    removeCollections: boolean;
    removeActivities: boolean;
  }
): Promise<
  RepoResult<{
    unsupported?: boolean;
    alreadyUndone?: boolean;
    removedMovies: number;
    removedActivities: number;
    removedCollections: number;
    skippedMovies: number;
    status?: ImportBatchStatus;
  }>
> {
  if (!isUuid(params.batchId)) {
    return {
      ok: true,
      data: {
        unsupported: true,
        removedMovies: 0,
        removedActivities: 0,
        removedCollections: 0,
        skippedMovies: 0,
      },
    };
  }

  const { data, error } = await supabase.rpc("undo_import_batch", {
    p_batch_id: params.batchId,
    p_tmdb_ids: params.tmdbIds,
    p_remove_collections: params.removeCollections,
    p_remove_activities: params.removeActivities,
  });

  if (error) {
    if (isMissingImportSchemaError(error)) {
      return {
        ok: true,
        data: {
          unsupported: true,
          removedMovies: 0,
          removedActivities: 0,
          removedCollections: 0,
          skippedMovies: 0,
        },
      };
    }
    return {
      ok: false,
      error: error.message,
      code: error.code,
      isAuthError: isSupabaseAuthFailure(error),
    };
  }

  const obj = (data && typeof data === "object" ? data : {}) as Record<string, unknown>;
  return {
    ok: true,
    data: {
      unsupported: false,
      alreadyUndone: Boolean(obj.already_undone),
      removedMovies: Number(obj.removed_movies || 0),
      removedActivities: Number(obj.removed_activities || 0),
      removedCollections: Number(obj.removed_collections || 0),
      skippedMovies: Number(obj.skipped_movies || 0),
      status: obj.status as ImportBatchStatus | undefined,
    },
  };
}
