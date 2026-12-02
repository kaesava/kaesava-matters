"use client";

import React, { useState } from "react";
import { Camera, ExternalLink, Pencil, Plus } from "lucide-react";
import { t } from "@kaesava/i18n";
import { Badge, Button, formatCurrency, useCurrencyLocale } from "@kaesava/ui/web";
import { trpc } from "../../../../../lib/trpc";
import { JobMaterialFormModal, type JobMaterialItem } from "./JobMaterialFormModal";
import { JobReceiptModal } from "./JobReceiptModal";

export function JobMaterialsTab({
  jobId,
  materials,
  canReadCostRates,
  canWriteMaterials,
  currentUserId,
}: {
  jobId: string;
  materials: readonly JobMaterialItem[];
  canReadCostRates: boolean;
  canWriteMaterials: boolean;
  currentUserId: string;
}) {
  const { currency, locale } = useCurrencyLocale();
  const utils = trpc.useUtils();
  const [formOpen, setFormOpen] = useState(false);
  const [receiptOpen, setReceiptOpen] = useState(false);
  const [editing, setEditing] = useState<JobMaterialItem | null>(null);

  const openReceipt = async (fileNoteId: string) => {
    const { downloadUrl } = await utils.fileNotes.getDownloadUrl.fetch({ id: fileNoteId });
    window.open(downloadUrl, "_blank", "noopener,noreferrer");
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-bold text-[#1B2B4B]">{t("tradieJobs.materialsTitle")}</h2>
        {canWriteMaterials && (
          <div className="flex items-center gap-2">
            <Button type="button" size="sm" variant="secondary" onClick={() => setReceiptOpen(true)}>
              <Camera className="w-4 h-4" /><span>{t("tradieWeb.snapReceiptAction")}</span>
            </Button>
            <Button type="button" size="sm" onClick={() => { setEditing(null); setFormOpen(true); }}>
              <Plus className="w-4 h-4" /><span>{t("tradieJobs.logMaterialAction")}</span>
            </Button>
          </div>
        )}
      </div>
      {materials.length === 0 ? (
        <div className="ui-card text-center py-8 text-xs text-slate-500">{t("tradieWeb.noMaterialsEmpty")}</div>
      ) : (
        <div className="space-y-2">
          {materials.map((m) => {
            const isReceipt = m.source === "RECEIPT_OCR" || Boolean(m.receiptFileNoteId);
            const canEdit = canWriteMaterials && !m.invoicedInInvoiceId && (canReadCostRates || m.createdBy === currentUserId);
            return (
              <div key={m.id} className="ui-card flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="font-semibold text-sm text-[#1B2B4B] truncate">{m.description}</div>
                  <div className="text-xs font-mono text-slate-500">
                    {isReceipt
                      ? `${m.supplierName ?? "-"} · ${m.receiptDate ?? ""} · ${formatCurrency(Number(m.unitCostSnapshot ?? 0), locale, currency)}`
                      : `${m.quantity} × ${formatCurrency(Number(m.unitSellPriceExTax), locale, currency)}`}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {m.receiptFileNoteId && (
                    <Button type="button" size="sm" variant="ghost" onClick={() => void openReceipt(m.receiptFileNoteId!)}>
                      <ExternalLink className="w-3.5 h-3.5" /><span>{t("tradieWeb.viewReceiptAction")}</span>
                    </Button>
                  )}
                  <Badge variant={m.invoicedInInvoiceId ? "primary" : m.isBillable ? "success" : "warning"}>
                    {m.invoicedInInvoiceId ? t("tradieWeb.invoicedBadge") : m.isBillable ? t("tradieWeb.billableBadge") : t("tradieWeb.costOnlyBadge")}
                  </Badge>
                  {canEdit && (
                    <Button type="button" size="sm" variant="ghost" onClick={() => { setEditing(m); setFormOpen(true); }}>
                      <Pencil className="w-3.5 h-3.5" />
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
      <JobMaterialFormModal isOpen={formOpen} onClose={() => { setFormOpen(false); setEditing(null); }} jobId={jobId} item={editing} canReadCostRates={canReadCostRates} />
      <JobReceiptModal isOpen={receiptOpen} onClose={() => setReceiptOpen(false)} jobId={jobId} />
    </div>
  );
}
