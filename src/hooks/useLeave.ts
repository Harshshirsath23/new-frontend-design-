import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import api from "@api/client";
import { ALLOW_DEMO_LEAVE_FALLBACK } from "../app/modules/leaves/storage";

/* ------------------------------------------------------------------ */
/*  Local Storage Keys                                                 */
/* ------------------------------------------------------------------ */

const LEAVE_APP_KEY = "hrms-demo-leave-applications";

/* ------------------------------------------------------------------ */
/*  Demo Data                                                          */
/* ------------------------------------------------------------------ */

const DEMO_LEAVE_TYPES: LeaveTypeRef[] = [
  {
    id: "lt-1",
    leave_type_id: "lt-1",
    name: "Privilege Leave",
    code: "PL",
    color_code: "#0EA5E9",
    is_paid: true,
    max_days: 12,
    carry_forward: true,
  },
  {
    id: "lt-2",
    leave_type_id: "lt-2",
    name: "Sick Leave",
    code: "SL",
    color_code: "#F59E0B",
    is_paid: true,
    max_days: 8,
    carry_forward: false,
  },
  {
    id: "lt-3",
    leave_type_id: "lt-3",
    name: "Casual Leave",
    code: "CL",
    color_code: "#10B981",
    is_paid: true,
    max_days: 6,
    carry_forward: false,
  },
  {
    id: "lt-4",
    leave_type_id: "lt-4",
    name: "Loss of Pay",
    code: "LOP",
    color_code: "#EF4444",
    is_paid: false,
    max_days: 0,
    carry_forward: false,
  },
];


export const DEMO_APPLICATIONS: LeaveApplicationAPI[] = [
  {
    id: "la-1",
    employee_code: "EMP-0001",
    employee_name: "Aditi Mehra",
    leave_type: "lt-1",
    leave_type_detail: DEMO_LEAVE_TYPES[0],
    from_date: "2026-05-06",
    to_date: "2026-05-08",
    from_half: "FULL",
    to_half: "FULL",
    total_days: 3,
    reason: "Family function",
    status: "SUBMITTED",
    applied_on: "2026-04-29",
    approved_at: null,
  },
];

/* ------------------------------------------------------------------ */
/*  Local Storage Helpers                                              */
/* ------------------------------------------------------------------ */

export function readStore<T>(key: string, seed: T[]): T[] {
  const raw = localStorage.getItem(key);

  if (raw) {
    try {
      return JSON.parse(raw) as T[];
    } catch {
      //
    }
  }

  localStorage.setItem(key, JSON.stringify(seed));
  return seed;
}

export function writeStore<T>(key: string, data: T[]) {
  localStorage.setItem(key, JSON.stringify(data));
}


/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */


export interface LeaveTypeRef {
  id: string;
  leave_type_id?: string;
  name: string;
  code: string;
  color_code?: string;
  is_paid?: boolean;
  max_days: number;
  carry_forward: boolean;
}


export interface LeaveBalanceAPI {
  leave_type_id: string;
  leave_type: string;
  opening: number | string;
  accrued: number | string;
  taken: number | string;
  balance: number | string;
  year: number;
  id?: string;
  employee_code?: string;
  employee_id?: string;
  leave_type_detail?: LeaveTypeRef;
  period_start?: string;
  period_end?: string;
  opening_balance?: number | string;
  allocated_days?: number | string;
  accrued_days?: number | string;
  carried_forward?: number | string;
  used_days?: number | string;
  pending_days?: number | string;
  encashed_days?: number | string;
  lapsed_days?: number | string;
  leave_year_start?: string;
  leave_year_end?: string;
  used?: number | string;
  pending_approval?: number | string;
  carry_forwarded?: number | string;
  encashed?: number | string;
  available?: number | string;
  total_allocated?: number | string;
}


export interface LeaveApplicationAPI {
  id: string;
  employee_code: string;
  employee_name: string;
  leave_type: string;
  leave_type_detail: LeaveTypeRef;
  from_date: string;
  to_date: string;
  from_half: string;
  to_half: string;
  total_days: number;
  reason: string;
  status:
    | "DRAFT"
    | "SUBMITTED"
    | "APPROVED"
    | "REJECTED"
    | "CANCELLED"
    | "REVOKED";
  applied_on: string;
  approved_at: string | null;
}


export interface HolidayAPI {
  id: string;
  name: string;
  date: string;
  holiday_type: string;
  is_optional: boolean;
}

