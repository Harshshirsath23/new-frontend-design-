import { useMemo } from "react";
import { useAuthStore } from "@/store/authStore";

export function usePermissions() {
  const permissions = useAuthStore((state) => state.permissions);
  const hasPermission = useAuthStore((state) => state.hasPermission);
  const hasAnyPermission = useAuthStore((state) => state.hasAnyPermission);
  const hasAllPermissions = useAuthStore((state) => state.hasAllPermissions);

  return useMemo(
    () => ({
      permissions,
      hasPermission,
      hasAnyPermission,
      hasAllPermissions,
      can: (action: string, resource: string) =>
        hasPermission(`${resource}.${action}`) ||
        hasPermission(`${resource}.view_${resource}`),
    }),
    [permissions, hasPermission, hasAnyPermission, hasAllPermissions]
  );
}
