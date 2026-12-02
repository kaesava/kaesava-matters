import { useState } from "react";
import * as ImagePicker from "expo-image-picker";
import { t } from "@kaesava/i18n";
import { useMobileToast } from "@kaesava/ui/mobile";
import { trpc } from "../../lib/trpc";
import { uploadReceiptToR2 } from "./receiptUpload";

export interface ReceiptFormState {
  supplierName: string;
  issueDate: string;
  subtotalExTax: string;
  description: string;
}

const INITIAL_FORM: ReceiptFormState = {
  supplierName: "",
  issueDate: new Date().toISOString().slice(0, 10),
  subtotalExTax: "0.00",
  description: "",
};

export function useReceiptOcrCapture(jobId: string, onSuccess: () => void) {
  const toast = useMobileToast();
  const utils = trpc.useUtils();
  const [form, setForm] = useState<ReceiptFormState>(INITIAL_FORM);
  const [receiptFileNoteId, setReceiptFileNoteId] = useState<string | null>(null);
  const [extractedByOcr, setExtractedByOcr] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [saving, setSaving] = useState(false);
  const presignMut = trpc.fileNotes.createPreSignedUrl.useMutation();
  const createFileMut = trpc.fileNotes.create.useMutation();
  const extractMut = trpc.receipts.extract.useMutation();
  const logMatMut = trpc.field.logMaterialUsage.useMutation();
  const setField = (key: keyof ReceiptFormState, value: string) => setForm((p) => ({ ...p, [key]: value }));
  const reset = () => {
    setForm(INITIAL_FORM);
    setReceiptFileNoteId(null);
    setExtractedByOcr(false);
  };

  const pickReceipt = async (fromCamera: boolean) => {
    const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ["images"], quality: 0.7, base64: true };
    const res = fromCamera ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
    const asset = res.assets?.[0];
    if (!asset?.uri) return;
    setScanning(true);
    try {
      const mimeType = asset.mimeType ?? "image/jpeg";
      const fileId = await uploadReceiptToR2(jobId, asset.uri, mimeType, presignMut.mutateAsync, createFileMut.mutateAsync);
      setReceiptFileNoteId(fileId);
      if (asset.base64) {
        const ext = await extractMut.mutateAsync({ imageBase64: asset.base64, mimeType });
        setForm((p) => ({
          ...p,
          supplierName: ext.supplierName,
          issueDate: ext.issueDate,
          subtotalExTax: ext.subtotalExTax.toFixed(2),
          description: p.description || `${ext.supplierName} receipt`,
        }));
        setExtractedByOcr(true);
        toast.success(t("tradieMobile.receiptExtractedToast"));
      }
    } catch {
      toast.info(t("tradieMobile.receiptExtractErrorToast"));
    } finally {
      setScanning(false);
    }
  };

  const saveReceipt = async () => {
    const merchant = form.supplierName.trim();
    if (!merchant) return;
    setSaving(true);
    try {
      await logMatMut.mutateAsync({
        jobId,
        description: form.description.trim() || `${merchant} receipt`,
        quantity: "1.00",
        unitCostSnapshot: form.subtotalExTax || "0.00",
        unitSellPriceExTax: "0.00",
        taxCode: "GST",
        isBillable: false,
        supplierName: merchant,
        receiptDate: form.issueDate.trim() || new Date().toISOString().slice(0, 10),
        receiptFileNoteId,
        source: extractedByOcr ? "RECEIPT_OCR" : "MANUAL",
      });
      void utils.jobs.invalidate();
      void utils.pulse.invalidate();
      toast.success(t("tradieMobile.receiptSavedToast"));
      reset();
      onSuccess();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("common.error"));
    } finally {
      setSaving(false);
    }
  };

  return { form, setField, scanning, saving, receiptFileNoteId, pickReceipt, saveReceipt, reset };
}
