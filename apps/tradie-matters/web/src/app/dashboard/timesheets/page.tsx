"use client";

import React, { useMemo, useState } from "react";
import { t } from "@kaesava/i18n";
import { TimesheetSummaryStrip } from "@kaesava/capability-timesheets/web";
import { formatCurrency, useCurrencyLocale, useToast } from "@kaesava/ui/web";
import { authClient } from "../../../lib/auth";
import { getTradieRoleFlags } from "../../../lib/permissions";
import { trpc } from "../../../lib/trpc";
import { TimeEntryFormModal } from "../jobs/[id]/components/TimeEntryFormModal";
import { TimesheetRejectModal } from "./components/TimesheetRejectModal";
import { TimesheetsFilterBar, type PayPeriodPreset, type TimesheetViewMode } from "./components/TimesheetsFilterBar";
import { TimesheetsHeaderBar } from "./components/TimesheetsHeaderBar";
import { TimesheetsListTable, type TimesheetRowItem } from "./components/TimesheetsListTable";
import { TimesheetsWeeklyGrid } from "./components/TimesheetsWeeklyGrid";

function getPeriodRange(preset: PayPeriodPreset, customFrom: string, customTo: string): { dateFrom: string; dateTo: string; weekDays: string[] } {
  if (preset === "CUSTOM" && customFrom && customTo) {
    const start = new Date(`${customFrom}T00:00:00`);
    const end = new Date(`${customTo}T23:59:59`);
    const diffDays = Math.min(14, Math.max(1, Math.round((end.getTime() - start.getTime()) / 86_400_000) + 1));
    const weekDays = Array.from({ length: diffDays }, (_, i) => {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      return d.toISOString().slice(0, 10);
    });
    return { dateFrom: start.toISOString(), dateTo: end.toISOString(), weekDays };
  }
  const now = new Date();
  const day = now.getDay();
  const diffToMon = (day + 6) % 7;
  const mon = new Date(now.getFullYear(), now.getMonth(), now.getDate() - diffToMon);
  if (preset === "LAST_WEEK" || preset === "FORTNIGHT") mon.setDate(mon.getDate() - 7);
  const daysCount = preset === "FORTNIGHT" ? 14 : 7;
  const end = new Date(mon);
  end.setDate(mon.getDate() + daysCount);
  const weekDays = Array.from({ length: daysCount }, (_, i) => {
    const d = new Date(mon);
    d.setDate(mon.getDate() + i);
    return d.toISOString().slice(0, 10);
  });
  return { dateFrom: mon.toISOString(), dateTo: end.toISOString(), weekDays };
}

