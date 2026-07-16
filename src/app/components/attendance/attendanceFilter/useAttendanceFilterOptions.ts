import { useMemo } from "react";
import { useOrganizationDepartments, useOrganizationTeams } from "@hooks/useEmployees";
import { useShiftDefinitions } from "../../../modules/attendance/hooks";
import type { AttendanceFilterOptions } from "./types";
import { getMonthYear } from "./utils";
import type { AttendanceCommonFilterValues } from "./types";

type TeamRow = { id: string; name: string; department_id?: string };

export function useAttendanceModuleFilterOptions(
  filters?: AttendanceCommonFilterValues,
): AttendanceFilterOptions {
  const { data: allDepartments = [] } = useOrganizationDepartments();
  const { data: allTeams = [] } = useOrganizationTeams();
  const { month, year } = filters
    ? getMonthYear(filters)
    : { month: new Date().getMonth() + 1, year: new Date().getFullYear() };
  const { data: shifts = [] } = useShiftDefinitions(month, year);

  const departments = useMemo(
    () => allDepartments.map((d) => ({ id: d.id, name: d.name })),
    [allDepartments],
  );

  const teams = useMemo(() => {
    const mapped: TeamRow[] = allTeams.map((t) => ({
      id: t.id,
      name: t.name,
      department_id: (t as TeamRow).department_id,
    }));
    const deptId = filters?.department;
    const scoped =
      deptId && deptId !== "all"
        ? mapped.filter((t) => t.department_id === deptId)
        : mapped;
    return scoped.map(({ id, name }) => ({ id, name }));
  }, [allTeams, filters?.department]);

  return useMemo(
    () => ({
      departments,
      teams,
      locations: [],
      shifts: shifts.map((s) => ({ id: s.id, code: s.code, name: s.name })),
    }),
    [departments, teams, shifts],
  );
}
