import React, { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { useRouter, type Href } from "expo-router";
import { t } from "@kaesava/i18n";
import {
  ChipSelect,
  MobileButton,
  MobileFormLabel,
  MobileModalDialog,
  SwitchRow,
  useMobileToast,
} from "@kaesava/ui/mobile";
import { trpc } from "../../lib/trpc";

interface ConvertJobInvoiceSheetProps {
  visible: boolean;
  initialJobId?: string;
  onClose: () => void;
}

export function ConvertJobInvoiceSheet({ visible, initialJobId, onClose }: ConvertJobInvoiceSheetProps) {
  const router = useRouter();
  const toast = useMobileToast();
  const utils = trpc.useUtils();
  const [jobId, setJobId] = useState(initialJobId ?? "");
  const [invoiceType, setInvoiceType] = useState<"FINAL" | "DEPOSIT" | "PROGRESS">("FINAL");
  const [sendImmediately, setSendImmediately] = useState(false);
  const [allowCardPayment, setAllowCardPayment] = useState(true);
  const [approveOutstanding, setApproveOutstanding] = useState(true);
  const [includeTM, setIncludeTM] = useState(false);

  const activeJobId = initialJobId || jobId;
  const jobsQuery = trpc.jobs.list.useQuery({ limit: 30 }, { enabled: visible && !initialJobId });
  const previewQuery = trpc.invoices.previewFromJob.useQuery({ jobId: activeJobId }, { enabled: visible && Boolean(activeJobId) });
  const preview = previewQuery.data;

  useEffect(() => {
    if (!preview) return;
    setApproveOutstanding(preview.unapprovedVariations.length > 0);
    setIncludeTM(!preview.acceptedQuote);
  }, [preview]);

  const convertMut = trpc.invoices.convertJob.useMutation({
    onSuccess: (res) => {
      void utils.invoices.invalidate();
      void utils.jobs.invalidate();
      toast.success(t("tradieMobile.invoiceCreatedToast"));
      onClose();
      router.push(`/(app)/invoices/${res.invoice.id}` as Href);
    },
    onError: (err) => toast.error(err.message),
  });

  const approveIds = approveOutstanding && preview ? preview.unapprovedVariations.map((v) => v.id) : [];

  return (
    <MobileModalDialog
      visible={visible}
      onClose={onClose}
      title={t("tradieInvoices.convertJobToInvoice")}
      footer={
        <MobileButton
          title={approveIds.length > 0 ? t("tradieInvoices.approveAllAndCreateAction") : t("tradieInvoices.convertJobToInvoice")}
          loading={convertMut.isPending}
          disabled={!activeJobId || convertMut.isPending}
          onPress={() =>
            convertMut.mutate({
              jobId: activeJobId,
              invoiceType,
              sendImmediately,
              allowCardPayment,
              approveVariationIds: approveIds.length > 0 ? approveIds : undefined,
              includeTimeAndMaterials: includeTM,
            })
          }
        />
      }
    >
      <View style={{ gap: 12 }}>
        {preview ? (
          <View style={{ padding: 12, borderRadius: 12, backgroundColor: "#F8FAFC", borderWidth: 1, borderColor: "#E2E8F0", gap: 6 }}>
            <Text style={{ fontSize: 13, fontWeight: "700", color: "#1B2B4B" }}>{t("tradieInvoices.preInvoiceSummaryTitle")}</Text>
            {preview.acceptedQuote ? <Text style={{ fontSize: 12, color: "#475569" }}>{t("tradieInvoices.acceptedQuoteLabel")}: {preview.acceptedQuote.quoteNumber}</Text> : null}
            {preview.unapprovedVariations.length > 0 ? (
              <SwitchRow
                label={`${t("tradieInvoices.outstandingItemsWarning")} (${preview.unapprovedVariations.length})`}
                value={approveOutstanding}
                onValueChange={setApproveOutstanding}
              />
            ) : null}
            {(preview.unbilledTimeCount > 0 || preview.unbilledMaterialsCount > 0) ? (
              <SwitchRow
                label={t("tradieInvoices.includeTimeAndMaterialsLabel")}
                value={includeTM}
                onValueChange={setIncludeTM}
              />
            ) : null}
          </View>
        ) : null}
        {!initialJobId ? (
          <>
            <MobileFormLabel label={t("tradieMobile.selectJobLabel")} />
            <ChipSelect
              value={jobId}
              onChange={setJobId}
              options={(jobsQuery.data ?? []).map((j) => ({ label: `${j.jobNumber} · ${j.title}`, value: j.id }))}
            />
          </>
        ) : null}
        <MobileFormLabel label={t("tradieInvoices.invoiceTypeLabel")} />
        <ChipSelect
          value={invoiceType}
          onChange={(v) => setInvoiceType(v as "FINAL" | "DEPOSIT" | "PROGRESS")}
          options={[
            { label: "Final", value: "FINAL" },
            { label: "Deposit", value: "DEPOSIT" },
            { label: "Progress", value: "PROGRESS" },
          ]}
        />
        <SwitchRow label={t("tradieMobile.sendImmediatelyLabel")} value={sendImmediately} onValueChange={setSendImmediately} />
        <SwitchRow label={t("tradieMobile.allowCardPaymentLabel")} value={allowCardPayment} onValueChange={setAllowCardPayment} />
      </View>
    </MobileModalDialog>
  );
}
