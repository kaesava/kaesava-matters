"use client";
import React, { useState, useCallback, useEffect } from "react";
import { useRouter, usePathname } from "next/navigation";
import { t, setLanguage } from "@kaesava/i18n";
import { authClient } from "../../lib/auth";
import posthog from "../../lib/posthog-client";

import { SidebarTrialNavItem, TrialBanner } from "@kaesava/capability-billing/web";
import { useSubscriptionStatus } from "../../hooks/useSubscriptionStatus";
import { useAppFeatures } from "../../hooks/useAppFeatures";
import Link from "next/link";
import {
  Button,
  Logo,
  Spinner,
  WorkspaceDesktopSidebar,
  WorkspaceMobileDrawer,
  WorkspaceMobileHeader,
  type WorkspaceNavItem,
} from "@kaesava/ui/web";
import { HouseholdSwitcher } from "../../components/HouseholdSwitcher";
import { useNetworkStatus } from "../../providers/AppProviders";
import type { QuickActionInitialData } from "@kaesava/types";
import { trpc } from "../../lib/trpc";
import { DashboardMobileFab } from "./components/DashboardMobileFab";
import { DashboardQueryErrorFallback } from "./components/DashboardQueryErrorFallback";
import { DashboardFooter } from "./components/DashboardFooter";
import { DashboardLayoutModals } from "./components/DashboardLayoutModals";
import { useDashboardSearchAndShortcuts } from "./components/useDashboardSearchAndShortcuts";
import { NAV_ITEMS } from "./components/navItems";
import { getWebVersionInfo } from "../../lib/version";
import { ProductTourProvider } from "../../providers/ProductTourContext";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const utils = trpc.useUtils();
  const { isGlobalError, clearGlobalError, lastErrorMessage } = useNetworkStatus();
  const { data: session, isPending } = authClient.useSession();
  const { hasAiAssistant, hasSimulation, hasReports } = useAppFeatures();
  const [isExchanging, setIsExchanging] = useState(false);

  const tenantStatusQuery = trpc.getTenantStatus.useQuery(undefined, {
    enabled: !!session?.user,
    retry: false,
  });
  const hasTenant = tenantStatusQuery.data?.hasTenant ?? false;
  const userPrefQuery = trpc.getUserPreferences.useQuery(undefined, {
    enabled: !!session?.user && hasTenant,
    retry: false,
  });
  const userProfileQuery = trpc.getUserProfile.useQuery(undefined, { enabled: !!session?.user });
  const envelopesQuery = trpc.listEnvelopes.useQuery(undefined, { enabled: !!session?.user && hasTenant });
  const bankAccountsQuery = trpc.listBankAccountsWithExpected.useQuery(undefined, { enabled: !!session?.user && hasTenant, staleTime: 30_000 });
  const incomeEventsQuery = trpc.listIncomeEvents.useQuery(undefined, { enabled: !!session?.user && hasTenant, staleTime: 30_000 });
  const expenseEventsQuery = trpc.listExpenseEvents.useQuery(undefined, { enabled: !!session?.user && hasTenant, staleTime: 30_000 });
  const tenantsQuery = trpc.listUserTenants.useQuery(undefined, { enabled: !!session?.user });
  const { status: subStatus, isLoading: isSubLoading } = useSubscriptionStatus();

  const burstUpcomingEvents = trpc.burstUpcomingEvents.useMutation();
  const lastBurstTenantId = React.useRef<string | null>(null);

  // Auto-burst rolling window of scheduled bills and income on authenticated tenant entry
  useEffect(() => {
    const activeTenantId = tenantStatusQuery.data?.tenantId;
    const hasWriteAccess =
      !!subStatus &&
      !subStatus.isTrialExpired &&
      !subStatus.isGracePeriod &&
      !subStatus.isPastDue &&
      !subStatus.isPaused &&
      !subStatus.isDeactivated;
    if (
      session?.user &&
      hasTenant &&
      activeTenantId &&
      !isSubLoading &&
      hasWriteAccess &&
      lastBurstTenantId.current !== activeTenantId
    ) {
      lastBurstTenantId.current = activeTenantId;
      burstUpcomingEvents.mutate(undefined, {
        onSuccess: (res) => {
          if (res?.newEventsCount && res.newEventsCount > 0) {
            utils.listIncomeEvents.invalidate();
            utils.listExpenseEvents.invalidate();
            utils.listEnvelopes.invalidate();
            utils.listBankAccountsWithExpected.invalidate();
          }
        },
      });
    }
  }, [session?.user, hasTenant, tenantStatusQuery.data?.tenantId, isSubLoading, subStatus, burstUpcomingEvents, utils]);

  // Expired Trial Guard: redirect to /dashboard/settings?tab=account-data when trial has ended
  useEffect(() => {
    if (!isSubLoading && subStatus?.isTrialExpired) {
      const isAlreadyOnAccountData =
        pathname === "/dashboard/settings" &&
        (typeof window !== "undefined" && new URLSearchParams(window.location.search).get("tab") === "account-data");
      if (!isAlreadyOnAccountData) {
        router.replace("/dashboard/settings?tab=account-data");
      }
    }
  }, [isSubLoading, subStatus, pathname, router]);

  const hasMultipleTenants = (tenantsQuery.data?.length ?? 0) > 1;

  const userLocale = userPrefQuery.data?.language || "en";

  useEffect(() => {
    if (userLocale) {
      setLanguage(userLocale);
    }
  }, [userLocale]);


  // Setup Guard: redirect to /complete-profile if no tenant, or /setup if setup is pending
  useEffect(() => {
    if (isPending || !session?.user || tenantStatusQuery.isLoading) return;

    if (tenantStatusQuery.data) {
      if (!tenantStatusQuery.data.hasTenant) {
        router.replace("/complete-profile");
        return;
      }
      if (!tenantStatusQuery.data.setupCompleted && !pathname.startsWith("/setup")) {
        router.replace("/setup");
      }
    }
  }, [isPending, session, tenantStatusQuery.isLoading, tenantStatusQuery.data, pathname, router]);

  // Exchange neon_auth_session_verifier for session token cookie
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const verifier = params.get("neon_auth_session_verifier");
    if (verifier) {
      setIsExchanging(true);
      fetch(`/api/auth/get-session?neon_auth_session_verifier=${verifier}`)
        .then(() => {
          
          // Clear verifier from query string and reload to /dashboard with cookie in place
          const newUrl = new URL(window.location.href);
          newUrl.searchParams.delete("neon_auth_session_verifier");
          window.location.href = newUrl.pathname;
        })
        .catch(() => {
        })
        .finally(() => {
          setIsExchanging(false);
        });
    }
  }, []);
  
  const [mounted, setMounted] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  useEffect(() => {
    setMounted(true);
    try {
      if (localStorage.getItem("sidebar_collapsed") === "true") {
        setSidebarCollapsed(true);
      }
    } catch {
      // Ignore storage access error
    }
  }, []);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [quickExpenseOpen, setQuickExpenseOpen] = useState(false);
  const [quickExpenseData, setQuickExpenseData] = useState<QuickActionInitialData | undefined>(undefined);
  const [askPennyOpen, setAskPennyOpen] = useState(false);
  const [showShortcutsModal, setShowShortcutsModal] = useState(false);
  const [isRetrying, setIsRetrying] = useState(false);
  const [cooldownSeconds, setCooldownSeconds] = useState(0);

  const askMutation = trpc.assistantAsk.useMutation();
  const usageQuery = trpc.assistantUsage.useQuery(undefined, {
    enabled: !!session?.user && hasTenant && hasAiAssistant,
    staleTime: 30_000,
  });

  const versionInfo = getWebVersionInfo();

  const { searchPages, searchAccounts, searchEnvelopes, searchEvents, handleSearchTransactions } =
    useDashboardSearchAndShortcuts({
      bankAccountsData: bankAccountsQuery.data,
      envelopesData: envelopesQuery.data,
      incomeEventsData: incomeEventsQuery.data,
      expenseEventsData: expenseEventsQuery.data,
      hasSimulation,
      hasReports,
      setAskPennyOpen,
      setShowShortcutsModal,
      setQuickExpenseOpen,
    });

  // Anti-spam cooldown timer
  useEffect(() => {
    if (cooldownSeconds <= 0) return;
    const timer = setInterval(() => {
      setCooldownSeconds((prev) => prev - 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldownSeconds]);

  const handleRetryConnection = useCallback(async () => {
    if (cooldownSeconds > 0 || isRetrying) return;
    setIsRetrying(true);
    clearGlobalError();
    try {
      await Promise.all([
        envelopesQuery.refetch(),
        tenantsQuery.refetch(),
        userPrefQuery.refetch(),
        userProfileQuery.refetch(),
        utils.invalidate(),
      ]);
    } catch (_e) {
      // Graceful error handling
    } finally {
      setIsRetrying(false);
      setCooldownSeconds(3); // 3s anti-spam throttle
    }
  }, [cooldownSeconds, isRetrying, clearGlobalError, envelopesQuery, tenantsQuery, userPrefQuery, userProfileQuery, utils]);

  const isInitialLoading = (!envelopesQuery.data || !tenantsQuery.data) && (envelopesQuery.isLoading || tenantsQuery.isLoading || userPrefQuery.isLoading);
  const isQueryFetching = isRetrying;
  const isQueryError = (isGlobalError || envelopesQuery.isError || tenantsQuery.isError || userPrefQuery.isError) && !envelopesQuery.data && !tenantsQuery.data;

  const handleSignOut = useCallback(async () => {
    await authClient.signOut();
    posthog.reset();
    router.push("/sign-in");
  }, [router]);

  // Redirect unauthenticated users
  useEffect(() => {
    if (typeof window !== "undefined" && new URLSearchParams(window.location.search).has("neon_auth_session_verifier")) {
      return; // Bypassing redirect, wait for exchange
    }
    if (isExchanging) {
      return; // Bypassing redirect, wait for exchange
    }

    if (!isPending && !session?.user) {
      router.replace("/sign-in");
    }
  }, [isPending, session, router, isExchanging]);

  const isAuthenticating = mounted && new URLSearchParams(window.location.search).has("neon_auth_session_verifier");

  const navItems = React.useMemo(
    () => NAV_ITEMS.filter((item) => item.key !== "reports" || hasReports),
    [hasReports]
  );

  const workspaceNavItems: WorkspaceNavItem[] = React.useMemo(
    () =>
      navItems.map((item) => {
        const isActive =
          item.href === "/dashboard"
            ? pathname === "/dashboard"
            : pathname.startsWith(item.href);
        return {
          id: item.key,
          href: item.href,
          label: item.label(),
          icon: item.icon(isActive),
          active: isActive,
        };
      }),
    [navItems, pathname]
  );

  if (!mounted || isPending || isAuthenticating || isExchanging) {
    return (
      <div
        className="flex items-center justify-center min-h-dvh"
        style={{ backgroundColor: "var(--dash-bg)" }}
      >
        <Spinner size="lg" label={t("dashboard.loading")} direction="col" />
      </div>
    );
  }

  if (!session?.user) {
    return null;
  }

  const initials = session?.user?.name
    ? session.user.name.split(" ").map((w) => w[0]).join("").toUpperCase().slice(0, 2)
    : "?";

  const activeItem = navItems.find((item) =>
    item.href === "/dashboard"
      ? pathname === "/dashboard"
      : pathname.startsWith(item.href)
  );

  const brand = (
    <Link href="/dashboard" className="flex items-center gap-2.5">
      <Logo size="sm" />
      <span className="font-extrabold text-base text-slate-900 dark:text-slate-100">{t("app.title")}</span>
    </Link>
  );

  const switcher = hasMultipleTenants ? <HouseholdSwitcher /> : undefined;

  const renderLink = (item: WorkspaceNavItem, cls: string, content: React.ReactNode) => (
    <Link key={item.id} href={item.href ?? "/dashboard"} prefetch={false} onClick={() => setMobileMenuOpen(false)} className={cls}>
      {content}
    </Link>
  );

  const normalizedSubStatus = subStatus
    ? {
        ...subStatus,
        trialEndsAt: subStatus.trialEndsAt ? new Date(subStatus.trialEndsAt) : null,
        subscriptionEndsAt: subStatus.subscriptionEndsAt ? new Date(subStatus.subscriptionEndsAt) : null,
        nextBillingAt: subStatus.nextBillingAt ? new Date(subStatus.nextBillingAt) : null,
        gracePeriodEndsAt: subStatus.gracePeriodEndsAt ? new Date(subStatus.gracePeriodEndsAt) : null,
      }
    : undefined;

  const footerSlot = (
    <div className="space-y-2">
      <SidebarTrialNavItem
        status={normalizedSubStatus}
        isLoading={isSubLoading}
        onNavigate={() => setMobileMenuOpen(false)}
      />
      {hasAiAssistant && (
        <Button type="button" variant="ghost" size="sm" className="w-full" onClick={() => setAskPennyOpen(true)}>
          {t("penny.title")}
        </Button>
      )}
      <Button type="button" variant="secondary" size="sm" className="w-full" onClick={handleSignOut}>
        {t("settings.signOut")}
      </Button>
    </div>
  );

  return (
    <ProductTourProvider>
      <div className="min-h-dvh bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col md:flex-row">
        <WorkspaceDesktopSidebar
          brand={brand}
          headerSlot={switcher}
          navItems={workspaceNavItems}
          renderLink={renderLink}
          footerSlot={footerSlot}
        />

        {/* ── Main Layout Wrapper ── */}
        <div className="flex-1 flex flex-col min-w-0">
          <TrialBanner
            status={normalizedSubStatus}
            isLoading={isSubLoading}
            onUpgrade={() => router.push("/subscription/upgrade")}
            onResume={() => router.push("/dashboard/settings?tab=account-data")}
          />

          <WorkspaceMobileHeader
            brand={brand}
            onOpenMenu={() => setMobileMenuOpen(true)}
            menuAriaLabel={activeItem ? activeItem.label() : t("app.title")}
          />

          <WorkspaceMobileDrawer
            open={mobileMenuOpen}
            onClose={() => setMobileMenuOpen(false)}
            brand={brand}
            headerSlot={switcher}
            navItems={workspaceNavItems}
            renderLink={renderLink}
            footerSlot={footerSlot}
          />

          {/* Global Toolbar and Main Worksheets Viewport */}
          <div className="flex-1 flex flex-col overflow-y-auto">
            {/* Main workspace */}
            <main className="flex-1 w-full max-w-7xl mx-auto px-3 md:px-8 py-4 md:py-8 pb-24 md:pb-8">
              {(isInitialLoading || isQueryFetching) ? (
                <div className="min-h-[60vh] flex items-center justify-center p-6 text-center">
                  <Spinner size="lg" label={t("common.loading")} direction="col" />
                </div>
              ) : isQueryError ? (
                <DashboardQueryErrorFallback
                  cooldownSeconds={cooldownSeconds}
                  isRetrying={isRetrying}
                  onRetry={handleRetryConnection}
                  errorMessage={lastErrorMessage || (envelopesQuery.error || tenantsQuery.error || userPrefQuery.error)?.message}
                />
              ) : (
                children
              )}
            </main>

            {/* App-wide Dashboard Legal & Version Footer */}
            <DashboardFooter versionInfo={versionInfo} />
          </div>

          <DashboardMobileFab
            onClick={() => {
              setQuickExpenseData(undefined);
              setQuickExpenseOpen(true);
            }}
          />

          <DashboardLayoutModals
            quickExpenseOpen={quickExpenseOpen}
            setQuickExpenseOpen={setQuickExpenseOpen}
            quickExpenseData={quickExpenseData}
            setQuickExpenseData={setQuickExpenseData}
            showShortcutsModal={showShortcutsModal}
            setShowShortcutsModal={setShowShortcutsModal}
            askPennyOpen={askPennyOpen}
            setAskPennyOpen={setAskPennyOpen}
            hasSimulation={hasSimulation}
            hasAiAssistant={hasAiAssistant}
            searchPages={searchPages}
            searchAccounts={searchAccounts}
            searchEnvelopes={searchEnvelopes}
            searchEvents={searchEvents}
            handleSearchTransactions={handleSearchTransactions}
            remainingCalls={hasAiAssistant && usageQuery.data?.limit && usageQuery.data ? Math.max(0, usageQuery.data.limit - usageQuery.data.used) : undefined}
            onAskPenny={hasAiAssistant ? async (q) => {
              const res = await askMutation.mutateAsync({ query: q });
              await utils.assistantUsage.invalidate();
              return res;
            } : undefined}
          />
        </div>
      </div>
    </ProductTourProvider>
  );
}
