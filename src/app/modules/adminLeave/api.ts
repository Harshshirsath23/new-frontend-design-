import api from "../../../api/client";

export interface AdminLeaveApplicationApiRow {
  id: string;
  leave_type_id: string;
  leave_type: string;
  leave_type_code?: string;
  from_date: string;
  to_date: string;
  from_session?: string;
  to_session?: string;
  total_days: number;
  reason?: string;
  leave_status: string;
  withdrawal_status?: string | null;
  applied_at: string;
  employee_id?: string;
  employee_code?: string;
  employee_name?: string;
}

export interface AdminLeaveBalanceApiRow {
  id: string;
  employee_id: string;
  employee_code?: string;
  leave_type_id: string;
  leave_type: string;
  leave_type_detail?: {
    id: string;
    name: string;
    code: string;
    color_code: string;
    is_paid: boolean;
  };
  year?: number;
  period_start?: string;
  period_end?: string;
  leave_year_start?: string;
  leave_year_end?: string;
  opening_balance?: number | string;
  allocated_days?: number | string;
  accrued?: number | string;
  accrued_days?: number | string;
  advance_days?: number | string;
  used?: number | string;
  used_days?: number | string;
  pending_approval?: number | string;
  pending_days?: number | string;
  carry_forwarded?: number | string;
  carried_forward?: number | string;
  encashed?: number | string;
  encashed_days?: number | string;
  available?: number | string;
  total_allocated?: number | string;
}

export interface AdminLeaveHolidayApiRow {
  id: string;
  holiday_calendar_id: string;
  calendar: {
    id: string;
    code: string;
    name: string;
    calendar_year: number;
    branch_id: string | null;
  };
  holiday_date: string;
  name: string;
  holiday_type: string;
  is_active: boolean;
}

export interface AdminAuditLogApiRow {
  id: string;
  actor: {
    id: string;
    employee_code: string | null;
    name: string | null;
  } | null;
  module: string;
  action: string;
  action_category: string;
  table_name: string;
  record_id: string;
  old_values: string | null;
  new_values: string | null;
  data_classification: string | null;
  created_at: string;
}

export interface WeekendConfigApiRow {
  id: string;
  branch: string;
  branch_name: string;
  day_of_week: number;
  day_of_week_display: string;
  week_frequency: string;
  is_active: boolean;
}

export interface WeekendConfigPayload {
  branch: string;
  day_of_week: number;
  week_frequency: string;
  is_active: boolean;
}

export interface BalanceAdjustmentPayload {
  employee_id: string;
  leave_type_id: string;
  days: number;
  remarks?: string;
}

export interface CarryForwardPayload {
  leave_policy_id: string;
  from_year: number;
  to_year: number;
}

export interface LeavePolicyAssignPayload {
  employee_ids: string[];
  leave_policy_id: string;
  effective_date: string;
}

export interface EmployeePolicyAssignPayload {
  employee_id: string;
  leave_policy_id: string;
  effective_from: string;
}

function extractData<T>(response: { data: unknown }): T {
  const payload = response.data as { data?: T } | T;
  if (payload && typeof payload === "object" && payload !== null && "data" in payload) {
    return (payload.data as T) ?? (payload as T);
  }
  return payload as T;
}

function extractList<T>(response: { data: unknown }): { items: T[]; total: number } {
  const payload = response.data as
    | { data?: { items?: T[]; total?: number; count?: number; results?: T[] } }
    | { items?: T[]; total?: number; count?: number; results?: T[] }
    | T[];

  if (Array.isArray(payload)) {
    return { items: payload, total: payload.length };
  }

  const container = payload && typeof payload === "object" && "data" in payload ? payload.data : payload;
  if (Array.isArray(container)) {
    return { items: container, total: container.length };
  }

  const items = ((container as { items?: T[]; results?: T[] })?.items ?? (container as { items?: T[]; results?: T[] })?.results ?? []) as T[];
  const total = Number((container as { total?: number; count?: number })?.total ?? (container as { total?: number; count?: number })?.count ?? items.length);
  return { items, total };
}

