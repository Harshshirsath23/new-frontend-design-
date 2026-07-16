import { useState, useMemo, useCallback, useEffect } from "react";
import { format, startOfMonth } from "date-fns";
import { Search, RefreshCw, AlertCircle, FilterX } from "lucide-react";
import { toast } from "sonner";

import {
  useAuditLogs,
  useExportAuditLogs,
} from "../../../modules/attendance/hooks";
import { downloadAuditLogExportFile } from "../../../modules/attendance/api";
import { useDebouncedValue } from "../../../../hooks/useDebouncedValue";

import {
  AttendanceExportMenu,
  defaultExportItems,
  attendanceAdminRoot,
  attendanceAdminScroll,
  attendanceAdminInner,
} from "../../../components/attendance/attendanceFilter";
import { AuditLogsTable } from "../../../../components/attendance/audit-logs/AuditLogsTable";
import { AuditLogDrawer } from "../../../../components/attendance/audit-logs/AuditLogDrawer";
import { cn } from "../../../components/ui/utils";
import type { AuditLogEntryApi } from "../../../modules/attendance/apiTypes";

// ─── filter state ─────────────────────────────────────────────────────────────

interface AuditFilters {
  search: string;
  fromDate: string;
  toDate: string;
  action: string;
  actionSource: string;
}

const DEFAULT_FILTERS: AuditFilters = {
  search: "",
  fromDate: format(startOfMonth(new Date()), "yyyy-MM-dd"),
  toDate: format(new Date(), "yyyy-MM-dd"),
  action: "",
  actionSource: "",
};

// ─── constants ────────────────────────────────────────────────────────────────

const ACTION_OPTIONS = [
  { value: "", label: "All Actions" },
  { value: "INSERT", label: "Insert / Created" },
  { value: "UPDATE", label: "Update / Modified" },
  { value: "DELETE", label: "Delete / Removed" },
  { value: "OVERRIDE", label: "Override" },
];

// ─── select helper ────────────────────────────────────────────────────────────

function FilterSelect({
  value,
  onChange,
  options,
  className,
}: {
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
  className?: string;
}) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={cn(
        "h-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800",
        "text-xs text-slate-700 dark:text-slate-200 px-2.5 focus:outline-none focus:ring-2 focus:ring-violet-400",
        "min-w-[120px]",
        className,
      )}
    >
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}

// ─── component ────────────────────────────────────────────────────────────────

