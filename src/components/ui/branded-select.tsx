"use client";

import * as React from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

export interface BrandedSelectOption {
  value: string;
  label: string;
}

interface BrandedSelectProps {
  id?: string;
  name?: string;
  label: string;
  value: string;
  options: BrandedSelectOption[];
  onChange: (value: string) => void;
  className?: string;
  showLabel?: boolean;
}

/**
 * Accessible native <select> styled via CSS `appearance: base-select`
 * (top-layer picker in supporting browsers, clean cross-browser alignment fallback).
 */
export function BrandedSelect({
  id,
  name,
  label,
  value,
  options,
  onChange,
  className,
  showLabel = false,
}: BrandedSelectProps) {
  const autoId = React.useId();
  const selectId = id || autoId;

  return (
    <div className={cn("inline-flex items-center gap-2 min-w-0", className)}>
      <label
        htmlFor={selectId}
        className={showLabel ? "text-xs font-medium text-muted-foreground shrink-0" : "sr-only"}
      >
        {label}
      </label>
      <div className="relative inline-flex items-center w-full">
        <select
          id={selectId}
          name={name || selectId}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="cineaste-select w-full appearance-none font-medium pr-8"
        >
          {options.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
        <ChevronDown
          aria-hidden="true"
          className="pointer-events-none absolute right-2.5 w-3.5 h-3.5 text-muted-foreground"
        />
      </div>
    </div>
  );
}
