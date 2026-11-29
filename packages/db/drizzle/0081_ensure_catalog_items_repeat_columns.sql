-- Ensure catalog_items has repeat columns even if 0079 ran before table rename or on catalog_items directly
ALTER TABLE IF EXISTS "catalog_items"
  ADD COLUMN IF NOT EXISTS "suggest_repeat" boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "default_repeat_days" integer;
