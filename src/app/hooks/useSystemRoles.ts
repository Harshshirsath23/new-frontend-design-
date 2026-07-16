import { useQuery } from "@tanstack/react-query";
import { fetchSystemRoles } from "@/api/securityApi";
import { usePermission } from "@/hooks/usePermission";
import { PERMISSIONS } from "@/constants/permissions";

/** Role dropdown options for employee forms */
export function useSystemRoleOptions() {
  return useQuery({
    queryKey: ["security", "rbac", "roles"],
    queryFn: () => fetchSystemRoles(),
    staleTime: 5 * 60 * 1000,
    select: (data) =>
      data.map((r) => ({
        v: r.code,
        l: r.label || r.code,
      })),
  });
}

export function useSystemRoles() {
  const { hasPermission, hasAnyPermission, isSuperAdmin } = usePermission();

  return {
    isSuperAdmin,
    canApproveLeave: hasPermission(PERMISSIONS.LEAVE.APPROVE),
    canRejectLeave: hasPermission(PERMISSIONS.LEAVE.REJECT),
    canManageLeavePolicy: hasPermission(PERMISSIONS.LEAVE.MANAGE_POLICY),
    canManageLeaveType: hasAnyPermission([
      PERMISSIONS.LEAVE.CREATE_TYPE,
      PERMISSIONS.LEAVE.UPDATE_TYPE,
    ]),
    canViewTeamLeave: hasPermission(PERMISSIONS.LEAVE.VIEW_TEAM),
    canManageEmployees: hasPermission(PERMISSIONS.EMPLOYEE.EDIT),
    canViewAllEmployees: hasPermission(PERMISSIONS.EMPLOYEE.VIEW_ALL),
    canViewTeam: hasPermission(PERMISSIONS.EMPLOYEE.VIEW_TEAM),
    canViewAllAttendance: hasPermission(PERMISSIONS.ATTENDANCE.VIEW),
    canViewTeamAttendance: hasPermission(PERMISSIONS.ATTENDANCE.VIEW_TEAM),
    canManageRoles: hasPermission(PERMISSIONS.ADMIN.MANAGE_ROLES),
    canAssignRoles: hasPermission(PERMISSIONS.ADMIN.ASSIGN_ROLE),
    canViewPayroll: hasPermission(PERMISSIONS.PAYROLL.VIEW),
    canManagePayroll: hasPermission(PERMISSIONS.PAYROLL.MANAGE),
    canManageSettings: hasPermission(PERMISSIONS.ADMIN.MANAGE_SETTINGS),
    canViewAuditLog: hasAnyPermission([
      PERMISSIONS.ADMIN.VIEW_AUDIT,
      PERMISSIONS.EMPLOYEE.VIEW_AUDIT,
    ]),
  };
}
