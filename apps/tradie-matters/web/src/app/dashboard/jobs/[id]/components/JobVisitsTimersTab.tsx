"use client";

import React, { useState } from "react";
import { Clock, Play, Plus, Square } from "lucide-react";
import { t } from "@kaesava/i18n";
import { formatDurationHm } from "@kaesava/capability-timesheets";
import { TimesheetStatusBadge } from "@kaesava/capability-timesheets/web";
import { Badge, Button, fmtDateMedium, useDateLocale, useToast } from "@kaesava/ui/web";
import { authClient } from "../../../../../lib/auth";
import { getTradieRoleFlags } from "../../../../../lib/permissions";
import { trpc } from "../../../../../lib/trpc";
import { VisitFormModal } from "../../../schedule/components/VisitFormModal";
import { TimeEntryFormModal } from "./TimeEntryFormModal";

export interface JobVisitItem {
  id: string;
  title: string;
  status: string;
  scheduledStart: Date | string;
  scheduledEnd: Date | string;
}

export interface JobTimeEntryItem {
  id: string;
  userId?: string;
  startedAt: Date | string;
  endedAt: Date | string | null;
  durationMinutes: number | null;
  breakMinutes?: number | null;
  isBillable: boolean;
  status?: string;
  notes: string | null;
  workerName?: string | null;
  workerEmail?: string | null;
}

export interface JobVisitsTimersTabProps {
  jobId: string;
  jobTitle: string;
  visits: readonly JobVisitItem[];
  timeEntries: readonly JobTimeEntryItem[];
}

export function JobVisitsTimersTab({ jobId, jobTitle, visits, timeEntries }: JobVisitsTimersTabProps) {
  const { success } = useToast();
  const { locale, timeZone } = useDateLocale();
  const utils = trpc.useUtils();
  const { data: session } = authClient.useSession();
  const tenantStatus = trpc.getTenantStatus.useQuery(undefined, { enabled: !!session?.user });
  const flags = getTradieRoleFlags(tenantStatus.data?.role, tenantStatus.data?.appRole);
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [timeModal, setTimeModal] = useState<{ open: boolean; item: JobTimeEntryItem | null }>({ open: false, item: null });

  const checkInMut = trpc.field.checkInVisit.useMutation({ onSuccess: () => utils.jobs.getDetail.invalidate({ id: jobId }) });
  const checkOutMut = trpc.field.checkOutVisit.useMutation({ onSuccess: () => utils.jobs.getDetail.invalidate({ id: jobId }) });

  const handleCheckIn = async (visitId: string) => {
    await checkInMut.mutateAsync({ visitId });
    success(t("tradieWeb.checkedInSuccess"));
  };

  const handleCheckOut = async (visitId: string) => {
    await checkOutMut.mutateAsync({ visitId, isBillable: true });
    success(t("tradieWeb.checkedOutSuccess"));
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-bold text-[#1B2B4B]">{t("tradieWeb.tabVisitsTimers")}</h2>
        <Button type="button" size="sm" onClick={() => setScheduleOpen(true)}>
          <Plus className="w-4 h-4" />
          <span>{t("tradieJobs.scheduleVisitAction")}</span>
        </Button>
      </div>

      {visits.length === 0 ? (
        <div className="ui-card text-center py-8 text-xs text-slate-500">{t("tradieWeb.noVisitsEmpty")}</div>
      ) : (
        <div className="space-y-2">
          {visits.map((v) => (
            <div key={v.id} className="ui-card flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="font-semibold text-sm text-[#1B2B4B]">{v.title}</div>
                <div className="text-xs text-slate-500">{fmtDateMedium(v.scheduledStart, timeZone, locale)}</div>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant={v.status === "CHECKED_IN" ? "success" : "primary"}>{v.status}</Badge>
                {v.status !== "CHECKED_IN" && v.status !== "COMPLETED" && (
                  <Button type="button" size="sm" variant="secondary" disabled={checkInMut.isPending} onClick={() => handleCheckIn(v.id)}>
                    <Play className="w-3.5 h-3.5" /><span>{t("tradieJobs.checkInAction")}</span>
                  </Button>
                )}
                {v.status === "CHECKED_IN" && (
                  <Button type="button" size="sm" disabled={checkOutMut.isPending} onClick={() => handleCheckOut(v.id)}>
                    <Square className="w-3.5 h-3.5" /><span>{t("tradieJobs.checkOutAction")}</span>
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold uppercase text-slate-500">{t("tradieJobs.timeEntriesTitle")}</h3>
          {flags.canWriteOwnTimesheets ? (
            <Button type="button" size="sm" variant="secondary" onClick={() => setTimeModal({ open: true, item: null })}>
              <Clock className="w-3.5 h-3.5" />
              <span>{t("tradieWeb.logTimeAction")}</span>
            </Button>
          ) : null}
        </div>
        {timeEntries.length === 0 ? (
          <p className="text-xs text-slate-500">{t("tradieWeb.noTimeEntriesEmpty")}</p>
        ) : (
          <div className="space-y-2">
            {timeEntries.map((te) => (
              <div key={te.id} className="rounded-lg border border-slate-200 bg-white px-4 py-3 flex items-center justify-between text-xs">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-slate-900 dark:text-slate-100">{te.workerName || te.workerEmail || t("common.user")}</span>
                    <span className="text-slate-500">{fmtDateMedium(te.startedAt, timeZone, locale)}</span>
                  </div>
                  {te.notes && <p className="text-slate-500 mt-0.5">{te.notes}</p>}
                </div>
                <div className="flex items-center gap-2">
                  {te.status ? <TimesheetStatusBadge status={te.status} /> : null}
                  <Badge variant={te.isBillable ? "success" : "warning"}>{te.isBillable ? t("tradieWeb.billableBadge") : t("tradieWeb.nonBillableBadge")}</Badge>
                  <span className="font-mono font-bold text-[#1B2B4B]">{formatDurationHm(te.durationMinutes ?? 0)}</span>
                  {(flags.canWriteOwnTimesheets &&
                    (flags.isOwner ||
                      (te.status !== "INVOICED" &&
                        (flags.canApproveTimesheets || (te.userId === session?.user?.id && te.status !== "APPROVED"))))) ? (
                    <Button type="button" size="sm" variant="ghost" onClick={() => setTimeModal({ open: true, item: te })}>
                      {t("common.edit")}
                    </Button>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <VisitFormModal isOpen={scheduleOpen} onClose={() => { setScheduleOpen(false); void utils.jobs.getDetail.invalidate({ id: jobId }); }} target={{ jobId, title: jobTitle }} />
      <TimeEntryFormModal
        isOpen={timeModal.open}
        onClose={() => setTimeModal({ open: false, item: null })}
        jobId={jobId}
        initial={timeModal.item}
        canLogForCrew={flags.canLogForCrew}
        isOwner={flags.isOwner}
      />
    </div>
  );
}
