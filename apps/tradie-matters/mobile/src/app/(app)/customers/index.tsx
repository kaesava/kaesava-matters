import React, { useMemo, useState } from "react";
import { useRouter, type Href } from "expo-router";
import { t } from "@kaesava/i18n";
import { MobileCrmWorkspaceView, type CrmUiConfig } from "@kaesava/capability-crm/mobile";
import { TradieWorkspaceShell } from "../../../components/TradieWorkspaceShell";
import { authClient } from "../../../lib/auth";
import { trpc } from "../../../lib/trpc";

export default function CustomersScreen() {
  const router = useRouter();
  const utils = trpc.useUtils();
  const { data: session } = authClient.useSession();
  const [search, setSearch] = useState("");

  const listQuery = trpc.customers.list.useQuery(
    { search: search.trim() || undefined, limit: 50 },
    { enabled: !!session?.user }
  );
  const createMut = trpc.customers.create.useMutation({ onSuccess: () => void utils.customers.list.invalidate() });
  const updateMut = trpc.customers.update.useMutation({ onSuccess: () => void utils.customers.list.invalidate() });

  const config = useMemo<CrmUiConfig>(() => ({
    labels: {
      pageTitle: t("tradieCrm.customersTitle"),
      pageSubtitle: "",
      contactSingular: t("tradieCrm.customers"),
      contactPlural: t("tradieCrm.customersTitle"),
      siteSingular: t("tradieCrm.sites"),
      sitePlural: t("tradieCrm.sitesTitle"),
      taxIdLabel: t("tradieSetup.abnLabel"),
      accessCodeLabel: t("tradieCrm.keySafeCodeLabel"),
      addContactCta: t("tradieCrm.addCustomerAction"),
      addSiteCta: t("tradieCrm.addSiteAction"),
      searchPlaceholder: t("tradieCrm.customersTitle"),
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
    enableSites: false,
  }), []);

  return (
    <TradieWorkspaceShell
      title={t("tradieCrm.customersTitle")}
      user={session?.user}
      onNavigateSettings={() => router.push("/(app)/settings" as Href)}
    >
      <MobileCrmWorkspaceView
        config={config}
        data={{
          contacts: (listQuery.data ?? []) as never[],
          sites: [],
          isLoadingContacts: listQuery.isLoading,
          search,
          onSearchChange: setSearch,
          onCreateContact: async (input) => { await createMut.mutateAsync(input as never); },
          onUpdateContact: async (input) => { await updateMut.mutateAsync(input as never); },
          onArchiveContact: async () => {},
          isMutating: createMut.isPending || updateMut.isPending,
        }}
      />
    </TradieWorkspaceShell>
  );
}
