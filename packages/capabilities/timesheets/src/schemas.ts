import { z } from "zod";

export const DEFAULT_TIMESHEET_TRANSITIONS: Record<string, readonly string[]> = {
  RUNNING: ["LOGGED"],
  LOGGED: ["APPROVED", "INVOICED"],
  APPROVED: ["INVOICED", "LOGGED"],
  INVOICED: [],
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

export const CreateTimeEntryInput = z
  .object({
    entityType: z.string().min(1).max(40).default("WORK_ORDER"),
    entityId: z.string().uuid().nullable().optional(),
    subEntityId: z.string().uuid().nullable().optional(),
    startedAt: z.string().datetime(),
    endedAt: z.string().datetime().nullable().optional(),
    durationMinutes: z.number().int().min(0).default(0),
    breakMinutes: z.number().int().min(0).default(0),
    isBillable: z.boolean().default(true),
    notes: z.string().max(2000).nullable().optional(),
    metadata: z.record(z.unknown()).nullable().optional(),
  })
  .strict();

export type CreateTimeEntryInputType = z.infer<typeof CreateTimeEntryInput>;

export const ListTimeEntriesInput = z
  .object({
    entityId: z.string().uuid().optional(),
    userId: z.string().uuid().optional(),
    status: z.string().max(24).optional(),
    limit: z.number().int().min(1).max(200).default(50),
  })
  .strict();

export const TransitionTimeEntryInput = z
  .object({ id: z.string().uuid(), status: z.string().min(1).max(24) })
  .strict();
