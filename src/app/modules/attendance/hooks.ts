import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';
import { useDebouncedValue } from '../../../hooks/useDebouncedValue';
import { endOfMonth, format, startOfMonth } from 'date-fns';
import * as api from './api';
import { invalidateAttendanceData, invalidateAttendanceRequests } from './queryInvalidation';
import {
  mapAttendanceRequestApi,
  mapDashboardSummaryToMetrics,
  mapDashboardWhosInToStats,
  mapDepartmentInsights,
  mapExceptionSummary,
  mapIntelligenceDashboardResponse,
  mapIntelligenceToSwipeAnalytics,
  mapIntelligenceTrendsToChartData,
  mapLateEntrySummary,
  mapMatrixGridToPageData,
  mapMissingPunchSummary,
  mapRequestStats,
  mapRosterCalendarToUi,
  mapSwipeLiveSummaryToAnalytics,
  mapSwipeLogApi,
  mapTrendToChartData,
  mapWhoIsInEmployeeToDaily,
  mapWhoIsInSummaryToStats,
  mapDeviceDistributionToHealth,
  mapRosterShiftOptionsToDefinitions,
  mapShiftMastersToDefinitions,
  enrichShiftDefinitionsFromMasters,
  unwrapList,
  unwrapAttendanceData,
} from './mappers';
import { useActiveMasterRecords } from '../masters/hooks';
import type {
  RosterCalendarApi,
  ShiftMasterApi,
  WhoIsInStatus,
  IntelligenceTrendPointApi,
  MatrixGridApi,
  MatrixSummaryApi,
  AttendanceRequestApi,
} from './apiTypes';
import type { ShiftDefinition } from './types';

export const attendanceKeys = {
  all: ['attendance'] as const,
  filters: () => [...attendanceKeys.all, 'filters'] as const,
  auditLogs: (params: string) => [...attendanceKeys.all, 'audit-logs', params] as const,
  dashboardSummary: (m: number, y: number) => [...attendanceKeys.all, 'dashboard-summary', m, y] as const,
  dashboardTrend: (m: number, y: number) => [...attendanceKeys.all, 'dashboard-trend', m, y] as const,
  intelligenceTrends: (month: number, year: number) =>
    [...attendanceKeys.all, 'intelligence-trends', month, year] as const,
  intelligenceDashboard: (date?: string) =>
    [...attendanceKeys.all, 'intelligence-dashboard-kpis', date ?? 'today'] as const,
  departmentInsights: (month: number, year: number, dept?: string, search?: string) =>
    [...attendanceKeys.all, 'department-insights', month, year, dept ?? '', search ?? ''] as const,
  lateEntrySummary: (from: string, to: string) =>
    [...attendanceKeys.all, 'late-entry-summary', from, to] as const,
  missingPunchSummary: (date: string) => [...attendanceKeys.all, 'missing-punch-summary', date] as const,
  exceptionSummary: (from: string, to: string) =>
    [...attendanceKeys.all, 'exception-summary', from, to] as const,
  dashboardWhosIn: (m: number, y: number) => [...attendanceKeys.all, 'dashboard-whos-in', m, y] as const,
  whoIsInSummary: (d: string, paramsKey?: string) =>
    [...attendanceKeys.all, 'who-is-in-summary', d, paramsKey ?? ''] as const,
  whoIsInEmployees: (d: string, s: WhoIsInStatus, search?: string, dept?: string) =>
    [...attendanceKeys.all, 'who-is-in-employees', d, s, search ?? '', dept ?? ''] as const,
  swipeLogs: (from?: string, to?: string, page?: number) =>
    [...attendanceKeys.all, 'swipe-logs', from ?? 'all', to ?? 'all', page ?? 1] as const,
  swipeLiveSummary: () => [...attendanceKeys.all, 'swipe-live-summary'] as const,
  matrixGrid: (y: number, m: number, p: number, dept?: string, team?: string, search?: string) =>
    [...attendanceKeys.all, 'matrix-grid', y, m, p, dept ?? '', team ?? '', search ?? ''] as const,
  matrixSummary: (y: number, m: number, dept?: string, team?: string, search?: string) =>
    [...attendanceKeys.all, 'matrix-summary', y, m, dept ?? '', team ?? '', search ?? ''] as const,
  matrixDepartments: () => [...attendanceKeys.all, 'matrix-departments'] as const,
  matrixLegend: () => [...attendanceKeys.all, 'matrix-legend'] as const,
  matrixLockStatus: (y: number, m: number) =>
    [...attendanceKeys.all, 'matrix-lock-status', y, m] as const,
  rosterCalendar: (y: number, m: number, dept?: string, team?: string) =>
    [...attendanceKeys.all, 'roster-calendar', y, m, dept ?? '', team ?? ''] as const,
  recurringAssignments: (params: string) =>
    [...attendanceKeys.all, 'recurring-assignments', params] as const,
  requests: (params: string) => [...attendanceKeys.all, 'requests', params] as const,
  requestStats: (params: string) => [...attendanceKeys.all, 'request-stats', params] as const,
  requestWorkflow: (id: string) => [...attendanceKeys.all, 'request-workflow', id] as const,
  employees: (search?: string) => [...attendanceKeys.all, 'employees', search ?? ''] as const,
  shiftMasters: () => [...attendanceKeys.all, 'shift-masters'] as const,
  deviceDistribution: () => [...attendanceKeys.all, 'device-distribution'] as const,
  employeeDayDetail: (empId: string, date: string) =>
    [...attendanceKeys.all, 'employee-day-detail', empId, date] as const,
};

