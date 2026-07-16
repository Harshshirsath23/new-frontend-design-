import { useState, useMemo, useEffect, useCallback } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { RefreshCw, Plus, AlertCircle } from "lucide-react";
import { Button } from "../../../components/ui/button";
import {
  useSwipeLogs,
  useSwipeLiveSummary,
  useAttendanceEmployees,
  useCreateManualPunch,
} from "../../../modules/attendance/hooks";
import { fetchSwipeLogsLive } from "../../../modules/attendance/api";
import { computeSwipeAnalyticsFromLogs } from "../../../modules/attendance/mappers";
import { cn } from "../../../components/ui/utils";
import {
  AttendanceModuleFilterBar,
  AttendanceExportMenu,
  defaultExportItems,
  createDefaultAttendanceFilters,
  resetAttendanceFilters,
  toDepartmentId,
  toOptionalId,
  combineSearch,
  useAttendanceModuleFilterOptions,
  attendanceAdminRoot,
  attendanceAdminScroll,
  attendanceAdminInner,
} from "../../../components/attendance/attendanceFilter";
import { SwipeLogsAnalytics } from "../../../components/attendance/swipe/SwipeLogsAnalytics";
import { SwipeLogsTable } from "../../../components/attendance/swipe/SwipeLogsTable";
import { toast } from "sonner";
import { SwipeLog } from "../../../modules/attendance/types";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "../../../components/ui/dialog";
import { Label } from "../../../components/ui/label";
import { Input } from "../../../components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../../../components/ui/select";
import { format, isSameDay } from "date-fns";
import {
  exportSwipeLogs,
  pollSwipeLogExportStatus,
  downloadSwipeLogExport,
} from "../../../modules/attendance/api";
import { useActiveMasterRecords } from "../../../modules/masters/hooks";

