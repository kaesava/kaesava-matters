"use client";

import React from "react";
import { Badge, SkeletonTable } from "@kaesava/ui/web";

export interface TimesheetEntryViewItem {
  id: string;
  durationMinutes: number;
  isBillable: boolean;
  status: string;
  notes: string | null;
}

export interface TimesheetsUiConfig {
  pageTitle: string;
  pageSubtitle: string;
  emptyMessage: string;
  statusLabels?: Record<string, string>;
}

export function TimesheetsWorkspaceView({
  config,
  entries,
  isLoading,
}: {
  config: TimesheetsUiConfig;
  entries: readonly TimesheetEntryViewItem[];
  isLoading?: boolean;
}) {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#1B2B4B] dark:text-slate-100">{config.pageTitle}</h1>
        <p className="text-sm text-slate-500 mt-1">{config.pageSubtitle}</p>
      </div>
      {isLoading ? <SkeletonTable rows={5} cols={3} /> : entries.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">{config.emptyMessage}</div>
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white divide-y divide-slate-100">
          {entries.map((entry) => (
            <div key={entry.id} className="p-4 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="font-mono tabular-nums text-sm font-semibold text-[#1B2B4B]">{entry.durationMinutes} min</p>
                {entry.notes ? <p className="text-xs text-slate-500 truncate">{entry.notes}</p> : null}
              </div>
              <Badge variant={entry.status === "APPROVED" || entry.status === "INVOICED" ? "success" : "primary"}>
                {config.statusLabels?.[entry.status] ?? entry.status}
              </Badge>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