// ─── Dashboard ───────────────────────────────────────────────────────────────

export function useDashboardSummary(month: number, year: number) {
  return useQuery({
    queryKey: attendanceKeys.dashboardSummary(month, year),
    queryFn: async () => mapDashboardSummaryToMetrics(await api.fetchDashboardSummary(month, year)),
    enabled: month >= 1 && month <= 12,
  });
}

export function useDashboardTrend(month: number, year: number) {
  return useQuery({
    queryKey: attendanceKeys.dashboardTrend(month, year),
    queryFn: async () => mapTrendToChartData(await api.fetchDashboardTrend(month, year)),
    enabled: month >= 1 && month <= 12,
  });
}

export function useIntelligenceTrends(month: number, year: number) {
  return useQuery({
    queryKey: attendanceKeys.intelligenceTrends(month, year),
    queryFn: async () => {
      try {
        const raw = await api.fetchIntelligenceTrends({ month, year });
        const points = Array.isArray(raw) ? raw : unwrapList<IntelligenceTrendPointApi>(raw);
        return mapIntelligenceTrendsToChartData(points);
      } catch {
        return mapIntelligenceTrendsToChartData([]);
      }
    },
    enabled: month >= 1 && month <= 12,
    staleTime: 60_000,
  });
}

export function useIntelligenceDashboardKpis(date?: Date) {
  const dateStr = date ? format(date, 'yyyy-MM-dd') : undefined;
  return useQuery({
    queryKey: attendanceKeys.intelligenceDashboard(dateStr),
    queryFn: async () => {
      try {
        return mapIntelligenceDashboardResponse(
          await api.fetchIntelligenceDashboard(dateStr ? { date: dateStr } : undefined),
        );
      } catch {
        return mapIntelligenceDashboardResponse(undefined);
      }
    },
    staleTime: 60_000,
  });
}

export function useDepartmentInsights(
  month: number,
  year: number,
  departmentId?: string,
  search?: string,
) {
  return useQuery({
    queryKey: attendanceKeys.departmentInsights(month, year, departmentId, search),
    queryFn: async () => {
      try {
        const raw = await api.fetchDepartmentInsights({
          month,
          year,
          department_id: departmentId,
          search,
        });
        return mapDepartmentInsights(Array.isArray(raw) ? raw : unwrapList(raw));
      } catch {
        return mapDepartmentInsights([]);
      }
    },
    enabled: month >= 1 && month <= 12,
    staleTime: 60_000,
  });
}

