"use client";

import React, { useState } from "react";
import { t } from "@kaesava/i18n";
import { EntityPicker, formatCurrency, useCurrencyLocale } from "@kaesava/ui/web";
import { trpc } from "../../lib/trpc";

export interface PricebookPickerProps {
  value: string;
  onChange: (itemId: string) => void;
  enabled?: boolean;
}

export function PricebookPicker({ value, onChange, enabled = true }: PricebookPickerProps) {
  const { locale, currency } = useCurrencyLocale();
  const [query, setQuery] = useState("");
  const searchQuery = trpc.pricebook.fuzzySearch.useQuery({ query, limit: 50 }, { enabled });

  const options = (searchQuery.data ?? []).map((item) => ({
    value: item.id,
    label: item.name,
    subtitle: [item.sku, item.category].filter(Boolean).join(" · ") || undefined,
    badge: item.itemType,
    meta: formatCurrency(Number(item.sellPriceExTax), locale, currency),
    keywords: [item.sku ?? "", item.category ?? "", item.itemType],
  }));

  return (
    <EntityPicker
      value={value}
      onChange={onChange}
      options={options}
      onSearchChange={setQuery}
      isLoading={searchQuery.isLoading}
      placeholder={t("tradieCrm.pricebookTitle")}
      searchPlaceholder={t("tradieWeb.searchPricebookPlaceholder")}
    />
  );
}
