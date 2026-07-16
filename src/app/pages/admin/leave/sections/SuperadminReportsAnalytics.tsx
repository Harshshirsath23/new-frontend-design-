import { useMemo, useState } from "react";
import { motion } from "motion/react";
import { BarChart3, Download, Loader2 } from "lucide-react";
import { z } from "zod";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../../../components/ui/select";
import { Button } from "../../../../components/ui/button";
import { cn } from "../../../../components/ui/utils";
import {
  LeaveFilterBar,
  type LeaveFilterValues,
  type LeaveFilterOptions,
} from "../../../../components/leaves/LeaveFilterBar";
import { LeaveAdminPageShell } from "../../../../components/leaves/admin/LeaveAdminPageShell";
import { leaveAdminCard } from "../../../../components/leaves/admin/adminLeaveShell";
import { useDownloadLeaveReport, useAdminLeaveApplications } from "../../../../modules/adminLeave/useAdminLeave";
import type {
  LeaveReportFormat,
  LeaveReportType,
} from "../../../../modules/adminLeave/api";
import { useOrganizationDepartments } from "@/hooks/useEmployees";
import { useLeaveTypes } from "@/hooks/useLeave";
import { toast } from "sonner";

const REPORT_TYPES: Array<{ value: LeaveReportType; label: string; description: string }> = [
  {
    value: "applications",
    label: "Leave Applications Report",
    description: "All leave requests with employee, type, dates, and status.",
  },
  {
    value: "balance",
    label: "Leave Balance Report",
    description: "Allocated, used, and remaining balance per employee and leave type.",
  },
  {
    value: "approval-history",
    label: "Leave Approval History",
    description: "Approver actions, timestamps, and workflow stage.",
  },
  {
    value: "accrual",
    label: "Accrual Report",
    description: "Monthly accrual postings grouped by run type.",
  },
  {
    value: "comp-off",
    label: "Comp-Off Report",
    description: "Earned versus utilized comp-off balances.",
  },
  {
    value: "department-summary",
    label: "Department / Team Summary",
    description: "Approved leave utilization aggregated by department.",
  },
];

const FORMAT_OPTIONS: Array<{ value: LeaveReportFormat; label: string }> = [
  { value: "xlsx", label: "Excel" },
  { value: "pdf", label: "PDF" },
  { value: "csv", label: "CSV" },
];

const STATUS_FILTER_OPTIONS = [
  { value: "all", label: "All Status" },
  { value: "pending", label: "Pending" },
  { value: "approved", label: "Approved" },
  { value: "rejected", label: "Rejected" },
  { value: "cancelled", label: "Cancelled" },
];

const leaveReportFiltersSchema = z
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

const selectTriggerClass =
  "flat-input h-9 w-full min-w-[180px] rounded-xl bg-white/72 backdrop-blur-md border border-border text-xs font-semibold";

function parseFilename(contentDisposition?: string, fallback = "leave-report.csv") {
  if (!contentDisposition) return fallback;
  const match = /filename="?([^"]+)"?/i.exec(contentDisposition);
  return match?.[1] ?? fallback;
}