export function useLateEntrySummary(month: number, year: number, departmentId?: string) {
  const periodStart = format(startOfMonth(new Date(year, month - 1, 1)), 'yyyy-MM-dd');
  const periodEnd = format(endOfMonth(new Date(year, month - 1, 1)), 'yyyy-MM-dd');
  return useQuery({
    queryKey: [...attendanceKeys.lateEntrySummary(periodStart, periodEnd), departmentId ?? 'all'],
    queryFn: async () => {
      try {
        return mapLateEntrySummary(
          await api.fetchLateEntrySummary({
            from_date: periodStart,
            to_date: periodEnd,
            department_id: departmentId,
          }),
        );
      } catch {
        return mapLateEntrySummary(undefined);
      }
    },
    enabled: month >= 1 && month <= 12,
    staleTime: 60_000,
  });
}

export function useMissingPunchSummary(date = new Date()) {
  const dateStr = format(date, 'yyyy-MM-dd');
  return useQuery({
    queryKey: attendanceKeys.missingPunchSummary(dateStr),
    queryFn: async () => {
      try {
        return mapMissingPunchSummary(await api.fetchMissingPunchSummary({ date: dateStr }));
      } catch {
        return mapMissingPunchSummary(undefined);
      }
    },
    staleTime: 60_000,
  });
}

export function useExceptionSummary(month: number, year: number) {
  const periodStart = format(startOfMonth(new Date(year, month - 1, 1)), 'yyyy-MM-dd');
  const periodEnd = format(endOfMonth(new Date(year, month - 1, 1)), 'yyyy-MM-dd');
  return useQuery({
    queryKey: attendanceKeys.exceptionSummary(periodStart, periodEnd),
    queryFn: async () => {
      try {
        return mapExceptionSummary(
          await api.fetchExceptionSummary({ from_date: periodStart, to_date: periodEnd }),
        );
      } catch {
        return mapExceptionSummary(undefined);
      }
    },
    enabled: month >= 1 && month <= 12,
    staleTime: 60_000,
  });
}

export function useDashboardWhosIn(month: number, year: number) {
  return useQuery({
    queryKey: attendanceKeys.dashboardWhosIn(month, year),
    queryFn: async () => mapDashboardWhosInToStats(await api.fetchDashboardWhosIn(month, year)),
  });
}

// ─── Who's In ────────────────────────────────────────────────────────────────

export function useWhoIsInSummary(
  date: Date,
  filters?: {
    search?: string;
    department_id?: string;
    team_id?: string;
    shift_id?: string;
  },
) {
  const dateStr = format(date, 'yyyy-MM-dd');
  const filterKey = JSON.stringify(filters ?? {});
  return useQuery({
    queryKey: attendanceKeys.whoIsInSummary(dateStr, filterKey),
    queryFn: async () =>
      mapWhoIsInSummaryToStats(
        unwrapAttendanceData(
          await api.fetchWhoIsInSummary({
            date: dateStr,
            search: filters?.search || undefined,
            department_id: filters?.department_id,
            team_id: filters?.team_id,
            shift_id: filters?.shift_id,
          }),
        ),
      ),
  });
}

export function useWhoIsInEmployees(
  date: Date,
  status: WhoIsInStatus,
  filters?: {
    search?: string;
    department_id?: string;
    team_id?: string;
    shift_id?: string;
  },
) {
  const dateStr = format(date, 'yyyy-MM-dd');
  const filterKey = JSON.stringify(filters ?? {});
  return useQuery({
    queryKey: [...attendanceKeys.whoIsInEmployees(dateStr, status, filters?.search, filters?.department_id), filterKey],
    queryFn: async () => {
      const res = unwrapAttendanceData(
        await api.fetchWhoIsInEmployees({
          date: dateStr,
          status,
          limit: 100,
          search: filters?.search || undefined,
          department_id: filters?.department_id,
          team_id: filters?.team_id,
          shift_id: filters?.shift_id,
        }),
      );
      return (res.employees ?? []).map((e) => mapWhoIsInEmployeeToDaily(e, dateStr));
    },
  });
}

