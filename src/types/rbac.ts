export interface Role {
  id: string;
  code: string;
  label: string;
  description: string | null;
  is_system: boolean;
  is_active?: boolean;
  /** Role-level data scope (canonical ScopeType code, e.g. "DIRECT_REPORTEES"). */
  scope_type?: string;
  permission_group_count?: number;
  member_count?: number;
  created_at?: string;
  updated_at?: string;
}

export interface Permission {
  id: string;
  permission_code: string;
  label: string;
  module: string;
  description: string | null;
}

export interface PermissionGroup {
  id: string;
  group_name: string;
  name?: string;
  module: string;
  description: string | null;
  permissions: Permission[];
  permission_count?: number;
}

export interface EmployeeRoleAssignment {
  id: string;
  employee_id: string;
  employee_name: string;
  role_id: string;
  role_label: string;
  role_code: string;
  assigned_by_name: string | null;
  effective_from: string;
  effective_to: string | null;
  scope_type: string;
  scope_id?: number | null;
  is_active: boolean;
}

export interface RBACAuditLog {
  id: string;
  action: string;
  timestamp: string;
  actor_name: string | null;
  role_id: string | null;
  role_code: string | null;
  permission_group_name: string | null;
  target_employee_id: number | null;
  detail: Record<string, unknown>;
}

export interface AuthMeResponse {
  employee_id: number | string;
  roles?: string[];
  permissions: string[];
  role_slugs?: string[];
  scope: "admin" | "manager" | "employee" | string;
  is_super_admin?: boolean;
}