export function SuperadminReportsAnalytics() {
  const [reportType, setReportType] = useState<LeaveReportType>("applications");
  const [format, setFormat] = useState<LeaveReportFormat>("xlsx");
  const [employeeId, setEmployeeId] = useState("all");
  const [filters, setFilters] = useState<LeaveFilterValues>({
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
  const downloadMutation = useDownloadLeaveReport();

  const employeeOptions = useMemo(() => {
    const rows = applicationsData?.items ?? [];
    const seen = new Map<string, string>();
    for (const row of rows) {
      if (!row.employee_id) continue;
      seen.set(row.employee_id, row.employee_name || row.employee_code || row.employee_id);
    }
    return Array.from(seen.entries())
      .map(([id, name]) => ({ id, name }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [applicationsData?.items]);

  const filterOptions: LeaveFilterOptions = useMemo(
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
      statuses: STATUS_FILTER_OPTIONS,
    }),
    [departments, leaveTypes],
  );

  const activeReport = REPORT_TYPES.find((report) => report.value === reportType);

  const handleResetFilters = () => {
    setEmployeeId("all");
    setFilters({
      search: "",
      department: "all",
      teams: "all",
      dateFrom: "",
      dateTo: "",
      leaveType: "all",
      status: "all",
    });
  };

  const handleDownload = async () => {
    const validation = leaveReportFiltersSchema.safeParse({
      dateFrom: filters.dateFrom,
      dateTo: filters.dateTo,
    });
    if (!validation.success) {
      toast.error(validation.error.issues[0]?.message ?? "Invalid filters.");
      return;
    }

    try {
      const result = await downloadMutation.mutateAsync({
        reportType,
        format,
        dateFrom: filters.dateFrom || undefined,
        dateTo: filters.dateTo || undefined,
        department: filters.department,
        employee: employeeId,
        leaveType: filters.leaveType,
        status: filters.status,
      });

      const blob = new Blob([result.response.data], {
        type: result.response.headers["content-type"] || "application/octet-stream",
      });
      const filename = parseFilename(
        result.response.headers["content-disposition"],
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
      toast.error(error instanceof Error ? error.message : "Failed to download report.");
    }
  };

  return (
    <LeaveAdminPageShell
      filterBar={
        <LeaveFilterBar
          filters={filters}
          setFilters={setFilters}
          options={filterOptions}
          onReset={handleResetFilters}
        />
      }
    >
      <motion.div
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, ease: [0.23, 1, 0.32, 1] }}
        className="space-y-4"
      >
        <div
          className={cn(
            leaveAdminCard,
            "flat-card bg-white/72 backdrop-blur-md px-4 py-4 flex flex-col gap-4",
          )}
        >
          <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
            <div>
              <h2 className="text-sm font-semibold text-foreground flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-primary" />
                Reports & Analytics
              </h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                Generate and download leave management reports using live tenant data.
              </p>
            </div>
            <Button
              type="button"
              className="h-9 shrink-0"
              onClick={handleDownload}
              disabled={downloadMutation.isPending}
            >
              {downloadMutation.isPending ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : (
                <Download className="w-4 h-4 mr-2" />
              )}
              Download Report
            </Button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <label className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                Report Type
              </label>
              <Select
                value={reportType}
                onValueChange={(value) => setReportType(value as LeaveReportType)}
              >
                <SelectTrigger className={selectTriggerClass}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {REPORT_TYPES.map((report) => (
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
              <Select value={employeeId} onValueChange={setEmployeeId}>
                <SelectTrigger className={selectTriggerClass}>
                  <SelectValue placeholder="All Employees" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Employees</SelectItem>
                  {employeeOptions.map((employee) => (
                    <SelectItem key={employee.id} value={employee.id}>
                      {employee.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                Export Format
              </label>
              <div className="flex flex-wrap gap-2">
                {FORMAT_OPTIONS.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => setFormat(option.value)}
                    className={cn(
                      "flat-input h-9 px-3 rounded-xl border text-xs font-semibold transition-colors",
                      format === option.value
                        ? "bg-primary text-primary-foreground border-primary"
                        : "bg-white/72 backdrop-blur-md border-border text-foreground hover:bg-secondary/60",
                    )}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className={cn(leaveAdminCard, "flat-card bg-white/72 backdrop-blur-md p-4")}>
          <h3 className="text-sm font-semibold text-foreground">{activeReport?.label}</h3>
          <p className="text-xs text-muted-foreground mt-1">{activeReport?.description}</p>
          <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="rounded-xl border border-border bg-secondary/20 px-3 py-2">
              <p className="font-semibold text-foreground">Filters</p>
              <p className="text-muted-foreground mt-1">
                Date range, department, employee, leave type, and status are applied to the export.
              </p>
            </div>
            <div className="rounded-xl border border-border bg-secondary/20 px-3 py-2">
              <p className="font-semibold text-foreground">Data Source</p>
              <p className="text-muted-foreground mt-1">
                Reports are generated from live leave, balance, approval, accrual, and comp-off records.
              </p>
            </div>
          </div>
          {reportType === "accrual" && (
            <p className="mt-3 text-[11px] text-muted-foreground">
              Accrual failures/skips are not stored separately; the accrual report reflects successful postings recorded in the accrual ledger.
            </p>
          )}
        </div>
      </motion.div>
    </LeaveAdminPageShell>
  );
}
