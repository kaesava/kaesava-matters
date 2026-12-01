import { z } from "zod";

export const activityCategorySchema = z.enum(["ALL", "BILLING", "APPROVALS", "CLOSED_JOBS", "COMMS"]);
export type ActivityCategory = z.infer<typeof activityCategorySchema>;

export const activityKindSchema = z.enum([
  "PAYMENT",
  "DEPOSIT",
  "INVOICE_ISSUED",
  "INVOICE_PAID",
  "INVOICE_VOIDED",
  "CREDIT_NOTE",
  "REFUND",
  "QUOTE_ACCEPTED",
  "QUOTE_DECLINED",
  "VARIATION_APPROVED",
  "VARIATION_DECLINED",
  "TIMESHEET_APPROVED",
  "SUPPLIER_BILL_APPROVED",
  "PO_SENT",
  "JOB_COMPLETED",
  "JOB_CANCELLED",
  "COMM_SENT",
  "REVIEW_REQUEST_SENT",
]);
export type ActivityKind = z.infer<typeof activityKindSchema>;

export const activityEntityTypeSchema = z.enum([
  "INVOICE",
  "QUOTE",
  "JOB",
  "VARIATION",
  "TIMESHEET",
  "SUPPLIER_BILL",
  "PURCHASE_ORDER",
  "CUSTOMER",
]);
export type ActivityEntityType = z.infer<typeof activityEntityTypeSchema>;

export const listActivityInputSchema = z
  .object({
    category: activityCategorySchema.default("ALL"),
    kind: activityKindSchema.optional(),
    dateFrom: z.string().datetime().optional(),
    dateTo: z.string().datetime().optional(),
    customerId: z.string().uuid().optional(),
    jobId: z.string().uuid().optional(),
    search: z.string().trim().max(120).optional(),
    page: z.number().int().min(1).default(1),
    pageSize: z.number().int().min(1).max(100).default(25),
    sortDir: z.enum(["desc", "asc"]).default("desc"),
  })
  .strict();

export type ListActivityInput = z.infer<typeof listActivityInputSchema>;

export const exportActivityInputSchema = listActivityInputSchema.omit({ page: true, pageSize: true });
export type ExportActivityInput = z.infer<typeof exportActivityInputSchema>;

export interface ActivityItem {
  id: string;
  category: Exclude<ActivityCategory, "ALL">;
  kind: ActivityKind;
  reference: string | null;
  title: string;
  subtitle: string | null;
  detailNotes: string | null;
  customerId: string | null;
  partyName: string | null;
  jobId: string | null;
  jobNumber: string | null;
  actorOrMethod: string | null;
  amount: string | null;
  direction: "IN" | "OUT" | "NEUTRAL";
  occurredAt: string;
  entityType: ActivityEntityType;
  entityId: string;
  statusBadge: string | null;
}

export interface ActivitySummary {
  paymentsIn: string;
  creditsAndRefunds: string;
  approvedValue: string;
  totalCount: number;
}

export interface ActivityListResponse {
  items: ActivityItem[];
  total: number;
  page: number;
  pageSize: number;
  summary: ActivitySummary;
  customers: { id: string; name: string }[];
}