// ─── Swipe Logs ──────────────────────────────────────────────────────────────

export function useSwipeLogs(
  fromDate?: Date,
  toDate?: Date,
  page = 1,
  filters?: {
    search?: string;
    department_id?: string;
    team_id?: string;
    punch_source?: string;
  },
) {
  const from = fromDate ? format(fromDate, 'yyyy-MM-dd') : undefined;
  const to = toDate ? format(toDate, 'yyyy-MM-dd') : undefined;
  const filterKey = JSON.stringify(filters ?? {});
  const { data: trackingModes = [] } = useActiveMasterRecords('AttendanceTrackingMode');
  const sourceLabels = useMemo(
    () =>
      Object.fromEntries(
        trackingModes.map((mode) => [
          String(mode.code ?? '').toUpperCase(),
          String(mode.label ?? mode.name ?? mode.code ?? ''),
        ]),
      ),
    [trackingModes],
  );

  return useQuery({
    queryKey: [...attendanceKeys.swipeLogs(from, to, page), filterKey, sourceLabels],
    queryFn: async () => {
      const res = await api.fetchSwipeLogs({
        ...(from ? { from_date: from } : {}),
        ...(to ? { to_date: to } : {}),
        limit: 500,
        page,
        employee_name: filters?.search || undefined,
        department_id: filters?.department_id,
        team_id: filters?.team_id,
        punch_source: filters?.punch_source && filters.punch_source !== 'all' ? filters.punch_source : undefined,
      });
      return unwrapList(res).map((row) => mapSwipeLogApi(row, sourceLabels));
    },
  });
}

export function useDeviceDistribution() {
  return useQuery({
    queryKey: attendanceKeys.deviceDistribution(),
    queryFn: async () => {
      const res = await api.fetchIntelligenceDeviceDistribution();
      const list = Array.isArray(res) ? res : (res as { results?: unknown[] }).results ?? [];
      return mapDeviceDistributionToHealth(
        list as Array<{ device_id?: number; device_code?: string; device_name?: string; punch_count?: number }>,
      );
    },
    staleTime: 60_000,
  });
}

export function useEmployeeDayDetail(employeeId: string | undefined, date: Date | undefined) {
  const dateStr = date ? format(date, 'yyyy-MM-dd') : '';
  return useQuery({
    queryKey: attendanceKeys.employeeDayDetail(employeeId ?? '', dateStr),
    queryFn: () => api.fetchEmployeeDayDetail(employeeId!, dateStr),
    enabled: !!employeeId && !!dateStr,
  });
}

export function useSwipeLiveSummary(options?: { enabled?: boolean; refetchInterval?: number | false }) {
  return useQuery({
    queryKey: attendanceKeys.swipeLiveSummary(),
    queryFn: async () => {
      try {
        return mapSwipeLiveSummaryToAnalytics(await api.fetchSwipeLogsLiveSummary());
      } catch {
        return mapIntelligenceToSwipeAnalytics(await api.fetchIntelligenceDashboard());
      }
    },
    enabled: options?.enabled !== false,
    refetchInterval: options?.refetchInterval || false,
    staleTime: 10_000,
  });
}

export function useCreateSwipeLog() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: api.createSwipeLog,
    onSuccess: () => invalidateAttendanceData(qc),
  });
}

export function useCreateManualPunch() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: api.createManualPunch,
    retry: false,
    onSuccess: () => invalidateAttendanceData(qc),
  });
}