export interface LeaveBalanceSummaryAPI {
  employee_id: string;
  total_allocated: number;
  total_accrued: number;
  total_available: number;
  total_used: number;
  total_pending: number;
  balances: any[];
}

export interface ApplyLeavePayload {
  leave_type_id: string;

  from_date: string;
  to_date: string;

  from_session:
    | "first_half"
    | "second_half";

  to_session:
    | "first_half"
    | "second_half";
  contact_during_leave: string;
  reason: string;

  attachment?: File | null;
}
export interface UpdateLeavePayload {
  leave_type_id?: string;
  from_date?: string;
  to_date?: string;
  is_half_day?: boolean;
  reason?: string;
}

export interface LeavePreviewDay {
  date: string;
  day_value: number;
  day_type?: "holiday" | "weekend" | "working";
  is_counted?: boolean;
  session?: "first_half" | "second_half" | null;
  remarks?: string;
}

export interface LeavePreviewResult {
  from_date: string;
  to_date: string;
  days: LeavePreviewDay[];
  total_days: number;
}

export interface LeavePreviewParams {
  leave_type_id: string;
  from_date: string;
  to_date: string;
  from_session?: "first_half" | "second_half";
  to_session?: "first_half" | "second_half";
}

export type ShortLeaveTimeSlot = "day_in" | "day_out" | "in_between";

export interface ShortLeaveInstanceAPI {
  id: string;
  leave_type?: string;
  leave_type_name?: string;
  leave_type_code?: string;
  code: string;
  name: string;
  attendance_behavior?: string;
  max_duration_minutes?: number;
  requires_return_time?: boolean;
  requires_security_approval?: boolean;
  default_time_slot?: ShortLeaveTimeSlot | null;
  is_active?: boolean;
}

export interface ShortLeaveSummaryAPI {
  month: string;
  cap: number;
  used: number;
  pending: number;
  remaining: number;
  short_leave_policy_id?: string;
  instances: ShortLeaveInstanceAPI[];
}

export interface ApplyShortLeavePayload {
  leave_type_id: string;
  instance_id: string;
  leave_date: string;
  start_time: string;
  end_time: string;
  time_slot?: ShortLeaveTimeSlot | null;
  reason?: string;
}

export interface OutDutySummaryAPI {
  month: string;
  cap?: number | null;
  approved: number;
  pending: number;
  remaining?: number | null;
  out_duty_policy_id?: string;
}

export interface ApplyOutDutyPayload {
  leave_type_id: string;
  from_date: string;
  to_date: string;
  reason: string;
  from_location?: string;
  to_location?: string;
}

export interface OutDutyPurposeAPI {
  id: string;
  code?: string;
  label: string;
}

/* ------------------------------------------------------------------ */
/*  API Calls                                                          */
/* ------------------------------------------------------------------ */

function rethrowLeaveFetchError(context: string, error: unknown): never {
  if (error instanceof Error) throw error;
  throw new Error(`Failed to load ${context}. Please try again.`);
}

function toNumber(value: unknown): number {
  const n = Number(value ?? 0);
  return Number.isFinite(n) ? n : 0;
}

function extractItems<T = unknown>(payload: any): T[] {
  const rows =
    payload?.items ??
    payload?.results ??
    payload?.data?.items ??
    payload?.data?.results ??
    (Array.isArray(payload?.data) ? payload.data : undefined) ??
    (Array.isArray(payload) ? payload : undefined) ??
    [];

  return Array.isArray(rows) ? rows : [];
}

function normaliseBalance(row: any): LeaveBalanceAPI {
  const opening = row.opening ?? row.opening_balance ?? row.allocated_days ?? 0;
  const accrued = row.accrued ?? row.accrued_days ?? 0;
  const taken = row.taken ?? row.used ?? row.used_days ?? 0;
  const balance = row.balance ?? row.available ?? 0;
  const leaveTypeName = row.leave_type_detail?.name ?? row.leave_type ?? "Leave";

  return {
    ...row,
    leave_type_id:
      row.leave_type_id ??
      row.leave_type_detail?.id ??
      row.leave_type_detail?.leave_type_id ??
      row.leave_type ??
      "",
    leave_type: leaveTypeName,
    opening,
    accrued,
    taken,
    balance,
    year: Number(row.year ?? new Date().getFullYear()),
    available: row.available ?? balance,
    used: row.used ?? taken,
    pending_approval: row.pending_approval ?? row.pending_days ?? 0,
    total_allocated: row.total_allocated ?? toNumber(opening) + toNumber(accrued),
  };
}

