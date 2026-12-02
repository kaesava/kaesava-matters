import { describe, expect, it } from "vitest";
import type { DbOrTx } from "@kaesava/db/rings/capabilities";
import {
  assertValidTimesheetTransition,
  bulkApproveTimeEntriesCommand,
  computeDurationMinutes,
  computeWeeklyOvertimeSummary,
  createTimeEntryCommand,
  formatDurationHm,
  setTimeEntryBillableCommand,
  startTimerCommand,
  stopTimerCommand,
  transitionTimeEntryCommand,
  updateTimeEntryCommand,
} from "./index.js";

const actor = { tenantId: "t-1", appId: "a-1", userId: "u-1" };

describe("timesheets capability", () => {
  it("validates status transition graph", () => {
    expect(() => assertValidTimesheetTransition("LOGGED", "APPROVED")).not.toThrow();
    expect(() => assertValidTimesheetTransition("LOGGED", "REJECTED")).not.toThrow();
    expect(() => assertValidTimesheetTransition("REJECTED", "LOGGED")).not.toThrow();
    expect(() => assertValidTimesheetTransition("INVOICED", "APPROVED")).not.toThrow();
    expect(() => assertValidTimesheetTransition("INVOICED", "LOGGED")).toThrow();
  });

  it("computes net duration and formats hours/minutes", () => {
    const start = new Date("2026-12-01T08:00:00.000Z");
    const end = new Date("2026-12-01T16:30:00.000Z");
    expect(computeDurationMinutes(start, end, 30)).toBe(480);
    expect(formatDurationHm(480)).toBe("8h");
    expect(formatDurationHm(510)).toBe("8h 30m");
    expect(() => computeDurationMinutes(end, start, 0)).toThrow("End time must be after start time.");
  });

  it("computes AU daily (>8h) and weekly (>38h) overtime", () => {
    const summary = computeWeeklyOvertimeSummary([
      { userId: "u-1", startedAt: "2026-12-01T07:00:00.000Z", durationMinutes: 540 },
      { userId: "u-1", startedAt: "2026-12-02T07:00:00.000Z", durationMinutes: 480 },
    ]);
    const w = summary.get("u-1");
    expect(w?.totalMinutes).toBe(1020);
    expect(w?.dailyOvertimeMinutes).toBe(60);
    expect(w?.overtimeMinutes).toBe(60);
  });

  it("creates time entry with overlap detection and non-job default non-billable", async () => {
    const mockDb = {
      select: () => ({
        from: () => ({
          where: () => ({
            limit: async () => [{ id: "existing-1" }],
          }),
        }),
      }),
      insert: () => ({
        values: (vals: Record<string, unknown>) => ({
          returning: async () => [{ id: "new-1", ...vals }],
        }),
      }),
    } as unknown as DbOrTx;

    const res = await createTimeEntryCommand(mockDb, actor, {
      entityType: "WORK_ORDER",
      entityId: null,
      startedAt: "2026-12-01T08:00:00.000Z",
      endedAt: "2026-12-01T10:00:00.000Z",
      durationMinutes: 0,
      breakMinutes: 0,
      isBillable: true,
    });
    expect(res.hasOverlap).toBe(true);
    expect(res.entry?.isBillable).toBe(false);
    expect(res.entry?.durationMinutes).toBe(120);
    expect(res.entry?.status).toBe("LOGGED");
  });

  it("starts and stops a running timer", async () => {
    const mockStartDb = {
      select: () => ({ from: () => ({ where: () => ({ limit: async () => [] }) }) }),
      insert: () => ({
        values: (vals: Record<string, unknown>) => ({
          returning: async () => [{ id: "run-1", ...vals }],
        }),
      }),
    } as unknown as DbOrTx;
    const started = await startTimerCommand(mockStartDb, actor, { entityId: null });
    expect(started?.status).toBe("RUNNING");

    const mockStopDb = {
      select: () => ({
        from: () => ({
          where: () => ({
            limit: async () => [{ id: "run-1", userId: "u-1", status: "RUNNING", startedAt: new Date(Date.now() - 3600_000), breakMinutes: 0 }],
          }),
        }),
      }),
      update: () => ({
        set: (vals: Record<string, unknown>) => ({
          where: () => ({
            returning: async () => [{ id: "run-1", ...vals }],
          }),
        }),
      }),
    } as unknown as DbOrTx;
    const stopped = await stopTimerCommand(mockStopDb, actor, { id: "run-1", breakMinutes: 0 });
    expect(stopped?.status).toBe("LOGGED");
    expect(stopped?.durationMinutes).toBeGreaterThanOrEqual(59);
  });

  it("blocks non-owner edits on invoiced entries and decouples billable toggle", async () => {
    const invoicedRow = { id: "te-1", userId: "u-1", status: "INVOICED", invoicedInInvoiceId: "inv-1" };
    const mockDb = {
      select: () => ({ from: () => ({ where: () => ({ limit: async () => [invoicedRow] }) }) }),
    } as unknown as DbOrTx;

    await expect(
      updateTimeEntryCommand(mockDb, actor, {
        id: "te-1",
        startedAt: "2026-12-01T08:00:00.000Z",
        endedAt: "2026-12-01T09:00:00.000Z",
        breakMinutes: 0,
        isBillable: true,
      })
    ).rejects.toThrow("Invoiced time entries cannot be edited.");

    await expect(setTimeEntryBillableCommand(mockDb, actor, "te-1", false)).rejects.toThrow(
      "Invoiced time entries cannot change billability."
    );
  });

  it("transitions to REJECTED with reason and supports bulk approve", async () => {
    const loggedRow = { id: "te-1", status: "LOGGED" };
    const mockDb = {
      select: () => ({ from: () => ({ where: () => ({ limit: async () => [loggedRow] }) }) }),
      update: () => ({
        set: (vals: Record<string, unknown>) => ({
          where: () => ({
            returning: async () => [{ id: "te-1", ...vals }],
          }),
        }),
      }),
    } as unknown as DbOrTx;

    const rej = await transitionTimeEntryCommand(mockDb, actor, "te-1", "REJECTED", undefined, "Wrong job");
    expect(rej.entry?.status).toBe("REJECTED");
    expect(rej.entry?.rejectionReason).toBe("Wrong job");

    const bulk = await bulkApproveTimeEntriesCommand(mockDb, actor, ["te-1"]);
    expect(bulk.approvedCount).toBe(1);
  });
});
