-- ==============================================================================
-- CINEASTE: MIGRATION 07 - AUTHENTICATED KYC & BANK / UPI MANDATES
-- ==============================================================================
-- Stores masked billing mandate tokens and KYC verification metadata
-- strictly scoped by user_id RLS. Raw bank numbers or full tax IDs are never stored.
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.payment_mandates (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  mandate_id TEXT NOT NULL,
  method TEXT NOT NULL CHECK (method IN ('upi', 'bank_mandate')),
  upi_vpa TEXT,
  bank_name TEXT,
  ifsc_code TEXT,
  account_last4 TEXT,
  kyc_full_name TEXT NOT NULL,
  kyc_pan_masked TEXT NOT NULL,
  kyc_city TEXT,
  kyc_pin_code TEXT,
  kyc_verified_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  mandate_status TEXT NOT NULL DEFAULT 'authorized' CHECK (mandate_status IN ('authorized', 'revoked')),
  auth_method TEXT NOT NULL DEFAULT 'password_reauth',
  environment TEXT NOT NULL DEFAULT 'sandbox',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE TABLE IF NOT EXISTS public.billing_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  receipt_no TEXT NOT NULL,
  mandate_id TEXT NOT NULL,
  plan TEXT NOT NULL CHECK (plan IN ('free', 'pro', 'premium')),
  billing_cycle TEXT NOT NULL DEFAULT 'monthly' CHECK (billing_cycle IN ('monthly', 'annual')),
  amount_inr INTEGER NOT NULL DEFAULT 0,
  payment_method TEXT NOT NULL,
  payment_handle TEXT,
  status TEXT NOT NULL DEFAULT 'mandate_authorized',
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_billing_transactions_user
  ON public.billing_transactions(user_id, created_at DESC);

ALTER TABLE public.payment_mandates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.billing_transactions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users manage only own payment mandates" ON public.payment_mandates;
CREATE POLICY "Users manage only own payment mandates"
  ON public.payment_mandates FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users view and log only own billing transactions" ON public.billing_transactions;
CREATE POLICY "Users view and log only own billing transactions"
  ON public.billing_transactions FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);
