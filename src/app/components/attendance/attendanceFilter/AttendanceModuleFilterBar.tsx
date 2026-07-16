import { ReactNode } from "react";
import {
  Search,
  Calendar as CalendarIcon,
  RotateCcw,
  SlidersHorizontal,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { format, addMonths, subMonths } from "date-fns";
import { Input } from "../../ui/input";
import { Button } from "../../ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../../ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "../../ui/popover";
import { Calendar } from "../../ui/calendar";
import { cn } from "../../ui/utils";
import type {
  AttendanceCommonFilterValues,
  AttendanceFilterBarConfig,
  AttendanceFilterOptions,
  AttendanceDateMode,
} from "./types";
import { DEFAULT_FILTER_CONFIG } from "./types";

const STATUS_OPTIONS = [
  { value: "all", label: "All Status" },
  { value: "present", label: "Present" },
  { value: "absent", label: "Absent" },
  { value: "leave", label: "Leave" },
  { value: "holiday", label: "Holiday" },
  { value: "week_off", label: "Week Off" },
  { value: "half_day", label: "Half Day" },
];

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

const inputClass =
  "h-8 w-full rounded-xl bg-slate-100/60 dark:bg-slate-800/40 border border-transparent focus:border-primary/20 focus:bg-white dark:focus:bg-slate-800 text-[11px] font-bold shadow-none transition-all duration-200 ease-out";
const selectTriggerClass =
  "h-8 w-full min-w-0 rounded-xl bg-slate-100/60 dark:bg-slate-800/40 border border-transparent text-[11px] font-bold transition-all duration-200 ease-out";
const filterSelectWrap = "flex-none w-[120px] sm:w-[132px] md:w-[140px]";
const popoverCalendarClass =
  "w-[280px] max-w-[min(100vw-2rem,280px)] p-0 z-[120] border border-slate-200 dark:border-slate-800 shadow-xl bg-white dark:bg-slate-900 overflow-hidden";

interface AttendanceModuleFilterBarProps {
  filters: AttendanceCommonFilterValues;
  setFilters: (
    next: AttendanceCommonFilterValues | ((prev: AttendanceCommonFilterValues) => AttendanceCommonFilterValues),
  ) => void;
  options: AttendanceFilterOptions;
  config?: AttendanceFilterBarConfig;
  pageFiltersSlot?: ReactNode;
  actionsSlot?: ReactNode;
  onReset?: () => void;
}

export function AttendanceModuleFilterBar({
  filters,
  setFilters,
  options,
  config: configProp,
  pageFiltersSlot,
  actionsSlot,
  onReset,
}: AttendanceModuleFilterBarProps) {
  const config = { ...DEFAULT_FILTER_CONFIG, ...configProp };
  const dateMode: AttendanceDateMode = config.dateMode ?? "single";

  const setField = <K extends keyof AttendanceCommonFilterValues>(
    key: K,
    value: AttendanceCommonFilterValues[K],
  ) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
  };

  const navigateMonth = (dir: -1 | 1) => {
    const base = filters.dateFrom ?? new Date();
    const next = dir === 1 ? addMonths(base, 1) : subMonths(base, 1);
    setFilters((prev) => ({
      ...prev,
      dateFrom: new Date(next.getFullYear(), next.getMonth(), 1),
      dateTo: new Date(next.getFullYear(), next.getMonth() + 1, 0),
    }));
  };

  const setMonthYear = (monthIndex: number, year: number) => {
    setFilters((prev) => ({
      ...prev,
      dateFrom: new Date(year, monthIndex, 1),
      dateTo: new Date(year, monthIndex + 1, 0),
    }));
  };

  const monthYearInAdvanced = dateMode === "month" && config.monthYearInAdvanced === true;
  const showMonthYearOnBar = dateMode === "month" && !monthYearInAdvanced;

  const monthYearFields = (
    <div className="space-y-2">
      <label className="text-[10px] font-semibold text-muted-foreground uppercase">Period</label>
      <div className="flex items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="h-8 w-8 shrink-0"
          onClick={() => navigateMonth(-1)}
        >
          <ChevronLeft className="w-3.5 h-3.5" />
        </Button>
        <Select
          value={String((filters.dateFrom ?? new Date()).getMonth())}
          onValueChange={(v) =>
            setMonthYear(Number(v), (filters.dateFrom ?? new Date()).getFullYear())
          }
        >
          <SelectTrigger className={selectTriggerClass}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="z-[120]">
            {MONTHS.map((m, i) => (
              <SelectItem key={m} value={String(i)}>{m}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select
          value={String((filters.dateFrom ?? new Date()).getFullYear())}
          onValueChange={(v) =>
            setMonthYear((filters.dateFrom ?? new Date()).getMonth(), Number(v))
          }
        >
          <SelectTrigger className={cn(selectTriggerClass, "w-[84px]")}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="z-[120]">
            {["2024", "2025", "2026", "2027"].map((y) => (
              <SelectItem key={y} value={y}>{y}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="h-8 w-8 shrink-0"
          onClick={() => navigateMonth(1)}
        >
          <ChevronRight className="w-3.5 h-3.5" />
        </Button>
      </div>
      <p className="text-[9px] text-muted-foreground font-medium">
        {filters.dateFrom && filters.dateTo
          ? `${format(filters.dateFrom, "dd MMM")} – ${format(filters.dateTo, "dd MMM yyyy")}`
          : "Select month and year"}
      </p>
    </div>
  );

  const advancedFields = (
    <>
      {monthYearInAdvanced && monthYearFields}
      {config.showEmployeeId && (
        <div className="space-y-1">
          <label className="text-[10px] font-semibold text-muted-foreground uppercase">Employee ID</label>
          <Input
            className={inputClass}
            placeholder="Employee ID"
            value={filters.employeeId}
            onChange={(e) => setField("employeeId", e.target.value)}
          />
        </div>
      )}
      {config.showLocation && (
        <div className="space-y-1">
          <label className="text-[10px] font-semibold text-muted-foreground uppercase">Location</label>
          <Select value={filters.location} onValueChange={(v) => setField("location", v)}>
            <SelectTrigger className={selectTriggerClass}>
              <SelectValue placeholder="Location" />
            </SelectTrigger>
            <SelectContent className="z-[120]">
              <SelectItem value="all">All Locations</SelectItem>
              {options.locations.map((l) => (
                <SelectItem key={l.id} value={l.id}>{l.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}
      {config.showShift && (
        <div className="space-y-1">
          <label className="text-[10px] font-semibold text-muted-foreground uppercase">Shift</label>
          <Select value={filters.shift} onValueChange={(v) => setField("shift", v)}>
            <SelectTrigger className={selectTriggerClass}>
              <SelectValue placeholder="Shift" />
            </SelectTrigger>
            <SelectContent className="z-[120]">
              <SelectItem value="all">All Shifts</SelectItem>
              {options.shifts.map((s) => (
                <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}
      {config.showSwipeType && (
        <div className="space-y-1">
          <label className="text-[10px] font-semibold text-muted-foreground uppercase">SWIPE TYPE</label>
          <Select value={filters.swipeType ?? "all"} onValueChange={(v) => setField("swipeType", v)}>
            <SelectTrigger className={selectTriggerClass}>
              <SelectValue placeholder="Swipe Type" />
            </SelectTrigger>
            <SelectContent className="z-[120]">
              <SelectItem value="all">All Swipes</SelectItem>
              <SelectItem value="IN">IN</SelectItem>
              <SelectItem value="OUT">OUT</SelectItem>
            </SelectContent>
          </Select>
        </div>
      )}
      {config.showAttendanceStatus && (
        <div className="space-y-1">
          <label className="text-[10px] font-semibold text-muted-foreground uppercase">Status</label>
          <Select value={filters.attendanceStatus} onValueChange={(v) => setField("attendanceStatus", v)}>
            <SelectTrigger className={selectTriggerClass}>
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent className="z-[120]">
              {STATUS_OPTIONS.map((s) => (
                <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}
      {dateMode === "range" && (
        <div className="space-y-1">
          <label className="text-[10px] font-semibold text-muted-foreground uppercase">Date To</label>
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline" className={cn("w-full justify-start", inputClass)}>
                <CalendarIcon className="w-3 h-3 text-emerald-500 mr-1 shrink-0" />
                {filters.dateTo ? format(filters.dateTo, "dd MMM yyyy") : "To"}
              </Button>
            </PopoverTrigger>
            <PopoverContent
              className={popoverCalendarClass}
              align="start"
              side="bottom"
              sideOffset={8}
              collisionPadding={16}
            >
              <Calendar
                mode="single"
                selected={filters.dateTo ?? undefined}
                onSelect={(d) => setField("dateTo", d ?? null)}
                className="p-3 border-0 shadow-none rounded-lg w-full"
              />
            </PopoverContent>
          </Popover>
        </div>
      )}
    </>
  );

  const hasAdvancedContent =
    config.showAdvanced &&
    (monthYearInAdvanced ||
      config.showEmployeeId ||
      config.showLocation ||
      config.showShift ||
      config.showSwipeType ||
      config.showAttendanceStatus ||
      dateMode === "range");

  return (
    <div className="bg-white/90 dark:bg-slate-900/90 border-b border-slate-200/70 dark:border-slate-800/70 px-3 sm:px-4 md:px-5 lg:px-6 py-2.5 shadow-sm sticky top-0 z-40 print:hidden shrink-0 backdrop-blur-md transition-[border-color,box-shadow] duration-300">
      <div className="grid grid-cols-1 gap-2 xl:grid-cols-[minmax(0,1fr)_auto] xl:gap-3 xl:items-center max-w-[1600px] mx-auto w-full">
        {/* Left: common filters — wrap on tablet, single row on wide desktop */}
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <div className="relative flex-[1_1_180px] min-w-[140px] max-w-[280px]">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground pointer-events-none" />
            <Input
              className={cn("pl-8", inputClass)}
              placeholder="Search employee..."
              value={filters.search}
              onChange={(e) => setField("search", e.target.value)}
            />
          </div>

          <div className={filterSelectWrap}>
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

          <div className={filterSelectWrap}>
            <Select value={filters.team} onValueChange={(v) => setField("team", v)}>
              <SelectTrigger className={selectTriggerClass}>
                <SelectValue placeholder="Team" />
              </SelectTrigger>
              <SelectContent className="z-[120]">
                <SelectItem value="all">All Teams</SelectItem>
                {options.teams.map((t) => (
                  <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {showMonthYearOnBar && (
            <>
              <Button variant="outline" size="icon" className="h-8 w-8 shrink-0" onClick={() => navigateMonth(-1)}>
                <ChevronLeft className="w-3.5 h-3.5" />
              </Button>
              <div className="flex-none w-[108px] sm:w-[120px]">
                <Select
                  value={String((filters.dateFrom ?? new Date()).getMonth())}
                  onValueChange={(v) =>
                    setMonthYear(Number(v), (filters.dateFrom ?? new Date()).getFullYear())
                  }
                >
                  <SelectTrigger className={selectTriggerClass}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="z-[120]">
                    {MONTHS.map((m, i) => (
                      <SelectItem key={m} value={String(i)}>{m}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex-none w-[76px] sm:w-[84px]">
                <Select
                  value={String((filters.dateFrom ?? new Date()).getFullYear())}
                  onValueChange={(v) =>
                    setMonthYear((filters.dateFrom ?? new Date()).getMonth(), Number(v))
                  }
                >
                  <SelectTrigger className={selectTriggerClass}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="z-[120]">
                    {["2024", "2025", "2026", "2027"].map((y) => (
                      <SelectItem key={y} value={y}>{y}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <Button variant="outline" size="icon" className="h-8 w-8 shrink-0" onClick={() => navigateMonth(1)}>
                <ChevronRight className="w-3.5 h-3.5" />
              </Button>
            </>
          )}

          {(dateMode === "single" || dateMode === "range") && (
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  className={cn("h-8 gap-1.5 px-2.5 shrink-0 max-w-full", inputClass, "w-auto")}
                >
                  <CalendarIcon className="w-3 h-3 text-emerald-500 shrink-0" />
                  <span className="text-[11px] font-bold truncate">
                    {filters.dateFrom ? format(filters.dateFrom, "dd MMM yyyy") : "Date"}
                  </span>
                </Button>
              </PopoverTrigger>
              <PopoverContent
                className={popoverCalendarClass}
                align="start"
                side="bottom"
                sideOffset={8}
                collisionPadding={16}
              >
                <Calendar
                  mode="single"
                  selected={filters.dateFrom ?? undefined}
                  onSelect={(d) => {
                    setField("dateFrom", d ?? null);
                    if (d && dateMode === "single") setField("dateTo", d);
                  }}
                  className="p-3 border-0 shadow-none rounded-lg w-full"
                />
              </PopoverContent>
            </Popover>
          )}

          {/* {hasAdvancedContent && (
            <Popover>
              <PopoverTrigger asChild>
                <Button variant="outline" className={cn("h-8 gap-1 px-2.5 shrink-0", inputClass, "w-auto")}>
                  <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
                  <span className="text-[10px] font-bold">More</span>
                </Button>
              </PopoverTrigger>
              <PopoverContent
                className="w-72 max-w-[min(100vw-2rem,320px)] p-3 space-y-3 z-[120]"
                align="start"
                side="bottom"
                sideOffset={8}
                collisionPadding={16}
              >
                {advancedFields}
              </PopoverContent>
            </Popover>
          )} */}
        </div>

        {/* Right: page-specific + actions */}
        <div className="flex flex-wrap items-center gap-2 justify-start xl:justify-end shrink-0 min-w-0">
          {pageFiltersSlot}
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
