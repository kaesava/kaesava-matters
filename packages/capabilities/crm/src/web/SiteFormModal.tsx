"use client";

import React, { useEffect, useState } from "react";
import { t } from "@kaesava/i18n";
import { Button, FormLabel, ModalDialog } from "@kaesava/ui/web";
import type { CrmSiteItem, CrmUiConfig } from "../ui-contracts.js";
import type { CreateSiteInputType, UpdateSiteInputType } from "../schemas.js";

export interface SiteFormModalProps {
  open: boolean;
  onClose: () => void;
  config: CrmUiConfig;
  initial?: CrmSiteItem | null;
  isSubmitting?: boolean;
  onCreate: (input: CreateSiteInputType) => Promise<void>;
  onUpdate: (input: UpdateSiteInputType) => Promise<void>;
  onArchive?: (id: string) => Promise<void>;
}

export function SiteFormModal({
  open, onClose, config, initial, isSubmitting, onCreate, onUpdate, onArchive,
}: SiteFormModalProps) {
  const isEdit = Boolean(initial);
  const [name, setName] = useState("");
  const [addressLine1, setAddressLine1] = useState("");
  const [suburb, setSuburb] = useState("");
  const [stateVal, setStateVal] = useState("");
  const [postcode, setPostcode] = useState("");
  const [accessCode, setAccessCode] = useState("");
  const [accessNotes, setAccessNotes] = useState("");

  useEffect(() => {
    if (!open) return;
    setName(initial?.name ?? "");
    setAddressLine1(initial?.addressLine1 ?? "");
    setSuburb(initial?.suburb ?? "");
    setStateVal(initial?.state ?? "");
    setPostcode(initial?.postcode ?? "");
    setAccessCode(initial?.accessCode ?? "");
    setAccessNotes(initial?.accessNotes ?? "");
  }, [open, initial]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !addressLine1.trim()) return;
    const payload: CreateSiteInputType = {
      name: name.trim(),
      addressLine1: addressLine1.trim(),
      suburb: suburb.trim() || null,
      state: stateVal.trim() || null,
      postcode: postcode.trim() || null,
      country: initial?.country || "AU",
      accessCode: accessCode.trim() || null,
      accessNotes: accessNotes.trim() || null,
    };
    if (isEdit && initial) await onUpdate({ id: initial.id, ...payload });
    else await onCreate(payload);
    onClose();
  };

  const title = isEdit
    ? `${t("crm.editAction")} ${config.labels.siteSingular}`
    : config.labels.addSiteCta;

  return (
    <ModalDialog isOpen={open} onClose={onClose} title={title}>
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        <div>
          <FormLabel required>{t("crm.nameLabel")}</FormLabel>
          <input autoFocus value={name} onChange={(e) => setName(e.target.value)} className="w-full h-10 px-3 rounded-lg border border-slate-200 text-sm" required />
        </div>
        <div>
          <FormLabel required>{t("crm.addressLine1Label")}</FormLabel>
          <input value={addressLine1} onChange={(e) => setAddressLine1(e.target.value)} className="w-full h-10 px-3 rounded-lg border border-slate-200 text-sm" required />
        </div>
        <div className="grid grid-cols-3 gap-3">
          <div>
            <FormLabel>{t("crm.suburbLabel")}</FormLabel>
            <input value={suburb} onChange={(e) => setSuburb(e.target.value)} className="w-full h-10 px-3 rounded-lg border border-slate-200 text-sm" />
          </div>
          <div>
            <FormLabel>{t("crm.stateLabel")}</FormLabel>
            <input value={stateVal} onChange={(e) => setStateVal(e.target.value)} className="w-full h-10 px-3 rounded-lg border border-slate-200 text-sm" />
          </div>
          <div>
            <FormLabel>{t("crm.postcodeLabel")}</FormLabel>
            <input value={postcode} onChange={(e) => setPostcode(e.target.value)} className="w-full h-10 px-3 rounded-lg border border-slate-200 text-sm" />
          </div>
        </div>
        <div>
          <FormLabel>{config.labels.accessCodeLabel}</FormLabel>
          <input value={accessCode} onChange={(e) => setAccessCode(e.target.value)} className="w-full h-10 px-3 rounded-lg border border-slate-200 text-sm" />
        </div>
        <div>
          <FormLabel>{t("crm.accessNotesLabel")}</FormLabel>
          <textarea value={accessNotes} onChange={(e) => setAccessNotes(e.target.value)} rows={2} className="w-full p-3 rounded-lg border border-slate-200 text-sm" />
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
            <Button type="submit" loading={isSubmitting} disabled={!name.trim() || !addressLine1.trim()}>
              {isEdit ? t("crm.saveAction") : t("crm.createAction")}
            </Button>
          </div>
        </div>
      </form>
    </ModalDialog>
  );
}
