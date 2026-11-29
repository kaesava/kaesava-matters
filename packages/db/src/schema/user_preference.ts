import { pgTable, uuid, boolean, timestamp, varchar, text, uniqueIndex } from "drizzle-orm/pg-core";
import { apps } from "./app.js";
import { users } from "./user.js";

/**
 * Per-app user profile, preferences, and legal consent (1:1 per user_id + app_id).
 * Scoped by `(userId, appId)` so profile details, notification contacts,
 * telemetry consent, and legal acceptance are isolated per Kaesava product.
 */
export const userPreferences = pgTable(
  "user_preferences",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    appId: uuid("app_id").notNull().references(() => apps.id),
    displayName: text("display_name"),
    avatarUrl: text("avatar_url"),
    termsAcceptedAt: timestamp("terms_accepted_at", { withTimezone: true }),
    termsVersion: text("terms_version"),
    privacyVersion: text("privacy_version"),
    language: varchar("language", { length: 10 }).notNull().default("en"),
    timezone: varchar("timezone", { length: 100 }),
    showIcons: boolean("show_icons").notNull().default(true),
    notificationEmail: varchar("notification_email", { length: 255 }),
    phoneCountryCode: varchar("phone_country_code", { length: 10 }),
    phoneNumber: varchar("phone_number", { length: 50 }),
    telemetryConsent: varchar("telemetry_consent", { length: 16 }),
    hideAmountsInNotifications: boolean("hide_amounts_in_notifications").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    createdBy: uuid("created_by"),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
    updatedBy: uuid("updated_by"),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    archivedBy: uuid("archived_by"),
  },
  (table) => [
    uniqueIndex("user_preferences_user_app_uidx").on(table.userId, table.appId),
  ]
);
