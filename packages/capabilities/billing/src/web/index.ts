export interface BillingWebAdapter {
  status: string;
  planType?: string | null;
  onUpgrade: () => void;
  onManagePortal: () => void;
  onSync: () => void;
}

export { TrialBanner, type TrialBannerProps } from "./TrialBanner.js";
export { SidebarTrialNavItem, type SidebarTrialNavItemProps } from "./SidebarTrialNavItem.js";
export { SubscriptionCancellationCallout, type SubscriptionCancellationCalloutProps } from "./SubscriptionCancellationCallout.js";
export { SubscriptionOverviewSection, type SubscriptionOverviewSectionProps } from "./SubscriptionOverviewSection.js";
export { BillingInvoicesTable, type BillingInvoicesTableProps, type BillingInvoiceItem } from "./BillingInvoicesTable.js";
export { PlanUpgradeView, type PlanUpgradeViewProps } from "./PlanUpgradeView.js";
