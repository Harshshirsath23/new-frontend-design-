import { useCallback, useEffect, useMemo, useState } from 'react';
import { format } from 'date-fns';
import {
  EmployeeAttendanceApiError,
  fetchEmployeeAttendanceAnalytics,
  fetchEmployeeAttendanceList,
  fetchEmployeeAttendanceSummary,
  fetchEmployeeDashboard,
  fetchEmployeeTodayStatus,
  type AttendanceAnalyticsResponse,
  type ClockStatusResponse,
  type EmployeeDashboardApiResponse,
} from '../../api/employeeAttendanceClient';
import type { ManagerAttendanceSummaryResponse } from '../../api/managerAttendanceTypes';
import { resolveAttendanceSubjectId } from '../modules/employee-attendance/attendanceSubjectId';
import {
  mapAnalyticsToWeeklyHours,
  mapDashboardRecentRows,
  mapDashboardWeeklyHours,
  mapListToRecentRows,
  mapTodayToPanel,
  type RecentAttendanceRow,
  type TodayPanelData,
} from '../modules/employee-attendance/dashboardMappers';

const TODAY_POLL_MS = 30_000;

export interface UseEmployeeDashboardOptions {
  employeeId?: string | number | null;
  enabled?: boolean;
}

export interface EmployeeDashboardState {
  today: ClockStatusResponse | null;
  todayPanel: TodayPanelData;
  summary: ManagerAttendanceSummaryResponse | null;
  analytics: AttendanceAnalyticsResponse | null;
  weeklyHours: Array<{ day: string; hours: number }>;
  recentAttendance: RecentAttendanceRow[];
  loading: boolean;
  error: string | null;
  partialErrors: string[];
  reload: () => Promise<void>;
  monthKey: string;
}

function pickWeeklyHours(
  analytics: AttendanceAnalyticsResponse | null,
  dashboard: EmployeeDashboardApiResponse | null,
): Array<{ day: string; hours: number }> {
  const fromAnalytics = mapAnalyticsToWeeklyHours(analytics);
  const hasAnalyticsData = fromAnalytics.some((row) => row.hours > 0);
  if (hasAnalyticsData) return fromAnalytics;

  const fromDashboard = mapDashboardWeeklyHours(dashboard?.weekly_hours ?? []);
  if (fromDashboard.length) return fromDashboard;

  return fromAnalytics;
}

function pickRecentAttendance(
  listRecords: RecentAttendanceRow[],
  dashboard: EmployeeDashboardApiResponse | null,
): RecentAttendanceRow[] {
  if (listRecords.length) return listRecords;
  return mapDashboardRecentRows(dashboard?.recent_attendance ?? []);
}

