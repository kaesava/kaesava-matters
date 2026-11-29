"use client";

import React from "react";
import { t } from "@kaesava/i18n";
import { Badge, Button, SearchInput, SkeletonTable } from "@kaesava/ui/web";
import type { CatalogUiConfig, CatalogWorkspaceData } from "../ui-contracts.js";

export interface CatalogWorkspaceViewProps {
  config: CatalogUiConfig;
  data: CatalogWorkspaceData;
  onAddClick?: () => void;
  onEditClick?: (id: string) => void;
}

export function CatalogWorkspaceView({ config, data, onAddClick, onEditClick }: CatalogWorkspaceViewProps) {
  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#1B2B4B] dark:text-slate-100">{config.pageTitle}</h1>
          <p className="text-sm text-slate-500 mt-1">{config.pageSubtitle}</p>
        </div>
        {onAddClick ? <Button type="button" onClick={onAddClick}>{config.addItemCta}</Button> : null}
      </div>
      <div className="w-full sm:w-80">
        <SearchInput value={data.search} onChange={data.onSearchChange} placeholder={config.searchPlaceholder} />
      </div>
      {data.isLoading ? <SkeletonTable rows={5} cols={4} /> : data.items.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">{config.emptyMessage}</div>
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden divide-y divide-slate-100">
          {data.items.map((item) => (
            <div key={item.id} className="p-4 flex items-center justify-between gap-4 hover:bg-slate-50">
              <div className="min-w-0">
                <p className="font-semibold text-sm text-[#1B2B4B] truncate">{item.name}</p>
                <p className="text-xs text-slate-500 truncate">{[item.sku, item.category, item.unitOfMeasure].filter(Boolean).join(" · ")}</p>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <Badge variant="primary">{item.itemType}</Badge>
                <span className="font-mono tabular-nums text-sm font-semibold text-[#1B2B4B]">{item.sellPriceExTax}</span>
                {onEditClick ? (
                  <Button type="button" size="sm" variant="secondary" onClick={() => onEditClick(item.id)}>
                    {t("catalog.editAction")}
                  </Button>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export type * from "../ui-contracts.js";
