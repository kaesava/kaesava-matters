"use client";

import React from "react";
import { Badge, Button, SkeletonTable } from "@kaesava/ui/web";
import type { InvoiceSummaryItem, InvoicingUiConfig } from "../index.js";

export function InvoicesWorkspaceView({
  config,
  invoices,
  isLoading,
  onAddClick,
  onSelectInvoice,
}: {
  config: InvoicingUiConfig;
  invoices: readonly InvoiceSummaryItem[];
  isLoading?: boolean;
  onAddClick?: () => void;
  onSelectInvoice?: (id: string) => void;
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
      {isLoading ? <SkeletonTable rows={5} cols={4} /> : invoices.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">{config.emptyMessage}</div>
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white divide-y divide-slate-100">
          {invoices.map((inv) => (
            <div key={inv.id} className="p-4 flex items-center justify-between gap-4 hover:bg-slate-50 cursor-pointer" onClick={() => onSelectInvoice?.(inv.id)}>
              <div className="min-w-0">
                <p className="font-semibold text-sm text-[#1B2B4B] truncate">{inv.invoiceNumber}</p>
                <p className="text-xs text-slate-500">{inv.dueDate}</p>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <Badge variant={inv.status === "PAID" ? "success" : inv.status === "OVERDUE" ? "danger" : "primary"}>
                  {config.statusLabels?.[inv.status] ?? inv.status}
                </Badge>
                <span className="font-mono tabular-nums text-sm font-semibold text-[#1B2B4B]">{inv.balanceDue}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
