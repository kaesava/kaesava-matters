import { sql } from "drizzle-orm";
import type { DbOrTx } from "@kaesava/db/rings/tradie-matters";

/**
 * Resolves tenant_id via a SECURITY DEFINER portal token lookup and sets
 * app.current_tenant_id inside a transaction so FORCE ROW LEVEL SECURITY
 * permits public portal reads/writes without BYPASSRLS.
 */
export async function withPortalTenantRls<T>(
  db: DbOrTx,
  resolverSql: ReturnType<typeof sql>,
  fn: (tx: DbOrTx) => Promise<T>
): Promise<T> {
  const exec = (db as { execute?: (q: unknown) => Promise<{ rows?: Array<{ tenant_id?: string | null }> }> }).execute;
  const txFn = (db as { transaction?: <R>(cb: (tx: DbOrTx) => Promise<R>) => Promise<R> }).transaction;
  if (!exec || !txFn) {
    return fn(db);
  }
  const res = await exec.call(db, resolverSql);
  const tenantId = res.rows?.[0]?.tenant_id ?? null;
  if (!tenantId) {
    return fn(db);
  }
  return txFn.call(db, async (tx) => {
    await tx.execute(sql`SELECT set_config('app.current_tenant_id', ${tenantId}, true)`);
    return fn(tx);
  }) as Promise<T>;
}
