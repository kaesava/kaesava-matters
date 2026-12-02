import { z } from "zod";

export const DEFAULT_TIMESHEET_TRANSITIONS: Record<string, readonly string[]> = {
  RUNNING: ["LOGGED"],
  LOGGED: ["APPROVED", "REJECTED", "INVOICED"],
  REJECTED: ["LOGGED", "APPROVED"],
  APPROVED: ["LOGGED", "REJECTED", "INVOICED"],
  INVOICED: ["APPROVED"],
};

export function assertValidTimesheetTransition(
  from: string,
  to: string,
  graph: Record<string, readonly string[]> = DEFAULT_TIMESHEET_TRANSITIONS
): void {
  const allowed = graph[from] ?? [];
  if (!allowed.includes(to)) {
    throw new Error(`Invalid timesheet status transition: ${from} -> ${to}`);
  }
}

const decimalString = z.string().regex(/^\d+(\.\d{1,2})?$/, "Must be a valid decimal");

export const CreateTimeEntryInput = z
  .object({
    entityType: z.string().min(1).max(40).default("WORK_ORDER"),
    entityId: z.string().uuid().nullable().optional(),
    subEntityId: z.string().uuid().nullable().optional(),
    targetUserId: z.string().uuid().optional(),
    startedAt: z.string().datetime(),
    endedAt: z.string().datetime().nullable().optional(),
    durationMinutes: z.number().int().min(0).default(0),
    breakMinutes: z.number().int().min(0).max(480).default(0),
    isBillable: z.boolean().default(true),
    hourlyCostSnapshot: decimalString.optional(),
    hourlyChargeSnapshot: decimalString.optional(),
    clientMutationId: z.string().max(120).optional(),
    notes: z.string().max(2000).nullable().optional(),
    metadata: z.record(z.unknown()).nullable().optional(),
  })
  .strict();

export type CreateTimeEntryInputType = z.infer<typeof CreateTimeEntryInput>;

export const UpdateTimeEntryInput = z
  .object({
    id: z.string().uuid(),
    entityId: z.string().uuid().nullable().optional(),
    subEntityId: z.string().uuid().nullable().optional(),
    targetUserId: z.string().uuid().optional(),
    startedAt: z.string().datetime(),
    endedAt: z.string().datetime(),
    breakMinutes: z.number().int().min(0).max(480).default(0),
    isBillable: z.boolean().default(true),
    hourlyCostSnapshot: decimalString.optional(),
    hourlyChargeSnapshot: decimalString.optional(),
    notes: z.string().max(2000).nullable().optional(),
  })
  .strict();

export type UpdateTimeEntryInputType = z.infer<typeof UpdateTimeEntryInput>;

export const ArchiveTimeEntryInput = z.object({ id: z.string().uuid() }).strict();

export const ListTimeEntriesInput = z
  .object({
    entityId: z.string().uuid().optional(),
    entityType: z.string().max(40).optional(),
    userId: z.string().uuid().optional(),
    status: z.string().max(24).optional(),
    isBillable: z.boolean().optional(),
    invoiced: z.boolean().optional(),
    dateFrom: z.string().datetime().optional(),
    dateTo: z.string().datetime().optional(),
    offset: z.number().int().min(0).default(0),
    limit: z.number().int().min(1).max(500).default(100),
  })
  .strict();

export type ListTimeEntriesInputType = z.infer<typeof ListTimeEntriesInput>;

export const TransitionTimeEntryInput = z
  .object({
    id: z.string().uuid(),
    status: z.string().min(1).max(24),
    rejectionReason: z.string().max(1000).nullable().optional(),
  })
  .strict();

export const BulkApproveTimeEntriesInput = z
  .object({ ids: z.array(z.string().uuid()).min(1).max(200) })
  .strict();

export const SetBillableInput = z
  .object({ id: z.string().uuid(), isBillable: z.boolean() })
  .strict();

export const StartTimerInput = z
  .object({
    entityType: z.string().min(1).max(40).default("WORK_ORDER"),
    entityId: z.string().uuid().nullable().optional(),
    subEntityId: z.string().uuid().nullable().optional(),
    isBillable: z.boolean().default(true),
    notes: z.string().max(2000).nullable().optional(),
  })
  .strict();

export const StopTimerInput = z
  .object({
    id: z.string().uuid(),
    breakMinutes: z.number().int().min(0).max(480).default(0),
    isBillable: z.boolean().optional(),
    notes: z.string().max(2000).nullable().optional(),
  })
  .strict();
