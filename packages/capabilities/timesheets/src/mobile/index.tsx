import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { DESIGN_TOKENS, MobileBadge, SettingsCard } from "@kaesava/ui/mobile";
import { formatDurationHm } from "../summary.js";
import type { TimesheetSummaryLabels, TimesheetSummaryMetrics } from "../web/index.js";

export function MobileTimesheetStatusBadge({
  status,
  labels,
}: {
  status: string;
  labels?: Record<string, string>;
}) {
  const variant =
    status === "APPROVED" || status === "INVOICED"
      ? "success"
      : status === "REJECTED"
        ? "danger"
        : status === "RUNNING"
          ? "warning"
          : "primary";
  return <MobileBadge variant={variant}>{labels?.[status] ?? status}</MobileBadge>;
}

export function MobileTimesheetSummaryCard({
  title,
  metrics,
  labels,
}: {
  title: string;
  metrics: TimesheetSummaryMetrics;
  labels: TimesheetSummaryLabels;
}) {
  return (
    <SettingsCard title={title}>
      <View style={styles.grid}>
        <View style={styles.cell}>
          <Text style={styles.label}>{labels.totalHours}</Text>
          <Text style={styles.value}>{formatDurationHm(metrics.totalMinutes)}</Text>
        </View>
        <View style={styles.cell}>
          <Text style={styles.label}>{labels.billableHours}</Text>
          <Text style={styles.value}>{formatDurationHm(metrics.billableMinutes)}</Text>
        </View>
        <View style={styles.cell}>
          <Text style={styles.label}>{labels.pendingApproval}</Text>
          <Text style={styles.value}>{String(metrics.pendingCount)}</Text>
        </View>
        {metrics.labourCostFormatted !== null ? (
          <View style={styles.cell}>
            <Text style={styles.label}>{labels.labourCost}</Text>
            <Text style={styles.value}>{metrics.labourCostFormatted}</Text>
          </View>
        ) : null}
      </View>
    </SettingsCard>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  cell: { minWidth: "44%", flex: 1, gap: 2 },
  label: { fontSize: 12, color: DESIGN_TOKENS.colors.textMuted },
  value: { fontSize: 16, fontWeight: "700", color: DESIGN_TOKENS.colors.textPrimary, fontVariant: ["tabular-nums"] },
});
