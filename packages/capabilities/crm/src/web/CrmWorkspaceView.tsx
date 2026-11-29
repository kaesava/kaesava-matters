"use client";

import React, { useState } from "react";
import { t } from "@kaesava/i18n";
import { Badge, Button, ModalDialog, SearchInput, SkeletonTable } from "@kaesava/ui/web";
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

      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        {config.enableSites ? (
          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1 self-start">
            <button type="button" onClick={() => setTab("contacts")} className={`px-3 py-1.5 rounded-md text-sm font-medium ${tab === "contacts" ? "bg-[#2563eb] text-white" : "text-slate-600"}`}>
              {config.labels.contactPlural} ({data.contacts.length})
            </button>
            <button type="button" onClick={() => setTab("sites")} className={`px-3 py-1.5 rounded-md text-sm font-medium ${tab === "sites" ? "bg-[#2563eb] text-white" : "text-slate-600"}`}>
              {config.labels.sitePlural} ({data.sites.length})
            </button>
          </div>
        ) : <div />}
        <div className="w-full sm:w-72">
          <SearchInput value={data.search} onChange={data.onSearchChange} placeholder={config.labels.searchPlaceholder} />
        </div>
      </div>

      {tab === "contacts" ? (
        data.isLoadingContacts ? <SkeletonTable rows={5} cols={4} /> : data.contacts.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">{config.labels.emptyContacts}</div>
        ) : (
          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden divide-y divide-slate-100">
            {data.contacts.map((c) => (
              <div key={c.id} className="p-4 flex items-center justify-between gap-4 hover:bg-slate-50 cursor-pointer" onClick={() => setSelectedContact(c)}>
                <div className="min-w-0">
                  <p className="font-semibold text-sm text-[#1B2B4B] truncate">{c.name}</p>
                  <p className="text-xs text-slate-500 truncate">{c.companyName || c.email || c.phone || c.mobile || ""}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Badge variant="primary">{c.contactType}</Badge>
                  <Button type="button" size="sm" variant="secondary" onClick={(e) => { e.stopPropagation(); setEditingContact(c); setContactModalOpen(true); }}>
                    {t("crm.editAction")}
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )
      ) : data.isLoadingSites ? <SkeletonTable rows={5} cols={4} /> : data.sites.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">{config.labels.emptySites}</div>
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden divide-y divide-slate-100">
          {data.sites.map((s) => (
            <div key={s.id} className="p-4 flex items-center justify-between gap-4 hover:bg-slate-50 cursor-pointer" onClick={() => setSelectedSite(s)}>
              <div className="min-w-0">
                <p className="font-semibold text-sm text-[#1B2B4B] truncate">{s.name}</p>
                <p className="text-xs text-slate-500 truncate">{[s.addressLine1, s.suburb, s.state, s.postcode].filter(Boolean).join(", ")}</p>
              </div>
              <Button type="button" size="sm" variant="secondary" onClick={(e) => { e.stopPropagation(); setEditingSite(s); setSiteModalOpen(true); }}>
                {t("crm.editAction")}
              </Button>
            </div>
          ))}
        </div>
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
