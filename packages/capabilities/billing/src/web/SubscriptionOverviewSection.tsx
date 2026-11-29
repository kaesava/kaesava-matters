"use client";

import React, { useEffect, useRef } from "react";
import { t } from "@kaesava/i18n";
import { Badge, Button, fmtDate } from "@kaesava/ui/web";
import type { BillingStatusInput } from "../ui-types.js";
import { SubscriptionCancellationCallout } from "./SubscriptionCancellationCallout.js";

export interface SubscriptionOverviewSectionProps {
  status?: BillingStatusInput | null;
  isLoading?: boolean;
  isSyncing?: boolean;
  isOpeningPortal?: boolean;
  supportEmail?: string;
  planLabels?: Record<string, string>;
  formatDate?: (d: string | Date | number | null | undefined) => string;
  extraContent?: React.ReactNode;
  autoSyncOnQueryParam?: boolean;
  onUpgrade: () => void;
  onManagePortal: () => void;
  onSync?: () => void;
}

function resolvePlanLabel(status: BillingStatusInput, planLabels?: Record<string, string>): string {
  if (status.isPaused) return t("subscription.tierPaused");
  if (status.isSubscribed) {
    if (status.planType && planLabels?.[status.planType]) return planLabels[status.planType];
    if (status.planType === "founding") return t("subscription.tierFounding");
    if (status.planType === "monthly") return t("subscription.tierMonthly");
    if (status.planType === "annual") return t("subscription.tierAnnual");
    return t("subscription.tierActive");
  }
  if (status.isPastDue) return t("subscription.tierPastDue");
  if (status.isTrialActive) return t("subscription.tierTrial", { days: String(status.daysRemainingInTrial ?? 0) });
  return t("subscription.tierExpired");
}

export function SubscriptionOverviewSection({
  status,
  isLoading,
  isSyncing,
  isOpeningPortal,
  supportEmail,
  planLabels,
  formatDate = fmtDate,
  extraContent,
  autoSyncOnQueryParam = true,
  onUpgrade,
  onManagePortal,
  onSync,
}: SubscriptionOverviewSectionProps) {
  const autoSyncedRef = useRef(false);

  useEffect(() => {
    if (!autoSyncOnQueryParam || !onSync || autoSyncedRef.current || typeof window === "undefined") return;
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.get("stripe_sync") === "true") {
      autoSyncedRef.current = true;
      onSync();
      urlParams.delete("stripe_sync");
      const qs = urlParams.toString();
      window.history.replaceState({}, "", `${window.location.pathname}${qs ? `?${qs}` : ""}`);
    }
  }, [autoSyncOnQueryParam, onSync]);

  if (isLoading || !status) return null;

  const badgeVariant = status.isSubscribed
    ? status.cancelAtPeriodEnd
      ? "warning"
      : "success"
    : status.isPastDue || status.isPaused
      ? "warning"
      : "primary";

  const badgeText = status.isPaused
    ? t("subscription.pausedBadge")
    : status.isSubscribed
      ? status.cancelAtPeriodEnd
        ? t("subscription.cancelingBadge")
        : t("subscription.activeBadge")
      : status.isTrialActive
        ? t("subscription.trialBadge")
        : t("subscription.upgradeBadge");

  const renewDate = status.nextBillingAt || status.subscriptionEndsAt;
  const showPortalCta = status.isSubscribed || status.isPaused || status.isPastDue;

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {t("subscription.currentSubscription")}
            </h3>
            <Badge variant={badgeVariant}>{badgeText}</Badge>
          </div>
          <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
            {resolvePlanLabel(status, planLabels)}
          </p>
          {renewDate && status.isSubscribed && (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {status.cancelAtPeriodEnd
                ? t("subscription.cancelingNotice", { date: formatDate(renewDate) })
                : t("subscription.renewsOn", { date: formatDate(renewDate) })}
            </p>
          )}
        </div>
        {onSync && (
          <Button type="button" variant="ghost" size="sm" onClick={onSync} loading={isSyncing} title={t("subscription.refreshTooltip")}>
            ↻
          </Button>
        )}
      </div>
      <SubscriptionCancellationCallout
        status={status}
        isOpeningPortal={isOpeningPortal}
        onOpenPortal={onManagePortal}
        formatDate={formatDate}
      />
      <p className="text-xs text-slate-500 dark:text-slate-400">{t("subscription.billingDesc")}</p>
      {extraContent}
      <div className="flex flex-wrap items-center gap-3">
        {showPortalCta ? (
          <Button type="button" variant="primary" onClick={onManagePortal} loading={isOpeningPortal}>
            {status.cancelAtPeriodEnd || status.isPaused
              ? t("subscription.resumeSubscription")
              : t("subscription.manageSubscription")}
          </Button>
        ) : (
          <Button type="button" variant="primary" onClick={onUpgrade}>
            {t("subscription.upgradeCta")}
          </Button>
        )}
      </div>
      {supportEmail && (
        <p className="text-xs text-slate-500 dark:text-slate-400">
          {t("subscription.supportHelpText", { email: supportEmail })}
        </p>
      )}
    </div>
  );
}
