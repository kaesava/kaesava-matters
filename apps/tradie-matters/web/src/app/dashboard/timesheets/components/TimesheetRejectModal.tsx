"use client";

import React, { useState } from "react";
import { t } from "@kaesava/i18n";
import { Button, FormLabel, Input, ModalDialog } from "@kaesava/ui/web";

export function TimesheetRejectModal({
  isOpen,
  isPending,
  onClose,
  onConfirm,
}: {
  isOpen: boolean;
  isPending: boolean;
  onClose: () => void;
  onConfirm: (reason: string) => void;
}) {
  const [reason, setReason] = useState("");
  return (
    <ModalDialog isOpen={isOpen} onClose={onClose} title={t("timesheets.rejectDialogTitle")}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onConfirm(reason.trim());
        }}
        className="space-y-4"
      >
        <div>
          <FormLabel>{t("timesheets.rejectionReasonLabel")}</FormLabel>
          <Input value={reason} onChange={(e) => setReason(e.target.value)} autoFocus />
        </div>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>{t("common.cancel")}</Button>
          <Button type="submit" variant="danger" disabled={isPending} loading={isPending}>
            {t("timesheets.rejectAction")}
          </Button>
        </div>
      </form>
    </ModalDialog>
  );
}
