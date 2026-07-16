import React, { createContext, useContext, useState } from "react";
import { clearAuthStorage, loginWithBackend, type LoginResponse } from "../../api/authClient";
import { fetchAuthMe } from "../../api/securityApi";
import { useAuthStore } from "../../store/authStore";
import { PERMISSIONS } from "../../constants/permissions";
import { enrichUserWithMockRoleFlags } from "../modules/resignation/resignationRoleUtils";

export type UserRole = "admin" | "manager" | "employee";

export interface AuthUser {
  id?: number;
  email: string;
  role?: UserRole;
  name?: string;
  initials?: string;
  avatar?: string;
  employeeId?: string;
  companyId?: string;
  employeeCode?: string;
  /** Mock/API-ready: true when user is a reporting manager */
  isManager?: boolean;
  /** Mock/API-ready: this user's own manager employee id */
  managerId?: string;
}

interface AuthContextType {
  user: AuthUser | null;
  token?: string | null;
  login: (
    empcode: string,
    password: string,
    role?: UserRole
  ) => Promise<{
    success: boolean;
    message?: string;
  }>;
  logout: () => void;
  isAuthenticated: boolean;
  loading: boolean;
  updateUserAvatar: (avatar: string | undefined) => void;
}

const AuthContext = createContext<AuthContextType | null>(null);

function readStoredUser(): AuthUser | null {
  const raw = localStorage.getItem("hrms_user");
  if (!raw) return null;

  try {
    const parsed = JSON.parse(raw) as AuthUser;
    return enrichUserWithMockRoleFlags(parsed, parsed.employeeCode);
  } catch {
    localStorage.removeItem("hrms_user");
    return null;
  }
}

function decodeJwtPayload(token: string): Record<string, unknown> {
  try {
    const payload = token.split(".")[1];
    if (!payload) return {};
    const base64 = payload.replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(
      base64.length + ((4 - (base64.length % 4)) % 4),
      "="
    );
    return JSON.parse(atob(padded)) as Record<string, unknown>;
  } catch {
    return {};
  }
}

function stringClaim(
  claims: Record<string, unknown>,
  key: string
): string | undefined {
  const value = claims[key];
  return typeof value === "string" && value.trim() ? value : undefined;
}

