import { ReactNode } from "react";
import {
  Search,
  RotateCcw,
} from "lucide-react";
import { Input } from "../ui/input";
import { Button } from "../ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../ui/select";
import { cn } from "../ui/utils";

const inputClass =
  "h-8 w-full rounded-xl bg-slate-100/60 dark:bg-slate-800/40 border border-transparent focus:border-primary/20 focus:bg-white dark:focus:bg-slate-800 text-[11px] font-bold shadow-none transition-all duration-200 ease-out";
const selectTriggerClass =
  "h-8 w-full min-w-0 rounded-xl bg-slate-100/60 dark:bg-slate-800/40 border border-transparent text-[11px] font-bold transition-all duration-200 ease-out";

export interface LeaveFilterValues {
  search: string;
  department: string;
  teams: string;
  dateFrom: string;
  dateTo: string;
  leaveType: string;
  status: string;
}

export interface LeaveFilterOptions {
  departments: Array<{ id: string; name: string }>;
  teams: Array<{ id: string; name: string }>;
  leaveTypes: Array<{ code: string; name: string }>;
  statuses: Array<{ value: string; label: string }>;
}

interface LeaveFilterBarProps {
  filters: LeaveFilterValues;
  setFilters: (
    next: LeaveFilterValues | ((prev: LeaveFilterValues) => LeaveFilterValues)
  ) => void;
  options: LeaveFilterOptions;
  onReset?: () => void;
  actionsSlot?: ReactNode;
}

export function LeaveFilterBar({
  filters,
  setFilters,
  options,
  onReset,
  actionsSlot,
}: LeaveFilterBarProps) {
  const setField = <K extends keyof LeaveFilterValues>(
    key: K,
    value: LeaveFilterValues[K]
  ) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
  };

  return (
    <div className="bg-white/90 dark:bg-slate-900/90 border-b border-slate-200/70 dark:border-slate-800/70 px-3 sm:px-4 md:px-5 lg:px-6 py-2 shadow-sm sticky top-0 z-40 print:hidden shrink-0 backdrop-blur-md transition-[border-color,box-shadow] duration-300">
      <div className="flex flex-wrap items-center gap-1.5 max-w-[1600px] mx-auto w-full min-w-0">
        {/* Search */}
        <div className="relative flex-1 min-w-[140px] basis-full sm:basis-auto sm:max-w-[200px]">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground pointer-events-none" />
          <Input
            className={cn("pl-8", inputClass)}
            placeholder="Search employee..."
            value={filters.search}
            onChange={(e) => setField("search", e.target.value)}
          />
        </div>

        {/* Department */}
        <div className="shrink-0 min-w-[104px] flex-1 sm:flex-none sm:w-[112px]">
          <Select value={filters.department} onValueChange={(v) => setField("department", v)}>
            <SelectTrigger className={selectTriggerClass}>
              <SelectValue placeholder="Department" />
            </SelectTrigger>
            <SelectContent className="z-[120]">
              <SelectItem value="all">All Departments</SelectItem>
              {options.departments.map((d) => (
                <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Teams */}
        <div className="shrink-0 min-w-[96px] flex-1 sm:flex-none sm:w-[104px]">
          <Select value={filters.teams} onValueChange={(v) => setField("teams", v)}>
            <SelectTrigger className={selectTriggerClass}>
              <SelectValue placeholder="Teams" />
            </SelectTrigger>
            <SelectContent className="z-[120]">
              <SelectItem value="all">All Teams</SelectItem>
              {options.teams.map((d) => (
                <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Date From */}
        <div className="shrink-0 min-w-[112px] flex-1 sm:flex-none sm:w-[118px]">
          <Input
            type="date"
            value={filters.dateFrom}
            onChange={(e) => setField("dateFrom", e.target.value)}
            className={cn(inputClass, "w-full text-[10px] px-2")}
            placeholder="From Date"
          />
        </div>

        {/* Date To */}
        <div className="shrink-0 min-w-[112px] flex-1 sm:flex-none sm:w-[118px]">
          <Input
            type="date"
            value={filters.dateTo}
            onChange={(e) => setField("dateTo", e.target.value)}
            className={cn(inputClass, "w-full text-[10px] px-2")}
            placeholder="To Date"
          />
        </div>

        {/* Leave Type */}
        <div className="shrink-0 min-w-[104px] flex-1 sm:flex-none sm:w-[118px]">
          <Select value={filters.leaveType} onValueChange={(v) => setField("leaveType", v)}>
            <SelectTrigger className={selectTriggerClass}>
              <SelectValue placeholder="Leave Type" />
            </SelectTrigger>
            <SelectContent className="z-[120]">
              <SelectItem value="all">All Leave Types</SelectItem>
              {options.leaveTypes.map((lt) => (
                <SelectItem key={lt.code} value={lt.code}>{lt.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Status */}
        <div className="shrink-0 min-w-[96px] flex-1 sm:flex-none sm:w-[104px]">
          <Select value={filters.status} onValueChange={(v) => setField("status", v)}>
            <SelectTrigger className={selectTriggerClass}>
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent className="z-[120]">
              <SelectItem value="all">All Status</SelectItem>
              {options.statuses.map((s) => (
                <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-1 sm:ml-auto shrink-0 pl-1 basis-full sm:basis-auto justify-end">
          {actionsSlot}
          {onReset && (
            <Button
              variant="ghost"
              className="h-8 px-2 text-[10px] font-bold text-slate-500 hover:text-red-500 shrink-0"
              onClick={onReset}
            >
              <RotateCcw className="w-3 h-3 mr-1" />
              Reset
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
