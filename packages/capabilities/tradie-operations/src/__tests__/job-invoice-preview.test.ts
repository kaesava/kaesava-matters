import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  tmBusinessProfiles,
  tmInvoices,
  tmJobs,
  tmMaterialUsages,
  tmQuoteLines,
  tmQuotes,
  tmVariationLines,
  tmVariations,
  timeEntries,
  type DbOrTx,
} from "@kaesava/db/rings/tradie-matters";
import type { InvoiceLineInputType } from "../invoicing/schemas.js";

const createInvoiceSpy = vi.fn<(db: unknown, ctx: unknown, input: { lines: InvoiceLineInputType[] }) => Promise<{ id: string }>>();

vi.mock("../invoicing/commands.js", () => ({
  createInvoiceCommand: (db: unknown, ctx: unknown, input: { lines: InvoiceLineInputType[] }) => createInvoiceSpy(db, ctx, input),
  sendInvoiceCommand: vi.fn(),
}));

import { convertJobToInvoiceCommand } from "../invoicing/convert-job.js";
import { getJobInvoicePreviewQuery } from "../invoicing/queries.js";

const CTX = { tenantId: "t1", appId: "a1", userId: "u1" };
const JOB = { id: "job1", tenantId: "t1", customerId: "c1", siteId: null, status: "COMPLETED" };

interface RecordedUpdate {
  table: unknown;
  values: Record<string, unknown>;
}

/** Table-keyed mock so assertions don't depend on Promise.all call ordering. */
function createTableDb(rowsByTable: Map<unknown, unknown[]>) {
  const updates: RecordedUpdate[] = [];
  const db = {
    select: () => ({
      from: (table: unknown) => {
        const rows = rowsByTable.get(table) ?? [];
        const result = Object.assign(Promise.resolve(rows), { limit: () => Promise.resolve(rows) });
        return { where: () => result };
      },
    }),
    update: (table: unknown) => ({
      set: (values: Record<string, unknown>) => {
        updates.push({ table, values });
        return { where: () => Promise.resolve([]) };
      },
    }),
  } as unknown as DbOrTx;
  return { db, updates };
}

const QUOTE_LINE = {
  id: "ql1",
  pricebookItemId: null,
  description: "Fixed price install",
  quantity: "1.00",
  unitCostExTax: "0.00",
  unitSellPrice: "100.00",
  taxCode: "GST",
  optionGroupId: null,
};
const ACCEPTED_QUOTE = { id: "q1", jobId: "job1", status: "ACCEPTED", selectedOptionGroupId: null, gstMode: "EXCLUSIVE" };
const TIME_ENTRY = { id: "te1", notes: "Install", durationMinutes: 60, hourlyCostSnapshot: "20.00", hourlyChargeSnapshot: "80.00" };

describe("getJobInvoicePreviewQuery", () => {
  it("ignores superseded quotes and surfaces only outstanding variations", async () => {
    const { db } = createTableDb(
      new Map<unknown, unknown[]>([
        [tmQuotes, [
          { id: "q1", quoteNumber: "Q-1", title: "Old", status: "SUPERSEDED", totalIncTax: "100.00" },
          { id: "q2", quoteNumber: "Q-1-v2", title: "New", status: "DRAFT", totalIncTax: "120.00" },
        ]],
        [tmVariations, [
          { id: "v1", variationNumber: "V-1", title: "Approved", status: "APPROVED", totalIncTax: "50.00" },
          { id: "v2", variationNumber: "V-2", title: "Waiting", status: "SENT", totalIncTax: "30.00" },
          { id: "v3", variationNumber: "V-3", title: "Rejected", status: "REJECTED", totalIncTax: "10.00" },
        ]],
      ])
    );

    const preview = await getJobInvoicePreviewQuery(db, "t1", "a1", "job1");

    expect(preview.acceptedQuote).toBeNull();
    expect(preview.pendingQuotes.map((q) => q.id)).toEqual(["q2"]);
    expect(preview.unapprovedVariations.map((v) => v.id)).toEqual(["v2"]);
    expect(preview.approvedVariationsCount).toBe(1);
    expect(preview.approvedVariationsTotal).toBe(50);
  });

  it("reports no pending quotes when one is accepted", async () => {
    const { db } = createTableDb(
      new Map<unknown, unknown[]>([[tmQuotes, [{ ...ACCEPTED_QUOTE, quoteNumber: "Q-1", title: "T", totalIncTax: "100.00" }]]])
    );
    const preview = await getJobInvoicePreviewQuery(db, "t1", "a1", "job1");
    expect(preview.acceptedQuote?.id).toBe("q1");
    expect(preview.pendingQuotes).toEqual([]);
  });
});

