import { and, eq, isNull } from "drizzle-orm";
import { contacts, contactSites, sites, type DbOrTx } from "@kaesava/db/rings/tradie-matters";
import type {
  CreateCustomerInputType,
  CreateSiteInputType,
  LinkCustomerSiteInputType,
  UpdateCustomerInputType,
  UpdateSiteInputType,
} from "./schemas.js";

export interface CrmActor {
  tenantId: string;
  appId: string;
  userId: string;
}

export async function createCustomerCommand(db: DbOrTx, actor: CrmActor, input: CreateCustomerInputType) {
  const now = new Date();
  const [created] = await db
    .insert(contacts)
    .values({
      ...input,
      creditBalance: input.creditBalance ?? "0.00",
      tenantId: actor.tenantId,
      appId: actor.appId,
      createdAt: now,
      createdBy: actor.userId,
      updatedAt: now,
      updatedBy: actor.userId,
    })
    .returning();
  return created;
}

export async function updateCustomerCommand(db: DbOrTx, actor: CrmActor, input: UpdateCustomerInputType) {
  const { id, ...fields } = input;
  const [updated] = await db
    .update(contacts)
    .set({ ...fields, updatedAt: new Date(), updatedBy: actor.userId })
    .where(
      and(
        eq(contacts.id, id),
        eq(contacts.tenantId, actor.tenantId),
        eq(contacts.appId, actor.appId),
        isNull(contacts.archivedAt)
      )
    )
    .returning();
  if (!updated) throw new Error("Customer not found.");
  return updated;
}

export async function archiveCustomerCommand(db: DbOrTx, actor: CrmActor, id: string) {
  const now = new Date();
  const [archived] = await db
    .update(contacts)
    .set({ archivedAt: now, archivedBy: actor.userId, updatedAt: now, updatedBy: actor.userId })
    .where(
      and(
        eq(contacts.id, id),
        eq(contacts.tenantId, actor.tenantId),
        eq(contacts.appId, actor.appId),
        isNull(contacts.archivedAt)
      )
    )
    .returning();
  if (!archived) throw new Error("Customer not found.");
  return archived;
}

export async function linkCustomerSiteCommand(db: DbOrTx, actor: CrmActor, input: LinkCustomerSiteInputType) {
  const now = new Date();
  const [existing] = await db
    .select()
    .from(contactSites)
    .where(
      and(
        eq(contactSites.tenantId, actor.tenantId),
        eq(contactSites.appId, actor.appId),
        eq(contactSites.contactId, input.customerId),
        eq(contactSites.siteId, input.siteId),
        isNull(contactSites.archivedAt)
      )
    )
    .limit(1);
  if (existing) {
    const [updated] = await db
      .update(contactSites)
      .set({
        relationshipRole: input.relationshipRole,
        isPrimary: input.isPrimary,
        updatedAt: now,
        updatedBy: actor.userId,
      })
      .where(eq(contactSites.id, existing.id))
      .returning();
    return updated;
  }
  const [created] = await db
    .insert(contactSites)
    .values({
      contactId: input.customerId,
      siteId: input.siteId,
      relationshipRole: input.relationshipRole,
      isPrimary: input.isPrimary,
      tenantId: actor.tenantId,
      appId: actor.appId,
      createdAt: now,
      createdBy: actor.userId,
      updatedAt: now,
      updatedBy: actor.userId,
    })
    .returning();
  return created;
}

export async function createSiteCommand(db: DbOrTx, actor: CrmActor, input: CreateSiteInputType) {
  const { customerId, relationshipRole, isPrimary, ...siteFields } = input;
  const now = new Date();
  const [created] = await db
    .insert(sites)
    .values({
      ...siteFields,
      tenantId: actor.tenantId,
      appId: actor.appId,
      createdAt: now,
      createdBy: actor.userId,
      updatedAt: now,
      updatedBy: actor.userId,
    })
    .returning();
  if (customerId && created) {
    await linkCustomerSiteCommand(db, actor, {
      customerId,
      siteId: created.id,
      relationshipRole: relationshipRole ?? "OWNER",
      isPrimary: isPrimary ?? true,
    });
  }
  return created;
}

export async function updateSiteCommand(db: DbOrTx, actor: CrmActor, input: UpdateSiteInputType) {
  const { id, ...fields } = input;
  const [updated] = await db
    .update(sites)
    .set({ ...fields, updatedAt: new Date(), updatedBy: actor.userId })
    .where(
      and(
        eq(sites.id, id),
        eq(sites.tenantId, actor.tenantId),
        eq(sites.appId, actor.appId),
        isNull(sites.archivedAt)
      )
    )
    .returning();
  if (!updated) throw new Error("Site not found.");
  return updated;
}

export async function archiveSiteCommand(db: DbOrTx, actor: CrmActor, id: string) {
  const now = new Date();
  const [archived] = await db
    .update(sites)
    .set({ archivedAt: now, archivedBy: actor.userId, updatedAt: now, updatedBy: actor.userId })
    .where(
      and(
        eq(sites.id, id),
        eq(sites.tenantId, actor.tenantId),
        eq(sites.appId, actor.appId),
        isNull(sites.archivedAt)
      )
    )
    .returning();
  if (!archived) throw new Error("Site not found.");
  return archived;
}
