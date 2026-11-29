"use client";

import React from "react";
import { useRouter } from "next/navigation";
import { Spinner, useToast } from "@kaesava/ui/web";
import { t } from "@kaesava/i18n";
import { BillingInvoicesTable, SubscriptionOverviewSection } from "@kaesava/capability-billing/web";
import { useLocale } from "../../../../providers/LocaleProvider";
import { trpc } from "../../../../lib/trpc";

const TRADIE_PLAN_LABELS: Record<string, string> = {
  solo_monthly: "Solo — Monthly",
  solo_annual: "Solo — Annual",
  founding_crew_monthly: "Founding Crew — Monthly",
  founding_crew_annual: "Founding Crew — Annual",
  small_crew_monthly: "Small Crew — Monthly",
  small_crew_annual: "Small Crew — Annual",
};

export function BillingSettingsTab() {
  const router = useRouter();
  const { fmtDateMedium } = useLocale();
  const { success } = useToast();
  const utils = trpc.useUtils();
  const subStatus = trpc.getSubscriptionStatus.useQuery();
  const invoicesQuery = trpc.listInvoices.useQuery();
  const createPortal = trpc.createCustomerPortalSession.useMutation();
  const syncSub = trpc.syncSubscription.useMutation({
    onSuccess: () => {
      void utils.getSubscriptionStatus.invalidate();
      void utils.listInvoices.invalidate();
      success(t("subscription.syncedSuccess"));
    },
  });

  const handleOpenPortal = async () => {
    const res = await createPortal.mutateAsync({
      returnUrl: `${window.location.origin}/dashboard/settings?tab=billing&stripe_sync=true`,
    });
    if (res.url) window.location.href = res.url;
  };

  if (subStatus.isLoading) {
    return <div className="flex justify-center py-8"><Spinner size="md" /></div>;
  }

  return (
    <div className="space-y-6">
      <SubscriptionOverviewSection
        status={subStatus.data ? {
          ...subStatus.data,
          trialEndsAt: subStatus.data.trialEndsAt ? new Date(subStatus.data.trialEndsAt) : null,
          subscriptionEndsAt: subStatus.data.subscriptionEndsAt ? new Date(subStatus.data.subscriptionEndsAt) : null,
          nextBillingAt: subStatus.data.nextBillingAt ? new Date(subStatus.data.nextBillingAt) : null,
          gracePeriodEndsAt: subStatus.data.gracePeriodEndsAt ? new Date(subStatus.data.gracePeriodEndsAt) : null,
        } : null}
        planLabels={TRADIE_PLAN_LABELS}
        supportEmail="info@tradiematters.kaesava.au"
        formatDate={fmtDateMedium}
        isSyncing={syncSub.isPending}
        isOpeningPortal={createPortal.isPending}
        onSync={() => syncSub.mutate()}
        onUpgrade={() => router.push("/subscription/upgrade")}
        onManagePortal={handleOpenPortal}
      />
      <BillingInvoicesTable
        invoices={(invoicesQuery.data ?? []).map((inv) => ({
          ...inv,
          date: inv.paidAt ?? inv.createdAt,
          amountFormatted: `${inv.amountPaid} ${inv.currency}`,
        }))}
        onOpenInvoice={(url) => window.open(url, "_blank", "noopener,noreferrer")}
      />
    </div>
  );
}
