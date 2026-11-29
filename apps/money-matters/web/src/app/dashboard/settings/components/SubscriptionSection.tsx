"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { trpc } from "../../../../lib/trpc";
import { useAppFeatures } from "../../../../hooks/useAppFeatures";
import { useToast } from "@kaesava/ui/web";
import { AiUsageCard } from "@kaesava/capability-assistant/web";
import { SubscriptionOverviewSection } from "@kaesava/capability-billing/web";
import { t } from "@kaesava/i18n";
import type { inferRouterOutputs } from "@trpc/server";
import type { AppRouter } from "../../../../../../api/src/routers/_app";
import { useLocale } from "../../../../providers/LocaleProvider";
import { SubscriptionInvoicesTable } from "./SubscriptionInvoicesTable";

type RouterOutput = inferRouterOutputs<AppRouter>;

interface SubscriptionSectionProps {
  status?: RouterOutput["getSubscriptionStatus"] | null;
}

export function SubscriptionSection({ status }: SubscriptionSectionProps) {
  const router = useRouter();
  const { fmtDateMedium } = useLocale();
  const toast = useToast();
  const [loadingPortal, setLoadingPortal] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const trpcUtils = trpc.useUtils();
  const portalMut = trpc.createCustomerPortalSession.useMutation();
  const syncMut = trpc.syncSubscription.useMutation();
  const invoicesQuery = trpc.listInvoices.useQuery(undefined, {
    enabled: status?.status === "SUBSCRIBED" || status?.status === "PAST_DUE" || status?.status === "PAUSED",
  });

  const handleManualSync = async () => {
    setSyncing(true);
    try {
      await syncMut.mutateAsync();
      await Promise.all([
        trpcUtils.getSubscriptionStatus.invalidate(),
        trpcUtils.listInvoices.invalidate(),
      ]);
      toast.success(t("subscription.syncedSuccess"));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("subscription.portalError"));
    } finally {
      setSyncing(false);
    }
  };

  const handleOpenStripePortal = async () => {
    setLoadingPortal(true);
    try {
      const origin = typeof window !== "undefined" ? window.location.origin : "";
      const res = await portalMut.mutateAsync({
        returnUrl: `${origin}/dashboard/settings?tab=account-data&stripe_sync=true`,
      });
      if (res.url) window.location.href = res.url;
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("subscription.portalError"));
    } finally {
      setLoadingPortal(false);
    }
  };

  const invoices = invoicesQuery.data || [];
  const isSubscribed = status?.status === "SUBSCRIBED";

  return (
    <section className="flex flex-col gap-2">
      <p className="text-xs font-bold uppercase tracking-wider" style={{ color: "var(--dash-muted)" }}>
        {t("subscription.sectionTitle")}
      </p>
      <SubscriptionOverviewSection
        status={status ? {
          ...status,
          trialEndsAt: status.trialEndsAt ? new Date(status.trialEndsAt) : null,
          subscriptionEndsAt: status.subscriptionEndsAt ? new Date(status.subscriptionEndsAt) : null,
          nextBillingAt: status.nextBillingAt ? new Date(status.nextBillingAt) : null,
          gracePeriodEndsAt: status.gracePeriodEndsAt ? new Date(status.gracePeriodEndsAt) : null,
        } : null}
        isSyncing={syncing}
        isOpeningPortal={loadingPortal}
        supportEmail="info@moneymatters.kaesava.au"
        formatDate={fmtDateMedium}
        onSync={() => void handleManualSync()}
        onUpgrade={() => router.push("/subscription/upgrade")}
        onManagePortal={() => void handleOpenStripePortal()}
        extraContent={
          <>
            <AiUsageCardWrapper />
            {(isSubscribed || invoices.length > 0) && (
              <SubscriptionInvoicesTable
                invoices={invoices}
                isLoading={invoicesQuery.isLoading}
                fmtDateMedium={fmtDateMedium}
              />
            )}
          </>
        }
      />
    </section>
  );
}

function AiUsageCardWrapper() {
  const { hasAiAssistant } = useAppFeatures();
  const usageQuery = trpc.assistantUsage.useQuery(undefined, {
    enabled: hasAiAssistant,
    staleTime: 30_000,
  });
  if (!hasAiAssistant || !usageQuery.data) return null;
  return (
    <AiUsageCard
      used={usageQuery.data.used}
      limit={usageQuery.data.limit}
      resetsOn={usageQuery.data.resetsOn}
    />
  );
}
