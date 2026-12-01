import type { PurchaseOrderLine } from "@kaesava/db/rings/tradie-matters";
import type { ActivityItem } from "./schemas.js";

export interface ActivityLookupMaps {
  customers: Map<string, string>;
  jobs: Map<string, { jobNumber: string; title: string; customerId: string }>;
  invoices: Map<string, { invoiceNumber: string; invoiceType: string; customerId: string; jobId: string | null }>;
  users: Map<string, string>;
}

export interface BillingMapperInput {
  payments: Array<{ id: string; invoiceId: string; amount: string; paymentMethod: string; paymentDate: Date; reference: string | null; notes: string | null }>;
  invoices: Array<{ id: string; invoiceNumber: string; invoiceType: string; status: string; customerId: string; jobId: string | null; totalIncTax: string; lockedAt: Date | null; updatedAt: Date; notes: string | null; disputedReason: string | null }>;
  credits: Array<{ id: string; invoiceId: string; creditNoteNumber: string; reason: string; totalIncTax: string; issuedAt: Date }>;
  refunds: Array<{ id: string; invoiceId: string; amount: string; refundMethod: string; reason: string | null; refundedAt: Date }>;
}

export function mapBillingActivity(data: BillingMapperInput, maps: ActivityLookupMaps): ActivityItem[] {
  const items: ActivityItem[] = [];
  for (const p of data.payments) {
    const inv = maps.invoices.get(p.invoiceId);
    const job = inv?.jobId ? maps.jobs.get(inv.jobId) : undefined;
    items.push({
      id: `pay:${p.id}`,
      category: "BILLING",
      kind: inv?.invoiceType === "DEPOSIT" ? "DEPOSIT" : "PAYMENT",
      reference: inv?.invoiceNumber ?? null,
      title: inv ? `${inv.invoiceNumber}` : "Payment",
      subtitle: p.reference ?? p.notes,
      detailNotes: p.notes,
      customerId: inv?.customerId ?? null,
      partyName: inv ? (maps.customers.get(inv.customerId) ?? null) : null,
      jobId: inv?.jobId ?? null,
      jobNumber: job?.jobNumber ?? null,
      actorOrMethod: p.paymentMethod,
      amount: p.amount,
      direction: "IN",
      occurredAt: p.paymentDate.toISOString(),
      entityType: "INVOICE",
      entityId: p.invoiceId,
      statusBadge: p.paymentMethod,
    });
  }
  for (const inv of data.invoices) {
    if (!inv.lockedAt || inv.status === "DRAFT") continue;
    const job = inv.jobId ? maps.jobs.get(inv.jobId) : undefined;
    const kind = inv.status === "VOID" ? "INVOICE_VOIDED" : inv.status === "PAID" ? "INVOICE_PAID" : "INVOICE_ISSUED";
    items.push({
      id: `inv:${inv.id}:${kind}`,
      category: "BILLING",
      kind,
      reference: inv.invoiceNumber,
      title: inv.invoiceNumber,
      subtitle: inv.disputedReason ?? inv.notes,
      detailNotes: inv.disputedReason ?? inv.notes,
      customerId: inv.customerId,
      partyName: maps.customers.get(inv.customerId) ?? null,
      jobId: inv.jobId,
      jobNumber: job?.jobNumber ?? null,
      actorOrMethod: inv.invoiceType,
      amount: inv.totalIncTax,
      direction: "NEUTRAL",
      occurredAt: (inv.status === "PAID" || inv.status === "VOID" ? inv.updatedAt : inv.lockedAt).toISOString(),
      entityType: "INVOICE",
      entityId: inv.id,
      statusBadge: inv.status,
    });
  }
  for (const c of data.credits) {
    const inv = maps.invoices.get(c.invoiceId);
    const job = inv?.jobId ? maps.jobs.get(inv.jobId) : undefined;
    items.push({
      id: `cn:${c.id}`,
      category: "BILLING",
      kind: "CREDIT_NOTE",
      reference: c.creditNoteNumber,
      title: c.creditNoteNumber,
      subtitle: c.reason,
      detailNotes: c.reason,
      customerId: inv?.customerId ?? null,
      partyName: inv ? (maps.customers.get(inv.customerId) ?? null) : null,
      jobId: inv?.jobId ?? null,
      jobNumber: job?.jobNumber ?? null,
      actorOrMethod: inv?.invoiceNumber ?? null,
      amount: `-${c.totalIncTax}`,
      direction: "OUT",
      occurredAt: c.issuedAt.toISOString(),
      entityType: "INVOICE",
      entityId: c.invoiceId,
      statusBadge: "CREDIT",
    });
  }
  for (const r of data.refunds) {
    const inv = maps.invoices.get(r.invoiceId);
    const job = inv?.jobId ? maps.jobs.get(inv.jobId) : undefined;
    items.push({
      id: `ref:${r.id}`,
      category: "BILLING",
      kind: "REFUND",
      reference: inv?.invoiceNumber ?? null,
      title: inv ? `${inv.invoiceNumber}` : "Refund",
      subtitle: r.reason,
      detailNotes: r.reason,
      customerId: inv?.customerId ?? null,
      partyName: inv ? (maps.customers.get(inv.customerId) ?? null) : null,
      jobId: inv?.jobId ?? null,
      jobNumber: job?.jobNumber ?? null,
      actorOrMethod: r.refundMethod,
      amount: `-${r.amount}`,
      direction: "OUT",
      occurredAt: r.refundedAt.toISOString(),
      entityType: "INVOICE",
      entityId: r.invoiceId,
      statusBadge: r.refundMethod,
    });
  }
  return items;
}

