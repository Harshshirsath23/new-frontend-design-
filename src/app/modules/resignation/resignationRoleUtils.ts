import type { AuthUser } from "../../context/AuthContext";
import { getMockUserProfile } from "./mockUserProfiles";

export function normalizeEmployeeId(id: string): string {
  return id.replace(/-/g, "").toUpperCase();
}

/** Whether the user can see the Team Resignations tab */
export function canViewTeamResignations(user: AuthUser | null): boolean {
  if (!user) return false;
  if (user.role === "manager" || user.role === "admin") return true;
  if (user.isManager === true) return true;
  return false;
}

/** Enrich auth user with mock role flags (API-ready — backend will replace this) */
export function enrichUserWithMockRoleFlags(
  user: AuthUser,
  empcode?: string
): AuthUser {
  const mock = getMockUserProfile(
    empcode ?? user.employeeCode,
    user.employeeId
  );

  const isManager =
    user.role === "manager" ||
    user.role === "admin" ||
    mock?.isManager === true;

  return {
    ...user,
    isManager,
    managerId: mock?.managerId ?? user.managerId,
    employeeId: mock?.employeeId ?? user.employeeId,
    employeeCode: user.employeeCode ?? empcode,
    name: user.name ?? mock?.displayName,
  };
}

export function getManagerFilterIds(user: AuthUser | null): string[] {
  if (!user) return [];
  const ids = new Set<string>();
  if (user.employeeId) ids.add(normalizeEmployeeId(user.employeeId));
  if (user.employeeCode) ids.add(normalizeEmployeeId(user.employeeCode));
  if (user.managerId) ids.add(normalizeEmployeeId(user.managerId));
  const mock = getMockUserProfile(user.employeeCode, user.employeeId);
  if (mock?.employeeId) ids.add(normalizeEmployeeId(mock.employeeId));
  return Array.from(ids);
}

export function canViewSuperAdminRequests(user: AuthUser | null): boolean {
  if (!user) return false;
  return user.role === "admin";
}

export function resignationBasePath(pathname: string): string {
  if (pathname.startsWith("/manager")) return "/manager/resignation";
  if (pathname.startsWith("/admin")) return "/admin/resignation";
  return "/employee/resignation";
}
