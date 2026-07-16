/**
 * HTTP client for /api/employee/attendance/* endpoints (employee self-service).
 */

import {
  clearAuthStorage,
  getAccessToken,
  getTenantSchema,
  refreshAccessToken,
  setAccessToken,
} from './authClient';
import type {
  ApiEnvelope,
  ManagerAttendanceListResponse,
  ManagerAttendanceSummaryResponse,
} from './managerAttendanceTypes';

import { resolveApiBase, tenantDomainHeaders } from './apiBase';

function employeeAttendanceBase(): string {
  return `${resolveApiBase()}/api/employee/attendance`;
}

function buildQuery(params: Record<string, string | number | boolean | undefined | null>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') {
      search.set(key, String(value));
    }
  }
  const qs = search.toString();
  return qs ? `?${qs}` : '';
}

function unwrapEnvelope<T>(payload: ApiEnvelope<T>): T {
  if (payload.success === false) {
    throw new EmployeeAttendanceApiError(payload.message || 'Request failed', 400, payload);
  }
  return payload.data;
}

async function tryRefreshAccessToken(): Promise<string | null> {
  const refresh = localStorage.getItem('hrms_refresh_token');
  if (!refresh) return null;
  const access = await refreshAccessToken(refresh);
  if (!access) return null;
  setAccessToken(access);
  return access;
}

export class EmployeeAttendanceApiError extends Error {
  status: number;
  body: unknown;

  constructor(message: string, status: number, body?: unknown) {
    super(message);
    this.name = 'EmployeeAttendanceApiError';
    this.status = status;
    this.body = body;
  }
}

