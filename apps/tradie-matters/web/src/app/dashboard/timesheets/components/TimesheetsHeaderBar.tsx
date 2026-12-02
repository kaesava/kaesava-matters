"use client";

import React, { useEffect, useState } from "react";
import { Download, Play, Plus, Send, Square } from "lucide-react";
import { t } from "@kaesava/i18n";
import { Button } from "@kaesava/ui/web";

function formatElapsed(startedAt: Date | string, nowMs: number): string {
  const sec = Math.max(0, Math.floor((nowMs - new Date(startedAt).getTime()) / 1000));
  const h = String(Math.floor(sec / 3600)).padStart(2, "0");
  const m = String(Math.floor((sec % 3600) / 60)).padStart(2, "0");
  const s = String(sec % 60).padStart(2, "0");
  return `${h}:${m}:${s}`;
}

export interface TimesheetsHeaderBarProps {
  runningEntry: { id: string; startedAt: Date | string } | null;
  canWrite: boolean;
  canExport: boolean;
  canPushPayroll?: boolean;
  isTimerPending: boolean;
  isExportPending: boolean;
  isPushPending: boolean;
  onStartTimer: () => void;
  onStopTimer: (id: string) => void;
  onOpenLogModal: () => void;
  onExportCsv: () => void;
  onPushToPayroll: () => void;
}

export function TimesheetsHeaderBar({
  runningEntry,
  canWrite,
  canExport,
  canPushPayroll,
  isTimerPending,
  isExportPending,
  isPushPending,
  onStartTimer,
  onStopTimer,
  onOpenLogModal,
  onExportCsv,
  onPushToPayroll,
}: TimesheetsHeaderBarProps) {
  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    if (!runningEntry) return;
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, [runningEntry]);

  return (
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900 dark:text-slate-100">{t("tradiePulse.timesheets")}</h1>
        <p className="text-sm text-slate-500 mt-1">{t("tradieWeb.timesheetsSubtitle")}</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {canWrite ? (
          runningEntry ? (
            <Button type="button" size="sm" variant="danger" disabled={isTimerPending} onClick={() => onStopTimer(runningEntry.id)}>
              <Square className="w-3.5 h-3.5" />
              <span className="font-mono tabular-nums">{`${t("timesheets.stopTimerAction")} (${formatElapsed(runningEntry.startedAt, nowMs)})`}</span>
            </Button>
          ) : (
            <Button type="button" size="sm" variant="secondary" disabled={isTimerPending} onClick={onStartTimer}>
              <Play className="w-3.5 h-3.5" />
              <span>{t("timesheets.startTimerAction")}</span>
            </Button>
          )
        ) : null}
        {canExport ? (
          <>
            <Button type="button" size="sm" variant="secondary" disabled={isExportPending} onClick={onExportCsv}>
              <Download className="w-3.5 h-3.5" />
              <span>{t("timesheets.exportCsvAction")}</span>
            </Button>
            {canPushPayroll ? (
              <Button type="button" size="sm" variant="secondary" disabled={isPushPending} loading={isPushPending} onClick={onPushToPayroll}>
                <Send className="w-3.5 h-3.5" />
                <span>{t("tradiePulse.pushToPayrollAction")}</span>
              </Button>
            ) : null}
          </>
        ) : null}
        {canWrite ? (
          <Button type="button" size="sm" onClick={onOpenLogModal}>
            <Plus className="w-4 h-4" />
            <span>{t("timesheets.logTimeAction")}</span>
          </Button>
        ) : null}
      </div>
    </div>
  );
}