export default function TimesheetsPage() {
  const { success, error: toastError } = useToast();
  const { currency, locale } = useCurrencyLocale();
  const utils = trpc.useUtils();
  const { data: session } = authClient.useSession();
  const tenantStatus = trpc.getTenantStatus.useQuery(undefined, { enabled: !!session?.user });
  const flags = getTradieRoleFlags(tenantStatus.data?.role, tenantStatus.data?.appRole);

  const [period, setPeriod] = useState<PayPeriodPreset>("THIS_WEEK");
  const [customFrom, setCustomFrom] = useState(() => new Date().toISOString().slice(0, 10));
  const [customTo, setCustomTo] = useState(() => new Date().toISOString().slice(0, 10));
  const [userFilter, setUserFilter] = useState("ALL");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [billableFilter, setBillableFilter] = useState("ALL");
  const [viewMode, setViewMode] = useState<TimesheetViewMode>("LIST");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [formModal, setFormModal] = useState<{ open: boolean; item: TimesheetRowItem | null }>({ open: false, item: null });
  const [rejectId, setRejectId] = useState<string | null>(null);

  const { dateFrom, dateTo, weekDays } = useMemo(
    () => getPeriodRange(period, customFrom, customTo),
    [period, customFrom, customTo]
  );
  const filterInput = useMemo(
    () => ({
      dateFrom,
      dateTo,
      ...(userFilter !== "ALL" ? { userId: userFilter } : {}),
      ...(statusFilter !== "ALL" ? { status: statusFilter } : {}),
      ...(billableFilter === "BILLABLE" ? { isBillable: true } : billableFilter === "NON_BILLABLE" ? { isBillable: false } : {}),
    }),
    [dateFrom, dateTo, userFilter, statusFilter, billableFilter]
  );

  const listQuery = trpc.timesheets.list.useQuery(filterInput);
  const summaryQuery = trpc.timesheets.getPeriodSummary.useQuery(filterInput);
  const teamQuery = trpc.listTeamMembersWithRates.useQuery(undefined, { enabled: !flags.isTradie });
  const crewOptions = useMemo(
    () => (teamQuery.data ?? []).map((m) => ({ userId: m.userId, label: m.displayName || m.email })),
    [teamQuery.data]
  );
  const connectionsQuery = trpc.accounting.listConnections.useQuery(undefined, { enabled: flags.canExportPayroll });
  const activeProvider = (connectionsQuery.data?.[0]?.provider ?? null) as "XERO" | "MYOB" | "QBO" | null;

  const invalidateAll = async () => {
    await Promise.all([utils.timesheets.list.invalidate(), utils.timesheets.getPeriodSummary.invalidate()]);
    setSelectedIds([]);
  };

  const approveMut = trpc.timesheets.approve.useMutation({ onSuccess: invalidateAll });
  const rejectMut = trpc.timesheets.reject.useMutation({ onSuccess: async () => { setRejectId(null); await invalidateAll(); } });
  const unapproveMut = trpc.timesheets.unapprove.useMutation({ onSuccess: invalidateAll });
  const bulkApproveMut = trpc.timesheets.bulkApprove.useMutation({ onSuccess: invalidateAll });
  const billableMut = trpc.timesheets.setBillable.useMutation({ onSuccess: invalidateAll });
  const startTimerMut = trpc.timesheets.startTimer.useMutation({ onSuccess: invalidateAll });
  const stopTimerMut = trpc.timesheets.stopTimer.useMutation({ onSuccess: invalidateAll });
  const pushPayrollMut = trpc.timesheets.pushToPayroll.useMutation({
    onSuccess: (res) => {
      success(`${t("tradiePulse.payrollPushedToast")} (${res.pushedEntries})`);
      void invalidateAll();
    },
    onError: (err) => toastError(err.message),
  });

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (listQuery.data ?? [])
      .filter(
        (r) =>
          !q ||
          (r.workerName ?? "").toLowerCase().includes(q) ||
          (r.jobNumber ?? "").toLowerCase().includes(q) ||
          (r.jobTitle ?? "").toLowerCase().includes(q) ||
          (r.entry.notes ?? "").toLowerCase().includes(q)
      )
      .map((r) => ({ ...r, id: r.entry.id }));
  }, [listQuery.data, search]);

  const runningEntry =
    summaryQuery.data?.runningEntry ??
    (listQuery.data ?? []).find((r) => r.entry.userId === session?.user?.id && r.entry.status === "RUNNING")?.entry ??
    null;

  const handleExportCsv = async () => {
    const csv = await utils.timesheets.exportCsv.fetch(filterInput);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `timesheets-${dateFrom.slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const pendingIdsByWorker = useMemo(() => {
    const map: Record<string, string[]> = {};
    for (const r of listQuery.data ?? []) {
      if (r.entry.status === "LOGGED" || r.entry.status === "REJECTED") {
        (map[r.entry.userId] ??= []).push(r.entry.id);
      }
    }
    return map;
  }, [listQuery.data]);

  const summary = summaryQuery.data;
  const isMutating = approveMut.isPending || rejectMut.isPending || unapproveMut.isPending || bulkApproveMut.isPending || billableMut.isPending;

  return (
    <div className="space-y-5">
      <TimesheetsHeaderBar
        runningEntry={runningEntry}
        canWrite={flags.canWriteOwnTimesheets}
        canExport={flags.canExportPayroll}
        canPushPayroll={Boolean(activeProvider)}
        isTimerPending={startTimerMut.isPending || stopTimerMut.isPending}
        isExportPending={false}
        isPushPending={pushPayrollMut.isPending}
        onStartTimer={() => startTimerMut.mutate({})}
        onStopTimer={(id) => stopTimerMut.mutate({ id, breakMinutes: 0 })}
        onOpenLogModal={() => setFormModal({ open: true, item: null })}
        onExportCsv={() => void handleExportCsv()}
        onPushToPayroll={() => activeProvider && pushPayrollMut.mutate({ provider: activeProvider, dateFrom, dateTo })}
      />

      {summary ? (
        <TimesheetSummaryStrip
          metrics={{
            totalMinutes: summary.totalMinutes,
            billableMinutes: summary.billableMinutes,
            pendingCount: summary.pendingCount,
            overtimeMinutes: summary.overtimeMinutes,
            labourCostFormatted: summary.labourCost !== null ? formatCurrency(summary.labourCost, locale, currency) : null,
          }}
          labels={{
            totalHours: t("timesheets.totalHours"),
            billableHours: t("timesheets.billableHours"),
            pendingApproval: t("timesheets.pendingApproval"),
            overtimeHours: t("timesheets.overtimeHours"),
            labourCost: t("timesheets.labourCost"),
          }}
        />
      ) : null}

      <TimesheetsFilterBar
        period={period}
        onPeriodChange={setPeriod}
        customFrom={customFrom}
        onCustomFromChange={setCustomFrom}
        customTo={customTo}
        onCustomToChange={setCustomTo}
        userFilter={userFilter}
        onUserFilterChange={setUserFilter}
        crewOptions={crewOptions}
        search={search}
        onSearchChange={setSearch}
        statusFilter={statusFilter}
        onStatusFilterChange={setStatusFilter}
        billableFilter={billableFilter}
        onBillableFilterChange={setBillableFilter}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
      />

      {viewMode === "LIST" ? (
        <TimesheetsListTable
          rows={rows}
          isLoading={listQuery.isLoading}
          canApprove={flags.canApproveTimesheets}
          canWrite={flags.canWriteOwnTimesheets}
          isOwner={flags.isOwner}
          showCostColumn={summary?.labourCost !== null && summary?.labourCost !== undefined}
          currentUserId={session?.user?.id ?? ""}
          selectedIds={selectedIds}
          onToggleSelect={(id) => setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))}
          onBulkApprove={() => bulkApproveMut.mutate({ ids: selectedIds })}
          onApprove={(entryId) => approveMut.mutate({ entryId })}
          onReject={(entryId) => setRejectId(entryId)}
          onUnapprove={(entryId) => unapproveMut.mutate({ entryId })}
          onToggleBillable={(entryId, isBillable) => billableMut.mutate({ entryId, isBillable })}
          onEdit={(row) => setFormModal({ open: true, item: row })}
          isMutating={isMutating}
        />
      ) : (
        <TimesheetsWeeklyGrid
          workers={summary?.workers ?? []}
          weekDays={weekDays}
          canApprove={flags.canApproveTimesheets}
          pendingIdsByWorker={pendingIdsByWorker}
          onApproveWorkerWeek={(ids) => bulkApproveMut.mutate({ ids })}
          isMutating={isMutating}
        />
      )}

      <TimeEntryFormModal
        isOpen={formModal.open}
        onClose={() => setFormModal({ open: false, item: null })}
        initial={formModal.item?.entry ?? null}
        canLogForCrew={flags.canLogForCrew}
        isOwner={flags.isOwner}
      />
      <TimesheetRejectModal
        isOpen={Boolean(rejectId)}
        isPending={rejectMut.isPending}
        onClose={() => setRejectId(null)}
        onConfirm={(rejectionReason) => rejectId && rejectMut.mutate({ entryId: rejectId, rejectionReason: rejectionReason || null })}
      />
    </div>
  );
}
