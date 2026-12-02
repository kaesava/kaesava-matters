import { and, desc, eq, inArray, isNull } from "drizzle-orm";
import { hashPortalToken } from "@kaesava/core";
import {
  tenants,
  tmBusinessProfiles,
  tmCreditNotes,
  tmInvoiceLines,
  tmInvoicePayments,
  tmInvoiceRefunds,
  tmInvoices,
  tmMaterialUsages,
  tmQuotes,
  tmVariations,
  timeEntries,
  type DbOrTx,
} from "@kaesava/db/rings/tradie-matters";
import { resolveAllowedPaymentMethods } from "./stripe-connect.js";

export async function listInvoicesQuery(
  db: DbOrTx,
  tenantId: string,
  appId: string,
  status?: string
) {
  const filters = [
    eq(tmInvoices.tenantId, tenantId),
    eq(tmInvoices.appId, appId),
    isNull(tmInvoices.archivedAt),
  ];
  if (status) filters.push(eq(tmInvoices.status, status));
  return db.select().from(tmInvoices).where(and(...filters)).orderBy(desc(tmInvoices.createdAt));
}

export async function getInvoiceByIdQuery(
  db: DbOrTx,
  tenantId: string,
  appId: string,
  invoiceId: string
) {
  const [invoice] = await db
    .select()
    .from(tmInvoices)
    .where(and(eq(tmInvoices.id, invoiceId), eq(tmInvoices.tenantId, tenantId), eq(tmInvoices.appId, appId), isNull(tmInvoices.archivedAt)))
    .limit(1);
  if (!invoice) return null;

  const [lines, payments, creditNotes, refunds] = await Promise.all([
    db.select().from(tmInvoiceLines).where(and(eq(tmInvoiceLines.invoiceId, invoiceId), isNull(tmInvoiceLines.archivedAt))).orderBy(tmInvoiceLines.sortOrder),
    db.select().from(tmInvoicePayments).where(and(eq(tmInvoicePayments.invoiceId, invoiceId), isNull(tmInvoicePayments.archivedAt))).orderBy(desc(tmInvoicePayments.paymentDate)),
    db.select().from(tmCreditNotes).where(and(eq(tmCreditNotes.invoiceId, invoiceId), isNull(tmCreditNotes.archivedAt))).orderBy(desc(tmCreditNotes.issuedAt)),
    db.select().from(tmInvoiceRefunds).where(and(eq(tmInvoiceRefunds.invoiceId, invoiceId), isNull(tmInvoiceRefunds.archivedAt))).orderBy(desc(tmInvoiceRefunds.refundedAt)),
  ]);

  return { invoice, lines, payments, creditNotes, refunds };
}

export async function getInvoiceByPortalTokenQuery(db: DbOrTx, rawToken: string) {
  const tokenHash = await hashPortalToken(rawToken);
  const [invoice] = await db
    .select()
    .from(tmInvoices)
    .where(and(eq(tmInvoices.portalTokenHash, tokenHash), isNull(tmInvoices.archivedAt)))
    .limit(1);
  if (!invoice) throw new Error("Invoice portal link is invalid or expired.");

  if (invoice.status === "SENT") {
    await db
      .update(tmInvoices)
      .set({ status: "VIEWED", updatedAt: new Date() })
      .where(eq(tmInvoices.id, invoice.id));
  }

  const [lines, profileRows, tenantRows] = await Promise.all([
    db.select().from(tmInvoiceLines).where(and(eq(tmInvoiceLines.invoiceId, invoice.id), isNull(tmInvoiceLines.archivedAt))).orderBy(tmInvoiceLines.sortOrder),
    db.select().from(tmBusinessProfiles).where(and(eq(tmBusinessProfiles.tenantId, invoice.tenantId), eq(tmBusinessProfiles.appId, invoice.appId))).limit(1),
    db.select({ name: tenants.name }).from(tenants).where(eq(tenants.id, invoice.tenantId)).limit(1),
  ]);
  const profile = profileRows[0];

  const paymentMethods = resolveAllowedPaymentMethods({
    allowCardPayment: invoice.allowCardPayment,
    balanceDue: Number(invoice.balanceDue),
    maxCardAmountOverride: invoice.maxCardAmountOverride,
    defaultMaxCardAmount: profile?.defaultMaxCardAmount ?? null,
    payToEnabled: profile?.payToEnabled ?? false,
  });

  return {
    invoice: invoice.status === "SENT" ? { ...invoice, status: "VIEWED" as const } : invoice,
    lines,
    paymentMethods,
    stripeChargesEnabled: profile?.stripeChargesEnabled ?? false,
    payToEnabled: profile?.payToEnabled ?? false,
    allowCardPayment: invoice.allowCardPayment,
    maxCardAmount: invoice.maxCardAmountOverride ?? profile?.defaultMaxCardAmount ?? null,
    businessName: tenantRows[0]?.name ?? "Tradie Matters",
    abn: profile?.abn ?? null,
    payIdType: profile?.payIdType ?? null,
    payIdValue: profile?.payIdValue ?? null,
    bankAccountName: profile?.bankAccountName ?? null,
    bankBsb: profile?.bankBsb ?? null,
    bankAccountNumber: profile?.bankAccountNumber ?? null,
  };
}

