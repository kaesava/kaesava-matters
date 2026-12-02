'use client';

import { useId } from 'react';
import { ChevronDown } from 'lucide-react';
import { FormLabel } from '../FormLabel';
import { FormFieldError } from '../FormFieldError';

export interface SelectOption {
  value: string;
  label: string;
}

export interface GenericSelectFieldProps {
  label?: string;
  value: string;
  onChange: (val: string) => void;
  options: SelectOption[];
  required?: boolean;
  disabled?: boolean;
  error?: string;
  hint?: string;
  id?: string;
  className?: string;
  placeholder?: string;
  size?: 'default' | 'sm';
}

export function GenericSelectField({
  label,
  value,
  onChange,
  options,
  required = false,
  disabled = false,
  error,
  hint,
  id,
  className = '',
  placeholder,
  size = 'default',
}: GenericSelectFieldProps) {
  const generatedId = useId();
  const selectId = id || generatedId;
  const sizeClass =
    size === 'sm'
      ? 'h-10 pl-3.5 pr-9 text-xs font-semibold'
      : 'h-[46px] pl-4 pr-10 text-sm font-medium';

  return (
    <div className={`w-full ${className}`}>
      {label && (
        <FormLabel htmlFor={selectId} required={required}>
          {label}
        </FormLabel>
      )}
      {hint && <p className="text-xs text-slate-500 mb-1.5 font-medium">{hint}</p>}
      <div className="relative">
        <select
          id={selectId}
          disabled={disabled}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className={`w-full appearance-none rounded-xl border border-slate-200/90 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 shadow-2xs hover:border-slate-300 dark:hover:border-slate-600 focus:outline-none focus:ring-2 focus:ring-[#2563eb]/20 focus:border-[#2563eb] transition-all cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed disabled:bg-slate-100 ${sizeClass}`}
        >
          {placeholder && <option value="">{placeholder}</option>}
          {options.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
        <ChevronDown className="w-4 h-4 text-slate-400 pointer-events-none absolute right-3 top-1/2 -translate-y-1/2" />
      </div>
      <FormFieldError error={error} />
    </div>
  );
}
