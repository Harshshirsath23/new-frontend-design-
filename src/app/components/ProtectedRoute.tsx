import type { ReactNode } from "react";
import { Navigate } from "react-router";
import { usePermission } from "@/hooks/usePermission";

interface ProtectedRouteProps {
  permission?: string;
  anyOf?: string[];
  allOf?: string[];
  redirectTo?: string;
  children: ReactNode;
}

export function ProtectedRoute({
  permission,
  anyOf,
  allOf,
  redirectTo = "/unauthorized",
  children,
}: ProtectedRouteProps) {
  const {
    isSuperAdmin,
    hasPermission,
    hasAnyPermission,
    hasAllPermissions,
    permissionsLoaded,
    permissions,
    roleSlugs,
  } = usePermission();

  const hasProvisionalAccess =
    isSuperAdmin || permissions.length > 0 || roleSlugs.length > 0;

  if (!permissionsLoaded && !hasProvisionalAccess) {
    return (
      <div className="page-content-skeleton p-6 md:p-8" aria-hidden>
        <div className="page-content-skeleton__header" />
      </div>
    );
  }

  if (isSuperAdmin) return <>{children}</>;

  let allowed = true;
  if (permission) allowed = hasPermission(permission);
  else if (anyOf?.length) allowed = hasAnyPermission(anyOf);
  else if (allOf?.length) allowed = hasAllPermissions(allOf);

  return allowed ? <>{children}</> : <Navigate to={redirectTo} replace />;
}
