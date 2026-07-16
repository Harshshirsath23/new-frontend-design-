import api from "./client";
import type {
  AuthMeResponse,
  EmployeeRoleAssignment,
  Permission,
  PermissionGroup,
  RBACAuditLog,
  Role,
} from "@/types/rbac";

export type {
  Role,
  Permission,
  PermissionGroup,
  EmployeeRoleAssignment,
  RBACAuditLog,
  AuthMeResponse,
};

/** @deprecated use Role */
export type SystemRole = Role;

/** @deprecated use Permission */
export type PermissionRecord = Permission;

/** @deprecated use PermissionGroup */
export type PermissionGroupRecord = PermissionGroup;

export const getRoles = async (): Promise<Role[]> => {
  const res = await api.get<Role[]>("/security/rbac/roles/");
  return res.data;
};

export const getRole = async (id: string): Promise<Role> => {
  const res = await api.get<Role>(`/security/rbac/roles/${id}/`);
  return res.data;
};

export const createRole = async (data: {
  code: string;
  label: string;
  description?: string;
  scope_type?: string;
}): Promise<Role> => {
  const res = await api.post<Role>("/security/rbac/roles/", data);
  return res.data;
};

export const updateRole = async (
  id: string,
  data: Partial<{ label: string; description: string; scope_type: string }>,
): Promise<Role> => {
  const res = await api.patch<Role>(`/security/rbac/roles/${id}/`, data);
  return res.data;
};

export const deleteRole = async (id: string): Promise<void> => {
  await api.delete(`/security/rbac/roles/${id}/`);
};

export const getPermissions = async (module?: string): Promise<Permission[]> => {
  const res = await api.get<Permission[]>("/security/rbac/permissions/", {
    params: module ? { module } : undefined,
  });
  return res.data;
};

export const getPermissionGroups = async (module?: string): Promise<PermissionGroup[]> => {
  const res = await api.get<PermissionGroup[]>("/security/rbac/permission-groups/", {
    params: module ? { module } : undefined,
  });
  return res.data;
};

export const getPermissionGroup = async (id: string): Promise<PermissionGroup> => {
  const res = await api.get<PermissionGroup>(`/security/rbac/permission-groups/${id}/`);
  return res.data;
};

export const getRolePermissionGroups = async (roleId: string): Promise<PermissionGroup[]> => {
  const res = await api.get<PermissionGroup[]>(
    `/security/rbac/roles/${roleId}/permission-groups/`,
  );
  return res.data;
};

export const setRolePermissionGroups = async (
  roleId: string,
  groupIds: string[],
): Promise<{ status: string; group_ids: string[] }> => {
  const res = await api.post<{ status: string; group_ids: string[] }>(
    `/security/rbac/roles/${roleId}/permission-groups/set/`,
    { group_ids: groupIds },
  );
  return res.data;
};

export const toggleRolePermissionGroup = async (
  roleId: string,
  groupId: string,
  action: "add" | "remove",
): Promise<{ status: string }> => {
  const method = action === "add" ? "post" : "delete";
  const res = await api.request<{ status: string }>({
    method,
    url: `/security/rbac/roles/${roleId}/permission-groups/toggle/`,
    data: { group_id: groupId },
  });
  return res.data;
};

export const getRoleAssignments = async (params?: {
  employee_id?: number | string;
  role_id?: string;
}): Promise<EmployeeRoleAssignment[]> => {
  const res = await api.get<EmployeeRoleAssignment[]>(
    "/security/assignments/role-assignments/",
    { params },
  );
  return res.data;
};

export const assignRole = async (payload: {
  employee_id: string;
  role_id: string;
  effective_from: string;
  scope_type?: string;
}): Promise<EmployeeRoleAssignment> => {
  const res = await api.post<EmployeeRoleAssignment>(
    "/security/assignments/role-assignments/",
    payload,
  );
  return res.data;
};

export const removeRoleAssignment = async (assignmentId: string): Promise<void> => {
  await api.delete(`/security/assignments/role-assignments/${assignmentId}/`);
};

export const getRBACauditLog = async (params: {
  role_id?: string;
  employee_id?: number | string;
}): Promise<RBACAuditLog[]> => {
  const res = await api.get<RBACAuditLog[]>("/security/audit/audit-logs/", { params });
  return res.data;
};

export const fetchAuthMe = async (): Promise<AuthMeResponse> => {
  const res = await api.get<AuthMeResponse>(
    "/security/access/my-permissions/"
  );

  return res.data;
};

// Legacy aliases
export const fetchSystemRoles = getRoles;
export const fetchPermissions = getPermissions;
export const fetchPermissionGroups = getPermissionGroups;
export const fetchRolePermissionGroups = getRolePermissionGroups;
export const fetchEmployeeRoleAssignments = getRoleAssignments;
export const assignEmployeeRole = async (
  employeeId: number | string,
  payload: { role_id: string; effective_from: string },
) =>
  assignRole({
    employee_id: String(employeeId),
    role_id: payload.role_id,
    effective_from: payload.effective_from,
  });
export const removeEmployeeRole = async (employeeId: number | string, roleId: string) => {
  const assignments = await getRoleAssignments({ employee_id: employeeId });
  const match = assignments.find((a) => a.role_id === roleId && a.is_active);
  if (match) await removeRoleAssignment(match.id);
};
export const fetchEmployeeRoles = async (employeeId: number | string) =>
  getRoleAssignments({ employee_id: employeeId });
