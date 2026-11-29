"use client";

import React from "react";
import { SignInMethodsCard } from "@kaesava/capability-auth/web";
import { useSignInMethods } from "./useSignInMethods";
import { AccountPasswordModal } from "./AccountPasswordModal";

export function ProfileSignInMethodsCard() {
  const sm = useSignInMethods();

  return (
    <>
      <SignInMethodsCard
        hasPassword={sm.hasPassword}
        hasGoogle={sm.hasGoogle}
        isLoading={sm.isLoading}
        isLinkingGoogle={sm.isLinkingGoogle}
        isDisconnectingGoogle={sm.isDisconnectingGoogle}
        onOpenPasswordModal={() => sm.setIsPasswordModalOpen(true)}
        onConnectGoogle={() => void sm.handleConnectGoogle()}
        onDisconnectGoogle={sm.handleDisconnectGoogle}
      />
      <AccountPasswordModal
        isOpen={sm.isPasswordModalOpen}
        hasPassword={sm.hasPassword}
        onClose={() => sm.setIsPasswordModalOpen(false)}
      />
    </>
  );
}
