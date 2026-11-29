import React, { useState } from "react";
import { View, Text, Pressable, FlatList, StyleSheet } from "react-native";
import { t } from "@kaesava/i18n";
import { DESIGN_TOKENS, MobileButton, MobileInput, MobileModalDialog, MobileSpinner } from "@kaesava/ui/mobile";
import type { CrmContactItem, CrmUiConfig, CrmWorkspaceData } from "../ui-contracts.js";
import { MobileContactFormSheet } from "./MobileContactFormSheet.js";

export interface MobileCrmWorkspaceViewProps {
  config: CrmUiConfig;
  data: CrmWorkspaceData;
}

export function MobileCrmWorkspaceView({ config, data }: MobileCrmWorkspaceViewProps) {
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<CrmContactItem | null>(null);
  const [selected, setSelected] = useState<CrmContactItem | null>(null);

  return (
    <View style={styles.root}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>{config.labels.pageTitle}</Text>
        <MobileButton
          title={config.labels.addContactCta}
          onPress={() => { setEditing(null); setFormOpen(true); }}
        />
      </View>

      <MobileInput
        value={data.search}
        onChangeText={data.onSearchChange}
        placeholder={config.labels.searchPlaceholder}
      />

      {data.isLoadingContacts ? (
        <View style={styles.center}><MobileSpinner size="large" /></View>
      ) : (
        <FlatList
          data={[...data.contacts]}
          keyExtractor={(item) => item.id}
          ListEmptyComponent={<Text style={styles.empty}>{config.labels.emptyContacts}</Text>}
          renderItem={({ item }) => (
            <Pressable style={styles.row} onPress={() => setSelected(item)}>
              <View style={styles.rowBody}>
                <Text style={styles.rowTitle}>{item.name}</Text>
                <Text style={styles.rowSub}>{item.companyName || item.email || item.phone || ""}</Text>
              </View>
              <Text style={styles.chevron}>›</Text>
            </Pressable>
          )}
        />
      )}

      <MobileContactFormSheet
        visible={formOpen}
        onClose={() => setFormOpen(false)}
        config={config}
        initial={editing}
        isSubmitting={data.isMutating}
        onCreate={data.onCreateContact}
        onUpdate={data.onUpdateContact}
      />

      <MobileModalDialog
        visible={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected?.name ?? ""}
      >
        {selected ? (
          <View style={styles.detail}>
            {selected.email ? <Text style={styles.detailText}>{t("crm.emailLabel")}: {selected.email}</Text> : null}
            {selected.phone ? <Text style={styles.detailText}>{t("crm.phoneLabel")}: {selected.phone}</Text> : null}
            {selected.taxId ? <Text style={styles.detailText}>{config.labels.taxIdLabel}: {selected.taxId}</Text> : null}
            {config.renderContactDetailExtra?.(selected)}
            <MobileButton
              title={t("crm.editAction")}
              onPress={() => { setEditing(selected); setSelected(null); setFormOpen(true); }}
            />
          </View>
        ) : null}
      </MobileModalDialog>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, padding: 16, gap: 12, backgroundColor: DESIGN_TOKENS.colors.background },
  headerRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 12 },
  title: { fontSize: 20, fontWeight: "700", color: DESIGN_TOKENS.colors.textPrimary, flex: 1 },
  center: { paddingVertical: 32, alignItems: "center" },
  empty: { textAlign: "center", color: DESIGN_TOKENS.colors.textMuted, fontSize: 14, paddingVertical: 24 },
  row: { minHeight: 56, paddingVertical: 12, paddingHorizontal: 14, backgroundColor: DESIGN_TOKENS.colors.surface, borderRadius: 12, marginBottom: 8, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  rowBody: { flex: 1, gap: 2 },
  rowTitle: { fontSize: 15, fontWeight: "600", color: DESIGN_TOKENS.colors.textPrimary },
  rowSub: { fontSize: 13, color: DESIGN_TOKENS.colors.textMuted },
  chevron: { fontSize: 20, color: DESIGN_TOKENS.colors.textMuted, paddingLeft: 8 },
  detail: { gap: 10 },
  detailText: { fontSize: 14, color: DESIGN_TOKENS.colors.textPrimary },
});
