import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { type Href, useRouter } from "expo-router";
import { t } from "@kaesava/i18n";
import { MobileDetailLinkRow, MobileDetailSheet } from "@kaesava/ui/mobile";
import type { ActivityItem } from "@tradie-matters/capability-operations";
import { formatDate, formatMobileCurrency } from "../../lib/format";
import { MOBILE_ACTIVITY_KIND_LABELS } from "./activityMobileHelpers";

interface ActivityDetailSheetProps {
  item: ActivityItem | null;
  onClose: () => void;
}

export function ActivityDetailSheet({ item, onClose }: ActivityDetailSheetProps) {
  const router = useRouter();
  if (!item) return null;

  const navigate = (href: Href) => {
    onClose();
    router.push(href);
  };

  return (
    <MobileDetailSheet visible={!!item} onClose={onClose} title={t("tradiePulse.activityDetailTitle")}>
      <View style={styles.body}>
        <Text style={styles.kind}>{MOBILE_ACTIVITY_KIND_LABELS[item.kind]}</Text>
        <Text style={styles.title}>{item.reference ? `${item.reference} — ${item.title}` : item.title}</Text>
        {item.amount != null && <Text style={styles.amount}>{formatMobileCurrency(Number(item.amount))}</Text>}
        <View style={styles.metaBox}>
          <Text style={styles.metaRow}>{t("tradiePulse.activityColDate")}: {formatDate(item.occurredAt)}</Text>
          <Text style={styles.metaRow}>{t("tradiePulse.activityColParty")}: {item.partyName ?? "—"}</Text>
          <Text style={styles.metaRow}>{t("tradiePulse.activityColJob")}: {item.jobNumber ?? "—"}</Text>
          <Text style={styles.metaRow}>{t("tradiePulse.activityColActor")}: {item.actorOrMethod ?? "—"}</Text>
        </View>
        {(item.detailNotes || item.subtitle) && (
          <Text style={styles.notes}>{item.detailNotes ?? item.subtitle}</Text>
        )}
        <View style={styles.links}>
          {item.entityType === "INVOICE" && (
            <MobileDetailLinkRow label={t("tradiePulse.activityDetailViewInvoice")} value={item.reference ?? ""} onPress={() => navigate(`/(app)/invoices/${item.entityId}` as Href)} />
          )}
          {item.entityType === "QUOTE" && (
            <MobileDetailLinkRow label={t("tradiePulse.activityDetailViewQuote")} value={item.reference ?? ""} onPress={() => navigate(`/(app)/quotes/${item.entityId}` as Href)} />
          )}
          {item.jobId && (
            <MobileDetailLinkRow label={t("tradiePulse.activityDetailViewJob")} value={item.jobNumber ?? ""} onPress={() => navigate(`/(app)/jobs/${item.jobId}` as Href)} />
          )}
          {item.customerId && (
            <MobileDetailLinkRow label={t("tradiePulse.activityDetailViewCustomer")} value={item.partyName ?? ""} onPress={() => navigate(`/(app)/customers/${item.customerId}` as Href)} />
          )}
          {item.entityType === "TIMESHEET" && (
            <MobileDetailLinkRow label={t("tradiePulse.activityDetailViewTimesheets")} value="" onPress={() => navigate("/(app)/timesheets" as Href)} />
          )}
          {(item.entityType === "SUPPLIER_BILL" || item.entityType === "PURCHASE_ORDER") && (
            <MobileDetailLinkRow label={t("tradiePulse.activityDetailViewSuppliers")} value={item.partyName ?? ""} onPress={() => navigate("/(app)/suppliers" as Href)} />
          )}
        </View>
      </View>
    </MobileDetailSheet>
  );
}

const styles = StyleSheet.create({
  body: { gap: 10 },
  kind: { fontSize: 12, fontWeight: "700", color: "#2563EB" },
  title: { fontSize: 16, fontWeight: "700", color: "#1B2B4B" },
  amount: { fontSize: 20, fontWeight: "800", color: "#1B2B4B", fontVariant: ["tabular-nums"] },
  metaBox: { backgroundColor: "#F8FAFC", borderRadius: 10, padding: 12, gap: 4 },
  metaRow: { fontSize: 13, color: "#334155" },
  notes: { fontSize: 13, color: "#475569", backgroundColor: "#FFFFFF", borderWidth: 1, borderColor: "#E2E8F0", borderRadius: 10, padding: 10 },
  links: { gap: 6, marginTop: 4 },
});
