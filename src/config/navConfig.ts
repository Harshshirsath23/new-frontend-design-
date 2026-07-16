import type { LucideIcon } from "lucide-react";
import {
  LayoutDashboard,
  Building,
  Users,
  Clock,
  CalendarDays,
  FileText,
  FileSignature,
  Mail,
  ShieldCheck,
  Settings2,
  UserCog,
  UserCheck,
  CheckCircle2,
  BarChart3,
  LogOut,
  ScrollText,
  SlidersHorizontal,
} from "lucide-react";
import { PERMISSIONS, type PermissionCode } from "@/constants/permissions";
 
export type NavItemConfig = {
  key: string;
  label: string;
  path: string;
  icon: LucideIcon;
  /** Omit = always visible. Show if user has any of these permissions. */
  anyOf?: PermissionCode[];
  children?: NavItemConfig[];
};
 
/**
 * Admin console sidebar.
 * Nested Administration children are flattened into the sidebar list by AdminLayout.
 *
 * Payroll: add here when the module ships
 * (see plan §9 — payroll uses PERMISSIONS.PAYROLL.VIEW).
 */
export const ADMIN_NAV_CONFIG: NavItemConfig[] = [
  {
    key: "dashboard",
    label: "Dashboard",
    path: "/admin/dashboard",
    icon: LayoutDashboard,
  },
  {
    key: "employees",
    label: "Employees",
    path: "/admin/employees",
    icon: Users,
    anyOf: [PERMISSIONS.EMPLOYEE.VIEW_ALL],
  },
  {
    key: "attendance",
    label: "Attendance",
    path: "/admin/attendance",
    icon: Clock,
    anyOf: [PERMISSIONS.ATTENDANCE.VIEW],
  },
  {
    key: "leave",
    label: "Leave",
    path: "/admin/leave",
    icon: CalendarDays,
    anyOf: [PERMISSIONS.LEAVE.VIEW],
  },
  {
    key: "documents",
    label: "Documents",
    path: "/admin/documents",
    icon: FileText,
    anyOf: [PERMISSIONS.DOCUMENTS.VIEW],
  },
  {
    key: "letters-policies",
    label: "Letters & Policies",
    path: "/admin/letters-policies/generate-letter",
    icon: FileSignature,
    // Matches the route gate in routes.tsx; super admin bypasses anyOf.
    anyOf: [PERMISSIONS.EMPLOYEE.MANAGE_DOCUMENTS],
  },
  {
    key: "communication-center",
    label: "Communication",
    path: "/admin/communication-center/bulletin-board",
    icon: Mail,
    // communication.* codes are not seeded yet, so today this is effectively
    // super-admin-only (bypass); other roles gain it once the codes ship.
    anyOf: [PERMISSIONS.COMMUNICATION.VIEW_BULLETIN],
  },
  {
    key: "administration",
    label: "Administration",
    path: "/admin/roles",
    icon: ShieldCheck,
    anyOf: [
      PERMISSIONS.ADMIN.MANAGE_ROLES,
      PERMISSIONS.ADMIN.MANAGE_PERMISSIONS,
      PERMISSIONS.ADMIN.ASSIGN_ROLE,
    ],
    children: [
      {
        key: "roles",
        label: "Roles",
        path: "/admin/roles",
        icon: ShieldCheck,
        anyOf: [PERMISSIONS.ADMIN.MANAGE_ROLES],
      },
      {
        key: "permissions",
        label: "Permissions",
        path: "/admin/permissions",
        icon: ShieldCheck,
        anyOf: [PERMISSIONS.ADMIN.MANAGE_PERMISSIONS],
      },
      {
        key: "role-assignments",
        label: "Role Assignments",
        path: "/admin/role-assignments",
        icon: UserCog,
        anyOf: [PERMISSIONS.ADMIN.ASSIGN_ROLE],
      },
    ],
  },
  {
    key: "application-setup",
    label: "Application Setup",
    path: "/admin/application-setup",
    icon: SlidersHorizontal,
    anyOf: [PERMISSIONS.EMPLOYEE.VIEW_ALL],
  },
  {
    key: "settings",
    label: "Settings",
    path: "/admin/settings",
    icon: Settings2,
    anyOf: [PERMISSIONS.ADMIN.MANAGE_SETTINGS],
  },
  {
    key: "profile-requests",
    label: "Profile Requests",
    path: "/admin/profile-requests",
    icon: FileText,
    anyOf: [
      PERMISSIONS.EMPLOYEE.MANAGE_CHANGE_REQUEST,
      PERMISSIONS.EMPLOYEE.VIEW_AUDIT,
      PERMISSIONS.ADMIN.VIEW_AUDIT,
    ],
  },
  {
    key: "resignation",
    label: "Resignation",
    path: "/admin/resignation",
    icon: LogOut,
  },
];
 
