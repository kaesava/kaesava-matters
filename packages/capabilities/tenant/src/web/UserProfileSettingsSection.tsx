"use client";

import React, { useId, useState } from "react";
import { Mail, Phone, User } from "lucide-react";
import { t } from "@kaesava/i18n";
import { COMMON_TIMEZONES } from "@kaesava/types";
import { AvatarCropModal, ConfirmDialog, InfoTooltip } from "@kaesava/ui/web";
import type { UserProfileSettingsProps } from "../ui-contracts.js";

export function UserProfileSettingsSection({
  displayName: initialName,
  loginEmail,
  notificationEmail: initialNotifEmail,
  phoneCountryCode: initialPhoneCode = "+61",
  phoneNumber: initialPhone = "",
  avatarUrl: initialAvatarUrl = null,
  timezone: initialTimezone = "UTC",
  language: initialLanguage = "en",
  showIcons: initialShowIcons = true,
  isSaving = false,
  onSave,
}: UserProfileSettingsProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [showDiscard, setShowDiscard] = useState(false);
  const [cropperOpen, setCropperOpen] = useState(false);
  const [rawImageSrc, setRawImageSrc] = useState<string | null>(null);
  const [displayName, setDisplayName] = useState(initialName);
  const [notificationEmail, setNotificationEmail] = useState(initialNotifEmail);
  const [phoneCountryCode, setPhoneCountryCode] = useState(initialPhoneCode);
  const [phoneNumber, setPhoneNumber] = useState(initialPhone);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(initialAvatarUrl);
  const [timezone, setTimezone] = useState(initialTimezone);
  const [language, setLanguage] = useState<"en">(initialLanguage);
  const [showIcons, setShowIcons] = useState(initialShowIcons);

  const nameId = useId();
  const loginId = useId();
  const notifId = useId();
  const phoneId = useId();
  const tzId = useId();
  const langId = useId();
  const iconsId = useId();

  const isDirty =
    displayName !== initialName ||
    notificationEmail !== initialNotifEmail ||
    phoneCountryCode !== initialPhoneCode ||
    phoneNumber !== initialPhone ||
    avatarUrl !== initialAvatarUrl ||
    timezone !== initialTimezone ||
    language !== initialLanguage ||
    showIcons !== initialShowIcons;
  const isValid = displayName.trim().length > 0 && notificationEmail.includes("@");

  function resetDraft() {
    setDisplayName(initialName);
    setNotificationEmail(initialNotifEmail);
    setPhoneCountryCode(initialPhoneCode);
    setPhoneNumber(initialPhone);
    setAvatarUrl(initialAvatarUrl);
    setTimezone(initialTimezone);
    setLanguage(initialLanguage);
    setShowIcons(initialShowIcons);
  }

  function handleAvatarFileSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setRawImageSrc(reader.result);
        setCropperOpen(true);
      }
    };
    reader.readAsDataURL(file);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!isValid || isSaving) return;
    await onSave({
      displayName: displayName.trim(),
      notificationEmail: notificationEmail.trim(),
      phoneCountryCode: phoneCountryCode.trim() || undefined,
      phoneNumber: phoneNumber.trim() || undefined,
      avatarUrl,
      timezone: timezone.trim() || undefined,
      language,
      showIcons,
    });
    setIsEditing(false);
  }

  if (!isEditing) {
    return (
      <div className="p-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xs space-y-6">
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-5">
          <div className="flex items-center gap-4">
            {avatarUrl ? (
              <img src={avatarUrl} alt={displayName} className="w-14 h-14 rounded-full object-cover border-2 border-[#2563eb]" />
            ) : (
              <div className="w-14 h-14 rounded-full bg-[#1B2B4B] flex items-center justify-center text-white">
                <User className="w-7 h-7" />
              </div>
            )}
            <div>
              <h2 className="text-base font-extrabold text-[#1B2B4B] dark:text-slate-100">{displayName || t("common.user")}</h2>
              <p className="text-xs text-slate-500">{loginEmail}</p>
            </div>
          </div>
          <button type="button" onClick={() => setIsEditing(true)} className="h-9 rounded-lg border border-slate-300 dark:border-slate-700 px-3.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">{t("common.edit")}</button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="p-3.5 bg-slate-50/70 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700 rounded-xl flex flex-col gap-1">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">{t("settings.loginEmailLabel")}</span>
            {loginEmail ? <a href={`mailto:${loginEmail}`} className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2563eb] hover:underline"><Mail className="w-3.5 h-3.5" />{loginEmail}</a> : <span className="text-xs font-semibold">—</span>}
          </div>
          <div className="p-3.5 bg-slate-50/70 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700 rounded-xl flex flex-col gap-1">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">{t("settings.notificationEmailLabel")}</span>
            {notificationEmail ? <a href={`mailto:${notificationEmail}`} className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2563eb] hover:underline"><Mail className="w-3.5 h-3.5" />{notificationEmail}</a> : <span className="text-xs font-semibold">—</span>}
          </div>
          <div className="p-3.5 bg-slate-50/70 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700 rounded-xl flex flex-col gap-1">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">{t("settings.phoneNumberLabel")}</span>
            {phoneNumber ? <a href={`tel:${phoneCountryCode}${phoneNumber}`} className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2563eb] hover:underline"><Phone className="w-3.5 h-3.5" />{phoneCountryCode} {phoneNumber}</a> : <span className="text-xs font-semibold">—</span>}
          </div>
          <div className="p-3.5 bg-slate-50/70 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700 rounded-xl flex flex-col gap-1">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">{t("settings.timezone")}</span>
            <span className="text-xs font-semibold text-[#1B2B4B] dark:text-slate-100">{timezone}</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <>
      <AvatarCropModal
        isOpen={cropperOpen}
        imageSrc={rawImageSrc}
        onClose={() => setCropperOpen(false)}
        onCropSave={(cropped) => setAvatarUrl(cropped)}
        onDeleteAvatar={() => setAvatarUrl(null)}
      />
      <form onSubmit={handleSubmit} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">{t("settings.myDetailsTitle")}</h2>
          <label className="cursor-pointer text-xs font-semibold text-[#2563eb] hover:underline">
            {t("settings.changePhoto")}
            <input type="file" accept="image/*" onChange={handleAvatarFileSelected} className="hidden" />
          </label>
        </div>
        <div>
          <label htmlFor={nameId} className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">{t("common.name")}</label>
          <input id={nameId} value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder={t("settings.displayNamePlaceholder")} className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm dark:border-slate-700 dark:bg-slate-800" autoFocus />
        </div>
        <div>
          <label htmlFor={loginId} className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">{t("settings.loginEmailLabel")}</label>
          <input id={loginId} value={loginEmail} disabled className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm text-slate-500 dark:border-slate-700 dark:bg-slate-800/50" />
        </div>
        <div>
          <label htmlFor={notifId} className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">{t("settings.notificationEmailLabel")}</label>
          <input id={notifId} type="email" value={notificationEmail} onChange={(e) => setNotificationEmail(e.target.value)} className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm dark:border-slate-700 dark:bg-slate-800" />
          <p className="mt-1 text-xs text-slate-500">{t("settings.notificationEmailHint")}</p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor={phoneId} className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">{t("settings.phoneNumberLabel")}</label>
            <div className="flex gap-2">
              <input value={phoneCountryCode} onChange={(e) => setPhoneCountryCode(e.target.value)} className="h-10 w-20 rounded-lg border border-slate-300 px-2.5 text-sm dark:border-slate-700 dark:bg-slate-800" aria-label={t("settings.phoneNumberLabel")} />
              <input id={phoneId} value={phoneNumber} onChange={(e) => setPhoneNumber(e.target.value)} className="h-10 flex-1 rounded-lg border border-slate-300 px-3 text-sm dark:border-slate-700 dark:bg-slate-800" />
            </div>
          </div>
          <div>
            <label htmlFor={langId} className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">{t("settings.language")}</label>
            <select id={langId} value={language} onChange={(e) => setLanguage(e.target.value as "en")} className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-800">
              <option value="en">English (en)</option>
            </select>
          </div>
        </div>
        <div>
          <label htmlFor={tzId} className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">{t("settings.timezone")}</label>
          <select id={tzId} value={timezone} onChange={(e) => setTimezone(e.target.value)} className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-800">
            {COMMON_TIMEZONES.map((tz) => (
              <option key={tz.value} value={tz.value}>{tz.label}</option>
            ))}
          </select>
        </div>
        <label htmlFor={iconsId} className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
          <input id={iconsId} type="checkbox" checked={showIcons} onChange={(e) => setShowIcons(e.target.checked)} />
          <span>{t("settings.items.showIcons")}</span>
          <InfoTooltip title={t("settings.items.showIcons")} content={t("settings.items.showIconsHint")} />
        </label>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={() => (isDirty ? setShowDiscard(true) : setIsEditing(false))} className="h-10 rounded-lg border border-slate-300 px-4 text-sm font-medium text-slate-700 dark:border-slate-700 dark:text-slate-200">{t("common.cancel")}</button>
          <button type="submit" disabled={!isDirty || !isValid || isSaving} className="h-10 rounded-lg bg-[#2563eb] px-4 text-sm font-semibold text-white disabled:opacity-50">{isSaving ? t("common.saving") : t("common.save")}</button>
        </div>
      </form>
      <ConfirmDialog
        isOpen={showDiscard}
        title={t("modals.discardChanges.title")}
        description={t("modals.discardChanges.description")}
        confirmLabel={t("modals.discardChanges.discard")}
        cancelLabel={t("common.keepEditing")}
        variant="danger"
        onConfirm={() => { resetDraft(); setShowDiscard(false); setIsEditing(false); }}
        onClose={() => setShowDiscard(false)}
      />
    </>
  );
}
