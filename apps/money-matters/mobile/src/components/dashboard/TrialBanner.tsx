import React from "react";
import { useRouter, type Href } from "expo-router";
import { TrialBanner as SharedTrialBanner } from "@kaesava/capability-billing/mobile";
import { trpc } from "../../lib/trpc";

export function TrialBanner() {
  const router = useRouter();
  const { data: status, isLoading } = trpc.getSubscriptionStatus.useQuery();
  const goToBilling = () => router.push("/(app)/settings?tab=account-data" as Href);

  return (
    <SharedTrialBanner
      status={status}
      isLoading={isLoading}
      onUpgrade={goToBilling}
      onResume={goToBilling}
    />
  );
}

export default TrialBanner;
