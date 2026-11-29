-- Migration 0077: Scope user_preferences by (user_id, app_id) and add per-app profile & legal consent columns

ALTER TABLE "user_preferences"
  ADD COLUMN IF NOT EXISTS "app_id" uuid REFERENCES "apps"("id"),
  ADD COLUMN IF NOT EXISTS "display_name" text,
  ADD COLUMN IF NOT EXISTS "avatar_url" text,
  ADD COLUMN IF NOT EXISTS "terms_accepted_at" timestamp with time zone,
  ADD COLUMN IF NOT EXISTS "terms_version" text,
  ADD COLUMN IF NOT EXISTS "privacy_version" text;

-- Backfill existing rows with Money Matters default app_id and user profile/legal columns
UPDATE "user_preferences" up
SET
  "app_id" = COALESCE(
    up."app_id",
    (SELECT "id" FROM "apps" WHERE "slug" = 'money-matters' LIMIT 1),
    (SELECT "id" FROM "apps" LIMIT 1)
  ),
  "display_name" = COALESCE(up."display_name", u."display_name"),
  "avatar_url" = COALESCE(up."avatar_url", u."avatar_url"),
  "terms_accepted_at" = COALESCE(up."terms_accepted_at", u."terms_accepted_at"),
  "terms_version" = COALESCE(up."terms_version", u."terms_version"),
  "privacy_version" = COALESCE(up."privacy_version", u."privacy_version")
FROM "users" u
WHERE up."user_id" = u."id";

-- Drop global unique constraint/index on user_id
ALTER TABLE "user_preferences" DROP CONSTRAINT IF EXISTS "user_preferences_user_id_key";
ALTER TABLE "user_preferences" DROP CONSTRAINT IF EXISTS "user_preferences_user_id_unique";
DROP INDEX IF EXISTS "idx_user_prefs_user_id_unique";
DROP INDEX IF EXISTS "user_preferences_user_id_unique";

-- Insert per-app rows for any additional apps a user already belongs to
INSERT INTO "user_preferences" (
  "user_id",
  "app_id",
  "display_name",
  "avatar_url",
  "terms_accepted_at",
  "terms_version",
  "privacy_version",
  "language",
  "timezone",
  "show_icons",
  "notification_email",
  "phone_country_code",
  "phone_number",
  "telemetry_consent",
  "hide_amounts_in_notifications",
  "created_at",
  "updated_at"
)
SELECT DISTINCT ON (tu."user_id", t."app_id")
  tu."user_id",
  t."app_id",
  u."display_name",
  u."avatar_url",
  u."terms_accepted_at",
  u."terms_version",
  u."privacy_version",
  COALESCE(existing."language", 'en'),
  existing."timezone",
  COALESCE(existing."show_icons", true),
  existing."notification_email",
  existing."phone_country_code",
  existing."phone_number",
  existing."telemetry_consent",
  COALESCE(existing."hide_amounts_in_notifications", false),
  NOW(),
  NOW()
FROM "tenant_users" tu
INNER JOIN "tenants" t ON t."id" = tu."tenant_id"
INNER JOIN "users" u ON u."id" = tu."user_id"
LEFT JOIN "user_preferences" existing ON existing."user_id" = tu."user_id"
WHERE NOT EXISTS (
  SELECT 1
  FROM "user_preferences" target
  WHERE target."user_id" = tu."user_id"
    AND target."app_id" = t."app_id"
);

ALTER TABLE "user_preferences" ALTER COLUMN "app_id" SET NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS "user_preferences_user_app_uidx"
  ON "user_preferences" ("user_id", "app_id");
