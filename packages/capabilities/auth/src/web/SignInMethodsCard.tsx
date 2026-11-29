"use client";

import React, { useState } from "react";
import { t } from "@kaesava/i18n";
import { Button, ConfirmDialog } from "@kaesava/ui/web";

export interface SignInMethodsCardProps {
  hasPassword: boolean;
  hasGoogle: boolean;
  isLoading?: boolean;
  isLinkingGoogle?: boolean;
  isDisconnectingGoogle?: boolean;
  onOpenPasswordModal: () => void;
  onConnectGoogle: () => void;
  onDisconnectGoogle: () => Promise<void>;
}

export function SignInMethodsCard({
  hasPassword,
  hasGoogle,
  isLoading = false,
  isLinkingGoogle = false,
  isDisconnectingGoogle = false,
  onOpenPasswordModal,
  onConnectGoogle,
  onDisconnectGoogle,
}: SignInMethodsCardProps) {
  const [confirmDisconnect, setConfirmDisconnect] = useState(false);

  return (
    <>
      <div className="p-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xs space-y-4">
        <div className="border-b border-slate-100 dark:border-slate-800 pb-4">
          <h3 className="text-base font-extrabold text-[#1B2B4B] dark:text-slate-100">
            {t("settings.profile.signInMethods.title")}
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            {t("settings.profile.signInMethods.subtitle")}
          </p>
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between gap-4 p-3.5 bg-slate-50/70 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700 rounded-xl">
            <div className="flex flex-col gap-0.5">
              <span className="text-xs font-bold text-[#1B2B4B] dark:text-slate-100">
                {t("settings.profile.signInMethods.emailPasswordLabel")}
              </span>
              {!isLoading && (
                <span className={`text-[11px] font-medium ${hasPassword ? "text-slate-500" : "text-slate-400"}`}>
                  {hasPassword
                    ? t("settings.profile.signInMethods.passwordSet")
                    : t("settings.profile.signInMethods.passwordNotSet")}
                </span>
              )}
            </div>
            <Button variant="secondary" size="sm" disabled={isLoading} onClick={onOpenPasswordModal}>
              {hasPassword
                ? t("settings.profile.signInMethods.changePasswordCta")
                : t("settings.profile.signInMethods.setPasswordCta")}
            </Button>
          </div>

          <div className="p-3.5 bg-slate-50/70 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700 rounded-xl space-y-2">
            <div className="flex items-center justify-between gap-4">
              <div className="flex flex-col gap-0.5">
                <span className="text-xs font-bold text-[#1B2B4B] dark:text-slate-100">
                  {t("settings.profile.signInMethods.googleLabel")}
                </span>
                {!isLoading && (
                  <span className={`text-[11px] font-medium ${hasGoogle ? "text-slate-500" : "text-slate-400"}`}>
                    {hasGoogle
                      ? t("settings.profile.signInMethods.connected")
                      : t("settings.profile.signInMethods.notConnected")}
                  </span>
                )}
              </div>
              {hasGoogle ? (
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={isLoading || !hasPassword || isDisconnectingGoogle}
                  onClick={() => setConfirmDisconnect(true)}
                >
                  {t("settings.profile.signInMethods.disconnectGoogleCta")}
                </Button>
              ) : (
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={isLoading || isLinkingGoogle}
                  loading={isLinkingGoogle}
                  onClick={onConnectGoogle}
                >
                  {t("settings.profile.signInMethods.connectGoogleCta")}
                </Button>
              )}
            </div>
            {!isLoading && hasGoogle && !hasPassword && (
              <p className="text-[11px] text-slate-500">
                {t("settings.profile.signInMethods.setPasswordFirstHint")}
              </p>
            )}
          </div>
        </div>
      </div>

      {confirmDisconnect && (
        <ConfirmDialog
          isOpen={confirmDisconnect}
          title={t("settings.profile.signInMethods.disconnectConfirmTitle")}
          description={t("settings.profile.signInMethods.disconnectConfirmBody")}
          confirmLabel={t("settings.profile.signInMethods.disconnectGoogleCta")}
          cancelLabel={t("common.cancel")}
          variant="danger"
          onConfirm={async () => {
            await onDisconnectGoogle();
            setConfirmDisconnect(false);
          }}
          onClose={() => setConfirmDisconnect(false)}
        />
      )}
    </>
  );
}
