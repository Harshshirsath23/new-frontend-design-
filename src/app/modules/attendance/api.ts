import {
  attendanceFetch,
  pollJobStatus,
  attendanceDownload,
} from '../../../api/attendanceClient';
import { resolveApiBase, downloadMediaFile } from '../../../api/apiBase';
import type { TeamAttendanceMember } from '../../../api/managerAttendanceTypes';
import type {
  AttendanceRequestApi,
  AttendanceRequestStatsApi,
  AttendanceRequestWorkflowApi,
  DashboardFilterApi,
  DashboardSummaryApi,
  DashboardTrendApi,
  DashboardWhosInApi,
  DepartmentInsightApi,
  ExceptionSummaryApi,
  FilterOption,
  IntelligenceDashboardResponseApi,
  IntelligenceTrendPointApi,
  LateEntrySummaryApi,
  MissingPunchSummaryApi,
  MatrixGridApi,
  MatrixSummaryApi,
  MatrixExportJobApi,
  MatrixExportStatusApi,
  SwipeLogExportJobApi,
  SwipeLogExportStatusApi,
  MatrixImportStatusApi,
  MatrixCycleBoundsApi,
  MatrixLockStatusApi,
  MatrixLegendApi,
  PaginatedResponse,
  RosterCalendarApi,
  RosterPublishStatusApi,
  ShiftMasterApi,
  SwipeLiveSummaryApi,
  SwipeLogApi,
  SwipeLogListApi,
  WhoIsInEmployeesApi,
  WhoIsInLiveApi,
  WhoIsInStatus,
  WhoIsInSummaryApi,
} from './apiTypes';
import { unwrapList } from './mappers';

function matrixRoute(path: string, params?: Record<string, string | number | boolean | undefined | null>) {
  return `${path}${matrixQuery(params ?? {})}`;
}

function matrixQuery(
  params: Record<string, string | number | boolean | undefined | null>,
): string {
  const q = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      q.set(key, String(value));
    }
  });
  const s = q.toString();
  return s ? `?${s}` : '';
}

function v1Route(path: string, params?: Record<string, string | number | boolean | undefined | null>) {
  const q = matrixQuery(params ?? {});
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return `${resolveApiBase()}/api/v1${normalized}${q}`;
}

// ─── Dashboard ───────────────────────────────────────────────────────────────

export const fetchDashboardSummary = (month: number, year: number) =>
  attendanceFetch<DashboardSummaryApi>(matrixRoute('/dashboard/summary', { month, year }));

export const fetchDashboardTrend = (month: number, year: number) =>
  attendanceFetch<DashboardTrendApi>(matrixRoute('/dashboard/trend', { month, year }));

export const fetchDashboardWhosIn = (month?: number, year?: number) =>
  attendanceFetch<DashboardWhosInApi>(matrixRoute('/dashboard/whos-in', { month, year }));

export const fetchDashboardEmployeePresence = (date: string) =>
  attendanceFetch<unknown>(matrixRoute('/dashboard/employee-presence', { date }));

export const fetchDashboardLive = () =>
  attendanceFetch<unknown>(matrixRoute('/dashboard/live'));

export const fetchDashboardFilters = () =>
  attendanceFetch<DashboardFilterApi>(matrixRoute('/dashboard/filters'));

// ─── Who's In ────────────────────────────────────────────────────────────────

export const fetchWhoIsInSummary = (params: {
  date: string;
  search?: string;
  department_id?: string;
  team_id?: string;
  shift_id?: string;
}) =>
  attendanceFetch<WhoIsInSummaryApi>(matrixRoute('/who-is-in/summary/', params));

export const fetchWhoIsInEmployees = (params: {
  date: string;
  status: WhoIsInStatus;
  page?: number;
  limit?: number;
  search?: string;
  department_id?: string;
  team_id?: string;
  shift_id?: string;
}) => attendanceFetch<WhoIsInEmployeesApi>(matrixRoute('/who-is-in/employees/', params));

export const fetchWhoIsInLive = (date: string) =>
  attendanceFetch<WhoIsInLiveApi>(matrixRoute('/who-is-in/live/', { date }));

export const fetchEmployeeDailySummary = (employeeId: string, date: string) =>
  attendanceFetch<unknown>(matrixRoute(`/employees/${employeeId}/daily-summary/`, { date }));

