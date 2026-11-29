"use client";

import React, { useMemo, useState } from "react";
import { t } from "@kaesava/i18n";
import { CrmWorkspaceView, type CrmUiConfig } from "@kaesava/capability-crm/web";
import { trpc } from "../../../lib/trpc";

export default function CustomersPage() {
  const [search, setSearch] = useState("");
  const utils = trpc.useUtils();
  const customersQuery = trpc.customers.list.useQuery({ search: search || undefined, limit: 50 });
  const sitesQuery = trpc.sites.list.useQuery({ search: search || undefined, limit: 50 });

  const createCustomer = trpc.customers.create.useMutation({ onSuccess: () => void utils.customers.list.invalidate() });
  const updateCustomer = trpc.customers.update.useMutation({ onSuccess: () => void utils.customers.list.invalidate() });
  const archiveCustomer = trpc.customers.archive.useMutation({ onSuccess: () => void utils.customers.list.invalidate() });
  const createSite = trpc.sites.create.useMutation({ onSuccess: () => void utils.sites.list.invalidate() });
  const updateSite = trpc.sites.update.useMutation({ onSuccess: () => void utils.sites.list.invalidate() });
  const archiveSite = trpc.sites.archive.useMutation({ onSuccess: () => void utils.sites.list.invalidate() });

  const config = useMemo<CrmUiConfig>(() => ({
    labels: {
      pageTitle: t("tradieWeb.navCustomersSites"),
      pageSubtitle: t("tradieWeb.customersSubtitle"),
      contactSingular: t("tradieCrm.customers"),
      contactPlural: t("tradieCrm.customersTitle"),
      siteSingular: t("tradieCrm.sites"),
      sitePlural: t("tradieCrm.sitesTitle"),
      taxIdLabel: t("tradieSetup.abnLabel"),
      accessCodeLabel: t("tradieCrm.keySafeCodeLabel"),
      addContactCta: t("tradieCrm.addCustomerAction"),
      addSiteCta: t("tradieCrm.addSiteAction"),
      searchPlaceholder: t("tradieWeb.searchCustomersPlaceholder"),
      emptyContacts: t("tradieWeb.noCustomersEmpty"),
      emptySites: t("tradieWeb.noSitesEmpty"),
    },
    contactTypes: [
      { value: "RESIDENTIAL", label: t("tradieWeb.customerTypeResidential") },
      { value: "COMMERCIAL", label: t("tradieWeb.customerTypeCommercial") },
      { value: "STRATA", label: t("tradieWeb.customerTypeStrata") },
      { value: "REAL_ESTATE", label: t("tradieWeb.customerTypeRealEstate") },
    ],
    defaultContactType: "RESIDENTIAL",
    enableSites: true,
  }), []);

  return (
    <CrmWorkspaceView
      config={config}
      data={{
        contacts: customersQuery.data ?? [],
        sites: sitesQuery.data ?? [],
        isLoadingContacts: customersQuery.isLoading,
        isLoadingSites: sitesQuery.isLoading,
        search,
        onSearchChange: setSearch,
        onCreateContact: async (input) => { await createCustomer.mutateAsync(input as unknown as Parameters<typeof createCustomer.mutateAsync>[0]); },
        onUpdateContact: async (input) => { await updateCustomer.mutateAsync(input as unknown as Parameters<typeof updateCustomer.mutateAsync>[0]); },
        onArchiveContact: async (id) => { await archiveCustomer.mutateAsync({ id }); },
        onCreateSite: async (input) => { await createSite.mutateAsync(input as unknown as Parameters<typeof createSite.mutateAsync>[0]); },
        onUpdateSite: async (input) => { await updateSite.mutateAsync(input as unknown as Parameters<typeof updateSite.mutateAsync>[0]); },
        onArchiveSite: async (id) => { await archiveSite.mutateAsync({ id }); },
        isMutating:
          createCustomer.isPending ||
          updateCustomer.isPending ||
          archiveCustomer.isPending ||
          createSite.isPending ||
          updateSite.isPending ||
          archiveSite.isPending,
      }}
    />
  );
}
