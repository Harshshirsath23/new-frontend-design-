import { useCallback, useEffect, useState } from 'react';
import { format } from 'date-fns';
import {
  fetchAdminEmployeeAttendanceCalendar,
  fetchAdminEmployeeAttendanceSummary,
  fetchAdminEmployeePunchDetails,
} from '../modules/attendance/api';
import { unwrapAttendanceData } from '../modules/attendance/mappers';
import {
  mapCalendarDayToDaily,
  isPreJoiningCalendarDay,
  mapSummaryToMetrics,
} from '../modules/employee-attendance/mappers';
import type { AttendanceMetrics } from '../components/attendance/my-attendance/utils';
import type { DailyAttendance } from '../modules/attendance/types';
import type {
  AttendanceCalendarResponse,
  ManagerAttendanceSummaryResponse,
} from '../../api/managerAttendanceTypes';
import type { PunchDetailsResponse } from '../../api/employeeAttendanceClient';
import { AttendanceApiError } from '../../api/attendanceClient';

export interface UseAdminEmployeeAttendanceOptions {
  monthDate: Date;
  employeeId?: string;
  employeeName?: string;
  department?: string;
  designation?: string;
}

export function useAdminEmployeeAttendance({
  monthDate,
  employeeId = '',
  employeeName = 'Employee',
  department = '',
  designation = '',
}: UseAdminEmployeeAttendanceOptions) {
  const [records, setRecords] = useState<DailyAttendance[]>([]);
  const [metrics, setMetrics] = useState<AttendanceMetrics | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const monthKey = format(monthDate, 'yyyy-MM');

  const load = useCallback(async () => {
    if (!employeeId) {
      setRecords([]);
      setMetrics(null);
      setError(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const [calendarRaw, summaryRaw] = await Promise.all([
        fetchAdminEmployeeAttendanceCalendar(employeeId, monthKey),
        fetchAdminEmployeeAttendanceSummary(employeeId, monthKey),
      ]);

      const calendarData = unwrapAttendanceData<AttendanceCalendarResponse>(calendarRaw);
      const summaryData = unwrapAttendanceData<ManagerAttendanceSummaryResponse>(summaryRaw);

      const mapped = (calendarData.days ?? [])
        .filter((day) => !isPreJoiningCalendarDay(day))
        .map((day) =>
        mapCalendarDayToDaily(day, {
          employeeId,
          employeeName,
          department,
          designation,
        }),
      );
      setRecords(mapped);
      setMetrics(mapSummaryToMetrics(summaryData, mapped));
    } catch (err) {
      const message =
        err instanceof AttendanceApiError
          ? err.message
          : 'Failed to load employee attendance. Please try again.';
      setError(message);
      setRecords([]);
      setMetrics(null);
    } finally {
      setLoading(false);
    }
  }, [monthKey, employeeId, employeeName, department, designation]);

  useEffect(() => {
    void load();
  }, [load]);

  const fetchPunchDetails = useCallback(
    async (date: string): Promise<PunchDetailsResponse> => {
      const raw = await fetchAdminEmployeePunchDetails(employeeId, date);
      return unwrapAttendanceData<PunchDetailsResponse>(raw);
    },
    [employeeId],
  );

  return {
    records,
    metrics,
    loading,
    error,
    reload: load,
    monthKey,
    fetchPunchDetails,
  };
}
