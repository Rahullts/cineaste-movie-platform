-- ==============================================================================
-- CINEASTE: MIGRATION 08 - IMPORT BATCH TRACKING & SAFE ATOMIC UNDO
-- ==============================================================================
-- Idempotent, non-destructive additive migration:
-- 1. Creates public.import_batches to track every CSV/Letterboxd import batch.
-- 2. Adds nullable import_batch_id columns to user_movies, movie_activities, and collections.
-- 3. Enables strict per-user RLS (auth.uid() = user_id).
-- 4. Adds SECURITY INVOKER RPC public.undo_import_batch to safely remove only
--    import-created personal records in a single transaction while respecting RLS
--    and never touching shared public.movies catalog rows.
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.import_batches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  filename TEXT,
  imported_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  added_tmdb_ids INTEGER[] NOT NULL DEFAULT '{}'::integer[],
  updated_tmdb_ids INTEGER[] NOT NULL DEFAULT '{}'::integer[],
  updated_snapshots JSONB NOT NULL DEFAULT '[]'::jsonb,
  skipped_tmdb_ids INTEGER[] NOT NULL DEFAULT '{}'::integer[],
  collection_ids UUID[] NOT NULL DEFAULT '{}'::uuid[],
  activity_ids TEXT[] NOT NULL DEFAULT '{}'::text[],
  total_parsed INTEGER NOT NULL DEFAULT 0,
  unmatched_count INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'completed'
    CHECK (status IN ('completed', 'partial', 'undone', 'failed')),
  removed_count INTEGER NOT NULL DEFAULT 0,
  undone_at TIMESTAMPTZ,
  error_message TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_import_batches_user_imported
  ON public.import_batches(user_id, imported_at DESC);

