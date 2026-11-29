"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { t } from "@kaesava/i18n";
import { Button, FormLabel, Input, ModalDialog, useToast } from "@kaesava/ui/web";
import { CustomerPicker } from "../../../../components/pickers/CustomerPicker";
import { trpc } from "../../../../lib/trpc";

export function NewInvoiceModal({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const router = useRouter();
  const { success } = useToast();
  const utils = trpc.useUtils();
  const [customerId, setCustomerId] = useState("");
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("100");

  const createMut = trpc.invoices.create.useMutation({
    onSuccess: async (inv) => {
      await utils.invoices.list.invalidate();
      success(t("tradieWeb.invoiceCreatedSuccess"));
      onClose();
      router.push(`/dashboard/invoices/${inv.id}`);
    },
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerId || !description.trim()) return;
    const today = new Date().toISOString().slice(0, 10);
    const due = new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10);
    await createMut.mutateAsync({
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
    <ModalDialog isOpen={isOpen} onClose={onClose} title={t("tradieInvoices.newInvoice")}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <FormLabel htmlFor="ni-cust" required>{t("tradieCrm.customers")}</FormLabel>
          <CustomerPicker value={customerId} onChange={setCustomerId} enabled={isOpen} />
        </div>
        <div>
          <FormLabel htmlFor="ni-desc" required>{t("tradieWeb.lineDescriptionLabel")}</FormLabel>
          <Input id="ni-desc" value={description} onChange={(e) => setDescription(e.target.value)} />
        </div>
        <div>
          <FormLabel htmlFor="ni-amt" required>{t("tradieCrm.sellPriceLabel")}</FormLabel>
          <Input id="ni-amt" type="number" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} />
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>{t("common.cancel")}</Button>
          <Button type="submit" disabled={!customerId || !description.trim() || createMut.isPending}>{t("tradieInvoices.newInvoice")}</Button>
        </div>
      </form>
    </ModalDialog>
  );
}
