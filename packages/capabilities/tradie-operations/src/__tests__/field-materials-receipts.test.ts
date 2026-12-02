import { describe, expect, it } from "vitest";
import {
  archiveMaterialUsageCommand,
  logMaterialUsageCommand,
  updateMaterialUsageCommand,
} from "../field/materials-photos.js";
import { getJobMarginQuery } from "../pulse/queries.js";
import type { DbOrTx } from "@kaesava/db/rings/tradie-matters";

const ACTOR = { tenantId: "t1", appId: "a1", userId: "u1" };

function createMockDb(rows: {
  fileNote?: { id: string } | null;
  material?: Record<string, unknown> | null;
  marginData?: {
    job: Array<{ quotedAmountExTax: string }>;
    invoices: Array<{ subtotalExTax: string }>;
    timeEntries: Array<{ durationMinutes: number; hourlyCostSnapshot: string }>;
    materials: Array<{ quantity: string; unitCostSnapshot: string }>;
  };
}) {
  let selectCall = 0;
  const updates: Array<{ set: Record<string, unknown> }> = [];
  const db = {
    select: () => ({
      from: () => ({
        where: () => {
          const chain = {
            limit: async () => {
              selectCall += 1;
              if (rows.fileNote !== undefined && selectCall === 1) {
                return rows.fileNote ? [rows.fileNote] : [];
              }
              if (rows.material !== undefined && selectCall === 1) {
                return rows.material ? [rows.material] : [];
              }
              return [];
            },
            then: (resolve: (v: unknown) => void) => {
              selectCall += 1;
              if (rows.marginData) {
                if (selectCall === 2) return resolve(rows.marginData.invoices);
                if (selectCall === 3) return resolve(rows.marginData.timeEntries);
                if (selectCall === 4) return resolve(rows.marginData.materials);
              }
              return resolve([]);
            },
          };
          return chain;
        },
      }),
    }),
    insert: () => ({
      values: (v: Record<string, unknown>) => ({
        returning: async () => [{ id: "m1", ...v }],
      }),
    }),
    update: () => ({
      set: (v: Record<string, unknown>) => {
        updates.push({ set: v });
        return {
          where: () => ({
            returning: async () => [{ id: "m1", ...rows.material, ...v }],
          }),
        };
      },
    }),
  };
  return { db: db as unknown as DbOrTx, updates };
}

describe("field materials & receipts lifecycle", () => {
  it("logs a cost-only receipt with receiptFileNoteId and does not flag hasUnbilledExtras", async () => {
    const { db, updates } = createMockDb({ fileNote: { id: "fn1" } });
    const created = await logMaterialUsageCommand(db, ACTOR, {
      jobId: "j1",
      description: "Reece receipt",
      quantity: "1.00",
      unitCostSnapshot: "120.00",
      unitSellPriceExTax: "0.00",
      taxCode: "GST",
      isBillable: false,
      supplierName: "Reece",
      receiptDate: "2026-12-02",
      receiptFileNoteId: "fn1",
      source: "RECEIPT_OCR",
    });
    expect(created?.isBillable).toBe(false);
    expect(created?.source).toBe("RECEIPT_OCR");
    expect(updates).toHaveLength(0);
  });

  it("blocks updateMaterialUsageCommand when already invoiced", async () => {
    const { db } = createMockDb({
      material: { id: "m1", jobId: "j1", invoicedInInvoiceId: "inv1", createdBy: "u1", source: "MANUAL" },
    });
    await expect(
      updateMaterialUsageCommand(db, ACTOR, { id: "m1", description: "Updated" }, { isTradie: false, canReadCostRates: true })
    ).rejects.toThrow("Cannot edit a material item that has already been invoiced.");
  });

  it("blocks TRADIE from archiving another user's material entry", async () => {
    const { db } = createMockDb({
      material: { id: "m1", jobId: "j1", invoicedInInvoiceId: null, createdBy: "other-user", source: "MANUAL" },
    });
    await expect(archiveMaterialUsageCommand(db, ACTOR, "m1", { isTradie: true })).rejects.toThrow(
      "You can only archive material entries you created."
    );
  });

  it("computes job margin from tmMaterialUsages only", async () => {
    const { db } = createMockDb({
      marginData: {
        job: [{ quotedAmountExTax: "1000.00" }],
        invoices: [{ subtotalExTax: "1000.00" }],
        timeEntries: [{ durationMinutes: 60, hourlyCostSnapshot: "50.00" }],
        materials: [
          { quantity: "2.00", unitCostSnapshot: "25.00" },
          { quantity: "1.00", unitCostSnapshot: "150.00" },
        ],
      },
    });
    const margin = await getJobMarginQuery(db, {
      tenantId: "t1",
      appId: "a1",
      jobId: "j1",
      callerBaseRole: "OWNER",
      callerAppRole: "OWNER",
    });
    expect(margin.redacted).toBe(false);
    if (!margin.redacted) {
      expect(margin.materialCost).toBe(200);
      expect(margin.grossProfit).toBe(750);
    }
  });
});
