import { pgTable, uuid, varchar, boolean } from "drizzle-orm/pg-core";
import { tenantAndTimestamps } from "./base.js";
import { contacts } from "./contact.js";
import { sites } from "./site.js";

/**
 * Many-to-many link between Ring 2 CRM contacts and sites (owner, tenant, property manager, billing contact).
 */
export const contactSites = pgTable("contact_sites", {
  id: uuid("id").defaultRandom().primaryKey(),
  contactId: uuid("contact_id")
    .notNull()
    .references(() => contacts.id),
  siteId: uuid("site_id")
    .notNull()
    .references(() => sites.id),
  relationshipRole: varchar("relationship_role", { length: 40 }).notNull().default("OWNER"),
  isPrimary: boolean("is_primary").notNull().default(false),
  ...tenantAndTimestamps,
});