export function useDeleteSwipeLog() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: api.deleteSwipeLog,
    onSuccess: () => invalidateAttendanceData(qc),
  });
}

// ─── Matrix ──────────────────────────────────────────────────────────────────

export function useMatrixGrid(
  year: number,
  month: number,
  page = 1,
  departmentId?: string,
  search?: string,
  teamId?: string,
) {
  return useQuery({
    queryKey: attendanceKeys.matrixGrid(year, month, page, departmentId, teamId, search),
    queryFn: async () => {
      const raw = await api.fetchMatrixGrid({
        year,
        month,
        page,
        page_size: 50,
        department_id: departmentId,
        team_id: teamId,
        search,
      });
      const grid = unwrapAttendanceData<MatrixGridApi>(raw);
      return {
        rows: mapMatrixGridToPageData(grid),
        meta: grid.meta,
      };
    },
    staleTime: 60_000,
    gcTime: 5 * 60_000,
    placeholderData: (previousData) => previousData,
  });
}

export function useMatrixSummary(
  year: number,
  month: number,
  departmentId?: string,
  search?: string,
  teamId?: string,
) {
  return useQuery({
    queryKey: attendanceKeys.matrixSummary(year, month, departmentId, teamId, search),
    queryFn: async () => {
      const raw = await api.fetchMatrixSummary({
        year,
        month,
        department_id: departmentId,
        team_id: teamId,
        search,
      });
      return unwrapAttendanceData<MatrixSummaryApi>(raw);
    },
    enabled: month >= 1 && month <= 12,
    staleTime: 60_000,
    gcTime: 5 * 60_000,
    placeholderData: (previousData) => previousData,
  });
}

export function useMatrixDepartments() {
  return useQuery({
    queryKey: attendanceKeys.matrixDepartments(),
    queryFn: async () => (await api.fetchMatrixDepartments()).departments ?? [],
    staleTime: 10 * 60_000,
  });
}

export function useMatrixLegend() {
  return useQuery({
    queryKey: attendanceKeys.matrixLegend(),
    queryFn: async () => (await api.fetchMatrixLegend()).legend ?? [],
    staleTime: 5 * 60 * 1000,
  });
}

export function useUpdateMatrixDayStatus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ employeeId, date, status_code }: { employeeId: string; date: string; status_code: string }) =>
      api.updateEmployeeDayStatus(employeeId, { date, status_code }),
    onSuccess: () => invalidateAttendanceData(qc),
  });
}

export function useImportMatrix() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: api.importMatrix,
    onSuccess: () => invalidateAttendanceData(qc),
  });
}

export function useExportMatrix() {
  return useMutation({
    mutationFn: api.exportMatrix,
  });
}

export function useMatrixLockStatus(year: number, month: number) {
  return useQuery({
    queryKey: attendanceKeys.matrixLockStatus(year, month),
    queryFn: () => api.fetchMatrixLockStatus(year, month),
    staleTime: 30_000,
  });
}

export function useLockMatrixAttendance() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ year, month }: { year: number; month: number }) =>
      api.lockMatrixAttendance(year, month),
    onSuccess: () => invalidateAttendanceData(qc),
  });
}

export function useUnlockMatrixAttendance() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ year, month }: { year: number; month: number }) =>
      api.unlockMatrixAttendance(year, month),
    onSuccess: () => invalidateAttendanceData(qc),
  });
}

// ─── Roster ──────────────────────────────────────────────────────────────────

export function useRosterCalendar(month: number, year: number, departmentId?: string, teamId?: string) {
  return useQuery({
    queryKey: attendanceKeys.rosterCalendar(year, month, departmentId, teamId),
    queryFn: async () => {
      const [data, masters] = await Promise.all([
        api.fetchRosterCalendarMonthly(month, year, departmentId, teamId),
        api.fetchShiftMasters().then((res) => unwrapList<ShiftMasterApi>(res)),
      ]);
      return { records: mapRosterCalendarToUi(data, masters), meta: data, masters };
    },
  });
}

