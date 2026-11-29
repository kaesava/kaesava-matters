"use client";

import React, { useMemo } from "react";
import { Link2, Plus, Trash2 } from "lucide-react";
import { t } from "@kaesava/i18n";
import { Button, GenericSelectField, Input } from "@kaesava/ui/web";
import { trpc } from "../../../../../lib/trpc";
import { PricebookPicker, type PricebookPickerItem } from "../../../../../components/pickers/PricebookPicker";
import type { DraftOptionGroup } from "./QuoteOptionGroupsPanel";

export interface DraftQuoteLine {
  optionGroupKey?: string;
  pricebookItemId?: string | null;
  description: string;
  quantity: number;
  unitCostExTax: number;
  unitSellPrice: number;
  taxCode: "GST" | "GST_FREE";
}

export function QuoteLinesEditor({
  lines,
  groups,
  onChange,
  disabled,
}: {
  lines: DraftQuoteLine[];
  groups: DraftOptionGroup[];
  onChange: (next: DraftQuoteLine[]) => void;
  disabled?: boolean;
}) {
  const hasLinkedLines = lines.some((l) => Boolean(l.pricebookItemId));
  const pbCatalog = trpc.pricebook.fuzzySearch.useQuery({ query: "", limit: 100 }, { enabled: hasLinkedLines });
  const pbNameById = useMemo(
    () => new Map((pbCatalog.data ?? []).map((item) => [item.id, item.name])),
    [pbCatalog.data]
  );

  const addFromPricebook = (item: PricebookPickerItem) => {
    onChange([
      ...lines,
      {
        optionGroupKey: groups[0]?.key,
        pricebookItemId: item.id,
        description: item.name,
        quantity: 1,
        unitCostExTax: Number(item.unitCostExTax) || 0,
        unitSellPrice: Number(item.sellPriceExTax) || 0,
        taxCode: item.taxCode === "GST_FREE" ? "GST_FREE" : "GST",
      },
    ]);
  };

  const addBlankLine = () => {
    onChange([...lines, { optionGroupKey: groups[0]?.key, description: "", quantity: 1, unitCostExTax: 0, unitSellPrice: 0, taxCode: "GST" }]);
  };

  return (
    <section className="ui-card space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-sm font-bold text-[#1B2B4B]">{t("tradieWeb.quoteLinesTitle")}</h2>
        {!disabled && (
          <Button type="button" size="sm" variant="secondary" onClick={addBlankLine}>
            <Plus className="w-3.5 h-3.5" /><span>{t("tradieWeb.addLineItem")}</span>
          </Button>
        )}
      </div>

      {!disabled && (
        <PricebookPicker
          value=""
          onChange={() => {}}
          onSelectItem={addFromPricebook}
          placeholder={t("tradieWeb.searchPricebookPlaceholder")}
        />
      )}

      <div className="space-y-2">
        {lines.map((line, idx) => (
          <div key={idx} className="grid grid-cols-12 gap-2 items-center p-2 rounded-lg border border-slate-100 bg-slate-50/50">
            <div className="col-span-12 sm:col-span-5">
              <Input
                value={line.description}
                disabled={disabled}
                placeholder={t("tradieWeb.lineDescriptionLabel")}
                onChange={(e) => onChange(lines.map((l, i) => (i === idx ? { ...l, description: e.target.value } : l)))}
              />
              {line.pricebookItemId && (
                <p className="mt-1 inline-flex items-center gap-1 text-[11px] text-slate-500">
                  <Link2 className="w-3 h-3 shrink-0" />
                  <span>{pbNameById.get(line.pricebookItemId) ?? t("tradieCrm.pricebookTitle")}</span>
                </p>
              )}
            </div>
            {groups.length > 0 && (
              <div className="col-span-6 sm:col-span-2">
                <GenericSelectField
                  value={line.optionGroupKey ?? ""}
                  disabled={disabled}
                  onChange={(val) => onChange(lines.map((l, i) => (i === idx ? { ...l, optionGroupKey: val || undefined } : l)))}
                  options={[{ value: "", label: t("tradieWeb.baseOption") }, ...groups.map((g) => ({ value: g.key, label: g.name }))]}
                />
              </div>
            )}
            <div className="col-span-3 sm:col-span-2">
              <Input
                type="number"
                step="0.01"
                min="0.01"
                disabled={disabled}
                value={String(line.quantity)}
                onChange={(e) => onChange(lines.map((l, i) => (i === idx ? { ...l, quantity: Number(e.target.value) || 0 } : l)))}
              />
            </div>
            <div className="col-span-6 sm:col-span-2">
              <Input
                type="number"
                step="0.01"
                min="0"
                disabled={disabled}
                value={String(line.unitSellPrice)}
                onChange={(e) => onChange(lines.map((l, i) => (i === idx ? { ...l, unitSellPrice: Number(e.target.value) || 0 } : l)))}
              />
            </div>
            <div className="col-span-3 sm:col-span-1 flex justify-end">
              {!disabled && lines.length > 1 && (
                <button type="button" onClick={() => onChange(lines.filter((_, i) => i !== idx))} className="text-slate-400 hover:text-red-600 cursor-pointer" aria-label={t("common.delete")}>
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
