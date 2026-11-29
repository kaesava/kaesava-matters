"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, Search, X } from "lucide-react";
import { t } from "@kaesava/i18n";

export interface EntityPickerOption {
  value: string;
  label: string;
  subtitle?: string;
  badge?: string;
  meta?: string;
  keywords?: string[];
}

export interface EntityPickerProps {
  value: string;
  onChange: (value: string) => void;
  options: readonly EntityPickerOption[];
  placeholder?: string;
  searchPlaceholder?: string;
  emptyMessage?: string;
  isLoading?: boolean;
  clearable?: boolean;
  disabled?: boolean;
  onSearchChange?: (query: string) => void;
}

export function EntityPicker({
  value,
  onChange,
  options,
  placeholder,
  searchPlaceholder,
  emptyMessage,
  isLoading = false,
  clearable = true,
  disabled = false,
  onSearchChange,
}: EntityPickerProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const selected = useMemo(() => options.find((o) => o.value === value) ?? null, [options, value]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter((o) =>
      o.label.toLowerCase().includes(q) ||
      (o.subtitle?.toLowerCase().includes(q) ?? false) ||
      (o.badge?.toLowerCase().includes(q) ?? false) ||
      (o.keywords?.some((k) => k.toLowerCase().includes(q)) ?? false)
    );
  }, [options, query]);

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, [open]);

  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 0);
    } else {
      setQuery("");
      onSearchChange?.("");
    }
  }, [open, onSearchChange]);

  return (
    <div ref={containerRef} className="relative">
      <div
        role="button"
        tabIndex={disabled ? -1 : 0}
        aria-expanded={open}
        onClick={() => !disabled && setOpen((o) => !o)}
        onKeyDown={(e) => {
          if (!disabled && (e.key === "Enter" || e.key === " ")) {
            e.preventDefault();
            setOpen((o) => !o);
          }
        }}
        className={`h-10 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 flex items-center justify-between gap-2 text-sm transition-colors ${
          disabled ? "opacity-50 cursor-not-allowed" : "cursor-pointer hover:border-slate-300"
        }`}
      >
        <span className={`truncate ${selected ? "font-semibold text-slate-900 dark:text-slate-100" : "text-slate-400"}`}>
          {selected ? selected.label : (placeholder ?? t("common.searchPlaceholder"))}
        </span>
        <div className="flex items-center gap-1 shrink-0">
          {clearable && selected && !disabled && (
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); onChange(""); }}
              className="p-0.5 text-slate-400 hover:text-slate-600 cursor-pointer"
              aria-label={t("common.clear")}
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
          <ChevronDown className={`w-4 h-4 text-slate-400 transition-transform ${open ? "rotate-180" : ""}`} />
        </div>
      </div>

      {open && (
        <div className="absolute left-0 right-0 mt-1.5 z-50 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl overflow-hidden">
          <div className="p-2 border-b border-slate-100 dark:border-slate-800 relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-4.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                onSearchChange?.(e.target.value);
              }}
              placeholder={searchPlaceholder ?? t("common.searchPlaceholder")}
              className="w-full h-9 pl-8 pr-3 rounded-lg bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#2563eb]"
            />
          </div>
          <div className="max-h-60 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
            {isLoading ? (
              <div className="p-4 text-center text-xs text-slate-400">{t("common.loading")}</div>
            ) : filtered.length === 0 ? (
              <div className="p-4 text-center text-xs text-slate-400">{emptyMessage ?? t("common.emptySubtitle")}</div>
            ) : (
              filtered.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => { onChange(opt.value); setOpen(false); }}
                  className={`w-full px-3 py-2.5 text-left flex items-center justify-between gap-2 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer ${
                    opt.value === value ? "bg-blue-50/70 dark:bg-blue-950/30" : ""
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">{opt.label}</div>
                    {opt.subtitle && <div className="text-[11px] text-slate-500 truncate">{opt.subtitle}</div>}
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {opt.badge && (
                      <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[10px] font-bold text-slate-600 dark:text-slate-300">
                        {opt.badge}
                      </span>
                    )}
                    {opt.meta && (
                      <span className="font-mono text-xs font-bold text-[#1B2B4B] dark:text-slate-200">{opt.meta}</span>
                    )}
                  </div>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
