import { useCallback, useEffect, useState } from 'react';
import { format } from 'date-fns';
import {
  fetchTeamMemberCalendar,
  fetchTeamMemberPunchDetails,
  fetchTeamMemberSummary,
  ManagerAttendanceApiError,
} from '../../api/managerAttendanceClient';
import {
  mapCalendarDayToDaily,
  isPreJoiningCalendarDay,
  mapSummaryToMetrics,
} from '../modules/employee-attendance/mappers';
import type { AttendanceMetrics } from '../components/attendance/my-attendance/utils';
import type { DailyAttendance } from '../modules/attendance/types';
import type {
  ManagerAttendanceSummaryResponse,
} from '../../api/managerAttendanceTypes';
import type { PunchDetailsResponse } from '../../api/employeeAttendanceClient';

export interface UseManagerEmployeeAttendanceOptions {
  monthDate: Date;
  employeeId?: string;
  employeeName?: string;
  department?: string;
  designation?: string;
}

export function useManagerEmployeeAttendance({
  monthDate,
  employeeId = '',
  employeeName = 'Employee',
  department = '',
  designation = '',
}: UseManagerEmployeeAttendanceOptions) {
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
      const [calendarData, summaryData] = await Promise.all([
        fetchTeamMemberCalendar(employeeId, monthKey),
        fetchTeamMemberSummary(employeeId, monthKey),
      ]);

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
      setMetrics(mapSummaryToMetrics(summaryData as ManagerAttendanceSummaryResponse, mapped));
    } catch (err) {
      const message =
        err instanceof ManagerAttendanceApiError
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
      return fetchTeamMemberPunchDetails(employeeId, date);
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
