DROP TABLE IF EXISTS "tm_purchase_orders" CASCADE;
DROP TABLE IF EXISTS "tm_supplier_bills" CASCADE;

ALTER TABLE "tm_material_usages"
  ADD COLUMN IF NOT EXISTS "supplier_name" varchar(255),
  ADD COLUMN IF NOT EXISTS "receipt_date" date,
  ADD COLUMN IF NOT EXISTS "receipt_file_note_id" uuid REFERENCES "file_notes"("id"),
  ADD COLUMN IF NOT EXISTS "source" varchar(24) NOT NULL DEFAULT 'MANUAL';

CREATE INDEX IF NOT EXISTS "tm_material_usages_job_idx"
  ON "tm_material_usages" ("tenant_id", "job_id")
  WHERE "archived_at" IS NULL;
