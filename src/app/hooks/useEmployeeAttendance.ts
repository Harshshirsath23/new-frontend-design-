import { useCallback, useEffect, useState } from 'react';
import { format } from 'date-fns';
import {
  EmployeeAttendanceApiError,
  fetchEmployeeAttendanceCalendar,
  fetchEmployeeAttendanceSummary,
  fetchEmployeePunchDetails,
  fetchEmployeeRegularizationHistory,
  submitEmployeeRegularization,
  deleteEmployeeRegularization,
  fetchRegularizationDetail,
  approveRegularizationAsManager,
  rejectRegularizationAsManager,
  approveRegularizationAsAdmin,
  rejectRegularizationAsAdmin,
  type PunchDetailsResponse,
  type RegularizationBulkPayload,
  type RegularizationDetailRecord,
} from '../../api/employeeAttendanceClient';
import {
  mapCalendarDayToDaily,
  isPreJoiningCalendarDay,
  mapRegularizationHistoryToRequest,
  mapSummaryToMetrics,
  isRegularizationPendingApproval,
} from '../modules/employee-attendance/mappers';
import { resolveAttendanceSubjectId } from '../modules/employee-attendance/attendanceSubjectId';
import type { AttendanceMetrics } from '../components/attendance/my-attendance/utils';
import type { AttendanceRequest, DailyAttendance } from '../modules/attendance/types';

export interface UseEmployeeAttendanceOptions {
  monthDate: Date;
  employeeId?: string;
  employeeName?: string;
  department?: string;
  designation?: string;
}

export function useEmployeeAttendance({
  monthDate,
  employeeId = '',
  employeeName = 'Me',
  department = '',
  designation = '',
}: UseEmployeeAttendanceOptions) {
  const [records, setRecords] = useState<DailyAttendance[]>([]);
  const [regularizationRequests, setRegularizationRequests] = useState<AttendanceRequest[]>([]);
  const [metrics, setMetrics] = useState<AttendanceMetrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const monthKey = format(monthDate, 'yyyy-MM');
  const subjectId = resolveAttendanceSubjectId(employeeId);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [calendarData, summaryData, historyData] = await Promise.all([
        fetchEmployeeAttendanceCalendar(monthKey, subjectId),
        fetchEmployeeAttendanceSummary(monthKey, subjectId),
        fetchEmployeeRegularizationHistory(subjectId ? { employee_id: subjectId } : {}),
      ]);

      const pendingDates = new Set(
        historyData.records
          .filter((r) => isRegularizationPendingApproval(r.status))
          .map((r) => r.date)
      );

      const fullyApprovedDates = new Set(
        historyData.records
          .filter((r) => {
            const s = r.status.toUpperCase();
            return s === 'APPROVED' || s === 'FULLY_APPROVED';
          })
          .map((r) => r.date)
      );

      const mapped = (calendarData.days ?? [])
        .filter((day) => !isPreJoiningCalendarDay(day))
        .map((day) => {
        const daily = mapCalendarDayToDaily(day, {
          employeeId,
          employeeName,
          department,
          designation,
        });
        return {
          ...daily,
          approvalPending: pendingDates.has(daily.date),
          isFullyRegularized: fullyApprovedDates.has(daily.date),
        };
      });
      setRecords(mapped);
      setMetrics(mapSummaryToMetrics(summaryData, mapped));
      setRegularizationRequests(
        historyData.records.map((record) =>
          mapRegularizationHistoryToRequest(record, employeeId, employeeName),
        ),
      );
    } catch (err) {
      const message =
        err instanceof EmployeeAttendanceApiError
          ? err.message
          : 'Failed to load attendance. Please try again.';
      setError(message);
      setRecords([]);
      setRegularizationRequests([]);
      setMetrics(null);
    } finally {
      setLoading(false);
    }
  }, [monthKey, subjectId, employeeName, department, designation]);

  useEffect(() => {
    void load();
  }, [load]);

  const fetchPunchDetails = useCallback(async (date: string): Promise<PunchDetailsResponse> => {
    return fetchEmployeePunchDetails(date, subjectId);
  }, [subjectId]);

  const submitRegularization = useCallback(
    async (payload: RegularizationBulkPayload) => {
      await submitEmployeeRegularization(payload);
      await load();
    },
    [load],
  );

  const deleteRegularization = useCallback(
    async (id: string) => {
      // Optimistic update: immediately remove the request from the UI
      setRegularizationRequests(prev => prev.filter(request => request.id !== id));
      
      try {
        await deleteEmployeeRegularization(id);
        // After successful delete, refresh data to ensure consistency
        await load();
      } catch (error) {
        // If delete fails, reload data to restore correct state
        await load();
        throw error; // Re-throw so the UI can handle the error
      }
    },
    [load],
  );

  const getRegularizationDetail = useCallback(async (id: string): Promise<RegularizationDetailRecord> => {
    return fetchRegularizationDetail(id);
  }, []);

  const approveRegularizationManager = useCallback(
    async (id: string, comments?: string) => {
      await approveRegularizationAsManager(id, comments);
      await load();
    },
    [load],
  );

  const rejectRegularizationManager = useCallback(
    async (id: string, comments?: string) => {
      await rejectRegularizationAsManager(id, comments);
      await load();
    },
    [load],
  );

  const approveRegularizationAdm = useCallback(
    async (id: string, comments?: string) => {
      await approveRegularizationAsAdmin(id, comments);
      await load();
    },
    [load],
  );

  const rejectRegularizationAdm = useCallback(
    async (id: string, comments?: string) => {
      await rejectRegularizationAsAdmin(id, comments);
      await load();
    },
    [load],
  );

  return {
    records,
    regularizationRequests,
    metrics,
    loading,
    error,
    reload: load,
    monthKey,
    fetchPunchDetails,
    submitRegularization,
    deleteRegularization,
    getRegularizationDetail,
    approveRegularizationManager,
    rejectRegularizationManager,
    approveRegularizationAdm,
    rejectRegularizationAdm,
  };
}