function normalizeLeaveApplication(row: any): LeaveApplicationAPI {
  const leaveTypeId = String(row.leave_type_id ?? row.leave_type_detail?.id ?? "");
  const leaveTypeName =
    row.leave_type_name ??
    (typeof row.leave_type === "string" ? row.leave_type : undefined) ??
    row.leave_type_detail?.name ??
    "Leave";

  const leaveTypeDetail = row.leave_type_detail ?? {
    id: leaveTypeId,
    leave_type_id: leaveTypeId,
    name: leaveTypeName,
    code: row.leave_type_code ?? row.leave_type_detail?.code ?? "LV",
    color_code: row.leave_type_detail?.color_code ?? "#0EA5E9",
    is_paid: row.leave_type_detail?.is_paid ?? true,
    max_days: row.leave_type_detail?.max_days ?? 0,
    carry_forward: row.leave_type_detail?.carry_forward ?? false,
  };

  const rawStatus = row.leave_status ?? row.status ?? "pending";

  return {
    id: String(row.id),
    employee_id: row.employee_id ? String(row.employee_id) : undefined,
    employee_code: row.employee_code ?? undefined,
    employee_name: row.employee_name ?? undefined,
    leave_type: leaveTypeId,
    leave_type_id: leaveTypeId,
    leave_type_name: leaveTypeName,
    leave_type_code: row.leave_type_code ?? leaveTypeDetail.code,
    leave_type_detail: leaveTypeDetail,
    from_date: row.from_date,
    to_date: row.to_date,
    from_session: row.from_session ?? row.from_half ?? "first_half",
    to_session: row.to_session ?? row.to_half ?? "second_half",
    from_half: row.from_half ?? row.from_session ?? "first_half",
    to_half: row.to_half ?? row.to_session ?? "second_half",
    total_days: typeof row.total_days === "number" ? row.total_days : Number(row.total_days ?? 0),
    reason: row.reason ?? "",
    status: rawStatus.toString().toUpperCase() as LeaveApplicationAPI["status"],
    leave_status: rawStatus,
    withdrawal_status: row.withdrawal_status,
    applied_on: row.applied_at ?? row.applied_on ?? new Date().toISOString().slice(0, 10),
    applied_at: row.applied_at ?? row.applied_on,
    approved_at: row.approved_at ?? null,
    documents: row.documents,
    request_type:
      row.request_type === "short_leave"
        ? "short_leave"
        : row.request_type === "out_duty"
          ? "out_duty"
          : "leave",
    instance_code: row.instance_code ?? null,
    instance_name: row.instance_name ?? null,
    start_time: row.start_time ?? null,
    end_time: row.end_time ?? null,
    duration_minutes: row.duration_minutes ?? null,
    duration_hours: row.duration_hours ?? null,
    purpose_type_name: row.purpose_type_name ?? null,
    from_location: row.from_location ?? null,
    to_location: row.to_location ?? null,
  } as LeaveApplicationAPI;
}

async function fetchLeaveBalanceSummary(): Promise<LeaveBalanceSummaryAPI> {
  const balances = await fetchMyBalances();
  const sum = balances.reduce(
    (acc, b) => ({
      total_allocated: acc.total_allocated + toNumber(b.total_allocated),
      total_accrued: acc.total_accrued + toNumber(b.accrued),
      total_available: acc.total_available + toNumber(b.balance),
      total_used: acc.total_used + toNumber(b.taken),
      total_pending: acc.total_pending + toNumber(b.pending_approval),
    }),
    {
      total_allocated: 0,
      total_accrued: 0,
      total_available: 0,
      total_used: 0,
      total_pending: 0,
    }
  );

  return {
    employee_id: "",
    ...sum,
    balances,
  };
}

async function fetchMyBalances(): Promise<LeaveBalanceAPI[]> {
  const res = await api.get("/leave/ess/balance");
  const rows = extractItems(res.data);

  if (!Array.isArray(rows)) {
    throw new Error("Invalid leave balance response from the API.");
  }

  return rows.map(normaliseBalance);
}


