"use client";

import React from "react";
import Link from "next/link";
import { Check, Edit2, RotateCcw, X } from "lucide-react";
import { t } from "@kaesava/i18n";
import { formatDurationHm } from "@kaesava/capability-timesheets";
import { TimesheetStatusBadge } from "@kaesava/capability-timesheets/web";
import { Badge, Button, SkeletonTable, formatCurrency, useCurrencyLocale } from "@kaesava/ui/web";
import { useLocale } from "../../../../providers/LocaleProvider";

export interface TimesheetRowItem {
  id: string;
  entry: {
    id: string;
    entityId: string | null;
    subEntityId: string | null;
    userId: string;
    startedAt: Date | string;
    endedAt: Date | string | null;
    durationMinutes: number | null;
    breakMinutes: number;
    isBillable: boolean;
    status: string;
    rejectionReason: string | null;
    invoicedInInvoiceId: string | null;
    hourlyCostSnapshot?: string | null;
    notes: string | null;
  };
  jobNumber: string | null;
  jobTitle: string | null;
  visitTitle: string | null;
  invoiceNumber: string | null;
  workerName: string | null;
  workerEmail: string | null;
}

export interface TimesheetsListTableProps {
  rows: readonly TimesheetRowItem[];
  isLoading: boolean;
  canApprove: boolean;
  canWrite: boolean;
  isOwner: boolean;
  showCostColumn?: boolean;
  currentUserId: string;
  selectedIds: string[];
  onToggleSelect: (id: string) => void;
  onBulkApprove: () => void;
  onApprove: (id: string) => void;
  onReject: (id: string) => void;
  onUnapprove: (id: string) => void;
  onToggleBillable: (id: string, next: boolean) => void;
  onEdit: (row: TimesheetRowItem) => void;
  isMutating: boolean;
}