export const createManualPunch = (body: Record<string, unknown>) =>
  attendanceFetch<unknown>('/punch/', { method: 'POST', body: JSON.stringify(body) });

// ─── Swipe Logs ──────────────────────────────────────────────────────────────

export const fetchSwipeLogs = (params: {
  from_date?: string;
  to_date?: string;
  page?: number;
  limit?: number;
  employee_id?: string;
  employee_code?: string;
  employee_name?: string;
  department_id?: string;
  team_id?: string;
  punch_type?: string;
  punch_source?: string;
  device_id?: string;
}) => attendanceFetch<SwipeLogListApi | SwipeLogApi[]>(matrixRoute('/swipe-logs/', params));

export const fetchSwipeLog = (id: string) =>
  attendanceFetch<SwipeLogApi>(`/swipe-logs/${id}/`);

export const createSwipeLog = (body: Record<string, unknown>) =>
  attendanceFetch<SwipeLogApi>('/swipe-logs/', { method: 'POST', body: JSON.stringify(body) });

export const updateSwipeLog = (id: string, body: Record<string, unknown>) =>
  attendanceFetch<SwipeLogApi>(`/swipe-logs/${id}/`, { method: 'PATCH', body: JSON.stringify(body) });

export const deleteSwipeLog = (id: string) =>
  attendanceFetch<void>(`/swipe-logs/${id}/`, { method: 'DELETE' });

export const fetchSwipeLogsLive = (params?: { since?: string; limit?: number }) =>
  attendanceFetch<{ data?: SwipeLogApi[] }>(matrixRoute('/swipe-logs/live/', params));

export const fetchSwipeLogsLiveSummary = () =>
  attendanceFetch<SwipeLiveSummaryApi>(matrixRoute('/swipe-logs/live/summary/'));

export const bulkDeleteSwipeLogs = (ids: string[]) =>
  attendanceFetch<unknown>('/swipe-logs/bulk-delete/', {
    method: 'POST',
    body: JSON.stringify({ swipe_log_ids: ids }),
  });

export const triggerSwipeSync = () =>
  attendanceFetch<unknown>('/swipe-logs/sync/trigger/', { method: 'POST', body: '{}' });

export const exportSwipeLogs = (params: {
  format: 'CSV' | 'XLSX' | 'PDF';
  from_date?: string;
  to_date?: string;
  department_id?: string;
  team_id?: string;
  employee_name?: string;
  punch_source?: string;
}) =>
  attendanceFetch<SwipeLogExportJobApi>('/swipe-logs/export', {
    method: 'POST',
    body: JSON.stringify({
      format: params.format,
      from_date: params.from_date,
      to_date: params.to_date,
      department_id: params.department_id,
      team_id: params.team_id,
      employee_name: params.employee_name,
      punch_source: params.punch_source,
    }),
  });

export const fetchSwipeLogExportStatus = (jobId: string) =>
  attendanceFetch<SwipeLogExportStatusApi>(`/swipe-logs/export/${jobId}/status`);

export const pollSwipeLogExportStatus = (jobId: string) =>
  pollJobStatus(() => fetchSwipeLogExportStatus(jobId), {
    terminalStatuses: ['COMPLETED', 'FAILED'],
  }).then((result) => {
    if (result.status === 'FAILED') {
      throw new Error(result.error_message ?? 'Export failed');
    }
    return result;
  });

export const downloadSwipeLogExport = async (jobId: string): Promise<Blob> => {
  const response = await attendanceDownload(`/swipe-logs/export/${jobId}/download`);
  return response.blob();
};

// ─── Matrix ──────────────────────────────────────────────────────────────────

export const fetchMatrixGrid = (params: {
  year: number;
  month: number;
  page?: number;
  page_size?: number;
  department_id?: string;
  team_id?: string;
  branch_id?: string;
  search?: string;
}) => attendanceFetch<MatrixGridApi>(matrixRoute('/attendance-matrix/grid/', params));

export const fetchMatrixSummary = (params: {
  year: number;
  month: number;
  department_id?: string;
  team_id?: string;
  search?: string;
}) => attendanceFetch<MatrixSummaryApi>(matrixRoute('/attendance-matrix/summary/', params));

export const fetchMatrixDepartments = () =>
  attendanceFetch<{ departments: FilterOption[] }>(matrixRoute('/attendance-matrix/departments/'));

