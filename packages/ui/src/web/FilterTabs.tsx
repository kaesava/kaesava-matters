"use client";

import React from "react";

export interface FilterTabOption {
  value: string;
  label: string;
}

export interface FilterTabsProps {
  options: readonly FilterTabOption[];
  value: string;
  onChange: (value: string) => void;
  size?: "sm" | "md";
  className?: string;
}

export function FilterTabs({
  options,
  value,
  onChange,
  size = "sm",
  className = "",
}: FilterTabsProps) {
  const padClass = size === "sm" ? "px-3 py-1.5 text-xs" : "px-3.5 py-2 text-sm";

  return (
    <div
      role="tablist"
      className={`inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/80 ${className}`}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(opt.value)}
            className={`${padClass} rounded-lg font-bold transition-all whitespace-nowrap ${
              active
                ? "bg-white dark:bg-slate-900 text-[#1B2B4B] dark:text-slate-100 shadow-xs"
                : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