export async function listAdminLeaveApplications(page = 1) {
  const response = await api.get("/leave/admin/applications", { params: { page } });
  return extractList<AdminLeaveApplicationApiRow>(response);
}

export async function fetchAdminLeaveApplicationDetail(id: string) {
  const response = await api.get(`/leave/admin/applications/${id}`);
  return extractData<{
    documents?: Array<{
      id: string;
      file_name: string;
      file_url: string;
      file_type?: string | null;
      file_size_kb?: number | null;
    }>;
  }>(response);
}

export async function listAdminLeaveBalances() {
  const response = await api.get("/leave/admin/balances");
  return extractList<AdminLeaveBalanceApiRow>(response);
}

export async function creditAdminLeaveBalance(payload: BalanceAdjustmentPayload) {
  const response = await api.post("/leave/admin/balances/credit", payload);
  return extractData<{ balance?: number }>(response);
}

export async function debitAdminLeaveBalance(payload: BalanceAdjustmentPayload) {
  const response = await api.post("/leave/admin/balances/debit", payload);
  return extractData<{ balance?: number }>(response);
}

export async function carryForwardAdminLeave(payload: CarryForwardPayload) {
  const response = await api.post("/leave/admin/carry-forward", payload);
  return extractData<{ task_id?: string }>(response);
}

export async function approveAdminLeaveRequest(
  id: string,
  payload?: { remarks?: string; force?: boolean },
) {
  const response = await api.post(`/leave/admin/leave/requests/${id}/approve/`, payload ?? {});
  return extractData<{ status?: string; leave_request_id?: string; message?: string }>(response);
}

export async function rejectAdminLeaveRequest(
  id: string,
  payload: { reason: string; force?: boolean },
) {
  const response = await api.post(`/leave/admin/leave/requests/${id}/reject/`, payload);
  return extractData<{ status?: string; leave_request_id?: string; message?: string }>(response);
}

export async function listAdminLeaveAuditLogs() {
  const response = await api.get("/leave/admin/audit-logs/");
  const payload = extractData<{ count?: number; results?: AdminAuditLogApiRow[] } | AdminAuditLogApiRow[]>(response);
  if (Array.isArray(payload)) {
    return { items: payload, total: payload.length };
  }
  return { items: payload.results ?? [], total: payload.count ?? payload.results?.length ?? 0 };
}

export async function listWeekendConfigs(params?: { branch_id?: string; is_active?: boolean }) {
  const response = await api.get("/leave/admin/weekends/config/", { params });
  return extractList<WeekendConfigApiRow>(response);
}

export async function createWeekendConfig(payload: WeekendConfigPayload) {
  const response = await api.post("/leave/admin/weekends/config/", payload);
  return extractData<WeekendConfigApiRow>(response);
}

export async function updateWeekendConfig(configId: string, payload: WeekendConfigPayload) {
  const response = await api.put(`/leave/admin/weekends/config/${configId}/`, payload);
  return extractData<WeekendConfigApiRow>(response);
}

export async function deleteWeekendConfig(configId: string) {
  const response = await api.delete(`/leave/admin/weekends/config/${configId}/`);
  return extractData<unknown>(response);
}

export async function assignLeavePolicies(payload: LeavePolicyAssignPayload) {
  const response = await api.post("/leave/admin/policies/assign", payload);
  return extractData<unknown>(response);
}

export async function assignEmployeePolicy(payload: EmployeePolicyAssignPayload) {
  const response = await api.post("/leave/admin/employee-policy/assign/", payload);
  return extractData<unknown>(response);
}

export interface ProbationAccrualSyncResult {
  status: string;
  action: string;
  as_of: string;
  commit: boolean;
  probation_completions: number;
  activated_count: number;
  activated: Array<{
    employee_id: string;
    employee_leave_policy_id: string;
    accrual_start_date: string;
    probation_status: string;
    created: boolean;
  }>;
  previews: unknown[];
}

export async function runProbationAccrualSync(asOf?: string): Promise<ProbationAccrualSyncResult> {
  const response = await api.post("/leave/admin/accrual/run/", {
    action: "probation_sync",
    ...(asOf ? { as_of: asOf } : {}),
  });
  return extractData<ProbationAccrualSyncResult>(response);
}

