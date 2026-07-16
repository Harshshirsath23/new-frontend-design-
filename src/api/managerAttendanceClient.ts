/**
 * HTTP client for /api/manager/attendance/* endpoints.
 * Separate from admin attendanceClient — manager team + self-service views.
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
  ApproveRejectPayload,
  ManagerAttendanceListResponse,
  ManagerAttendanceSummaryResponse,
  ManagerOTDetail,
  ManagerOTListItem,
  ManagerRegularizationDetail,
  ManagerRegularizationListItem,
  OTApprovePayload,
  TeamAttendanceMember,
  TeamAttendanceOverrideRequest,
  TeamAttendanceOverrideResponse,
  TeamMemberAttendanceResponse,
  TeamMemberProfileResponse,
  TeamMemberStatsResponse,
} from './managerAttendanceTypes';
import type {
  WhoIsInEmployeesApi,
  WhoIsInStatus,
  WhoIsInSummaryApi,
} from '../app/modules/attendance/apiTypes';

import { resolveApiBase, tenantDomainHeaders } from './apiBase';

function managerAttendanceBase(): string {
  return `${resolveApiBase()}/api/manager/attendance`;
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

async function tryRefreshAccessToken(): Promise<string | null> {
  const refresh = localStorage.getItem('hrms_refresh_token');
  if (!refresh) return null;
  const access = await refreshAccessToken(refresh);
  if (!access) return null;
  setAccessToken(access);
  return access;
}

export class ManagerAttendanceApiError extends Error {
  status: number;
  body: unknown;

  constructor(message: string, status: number, body?: unknown) {
    super(message);
    this.name = 'ManagerAttendanceApiError';
    this.status = status;
    this.body = body;
  }
}

async function managerAttendanceRequest<T>(
  path: string,
  init?: RequestInit & { query?: Record<string, string | number | boolean | undefined | null> },
): Promise<T> {
  const { query, ...rest } = init ?? {};
  const url = `${managerAttendanceBase()}${path}${query ? buildQuery(query) : ''}`;

  const buildHeaders = (token: string | null): Record<string, string> => {
    const headers: Record<string, string> = {
      ...tenantDomainHeaders(),
      ...(rest.headers as Record<string, string> | undefined),
    };
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
    headers['X-Tenant-Schema'] = getTenantSchema();
    const hasJsonBody =
      rest.body !== undefined &&
      !(rest.body instanceof FormData) &&
      !headers['Content-Type'];
    if (hasJsonBody) {
      headers['Content-Type'] = 'application/json';
    }
    return headers;
  };

  let token = getAccessToken();
  let res = await fetch(url, {
    credentials: 'include',
    ...rest,
    headers: buildHeaders(token),
  });

  if (res.status === 401) {
    const refreshed = await tryRefreshAccessToken();
    if (refreshed) {
      token = refreshed;
      res = await fetch(url, {
        credentials: 'include',
        ...rest,
        headers: buildHeaders(token),
      });
    }
  }

  if (!res.ok) {
    if (res.status === 401) {
      clearAuthStorage();
    }
    let msg = `Request failed (${res.status})`;
    let body: unknown;
    try {
      body = await res.json();
      const b = body as {
        detail?: string;
        message?: string;
        error?: string | { code?: string; message?: string };
      };
      const errorMsg = typeof b.error === 'string' ? b.error : b.error?.message;
      msg = b.detail ?? b.message ?? errorMsg ?? msg;
      if (res.status === 401) msg = 'Session expired. Please sign in again.';
      if (res.status === 403) msg = b.error?.message ?? msg ?? 'Permission denied.';
    } catch {
      if (res.status === 401) msg = 'Session expired. Please sign in again.';
    }
    throw new ManagerAttendanceApiError(msg, res.status, body);
  }

  if (res.status === 204) {
    return undefined as T;
  }

  return (await res.json()) as T;
}

function unwrapEnvelope<T>(payload: ApiEnvelope<T> | T): T {
  if (typeof payload === 'object' && payload !== null && 'success' in payload && 'data' in payload) {
    const envelope = payload as ApiEnvelope<T>;
    if (!envelope.success) {
      throw new ManagerAttendanceApiError(envelope.message || 'Request failed', 400, envelope);
    }
    return envelope.data;
  }
  return payload as T;
}

// ─── Manager self (logged-in employee) ─────────────────────────────────────

export async function fetchManagerOwnAttendanceList(params: {
  month: string;
  page?: number;
  per_page?: number;
  status?: string;
  search_date?: string;
  sort?: string;
}): Promise<ManagerAttendanceListResponse> {
  const raw = await managerAttendanceRequest<ApiEnvelope<ManagerAttendanceListResponse>>(
    '/employee/list/',
    { query: params },
  );
  return unwrapEnvelope(raw);
}

export async function fetchManagerOwnAttendanceSummary(month: string): Promise<ManagerAttendanceSummaryResponse> {
  const raw = await managerAttendanceRequest<ApiEnvelope<ManagerAttendanceSummaryResponse>>(
    '/employee/summary/',
    { query: { month } },
  );
  return unwrapEnvelope(raw);
}

// ─── Team ────────────────────────────────────────────────────────────────────

function unwrapTeamMembers(payload: unknown): TeamAttendanceMember[] {
  if (Array.isArray(payload)) {
    return payload;
  }
  if (payload && typeof payload === 'object') {
    const record = payload as Record<string, unknown>;
    if (Array.isArray(record.data)) {
      const envelope = payload as ApiEnvelope<TeamAttendanceMember[]>;
      if (envelope.success === false) {
        throw new ManagerAttendanceApiError(envelope.message || 'Request failed', 400, envelope);
      }
      return envelope.data;
    }
    if (Array.isArray(record.results)) {
      return record.results as TeamAttendanceMember[];
    }
  }
  throw new ManagerAttendanceApiError('Invalid employee directory response from server.', 502, payload);
}

function assertTeamMembers(members: TeamAttendanceMember[]): TeamAttendanceMember[] {
  return members.filter(
    (member) => member && typeof member.id === 'string' && typeof member.name === 'string',
  );
}

/** Direct reports for the logged-in manager (employee_reporting_relationships). */
export async function fetchManagerReportees(): Promise<TeamAttendanceMember[]> {
  const raw = await managerAttendanceRequest<unknown>('/team/');
  return assertTeamMembers(unwrapTeamMembers(raw));
}

