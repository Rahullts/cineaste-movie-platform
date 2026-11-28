-- ==============================================================================
-- CINEASTE: MIGRATION 06 - EXTENDED ACTIVITIES, ONBOARDING PREFS & CAPTURES
-- ==============================================================================
-- Idempotent, non-destructive additive migration:
-- 1. Broadens chk_movie_activities_type cleanly to persist all diary events.
-- 2. Adds onboarding/language metadata columns to user_preferences.
-- 3. Creates private per-user discovery_captures table with strict RLS.
-- ==============================================================================

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'chk_movie_activities_type'
  ) THEN
    ALTER TABLE public.movie_activities
      DROP CONSTRAINT chk_movie_activities_type;
  END IF;

  ALTER TABLE public.movie_activities
    ADD CONSTRAINT chk_movie_activities_type
    CHECK (
      activity_type IN (
        'viewed',
        'added',
        'watched',
        'favorited',
        'rated',
        'reviewed',
        'collected',
        'created_collection',
        'captured',
        'imported'
      )
    )
    NOT VALID;
END $$;

ALTER TABLE public.user_preferences
  ADD COLUMN IF NOT EXISTS onboarding_completed BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE public.user_preferences
  ADD COLUMN IF NOT EXISTS preferred_languages JSONB NOT NULL DEFAULT '[]'::jsonb;

CREATE TABLE IF NOT EXISTS public.discovery_captures (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  source_url TEXT,
  source_platform TEXT NOT NULL DEFAULT 'link',
  extracted_title TEXT NOT NULL,
  tmdb_id INTEGER,
  matched_movie_title TEXT,
  confidence TEXT NOT NULL DEFAULT 'medium',
  note TEXT,
  status TEXT NOT NULL DEFAULT 'saved',
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_discovery_captures_user
  ON public.discovery_captures(user_id, created_at DESC);

ALTER TABLE public.discovery_captures ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users manage only own discovery captures" ON public.discovery_captures;
CREATE POLICY "Users manage only own discovery captures"
  ON public.discovery_captures FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);
