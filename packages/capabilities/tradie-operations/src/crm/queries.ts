import { and, desc, eq, ilike, isNull, or } from "drizzle-orm";
import {
  contacts,
  contactSites,
  tmJobs,
  sites,
  type DbOrTx,
} from "@kaesava/db/rings/tradie-matters";

export async function listCustomersQuery(
  db: DbOrTx,
  tenantId: string,
  appId: string,
  search?: string,
  limit = 50
) {
  const term = search?.trim();
  const searchCond = term
    ? or(
        ilike(contacts.name, `%${term}%`),
        ilike(contacts.companyName, `%${term}%`),
        ilike(contacts.email, `%${term}%`)
      )
    : undefined;

  return db
    .select()
    .from(contacts)
    .where(
      and(
        eq(contacts.tenantId, tenantId),
        eq(contacts.appId, appId),
        isNull(contacts.archivedAt),
        searchCond
      )
    )
    .orderBy(desc(contacts.updatedAt))
    .limit(limit);
}

export async function getCustomerQuery(db: DbOrTx, tenantId: string, appId: string, id: string) {
  const [customer] = await db
    .select()
    .from(contacts)
    .where(
      and(
        eq(contacts.id, id),
        eq(contacts.tenantId, tenantId),
        eq(contacts.appId, appId),
        isNull(contacts.archivedAt)
      )
    )
    .limit(1);
  return customer ?? null;
}

export async function listSitesQuery(
  db: DbOrTx,
  tenantId: string,
  appId: string,
  search?: string,
  limit = 50
) {
  const term = search?.trim();
  const searchCond = term
    ? or(
        ilike(sites.name, `%${term}%`),
        ilike(sites.addressLine1, `%${term}%`),
        ilike(sites.suburb, `%${term}%`)
      )
    : undefined;

  return db
    .select()
    .from(sites)
    .where(
      and(eq(sites.tenantId, tenantId), eq(sites.appId, appId), isNull(sites.archivedAt), searchCond)
    )
    .orderBy(desc(sites.updatedAt))
    .limit(limit);
}

export async function getSiteQuery(db: DbOrTx, tenantId: string, appId: string, id: string) {
  const [site] = await db
    .select()
    .from(sites)
    .where(
      and(eq(sites.id, id), eq(sites.tenantId, tenantId), eq(sites.appId, appId), isNull(sites.archivedAt))
    )
    .limit(1);
  return site ?? null;
}

export async function getCustomerHistoryQuery(
  db: DbOrTx,
  tenantId: string,
  appId: string,
  customerId: string
) {
  const customer = await getCustomerQuery(db, tenantId, appId, customerId);
  if (!customer) return null;

  const linkedSites = await db
    .select({
      linkId: contactSites.id,
      relationshipRole: contactSites.relationshipRole,
      isPrimary: contactSites.isPrimary,
      site: sites,
    })
    .from(contactSites)
    .innerJoin(sites, eq(contactSites.siteId, sites.id))
    .where(
      and(
        eq(contactSites.tenantId, tenantId),
        eq(contactSites.appId, appId),
        eq(contactSites.contactId, customerId),
        isNull(contactSites.archivedAt),
        isNull(sites.archivedAt)
      )
    );

  const jobs = await db
    .select()
    .from(tmJobs)
    .where(
      and(
        eq(tmJobs.tenantId, tenantId),
        eq(tmJobs.appId, appId),
        eq(tmJobs.customerId, customerId),
        isNull(tmJobs.archivedAt)
      )
    )
    .orderBy(desc(tmJobs.createdAt));

  return { customer, sites: linkedSites, jobs };
}

export async function getSiteHistoryQuery(db: DbOrTx, tenantId: string, appId: string, siteId: string) {
  const site = await getSiteQuery(db, tenantId, appId, siteId);
  if (!site) return null;

  const customers = await db
    .select({
      linkId: contactSites.id,
      relationshipRole: contactSites.relationshipRole,
      isPrimary: contactSites.isPrimary,
      customer: contacts,
    })
    .from(contactSites)
    .innerJoin(contacts, eq(contactSites.contactId, contacts.id))
    .where(
      and(
        eq(contactSites.tenantId, tenantId),
        eq(contactSites.appId, appId),
        eq(contactSites.siteId, siteId),
        isNull(contactSites.archivedAt),
        isNull(contacts.archivedAt)
      )
    );

  const jobs = await db
    .select()
    .from(tmJobs)
    .where(
      and(eq(tmJobs.tenantId, tenantId), eq(tmJobs.appId, appId), eq(tmJobs.siteId, siteId), isNull(tmJobs.archivedAt))
    )
    .orderBy(desc(tmJobs.createdAt));

  return { site, customers, jobs };
}