describe("convertJobToInvoiceCommand", () => {
  beforeEach(() => {
    createInvoiceSpy.mockReset();
    createInvoiceSpy.mockResolvedValue({ id: "inv1" });
  });

  function baseRows(extra: Array<[unknown, unknown[]]>) {
    return new Map<unknown, unknown[]>([
      [tmJobs, [JOB]],
      [tmBusinessProfiles, []],
      [tmVariationLines, []],
      [tmMaterialUsages, []],
      [tmInvoices, []],
      ...extra,
    ]);
  }

  it("excludes time & materials by default when an accepted quote exists (no double-count)", async () => {
    const { db, updates } = createTableDb(baseRows([[tmQuotes, [ACCEPTED_QUOTE]], [tmQuoteLines, [QUOTE_LINE]], [timeEntries, [TIME_ENTRY]]]));

    await convertJobToInvoiceCommand(db, CTX, { jobId: "job1" });

    const lines = createInvoiceSpy.mock.calls[0][2].lines;
    expect(lines.map((l) => l.sourceType)).toEqual(["QUOTE"]);
    expect(updates.some((u) => u.table === timeEntries)).toBe(false);
  });

  it("includes and marks time when explicitly requested alongside an accepted quote", async () => {
    const { db, updates } = createTableDb(baseRows([[tmQuotes, [ACCEPTED_QUOTE]], [tmQuoteLines, [QUOTE_LINE]], [timeEntries, [TIME_ENTRY]]]));

    await convertJobToInvoiceCommand(db, CTX, { jobId: "job1", includeTimeAndMaterials: true });

    const lines = createInvoiceSpy.mock.calls[0][2].lines;
    expect(lines.map((l) => l.sourceType)).toEqual(["QUOTE", "TIME"]);
    expect(updates.find((u) => u.table === timeEntries)?.values.invoicedInInvoiceId).toBe("inv1");
  });

  it("includes time & materials by default when there is no accepted quote", async () => {
    const { db } = createTableDb(baseRows([[tmQuotes, []], [tmQuoteLines, []], [timeEntries, [TIME_ENTRY]]]));

    await convertJobToInvoiceCommand(db, CTX, { jobId: "job1" });

    expect(createInvoiceSpy.mock.calls[0][2].lines.map((l) => l.sourceType)).toEqual(["TIME"]);
  });

  it("approves selected outstanding variations with an office-override audit trail", async () => {
    const { db, updates } = createTableDb(baseRows([[tmQuotes, [ACCEPTED_QUOTE]], [tmQuoteLines, [QUOTE_LINE]], [tmVariations, []], [timeEntries, []]]));

    await convertJobToInvoiceCommand(db, CTX, { jobId: "job1", approveVariationIds: ["00000000-0000-4000-8000-000000000001"] });

    const approval = updates.find((u) => u.table === tmVariations);
    expect(approval?.values.status).toBe("APPROVED");
    expect(approval?.values.approvalMethod).toBe("OFFICE_OVERRIDE");
    expect(approval?.values.updatedBy).toBe("u1");
  });
});