async function fetchMyApplications(): Promise<LeaveApplicationAPI[]> {
  try {
    const res = await api.get("/leave/ess/applications");

    const rows =
      res.data?.items ??
      res.data?.results ??
      res.data?.data?.items ??
      res.data?.data?.results ??
      res.data?.data ??
      [];

    if (!Array.isArray(rows)) {
      throw new Error("Invalid leave applications response from the API.");
    }

    const normalized = rows.map(normalizeLeaveApplication);
    if (ALLOW_DEMO_LEAVE_FALLBACK) {
      writeStore(LEAVE_APP_KEY, normalized);
    }
    return normalized;
  } catch (error) {
    console.error("Applications Error:", error);
    if (ALLOW_DEMO_LEAVE_FALLBACK) {
      return readStore(LEAVE_APP_KEY, DEMO_APPLICATIONS);
    }
    rethrowLeaveFetchError("leave applications", error);
  }
}

async function fetchLeaveApplication(id: string): Promise<LeaveApplicationAPI> {
  const res = await api.get(`/leave/ess/applications/${id}`);

  console.log("Application detail:", res.data);

  const record =
    res.data?.data ??
    res.data?.results?.[0] ??
    res.data ??
    null;

  if (!record) {
    throw new Error("No leave application detail returned from the API.");
  }

  return {
    ...record,
    ...normalizeLeaveApplication(record),
  } as LeaveApplicationAPI;
}

async function fetchManagerLeaveApplicationDetail(id: string): Promise<LeaveApplicationAPI> {
  const res = await api.get(`/leave/manager/applications/${id}`);

  const record =
    res.data?.data ??
    res.data?.results?.[0] ??
    res.data ??
    null;

  if (!record) {
    throw new Error("No leave application detail returned from the API.");
  }

  return {
    ...record,
    ...normalizeLeaveApplication(record),
  } as LeaveApplicationAPI;
}

async function fetchUpcomingHolidays(year?: number): Promise<HolidayAPI[]> {
  try {
    const res = await api.get("/leave/ess/holidays", {
      params: year ? { year } : undefined,
    });
    const rows =
      res.data?.results ??
      res.data?.data?.results ??
      (Array.isArray(res.data?.data) ? res.data.data : null) ??
      (Array.isArray(res.data) ? res.data : []);

    if (!Array.isArray(rows)) {
      throw new Error("Invalid holidays response from the API.");
    }

    const today = new Date().toISOString().slice(0, 10);
    return rows
      .map((row: Record<string, unknown>) => ({
        id: String(row.id ?? ""),
        name: String(row.name ?? ""),
        date: String(row.date ?? row.holiday_date ?? ""),
        holiday_type: String(row.holiday_type ?? row.type ?? ""),
        is_optional: Boolean(row.is_optional ?? row.holiday_type === "OPTIONAL"),
      }))
      .filter((h) => h.date >= today)
      .sort((a, b) => a.date.localeCompare(b.date));
  } catch (error) {
    console.error("Holiday Error:", error);
    if (ALLOW_DEMO_LEAVE_FALLBACK) {
      return [];
    }
    rethrowLeaveFetchError("holidays", error);
  }
}

async function fetchManagerTeamApplications(
  scope: "inbox" | "all" = "inbox",
  managerAction?: "approved" | "rejected",
): Promise<LeaveApplicationAPI[]> {
  const params: Record<string, string> = {};
  if (scope === "all") params.scope = "all";
  if (managerAction) params.manager_action = managerAction;

  const res = await api.get("/leave/manager/team-applications", {
    params: Object.keys(params).length ? params : undefined,
  });
  const rows = extractItems(res.data);

  if (!Array.isArray(rows)) {
    throw new Error("Invalid manager team applications response from the API.");
  }

  return rows.map(normalizeLeaveApplication);
}

async function fetchManagerTeamBalances(): Promise<LeaveBalanceAPI[]> {
  const res = await api.get("/leave/manager/team-balances");
  const rows = extractItems(res.data);

  if (!Array.isArray(rows)) {
    throw new Error("Invalid manager team balances response from the API.");
  }

  return rows.map(normaliseBalance);
}

async function approveManagerTeamLeaveApplication(id: string) {
  const res = await api.post(`/leave/manager/applications/${id}/approve`, {});
  return res.data?.data ?? res.data;
}

async function rejectManagerTeamLeaveApplication(id: string, remarks?: string) {
  const res = await api.post(`/leave/manager/applications/${id}/reject`, {
    remarks,
  });
  return res.data?.data ?? res.data;
}

async function approveManagerShortLeave(id: string) {
  const res = await api.post(`/leave/manager/short-leave/${id}/approve/`, {});
  return res.data?.data ?? res.data;
}

async function rejectManagerShortLeave(id: string, reason: string) {
  const res = await api.post(`/leave/manager/short-leave/${id}/reject/`, { reason });
  return res.data?.data ?? res.data;
}

