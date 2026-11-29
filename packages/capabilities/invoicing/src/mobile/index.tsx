import React from "react";
import { View, Text, FlatList, Pressable, StyleSheet } from "react-native";
import { DESIGN_TOKENS, MobileSpinner } from "@kaesava/ui/mobile";
import type { InvoiceSummaryItem, InvoicingUiConfig } from "../index.js";

export function MobileInvoicesWorkspaceView({
  config,
  invoices,
  isLoading,
  onSelectInvoice,
}: {
  config: InvoicingUiConfig;
  invoices: readonly InvoiceSummaryItem[];
  isLoading?: boolean;
  onSelectInvoice?: (id: string) => void;
}) {
  return (
    <View style={styles.root}>
      <Text style={styles.title}>{config.pageTitle}</Text>
      {isLoading ? (
        <View style={styles.center}><MobileSpinner size="large" /></View>
      ) : (
        <FlatList
          data={[...invoices]}
          keyExtractor={(item) => item.id}
          ListEmptyComponent={<Text style={styles.empty}>{config.emptyMessage}</Text>}
          renderItem={({ item }) => (
            <Pressable style={styles.row} onPress={() => onSelectInvoice?.(item.id)}>
              <View style={styles.body}>
                <Text style={styles.rowTitle}>{item.invoiceNumber}</Text>
                <Text style={styles.rowSub}>{config.statusLabels?.[item.status] ?? item.status}</Text>
              </View>
              <Text style={styles.amount}>{item.balanceDue}</Text>
              <Text style={styles.chevron}>›</Text>
            </Pressable>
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
  row: { minHeight: 56, paddingVertical: 12, paddingHorizontal: 14, backgroundColor: DESIGN_TOKENS.colors.surface, borderRadius: 12, marginBottom: 8, flexDirection: "row", alignItems: "center", gap: 8 },
  body: { flex: 1, gap: 2 },
  rowTitle: { fontSize: 15, fontWeight: "600", color: DESIGN_TOKENS.colors.textPrimary },
  rowSub: { fontSize: 13, color: DESIGN_TOKENS.colors.textMuted },
  amount: { fontSize: 14, fontWeight: "700", color: DESIGN_TOKENS.colors.textPrimary },
  chevron: { fontSize: 20, color: DESIGN_TOKENS.colors.textMuted },
});
