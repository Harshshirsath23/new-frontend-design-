import type { LucideIcon } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../ui/select";
import { cn } from "../../ui/utils";

export type HistoryFilterOption = {
  value: string;
  label: string;
};

type AttendanceHistoryFilterSelectProps = {
  icon: LucideIcon;
  value: string;
  onValueChange: (value: string) => void;
  options: HistoryFilterOption[];
  className?: string;
  "aria-label"?: string;
};

const triggerClassName = cn(
  "flat-input-group h-9 min-w-[8.5rem] sm:min-w-[9rem] gap-2.5 !px-3 !py-0",
  "!border !shadow-none !rounded-[var(--radius-sm)] !bg-card",
  "text-xs font-medium text-foreground dark:text-white",
  "focus:!ring-2 focus:!ring-ring/20 focus:!border-ring",
  "data-[size=sm]:h-9",
  "[&_svg]:size-3.5 [&_svg]:shrink-0 [&_svg]:text-muted-foreground",
  "[background-image:none!important]",
);

export function AttendanceHistoryFilterSelect({
  icon: Icon,
  value,
  onValueChange,
  options,
  className,
  "aria-label": ariaLabel,
}: AttendanceHistoryFilterSelectProps) {
  return (
    <Select value={value} onValueChange={onValueChange}>
      <SelectTrigger size="sm" aria-label={ariaLabel} className={cn(triggerClassName, className)}>
        <Icon aria-hidden />
        <SelectValue className="flex-1 truncate text-left" />
      </SelectTrigger>
      <SelectContent
        position="popper"
        align="start"
        sideOffset={4}
        className="z-[120] min-w-[var(--radix-select-trigger-width)] rounded-lg border border-border bg-card p-1 text-xs shadow-lg"
      >
        {options.map((option) => (
          <SelectItem
            key={option.value}
            value={option.value}
            className="rounded-md py-2 pl-2.5 pr-8 text-xs"
          >
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
