import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../app/context/AuthContext';
import type { Employee } from '../app/components/employees/mockData';
import {
  fetchFullEmployeeProfile,
  type EmployeePortal,
} from '../api/employeeModuleApi';

export function employeeProfileQueryKey(portal: EmployeePortal, employeeId: string) {
  return ['employee-module-profile', portal, employeeId] as const;
}

/** Self-service profile (employee / manager My Profile). */
export function useMyEmployeeModuleProfile() {
  const { user } = useAuth();
  // Always use employee portal for ESS to avoid 404s on admin endpoints when viewing own profile
  const portal: EmployeePortal = 'employee';
  const employeeId = user?.employeeId ?? user?.employeeCode ?? user?.email ?? 'self';

  return useQuery({
    queryKey: employeeProfileQueryKey(portal, employeeId),
    queryFn: async () => fetchFullEmployeeProfile(portal, employeeId),
    enabled: Boolean(user),
    staleTime: 0,
    refetchOnWindowFocus: true,
    refetchOnMount: "always",
  });
}

/** Admin employee information page by UUID. */
export function useAdminEmployeeModuleProfile(employeeId: string | undefined) {
  return useQuery({
    queryKey: employeeProfileQueryKey('admin', employeeId ?? ''),
    queryFn: async () => fetchFullEmployeeProfile('admin', employeeId!),
    enabled: Boolean(employeeId),
    staleTime: 30_000,
  });
}

/** Update cached profile without refetching (use after bank/statutory PATCH). */
export function updateEmployeeModuleProfileCache(
  qc: ReturnType<typeof useQueryClient>,
  portal: EmployeePortal,
  employeeId: string,
  merged: Employee,
) {
  qc.setQueryData(employeeProfileQueryKey(portal, employeeId), merged);
}

export function useInvalidateEmployeeProfile() {
  const qc = useQueryClient();
  return (portal: EmployeePortal, employeeId: string, merged?: Employee) => {
    const portals: EmployeePortal[] = ['admin', 'employee', 'manager'];
    if (merged) {
      for (const targetPortal of portals) {
        updateEmployeeModuleProfileCache(qc, targetPortal, employeeId, merged);
      }
      return;
    }
    for (const targetPortal of portals) {
      qc.invalidateQueries({ queryKey: employeeProfileQueryKey(targetPortal, employeeId), refetchType: 'active' });
    }
  };
}

export type { Employee };
