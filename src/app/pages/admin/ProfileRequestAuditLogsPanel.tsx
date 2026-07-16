import { Fragment, useEffect, useMemo, useState, type ReactNode } from "react";
import {
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  FileText,
  MapPin,
  RefreshCw,
  Search,
  Users,
  XCircle,
} from "lucide-react";
import {
  fetchProfileRequestAuditLogs,
  type AuditLogEntry,
  type FilterOption,
} from "../../modules/ess/profileWorkflowApi";
import { buildProfileDiffRows } from "../../modules/ess/profileRequestDiff";
import { usePermission } from "../../../hooks/usePermission";
import { useLocation } from "react-router";

const FALLBACK_EVENTS: FilterOption[] = [
  { value: "ALL", label: "All Actions" },
  { value: "EDIT_ACCESS_REQUESTED", label: "Edit Access Requested" },
  { value: "EDIT_ACCESS_GRANTED", label: "Edit Access Granted" },
  { value: "EDIT_ACCESS_REJECTED", label: "Edit Access Rejected" },
  { value: "REQUEST_CREATED", label: "Request Created" },
  { value: "EDIT_SUBMITTED", label: "Edit Submitted" },
  { value: "REQUEST_APPROVED", label: "Request Approved" },
  { value: "REQUEST_REJECTED", label: "Request Rejected" },
  { value: "DATA_APPROVED", label: "Data Approved" },
  { value: "DATA_APPROVAL_FAILED", label: "Data Approval Failed" },
  { value: "REQUEST_COMPLETED", label: "Request Completed" },
  { value: "REQUEST_CANCELLED", label: "Request Cancelled" },
];

const eventStyle: Record<string, string> = {
  EDIT_ACCESS_REQUESTED: "bg-amber-50 border-amber-200 text-amber-700",
  EDIT_ACCESS_GRANTED: "bg-emerald-50 border-emerald-200 text-emerald-700",
  EDIT_ACCESS_REJECTED: "bg-rose-50 border-rose-200 text-rose-700",
  REQUEST_CREATED: "bg-sky-50 border-sky-200 text-sky-700",
  EDIT_SUBMITTED: "bg-sky-50 border-sky-200 text-sky-700",
  REQUEST_APPROVED: "bg-emerald-50 border-emerald-200 text-emerald-700",
  REQUEST_REJECTED: "bg-rose-50 border-rose-200 text-rose-700",
  DATA_APPROVED: "bg-indigo-50 border-indigo-200 text-indigo-700",
  DATA_APPROVAL_FAILED: "bg-rose-50 border-rose-200 text-rose-700",
  REQUEST_COMPLETED: "bg-indigo-50 border-indigo-200 text-indigo-700",
  REQUEST_CANCELLED: "bg-slate-100 border-slate-200 text-slate-600",
};

function withAllOption(label: string, options: FilterOption[]): FilterOption[] {
  return [{ value: "ALL", label }, ...options.filter((o) => o.value !== "ALL")];
}

function resolveOutcome(log: AuditLogEntry): "SUCCESS" | "FAILED" {
  if (log.outcome === "FAILED" || log.outcome === "SUCCESS") return log.outcome;
  const failed = new Set([
    "EDIT_ACCESS_REJECTED",
    "REQUEST_REJECTED",
    "REQUEST_CANCELLED",
    "DATA_APPROVAL_FAILED",
  ]);
  return failed.has(log.event) ? "FAILED" : "SUCCESS";
}

