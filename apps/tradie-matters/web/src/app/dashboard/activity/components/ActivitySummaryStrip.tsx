"use client";

import React from "react";
import { t } from "@kaesava/i18n";
import type { ActivitySummary } from "@tradie-matters/capability-operations";
import { useLocale } from "../../../../providers/LocaleProvider";

interface ActivitySummaryStripProps {
  summary: ActivitySummary | undefined;
}

export function ActivitySummaryStrip({ summary }: ActivitySummaryStripProps) {
  const { fmt } = useLocale();
  const cards = [
    { label: t("tradiePulse.activitySummaryPaymentsIn"), value: fmt(Number(summary?.paymentsIn ?? 0)), tone: "text-emerald-700" },
    { label: t("tradiePulse.activitySummaryCreditsRefunds"), value: fmt(Number(summary?.creditsAndRefunds ?? 0)), tone: "text-rose-700" },
    { label: t("tradiePulse.activitySummaryApprovedValue"), value: fmt(Number(summary?.approvedValue ?? 0)), tone: "text-[#1B2B4B]" },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
      {cards.map((c) => (
        <div key={c.label} className="rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
          <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">{c.label}</p>
          <p className={`mt-1 text-xl font-bold font-mono tabular-nums ${c.tone}`}>{c.value}</p>
        </div>
      ))}
    </div>
  );
}
