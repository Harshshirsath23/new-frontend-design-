import { useMemo, useState } from "react";
import { toast } from "sonner";
import { ChevronDown, Loader2 } from "lucide-react";
import {
  adminLeaveApi,
  useAdminLeaveBalances,
} from "../../../../modules/adminLeave/useAdminLeave";
import { useLeaveTypes } from "@/hooks/useLeave";
import { useActiveMasterRecords } from "@/app/modules/masters/hooks";
import { usePermission } from "@/hooks/usePermission";
import { PERMISSIONS } from "@/constants/permissions";

type AllocationTab = "credit" | "advance" | "maternity" | "on-behalf";

function getErrorMessage(error: unknown): string {
  const err = error as {
    message?: string;
    response?: { data?: { detail?: unknown; non_field_errors?: unknown } & Record<string, unknown> };
  };
  const data = err?.response?.data;
  if (!data) return err?.message ?? "Request failed";
  if (typeof data.detail === "string") return data.detail;
  if (Array.isArray(data.non_field_errors)) return String(data.non_field_errors[0]);
  const firstField = Object.entries(data).find(
    ([, v]) => Array.isArray(v) || typeof v === "string",
  );
  if (firstField) {
    const [, v] = firstField;
    return Array.isArray(v) ? String(v[0]) : String(v);
  }
  try {
    return JSON.stringify(data);
  } catch {
    return err?.message ?? "Request failed";
  }
}

const inputClass =
  "w-full px-3 py-1.5 rounded-lg border border-border bg-background text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-ring";
const labelClass = "text-xs text-muted-foreground pt-2";
const primaryBtn =
  "px-5 py-2 rounded-lg text-xs font-semibold bg-foreground text-primary-foreground hover:bg-accent transition-colors disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center gap-2";

