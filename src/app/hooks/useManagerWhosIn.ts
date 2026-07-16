import { useQuery } from '@tanstack/react-query';
import { format } from 'date-fns';
import {
  exportManagerWhoIsInFile,
  fetchManagerWhoIsInEmployees,
  fetchManagerWhoIsInSummary,
} from '../../api/managerAttendanceClient';
import {
  mapWhoIsInEmployeeToDaily,
  mapWhoIsInSummaryToStats,
  unwrapAttendanceData,
} from '../modules/attendance/mappers';
import type { WhoIsInEmployeeApi, WhoIsInStatus } from '../modules/attendance/apiTypes';

export const managerWhosInKeys = {
  all: ['manager-whos-in'] as const,
  summary: (date: string, filterKey: string) =>
    [...managerWhosInKeys.all, 'summary', date, filterKey] as const,
  employees: (date: string, status: WhoIsInStatus, filterKey: string) =>
    [...managerWhosInKeys.all, 'employees', date, status, filterKey] as const,
};

type WhosInFilterParams = {
  search?: string;
  department_id?: string;
  team_id?: string;
  shift_id?: string;
};

export function useManagerWhoIsInSummary(date: Date, filters?: WhosInFilterParams) {
  const dateStr = format(date, 'yyyy-MM-dd');
  const filterKey = JSON.stringify(filters ?? {});
  return useQuery({
    queryKey: managerWhosInKeys.summary(dateStr, filterKey),
    queryFn: async () =>
      mapWhoIsInSummaryToStats(
        unwrapAttendanceData(
          await fetchManagerWhoIsInSummary({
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

export function useManagerWhoIsInEmployees(
  date: Date,
  status: WhoIsInStatus,
  filters?: WhosInFilterParams,
) {
  const dateStr = format(date, 'yyyy-MM-dd');
  const filterKey = JSON.stringify(filters ?? {});
  return useQuery({
    queryKey: managerWhosInKeys.employees(dateStr, status, filterKey),
    queryFn: async () => {
      const res = unwrapAttendanceData<{ employees?: WhoIsInEmployeeApi[] }>(
        await fetchManagerWhoIsInEmployees({
          date: dateStr,
          status,
          limit: 100,
          search: filters?.search || undefined,
          department_id: filters?.department_id,
          team_id: filters?.team_id,
          shift_id: filters?.shift_id,
        }),
      );
      return (res.employees ?? []).map((employee: WhoIsInEmployeeApi) =>
        mapWhoIsInEmployeeToDaily(employee, dateStr),
      );
    },
  });
}

export { exportManagerWhoIsInFile };