function formatWhen(iso: string): string {
  return new Date(iso).toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function changeSummary(log: AuditLogEntry): string {
  const rows = buildProfileDiffRows(log.old_value, log.new_value);
  if (rows.length === 0) {
    if (log.old_value || log.new_value) return "Payload recorded (see details)";
    return "No field changes";
  }
  if (rows.length === 1) return `1 field changed: ${rows[0].field}`;
  return `${rows.length} fields changed`;
}

function AuditValueDiff({ oldValue, newValue }: { oldValue: unknown; newValue: unknown }) {
  const rows = useMemo(() => buildProfileDiffRows(oldValue, newValue), [oldValue, newValue]);

  if (!oldValue && !newValue) return null;

  if (rows.length === 0) {
    return (
      <p className="text-xs text-muted-foreground italic">
        No field-level differences to display for this event.
      </p>
    );
  }

  return (
    <div className="overflow-x-auto rounded-lg border border-border">
      <table className="w-full text-xs">
        <thead className="bg-secondary/60">
          <tr>
            <th className="w-1/3 p-2.5 text-left text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
              Field
            </th>
            <th className="p-2.5 text-left text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
              Previous Value
            </th>
            <th className="p-2.5 text-left text-[10px] font-bold uppercase tracking-wider text-foreground">
              New Value
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border/60">
          {rows.map((row) => (
            <tr key={`${row.field}-${row.oldValue}-${row.newValue}`} className="hover:bg-secondary/20">
              <td className="p-2.5 align-top font-semibold text-foreground">{row.field}</td>
              <td className="p-2.5 align-top text-muted-foreground break-words">{row.oldValue || "—"}</td>
              <td
                className={`p-2.5 align-top font-semibold break-words ${
                  row.newValue !== row.oldValue ? "text-foreground" : "text-muted-foreground"
                }`}
              >
                {row.newValue || "—"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/**
 * Employee-module profile request audit trail.
 * Admin (org-wide) or Manager (team-only) — scope comes from the API.
 */
export function ProfileRequestAuditLogsPanel({
  embedded = false,
  variant = "admin",
}: {
  embedded?: boolean;
  /** manager = date-only filters; admin = full filter bar */
  variant?: "admin" | "manager";
}) {
  const location = useLocation();
  const { isSuperAdmin, hasAnyPermission, roleSlugs } = usePermission();
  const isManagerPortal = location.pathname.startsWith("/manager");
  const isManagerVariant = variant === "manager" || isManagerPortal;

  const isOrgAdmin = useMemo(() => {
    if (isManagerVariant) return false;
    if (isSuperAdmin) return true;
    const roles = new Set((roleSlugs || []).map((r) => String(r).toUpperCase()));
    if (roles.has("HR_ADMIN") || roles.has("PAYROLL_ADMIN") || roles.has("TENANT_SUPER_ADMIN")) {
      return true;
    }
    return hasAnyPermission([
      "employee.manage_change_request",
      "employee.view_employee",
      "employee.view_audit_logs",
      "admin.view_audit_logs",
    ]);
  }, [hasAnyPermission, isSuperAdmin, isManagerVariant, roleSlugs]);

  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [count, setCount] = useState(0);
  const [scope, setScope] = useState<"org" | "team">(isManagerVariant ? "team" : "org");
  const [sections, setSections] = useState<FilterOption[]>([]);
  const [events, setEvents] = useState<FilterOption[]>(FALLBACK_EVENTS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const pageSize = 50;

  const [search, setSearch] = useState("");
  const [moduleFilter, setModuleFilter] = useState("ALL");
  const [eventFilter, setEventFilter] = useState("ALL");
  const [outcomeFilter, setOutcomeFilter] = useState<"ALL" | "SUCCESS" | "FAILED">("ALL");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [tick, setTick] = useState(0);

  const [debouncedSearch, setDebouncedSearch] = useState("");
  useEffect(() => {
    if (isManagerVariant) {
      setDebouncedSearch("");
      return;
    }
    const t = setTimeout(() => setDebouncedSearch(search), 350);
    return () => clearTimeout(t);
  }, [search, isManagerVariant]);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, moduleFilter, eventFilter, outcomeFilter, dateFrom, dateTo]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);

    fetchProfileRequestAuditLogs({
      search: isManagerVariant ? "" : debouncedSearch,
      status: "ALL",
      module: isManagerVariant ? "ALL" : moduleFilter,
      event: isManagerVariant ? "ALL" : eventFilter,
      dateFrom,
      dateTo,
      page,
      pageSize,
    })
      .then((res) => {
        if (cancelled) return;
        setLogs(res.results);
        setCount(res.count);
        setScope(isManagerVariant ? "team" : res.scope);
        if (res.sections.length) {
          setSections(withAllOption("All Sections", res.sections));
        }
        if (res.events.length) {
          setEvents(withAllOption("All Actions", res.events));
        }
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setLogs([]);
        setCount(0);
        setLoading(false);
        setError(
          err instanceof Error && err.message
            ? err.message
            : "Failed to load audit logs. Please try again.",
        );
      });

    return () => {
      cancelled = true;
    };
  }, [debouncedSearch, moduleFilter, eventFilter, dateFrom, dateTo, page, tick, isManagerVariant]);

  const showSectionFilter = !isManagerVariant && (isOrgAdmin || !isManagerPortal);
  const visibleLogs = useMemo(() => {
    if (isManagerVariant || outcomeFilter === "ALL") return logs;
    return logs.filter((log) => resolveOutcome(log) === outcomeFilter);
  }, [logs, outcomeFilter, isManagerVariant]);

  const totalPages = Math.max(1, Math.ceil(count / pageSize));

  const hasFilters = useMemo(() => {
    if (isManagerVariant) return Boolean(dateFrom || dateTo);
    return (
      Boolean(search || dateFrom || dateTo) ||
      moduleFilter !== "ALL" ||
      eventFilter !== "ALL" ||
      outcomeFilter !== "ALL"
    );
  }, [isManagerVariant, search, dateFrom, dateTo, moduleFilter, eventFilter, outcomeFilter]);

  const resetFilters = () => {
    if (!isManagerVariant) {
      setSearch("");
      setModuleFilter("ALL");
      setEventFilter("ALL");
      setOutcomeFilter("ALL");
    }
    setDateFrom("");
    setDateTo("");
    setPage(1);
    setTick((v) => v + 1);
  };

  const searchPlaceholder =
    scope === "team"
      ? "Search team member, code, or section…"
      : "Search employee, actor, or section…";

  const emptyHint =
    scope === "team"
      ? "Employee-module activity for your direct reports will appear here."
      : "Employee-module profile activity will appear here as requests are created and reviewed.";

  return (
    <div className="space-y-4">
      {!embedded ? (
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-bold uppercase tracking-wider ${
              scope === "team"
                ? "border-sky-200 bg-sky-50 text-sky-700"
                : "border-violet-200 bg-violet-50 text-violet-700"
            }`}
          >
            <Users className="h-3.5 w-3.5" />
            {scope === "team" ? "Team only" : "Organization-wide"}
          </span>
          <span className="text-xs text-muted-foreground">
            {scope === "team"
              ? "Showing employee-module audit logs for your direct reports only."
              : "Showing employee-module audit logs across all employees."}
          </span>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
              scope === "team"
                ? "border-sky-200 bg-sky-50 text-sky-700"
                : "border-violet-200 bg-violet-50 text-violet-700"
            }`}
          >
            {scope === "team" ? "Team" : "Organization-wide"}
          </span>
          Who · Action · When · Where · Changes · Outcome
        </div>
      )}

      <div className="rounded-xl border border-border bg-card p-3">
        <div className="flex flex-nowrap items-center gap-2 overflow-x-auto pb-0.5">
          {!isManagerVariant ? (
            <>
              <div className="flat-input-group h-9 min-w-[11rem] flex-1 basis-[12rem]">
                <Search className="flat-input-group__icon h-3.5 w-3.5 shrink-0" aria-hidden />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={searchPlaceholder}
                  className="flat-input-field min-h-0 w-full min-w-0 text-sm"
                />
              </div>

              <select
                value={eventFilter}
                onChange={(e) => setEventFilter(e.target.value)}
                className="h-9 w-[9.5rem] shrink-0 rounded-lg border border-border bg-background px-2.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
                aria-label="Filter by action"
              >
                {events.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>

              <select
                value={outcomeFilter}
                onChange={(e) => setOutcomeFilter(e.target.value as "ALL" | "SUCCESS" | "FAILED")}
                className="h-9 w-[8.5rem] shrink-0 rounded-lg border border-border bg-background px-2.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
                aria-label="Filter by outcome"
              >
                <option value="ALL">All Outcomes</option>
                <option value="SUCCESS">Successful</option>
                <option value="FAILED">Failed</option>
              </select>

              {showSectionFilter ? (
                <select
                  value={moduleFilter}
                  onChange={(e) => setModuleFilter(e.target.value)}
                  className="h-9 w-[9.5rem] shrink-0 rounded-lg border border-border bg-background px-2.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
                  aria-label="Filter by section"
                >
                  {(sections.length ? sections : [{ value: "ALL", label: "All Sections" }]).map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              ) : null}
            </>
          ) : null}

          <div className={`flex h-9 shrink-0 items-center gap-1.5 ${isManagerVariant ? "flex-1" : ""}`}>
            <Calendar className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden />
            <span className="text-[11px] font-semibold text-muted-foreground whitespace-nowrap">From</span>
            <input
              type="date"
              value={dateFrom}
              max={dateTo || undefined}
              onChange={(e) => setDateFrom(e.target.value)}
              className="h-9 w-[8.75rem] rounded-lg border border-border bg-background px-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
            />
            <span className="text-[11px] font-semibold text-muted-foreground whitespace-nowrap">To</span>
            <input
              type="date"
              value={dateTo}
              min={dateFrom || undefined}
              onChange={(e) => setDateTo(e.target.value)}
              className="h-9 w-[8.75rem] rounded-lg border border-border bg-background px-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
            />
          </div>

          <div className="ml-auto flex h-9 shrink-0 items-center gap-2 pl-1">
            {hasFilters ? (
              <button
                type="button"
                onClick={resetFilters}
                className="h-9 px-2.5 rounded-lg border border-border text-xs font-bold text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors whitespace-nowrap"
              >
                {isManagerVariant ? "Clear dates" : "Reset"}
              </button>
            ) : null}
            {!isManagerVariant ? (
              <button
                type="button"
                onClick={() => setTick((v) => v + 1)}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border px-2.5 text-xs font-bold text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors whitespace-nowrap"
                title="Refresh"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
                Refresh
              </button>
            ) : null}
            <span className="text-xs text-muted-foreground whitespace-nowrap tabular-nums">
              {visibleLogs.length}
              {!isManagerVariant && outcomeFilter !== "ALL"
                ? ` of ${count}`
                : ` ${count === 1 ? "entry" : "entries"}`}
            </span>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="rounded-xl border border-border bg-card p-12 text-center text-sm text-muted-foreground">
          Loading audit logs…
        </div>
      ) : error ? (
        <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-8 text-center space-y-3">
          <p className="text-sm font-semibold text-destructive">{error}</p>
          <button
            type="button"
            onClick={() => setTick((v) => v + 1)}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-4 text-xs font-bold hover:bg-secondary transition-colors"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Retry
          </button>
        </div>
      ) : visibleLogs.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-card p-12 text-center">
          <FileText className="h-10 w-10 mx-auto text-muted-foreground/40 mb-3" />
          <p className="text-sm font-semibold text-foreground">No audit entries found</p>
          <p className="text-xs text-muted-foreground mt-1">{emptyHint}</p>
        </div>
      ) : (
        <div className="rounded-xl border border-border bg-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[960px] border-collapse text-left">
              <thead>
                <tr className="border-b border-border bg-secondary/40">
                  <th className="w-8 px-3 py-2.5" aria-hidden />
                  <th className="px-3 py-2.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground whitespace-nowrap">
                    When
                  </th>
                  <th className="px-3 py-2.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground whitespace-nowrap">
                    Who
                  </th>
                  <th className="px-3 py-2.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground whitespace-nowrap">
                    Action
                  </th>
                  <th className="px-3 py-2.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground whitespace-nowrap">
                    Employee / Section
                  </th>
                  <th className="px-3 py-2.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground whitespace-nowrap">
                    Where
                  </th>
                  <th className="px-3 py-2.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground whitespace-nowrap">
                    Changed
                  </th>
                  <th className="px-3 py-2.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground whitespace-nowrap">
                    Outcome
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {visibleLogs.map((log) => {
                  const isOpen = expanded === log.id;
                  const outcome = resolveOutcome(log);
                  const where =
                    log.source ||
                    [log.ip_address, log.user_agent].filter(Boolean).join(" · ") ||
                    "—";
                  const actor = `${log.actor_name || "—"}${log.actor_role ? ` (${log.actor_role})` : ""}`;
                  const employeeLine = log.employee_name || log.employee_code || "Employee";
                  const sectionLine = log.section_label || log.module || "Profile";
                  return (
                    <Fragment key={log.id}>
                      <tr
                        className={`cursor-pointer transition-colors ${
                          isOpen ? "bg-secondary/30" : "hover:bg-secondary/20"
                        }`}
                        onClick={() => setExpanded(isOpen ? null : log.id)}
                      >
                        <td className="px-3 py-2.5 align-middle">
                          {isOpen ? (
                            <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
                          ) : (
                            <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />
                          )}
                        </td>
                        <td className="px-3 py-2.5 align-middle whitespace-nowrap text-xs text-muted-foreground tabular-nums">
                          {formatWhen(log.created_at)}
                        </td>
                        <td className="px-3 py-2.5 align-middle max-w-[10rem]">
                          <p className="truncate text-xs font-medium text-foreground" title={actor}>
                            {log.actor_name || "—"}
                          </p>
                          {log.actor_role ? (
                            <p className="truncate text-[10px] uppercase tracking-wide text-muted-foreground">
                              {log.actor_role}
                            </p>
                          ) : null}
                        </td>
                        <td className="px-3 py-2.5 align-middle">
                          <span
                            className={`inline-flex max-w-[11rem] truncate rounded-md border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                              eventStyle[log.event] ?? "bg-secondary border-border text-muted-foreground"
                            }`}
                            title={log.event_label}
                          >
                            {log.event_label}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 align-middle max-w-[14rem]">
                          <p className="truncate text-xs font-semibold text-foreground" title={employeeLine}>
                            {employeeLine}
                          </p>
                          <p className="truncate text-[11px] text-muted-foreground" title={sectionLine}>
                            {sectionLine}
                            {log.employee_code ? ` · ${log.employee_code}` : ""}
                          </p>
                        </td>
                        <td className="px-3 py-2.5 align-middle max-w-[9rem]">
                          <p className="truncate text-xs text-muted-foreground" title={where}>
                            {where}
                          </p>
                        </td>
                        <td className="px-3 py-2.5 align-middle whitespace-nowrap text-xs text-muted-foreground">
                          {changeSummary(log)}
                        </td>
                        <td className="px-3 py-2.5 align-middle">
                          <span
                            className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                              outcome === "SUCCESS"
                                ? "border-emerald-200/80 bg-emerald-50 text-emerald-700"
                                : "border-rose-200/80 bg-rose-50 text-rose-700"
                            }`}
                          >
                            {outcome === "SUCCESS" ? (
                              <CheckCircle2 className="h-3 w-3" />
                            ) : (
                              <XCircle className="h-3 w-3" />
                            )}
                            {outcome === "SUCCESS" ? "Success" : "Failed"}
                          </span>
                        </td>
                      </tr>
                      {isOpen ? (
                        <tr className="bg-secondary/10">
                          <td colSpan={8} className="px-4 py-4">
                            <div className="space-y-3 text-xs rounded-lg border border-border bg-card p-4">
                              <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
                                <Detail label="Who" value={actor} />
                                <Detail label="Action" value={log.event_label || log.event} />
                                <Detail label="When" value={formatWhen(log.created_at)} />
                                <Detail
                                  label="Where"
                                  value={where}
                                  icon={<MapPin className="h-3 w-3" />}
                                />
                                <Detail
                                  label="Outcome"
                                  value={outcome === "SUCCESS" ? "Successful" : "Failed"}
                                />
                                <Detail
                                  label="Employee"
                                  value={`${log.employee_code || "—"} · ${sectionLine}`}
                                />
                              </div>
                              {log.remarks ? (
                                <div>
                                  <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                                    Remarks
                                  </p>
                                  <p className="mt-0.5 text-foreground">{log.remarks}</p>
                                </div>
                              ) : null}
                              <div className="space-y-2">
                                <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                                  What changed
                                </p>
                                {log.old_value || log.new_value ? (
                                  <AuditValueDiff oldValue={log.old_value} newValue={log.new_value} />
                                ) : (
                                  <p className="text-muted-foreground italic">No field changes for this event.</p>
                                )}
                              </div>
                            </div>
                          </td>
                        </tr>
                      ) : null}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>

          {totalPages > 1 ? (
            <div className="flex items-center justify-between gap-3 border-t border-border px-4 py-3">
              <p className="text-xs text-muted-foreground">
                Page {page} of {totalPages}
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={page <= 1 || loading}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-border px-3 text-xs font-bold disabled:opacity-40 hover:bg-secondary"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  Prev
                </button>
                <button
                  type="button"
                  disabled={page >= totalPages || loading}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-border px-3 text-xs font-bold disabled:opacity-40 hover:bg-secondary"
                >
                  Next
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}

function Detail({
  label,
  value,
  icon,
}: {
  label: string;
  value: string;
  icon?: ReactNode;
}) {
  return (
    <div>
      <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground flex items-center gap-1">
        {icon}
        {label}
      </p>
      <p className="mt-0.5 text-foreground break-words">{value}</p>
    </div>
  );
}
