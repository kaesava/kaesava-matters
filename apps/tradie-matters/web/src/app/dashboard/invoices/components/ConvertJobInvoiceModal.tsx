"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle } from "lucide-react";
import { t } from "@kaesava/i18n";
import { Button, formatCurrency, FormLabel, GenericSelectField, ModalDialog, Spinner, useCurrencyLocale, useToast } from "@kaesava/ui/web";
import { JobPicker } from "../../../../components/pickers/JobPicker";
import { trpc } from "../../../../lib/trpc";

export function ConvertJobInvoiceModal({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const router = useRouter();
  const { success } = useToast();
  const { currency, locale } = useCurrencyLocale();
  const utils = trpc.useUtils();

  const [jobId, setJobId] = useState("");
  const [invoiceType, setInvoiceType] = useState<"DEPOSIT" | "PROGRESS" | "FINAL">("FINAL");
  const [sendImmediately, setSendImmediately] = useState(false);
  const [varOverride, setVarOverride] = useState<string[] | null>(null);
  const [tmOverride, setTmOverride] = useState<boolean | null>(null);

  const previewQuery = trpc.invoices.previewFromJob.useQuery({ jobId }, { enabled: isOpen && Boolean(jobId) });
  const preview = previewQuery.data;

  // Defaults derive from the preview; user toggles are stored as overrides (reset per job) so no effect-driven setState is needed.
  const selectedVarIds = varOverride ?? preview?.unapprovedVariations.map((v) => v.id) ?? [];
  const includeTM = tmOverride ?? (preview ? !preview.acceptedQuote : false);
  const setSelectedVarIds = (next: (prev: string[]) => string[]) => setVarOverride(next(selectedVarIds));
  const setIncludeTM = (next: boolean) => setTmOverride(next);
  const handleJobChange = (next: string) => {
    setJobId(next);
    setVarOverride(null);
    setTmOverride(null);
  };

  const convertMut = trpc.invoices.convertJob.useMutation({
    onSuccess: async (res) => {
      await utils.invoices.list.invalidate();
      success(t("tradieWeb.invoiceCreatedSuccess"));
      onClose();
      router.push(`/dashboard/invoices/${res.id}`);
    },
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!jobId) return;
    await convertMut.mutateAsync({
      jobId,
      invoiceType,
      sendImmediately,
      allowCardPayment: true,
      approveVariationIds: selectedVarIds.length > 0 ? selectedVarIds : undefined,
      includeTimeAndMaterials: includeTM,
    });
  };

  return (
    <ModalDialog isOpen={isOpen} onClose={onClose} title={t("tradieInvoices.convertJobToInvoice")}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <FormLabel htmlFor="cji-job" required>{t("tradieWeb.selectJobLabel")}</FormLabel>
          <JobPicker value={jobId} onChange={handleJobChange} enabled={isOpen} />
        </div>
        <div>
          <FormLabel htmlFor="cji-type">{t("tradieWeb.invoiceTypeLabel")}</FormLabel>
          <GenericSelectField
            id="cji-type"
            value={invoiceType}
            onChange={(v) => setInvoiceType(v as "DEPOSIT" | "PROGRESS" | "FINAL")}
            options={[
              { value: "DEPOSIT", label: t("tradieWeb.invoiceTypeDeposit") },
              { value: "PROGRESS", label: t("tradieWeb.invoiceTypeProgress") },
              { value: "FINAL", label: t("tradieWeb.invoiceTypeFinal") },
            ]}
          />
        </div>
        {jobId && previewQuery.isLoading && <div className="py-3 flex justify-center"><Spinner size="sm" /></div>}
        {preview && (
          <div className="space-y-3">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-1.5 text-xs">
              <p className="font-bold text-[#1B2B4B]">{t("tradieInvoices.preInvoiceSummaryTitle")}</p>
              {preview.acceptedQuote && <p className="flex justify-between"><span>{t("tradieInvoices.acceptedQuoteLabel")} ({preview.acceptedQuote.quoteNumber})</span><span className="font-mono font-semibold">{formatCurrency(Number(preview.acceptedQuote.totalIncTax), locale, currency)}</span></p>}
              {preview.approvedVariationsCount > 0 && <p className="flex justify-between"><span>{t("tradieInvoices.approvedVariationsLabel")} ({preview.approvedVariationsCount})</span><span className="font-mono font-semibold">{formatCurrency(preview.approvedVariationsTotal, locale, currency)}</span></p>}
              {preview.priorDepositsTotal > 0 && <p className="flex justify-between text-emerald-700"><span>{t("tradieInvoices.priorDepositsLabel")}</span><span className="font-mono font-semibold">-{formatCurrency(preview.priorDepositsTotal, locale, currency)}</span></p>}
              {(preview.unbilledTimeCount > 0 || preview.unbilledMaterialsCount > 0) && (
                <label className="flex items-start gap-2 pt-1 border-t border-slate-200 cursor-pointer">
                  <input type="checkbox" checked={includeTM} onChange={(e) => setIncludeTM(e.target.checked)} className="mt-0.5" />
                  <span>
                    <span className="font-semibold text-[#1B2B4B]">{t("tradieInvoices.includeTimeAndMaterialsLabel")}</span>
                    <span className="block text-slate-500">{t("tradieInvoices.unbilledTimeLabel")}: {preview.unbilledTimeCount} ({preview.unbilledTimeMinutes}m) · {t("tradieInvoices.unbilledMaterialsLabel")}: {preview.unbilledMaterialsCount} ({formatCurrency(preview.unbilledMaterialsTotal, locale, currency)})</span>
                    {preview.acceptedQuote && <span className="block text-[11px] text-amber-700">{t("tradieInvoices.fixedQuoteTimeHint")}</span>}
                  </span>
                </label>
              )}
            </div>
            {(preview.unapprovedVariations.length > 0 || preview.pendingQuotes.length > 0) && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 space-y-2 text-xs">
                <p className="font-bold text-amber-900 flex items-center gap-1.5"><AlertTriangle className="w-4 h-4 shrink-0" /><span>{t("tradieInvoices.outstandingItemsWarning")}</span></p>
                {preview.pendingQuotes.length > 0 && <p className="text-amber-800">{t("tradieInvoices.activeUnacceptedQuoteWarning")}</p>}
                {preview.unapprovedVariations.map((v) => (
                  <label key={v.id} className="flex items-center justify-between gap-2 cursor-pointer text-amber-900">
                    <span className="flex items-center gap-2">
                      <input type="checkbox" checked={selectedVarIds.includes(v.id)} onChange={(e) => setSelectedVarIds((prev) => e.target.checked ? [...prev, v.id] : prev.filter((id) => id !== v.id))} />
                      <span>{v.variationNumber}: {v.title} ({v.status})</span>
                    </span>
                    <span className="font-mono font-semibold">{formatCurrency(Number(v.totalIncTax), locale, currency)}</span>
                  </label>
                ))}
              </div>
            )}
          </div>
        )}
        <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
          <input type="checkbox" checked={sendImmediately} onChange={(e) => setSendImmediately(e.target.checked)} />
          <span>{t("tradieWeb.sendImmediatelyLabel")}</span>
        </label>
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>{t("common.cancel")}</Button>
          <Button type="submit" disabled={!jobId || convertMut.isPending}>
            {selectedVarIds.length > 0 ? t("tradieInvoices.approveAllAndCreateAction") : t("tradieInvoices.convertJobToInvoice")}
          </Button>
        </div>
      </form>
    </ModalDialog>
  );
}
