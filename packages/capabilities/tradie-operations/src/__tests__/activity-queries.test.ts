import { describe, expect, it } from "vitest";
import type { DbOrTx } from "@kaesava/db/rings/tradie-matters";
import { exportActivityCsvRowsQuery, listActivityQuery } from "../activity/queries.js";

function makeActivityMockDb() {
  const now = new Date("2026-11-20T10:00:00.000Z");
  const earlier = new Date("2026-11-10T10:00:00.000Z");
  const queue: unknown[] = [
    // loadLookupMaps: contacts, jobs, invoices, users
    [{ id: "cust-1", name: "Acme Pty Ltd" }, { id: "cust-2", name: "Bob Builder" }],
    [{ id: "job-1", jobNumber: "J-101", title: "Switchboard Upgrade", customerId: "cust-1" }],
    [{ id: "inv-1", invoiceNumber: "INV-001", invoiceType: "FINAL", customerId: "cust-1", jobId: "job-1" }],
    [{ id: "user-1", name: "Dave", email: "dave@example.com" }, { id: "user-2", name: "Boss", email: "boss@example.com" }],
    // BILLING: payments, invoices, credits, refunds
    [{ id: "pay-1", invoiceId: "inv-1", amount: "550.00", paymentMethod: "STRIPE_CARD", paymentDate: now, reference: "ch_123", notes: null }],
    [{ id: "inv-1", invoiceNumber: "INV-001", invoiceType: "FINAL", status: "PAID", customerId: "cust-1", jobId: "job-1", totalIncTax: "550.00", lockedAt: earlier, updatedAt: now, notes: null, disputedReason: null }],
    [{ id: "cn-1", invoiceId: "inv-1", creditNoteNumber: "CN-001", reason: "Goodwill", totalIncTax: "50.00", issuedAt: earlier }],
    [],
    // APPROVALS: quotes, variations, timesheets, supplierBills, purchaseOrders
    [{ id: "qt-1", quoteNumber: "Q-001", title: "Switchboard Quote", status: "ACCEPTED", customerId: "cust-1", jobId: "job-1", totalIncTax: "1200.00", signerName: "Alice", declineReason: null, notes: null, acceptedAt: now, declinedAt: null, updatedAt: now }],
    [{ id: "var-1", jobId: "job-1", variationNumber: "VAR-001", title: "Extra GPO", description: "Added 2x GPO", status: "APPROVED", totalIncTax: "300.00", approvedByName: "Alice", approvalMethod: "PORTAL", approvedAt: now, updatedAt: now }],
    [{ id: "ts-1", entityId: "job-1", userId: "user-1", durationMinutes: 120, hourlyCostSnapshot: "50.00", approvedBy: "user-2", approvedAt: now, endedAt: now, startedAt: earlier, notes: "Install" }],
    [],
    [],
    // CLOSED_JOBS: jobs
    [{ id: "job-1", jobNumber: "J-101", title: "Switchboard Upgrade", status: "COMPLETED", customerId: "cust-1", completedAt: now, updatedAt: now, statusReason: null }],
  ];
  return {
    select: () => ({
      from: () => {
        const result = queue.shift() ?? [];
        return {
          where: async () => result,
          then: (resolve: (val: unknown) => void) => resolve(result),
        };
      },
    }),
  } as unknown as DbOrTx;
}

describe("listActivityQuery", () => {
  it("aggregates Billing, Approvals, and Closed Jobs for ALL and computes summary", async () => {
    const res = await listActivityQuery(makeActivityMockDb(), "t1", "a1", { category: "ALL" }, { canReadCostRates: true });
    expect(res.total).toBe(6);
    expect(res.summary.paymentsIn).toBe("550.00");
    expect(res.summary.creditsAndRefunds).toBe("50.00");
    expect(res.summary.approvedValue).toBe("1500.00");
    const ts = res.items.find((i) => i.kind === "TIMESHEET_APPROVED");
    expect(ts?.amount).toBe("100.00");
  });

  it("strips timesheet cost amount when canReadCostRates is false", async () => {
    const res = await listActivityQuery(makeActivityMockDb(), "t1", "a1", { category: "ALL" }, { canReadCostRates: false });
    const ts = res.items.find((i) => i.kind === "TIMESHEET_APPROVED");
    expect(ts?.amount).toBeNull();
  });

  it("filters by kind, search, and pagination while preserving full filtered summary", async () => {
    const res = await listActivityQuery(
      makeActivityMockDb(),
      "t1",
      "a1",
      { category: "ALL", page: 1, pageSize: 2, search: "INV-001" },
      { canReadCostRates: true }
    );
    expect(res.items).toHaveLength(2);
    expect(res.total).toBe(3);
    expect(res.summary.paymentsIn).toBe("550.00");
    expect(res.summary.creditsAndRefunds).toBe("50.00");
  });

  it("exports filtered rows via exportActivityCsvRowsQuery", async () => {
    const rows = await exportActivityCsvRowsQuery(makeActivityMockDb(), "t1", "a1", { kind: "QUOTE_ACCEPTED" }, { canReadCostRates: true });
    expect(rows).toHaveLength(1);
    expect(rows[0]?.reference).toBe("Q-001");
  });
});
