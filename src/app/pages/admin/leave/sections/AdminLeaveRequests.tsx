import { useEffect, useMemo, useState } from "react";
import { Download, Loader2, SlidersHorizontal } from "lucide-react";
import { z } from "zod";
import { toast } from "sonner";
 
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "../../../../components/ui/pagination";
 
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "../../../../components/ui/table";
 
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../../../components/ui/select";
import { cn } from "../../../../components/ui/utils";
 
import { AdminLeaveRequestDrawer } from "./components/AdminLeaveRequestDrawer";
// import { PermissionGate } from "@/components/ui/PermissionGate";
// import { PERMISSIONS } from "@/constants/permissions";
import { useAdminLeaveRequestsStore } from "../../../../modules/adminLeave/store";
import {
  useAdminLeaveApplications,
  useDownloadLeaveReport,
} from "../../../../modules/adminLeave/useAdminLeave";
import type {
  LeaveReportFormat,
  LeaveReportType,
} from "../../../../modules/adminLeave/api";
import {
  LeaveFilterBar,
  type LeaveFilterOptions,
  type LeaveFilterValues,
} from "../../../../components/leaves/LeaveFilterBar";
import { useOrganizationDepartments } from "@/hooks/useEmployees";
import { useLeaveTypes } from "@/hooks/useLeave";
 
// Advanced filters drawer (disabled in this view)
 
// import { CategoryFilter } from "../../../../components/filters/CategoryFilter";
// import { SearchFilter } from "../../../../components/filters/SearchFilter";
// import { StatusFilter } from "../../../../components/filters/StatusFilter";
 
import {
  DEFAULT_ADVANCED_FILTERS,
  // LEAVE_CATEGORY_OPTIONS,
  // LEAVE_STATUS_OPTIONS,
  type AdvancedLeaveFilters,
} from "../../../../components/filters/constants";
 
import type {
  AdminLeaveRequestRow,
  LeaveCategory,
  LeaveRequestStatus,
} from "../../../../modules/adminLeave/types";
 
const STATUS_BADGE: Record<LeaveRequestStatus, string> = {
  DRAFT: "bg-secondary text-foreground border-border",
  PENDING: "bg-secondary text-foreground border-border",
  APPROVED: "bg-foreground text-primary-foreground border-border",
  // PENDING: "bg-secondary text-foreground border-border",
  REJECTED: "bg-secondary text-foreground border-border",
  CANCELLED: "bg-secondary text-foreground border-border",
  REVOKED: "bg-secondary text-foreground border-border",
};
 
 
const LEGACY_REPORT_TYPES: Array<{
  value: LeaveReportType;
  label: string;
}> = [
  { value: "applications", label: "Leave Applications Report" },
  { value: "balance", label: "Leave Balance Report" },
  { value: "approval-history", label: "Leave Approval History" },
  { value: "accrual", label: "Accrual Report" },
  { value: "comp-off", label: "Comp-Off Report" },
  { value: "department-summary", label: "Department / Team Summary" },
];
 
const LEGACY_FORMAT_OPTIONS: Array<{ value: LeaveReportFormat; label: string }> = [
  { value: "xlsx", label: "Excel" },
  { value: "csv", label: "CSV" },
];
 
const LEGACY_REPORT_STATUS_OPTIONS = [
  // { value: "all", label: "All Status" },
  { value: "pending", label: "Pending" },
  { value: "approved", label: "Approved" },
  { value: "rejected", label: "Rejected" },
  { value: "cancelled", label: "Cancelled" },
];
 
const legacyReportFiltersSchema = z
  .object({
    dateFrom: z.string(),
    dateTo: z.string(),
  })
  .refine(
    (value) => !value.dateFrom || !value.dateTo || value.dateFrom <= value.dateTo,
    {
      message: "End date must be on or after start date.",
      path: ["dateTo"],
    },
  );
 
const legacyReportSelectClass =
  "flat-input h-9 w-full min-w-[180px] rounded-xl bg-white/72 backdrop-blur-md border border-border text-xs font-semibold";
 