async function approveManagerOutDuty(id: string) {
  const res = await api.post(`/leave/manager/out-duty/${id}/approve/`, {});
  return res.data?.data ?? res.data;
}

async function rejectManagerOutDuty(id: string, remarks?: string) {
  const res = await api.post(`/leave/manager/out-duty/${id}/reject/`, {
    remarks: remarks?.trim() || undefined,
  });
  return res.data?.data ?? res.data;
}

async function withdrawLeave(id: string, reason: string) {
  const res = await api.post(`/leave/ess/applications/${id}/withdraw`, { reason });
  return res.data?.data ?? res.data;
}

async function fetchManagerWithdrawalRequests(status?: string) {
  const res = await api.get("/leave/manager/withdrawal-requests", {
    params: status ? { status } : undefined,
  });
  const rows = extractItems(res.data);
  if (!Array.isArray(rows)) {
    throw new Error("Invalid manager withdrawal requests response from the API.");
  }
  return rows;
}

async function approveManagerWithdrawalRequest(id: string, remarks?: string) {
  const res = await api.post(`/leave/manager/withdrawal-requests/${id}/approve`, {
    remarks,
  });
  return res.data?.data ?? res.data;
}

async function rejectManagerWithdrawalRequest(id: string, remarks?: string) {
  const res = await api.post(`/leave/manager/withdrawal-requests/${id}/reject`, {
    remarks,
  });
  return res.data?.data ?? res.data;
}


async function fetchLeaveTypes(): Promise<LeaveTypeRef[]> {
  try {
    const res = await api.get("/leave/ess/leave-types");

    const rows =
      res.data?.results ??
      res.data?.data?.results ??
      res.data?.data ??
      res.data ??
      [];

    if (!Array.isArray(rows)) {
      throw new Error("Invalid leave types response from the API.");
    }

    return rows;
  } catch (error) {
    console.error("Leave Types Error:", error);
    if (ALLOW_DEMO_LEAVE_FALLBACK) {
      return DEMO_LEAVE_TYPES;
    }
    rethrowLeaveFetchError("leave types", error);
  }
}

async function fetchLeavePreview(params: LeavePreviewParams): Promise<LeavePreviewResult> {
  const res = await api.get("/leave/ess/preview/", {
    params: {
      leave_type_id: params.leave_type_id,
      from_date: params.from_date,
      to_date: params.to_date,
      from_session: params.from_session ?? "first_half",
      to_session: params.to_session ?? "second_half",
    },
  });

  const data = res.data?.data ?? res.data;
  if (!data || data.total_days === undefined || data.total_days === null) {
    throw new Error("Invalid leave preview response from the API.");
  }

  return {
    from_date: String(data.from_date),
    to_date: String(data.to_date),
    days: Array.isArray(data.days) ? data.days : [],
    total_days: Number(data.total_days),
  };
}

async function fetchShortLeaveInstances(
  leaveTypeId: string,
): Promise<ShortLeaveInstanceAPI[]> {
  const res = await api.get("/leave/ess/short-leave/instances/", {
    params: { leave_type_id: leaveTypeId },
  });
  const rows = extractItems<ShortLeaveInstanceAPI>(res.data);
  if (!Array.isArray(rows)) {
    throw new Error("Invalid short leave instances response from the API.");
  }
  return rows;
}

async function fetchShortLeaveSummary(
  leaveTypeId: string,
  month?: string,
): Promise<ShortLeaveSummaryAPI> {
  const res = await api.get("/leave/ess/short-leave/summary/", {
    params: {
      leave_type_id: leaveTypeId,
      ...(month ? { month } : {}),
    },
  });
  const data = res.data?.data ?? res.data;
  if (!data || data.cap === undefined || data.remaining === undefined) {
    throw new Error("Invalid short leave summary response from the API.");
  }
  return {
    month: String(data.month ?? ""),
    cap: toNumber(data.cap),
    used: toNumber(data.used),
    pending: toNumber(data.pending),
    remaining: toNumber(data.remaining),
    short_leave_policy_id: data.short_leave_policy_id
      ? String(data.short_leave_policy_id)
      : undefined,
    instances: Array.isArray(data.instances) ? data.instances : [],
  };
}

