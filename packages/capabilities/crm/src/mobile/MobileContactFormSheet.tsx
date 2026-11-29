import React, { useEffect, useState } from "react";
import { View, StyleSheet } from "react-native";
import { t } from "@kaesava/i18n";
import { ChipSelect, FormLabel, MobileButton, MobileInput, MobileModalDialog } from "@kaesava/ui/mobile";
import type { CrmContactItem, CrmUiConfig } from "../ui-contracts.js";
import type { CreateContactInputType, UpdateContactInputType } from "../schemas.js";

export interface MobileContactFormSheetProps {
  visible: boolean;
  onClose: () => void;
  config: CrmUiConfig;
  initial?: CrmContactItem | null;
  isSubmitting?: boolean;
  onCreate: (input: CreateContactInputType) => Promise<void>;
  onUpdate: (input: UpdateContactInputType) => Promise<void>;
}

export function MobileContactFormSheet({
  visible, onClose, config, initial, isSubmitting, onCreate, onUpdate,
}: MobileContactFormSheetProps) {
  const isEdit = Boolean(initial);
  const [name, setName] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [contactType, setContactType] = useState(config.defaultContactType);
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [taxId, setTaxId] = useState("");

  useEffect(() => {
    if (!visible) return;
    setName(initial?.name ?? "");
    setCompanyName(initial?.companyName ?? "");
    setContactType(initial?.contactType ?? config.defaultContactType);
    setEmail(initial?.email ?? "");
    setPhone(initial?.phone ?? initial?.mobile ?? "");
    setTaxId(initial?.taxId ?? "");
  }, [visible, initial, config.defaultContactType]);

  const handleSave = async () => {
    if (!name.trim()) return;
    const payload: CreateContactInputType = {
      name: name.trim(),
      companyName: companyName.trim() || null,
      contactType,
      email: email.trim() || null,
      phone: phone.trim() || null,
      taxId: taxId.trim() || null,
    };
    if (isEdit && initial) await onUpdate({ id: initial.id, ...payload });
    else await onCreate(payload);
    onClose();
  };

  const title = isEdit
    ? `${t("crm.editAction")} ${config.labels.contactSingular}`
    : config.labels.addContactCta;

  return (
    <MobileModalDialog visible={visible} onClose={onClose} title={title}>
      <View style={styles.form}>
        <FormLabel required>{t("crm.nameLabel")}</FormLabel>
        <MobileInput value={name} onChangeText={setName} placeholder={t("crm.nameLabel")} />
        <FormLabel>{t("crm.companyLabel")}</FormLabel>
        <MobileInput value={companyName} onChangeText={setCompanyName} placeholder={t("crm.companyLabel")} />
        <FormLabel>{t("crm.typeLabel")}</FormLabel>
        <ChipSelect
          value={contactType}
          onChange={setContactType}
          options={config.contactTypes.map((o) => ({ value: o.value, label: o.label }))}
        />
        <FormLabel>{t("crm.emailLabel")}</FormLabel>
        <MobileInput value={email} onChangeText={setEmail} keyboardType="email-address" placeholder={t("crm.emailLabel")} />
        <FormLabel>{t("crm.phoneLabel")}</FormLabel>
        <MobileInput value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder={t("crm.phoneLabel")} />
        <FormLabel>{config.labels.taxIdLabel}</FormLabel>
        <MobileInput value={taxId} onChangeText={setTaxId} placeholder={config.labels.taxIdLabel} />
        <MobileButton
          title={isEdit ? t("crm.saveAction") : t("crm.createAction")}
          onPress={() => void handleSave()}
          loading={isSubmitting}
          disabled={!name.trim()}
        />
      </View>
    </MobileModalDialog>
  );
}

const styles = StyleSheet.create({
  form: { gap: 10 },
});
