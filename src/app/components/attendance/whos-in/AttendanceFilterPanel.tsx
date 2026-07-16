import { ReactNode } from "react";
import { Search, RefreshCcw, Calendar as CalendarIcon } from "lucide-react";
import { format } from "date-fns";
import { Input } from "../../ui/input";
import { Button } from "../../ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "../../ui/popover";
import { Calendar } from "../../ui/calendar";
import { cn } from "../../ui/utils";
import { useAttendanceFilterOptions } from "../../../modules/attendance/hooks";

interface AttendanceFilterPanelProps {
  filters: any;
  setFilters: (filters: any) => void;
  onRefresh: () => void;
  isRefreshing: boolean;
  actions?: ReactNode;
}

export function AttendanceFilterPanel({
  filters,
  setFilters,
  onRefresh,
  isRefreshing,
  actions,
}: AttendanceFilterPanelProps) {
  const { data: filterOpts } = useAttendanceFilterOptions();

  const departments = filterOpts?.departments ?? [];
  const teams = filterOpts?.teams ?? [];

  const updateFilter = (key: string, value: any) => {
    setFilters((prev: any) => ({
      ...prev,
      [key]: value,
    }));
  };

  const clearFilters = () => {
    setFilters({
      date: filters.date,
      shift: "all",
      department: "all",
      team: "all",
      workMode: "all",
      search: "",
    });
  };

  const selectClass =
    "h-8 text-[11px] bg-black/[0.03] dark:bg-white/[0.05] border-black/[0.08] dark:border-white/10";

  return (
    <div className="sticky top-0 z-30 bg-white/90 dark:bg-slate-900/90 backdrop-blur-xl border-b border-black/[0.06] dark:border-white/10 px-3 py-2">
      <div className="flex flex-wrap items-center gap-2">
        <Popover>
          <PopoverTrigger asChild>
            <Button
              variant="outline"
              className={cn(
                "h-8 gap-1.5 px-2.5 text-[11px] font-semibold shrink-0",
                selectClass,
              )}
            >
              <CalendarIcon className="h-3 w-3 text-primary shrink-0" />
              {format(filters.date, "dd MMM yyyy")}
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-auto p-0 z-[100]" align="start" sideOffset={6}>
            <Calendar
              mode="single"
              selected={filters.date}
              onSelect={(d) => d && updateFilter("date", d)}
              initialFocus
            />
          </PopoverContent>
        </Popover>

        <div className="h-5 w-px bg-black/[0.08] dark:bg-white/10 hidden sm:block" />

        <div className="relative w-[180px] shrink-0">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
          <Input
            className="pl-8 h-8 text-[11px] bg-black/[0.03] dark:bg-white/[0.05] border-black/[0.08] dark:border-white/10"
            placeholder="Search name or ID..."
            value={filters.search}
            onChange={(e) => updateFilter("search", e.target.value)}
          />
        </div>

        <Select value={filters.shift} onValueChange={(v) => updateFilter("shift", v)}>
          <SelectTrigger className={cn("w-[120px]", selectClass)}>
            <SelectValue placeholder="All Shifts" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Shifts</SelectItem>
          </SelectContent>
        </Select>

        <Select value={filters.department} onValueChange={(v) => updateFilter("department", v)}>
          <SelectTrigger className={cn("w-[140px]", selectClass)}>
            <SelectValue placeholder="All Departments" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Departments</SelectItem>
            {departments.map((d) => (
              <SelectItem key={d.id} value={d.id}>
                {d.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={filters.workMode} onValueChange={(v) => updateFilter("workMode", v)}>
          <SelectTrigger className={cn("w-[120px]", selectClass)}>
            <SelectValue placeholder="All Modes" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Modes</SelectItem>
            <SelectItem value="WFO">WFO</SelectItem>
            <SelectItem value="WFH">WFH</SelectItem>
            <SelectItem value="Hybrid">Hybrid</SelectItem>
            <SelectItem value="Field Work">Field Work</SelectItem>
          </SelectContent>
        </Select>

        <Select value={filters.team} onValueChange={(v) => updateFilter("team", v)}>
          <SelectTrigger className={cn("w-[120px]", selectClass)}>
            <SelectValue placeholder="All Teams" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Teams</SelectItem>
            {teams.map((t) => (
              <SelectItem key={t.id} value={t.id}>
                {t.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <div className="flex items-center gap-1.5 ml-auto shrink-0">
          <Button
            variant="ghost"
            size="sm"
            className="h-8 px-2 text-[10px] font-semibold text-muted-foreground"
            onClick={clearFilters}
          >
            Clear
          </Button>
          <Button
            variant="outline"
            size="icon"
            className={cn("h-8 w-8", selectClass)}
            onClick={onRefresh}
          >
            <RefreshCcw className={cn("w-3.5 h-3.5", isRefreshing && "animate-spin")} />
          </Button>
          {actions}
        </div>
      </div>
    </div>
  );
}