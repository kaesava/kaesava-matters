"use client";

import React from "react";
import { t } from "@kaesava/i18n";
import { Button, DatePickerField, FilterTabs, GenericSelectField, SearchInput } from "@kaesava/ui/web";
import type { ActivityCategory, ActivityKind } from "@tradie-matters/capability-operations";
import { ACTIVITY_KIND_LABELS, type DatePreset } from "./activityHelpers";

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
  customers: { id: string; name: string }[];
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
  const customerOptions = [{ value: "", label: t("tradiePulse.activityFilterAllCustomers") }, ...props.customers.map((c) => ({ value: c.id, label: c.name }))];
  const kindOptions = [{ value: "", label: t("tradiePulse.activityFilterAllEvents") }, ...Object.entries(ACTIVITY_KIND_LABELS).map(([value, label]) => ({ value, label }))];

  return (
    <div className="space-y-3">
      <FilterTabs options={tabs} value={props.category} onChange={(v) => props.onCategoryChange(v as ActivityCategory)} />
      <div className="flex flex-wrap items-center gap-3">
        <div className="w-full sm:w-64">
          <SearchInput value={props.search} onChange={props.onSearchChange} placeholder={t("tradiePulse.activitySearchPlaceholder")} />
        </div>
        <div className="w-44">
          <GenericSelectField value={props.datePreset} onChange={(v) => props.onDatePresetChange(v as DatePreset)} options={dateOptions} />
        </div>
        <div className="w-48">
          <GenericSelectField value={props.customerId} onChange={props.onCustomerIdChange} options={customerOptions} />
        </div>
        <div className="w-48">
          <GenericSelectField value={props.kind} onChange={(v) => props.onKindChange(v as ActivityKind | "")} options={kindOptions} />
        </div>
        {props.hasActiveFilters && (
          <Button type="button" variant="ghost" size="sm" onClick={props.onClear}>
            {t("tradiePulse.activityClearFilters")}
          </Button>
        )}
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
