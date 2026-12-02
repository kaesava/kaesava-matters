export const DAILY_OVERTIME_THRESHOLD_MINUTES = 480;
export const WEEKLY_OVERTIME_THRESHOLD_MINUTES = 2280;

export function formatDurationHm(totalMinutes: number): string {
  const safe = Math.max(0, Math.round(totalMinutes));
  const hrs = Math.floor(safe / 60);
  const mins = safe % 60;
  return mins === 0 ? `${hrs}h` : `${hrs}h ${mins}m`;
}

export interface OvertimeEntryInput {
  userId: string;
  startedAt: Date | string;
  durationMinutes: number;
}

export interface WorkerWeeklyOvertime {
  userId: string;
  totalMinutes: number;
  dailyOvertimeMinutes: number;
  weeklyOvertimeMinutes: number;
  overtimeMinutes: number;
  dayTotals: Record<string, number>;
}

export function computeWeeklyOvertimeSummary(
  entries: readonly OvertimeEntryInput[]
): Map<string, WorkerWeeklyOvertime> {
  const byWorker = new Map<string, WorkerWeeklyOvertime>();
  for (const e of entries) {
    const dayKey = new Date(e.startedAt).toISOString().slice(0, 10);
    const current = byWorker.get(e.userId) ?? {
      userId: e.userId,
      totalMinutes: 0,
      dailyOvertimeMinutes: 0,
      weeklyOvertimeMinutes: 0,
      overtimeMinutes: 0,
      dayTotals: {},
    };
    current.totalMinutes += e.durationMinutes;
    current.dayTotals[dayKey] = (current.dayTotals[dayKey] ?? 0) + e.durationMinutes;
    byWorker.set(e.userId, current);
  }
  for (const w of byWorker.values()) {
    let dailyOt = 0;
    for (const mins of Object.values(w.dayTotals)) {
      if (mins > DAILY_OVERTIME_THRESHOLD_MINUTES) {
        dailyOt += mins - DAILY_OVERTIME_THRESHOLD_MINUTES;
      }
    }
    const weeklyOt = Math.max(0, w.totalMinutes - WEEKLY_OVERTIME_THRESHOLD_MINUTES);
    w.dailyOvertimeMinutes = dailyOt;
    w.weeklyOvertimeMinutes = weeklyOt;
    w.overtimeMinutes = Math.max(dailyOt, weeklyOt);
  }
  return byWorker;
}