export function AuditLogsPage() {
  const [filters, setFilters] = useState<AuditFilters>(DEFAULT_FILTERS);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);
  const [sortField, setSortField] = useState("created_at");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");
  const [selectedLog, setSelectedLog] = useState<AuditLogEntryApi | null>(null);
  const [isExporting, setIsExporting] = useState(false);

  const debouncedSearch = useDebouncedValue(filters.search, 300);

  // Reset to page 1 whenever filters change
  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, filters.fromDate, filters.toDate, filters.action, filters.actionSource, pageSize]);

  // Build query params — server handles pagination + filtering
  const queryParams = useMemo(
    () => ({
      from_date: filters.fromDate || undefined,
      to_date: filters.toDate || undefined,
      action: filters.action || undefined,
      action_source: filters.actionSource || undefined,
      search: debouncedSearch || undefined,
      page,
      page_size: pageSize,
    }),
    [filters.fromDate, filters.toDate, filters.action, filters.actionSource, debouncedSearch, page, pageSize],
  );

  const { data, isLoading, isError, error, refetch } = useAuditLogs(queryParams);
  const exportMutation = useExportAuditLogs();

  // Client-side sorting of the current page (server returns unsorted within page)
  const sortedLogs = useMemo(() => {
    const rows = [...(data?.data ?? [])];
    rows.sort((a, b) => {
      const aVal = String((a as Record<string, unknown>)[sortField] ?? "");
      const bVal = String((b as Record<string, unknown>)[sortField] ?? "");
      return sortOrder === "asc" ? aVal.localeCompare(bVal) : bVal.localeCompare(aVal);
    });
    return rows;
  }, [data?.data, sortField, sortOrder]);

  const totalEvents = data?.total_events ?? 0;
  const totalPages = data?.total_pages ?? 1;

  // ── handlers ────────────────────────────────────────────────────────────────

  const handleSort = useCallback(
    (field: string) => {
      if (sortField === field) {
        setSortOrder((prev) => (prev === "asc" ? "desc" : "asc"));
      } else {
        setSortField(field);
        setSortOrder("desc");
      }
    },
    [sortField],
  );

  const handleReset = useCallback(() => {
    setFilters(DEFAULT_FILTERS);
    setPage(1);
  }, []);

  const buildExportBody = useCallback(
    (fmt: "CSV" | "XLSX" | "PDF") => ({
      from_date: filters.fromDate || undefined,
      to_date: filters.toDate || undefined,
      action: filters.action || undefined,
      action_source: filters.actionSource || undefined,
      search: debouncedSearch || undefined,
      format: fmt,
    }),
    [filters, debouncedSearch],
  );

  const handleExport = useCallback(
    async (fmt: "CSV" | "XLSX" | "PDF", ext: string, label: string) => {
      if (isExporting) return;
      setIsExporting(true);
      const toastId = toast.loading(`Exporting Audit Logs (${label})…`);
      try {
        const result = await exportMutation.mutateAsync(buildExportBody(fmt));
        const downloadPath = result?.data?.download_path;
        if (downloadPath) {
          const blob = await downloadAuditLogExportFile(downloadPath);
          const link = document.createElement("a");
          link.href = URL.createObjectURL(blob);
          link.download = `Attendance_Audit_Logs_${filters.fromDate ?? "all"}_to_${filters.toDate ?? "all"}.${ext}`;
          link.click();
          URL.revokeObjectURL(link.href);
        }
        toast.dismiss(toastId);
        toast.success(`Audit Logs exported as ${label}`);
      } catch (e) {
        toast.dismiss(toastId);
        toast.error(e instanceof Error ? e.message : "Export failed");
      } finally {
        setIsExporting(false);
      }
    },
    [isExporting, exportMutation, buildExportBody, filters],
  );

  // ── render ──────────────────────────────────────────────────────────────────

  return (
    <div className={cn(attendanceAdminRoot, "print:bg-white print:p-0")}>

      {/* Error banner */}
      {isError && (
        <div className="mx-4 sm:mx-6 mt-4 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-500/10 dark:border-red-500/20 dark:text-red-400">
          <AlertCircle className="h-4 w-4 shrink-0" />
          {error instanceof Error ? error.message : "Failed to load audit logs."}
        </div>
      )}

      {/* ── Filter bar ─────────────────────────────────────────────────────── */}
      <div className="px-4 sm:px-6 py-3 border-b border-slate-100 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80 backdrop-blur-sm">
        <div className="flex flex-wrap items-center gap-2">

          {/* Search */}
          <div className="relative flex-1 min-w-[180px] max-w-xs">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 pointer-events-none" />
            <input
              type="text"
              placeholder="Search name / code / table…"
              value={filters.search}
              onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value }))}
              className="w-full h-8 pl-8 pr-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-700 dark:text-slate-200 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-violet-400"
            />
          </div>

          {/* Date range */}
          <div className="flex items-center gap-1.5">
            <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400 shrink-0">From</span>
            <input
              type="date"
              value={filters.fromDate}
              max={filters.toDate || undefined}
              onChange={(e) => setFilters((f) => ({ ...f, fromDate: e.target.value }))}
              className="h-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs px-2.5 focus:outline-none focus:ring-2 focus:ring-violet-400 text-slate-700 dark:text-slate-200"
            />
            <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400 shrink-0">To</span>
            <input
              type="date"
              value={filters.toDate}
              min={filters.fromDate || undefined}
              onChange={(e) => setFilters((f) => ({ ...f, toDate: e.target.value }))}
              className="h-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs px-2.5 focus:outline-none focus:ring-2 focus:ring-violet-400 text-slate-700 dark:text-slate-200"
            />
          </div>

          {/* Action filter */}
          <FilterSelect
            value={filters.action}
            onChange={(v) => setFilters((f) => ({ ...f, action: v }))}
            options={ACTION_OPTIONS}
          />

          {/* Reset */}
          <button
            type="button"
            onClick={handleReset}
            className="h-8 px-3 flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-bold text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors shrink-0"
          >
            <FilterX className="w-3.5 h-3.5" />
            Reset
          </button>

          {/* Spacer */}
          <div className="flex-1" />

          {/* Refresh */}
          <button
            type="button"
            onClick={() => refetch()}
            disabled={isLoading}
            className="h-8 w-8 flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors shrink-0"
            title="Refresh"
          >
            <RefreshCw className={cn("w-3.5 h-3.5 text-slate-500", isLoading && "animate-spin text-violet-500")} />
          </button>

          {/* Export */}
          <AttendanceExportMenu
            disabled={isExporting}
            items={[
              defaultExportItems.excel(() => handleExport("XLSX", "xlsx", "Excel")),
              defaultExportItems.csv(() => handleExport("CSV", "csv", "CSV")),
              defaultExportItems.pdf(() => handleExport("PDF", "pdf", "PDF")),
            ]}
          />
        </div>
      </div>

      {/* ── Content ────────────────────────────────────────────────────────── */}
      <div className={attendanceAdminScroll}>
        <div className={attendanceAdminInner}>
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden flex flex-col">

            {/* Card header */}
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between flex-shrink-0">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">Attendance Audit Logs</h3>
                <p className="text-[10px] text-slate-400 dark:text-slate-500 mt-0.5">
                  Complete record of every create, update, delete, approve, reject, lock and unlock action inside the Attendance module.
                </p>
              </div>
              {!isLoading && (
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest shrink-0 ml-4">
                  {totalEvents.toLocaleString()} record{totalEvents !== 1 ? "s" : ""}
                </span>
              )}
            </div>

            {/* Table */}
            <AuditLogsTable
              logs={sortedLogs}
              isLoading={isLoading}
              sortField={sortField}
              sortOrder={sortOrder}
              onSort={handleSort}
              currentPage={page}
              pageSize={pageSize}
              totalRecords={totalEvents}
              totalPages={totalPages}
              onPageChange={setPage}
              onPageSizeChange={(s) => { setPageSize(s); setPage(1); }}
              onRowClick={setSelectedLog}
            />
          </div>
        </div>
      </div>

      {/* ── Drawer ─────────────────────────────────────────────────────────── */}
      <AuditLogDrawer
        log={selectedLog}
        onClose={() => setSelectedLog(null)}
      />
    </div>
  );
}
