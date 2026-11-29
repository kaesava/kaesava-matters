import { z } from "zod";
import { assertTransition, type StatusWorkflowConfig } from "@kaesava/types/platform";

export type WorkOrderStatus =
  | "LEAD"
  | "QUOTED"
  | "APPROVED"
  | "SCHEDULED"
  | "IN_PROGRESS"
  | "ON_HOLD"
  | "COMPLETED"
  | "INVOICED"
  | "PAID"
  | "CANCELLED";

export const DEFAULT_WORK_ORDER_WORKFLOW: StatusWorkflowConfig<WorkOrderStatus> = {
  initialStatus: "LEAD",
  statuses: {
    LEAD: { tone: "neutral", labelKey: "tradieJobs.statusLead" },
    QUOTED: { tone: "info", labelKey: "tradieJobs.statusQuoted" },
    APPROVED: { tone: "info", labelKey: "tradieJobs.statusApproved" },
    SCHEDULED: { tone: "info", labelKey: "tradieJobs.statusScheduled" },
    IN_PROGRESS: { tone: "warning", labelKey: "tradieJobs.statusInProgress" },
    ON_HOLD: { tone: "warning", labelKey: "tradieJobs.statusOnHold" },
    COMPLETED: { tone: "success", labelKey: "tradieJobs.statusCompleted" },
    INVOICED: { tone: "success", labelKey: "tradieJobs.statusInvoiced" },
    PAID: { tone: "success", labelKey: "tradieJobs.statusPaid" },
    CANCELLED: { tone: "danger", labelKey: "tradieJobs.statusCancelled" },
  },
  transitions: {
    LEAD: ["QUOTED", "APPROVED", "SCHEDULED", "IN_PROGRESS", "CANCELLED"],
    QUOTED: ["APPROVED", "SCHEDULED", "IN_PROGRESS", "ON_HOLD", "CANCELLED"],
    APPROVED: ["SCHEDULED", "IN_PROGRESS", "ON_HOLD", "CANCELLED"],
    SCHEDULED: ["IN_PROGRESS", "ON_HOLD", "COMPLETED", "CANCELLED"],
    IN_PROGRESS: ["ON_HOLD", "COMPLETED", "CANCELLED"],
    ON_HOLD: ["SCHEDULED", "IN_PROGRESS", "CANCELLED"],
    COMPLETED: ["INVOICED", "IN_PROGRESS"],
    INVOICED: ["PAID"],
    PAID: ["INVOICED"],
    CANCELLED: ["LEAD"],
  },
};

export const DEFAULT_WORK_ORDER_TRANSITIONS = DEFAULT_WORK_ORDER_WORKFLOW.transitions;

export function assertValidWorkOrderTransition(
  from: string,
  to: string,
  workflowOrGraph: StatusWorkflowConfig<WorkOrderStatus> | Record<string, readonly string[]> = DEFAULT_WORK_ORDER_WORKFLOW
): void {
  const workflow: StatusWorkflowConfig<WorkOrderStatus> =
    "transitions" in workflowOrGraph
      ? (workflowOrGraph as StatusWorkflowConfig<WorkOrderStatus>)
      : { ...DEFAULT_WORK_ORDER_WORKFLOW, transitions: workflowOrGraph as Record<WorkOrderStatus, readonly WorkOrderStatus[]> };
  assertTransition(workflow, from as WorkOrderStatus, to as WorkOrderStatus, "work order");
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
