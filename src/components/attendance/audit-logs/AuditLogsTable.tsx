import { ChevronDown, ChevronUp, ChevronsUpDown, ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "../../../app/components/ui/utils";
import type { AuditLogEntryApi } from "../../../app/modules/attendance/apiTypes";

// ─── helpers ─────────────────────────────────────────────────────────────────

const ACTION_DOT: Record<string, string> = {
  INSERT: "bg-emerald-500",
  UPDATE: "bg-blue-500",
  DELETE: "bg-red-500",
  OVERRIDE: "bg-amber-500",
};

const ROLE_STYLES: Record<string, string> = {
  Admin: "bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-500/10 dark:text-violet-400 dark:border-violet-500/20",
  Manager: "bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-500/10 dark:text-sky-400 dark:border-sky-500/20",
  Employee: "bg-slate-50 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700",
  SYSTEM: "bg-orange-50 text-orange-700 border-orange-200 dark:bg-orange-500/10 dark:text-orange-400 dark:border-orange-500/20",
};

function Badge({ label, style }: { label: string; style: string }) {
  return (
    <span className={cn("inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wide border", style)}>
      {label}
    </span>
  );
}

function formatTable(table: string) {
  return table
    .replace(/^(att_|emp_|hr_)/, "")
    .replace(/_/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

// Friendly labels so non-technical users never see raw source codes like "API".
const SOURCE_LABELS: Record<string, string> = {
  API: "Web App",
  HR_ADMIN: "HR Admin",
  SYSTEM: "System",
  JOB: "Scheduled Task",
};

function formatSource(src?: string | null) {
  if (!src) return "System";
  return SOURCE_LABELS[src] ?? src.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

const ACTION_FALLBACK_LABELS: Record<string, string> = {
  INSERT: "Created",
  UPDATE: "Updated",
  DELETE: "Deleted",
  OVERRIDE: "Overridden",
};

/** Pull the human-readable metadata we embed inside new_data. */
function getMeta(log: AuditLogEntryApi) {
  const n = (log.new_data ?? {}) as Record<string, unknown>;
  const str = (v: unknown) => (typeof v === "string" && v.trim() ? v : null);
  return {
    submodule: str(n.submodule),
    actionLabel: str(n.action_label),
    targetEmployee: str(n.target_employee),
    status: str(n.status),
  };
}

function formatDateTime(iso: string) {
  try {
    const d = new Date(iso);
    return {
      date: d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }),
      time: d.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: true }),
    };
  } catch {
    return { date: iso, time: "" };
  }
}

// ─── sort icon ───────────────────────────────────────────────────────────────

function SortIcon({ field, sortField, sortOrder }: { field: string; sortField: string; sortOrder: "asc" | "desc" }) {
  if (field !== sortField) return <ChevronsUpDown className="w-3 h-3 ml-1 opacity-30" />;
  return sortOrder === "asc" ? <ChevronUp className="w-3 h-3 ml-1 text-violet-500" /> : <ChevronDown className="w-3 h-3 ml-1 text-violet-500" />;
}

// ─── skeleton ────────────────────────────────────────────────────────────────

function SkeletonRow() {
  return (
    <tr className="border-b border-slate-100 dark:border-slate-800">
      {[44, 120, 96, 72, 110, 72, 80, 80].map((w, i) => (
        <td key={i} className="px-4 py-3">
          <div className="h-3 rounded animate-pulse bg-slate-200 dark:bg-slate-700" style={{ width: w }} />
        </td>
      ))}
    </tr>
  );
}

// ─── column header ───────────────────────────────────────────────────────────

const SORTABLE = ["created_at", "action", "table_name", "changed_by_name"] as const;
type SortableCol = (typeof SORTABLE)[number];

interface ColDef {
  key: string;
  label: string;
  sortable?: boolean;
  className?: string;
}

const COLUMNS: ColDef[] = [
  { key: "created_at",       label: "Date & Time",       sortable: true,  className: "min-w-[140px]" },
  { key: "changed_by_name",  label: "Changed By",        sortable: true,  className: "min-w-[140px]" },
  { key: "changed_by_code",  label: "Employee Code",     sortable: false, className: "min-w-[110px]" },
  { key: "changed_by_role",  label: "Role",              sortable: false, className: "min-w-[90px]" },
  { key: "action",           label: "What Happened",     sortable: true,  className: "min-w-[130px]" },
  { key: "table_name",       label: "Module",            sortable: true,  className: "min-w-[130px]" },
  { key: "action_source",    label: "Source",            sortable: false, className: "min-w-[90px]" },
];

// ─── props ───────────────────────────────────────────────────────────────────

export interface AuditLogsTableProps {
  logs: AuditLogEntryApi[];
  isLoading: boolean;
  sortField: string;
  sortOrder: "asc" | "desc";
  onSort: (field: string) => void;
  currentPage: number;
  pageSize: number;
  totalRecords: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
  onRowClick: (log: AuditLogEntryApi) => void;
}

// ─── component ───────────────────────────────────────────────────────────────

