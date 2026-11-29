ALTER TABLE "tm_quotes"
  ADD COLUMN IF NOT EXISTS "previous_quote_id" uuid REFERENCES "tm_quotes"("id") ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS "change_request_note" text,
  ADD COLUMN IF NOT EXISTS "change_requested_at" timestamp with time zone;

ALTER TABLE "tm_jobs"
  ADD COLUMN IF NOT EXISTS "status_reason" text,
  ADD COLUMN IF NOT EXISTS "repeated_from_job_id" uuid REFERENCES "tm_jobs"("id") ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS "repeat_reminder_date" date,
  ADD COLUMN IF NOT EXISTS "repeat_interval_days" integer,
  ADD COLUMN IF NOT EXISTS "repeat_reminder_status" varchar(16);

CREATE INDEX IF NOT EXISTS "tm_jobs_repeat_reminder_due_idx"
  ON "tm_jobs" ("tenant_id", "app_id", "repeat_reminder_date")
  WHERE "repeat_reminder_status" = 'PENDING' AND "archived_at" IS NULL;

DO $$ BEGIN
  IF to_regclass('public.tm_pricebook_items') IS NOT NULL THEN
    ALTER TABLE "tm_pricebook_items"
      ADD COLUMN IF NOT EXISTS "suggest_repeat" boolean NOT NULL DEFAULT false,
      ADD COLUMN IF NOT EXISTS "default_repeat_days" integer;
  END IF;
END $$;

ALTER TABLE "tm_business_profiles"
  ADD COLUMN IF NOT EXISTS "workflow_preset" varchar(32) NOT NULL DEFAULT 'QUICK_SERVICE',
  ADD COLUMN IF NOT EXISTS "require_timesheet_approval" boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "auto_sync_single_visit" boolean NOT NULL DEFAULT true;