export function AdminLeaveAllocations({
  onAddAllocation: _onAddAllocation,
}: {
  onAddAllocation?: () => void | Promise<void>;
}) {
  const { hasPermission, isSuperAdmin } = usePermission();
  const balancesQ = useAdminLeaveBalances();
  const { data: leaveTypes = [] } = useLeaveTypes();
  const policyRulesQ = useActiveMasterRecords("LeavePolicyRule");

  const canCredit = isSuperAdmin || hasPermission(PERMISSIONS.LEAVE.MANAGE_BALANCE);
  const canAdvance = isSuperAdmin || hasPermission(PERMISSIONS.LEAVE.GRANT_ADVANCE);
  const canMaternity = isSuperAdmin || hasPermission(PERMISSIONS.LEAVE.GRANT_MATERNITY);
  const canOnBehalf = isSuperAdmin || hasPermission(PERMISSIONS.LEAVE.APPLY_ON_BEHALF);

  const tabs = useMemo(() => {
    const items: { id: AllocationTab; label: string }[] = [];
    if (canCredit) items.push({ id: "credit", label: "Grant Leave (Comp Off)" });
    if (canAdvance) items.push({ id: "advance", label: "Advance Leave" });
    if (canMaternity) items.push({ id: "maternity", label: "Maternity Grant" });
    if (canOnBehalf) items.push({ id: "on-behalf", label: "Apply On Behalf" });
    return items;
  }, [canCredit, canAdvance, canMaternity, canOnBehalf]);

  const [tab, setTab] = useState<AllocationTab>(tabs[0]?.id ?? "credit");
  const [busy, setBusy] = useState(false);
  const [lastResult, setLastResult] = useState<string>("");

  const [employeeId, setEmployeeId] = useState("");
  const [leaveTypeId, setLeaveTypeId] = useState("");

  const [creditDays, setCreditDays] = useState("1");
  const [creditRemarks, setCreditRemarks] = useState("");

  const [advanceDays, setAdvanceDays] = useState("1");
  const [advanceReason, setAdvanceReason] = useState("");
  const [leaveYear, setLeaveYear] = useState(String(new Date().getFullYear()));

  const [policyRuleId, setPolicyRuleId] = useState("");
  const [effectiveDate, setEffectiveDate] = useState(
    new Date().toISOString().slice(0, 10),
  );
  const [maternityReason, setMaternityReason] = useState("");

  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [fromSession, setFromSession] = useState("first_half");
  const [toSession, setToSession] = useState("second_half");
  const [leaveReason, setLeaveReason] = useState("");
  const [onBehalfReason, setOnBehalfReason] = useState("");

  const policyRules = useMemo(() => {
    const rows = (policyRulesQ.data ?? []) as Array<Record<string, unknown>>;
    return rows.map((row) => ({
      id: String(row.id ?? ""),
      label: String(
        row.display_label ??
          row.leave_type_name ??
          row.leave_type ??
          row.id ??
          "Policy rule",
      ),
      accrualMethod: String(row.accrual_method ?? "").toLowerCase(),
    }));
  }, [policyRulesQ.data]);

  const lumpsumRules = policyRules.filter(
    (r) => r.accrualMethod === "lumpsum" || r.accrualMethod === "",
  );

  const employeeOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const b of balancesQ.data ?? []) {
      if (!b.employee_id) continue;
      map.set(b.employee_id, b.employee_code ?? b.employee_id.slice(0, 8));
    }
    return Array.from(map.entries()).map(([id, code]) => ({ id, code }));
  }, [balancesQ.data]);

  const run = async (fn: () => Promise<unknown>, successMsg: string) => {
    setBusy(true);
    setLastResult("");
    try {
      const result = await fn();
      setLastResult(JSON.stringify(result, null, 2));
      toast.success(successMsg);
    } catch (error) {
      const msg = getErrorMessage(error);
      setLastResult(msg);
      toast.error(msg);
    } finally {
      setBusy(false);
    }
  };

  const submitCredit = () => {
    if (!employeeId || !leaveTypeId || !creditDays || Number(creditDays) <= 0) {
      toast.error("Employee, leave type, and days (> 0) are required.");
      return;
    }
    void run(
      () =>
        adminLeaveApi.credit({
          employee_id: employeeId,
          leave_type_id: leaveTypeId,
          days: Number(creditDays),
          remarks: creditRemarks || undefined,
        }),
      "Leave balance credited",
    );
  };

  const submitAdvance = () => {
    if (!employeeId || !leaveTypeId || !advanceDays) {
      toast.error("Employee, leave type, and days are required.");
      return;
    }
    void run(
      () =>
        adminLeaveApi.grantAdvance({
          employee_id: employeeId,
          leave_type_id: leaveTypeId,
          days: Number(advanceDays),
          reason: advanceReason || undefined,
          leave_year: leaveYear ? Number(leaveYear) : undefined,
        }),
      "Advance leave granted",
    );
  };

  const submitMaternity = () => {
    if (!employeeId || !policyRuleId) {
      toast.error("Employee and policy rule are required.");
      return;
    }
    void run(
      () =>
        adminLeaveApi.grantMaternity({
          employee_id: employeeId,
          policy_rule_id: policyRuleId,
          effective_date: effectiveDate || undefined,
          reason: maternityReason || undefined,
        }),
      "Maternity leave granted",
    );
  };

  const submitOnBehalf = () => {
    if (!employeeId || !leaveTypeId || !fromDate || !toDate || leaveReason.trim().length < 10) {
      toast.error("Employee, leave type, dates, and reason (min 10 chars) are required.");
      return;
    }
    void run(
      () =>
        adminLeaveApi.applyOnBehalf({
          employee_id: employeeId,
          leave_type_id: leaveTypeId,
          from_date: fromDate,
          to_date: toDate,
          from_session: fromSession,
          to_session: toSession,
          reason: leaveReason.trim(),
          on_behalf_reason: onBehalfReason || undefined,
        }),
      "Leave applied on behalf of employee",
    );
  };

  return (
    <div className="space-y-8 h-full overflow-auto p-1">
      {/* <div className="flat-card bg-card px-5 py-3 text-xs text-muted-foreground leading-relaxed">
        Test leave allocation flows against live APIs: advance grant (remaining yearly quota still accrues),
        maternity LUMPSUM allocation, and apply-on-behalf.
      </div> */}

      <div className="flex items-center gap-1 p-1 bg-muted/50 rounded-lg w-fit flex-wrap">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
              tab === t.id
                ? "bg-foreground text-primary-foreground"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="space-y-4 w-full max-w-3xl">
        {(tab === "credit" || tab === "advance" || tab === "maternity" || tab === "on-behalf") && (
          <div className="flat-card bg-card overflow-visible">
            <div className="px-6 py-4 border-b border-border">
              <h3 className="text-sm font-semibold text-foreground">Target Employee</h3>
            </div>
            <div className="px-6 py-5 grid grid-cols-[140px_1fr] gap-x-6 gap-y-4 max-w-2xl items-start">
              <label className={labelClass}>Employee ID</label>
              <div className="space-y-2">
                <input
                  className={inputClass}
                  value={employeeId}
                  onChange={(e) => setEmployeeId(e.target.value)}
                  placeholder="e.g. EMP001"
                />
                {/* {employeeOptions.length > 0 && (
                  <div className="relative">
                    <select
                      className={`${inputClass} appearance-none pr-8`}
                      value=""
                      onChange={(e) => e.target.value && setEmployeeId(e.target.value)}
                    >
                      <option value="">— Pick employee —</option>
                      {employeeOptions.map((e) => (
                        <option key={e.id} value={e.id}>
                          {e.code}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 w-3 h-3 text-muted-foreground pointer-events-none" />
                  </div>
                )} */}
              </div>

              {(tab === "credit" || tab === "advance" || tab === "on-behalf") && (
                <>
                  <label className={labelClass}>Leave Type</label>
                  <div className="relative">
                    <select
                      className={`${inputClass} appearance-none pr-8`}
                      value={leaveTypeId}
                      onChange={(e) => setLeaveTypeId(e.target.value)}
                    >
                      <option value="">— Select leave type —</option>
                      {leaveTypes.map((lt) => (
                        <option key={lt.id} value={lt.leave_type_id ?? lt.id}>
                          {lt.name} ({lt.code})
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 w-3 h-3 text-muted-foreground pointer-events-none" />
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {tab === "credit" && canCredit && (
          <div className="flat-card bg-card overflow-visible">
            <div className="px-6 py-4 border-b border-border">
              <h3 className="text-sm font-semibold text-foreground">Grant Leave Balance (Comp Off)</h3>
              <p className="text-[11px] text-muted-foreground mt-1">
                POST /leave/admin/balances/credit — directly credits allocated days for the selected leave type (use this for comp off)
              </p>
            </div>
            <div className="px-6 py-5 grid grid-cols-[140px_1fr] gap-x-6 gap-y-4 max-w-2xl items-start">
              <label className={labelClass}>Days *</label>
              <input
                type="number"
                min="0.5"
                step="0.5"
                className={inputClass}
                value={creditDays}
                onChange={(e) => setCreditDays(e.target.value)}
              />
              <label className={labelClass}>Remarks</label>
              <textarea
                className={`${inputClass} min-h-[72px]`}
                value={creditRemarks}
                onChange={(e) => setCreditRemarks(e.target.value)}
                placeholder="e.g. Comp off for working on holiday (12 Jul)"
              />
            </div>
            <div className="px-6 pb-5">
              <button type="button" className={primaryBtn} disabled={busy} onClick={submitCredit}>
                {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Grant Leave
              </button>
            </div>
          </div>
        )}

        {tab === "advance" && canAdvance && (
          <div className="flat-card bg-card overflow-visible">
            <div className="px-6 py-4 border-b border-border">
              <h3 className="text-sm font-semibold text-foreground">Grant Advance Leave</h3>
              {/* <p className="text-[11px] text-muted-foreground mt-1">
                POST /leave/admin/advance-leave/grant/ — credits advance_days; remaining yearly quota still accrues monthly
              </p> */}
            </div>
            <div className="px-6 py-5 grid grid-cols-[140px_1fr] gap-x-6 gap-y-4 max-w-2xl items-start">
              <label className={labelClass}>Days *</label>
              <input
                type="number"
                min="0.01"
                step="0.5"
                className={inputClass}
                value={advanceDays}
                onChange={(e) => setAdvanceDays(e.target.value)}
              />
              <label className={labelClass}>Leave year</label>
              <input
                type="number"
                className={inputClass}
                value={leaveYear}
                onChange={(e) => setLeaveYear(e.target.value)}
              />
              <label className={labelClass}>Reason</label>
              <textarea
                className={`${inputClass} min-h-[72px]`}
                value={advanceReason}
                onChange={(e) => setAdvanceReason(e.target.value)}
                placeholder="Optional reason"
              />
            </div>
            <div className="px-6 pb-5">
              <button type="button" className={primaryBtn} disabled={busy} onClick={submitAdvance}>
                {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Grant Advance
              </button>
            </div>
          </div>
        )}

        {tab === "maternity" && canMaternity && (
          <div className="flat-card bg-card overflow-visible">
            <div className="px-6 py-4 border-b border-border">
              <h3 className="text-sm font-semibold text-foreground">Grant Maternity Leave</h3>
              {/* <p className="text-[11px] text-muted-foreground mt-1">
                POST /leave/admin/maternity-leave/grant/ — LUMPSUM allocation (documents not required at grant)
              </p> */}
            </div>
            <div className="px-6 py-5 grid grid-cols-[140px_1fr] gap-x-6 gap-y-4 max-w-2xl items-start">
              <label className={labelClass}>Policy Rule *</label>
              <div className="relative">
                <select
                  className={`${inputClass} appearance-none pr-8`}
                  value={policyRuleId}
                  onChange={(e) => setPolicyRuleId(e.target.value)}
                >
                  <option value="">— Select LUMPSUM policy rule —</option>
                  {(lumpsumRules.length ? lumpsumRules : policyRules).map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.label}
                    </option>
                  ))}
                </select>
                <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 w-3 h-3 text-muted-foreground pointer-events-none" />
              </div>
              <label className={labelClass}>Effective date</label>
              <input
                type="date"
                className={inputClass}
                value={effectiveDate}
                onChange={(e) => setEffectiveDate(e.target.value)}
              />
              <label className={labelClass}>Reason</label>
              <textarea
                className={`${inputClass} min-h-[72px]`}
                value={maternityReason}
                onChange={(e) => setMaternityReason(e.target.value)}
              />
            </div>
            <div className="px-6 pb-5">
              <button type="button" className={primaryBtn} disabled={busy} onClick={submitMaternity}>
                {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Grant Maternity
              </button>
            </div>
          </div>
        )}

        {tab === "on-behalf" && canOnBehalf && (
          <div className="flat-card bg-card overflow-visible">
            <div className="px-6 py-4 border-b border-border">
              <h3 className="text-sm font-semibold text-foreground">Apply Leave On Behalf</h3>
              {/* <p className="text-[11px] text-muted-foreground mt-1">
                POST /leave/admin/applications/on-behalf/ — same validation as self-apply; routes to normal approval
              </p> */}
            </div>
            <div className="px-6 py-5 grid grid-cols-[140px_1fr] gap-x-6 gap-y-4 max-w-2xl items-start">
              <label className={labelClass}>From date *</label>
              <input
                type="date"
                className={inputClass}
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
              />
              <label className={labelClass}>To date *</label>
              <input
                type="date"
                className={inputClass}
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
              />
              <label className={labelClass}>From session</label>
              <select
                className={inputClass}
                value={fromSession}
                onChange={(e) => setFromSession(e.target.value)}
              >
                <option value="first_half">First half</option>
                <option value="second_half">Second half</option>
              </select>
              <label className={labelClass}>To session</label>
              <select
                className={inputClass}
                value={toSession}
                onChange={(e) => setToSession(e.target.value)}
              >
                <option value="first_half">First half</option>
                <option value="second_half">Second half</option>
              </select>
              <label className={labelClass}>Leave reason *</label>
              <textarea
                className={`${inputClass} min-h-[72px]`}
                value={leaveReason}
                onChange={(e) => setLeaveReason(e.target.value)}
                placeholder="Min 10 characters"
              />
              <label className={labelClass}>On-behalf reason</label>
              <textarea
                className={`${inputClass} min-h-[56px]`}
                value={onBehalfReason}
                onChange={(e) => setOnBehalfReason(e.target.value)}
                placeholder="Stored in LeaveRequest.meta_data"
              />
            </div>
            <div className="px-6 pb-5">
              <button type="button" className={primaryBtn} disabled={busy} onClick={submitOnBehalf}>
                {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Submit On Behalf
              </button>
            </div>
          </div>
        )}

        {lastResult && (
          <div className="flat-card bg-card px-5 py-4">
            <h4 className="text-xs font-semibold text-foreground mb-2">Last API response</h4>
            <pre className="text-[11px] text-muted-foreground whitespace-pre-wrap break-all max-h-48 overflow-auto">
              {lastResult}
            </pre>
          </div>
        )}
      </div>
    </div>
  );
}
