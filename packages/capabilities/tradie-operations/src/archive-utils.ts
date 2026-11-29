import { and, eq, isNotNull, type SQL } from "drizzle-orm";
import type { AnyPgColumn, PgTable } from "drizzle-orm/pg-core";
import type { DbOrTx } from "@kaesava/db/rings/tradie-matters";

export interface ArchiveActor {
  tenantId: string;
  appId: string;
  userId: string;
}

export interface ArchivableColumns {
  id: AnyPgColumn;
  tenantId: AnyPgColumn;
  appId: AnyPgColumn;
  archivedAt: AnyPgColumn;
}

/**
 * Restores a soft-archived operational entity by clearing `archivedAt`.
 */
export async function unarchiveEntityCommand(
  db: DbOrTx,
  table: PgTable,
  cols: ArchivableColumns,
  actor: ArchiveActor,
  id: string
): Promise<{ id: string; restored: boolean }> {
  const predicate: SQL | undefined = and(
    eq(cols.id, id),
    eq(cols.tenantId, actor.tenantId),
    eq(cols.appId, actor.appId),
    isNotNull(cols.archivedAt)
  );
  const rows = await db
    .update(table)
    .set({
      archivedAt: null,
      updatedBy: actor.userId,
      updatedAt: new Date(),
    } as Record<string, unknown>)
    .where(predicate)
    .returning();

  if (rows.length === 0) {
    throw new Error("Archived record not found");
  }
  return { id, restored: true };
}
