import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as securityApi from "@/api/securityApi";
import { useAuthStore } from "@/store/authStore";

export function useRoles() {
  return useQuery({
    queryKey: ["roles"],
    queryFn: securityApi.getRoles,
    staleTime: 5 * 60 * 1000,
  });
}

export function useRole(id: string | undefined) {
  return useQuery({
    queryKey: ["role", id],
    queryFn: () => securityApi.getRole(id!),
    enabled: Boolean(id),
  });
}

export function usePermissionGroups(module?: string) {
  return useQuery({
    queryKey: ["permission-groups", module ?? "all"],
    queryFn: () => securityApi.getPermissionGroups(module),
    staleTime: 5 * 60 * 1000,
  });
}

export function useRolePermissionGroups(roleId: string | undefined) {
  return useQuery({
    queryKey: ["role-permission-groups", roleId],
    queryFn: () => securityApi.getRolePermissionGroups(roleId!),
    enabled: Boolean(roleId),
  });
}

export function useSetRolePermissionGroups() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ roleId, groupIds }: { roleId: string; groupIds: string[] }) =>
      securityApi.setRolePermissionGroups(roleId, groupIds),
    onSuccess: (_, { roleId }) => {
      qc.invalidateQueries({ queryKey: ["role-permission-groups", roleId] });
      qc.invalidateQueries({ queryKey: ["roles"] });
    },
  });
}

export function useToggleRolePermissionGroup() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      roleId,
      groupId,
      action,
    }: {
      roleId: string;
      groupId: string;
      action: "add" | "remove";
    }) => securityApi.toggleRolePermissionGroup(roleId, groupId, action),
    onSuccess: (_, { roleId }) => {
      qc.invalidateQueries({ queryKey: ["role-permission-groups", roleId] });
    },
  });
}

export function useRoleAssignments(employeeId?: number, roleId?: string) {
  return useQuery({
    queryKey: ["role-assignments", employeeId, roleId],
    queryFn: () =>
      securityApi.getRoleAssignments({
        employee_id: employeeId,
        role_id: roleId,
      }),
  });
}

export function useAssignRole() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: securityApi.assignRole,
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["role-assignments"] });
      await useAuthStore.getState().refreshPermissions();
    },
  });
}

export function useRemoveRoleAssignment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: securityApi.removeRoleAssignment,
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["role-assignments"] });
      await useAuthStore.getState().refreshPermissions();
    },
  });
}

export function useRBACAuditLog(params: { role_id?: string; employee_id?: number }) {
  return useQuery({
    queryKey: ["rbac-audit", params],
    queryFn: () => securityApi.getRBACauditLog(params),
    enabled: Boolean(params.role_id || params.employee_id),
  });
}

export function usePermissionsCatalog(module?: string) {
  return useQuery({
    queryKey: ["permissions-catalog", module ?? "all"],
    queryFn: () => securityApi.getPermissions(module),
    staleTime: 10 * 60 * 1000,
  });
}
