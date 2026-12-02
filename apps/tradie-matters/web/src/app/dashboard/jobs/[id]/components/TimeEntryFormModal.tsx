"use client";

import React, { useMemo, useState } from "react";
import { t } from "@kaesava/i18n";
import { formatDurationHm } from "@kaesava/capability-timesheets";
import {
  Button,
  ConfirmDialog,
  FormErrorBanner,
  FormLabel,
  Input,
  ModalDialog,
  useToast,
} from "@kaesava/ui/web";
import { trpc } from "../../../../../lib/trpc";
import type { JobTimeEntryItem } from "./JobVisitsTimersTab";

export interface TimeEntryFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  jobId?: string;
  initial?: (JobTimeEntryItem & { entityId?: string | null; userId?: string; status?: string }) | null;
  canLogForCrew?: boolean;
  isOwner?: boolean;
}

function toLocalDateTimeInput(d: Date | string | null | undefined, fallbackOffsetMs = 0): string {
  const date = d ? new Date(d) : new Date(Date.now() + fallbackOffsetMs);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function TimeEntryFormModal(props: TimeEntryFormModalProps) {
  return <TimeEntryFormModalInner key={props.isOpen ? (props.initial?.id ?? "new") : "closed"} {...props} />;
}

function TimeEntryFormModalInner({
  isOpen,
  onClose,
  jobId,
  initial,
  canLogForCrew,
  isOwner,
}: TimeEntryFormModalProps) {
  const { success, info } = useToast();
  const utils = trpc.useUtils();
  const isEdit = Boolean(initial);

  const [selectedJobId, setSelectedJobId] = useState(jobId ?? initial?.entityId ?? "");
  const [targetUserId, setTargetUserId] = useState(initial?.userId ?? "");
  const [startedAt, setStartedAt] = useState(() => toLocalDateTimeInput(initial?.startedAt, -3_600_000));
  const [endedAt, setEndedAt] = useState(() => toLocalDateTimeInput(initial?.endedAt));
  const [breakMinutes, setBreakMinutes] = useState(String(initial?.breakMinutes ?? 0));
  const [isBillable, setIsBillable] = useState(initial?.isBillable ?? Boolean(jobId ?? initial?.entityId));
  const [notes, setNotes] = useState(initial?.notes ?? "");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  const jobsQuery = trpc.jobs.list.useQuery({}, { enabled: isOpen && !jobId });
  const teamQuery = trpc.listTeamMembersWithRates.useQuery(undefined, { enabled: isOpen && Boolean(canLogForCrew) });

  const isDirty = Boolean(notes.trim()) || breakMinutes !== String(initial?.breakMinutes ?? 0);

  const netMinutesPreview = useMemo(() => {
    const s = new Date(startedAt).getTime();
    const e = new Date(endedAt).getTime();
    if (!Number.isFinite(s) || !Number.isFinite(e) || e <= s) return null;
    const brk = Math.max(0, parseInt(breakMinutes || "0", 10) || 0);
    return Math.max(0, Math.round((e - s) / 60_000) - brk);
  }, [startedAt, endedAt, breakMinutes]);

  const invalidate = async () => {
    await Promise.all([
      utils.timesheets.list.invalidate(),
      utils.timesheets.getPeriodSummary.invalidate(),
      ...(selectedJobId ? [utils.jobs.getDetail.invalidate({ id: selectedJobId }), utils.pulse.getJobMargin.invalidate({ jobId: selectedJobId })] : []),
    ]);
  };

  const logMut = trpc.timesheets.create.useMutation({ onSuccess: invalidate });
  const updateMut = trpc.timesheets.update.useMutation({ onSuccess: invalidate });
  const deleteMut = trpc.timesheets.archive.useMutation({ onSuccess: invalidate });

  const handleClose = () => {
    if (isDirty) setConfirmDiscard(true);
    else onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    try {
      const payload = {
        startedAt: new Date(startedAt).toISOString(),
        endedAt: new Date(endedAt).toISOString(),
        breakMinutes: Math.max(0, parseInt(breakMinutes || "0", 10) || 0),
        isBillable: selectedJobId ? isBillable : false,
        notes: notes.trim() || null,
        ...(canLogForCrew && targetUserId ? { targetUserId } : {}),
      };
      const res = isEdit && initial
        ? await updateMut.mutateAsync({ id: initial.id, jobId: selectedJobId || null, ...payload })
        : await logMut.mutateAsync({ jobId: selectedJobId || null, ...payload });
      if (res?.hasOverlap) info(t("timesheets.overlapWarning"));
      success(t("tradieWeb.timeEntrySaved"));
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t("common.error"));
    }
  };

  const handleDelete = async () => {
    if (!initial) return;
    setErrorMsg(null);
    try {
      await deleteMut.mutateAsync({ id: initial.id });
      success(t("tradieWeb.timeEntryDeleted"));
      setConfirmDelete(false);
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t("common.error"));
      setConfirmDelete(false);
    }
  };

  const isPending = logMut.isPending || updateMut.isPending;

  return (
    <>
      <ModalDialog
        isOpen={isOpen}
        onClose={handleClose}
        title={isEdit ? t("tradieWeb.editTimeEntryTitle") : t("tradieWeb.logTimeAction")}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {errorMsg ? <FormErrorBanner message={errorMsg} /> : null}
          {isEdit && initial?.status === "INVOICED" && isOwner ? (
            <div className="rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-800">
              {t("timesheets.invoicedOwnerWarning")}
            </div>
          ) : null}

          {!jobId ? (
            <div>
              <FormLabel>{t("tradieWeb.selectJobLabel")}</FormLabel>
              <select
                value={selectedJobId}
                onChange={(e) => {
                  setSelectedJobId(e.target.value);
                  if (!e.target.value) setIsBillable(false);
                }}
                className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm"
              >
                <option value="">{t("tradiePulse.optionalJobPlaceholder")}</option>
                {(jobsQuery.data ?? []).map((j) => (
                  <option key={j.id} value={j.id}>{`${j.jobNumber} — ${j.title}`}</option>
                ))}
              </select>
            </div>
          ) : null}

          {canLogForCrew ? (
            <div>
              <FormLabel>{t("tradiePulse.crewMemberSelectLabel")}</FormLabel>
              <select
                value={targetUserId}
                onChange={(e) => setTargetUserId(e.target.value)}
                className="w-full h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm"
              >
                <option value="">{t("common.user")}</option>
                {(teamQuery.data ?? []).map((m) => (
                  <option key={m.userId} value={m.userId}>{m.displayName || m.email}</option>
                ))}
              </select>
            </div>
          ) : null}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <FormLabel required>{t("tradieWeb.startTimeLabel")}</FormLabel>
              <Input type="datetime-local" value={startedAt} onChange={(e) => setStartedAt(e.target.value)} required autoFocus />
            </div>
            <div>
              <FormLabel required>{t("tradieWeb.endTimeLabel")}</FormLabel>
              <Input type="datetime-local" value={endedAt} onChange={(e) => setEndedAt(e.target.value)} required />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
            <div>
              <FormLabel>{t("tradieWeb.breakMinutesLabel")}</FormLabel>
              <Input type="number" min={0} max={480} value={breakMinutes} onChange={(e) => setBreakMinutes(e.target.value)} />
            </div>
            <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 h-10 cursor-pointer">
              <input
                type="checkbox"
                checked={isBillable}
                disabled={!selectedJobId}
                onChange={(e) => setIsBillable(e.target.checked)}
              />
              <span>{t("tradieWeb.billableBadge")}</span>
            </label>
          </div>

          {netMinutesPreview !== null ? (
            <div className="text-xs font-mono tabular-nums text-slate-600">
              {`${t("timesheets.durationLabel")}: ${formatDurationHm(netMinutesPreview)}`}
            </div>
          ) : null}

          <div>
            <FormLabel>{t("common.notes")}</FormLabel>
            <Input value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>

          <div className="flex items-center justify-between pt-2">
            {isEdit ? (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="text-xs font-semibold text-slate-400 hover:text-slate-600 dark:text-slate-500 cursor-pointer"
              >
                {t("common.archive")}
              </button>
            ) : <div />}
            <div className="flex items-center gap-2">
              <Button type="button" variant="secondary" onClick={handleClose}>{t("common.cancel")}</Button>
              <Button type="submit" disabled={!startedAt || !endedAt || netMinutesPreview === null || isPending} loading={isPending}>
                {t("common.save")}
              </Button>
            </div>
          </div>
        </form>
      </ModalDialog>
      <ConfirmDialog
        isOpen={confirmDelete}
        title={t("tradieWeb.deleteTimeEntryConfirm")}
        description={t("tradieWeb.deleteTimeEntryConfirm")}
        confirmLabel={t("common.archive")}
        cancelLabel={t("common.cancel")}
        onConfirm={handleDelete}
        onClose={() => setConfirmDelete(false)}
      />
      <ConfirmDialog
        isOpen={confirmDiscard}
        title={t("timesheets.discardChangesConfirm")}
        description={t("timesheets.discardChangesConfirm")}
        confirmLabel={t("common.confirm")}
        cancelLabel={t("common.cancel")}
        onConfirm={() => { setConfirmDiscard(false); onClose(); }}
        onClose={() => setConfirmDiscard(false)}
      />
    </>
  );
}
