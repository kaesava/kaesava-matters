import React, { useEffect, useState } from "react";
import { Linking, View } from "react-native";
import { t } from "@kaesava/i18n";
import {
  MobileAmountInput,
  MobileButton,
  MobileDetailLinkRow,
  MobileInput,
  MobileModalDialog,
  showMobileConfirm,
  useMobileToast,
} from "@kaesava/ui/mobile";
import { trpc } from "../../lib/trpc";

export interface MobileMaterialItem {
  id: string;
  description: string;
  quantity: string;
  unitCostSnapshot?: string | null;
  unitSellPriceExTax?: string | null;
  isBillable?: boolean;
  supplierName?: string | null;
  receiptDate?: string | null;
  receiptFileNoteId?: string | null;
  source?: string;
  invoicedInInvoiceId?: string | null;
  createdBy?: string | null;
}

export function MaterialDetailEditSheet({
  visible,
  item,
  canEdit,
  canReadCostRates,
  onClose,
}: {
  visible: boolean;
  item: MobileMaterialItem | null;
  canEdit: boolean;
  canReadCostRates: boolean;
  onClose: () => void;
}) {
  const toast = useMobileToast();
  const utils = trpc.useUtils();
  const isReceipt = Boolean(item && (item.source === "RECEIPT_OCR" || item.receiptFileNoteId));
  const [description, setDescription] = useState("");
  const [quantity, setQuantity] = useState("1.00");
  const [unitCost, setUnitCost] = useState("0.00");
  const [unitPrice, setUnitPrice] = useState("0.00");

  useEffect(() => {
    setDescription(item?.description ?? "");
    setQuantity(item?.quantity ?? "1.00");
    setUnitCost(item?.unitCostSnapshot ?? "0.00");
    setUnitPrice(item?.unitSellPriceExTax ?? "0.00");
  }, [item, visible]);

  const updateMut = trpc.field.updateMaterialUsage.useMutation({
    onSuccess: () => {
      void utils.jobs.invalidate();
      void utils.pulse.invalidate();
      toast.success(t("common.saved"));
      onClose();
    },
    onError: (e) => toast.error(e.message),
  });

  const archiveMut = trpc.field.archiveMaterialUsage.useMutation({
    onSuccess: () => {
      void utils.jobs.invalidate();
      void utils.pulse.invalidate();
      toast.success(t("tradieMobile.materialArchivedToast"));
      onClose();
    },
    onError: (e) => toast.error(e.message),
  });

  const openReceipt = async () => {
    if (!item?.receiptFileNoteId) return;
    const { downloadUrl } = await utils.fileNotes.getDownloadUrl.fetch({ id: item.receiptFileNoteId });
    await Linking.openURL(downloadUrl);
  };

  const handleArchive = () => {
    if (!item) return;
    showMobileConfirm({
      title: t("tradieMobile.archiveMaterialTitle"),
      message: t("tradieMobile.archiveMaterialBody"),
      confirmLabel: t("common.archive"),
      isDestructive: true,
      onConfirm: () => archiveMut.mutate({ id: item.id }),
    });
  };

  if (!item) return null;

  return (
    <MobileModalDialog
      visible={visible}
      onClose={onClose}
      title={isReceipt ? t("tradieMobile.receiptOcrTitle") : t("tradieJobs.materialsTab")}
      footer={
        canEdit ? (
          <View style={{ gap: 8 }}>
            <MobileButton
              title={t("tradieMobile.saveAction")}
              loading={updateMut.isPending}
              disabled={!description.trim() || updateMut.isPending}
              onPress={() =>
                updateMut.mutate({
                  id: item.id,
                  description: description.trim(),
                  quantity: quantity || "1.00",
                  ...(canReadCostRates || isReceipt ? { unitCostSnapshot: unitCost || "0.00" } : {}),
                  ...(!isReceipt ? { unitSellPriceExTax: unitPrice || "0.00" } : {}),
                })
              }
            />
            <MobileButton title={t("common.archive")} variant="secondary" onPress={handleArchive} />
          </View>
        ) : undefined
      }
    >
      <View style={{ gap: 10 }}>
        {item.receiptFileNoteId ? (
          <MobileDetailLinkRow label={t("tradieMobile.viewReceiptAction")} value={item.supplierName ?? ""} onPress={() => void openReceipt()} />
        ) : null}
        <MobileInput label={t("tradieMobile.descriptionLabel")} value={description} onChangeText={setDescription} editable={canEdit} />
        <MobileInput label={t("tradieMobile.quantityLabel")} keyboardType="decimal-pad" value={quantity} onChangeText={setQuantity} editable={canEdit} />
        {(canReadCostRates || isReceipt) ? (
          <MobileAmountInput label={t("tradieMobile.subtotalExTaxLabel")} value={unitCost} onChangeText={setUnitCost} />
        ) : null}
        {!isReceipt ? (
          <MobileAmountInput label={t("tradieMobile.unitPriceLabel")} value={unitPrice} onChangeText={setUnitPrice} />
        ) : null}
      </View>
    </MobileModalDialog>
  );
}