export function usePublishRoster() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: api.publishRoster,
    onSuccess: () => invalidateAttendanceData(qc),
  });
}

export function useBulkShiftAssignment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: api.createBulkShiftAssignment,
    onSuccess: () => invalidateAttendanceData(qc),
  });
}

export function useRecurringShiftAssignments(params?: {
  status?: string;
  employee_id?: string;
  shift_id?: string;
  search?: string;
}) {
  const paramKey = JSON.stringify(params ?? {});
  return useQuery({
    queryKey: attendanceKeys.recurringAssignments(paramKey),
    queryFn: async () => {
      const res = await api.fetchRecurringShiftAssignments(params);
      return res.results ?? [];
    },
  });
}

export function useCreateRecurringShiftAssignment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: api.createRecurringShiftAssignment,
    onSuccess: () => invalidateAttendanceData(qc),
  });
}

export function useUpdateRecurringShiftAssignment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...body }: { id: string } & Parameters<typeof api.updateRecurringShiftAssignment>[1]) =>
      api.updateRecurringShiftAssignment(id, body),
    onSuccess: () => invalidateAttendanceData(qc),
  });
}

export function useStopRecurringShiftAssignment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: api.stopRecurringShiftAssignment,
    onSuccess: () => invalidateAttendanceData(qc),
  });
}

export function useRecurringShiftAssignmentHistory(id: string | undefined) {
  return useQuery({
    queryKey: [...attendanceKeys.all, 'recurring-assignment-history', id ?? ''],
    queryFn: async () => {
      if (!id) return [];
      const res = await api.fetchRecurringShiftAssignmentHistory(id);
      return res.results ?? [];
    },
    enabled: !!id,
  });
}

export function useShiftMasters() {
  return useQuery({
    queryKey: attendanceKeys.shiftMasters(),
    queryFn: async () => unwrapList(await api.fetchShiftMasters()),
  });
}

export function useShiftDefinitions(
  month?: number,
  year?: number,
  options?: { enabled?: boolean },
) {
  return useQuery({
    queryKey: [...attendanceKeys.shiftMasters(), 'definitions', year ?? '', month ?? ''],
    queryFn: async () => {
      const masters = unwrapList(await api.fetchShiftMasters());
      if (month != null && year != null) {
        const calendar = await api.fetchRosterCalendarMonthly(month, year);
        if (calendar.shift_options?.length) {
          return mapRosterShiftOptionsToDefinitions(calendar.shift_options);
        }
        return mapShiftMastersToDefinitions(masters);
      }
      return mapShiftMastersToDefinitions(masters);
    },
    enabled: options?.enabled !== false,
    staleTime: 5 * 60 * 1000,
  });
}

/** Prefer shift_options from loaded roster calendar to avoid a duplicate API call. */
export function resolveRosterShiftDefinitions(
  rosterMeta: RosterCalendarApi | undefined,
  fallback: ShiftDefinition[],
  masters?: ShiftMasterApi[],
): ShiftDefinition[] {
  if (rosterMeta?.shift_options?.length) {
    return enrichShiftDefinitionsFromMasters(
      mapRosterShiftOptionsToDefinitions(rosterMeta.shift_options),
      masters,
    );
  }
  return enrichShiftDefinitionsFromMasters(fallback, masters);
}

export function useMatrixCycleBounds(year: number, month: number) {
  return useQuery({
    queryKey: [...attendanceKeys.all, 'cycle-bounds', year, month],
    queryFn: () => api.fetchMatrixCycleBounds(year, month),
    enabled: month >= 1 && month <= 12,
  });
}

export function useCreateShiftAssignment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: api.createShiftAssignment,
    onSuccess: () => invalidateAttendanceData(qc),
  });
}