function initialsFromName(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "??";
  return parts
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

/** Backend RBAC codes → portal role (aligned with HRMS-api security seeds) */
const ADMIN_ROLE_CODES = new Set([
  "ADMIN",
  "SUPER_ADMIN",
  "SYSTEM_ADMIN",
  "TENANT_SUPER_ADMIN",
  "HR_ADMIN",
  "PAYROLL_ADMIN",
  "ATTENDANCE_ADMIN",
  "LEAVE_ADMIN",
  "HR",
  "HR_EXECUTIVE",
]);

const MANAGER_ROLE_CODES = new Set([
  "MANAGER",
  "HR_MANAGER",
  "REPORTING_MANAGER",
]);

const EMPLOYEE_ROLE_CODES = new Set(["EMPLOYEE"]);

const MANAGER_INDICATOR_PERMISSIONS = [
  PERMISSIONS.LEAVE.APPROVE,
  PERMISSIONS.LEAVE.VIEW_TEAM,
  PERMISSIONS.ATTENDANCE.VIEW_TEAM,
];

const ADMIN_INDICATOR_PERMISSIONS = [
  PERMISSIONS.EMPLOYEE.CREATE,
  PERMISSIONS.LEAVE.MANAGE_POLICY,
  PERMISSIONS.ADMIN.ASSIGN_ROLE,
];

function isManagerRoleCode(code: string): boolean {
  const normalized = code.toUpperCase();
  if (MANAGER_ROLE_CODES.has(normalized)) return true;
  return normalized.endsWith("_MANAGER");
}

function isAdminRoleCode(code: string): boolean {
  const normalized = code.toUpperCase();
  if (ADMIN_ROLE_CODES.has(normalized)) return true;
  return normalized.endsWith("_ADMIN") || normalized === "ADMIN";
}

function pickPortalRoleFromPermissions(permissions: string[]): UserRole | null {
  if (permissions.some((p) => ADMIN_INDICATOR_PERMISSIONS.includes(p))) return "admin";
  if (permissions.some((p) => MANAGER_INDICATOR_PERMISSIONS.includes(p))) return "manager";
  return null;
}

function hasOnlyEmployeeRoleCodes(codes: string[]): boolean {
  if (!codes.length) return false;
  return codes.every((c) => EMPLOYEE_ROLE_CODES.has(c));
}

function pickPortalRole(
  codes: string[],
  permissions: string[] = [],
  scope?: string | null,
): UserRole | null {
  if (codes.some((c) => isAdminRoleCode(c))) return "admin";
  if (codes.some((c) => isManagerRoleCode(c))) return "manager";
  if (hasOnlyEmployeeRoleCodes(codes)) return "employee";

  if (permissions.length) {
    const fromPermissions = pickPortalRoleFromPermissions(permissions);
    if (fromPermissions) return fromPermissions;
  }

  const normalizedScope = scope?.trim().toLowerCase();
  if (normalizedScope === "admin" || normalizedScope === "manager") {
    return normalizedScope;
  }

  if (codes.some((c) => EMPLOYEE_ROLE_CODES.has(c))) return "employee";
  if (normalizedScope === "employee") return "employee";

  return null;
}

function normalizeRoleCodes(raw: unknown): string[] {
  if (!raw) return [];
  if (Array.isArray(raw)) {
    return raw
      .map((item) => {
        if (typeof item === "string") return item.toUpperCase();
        if (item && typeof item === "object") {
          const row = item as { role_code?: string; code?: string };
          return String(row.role_code ?? row.code ?? "").toUpperCase();
        }
        return "";
      })
      .filter(Boolean);
  }
  if (typeof raw === "string") return [raw.toUpperCase()];
  return [];
}
function resolveBackendRole(data: LoginResponse): UserRole | null {
  try {
    const claims = decodeJwtPayload(data.access);

    if (claims.is_platform_user === true || claims.is_superuser === true) {
      return "admin";
    }

    if (claims.is_super_admin === true || claims.is_staff === true) {
      return "admin";
    }

    const jwtRoles = normalizeRoleCodes(claims.roles);
    const jwtPermissions = Array.isArray(claims.permissions)
      ? (claims.permissions as string[])
      : [];
    const jwtScope = typeof claims.scope === "string" ? claims.scope : null;

    const fromJwt = pickPortalRole(jwtRoles, jwtPermissions, jwtScope);
    if (fromJwt) return fromJwt;

    const userType = String(
      claims.user_type ?? (data as LoginResponse & { user_type?: string }).user_type ?? "",
    ).toUpperCase();

    if (userType.includes("ADMIN") || userType === "HR") return "admin";
    if (userType.includes("MANAGER")) return "manager";
    if (userType.includes("EMPLOYEE")) return "employee";

    const body = data as LoginResponse & {
      roles?: unknown;
      role?: string;
      role_code?: string;
    };

    const responseRoles = normalizeRoleCodes(body.roles);
    const fromBody = pickPortalRole(responseRoles, jwtPermissions, jwtScope);
    if (fromBody) return fromBody;

    const singleRole = String(body.role_code ?? body.role ?? "").toUpperCase();
    if (singleRole) {
      const picked = pickPortalRole([singleRole], jwtPermissions, jwtScope);
      if (picked) return picked;
    }

    const fromPermissions = pickPortalRoleFromPermissions(jwtPermissions);
    if (fromPermissions) return fromPermissions;

    // Fallback: a token that belongs to a tenant employee profile (carries an
    // employee id/code) but has no elevated admin/manager role is an employee.
    // This keeps employees with a missing/unrecognised role code able to sign in.
    const profile = (data as any).user ?? {};
    if (
      claims.employee_id ||
      claims.employee_code ||
      profile.employee_id ||
      profile.employee_code
    ) {
      return "employee";
    }

    return null;
  } catch (error) {
    console.error("Role resolution failed:", error);
    return null;
  }
}

function syncRbacFromToken(accessToken: string) {

  const claims = decodeJwtPayload(accessToken);

  const permissions = Array.isArray(claims.permissions)

    ? (claims.permissions as string[])

    : [];

  const roleSlugs = (

    Array.isArray(claims.role_slugs)

      ? claims.role_slugs

      : Array.isArray(claims.roles)

        ? claims.roles

        : []

  )

    .map((r) => String(r).toUpperCase())

    .filter(Boolean);

  const scope =

    typeof claims.scope === "string" && claims.scope.trim()

      ? claims.scope

      : null;

  const isSuperAdmin =

    claims.is_super_admin === true ||

    permissions.includes("*") ||

    roleSlugs.includes("SUPER_ADMIN");

  useAuthStore.getState().setAuth({

    permissions,

    roleSlugs,

    scope: scope as "admin" | "manager" | "employee" | null,

    isSuperAdmin,

    // JWT claims are provisional until /my-permissions succeeds
    permissionsLoaded: false,

  });

}


async function refreshAuthFromServer(): Promise<{
  roleSlugs: string[];
  scope: string | null;
  permissions: string[];
  employeeId?: string | number;
} | null> {

  try {

    const me = await fetchAuthMe();

    const sourceRoles = Array.isArray(me.role_slugs)

      ? me.role_slugs

      : Array.isArray(me.roles)

        ? me.roles

        : [];

    const roleSlugs = sourceRoles.map((r: string) => String(r).toUpperCase());

    useAuthStore.getState().setAuth({

      employeeId: me.employee_id,

      permissions: me.permissions ?? [],

      roleSlugs,

      scope: (me.scope as "admin" | "manager" | "employee" | null) ?? null,

      isSuperAdmin:

        Boolean(me.is_super_admin) ||

        (me.permissions ?? []).includes("*") ||

        roleSlugs.includes("SUPER_ADMIN"),

      permissionsLoaded: true,

    });

    return {
      roleSlugs,
      scope: me.scope ?? null,
      permissions: me.permissions ?? [],
      employeeId: me.employee_id,
    };

  } catch {

    // JWT claims remain the fallback when /auth/me/ is unavailable.
    useAuthStore.setState({ permissionsLoaded: true });
    return null;

  }

}


function buildAuthUser(
  data: LoginResponse,
  empcode: string,
  role: UserRole,
): AuthUser {
  const profile = (data as any).user;
  const name = (profile?.full_name as string | undefined)?.trim() || (profile?.email as string | undefined) || empcode;

  return {
    email: (profile?.email as string) ?? empcode,
    role,
    name,
    initials: initialsFromName(name),
    employeeId: (profile?.employee_id as string | undefined) ?? (profile?.employee_code as string | undefined),
    companyId: (profile?.company_id as string | undefined),
    employeeCode: profile?.employee_code,
  };
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(() => {
    try {
      const token = localStorage.getItem("hrms_access_token");
      const stored = localStorage.getItem("hrms_user");
      if (!token || !stored) return null;
      syncRbacFromToken(token);
      return JSON.parse(stored) as AuthUser;
    } catch {
      return null;
    }
  });

  const [loading, setLoading] = useState(() => {
    try {
      return !!localStorage.getItem("hrms_access_token");
    } catch {
      return false;
    }
  });

  const updateUserAvatar = React.useCallback((avatar: string | undefined) => {
    setUser((prev) => {
      if (!prev) return prev;
      const next = { ...prev, avatar: avatar || undefined };
      localStorage.setItem("hrms_user", JSON.stringify(next));
      return next;
    });
  }, []);

  React.useEffect(() => {
    const token = localStorage.getItem("hrms_access_token");
    if (!token) {
      setLoading(false);
      return;
    }

    let cancelled = false;
    void refreshAuthFromServer()
      .then((rbac) => {
        if (cancelled) return;

        // A newer login may have replaced the token while this request was in flight.
        // Never wipe that fresher session.
        const currentToken = localStorage.getItem("hrms_access_token");
        if (!currentToken || currentToken !== token) return;

        if (!rbac) {
          // Keep JWT-derived RBAC when /my-permissions is unavailable.
          // Only drop the session if the token itself disappeared (e.g. 401 refresh failed).
          if (!localStorage.getItem("hrms_access_token")) {
            useAuthStore.getState().clearAuth();
            setUser(null);
          }
          return;
        }

        const refreshedRole = pickPortalRole(
          rbac.roleSlugs,
          rbac.permissions,
          rbac.scope,
        );
        setUser((current) => {
          if (!current) return current;
          const next = enrichUserWithMockRoleFlags(
            {
              ...current,
              ...(refreshedRole ? { role: refreshedRole } : {}),
              ...(rbac.employeeId != null ? { employeeId: String(rbac.employeeId) } : {}),
            },
            current.employeeCode
          );
          localStorage.setItem("hrms_user", JSON.stringify(next));
          return next;
        });
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const login = async (empcode: string, password: string, role?: UserRole) => {
    const result = await loginWithBackend(empcode, password);

    if (!result.success || !result.data) {
      return { success: false, message: result.message ?? "Login failed." };
    }

    const data = result.data;
    let backendRole = resolveBackendRole(data);

    if (!backendRole) {
      clearAuthStorage();
      return {
        success: false,
        message:
          "Unable to determine your role from the login response. Ensure your account has an assigned role (e.g. HR Admin, Manager, or Employee).",
      };
    }

    if (role && backendRole !== role) {
      clearAuthStorage();
      return {
        success: false,
        message: `This account is signed in as ${backendRole.charAt(0).toUpperCase()}${backendRole.slice(1)}, not ${role.charAt(0).toUpperCase()}${role.slice(1)}. Select the matching portal tab and try again.`,
      };
    }

    localStorage.setItem("hrms_access_token", data.access);
    localStorage.setItem("hrms_refresh_token", data.refresh);
    syncRbacFromToken(data.access);

    // Prefer server RBAC, but never fail login if /my-permissions is down —
    // JWT claims already seeded the auth store above.
    let refreshedRbac: Awaited<ReturnType<typeof refreshAuthFromServer>> = null;
    try {
      refreshedRbac = await refreshAuthFromServer();
    } catch {
      useAuthStore.setState({ permissionsLoaded: true });
    }

    const refreshedRole = refreshedRbac
      ? pickPortalRole(
        refreshedRbac.roleSlugs,
        refreshedRbac.permissions,
        refreshedRbac.scope,
      )
      : null;
    if (refreshedRole) {
      backendRole = refreshedRole;
    } else {
      // Ensure portal gates are not stuck waiting on permissionsLoaded.
      useAuthStore.setState({ permissionsLoaded: true });
    }

    const userData = enrichUserWithMockRoleFlags(
      buildAuthUser(data, empcode.trim().toUpperCase(), backendRole ?? (role ?? "employee")),
      empcode.trim().toUpperCase()
    );
    if (refreshedRbac?.employeeId != null) {
      userData.employeeId = String(refreshedRbac.employeeId);
    }
    if (userData.companyId) {
      localStorage.setItem("hrms_company_id", userData.companyId);
    }

    // Re-assert tokens in case a concurrent 401 interceptor cleared them.
    localStorage.setItem("hrms_access_token", data.access);
    localStorage.setItem("hrms_refresh_token", data.refresh);
    setUser(userData);
    localStorage.setItem("hrms_user", JSON.stringify(userData));
    setLoading(false);
    return { success: true };
  };

  const logout = () => {
    setUser(null);
    useAuthStore.getState().clearAuth();
    clearAuthStorage();
  };

  const isAuthenticated = !!user && !!localStorage.getItem("hrms_access_token");

  return (
    <AuthContext.Provider value={{ user, login, logout, isAuthenticated, loading, updateUserAvatar }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used inside AuthProvider");
  }

  return context;
}
