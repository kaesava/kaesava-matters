"use client";

import React, { useState } from "react";
import { t } from "@kaesava/i18n";
import { Button, ConfirmDialog, FormLabel, Input, ModalDialog, useToast } from "@kaesava/ui/web";
import { trpc } from "../../../../../lib/trpc";
import type { JobTimeEntryItem } from "./JobVisitsTimersTab";

export interface TimeEntryFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  jobId: string;
  initial?: JobTimeEntryItem | null;
}

function toLocalDateTimeInput(d: Date | string | null | undefined, fallbackOffsetMs = 0): string {
  const date = d ? new Date(d) : new Date(Date.now() + fallbackOffsetMs);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function TimeEntryFormModal({ isOpen, onClose, jobId, initial }: TimeEntryFormModalProps) {
  return (
    <TimeEntryFormModalInner
      key={isOpen ? (initial?.id ?? "new") : "closed"}
      isOpen={isOpen}
      onClose={onClose}
      jobId={jobId}
      initial={initial}
    />
  );
}

function TimeEntryFormModalInner({ isOpen, onClose, jobId, initial }: TimeEntryFormModalProps) {
  const { success } = useToast();
  const utils = trpc.useUtils();
  const isEdit = Boolean(initial);

  const [startedAt, setStartedAt] = useState(() => toLocalDateTimeInput(initial?.startedAt, -3_600_000));
  const [endedAt, setEndedAt] = useState(() => toLocalDateTimeInput(initial?.endedAt));
  const [breakMinutes, setBreakMinutes] = useState(String(initial?.breakMinutes ?? 0));
  const [isBillable, setIsBillable] = useState(initial?.isBillable ?? true);
  const [notes, setNotes] = useState(initial?.notes ?? "");
  const [confirmDelete, setConfirmDelete] = useState(false);

  const invalidate = async () => {
    await utils.jobs.getDetail.invalidate({ id: jobId });
  };

  const logMut = trpc.field.logManualTime.useMutation({ onSuccess: invalidate });
  const updateMut = trpc.field.updateTimeEntry.useMutation({ onSuccess: invalidate });
  const deleteMut = trpc.field.deleteTimeEntry.useMutation({ onSuccess: invalidate });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      startedAt: new Date(startedAt).toISOString(),
      endedAt: new Date(endedAt).toISOString(),
      breakMinutes: Math.max(0, parseInt(breakMinutes || "0", 10) || 0),
      isBillable,
      notes: notes.trim() || null,
    };
    if (isEdit && initial) {
      await updateMut.mutateAsync({ id: initial.id, ...payload });
    } else {
      await logMut.mutateAsync({ jobId, ...payload });
    }
    success(t("tradieWeb.timeEntrySaved"));
    onClose();
  };

  const handleDelete = async () => {
    if (!initial) return;
    await deleteMut.mutateAsync({ id: initial.id });
    success(t("tradieWeb.timeEntryDeleted"));
    setConfirmDelete(false);
    onClose();
  };

  const isPending = logMut.isPending || updateMut.isPending;

  return (
    <>
      <ModalDialog
        isOpen={isOpen}
        onClose={onClose}
        title={isEdit ? t("tradieWeb.editTimeEntryTitle") : t("tradieWeb.logTimeAction")}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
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
              <input type="checkbox" checked={isBillable} onChange={(e) => setIsBillable(e.target.checked)} />
              <span>{t("tradieWeb.billableBadge")}</span>
            </label>
          </div>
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
              <Button type="button" variant="secondary" onClick={onClose}>{t("common.cancel")}</Button>
              <Button type="submit" disabled={!startedAt || !endedAt || isPending} loading={isPending}>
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
    </>
  );
}
