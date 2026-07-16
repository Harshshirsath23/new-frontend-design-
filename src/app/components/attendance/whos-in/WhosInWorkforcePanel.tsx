import { useState, useMemo, useEffect, useCallback } from "react";
import { Download, Info, RefreshCw, AlertCircle, Loader2 } from "lucide-react";
import { isSameDay, isBefore, isAfter, startOfDay, format } from "date-fns";
import { toast } from "sonner";
import { WhosInWorkforceGrid } from "./WhosInWorkforceGrid";
import { Button } from "../../ui/button";
import { Skeleton } from "../../ui/Skeleton";
import type { WhoIsInStatus } from "../../../modules/attendance/apiTypes";
import type { DailyAttendance } from "../../../modules/attendance/types";
import {
  AttendanceModuleFilterBar,
  createDefaultAttendanceFilters,
  resetAttendanceFilters,
  combineSearch,
  toDepartmentId,
  toOptionalId,
  useAttendanceModuleFilterOptions,
  attendanceAdminRoot,
  attendanceAdminScroll,
  attendanceAdminInner,
} from "../attendanceFilter";

type WhosInFilterParams = {
  search?: string;
  department_id?: string;
  team_id?: string;
  shift_id?: string;
};

type WhosInQueryResult = {
  data?: DailyAttendance[];
  refetch: () => Promise<unknown>;
  isLoading: boolean;
};

export interface WhosInWorkforceApiAdapter {
  useSummary: (
    date: Date,
    filters?: WhosInFilterParams,
  ) => {
    refetch: () => Promise<unknown>;
    isError: boolean;
    error: unknown;
  };
  useEmployees: (
    date: Date,
    status: WhoIsInStatus,
    filters?: WhosInFilterParams,
  ) => WhosInQueryResult;
  exportFile: (params: {
    date: string;
    department_id?: string;
    team_id?: string;
    shift_id?: string;
    search?: string;
    format?: "csv" | "xlsx";
  }) => Promise<Blob>;
}

interface WhosInWorkforcePanelProps {
  api: WhosInWorkforceApiAdapter;
  embedded?: boolean;
}