export function useEmployeeDashboard({
  employeeId,
  enabled = true,
}: UseEmployeeDashboardOptions = {}): EmployeeDashboardState {
  const [today, setToday] = useState<ClockStatusResponse | null>(null);
  const [summary, setSummary] = useState<ManagerAttendanceSummaryResponse | null>(null);
  const [analytics, setAnalytics] = useState<AttendanceAnalyticsResponse | null>(null);
  const [dashboardBundle, setDashboardBundle] = useState<EmployeeDashboardApiResponse | null>(null);
  const [recentAttendance, setRecentAttendance] = useState<RecentAttendanceRow[]>([]);
  const [weeklyHours, setWeeklyHours] = useState<Array<{ day: string; hours: number }>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [partialErrors, setPartialErrors] = useState<string[]>([]);
  const [liveNow, setLiveNow] = useState(() => new Date());

  const monthKey = format(new Date(), 'yyyy-MM');
  const subjectId = resolveAttendanceSubjectId(employeeId);

  const load = useCallback(async () => {
    if (!enabled) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    setPartialErrors([]);

    const failures: string[] = [];

    const results = await Promise.allSettled([
      fetchEmployeeTodayStatus(),
      fetchEmployeeAttendanceSummary(monthKey, subjectId),
      fetchEmployeeAttendanceAnalytics(monthKey, subjectId),
      fetchEmployeeAttendanceList({
        month: monthKey,
        page: 1,
        per_page: 10,
        sort: 'date_desc',
        ...(subjectId ? { employee_id: subjectId } : {}),
      }),
      fetchEmployeeDashboard(),
    ]);

    const [todayResult, summaryResult, analyticsResult, listResult, dashboardResult] = results;

    let nextToday: ClockStatusResponse | null = null;
    let nextSummary: ManagerAttendanceSummaryResponse | null = null;
    let nextAnalytics: AttendanceAnalyticsResponse | null = null;
    let nextDashboard: EmployeeDashboardApiResponse | null = null;
    let nextRecent: RecentAttendanceRow[] = [];

    if (todayResult.status === 'fulfilled') {
      nextToday = todayResult.value;
    } else {
      failures.push(
        todayResult.reason instanceof EmployeeAttendanceApiError
          ? `Today: ${todayResult.reason.message}`
          : 'Today status could not be loaded.',
      );
    }

    if (summaryResult.status === 'fulfilled') {
      nextSummary = summaryResult.value;
    } else {
      failures.push(
        summaryResult.reason instanceof EmployeeAttendanceApiError
          ? `Summary: ${summaryResult.reason.message}`
          : 'Monthly summary could not be loaded.',
      );
    }

    if (analyticsResult.status === 'fulfilled') {
      nextAnalytics = analyticsResult.value;
    } else {
      failures.push(
        analyticsResult.reason instanceof EmployeeAttendanceApiError
          ? `Analytics: ${analyticsResult.reason.message}`
          : 'Analytics could not be loaded.',
      );
    }

    if (listResult.status === 'fulfilled') {
      nextRecent = mapListToRecentRows(listResult.value.records ?? []);
    } else {
      failures.push(
        listResult.reason instanceof EmployeeAttendanceApiError
          ? `History: ${listResult.reason.message}`
          : 'Recent attendance could not be loaded.',
      );
    }

    if (dashboardResult.status === 'fulfilled') {
      nextDashboard = dashboardResult.value;
    } else {
      failures.push(
        dashboardResult.reason instanceof EmployeeAttendanceApiError
          ? `Dashboard: ${dashboardResult.reason.message}`
          : 'Dashboard bundle could not be loaded.',
      );
    }

    setToday(nextToday);
    setSummary(nextSummary);
    setAnalytics(nextAnalytics);
    setDashboardBundle(nextDashboard);
    setRecentAttendance(pickRecentAttendance(nextRecent, nextDashboard));
    setWeeklyHours(pickWeeklyHours(nextAnalytics, nextDashboard));
    setPartialErrors(failures);

    const hasCoreData = Boolean(nextToday || nextSummary || nextAnalytics || nextRecent.length || nextDashboard);
    setError(hasCoreData ? null : failures[0] ?? 'Failed to load dashboard data. Please try again.');
    setLoading(false);
  }, [enabled, monthKey, subjectId]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!enabled) return undefined;

    const refreshToday = () => {
      void fetchEmployeeTodayStatus()
        .then((data) => setToday(data))
        .catch(() => {
          // Keep the last known today snapshot during background refresh failures.
        });
    };

    const interval = window.setInterval(refreshToday, TODAY_POLL_MS);
    return () => window.clearInterval(interval);
  }, [enabled]);

  useEffect(() => {
    if (!enabled) return undefined;

    const checkedIn = Boolean(
      today?.is_currently_in || (today?.first_in && !today?.last_out),
    );
    if (!checkedIn) return undefined;

    const tick = window.setInterval(() => setLiveNow(new Date()), 1000);
    return () => window.clearInterval(tick);
  }, [enabled, today?.first_in, today?.is_currently_in, today?.last_out]);

  const todayPanel = useMemo(() => mapTodayToPanel(today, liveNow), [today, liveNow]);

  return {
    today,
    todayPanel,
    summary,
    analytics,
    weeklyHours,
    recentAttendance,
    loading,
    error,
    partialErrors,
    reload: load,
    monthKey,
  };
}