export interface ApprovalMapperInput {
  quotes: Array<{ id: string; quoteNumber: string; title: string; status: string; customerId: string; jobId: string | null; totalIncTax: string; signerName: string | null; declineReason: string | null; notes: string | null; acceptedAt: Date | null; declinedAt: Date | null; updatedAt: Date }>;
  variations: Array<{ id: string; jobId: string; variationNumber: string; title: string; description: string | null; status: string; totalIncTax: string; approvedByName: string | null; approvalMethod: string | null; approvedAt: Date | null; updatedAt: Date }>;
  timesheets: Array<{ id: string; entityId: string | null; userId: string; durationMinutes: number; hourlyCostSnapshot: string; approvedBy: string | null; approvedAt: Date | null; endedAt: Date | null; startedAt: Date; notes: string | null }>;
  supplierBills: Array<{ id: string; jobId: string | null; supplierName: string; billNumber: string | null; totalIncTax: string; status: string; source: string; updatedAt: Date }>;
  purchaseOrders: Array<{ id: string; poNumber: string; jobId: string | null; supplierName: string; status: string; linesJson: PurchaseOrderLine[]; notes: string | null; sentAt: Date | null; updatedAt: Date }>;
  canReadCostRates: boolean;
}

export function mapApprovalActivity(data: ApprovalMapperInput, maps: ActivityLookupMaps): ActivityItem[] {
  const items: ActivityItem[] = [];
  for (const q of data.quotes) {
    if (q.status !== "ACCEPTED" && q.status !== "DECLINED") continue;
    const job = q.jobId ? maps.jobs.get(q.jobId) : undefined;
    const kind = q.status === "ACCEPTED" ? "QUOTE_ACCEPTED" : "QUOTE_DECLINED";
    items.push({
      id: `qt:${q.id}`,
      category: "APPROVALS",
      kind,
      reference: q.quoteNumber,
      title: q.title,
      subtitle: q.declineReason ?? q.notes,
      detailNotes: q.declineReason ?? q.notes,
      customerId: q.customerId,
      partyName: maps.customers.get(q.customerId) ?? null,
      jobId: q.jobId,
      jobNumber: job?.jobNumber ?? null,
      actorOrMethod: q.signerName,
      amount: q.totalIncTax,
      direction: q.status === "ACCEPTED" ? "IN" : "NEUTRAL",
      occurredAt: (q.acceptedAt ?? q.declinedAt ?? q.updatedAt).toISOString(),
      entityType: "QUOTE",
      entityId: q.id,
      statusBadge: q.status,
    });
  }
  for (const v of data.variations) {
    if (!["APPROVED", "DECLINED", "REJECTED"].includes(v.status)) continue;
    const job = maps.jobs.get(v.jobId);
    const kind = v.status === "APPROVED" ? "VARIATION_APPROVED" : "VARIATION_DECLINED";
    items.push({
      id: `var:${v.id}`,
      category: "APPROVALS",
      kind,
      reference: v.variationNumber,
      title: v.title,
      subtitle: v.description,
      detailNotes: v.description,
      customerId: job?.customerId ?? null,
      partyName: job ? (maps.customers.get(job.customerId) ?? null) : null,
      jobId: v.jobId,
      jobNumber: job?.jobNumber ?? null,
      actorOrMethod: v.approvedByName ?? v.approvalMethod,
      amount: v.totalIncTax,
      direction: v.status === "APPROVED" ? "IN" : "NEUTRAL",
      occurredAt: (v.approvedAt ?? v.updatedAt).toISOString(),
      entityType: "VARIATION",
      entityId: v.id,
      statusBadge: v.status,
    });
  }
  for (const ts of data.timesheets) {
    const job = ts.entityId ? maps.jobs.get(ts.entityId) : undefined;
    const crewName = maps.users.get(ts.userId) ?? "Crew";
    const approverName = ts.approvedBy ? (maps.users.get(ts.approvedBy) ?? null) : null;
    const cost = data.canReadCostRates ? ((ts.durationMinutes / 60) * Number(ts.hourlyCostSnapshot)).toFixed(2) : null;
    items.push({
      id: `ts:${ts.id}`,
      category: "APPROVALS",
      kind: "TIMESHEET_APPROVED",
      reference: null,
      title: `${crewName} (${ts.durationMinutes} mins)`,
      subtitle: ts.notes,
      detailNotes: ts.notes,
      customerId: job?.customerId ?? null,
      partyName: crewName,
      jobId: ts.entityId,
      jobNumber: job?.jobNumber ?? null,
      actorOrMethod: approverName,
      amount: cost,
      direction: "NEUTRAL",
      occurredAt: (ts.approvedAt ?? ts.endedAt ?? ts.startedAt).toISOString(),
      entityType: "TIMESHEET",
      entityId: ts.id,
      statusBadge: "APPROVED",
    });
  }
  for (const b of data.supplierBills) {
    const job = b.jobId ? maps.jobs.get(b.jobId) : undefined;
    items.push({
      id: `bill:${b.id}`,
      category: "APPROVALS",
      kind: "SUPPLIER_BILL_APPROVED",
      reference: b.billNumber,
      title: b.billNumber ?? b.supplierName,
      subtitle: b.supplierName,
      detailNotes: null,
      customerId: job?.customerId ?? null,
      partyName: b.supplierName,
      jobId: b.jobId,
      jobNumber: job?.jobNumber ?? null,
      actorOrMethod: b.source,
      amount: `-${b.totalIncTax}`,
      direction: "OUT",
      occurredAt: b.updatedAt.toISOString(),
      entityType: "SUPPLIER_BILL",
      entityId: b.id,
      statusBadge: b.status,
    });
  }
  for (const po of data.purchaseOrders) {
    const job = po.jobId ? maps.jobs.get(po.jobId) : undefined;
    const total = po.linesJson.reduce((sum, l) => sum + Number(l.quantity) * Number(l.unitCostExTax), 0).toFixed(2);
    items.push({
      id: `po:${po.id}`,
      category: "APPROVALS",
      kind: "PO_SENT",
      reference: po.poNumber,
      title: po.poNumber,
      subtitle: po.notes ?? po.supplierName,
      detailNotes: po.notes,
      customerId: job?.customerId ?? null,
      partyName: po.supplierName,
      jobId: po.jobId,
      jobNumber: job?.jobNumber ?? null,
      actorOrMethod: po.status,
      amount: total,
      direction: "NEUTRAL",
      occurredAt: (po.sentAt ?? po.updatedAt).toISOString(),
      entityType: "PURCHASE_ORDER",
      entityId: po.id,
      statusBadge: po.status,
    });
  }
  return items;
}

