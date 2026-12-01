"use client";

import React, { useMemo, useState } from "react";
import { Download } from "lucide-react";
import { t } from "@kaesava/i18n";
import { Button, fmtDateIso, useDateLocale } from "@kaesava/ui/web";
import type { ActivityCategory, ActivityItem, ActivityKind } from "@tradie-matters/capability-operations";
import { trpc } from "../../../lib/trpc";
import { ActivityDetailDrawer } from "./components/ActivityDetailDrawer";
import { ActivityFiltersBar } from "./components/ActivityFiltersBar";
import { ActivitySummaryStrip } from "./components/ActivitySummaryStrip";
import { ActivityTable } from "./components/ActivityTable";
import { buildActivityCsv, resolveDatePresetRange, type DatePreset } from "./components/activityHelpers";

export default function ActivityPage() {
  const { timeZone } = useDateLocale();
  const utils = trpc.useUtils();
  const [category, setCategory] = useState<ActivityCategory>("ALL");
  const [search, setSearch] = useState("");
  const [datePreset, setDatePreset] = useState<DatePreset>("LAST_30");
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");
  const [customerId, setCustomerId] = useState("");
  const [kind, setKind] = useState<ActivityKind | "">("");
  const [page, setPage] = useState(1);
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [selected, setSelected] = useState<ActivityItem | null>(null);

  const dateRange = useMemo(() => resolveDatePresetRange(datePreset, customFrom, customTo), [datePreset, customFrom, customTo]);
  const exportInput = useMemo(() => ({
    category,
    kind: kind || undefined,
    customerId: customerId || undefined,
    search: search.trim() || undefined,
    dateFrom: dateRange.dateFrom,
    dateTo: dateRange.dateTo,
    sortDir,
  }), [category, kind, customerId, search, dateRange, sortDir]);
  const queryInput = useMemo(() => ({ ...exportInput, page, pageSize: 25 }), [exportInput, page]);

  const activityQuery = trpc.activity.list.useQuery(queryInput);
  const data = activityQuery.data;

  const exportCsv = async () => {
    const rows = await utils.activity.exportRows.fetch(exportInput);
    const blob = new Blob([buildActivityCsv(rows)], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `tradie-activity-${fmtDateIso(new Date(), timeZone)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const clearFilters = () => {
    setCategory("ALL"); setSearch(""); setDatePreset("LAST_30"); setCustomFrom(""); setCustomTo(""); setCustomerId(""); setKind(""); setPage(1);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#1B2B4B]">{t("tradiePulse.activityTitle")}</h1>
          <p className="text-sm text-slate-500 mt-1">{t("tradiePulse.activitySubtitle")}</p>
        </div>
        <Button type="button" variant="secondary" disabled={(data?.total ?? 0) === 0} onClick={() => void exportCsv()}>
          <Download className="w-4 h-4" /><span>{t("tradieWeb.exportCsvAction")}</span>
        </Button>
      </div>
      <ActivitySummaryStrip summary={data?.summary} />
      <ActivityFiltersBar
        category={category} onCategoryChange={(c) => { setCategory(c); setPage(1); }}
        search={search} onSearchChange={(s) => { setSearch(s); setPage(1); }}
        datePreset={datePreset} onDatePresetChange={(d) => { setDatePreset(d); setPage(1); }}
        customFrom={customFrom} onCustomFromChange={(v) => { setCustomFrom(v); setPage(1); }}
        customTo={customTo} onCustomToChange={(v) => { setCustomTo(v); setPage(1); }}
        customerId={customerId} onCustomerIdChange={(id) => { setCustomerId(id); setPage(1); }}
        customers={data?.customers ?? []}
        kind={kind} onKindChange={(k) => { setKind(k); setPage(1); }}
        onClear={clearFilters}
        hasActiveFilters={category !== "ALL" || !!search || datePreset !== "LAST_30" || !!customerId || !!kind}
      />
      <ActivityTable
        items={data?.items ?? []} total={data?.total ?? 0} page={page} pageSize={25} isLoading={activityQuery.isLoading}
        sortDir={sortDir} onToggleSort={() => setSortDir((d) => (d === "desc" ? "asc" : "desc"))}
        onPageChange={setPage} onSelectItem={setSelected}
        onFilterCustomer={(id) => { setCustomerId(id); setPage(1); }}
      />
      <ActivityDetailDrawer item={selected} onClose={() => setSelected(null)} />
    </div>
  );
}
