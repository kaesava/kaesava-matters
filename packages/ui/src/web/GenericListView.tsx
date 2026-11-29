"use client";

import React, { useMemo, useState } from "react";
import { ChevronRight } from "lucide-react";
import { t } from "@kaesava/i18n";
import { PaginationBar } from "./PaginationBar";
import { SearchInput } from "./SearchInput";
import { SkeletonTable } from "./SkeletonTable";
import { SortHeader } from "./SortHeader";

export interface GenericListColumn<TItem> {
  key: string;
  header: string;
  align?: "left" | "center" | "right";
  className?: string;
  sortValue?: (item: TItem) => string | number | null | undefined;
  render: (item: TItem) => React.ReactNode;
}

export interface GenericListViewProps<TItem extends { id: string }> {
  items: readonly TItem[];
  columns: readonly GenericListColumn<TItem>[];
  isLoading?: boolean;
  emptyState?: React.ReactNode;
  emptyMessage?: string;
  searchValue?: string;
  onSearchChange?: (val: string) => void;
  searchPlaceholder?: string;
  toolbarActions?: React.ReactNode;
  onRowClick?: (item: TItem) => void;
  defaultSort?: { key: string; dir: "asc" | "desc" };
  renderMobileCard?: (item: TItem) => React.ReactNode;
  page?: number;
  totalPages?: number;
  totalItems?: number;
  pageSize?: number;
  onPageChange?: (page: number) => void;
  onPageSizeChange?: (size: number) => void;
}

const ALIGN_CLS = { left: "text-left", center: "text-center", right: "text-right" } as const;

export function GenericListView<TItem extends { id: string }>({
  items, columns, isLoading = false, emptyState, emptyMessage, searchValue, onSearchChange,
  searchPlaceholder, toolbarActions, onRowClick, defaultSort, renderMobileCard, page, totalPages,
  totalItems, pageSize, onPageChange, onPageSizeChange,
}: GenericListViewProps<TItem>) {
  const [sortKey, setSortKey] = useState(defaultSort?.key ?? "");
  const [sortDir, setSortDir] = useState<"asc" | "desc">(defaultSort?.dir ?? "asc");
  const [internalPage, setInternalPage] = useState(1);
  const [internalPageSize, setInternalPageSize] = useState(pageSize ?? 20);

  const handleSort = (field: string) => {
    if (sortKey === field) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(field);
      setSortDir("asc");
    }
    setInternalPage(1);
  };

  const sortedItems = useMemo(() => {
    const col = columns.find((c) => c.key === sortKey);
    if (!col?.sortValue) return items;
    const getVal = col.sortValue;
    return [...items].sort((a, b) => {
      const av = getVal(a);
      const bv = getVal(b);
      if (av == null && bv == null) return 0;
      if (av == null) return 1;
      if (bv == null) return -1;
      const cmp = typeof av === "number" && typeof bv === "number"
        ? av - bv
        : String(av).localeCompare(String(bv), undefined, { numeric: true, sensitivity: "base" });
      return sortDir === "asc" ? cmp : -cmp;
    });
  }, [items, columns, sortKey, sortDir]);

  const isControlledPagination = Boolean(onPageChange);
  const effectivePageSize = isControlledPagination ? (pageSize ?? 20) : internalPageSize;
  const effectiveTotalItems = totalItems ?? sortedItems.length;
  const effectiveTotalPages = isControlledPagination
    ? (totalPages ?? 1)
    : Math.max(1, Math.ceil(effectiveTotalItems / effectivePageSize));
  const effectivePage = isControlledPagination
    ? (page ?? 1)
    : Math.min(internalPage, effectiveTotalPages);

  const visibleItems = isControlledPagination
    ? sortedItems
    : sortedItems.slice((effectivePage - 1) * effectivePageSize, effectivePage * effectivePageSize);

  return (
    <div className="space-y-4">
      {(onSearchChange || toolbarActions) && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          {onSearchChange ? (
            <SearchInput value={searchValue ?? ""} onChange={onSearchChange} placeholder={searchPlaceholder ?? t("common.searchPlaceholder")} className="max-w-sm" />
          ) : <div />}
          {toolbarActions ? <div className="flex items-center gap-2">{toolbarActions}</div> : null}
        </div>
      )}
      {isLoading ? (
        <SkeletonTable rows={5} cols={Math.max(columns.length, 1)} />
      ) : visibleItems.length === 0 ? (
        emptyState ?? <div className="ui-card text-center py-10 text-sm text-slate-500">{emptyMessage ?? t("common.emptySubtitle")}</div>
      ) : (
        <>
          <div className="md:hidden space-y-2.5">
            {visibleItems.map((item) => {
              if (renderMobileCard) return <React.Fragment key={item.id}>{renderMobileCard(item)}</React.Fragment>;
              const [primaryCol, ...restCols] = columns;
              return (
                <div
                  key={item.id}
                  onClick={onRowClick ? () => onRowClick(item) : undefined}
                  className={`rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2.5 ${onRowClick ? "cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50 active:scale-[0.99] transition-all" : ""}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0 flex-1">{primaryCol?.render(item)}</div>
                    {onRowClick && <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />}
                  </div>
                  {restCols.length > 0 && (
                    <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
                      {restCols.filter((c) => c.header).map((col) => (
                        <div key={col.key} className="min-w-0">
                          <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">{col.header}</span>
                          <div className="mt-0.5 truncate">{col.render(item)}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          <div className="hidden md:block overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-xs uppercase text-slate-500">
                <tr>
                  {columns.map((col) =>
                    col.sortValue ? (
                      <SortHeader
                        key={col.key}
                        label={col.header}
                        field={col.key}
                        activeField={sortKey}
                        direction={sortDir}
                        onSort={handleSort}
                        align={col.align}
                        className={col.className}
                      />
                    ) : (
                      <th key={col.key} className={`px-4 py-3 font-bold ${ALIGN_CLS[col.align ?? "left"]} ${col.className ?? ""}`}>{col.header}</th>
                    )
                  )}
                  {onRowClick && <th className="w-8 px-2 py-3" aria-label="Open" />}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {visibleItems.map((item) => (
                  <tr key={item.id} onClick={onRowClick ? () => onRowClick(item) : undefined} className={onRowClick ? "hover:bg-slate-50 dark:hover:bg-slate-800/40 cursor-pointer transition-colors" : undefined}>
                    {columns.map((col) => (
                      <td key={col.key} className={`px-4 py-3 ${ALIGN_CLS[col.align ?? "left"]} ${col.className ?? ""}`}>{col.render(item)}</td>
                    ))}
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
        </>
      )}
      {effectiveTotalItems >= 5 ? (
        <PaginationBar
          page={effectivePage}
          totalPages={effectiveTotalPages}
          totalItems={effectiveTotalItems}
          pageSize={effectivePageSize}
          onPageChange={onPageChange ?? setInternalPage}
          onPageSizeChange={onPageSizeChange ?? ((s) => { setInternalPageSize(s); setInternalPage(1); })}
        />
      ) : null}
    </div>
  );
}