export async function findInvoicesDueForChasingQuery(db: DbOrTx, _asOfDate?: string) {
  return db
    .select()
    .from(tmInvoices)
    .where(
      and(
        eq(tmInvoices.chasingEnabled, true),
        inArray(tmInvoices.status, ["SENT", "VIEWED", "PARTIALLY_PAID", "OVERDUE"]),
        isNull(tmInvoices.archivedAt)
      )
    );
}

export async function getJobInvoicePreviewQuery(db: DbOrTx, tenantId: string, appId: string, jobId: string) {
  const [quotes, variations, unbilledTime, unbilledMaterials, priorDeposits, profileRows] = await Promise.all([
    db.select().from(tmQuotes).where(and(eq(tmQuotes.jobId, jobId), eq(tmQuotes.tenantId, tenantId), eq(tmQuotes.appId, appId), isNull(tmQuotes.archivedAt))),
    db.select().from(tmVariations).where(and(eq(tmVariations.jobId, jobId), eq(tmVariations.tenantId, tenantId), eq(tmVariations.appId, appId), isNull(tmVariations.archivedAt))),
    db.select().from(timeEntries).where(and(eq(timeEntries.entityId, jobId), eq(timeEntries.isBillable, true), isNull(timeEntries.invoicedInInvoiceId), isNull(timeEntries.archivedAt))),
    db.select().from(tmMaterialUsages).where(and(eq(tmMaterialUsages.jobId, jobId), eq(tmMaterialUsages.tenantId, tenantId), eq(tmMaterialUsages.isBillable, true), isNull(tmMaterialUsages.invoicedInInvoiceId), isNull(tmMaterialUsages.archivedAt))),
    db.select().from(tmInvoices).where(and(eq(tmInvoices.jobId, jobId), inArray(tmInvoices.invoiceType, ["DEPOSIT", "PROGRESS"]), isNull(tmInvoices.archivedAt))),
    db.select({ requireTimesheetApproval: tmBusinessProfiles.requireTimesheetApproval }).from(tmBusinessProfiles).where(and(eq(tmBusinessProfiles.tenantId, tenantId), eq(tmBusinessProfiles.appId, appId))).limit(1),
  ]);
  const billableFinishedTime = unbilledTime.filter((t) => t.status !== "RUNNING" && t.status !== "REJECTED");
  const unapprovedBillableTime = billableFinishedTime.filter((t) => t.status !== "APPROVED");

  const acceptedQuote = quotes.find((q) => q.status === "ACCEPTED") ?? null;
  const pendingQuotes = acceptedQuote
    ? []
    : quotes
        .filter((q) => ["DRAFT", "SENT", "VIEWED", "CHANGES_REQUESTED"].includes(q.status))
        .map((q) => ({ id: q.id, quoteNumber: q.quoteNumber, title: q.title, status: q.status, totalIncTax: q.totalIncTax }));

  const approvedVars = variations.filter((v) => v.status === "APPROVED");
  const unapprovedVariations = variations
    .filter((v) => !["APPROVED", "REJECTED", "DECLINED"].includes(v.status))
    .map((v) => ({ id: v.id, variationNumber: v.variationNumber, title: v.title, status: v.status, totalIncTax: v.totalIncTax }));

  return {
    acceptedQuote: acceptedQuote ? { id: acceptedQuote.id, quoteNumber: acceptedQuote.quoteNumber, title: acceptedQuote.title, totalIncTax: acceptedQuote.totalIncTax } : null,
    pendingQuotes,
    approvedVariationsCount: approvedVars.length,
    approvedVariationsTotal: approvedVars.reduce((s, v) => s + Number(v.totalIncTax), 0),
    unapprovedVariations,
    unbilledTimeCount: billableFinishedTime.length,
    unbilledTimeMinutes: billableFinishedTime.reduce((s, t) => s + t.durationMinutes, 0),
    unapprovedBillableTimeCount: unapprovedBillableTime.length,
    unapprovedBillableTimeMinutes: unapprovedBillableTime.reduce((s, t) => s + t.durationMinutes, 0),
    requireTimesheetApproval: profileRows[0]?.requireTimesheetApproval ?? false,
    unbilledMaterialsCount: unbilledMaterials.length,
    unbilledMaterialsTotal: unbilledMaterials.reduce((s, m) => s + Number(m.quantity) * Number(m.unitSellPriceExTax), 0),
    priorDepositsTotal: priorDeposits.filter((d) => d.status !== "VOID").reduce((s, d) => s + Number(d.amountPaid), 0),
  };
}