export function useUnpublishRoster() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: api.unpublishRoster,
    onSuccess: () => invalidateAttendanceData(qc),
  });
}

export function useExportRoster() {
  return useMutation({
    mutationFn: api.exportRosterFile,
  });
}

// ─── Requests ────────────────────────────────────────────────────────────────

export function useAttendanceRequests(params: {
  search?: string;
  request_type?: string;
  department?: string;
  status?: string;
  final_status?: string;
  date_from?: string;
  date_to?: string;
}) {
  const debouncedSearch = useDebouncedValue(params.search ?? '', 280);
  const queryParams = useMemo(
    () => ({
      ...params,
      search: debouncedSearch || undefined,
    }),
    [
      debouncedSearch,
      params.request_type,
      params.department,
      params.status,
      params.final_status,
      params.date_from,
      params.date_to,
    ],
  );
  const key = JSON.stringify(queryParams);
  return useQuery({
    queryKey: attendanceKeys.requests(key),
    queryFn: async () =>
      unwrapList<AttendanceRequestApi>(
        await api.fetchAttendanceRequests(queryParams),
      ).map(mapAttendanceRequestApi),
  });
}

export function useAttendanceRequestStats(params: {
  search?: string;
  request_type?: string;
  department?: string;
  status?: string;
  final_status?: string;
  date_from?: string;
  date_to?: string;
}) {
  const debouncedSearch = useDebouncedValue(params.search ?? '', 280);
  const queryParams = useMemo(
    () => ({
      ...params,
      search: debouncedSearch || undefined,
    }),
    [
      debouncedSearch,
      params.request_type,
      params.department,
      params.status,
      params.final_status,
      params.date_from,
      params.date_to,
    ],
  );
  const key = JSON.stringify(queryParams);
  return useQuery({
    queryKey: attendanceKeys.requestStats(key),
    queryFn: async () => mapRequestStats(await api.fetchAttendanceRequestStats(queryParams)),
  });
}

export function useAttendanceRequestWorkflow(id: string | null, enabled = true) {
  return useQuery({
    queryKey: attendanceKeys.requestWorkflow(id ?? ''),
    queryFn: async () => api.fetchAttendanceRequestWorkflow(id!),
    enabled: Boolean(id) && enabled,
  });
}

export function useApproveAttendanceRequest() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      comment,
      stage,
    }: {
      id: string;
      comment?: string;
      stage?: 'manager' | 'admin';
    }) => api.approveAttendanceRequest(id, comment, stage),
    onMutate: async ({ id }) => {
      // Cancel any outgoing refetches to avoid optimistic update being overwritten
      await qc.cancelQueries({ queryKey: attendanceKeys.all });
      
      // Snapshot the previous value for rollback
      const previousData = qc.getQueriesData({ queryKey: attendanceKeys.all });
      
      // Optimistically update the cache - update admin_status to "APPROVED"
      qc.setQueriesData(
        { queryKey: attendanceKeys.all },
        (old: any) => {
          if (!old || !Array.isArray(old)) return old;
          return old.map((item: any) => {
            if (item.rawId === id || item.id === id) {
              return {
                ...item,
                adminStatus: 'Approved',
                // If manager was already approved, mark as fully approved
                status: item.managerStatus === 'Approved' ? 'Fully Approved' : item.status
              };
            }
            return item;
          });
        }
      );
      
      return { previousData };
    },
    onError: (err, variables, context) => {
      // Rollback on error
      if (context?.previousData) {
        context.previousData.forEach(([queryKey, data]) => {
          qc.setQueryData(queryKey, data);
        });
      }
    },
    onSettled: () => invalidateAttendanceRequests(qc),
  });
}

