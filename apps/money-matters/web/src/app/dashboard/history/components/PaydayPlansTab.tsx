import React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BarChart3 } from "lucide-react";
import { t } from "@kaesava/i18n";
import {
  SearchInput,
  GenericSelectField,
  PaginationBar,
  ResizableTh,
  SkeletonTable,
  RecordFilterBadge,
} from "@kaesava/ui/web";
import { SlideOverPaydayPlanDrawer } from "../../../../components/web/SlideOverPaydayPlanDrawer";
import { useHistoryPaydayData } from "../hooks/useHistoryPaydayData";
import { useAppFeatures } from "../../../../hooks/useAppFeatures";

interface PaydayPlansTabProps {
  bankAccounts: Array<{ id: string; name: string }>;
  bankAccountIdParam?: string;
  isActive: boolean;
}

export function PaydayPlansTab({
  bankAccounts,
  bankAccountIdParam = "",
  isActive,
}: PaydayPlansTabProps) {
  const router = useRouter();
  const { hasReports } = useAppFeatures();

  const {
    planSearchQuery,
    setPlanSearchQuery,
    selectedBankFilter,
    setSelectedBankFilter,
    planSortColumn,
    planSortDirection,
    handlePlanSort,
    planPage,
    setPlanPage,
    planPageSize,
    setPlanPageSize,
    activePlanForDrawer,
    setActivePlanForDrawer,
    planWidths,
    onPlanMouseDown,
    paydayPlansQuery,
    uniqueBankAccounts,
    matchedBankAccount,
    sortedPaydayPlans,
    paginatedPaydayPlans,
    planTotalPages,
    handleExportAuditCSV,
    fmt,
    fmtDate,
  } = useHistoryPaydayData({
    bankAccounts,
    bankAccountIdParam,
    isActive,
  });

  return (
    <div className="space-y-6">
      {/* Controls Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 p-2.5 bg-slate-50/70 dark:bg-slate-900/50 border border-slate-200/80 dark:border-slate-800 rounded-2xl">
        <SearchInput
          value={planSearchQuery}
          onChange={setPlanSearchQuery}
          placeholder={t("history.searchPaydaysPlaceholder")}
          className="min-w-0"
        />

        <div className="flex flex-wrap sm:flex-nowrap items-center justify-end gap-2 shrink-0">
          <div className="w-full sm:w-48 shrink-0">
            <GenericSelectField
              size="sm"
              aria-label={t("history.filterByBank")}
              value={selectedBankFilter}
              onChange={setSelectedBankFilter}
              options={[
                { value: "ALL", label: t("history.allBanks") },
                ...uniqueBankAccounts.map((bName) => ({ value: bName, label: bName })),
              ]}
            />
          </div>

          {hasReports && (
            <Link
              href="/dashboard/reports?tab=payday-plans"
              className="h-10 px-3.5 rounded-xl text-xs font-bold bg-white text-slate-700 hover:bg-slate-50 border border-slate-200/90 transition-all flex items-center gap-1.5 shadow-2xs whitespace-nowrap"
            >
              <BarChart3 className="w-3.5 h-3.5 text-[#2563eb]" />
              <span>{t("history.viewReports")}</span>
            </Link>
          )}

          <button
            type="button"
            onClick={handleExportAuditCSV}
            disabled={sortedPaydayPlans.length === 0}
            className="h-10 px-4 rounded-xl text-xs font-bold bg-white text-slate-700 hover:bg-slate-50 border border-slate-200/90 transition-all flex items-center gap-1.5 shadow-2xs disabled:opacity-50 cursor-pointer whitespace-nowrap"
          >
            <span>{t("history.exportAuditCSV")}</span>
          </button>
        </div>
      </div>

      {bankAccountIdParam && (
        <div className="flex items-center gap-3 flex-wrap">
          <RecordFilterBadge
            label={
              matchedBankAccount
                ? t("history.filteredToAccount", { name: matchedBankAccount.name })
                : t("history.filterItemUnavailable")
            }
            onClear={() => {
              const url = new URL(window.location.href);
              url.searchParams.delete("bankAccountId");
              url.searchParams.delete("id");
              router.push(
                url.pathname +
                  (url.searchParams.toString() ? `?${url.searchParams.toString()}` : "")
              );
            }}
          />
          {Boolean(bankAccountIdParam && !matchedBankAccount) && (
            <span className="text-xs text-amber-700 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-lg font-medium">
              {t("bankAccounts.itemNotFoundOrArchived")}
            </span>
          )}
        </div>
      )}

      {/* Payday Allocations Table */}
      <div className="bg-white rounded-2xl border border-zinc-200/80 shadow-sm overflow-hidden">
        {paydayPlansQuery.isLoading ? (
          <SkeletonTable cols={6} rows={planPageSize} />
        ) : sortedPaydayPlans.length === 0 ? (
          <div className="p-12 text-center text-xs text-zinc-400 font-semibold">
            {t("history.noPaydaysFound")}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/80 border-b border-zinc-200/80 text-[11px] font-bold text-zinc-400 uppercase tracking-wider">
                  <ResizableTh
                    width={planWidths.splitDate}
                    onResizeMouseDown={(e: React.MouseEvent) => onPlanMouseDown("splitDate", e)}
                    className="py-3 px-4 text-center cursor-pointer hover:bg-slate-100"
                    onClick={() => handlePlanSort("createdAt")}
                  >
                    <div className="flex items-center justify-center gap-1">
                      <span>{t("tables.incomeSplitDateUpper")}</span>
                      {planSortColumn === "createdAt" && (
                        <span>{planSortDirection === "asc" ? "↑" : "↓"}</span>
                      )}
                    </div>
                  </ResizableTh>

                  <ResizableTh
                    width={planWidths.incomeDate}
                    onResizeMouseDown={(e: React.MouseEvent) => onPlanMouseDown("incomeDate", e)}
                    className="py-3 px-4 text-center cursor-pointer hover:bg-slate-100"
                    onClick={() => handlePlanSort("expectedDate")}
                  >
                    <div className="flex items-center justify-center gap-1">
                      <span>{t("tables.incomeDateUpper")}</span>
                      {planSortColumn === "expectedDate" && (
                        <span>{planSortDirection === "asc" ? "↑" : "↓"}</span>
                      )}
                    </div>
                  </ResizableTh>

                  <ResizableTh
                    width={planWidths.incomeName}
                    onResizeMouseDown={(e: React.MouseEvent) => onPlanMouseDown("incomeName", e)}
                    className="py-3 px-4 text-left cursor-pointer hover:bg-slate-100"
                    onClick={() => handlePlanSort("incomeName")}
                  >
                    <div className="flex items-center gap-1">
                      <span>{t("common.income")}</span>
                      {planSortColumn === "incomeName" && (
                        <span>{planSortDirection === "asc" ? "↑" : "↓"}</span>
                      )}
                    </div>
                  </ResizableTh>

                  <ResizableTh
                    width={planWidths.receivingAccount}
                    onResizeMouseDown={(e: React.MouseEvent) =>
                      onPlanMouseDown("receivingAccount", e)
                    }
                    className="py-3 px-4 text-left cursor-pointer hover:bg-slate-100"
                    onClick={() => handlePlanSort("receivingAccount")}
                  >
                    <div className="flex items-center gap-1">
                      <span>{t("tables.bankAccount")}</span>
                      {planSortColumn === "receivingAccount" && (
                        <span>{planSortDirection === "asc" ? "↑" : "↓"}</span>
                      )}
                    </div>
                  </ResizableTh>

                  <ResizableTh
                    width={planWidths.amount}
                    onResizeMouseDown={(e: React.MouseEvent) => onPlanMouseDown("amount", e)}
                    className="py-3 px-4 text-right cursor-pointer hover:bg-slate-100"
                    onClick={() => handlePlanSort("amount")}
                  >
                    <div className="flex items-center justify-end gap-1">
                      <span>{t("tables.totalAmount")}</span>
                      {planSortColumn === "amount" && (
                        <span>{planSortDirection === "asc" ? "↑" : "↓"}</span>
                      )}
                    </div>
                  </ResizableTh>

                  <th className="py-3 px-4 text-center font-bold text-zinc-400 uppercase tracking-wider text-[11px] w-24">
                    <span>{t("tables.details")}</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 text-xs">
                {paginatedPaydayPlans.map((plan) => (
                  <tr key={plan.id} className="hover:bg-slate-50/50 transition-colors">
                    <td className="py-3 px-4 text-center font-mono text-zinc-500">
                      {fmtDate(plan.createdAt)}
                    </td>
                    <td className="py-3 px-4 text-center font-mono text-zinc-500">
                      {fmtDate(plan.expectedDate || plan.createdAt)}
                    </td>
                    <td className="py-3 px-4 text-left font-semibold text-[#1B2B4B] dark:text-white">
                      <span>{plan.incomeName || t("paydayDrawer.incomeDepositDefault")}</span>
                    </td>
                    <td className="py-3 px-4 text-left font-semibold">
                      <Link
                        href={
                          plan.receivingAccountId
                            ? `/dashboard/bank-accounts?id=${plan.receivingAccountId}`
                            : "/dashboard/bank-accounts"
                        }
                        className="text-[#2563eb] hover:underline inline-flex items-center gap-0.5"
                      >
                        <span>{plan.receivingAccountName || t("paydayDrawer.mainAccountDefault")}</span>
                        <span className="text-[10px] text-blue-400">↗</span>
                      </Link>
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                      +{fmt(plan.totalIncomeAmount)}
                    </td>
                    <td className="py-3 px-4 text-center">
                      <button
                        type="button"
                        onClick={() => setActivePlanForDrawer(plan)}
                        className="font-bold text-[#2563eb] hover:underline inline-flex items-center text-xs cursor-pointer"
                      >
                        <span>{t("tables.details")}</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {sortedPaydayPlans.length >= 5 && (
        <PaginationBar
          page={planPage}
          totalPages={planTotalPages}
          pageSize={planPageSize}
          totalItems={sortedPaydayPlans.length}
          pageSizeOptions={[10, 25, 50]}
          onPageChange={setPlanPage}
          onPageSizeChange={(newSize) => {
            setPlanPageSize(newSize);
            setPlanPage(1);
          }}
        />
      )}

      <SlideOverPaydayPlanDrawer
        isOpen={Boolean(activePlanForDrawer)}
        onClose={() => setActivePlanForDrawer(null)}
        plan={activePlanForDrawer}
      />
    </div>
  );
}