export function mapClosedJobActivity(
  jobs: Array<{ id: string; jobNumber: string; title: string; status: string; customerId: string; completedAt: Date | null; updatedAt: Date; statusReason: string | null }>,
  maps: ActivityLookupMaps
): ActivityItem[] {
  const items: ActivityItem[] = [];
  for (const j of jobs) {
    if (j.status === "CANCELLED") {
      items.push({
        id: `job:${j.id}:CANCELLED`,
        category: "CLOSED_JOBS",
        kind: "JOB_CANCELLED",
        reference: j.jobNumber,
        title: j.title,
        subtitle: j.statusReason,
        detailNotes: j.statusReason,
        customerId: j.customerId,
        partyName: maps.customers.get(j.customerId) ?? null,
        jobId: j.id,
        jobNumber: j.jobNumber,
        actorOrMethod: null,
        amount: null,
        direction: "NEUTRAL",
        occurredAt: j.updatedAt.toISOString(),
        entityType: "JOB",
        entityId: j.id,
        statusBadge: "CANCELLED",
      });
    } else if (["COMPLETED", "INVOICED", "PAID"].includes(j.status) && j.completedAt) {
      items.push({
        id: `job:${j.id}:COMPLETED`,
        category: "CLOSED_JOBS",
        kind: "JOB_COMPLETED",
        reference: j.jobNumber,
        title: j.title,
        subtitle: j.statusReason,
        detailNotes: j.statusReason,
        customerId: j.customerId,
        partyName: maps.customers.get(j.customerId) ?? null,
        jobId: j.id,
        jobNumber: j.jobNumber,
        actorOrMethod: null,
        amount: null,
        direction: "NEUTRAL",
        occurredAt: j.completedAt.toISOString(),
        entityType: "JOB",
        entityId: j.id,
        statusBadge: j.status,
      });
    }
  }
  return items;
}

