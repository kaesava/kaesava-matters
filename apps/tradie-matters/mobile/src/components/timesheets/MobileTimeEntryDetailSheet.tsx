import React, { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useRouter, type Href } from "expo-router";
import { t } from "@kaesava/i18n";
import { formatDurationHm } from "@kaesava/capability-timesheets";
import { MobileTimesheetStatusBadge } from "@kaesava/capability-timesheets/mobile";
import {
  DESIGN_TOKENS,
  MobileBadge,
  MobileButton,
  MobileDetailLinkRow,
  MobileInput,
  MobileModalDialog,
  ReadOnlyField,
} from "@kaesava/ui/mobile";
import { formatDate } from "../../lib/format";
import type { TimesheetRowDto } from "../../lib/trpc-types";

export interface MobileTimeEntryDetailSheetProps {
  visible: boolean;
  item: TimesheetRowDto | null;
  canApprove: boolean;
  canEdit: boolean;
  isMutating: boolean;
  onClose: () => void;
  onEdit: (item: TimesheetRowDto) => void;
  onApprove: (id: string) => void;
  onReject: (id: string, reason: string) => void;
  onUnapprove: (id: string) => void;
  onToggleBillable: (id: string, next: boolean) => void;
}

export function MobileTimeEntryDetailSheet({
  visible,
  item,
  canApprove,
  canEdit,
  isMutating,
  onClose,
  onEdit,
  onApprove,
  onReject,
  onUnapprove,
  onToggleBillable,
}: MobileTimeEntryDetailSheetProps) {
  const router = useRouter();
  const [rejectOpen, setRejectOpen] = useState(false);
  const [reason, setReason] = useState("");

  if (!item) return null;
  const e = item.entry;
  const isInvoiced = e.status === "INVOICED" || Boolean(e.invoicedInInvoiceId);

  return (
    <>
      <MobileModalDialog visible={visible} onClose={onClose} title={item.workerName || item.workerEmail || t("common.user")}>
        <View style={styles.body}>
          <View style={styles.badges}>
            <MobileTimesheetStatusBadge status={e.status} />
            <MobileBadge variant={e.isBillable ? "success" : "warning"}>
              {e.isBillable ? t("tradieMobile.billableLabel") : t("tradieMobile.nonBillableLabel")}
            </MobileBadge>
          </View>
          <ReadOnlyField label={t("timesheets.durationLabel")} value={formatDurationHm(e.durationMinutes)} />
          <ReadOnlyField label={t("tradieWeb.visitDateLabel")} value={formatDate(e.startedAt)} />
          {e.rejectionReason ? <ReadOnlyField label={t("timesheets.rejectionReasonLabel")} value={e.rejectionReason} /> : null}
          {e.notes ? <ReadOnlyField label={t("common.notes")} value={e.notes} /> : null}
          {e.entityId && item.jobNumber ? (
            <MobileDetailLinkRow
              label={t("tradieWeb.selectJobLabel")}
              value={`${item.jobNumber} · ${item.jobTitle ?? ""}`}
              onPress={() => {
                onClose();
                router.push(`/(app)/jobs/${e.entityId}` as Href);
              }}
            />
          ) : null}
          {e.invoicedInInvoiceId && item.invoiceNumber ? (
            <MobileDetailLinkRow
              label={t("tradiePulse.linkedInvoiceLabel")}
              value={item.invoiceNumber}
              onPress={() => {
                onClose();
                router.push(`/(app)/invoices/${e.invoicedInInvoiceId}` as Href);
              }}
            />
          ) : null}
          {canApprove ? (
            <View style={styles.actions}>
              {(e.status === "LOGGED" || e.status === "REJECTED") ? (
                <>
                  <MobileButton title={t("timesheets.approveAction")} loading={isMutating} onPress={() => onApprove(e.id)} />
                  <MobileButton title={t("timesheets.rejectAction")} variant="danger" disabled={isMutating} onPress={() => setRejectOpen(true)} />
                </>
              ) : null}
              {e.status === "APPROVED" ? (
                <MobileButton title={t("timesheets.unapproveAction")} variant="secondary" loading={isMutating} onPress={() => onUnapprove(e.id)} />
              ) : null}
              {!isInvoiced ? (
                <MobileButton
                  title={e.isBillable ? t("tradieMobile.nonBillableLabel") : t("tradieMobile.billableLabel")}
                  variant="secondary"
                  disabled={isMutating}
                  onPress={() => onToggleBillable(e.id, !e.isBillable)}
                />
              ) : null}
            </View>
          ) : null}
          {canEdit ? (
            <MobileButton title={t("common.edit")} variant="secondary" onPress={() => { onClose(); onEdit(item); }} />
          ) : null}
        </View>
      </MobileModalDialog>
      <MobileModalDialog
        visible={rejectOpen}
        title={t("timesheets.rejectDialogTitle")}
        onClose={() => setRejectOpen(false)}
      >
        <View style={styles.body}>
          <Text style={styles.reasonLabel}>{t("timesheets.rejectionReasonLabel")}</Text>
          <MobileInput value={reason} onChangeText={setReason} placeholder={t("timesheets.rejectionReasonLabel")} />
          <MobileButton
            title={t("timesheets.rejectAction")}
            variant="danger"
            onPress={() => {
              setRejectOpen(false);
              onReject(e.id, reason.trim());
            }}
          />
          <MobileButton title={t("common.cancel")} variant="secondary" onPress={() => setRejectOpen(false)} />
        </View>
      </MobileModalDialog>
    </>
  );
}

const styles = StyleSheet.create({
  body: { gap: 10 },
  badges: { flexDirection: "row", gap: 8, alignItems: "center" },
  actions: { gap: 8, marginTop: 4 },
  reasonLabel: { fontSize: 12, color: DESIGN_TOKENS.colors.textMuted, marginBottom: 4 },
});
