"use client";

import React from "react";
import { t } from "@kaesava/i18n";
import { EntityPicker } from "@kaesava/ui/web";
import { trpc } from "../../lib/trpc";

export interface CustomerPickerProps {
  value: string;
  onChange: (customerId: string) => void;
  enabled?: boolean;
  placeholder?: string;
}

export function CustomerPicker({ value, onChange, enabled = true, placeholder }: CustomerPickerProps) {
  const customersQuery = trpc.customers.list.useQuery({ limit: 100 }, { enabled });
  const options = (customersQuery.data ?? []).map((c) => ({
    value: c.id,
    label: c.name,
    subtitle: [c.companyName, c.email, c.mobile ?? c.phone].filter(Boolean).join(" · ") || undefined,
    badge: c.contactType,
    keywords: [c.email ?? "", c.phone ?? "", c.mobile ?? "", c.companyName ?? ""],
  }));

  return (
    <EntityPicker
      value={value}
      onChange={onChange}
      options={options}
      isLoading={customersQuery.isLoading}
      placeholder={placeholder ?? t("tradieWeb.selectCustomerLabel")}
      searchPlaceholder={t("tradieWeb.searchCustomersPlaceholder")}
    />
  );
}
