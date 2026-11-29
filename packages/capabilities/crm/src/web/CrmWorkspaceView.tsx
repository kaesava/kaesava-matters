"use client";

import React, { useState } from "react";
import { t } from "@kaesava/i18n";
import { Badge, Button, GenericListView, ModalDialog, Tabs, type GenericListColumn } from "@kaesava/ui/web";
import type { CrmContactItem, CrmSiteItem, CrmUiConfig, CrmWorkspaceData } from "../ui-contracts.js";
import { ContactFormModal } from "./ContactFormModal.js";
import { SiteFormModal } from "./SiteFormModal.js";

export interface CrmWorkspaceViewProps {
  config: CrmUiConfig;
  data: CrmWorkspaceData;
}

export function CrmWorkspaceView({ config, data }: CrmWorkspaceViewProps) {
  const [tab, setTab] = useState<"contacts" | "sites">("contacts");
  const [editingContact, setEditingContact] = useState<CrmContactItem | null>(null);
  const [contactModalOpen, setContactModalOpen] = useState(false);
  const [selectedContact, setSelectedContact] = useState<CrmContactItem | null>(null);
  const [editingSite, setEditingSite] = useState<CrmSiteItem | null>(null);
  const [siteModalOpen, setSiteModalOpen] = useState(false);
  const [selectedSite, setSelectedSite] = useState<CrmSiteItem | null>(null);

  const openNew = () => {
    if (tab === "contacts") {
      setEditingContact(null);
      setContactModalOpen(true);
    } else {
      setEditingSite(null);
      setSiteModalOpen(true);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#1B2B4B] dark:text-slate-100">{config.labels.pageTitle}</h1>
          <p className="text-sm text-slate-500 mt-1">{config.labels.pageSubtitle}</p>
        </div>
        <Button type="button" onClick={openNew}>
          {tab === "contacts" ? config.labels.addContactCta : config.labels.addSiteCta}
        </Button>
      </div>

      {config.enableSites ? (
        <Tabs
          activeTab={tab}
          onChange={(next) => setTab(next as "contacts" | "sites")}
          tabs={[
            { id: "contacts", label: `${config.labels.contactPlural} (${data.contacts.length})` },
            { id: "sites", label: `${config.labels.sitePlural} (${data.sites.length})` },
          ]}
        />
      ) : null}

      {tab === "contacts" ? (
        <GenericListView
          items={data.contacts}
          isLoading={data.isLoadingContacts}
          searchValue={data.search}
          onSearchChange={data.onSearchChange}
          searchPlaceholder={config.labels.searchPlaceholder}
          emptyMessage={config.labels.emptyContacts}
          onRowClick={(c) => setSelectedContact(c)}
          columns={[
            { key: "name", header: t("crm.nameLabel"), sortValue: (c) => c.name, render: (c) => <span className="font-semibold text-[#1B2B4B] dark:text-slate-100">{c.name}</span> },
            { key: "details", header: t("crm.emailLabel"), sortValue: (c) => c.companyName || c.email || c.phone || c.mobile || "", render: (c) => <span className="text-xs text-slate-500">{c.companyName || c.email || c.phone || c.mobile || "-"}</span> },
            { key: "type", header: t("crm.typeLabel"), sortValue: (c) => c.contactType, render: (c) => <Badge variant="primary">{c.contactType}</Badge> },
            { key: "actions", header: "", align: "right", render: (c) => <Button type="button" size="sm" variant="secondary" onClick={(e) => { e.stopPropagation(); setEditingContact(c); setContactModalOpen(true); }}>{t("crm.editAction")}</Button> },
          ] as GenericListColumn<CrmContactItem>[]}
        />
      ) : (
        <GenericListView
          items={data.sites}
          isLoading={data.isLoadingSites}
          searchValue={data.search}
          onSearchChange={data.onSearchChange}
          searchPlaceholder={config.labels.searchPlaceholder}
          emptyMessage={config.labels.emptySites}
          onRowClick={(s) => setSelectedSite(s)}
          columns={[
            { key: "name", header: t("crm.nameLabel"), sortValue: (s) => s.name, render: (s) => <span className="font-semibold text-[#1B2B4B] dark:text-slate-100">{s.name}</span> },
            { key: "address", header: t("crm.addressLabel"), sortValue: (s) => s.addressLine1 || "", render: (s) => <span className="text-xs text-slate-500">{[s.addressLine1, s.suburb, s.state, s.postcode].filter(Boolean).join(", ") || "-"}</span> },
            { key: "actions", header: "", align: "right", render: (s) => <Button type="button" size="sm" variant="secondary" onClick={(e) => { e.stopPropagation(); setEditingSite(s); setSiteModalOpen(true); }}>{t("crm.editAction")}</Button> },
          ] as GenericListColumn<CrmSiteItem>[]}
        />
      )}

      <ContactFormModal open={contactModalOpen} onClose={() => setContactModalOpen(false)} config={config} initial={editingContact} isSubmitting={data.isMutating} onCreate={data.onCreateContact} onUpdate={data.onUpdateContact} onArchive={data.onArchiveContact} />
      {config.enableSites && data.onCreateSite && data.onUpdateSite ? (
        <SiteFormModal open={siteModalOpen} onClose={() => setSiteModalOpen(false)} config={config} initial={editingSite} isSubmitting={data.isMutating} onCreate={data.onCreateSite} onUpdate={data.onUpdateSite} onArchive={data.onArchiveSite} />
      ) : null}
      {selectedContact ? (
        <ModalDialog isOpen={Boolean(selectedContact)} onClose={() => setSelectedContact(null)} title={selectedContact.name}>
          <div className="space-y-3 text-sm">
            {selectedContact.email ? <p>{t("crm.emailLabel")}: {selectedContact.email}</p> : null}
            {selectedContact.phone ? <p>{t("crm.phoneLabel")}: {selectedContact.phone}</p> : null}
            {selectedContact.taxId ? <p>{config.labels.taxIdLabel}: {selectedContact.taxId}</p> : null}
            {config.renderContactDetailExtra?.(selectedContact)}
          </div>
        </ModalDialog>
      ) : null}
      {selectedSite ? (
        <ModalDialog isOpen={Boolean(selectedSite)} onClose={() => setSelectedSite(null)} title={selectedSite.name}>
          <div className="space-y-3 text-sm">
            <p>{[selectedSite.addressLine1, selectedSite.suburb, selectedSite.state, selectedSite.postcode].filter(Boolean).join(", ")}</p>
            {selectedSite.accessCode ? <p>{config.labels.accessCodeLabel}: {selectedSite.accessCode}</p> : null}
            {config.renderSiteDetailExtra?.(selectedSite)}
          </div>
        </ModalDialog>
      ) : null}
    </div>
  );
}
