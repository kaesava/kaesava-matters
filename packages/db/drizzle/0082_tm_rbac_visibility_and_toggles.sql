-- 0082_tm_rbac_visibility_and_toggles.sql
-- Adds tenant-level Tradie commercial/margin toggles, per-tradie job visibility scope,
-- and SECURITY DEFINER portal token tenant-id resolvers for FORCE ROW LEVEL SECURITY.

ALTER TABLE "tm_business_profiles"
  ADD COLUMN IF NOT EXISTS "tradie_can_send_quotes" boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS "tradie_can_invoice_and_collect_payment" boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "admin_can_view_margins_and_wages" boolean NOT NULL DEFAULT true;

ALTER TABLE "tm_team_member_profiles"
  ADD COLUMN IF NOT EXISTS "job_visibility" varchar(20) NOT NULL DEFAULT 'ASSIGNED_ONLY';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'tm_team_member_profiles_job_visibility_check'
  ) THEN
    ALTER TABLE "tm_team_member_profiles"
      ADD CONSTRAINT "tm_team_member_profiles_job_visibility_check"
      CHECK ("job_visibility" IN ('ASSIGNED_ONLY', 'ALL_JOBS'));
  END IF;
END $$;

CREATE OR REPLACE FUNCTION tm_resolve_quote_portal_tenant(p_token_hash text)
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT tenant_id
  FROM tm_quotes
  WHERE portal_token_hash = p_token_hash
    AND archived_at IS NULL
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION tm_resolve_invoice_portal_tenant(p_token_hash text)
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT tenant_id
  FROM tm_invoices
  WHERE portal_token_hash = p_token_hash
    AND archived_at IS NULL
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION tm_resolve_review_request_tenant(p_review_id uuid)
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT tenant_id
  FROM tm_review_requests
  WHERE id = p_review_id
    AND archived_at IS NULL
  LIMIT 1;
$$;
