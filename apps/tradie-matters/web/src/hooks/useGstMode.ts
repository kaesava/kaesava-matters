"use client";

import { t } from "@kaesava/i18n";
import { trpc } from "../lib/trpc";

export function useGstMode() {
  const profileQuery = trpc.getBusinessProfile.useQuery(undefined, { staleTime: 60_000 });
  const gstRegistered = profileQuery.data?.gstRegistered ?? true;

  return {
    gstRegistered,
    isLoading: profileQuery.isLoading,
    subtotalLabel: gstRegistered ? t("tradieWeb.subtotalExGst") : t("tradieWeb.subtotalPlain"),
    totalLabel: gstRegistered ? t("tradieWeb.totalIncGstLabel") : t("tradieWeb.totalPlain"),
    revenueLabel: gstRegistered ? t("tradieWeb.revenueExGstLabel") : t("tradieWeb.revenuePlain"),
  };
}