ALTER TABLE public.user_movies
  ADD COLUMN IF NOT EXISTS import_batch_id UUID REFERENCES public.import_batches(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_user_movies_user_import_batch
  ON public.user_movies(user_id, import_batch_id)
  WHERE import_batch_id IS NOT NULL;

ALTER TABLE public.movie_activities
  ADD COLUMN IF NOT EXISTS import_batch_id UUID REFERENCES public.import_batches(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_movie_activities_user_import_batch
  ON public.movie_activities(user_id, import_batch_id)
  WHERE import_batch_id IS NOT NULL;

ALTER TABLE public.collections
  ADD COLUMN IF NOT EXISTS import_batch_id UUID REFERENCES public.import_batches(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_collections_user_import_batch
  ON public.collections(user_id, import_batch_id)
  WHERE import_batch_id IS NOT NULL;

ALTER TABLE public.import_batches ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own import batches" ON public.import_batches;
CREATE POLICY "Users can view own import batches"
  ON public.import_batches FOR SELECT
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert own import batches" ON public.import_batches;
CREATE POLICY "Users can insert own import batches"
  ON public.import_batches FOR INSERT
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own import batches" ON public.import_batches;
CREATE POLICY "Users can update own import batches"
  ON public.import_batches FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own import batches" ON public.import_batches;
CREATE POLICY "Users can delete own import batches"
  ON public.import_batches FOR DELETE
  USING (auth.uid() = user_id);

-- Atomic, RLS-respecting batch undo RPC.
-- Never deletes from public.movies (shared catalog).
-- Prevents duplicate removal and strictly scopes every delete to auth.uid().
CREATE OR REPLACE FUNCTION public.undo_import_batch(
  p_batch_id UUID,
  p_tmdb_ids INTEGER[] DEFAULT NULL,
  p_remove_collections BOOLEAN DEFAULT true,
  p_remove_activities BOOLEAN DEFAULT true
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_batch public.import_batches%ROWTYPE;
  v_target_ids INTEGER[];
  v_removed_movies INTEGER := 0;
  v_removed_activities INTEGER := 0;
  v_removed_collections INTEGER := 0;
  v_remaining_count INTEGER := 0;
  v_new_status TEXT;
  v_snap JSONB;
  v_snap_tmdb INTEGER;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required to undo an import batch';
  END IF;

  SELECT *
    INTO v_batch
    FROM public.import_batches
   WHERE id = p_batch_id
     AND user_id = v_uid
   FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Import batch not found for current user';
  END IF;

  IF v_batch.status = 'undone' THEN
    RETURN jsonb_build_object(
      'removed_movies', 0,
      'removed_activities', 0,
      'removed_collections', 0,
      'reverted_movies', 0,
      'skipped_movies', 0,
      'status', 'undone',
      'already_undone', true
    );
  END IF;

  IF p_tmdb_ids IS NULL THEN
    v_target_ids := COALESCE(v_batch.added_tmdb_ids, '{}'::integer[]);
  ELSE
    SELECT COALESCE(array_agg(x), '{}'::integer[])
      INTO v_target_ids
      FROM (
        SELECT DISTINCT unnest(COALESCE(p_tmdb_ids, '{}'::integer[])) AS x
        INTERSECT
        SELECT unnest(COALESCE(v_batch.added_tmdb_ids, '{}'::integer[])) AS x
      ) s;
  END IF;

  IF array_length(v_target_ids, 1) > 0 THEN
    DELETE FROM public.user_movies
     WHERE user_id = v_uid
       AND tmdb_id = ANY(v_target_ids);
    GET DIAGNOSTICS v_removed_movies = ROW_COUNT;
  END IF;

  IF p_remove_activities THEN
    DELETE FROM public.movie_activities
     WHERE user_id = v_uid
       AND (
         import_batch_id = p_batch_id
         OR (metadata->>'import_batch_id') = p_batch_id::text
       )
       AND (
         array_length(v_target_ids, 1) IS NULL
         OR tmdb_id = ANY(v_target_ids)
         OR tmdb_id IS NULL
       );
    GET DIAGNOSTICS v_removed_activities = ROW_COUNT;
  END IF;

  IF p_remove_collections AND array_length(v_batch.collection_ids, 1) > 0 THEN
    DELETE FROM public.collections
     WHERE user_id = v_uid
       AND id = ANY(v_batch.collection_ids);
    GET DIAGNOSTICS v_removed_collections = ROW_COUNT;
  END IF;

  -- Restore pre-import snapshots for previously existing movies touched by this batch
  IF v_batch.updated_snapshots IS NOT NULL AND jsonb_typeof(v_batch.updated_snapshots) = 'array' THEN
    FOR v_snap IN SELECT * FROM jsonb_array_elements(v_batch.updated_snapshots)
    LOOP
      v_snap_tmdb := (v_snap->>'tmdb_id')::integer;
      IF v_snap_tmdb IS NOT NULL THEN
        UPDATE public.user_movies
           SET status = COALESCE(v_snap->>'status', status),
               personal_rating = CASE
                 WHEN v_snap ? 'rating' AND v_snap->>'rating' IS NOT NULL
                   THEN (v_snap->>'rating')::numeric
                 WHEN v_snap ? 'rating'
                   THEN NULL
                 ELSE personal_rating
               END,
               review = CASE
                 WHEN v_snap ? 'review' THEN v_snap->>'review'
                 ELSE review
               END,
               watched_date = CASE
                 WHEN v_snap ? 'watched_date' THEN (v_snap->>'watched_date')::date
                 ELSE watched_date
               END,
               is_favorite = COALESCE((v_snap->>'is_favorite')::boolean, is_favorite),
               updated_at = timezone('utc'::text, now())
         WHERE user_id = v_uid
           AND tmdb_id = v_snap_tmdb;
      END IF;
    END LOOP;
  END IF;

  SELECT COUNT(*)
    INTO v_remaining_count
    FROM public.user_movies
   WHERE user_id = v_uid
     AND tmdb_id = ANY(COALESCE(v_batch.added_tmdb_ids, '{}'::integer[]));

  v_new_status := CASE WHEN v_remaining_count = 0 THEN 'undone' ELSE 'partial' END;

  UPDATE public.import_batches
     SET status = v_new_status,
         removed_count = COALESCE(removed_count, 0) + v_removed_movies,
         undone_at = timezone('utc'::text, now())
   WHERE id = p_batch_id
     AND user_id = v_uid;

  RETURN jsonb_build_object(
    'removed_movies', v_removed_movies,
    'removed_activities', v_removed_activities,
    'removed_collections', v_removed_collections,
    'skipped_movies', GREATEST(COALESCE(array_length(v_target_ids, 1), 0) - v_removed_movies, 0),
    'status', v_new_status,
    'already_undone', false
  );
END;
$$;
