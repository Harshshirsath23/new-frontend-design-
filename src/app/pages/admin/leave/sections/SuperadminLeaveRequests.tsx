import { useEffect, useMemo, useState } from "react";
import { Download, Loader2, RotateCcw, Search } from "lucide-react";
import { motion } from "motion/react";
import { Button } from "../../../../components/ui/button";
import { Input } from "../../../../components/ui/input";
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "../../../../components/ui/pagination";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../../../components/ui/select";
import { cn } from "../../../../components/ui/utils";
import { LeaveAdminPageShell } from "../../../../components/leaves/admin/LeaveAdminPageShell";
import {
  leaveAdminCard,
  leaveAdminTableWrap,
} from "../../../../components/leaves/admin/adminLeaveShell";
import {
  approveAdminLeaveRequest,
  rejectAdminLeaveRequest,
} from "../../../../modules/adminLeave/api";
import { mapAdminApplicationToRow } from "../../../../modules/adminLeave/store";
import { useAdminLeaveApplications } from "../../../../modules/adminLeave/useAdminLeave";
import type {
  AdminLeaveRequestRow,
  LeaveCategory,
  LeaveRequestStatus,
} from "../../../../modules/adminLeave/types";
import { AdminLeaveRequestDrawer } from "./components/AdminLeaveRequestDrawer";
import { StatusBadge } from "../shared/StatusBadge";
import { PermissionGate } from "@/components/ui/PermissionGate";
import { PERMISSIONS } from "@/constants/permissions";

// SUBMITTED is treated as Pending throughout the UI
type ExtendedLeaveRequestStatus = LeaveRequestStatus | "SUBMITTED";

const STATUS_OPTIONS: Array<ExtendedLeaveRequestStatus | "ALL" | "PENDING"> = [
  "ALL",
  "PENDING",
  "DRAFT",
  "SUBMITTED",
  "APPROVED",
  "REJECTED",
  "CANCELLED",
  "REVOKED",
];

const CATEGORY_OPTIONS: Array<LeaveCategory | "ALL"> = [
  "ALL",
  "LEAVE",
  "COMP_OFF",
  "SHORT_LEAVE",
  "OUT_DUTY",
  "WFH",
  "GATE_PASS",
  "OVERTIME",
];

const PAGE_SIZE = 10;

const inputClass =
  "h-8 rounded-xl bg-slate-100/60 dark:bg-slate-800/40 border border-transparent focus:border-primary/20 focus:bg-white dark:focus:bg-slate-800 text-[11px] font-bold shadow-none transition-all duration-200 ease-out";
const selectTriggerClass =
  "h-8 w-full rounded-xl bg-slate-100/60 dark:bg-slate-800/40 border border-transparent text-[11px] font-bold transition-all duration-200 ease-out";
const filterSelectWrap = "shrink-0 min-w-[108px] flex-1 sm:flex-none sm:w-[108px] md:w-[118px]";
const filterDateWrap = "shrink-0 min-w-[112px] flex-1 sm:flex-none sm:w-[112px] md:w-[118px]";

function categoryLabel(value: LeaveCategory | "ALL") {
  if (value === "ALL") return "All Leave Types";
  return value.replace(/_/g, " ");
}

function statusTone(
  status: ExtendedLeaveRequestStatus
): "success" | "danger" | "warning" | "info" | "neutral" {
  switch (status) {
    case "APPROVED":
      return "success";
    case "REJECTED":
    case "REVOKED":
      return "danger";
    case "SUBMITTED":
    case "PENDING":
      return "info";
    case "DRAFT":
      return "warning";
    case "CANCELLED":
      return "neutral";
    default:
      return "neutral";
  }
}

// SUBMITTED surfaces as "Pending" to the user
function statusLabel(status: ExtendedLeaveRequestStatus): string {
  if (status === "SUBMITTED") return "Pending";
  if (status === "PENDING") return "Pending";
  return status.charAt(0) + status.slice(1).toLowerCase();
}

function normalizeCategory(row: AdminLeaveRequestRow): LeaveCategory {
  if (row.category) return row.category;
  const code = row.leave_type.code.toUpperCase();
  if (code === "SHL") return "SHORT_LEAVE";
  if (code === "CO") return "COMP_OFF";
  if (code === "OD") return "OUT_DUTY";
  if (code === "WFH") return "WFH";
  if (code === "GP") return "GATE_PASS";
  if (code === "OT") return "OVERTIME";
  return "LEAVE";
}