export const fetchMatrixLegend = () =>
  attendanceFetch<{ legend: MatrixLegendApi[] }>(matrixRoute('/attendance-matrix/legend/'));

export const fetchMatrixLive = (branch_id?: string) =>
  attendanceFetch<unknown>(matrixRoute('/attendance-matrix/live/', { branch_id }));

export const fetchMatrixCycleBounds = (year: number, month: number) =>
  attendanceFetch<MatrixCycleBoundsApi>(matrixRoute('/attendance-matrix/cycle-bounds/', { year, month }));

export const importMatrix = (formData: FormData) =>
  attendanceFetch<{ job_id: string; status: string; message?: string }>(
    '/attendance-matrix/import/',
    { method: 'POST', body: formData },
  );

export const fetchMatrixImportStatus = (jobId: string) =>
  attendanceFetch<MatrixImportStatusApi>(`/attendance-matrix/import/${jobId}/status/`);

export const exportMatrix = (params: {
  year: number;
  month: number;
  format?: 'XLSX' | 'CSV';
  department_id?: string;
  branch_id?: string;
  team_id?: string;
  search?: string;
}) =>
  attendanceFetch<MatrixExportJobApi>('/attendance-matrix/export/', {
    method: 'POST',
    body: JSON.stringify({
      year: params.year,
      month: params.month,
      format: params.format ?? 'XLSX',
      department_id: params.department_id,
      branch_id: params.branch_id,
      team_id: params.team_id,
      search: params.search,
    }),
  });

export const fetchMatrixExportStatus = (jobId: string) =>
  attendanceFetch<MatrixExportStatusApi>(`/attendance-matrix/export/${jobId}/status/`);

export const pollMatrixExportStatus = (jobId: string) =>
  pollJobStatus(() => fetchMatrixExportStatus(jobId), {
    terminalStatuses: ['SUCCESS', 'FAILED'],
  }).then((result) => {
    if (result.status === 'FAILED') {
      throw new Error(result.error ?? 'Export failed');
    }
    return result;
  });

export const pollMatrixImportStatus = (jobId: string) =>
  pollJobStatus(() => fetchMatrixImportStatus(jobId), {
    terminalStatuses: ['SUCCESS', 'PARTIAL_SUCCESS', 'FAILED'],
  }).then((result) => {
    if (result.status === 'FAILED') {
      const processed = (result as { processed?: number }).processed ?? 0;
      if (processed === 0) {
        throw new Error(result.error ?? 'Import failed');
      }
    }
    return result;
  });

export const lockMatrixAttendance = (year: number, month: number) =>
  attendanceFetch<MatrixLockStatusApi>('/attendance-matrix/lock/', {
    method: 'POST',
    body: JSON.stringify({ year, month }),
  });

export const unlockMatrixAttendance = (year: number, month: number) =>
  attendanceFetch<MatrixLockStatusApi>('/attendance-matrix/unlock/', {
    method: 'POST',
    body: JSON.stringify({ year, month }),
  });

export const fetchMatrixLockStatus = (year: number, month: number) =>
  attendanceFetch<MatrixLockStatusApi>(
    matrixRoute('/attendance-matrix/lock-status/', { year, month }),
  );

export const fetchEmployeeDayDetail = (employeeId: string, date: string) =>
  attendanceFetch<unknown>(matrixRoute(`/attendance-matrix/employees/${employeeId}/day-detail/`, { date }));

export const updateEmployeeDayStatus = (
  employeeId: string,
  body: { date: string; status_code: string },
) =>
  attendanceFetch<unknown>(
    `/attendance-matrix/employees/${employeeId}/day-detail/update-status/`,
    { method: 'POST', body: JSON.stringify(body) },
  );

export const fetchEmployeeMonthlySummary = (employeeId: string, year: number, month: number) =>
  attendanceFetch<unknown>(
    matrixRoute(`/attendance-matrix/employees/${employeeId}/monthly-summary/`, { year, month }),
  );

// ─── Roster ──────────────────────────────────────────────────────────────────

export const fetchRosterCalendarMonthly = (
  month: number,
  year: number,
  department_id?: string,
  team_id?: string,
  include_drafts = true,
) =>
  attendanceFetch<RosterCalendarApi>(
    matrixRoute('/roster-calendar/monthly/', {
      month,
      year,
      department_id,
      team_id,
      include_drafts,
    }),
  );

