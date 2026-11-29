"use client";

import React, { useEffect, useState } from "react";
import { t } from "@kaesava/i18n";
import { Button, FormLabel, GenericSelectField, ModalDialog } from "@kaesava/ui/web";
import type { CrmContactItem, CrmUiConfig } from "../ui-contracts.js";
import type { CreateContactInputType, UpdateContactInputType } from "../schemas.js";

export interface ContactFormModalProps {
  open: boolean;
  onClose: () => void;
  config: CrmUiConfig;
  initial?: CrmContactItem | null;
  isSubmitting?: boolean;
  onCreate: (input: CreateContactInputType) => Promise<void>;
  onUpdate: (input: UpdateContactInputType) => Promise<void>;
  onArchive?: (id: string) => Promise<void>;
}

export function ContactFormModal({
  open, onClose, config, initial, isSubmitting, onCreate, onUpdate, onArchive,
}: ContactFormModalProps) {
  const isEdit = Boolean(initial);
  const [name, setName] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [contactType, setContactType] = useState(config.defaultContactType);
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [taxId, setTaxId] = useState("");
  const [notes, setNotes] = useState("");

  useEffect(() => {
    if (!open) return;
    setName(initial?.name ?? "");
    setCompanyName(initial?.companyName ?? "");
    setContactType(initial?.contactType ?? config.defaultContactType);
    setEmail(initial?.email ?? "");
    setPhone(initial?.phone ?? initial?.mobile ?? "");
    setTaxId(initial?.taxId ?? "");
    setNotes(initial?.notes ?? "");
  }, [open, initial, config.defaultContactType]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const payload: CreateContactInputType = {
      name: name.trim(),
      companyName: companyName.trim() || null,
      contactType,
      email: email.trim() || null,
      phone: phone.trim() || null,
      taxId: taxId.trim() || null,
      notes: notes.trim() || null,
    };
    if (isEdit && initial) await onUpdate({ id: initial.id, ...payload });
    else await onCreate(payload);
    onClose();
  };

  const title = isEdit
    ? `${t("crm.editAction")} ${config.labels.contactSingular}`
    : config.labels.addContactCta;

  return (
    <ModalDialog isOpen={open} onClose={onClose} title={title}>
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        <div>
          <FormLabel required>{t("crm.nameLabel")}</FormLabel>
          <input autoFocus value={name} onChange={(e) => setName(e.target.value)} className="w-full h-10 px-3 rounded-lg border border-slate-200 text-sm" required />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <FormLabel>{t("crm.companyLabel")}</FormLabel>
            <input value={companyName} onChange={(e) => setCompanyName(e.target.value)} className="w-full h-10 px-3 rounded-lg border border-slate-200 text-sm" />
          </div>
          <GenericSelectField
            label={t("crm.typeLabel")}
            value={contactType}
            onChange={setContactType}
            options={config.contactTypes.map((o) => ({ value: o.value, label: o.label }))}
          />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <FormLabel>{t("crm.emailLabel")}</FormLabel>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full h-10 px-3 rounded-lg border border-slate-200 text-sm" />
          </div>
          <div>
            <FormLabel>{t("crm.phoneLabel")}</FormLabel>
            <input value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full h-10 px-3 rounded-lg border border-slate-200 text-sm" />
          </div>
        </div>
        <div>
          <FormLabel>{config.labels.taxIdLabel}</FormLabel>
          <input value={taxId} onChange={(e) => setTaxId(e.target.value)} className="w-full h-10 px-3 rounded-lg border border-slate-200 text-sm" />
        </div>
        <div>
          <FormLabel>{t("crm.notesLabel")}</FormLabel>
          <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} className="w-full p-3 rounded-lg border border-slate-200 text-sm" />
        </div>
        <div className="flex items-center justify-between pt-2">
          <div>
            {isEdit && initial && onArchive ? (
              <button type="button" onClick={() => void onArchive(initial.id).then(onClose)} className="text-xs text-slate-400 hover:text-slate-600">
                {t("crm.archiveAction")}
              </button>
            ) : null}
          </div>
          <div className="flex items-center gap-2">
            <Button type="button" variant="secondary" onClick={onClose}>{t("crm.cancelAction")}</Button>
            <Button type="submit" loading={isSubmitting} disabled={!name.trim()}>
              {isEdit ? t("crm.saveAction") : t("crm.createAction")}
            </Button>
          </div>
        </div>
      </form>
    </ModalDialog>
  );
}
