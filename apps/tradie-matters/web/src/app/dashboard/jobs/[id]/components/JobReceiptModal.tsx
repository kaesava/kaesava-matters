"use client";

import React, { useId, useState } from "react";
import { t } from "@kaesava/i18n";
import { AmountField, Button, DatePickerField, FormLabel, Input, ModalDialog, useToast } from "@kaesava/ui/web";
import { trpc } from "../../../../../lib/trpc";

export function JobReceiptModal({ isOpen, onClose, jobId }: { isOpen: boolean; onClose: () => void; jobId: string }) {
  const { success, error: showError } = useToast();
  const utils = trpc.useUtils();
  const fileId = useId();
  const [supplierName, setSupplierName] = useState("");
  const [receiptDate, setReceiptDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [costExTax, setCostExTax] = useState("0.00");
  const [description, setDescription] = useState("");
  const [receiptFileNoteId, setReceiptFileNoteId] = useState<string | null>(null);
  const [extractedByOcr, setExtractedByOcr] = useState(false);

  const preSignMut = trpc.fileNotes.createPreSignedUrl.useMutation();
  const createNoteMut = trpc.fileNotes.create.useMutation();
  const extractMut = trpc.receipts.extract.useMutation({
    onSuccess: (res) => {
      setSupplierName(res.supplierName);
      setReceiptDate(res.issueDate);
      setCostExTax(res.subtotalExTax.toFixed(2));
      setDescription((prev) => prev || `${res.supplierName} receipt`);
      setExtractedByOcr(true);
    },
    onError: (err) => showError(err.message),
  });
  const logMut = trpc.field.logMaterialUsage.useMutation({
    onSuccess: async () => {
      await Promise.all([utils.jobs.getDetail.invalidate({ id: jobId }), utils.pulse.getJobMargin.invalidate({ jobId })]);
      success(t("tradieWeb.receiptSavedSuccess"));
      setSupplierName("");
      setCostExTax("0.00");
      setDescription("");
      setReceiptFileNoteId(null);
      setExtractedByOcr(false);
      onClose();
    },
    onError: (err) => showError(err.message),
  });

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const mimeType = file.type || "image/jpeg";
    const { uploadUrl, fileKey } = await preSignMut.mutateAsync({ entityType: "JOB", entityId: jobId, fileName: file.name, fileMimeType: mimeType, fileSize: file.size });
    await fetch(uploadUrl, { method: "PUT", body: file, headers: { "Content-Type": mimeType } });
    const note = await createNoteMut.mutateAsync({ entityType: "JOB", entityId: jobId, comment: supplierName.trim() || file.name, attachment: { fileKey, fileName: file.name, fileMimeType: mimeType, fileSize: file.size } });
    setReceiptFileNoteId(note.id);
    if (mimeType.startsWith("image/")) {
      const reader = new FileReader();
      reader.onload = () => {
        const result = typeof reader.result === "string" ? reader.result : "";
        const base64 = result.includes(",") ? result.split(",")[1] ?? "" : result;
        if (base64) extractMut.mutate({ imageBase64: base64, mimeType });
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const merchant = supplierName.trim();
    logMut.mutate({
      jobId,
      description: description.trim() || `${merchant} receipt`,
      quantity: "1.00",
      unitCostSnapshot: costExTax || "0.00",
      unitSellPriceExTax: "0.00",
      taxCode: "GST",
      isBillable: false,
      supplierName: merchant,
      receiptDate,
      receiptFileNoteId,
      source: extractedByOcr ? "RECEIPT_OCR" : "MANUAL",
    });
  };

  return (
    <ModalDialog isOpen={isOpen} onClose={onClose} isDirty={Boolean(supplierName.trim() || receiptFileNoteId)} title={t("tradieWeb.receiptUploadTitle")}>
      <form onSubmit={handleSubmit} className="space-y-3">
        <div>
          <FormLabel htmlFor={fileId}>{t("tradieWeb.receiptFileLabel")}</FormLabel>
          <input id={fileId} type="file" accept="image/*,application/pdf" onChange={(e) => void handleFileChange(e)} className="block w-full text-xs text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-slate-100 file:px-3 file:py-2 file:font-semibold" />
          {(preSignMut.isPending || createNoteMut.isPending || extractMut.isPending) && <p className="mt-1 text-xs text-[#2563eb]">{t("tradieWeb.extractingReceipt")}</p>}
        </div>
        <div><FormLabel required>{t("tradieWeb.supplierNameLabel")}</FormLabel><Input autoFocus required value={supplierName} onChange={(e) => setSupplierName(e.target.value)} /></div>
        <div className="grid grid-cols-2 gap-3">
          <DatePickerField label={t("tradieWeb.issueDateLabel")} value={receiptDate} onChange={setReceiptDate} />
          <AmountField label={t("tradieWeb.subtotalExTaxLabel")} value={costExTax} onChange={setCostExTax} />
        </div>
        <div><FormLabel>{t("tradieWeb.materialDescLabel")}</FormLabel><Input value={description} onChange={(e) => setDescription(e.target.value)} /></div>
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>{t("common.cancel")}</Button>
          <Button type="submit" loading={logMut.isPending} disabled={!supplierName.trim() || logMut.isPending}>{t("common.save")}</Button>
        </div>
      </form>
    </ModalDialog>
  );
}
