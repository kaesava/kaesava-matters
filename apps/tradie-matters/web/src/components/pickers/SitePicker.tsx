"use client";

import React from "react";
import { t } from "@kaesava/i18n";
import { EntityPicker } from "@kaesava/ui/web";
import { trpc } from "../../lib/trpc";

export interface SitePickerProps {
  value: string;
  onChange: (siteId: string) => void;
  customerId?: string;
  enabled?: boolean;
}

export function SitePicker({ value, onChange, customerId, enabled = true }: SitePickerProps) {
  const sitesQuery = trpc.sites.list.useQuery({ limit: 100 }, { enabled });
  const historyQuery = trpc.customers.getHistory.useQuery(
    { id: customerId ?? "" },
    { enabled: enabled && Boolean(customerId) }
  );

  const linkedSites = (historyQuery.data?.sites ?? []).map((s) => s.site);
  const sourceSites = customerId && linkedSites.length > 0 ? linkedSites : (sitesQuery.data ?? []);

  const options = sourceSites.map((s) => ({
    value: s.id,
    label: s.name,
    subtitle: [s.addressLine1, s.suburb, s.state].filter(Boolean).join(", ") || undefined,
    keywords: [s.addressLine1 ?? "", s.suburb ?? "", s.postcode ?? ""],
  }));

  return (
    <EntityPicker
      value={value}
      onChange={onChange}
      options={options}
      isLoading={sitesQuery.isLoading || (Boolean(customerId) && historyQuery.isLoading)}
      placeholder={t("tradieWeb.selectSiteLabel")}
      searchPlaceholder={t("tradieWeb.searchSitesPlaceholder")}
    />
  );
}