export function useRejectAttendanceRequest() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      comment,
      stage,
    }: {
      id: string;
      comment?: string;
      stage?: 'manager' | 'admin';
    }) => api.rejectAttendanceRequest(id, comment, stage),
    onMutate: async ({ id }) => {
      // Cancel any outgoing refetches to avoid optimistic update being overwritten
      await qc.cancelQueries({ queryKey: attendanceKeys.all });
      
      // Snapshot the previous value for rollback
      const previousData = qc.getQueriesData({ queryKey: attendanceKeys.all });
      
      // Optimistically update the cache - update admin_status to "REJECTED"
      qc.setQueriesData(
        { queryKey: attendanceKeys.all },
        (old: any) => {
          if (!old || !Array.isArray(old)) return old;
          return old.map((item: any) => {
            if (item.rawId === id || item.id === id) {
              return {
                ...item,
                adminStatus: 'Rejected',
                status: 'Rejected'
              };
            }
            return item;
          });
        }
      );
      
      return { previousData };
    },
    onError: (err, variables, context) => {
      // Rollback on error
      if (context?.previousData) {
        context.previousData.forEach(([queryKey, data]) => {
          qc.setQueryData(queryKey, data);
        });
      }
    },
    onSettled: () => invalidateAttendanceRequests(qc),
  });
}

// ─── Shared filters & employees ───────────────────────────────────────────────

export function useAttendanceFilterOptions() {
  return useQuery({
    queryKey: attendanceKeys.filters(),
    queryFn: async () => {
      const [dashboardFilters, matrixDepts, requestDeptsRaw, requestTypesRaw] = await Promise.all([
        api.fetchDashboardFilters().catch(() => ({ departments: [], teams: [] })),
        api.fetchMatrixDepartments().catch(() => ({ departments: [] })),
        api.fetchRequestDepartments().catch(() => []),
        api.fetchRequestTypes().catch(() => []),
      ]);
      const requestDepts = unwrapList<{ id: string; name: string }>(requestDeptsRaw);
      const requestTypes = unwrapList<{ value: string; label: string }>(requestTypesRaw)
        .filter((t) => {
          const label = (t.label ?? '').toLowerCase().trim();
          const value = (t.value ?? '').toLowerCase().trim();

          // Remove only the "Half Day" request type.
          // Keep backend-driven values/labels for everything else.
          const isHalfDay =
            label === 'half day' ||
            value === 'half_day' ||
            value === 'half-day' ||
            value === 'halfday' ||
            value === 'half_day_request' ||
            value === 'half_day_attendance';

          return !isHalfDay;
        });

      const departments =
        dashboardFilters.departments?.length
          ? dashboardFilters.departments
          : matrixDepts.departments?.length
            ? matrixDepts.departments
            : requestDepts.map((d) => ({ id: d.id, name: d.name }));
      return {
        departments,
        teams: dashboardFilters.teams ?? [],
        requestTypes,
      };
    },
    staleTime: 5 * 60 * 1000,
  });
}

export function useAttendanceEmployees(search?: string) {
  return useQuery({
    queryKey: attendanceKeys.employees(search),
    queryFn: async () => unwrapList(await api.fetchAttendanceEmployees(search)),
  });
}

// ─── Audit Logs ──────────────────────────────────────────────────────────────

export function useAuditLogs(params: {
  from_date?: string;
  to_date?: string;
  table_name?: string;
  action?: string;
  changed_by?: string;
  action_source?: string;
  search?: string;
  page?: number;
  page_size?: number;
}) {
  const key = JSON.stringify(params);
  return useQuery({
    queryKey: attendanceKeys.auditLogs(key),
    queryFn: async () => {
      const res = await api.fetchAuditLogs(params);
      // Backend wraps response: { status, data: AuditLogListResponseApi }
      const wrapped = res as { data?: import('./apiTypes').AuditLogListResponseApi };
      return wrapped.data ?? (res as unknown as import('./apiTypes').AuditLogListResponseApi);
    },
    placeholderData: (prev) => prev,
    staleTime: 30_000,
  });
}

export function useExportAuditLogs() {
  return useMutation({
    mutationFn: api.exportAuditLogs,
  });
}