async function applyShortLeave(payload: ApplyShortLeavePayload) {
  const res = await api.post("/leave/ess/short-leave/apply/", {
    leave_type_id: payload.leave_type_id,
    instance_id: payload.instance_id,
    leave_date: payload.leave_date,
    start_time: payload.start_time,
    end_time: payload.end_time,
    ...(payload.time_slot ? { time_slot: payload.time_slot } : {}),
    ...(payload.reason != null ? { reason: payload.reason } : {}),
  });
  return res.data?.data ?? res.data;
}

async function fetchOutDutySummary(
  leaveTypeId: string,
  month?: string,
): Promise<OutDutySummaryAPI> {
  const res = await api.get("/leave/ess/out-duty/summary/", {
    params: {
      leave_type_id: leaveTypeId,
      ...(month ? { month } : {}),
    },
  });
  const data = res.data?.data ?? res.data;
  if (!data || data.approved === undefined || data.pending === undefined) {
    throw new Error("Invalid out duty summary response from the API.");
  }
  return {
    month: String(data.month ?? ""),
    cap: data.cap == null ? null : toNumber(data.cap),
    approved: toNumber(data.approved),
    pending: toNumber(data.pending),
    remaining: data.remaining == null ? null : toNumber(data.remaining),
    out_duty_policy_id: data.out_duty_policy_id
      ? String(data.out_duty_policy_id)
      : undefined,
  };
}

async function fetchOutDutyPurposes(): Promise<OutDutyPurposeAPI[]> {
  const res = await api.get("/leave/ess/applications/reasons/", {
    params: { category: "out_duty" },
  });
  const rows = extractItems<OutDutyPurposeAPI>(res.data);
  const list = Array.isArray(rows) ? rows : Array.isArray(res.data) ? res.data : [];
  return list.map((row: any) => ({
    id: String(row.id),
    code: row.code ? String(row.code) : undefined,
    label: String(row.label ?? row.name ?? "Purpose"),
  }));
}

async function applyOutDuty(payload: ApplyOutDutyPayload) {
  const res = await api.post("/leave/ess/out-duty/apply/", {
    leave_type_id: payload.leave_type_id,
    from_date: payload.from_date,
    to_date: payload.to_date,
    reason: payload.reason,
    ...(payload.from_location ? { from_location: payload.from_location } : {}),
    ...(payload.to_location ? { to_location: payload.to_location } : {}),
  });
  return res.data?.data ?? res.data;
}

async function applyLeave(payload: ApplyLeavePayload) {
  const formData = new FormData();

  formData.append(
    "leave_type_id",
    payload.leave_type_id
  );

  formData.append(
    "from_date",
    payload.from_date
  );

  formData.append(
    "to_date",
    payload.to_date
  );

  formData.append(
    "from_session",
    payload.from_session
  );

  formData.append(
    "to_session",
    payload.to_session
  );
formData.append(
    "contact_during_leave",
    payload.contact_during_leave
  );
  formData.append(
    "reason",
    payload.reason
  );

  if (payload.attachment) {
    formData.append(
      "attachment",
      payload.attachment
    );
  }
  console.log(formData instanceof FormData);
  const res = await api.post(
    "/leave/ess/apply",
    formData
  );

  return res.data?.data ?? res.data;
}

async function cancelLeave(id: string) {
  const res = await api.patch(
    `/leave/ess/applications/${id}/cancel`,
    { reason: "Cancelled by employee" }
  );

  return res.data?.data ?? res.data;
}

async function updateLeave(id: string, payload: UpdateLeavePayload | FormData) {
  const res = await api.patch(
    `/leave/ess/applications/${id}/update/`,
    payload
  );

  return res.data?.data ?? res.data;
}

async function resubmitLeave(id: string) {
  const res = await api.post(
    `/leave/ess/applications/${id}/resubmit/`
  );

  return res.data?.data ?? res.data;
}

async function addLeaveComment(
  id: string,
  comment: string
) {
  const res = await api.post(
    `/leave/ess/applications/${id}/comments/`,
    {
      comment,
    }
  );

  return res.data?.data ?? res.data;
}

/* ------------------------------------------------------------------ */
/*  Hooks                                                              */
/* ------------------------------------------------------------------ */

export function useLeaveBalanceSummary() {
  return useQuery({
    queryKey: ["leave-balance-summary"],
    queryFn: fetchLeaveBalanceSummary,
    staleTime: 0,
    refetchOnMount: true,
    refetchOnWindowFocus: false,
  });
}

export function useMyLeaveBalances() {
  return useQuery({
    queryKey: ["leave-balances-my"],
    queryFn: fetchMyBalances,
    staleTime: 0,
    refetchOnMount: true,
    refetchOnWindowFocus: false,
  });
}

