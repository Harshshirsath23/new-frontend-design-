import type { ReactNode } from "react";
import { usePermission } from "@/hooks/usePermission";

interface PermissionGateProps {
  permission?: string;
  anyOf?: string[];
  allOf?: string[];
  fallback?: ReactNode;
  children: ReactNode;
}

export function PermissionGate({
  permission,
  anyOf,
  allOf,
  fallback = null,
  children,
}: PermissionGateProps) {
  const { isSuperAdmin, hasPermission, hasAnyPermission, hasAllPermissions } = usePermission();

  if (isSuperAdmin) return <>{children}</>;

  let allowed = true;
  if (permission) allowed = hasPermission(permission);
  else if (anyOf?.length) allowed = hasAnyPermission(anyOf);
  else if (allOf?.length) allowed = hasAllPermissions(allOf);

  return allowed ? <>{children}</> : <>{fallback}</>;
}
