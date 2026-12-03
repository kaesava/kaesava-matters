import React, { useMemo, useState } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { t } from "@kaesava/i18n";
import { formatDurationHm } from "@kaesava/capability-timesheets";
import { MobileTimesheetStatusBadge, MobileTimesheetSummaryCard } from "@kaesava/capability-timesheets/mobile";
import {
  ChipSelect,
  DESIGN_TOKENS,
  MobileBadge,
  MobileButton,
  MobileCardRow,
  MobileSkeletonCard,
  SegmentedTabs,
  SettingsCard,
  useMobileToast,
} from "@kaesava/ui/mobile";
import { TradieWorkspaceShell } from "../../components/TradieWorkspaceShell";
import { MobileTimeEntryDetailSheet } from "../../components/timesheets/MobileTimeEntryDetailSheet";
import { MobileTimeEntryFormModal } from "../../components/timesheets/MobileTimeEntryFormModal";
import { authClient } from "../../lib/auth";
import { formatDate, formatMobileCurrency } from "../../lib/format";
import { trpc } from "../../lib/trpc";
import type { TimesheetRowDto } from "../../lib/trpc-types";

type PeriodKey = "THIS_WEEK" | "LAST_WEEK" | "FORTNIGHT";
type TabKey = "LIST" | "CREW";

function getPeriodRange(period: PeriodKey) {
  const now = new Date();
  const diffToMon = (now.getDay() + 6) % 7;
  const mon = new Date(now.getFullYear(), now.getMonth(), now.getDate() - diffToMon);
  if (period === "LAST_WEEK" || period === "FORTNIGHT") mon.setDate(mon.getDate() - 7);
  const end = new Date(mon);
  end.setDate(mon.getDate() + (period === "FORTNIGHT" ? 14 : 7));
  return { dateFrom: mon.toISOString(), dateTo: end.toISOString() };
}

