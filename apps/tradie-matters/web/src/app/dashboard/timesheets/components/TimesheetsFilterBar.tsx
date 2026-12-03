"use client";

import React from "react";
import { t } from "@kaesava/i18n";
import { Button, SearchInput } from "@kaesava/ui/web";

export type PayPeriodPreset = "THIS_WEEK" | "LAST_WEEK" | "FORTNIGHT" | "CUSTOM";
export type TimesheetViewMode = "LIST" | "GRID";

export interface TimesheetsFilterBarProps {
  period: PayPeriodPreset;
  onPeriodChange: (p: PayPeriodPreset) => void;
  customFrom: string;
  onCustomFromChange: (v: string) => void;
  customTo: string;
  onCustomToChange: (v: string) => void;
  userFilter: string;
  onUserFilterChange: (v: string) => void;
  crewOptions: Array<{ userId: string; label: string }>;
  search: string;
  onSearchChange: (v: string) => void;
  statusFilter: string;
  onStatusFilterChange: (v: string) => void;
  billableFilter: string;
  onBillableFilterChange: (v: string) => void;
  viewMode: TimesheetViewMode;
  onViewModeChange: (v: TimesheetViewMode) => void;
}

export function TimesheetsFilterBar({
  period,
  onPeriodChange,
  customFrom,
  onCustomFromChange,
  customTo,
  onCustomToChange,
  userFilter,
  onUserFilterChange,
  crewOptions,
  search,
  onSearchChange,
  statusFilter,
  onStatusFilterChange,
  billableFilter,
  onBillableFilterChange,
  viewMode,
  onViewModeChange,
}: TimesheetsFilterBarProps) {
  return (
    <div className="ui-card p-3 flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <select
          value={period}
          onChange={(e) => onPeriodChange(e.target.value as PayPeriodPreset)}
          className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-medium"
        >
          <option value="THIS_WEEK">{t("timesheets.periodThisWeek")}</option>
          <option value="LAST_WEEK">{t("timesheets.periodLastWeek")}</option>
          <option value="FORTNIGHT">{t("timesheets.periodThisFortnight")}</option>
          <option value="CUSTOM">{t("timesheets.periodCustom")}</option>
        </select>
        {period === "CUSTOM" ? (
          <>
            <input
              type="date"
              value={customFrom}
              onChange={(e) => onCustomFromChange(e.target.value)}
              className="h-9 rounded-lg border border-slate-300 bg-white px-2 text-xs"
            />
            <input
              type="date"
              value={customTo}
              onChange={(e) => onCustomToChange(e.target.value)}
              className="h-9 rounded-lg border border-slate-300 bg-white px-2 text-xs"
            />
          </>
        ) : null}
        {crewOptions.length > 0 ? (
          <select
            value={userFilter}
            onChange={(e) => onUserFilterChange(e.target.value)}
            className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-medium"
          >
            <option value="ALL">{t("tradiePulse.crewMemberSelectLabel")}</option>
            {crewOptions.map((c) => (
              <option key={c.userId} value={c.userId}>{c.label}</option>
            ))}
          </select>
        ) : null}
        <select
          value={statusFilter}
          onChange={(e) => onStatusFilterChange(e.target.value)}
          className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-medium"
        >
          <option value="ALL">{t("timesheets.allStatuses")}</option>
          <option value="RUNNING">{t("timesheets.statusRunning")}</option>
          <option value="LOGGED">{t("timesheets.statusLogged")}</option>
          <option value="APPROVED">{t("timesheets.statusApproved")}</option>
          <option value="REJECTED">{t("timesheets.statusRejected")}</option>
          <option value="INVOICED">{t("timesheets.statusInvoiced")}</option>
        </select>
        <select
          value={billableFilter}
          onChange={(e) => onBillableFilterChange(e.target.value)}
          className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-medium"
        >
          <option value="ALL">{t("timesheets.allBillable")}</option>
          <option value="BILLABLE">{t("timesheets.billableOnly")}</option>
          <option value="NON_BILLABLE">{t("timesheets.nonBillableOnly")}</option>
        </select>
        <div className="w-56">
          <SearchInput value={search} onChange={onSearchChange} placeholder={t("common.searchPlaceholder")} />
        </div>
      </div>
      <div className="flex items-center gap-1">
        <Button type="button" size="sm" variant={viewMode === "LIST" ? "primary" : "ghost"} onClick={() => onViewModeChange("LIST")}>
          {t("tradiePulse.listTab")}
        </Button>
        <Button type="button" size="sm" variant={viewMode === "GRID" ? "primary" : "ghost"} onClick={() => onViewModeChange("GRID")}>
          {t("tradiePulse.crewGridTab")}
        </Button>
      </div>
    </div>
  );
}
