import { pgTable, uuid, varchar, text, numeric, jsonb } from "drizzle-orm/pg-core";
import { tenantAndTimestamps } from "./base.js";

/**
 * Ring 2 CRM physical site/location with geocoded coordinates and access instructions.
 */
export const sites = pgTable("sites", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: varchar("name", { length: 255 }).notNull(),
  addressLine1: varchar("address_line_1", { length: 255 }).notNull(),
  addressLine2: varchar("address_line_2", { length: 255 }),
  suburb: varchar("suburb", { length: 120 }),
  state: varchar("state", { length: 64 }),
  postcode: varchar("postcode", { length: 20 }),
  country: varchar("country", { length: 80 }).notNull().default("AU"),
  latitude: numeric("latitude", { precision: 10, scale: 7 }),
  longitude: numeric("longitude", { precision: 10, scale: 7 }),
  accessNotes: text("access_notes"),
  accessCode: varchar("access_code", { length: 64 }),
  siteContactName: varchar("site_contact_name", { length: 255 }),
  siteContactPhone: varchar("site_contact_phone", { length: 40 }),
  metadata: jsonb("metadata").$type<Record<string, unknown>>(),
  ...tenantAndTimestamps,
});