export function TimesheetsListTable({
  rows,
  isLoading,
  canApprove,
  canWrite,
  isOwner,
  showCostColumn,
  currentUserId,
  selectedIds,
  onToggleSelect,
  onBulkApprove,
  onApprove,
  onReject,
  onUnapprove,
  onToggleBillable,
  onEdit,
  isMutating,
}: TimesheetsListTableProps) {
  const { fmtDateMedium } = useLocale();
  const { currency, locale } = useCurrencyLocale();
  const fmtTime = (d: Date | string) => new Date(d).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  if (isLoading) return <SkeletonTable rows={6} cols={7} />;
  if (rows.length === 0) {
    return <div className="ui-card py-10 text-center text-sm text-slate-500">{t("tradieWeb.noTimeEntriesEmpty")}</div>;
  }

  return (
    <div className="space-y-3">
      {canApprove && selectedIds.length > 0 ? (
        <div className="ui-card py-2.5 px-4 flex items-center justify-between bg-blue-50/60 border-blue-200">
          <span className="text-xs font-semibold text-[#1B2B4B]">{t("timesheets.selectedCount", { count: String(selectedIds.length) })}</span>
          <Button type="button" size="sm" disabled={isMutating} onClick={onBulkApprove}>
            <Check className="w-3.5 h-3.5" />
            <span>{t("timesheets.bulkApproveAction")}</span>
          </Button>
        </div>
      ) : null}
      <div className="ui-card p-0 overflow-x-auto">
        <table className="w-full text-xs">
          <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase">
            <tr>
              {canApprove ? <th className="p-3 w-8" /> : null}
              <th className="p-3 text-left">{t("tradieWeb.crewMemberLabel")}</th>
              <th className="p-3 text-left">{t("tradieWeb.selectJobLabel")}</th>
              <th className="p-3 text-center">{t("tradieWeb.visitDateLabel")}</th>
              <th className="p-3 text-right">{t("tradieWeb.durationHeader")}</th>
              {showCostColumn ? <th className="p-3 text-right">{t("timesheets.labourCost")}</th> : null}
              <th className="p-3 text-center">{t("timesheets.billableLabel")}</th>
              <th className="p-3 text-center">{t("tradieJobs.statusLabel")}</th>
              <th className="p-3 text-center">{t("common.actions")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((r) => {
              const e = r.entry;
              const isInvoiced = e.status === "INVOICED" || Boolean(e.invoicedInInvoiceId);
              const canEditRow =
                canWrite &&
                (isOwner || (!isInvoiced && (canApprove || (e.userId === currentUserId && e.status !== "APPROVED"))));
              return (
                <tr key={r.id} className="hover:bg-slate-50/60">
                  {canApprove ? (
                    <td className="p-3 text-center">
                      {(e.status === "LOGGED" || e.status === "REJECTED") ? (
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(e.id)}
                          onChange={() => onToggleSelect(e.id)}
                        />
                      ) : null}
                    </td>
                  ) : null}
                  <td className="p-3 font-medium text-slate-900">{r.workerName || r.workerEmail || "-"}</td>
                  <td className="p-3">
                    {e.entityId && r.jobNumber ? (
                      <Link href={`/dashboard/jobs/${e.entityId}`} className="text-[#2563eb] hover:underline font-medium">
                        {`${r.jobNumber} — ${r.jobTitle ?? ""}`}
                      </Link>
                    ) : (
                      <span className="text-slate-500">{t("timesheets.generalNonJob")}</span>
                    )}
                    {r.visitTitle ? <p className="text-[11px] text-slate-500">{r.visitTitle}</p> : null}
                    {e.status === "REJECTED" && e.rejectionReason ? (
                      <p className="text-[11px] text-red-600">{e.rejectionReason}</p>
                    ) : null}
                    {e.notes ? <p className="text-[11px] text-slate-500 truncate max-w-xs">{e.notes}</p> : null}
                  </td>
                  <td className="p-3 text-center text-slate-500">
                    <div>{fmtDateMedium(e.startedAt)}</div>
                    <div className="text-[11px] font-mono">
                      {`${fmtTime(e.startedAt)}${e.endedAt ? ` – ${fmtTime(e.endedAt)}` : ""}${e.breakMinutes > 0 ? ` (-${e.breakMinutes}m)` : ""}`}
                    </div>
                  </td>
                  <td className="p-3 text-right font-mono tabular-nums font-semibold text-[#1B2B4B]">
                    {formatDurationHm(e.durationMinutes ?? 0)}
                  </td>
                  {showCostColumn ? (
                    <td className="p-3 text-right font-mono tabular-nums text-slate-700">
                      {e.hourlyCostSnapshot !== null && e.hourlyCostSnapshot !== undefined
                        ? formatCurrency(((e.durationMinutes ?? 0) / 60) * Number(e.hourlyCostSnapshot), locale, currency)
                        : "-"}
                    </td>
                  ) : null}
                  <td className="p-3 text-center">
                    <button
                      type="button"
                      disabled={!canApprove || (isInvoiced && !isOwner) || isMutating}
                      onClick={() => onToggleBillable(e.id, !e.isBillable)}
                      className={canApprove && (!isInvoiced || isOwner) ? "cursor-pointer" : "cursor-default"}
                    >
                      <Badge variant={e.isBillable ? "success" : "warning"}>
                        {e.isBillable ? t("tradieWeb.billableBadge") : t("tradieWeb.nonBillableBadge")}
                      </Badge>
                    </button>
                  </td>
                  <td className="p-3 text-center">
                    <div className="inline-flex flex-col items-center gap-0.5">
                      <TimesheetStatusBadge status={e.status} />
                      {e.invoicedInInvoiceId && r.invoiceNumber ? (
                        <Link href={`/dashboard/invoices/${e.invoicedInInvoiceId}`} className="text-[11px] text-[#2563eb] hover:underline">
                          {r.invoiceNumber}
                        </Link>
                      ) : null}
                    </div>
                  </td>
                  <td className="p-3 text-center">
                    <div className="inline-flex items-center gap-1">
                      {canApprove && (e.status === "LOGGED" || e.status === "REJECTED") ? (
                        <>
                          <Button type="button" size="sm" variant="secondary" disabled={isMutating} onClick={() => onApprove(e.id)}>
                            <Check className="w-3.5 h-3.5" />
                          </Button>
                          <Button type="button" size="sm" variant="ghost" disabled={isMutating} onClick={() => onReject(e.id)}>
                            <X className="w-3.5 h-3.5 text-red-600" />
                          </Button>
                        </>
                      ) : null}
                      {canApprove && e.status === "APPROVED" ? (
                        <Button type="button" size="sm" variant="ghost" disabled={isMutating} onClick={() => onUnapprove(e.id)}>
                          <RotateCcw className="w-3.5 h-3.5" />
                        </Button>
                      ) : null}
                      {canEditRow ? (
                        <Button type="button" size="sm" variant="ghost" disabled={isMutating} onClick={() => onEdit(r)}>
                          <Edit2 className="w-3.5 h-3.5" />
                        </Button>
                      ) : null}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