export default function TimesheetsScreen() {
  const router = useRouter();
  const toast = useMobileToast();
  const utils = trpc.useUtils();
  const { data: session } = authClient.useSession();
  const tenantStatus = trpc.getTenantStatus.useQuery(undefined, { enabled: !!session?.user });
  const hasTenant = !!session?.user && !!tenantStatus.data?.hasTenant;
  const role = (tenantStatus.data?.role ?? "").toUpperCase();
  const appRole = (tenantStatus.data?.appRole ?? "").toUpperCase();
  const isOwner = role === "OWNER";
  const canApprove = isOwner || appRole === "ADMIN";
  const canWrite = appRole !== "BOOKKEEPER";

  const [period, setPeriod] = useState<PeriodKey>("THIS_WEEK");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [tab, setTab] = useState<TabKey>("LIST");
  const [detailItem, setDetailItem] = useState<TimesheetRowDto | null>(null);
  const [formState, setFormState] = useState<{ open: boolean; item: TimesheetRowDto | null }>({ open: false, item: null });

  const { dateFrom, dateTo } = useMemo(() => getPeriodRange(period), [period]);
  const filter = useMemo(
    () => ({ dateFrom, dateTo, ...(statusFilter !== "ALL" ? { status: statusFilter } : {}) }),
    [dateFrom, dateTo, statusFilter]
  );

  const listQuery = trpc.timesheets.list.useQuery(filter, { enabled: hasTenant });
  const summaryQuery = trpc.timesheets.getPeriodSummary.useQuery(filter, { enabled: hasTenant });

  const invalidate = () => {
    void utils.timesheets.invalidate();
    void utils.pulse.invalidate();
  };

  const approveMut = trpc.timesheets.approve.useMutation({ onSuccess: () => { invalidate(); setDetailItem(null); toast.success(t("tradieMobile.timesheetApprovedToast")); } });
  const rejectMut = trpc.timesheets.reject.useMutation({ onSuccess: () => { invalidate(); setDetailItem(null); } });
  const unapproveMut = trpc.timesheets.unapprove.useMutation({ onSuccess: () => { invalidate(); setDetailItem(null); } });
  const billableMut = trpc.timesheets.setBillable.useMutation({ onSuccess: () => { invalidate(); setDetailItem(null); } });
  const bulkApproveMut = trpc.timesheets.bulkApprove.useMutation({ onSuccess: () => { invalidate(); toast.success(t("tradieMobile.timesheetApprovedToast")); } });
  const startTimerMut = trpc.timesheets.startTimer.useMutation({ onSuccess: invalidate });
  const stopTimerMut = trpc.timesheets.stopTimer.useMutation({ onSuccess: invalidate });

  const rows = listQuery.data ?? [];
  const runningEntry =
    summaryQuery.data?.runningEntry ??
    rows.find((r) => r.entry.userId === session?.user?.id && r.entry.status === "RUNNING")?.entry;
  const pendingIds = rows.filter((r) => r.entry.status === "LOGGED" || r.entry.status === "REJECTED").map((r) => r.entry.id);
  const summary = summaryQuery.data;
  const isMutating = approveMut.isPending || rejectMut.isPending || unapproveMut.isPending || billableMut.isPending;

  return (
    <TradieWorkspaceShell title={t("tradiePulse.timesheets")} showBack onBackPress={() => router.back()}>
      <View style={styles.container}>
        {canWrite ? (
          <View style={styles.actionRow}>
            {runningEntry ? (
              <MobileButton
                title={t("timesheets.stopTimerAction")}
                variant="danger"
                loading={stopTimerMut.isPending}
                onPress={() => stopTimerMut.mutate({ id: runningEntry.id, breakMinutes: 0 })}
              />
            ) : (
              <MobileButton
                title={t("timesheets.startTimerAction")}
                variant="secondary"
                loading={startTimerMut.isPending}
                onPress={() => startTimerMut.mutate({})}
              />
            )}
            <MobileButton title={t("timesheets.logTimeAction")} onPress={() => setFormState({ open: true, item: null })} />
          </View>
        ) : null}

        {summary ? (
          <MobileTimesheetSummaryCard
            title={t("tradiePulse.timesheets")}
            metrics={{
              totalMinutes: summary.totalMinutes,
              billableMinutes: summary.billableMinutes,
              pendingCount: summary.pendingCount,
              overtimeMinutes: summary.overtimeMinutes,
              labourCostFormatted: summary.labourCost !== null ? formatMobileCurrency(summary.labourCost) : null,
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

        <SettingsCard title={t("common.filter")}>
          <ChipSelect
            label={t("timesheets.periodThisWeek")}
            value={period}
            options={[
              { label: t("timesheets.periodThisWeek"), value: "THIS_WEEK" },
              { label: t("timesheets.periodLastWeek"), value: "LAST_WEEK" },
              { label: t("timesheets.periodThisFortnight"), value: "FORTNIGHT" },
            ]}
            onChange={(v) => setPeriod(v as PeriodKey)}
          />
          <ChipSelect
            label={t("tradieJobs.statusLabel")}
            value={statusFilter}
            options={[
              { label: t("timesheets.allStatuses"), value: "ALL" },
              { label: t("timesheets.statusLogged"), value: "LOGGED" },
              { label: t("timesheets.statusApproved"), value: "APPROVED" },
              { label: t("timesheets.statusRejected"), value: "REJECTED" },
              { label: t("timesheets.statusInvoiced"), value: "INVOICED" },
            ]}
            onChange={setStatusFilter}
          />
        </SettingsCard>

        {canApprove && pendingIds.length > 0 ? (
          <MobileButton
            title={`${t("timesheets.bulkApproveAction")} (${pendingIds.length})`}
            loading={bulkApproveMut.isPending}
            onPress={() => bulkApproveMut.mutate({ ids: pendingIds })}
          />
        ) : null}

        <SegmentedTabs<TabKey>
          tabs={[
            { key: "LIST", label: t("tradiePulse.listTab") },
            { key: "CREW", label: t("tradiePulse.crewGridTab") },
          ]}
          activeKey={tab}
          onChange={setTab}
        />

        {listQuery.isLoading ? (
          <MobileSkeletonCard />
        ) : tab === "CREW" ? (
          <SettingsCard title={t("tradiePulse.crewGridTab")}>
            {(summary?.workers ?? []).length === 0 ? (
              <Text style={styles.empty}>{t("tradieMobile.emptyTimesheets")}</Text>
            ) : (
              (summary?.workers ?? []).map((w) => (
                <MobileCardRow key={w.userId}>
                  <View style={styles.rowTop}>
                    <Text style={styles.title}>{w.workerName}</Text>
                    <Text style={styles.duration}>{formatDurationHm(w.totalMinutes)}</Text>
                  </View>
                  {w.overtimeMinutes > 0 ? (
                    <MobileBadge variant="warning">{`${t("timesheets.overtimeHours")}: ${formatDurationHm(w.overtimeMinutes)}`}</MobileBadge>
                  ) : null}
                </MobileCardRow>
              ))
            )}
          </SettingsCard>
        ) : rows.length === 0 ? (
          <SettingsCard title={t("tradiePulse.timesheets")}>
            <Text style={styles.empty}>{t("tradieMobile.emptyTimesheets")}</Text>
          </SettingsCard>
        ) : (
          <SettingsCard title={t("tradiePulse.timesheets")}>
            {rows.map((row) => (
              <TouchableOpacity
                key={row.entry.id}
                style={styles.touchRow}
                activeOpacity={0.7}
                onPress={() => setDetailItem(row)}
              >
                <View style={styles.rowContent}>
                  <View style={styles.rowTop}>
                    <Text style={styles.title}>{row.workerName || row.workerEmail || t("common.user")}</Text>
                    <MobileTimesheetStatusBadge status={row.entry.status} />
                  </View>
                  <Text style={styles.sub}>
                    {`${row.jobNumber ?? t("timesheets.generalNonJob")} · ${formatDurationHm(row.entry.durationMinutes)} · ${formatDate(row.entry.startedAt)}`}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={DESIGN_TOKENS.colors.textMuted} />
              </TouchableOpacity>
            ))}
          </SettingsCard>
        )}
      </View>

      <MobileTimeEntryDetailSheet
        visible={Boolean(detailItem)}
        item={detailItem}
        canApprove={canApprove}
        canEdit={
          Boolean(detailItem) &&
          canWrite &&
          (isOwner ||
            (detailItem?.entry.status !== "INVOICED" &&
              (canApprove || (detailItem?.entry.userId === session?.user?.id && detailItem?.entry.status !== "APPROVED"))))
        }
        isMutating={isMutating}
        onClose={() => setDetailItem(null)}
        onEdit={(item) => setFormState({ open: true, item })}
        onApprove={(entryId) => approveMut.mutate({ entryId })}
        onReject={(entryId, reason) => rejectMut.mutate({ entryId, rejectionReason: reason || null })}
        onUnapprove={(entryId) => unapproveMut.mutate({ entryId })}
        onToggleBillable={(entryId, isBillable) => billableMut.mutate({ entryId, isBillable })}
      />
      <MobileTimeEntryFormModal
        key={formState.open ? (formState.item?.entry.id ?? "new") : "closed"}
        visible={formState.open}
        initial={formState.item}
        isOwner={isOwner}
        canLogForCrew={canApprove}
        onClose={() => setFormState({ open: false, item: null })}
      />
    </TradieWorkspaceShell>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 12, paddingBottom: 32 },
  actionRow: { flexDirection: "row", gap: 8, flexWrap: "wrap" },
  touchRow: { minHeight: 52, paddingVertical: 10, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8, borderBottomWidth: 1, borderBottomColor: DESIGN_TOKENS.colors.slate[200] },
  rowContent: { flex: 1, gap: 3 },
  rowTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 },
  title: { fontSize: 15, fontWeight: "600", color: DESIGN_TOKENS.colors.textPrimary },
  duration: { fontSize: 15, fontWeight: "700", color: DESIGN_TOKENS.colors.textPrimary, fontVariant: ["tabular-nums"] },
  sub: { fontSize: 13, color: DESIGN_TOKENS.colors.textMuted },
  empty: { fontSize: 13, color: DESIGN_TOKENS.colors.textMuted },
});
