"use client";

import React, { useState } from "react";
import { t } from "@kaesava/i18n";
import { PlatformSettingsShell, Spinner, useToast } from "@kaesava/ui/web";
import { NotificationPreferencesView } from "@kaesava/capability-notifications/web";
import {
  ArchivedItemsSection,
  TenantDetailsSection,
  TenantMembersSection,
  UserProfileSettingsSection,
} from "@kaesava/capability-tenant/web";
import { trpc } from "../../../lib/trpc";
import { getTradieRoleFlags } from "../../../lib/permissions";
import { BusinessSettingsTab } from "./components/BusinessSettingsTab";
import { BillingSettingsTab } from "./components/BillingSettingsTab";
import { PrivacySettingsTab } from "./components/PrivacySettingsTab";
import "../../../i18n";

type TabKey = "business" | "profile" | "billing" | "account-data";

const TRADIE_ROLE_OPTIONS = [
  { key: "ADMIN", label: "Admin", baseRole: "MEMBER" as const },
  { key: "TRADIE", label: "Tradie", baseRole: "MEMBER" as const },
  { key: "BOOKKEEPER", label: "Bookkeeper", baseRole: "VIEWER" as const },
];

export default function SettingsPage() {
  const { showToast } = useToast();
  const utils = trpc.useUtils();
  const [tab, setTab] = useState<TabKey>(() => {
    if (typeof window === "undefined") return "business";
    const requested = new URLSearchParams(window.location.search).get("tab");
    if (requested === "business" || requested === "profile" || requested === "billing" || requested === "account-data") {
      return requested;
    }
    return "business";
  });

  const profileQuery = trpc.getUserProfile.useQuery();
  const prefQuery = trpc.getUserPreferences.useQuery();
  const tenantQuery = trpc.getTenant.useQuery();
  const membersQuery = trpc.listTeamMembersWithRates.useQuery();

  const updateProfile = trpc.updateUserProfile.useMutation({
    onSuccess: () => {
      void utils.getUserProfile.invalidate();
      void utils.getUserPreferences.invalidate();
      showToast({ type: "success", message: t("tradieWeb.settingsSaved") });
    },
  });
  const updatePrefs = trpc.updateUserPreferences.useMutation({
    onSuccess: () => {
      void utils.getUserPreferences.invalidate();
      showToast({ type: "success", message: t("tradieWeb.settingsSaved") });
    },
  });
  const sendTestNotif = trpc.sendTestNotification.useMutation({
    onSuccess: () => showToast({ type: "success", message: t("tradieWeb.settingsSaved") }),
  });
  const updateTenant = trpc.updateTenant.useMutation({
    onSuccess: () => {
      void utils.getTenant.invalidate();
      void utils.getBusinessProfile.invalidate();
      showToast({ type: "success", message: t("tradieWeb.settingsSaved") });
    },
  });
  const inviteMember = trpc.inviteMember.useMutation({
    onSuccess: () => {
      void utils.getTenant.invalidate();
      void utils.listTeamMembersWithRates.invalidate();
    },
  });
  const updateMemberRole = trpc.updateMemberRole.useMutation({
    onSuccess: () => {
      void utils.getTenant.invalidate();
      void utils.listTeamMembersWithRates.invalidate();
    },
  });
  const revokeInvite = trpc.revokeInvite.useMutation({
    onSuccess: () => {
      void utils.getTenant.invalidate();
      void utils.listTeamMembersWithRates.invalidate();
    },
  });
  const removeMember = trpc.removeMember.useMutation({
    onSuccess: () => {
      void utils.getTenant.invalidate();
      void utils.listTeamMembersWithRates.invalidate();
    },
  });

  if (profileQuery.isLoading || tenantQuery.isLoading) {
    return <div className="flex justify-center py-16"><Spinner size="lg" /></div>;
  }

  const members = membersQuery.data ?? [];
  const ownerCount = members.filter((m) => m.role === "OWNER").length;
  const currentUserId = profileQuery.data?.id ?? "";
  const currentMember = members.find((m) => m.userId === currentUserId);
  const { isOwner, isOwnerOrAdmin } = getTradieRoleFlags(currentMember?.role, currentMember?.appRole);

  const shellTabs = [
    {
      id: "profile",
      label: t("tradieWeb.settingsProfileTab"),
      content: (
        <div className="space-y-6">
          <UserProfileSettingsSection
            displayName={profileQuery.data?.displayName ?? ""}
            loginEmail={profileQuery.data?.email ?? ""}
            notificationEmail={prefQuery.data?.notificationEmail || profileQuery.data?.email || ""}
            phoneCountryCode={profileQuery.data?.phoneCountryCode ?? "+61"}
            phoneNumber={profileQuery.data?.phoneNumber ?? ""}
            avatarUrl={profileQuery.data?.avatarUrl ?? null}
            timezone={prefQuery.data?.timezone || tenantQuery.data?.timezone || "UTC"}
            language="en"
            showIcons={prefQuery.data?.showIcons ?? true}
            isSaving={updateProfile.isPending || updatePrefs.isPending}
            onSave={async (d) => {
              await updateProfile.mutateAsync({
                displayName: d.displayName,
                notificationEmail: d.notificationEmail,
                phoneCountryCode: d.phoneCountryCode,
                phoneNumber: d.phoneNumber,
                avatarUrl: d.avatarUrl,
              });
              await updatePrefs.mutateAsync({
                timezone: d.timezone,
                language: d.language,
                showIcons: d.showIcons,
              });
            }}
          />
          <NotificationPreferencesView
            emailAddress={prefQuery.data?.notificationEmail || profileQuery.data?.email || ""}
            isSaving={updatePrefs.isPending}
            isSendingTest={sendTestNotif.isPending}
            topics={[
              {
                key: "quote_accepted",
                title: t("tradieWeb.notifTopicQuoteAcceptedTitle"),
                description: t("tradieWeb.notifTopicQuoteAcceptedDesc"),
                emailEnabled: (prefQuery.data?.appId ? (prefQuery.data.appPreferences?.[prefQuery.data.appId]?.quote_accepted_email as boolean | undefined) : undefined) ?? true,
              },
              {
                key: "invoice_paid",
                title: t("tradieWeb.notifTopicInvoicePaidTitle"),
                description: t("tradieWeb.notifTopicInvoicePaidDesc"),
                emailEnabled: (prefQuery.data?.appId ? (prefQuery.data.appPreferences?.[prefQuery.data.appId]?.invoice_paid_email as boolean | undefined) : undefined) ?? true,
              },
              {
                key: "overdue_digest",
                title: t("tradieWeb.notifTopicOverdueTitle"),
                description: t("tradieWeb.notifTopicOverdueDesc"),
                emailEnabled: (prefQuery.data?.appId ? (prefQuery.data.appPreferences?.[prefQuery.data.appId]?.overdue_digest_email as boolean | undefined) : undefined) ?? true,
              },
            ]}
            onToggleTopic={async (topicKey, channel, enabled) => {
              const appId = prefQuery.data?.appId;
              if (!appId) return;
              const existing = prefQuery.data?.appPreferences?.[appId] ?? {};
              await updatePrefs.mutateAsync({
                appPreferences: {
                  [appId]: { ...existing, [`${topicKey}_${channel}`]: enabled },
                },
              });
            }}
            onSendTest={() => void sendTestNotif.mutateAsync({ channel: "email" })}
          />
        </div>
      ),
    },
    {
      id: "business",
      label: t("tradieWeb.settingsBusinessTab"),
      content: (
        <div className="space-y-6">
          <BusinessSettingsTab isOwner={isOwner} isOwnerOrAdmin={isOwnerOrAdmin} />
          {tenantQuery.data && (
            <TenantDetailsSection
              title={t("tradieWeb.settingsBusinessTab")}
              nameLabel={t("tradieWeb.businessLabel")}
              saveLabel={t("common.save")}
              tenantName={tenantQuery.data.name}
              country={tenantQuery.data.country}
              currency={tenantQuery.data.currency}
              timezone={tenantQuery.data.timezone}
              state={tenantQuery.data.state}
              postcode={tenantQuery.data.postcode}
              isOwner={isOwner}
              isSaving={updateTenant.isPending}
              onSave={async (d) => { await updateTenant.mutateAsync(d); }}
            />
          )}
          <TenantMembersSection
            title={t("tradieSetup.teamTitle")}
            members={members.map((m) => ({
              id: m.userId,
              userId: m.userId,
              name: m.displayName || m.email,
              email: m.email,
              role: m.role,
              isOwner: m.role === "OWNER",
              isPending: false,
            }))}
            currentUserId={profileQuery.data?.id ?? ""}
            isOwner={isOwner}
            canManageMembers={isOwnerOrAdmin}
            canEditMember={(m) => isOwner || (isOwnerOrAdmin && m.role !== "OWNER" && m.appRole !== "ADMIN")}
            roleOptions={isOwner ? [{ key: "OWNER", label: "Owner", baseRole: "OWNER" as const }, ...TRADIE_ROLE_OPTIONS] : TRADIE_ROLE_OPTIONS.filter((r) => r.key !== "ADMIN")}
            isInviting={inviteMember.isPending}
            onInvite={async (d) => { await inviteMember.mutateAsync({ email: d.email, role: d.role ?? "MEMBER", appRole: d.appRole ?? undefined }); }}
            onUpdateRole={async (d) => { await updateMemberRole.mutateAsync(d); }}
            onRevokeInvite={async (memberId) => { await revokeInvite.mutateAsync({ memberId }); }}
            onRemoveMember={async (memberId) => { await removeMember.mutateAsync({ memberId }); }}
          />
        </div>
      ),
    },
    ...(isOwner ? [{ id: "billing", label: t("tradieWeb.settingsBillingTab"), content: <BillingSettingsTab /> }] : []),
    {
      id: "account-data",
      label: t("tradieWeb.settingsPrivacyTab"),
      content: (
        <div className="space-y-6">
          <ArchivedItemsSection
            items={[]}
            onRestore={async () => {}}
          />
          <PrivacySettingsTab tenantName={tenantQuery.data?.name ?? ""} isOwner={isOwner} isSoleOwner={isOwner && ownerCount <= 1} />
        </div>
      ),
    },
  ];

  return (
    <PlatformSettingsShell
      title={t("tradieWeb.navSettings")}
      tabs={shellTabs}
      activeTab={tab}
      onTabChange={(id) => setTab(id as TabKey)}
    />
  );
}