export function AuditLogsTable({
  logs,
  isLoading,
  sortField,
  sortOrder,
  onSort,
  currentPage,
  pageSize,
  totalRecords,
  totalPages,
  onPageChange,
  onPageSizeChange,
  onRowClick,
}: AuditLogsTableProps) {
  const startRecord = totalRecords === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const endRecord = Math.min(currentPage * pageSize, totalRecords);

  return (
    <div className="flex flex-col min-h-0">
      {/* Scrollable table */}
      <div className="overflow-x-auto overflow-y-auto flex-1">
        <table className="w-full text-sm border-collapse">
          <thead className="sticky top-0 z-10 bg-slate-50 dark:bg-slate-800/80 backdrop-blur-sm">
            <tr>
              {COLUMNS.map((col) => (
                <th
                  key={col.key}
                  className={cn(
                    "px-4 py-3 text-left text-[10px] font-bold uppercase tracking-widest text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-700 whitespace-nowrap select-none",
                    col.className,
                    col.sortable && "cursor-pointer hover:text-slate-700 dark:hover:text-slate-200",
                  )}
                  onClick={() => col.sortable && onSort(col.key)}
                >
                  <span className="inline-flex items-center">
                    {col.label}
                    {col.sortable && (
                      <SortIcon field={col.key} sortField={sortField} sortOrder={sortOrder} />
                    )}
                  </span>
                </th>
              ))}
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {isLoading
              ? Array.from({ length: pageSize > 10 ? 10 : pageSize }).map((_, i) => (
                  <SkeletonRow key={i} />
                ))
              : logs.length === 0
              ? (
                <tr>
                  <td colSpan={COLUMNS.length} className="px-6 py-16 text-center text-sm text-slate-400 dark:text-slate-500">
                    No audit log records found.
                  </td>
                </tr>
              )
              : logs.map((log) => {
                  const { date, time } = formatDateTime(log.created_at);
                  const roleLabel = log.changed_by_role ?? (log.action_source === "SYSTEM" ? "SYSTEM" : "Employee");
                  const roleStyle = ROLE_STYLES[roleLabel] ?? ROLE_STYLES["Employee"];
                  const meta = getMeta(log);
                  const actionLabel = meta.actionLabel ?? ACTION_FALLBACK_LABELS[log.action] ?? log.action;
                  const moduleLabel = meta.submodule ?? formatTable(log.table_name);

                  return (
                    <tr
                      key={log.id}
                      onClick={() => onRowClick(log)}
                      className="group cursor-pointer hover:bg-violet-50/40 dark:hover:bg-violet-500/5 transition-colors"
                    >
                      {/* Date & Time */}
                      <td className="px-4 py-3 whitespace-nowrap">
                        <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">{date}</div>
                        <div className="text-[10px] text-slate-400 dark:text-slate-500 mt-0.5">{time}</div>
                      </td>

                      {/* User Name */}
                      <td className="px-4 py-3">
                        <span className="text-xs font-medium text-slate-800 dark:text-slate-200">
                          {log.changed_by_name ?? <span className="text-slate-400 italic">—</span>}
                        </span>
                      </td>

                      {/* Employee Code */}
                      <td className="px-4 py-3">
                        <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                          {log.changed_by_code ?? "—"}
                        </span>
                      </td>

                      {/* Role */}
                      <td className="px-4 py-3">
                        <Badge label={roleLabel} style={roleStyle} />
                      </td>

                      {/* What Happened */}
                      <td className="px-4 py-3">
                        <span className="inline-flex items-center gap-1.5">
                          <span className={cn("w-1.5 h-1.5 rounded-full flex-shrink-0", ACTION_DOT[log.action] ?? "bg-slate-400")} />
                          <span className="text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap">
                            {actionLabel}
                          </span>
                        </span>
                      </td>

                      {/* Module */}
                      <td className="px-4 py-3">
                        <span className="text-xs text-slate-600 dark:text-slate-300">
                          {moduleLabel}
                        </span>
                      </td>

                      {/* Source */}
                      <td className="px-4 py-3">
                        <span className="text-[11px] text-slate-500 dark:text-slate-400">
                          {formatSource(log.action_source)}
                        </span>
                      </td>
                    </tr>
                  );
                })}
          </tbody>
        </table>
      </div>

      {/* Pagination footer */}
      <div className="flex items-center justify-between px-4 py-3 border-t border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 flex-shrink-0">
        <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
          <span>Rows per page:</span>
          <select
            value={pageSize}
            onChange={(e) => onPageSizeChange(Number(e.target.value))}
            className="h-7 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs px-2 focus:outline-none focus:ring-2 focus:ring-violet-400"
          >
            {[25, 50, 100, 200].map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
          <span className="ml-2 text-slate-400">
            {totalRecords === 0 ? "0 records" : `${startRecord}–${endRecord} of ${totalRecords.toLocaleString()}`}
          </span>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onPageChange(currentPage - 1)}
            disabled={currentPage <= 1}
            className="h-7 w-7 flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>

          {/* page numbers */}
          {Array.from({ length: Math.min(totalPages, 7) }, (_, i) => {
            let page: number;
            if (totalPages <= 7) {
              page = i + 1;
            } else if (currentPage <= 4) {
              page = i + 1;
            } else if (currentPage >= totalPages - 3) {
              page = totalPages - 6 + i;
            } else {
              page = currentPage - 3 + i;
            }
            return (
              <button
                key={page}
                type="button"
                onClick={() => onPageChange(page)}
                className={cn(
                  "h-7 min-w-[28px] px-1.5 flex items-center justify-center rounded-lg text-xs font-medium transition-colors border",
                  page === currentPage
                    ? "bg-violet-600 text-white border-violet-600"
                    : "border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300",
                )}
              >
                {page}
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => onPageChange(currentPage + 1)}
            disabled={currentPage >= totalPages}
            className="h-7 w-7 flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
