import { useQuery } from '@tanstack/react-query';
import api from '../api/client';

export type EmployeeDropdownOption = {
  id: string;
  name: string;
  employeeNumber: string;
};

async function fetchEmployeeDropdown(): Promise<EmployeeDropdownOption[]> {
  const res = await api.get('/admin/employees/dropdown/');
  const body = res.data as { data?: EmployeeDropdownOption[] } | EmployeeDropdownOption[];
  const rows = Array.isArray(body) ? body : (body.data ?? []);
  return rows.map((row) => ({
    id: String(row.id ?? ''),
    name: String(row.name ?? ''),
    employeeNumber: String(row.employeeNumber ?? ''),
  }));
}

/** Active employees for reporting-manager and similar pickers. */
export function useEmployeeDropdown(excludeEmployeeId?: string) {
  return useQuery({
    queryKey: ['employee-dropdown', excludeEmployeeId ?? ''],
    queryFn: fetchEmployeeDropdown,
    staleTime: 5 * 60_000,
    select: (rows) =>
      rows
        .filter((row) => row.id && row.id !== excludeEmployeeId)
        .map((row) => ({
          value: row.id,
          label: `${row.name} (${row.employeeNumber})`,
        })),
  });
}
