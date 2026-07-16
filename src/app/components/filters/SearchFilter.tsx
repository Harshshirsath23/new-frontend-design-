"use client";

import { SearchInput } from "../ui/SearchInput";
import { cn } from "../ui/utils";

interface SearchFilterProps {
  value: string;
  onChange: (value: string) => void;
  onClear: () => void;
  placeholder?: string;
}

export function SearchFilter({ value, onChange, onClear, placeholder = "Search employee, code, leave type…" }: SearchFilterProps) {
  return (
    <SearchInput
      value={value}
      onChange={(event) => onChange(event.target.value)}
      onClear={onClear}
      placeholder={placeholder}
      containerClassName={cn(
        "h-auto rounded-xl border-white/10 bg-neutral-950 py-0 shadow-sm dark:bg-neutral-900",
        "focus-within:border-white/20 focus-within:ring-white/10",
      )}
      className="bg-transparent py-3 text-white placeholder:text-neutral-500 dark:placeholder:text-neutral-400"
      aria-label="Search leave requests"
    />
  );
}
