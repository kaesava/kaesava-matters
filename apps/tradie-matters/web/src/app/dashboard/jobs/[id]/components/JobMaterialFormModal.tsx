"use client";

import React, { useEffect, useState } from "react";
import { t } from "@kaesava/i18n";
import { AmountField, Button, ConfirmDialog, FormLabel, GenericSelectField, Input, ModalDialog, useCurrencyLocale, useToast, formatCurrency } from "@kaesava/ui/web";
import { trpc } from "../../../../../lib/trpc";

export interface JobMaterialItem {
  id: string;
  description: string;
  quantity: string;
  unitCostSnapshot?: string | null;
  unitSellPriceExTax: string;
  isBillable: boolean;
  supplierName?: string | null;
  receiptDate?: string | null;
  receiptFileNoteId?: string | null;
  source?: string;
  invoicedInInvoiceId?: string | null;
  createdBy?: string | null;
}

export function JobMaterialFormModal({
  isOpen,
  onClose,
  jobId,
  item,
  canReadCostRates,
}: {
  isOpen: boolean;
  onClose: () => void;
  jobId: string;
  item?: JobMaterialItem | null;
  canReadCostRates: boolean;
}) {
  const isEdit = Boolean(item);
  const isReceipt = Boolean(item && (item.source === "RECEIPT_OCR" || item.receiptFileNoteId));
  const { success, error: showError } = useToast();
  const { currency, locale } = useCurrencyLocale();
  const utils = trpc.useUtils();
  const [pricebookItemId, setPricebookItemId] = useState("");
  const [description, setDescription] = useState("");
  const [quantity, setQuantity] = useState("1.00");
  const [unitCost, setUnitCost] = useState("0.00");
  const [unitPrice, setUnitPrice] = useState("0.00");
  const [confirmArchive, setConfirmArchive] = useState(false);

  useEffect(() => {
    setDescription(item?.description ?? "");
    setQuantity(item?.quantity ?? "1.00");
    setUnitCost(item?.unitCostSnapshot ?? "0.00");
    setUnitPrice(item?.unitSellPriceExTax ?? "0.00");
    setPricebookItemId("");
  }, [item, isOpen]);

  const pricebookQuery = trpc.pricebook.list.useQuery(undefined, { enabled: isOpen && !isEdit });
  const invalidate = () => Promise.all([utils.jobs.getDetail.invalidate({ id: jobId }), utils.pulse.getJobMargin.invalidate({ jobId })]);
  const logMut = trpc.field.logMaterialUsage.useMutation({ onSuccess: async () => { await invalidate(); success(t("tradieWeb.materialLogged")); onClose(); }, onError: (e) => showError(e.message) });
  const updateMut = trpc.field.updateMaterialUsage.useMutation({ onSuccess: async () => { await invalidate(); success(t("tradieWeb.materialUpdated")); onClose(); }, onError: (e) => showError(e.message) });
  const archiveMut = trpc.field.archiveMaterialUsage.useMutation({ onSuccess: async () => { await invalidate(); success(t("tradieWeb.materialArchived")); setConfirmArchive(false); onClose(); }, onError: (e) => showError(e.message) });

  const handlePickPricebook = (id: string) => {
    setPricebookItemId(id);
    const found = pricebookQuery.data?.find((i) => i.id === id);
    if (found) {
      setDescription(found.name);
      setUnitCost(found.unitCostExTax);
      setUnitPrice(found.sellPriceExTax);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isEdit && item) {
      updateMut.mutate({ id: item.id, description: description.trim(), quantity: quantity || "1.00", ...(canReadCostRates || isReceipt ? { unitCostSnapshot: unitCost || "0.00" } : {}), ...(!isReceipt ? { unitSellPriceExTax: unitPrice || "0.00" } : {}) });
    } else {
      logMut.mutate({ jobId, pricebookItemId: pricebookItemId || null, description: description.trim(), quantity: quantity || "1.00", ...(canReadCostRates ? { unitCostSnapshot: unitCost || "0.00" } : {}), unitSellPriceExTax: unitPrice || "0.00", taxCode: "GST", isBillable: true, source: pricebookItemId ? "PRICEBOOK" : "MANUAL" });
    }
  };

  const pbOpts = [{ value: "", label: t("tradieWeb.noLinkedCustomer") }, ...(pricebookQuery.data ?? []).map((i) => ({ value: i.id, label: `${i.name} (${formatCurrency(Number(i.sellPriceExTax), locale, currency)})` }))];
  const pending = logMut.isPending || updateMut.isPending || archiveMut.isPending;

  return (
    <>
      <ModalDialog isOpen={isOpen} onClose={onClose} isDirty={description.trim().length > 0} title={isEdit ? t("common.edit") : t("tradieJobs.logMaterialAction")}>
        <form onSubmit={handleSubmit} className="space-y-3">
          {!isEdit && <div><FormLabel>{t("tradieWeb.materialPricebookPickLabel")}</FormLabel><GenericSelectField value={pricebookItemId} onChange={handlePickPricebook} options={pbOpts} /></div>}
          <div><FormLabel required>{t("tradieWeb.materialDescLabel")}</FormLabel><Input autoFocus required value={description} onChange={(e) => setDescription(e.target.value)} /></div>
          <div className="grid grid-cols-2 gap-3">
            <div><FormLabel>{t("tradieWeb.materialQtyLabel")}</FormLabel><Input value={quantity} onChange={(e) => setQuantity(e.target.value)} /></div>
            {!isReceipt && <AmountField label={t("tradieWeb.materialUnitPriceLabel")} value={unitPrice} onChange={setUnitPrice} />}
            {(canReadCostRates || isReceipt) && <AmountField label={t("tradieWeb.unitCostExGstLabel")} value={unitCost} onChange={setUnitCost} />}
          </div>
          <div className="flex items-center justify-between pt-2">
            <div>{isEdit && !item?.invoicedInInvoiceId && <button type="button" onClick={() => setConfirmArchive(true)} className="text-xs font-semibold text-slate-400 hover:text-slate-600 cursor-pointer">{t("common.archive")}</button>}</div>
            <div className="flex gap-2">
              <Button type="button" variant="secondary" onClick={onClose}>{t("common.cancel")}</Button>
              <Button type="submit" disabled={!description.trim() || pending} loading={pending}>{t("common.save")}</Button>
            </div>
          </div>
        </form>
      </ModalDialog>
      <ConfirmDialog isOpen={confirmArchive} onClose={() => setConfirmArchive(false)} onConfirm={() => item && archiveMut.mutate({ id: item.id })} title={t("tradieWeb.archiveMaterialConfirmTitle")} description={t("tradieWeb.archiveMaterialConfirmBody")} confirmLabel={t("common.archive")} isLoading={archiveMut.isPending} />
    </>
  );
}
