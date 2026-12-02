"use client";

import React from "react";
import { Badge } from "@kaesava/ui/web";
import { formatDurationHm } from "../summary.js";

export interface TimesheetSummaryMetrics {
  totalMinutes: number;
  billableMinutes: number;
  pendingCount: number;
  overtimeMinutes: number;
  labourCostFormatted: string | null;
}

export interface TimesheetSummaryLabels {
  totalHours: string;
  billableHours: string;
  pendingApproval: string;
  overtimeHours: string;
  labourCost: string;
}

export function TimesheetStatusBadge({
  status,
  labels,
}: {
  status: string;
  labels?: Record<string, string>;
}) {
  const variant =
    status === "APPROVED" || status === "INVOICED"
      ? "success"
      : status === "REJECTED"
        ? "danger"
        : status === "RUNNING"
          ? "warning"
          : "primary";
  return <Badge variant={variant}>{labels?.[status] ?? status}</Badge>;
}

export function TimesheetSummaryStrip({
  metrics,
  labels,
}: {
  metrics: TimesheetSummaryMetrics;
  labels: TimesheetSummaryLabels;
}) {
  const cards = [
    { key: "total", label: labels.totalHours, value: formatDurationHm(metrics.totalMinutes) },
    { key: "billable", label: labels.billableHours, value: formatDurationHm(metrics.billableMinutes) },
    { key: "pending", label: labels.pendingApproval, value: String(metrics.pendingCount) },
    { key: "overtime", label: labels.overtimeHours, value: formatDurationHm(metrics.overtimeMinutes) },
    ...(metrics.labourCostFormatted !== null
      ? [{ key: "cost", label: labels.labourCost, value: metrics.labourCostFormatted }]
      : []),
  ];

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
      {cards.map((c) => (
        <div key={c.key} className="ui-card py-3 px-4">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{c.label}</div>
          <div className="text-lg font-bold font-mono tabular-nums text-[#1B2B4B] dark:text-slate-100 mt-0.5">
            {c.value}
          </div>
        </div>
      ))}
    </div>
  );
}
