import { useAuthStore } from "@/store/authStore";

export function usePermission() {
  const {
    hasPermission,
    hasAnyPermission,
    hasAllPermissions,
    permissions,
    roleSlugs,
    scope,
    isSuperAdmin,
    permissionsLoaded,
    refreshPermissions,
  } = useAuthStore();

  return {
    hasPermission,
    hasAnyPermission,
    hasAllPermissions,
    permissions,
    roleSlugs,
    scope,
    isSuperAdmin,
    permissionsLoaded,
    refreshPermissions,
  };
}

export function useIsSuperAdmin(): boolean {
  return useAuthStore((s) => s.isSuperAdmin);
}
