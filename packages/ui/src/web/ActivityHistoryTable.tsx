"use client";

import React, { useMemo, useState } from "react";
import { ChevronRight } from "lucide-react";
import { t } from "@kaesava/i18n";
import { Badge } from "./Badge";
import { PaginationBar } from "./PaginationBar";
import { SkeletonTable } from "./SkeletonTable";
import { SortHeader } from "./SortHeader";

export interface ActivityHistoryItem {
  id: string;
  actorName: string;
  action: string;
  target?: string | null;
  summary?: string | null;
  timestamp: string;
  badgeVariant?: "primary" | "success" | "danger" | "warning";
}

export interface ActivityHistoryTableProps {
  items: readonly ActivityHistoryItem[];
  isLoading?: boolean;
  emptyMessage?: string;
  headers?: { actor?: string; action?: string; target?: string; timestamp?: string };
  formatTimestamp?: (iso: string) => string;
  onRowClick?: (item: ActivityHistoryItem) => void;
  page?: number;
  totalPages?: number;
  totalItems?: number;
  pageSize?: number;
  onPageChange?: (page: number) => void;
  onPageSizeChange?: (size: number) => void;
}

export function ActivityHistoryTable({
  items,
  isLoading = false,
  emptyMessage,
  headers,
  formatTimestamp = (iso) => iso,
  onRowClick,
  page = 1,
  totalPages = 1,
  totalItems = items.length,
  pageSize = 20,
  onPageChange,
  onPageSizeChange,
}: ActivityHistoryTableProps) {
  const [sortKey, setSortKey] = useState<string>("timestamp");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");

  const handleSort = (field: string) => {
    if (sortKey === field) {
      setSortDir((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(field);
      setSortDir("asc");
    }
  };

  const sortedItems = useMemo(() => {
    const getVal = (item: ActivityHistoryItem): string => {
      if (sortKey === "actor") return item.actorName;
      if (sortKey === "action") return item.action;
      if (sortKey === "target") return item.summary || item.target || "";
      return item.timestamp;
    };
    return [...items].sort((a, b) => {
      const cmp = getVal(a).localeCompare(getVal(b));
      return sortDir === "asc" ? cmp : -cmp;
    });
  }, [items, sortKey, sortDir]);

  if (isLoading) return <SkeletonTable rows={5} cols={4} />;
  if (items.length === 0) {
    return (
      <div className="ui-card text-center py-8 text-sm text-slate-500">
        {emptyMessage ?? t("settings.workspace.dataExport.activityEmpty")}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-xs uppercase text-slate-500">
            <tr>
              <SortHeader label={headers?.actor ?? t("settings.workspace.dataExport.activityActor")} field="actor" activeField={sortKey} direction={sortDir} onSort={handleSort} />
              <SortHeader label={headers?.action ?? t("settings.workspace.dataExport.activityAction")} field="action" activeField={sortKey} direction={sortDir} onSort={handleSort} />
              <SortHeader label={headers?.target ?? t("settings.workspace.dataExport.activityTarget")} field="target" activeField={sortKey} direction={sortDir} onSort={handleSort} />
              <SortHeader label={headers?.timestamp ?? t("settings.workspace.dataExport.activityTimestamp")} field="timestamp" activeField={sortKey} direction={sortDir} onSort={handleSort} align="center" />
              {onRowClick && <th className="w-8 px-2 py-3" aria-label="Open" />}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {sortedItems.map((item) => (
              <tr
                key={item.id}
                onClick={onRowClick ? () => onRowClick(item) : undefined}
                className={onRowClick ? "hover:bg-slate-50 dark:hover:bg-slate-800/40 cursor-pointer transition-colors" : undefined}
              >
                <td className="px-4 py-3 text-left font-medium text-[#1B2B4B] dark:text-slate-100">{item.actorName}</td>
                <td className="px-4 py-3 text-left"><Badge variant={item.badgeVariant ?? "primary"}>{item.action}</Badge></td>
                <td className="px-4 py-3 text-left text-slate-600 dark:text-slate-300">{item.summary || item.target || "—"}</td>
                <td className="px-4 py-3 text-center text-xs text-slate-500 whitespace-nowrap">{formatTimestamp(item.timestamp)}</td>
                {onRowClick && (
                  <td className="px-2 py-3 text-right text-slate-400">
                    <ChevronRight className="w-4 h-4 inline-block" />
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {totalItems >= 5 && onPageChange && (
        <PaginationBar
          page={page}
          totalPages={totalPages}
          totalItems={totalItems}
          pageSize={pageSize}
          onPageChange={onPageChange}
          onPageSizeChange={onPageSizeChange ?? (() => {})}
        />
      )}
    </div>
  );
}
