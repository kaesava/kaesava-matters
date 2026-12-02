"use client";

import React from "react";
import { t } from "@kaesava/i18n";
import { Button, DatePickerField, FilterTabs, GenericSelectField, SearchInput } from "@kaesava/ui/web";
import type { ActivityCategory, ActivityKind } from "@tradie-matters/capability-operations";
import { ACTIVITY_CATEGORY_KINDS, getActivityKindLabel, type DatePreset } from "./activityHelpers";
import { CustomerPicker } from "../../../../components/pickers/CustomerPicker";

interface ActivityFiltersBarProps {
  category: ActivityCategory;
  onCategoryChange: (c: ActivityCategory) => void;
  search: string;
  onSearchChange: (s: string) => void;
  datePreset: DatePreset;
  onDatePresetChange: (d: DatePreset) => void;
  customFrom: string;
  customTo: string;
  onCustomFromChange: (v: string) => void;
  onCustomToChange: (v: string) => void;
  customerId: string;
  onCustomerIdChange: (id: string) => void;
  kind: ActivityKind | "";
  onKindChange: (k: ActivityKind | "") => void;
  onClear: () => void;
  hasActiveFilters: boolean;
}

export function ActivityFiltersBar(props: ActivityFiltersBarProps) {
  const tabs = [
    { value: "ALL", label: t("tradiePulse.activityTabAll") },
    { value: "BILLING", label: t("tradiePulse.activityTabBilling") },
    { value: "APPROVALS", label: t("tradiePulse.activityTabApprovals") },
    { value: "CLOSED_JOBS", label: t("tradiePulse.activityTabClosedJobs") },
    { value: "COMMS", label: t("tradiePulse.activityTabComms") },
  ];
  const dateOptions = [
    { value: "LAST_30", label: t("tradiePulse.activityDateLast30") },
    { value: "LAST_7", label: t("tradiePulse.activityDateLast7") },
    { value: "THIS_MONTH", label: t("tradiePulse.activityDateThisMonth") },
    { value: "THIS_FY", label: t("tradiePulse.activityDateThisFy") },
    { value: "ALL", label: t("tradiePulse.activityDateAllTime") },
    { value: "CUSTOM", label: t("tradiePulse.activityDateCustom") },
  ];
  const kindOptions = [
    { value: "", label: t("tradiePulse.activityFilterAllEvents") },
    ...ACTIVITY_CATEGORY_KINDS[props.category].map((k) => ({ value: k, label: getActivityKindLabel(k) })),
  ];

  return (
    <div className="space-y-3">
      <FilterTabs options={tabs} value={props.category} onChange={(v) => props.onCategoryChange(v as ActivityCategory)} />
      <div className="flex flex-col lg:flex-row lg:items-center gap-2.5 p-2.5 bg-slate-50/70 dark:bg-slate-900/50 border border-slate-200/80 dark:border-slate-800 rounded-2xl">
        <SearchInput
          value={props.search}
          onChange={props.onSearchChange}
          placeholder={t("tradiePulse.activitySearchPlaceholder")}
          className="min-w-0"
        />
        <div className="flex flex-wrap sm:flex-nowrap items-center justify-end gap-2 shrink-0">
          <div className="w-full sm:w-40 shrink-0">
            <GenericSelectField
              size="sm"
              value={props.datePreset}
              onChange={(v) => props.onDatePresetChange(v as DatePreset)}
              options={dateOptions}
            />
          </div>
          <div className="w-full sm:w-52 shrink-0">
            <CustomerPicker
              value={props.customerId}
              onChange={props.onCustomerIdChange}
              placeholder={t("tradiePulse.activityFilterAllCustomers")}
            />
          </div>
          <div className="w-full sm:w-44 shrink-0">
            <GenericSelectField
              size="sm"
              value={props.kind}
              onChange={(v) => props.onKindChange(v as ActivityKind | "")}
              options={kindOptions}
            />
          </div>
          {props.hasActiveFilters && (
            <Button type="button" variant="ghost" size="sm" onClick={props.onClear} className="h-10 shrink-0">
              {t("tradiePulse.activityClearFilters")}
            </Button>
          )}
        </div>
      </div>
      {props.datePreset === "CUSTOM" && (
        <div className="flex flex-wrap items-center gap-3">
          <div className="w-44"><DatePickerField value={props.customFrom} onChange={props.onCustomFromChange} /></div>
          <div className="w-44"><DatePickerField value={props.customTo} onChange={props.onCustomToChange} /></div>
        </div>
      )}
    </div>
  );
}
