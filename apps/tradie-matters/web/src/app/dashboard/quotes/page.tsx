"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { t } from "@kaesava/i18n";
import { Badge, Button, FilterTabs, formatCurrency, GenericListView, useCurrencyLocale, type GenericListColumn } from "@kaesava/ui/web";
import { trpc } from "../../../lib/trpc";
import { NewQuoteModal } from "./components/NewQuoteModal";

interface QuoteRow {
  id: string;
  quoteNumber: string;
  title: string;
  status: string;
  totalIncTax: string;
  depositAmountDue: string;
}

const QUOTE_STATUSES = [
  { key: "ALL", labelKey: "tradieWeb.allStatuses" },
  { key: "DRAFT", labelKey: "tradieQuotes.statusDraft" },
  { key: "SENT", labelKey: "tradieQuotes.statusSent" },
  { key: "VIEWED", labelKey: "tradieQuotes.statusViewed" },
  { key: "ACCEPTED", labelKey: "tradieQuotes.statusAccepted" },
  { key: "DECLINED", labelKey: "tradieQuotes.statusDeclined" },
] as const;

export default function QuotesPage() {
  const router = useRouter();
  const { currency, locale } = useCurrencyLocale();
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [search, setSearch] = useState("");
  const [createOpen, setCreateOpen] = useState(false);

  const quotesQuery = trpc.quotes.list.useQuery(
    statusFilter === "ALL" ? undefined : { status: statusFilter }
  );

  const filtered = (quotesQuery.data ?? []).filter(
    (q) =>
      !search.trim() ||
      q.quoteNumber.toLowerCase().includes(search.toLowerCase()) ||
      q.title.toLowerCase().includes(search.toLowerCase())
  );

  const columns: GenericListColumn<QuoteRow>[] = [
    { key: "quoteNumber", header: t("tradieWeb.quoteNumberLabel"), sortValue: (q) => q.quoteNumber, render: (q) => <span className="font-mono text-xs font-bold text-[#2563eb]">{q.quoteNumber}</span> },
    { key: "title", header: t("tradieWeb.quoteTitleLabel"), sortValue: (q) => q.title, render: (q) => <span className="font-semibold text-[#1B2B4B]">{q.title}</span> },
    { key: "status", header: t("tradieJobs.statusLabel"), sortValue: (q) => q.status, render: (q) => <Badge variant={q.status === "ACCEPTED" ? "success" : q.status === "DECLINED" ? "danger" : "primary"}>{q.status}</Badge> },
    { key: "total", header: t("tradieWeb.totalIncGstLabel"), align: "right", sortValue: (q) => Number(q.totalIncTax), render: (q) => <span className="font-mono tabular-nums">{formatCurrency(Number(q.totalIncTax), locale, currency)}</span> },
    { key: "deposit", header: t("tradieQuotes.depositRequired"), align: "right", sortValue: (q) => Number(q.depositAmountDue), render: (q) => <span className="font-mono tabular-nums text-slate-500">{Number(q.depositAmountDue) > 0 ? formatCurrency(Number(q.depositAmountDue), locale, currency) : "-"}</span> },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#1B2B4B]">{t("tradieQuotes.title")}</h1>
          <p className="text-sm text-slate-500 mt-1">{t("tradieWeb.quotesSubtitle")}</p>
        </div>
        <Button type="button" onClick={() => setCreateOpen(true)}>
          <Plus className="w-4 h-4" /><span>{t("tradieQuotes.newQuote")}</span>
        </Button>
      </div>

      <GenericListView
        items={filtered as QuoteRow[]}
        columns={columns}
        isLoading={quotesQuery.isLoading}
        toolbarActions={
          <FilterTabs
            value={statusFilter}
            onChange={setStatusFilter}
            options={QUOTE_STATUSES.map((s) => ({ value: s.key, label: t(s.labelKey) }))}
          />
        }
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder={t("tradieWeb.searchQuotesPlaceholder")}
        emptyMessage={t("tradieWeb.noQuotesEmpty")}
        onRowClick={(q) => router.push(`/dashboard/quotes/${q.id}`)}
      />
      <NewQuoteModal isOpen={createOpen} onClose={() => setCreateOpen(false)} />
    </div>
  );
}
