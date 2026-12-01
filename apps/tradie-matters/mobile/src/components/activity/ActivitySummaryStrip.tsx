import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { t } from "@kaesava/i18n";
import type { ActivitySummary } from "@tradie-matters/capability-operations";
import { formatMobileCurrency } from "../../lib/format";

interface ActivitySummaryStripProps {
  summary: ActivitySummary | undefined;
}

export function ActivitySummaryStrip({ summary }: ActivitySummaryStripProps) {
  return (
    <View style={styles.row}>
      <View style={styles.card}>
        <Text style={styles.label}>{t("tradiePulse.activitySummaryPaymentsIn")}</Text>
        <Text style={[styles.value, styles.inValue]}>{formatMobileCurrency(Number(summary?.paymentsIn ?? 0))}</Text>
      </View>
      <View style={styles.card}>
        <Text style={styles.label}>{t("tradiePulse.activitySummaryCreditsRefunds")}</Text>
        <Text style={[styles.value, styles.outValue]}>{formatMobileCurrency(Number(summary?.creditsAndRefunds ?? 0))}</Text>
      </View>
      <View style={styles.card}>
        <Text style={styles.label}>{t("tradiePulse.activitySummaryApprovedValue")}</Text>
        <Text style={styles.value}>{formatMobileCurrency(Number(summary?.approvedValue ?? 0))}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: 8 },
  card: { flex: 1, backgroundColor: "#FFFFFF", borderRadius: 12, padding: 10, borderWidth: 1, borderColor: "#E2E8F0" },
  label: { fontSize: 12, color: "#64748B", fontWeight: "600" },
  value: { fontSize: 14, color: "#1B2B4B", fontWeight: "700", marginTop: 4, fontVariant: ["tabular-nums"] },
  inValue: { color: "#047857" },
  outValue: { color: "#BE123C" },
});
