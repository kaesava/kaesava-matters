"use client";

import React from "react";
import { useRouter } from "next/navigation";
import { t } from "@kaesava/i18n";
import { Button, DetailDrawer } from "@kaesava/ui/web";
import type { ActivityItem } from "@tradie-matters/capability-operations";
import { useLocale } from "../../../../providers/LocaleProvider";
import { ACTIVITY_KIND_LABELS, getActivityBadgeClass, getActivityEntityHref } from "./activityHelpers";

interface ActivityDetailDrawerProps {
  item: ActivityItem | null;
  onClose: () => void;
}

export function ActivityDetailDrawer({ item, onClose }: ActivityDetailDrawerProps) {
  const router = useRouter();
  const { fmt, fmtDateMedium } = useLocale();
  if (!item) return null;

  const primaryHref = getActivityEntityHref(item);
  const primaryLabel =
    item.entityType === "INVOICE"
      ? t("tradiePulse.activityDetailViewInvoice")
      : item.entityType === "QUOTE"
        ? t("tradiePulse.activityDetailViewQuote")
        : item.entityType === "TIMESHEET"
          ? t("tradiePulse.activityDetailViewTimesheets")
          : item.entityType === "SUPPLIER_BILL" || item.entityType === "PURCHASE_ORDER"
            ? t("tradiePulse.activityDetailViewSuppliers")
            : t("tradiePulse.activityDetailViewJob");

  return (
    <DetailDrawer onClose={onClose} title={t("tradiePulse.activityDetailTitle")}>
      <div className="space-y-5 text-sm">
        <div className="flex items-center justify-between gap-3">
          <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${getActivityBadgeClass(item.kind)}`}>
            {ACTIVITY_KIND_LABELS[item.kind]}
          </span>
          <span className="text-xs text-slate-500">{fmtDateMedium(item.occurredAt)}</span>
        </div>
        <div>
          <h3 className="text-base font-bold text-[#1B2B4B]">{item.reference ? `${item.reference} — ${item.title}` : item.title}</h3>
          {item.amount != null && (
            <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#1B2B4B]">{fmt(Number(item.amount))}</p>
          )}
        </div>
        <dl className="grid grid-cols-2 gap-3 rounded-lg bg-slate-50 p-3 border border-slate-200">
          <div><dt className="text-xs text-slate-500">{t("tradiePulse.activityColParty")}</dt><dd className="font-medium text-slate-800">{item.partyName ?? "—"}</dd></div>
          <div><dt className="text-xs text-slate-500">{t("tradiePulse.activityColJob")}</dt><dd className="font-medium text-slate-800">{item.jobNumber ?? "—"}</dd></div>
          <div><dt className="text-xs text-slate-500">{t("tradiePulse.activityColActor")}</dt><dd className="font-medium text-slate-800">{item.actorOrMethod ?? "—"}</dd></div>
          <div><dt className="text-xs text-slate-500">{t("tradiePulse.activityColEvent")}</dt><dd className="font-medium text-slate-800">{item.statusBadge ?? "—"}</dd></div>
        </dl>
        {(item.detailNotes || item.subtitle) && (
          <div>
            <p className="text-xs font-semibold uppercase text-slate-500 mb-1">{t("tradiePulse.activityDetailNotes")}</p>
            <p className="rounded-lg border border-slate-200 bg-white p-3 text-slate-700 whitespace-pre-wrap">{item.detailNotes ?? item.subtitle}</p>
          </div>
        )}
        <div className="flex flex-wrap gap-2 pt-2">
          {primaryHref && (
            <Button type="button" variant="primary" onClick={() => { onClose(); router.push(primaryHref); }}>
              {primaryLabel}
            </Button>
          )}
          {item.jobId && item.entityType !== "JOB" && (
            <Button type="button" variant="secondary" onClick={() => { onClose(); router.push(`/dashboard/jobs/${item.jobId}`); }}>
              {t("tradiePulse.activityDetailViewJob")}
            </Button>
          )}
        </div>
      </div>
    </DetailDrawer>
  );
}
