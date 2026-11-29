import React from "react";
import { Linking, StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { t } from "@kaesava/i18n";
import { SubscriptionOverviewSection } from "@kaesava/capability-billing/mobile";
import { MobileSkeletonCard } from "@kaesava/ui/mobile";
import { TradieWorkspaceShell } from "../../components/TradieWorkspaceShell";
import { authClient } from "../../lib/auth";
import { trpc } from "../../lib/trpc";

const TRADIE_PLAN_LABELS: Record<string, string> = {
  solo_monthly: "Solo — Monthly",
  solo_annual: "Solo — Annual",
  founding_crew_monthly: "Founding Crew — Monthly",
  founding_crew_annual: "Founding Crew — Annual",
  small_crew_monthly: "Small Crew — Monthly",
  small_crew_annual: "Small Crew — Annual",
};

export default function SubscriptionScreen() {
  const router = useRouter();
  const utils = trpc.useUtils();
  const { data: session } = authClient.useSession();
  const subQuery = trpc.getSubscriptionStatus.useQuery(undefined, { enabled: !!session?.user });
  const portalMut = trpc.createCustomerPortalSession.useMutation();
  const syncMut = trpc.syncSubscription.useMutation({
    onSuccess: () => void utils.getSubscriptionStatus.invalidate(),
  });

  const handleManagePortal = async () => {
    try {
      const res = await portalMut.mutateAsync({
        returnUrl: "https://tradiematters.kaesava.au/dashboard/settings?tab=billing&stripe_sync=true",
      });
      if (res.url) await Linking.openURL(res.url);
    } catch {
      await Linking.openURL("https://tradiematters.kaesava.au/dashboard/settings?tab=billing");
    }
  };

  return (
    <TradieWorkspaceShell
      title={t("tradieMobile.subscriptionTitle")}
      showBack
      onBackPress={() => router.back()}
      user={session?.user}
    >
      <View style={styles.container}>
        {subQuery.isLoading ? (
          <MobileSkeletonCard />
        ) : (
          <SubscriptionOverviewSection
            status={subQuery.data}
            planLabels={TRADIE_PLAN_LABELS}
            supportEmail="info@tradiematters.kaesava.au"
            isSyncing={syncMut.isPending}
            isOpeningPortal={portalMut.isPending}
            onSync={() => syncMut.mutate(undefined)}
            onUpgrade={() => void Linking.openURL("https://tradiematters.kaesava.au/subscription/upgrade")}
            onManagePortal={() => void handleManagePortal()}
          />
        )}
      </View>
    </TradieWorkspaceShell>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 12, paddingBottom: 32 },
});