export function useMyLeaveApplications() {
  return useQuery({
    queryKey: ["leave-applications-my"],
    queryFn: fetchMyApplications,
    staleTime: 2 * 60_000,
  });
}

export function useLeaveApplicationDetail(id: string | null) {
  return useQuery({
    queryKey: ["leave-application-detail", id],
    queryFn: () => fetchLeaveApplication(id as string),
    enabled: Boolean(id),
    staleTime: 2 * 60_000,
  });
}

export function useManagerLeaveApplicationDetail(id: string | null) {
  return useQuery({
    queryKey: ["leave-manager-application-detail", id],
    queryFn: () => fetchManagerLeaveApplicationDetail(id as string),
    enabled: Boolean(id),
    staleTime: 2 * 60_000,
  });
}

export function useUpcomingHolidays(year?: number) {
  return useQuery({
    queryKey: ["holidays-upcoming", year ?? "current"],
    queryFn: () => fetchUpcomingHolidays(year),
    staleTime: 10 * 60_000,
  });
}

export function useManagerTeamLeaveApplications(
  scope: "inbox" | "all" = "inbox",
  options?: { enabled?: boolean; managerAction?: "approved" | "rejected" },
) {
  return useQuery({
    queryKey: ["leave-manager-team-applications", scope, options?.managerAction ?? null],
    queryFn: () => fetchManagerTeamApplications(scope, options?.managerAction),
    staleTime: 2 * 60_000,
    enabled: options?.enabled ?? true,
  });
}

export function useManagerTeamLeaveBalances() {
  return useQuery({
    queryKey: ["leave-manager-team-balances"],
    queryFn: fetchManagerTeamBalances,
    staleTime: 2 * 60_000,
  });
}

export function useLeaveTypes() {
  return useQuery({
    queryKey: ["leave-types"],
    queryFn: fetchLeaveTypes,
    staleTime: 10 * 60_000,
  });
}

export function useLeavePreview(
  params: LeavePreviewParams | null,
  options?: { enabled?: boolean },
) {
  const enabled =
    (options?.enabled ?? true) &&
    Boolean(params?.leave_type_id && params?.from_date && params?.to_date);

  return useQuery({
    queryKey: [
      "leave-preview",
      params?.leave_type_id,
      params?.from_date,
      params?.to_date,
      params?.from_session,
      params?.to_session,
    ],
    queryFn: () => fetchLeavePreview(params as LeavePreviewParams),
    enabled,
    staleTime: 30_000,
    placeholderData: (previous) => previous,
  });
}

export function useApplyLeave() {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: applyLeave,

    onSuccess: () => {
      qc.invalidateQueries({
        queryKey: ["leave-applications-my"],
      });

      qc.invalidateQueries({
        queryKey: ["leave-balances-my"],
      });

      qc.invalidateQueries({
        queryKey: ["leave-balance-summary"],
      });
    },
  });
}

export function useShortLeaveInstances(
  leaveTypeId: string | null | undefined,
  options?: { enabled?: boolean },
) {
  const enabled =
    (options?.enabled ?? true) && Boolean(leaveTypeId);

  return useQuery({
    queryKey: ["short-leave-instances", leaveTypeId],
    queryFn: () => fetchShortLeaveInstances(leaveTypeId as string),
    enabled,
    staleTime: 2 * 60_000,
  });
}

export function useShortLeaveSummary(
  leaveTypeId: string | null | undefined,
  options?: { enabled?: boolean; month?: string },
) {
  const enabled =
    (options?.enabled ?? true) && Boolean(leaveTypeId);

  return useQuery({
    queryKey: ["short-leave-summary", leaveTypeId, options?.month ?? "current"],
    queryFn: () =>
      fetchShortLeaveSummary(leaveTypeId as string, options?.month),
    enabled,
    staleTime: 30_000,
    retry: false,
  });
}

export function useApplyShortLeave() {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: applyShortLeave,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["short-leave-summary"] });
      qc.invalidateQueries({ queryKey: ["short-leave-instances"] });
      qc.invalidateQueries({ queryKey: ["leave-applications-my"] });
    },
  });
}

