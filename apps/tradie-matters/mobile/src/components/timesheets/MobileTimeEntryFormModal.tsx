import React, { useMemo, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { t } from "@kaesava/i18n";
import { formatDurationHm } from "@kaesava/capability-timesheets";
import {
  ChipSelect,
  DESIGN_TOKENS,
  FormErrorBanner,
  FormLabel,
  MobileButton,
  MobileConfirmDialog,
  MobileInput,
  MobileModalDialog,
  SwitchRow,
  useMobileToast,
} from "@kaesava/ui/mobile";
import { trpc } from "../../lib/trpc";
import type { TimesheetRowDto } from "../../lib/trpc-types";

export interface MobileTimeEntryFormModalProps {
  visible: boolean;
  onClose: () => void;
  initial?: TimesheetRowDto | null;
  isOwner?: boolean;
  canLogForCrew?: boolean;
}

function toLocalIsoInput(d: Date | string | null | undefined, offsetMs = 0): string {
  const dt = d ? new Date(d) : new Date(Date.now() + offsetMs);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())} ${pad(dt.getHours())}:${pad(dt.getMinutes())}`;
}

export function MobileTimeEntryFormModal({ visible, onClose, initial, isOwner, canLogForCrew }: MobileTimeEntryFormModalProps) {
  const toast = useMobileToast();
  const utils = trpc.useUtils();
  const isEdit = Boolean(initial);

  const [selectedJobId, setSelectedJobId] = useState(initial?.entry.entityId ?? "");
  const [targetUserId, setTargetUserId] = useState(initial?.entry.userId ?? "");
  const [startedAt, setStartedAt] = useState(() => toLocalIsoInput(initial?.entry.startedAt, -3_600_000));
  const [endedAt, setEndedAt] = useState(() => toLocalIsoInput(initial?.entry.endedAt));
  const [breakMinutes, setBreakMinutes] = useState(String(initial?.entry.breakMinutes ?? 0));
  const [isBillable, setIsBillable] = useState(initial?.entry.isBillable ?? Boolean(initial?.entry.entityId));
  const [notes, setNotes] = useState(initial?.entry.notes ?? "");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmArchive, setConfirmArchive] = useState(false);

  const jobsQuery = trpc.jobs.list.useQuery({}, { enabled: visible });
  const teamQuery = trpc.listTeamMembersWithRates.useQuery(undefined, { enabled: visible && Boolean(canLogForCrew) });

  const netMinutes = useMemo(() => {
    const s = new Date(startedAt.replace(" ", "T")).getTime();
    const e = new Date(endedAt.replace(" ", "T")).getTime();
    if (!Number.isFinite(s) || !Number.isFinite(e) || e <= s) return null;
    const brk = Math.max(0, parseInt(breakMinutes || "0", 10) || 0);
    return Math.max(0, Math.round((e - s) / 60_000) - brk);
  }, [startedAt, endedAt, breakMinutes]);

  const invalidate = async () => {
    await Promise.all([utils.timesheets.invalidate(), utils.jobs.invalidate()]);
  };

  const createMut = trpc.timesheets.create.useMutation({ onSuccess: invalidate });
  const updateMut = trpc.timesheets.update.useMutation({ onSuccess: invalidate });
  const archiveMut = trpc.timesheets.archive.useMutation({ onSuccess: invalidate });

  const handleSave = async () => {
    setErrorMsg(null);
    try {
      const payload = {
        startedAt: new Date(startedAt.replace(" ", "T")).toISOString(),
        endedAt: new Date(endedAt.replace(" ", "T")).toISOString(),
        breakMinutes: Math.max(0, parseInt(breakMinutes || "0", 10) || 0),
        isBillable: selectedJobId ? isBillable : false,
        notes: notes.trim() || null,
        ...(canLogForCrew && targetUserId ? { targetUserId } : {}),
      };
      const res = isEdit && initial
        ? await updateMut.mutateAsync({ id: initial.entry.id, jobId: selectedJobId || null, ...payload })
        : await createMut.mutateAsync({ jobId: selectedJobId || null, ...payload });
      if (res?.hasOverlap) toast.info(t("timesheets.overlapWarning"));
      toast.success(t("tradieWeb.timeEntrySaved"));
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t("common.error"));
    }
  };

  const handleArchive = async () => {
    if (!initial) return;
    setConfirmArchive(false);
    try {
      await archiveMut.mutateAsync({ id: initial.entry.id });
      toast.success(t("tradieWeb.timeEntryDeleted"));
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t("common.error"));
    }
  };

  return (
    <>
      <MobileModalDialog
        visible={visible}
        onClose={onClose}
        title={isEdit ? t("tradieWeb.editTimeEntryTitle") : t("timesheets.logTimeAction")}
      >
        <View style={styles.form}>
          {errorMsg ? <FormErrorBanner message={errorMsg} /> : null}
          {isEdit && initial?.entry.status === "INVOICED" && isOwner ? (
            <FormErrorBanner message={t("timesheets.invoicedOwnerWarning")} />
          ) : null}
          <ChipSelect
            label={t("tradieWeb.selectJobLabel")}
            value={selectedJobId}
            options={[
              { label: t("tradiePulse.optionalJobPlaceholder"), value: "" },
              ...(jobsQuery.data ?? []).map((j) => ({ label: `${j.jobNumber} · ${j.title}`, value: j.id })),
            ]}
            onChange={(val) => {
              setSelectedJobId(val);
              if (!val) setIsBillable(false);
            }}
          />
          {canLogForCrew ? (
            <ChipSelect
              label={t("tradiePulse.crewMemberSelectLabel")}
              value={targetUserId}
              options={[
                { label: t("common.user"), value: "" },
                ...(teamQuery.data ?? []).map((m) => ({ label: m.displayName || m.email, value: m.userId })),
              ]}
              onChange={setTargetUserId}
            />
          ) : null}
          <FormLabel label={t("tradieWeb.startTimeLabel")} required />
          <MobileInput value={startedAt} onChangeText={setStartedAt} placeholder="YYYY-MM-DD HH:MM" />
          <FormLabel label={t("tradieWeb.endTimeLabel")} required />
          <MobileInput value={endedAt} onChangeText={setEndedAt} placeholder="YYYY-MM-DD HH:MM" />
          <FormLabel label={t("tradieWeb.breakMinutesLabel")} />
          <MobileInput value={breakMinutes} onChangeText={setBreakMinutes} keyboardType="numeric" />
          <SwitchRow label={t("timesheets.billableLabel")} value={isBillable} onValueChange={setIsBillable} />
          {netMinutes !== null ? (
            <Text style={styles.preview}>{`${t("timesheets.durationLabel")}: ${formatDurationHm(netMinutes)}`}</Text>
          ) : null}
          <FormLabel label={t("common.notes")} />
          <MobileInput value={notes} onChangeText={setNotes} />
          <MobileButton
            title={t("common.save")}
            disabled={netMinutes === null || createMut.isPending || updateMut.isPending}
            loading={createMut.isPending || updateMut.isPending}
            onPress={() => void handleSave()}
          />
          {isEdit ? (
            <MobileButton title={t("common.archive")} variant="danger" onPress={() => setConfirmArchive(true)} />
          ) : null}
        </View>
      </MobileModalDialog>
      <MobileConfirmDialog
        visible={confirmArchive}
        title={t("tradieWeb.deleteTimeEntryConfirm")}
        message={t("tradieWeb.deleteTimeEntryConfirm")}
        confirmLabel={t("common.archive")}
        cancelLabel={t("common.cancel")}
        onCancel={() => setConfirmArchive(false)}
        onConfirm={() => void handleArchive()}
      />
    </>
  );
}

const styles = StyleSheet.create({
  form: { gap: 10 },
  switchRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", minHeight: 44 },
  switchLabel: { fontSize: 14, fontWeight: "600", color: DESIGN_TOKENS.colors.textPrimary },
  preview: { fontSize: 13, fontWeight: "600", color: DESIGN_TOKENS.colors.accent, fontVariant: ["tabular-nums"] },
});