export interface AccrualPreviewResult {
  employee_id: string;
  employee_name: string | null;
  policy_rule_id: string;
  leave_type_code: string;
  period_start: string;
  period_end: string;
  amount: string;
  strategy_applied: string;
  skipped_reason: string | null;
  committed: boolean;
}

export interface PermanentAccrualResult {
  status: string;
  action: string;
  as_of: string;
  commit: boolean;
  credits_posted: number;
  previews: AccrualPreviewResult[];
}

export async function runPermanentAccrual(asOf?: string): Promise<PermanentAccrualResult> {
  const response = await api.post("/leave/admin/accrual/run/", {
    action: "permanent_accrual",
    ...(asOf ? { as_of: asOf } : {}),
  });
  return extractData<PermanentAccrualResult>(response);
}

export interface CombinedAccrualRunResult {
  probation: ProbationAccrualSyncResult;
  permanent: PermanentAccrualResult;
}

export async function runCombinedAccrual(asOf?: string): Promise<CombinedAccrualRunResult> {
  const probation = await runProbationAccrualSync(asOf);
  const permanent = await runPermanentAccrual(asOf);
  return { probation, permanent };
}

export interface AdvanceLeaveGrantPayload {
  employee_id: string;
  leave_type_id: string;
  days: number;
  reason?: string;
  leave_year?: number;
}

export interface AdvanceLeaveGrantResult {
  grant_id: string;
  status: string;
  days_granted: string;
  days_recovered: string;
  recovery_strategy: string;
}

export async function grantAdvanceLeave(payload: AdvanceLeaveGrantPayload) {
  const response = await api.post("/leave/admin/advance-leave/grant/", payload);
  return extractData<AdvanceLeaveGrantResult>(response);
}

export interface MaternityLeaveGrantPayload {
  employee_id: string;
  policy_rule_id: string;
  effective_date?: string;
  reason?: string;
}

export interface MaternityLeaveGrantResult {
  ledger_id: string;
  days: string;
  balance_before: string;
  balance_after: string;
  reference_type: string;
}

export async function grantMaternityLeave(payload: MaternityLeaveGrantPayload) {
  const response = await api.post("/leave/admin/maternity-leave/grant/", payload);
  return extractData<MaternityLeaveGrantResult>(response);
}

export interface ApplyLeaveOnBehalfPayload {
  employee_id: string;
  leave_type_id: string;
  from_date: string;
  to_date: string;
  from_session: string;
  to_session: string;
  reason: string;
  on_behalf_reason?: string;
  contact_during_leave?: string;
}

export interface ApplyLeaveOnBehalfResult {
  application_id: string;
}

export async function applyLeaveOnBehalf(payload: ApplyLeaveOnBehalfPayload) {
  const response = await api.post("/leave/admin/applications/on-behalf/", payload);
  return extractData<ApplyLeaveOnBehalfResult>(response);
}

export type LeaveReportType =
  | "applications"
  | "balance"
  | "approval-history"
  | "accrual"
  | "comp-off"
  | "department-summary";

export type LeaveReportFormat = "csv" | "xlsx" | "pdf";

export interface DownloadLeaveReportParams {
  reportType: LeaveReportType;
  format: LeaveReportFormat;
  dateFrom?: string;
  dateTo?: string;
  department?: string;
  employee?: string;
  leaveType?: string;
  status?: string;
}

export async function downloadLeaveReport(params: DownloadLeaveReportParams) {
  const response = await api.get(`/leave/reports/leave/${params.reportType}/`, {
    params: {
      file_format: params.format,
      ...(params.dateFrom ? { date_from: params.dateFrom } : {}),
      ...(params.dateTo ? { date_to: params.dateTo } : {}),
      ...(params.department && params.department !== "all"
        ? { department: params.department }
        : {}),
      ...(params.employee && params.employee !== "all"
        ? { employee: params.employee }
        : {}),
      ...(params.leaveType && params.leaveType !== "all"
        ? { leave_type: params.leaveType }
        : {}),
      ...(params.status && params.status !== "all"
        ? { status: params.status.toLowerCase() }
        : {}),
    },
    responseType: "blob",
  });
  return response;
}