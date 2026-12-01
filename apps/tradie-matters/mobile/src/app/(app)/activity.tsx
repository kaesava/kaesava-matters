import React, { useMemo, useState } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { t } from "@kaesava/i18n";
import { exportCsvFile, MobileButton, MobilePaginationBar, useMobileToast } from "@kaesava/ui/mobile";
import type { ActivityCategory, ActivityItem } from "@tradie-matters/capability-operations";
import { ActivityCard } from "../../components/activity/ActivityCard";
import { ActivityDetailSheet } from "../../components/activity/ActivityDetailSheet";
import { ActivityFilterBar } from "../../components/activity/ActivityFilterBar";
import { ActivitySummaryStrip } from "../../components/activity/ActivitySummaryStrip";
import { buildMobileActivityCsv, resolveMobileDateRange, type MobileDatePreset } from "../../components/activity/activityMobileHelpers";
import { TradieWorkspaceShell } from "../../components/TradieWorkspaceShell";
import { authClient } from "../../lib/auth";
import { trpc } from "../../lib/trpc";

export default function ActivityScreen() {
  const router = useRouter();
  const toast = useMobileToast();
  const utils = trpc.useUtils();
  const { data: session } = authClient.useSession();
  const [category, setCategory] = useState<ActivityCategory>("ALL");
  const [datePreset, setDatePreset] = useState<MobileDatePreset>("LAST_30");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<ActivityItem | null>(null);

  const dateRange = useMemo(() => resolveMobileDateRange(datePreset), [datePreset]);
  const exportInput = useMemo(() => ({
    category,
    search: search.trim() || undefined,
    dateFrom: dateRange.dateFrom,
    dateTo: dateRange.dateTo,
    sortDir: "desc" as const,
  }), [category, search, dateRange]);
  const queryInput = useMemo(() => ({ ...exportInput, page, pageSize: 25 }), [exportInput, page]);

  const activityQuery = trpc.activity.list.useQuery(queryInput, { enabled: !!session?.user });
  const data = activityQuery.data;

  const handleExportCsv = async () => {
    const rows = await utils.activity.exportRows.fetch(exportInput);
    const ok = await exportCsvFile({
      filename: "tradie-activity.csv",
      csvContent: buildMobileActivityCsv(rows),
      dialogTitle: t("tradiePulse.activityTitle"),
    });
    if (ok) toast.success(t("tradieMobile.csvExportedToast"));
  };

  return (
    <TradieWorkspaceShell title={t("tradiePulse.activityTitle")} showBack onBackPress={() => router.back()}>
      <View style={styles.container}>
        <ActivitySummaryStrip summary={data?.summary} />
        <ActivityFilterBar
          category={category} onCategoryChange={(c) => { setCategory(c); setPage(1); }}
          datePreset={datePreset} onDatePresetChange={(d) => { setDatePreset(d); setPage(1); }}
          search={search} onSearchChange={(s) => { setSearch(s); setPage(1); }}
          hasActiveFilters={category !== "ALL" || datePreset !== "LAST_30" || !!search}
          onClear={() => { setCategory("ALL"); setDatePreset("LAST_30"); setSearch(""); setPage(1); }}
        />
        <MobileButton title={t("tradieMobile.exportCsvAction")} variant="secondary" disabled={(data?.total ?? 0) === 0} onPress={() => void handleExportCsv()} />
        {activityQuery.isLoading ? (
          <ActivityIndicator size="small" color="#2563EB" />
        ) : (data?.items.length ?? 0) === 0 ? (
          <Text style={styles.empty}>{t("tradiePulse.activityEmptyFiltered")}</Text>
        ) : (
          <View style={styles.list}>
            {data?.items.map((item) => <ActivityCard key={item.id} item={item} onPress={setSelected} />)}
          </View>
        )}
        {(data?.total ?? 0) >= 5 && (
          <MobilePaginationBar
            page={page}
            totalPages={Math.max(1, Math.ceil((data?.total ?? 0) / 25))}
            totalItems={data?.total ?? 0}
            pageSize={25}
            onPageChange={setPage}
            onPageSizeChange={() => {}}
          />
        )}
      </View>
      <ActivityDetailSheet item={selected} onClose={() => setSelected(null)} />
    </TradieWorkspaceShell>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 12, paddingBottom: 32 },
  list: { gap: 10 },
  empty: { fontSize: 13, color: "#64748B", textAlign: "center", paddingVertical: 24 },
});