export function mapCommActivity(
  comms: Array<{ id: string; entityType: string; entityId: string; channel: string; direction: string; recipient: string | null; subject: string | null; bodyPreview: string | null; status: string; sentAt: Date }>,
  reviews: Array<{ id: string; jobId: string | null; invoiceId: string | null; customerId: string; ratingScore: number | null; sentAt: Date }>,
  maps: ActivityLookupMaps
): ActivityItem[] {
  const items: ActivityItem[] = [];
  for (const c of comms) {
    const entityType = c.entityType === "INVOICE" || c.entityType === "QUOTE" || c.entityType === "JOB" ? c.entityType : "CUSTOMER";
    items.push({
      id: `comm:${c.id}`,
      category: "COMMS",
      kind: "COMM_SENT",
      reference: null,
      title: c.subject ?? `${c.channel} (${c.direction})`,
      subtitle: c.recipient,
      detailNotes: c.bodyPreview,
      customerId: null,
      partyName: c.recipient,
      jobId: entityType === "JOB" ? c.entityId : null,
      jobNumber: entityType === "JOB" ? (maps.jobs.get(c.entityId)?.jobNumber ?? null) : null,
      actorOrMethod: `${c.channel} · ${c.status}`,
      amount: null,
      direction: "NEUTRAL",
      occurredAt: c.sentAt.toISOString(),
      entityType,
      entityId: c.entityId,
      statusBadge: c.status,
    });
  }
  for (const r of reviews) {
    const job = r.jobId ? maps.jobs.get(r.jobId) : undefined;
    items.push({
      id: `rev:${r.id}`,
      category: "COMMS",
      kind: "REVIEW_REQUEST_SENT",
      reference: null,
      title: maps.customers.get(r.customerId) ?? "Review Request",
      subtitle: r.ratingScore != null ? `Rating: ${r.ratingScore}/5` : null,
      detailNotes: null,
      customerId: r.customerId,
      partyName: maps.customers.get(r.customerId) ?? null,
      jobId: r.jobId,
      jobNumber: job?.jobNumber ?? null,
      actorOrMethod: "SMS / Email",
      amount: null,
      direction: "NEUTRAL",
      occurredAt: r.sentAt.toISOString(),
      entityType: r.jobId ? "JOB" : r.invoiceId ? "INVOICE" : "CUSTOMER",
      entityId: r.jobId ?? r.invoiceId ?? r.customerId,
      statusBadge: r.ratingScore != null ? `${r.ratingScore}/5` : "SENT",
    });
  }
  return items;
}
