import React from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { t } from "@kaesava/i18n";
import { ChipSelect, MobileButton, MobileInput } from "@kaesava/ui/mobile";
import type { ActivityCategory } from "@tradie-matters/capability-operations";
import type { MobileDatePreset } from "./activityMobileHelpers";

interface ActivityFilterBarProps {
  category: ActivityCategory;
  onCategoryChange: (c: ActivityCategory) => void;
  datePreset: MobileDatePreset;
  onDatePresetChange: (d: MobileDatePreset) => void;
  search: string;
  onSearchChange: (s: string) => void;
  hasActiveFilters: boolean;
  onClear: () => void;
}

export function ActivityFilterBar(props: ActivityFilterBarProps) {
  const categoryOptions: { label: string; value: ActivityCategory }[] = [
    { label: t("tradiePulse.activityTabAll"), value: "ALL" },
    { label: t("tradiePulse.activityTabBilling"), value: "BILLING" },
    { label: t("tradiePulse.activityTabApprovals"), value: "APPROVALS" },
    { label: t("tradiePulse.activityTabClosedJobs"), value: "CLOSED_JOBS" },
    { label: t("tradiePulse.activityTabComms"), value: "COMMS" },
  ];
  const dateOptions: { label: string; value: MobileDatePreset }[] = [
    { label: t("tradiePulse.activityDateLast30"), value: "LAST_30" },
    { label: t("tradiePulse.activityDateLast7"), value: "LAST_7" },
    { label: t("tradiePulse.activityDateThisMonth"), value: "THIS_MONTH" },
    { label: t("tradiePulse.activityDateThisFy"), value: "THIS_FY" },
    { label: t("tradiePulse.activityDateAllTime"), value: "ALL" },
  ];

  return (
    <View style={styles.wrap}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <ChipSelect value={props.category} onChange={(v) => props.onCategoryChange(v as ActivityCategory)} options={categoryOptions} />
      </ScrollView>
      <MobileInput value={props.search} onChangeText={props.onSearchChange} placeholder={t("tradiePulse.activitySearchPlaceholder")} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <ChipSelect value={props.datePreset} onChange={(v) => props.onDatePresetChange(v as MobileDatePreset)} options={dateOptions} />
      </ScrollView>
      {props.hasActiveFilters && (
        <MobileButton title={t("tradiePulse.activityClearFilters")} variant="secondary" onPress={props.onClear} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 8 },
});
