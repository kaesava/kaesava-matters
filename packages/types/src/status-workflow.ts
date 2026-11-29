/**
 * Generic Ring 1 Status Workflow Contracts & Transition Helpers
 */
export type StatusTone = "neutral" | "info" | "success" | "warning" | "danger";

export interface StatusMetadata {
  tone: StatusTone;
  labelKey: string;
}

export interface StatusWorkflowConfig<TStatus extends string> {
  statuses: Record<TStatus, StatusMetadata>;
  transitions: Record<TStatus, readonly TStatus[]>;
  initialStatus?: TStatus;
}

export function canTransition<TStatus extends string>(
  config: StatusWorkflowConfig<TStatus>,
  from: TStatus,
  to: TStatus,
): boolean {
  const allowed = config.transitions[from];
  return Array.isArray(allowed) ? allowed.includes(to) : false;
}

export function getNextStatuses<TStatus extends string>(
  config: StatusWorkflowConfig<TStatus>,
  current: TStatus,
): readonly TStatus[] {
  return config.transitions[current] ?? [];
}

export function isTerminalStatus<TStatus extends string>(
  config: StatusWorkflowConfig<TStatus>,
  status: TStatus,
): boolean {
  return getNextStatuses(config, status).length === 0;
}

export function assertTransition<TStatus extends string>(
  config: StatusWorkflowConfig<TStatus>,
  from: TStatus,
  to: TStatus,
  entityLabel = "entity",
): void {
  if (from === to) return;
  if (!canTransition(config, from, to)) {
    throw new Error(`Invalid ${entityLabel} status transition: ${from} -> ${to}`);
  }
}

export type TradieWorkflowPreset = "QUICK_SERVICE" | "SERVICE_CREW" | "QUOTED_PROJECTS";
export type RepeatReminderStatus = "PENDING" | "BOOKED" | "DISMISSED";
