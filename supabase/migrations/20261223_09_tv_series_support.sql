-- ==============================================================================
-- CINEASTE: MIGRATION 09 - FIRST-CLASS TV SERIES SUPPORT & COMPOSITE IDENTITY
-- ==============================================================================
-- Idempotent, non-destructive additive migration:
-- 1. Preserves all existing movie records (backfilled with media_type = 'movie').
-- 2. Adds media_type ('movie' | 'tv') to user_movies, collection_movies, movie_activities.
-- 3. Replaces single-column UNIQUE(tmdb_id) on public.movies with UNIQUE(media_type, tmdb_id).
-- 4. Replaces UNIQUE(user_id, tmdb_id) on public.user_movies with UNIQUE(user_id, media_type, tmdb_id).
--    Prevents Movie/TV ID collisions (e.g. Movie 1396 "Mirror" vs TV 1396 "Breaking Bad").
-- 5. Updates ensure_movie_catalog_entry RPC with optional trailing p_media_type DEFAULT 'movie'
--    (backwards-compatible with existing 11-argument callers).
-- 6. Strictly preserves existing Row Level Security policies.
-- ==============================================================================

-- 1. public.movies: ensure media_type valid + composite uniqueness (media_type, tmdb_id)
ALTER TABLE public.movies
  ADD COLUMN IF NOT EXISTS media_type TEXT NOT NULL DEFAULT 'movie';

UPDATE public.movies
   SET media_type = 'movie'
 WHERE media_type IS NULL OR media_type NOT IN ('movie', 'tv');

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'chk_movies_media_type'
  ) THEN
    ALTER TABLE public.movies
      ADD CONSTRAINT chk_movies_media_type CHECK (media_type IN ('movie', 'tv'));
  END IF;
END $$;

-- Drop old single-column UNIQUE constraint on movies.tmdb_id safely (regardless of auto-name)
DO $$
DECLARE
  v_con RECORD;
BEGIN
  FOR v_con IN
    SELECT c.conname
      FROM pg_constraint c
      JOIN pg_class t ON t.oid = c.conrelid
      JOIN pg_namespace n ON n.oid = t.relnamespace
     WHERE n.nspname = 'public'
       AND t.relname = 'movies'
       AND c.contype = 'u'
       AND (
         SELECT array_agg(a.attname::text ORDER BY a.attname::text)
           FROM unnest(c.conkey) AS k(attnum)
           JOIN pg_attribute a ON a.attrelid = t.oid AND a.attnum = k.attnum
       ) = ARRAY['tmdb_id']
  LOOP
    EXECUTE format('ALTER TABLE public.movies DROP CONSTRAINT IF EXISTS %I', v_con.conname);
  END LOOP;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'uq_movies_media_tmdb'
  ) THEN
    ALTER TABLE public.movies
      ADD CONSTRAINT uq_movies_media_tmdb UNIQUE (media_type, tmdb_id);
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_movies_media_tmdb
  ON public.movies(media_type, tmdb_id);

-- 2. public.user_movies: add media_type + composite uniqueness (user_id, media_type, tmdb_id)
ALTER TABLE public.user_movies
  ADD COLUMN IF NOT EXISTS media_type TEXT NOT NULL DEFAULT 'movie';

UPDATE public.user_movies
   SET media_type = 'movie'
 WHERE media_type IS NULL OR media_type NOT IN ('movie', 'tv');

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'chk_user_movies_media_type'
  ) THEN
    ALTER TABLE public.user_movies
      ADD CONSTRAINT chk_user_movies_media_type CHECK (media_type IN ('movie', 'tv'));
  END IF;
END $$;

ALTER TABLE public.user_movies
  DROP CONSTRAINT IF EXISTS uq_user_movie;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'uq_user_movie_media'
  ) THEN
    ALTER TABLE public.user_movies
      ADD CONSTRAINT uq_user_movie_media UNIQUE (user_id, media_type, tmdb_id);
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_user_movies_user_media_status
  ON public.user_movies(user_id, media_type, status);

-- 3. public.collection_movies & public.movie_activities: additive media_type column
ALTER TABLE public.collection_movies
  ADD COLUMN IF NOT EXISTS media_type TEXT NOT NULL DEFAULT 'movie';