export function WhosInWorkforcePanel({ api, embedded = false }: WhosInWorkforcePanelProps) {
  const [filters, setFilters] = useState(createDefaultAttendanceFilters);
  const filterOptions = useAttendanceModuleFilterOptions(filters);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isExporting, setIsExporting] = useState(false);

  const viewDate = filters.dateFrom ?? new Date();
  const apiFilters = useMemo(
    () => ({
      search: combineSearch(filters),
      department_id: toDepartmentId(filters.department),
      team_id: toOptionalId(filters.team),
      shift_id: toOptionalId(filters.shift),
    }),
    [filters],
  );

  const { refetch: refetchSummary, isError: summaryError, error: summaryErr } = api.useSummary(
    viewDate,
    apiFilters,
  );
  const { data: notYetIn = [], refetch: refetchNotIn, isLoading: loadingNotIn } = api.useEmployees(
    viewDate,
    "NOT_IN",
    apiFilters,
  );
  const { data: late = [], refetch: refetchLate, isLoading: loadingLate } = api.useEmployees(
    viewDate,
    "LATE",
    apiFilters,
  );
  const { data: onTime = [], refetch: refetchOnTime, isLoading: loadingOnTime } = api.useEmployees(
    viewDate,
    "ON_TIME",
    apiFilters,
  );
  const { data: ooo = [], refetch: refetchOoo, isLoading: loadingOoo } = api.useEmployees(
    viewDate,
    "OUT_OF_OFFICE",
    apiFilters,
  );

  const isTodayValue = useMemo(() => isSameDay(viewDate, new Date()), [viewDate]);
  const isPast = useMemo(() => isBefore(startOfDay(viewDate), startOfDay(new Date())), [viewDate]);
  const isFuture = useMemo(() => isAfter(startOfDay(viewDate), startOfDay(new Date())), [viewDate]);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await Promise.all([refetchSummary(), refetchNotIn(), refetchLate(), refetchOnTime(), refetchOoo()]);
    setIsRefreshing(false);
  };

  const handleExport = useCallback(async () => {
    setIsExporting(true);
    const toastId = toast.loading("Exporting Who's In snapshot...");
    try {
      const blob = await api.exportFile({
        date: format(viewDate, "yyyy-MM-dd"),
        department_id: apiFilters.department_id,
        team_id: apiFilters.team_id,
        shift_id: apiFilters.shift_id,
        search: apiFilters.search || undefined,
        format: "csv",
      });
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = `Whos_In_${format(viewDate, "yyyy_MM_dd")}.csv`;
      link.click();
      URL.revokeObjectURL(link.href);
      toast.dismiss(toastId);
      toast.success("Export successful! Download started.");
    } catch (e) {
      toast.dismiss(toastId);
      toast.error(e instanceof Error ? e.message : "Export failed");
    } finally {
      setIsExporting(false);
    }
  }, [api, viewDate, apiFilters]);

  useEffect(() => {
    if (!isTodayValue) return;
    const interval = setInterval(() => {
      void Promise.all([
        refetchSummary(),
        refetchNotIn(),
        refetchLate(),
        refetchOnTime(),
        refetchOoo(),
      ]);
    }, 45000);
    return () => clearInterval(interval);
  }, [isTodayValue, refetchSummary, refetchNotIn, refetchLate, refetchOnTime, refetchOoo]);

  const sections = useMemo(() => {
    if (isFuture) return { primarySection: [], late: [], onTime: [], ooo: [] };
    return { primarySection: notYetIn, late, onTime, ooo };
  }, [notYetIn, late, onTime, ooo, isFuture]);

  const apiLoading = loadingNotIn || loadingLate || loadingOnTime || loadingOoo;
  const workforceColumns = useMemo(
    () => [
      {
        key: "primary",
        title: isFuture ? "Scheduled Shifts" : isTodayValue ? "Not Yet In" : "Absent",
        count: sections.primarySection.length,
        employees: sections.primarySection,
        accent: "red" as const,
        emptyMessage: "No records found.",
      },
      {
        key: "late",
        title: "Late Arrivals",
        count: sections.late.length,
        employees: sections.late,
        accent: "amber" as const,
        emptyMessage: "No late arrivals.",
        visible: !isFuture,
      },
      {
        key: "onTime",
        title: isPast ? "Present (On Time)" : "On Time Today",
        count: sections.onTime.length,
        employees: sections.onTime,
        accent: "green" as const,
        emptyMessage: "No on-time arrivals yet.",
        visible: !isFuture,
      },
      {
        key: "ooo",
        title: "Out Of Office",
        count: sections.ooo.length,
        employees: sections.ooo,
        accent: "blue" as const,
        emptyMessage: "No employees in this category.",
      },
    ],
    [sections, isFuture, isTodayValue, isPast],
  );

  const filterActions = (
    <>
      {isFuture && (
        <div className="flex items-center gap-1 px-2 py-1 rounded-md bg-blue-500/10 border border-blue-500/20">
          <Info className="w-3 h-3 text-blue-500" />
          <span className="text-[9px] font-bold text-blue-600 dark:text-blue-400 uppercase">Future</span>
        </div>
      )}
      <Button
        variant="outline"
        size="sm"
        className="h-8 gap-1.5 text-[10px] font-bold px-2.5"
        onClick={handleExport}
        disabled={isExporting}
      >
        {isExporting ? (
          <Loader2 className="w-3 h-3 animate-spin text-primary" />
        ) : (
          <Download className="w-3 h-3 text-primary" />
        )}
        Export
      </Button>
      <Button variant="outline" size="icon" className="h-8 w-8" onClick={handleRefresh} disabled={isRefreshing}>
        <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? "animate-spin" : ""}`} />
      </Button>
    </>
  );

  const filterBar = (
    <AttendanceModuleFilterBar
      filters={filters}
      setFilters={setFilters}
      options={filterOptions}
      config={{ dateMode: "single", showEmployeeId: true, showShift: true }}
      onReset={() => setFilters(resetAttendanceFilters("single"))}
      actionsSlot={filterActions}
    />
  );

  const gridContent = (
    <>
      {summaryError && (
        <div className="flex items-center gap-2 rounded-lg border border-red-200 dark:border-red-500/30 bg-red-50 dark:bg-red-500/10 px-3 py-2 text-xs text-red-700 dark:text-red-400 mb-2">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" />
          {summaryErr instanceof Error ? summaryErr.message : "Failed to load Who's In data."}
        </div>
      )}
      {apiLoading && (
        <div className="mb-3 flex flex-wrap items-center gap-3">
          <span className="rounded-full border border-slate-200 bg-slate-100 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-600 dark:border-slate-700 dark:bg-slate-900/70 dark:text-slate-300">
            Refreshing attendance snapshot
          </span>
          <Skeleton className="h-3 w-24 rounded-full" />
        </div>
      )}
      {apiLoading &&
      !sections.primarySection.length &&
      !sections.late.length &&
      !sections.onTime.length &&
      !sections.ooo.length ? (
        <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <div
              key={index}
              className="rounded-3xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-slate-900/70 p-4 shadow-sm"
            >
              <div className="flex items-center justify-between gap-3">
                <Skeleton className="h-4 w-24 rounded-full" />
                <Skeleton className="h-6 w-12 rounded-full" />
              </div>
              <div className="mt-4 space-y-3">
                <Skeleton className="h-3 w-5/6 rounded-full" />
                <Skeleton className="h-3 w-full rounded-full" />
                <Skeleton className="h-3 w-4/5 rounded-full" />
              </div>
            </div>
          ))}
        </div>
      ) : (
        <WhosInWorkforceGrid columns={workforceColumns} />
      )}
    </>
  );

  if (embedded) {
    return (
      <div className="space-y-4">
        {filterBar}
        {gridContent}
      </div>
    );
  }

  return (
    <div className={attendanceAdminRoot}>
      {filterBar}
      <div className={attendanceAdminScroll}>
        <div className={attendanceAdminInner}>{gridContent}</div>
      </div>
    </div>
  );
}
