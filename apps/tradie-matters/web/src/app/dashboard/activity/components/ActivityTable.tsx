"use client";

import React from "react";
import { t } from "@kaesava/i18n";
import { PaginationBar, SkeletonTable, SortHeader, TextLink } from "@kaesava/ui/web";
import type { ActivityItem } from "@tradie-matters/capability-operations";
import { useLocale } from "../../../../providers/LocaleProvider";
import { getActivityBadgeClass, getActivityEntityHref, getActivityKindLabel } from "./activityHelpers";

interface ActivityTableProps {
  items: ActivityItem[];
  total: number;
  page: number;
  pageSize: number;
  isLoading: boolean;
  sortDir: "asc" | "desc";
  onToggleSort: () => void;
  onPageChange: (p: number) => void;
  onSelectItem: (item: ActivityItem) => void;
  onFilterCustomer: (customerId: string) => void;
}

export function ActivityTable(props: ActivityTableProps) {
  const { fmt, fmtDateMedium } = useLocale();
  if (props.isLoading) return <SkeletonTable rows={6} cols={7} />;
  if (props.items.length === 0) {
    return <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">{t("tradiePulse.activityEmptyFiltered")}</div>;
  }

  return (
    <div className="space-y-4">
      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
            <tr>
              <SortHeader label={t("tradiePulse.activityColDate")} field="occurredAt" activeField="occurredAt" direction={props.sortDir} onSort={() => props.onToggleSort()} align="center" />
              <th className="px-4 py-3 text-left">{t("tradiePulse.activityColEvent")}</th>
              <th className="px-4 py-3 text-left">{t("tradiePulse.activityColReference")}</th>
              <th className="px-4 py-3 text-left">{t("tradiePulse.activityColParty")}</th>
              <th className="px-4 py-3 text-left">{t("tradiePulse.activityColJob")}</th>
              <th className="px-4 py-3 text-left">{t("tradiePulse.activityColActor")}</th>
              <th className="px-4 py-3 text-right">{t("tradiePulse.activityColAmount")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {props.items.map((item) => {
              const href = getActivityEntityHref(item);
              const amtTone = item.direction === "IN" ? "text-emerald-700" : item.direction === "OUT" ? "text-rose-700" : "text-slate-700";
              return (
                <tr key={item.id} onClick={() => props.onSelectItem(item)} className="cursor-pointer hover:bg-slate-50/80 transition-colors">
                  <td className="px-4 py-3 text-center whitespace-nowrap text-slate-600">{fmtDateMedium(item.occurredAt)}</td>
                  <td className="px-4 py-3 text-left whitespace-nowrap">
                    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${getActivityBadgeClass(item.kind)}`}>
                      {getActivityKindLabel(item.kind)}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-left">
                    <div className="font-medium text-[#1B2B4B]" onClick={(e) => e.stopPropagation()}>
                      {href ? <TextLink href={href}>{item.reference ? `${item.reference} — ${item.title}` : item.title}</TextLink> : item.title}
                    </div>
                    {item.subtitle && <div className="text-xs text-slate-500 truncate max-w-xs">{item.subtitle}</div>}
                  </td>
                  <td className="px-4 py-3 text-left text-slate-700" onClick={(e) => e.stopPropagation()}>
                    {item.customerId && item.partyName ? (
                      <button type="button" onClick={() => props.onFilterCustomer(item.customerId!)} className="text-left hover:text-blue-600 hover:underline">
                        {item.partyName}
                      </button>
                    ) : (
                      item.partyName ?? "—"
                    )}
                  </td>
                  <td className="px-4 py-3 text-left whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                    {item.jobId && item.jobNumber ? <TextLink href={`/dashboard/jobs/${item.jobId}`}>{item.jobNumber}</TextLink> : "—"}
                  </td>
                  <td className="px-4 py-3 text-left text-slate-600">{item.actorOrMethod ?? "—"}</td>
                  <td className={`px-4 py-3 text-right font-mono tabular-nums font-medium whitespace-nowrap ${amtTone}`}>
                    {item.amount != null ? fmt(Number(item.amount)) : "—"}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {props.total >= 5 && (
        <PaginationBar
          page={props.page}
          totalPages={Math.max(1, Math.ceil(props.total / props.pageSize))}
          pageSize={props.pageSize}
          totalItems={props.total}
          onPageChange={props.onPageChange}
          onPageSizeChange={() => {}}
        />
      )}
    </div>
  );
}
