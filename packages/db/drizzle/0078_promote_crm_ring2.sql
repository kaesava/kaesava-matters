-- Promote tm_customers, tm_sites, tm_customer_sites to Ring 2 reusable CRM tables (contacts, sites, contact_sites)
ALTER TABLE IF EXISTS "tm_customers" RENAME TO "contacts";
--> statement-breakpoint
ALTER TABLE IF EXISTS "contacts" RENAME COLUMN "customer_type" TO "contact_type";
--> statement-breakpoint
ALTER TABLE IF EXISTS "contacts" RENAME COLUMN "abn" TO "tax_id";
--> statement-breakpoint
ALTER TABLE IF EXISTS "contacts" ALTER COLUMN "contact_type" SET DEFAULT 'INDIVIDUAL';
--> statement-breakpoint
ALTER TABLE IF EXISTS "contacts" ADD COLUMN IF NOT EXISTS "metadata" jsonb;
--> statement-breakpoint
ALTER TABLE IF EXISTS "tm_sites" RENAME TO "sites";
--> statement-breakpoint
ALTER TABLE IF EXISTS "sites" RENAME COLUMN "key_safe_code" TO "access_code";
--> statement-breakpoint
ALTER TABLE IF EXISTS "sites" ADD COLUMN IF NOT EXISTS "metadata" jsonb;
--> statement-breakpoint
ALTER TABLE IF EXISTS "tm_customer_sites" RENAME TO "contact_sites";
--> statement-breakpoint
ALTER TABLE IF EXISTS "contact_sites" RENAME COLUMN "customer_id" TO "contact_id";
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "contacts_tenant_app_idx" ON "contacts" ("tenant_id", "app_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "sites_tenant_app_idx" ON "sites" ("tenant_id", "app_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "contact_sites_tenant_app_idx" ON "contact_sites" ("tenant_id", "app_id");