export async function fetchManagerTeam(): Promise<TeamAttendanceMember[]> {
  return fetchManagerReportees();
}

export async function fetchTeamMemberAttendance(
  employeeId: string,
  params?: { month?: number; year?: number },
): Promise<TeamMemberAttendanceResponse> {
  return managerAttendanceRequest<TeamMemberAttendanceResponse>(`/team/${employeeId}/attendance/`, {
    query: params,
  });
}

export async function fetchTeamMemberStats(
  employeeId: string,
  params?: { month?: number; year?: number },
): Promise<TeamMemberStatsResponse> {
  return managerAttendanceRequest<TeamMemberStatsResponse>(`/team/${employeeId}/stats/`, {
    query: params,
  });
}

export async function fetchTeamMemberProfile(employeeId: string): Promise<TeamMemberProfileResponse> {
  return managerAttendanceRequest<TeamMemberProfileResponse>(`/team/${employeeId}/profile/`);
}

export async function fetchTeamMemberCalendar(
  employeeId: string,
  month: string,
): Promise<import('./managerAttendanceTypes').AttendanceCalendarResponse> {
  const raw = await managerAttendanceRequest<
    ApiEnvelope<import('./managerAttendanceTypes').AttendanceCalendarResponse>
  >(`/team/${employeeId}/calendar/`, { query: { month } });
  return unwrapEnvelope(raw);
}

export async function fetchTeamMemberSummary(
  employeeId: string,
  month: string,
): Promise<ManagerAttendanceSummaryResponse> {
  const raw = await managerAttendanceRequest<ApiEnvelope<ManagerAttendanceSummaryResponse>>(
    `/team/${employeeId}/summary/`,
    { query: { month } },
  );
  return unwrapEnvelope(raw);
}

export async function fetchTeamMemberPunchDetails(
  employeeId: string,
  date: string,
): Promise<import('./employeeAttendanceClient').PunchDetailsResponse> {
  const raw = await managerAttendanceRequest<
    ApiEnvelope<import('./employeeAttendanceClient').PunchDetailsResponse>
  >(`/team/${employeeId}/punch-details/`, { query: { date } });
  return unwrapEnvelope(raw);
}

// ─── Approvals (regularization + overtime) ───────────────────────────────────

export interface ManagerApprovalListParams extends Record<string, string | number | boolean | undefined> {
  status?: string;
  reg_type?: string;
  date_from?: string;
  date_to?: string;
  search?: string;
  department?: string;
  page?: number;
  per_page?: number;
}

function extractList<T>(payload: T[] | { results: T[] }): T[] {
  if (Array.isArray(payload)) return payload;
  if (payload && typeof payload === 'object' && 'results' in payload) {
    return (payload as { results: T[] }).results ?? [];
  }
  return [];
}

export async function fetchManagerRegularizations(
  params?: ManagerApprovalListParams,
): Promise<ManagerRegularizationListItem[]> {
  const raw = await managerAttendanceRequest<ManagerRegularizationListItem[] | { results: ManagerRegularizationListItem[] }>(
    '/regularization/',
    { query: params },
  );
  return extractList(raw);
}

export async function fetchManagerRegularizationDetail(id: string): Promise<ManagerRegularizationDetail> {
  return managerAttendanceRequest<ManagerRegularizationDetail>(`/regularization/${id}/`);
}