// ─── Admin company employee directory (today's attendance) ───────────────────

export const fetchAdminCompanyAttendance = async (): Promise<TeamAttendanceMember[]> => {
  const raw = await attendanceFetch<unknown>(matrixRoute('/company-attendance/'));
  return unwrapList<TeamAttendanceMember>(raw);
};

// ─── Admin employee attendance (calendar) ────────────────────────────────────

export const fetchAdminEmployeeAttendanceList = (
  employeeId: string,
  params: {
    month: string;
    page?: number;
    per_page?: number;
    status?: string;
    sort?: string;
  },
) =>
  attendanceFetch<unknown>(matrixRoute(`/employees/${employeeId}/attendance/list/`, params));

export const fetchAdminEmployeeAttendanceSummary = (employeeId: string, month: string) =>
  attendanceFetch<unknown>(matrixRoute(`/employees/${employeeId}/attendance/summary/`, { month }));

export const fetchAdminEmployeeAttendanceCalendar = (employeeId: string, month: string) =>
  attendanceFetch<unknown>(matrixRoute(`/employees/${employeeId}/attendance/calendar/`, { month }));

export const fetchAdminEmployeePunchDetails = (employeeId: string, date: string) =>
  attendanceFetch<unknown>(matrixRoute(`/employees/${employeeId}/attendance/punch-details/`, { date }));

export const fetchRosterCalendarDay = (date: string, department_id?: string) =>
  attendanceFetch<unknown>(matrixRoute('/roster-calendar/day/', { date, department_id }));

export const fetchRosterConflicts = (month: number, year: number) =>
  attendanceFetch<unknown>(matrixRoute('/roster-calendar/conflicts/', { month, year }));

export const publishRoster = (body: Record<string, unknown>) =>
  attendanceFetch<unknown>('/roster-publish/', { method: 'POST', body: JSON.stringify(body) });

export const unpublishRoster = (body: Record<string, unknown>) =>
  attendanceFetch<unknown>('/roster-unpublish/', { method: 'POST', body: JSON.stringify(body) });

export const fetchRosterPublishStatus = (job_id?: string) =>
  attendanceFetch<RosterPublishStatusApi>(
    matrixRoute('/roster-publish-status/', job_id ? { job_id } : {}),
  );

export const fetchRosterPublishHistory = (year?: number) =>
  attendanceFetch<unknown>(matrixRoute('/roster-publish-history/', { year }));

export const lockRoster = (body: Record<string, unknown>) =>
  attendanceFetch<unknown>('/roster-lock/', { method: 'POST', body: JSON.stringify(body) });

export const unlockRoster = (body: Record<string, unknown>) =>
  attendanceFetch<unknown>('/roster-unlock/', { method: 'POST', body: JSON.stringify(body) });

export const fetchRosterLockStatus = (month: number, year: number) =>
  attendanceFetch<unknown>(matrixRoute('/roster-lock-status/', { month, year }));

export const createBulkShiftAssignment = (body: Record<string, unknown>) =>
  attendanceFetch<unknown>('/shift-assignments/bulk/', {
    method: 'POST',
    // Force synchronous processing so assignments are saved immediately.
    // Without async_mode: false the backend queues the job and returns 202
    // without writing any assignments to the database.
    body: JSON.stringify({ ...body, async_mode: false }),
  });

// ─── Recurring Shift Assignments ─────────────────────────────────────────────

export const fetchRecurringShiftAssignments = (params?: {
  status?: string;
  employee_id?: string;
  shift_id?: string;
  search?: string;
}) =>
  attendanceFetch<import('./apiTypes').RecurringShiftAssignmentListApi>(
    `/recurring-shift-assignments${matrixQuery(params ?? {})}`,
  );

export const fetchRecurringShiftAssignment = (id: string) =>
  attendanceFetch<import('./apiTypes').RecurringShiftAssignmentApi>(
    `/recurring-shift-assignments/${id}/`,
  );

export const createRecurringShiftAssignment = (body: {
  shift_id: string;
  employee_ids: string[];
  start_date: string;
  is_week_off?: boolean;
}) =>
  attendanceFetch<import('./apiTypes').RecurringShiftAssignmentApi>(
    '/recurring-shift-assignments/',
    { method: 'POST', body: JSON.stringify(body) },
  );

