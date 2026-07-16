import { useCallback, useEffect, useState } from 'react';
import { AttendanceApiError } from '../../api/attendanceClient';
import { fetchAdminCompanyAttendance } from '../modules/attendance/api';
import type { TeamAttendanceMember } from '../../api/managerAttendanceTypes';
import {
  mapTeamMemberToTodayRecord,
  teamMemberAvatar,
  teamMemberDisplayId,
  teamStatusLabel,
} from '../modules/manager-attendance/mappers';
import type { DailyAttendance } from '../modules/attendance/types';

export interface CompanyEmployeeViewModel {
  id: string;
  displayId: string;
  name: string;
  department: string;
  designation: string;
  avatar: string;
  today?: DailyAttendance;
  raw: TeamAttendanceMember;
}

export function useAdminCompanyAttendance() {
  const [members, setMembers] = useState<CompanyEmployeeViewModel[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const employees = await fetchAdminCompanyAttendance();
      if (!Array.isArray(employees)) {
        throw new Error('Invalid company attendance response.');
      }
      setMembers(
        employees.map((member) => ({
          id: String(member.id),
          displayId: teamMemberDisplayId(member),
          name: member.name,
          department: member.department ?? '—',
          designation: member.role,
          avatar: teamMemberAvatar(member),
          today: mapTeamMemberToTodayRecord(member),
          raw: member,
        })),
      );
    } catch (err) {
      const message =
        err instanceof AttendanceApiError
          ? err.message
          : 'Failed to load company attendance.';
      setError(message);
      setMembers([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return { members, loading, error, reload: load, teamStatusLabel };
}
