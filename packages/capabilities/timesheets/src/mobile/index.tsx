import React from "react";
import { View, Text, FlatList, StyleSheet } from "react-native";
import { DESIGN_TOKENS, MobileSpinner } from "@kaesava/ui/mobile";
import type { TimesheetEntryViewItem, TimesheetsUiConfig } from "../web/index.js";

export function MobileTimesheetsView({
  config,
  entries,
  isLoading,
}: {
  config: TimesheetsUiConfig;
  entries: readonly TimesheetEntryViewItem[];
  isLoading?: boolean;
}) {
  return (
    <View style={styles.root}>
      <Text style={styles.title}>{config.pageTitle}</Text>
      {isLoading ? (
        <View style={styles.center}><MobileSpinner size="large" /></View>
      ) : (
        <FlatList
          data={[...entries]}
          keyExtractor={(item) => item.id}
          ListEmptyComponent={<Text style={styles.empty}>{config.emptyMessage}</Text>}
          renderItem={({ item }) => (
            <View style={styles.row}>
              <Text style={styles.mins}>{item.durationMinutes} min</Text>
              <Text style={styles.status}>{config.statusLabels?.[item.status] ?? item.status}</Text>
            </View>
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, padding: 16, gap: 12, backgroundColor: DESIGN_TOKENS.colors.background },
  title: { fontSize: 20, fontWeight: "700", color: DESIGN_TOKENS.colors.textPrimary },
  center: { paddingVertical: 32, alignItems: "center" },
  empty: { textAlign: "center", color: DESIGN_TOKENS.colors.textMuted, fontSize: 14, paddingVertical: 24 },
  row: { minHeight: 52, paddingHorizontal: 14, paddingVertical: 12, backgroundColor: DESIGN_TOKENS.colors.surface, borderRadius: 12, marginBottom: 8, flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  mins: { fontSize: 15, fontWeight: "600", color: DESIGN_TOKENS.colors.textPrimary },
  status: { fontSize: 13, fontWeight: "600", color: DESIGN_TOKENS.colors.accent },
});
