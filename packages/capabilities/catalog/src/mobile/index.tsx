import React from "react";
import { View, Text, FlatList, Pressable, StyleSheet } from "react-native";
import { DESIGN_TOKENS, MobileInput, MobileSpinner } from "@kaesava/ui/mobile";
import type { CatalogUiConfig, CatalogWorkspaceData } from "../ui-contracts.js";

export interface MobileCatalogWorkspaceViewProps {
  config: CatalogUiConfig;
  data: CatalogWorkspaceData;
  onSelectItem?: (id: string) => void;
}

export function MobileCatalogWorkspaceView({ config, data, onSelectItem }: MobileCatalogWorkspaceViewProps) {
  return (
    <View style={styles.root}>
      <Text style={styles.title}>{config.pageTitle}</Text>
      <MobileInput value={data.search} onChangeText={data.onSearchChange} placeholder={config.searchPlaceholder} />
      {data.isLoading ? (
        <View style={styles.center}><MobileSpinner size="large" /></View>
      ) : (
        <FlatList
          data={[...data.items]}
          keyExtractor={(item) => item.id}
          ListEmptyComponent={<Text style={styles.empty}>{config.emptyMessage}</Text>}
          renderItem={({ item }) => (
            <Pressable style={styles.row} onPress={() => onSelectItem?.(item.id)}>
              <View style={styles.body}>
                <Text style={styles.rowTitle}>{item.name}</Text>
                <Text style={styles.rowSub}>{[item.sku, item.itemType].filter(Boolean).join(" · ")}</Text>
              </View>
              <Text style={styles.price}>{item.sellPriceExTax}</Text>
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
  price: { fontSize: 14, fontWeight: "700", color: DESIGN_TOKENS.colors.textPrimary },
  chevron: { fontSize: 20, color: DESIGN_TOKENS.colors.textMuted },
});

export type * from "../ui-contracts.js";
