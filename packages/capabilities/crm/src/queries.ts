import { and, desc, eq, ilike, isNull, or } from "drizzle-orm";
import { contacts, contactSites, sites, type DbOrTx } from "@kaesava/db/rings/capabilities";

export async function listContactsQuery(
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

export async function getContactQuery(db: DbOrTx, tenantId: string, appId: string, id: string) {
  const [contact] = await db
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
  return contact ?? null;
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

export async function getContactDetailQuery(
  db: DbOrTx,
  tenantId: string,
  appId: string,
  contactId: string
) {
  const contact = await getContactQuery(db, tenantId, appId, contactId);
  if (!contact) return null;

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
        eq(contactSites.contactId, contactId),
        isNull(contactSites.archivedAt),
        isNull(sites.archivedAt)
      )
    );

  return { contact, sites: linkedSites };
}

export async function getSiteDetailQuery(
  db: DbOrTx,
  tenantId: string,
  appId: string,
  siteId: string
) {
  const site = await getSiteQuery(db, tenantId, appId, siteId);
  if (!site) return null;

  const linkedContacts = await db
    .select({
      linkId: contactSites.id,
      relationshipRole: contactSites.relationshipRole,
      isPrimary: contactSites.isPrimary,
      contact: contacts,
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

  return { site, contacts: linkedContacts };
}
