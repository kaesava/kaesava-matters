import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { t } from "@kaesava/i18n";
import {
  DESIGN_TOKENS,
  MobileAmountInput,
  MobileButton,
  MobileInput,
  MobileModalDialog,
} from "@kaesava/ui/mobile";
import { useReceiptOcrCapture } from "./useReceiptOcrCapture";

interface ReceiptSnapOcrSheetProps {
  visible: boolean;
  jobId: string;
  onClose: () => void;
}

export function ReceiptSnapOcrSheet({ visible, jobId, onClose }: ReceiptSnapOcrSheetProps) {
  const { form, setField, scanning, saving, receiptFileNoteId, pickReceipt, saveReceipt, reset } =
    useReceiptOcrCapture(jobId, onClose);

  const handleClose = () => {
    reset();
    onClose();
  };

  const isDirty = Boolean(receiptFileNoteId || form.supplierName.trim());

  return (
    <MobileModalDialog
      visible={visible}
      onClose={handleClose}
      title={t("tradieMobile.receiptOcrTitle")}
      isDirty={isDirty}
      footer={
        <MobileButton
          title={t("tradieMobile.saveAction")}
          loading={saving}
          disabled={scanning || saving || !form.supplierName.trim()}
          onPress={() => void saveReceipt()}
        />
      }
    >
      <View style={styles.container}>
        <View style={styles.btnRow}>
          <MobileButton title={t("tradieMobile.pickCameraAction")} variant="secondary" onPress={() => void pickReceipt(true)} />
          <MobileButton title={t("tradieMobile.pickLibraryAction")} variant="secondary" onPress={() => void pickReceipt(false)} />
        </View>
        {scanning ? <Text style={styles.status}>{t("tradieMobile.receiptScanningLabel")}</Text> : null}
        <MobileInput label={t("tradieMobile.supplierNameLabel")} value={form.supplierName} onChangeText={(v) => setField("supplierName", v)} />
        <View style={styles.row}>
          <View style={styles.half}>
            <MobileInput label={t("tradieMobile.issueDateLabel")} value={form.issueDate} onChangeText={(v) => setField("issueDate", v)} />
          </View>
          <View style={styles.half}>
            <MobileAmountInput label={t("tradieMobile.subtotalExTaxLabel")} value={form.subtotalExTax} onChangeText={(v) => setField("subtotalExTax", v)} />
          </View>
        </View>
        <MobileInput label={t("tradieMobile.descriptionLabel")} value={form.description} onChangeText={(v) => setField("description", v)} />
      </View>
    </MobileModalDialog>
  );
}

const styles = StyleSheet.create({
  container: { gap: 10 },
  btnRow: { flexDirection: "row", gap: 8 },
  row: { flexDirection: "row", gap: 8 },
  half: { flex: 1 },
  status: { fontSize: 12, fontWeight: "600", color: DESIGN_TOKENS.colors.accent },
});