function parseLegacyReportFilename(
  contentDisposition?: string,
  fallback = "leave-report.csv",
) {
  if (!contentDisposition) return fallback;
  const match = /filename="?([^"]+)"?/i.exec(contentDisposition);
  return match?.[1] ?? fallback;
}

function matchesLegacyReportStatus(
  rowStatus: LeaveRequestStatus,
  filterStatus: string,
) {
  if (filterStatus === "all") return true;
  const normalized = rowStatus.toLowerCase();
  if (filterStatus === "pending") {
    return (
      normalized === "pending" ||
      normalized === "submitted" ||
      normalized === "draft"
    );
  }
  return normalized === filterStatus.toLowerCase();
}

function matchesLegacyDateRange(
  rowFrom: string,
  rowTo: string,
  dateFrom: string,
  dateTo: string,
) {
  if (!dateFrom && !dateTo) return true;
  if (dateFrom && rowTo < dateFrom) return false;
  if (dateTo && rowFrom > dateTo) return false;
  return true;
}

async function extractDownloadError(error: unknown): Promise<string> {
  if (error && typeof error === "object" && "response" in error) {
    const response = (error as { response?: { data?: Blob } }).response;
    if (response?.data instanceof Blob) {
      try {
        const text = await response.data.text();
        const parsed = JSON.parse(text) as {
          detail?: string;
          message?: string;
          format?: string[];
        };
        if (typeof parsed.detail === "string") return parsed.detail;
        if (Array.isArray(parsed.format)) return parsed.format.join(", ");
        if (typeof parsed.message === "string") return parsed.message;
      } catch {
        // fall through
      }
    }
  }
  return error instanceof Error ? error.message : "Failed to download report.";
}
 
// Saved views helpers removed — advanced drawer is currently disabled
 
function StatusPill({
  status,
}: {
  status: LeaveRequestStatus;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-[11px] font-semibold",
        STATUS_BADGE[status],
      )}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current opacity-60" />
      {status}
    </span>
  );
}
 
function Checkbox({
  checked,
  onChange,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className={cn(
        "flex h-5 w-5 items-center justify-center rounded-md border border-border bg-card transition-colors",
        checked &&
          "border-border bg-foreground text-primary-foreground",
      )}
      aria-pressed={checked}
      aria-label="Select row"
    >
      {checked && (
        <span className="text-[10px] font-bold">✓</span>
      )}
    </button>
  );
}
 
