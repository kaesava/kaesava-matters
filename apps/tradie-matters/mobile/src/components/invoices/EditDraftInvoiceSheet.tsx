import React, { useEffect, useState } from "react";
import { View } from "react-native";
import { t } from "@kaesava/i18n";
import { MobileButton, MobileFormLabel, MobileInput, MobileModalDialog, useMobileToast } from "@kaesava/ui/mobile";
import { trpc } from "../../lib/trpc";
import type { InvoiceDetailDto } from "../../lib/trpc-types";

interface DraftLine {
  description: string;
  quantity: string;
  unitSellPrice: string;
}

interface EditDraftInvoiceSheetProps {
  visible: boolean;
  detail: InvoiceDetailDto;
  onClose: () => void;
}

export function EditDraftInvoiceSheet({ visible, detail, onClose }: EditDraftInvoiceSheetProps) {
  const toast = useMobileToast();
  const utils = trpc.useUtils();
  const [lines, setLines] = useState<DraftLine[]>([]);
  // Mobile decimal keypads cannot type "-", so discounts are entered as a positive amount and saved as a negative line.
  const [discount, setDiscount] = useState("");

  useEffect(() => {
    if (!visible) return;
    setLines(detail.lines.map((l) => ({ description: l.description, quantity: l.quantity, unitSellPrice: l.unitSellPrice })));
    setDiscount("");
  }, [visible, detail.lines]);

  const updateMut = trpc.invoices.update.useMutation({
    onSuccess: () => {
      void utils.invoices.invalidate();
      toast.success(t("tradieInvoices.draftSavedSuccess"));
      onClose();
    },
    onError: (err) => toast.error(err.message),
  });

  const patch = (idx: number, next: Partial<DraftLine>) => setLines((p) => p.map((l, i) => (i === idx ? { ...l, ...next } : l)));

  const handleSave = () => {
    const inv = detail.invoice;
    const discountAmount = Number(discount) || 0;
    const payload = lines.map((l) => ({ description: l.description, quantity: Number(l.quantity) || 0, unitSellPrice: Number(l.unitSellPrice) || 0 }));
    if (discountAmount > 0) payload.push({ description: t("tradieInvoices.discountLabel"), quantity: 1, unitSellPrice: -discountAmount });
    updateMut.mutate({
      id: inv.id,
      invoiceType: inv.invoiceType as "DEPOSIT" | "PROGRESS" | "FINAL",
      customerId: inv.customerId,
      siteId: inv.siteId ?? null,
      jobId: inv.jobId,
      quoteId: inv.quoteId ?? null,
      issueDate: inv.issueDate,
      dueDate: inv.dueDate,
      allowCardPayment: inv.allowCardPayment ?? true,
      chasingEnabled: true,
      chasingScheduleDaysJson: [-3, 3, 14],
      lines: payload.map((l, i) => ({ ...l, sourceType: "MANUAL" as const, unitCostExTax: 0, taxCode: "GST" as const, sortOrder: i })),
    });
  };

  return (
    <MobileModalDialog
      visible={visible}
      onClose={onClose}
      title={t("tradieInvoices.editDraftLinesAction")}
      isDirty
      footer={<MobileButton title={t("tradieInvoices.saveDraftChangesAction")} loading={updateMut.isPending} disabled={updateMut.isPending || lines.length === 0} onPress={handleSave} />}
    >
      <View style={{ gap: 12 }}>
        {lines.map((l, idx) => (
          <View key={idx} style={{ gap: 8 }}>
            <MobileInput label={t("tradieMobile.lineDescriptionLabel")} value={l.description} onChangeText={(v) => patch(idx, { description: v })} />
            <MobileInput label={t("tradieMobile.quantityLabel")} value={l.quantity} onChangeText={(v) => patch(idx, { quantity: v })} keyboardType="decimal-pad" />
            <MobileInput label={t("tradieCrm.sellPriceLabel")} value={l.unitSellPrice} onChangeText={(v) => patch(idx, { unitSellPrice: v })} keyboardType="decimal-pad" />
            {lines.length > 1 ? <MobileButton title={t("common.delete")} variant="secondary" onPress={() => setLines((p) => p.filter((_, i) => i !== idx))} /> : null}
          </View>
        ))}
        <MobileButton title={t("tradieInvoices.addLineAction")} variant="secondary" onPress={() => setLines((p) => [...p, { description: "", quantity: "1", unitSellPrice: "0" }])} />
        <MobileFormLabel label={t("tradieInvoices.discountLabel")} />
        <MobileInput value={discount} onChangeText={setDiscount} keyboardType="decimal-pad" />
      </View>
    </MobileModalDialog>
  );
}