/**
 * Manager portal sidebar.
 * Payslips: add with PERMISSIONS.PAYROLL.VIEW_PAYSLIP when payroll ships.
 */
export const MANAGER_NAV_CONFIG: NavItemConfig[] = [
  {
    key: "dashboard",
    label: "Dashboard",
    path: "/manager/dashboard",
    icon: LayoutDashboard,
  },
  {
    key: "attendance",
    label: "Attendance",
    path: "/manager/attendance",
    icon: Clock,
    anyOf: [PERMISSIONS.ATTENDANCE.VIEW_OWN],
  },
  {
    key: "leaves",
    label: "My Leaves",
    path: "/manager/leaves",
    icon: CalendarDays,
    anyOf: [PERMISSIONS.LEAVE.VIEW_OWN, PERMISSIONS.LEAVE.APPLY],
  },
  {
    key: "documents",
    label: "Documents",
    path: "/manager/documents",
    icon: FileText,
    anyOf: [PERMISSIONS.DOCUMENTS.VIEW],
  },
  {
    key: "team-dashboard",
    label: "Team Dashboard",
    path: "/manager/team-dashboard",
    icon: Users,
    anyOf: [PERMISSIONS.LEAVE.VIEW_TEAM],
  },
  {
    key: "org-chart",
    label: "Organization Chart",
    path: "/manager/org-chart",
    icon: Building,
    anyOf: [PERMISSIONS.EMPLOYEE.VIEW_ORG_CHART],
  },
  {
    key: "team-attendance",
    label: "Team Attendance",
    path: "/manager/team-attendance",
    icon: UserCheck,
    anyOf: [PERMISSIONS.ATTENDANCE.VIEW_TEAM],
  },
  {
    key: "approvals",
    label: "Approvals",
    path: "/manager/approvals",
    icon: CheckCircle2,
    anyOf: [PERMISSIONS.LEAVE.APPROVE],
  },
  {
    key: "audit-logs",
    label: "Audit Logs",
    path: "/manager/audit-logs",
    icon: ScrollText,
    anyOf: [
      PERMISSIONS.LEAVE.APPROVE,
      PERMISSIONS.ATTENDANCE.APPROVE_REGULARIZATION,
      PERMISSIONS.ATTENDANCE.APPROVE_OT,
      PERMISSIONS.EMPLOYEE.VIEW_AUDIT,
    ],
  },
  {
    key: "reports",
    label: "Reports",
    path: "/manager/reports",
    icon: BarChart3,
    anyOf: [PERMISSIONS.LEAVE.VIEW_PATTERN_ANALYTICS],
  },
  {
    key: "resignation",
    label: "Resignation",
    path: "/manager/resignation",
    icon: LogOut,
  },
];
 
/**
 * Employee portal sidebar.
 * Payslips / Canteen: add when those modules ship.
 */
export const EMPLOYEE_NAV_CONFIG: NavItemConfig[] = [
  {
    key: "dashboard",
    label: "Dashboard",
    path: "/employee/dashboard",
    icon: LayoutDashboard,
  },
  {
    key: "attendance",
    label: "Attendance",
    path: "/employee/attendance",
    icon: Clock,
    anyOf: [PERMISSIONS.ATTENDANCE.VIEW_OWN],
  },
  {
    key: "leaves",
    label: "My Leaves",
    path: "/employee/leaves",
    icon: CalendarDays,
    anyOf: [PERMISSIONS.LEAVE.VIEW_OWN],
  },
  {
    key: "documents",
    label: "Documents",
    path: "/employee/documents",
    icon: FileText,
    anyOf: [PERMISSIONS.DOCUMENTS.VIEW],
  },
  {
    key: "resignation",
    label: "Resignation",
    path: "/employee/resignation",
    icon: LogOut,
  },
];
 
/** Flatten nested children into a single sidebar list (admin UX). */
export function flattenNavConfig(items: NavItemConfig[]): NavItemConfig[] {
  const result: NavItemConfig[] = [];
  const seen = new Set<string>();
 
  for (const item of items) {
    if (item.children?.length) {
      for (const child of item.children) {
        if (seen.has(child.path)) continue;
        seen.add(child.path);
        result.push(child);
      }
    } else {
      if (seen.has(item.path)) continue;
      seen.add(item.path);
      result.push(item);
    }
  }
 
  return result;
}
 
 