UPDATE public.collection_movies
   SET media_type = 'movie'
 WHERE media_type IS NULL OR media_type NOT IN ('movie', 'tv');

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'chk_collection_movies_media_type'
  ) THEN
    ALTER TABLE public.collection_movies
      ADD CONSTRAINT chk_collection_movies_media_type CHECK (media_type IN ('movie', 'tv'));
  END IF;
END $$;

ALTER TABLE public.movie_activities
  ADD COLUMN IF NOT EXISTS media_type TEXT NOT NULL DEFAULT 'movie';

UPDATE public.movie_activities
   SET media_type = 'movie'
 WHERE media_type IS NULL OR media_type NOT IN ('movie', 'tv');

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'chk_movie_activities_media_type'
  ) THEN
    ALTER TABLE public.movie_activities
      ADD CONSTRAINT chk_movie_activities_media_type CHECK (media_type IN ('movie', 'tv'));
  END IF;
END $$;

-- 4. Upgrade ensure_movie_catalog_entry RPC safely with optional p_media_type
CREATE OR REPLACE FUNCTION public.ensure_movie_catalog_entry(
  p_tmdb_id INTEGER,
  p_title TEXT,
  p_original_title TEXT DEFAULT NULL,
  p_overview TEXT DEFAULT NULL,
  p_poster_path TEXT DEFAULT NULL,
  p_backdrop_path TEXT DEFAULT NULL,
  p_release_date TEXT DEFAULT NULL,
  p_runtime INTEGER DEFAULT NULL,
  p_vote_average NUMERIC DEFAULT NULL,
  p_vote_count INTEGER DEFAULT NULL,
  p_genres JSONB DEFAULT NULL,
  p_media_type TEXT DEFAULT 'movie'
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_movie_id UUID;
  v_clean_title TEXT;
  v_media_type TEXT;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required to catalog titles' USING ERRCODE = '42501';
  END IF;

  IF p_tmdb_id IS NULL OR p_tmdb_id <= 0 THEN
    RAISE EXCEPTION 'Valid TMDB ID is required' USING ERRCODE = '22023';
  END IF;

  v_media_type := CASE WHEN p_media_type = 'tv' THEN 'tv' ELSE 'movie' END;
  v_clean_title := COALESCE(NULLIF(btrim(p_title), ''), CASE WHEN v_media_type = 'tv' THEN 'Untitled Series' ELSE 'Untitled Film' END);

  INSERT INTO public.movies (
    tmdb_id,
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
    genres,
    metadata_updated_at
  ) VALUES (
    p_tmdb_id,
    v_media_type,
    v_clean_title,
    COALESCE(NULLIF(btrim(p_original_title), ''), v_clean_title),
    p_overview,
    p_poster_path,
    p_backdrop_path,
    p_release_date,
    p_runtime,
    p_vote_average,
    p_vote_count,
    p_genres,
    timezone('utc'::text, now())
  )
  ON CONFLICT (media_type, tmdb_id) DO UPDATE SET
    overview = COALESCE(public.movies.overview, EXCLUDED.overview),
    poster_path = COALESCE(public.movies.poster_path, EXCLUDED.poster_path),
    backdrop_path = COALESCE(public.movies.backdrop_path, EXCLUDED.backdrop_path),
    release_date = COALESCE(public.movies.release_date, EXCLUDED.release_date),
    runtime = COALESCE(public.movies.runtime, EXCLUDED.runtime),
    vote_average = COALESCE(public.movies.vote_average, EXCLUDED.vote_average),
    vote_count = COALESCE(public.movies.vote_count, EXCLUDED.vote_count),
    genres = COALESCE(public.movies.genres, EXCLUDED.genres)
  RETURNING id INTO v_movie_id;

  RETURN v_movie_id;
END;
$$;

REVOKE ALL ON FUNCTION public.ensure_movie_catalog_entry(
  INTEGER, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, INTEGER, NUMERIC, INTEGER, JSONB, TEXT
) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.ensure_movie_catalog_entry(
  INTEGER, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, INTEGER, NUMERIC, INTEGER, JSONB, TEXT
) TO authenticated;