export function AdminLeaveRequests() {
  const [query, setQuery] = useState("");
  const [searchValue, setSearchValue] = useState("");
 
  const [category, setCategory] = useState<
    LeaveCategory | "ALL"
  >("ALL");
 
  const [status, setStatus] = useState<
    LeaveRequestStatus | "ALL"
  >("ALL");
 
  const [advancedFilters, setAdvancedFilters] =
    useState<AdvancedLeaveFilters>(
      DEFAULT_ADVANCED_FILTERS,
    );
 
  // advanced filter drawer disabled — no local drawer state
 
  const [selected, setSelected] = useState<
    Record<string, boolean>
  >({});
 
  const [drawerRow, setDrawerRow] =
    useState<AdminLeaveRequestRow | null>(null);
 
  // saved views / active view state removed (advanced views disabled)
 
  const [page, setPage] = useState(1);
 
  const pageSize = 10;
 
  const { activeRows } = useAdminLeaveRequestsStore();
 
  const [reportType, setReportType] = useState<LeaveReportType>("applications");
  const [reportEmployeeId, setReportEmployeeId] = useState("all");
  const [reportFilters, setReportFilters] = useState<LeaveFilterValues>({
    search: "",
    department: "all",
    teams: "all",
    dateFrom: "",
    dateTo: "",
    leaveType: "all",
    status: "all",
  });
 
  const { data: applicationsData } = useAdminLeaveApplications();
  const { data: departments = [] } = useOrganizationDepartments();
  const { data: leaveTypes = [] } = useLeaveTypes();
  const downloadReportMutation = useDownloadLeaveReport();
 
  const reportEmployeeOptions = useMemo(() => {
    const seen = new Map<string, string>();
    for (const row of activeRows) {
      seen.set(row.employee.employee_code, row.employee.employee_name);
    }
    return Array.from(seen.entries())
      .map(([id, name]) => ({ id, name }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [activeRows]);
 
  const reportFilterOptions: LeaveFilterOptions = useMemo(
    () => ({
      departments: departments.map((department) => ({
        id: department.id,
        name: department.name,
      })),
      teams: departments.map((department) => ({
        id: department.id,
        name: department.name,
      })),
      leaveTypes: leaveTypes.map((leaveType) => ({
        code: leaveType.id,
        name: leaveType.name,
      })),
      statuses: LEGACY_REPORT_STATUS_OPTIONS,
    }),
    [departments, leaveTypes],
  );
 
  // Bridges so the report filters (which use real department/leave-type IDs)
  // can also filter the mock table rows below (which store plain names/codes).
  const selectedDepartmentName = useMemo(() => {
    if (reportFilters.department === "all") return null;
    return (
      departments.find((d) => d.id === reportFilters.department)?.name ?? null
    );
  }, [departments, reportFilters.department]);
 
  const selectedLeaveTypeName = useMemo(() => {
    if (reportFilters.leaveType === "all") return null;
    return (
      leaveTypes.find((lt) => lt.id === reportFilters.leaveType)?.name ?? null
    );
  }, [leaveTypes, reportFilters.leaveType]);

  const selectedLeaveTypeCode = useMemo(() => {
    if (reportFilters.leaveType === "all") return null;
    return (
      leaveTypes.find((lt) => lt.id === reportFilters.leaveType)?.code ?? null
    );
  }, [leaveTypes, reportFilters.leaveType]);

  const selectedTeamName = useMemo(() => {
    if (reportFilters.teams === "all") return null;
    return (
      departments.find((department) => department.id === reportFilters.teams)
        ?.name ?? null
    );
  }, [departments, reportFilters.teams]);

  const selectedMockEmployee = useMemo(() => {
    if (reportEmployeeId === "all") return null;
    return (
      reportEmployeeOptions.find((employee) => employee.id === reportEmployeeId) ??
      null
    );
  }, [reportEmployeeId, reportEmployeeOptions]);
 
  const resetReportFilters = () => {
    setReportEmployeeId("all");
    setReportFilters({
      search: "",
      department: "all",
      teams: "all",
      dateFrom: "",
      dateTo: "",
      leaveType: "all",
      status: "all",
    });
  };
 
  const resolveApiEmployeeId = () => {
    if (reportEmployeeId === "all") return undefined;
    const mockEmployee = selectedMockEmployee;
    const apiEmployee = (applicationsData?.items ?? []).find(
      (row) =>
        row.employee_id === reportEmployeeId ||
        (mockEmployee &&
          (row.employee_code === mockEmployee.id ||
            row.employee_name === mockEmployee.name)),
    );
    return apiEmployee?.employee_id;
  };

  const handleReportDownload = async (format: LeaveReportFormat) => {
    const validation = legacyReportFiltersSchema.safeParse({
      dateFrom: reportFilters.dateFrom,
      dateTo: reportFilters.dateTo,
    });
    if (!validation.success) {
      toast.error(validation.error.issues[0]?.message ?? "Invalid filters.");
      return;
    }

    const apiEmployeeId = resolveApiEmployeeId();

    try {
      const result = await downloadReportMutation.mutateAsync({
        reportType,
        format,
        dateFrom: reportFilters.dateFrom || undefined,
        dateTo: reportFilters.dateTo || undefined,
        department: reportFilters.department,
        employee: apiEmployeeId,
        leaveType: reportFilters.leaveType,
        status: reportFilters.status,
      });
 
      const contentType =
        typeof result.response.headers["content-type"] === "string"
          ? result.response.headers["content-type"]
          : "application/octet-stream";
      const contentDisposition =
        typeof result.response.headers["content-disposition"] === "string"
          ? result.response.headers["content-disposition"]
          : undefined;

      const blob = new Blob([result.response.data], {
        type: contentType,
      });
      const filename = parseLegacyReportFilename(
        contentDisposition,
        `leave-${reportType}.${format}`,
      );
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = filename;
      anchor.click();
      URL.revokeObjectURL(url);
      toast.success("Report downloaded.");
    } catch (error) {
      toast.error(await extractDownloadError(error));
    }
  };
 
  // department/employee/location/business unit option lists removed — not used
 
  useEffect(() => {
    const timeout = window.setTimeout(() => {
      setQuery(searchValue.trim());
      setPage(1);
    }, 300);

    return () => window.clearTimeout(timeout);
  }, [searchValue]);

  useEffect(() => {
    setPage(1);
  }, [reportFilters, reportEmployeeId, reportType]);

  const filtered = useMemo(() => {
    const q = reportFilters.search.trim().toLowerCase();

    return activeRows.filter((r) => {
      const matchReportSearch =
        !q ||
        r.employee.employee_name.toLowerCase().includes(q) ||
        r.employee.employee_code.toLowerCase().includes(q) ||
        r.leave_type.name.toLowerCase().includes(q) ||
        r.leave_type.code.toLowerCase().includes(q) ||
        r.employee.department.toLowerCase().includes(q);

      const matchQuery =
        !query ||
        r.employee.employee_name.toLowerCase().includes(query.toLowerCase()) ||
        r.employee.employee_code.toLowerCase().includes(query.toLowerCase()) ||
        r.leave_type.name.toLowerCase().includes(query.toLowerCase()) ||
        r.leave_type.code.toLowerCase().includes(query.toLowerCase());

      const matchStatus =
        status === "ALL" || r.status === status;

      const matchCategory =
        category === "ALL" ||
        r.category === category;

      const matchDepartment =
        advancedFilters.department === "ALL" ||
        r.employee.department ===
          advancedFilters.department;

      const matchReportDepartment =
        !selectedDepartmentName ||
        r.employee.department === selectedDepartmentName;

      const matchReportTeam =
        !selectedTeamName ||
        r.employee.department === selectedTeamName;

      const matchReportLeaveType =
        reportFilters.leaveType === "all" ||
        r.leave_type.id === reportFilters.leaveType ||
        (selectedLeaveTypeName &&
          r.leave_type.name.toLowerCase() ===
            selectedLeaveTypeName.toLowerCase()) ||
        (selectedLeaveTypeCode &&
          r.leave_type.code.toLowerCase() ===
            selectedLeaveTypeCode.toLowerCase());

      const matchReportStatus = matchesLegacyReportStatus(
        r.status,
        reportFilters.status,
      );

      const matchReportDates = matchesLegacyDateRange(
        r.from_date,
        r.to_date,
        reportFilters.dateFrom,
        reportFilters.dateTo,
      );

      const matchReportEmployee =
        !selectedMockEmployee ||
        r.employee.employee_code === selectedMockEmployee.id ||
        r.employee.employee_name === selectedMockEmployee.name;

      return (
        matchReportSearch &&
        matchQuery &&
        matchStatus &&
        matchCategory &&
        matchDepartment &&
        matchReportDepartment &&
        matchReportTeam &&
        matchReportLeaveType &&
        matchReportStatus &&
        matchReportDates &&
        matchReportEmployee
      );
    });
  }, [
    activeRows,
    query,
    status,
    category,
    advancedFilters,
    reportFilters,
    selectedDepartmentName,
    selectedTeamName,
    selectedLeaveTypeName,
    selectedLeaveTypeCode,
    selectedMockEmployee,
  ]);
 
  const pageCount = Math.max(
    1,
    Math.ceil(filtered.length / pageSize),
  );
 
  const clampedPage = Math.min(page, pageCount);
 
  const slice = filtered.slice(
    (clampedPage - 1) * pageSize,
    clampedPage * pageSize,
  );
 
  const allVisibleSelected =
    slice.length > 0 &&
    slice.every((r) => selected[r.id]);
 
  const someVisibleSelected = slice.some(
    (r) => selected[r.id],
  );
 
  // selectedCount removed — bulk actions currently disabled
 
  const activeFilterCount = [
    reportFilters.search ? 1 : 0,
    reportFilters.department !== "all" ? 1 : 0,
    reportFilters.teams !== "all" ? 1 : 0,
    reportFilters.leaveType !== "all" ? 1 : 0,
    reportFilters.status !== "all" ? 1 : 0,
    reportFilters.dateFrom ? 1 : 0,
    reportFilters.dateTo ? 1 : 0,
    reportEmployeeId !== "all" ? 1 : 0,
  ].reduce((total, next) => total + next, 0);
 
  // applyView removed — saved views / advanced drawer disabled
 
return (
  <div className="space-y-5">
 
    {/* ========================= Toolbar ========================= */}
    <div className="overflow-hidden rounded-[22px] border border-border bg-card shadow-sm">
 
      {/* Header */}
      <div className="flex flex-col gap-5 border-b border-border px-6 py-5 xl:flex-row xl:items-center xl:justify-between">
 
        {/* Title */}
        {/* <div className="min-w-fit">
          <h2 className="text-[18px] font-semibold tracking-tight text-foreground">
            Leave Requests Management
          </h2>
        </div> */}
 
        {/* Filters */}
        <div className="flex flex-1 flex-wrap items-center justify-center gap-3">
 
          {/* Search */}
          {/* <div className="w-full max-w-[320px]">
            <SearchFilter
              value={searchValue}
              onChange={(value) => {
                setSearchValue(value);
              }}
              onClear={() => {
                setSearchValue("");
                setQuery("");
                setPage(1);
              }}
            />
          </div> */}
 
          {/* Category */}
          {/* <div className="min-w-[170px]">
            <CategoryFilter
              value={category}
              options={LEAVE_CATEGORY_OPTIONS}
              onChange={(value) => {
                setCategory(value as LeaveCategory | "ALL");
                setActiveViewId("ALL");
                setPage(1);
              }}
            />
          </div> */}
 
          {/* Status */}
          {/* <div className="min-w-[160px]">
            <StatusFilter
              value={status}
              options={LEAVE_STATUS_OPTIONS}
              onChange={(value) => {
                setStatus(value as LeaveRequestStatus | "ALL");
                setActiveViewId("ALL");
                setPage(1);
              }}
            />
          </div> */}
 
          {/* Advanced Filters */}
          {/* <div className="min-w-[190px]">
            <AdvancedFilterDrawer
              open={drawerOpen}
              onOpenChange={setDrawerOpen}
              query={searchValue}
              category={category}
              status={status}
              advancedFilters={advancedFilters}
              onFilterChange={(key, value) => {
                setAdvancedFilters((prev) => ({
                  ...prev,
                  [key]: value,
                }));
 
                setActiveViewId("ALL");
                setPage(1);
              }}
              onReset={() => {
                setSearchValue("");
                setQuery("");
                setCategory("ALL");
                setStatus("ALL");
 
                setAdvancedFilters(
                  DEFAULT_ADVANCED_FILTERS,
                );
 
                setActiveViewId("ALL");
                setPage(1);
              }}
              onSaveView={(name) => {
                const next: SavedView = {
                  id: `view-${Date.now()}`,
                  name,
                  query: searchValue,
                  category,
                  status,
                  advancedFilters,
                };
 
                const updated = [next, ...views];
 
                setViews(updated);
 
                writeViews(updated);
 
                setActiveViewId(next.id);
              }}
              views={views}
              activeViewId={activeViewId}
              onApplyView={applyView}
              departmentOptions={departmentOptions}
              employeeOptions={employeeOptions}
              locationOptions={locationOptions}
              businessUnitOptions={businessUnitOptions}
            />
          </div>
        </div> */}
 
        {/* Stats */}
        {/* <div className="flex items-center gap-3 whitespace-nowrap text-sm text-muted-foreground">
          <span>{activeFilterCount} Active Filters</span>
 
          <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground/40" />
 
          <span>{filtered.length} records</span> */}
        </div>
      </div>
 
      {/* ========================= Report Filters + Export ========================= */}
      <div className="flex flex-col gap-4 border-b border-border bg-muted/10 px-6 py-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
          <div className="flex flex-wrap items-end gap-3">
            <div className="space-y-1.5">
              <label className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                Report Type
              </label>
              <Select
                value={reportType}
                onValueChange={(value) => setReportType(value as LeaveReportType)}
              >
                <SelectTrigger className={legacyReportSelectClass}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {LEGACY_REPORT_TYPES.map((report) => (
                    <SelectItem key={report.value} value={report.value}>
                      {report.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
 
            <div className="space-y-1.5">
              <label className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                Employee
              </label>
              <Select value={reportEmployeeId} onValueChange={setReportEmployeeId}>
                <SelectTrigger className={legacyReportSelectClass}>
                  <SelectValue placeholder="All Employees" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Employees</SelectItem>
                  {reportEmployeeOptions.map((employee) => (
                    <SelectItem key={employee.id} value={employee.id}>
                      {employee.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
 
          <div className="flex items-center gap-2">
            {LEGACY_FORMAT_OPTIONS.map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => handleReportDownload(option.value)}
                disabled={downloadReportMutation.isPending}
                className="flat-input inline-flex h-9 items-center gap-2 rounded-xl border border-border bg-white/72 px-4 text-xs font-semibold text-foreground backdrop-blur-md transition-colors hover:bg-secondary/60 disabled:opacity-50"
              >
                {downloadReportMutation.isPending ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Download className="h-3.5 w-3.5" />
                )}
                {option.label}
              </button>
            ))}
          </div>
        </div>
 
        <LeaveFilterBar
          filters={reportFilters}
          setFilters={setReportFilters}
          options={reportFilterOptions}
          onReset={resetReportFilters}
        />

        <p className="text-xs text-muted-foreground">
          {activeFilterCount} active filter{activeFilterCount === 1 ? "" : "s"} ·{" "}
          {filtered.length} record{filtered.length === 1 ? "" : "s"}
        </p>
      </div>
 
      {/* ========================= Bulk Actions ========================= */}
      {/* <div className="flex flex-col gap-4 bg-muted/20 px-6 py-4 lg:flex-row lg:items-center lg:justify-between"> */}
 
        {/* Left */}
        {/* <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-border bg-background">
            <SlidersHorizontal className="h-4 w-4 text-muted-foreground" />
          </div>
 
          <p className="text-sm font-medium text-muted-foreground">
            {selectedCount > 0
              ? `${selectedCount} rows selected`
              : "No rows selected"}
          </p>
        </div> */}
 
        {/* Right */}
        {/* <div className="flex flex-wrap items-center gap-3">
          <PermissionGate permission={PERMISSIONS.LEAVE.APPROVE}>
            <button
              type="button"
              disabled={selectedCount === 0}
              className="inline-flex h-10 items-center justify-center rounded-xl border border-border bg-background px-5 text-sm font-medium text-foreground shadow-sm transition hover:bg-muted disabled:opacity-50"
            >
              Bulk Approve
            </button>
          </PermissionGate>
 
          <PermissionGate permission={PERMISSIONS.LEAVE.REJECT}>
            <button
              type="button"
              disabled={selectedCount === 0}
              className="inline-flex h-10 items-center justify-center rounded-xl border border-border bg-background px-5 text-sm font-medium text-foreground shadow-sm transition hover:bg-muted disabled:opacity-50"
            >
              Bulk Reject
            </button>
          </PermissionGate>
 
          <button
            type="button"
            disabled={selectedCount === 0}
            onClick={() => setSelected({})}
            className="inline-flex h-10 items-center justify-center rounded-xl border border-border bg-background px-5 text-sm font-medium text-foreground shadow-sm transition hover:bg-muted disabled:opacity-50"
          >
            Clear
          </button>
        </div>
      </div> */}
 
      {/* ========================= Table ========================= */}
      <div className="relative overflow-auto">
        <Table className="w-full">
 
          <TableHeader className="sticky top-0 z-10">
            <TableRow className="bg-muted/30 hover:bg-muted/30">
 
              <TableHead className="px-6">
                <div className="flex items-center gap-2">
                  <Checkbox
                    checked={allVisibleSelected}
                    onChange={(v) => {
                      if (!v) {
                        const next = {
                          ...selected,
                        };
 
                        for (const r of slice)
                          delete next[r.id];
 
                        setSelected(next);
                      } else {
                        const next = {
                          ...selected,
                        };
 
                        for (const r of slice)
                          next[r.id] = true;
 
                        setSelected(next);
                      }
                    }}
                  />
 
                  {someVisibleSelected &&
                    !allVisibleSelected && (
                      <span className="text-[10px] text-muted-foreground">
                        (partial)
                      </span>
                    )}
                </div>
              </TableHead>
 
              {[
                "Employee",
                "Employee Code",
                "Department",
                "Leave Type",
                "From",
                "To",
                "Total Days",
                "Duration",
                "Applied On",
                "Reason",
                "Backup Employee",
                "Status",
                "Current Approver",
                "Payroll Lock",
                "Workflow Level",
              ].map((h) => (
                <TableHead
                  key={h}
                  className="px-2 text-[10px] font-semibold uppercase tracking-[0.08em] text-muted-foreground"
                >
                  {h}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
 
          <TableBody>
            {slice.map((r) => (
              <TableRow
                key={r.id}
                className="cursor-pointer border-b border-border/60 transition-colors hover:bg-muted/20"
                onClick={() => setDrawerRow(r)}
              >
 
                <TableCell
                  className="px-6"
                  onClick={(e) =>
                    e.stopPropagation()
                  }
                >
                  <Checkbox
                    checked={!!selected[r.id]}
                    onChange={(v) =>
                      setSelected((prev) => ({
                        ...prev,
                        [r.id]: v,
                      }))
                    }
                  />
                </TableCell>
 
                <TableCell className="px-2">
                  <div className="flex items-center gap-3">
 
                    <div
                      className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-foreground text-xs font-bold text-primary-foreground"
                      style={
                        r.employee.avatarColor
                          ? {
                              backgroundColor:
                                r.employee.avatarColor,
                            }
                          : undefined
                      }
                    >
                      {r.employee.initials ?? "—"}
                    </div>
 
                    <div className="min-w-0">
                      <p className="truncate text-[14px] font-semibold text-foreground">
                        {r.employee.employee_name}
                      </p>
 
                      <p className="truncate text-xs text-muted-foreground">
                        Approver:{" "}
                        {r.current_approver ?? "—"}
                      </p>
                    </div>
                  </div>
                </TableCell>
 
                <TableCell className="px-2 text-[13px] text-muted-foreground">
                  {r.employee.employee_code}
                </TableCell>
 
                <TableCell className="px-2 text-[13px] text-muted-foreground">
                  {r.employee.department}
                </TableCell>
 
                <TableCell className="whitespace-nowrap px-2 text-[13px] font-medium text-foreground">
                  {r.leave_type.name}
 
                  <span className="text-xs text-muted-foreground">
                    {" "}
                    ({r.leave_type.code})
                  </span>
                </TableCell>
 
                <TableCell className="px-2 text-[13px] text-muted-foreground">
                  {r.from_date}
                </TableCell>
 
                <TableCell className="px-2 text-[13px] text-muted-foreground">
                  {r.to_date}
                </TableCell>
 
                <TableCell className="px-2 text-[13px] font-semibold text-foreground">
                  {r.total_days}
                </TableCell>
 
                <TableCell className="px-2 text-[13px] text-muted-foreground">
                  {r.duration}
                </TableCell>
 
                <TableCell className="px-2 text-[13px] text-muted-foreground">
                  {r.applied_on}
                </TableCell>
 
                <TableCell className="max-w-[220px] px-2">
                  <p
                    className="truncate text-[13px] text-muted-foreground"
                    title={r.reason}
                  >
                    {r.reason}
                  </p>
                </TableCell>
 
                <TableCell className="px-2 text-[13px] text-muted-foreground">
                  {r.backup_employee ?? "—"}
                </TableCell>
 
                <TableCell className="px-2">
                  <StatusPill status={r.status} />
                </TableCell>
 
                <TableCell className="px-2 text-[13px] text-muted-foreground">
                  {r.current_approver ?? "—"}
                </TableCell>
 
                <TableCell className="px-2">
                  <span className="rounded-md border border-border bg-secondary px-2 py-1 text-[11px] font-medium text-muted-foreground">
                    {r.payroll_lock}
                  </span>
                </TableCell>
 
                <TableCell className="px-2">
                  <span className="rounded-md border border-border bg-secondary px-2 py-1 text-[11px] font-medium text-muted-foreground">
                    L{r.workflow_level}
                  </span>
                </TableCell>
 
              </TableRow>
            ))}
 
            {slice.length === 0 && (
              <TableRow>
                <TableCell
                  colSpan={16}
                  className="px-6 py-14 text-center"
                >
                  <div className="flex flex-col items-center">
 
                    <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-border bg-secondary">
                      <SlidersHorizontal className="h-6 w-6 text-muted-foreground" />
                    </div>
 
                    <p className="mt-3 text-sm font-semibold text-foreground">
                      No results
                    </p>
 
                    <p className="mt-1 text-xs text-muted-foreground">
                      Try adjusting search,
                      status, or filters.
                    </p>
                  </div>
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
 
      {/* ========================= Footer ========================= */}
      <div className="flex flex-col gap-3 border-t border-border px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
 
        <p className="text-xs font-medium text-muted-foreground">
          Showing{" "}
          {(clampedPage - 1) * pageSize + 1}–
          {Math.min(
            clampedPage * pageSize,
            filtered.length,
          )}{" "}
          of {filtered.length}
        </p>
 
        <Pagination className="justify-end">
          <PaginationContent>
 
            <PaginationItem>
              <PaginationPrevious
                href="#"
                onClick={(e) => {
                  e.preventDefault();
 
                  setPage((p) =>
                    Math.max(1, p - 1),
                  );
                }}
              />
            </PaginationItem>
 
            {Array.from({
              length: Math.min(5, pageCount),
            }).map((_, i) => {
              const num = i + 1;
 
              return (
                <PaginationItem key={num}>
                  <PaginationLink
                    href="#"
                    isActive={num === clampedPage}
                    onClick={(e) => {
                      e.preventDefault();
                      setPage(num);
                    }}
                  >
                    {num}
                  </PaginationLink>
                </PaginationItem>
              );
            })}
 
            <PaginationItem>
              <PaginationNext
                href="#"
                onClick={(e) => {
                  e.preventDefault();
 
                  setPage((p) =>
                    Math.min(pageCount, p + 1),
                  );
                }}
              />
            </PaginationItem>
 
          </PaginationContent>
        </Pagination>
      </div>
    </div>
 
    {/* Bottom Card */}
    <div className="rounded-[22px] border border-border bg-card p-5 shadow-sm">
      <div className="flex items-start justify-between gap-4">
 
        <div>
          <h3 className="text-sm font-semibold text-foreground">
            Detail Drawer
          </h3>
 
          <p className="mt-1 text-xs text-muted-foreground">
            Click any row to open an audit-ready
            request view.
          </p>
        </div>
 
        <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl border border-border bg-secondary">
          <SlidersHorizontal className="h-5 w-5 text-muted-foreground" />
        </div>
      </div>
    </div>
 
    <AdminLeaveRequestDrawer
      row={drawerRow}
      open={!!drawerRow}
      onOpenChange={(o) => {
        if (!o) setDrawerRow(null);
      }}
    />
  </div>
);
}
 