export const updateRecurringShiftAssignment = (
  id: string,
  body: Partial<{
    shift_id: string;
    employee_ids: string[];
    start_date: string;
    end_date: string | null;
    is_week_off: boolean;
  }>,
) =>
  attendanceFetch<import('./apiTypes').RecurringShiftAssignmentApi>(
    `/recurring-shift-assignments/${id}/`,
    { method: 'PATCH', body: JSON.stringify(body) },
  );

export const stopRecurringShiftAssignment = (id: string) =>
  attendanceFetch<import('./apiTypes').RecurringShiftAssignmentApi>(
    `/recurring-shift-assignments/${id}/stop/`,
    { method: 'POST', body: JSON.stringify({}) },
  );

export const fetchRecurringShiftAssignmentHistory = (id: string) =>
  attendanceFetch<{ results: Array<Record<string, unknown>> }>(
    `/recurring-shift-assignments/${id}/history/`,
  );

export const fetchShiftMasters = () =>
  attendanceFetch<PaginatedResponse<ShiftMasterApi> | ShiftMasterApi[]>(matrixRoute('/shift-masters/'));

export const fetchShiftRosters = (params?: Record<string, string | number>) =>
  attendanceFetch<PaginatedResponse<unknown>>(matrixRoute('/shift-rosters/', params));

// ─── Requests ────────────────────────────────────────────────────────────────

export const fetchAttendanceRequests = (params?: {
  search?: string;
  request_type?: string;
  department?: string;
  status?: string;
  manager_status?: string;
  final_status?: string;
  date_from?: string;
  date_to?: string;
}) => attendanceFetch<PaginatedResponse<AttendanceRequestApi> | AttendanceRequestApi[]>(
  matrixRoute('/requests/', params),
);

export const fetchAttendanceRequestStats = (params?: {
  search?: string;
  request_type?: string;
  department?: string;
  status?: string;
  manager_status?: string;
  final_status?: string;
  date_from?: string;
  date_to?: string;
}) =>
  attendanceFetch<AttendanceRequestStatsApi>(matrixRoute('/requests/stats/', params));

export const fetchAttendanceRequestWorkflow = (id: string) =>
  attendanceFetch<AttendanceRequestWorkflowApi>(`/requests/${id}/workflow/`);

export const fetchAttendanceRequest = (id: string) =>
  attendanceFetch<AttendanceRequestApi>(`/requests/${id}/`);

export const approveAttendanceRequest = (id: string, comment = '', stage?: 'manager' | 'admin') =>
  attendanceFetch<AttendanceRequestApi>(`/requests/${id}/approve/`, {
    method: 'POST',
    body: JSON.stringify({ comment, stage }),
  });

export const rejectAttendanceRequest = (id: string, comment = '', stage?: 'manager' | 'admin') =>
  attendanceFetch<AttendanceRequestApi>(`/requests/${id}/reject/`, {
    method: 'POST',
    body: JSON.stringify({ comment, stage }),
  });

export const fetchRequestDepartments = () =>
  attendanceFetch<FilterOption[]>(matrixRoute('/departments/'));

export const fetchRequestTypes = () =>
  attendanceFetch<Array<{ value: string; label: string }>>(matrixRoute('/request-types/'));

export const fetchAttendanceEmployees = (search?: string) =>
  attendanceFetch<PaginatedResponse<unknown> | unknown[]>(
    matrixRoute('/employees/', search ? { search } : {}),
  );

// ─── Intelligence / Analytics ────────────────────────────────────────────────

export const fetchIntelligenceDashboard = (params?: Record<string, string>) =>
  attendanceFetch<IntelligenceDashboardResponseApi>(matrixRoute('/intelligence/dashboard/', params));

export const fetchIntelligenceTrends = (params?: Record<string, string | number>) =>
  attendanceFetch<IntelligenceTrendPointApi[]>(matrixRoute('/intelligence/trends/', params));

export const fetchDepartmentInsights = (params: {
  month: number;
  year: number;
  department_id?: string;
  search?: string;
}) => attendanceFetch<DepartmentInsightApi[]>(matrixRoute('/intelligence/department-insights/', params));

export const fetchLateEntrySummary = (params: {
  from_date?: string;
  to_date?: string;
  date?: string;
  department_id?: string;
}) => attendanceFetch<LateEntrySummaryApi>(v1Route('/swipe-logs/late-entries/summary', params));

