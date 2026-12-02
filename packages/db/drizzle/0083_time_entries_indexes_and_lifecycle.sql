-- Add rejection_reason, payroll_exported_at, and partial query indexes to time_entries
ALTER TABLE "time_entries" ADD COLUMN IF NOT EXISTS "rejection_reason" text;
--> statement-breakpoint
ALTER TABLE "time_entries" ADD COLUMN IF NOT EXISTS "payroll_exported_at" timestamp with time zone;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "time_entries_tenant_app_entity_idx"
  ON "time_entries" ("tenant_id", "app_id", "entity_type", "entity_id")
  WHERE "archived_at" IS NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "time_entries_tenant_app_user_started_idx"
  ON "time_entries" ("tenant_id", "app_id", "user_id", "started_at" DESC)
  WHERE "archived_at" IS NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "time_entries_tenant_app_status_idx"
  ON "time_entries" ("tenant_id", "app_id", "status")
  WHERE "archived_at" IS NULL;
