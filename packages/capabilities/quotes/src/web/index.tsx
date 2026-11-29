"use client";

import React from "react";
import { Badge, Button, SkeletonTable } from "@kaesava/ui/web";
import type { QuoteSummaryItem, QuotesUiConfig } from "../index.js";

export function QuotesWorkspaceView({
  config,
  quotes,
  isLoading,
  onAddClick,
  onSelectQuote,
}: {
  config: QuotesUiConfig;
  quotes: readonly QuoteSummaryItem[];
  isLoading?: boolean;
  onAddClick?: () => void;
  onSelectQuote?: (id: string) => void;
}) {
  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#1B2B4B] dark:text-slate-100">{config.pageTitle}</h1>
          <p className="text-sm text-slate-500 mt-1">{config.pageSubtitle}</p>
        </div>
        {onAddClick ? <Button type="button" onClick={onAddClick}>{config.addCta}</Button> : null}
      </div>
      {isLoading ? <SkeletonTable rows={5} cols={4} /> : quotes.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">{config.emptyMessage}</div>
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white divide-y divide-slate-100">
          {quotes.map((q) => (
            <div key={q.id} className="p-4 flex items-center justify-between gap-4 hover:bg-slate-50 cursor-pointer" onClick={() => onSelectQuote?.(q.id)}>
              <div className="min-w-0">
                <p className="font-semibold text-sm text-[#1B2B4B] truncate">{q.quoteNumber} · {q.title}</p>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <Badge variant={q.status === "ACCEPTED" ? "success" : q.status === "DECLINED" ? "danger" : "primary"}>
                  {config.statusLabels?.[q.status] ?? q.status}
                </Badge>
                <span className="font-mono tabular-nums text-sm font-semibold text-[#1B2B4B]">{q.totalIncTax}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