export function SwipeLogsPage() {
  const queryClient = useQueryClient();
  const [filters, setFilters] = useState(() => ({
    ...createDefaultAttendanceFilters(),
    swipeType: "all",
  }));
  const [swipeExtras, setSwipeExtras] = useState({ device: "all", dateEnabled: true });
  const filterOptions = useAttendanceModuleFilterOptions(filters);

  const [sortField, setSortField] = useState<string>("swipeTime");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [isLiveEnabled, setIsLiveEnabled] = useState(true);
  const [showManualEntryModal, setShowManualEntryModal] = useState(false);
  const { data: trackingModes = [] } = useActiveMasterRecords("AttendanceTrackingMode");

  const [manualEntry, setManualEntry] = useState({
    employeeId: "",
    date: format(new Date(), "yyyy-MM-dd"),
    time: format(new Date(), "HH:mm:ss"),
    type: "IN",
    reason: "",
  });

  const isViewingToday =
    swipeExtras.dateEnabled && filters.dateFrom && isSameDay(filters.dateFrom, new Date());

  const swipeFilters = useMemo(
    () => ({
      search: combineSearch(filters),
      department_id: toDepartmentId(filters.department),
      team_id: toOptionalId(filters.team),
      punch_source: swipeExtras.device !== "all" ? swipeExtras.device : undefined,
    }),
    [filters, swipeExtras],
  );

  const { data: apiLogs = [], isLoading, isError, error, refetch } = useSwipeLogs(
    swipeExtras.dateEnabled ? filters.dateFrom ?? undefined : undefined,
    swipeExtras.dateEnabled ? filters.dateFrom ?? undefined : undefined,
    1,
    swipeFilters,
  );

  const { data: liveSummary, isLoading: summaryLoading, refetch: refetchSummary } = useSwipeLiveSummary({
    enabled: isViewingToday,
    refetchInterval: isLiveEnabled && isViewingToday ? 15000 : false,
  });
  const { data: employees = [] } = useAttendanceEmployees();
  const createManualPunch = useCreateManualPunch();

  const employeeOptions = useMemo(
    () =>
      employees
        .map((e: { id?: string; name?: string; employee_code?: string; first_name?: string; last_name?: string }) => ({
          id: e.id ?? "",
          code: e.employee_code ?? e.id ?? "",
          name: e.name ?? `${e.first_name ?? ""} ${e.last_name ?? ""}`.trim(),
        }))
        .filter((e) => e.id && /^[0-9a-f-]{36}$/i.test(e.id)),
    [employees],
  );

  useEffect(() => {
    setCurrentPage(1);
  }, [filters, swipeExtras]);

  const handleRefresh = useCallback(async () => {
    setIsRefreshing(true);
    await Promise.all([refetch(), refetchSummary()]);
    setIsRefreshing(false);
    toast.success("Swipe logs refreshed");
  }, [refetch, refetchSummary]);

  useEffect(() => {
    if (!isLiveEnabled || !isViewingToday) return;
    const interval = setInterval(async () => {
      try {
        const res = await fetchSwipeLogsLive({ limit: 20 });
        if ((res.data ?? []).length) {
          refetch();
        }
      } catch {
        /* live poll optional */
      }
    }, 15000);
    return () => clearInterval(interval);
  }, [isLiveEnabled, isViewingToday, refetch]);

  const filteredLogs = useMemo(() => {
    const typeFilter = filters.swipeType;
    if (!typeFilter || typeFilter === "all") {
      return apiLogs;
    }
    const isTargetIn = typeFilter.toUpperCase() === "IN";
    return apiLogs.filter((log) => {
      const logType = (log.type ?? "").toUpperCase();
      const isLogIn = logType === "IN" || logType === "CHECK-IN" || logType === "ENTRY";
      const isLogOut = logType === "OUT" || logType === "CHECK-OUT" || logType === "EXIT";
      return isTargetIn ? isLogIn : isLogOut;
    });
  }, [apiLogs, filters.swipeType]);

  const sortedLogs = useMemo(() => {
    const sorted = [...filteredLogs];
    sorted.sort((a, b) => {
      if (sortField === "swipeTime") {
        const aDateTime = `${a.swipeDate} ${a.swipeTime}`;
        const bDateTime = `${b.swipeDate} ${b.swipeTime}`;
        return sortOrder === "asc" ? aDateTime.localeCompare(bDateTime) : bDateTime.localeCompare(aDateTime);
      }
      const aVal = String(a[sortField as keyof SwipeLog] ?? "");
      const bVal = String(b[sortField as keyof SwipeLog] ?? "");
      return sortOrder === "asc" ? aVal.localeCompare(bVal) : bVal.localeCompare(aVal);
    });
    return sorted;
  }, [filteredLogs, sortField, sortOrder]);

  const paginatedLogs = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return sortedLogs.slice(start, start + pageSize);
  }, [sortedLogs, currentPage, pageSize]);

  const analyticsData = useMemo(() => {
    if (isViewingToday && liveSummary) {
      return {
        totalSwipesToday: liveSummary.totalSwipesToday,
        totalInEntries: liveSummary.totalInEntries,
        totalOutEntries: liveSummary.totalOutEntries,
        missingPunchCount: liveSummary.missingPunchCount,
        lateEntryCount: liveSummary.lateEntryCount,
        wfhAttendanceCount: liveSummary.wfhAttendanceCount,
        officeAttendanceCount: liveSummary.officeAttendanceCount,
      };
    }
    const computed = computeSwipeAnalyticsFromLogs(apiLogs);
    return {
      totalSwipesToday: computed.totalSwipesToday,
      totalInEntries: computed.totalInEntries,
      totalOutEntries: computed.totalOutEntries,
      missingPunchCount: computed.missingPunchCount,
      lateEntryCount: computed.lateEntryCount,
      wfhAttendanceCount: computed.wfhAttendanceCount,
      officeAttendanceCount: computed.officeAttendanceCount,
    };
  }, [isViewingToday, liveSummary, apiLogs]);

  const analyticsLoading = isViewingToday ? summaryLoading : isLoading;

  const handleSort = (field: string) => {
    if (sortField === field) {
      setSortOrder(sortOrder === "asc" ? "desc" : "asc");
    } else {
      setSortField(field);
      setSortOrder("desc");
    }
  };

  const buildExportPayload = useCallback(
    (exportFormat: "CSV" | "XLSX" | "PDF") => ({
      format: exportFormat,
      ...(swipeExtras.dateEnabled && filters.dateFrom
        ? {
          from_date: format(filters.dateFrom, "yyyy-MM-dd"),
          to_date: format(filters.dateFrom, "yyyy-MM-dd"),
        }
        : {}),
      department_id: toDepartmentId(filters.department),
      team_id: toOptionalId(filters.team),
      employee_name: combineSearch(filters) || undefined,
      punch_source: swipeExtras.device !== "all" ? swipeExtras.device : undefined,
    }),
    [filters, swipeExtras],
  );

  const handleServerExport = useCallback(
    async (exportFormat: "CSV" | "XLSX" | "PDF", fileExt: string, label: string) => {
      setIsExporting(true);
      const toastId = toast.loading(`Exporting Swipe Logs (${label})...`);
      try {
        const job = await exportSwipeLogs(buildExportPayload(exportFormat));
        await pollSwipeLogExportStatus(job.job_id);
        const blob = await downloadSwipeLogExport(job.job_id);
        const link = document.createElement("a");
        link.href = URL.createObjectURL(blob);
        link.download = `Swipe_Logs_${format(filters.dateFrom ?? new Date(), "yyyy_MM_dd")}.${fileExt}`;
        link.click();
        URL.revokeObjectURL(link.href);
        toast.dismiss(toastId);
        toast.success(`${label} exported`);
      } catch (e) {
        toast.dismiss(toastId);
        toast.error(e instanceof Error ? e.message : "Export failed");
      } finally {
        setIsExporting(false);
      }
    },
    [buildExportPayload, filters.dateFrom],
  );

  const handleExportCSV = () => handleServerExport("CSV", "csv", "CSV");
  const handleExportExcel = () => handleServerExport("XLSX", "xlsx", "Excel");
  const handleExportPDF = () => handleServerExport("PDF", "pdf", "PDF");

  const handleAddManualEntry = async () => {
    if (createManualPunch.isPending) return;
    if (!manualEntry.employeeId) {
      toast.error("Please select an employee");
      return;
    }
    const punchTime = new Date(`${manualEntry.date}T${manualEntry.time}`);
    if (Number.isNaN(punchTime.getTime())) {
      toast.error("Invalid swipe date or time");
      return;
    }
    if (punchTime.getTime() > Date.now()) {
      toast.error("Swipe time cannot be in the future");
      return;
    }
    try {
      await createManualPunch.mutateAsync({
        employee_id: manualEntry.employeeId,
        punch_type: manualEntry.type,
        punch_time: punchTime.toISOString(),
        remarks: manualEntry.reason?.trim() || "Manual swipe from admin",
      });
      toast.success("Manual punch recorded");
      await queryClient.invalidateQueries({ queryKey: ["attendance", "swipe-logs"] });
      setShowManualEntryModal(false);
      setManualEntry({
        employeeId: "",
        date: format(new Date(), "yyyy-MM-dd"),
        time: format(new Date(), "HH:mm:ss"),
        type: "IN",
        reason: "",
      });
      await Promise.all([refetch(), refetchSummary()]);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to add manual punch");
    }
  };

  return (
    <div className={cn(attendanceAdminRoot, "print:bg-white print:p-0")}>
      {isError && (
        <div className="mx-6 mt-4 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          {error instanceof Error ? error.message : "Failed to load swipe logs."}
        </div>
      )}

      <AttendanceModuleFilterBar
        filters={filters}
        setFilters={setFilters}
        options={filterOptions}
        config={{
          dateMode: "single",
          showEmployeeId: true,
          showShift: false,
          showSwipeType: true,
        }}
        onReset={() => {
          setFilters({
            ...resetAttendanceFilters("single"),
            swipeType: "all",
          });
          setSwipeExtras({ device: "all", dateEnabled: true });
        }}
        pageFiltersSlot={
          <div className="flex flex-wrap items-center gap-2">
            {/* <div className="flex-none w-[108px] sm:w-[118px]">
              <Select value={swipeExtras.device} onValueChange={(v) => setSwipeExtras((p) => ({ ...p, device: v }))}>
                <SelectTrigger className="h-8 w-full min-w-0 text-[11px] font-bold bg-slate-100/50 dark:bg-slate-800/50 border-transparent">
                  <SelectValue placeholder="Source" />
                </SelectTrigger>
                <SelectContent className="z-[120]">
                  <SelectItem value="all">All Sources</SelectItem>
                  {trackingModes.map((mode) => (
                    <SelectItem key={String(mode.id ?? mode.code)} value={String(mode.code ?? "")}>
                      {String(mode.label ?? mode.name ?? mode.code)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div> */}
            <button
              type="button"
              className={cn(
                "h-8 px-2.5 rounded-lg text-[9px] font-bold uppercase border shrink-0 whitespace-nowrap",
                isLiveEnabled
                  ? "bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-100 dark:border-emerald-500/20"
                  : "bg-slate-50 dark:bg-slate-800 text-slate-400 border-slate-100 dark:border-slate-700",
              )}
              onClick={() => setIsLiveEnabled(!isLiveEnabled)}
            >
              {isLiveEnabled ? "Live" : "Paused"}
            </button>
          </div>
        }
        actionsSlot={
          <div className="flex flex-wrap items-center gap-2">
            <AttendanceExportMenu
              disabled={isExporting}
              items={[
                defaultExportItems.excel(handleExportExcel),
                defaultExportItems.csv(handleExportCSV),
                defaultExportItems.pdf(handleExportPDF),
              ]}
            />
            {/*
            <Button
              className="h-8 gap-1.5 font-bold text-[10px] px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white shrink-0"
              onClick={() => setShowManualEntryModal(true)}
            >
              <Plus className="w-3 h-3" /> MANUAL
            </Button>
            <Button
              variant="outline"
              size="icon"
              className="h-8 w-8 rounded-lg shrink-0"
              onClick={handleRefresh}
              disabled={isRefreshing}
            >
              <RefreshCw className={cn("w-3.5 h-3.5", isRefreshing && "animate-spin text-emerald-500")} />
            </Button>
            */}
          </div>
        }
      />

      <div className={attendanceAdminScroll}>
        <div className={attendanceAdminInner}>
          <div className="print:hidden">
            <SwipeLogsAnalytics data={analyticsData} isLoading={analyticsLoading} />
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden flex flex-col">
            <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between print:bg-white">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Live Swipe Logs</h3>
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest print:hidden">
                Displaying {sortedLogs.length} Records
              </span>
            </div>

            <SwipeLogsTable
              logs={paginatedLogs}
              isLoading={isLoading}
              sortField={sortField}
              sortOrder={sortOrder}
              onSort={handleSort}
              currentPage={currentPage}
              setCurrentPage={setCurrentPage}
              pageSize={pageSize}
              setPageSize={setPageSize}
              totalRecords={sortedLogs.length}
            />
          </div>
        </div>
      </div>

      <Dialog open={showManualEntryModal} onOpenChange={setShowManualEntryModal}>
        <DialogContent className="sm:max-w-[450px] rounded-2xl border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold flex items-center gap-2">
              <Plus className="w-5 h-5 text-emerald-500" /> Add Manual Swipe
            </DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="space-y-2">
              <Label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Select Employee</Label>
              <Select value={manualEntry.employeeId} onValueChange={(v) => setManualEntry({ ...manualEntry, employeeId: v })}>
                <SelectTrigger className="h-11 rounded-xl">
                  <SelectValue placeholder="Search Employee" />
                </SelectTrigger>
                <SelectContent>
                  {employeeOptions.map((emp) => (
                    <SelectItem key={emp.id} value={emp.id}>
                      {emp.name}{emp.code ? ` (${emp.code})` : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Swipe Date</Label>
                <Input type="date" className="rounded-xl" value={manualEntry.date} onChange={(e) => setManualEntry({ ...manualEntry, date: e.target.value })} />
              </div>
              <div className="space-y-2">
                <Label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Swipe Time</Label>
                <Input type="time" step="1" className="rounded-xl" value={manualEntry.time} onChange={(e) => setManualEntry({ ...manualEntry, time: e.target.value })} />
              </div>
            </div>
            <div className="space-y-2">
            <Label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
              Direction
            </Label>

            <div className="grid grid-cols-2 gap-3">
              {(["IN", "OUT"] as const).map((type) => {
                const isSelected = manualEntry.type === type;

                return (
                 <button
                  key={type}
                  type="button"
                  onClick={() => setManualEntry({ ...manualEntry, type })}
                  style={{
                    backgroundColor: manualEntry.type === type ? "#2b1555" : "#ffffff",
                    color: manualEntry.type === type ? "#ffffff" : "#111827",
                    border: `1px solid ${
                      manualEntry.type === type ? "#2b1555" : "#d1d5db"
                    }`,
                    borderRadius: "12px",
                    height: "44px",
                    width: "100%",
                    fontWeight: 600,
                    fontSize: "14px",
                    cursor: "pointer",
                    transition: "all 0.2s ease",
                    outline: "none",
                    appearance: "none",
                    WebkitAppearance: "none",
                  }}
                  onMouseEnter={(e) => {
                    if (manualEntry.type !== type) {
                      e.currentTarget.style.borderColor = "#2b1555";
                      e.currentTarget.style.backgroundColor = "#f8fafc";
                    }
                  }}
                  onMouseLeave={(e) => {
                    if (manualEntry.type !== type) {
                      e.currentTarget.style.borderColor = "#d1d5db";
                      e.currentTarget.style.backgroundColor = "#ffffff";
                    }
                  }}
                >
                  {type === "IN" ? "Manual In" : "Manual Out"}
                </button>
                );
              })}
            </div>
          </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setShowManualEntryModal(false)} className="rounded-xl font-bold text-xs !text-black dark:!text-white">
              CANCEL
            </Button>
            <Button
              type="button"
              onClick={handleAddManualEntry}
              disabled={createManualPunch.isPending}
              style={{
                backgroundColor: "#6d28d9",
                color: "#ffffff",
                border: "1px solid #5b21b6",
                borderRadius: "12px",
                padding: "0 32px",
                fontWeight: 700,
                fontSize: "12px",
                height: "40px",
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.backgroundColor = "#5b21b6";
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.backgroundColor = "#6d28d9";
              }}
            >
              SAVE SWIPE LOG
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
