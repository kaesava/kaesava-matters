"use client";

import React from "react";
import { t } from "@kaesava/i18n";
import { formatDurationHm } from "@kaesava/capability-timesheets";
import { Badge } from "@kaesava/ui/web";

export interface WeeklyGridWorker {
  userId: string;
  workerName: string;
  totalMinutes: number;
  dailyOvertimeMinutes: number;
  weeklyOvertimeMinutes: number;
  overtimeMinutes: number;
  dayTotals: Record<string, number>;
}

export function TimesheetsWeeklyGrid({
  workers,
  weekDays,
}: {
  workers: readonly WeeklyGridWorker[];
  weekDays: readonly string[];
}) {
  if (workers.length === 0) {
    return <div className="ui-card py-10 text-center text-sm text-slate-500">{t("tradieWeb.noTimeEntriesEmpty")}</div>;
  }

  return (
    <div className="ui-card p-0 overflow-x-auto">
      <table className="w-full text-xs">
        <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase">
          <tr>
            <th className="p-3 text-left">{t("tradieWeb.crewMemberLabel")}</th>
            {weekDays.map((d) => (
              <th key={d} className="p-3 text-right font-mono">{d.slice(5)}</th>
            ))}
            <th className="p-3 text-right">{t("timesheets.totalHours")}</th>
            <th className="p-3 text-center">{t("timesheets.overtimeHours")}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {workers.map((w) => (
            <tr key={w.userId}>
              <td className="p-3 font-medium text-slate-900">{w.workerName}</td>
              {weekDays.map((d) => {
                const mins = w.dayTotals[d] ?? 0;
                const isDayOt = mins > 480;
                return (
                  <td
                    key={d}
                    className={`p-3 text-right font-mono tabular-nums ${isDayOt ? "text-amber-700 font-bold" : "text-slate-600"}`}
                  >
                    {mins > 0 ? formatDurationHm(mins) : "-"}
                  </td>
                );
              })}
              <td className="p-3 text-right font-mono tabular-nums font-bold text-[#1B2B4B]">
                {formatDurationHm(w.totalMinutes)}
              </td>
              <td className="p-3 text-center">
                {w.overtimeMinutes > 0 ? (
                  <Badge variant="warning">{formatDurationHm(w.overtimeMinutes)}</Badge>
                ) : (
                  <span className="text-slate-400">-</span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
