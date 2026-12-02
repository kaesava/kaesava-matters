"use client";

import React from "react";

export interface SearchInputProps {
  value: string;
  onChange: (val: string) => void;
  placeholder?: string;
  className?: string;
  showIcon?: boolean;
  inputRef?: React.RefObject<HTMLInputElement | null>;
  onKeyDown?: React.KeyboardEventHandler<HTMLInputElement>;
  autoFocus?: boolean;
}

export function SearchInput({
  value,
  onChange,
  placeholder = "Search...",
  className = "",
  showIcon = true,
  inputRef,
  onKeyDown,
  autoFocus = false,
}: SearchInputProps) {
  const internalRef = React.useRef<HTMLInputElement>(null);
  const actualRef = inputRef || internalRef;

  React.useEffect(() => {
    if (value && actualRef.current && autoFocus) {
      actualRef.current.focus();
      actualRef.current.select();
    }
  }, [value, autoFocus]);

  return (
    <div className={`relative flex-1 ${className}`}>
      {showIcon && (
        <div className="absolute inset-y-0 left-0 w-10 flex items-center justify-center pointer-events-none text-zinc-400">
          <svg
            className="w-4 h-4"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
            />
          </svg>
        </div>
      )}
      <input
        ref={actualRef}
        type="text"
        data-search-input="true"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={onKeyDown}
        autoFocus={autoFocus}
        placeholder={placeholder}
        className={`w-full h-10 ${
          showIcon ? "pl-10" : "pl-3.5"
        } pr-10 text-base md:text-xs font-semibold rounded-xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-700 shadow-2xs hover:border-slate-300 dark:hover:border-slate-600 focus:outline-none focus:ring-2 focus:ring-[#2563eb]/20 focus:border-[#2563eb] transition-all text-slate-900 dark:text-slate-100 placeholder-slate-400`}
      />
      {value.trim().length > 0 ? (
        <button
          type="button"
          onClick={() => onChange("")}
          className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-600 text-xs font-bold px-1.5 py-0.5 rounded bg-zinc-100 hover:bg-zinc-200 transition-colors cursor-pointer"
          title="Clear search"
          aria-label="Clear search"
        >
          ✕
        </button>
      ) : (
        <kbd className="hidden sm:inline-block absolute right-3.5 top-1/2 -translate-y-1/2 text-[10px] font-mono text-zinc-400 border border-zinc-200 dark:border-zinc-700 rounded px-1.5 py-0.5 pointer-events-none select-none">
          /
        </kbd>
      )}
    </div>
  );
}
