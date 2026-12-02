import { and, eq, gte, inArray, isNull, ne } from "drizzle-orm";
import {
  tmBusinessProfiles,
  tmInvoices,
  tmJobs,
  tmMaterialUsages,
  tmSupplierBills, timeEntries,
  type DbOrTx,
} from "@kaesava/db/rings/tradie-matters";
import { canReadInternalCostRates } from "../rbac/policy.js";

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export async function getJobMarginQuery(
  db: DbOrTx,
  params: {
    tenantId: string;
    appId: string;
    jobId: string;
    callerBaseRole: string | null | undefined;
    callerAppRole: string | null | undefined;
    canViewMargins?: boolean;
  }
) {
  const allowed =
    canReadInternalCostRates(params.callerBaseRole, params.callerAppRole) &&
    (params.callerAppRole !== "ADMIN" || params.canViewMargins !== false);

  if (!allowed) {
    return { redacted: true as const, revenueExTax: null, labourCost: null, materialCost: null, grossProfit: null, marginPct: null };
  }

  const [job, invoices, pulseTimeEntries, materials, supplierBills] = await Promise.all([
    db.select().from(tmJobs).where(and(eq(tmJobs.id, params.jobId), eq(tmJobs.tenantId, params.tenantId))).limit(1),
    db.select().from(tmInvoices).where(and(eq(tmInvoices.jobId, params.jobId), eq(tmInvoices.tenantId, params.tenantId), ne(tmInvoices.status, "VOID"), isNull(tmInvoices.archivedAt))),
    db.select().from(timeEntries).where(and(eq(timeEntries.entityId, params.jobId), eq(timeEntries.tenantId, params.tenantId), isNull(timeEntries.archivedAt))),
    db.select().from(tmMaterialUsages).where(and(eq(tmMaterialUsages.jobId, params.jobId), eq(tmMaterialUsages.tenantId, params.tenantId), isNull(tmMaterialUsages.archivedAt))),
    db.select().from(tmSupplierBills).where(and(eq(tmSupplierBills.jobId, params.jobId), eq(tmSupplierBills.tenantId, params.tenantId), isNull(tmSupplierBills.archivedAt))),
  ]);

  const invoicedExTax = invoices.reduce((s, inv) => s + Number(inv.subtotalExTax), 0);
  const revenueExTax = round2(invoicedExTax > 0 ? invoicedExTax : Number(job[0]?.quotedAmountExTax ?? 0));
  const labourCost = round2(
    pulseTimeEntries.reduce((s, t) => s + (t.durationMinutes / 60) * Number(t.hourlyCostSnapshot), 0)
  );
  const materialCost = round2(
    materials.reduce((s, m) => s + Number(m.quantity) * Number(m.unitCostSnapshot), 0) +
      supplierBills.reduce((s, b) => s + Number(b.subtotalExTax), 0)
  );
  const grossProfit = round2(revenueExTax - labourCost - materialCost);
  const marginPct = revenueExTax > 0 ? round2((grossProfit / revenueExTax) * 100) : 0;

  return { redacted: false as const, revenueExTax, labourCost, materialCost, grossProfit, marginPct };
}

export async function getWeeklyPaydayCashPulseQuery(
  db: DbOrTx,
  tenantId: string,
  appId: string
) {
  const now = new Date();
  const day = now.getUTCDay();
  const diffToMon = (day + 6) % 7;
  const weekStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - diffToMon));

  const [openInvoices, pulseTimeEntries, profileRows] = await Promise.all([
    db
      .select()
      .from(tmInvoices)
      .where(
        and(
          eq(tmInvoices.tenantId, tenantId),
          eq(tmInvoices.appId, appId),
          inArray(tmInvoices.status, ["SENT", "PARTIALLY_PAID", "OVERDUE"]),
          isNull(tmInvoices.archivedAt)
        )
      ),
    db
      .select()
      .from(timeEntries)
      .where(
        and(
          eq(timeEntries.tenantId, tenantId),
          eq(timeEntries.appId, appId),
          gte(timeEntries.startedAt, weekStart),
          isNull(timeEntries.archivedAt)
        )
      ),
    db
      .select({ defaultSuperRatePercent: tmBusinessProfiles.defaultSuperRatePercent })
      .from(tmBusinessProfiles)
      .where(and(eq(tmBusinessProfiles.tenantId, tenantId), eq(tmBusinessProfiles.appId, appId)))
      .limit(1),
  ]);

  const today = new Date().toISOString().slice(0, 10);
  let dueReceivables = 0;
  let overdueReceivables = 0;
  for (const inv of openInvoices) {
    const bal = Number(inv.balanceDue);
    if (inv.dueDate < today) overdueReceivables += bal;
    else dueReceivables += bal;
  }

  const superRate = Number(profileRows[0]?.defaultSuperRatePercent ?? 12) / 100;
  const accruedWages = round2(
    pulseTimeEntries.reduce((s, t) => s + (t.durationMinutes / 60) * Number(t.hourlyCostSnapshot), 0)
  );
  const superContribution12Pct = round2(accruedWages * superRate);
  const totalCrewObligation = round2(accruedWages + superContribution12Pct);
  const totalReceivables = round2(dueReceivables + overdueReceivables);

  return {
    dueReceivables: round2(dueReceivables),
    overdueReceivables: round2(overdueReceivables),
    totalReceivables,
    accruedWages,
    superContribution12Pct,
    totalCrewObligation,
    netCashPulse: round2(totalReceivables - totalCrewObligation),
  };
}