function matchesCategory(
  row: AdminLeaveRequestRow,
  category: LeaveCategory | "ALL"
) {
  if (category === "ALL") return true;
  const normalizedCategory = normalizeCategory(row);
  const leaveTypeCode = row.leave_type.code.toUpperCase();
  const leaveTypeName = row.leave_type.name.toUpperCase().replace(/ /g, "_");
  return (
    normalizedCategory === category ||
    leaveTypeName === category ||
    (category === "SHORT_LEAVE" &&
      (leaveTypeCode === "SHL" || leaveTypeName.includes("SHORT"))) ||
    (category === "COMP_OFF" &&
      (leaveTypeCode === "CO" || leaveTypeName.includes("COMP"))) ||
    (category === "OUT_DUTY" &&
      (leaveTypeCode === "OD" || leaveTypeName.includes("OUT_DUTY"))) ||
    (category === "GATE_PASS" &&
      (leaveTypeCode === "GP" || leaveTypeName.includes("GATE_PASS"))) ||
    (category === "WFH" &&
      (leaveTypeCode === "WFH" || leaveTypeName.includes("WFH"))) ||
    (category === "OVERTIME" &&
      (leaveTypeCode === "OT" || leaveTypeName.includes("OVERTIME")))
  );
}

export function SuperadminLeaveRequests({
  title,
  defaultCategory = "ALL",
}: {
  title?: string;
  defaultCategory?: LeaveCategory | "ALL";
}) {
  const { data, isLoading, isFetching, refetch } = useAdminLeaveApplications();

  const apiRows = useMemo(
    () => (data?.items ?? []).map((app) => mapAdminApplicationToRow(app)),
    [data?.items]
  );

  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<
    ExtendedLeaveRequestStatus | "ALL" | "PENDING"
  >("ALL");
  const [category, setCategory] = useState<LeaveCategory | "ALL">(
    defaultCategory
  );
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [activeTab, setActiveTab] = useState<"pending" | "completed">(
    "pending"
  );
  const [selected, setSelected] = useState<Record<string, boolean>>({});
  const [drawerRow, setDrawerRow] = useState<AdminLeaveRequestRow | null>(null);
  const [page, setPage] = useState(1);

  const baseFiltered = useMemo(() => {
    const q = query.trim().toLowerCase();

    return apiRows.filter((r) => {
      const statusOk =
        status === "ALL"
          ? true
          : status === "PENDING"
            ? r.status === "PENDING" || r.status === "SUBMITTED"
            : r.status === status;

      const queryOk =
        !q ||
        r.employee.employee_name.toLowerCase().includes(q) ||
        r.employee.employee_code.toLowerCase().includes(q) ||
        r.employee.department.toLowerCase().includes(q) ||
        (r.employee.designation ?? "").toLowerCase().includes(q) ||
        r.leave_type.name.toLowerCase().includes(q);

      let dateOk = true;
      if (dateFrom || dateTo) {
        if (dateFrom && !dateTo) dateOk = r.to_date >= dateFrom;
        else if (!dateFrom && dateTo) dateOk = r.from_date <= dateTo;
        else if (dateFrom && dateTo)
          dateOk = r.to_date >= dateFrom && r.from_date <= dateTo;
      }

      return statusOk && matchesCategory(r, category) && queryOk && dateOk;
    });
  }, [apiRows, category, dateFrom, dateTo, query, status]);

  const tabCounts = useMemo(() => {
    let pending = 0;
    let completed = 0;
    for (const row of baseFiltered) {
      if (
        row.status === "SUBMITTED" ||
        row.status === "DRAFT" ||
        row.status === "PENDING"
      ) {
        pending += 1;
      }
      if (
        row.status === "APPROVED" ||
        row.status === "REJECTED" ||
        row.status === "CANCELLED" ||
        row.status === "REVOKED"
      ) {
        completed += 1;
      }
    }
    return { pending, completed };
  }, [baseFiltered]);

  const rows = useMemo(() => {
    if (activeTab === "pending") {
      return baseFiltered.filter(
        (r) =>
          r.status === "SUBMITTED" ||
          r.status === "DRAFT" ||
          r.status === "PENDING"
      );
    }
    return baseFiltered.filter((r) =>
      ["APPROVED", "REJECTED", "CANCELLED", "REVOKED"].includes(r.status)
    );
  }, [baseFiltered, activeTab]);

  const pageCount = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const clampedPage = Math.min(page, pageCount);
  const paginatedRows = rows.slice(
    (clampedPage - 1) * PAGE_SIZE,
    clampedPage * PAGE_SIZE
  );

  useEffect(() => {
    setPage(1);
  }, [query, status, category, dateFrom, dateTo, activeTab]);

  useEffect(() => {
    if (page > pageCount) setPage(pageCount);
  }, [page, pageCount]);

  const allSelected =
    paginatedRows.length > 0 && paginatedRows.every((r) => selected[r.id]);
  const selectedRows = rows.filter((r) => selected[r.id]);

  const toggleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelected((prev) => {
        const updated = { ...prev };
        paginatedRows.forEach((r) => {
          updated[r.id] = true;
        });
        return updated;
      });
    } else {
      setSelected((prev) => {
        const updated = { ...prev };
        paginatedRows.forEach((r) => {
          delete updated[r.id];
        });
        return updated;
      });
    }
  };

  const resetFilters = () => {
    setQuery("");
    setStatus("ALL");
    setCategory(defaultCategory);
    setDateFrom("");
    setDateTo("");
    setActiveTab("pending");
    setSelected({});
    setPage(1);
  };

  const bulkAction = async (action: "APPROVE" | "REJECT") => {
    for (const r of selectedRows) {
      if (action === "REJECT") {
        const reason = window
          .prompt(
            `Rejection reason for ${r.employee.employee_name} (required):`,
            ""
          )
          ?.trim();
        if (!reason) continue;
        await rejectAdminLeaveRequest(r.id, { reason });
      } else {
        await approveAdminLeaveRequest(r.id, {
          remarks: "Approved from leave applications",
        });
      }
    }
    setSelected({});
    await refetch();
  };

  const filterBar = (
    <div className="flex flex-wrap items-center gap-2 px-3 sm:px-4 py-3 w-full min-w-0 border-b border-border/60 bg-card/50">
      {/* Search */}
      <div className="relative w-full sm:flex-1 sm:min-w-[160px] sm:max-w-[240px] basis-full sm:basis-auto">
        <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground pointer-events-none" />
        <Input
          placeholder="Search employee…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className={cn(inputClass, "pl-7")}
        />
      </div>

      {/* Status */}
      <div className={filterSelectWrap}>
        <Select
          value={status}
          onValueChange={(v) =>
            setStatus(v as ExtendedLeaveRequestStatus | "ALL" | "PENDING")
          }
        >
          <SelectTrigger className={selectTriggerClass}>
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent className="z-[120]">
            {STATUS_OPTIONS.map((v) => (
              <SelectItem key={v} value={v}>
                {v === "ALL"
                  ? "All Status"
                  : v === "PENDING" || v === "SUBMITTED"
                    ? "Pending"
                    : v.charAt(0) + v.slice(1).toLowerCase()}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Category */}
      <div className={cn(filterSelectWrap, "md:w-[128px]")}>
        <Select
          value={category}
          onValueChange={(v) => setCategory(v as LeaveCategory | "ALL")}
        >
          <SelectTrigger className={selectTriggerClass}>
            <SelectValue placeholder="Type" />
          </SelectTrigger>
          <SelectContent className="z-[120]">
            {CATEGORY_OPTIONS.map((v) => (
              <SelectItem key={v} value={v}>
                {categoryLabel(v)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* From Date */}
      <div className={filterDateWrap}>
        <Input
          type="date"
          value={dateFrom}
          onChange={(e) => {
            const v = e.target.value;
            setDateFrom(v);
            if (v && dateTo && dateTo < v) setDateTo(v);
          }}
          className={cn(inputClass, "w-full text-[10px] px-2")}
        />
      </div>

      {/* To Date */}
      <div className={filterDateWrap}>
        <Input
          type="date"
          value={dateTo}
          min={dateFrom || undefined}
          onChange={(e) => {
            const v = e.target.value;
            if (!v) {
              setDateTo("");
              return;
            }
            if (dateFrom && v < dateFrom) {
              setDateTo(dateFrom);
              return;
            }
            setDateTo(v);
          }}
          className={cn(inputClass, "w-full text-[10px] px-2")}
        />
      </div>

      <div className="h-6 w-px bg-border shrink-0 mx-0.5" />

      {/* Tabs */}
      <button
        type="button"
        onClick={() => setActiveTab("pending")}
        className={cn(
          "h-8 px-3 rounded-xl text-[11px] font-bold whitespace-nowrap shrink-0 transition-colors",
          activeTab === "pending"
            ? "bg-primary text-primary-foreground"
            : "bg-slate-100/60 dark:bg-slate-800/40 text-muted-foreground hover:text-foreground"
        )}
      >
        Pending ({tabCounts.pending})
      </button>
      <button
        type="button"
        onClick={() => setActiveTab("completed")}
        className={cn(
          "h-8 px-3 rounded-xl text-[11px] font-bold whitespace-nowrap shrink-0 transition-colors",
          activeTab === "completed"
            ? "bg-primary text-primary-foreground"
            : "bg-slate-100/60 dark:bg-slate-800/40 text-muted-foreground hover:text-foreground"
        )}
      >
        Completed ({tabCounts.completed})
      </button>

      {/* Export + Reset */}
      <div className="flex items-center gap-1 sm:ml-auto shrink-0 pl-1 basis-full sm:basis-auto justify-end">
        <Button
          variant="outline"
          size="sm"
          className="h-8 px-2.5 text-[11px] gap-1 shrink-0"
          onClick={() => {
            // Convert rows to CSV
            const headers = ["Employee Code", "Employee Name", "Department", "Designation", "Leave Type", "From Date", "To Date", "Days", "Duration", "Applied On", "Status", "Reason"];
            const csvRows = rows.map((row) => [
              row.employee.employee_code,
              row.employee.employee_name,
              row.employee.department,
              row.employee.designation ?? "",
              `${row.leave_type.name} (${row.leave_type.code})`,
              row.from_date,
              row.to_date,
              row.total_days,
              row.duration,
              row.applied_on,
              row.status,
              row.reason || "",
            ]);

            // Escape CSV values
            const escapeCsvValue = (value: string | number) => {
              const stringValue = String(value);
              if (stringValue.includes(",") || stringValue.includes('"') || stringValue.includes("\n")) {
                return `"${stringValue.replace(/"/g, '""')}"`;
              }
              return stringValue;
            };

            const csvContent = [
              headers.map(escapeCsvValue).join(","),
              ...csvRows.map((row) => row.map(escapeCsvValue).join(",")),
            ].join("\n");

            const blob = new Blob([csvContent], {
              type: "text/csv;charset=utf-8;",
            });
            const url = URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = url;
            a.download = "leave-applications.csv";
            a.click();
            URL.revokeObjectURL(url);
          }}
        >
          <Download className="w-3.5 h-3.5" /> Export
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8 shrink-0 text-slate-500 hover:text-red-500"
          onClick={() => {
            resetFilters();
            void refetch();
          }}
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </Button>
      </div>
    </div>
  );

  return (
    <LeaveAdminPageShell filterBar={filterBar}>
      <motion.div
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, ease: [0.23, 1, 0.32, 1] }}
        className="space-y-3"
      >
        {/* Title */}
        {title && (
          <h2 className="text-sm sm:text-base font-bold text-foreground uppercase tracking-tight px-1">
            {title}
          </h2>
        )}

        {/* Bulk action bar */}
        {selectedRows.length > 0 && (
          <div className="bg-primary/5 border border-primary/20 rounded-xl p-3 flex flex-wrap items-center justify-between gap-3 animate-in slide-in-from-top-2">
            <span className="text-sm font-medium text-primary ml-2">
              {selectedRows.length} request
              {selectedRows.length === 1 ? "" : "s"} selected
            </span>
            <div className="flex flex-wrap gap-2">
              <PermissionGate permission={PERMISSIONS.LEAVE.APPROVE}>
                <Button
                  size="sm"
                  variant="outline"
                  className="text-emerald-600 border-emerald-200 hover:bg-emerald-50"
                  onClick={() => bulkAction("APPROVE")}
                >
                  Approve Selected
                </Button>
              </PermissionGate>
              <PermissionGate permission={PERMISSIONS.LEAVE.REJECT}>
                <Button
                  size="sm"
                  variant="outline"
                  className="text-red-600 border-red-200 hover:bg-red-50"
                  onClick={() => bulkAction("REJECT")}
                >
                  Reject Selected
                </Button>
              </PermissionGate>
            </div>
          </div>
        )}

        <div className={cn(leaveAdminCard, "overflow-hidden")}>
          <div className={leaveAdminTableWrap}>
            <table className="w-full text-xs text-left">
              <thead className="text-[10px] font-bold text-muted-foreground uppercase bg-secondary/50 border-b border-border tracking-wider">
                <tr>
                  {[
                    "checkbox",
                    "Employee",
                    "Employee ID",
                    "Department",
                    "Designation",
                    "Leave Type",
                    "From",
                    "To",
                    "Days",
                    "Applied On",
                    "Status",
                    "Approver",
                    "Workflow Stage",
                  ].map((h) => (
                    <th key={h} className="px-3 py-2 whitespace-nowrap">
                      {h === "checkbox" ? (
                        <input
                          type="checkbox"
                          checked={allSelected}
                          onChange={(e) => toggleSelectAll(e.target.checked)}
                          className="rounded border-input"
                        />
                      ) : (
                        h
                      )}
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody>
                {(isLoading || isFetching) && paginatedRows.length === 0 ? (
                  <tr>
                    <td colSpan={14} className="px-3 py-12 text-center">
                      <div className="flex flex-col items-center gap-2 text-muted-foreground">
                        <Loader2 className="w-6 h-6 animate-spin opacity-60" />
                        <p className="text-sm">Loading leave applications…</p>
                      </div>
                    </td>
                  </tr>
                ) : (
                  paginatedRows.map((r) => (
                    <tr
                      key={r.id}
                      className="border-b border-border hover:bg-secondary/20 cursor-pointer transition-colors"
                      onClick={() => setDrawerRow(r)}
                    >
                      <td className="px-3 py-2.5">
                        <input
                          type="checkbox"
                          checked={!!selected[r.id]}
                          onClick={(e) => e.stopPropagation()}
                          onChange={(e) =>
                            setSelected((prev) => ({
                              ...prev,
                              [r.id]: e.target.checked,
                            }))
                          }
                          className="rounded border-input cursor-pointer"
                        />
                      </td>
                      <td className="px-3 py-2.5 text-sm font-semibold text-foreground">
                        {r.employee.employee_name}
                      </td>
                      <td className="px-3 py-2.5 text-muted-foreground">
                        {r.employee.employee_code}
                      </td>
                      <td className="px-3 py-2.5 text-muted-foreground">
                        {r.employee.department}
                      </td>
                      <td className="px-3 py-2.5 text-muted-foreground">
                        {r.employee.designation ?? "—"}
                      </td>
                      <td className="px-3 py-2.5 text-muted-foreground">
                        {r.leave_type.name}
                      </td>
                      <td className="px-3 py-2.5 text-muted-foreground">
                        {r.from_date}
                      </td>
                      <td className="px-3 py-2.5 text-muted-foreground">
                        {r.to_date}
                      </td>
                      <td className="px-3 py-2.5 font-semibold text-foreground">
                        {r.total_days}
                      </td>
                      <td className="px-3 py-2.5 text-muted-foreground">
                        {r.applied_on}
                      </td>
                      <td className="px-3 py-2.5">
                        <StatusBadge
                          tone={statusTone(r.status as ExtendedLeaveRequestStatus)}
                          label={statusLabel(r.status as ExtendedLeaveRequestStatus)}
                        />
                      </td>
                      <td className="px-3 py-2.5 text-muted-foreground">
                        {r.current_approver ?? "—"}
                      </td>
                      <td className="px-3 py-2.5 text-muted-foreground">
                        {r.workflow_stage ?? "—"}
                      </td>
                    </tr>
                  ))
                )}

                {!isLoading && !isFetching && paginatedRows.length === 0 && (
                  <tr>
                    <td colSpan={14} className="px-3 py-10 text-center">
                      <div className="flex flex-col items-center gap-2 text-muted-foreground">
                        <Search className="w-8 h-8 opacity-20" />
                        <p className="text-sm">No leave applications found.</p>
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {rows.length > 0 && (
            <div className="flex flex-col gap-2 border-t border-border px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-[11px] font-medium text-muted-foreground">
                Showing {(clampedPage - 1) * PAGE_SIZE + 1}–
                {Math.min(clampedPage * PAGE_SIZE, rows.length)} of{" "}
                {rows.length}
              </p>
              <Pagination className="justify-end w-auto mx-0">
                <PaginationContent>
                  <PaginationItem>
                    <PaginationPrevious
                      href="#"
                      onClick={(e) => {
                        e.preventDefault();
                        setPage((p) => Math.max(1, p - 1));
                      }}
                      className={cn(
                        clampedPage === 1 && "pointer-events-none opacity-40"
                      )}
                    />
                  </PaginationItem>
                  {Array.from({ length: Math.min(5, pageCount) }).map(
                    (_, i) => {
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
                    }
                  )}
                  <PaginationItem>
                    <PaginationNext
                      href="#"
                      onClick={(e) => {
                        e.preventDefault();
                        setPage((p) => Math.min(pageCount, p + 1));
                      }}
                      className={cn(
                        clampedPage === pageCount &&
                        "pointer-events-none opacity-40"
                      )}
                    />
                  </PaginationItem>
                </PaginationContent>
              </Pagination>
            </div>
          )}
        </div>
      </motion.div>

      <AdminLeaveRequestDrawer
        row={drawerRow}
        open={!!drawerRow}
        onOpenChange={(o) => {
          if (!o) {
            setDrawerRow(null);
            void refetch();
          }
        }}
      />
    </LeaveAdminPageShell>
  );
}