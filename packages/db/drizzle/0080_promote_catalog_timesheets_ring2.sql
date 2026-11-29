-- Promote tm_pricebook_items -> catalog_items and tm_time_entries -> time_entries (Ring 2, idempotent)
ALTER TABLE IF EXISTS "tm_pricebook_items" RENAME TO "catalog_items";
--> statement-breakpoint
ALTER TABLE IF EXISTS "catalog_items" ALTER COLUMN "item_type" SET DEFAULT 'SERVICE';
--> statement-breakpoint
ALTER TABLE IF EXISTS "catalog_items" ALTER COLUMN "tax_code" SET DEFAULT 'TAX';
--> statement-breakpoint
ALTER TABLE IF EXISTS "catalog_items" ADD COLUMN IF NOT EXISTS "metadata" jsonb;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "catalog_items_tenant_app_idx" ON "catalog_items" ("tenant_id", "app_id");
--> statement-breakpoint
ALTER TABLE IF EXISTS "tm_time_entries" RENAME TO "time_entries";
--> statement-breakpoint
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'time_entries' AND column_name = 'job_id') THEN
    ALTER TABLE "time_entries" RENAME COLUMN "job_id" TO "entity_id";
  END IF;
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'time_entries' AND column_name = 'visit_id') THEN
    ALTER TABLE "time_entries" RENAME COLUMN "visit_id" TO "sub_entity_id";
  END IF;
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'time_entries' AND column_name = 'approval_status') THEN
    ALTER TABLE "time_entries" RENAME COLUMN "approval_status" TO "status";
  END IF;
END $$;
--> statement-breakpoint
ALTER TABLE IF EXISTS "time_entries" ALTER COLUMN "entity_id" DROP NOT NULL;
--> statement-breakpoint
ALTER TABLE IF EXISTS "time_entries" DROP CONSTRAINT IF EXISTS "tm_time_entries_job_id_tm_jobs_id_fk";
--> statement-breakpoint
ALTER TABLE IF EXISTS "time_entries" ADD COLUMN IF NOT EXISTS "entity_type" varchar(40) NOT NULL DEFAULT 'WORK_ORDER';
--> statement-breakpoint
ALTER TABLE IF EXISTS "time_entries" DROP CONSTRAINT IF EXISTS "tm_time_entries_visit_id_tm_job_visits_id_fk";
--> statement-breakpoint
ALTER TABLE IF EXISTS "time_entries" ALTER COLUMN "status" SET DEFAULT 'LOGGED';
--> statement-breakpoint
ALTER TABLE IF EXISTS "time_entries" ADD COLUMN IF NOT EXISTS "metadata" jsonb;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "time_entries_tenant_app_idx" ON "time_entries" ("tenant_id", "app_id");
