"use client";

import React from "react";
import { t } from "@kaesava/i18n";
import type { BillingStatusInput } from "../ui-types.js";

export interface SidebarTrialNavItemProps {
  status?: BillingStatusInput | null;
  isLoading?: boolean;
  collapsed?: boolean;
  href?: string;
  surface?: "dark" | "adaptive";
  onNavigate?: () => void;
}

export function SidebarTrialNavItem({
  status,
  isLoading,
  collapsed = false,
  href = "/subscription/upgrade",
  surface = "adaptive",
  onNavigate,
}: SidebarTrialNavItemProps) {
  if (isLoading || !status || status.isSubscribed) return null;

  const days = status.daysRemainingInTrial ?? 0;
  const isUrgent = days <= 7 || status.isTrialExpired || status.isPaused || status.isPastDue;

  const label = status.isPaused
    ? t("subscription.pausedBadge")
    : status.isTrialExpired
      ? t("subscription.trialExpired")
      : t("subscription.trialDaysLeftBadge", { days: String(days) });

  const fullLabel = status.isPaused
    ? t("subscription.tierPaused")
    : status.isTrialExpired
      ? t("subscription.trialExpired")
      : t("subscription.tierTrial", { days: String(days) });

  const actionText = status.isPaused ? t("subscription.resumeSubscription") : t("subscription.upgradeBadge");

  const badgeColor =
    surface === "dark"
      ? isUrgent
        ? "bg-rose-500/20 text-rose-200 border-rose-500/30 hover:bg-rose-500/30"
        : "bg-blue-500/20 text-blue-200 border-blue-400/30 hover:bg-blue-500/30"
      : isUrgent
        ? "bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-200 border-rose-200 dark:border-rose-800 hover:bg-rose-100 dark:hover:bg-rose-950/60"
        : "bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-200 border-blue-200 dark:border-blue-800 hover:bg-blue-100 dark:hover:bg-blue-950/60";

  const pillClasses =
    surface === "dark"
      ? "bg-white/20 text-white"
      : isUrgent
        ? "bg-rose-600 text-white"
        : "bg-blue-600 text-white";

  return (
    <a
      href={href}
      onClick={() => onNavigate?.()}
      title={collapsed ? `${fullLabel} — ${actionText}` : fullLabel}
      className={`flex items-center gap-2 px-3 py-2.5 rounded-xl text-xs font-bold transition-all duration-200 group relative border ${badgeColor} cursor-pointer ${
        collapsed ? "justify-center" : "justify-between"
      }`}
    >
      <div className="flex items-center gap-2 min-w-0">
        <span className="text-sm shrink-0">✨</span>
        {!collapsed && <span className={`font-bold whitespace-nowrap ${surface === "dark" ? "text-white" : ""}`}>{label}</span>}
      </div>
      {!collapsed && (
        <span className={`text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-md shrink-0 ${pillClasses}`}>
          {actionText}
        </span>
      )}
      {collapsed && (
        <div className="absolute left-full ml-3 px-2.5 py-1.5 bg-zinc-900 text-white text-xs font-semibold rounded-lg opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap z-50 pointer-events-none shadow-xl border border-white/10">
          {fullLabel} — {actionText}
        </div>
      )}
    </a>
  );
}