async function employeeAttendanceRequest<T>(
  path: string,
  init?: RequestInit & { query?: Record<string, string | number | boolean | undefined | null> },
): Promise<T> {
  const { query, ...rest } = init ?? {};
  const url = `${employeeAttendanceBase()}${path}${query ? buildQuery(query) : ''}`;

  const buildHeaders = (token: string | null): Record<string, string> => {
    const headers: Record<string, string> = {
      ...tenantDomainHeaders(),
      ...(rest.headers as Record<string, string> | undefined),
    };
    if (token) headers.Authorization = `Bearer ${token}`;
    headers['X-Tenant-Schema'] = getTenantSchema();
    const hasJsonBody =
      rest.body !== undefined && !(rest.body instanceof FormData) && !headers['Content-Type'];
    if (hasJsonBody) headers['Content-Type'] = 'application/json';
    return headers;
  };

  let token = getAccessToken();
  let res = await fetch(url, { credentials: 'include', ...rest, headers: buildHeaders(token) });

  if (res.status === 401) {
    const refreshed = await tryRefreshAccessToken();
    if (refreshed) {
      token = refreshed;
      res = await fetch(url, { credentials: 'include', ...rest, headers: buildHeaders(token) });
    }
  }

  if (!res.ok) {
    if (res.status === 401) clearAuthStorage();
    let msg = `Request failed (${res.status})`;
    let body: unknown;
    try {
      body = await res.json();
      const b = body as {
        detail?: string | Record<string, unknown>;
        message?: string;
        error?: string;
        errors?: Record<string, unknown>;
      };
      if (typeof b.error === 'string') msg = b.error;
      else if (typeof b.message === 'string') msg = b.message;
      else if (typeof b.detail === 'string') msg = b.detail;
      else if (b.detail && typeof b.detail === 'object') {
        msg = Object.entries(b.detail as Record<string, unknown>)
          .map(([key, value]) => `${key}: ${Array.isArray(value) ? value.join(', ') : String(value)}`)
          .join('; ');
      }
      if (res.status === 401) msg = 'Session expired. Please sign in again.';
    } catch {
      if (res.status === 401) msg = 'Session expired. Please sign in again.';
    }
    throw new EmployeeAttendanceApiError(msg, res.status, body);
  }

  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

export interface PunchDetailsResponse {
  date: string;
  status?: string;
  punch_in: { time: string | null; location: string | null; status: string };
  punch_out: { time: string | null; location: string | null; status: string };
  shift: string | null;
  shift_start?: string | null;
  shift_end?: string | null;
  work_hours: number;
}

export interface RegularizationOptionsResponse {
  request_types: string[];
  requested_statuses: string[];
}

export interface RegularizationBulkPayload {
  dates: Array<{ date: string; reason: string }>;
  request_type: string;
  requested_status: string;
  corrected_in_time?: string | null;
  corrected_out_time?: string | null;
}

export interface RegularizationHistoryRecord {
  regularization_id: string;
  date: string;
  request_type: string;
  requested_status: string;
  corrected_in_time: string | null;
  corrected_out_time: string | null;
  reason: string | null;
  status: string;
  submitted_at: string | null;
  reviewed_at: string | null;
  reviewer_comment: string | null;
}

export interface ApprovalStage {
  status: string;
  approved_by: string | null;
  approved_at: string | null;
  comments: string | null;
}

export interface ApprovalWorkflow {
  manager_approval: ApprovalStage;
  admin_approval: ApprovalStage;
  final_status: string;
}

export interface RegularizationDetailRecord {
  regularization_id: string;
  employee_id: string;
  employee_name: string;
  date: string;
  request_type: string;
  requested_status: string;
  corrected_in_time: string | null;
  corrected_out_time: string | null;
  reason: string | null;
  status: string;
  submitted_at: string;
  approval_workflow: ApprovalWorkflow;
}

export interface RegularizationHistoryResponse {
  records: RegularizationHistoryRecord[];
  total: number;
}

export interface ClockStatusResponse {
  id?: string | null;
  employee_id?: string;
  employee_code?: string;
  employee_name?: string;
  date?: string;
  status: string;
  first_in: string | null;
  last_out: string | null;
  is_currently_in: boolean;
  work_hours: number;
  work_minutes?: number;
  late_mins?: number;
  early_exit_mins?: number;
  shift_name?: string | null;
  shift_start?: string | null;
  shift_end?: string | null;
}

export interface AttendanceAnalyticsStatusMix {
  total_working_days: number;
  present: number;
  absent: number;
  work_off: number;
  half_day: number;
  leave: number;
  holiday: number;
  work_from_home: number;
  late_in: number;
  early_out: number;
}

export interface AttendanceAnalyticsResponse {
  work_hours_trend: Array<{ date: string; hours: number }>;
  status_mix: AttendanceAnalyticsStatusMix;
}

export interface EmployeeDashboardApiResponse {
  attendance_summary: {
    punch_in: boolean;
    punch_in_time: string | null;
    working_hours: number;
  };
  team_overview: {
    team_size: number;
    present_today: number;
    pending_approvals: number;
  };
  weekly_hours: Array<{ day: string; hours: number }>;
  upcoming_events: Array<Record<string, unknown>>;
  recent_attendance: Array<{
    date: string;
    status: string;
    punch_in: string | null;
    punch_out: string | null;
    hours: number;
  }>;
}

export async function fetchEmployeeAttendanceList(params: {
  month: string;
  page?: number;
  per_page?: number;
  status?: string;
  employee_id?: string;
  search_date?: string;
  from_date?: string;
  to_date?: string;
  sort?: string;
}): Promise<ManagerAttendanceListResponse> {
  const raw = await employeeAttendanceRequest<ApiEnvelope<ManagerAttendanceListResponse>>('/list/', {
    query: params,
  });
  return unwrapEnvelope(raw);
}

export async function fetchEmployeeAttendanceCalendar(
  month: string,
  employeeId?: string,
): Promise<import('./managerAttendanceTypes').AttendanceCalendarResponse> {
  const raw = await employeeAttendanceRequest<
    ApiEnvelope<import('./managerAttendanceTypes').AttendanceCalendarResponse>
  >('/calendar/', {
    query: { month, employee_id: employeeId },
  });
  return unwrapEnvelope(raw);
}

export async function fetchEmployeeAttendanceSummary(
  month: string,
  employeeId?: string,
): Promise<ManagerAttendanceSummaryResponse> {
  const raw = await employeeAttendanceRequest<ApiEnvelope<ManagerAttendanceSummaryResponse>>(
    '/summary/',
    { query: { month, employee_id: employeeId } },
  );
  return unwrapEnvelope(raw);
}

export async function fetchEmployeePunchDetails(date: string, employeeId?: string): Promise<PunchDetailsResponse> {
  const raw = await employeeAttendanceRequest<ApiEnvelope<PunchDetailsResponse>>('/punch-details/', {
    query: { date, employee_id: employeeId },
  });
  return unwrapEnvelope(raw);
}

export async function fetchRegularizationOptions(): Promise<RegularizationOptionsResponse> {
  const raw = await employeeAttendanceRequest<ApiEnvelope<RegularizationOptionsResponse>>(
    '/regularization/options/',
  );
  return unwrapEnvelope(raw);
}

export async function submitEmployeeRegularization(
  payload: RegularizationBulkPayload,
): Promise<unknown> {
  const raw = await employeeAttendanceRequest<ApiEnvelope<unknown>>('/regularization/', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return unwrapEnvelope(raw);
}

export async function fetchEmployeeRegularizationHistory(params: {
  month?: string;
  status?: string;
  employee_id?: string;
} = {}): Promise<RegularizationHistoryResponse> {
  const raw = await employeeAttendanceRequest<ApiEnvelope<RegularizationHistoryResponse>>(
    '/regularization/',
    { query: params },
  );
  return unwrapEnvelope(raw);
}

export async function deleteEmployeeRegularization(regularizationId: string): Promise<unknown> {
  const raw = await employeeAttendanceRequest<ApiEnvelope<unknown>>(`/regularization/${regularizationId}/`, {
    method: 'DELETE',
  });
  return unwrapEnvelope(raw);
}

export async function fetchRegularizationDetail(
  regularizationId: string,
): Promise<RegularizationDetailRecord> {
  const raw = await employeeAttendanceRequest<ApiEnvelope<RegularizationDetailRecord>>(
    `/regularization/${regularizationId}/details/`,
  );
  return unwrapEnvelope(raw);
}

export async function approveRegularizationAsManager(
  regularizationId: string,
  comments?: string,
): Promise<unknown> {
  const raw = await employeeAttendanceRequest<ApiEnvelope<unknown>>(
    `/regularization/${regularizationId}/manager-approve/`,
    {
      method: 'POST',
      body: JSON.stringify({ comments }),
    },
  );
  return unwrapEnvelope(raw);
}

export async function rejectRegularizationAsManager(
  regularizationId: string,
  comments?: string,
): Promise<unknown> {
  const raw = await employeeAttendanceRequest<ApiEnvelope<unknown>>(
    `/regularization/${regularizationId}/manager-reject/`,
    {
      method: 'POST',
      body: JSON.stringify({ comments }),
    },
  );
  return unwrapEnvelope(raw);
}

export async function approveRegularizationAsAdmin(
  regularizationId: string,
  comments?: string,
): Promise<unknown> {
  const raw = await employeeAttendanceRequest<ApiEnvelope<unknown>>(
    `/regularization/${regularizationId}/admin-approve/`,
    {
      method: 'POST',
      body: JSON.stringify({ comments }),
    },
  );
  return unwrapEnvelope(raw);
}

export async function rejectRegularizationAsAdmin(
  regularizationId: string,
  comments?: string,
): Promise<unknown> {
  const raw = await employeeAttendanceRequest<ApiEnvelope<unknown>>(
    `/regularization/${regularizationId}/admin-reject/`,
    {
      method: 'POST',
      body: JSON.stringify({ comments }),
    },
  );
  return unwrapEnvelope(raw);
}


export async function clockInEmployee(): Promise<ClockStatusResponse> {
  const raw = await employeeAttendanceRequest<ApiEnvelope<ClockStatusResponse>>('/clock-in/', {
    method: 'POST',
    body: JSON.stringify({}),
  });
  return unwrapEnvelope(raw);
}

export async function clockOutEmployee(): Promise<ClockStatusResponse> {
  const raw = await employeeAttendanceRequest<ApiEnvelope<ClockStatusResponse>>('/clock-out/', {
    method: 'POST',
    body: JSON.stringify({}),
  });
  return unwrapEnvelope(raw);
}

export async function fetchEmployeeDashboard(): Promise<EmployeeDashboardApiResponse> {
  return employeeAttendanceRequest<EmployeeDashboardApiResponse>('/');
}

export async function fetchEmployeeTodayStatus(): Promise<ClockStatusResponse> {
  const raw = await employeeAttendanceRequest<ApiEnvelope<ClockStatusResponse>>('/today/');
  return unwrapEnvelope(raw);
}

export async function fetchEmployeeAttendanceAnalytics(
  month: string,
  employeeId?: string,
): Promise<AttendanceAnalyticsResponse> {
  const raw = await employeeAttendanceRequest<ApiEnvelope<AttendanceAnalyticsResponse>>('/analytics/', {
    query: { month, employee_id: employeeId },
  });
  return unwrapEnvelope(raw);
}