export async function submitManagerOnBehalfRegularization(payload: unknown): Promise<unknown> {
  return managerAttendanceRequest<ApiEnvelope<unknown>>('/regularization/on-behalf/', {
    method: 'POST',
    body: JSON.stringify(payload),
  }).then(unwrapEnvelope);
}

export async function approveManagerRegularization(
  id: string,
  body?: ApproveRejectPayload,
): Promise<ManagerRegularizationDetail> {
  return managerAttendanceRequest<ManagerRegularizationDetail>(`/regularization/${id}/approve/`, {
    method: 'POST',
    body: JSON.stringify(body ?? {}),
  });
}

export async function rejectManagerRegularization(
  id: string,
  body?: ApproveRejectPayload,
): Promise<ManagerRegularizationDetail> {
  return managerAttendanceRequest<ManagerRegularizationDetail>(`/regularization/${id}/reject/`, {
    method: 'POST',
    body: JSON.stringify(body ?? {}),
  });
}

export async function fetchManagerOvertimeRequests(
  params?: ManagerApprovalListParams,
): Promise<ManagerOTListItem[]> {
  const raw = await managerAttendanceRequest<ManagerOTListItem[] | { results: ManagerOTListItem[] }>(
    '/overtime/',
    { query: params },
  );
  return extractList(raw);
}

export async function fetchManagerOvertimeDetail(id: string): Promise<ManagerOTDetail> {
  return managerAttendanceRequest<ManagerOTDetail>(`/overtime/${id}/`);
}

export async function approveManagerOvertime(
  id: string,
  body?: OTApprovePayload,
): Promise<ManagerOTDetail> {
  return managerAttendanceRequest<ManagerOTDetail>(`/overtime/${id}/approve/`, {
    method: 'POST',
    body: JSON.stringify(body ?? {}),
  });
}

export async function rejectManagerOvertime(
  id: string,
  body?: ApproveRejectPayload,
): Promise<ManagerOTDetail> {
  return managerAttendanceRequest<ManagerOTDetail>(`/overtime/${id}/reject/`, {
    method: 'POST',
    body: JSON.stringify(body ?? {}),
  });
}

// ─── Team Attendance Override ─────────────────────────────────────────────

export async function overrideTeamAttendance(
  employeeId: string,
  body: TeamAttendanceOverrideRequest,
): Promise<TeamAttendanceOverrideResponse> {
  return managerAttendanceRequest<TeamAttendanceOverrideResponse>(
    `/team/${employeeId}/attendance/`,
    {
      method: 'POST',
      body: JSON.stringify(body),
    }
  );
}

// ─── Who's In (manager team scope) ───────────────────────────────────────────

export async function fetchManagerWhoIsInSummary(params: {
  date: string;
  search?: string;
  department_id?: string;
  team_id?: string;
  shift_id?: string;
}): Promise<WhoIsInSummaryApi> {
  return managerAttendanceRequest<WhoIsInSummaryApi>('/who-is-in/summary/', { query: params });
}

export async function fetchManagerWhoIsInEmployees(params: {
  date: string;
  status: WhoIsInStatus;
  page?: number;
  limit?: number;
  search?: string;
  department_id?: string;
  team_id?: string;
  shift_id?: string;
}): Promise<WhoIsInEmployeesApi> {
  return managerAttendanceRequest<WhoIsInEmployeesApi>('/who-is-in/employees/', { query: params });
}

export async function exportManagerWhoIsInFile(params: {
  date: string;
  department_id?: string;
  team_id?: string;
  shift_id?: string;
  search?: string;
  format?: 'csv' | 'xlsx';
}): Promise<Blob> {
  const url = `${managerAttendanceBase()}/who-is-in/export/${buildQuery({
    date: params.date,
    file_format: params.format ?? 'csv',
    department_id: params.department_id,
    team_id: params.team_id,
    shift_id: params.shift_id,
    search: params.search,
  })}`;

  const buildHeaders = (token: string | null): Record<string, string> => {
    const headers: Record<string, string> = {
      ...tenantDomainHeaders(),
      Accept: '*/*',
      'X-Tenant-Schema': getTenantSchema(),
    };
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
    return headers;
  };

  let token = getAccessToken();
  let res = await fetch(url, {
    credentials: 'include',
    headers: buildHeaders(token),
  });

  if (res.status === 401) {
    const refreshed = await tryRefreshAccessToken();
    if (refreshed) {
      token = refreshed;
      res = await fetch(url, {
        credentials: 'include',
        headers: buildHeaders(token),
      });
    }
  }

  if (!res.ok) {
    if (res.status === 401) {
      clearAuthStorage();
    }
    let msg = `Request failed (${res.status})`;
    try {
      const body = await res.json();
      const b = body as { detail?: string; message?: string };
      msg = b.detail ?? b.message ?? msg;
    } catch {
      // ignore parse errors
    }
    throw new ManagerAttendanceApiError(msg, res.status);
  }

  return res.blob();
}
