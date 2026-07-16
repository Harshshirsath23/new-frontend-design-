/**
 * Data scope constants for role assignments.
 *
 * Mirrors the backend canonical enum `ScopeType` in
 * hrms-api/apps/security/enums.py — keep both in sync.
 */

export const SCOPE_TYPES = {
  SELF: "SELF",
  DIRECT_REPORTEES: "DIRECT_REPORTEES",
  INDIRECT_REPORTEES: "INDIRECT_REPORTEES",
  DEPARTMENT: "DEPARTMENT",
  BRANCH: "BRANCH",
  COMPANY: "COMPANY",
  ALL: "ALL",
} as const;

export type ScopeType = (typeof SCOPE_TYPES)[keyof typeof SCOPE_TYPES];

export interface ScopeTypeOption {
  value: ScopeType;
  label: string;
  description: string;
}

export const SCOPE_TYPE_OPTIONS: ScopeTypeOption[] = [
  {
    value: SCOPE_TYPES.SELF,
    label: "Self Only",
    description: "Only their own records",
  },
  {
    value: SCOPE_TYPES.DIRECT_REPORTEES,
    label: "Direct Reportees",
    description: "People who report directly to this employee",
  },
  {
    value: SCOPE_TYPES.INDIRECT_REPORTEES,
    label: "Indirect Reportees",
    description: "Entire reporting subtree under this employee",
  },
  {
    value: SCOPE_TYPES.DEPARTMENT,
    label: "Department",
    description: "Everyone in the employee's department",
  },
  {
    value: SCOPE_TYPES.BRANCH,
    label: "Branch",
    description: "Everyone in the employee's branch",
  },
  {
    value: SCOPE_TYPES.COMPANY,
    label: "Company Wide",
    description: "All employees in the company",
  },
  {
    value: SCOPE_TYPES.ALL,
    label: "All (Super Admin)",
    description: "Unrestricted access across the tenant",
  },
];

export const SCOPE_TYPE_LABELS: Record<string, string> = Object.fromEntries(
  SCOPE_TYPE_OPTIONS.map((o) => [o.value, o.label]),
);

/**
 * Scopes currently offered when configuring a role. Mirrors
 * ACTIVE_SCOPE_TYPES in hrms-api/apps/security/enums.py — the backend
 * accepts and enforces the full enum; this subset only controls what
 * admins can pick today. To activate another scope, add it here and there.
 */
export const ACTIVE_SCOPE_TYPE_OPTIONS: ScopeTypeOption[] =
  SCOPE_TYPE_OPTIONS.filter((o) =>
    (
      [
        SCOPE_TYPES.SELF,
        SCOPE_TYPES.DIRECT_REPORTEES,
        SCOPE_TYPES.ALL,
      ] as ScopeType[]
    ).includes(o.value),
  );

/**
 * Default scope per role code, mirroring `DEFAULT_ROLE_SCOPES` +
 * `default_scope_for_role_code()` on the backend. Fallback only — the role's
 * configured `scope_type` from the API is the source of truth.
 */
const DEFAULT_ROLE_SCOPES: Record<string, ScopeType> = {
  SUPER_ADMIN: SCOPE_TYPES.ALL,
  TENANT_SUPER_ADMIN: SCOPE_TYPES.ALL,
  HR_ADMIN: SCOPE_TYPES.ALL,
  PAYROLL_ADMIN: SCOPE_TYPES.ALL,
  HR_MANAGER: SCOPE_TYPES.DIRECT_REPORTEES,
  MANAGER: SCOPE_TYPES.DIRECT_REPORTEES,
  REPORTING_MANAGER: SCOPE_TYPES.DIRECT_REPORTEES,
};

export function defaultScopeForRoleCode(roleCode: string | undefined): ScopeType {
  const normalized = (roleCode ?? "").toUpperCase();
  if (normalized in DEFAULT_ROLE_SCOPES) return DEFAULT_ROLE_SCOPES[normalized];
  if (normalized.endsWith("_MANAGER")) return SCOPE_TYPES.DIRECT_REPORTEES;
  if (normalized.endsWith("_ADMIN")) return SCOPE_TYPES.ALL;
  return SCOPE_TYPES.SELF;
}