export function useOutDutySummary(
  leaveTypeId: string | null | undefined,
  options?: { enabled?: boolean; month?: string },
) {
  const enabled =
    (options?.enabled ?? true) && Boolean(leaveTypeId);

  return useQuery({
    queryKey: ["out-duty-summary", leaveTypeId, options?.month ?? "current"],
    queryFn: () => fetchOutDutySummary(leaveTypeId as string, options?.month),
    enabled,
    staleTime: 30_000,
    retry: false,
  });
}

export function useOutDutyPurposes(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: ["out-duty-purposes"],
    queryFn: fetchOutDutyPurposes,
    enabled: options?.enabled ?? true,
    staleTime: 5 * 60_000,
  });
}

export function useApplyOutDuty() {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: applyOutDuty,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["out-duty-summary"] });
      qc.invalidateQueries({ queryKey: ["leave-applications-my"] });
    },
  });
}

export function useCancelLeave() {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: cancelLeave,

    onSuccess: () => {
      qc.invalidateQueries({
        queryKey: ["leave-applications-my"],
      });

      qc.invalidateQueries({
        queryKey: ["leave-balances-my"],
      });
    },
  });
}

export function useUpdateLeave() {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: Partial<ApplyLeavePayload>;
    }) => updateLeave(id, payload),

    onSuccess: () => {
      qc.invalidateQueries({
        queryKey: ["leave-applications-my"],
      });
    },
  });
}

export function useResubmitLeave() {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: resubmitLeave,

    onSuccess: () => {
      qc.invalidateQueries({
        queryKey: ["leave-applications-my"],
      });
    },
  });
}

export function useManagerLeaveApplicationApprove() {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: approveManagerTeamLeaveApplication,
    onSuccess: () => {
      qc.invalidateQueries({
        queryKey: ["leave-manager-team-applications"],
      });
      qc.invalidateQueries({
        queryKey: ["admin-leave-applications"],
      });
    },
  });
}

export function useManagerLeaveApplicationReject() {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: ({
      id,
      remarks,
      request_type,
    }: {
      id: string;
      remarks?: string;
      request_type?: string;
    }) =>
      request_type === "short_leave"
        ? rejectManagerShortLeave(id, remarks?.trim() || "Rejected by manager")
        : request_type === "out_duty"
          ? rejectManagerOutDuty(id, remarks)
          : rejectManagerTeamLeaveApplication(id, remarks),
    onSuccess: () => {
      qc.invalidateQueries({
        queryKey: ["leave-manager-team-applications"],
      });
      qc.invalidateQueries({
        queryKey: ["admin-leave-applications"],
      });
    },
  });
}

export function useManagerShortLeaveApprove() {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: approveManagerShortLeave,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["leave-manager-team-applications"] });
      qc.invalidateQueries({ queryKey: ["leave-applications-my"] });
    },
  });
}

export function useManagerOutDutyApprove() {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: approveManagerOutDuty,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["leave-manager-team-applications"] });
      qc.invalidateQueries({ queryKey: ["leave-applications-my"] });
    },
  });
}

export function useWithdrawLeave() {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) => withdrawLeave(id, reason),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["leave-applications-my"] });
      qc.invalidateQueries({ queryKey: ["leave-balances-my"] });
    },
  });
}

export function useManagerWithdrawalRequests(options?: {
  enabled?: boolean;
  status?: "pending" | "approved" | "rejected";
}) {
  const status = options?.status ?? "pending";
  return useQuery({
    queryKey: ["leave-manager-withdrawal-requests", status],
    queryFn: () => fetchManagerWithdrawalRequests(status),
    staleTime: 2 * 60_000,
    enabled: options?.enabled ?? true,
  });
}

export function useManagerWithdrawalApprove() {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: ({ id, remarks }: { id: string; remarks?: string }) =>
      approveManagerWithdrawalRequest(id, remarks),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["leave-manager-withdrawal-requests"] });
      qc.invalidateQueries({ queryKey: ["leave-manager-team-applications"] });
      qc.invalidateQueries({ queryKey: ["leave-applications-my"] });
      qc.invalidateQueries({ queryKey: ["leave-balances-my"] });
    },
  });
}

export function useManagerWithdrawalReject() {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: ({ id, remarks }: { id: string; remarks?: string }) =>
      rejectManagerWithdrawalRequest(id, remarks),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["leave-manager-withdrawal-requests"] });
      qc.invalidateQueries({ queryKey: ["leave-manager-team-applications"] });
    },
  });
}

export function useAddLeaveComment() {
  return useMutation({
    mutationFn: ({
      id,
      comment,
    }: {
      id: string;
      comment: string;
    }) => addLeaveComment(id, comment),
  });
}
 