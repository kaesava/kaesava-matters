import { pgTable, uuid, varchar, text, integer, numeric, jsonb } from "drizzle-orm/pg-core";
import { tenantAndTimestamps } from "./base.js";

/**
 * Ring 2 CRM contact record (e.g. Customer, Client, Patient) reusable across all Kaesava apps.
 */
export const contacts = pgTable("contacts", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: varchar("name", { length: 255 }).notNull(),
  companyName: varchar("company_name", { length: 255 }),
  contactType: varchar("contact_type", { length: 32 }).notNull().default("INDIVIDUAL"),
  email: varchar("email", { length: 255 }),
  phone: varchar("phone", { length: 40 }),
  mobile: varchar("mobile", { length: 40 }),
  taxId: varchar("tax_id", { length: 32 }),
  billingAddress: text("billing_address"),
  paymentTermsDays: integer("payment_terms_days"),
  creditBalance: numeric("credit_balance", { precision: 12, scale: 2 }).notNull().default("0.00"),
  notes: text("notes"),
  metadata: jsonb("metadata").$type<Record<string, unknown>>(),
  ...tenantAndTimestamps,
});
