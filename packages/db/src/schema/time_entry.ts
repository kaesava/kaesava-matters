import { pgTable, uuid, varchar, text, integer, numeric, boolean, timestamp, jsonb } from "drizzle-orm/pg-core";
import { tenantAndTimestamps } from "./base.js";
import { users } from "./user.js";

/**
 * Ring 2 reusable time entry with decoupled entity reference (e.g. WORK_ORDER, PROJECT, CASE)
 * and immutable hourly cost/charge snapshots.
 */
export const timeEntries = pgTable("time_entries", {
  id: uuid("id").defaultRandom().primaryKey(),
  entityType: varchar("entity_type", { length: 40 }).notNull().default("WORK_ORDER"),
  entityId: uuid("entity_id"),
  subEntityId: uuid("sub_entity_id"),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id),
  startedAt: timestamp("started_at", { withTimezone: true }).notNull(),
  endedAt: timestamp("ended_at", { withTimezone: true }),
  durationMinutes: integer("duration_minutes").notNull().default(0),
  breakMinutes: integer("break_minutes").notNull().default(0),
  isBillable: boolean("is_billable").notNull().default(true),
  status: varchar("status", { length: 24 }).notNull().default("LOGGED"),
  approvedBy: uuid("approved_by").references(() => users.id),
  approvedAt: timestamp("approved_at", { withTimezone: true }),
  hourlyCostSnapshot: numeric("hourly_cost_snapshot", { precision: 10, scale: 2 }).notNull().default("0.00"),
  hourlyChargeSnapshot: numeric("hourly_charge_snapshot", { precision: 10, scale: 2 }).notNull().default("0.00"),
  invoicedInInvoiceId: uuid("invoiced_in_invoice_id"),
  rejectionReason: text("rejection_reason"),
  payrollExportedAt: timestamp("payroll_exported_at", { withTimezone: true }),
  notes: text("notes"),
  clientMutationId: varchar("client_mutation_id", { length: 120 }),
  metadata: jsonb("metadata").$type<Record<string, unknown>>(),
  ...tenantAndTimestamps,
});
