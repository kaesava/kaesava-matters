import { and, desc, eq, ilike, isNull, or } from "drizzle-orm";
import { catalogItems, type DbOrTx } from "@kaesava/db/rings/capabilities";
import type { CreateCatalogItemInputType, UpdateCatalogItemInputType } from "./schemas.js";

export interface CatalogActor {
  tenantId: string;
  appId: string;
  userId: string;
}

export async function listCatalogItemsQuery(
  db: DbOrTx,
  tenantId: string,
  appId: string,
  query?: string,
  category?: string,
  limit = 50
) {
  const term = query?.trim();
  const searchCond = term
    ? or(
        ilike(catalogItems.name, `%${term}%`),
        ilike(catalogItems.sku, `%${term}%`),
        ilike(catalogItems.searchAliases, `%${term}%`)
      )
    : undefined;
  const catCond = category?.trim() ? eq(catalogItems.category, category.trim()) : undefined;

  return db
    .select()
    .from(catalogItems)
    .where(
      and(
        eq(catalogItems.tenantId, tenantId),
        eq(catalogItems.appId, appId),
        isNull(catalogItems.archivedAt),
        searchCond,
        catCond
      )
    )
    .orderBy(desc(catalogItems.isFavourite), desc(catalogItems.updatedAt))
    .limit(limit);
}

export async function createCatalogItemCommand(
  db: DbOrTx,
  actor: CatalogActor,
  input: CreateCatalogItemInputType
) {
  const now = new Date();
  const [created] = await db
    .insert(catalogItems)
    .values({
      ...input,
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

export async function updateCatalogItemCommand(
  db: DbOrTx,
  actor: CatalogActor,
  input: UpdateCatalogItemInputType
) {
  const { id, ...fields } = input;
  const [updated] = await db
    .update(catalogItems)
    .set({ ...fields, updatedAt: new Date(), updatedBy: actor.userId })
    .where(
      and(
        eq(catalogItems.id, id),
        eq(catalogItems.tenantId, actor.tenantId),
        eq(catalogItems.appId, actor.appId),
        isNull(catalogItems.archivedAt)
      )
    )
    .returning();
  if (!updated) throw new Error("Catalog item not found.");
  return updated;
}

export async function archiveCatalogItemCommand(db: DbOrTx, actor: CatalogActor, id: string) {
  const now = new Date();
  const [archived] = await db
    .update(catalogItems)
    .set({ archivedAt: now, archivedBy: actor.userId, updatedAt: now, updatedBy: actor.userId })
    .where(
      and(
        eq(catalogItems.id, id),
        eq(catalogItems.tenantId, actor.tenantId),
        eq(catalogItems.appId, actor.appId),
        isNull(catalogItems.archivedAt)
      )
    )
    .returning();
  if (!archived) throw new Error("Catalog item not found.");
  return archived;
}
