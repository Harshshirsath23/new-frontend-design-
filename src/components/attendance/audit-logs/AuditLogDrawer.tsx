import { X, Clock, User, Database, Tag, ArrowRightLeft, Shield, Users, FileText, CheckCircle2 } from "lucide-react";
import { cn } from "../../../app/components/ui/utils";
import type { AuditLogEntryApi } from "../../../app/modules/attendance/apiTypes";

// ─── helpers ─────────────────────────────────────────────────────────────────

function formatTable(table: string) {
  return table
    .replace(/^(att_|emp_|hr_)/, "")
    .replace(/_/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

// Internal metadata we embed inside new_data — surfaced as dedicated rows, so we
// hide them from the raw field-change diff.
const META_KEYS = new Set([
  "module",
  "submodule",
  "action_label",
  "target_employee",
  "status",
  "remarks",
]);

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

// Turn raw field keys into readable labels for the field-change table.
const FIELD_LABELS: Record<string, string> = {
  shift_id: "Shift",
  employee_id: "Employee",
  employee_ids: "Employees",
  cycle_id: "Cycle",
  roster_date: "Date",
  attendance_date: "Date",
  is_week_off: "Week Off",
  override_reason: "Reason",
  punch_time: "Punch Time",
  punch_type: "Punch Type",
  request_type: "Request Type",
  reg_type: "Type",
  regularization_date: "Date",
  manager_approval_status: "Manager Approval",
  admin_approval_status: "Admin Approval",
  final_status: "Final Status",
  request_number: "Request Number",
  approved_ot_mins: "Approved OT (mins)",
  is_locked: "Locked",
  is_published: "Published",
};

function prettifyKey(key: string) {
  return FIELD_LABELS[key] ?? key.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

/** Pull the human-readable metadata we embed inside new_data. */
function getMeta(log: AuditLogEntryApi) {
  const n = (log.new_data ?? {}) as Record<string, unknown>;
  const str = (v: unknown) => (typeof v === "string" && v.trim() ? v : null);
  return {
    submodule: str(n.submodule),
    actionLabel: str(n.action_label),
    targetEmployee: str(n.target_employee),
    status: str(n.status),
    remarks: str(n.remarks),
  };
}

function formatDateTime(iso: string) {
  try {
    const d = new Date(iso);
    return d.toLocaleString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: true,
    });
  } catch {
    return iso;
  }
}

const ACTION_DOT: Record<string, string> = {
  INSERT:   "bg-emerald-500",
  UPDATE:   "bg-blue-500",
  DELETE:   "bg-red-500",
  OVERRIDE: "bg-amber-500",
};

const ACTION_LABEL: Record<string, string> = {
  INSERT:   "Record Created",
  UPDATE:   "Record Updated",
  DELETE:   "Record Deleted",
  OVERRIDE: "Record Overridden",
};

// ─── field diff ──────────────────────────────────────────────────────────────

function FieldDiffTable({
  oldData,
  newData,
}: {
  oldData: Record<string, unknown> | null;
  newData: Record<string, unknown> | null;
}) {
  const old_ = oldData ?? {};
  const new_ = newData ?? {};
  const allKeys = Array.from(new Set([...Object.keys(old_), ...Object.keys(new_)]))
    .filter((k) => !META_KEYS.has(k))
    .sort();

  const changed = allKeys.filter((k) => JSON.stringify(old_[k]) !== JSON.stringify(new_[k]));
  const unchanged = allKeys.filter((k) => JSON.stringify(old_[k]) === JSON.stringify(new_[k]));

  if (allKeys.length === 0) {
    return (
      <p className="text-xs text-slate-400 italic py-2">No field data captured for this entry.</p>
    );
  }

  const renderValue = (v: unknown) => {
    if (v === undefined || v === null) return <span className="text-slate-300 italic text-[10px]">empty</span>;
    if (typeof v === "object") return <span className="font-mono text-[10px] break-all">{JSON.stringify(v)}</span>;
    return <span className="break-all">{String(v)}</span>;
  };

  return (
    <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700">
      <table className="w-full text-xs">
        <thead className="bg-slate-50 dark:bg-slate-800">
          <tr>
            <th className="px-3 py-2 text-left text-[10px] font-bold uppercase tracking-widest text-slate-400 w-[30%]">Field</th>
            <th className="px-3 py-2 text-left text-[10px] font-bold uppercase tracking-widest text-red-400 w-[35%]">Old Value</th>
            <th className="px-3 py-2 text-left text-[10px] font-bold uppercase tracking-widest text-emerald-500 w-[35%]">New Value</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
          {changed.map((k) => (
            <tr key={k} className="bg-amber-50/30 dark:bg-amber-500/5">
              <td className="px-3 py-2 font-semibold text-slate-700 dark:text-slate-300">{prettifyKey(k)}</td>
              <td className="px-3 py-2 text-red-600 dark:text-red-400 line-through opacity-70">{renderValue(old_[k])}</td>
              <td className="px-3 py-2 text-emerald-700 dark:text-emerald-400 font-semibold">{renderValue(new_[k])}</td>
            </tr>
          ))}
          {unchanged.map((k) => (
            <tr key={k} className="opacity-50">
              <td className="px-3 py-2 text-slate-500">{prettifyKey(k)}</td>
              <td className="px-3 py-2 text-slate-500">{renderValue(old_[k])}</td>
              <td className="px-3 py-2 text-slate-500">{renderValue(new_[k])}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ─── info row ────────────────────────────────────────────────────────────────

function InfoRow({ icon: Icon, label, value }: { icon: React.ElementType; label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3 py-2.5 border-b border-slate-100 dark:border-slate-800 last:border-0">
      <div className="flex-shrink-0 mt-0.5 w-7 h-7 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center">
        <Icon className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
      </div>
      <div className="flex-1 min-w-0">
        <div className="text-[10px] font-bold uppercase tracking-widest text-slate-400 dark:text-slate-500 mb-0.5">{label}</div>
        <div className="text-xs text-slate-800 dark:text-slate-200 break-words">{value ?? "—"}</div>
      </div>
    </div>
  );
}

// ─── props ───────────────────────────────────────────────────────────────────

interface AuditLogDrawerProps {
  log: AuditLogEntryApi | null;
  onClose: () => void;
}

// ─── component ───────────────────────────────────────────────────────────────

export function AuditLogDrawer({ log, onClose }: AuditLogDrawerProps) {
  const isOpen = log !== null;
  const meta = log ? getMeta(log) : null;
  const headerTitle = meta?.actionLabel ?? (log ? ACTION_LABEL[log.action] ?? log.action : "");

  return (
    <>
      {/* Backdrop */}
      <div
        onClick={onClose}
        className={cn(
          "fixed inset-0 z-40 bg-black/30 backdrop-blur-[2px] transition-opacity duration-300",
          isOpen ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none",
        )}
        aria-hidden="true"
      />

      {/* Drawer panel */}
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Audit Log Details"
        className={cn(
          "fixed top-0 right-0 z-50 h-full w-full max-w-lg bg-white dark:bg-slate-900 shadow-2xl flex flex-col transition-transform duration-300 ease-in-out",
          isOpen ? "translate-x-0" : "translate-x-full",
        )}
      >
        {log && (
          <>
            {/* Header */}
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex-shrink-0">
              <div className="flex items-center gap-3">
                <div className={cn("w-2.5 h-2.5 rounded-full flex-shrink-0", ACTION_DOT[log.action] ?? "bg-slate-400")} />
                <div>
                  <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    {headerTitle}
                  </h2>
                  <p className="text-[10px] text-slate-400 dark:text-slate-500 mt-0.5">
                    {meta?.submodule ?? formatTable(log.table_name)}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="h-8 w-8 flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                aria-label="Close"
              >
                <X className="w-4 h-4 text-slate-500" />
              </button>
            </div>

            {/* Scrollable body */}
            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-6">

              {/* Core info */}
              <section>
                <h3 className="text-[10px] font-bold uppercase tracking-widest text-slate-400 dark:text-slate-500 mb-2">
                  Event Details
                </h3>
                <div className="rounded-2xl border border-slate-200 dark:border-slate-700 overflow-hidden divide-y divide-slate-100 dark:divide-slate-800 bg-white dark:bg-slate-900">
                  <InfoRow icon={Clock} label="Date & Time" value={formatDateTime(log.created_at)} />
                  <InfoRow
                    icon={ArrowRightLeft}
                    label="What Happened"
                    value={
                      <span className="inline-flex items-center gap-1.5">
                        <span className={cn("w-1.5 h-1.5 rounded-full inline-block", ACTION_DOT[log.action] ?? "bg-slate-400")} />
                        {headerTitle}
                      </span>
                    }
                  />
                  <InfoRow icon={User} label="Changed By" value={log.changed_by_name} />
                  <InfoRow
                    icon={Tag}
                    label="Employee Code"
                    value={
                      log.changed_by_code
                        ? <span className="font-mono">{log.changed_by_code}</span>
                        : null
                    }
                  />
                  <InfoRow
                    icon={Shield}
                    label="Role"
                    value={log.changed_by_role ?? (log.action_source === "SYSTEM" ? "System" : "—")}
                  />
                  {meta?.targetEmployee && (
                    <InfoRow icon={Users} label="Affected Employee" value={meta.targetEmployee} />
                  )}
                  <InfoRow icon={Database} label="Module" value={meta?.submodule ?? formatTable(log.table_name)} />
                  {meta?.status && (
                    <InfoRow icon={CheckCircle2} label="Status" value={meta.status} />
                  )}
                  {meta?.remarks && (
                    <InfoRow icon={FileText} label="Remarks" value={meta.remarks} />
                  )}
                  <InfoRow icon={Shield} label="Source" value={formatSource(log.action_source)} />
                </div>
              </section>

              {/* Field-level diff */}
              {(log.old_data !== null || log.new_data !== null) && (
                <section>
                  <h3 className="text-[10px] font-bold uppercase tracking-widest text-slate-400 dark:text-slate-500 mb-2">
                    Field Changes
                  </h3>
                  <FieldDiffTable oldData={log.old_data} newData={log.new_data} />
                </section>
              )}
            </div>

            {/* Footer */}
            <div className="flex-shrink-0 px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50">
              <button
                type="button"
                onClick={onClose}
                className="w-full h-9 rounded-xl bg-slate-900 dark:bg-slate-700 text-white text-xs font-bold hover:bg-slate-800 dark:hover:bg-slate-600 transition-colors"
              >
                Close
              </button>
            </div>
          </>
        )}
      </aside>
    </>
  );
}
