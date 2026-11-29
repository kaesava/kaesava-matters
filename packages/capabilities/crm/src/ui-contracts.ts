import type React from "react";
import type {
  CreateContactInputType,
  CreateSiteInputType,
  UpdateContactInputType,
  UpdateSiteInputType,
} from "./schemas.js";

export interface CrmContactItem {
  id: string;
  name: string;
  companyName: string | null;
  contactType: string;
  email: string | null;
  phone: string | null;
  mobile: string | null;
  taxId: string | null;
  billingAddress: string | null;
  paymentTermsDays: number | null;
  notes: string | null;
}

export interface CrmSiteItem {
  id: string;
  name: string;
  addressLine1: string;
  addressLine2?: string | null;
  suburb: string | null;
  state: string | null;
  postcode: string | null;
  country: string;
  accessNotes: string | null;
  accessCode: string | null;
  siteContactName: string | null;
  siteContactPhone: string | null;
}

export interface CrmContactTypeOption {
  value: string;
  label: string;
}

export interface CrmUiLabels {
  pageTitle: string;
  pageSubtitle: string;
  contactSingular: string;
  contactPlural: string;
  siteSingular: string;
  sitePlural: string;
  taxIdLabel: string;
  accessCodeLabel: string;
  addContactCta: string;
  addSiteCta: string;
  searchPlaceholder: string;
  emptyContacts: string;
  emptySites: string;
}

export interface CrmUiConfig {
  labels: CrmUiLabels;
  contactTypes: readonly CrmContactTypeOption[];
  defaultContactType: string;
  enableSites: boolean;
  renderContactDetailExtra?: (contact: CrmContactItem) => React.ReactNode;
  renderSiteDetailExtra?: (site: CrmSiteItem) => React.ReactNode;
}

export interface CrmWorkspaceData {
  contacts: readonly CrmContactItem[];
  sites: readonly CrmSiteItem[];
  isLoadingContacts?: boolean;
  isLoadingSites?: boolean;
  search: string;
  onSearchChange: (value: string) => void;
  onCreateContact: (input: CreateContactInputType) => Promise<void>;
  onUpdateContact: (input: UpdateContactInputType) => Promise<void>;
  onArchiveContact: (id: string) => Promise<void>;
  onCreateSite?: (input: CreateSiteInputType) => Promise<void>;
  onUpdateSite?: (input: UpdateSiteInputType) => Promise<void>;
  onArchiveSite?: (id: string) => Promise<void>;
  isMutating?: boolean;
}
