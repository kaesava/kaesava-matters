import { z } from "zod";

export const DEFAULT_WORK_ORDER_TRANSITIONS: Record<string, readonly string[]> = {
  LEAD: ["QUOTED", "SCHEDULED", "CANCELLED"],
  QUOTED: ["SCHEDULED", "IN_PROGRESS", "CANCELLED"],
  SCHEDULED: ["IN_PROGRESS", "COMPLETED", "CANCELLED"],
  IN_PROGRESS: ["COMPLETED", "SCHEDULED", "CANCELLED"],
  COMPLETED: ["INVOICED", "IN_PROGRESS"],
  INVOICED: [],
  CANCELLED: ["LEAD"],
};

export function assertValidWorkOrderTransition(
  from: string,
  to: string,
  graph: Record<string, readonly string[]> = DEFAULT_WORK_ORDER_TRANSITIONS
): void {
  const allowed = graph[from] ?? [];
  if (!allowed.includes(to)) {
    throw new Error(`Invalid work order status transition: ${from} -> ${to}`);
  }
}

export const WorkOrderSummarySchema = z.object({
  id: z.string().uuid(),
  orderNumber: z.string(),
  title: z.string(),
  status: z.string(),
  priority: z.string(),
}).strict();

export type WorkOrderSummaryItem = z.infer<typeof WorkOrderSummarySchema>;

export interface WorkOrdersUiConfig {
  pageTitle: string;
  pageSubtitle: string;
  singular: string;
  plural: string;
  addCta: string;
  emptyMessage: string;
  statusLabels?: Record<string, string>;
  enableMaterials?: boolean;
  enableVariations?: boolean;
  enableVisits?: boolean;
}