export const fetchMissingPunchSummary = (params?: { date?: string }) =>
  attendanceFetch<MissingPunchSummaryApi>(v1Route('/swipe-logs/missing-punch/summary', params));

export const fetchExceptionSummary = (params?: {
  date?: string;
  from_date?: string;
  to_date?: string;
}) => attendanceFetch<ExceptionSummaryApi>(v1Route('/attendance/exceptions/summary', params));

export const fetchIntelligencePeakHours = (params?: Record<string, string>) =>
  attendanceFetch<unknown>(matrixRoute('/intelligence/peak-hours/', params));

export const fetchIntelligenceDeviceDistribution = () =>
  attendanceFetch<unknown>(matrixRoute('/intelligence/device-distribution/'));

export const fetchIntelligenceVerificationStats = () =>
  attendanceFetch<unknown>(matrixRoute('/intelligence/verification-stats/'));

export const fetchIntelligenceMissingPunches = (params?: Record<string, string>) =>
  attendanceFetch<unknown>(matrixRoute('/intelligence/missing-punches/', params));

export const fetchIntelligenceAnomalies = () =>
  attendanceFetch<unknown>(matrixRoute('/intelligence/anomalies/'));

// ─── Shift assignments (single cell) ─────────────────────────────────────────

export const createShiftAssignment = (body: Record<string, unknown>) =>
  attendanceFetch<unknown>('/shift-assignments/', {
    method: 'POST',
    body: JSON.stringify(body),
  });

export const exportRosterFile = async (params: {
  month: number;
  year: number;
  format?: 'csv' | 'xlsx';
  department_id?: string;
  team_id?: string;
}): Promise<Blob> => {
  const q = matrixQuery({
    month: params.month,
    year: params.year,
    file_format: params.format ?? 'csv',
    department_id: params.department_id,
    team_id: params.team_id,
  });
  const response = await attendanceDownload(`/shift-roster-export${q}`, {}, { trailingSlash: true });
  return response.blob();
};

export const downloadMatrixExportFile = async (
  downloadUrl: string,
  downloadName: string,
): Promise<void> => {
  const base = resolveApiBase();
  const url = downloadUrl.startsWith('http') ? downloadUrl : `${base}${downloadUrl}`;
  await downloadMediaFile(url, downloadName);
};

export const exportWhoIsInFile = async (params: {
  date: string;
  department_id?: string;
  team_id?: string;
  shift_id?: string;
  search?: string;
  format?: 'csv' | 'xlsx';
}): Promise<Blob> => {
  const q = matrixQuery({
    date: params.date,
    file_format: params.format ?? 'csv',
    department_id: params.department_id,
    team_id: params.team_id,
    shift_id: params.shift_id,
    search: params.search,
  });
  const response = await attendanceDownload(`/who-is-in/export${q}`, {}, { trailingSlash: true });
  return response.blob();
};

export const fetchEntityAuditHistory = (params: {
  entity_type: string;
  entity_id: string;
  date_from?: string;
  date_to?: string;
}) => attendanceFetch<unknown>(matrixRoute('/audit-logs/entity-history/', params));

// ─── Audit Logs ──────────────────────────────────────────────────────────────

export const fetchAuditLogs = (params: {
  from_date?: string;
  to_date?: string;
  table_name?: string;
  record_id?: string;
  action?: string;
  changed_by?: string;
  action_source?: string;
  search?: string;
  page?: number;
  page_size?: number;
}) =>
  attendanceFetch<{ status: string; data: import('./apiTypes').AuditLogListResponseApi }>(
    matrixRoute('/audit-logs', params),
  );

export const exportAuditLogs = (body: import('./apiTypes').AuditLogExportRequestApi) =>
  attendanceFetch<{ status: string; data: import('./apiTypes').AuditLogExportResponseApi }>(
    '/audit-logs/export',
    { method: 'POST', body: JSON.stringify(body) },
  );

export const downloadAuditLogExportFile = async (downloadPath: string): Promise<Blob> => {
  const base = resolveApiBase();
  const url = downloadPath.startsWith('http') ? downloadPath : `${base}/${downloadPath.replace(/^\//, '')}`;
  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${(await import('../../../api/attendanceClient')).getAccessToken()}` },
  });
  if (!response.ok) throw new Error('Audit log export download failed');
  return response.blob();
};
