import React, { useState } from "react";
import { View } from "react-native";
import { useRouter, type Href } from "expo-router";
import { t } from "@kaesava/i18n";
import { ChipSelect, MobileButton, MobileFormLabel, MobileInput, MobileModalDialog, useMobileToast } from "@kaesava/ui/mobile";
import { trpc } from "../../lib/trpc";

export function NewInvoiceSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const router = useRouter();
  const toast = useMobileToast();
  const utils = trpc.useUtils();
  const [customerId, setCustomerId] = useState("");
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("100");

  const customersQuery = trpc.customers.list.useQuery({ limit: 30 }, { enabled: visible });
  const createMut = trpc.invoices.create.useMutation({
    onSuccess: (inv) => {
      void utils.invoices.invalidate();
      toast.success(t("tradieMobile.invoiceCreatedToast"));
      onClose();
      router.push(`/(app)/invoices/${inv.id}` as Href);
    },
    onError: (err) => toast.error(err.message),
  });

  const handleSubmit = () => {
    if (!customerId || !description.trim()) return;
    const today = new Date().toISOString().slice(0, 10);
    const due = new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10);
    createMut.mutate({
      invoiceType: "FINAL",
      customerId,
      issueDate: today,
      dueDate: due,
      allowCardPayment: true,
      chasingEnabled: true,
      chasingScheduleDaysJson: [-3, 3, 14],
      lines: [{ sourceType: "MANUAL", description: description.trim(), quantity: 1, unitCostExTax: 0, unitSellPrice: Number(amount) || 0, taxCode: "GST", sortOrder: 0 }],
    });
  };

  return (
    <MobileModalDialog
      visible={visible}
      onClose={onClose}
      title={t("tradieInvoices.newInvoice")}
      footer={<MobileButton title={t("tradieInvoices.newInvoice")} loading={createMut.isPending} disabled={!customerId || !description.trim() || createMut.isPending} onPress={handleSubmit} />}
    >
      <View style={{ gap: 12 }}>
        <MobileFormLabel label={t("tradieMobile.selectCustomerLabel")} required />
        <ChipSelect value={customerId} onChange={setCustomerId} options={(customersQuery.data ?? []).map((c) => ({ value: c.id, label: c.name }))} />
        <MobileFormLabel label={t("tradieMobile.lineDescriptionLabel")} required />
        <MobileInput value={description} onChangeText={setDescription} />
        <MobileFormLabel label={t("tradieCrm.sellPriceLabel")} required />
        <MobileInput value={amount} onChangeText={setAmount} keyboardType="decimal-pad" />
      </View>
    </MobileModalDialog>
  );
}
