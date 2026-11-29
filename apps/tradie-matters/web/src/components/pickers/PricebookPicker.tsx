"use client";

import React, { useState } from "react";
import { t } from "@kaesava/i18n";
import { EntityPicker, formatCurrency, useCurrencyLocale } from "@kaesava/ui/web";
import { trpc } from "../../lib/trpc";

export interface PricebookPickerItem {
  id: string;
  name: string;
  unitCostExTax: string;
  sellPriceExTax: string;
  taxCode: string;
}

export interface PricebookPickerProps {
  value: string;
  onChange: (itemId: string) => void;
  onSelectItem?: (item: PricebookPickerItem) => void;
  placeholder?: string;
  enabled?: boolean;
}

export function PricebookPicker({ value, onChange, onSelectItem, placeholder, enabled = true }: PricebookPickerProps) {
  const { locale, currency } = useCurrencyLocale();
  const [query, setQuery] = useState("");
  const searchQuery = trpc.pricebook.fuzzySearch.useQuery({ query, limit: 50 }, { enabled });
  const items = searchQuery.data ?? [];

  const options = items.map((item) => ({
    value: item.id,
    label: item.name,
    subtitle: [item.sku, item.category].filter(Boolean).join(" · ") || undefined,
    badge: item.itemType,
    meta: formatCurrency(Number(item.sellPriceExTax), locale, currency),
    keywords: [item.sku ?? "", item.category ?? "", item.itemType],
  }));

  const handleChange = (itemId: string) => {
    onChange(itemId);
    if (onSelectItem) {
      const found = items.find((i) => i.id === itemId);
      if (found) onSelectItem(found);
    }
  };

  return (
    <EntityPicker
      value={value}
      onChange={handleChange}
      options={options}
      onSearchChange={setQuery}
      isLoading={searchQuery.isLoading}
      placeholder={placeholder ?? t("tradieCrm.pricebookTitle")}
      searchPlaceholder={t("tradieWeb.searchPricebookPlaceholder")}
    />
  );
}
