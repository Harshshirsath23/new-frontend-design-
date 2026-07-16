import { create } from "zustand";
import { persist } from "zustand/middleware";
import api from "@/api/client";
import type { AuthMeResponse } from "@/types/rbac";

export type AuthScope = "admin" | "manager" | "employee" | null;

export interface AuthPayload {
  accessToken?: string | null;
  refreshToken?: string | null;
  employeeId?: number | string | null;
  permissions: string[];
  roleSlugs: string[];
  scope: AuthScope;
  isSuperAdmin?: boolean;
  /** When false, JWT/bootstrap claims are provisional until /my-permissions succeeds. */
  permissionsLoaded?: boolean;
}

interface AuthState {
  accessToken: string | null;
  refreshToken: string | null;
  employeeId: number | string | null;
  permissions: string[];
  roleSlugs: string[];
  scope: AuthScope;
  isSuperAdmin: boolean;
  permissionsLoaded: boolean;

  setAuth: (data: AuthPayload) => void;
  clearAuth: () => void;
  refreshPermissions: () => Promise<void>;

  hasPermission: (permission: string) => boolean;
  hasAnyPermission: (permissions: string[]) => boolean;
  hasAllPermissions: (permissions: string[]) => boolean;
}

function resolveIsSuperAdmin(
  permissions: string[],
  roleSlugs: string[],
  explicit?: boolean,
): boolean {
  if (explicit === true) return true;
  if (permissions.includes("*")) return true;
  return roleSlugs.some(
    (role) => String(role).toUpperCase() === "SUPER_ADMIN",
  );
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      accessToken: null,
      refreshToken: null,
      employeeId: null,
      permissions: [],
      roleSlugs: [],
      scope: null,
      isSuperAdmin: false,
      permissionsLoaded: false,

      setAuth: (data) => {
        const isSuperAdmin = resolveIsSuperAdmin(
          data.permissions,
          data.roleSlugs,
          data.isSuperAdmin,
        );
        set({
          accessToken: data.accessToken ?? get().accessToken,
          refreshToken: data.refreshToken ?? get().refreshToken,
          employeeId: data.employeeId ?? get().employeeId,
          permissions: data.permissions,
          roleSlugs: data.roleSlugs,
          scope: data.scope,
          isSuperAdmin,
          permissionsLoaded: data.permissionsLoaded ?? true,
        });
      },

      clearAuth: () =>
        set({
          accessToken: null,
          refreshToken: null,
          employeeId: null,
          permissions: [],
          roleSlugs: [],
          scope: null,
          isSuperAdmin: false,
          permissionsLoaded: false,
        }),

      refreshPermissions: async () => {
        const res = await api.get<AuthMeResponse & { roles?: string[] }>(
          "/security/access/my-permissions/",
        );
        const data = res.data;
        const roleSlugs = data.role_slugs ?? data.roles ?? [];
        const isSuperAdmin = resolveIsSuperAdmin(
          data.permissions,
          roleSlugs,
          data.is_super_admin,
        );
        set({
          employeeId: data.employee_id,
          permissions: data.permissions,
          roleSlugs,
          scope: (data.scope as AuthScope) ?? null,
          isSuperAdmin,
          permissionsLoaded: true,
        });
      },

      hasPermission: (permission) => {
        const state = get();
        if (state.isSuperAdmin) return true;
        if (state.permissions.includes("*")) return true;
        return state.permissions.includes(permission);
      },

      hasAnyPermission: (perms) => {
        const state = get();
        if (state.isSuperAdmin || state.permissions.includes("*")) return true;
        return perms.some((p) => state.permissions.includes(p));
      },

      hasAllPermissions: (perms) => {
        const state = get();
        if (state.isSuperAdmin || state.permissions.includes("*")) return true;
        return perms.every((p) => state.permissions.includes(p));
      },
    }),
    {
      name: "hrms-rbac-storage",
      partialize: (state) => ({
        accessToken: state.accessToken,
        refreshToken: state.refreshToken,
        employeeId: state.employeeId,
        permissions: state.permissions,
        roleSlugs: state.roleSlugs,
        scope: state.scope,
        isSuperAdmin: state.isSuperAdmin,
        // permissionsLoaded intentionally omitted — always re-fetch on boot
      }),
    },
  ),
);
