import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ChevronDown,
  ChevronRight,
  Lock,
  Plus,
  Shield,
  Users,
} from "lucide-react";
import {
  createRole,
  deleteRole,
  fetchEmployeeRoleAssignments,
  fetchPermissionGroups,
  fetchRolePermissionGroups,
  fetchSystemRoles,
  removeRoleAssignment,
  setRolePermissionGroups,
  updateRole,
  type PermissionGroup,
  type Role,
} from "@/api/securityApi";
import { useIsSuperAdmin } from "@/hooks/usePermission";
import { useRBACAuditLog, useRemoveRoleAssignment } from "@/hooks/useRBAC";
import { PERMISSIONS } from "@/constants/permissions";
import {
  ACTIVE_SCOPE_TYPE_OPTIONS,
  SCOPE_TYPE_LABELS,
  SCOPE_TYPES,
} from "@/constants/scopes";
import { PermissionGate } from "@/components/ui/PermissionGate";
import { Switch } from "../../../components/ui/switch";
import { AssignRoleModal } from "../../../components/rbac/AssignRoleModal";

function moduleFromGroupName(group: PermissionGroup): string {
  if (group.module) return group.module;
  const prefix = group.group_name.split(" - ")[0]?.trim();
  return prefix || "Other";
}

function CreateRoleModal({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: (role: Role) => void;
}) {
  const queryClient = useQueryClient();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [scopeType, setScopeType] = useState<string>(SCOPE_TYPES.SELF);

  const mutation = useMutation({
    mutationFn: async () => {
      const code = name.trim().toUpperCase().replace(/\s+/g, "_");
      return createRole({
        code,
        label: name.trim(),
        description: description.trim() || `Custom role: ${name.trim()}`,
        scope_type: scopeType,
      });
    },
    onSuccess: (role) => {
      queryClient.invalidateQueries({ queryKey: ["system-roles"] });
      onCreated(role);
      onClose();
      setName("");
      setDescription("");
      setScopeType(SCOPE_TYPES.SELF);
    },
  });

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-md rounded-2xl bg-card border border-border shadow-xl">
        <div className="border-b border-border px-6 py-4">
          <h2 className="text-lg font-semibold text-foreground">Create Role</h2>
        </div>
        <div className="px-6 py-4 space-y-4">
          <label className="block space-y-1">
            <span className="text-sm font-medium">Role Name</span>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
              placeholder="e.g. Regional HR"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-sm font-medium">Description</span>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm min-h-[80px]"
              placeholder="Optional description"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-sm font-medium">Data Scope</span>
            <select
              value={scopeType}
              onChange={(e) => setScopeType(e.target.value)}
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
            >
              {ACTIVE_SCOPE_TYPE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label} — {option.description}
                </option>
              ))}
            </select>
            <span className="block text-xs text-muted-foreground">
              Whose data members of this role can see. Applies to everyone
              assigned this role.
            </span>
          </label>
        </div>
        <div className="flex justify-end gap-2 border-t border-border px-6 py-4">
          <button type="button" onClick={onClose} className="rounded-lg border border-border px-4 py-2 text-sm">
            Cancel
          </button>
          <button
            type="button"
            disabled={!name.trim() || mutation.isPending}
            onClick={() => mutation.mutate()}
            className="rounded-lg bg-[#4F2D7F] px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
          >
            {mutation.isPending ? "Creating..." : "Create Role"}
          </button>
        </div>
      </div>
    </div>
  );
}

export function RolesListPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [createOpen, setCreateOpen] = useState(false);

  const { data: roles = [], isLoading } = useQuery({
    queryKey: ["system-roles"],
    queryFn: () => fetchSystemRoles(),
  });

  const { data: assignments = [] } = useQuery({
    queryKey: ["employee-role-assignments"],
    queryFn: () => fetchEmployeeRoleAssignments(),
  });

  const deleteMutation = useMutation({
    mutationFn: deleteRole,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["system-roles"] }),
  });

  const memberCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const row of assignments) {
      const roleId = row.role_id;
      if (roleId) counts.set(roleId, (counts.get(roleId) ?? 0) + 1);
    }
    return counts;
  }, [assignments]);

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-foreground">Role Management</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Manage system and custom roles with permission group assignments.
          </p>
        </div>
        <PermissionGate permission={PERMISSIONS.ADMIN.MANAGE_ROLES}>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => navigate("/admin/role-assignments")}
              className="inline-flex items-center gap-2 rounded-lg border border-border px-4 py-2 text-sm font-medium hover:bg-muted/50"
            >
              <Users className="h-4 w-4" />
              Assign Employees
            </button>
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="inline-flex items-center gap-2 rounded-lg bg-[#4F2D7F] px-4 py-2 text-sm font-medium text-white hover:bg-[#3d2363]"
            >
              <Plus className="h-4 w-4" />
              Create Role
            </button>
          </div>
        </PermissionGate>
      </div>

      <div className="rounded-2xl border border-border bg-card overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-muted/40 text-left">
            <tr>
              <th className="px-4 py-3 font-medium">Role Name</th>
              <th className="px-4 py-3 font-medium">Type</th>
              <th className="px-4 py-3 font-medium">Code</th>
              <th className="px-4 py-3 font-medium">Members</th>
              <th className="px-4 py-3 font-medium">Actions</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-muted-foreground">
                  Loading roles...
                </td>
              </tr>
            ) : (
              roles.map((role) => {
                const isSystem = Boolean(role.is_system);
                return (
                  <tr key={role.id} className="border-t border-border">
                    <td className="px-4 py-3 font-medium">
                      <span className="inline-flex items-center gap-2">
                        {isSystem && <Lock className="h-3.5 w-3.5 text-purple-700" />}
                        {role.label}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                          isSystem
                            ? "bg-purple-100 text-purple-800"
                            : "bg-gray-100 text-gray-700"
                        }`}
                      >
                        {isSystem ? "System" : "Custom"}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs">{role.code}</td>
                    <td className="px-4 py-3">
                      {role.member_count ?? memberCounts.get(role.id) ?? 0}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => navigate(`/admin/roles/${role.id}`)}
                          className="text-[#4F2D7F] hover:underline text-sm font-medium"
                        >
                          Edit Permissions
                        </button>
                        {!isSystem && (
                          <button
                            type="button"
                            className="text-rose-600 hover:underline text-sm"
                            onClick={() => {
                              if (window.confirm(`Delete role ${role.label}?`)) {
                                deleteMutation.mutate(role.id);
                              }
                            }}
                          >
                            Delete
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <CreateRoleModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={(role) => navigate(`/admin/roles/${role.id}`)}
      />
    </div>
  );
}

function PermissionGroupsPanel({
  role,
  groups,
  assignedGroupIds,
  onSave,
  saving,
  isSuperAdmin,
}: {
  role: Role;
  groups: PermissionGroup[];
  assignedGroupIds: Set<string>;
  onSave: (ids: string[]) => void;
  saving: boolean;
  isSuperAdmin: boolean;
}) {
  const [pending, setPending] = useState<Set<string>>(assignedGroupIds);
  const [expandedModules, setExpandedModules] = useState<Set<string>>(new Set());

  useEffect(() => {
    setPending(new Set(assignedGroupIds));
  }, [assignedGroupIds]);

  const grouped = useMemo(() => {
    const map = new Map<string, PermissionGroup[]>();
    for (const group of groups) {
      const mod = moduleFromGroupName(group);
      map.set(mod, [...(map.get(mod) ?? []), group]);
    }
    return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [groups]);

  const isSystem = Boolean(role?.is_system) && !isSuperAdmin;
  const dirty =
    pending.size !== assignedGroupIds.size ||
    [...pending].some((id) => !assignedGroupIds.has(id));

  const toggleGroup = (groupId: string) => {
    if (isSystem) return;
    setPending((prev) => {
      const next = new Set(prev);
      if (next.has(groupId)) next.delete(groupId);
      else next.add(groupId);
      return next;
    });
  };

  const toggleModule = (module: string) => {
    setExpandedModules((prev) => {
      const next = new Set(prev);
      if (next.has(module)) next.delete(module);
      else next.add(module);
      return next;
    });
  };

  return (
    <div className="space-y-4">
      {isSystem && (
        <p className="text-sm text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
          System role permissions cannot be modified.
        </p>
      )}
      {grouped.map(([module, moduleGroups]) => {
        const expanded = expandedModules.has(module);
        return (
          <div key={module} className="rounded-xl border border-border overflow-hidden">
            <button
              type="button"
              className="w-full flex items-center justify-between px-4 py-3 bg-secondary/40 hover:bg-secondary/60"
              onClick={() => toggleModule(module)}
            >
              <span className="font-semibold text-sm">{module}</span>
              {expanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
            </button>
            {expanded && (
              <div className="divide-y divide-border">
                {moduleGroups.map((group) => {
                  const active = pending.has(group.id);
                  const permCount = group.permissions?.length ?? 0;
                  return (
                    <div
                      key={group.id}
                      className="flex items-center justify-between gap-4 px-4 py-3"
                      title={(group.permissions ?? [])
                        .map((p) => p.permission_code)
                        .join("\n")}
                    >
                      <div className="min-w-0">
                        <p className="font-medium text-sm">{group.group_name}</p>
                        <p className="text-xs text-muted-foreground truncate">
                          {group.description}
                        </p>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">
                          {permCount} permissions
                        </span>
                        <Switch
                          checked={active}
                          disabled={isSystem}
                          onCheckedChange={() => toggleGroup(group.id)}
                          aria-label={`Toggle ${group.group_name}`}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
      {!isSystem && (
        <div className="flex justify-end">
          <button
            type="button"
            disabled={!dirty || saving}
            onClick={() => onSave([...pending])}
            className="rounded-lg bg-[#4F2D7F] px-4 py-2 text-sm font-medium text-white disabled:opacity-50 hover:bg-[#3d2363]"
          >
            {saving ? "Saving..." : "Save Changes"}
          </button>
        </div>
      )}
    </div>
  );
}

export function RoleDetailPage() {
  const navigate = useNavigate();
  const { roleId } = useParams();
  const queryClient = useQueryClient();
  const isSuperAdmin = useIsSuperAdmin();
  const [tab, setTab] = useState<"permissions" | "members" | "audit">("permissions");
  const [saveError, setSaveError] = useState<string | null>(null);
  const [assignOpen, setAssignOpen] = useState(false);

  const { data: roles = [] } = useQuery({
    queryKey: ["system-roles"],
    queryFn: () => fetchSystemRoles(),
  });

  const { data: groups = [] } = useQuery({
    queryKey: ["permission-groups"],
    queryFn: () => fetchPermissionGroups(),
  });

  const { data: roleGroups = [] } = useQuery({
    queryKey: ["role-permission-groups", roleId],
    queryFn: () => fetchRolePermissionGroups(roleId as string),
    enabled: Boolean(roleId),
  });

  const { data: assignments = [] } = useQuery({
    queryKey: ["employee-role-assignments", roleId],
    queryFn: () => fetchEmployeeRoleAssignments({ role_id: roleId }),
    enabled: Boolean(roleId),
  });

  const saveMutation = useMutation({
    mutationFn: (groupIds: string[]) =>
      setRolePermissionGroups(roleId as string, groupIds),
    onSuccess: () => {
      setSaveError(null);
      queryClient.invalidateQueries({ queryKey: ["role-permission-groups", roleId] });
    },
    onError: (err: unknown) => {
      const detail =
        (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail ??
        "Failed to save permission groups.";
      setSaveError(typeof detail === "string" ? detail : "Failed to save permission groups.");
    },
  });

  const scopeMutation = useMutation({
    mutationFn: (scopeType: string) =>
      updateRole(roleId as string, { scope_type: scopeType }),
    onSuccess: () => {
      setSaveError(null);
      queryClient.invalidateQueries({ queryKey: ["system-roles"] });
      // Member assignments are re-stamped server-side; refresh their badges.
      queryClient.invalidateQueries({ queryKey: ["employee-role-assignments"] });
    },
    onError: (err: unknown) => {
      const detail =
        (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail ??
        "Failed to update data scope.";
      setSaveError(typeof detail === "string" ? detail : "Failed to update data scope.");
    },
  });

  const role = roles.find((r) => r.id === roleId);
  const assignedGroupIds = useMemo(
    () => new Set(roleGroups.map((g) => g.id)),
    [roleGroups],
  );

  const { data: auditLogs = [], isLoading: auditLoading } = useRBACAuditLog({
    role_id: roleId,
  });

  const removeAssignment = useRemoveRoleAssignment();

  if (!role) {
    return (
      <div className="p-6">
        <button type="button" onClick={() => navigate("/admin/roles")} className="text-sm text-[#4F2D7F] hover:underline">
          ← Back to Roles
        </button>
        <p className="mt-4 text-muted-foreground">Role not found.</p>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-4">
      <button
        type="button"
        onClick={() => navigate("/admin/roles")}
        className="text-sm text-[#4F2D7F] hover:underline"
      >
        ← Back to Roles
      </button>

      <div className="rounded-2xl border border-border bg-card p-6 space-y-6">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <Shield className="h-6 w-6 text-[#4F2D7F]" />
            <div>
              <h1 className="text-xl font-semibold">{role.label}</h1>
              <p className="text-sm text-muted-foreground font-mono">{role.code}</p>
              {role.description && (
                <p className="text-sm text-muted-foreground mt-1">{role.description}</p>
              )}
            </div>
          </div>
          <label className="block space-y-1 shrink-0 w-64">
            <span className="text-sm font-medium">Data Scope</span>
            <select
              value={role.scope_type ?? SCOPE_TYPES.SELF}
              disabled={
                (Boolean(role.is_system) && !isSuperAdmin) || scopeMutation.isPending
              }
              onChange={(e) => scopeMutation.mutate(e.target.value)}
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm disabled:opacity-60"
            >
              {ACTIVE_SCOPE_TYPE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
              {/* Show a legacy/inactive value so the select isn't misleading. */}
              {role.scope_type &&
                !ACTIVE_SCOPE_TYPE_OPTIONS.some((o) => o.value === role.scope_type) && (
                  <option value={role.scope_type} disabled>
                    {SCOPE_TYPE_LABELS[role.scope_type] ?? role.scope_type}
                  </option>
                )}
            </select>
            <span className="block text-xs text-muted-foreground">
              {scopeMutation.isPending
                ? "Saving... member assignments will be updated."
                : "Changing this updates all members of this role."}
            </span>
          </label>
        </div>

        <div className="flex gap-1 border-b border-border">
          {(["permissions", "members", "audit"] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`px-4 py-2 text-sm font-medium capitalize border-b-2 -mb-px ${
                tab === t
                  ? "border-[#4F2D7F] text-[#4F2D7F]"
                  : "border-transparent text-muted-foreground"
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        {tab === "permissions" && (
          <>
            {saveError && (
              <p className="mb-3 text-sm text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
                {saveError}
              </p>
            )}
            <PermissionGroupsPanel
              role={role}
              groups={groups}
              assignedGroupIds={assignedGroupIds}
              onSave={(ids) => saveMutation.mutate(ids)}
              saving={saveMutation.isPending}
              isSuperAdmin={isSuperAdmin}
            />
          </>
        )}

        {tab === "members" && (
          <div className="space-y-3">
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setAssignOpen(true)}
                className="rounded-lg bg-[#4F2D7F] px-3 py-1.5 text-sm font-medium text-white hover:bg-[#3d2363]"
              >
                + Assign Employee
              </button>
            </div>
            {assignments.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No employees assigned to this role yet.
              </p>
            ) : (
              assignments.map((row) => (
                <div
                  key={row.id}
                  className="flex items-center justify-between rounded-lg border border-border px-4 py-3"
                >
                  <div>
                    <p className="font-medium text-sm flex items-center gap-2">
                      {row.employee_name}
                      {row.scope_type && (
                        <span
                          className="rounded-full bg-secondary px-2 py-0.5 text-[10px] font-semibold text-muted-foreground"
                          title={`Data scope: ${row.scope_type}`}
                        >
                          {SCOPE_TYPE_LABELS[row.scope_type] ?? row.scope_type}
                        </span>
                      )}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Assigned {row.effective_from}
                      {row.assigned_by_name ? ` by ${row.assigned_by_name}` : ""}
                    </p>
                  </div>
                  <button
                    type="button"
                    className="text-sm text-rose-600 hover:underline disabled:opacity-50"
                    disabled={Boolean(role.is_system) && !isSuperAdmin}
                    onClick={() => {
                      if (window.confirm(`Remove ${row.employee_name} from ${role.label}?`)) {
                        removeAssignment.mutate(row.id);
                      }
                    }}
                  >
                    Remove
                  </button>
                </div>
              ))
            )}
          </div>
        )}

        {tab === "audit" && (
          <div className="space-y-3">
            {auditLoading ? (
              <p className="text-sm text-muted-foreground">Loading audit history...</p>
            ) : auditLogs.length === 0 ? (
              <p className="text-sm text-muted-foreground">No audit history yet.</p>
            ) : (
              auditLogs.map((entry) => (
                <div
                  key={entry.id}
                  className="flex gap-3 rounded-lg border border-border px-4 py-3 text-sm"
                >
                  <div className="w-2 h-2 rounded-full bg-[#4F2D7F] mt-2 shrink-0" />
                  <div>
                    <p className="font-medium">{entry.action.replace(/_/g, " ")}</p>
                    <p className="text-xs text-muted-foreground">
                      {new Date(entry.timestamp).toLocaleString()}
                      {entry.actor_name ? ` · ${entry.actor_name}` : ""}
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>

      <AssignRoleModal
        open={assignOpen}
        onClose={() => setAssignOpen(false)}
        defaultRoleId={roleId}
        lockRole
        onSuccess={() => {
          queryClient.invalidateQueries({ queryKey: ["employee-role-assignments", roleId] });
          queryClient.invalidateQueries({ queryKey: ["system-roles"] });
        }}
      />
    </div>
  );
}

export function PermissionAssignmentPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [presetEmployeeId, setPresetEmployeeId] = useState("");

  const { data: assignments = [], isLoading } = useQuery({
    queryKey: ["employee-role-assignments"],
    queryFn: () => fetchEmployeeRoleAssignments(),
  });

  const { data: roles = [] } = useQuery({
    queryKey: ["system-roles"],
    queryFn: () => fetchSystemRoles(),
  });

  const removeMutation = useMutation({
    mutationFn: (assignmentId: string) => removeRoleAssignment(assignmentId),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["employee-role-assignments"] }),
  });

  const groupedByEmployee = useMemo(() => {
    const map = new Map<string, typeof assignments>();
    for (const row of assignments) {
      const key = String(row.employee_id);
      map.set(key, [...(map.get(key) ?? []), row]);
    }
    return Array.from(map.entries()).filter(([employeeId, rows]) => {
      if (roleFilter && !rows.some((row) => row.role_id === roleFilter)) {
        return false;
      }
      const q = search.trim().toLowerCase();
      if (!q) return true;
      const name = rows[0]?.employee_name?.toLowerCase() ?? "";
      return employeeId.toLowerCase().includes(q) || name.includes(q);
    });
  }, [assignments, search, roleFilter]);

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-foreground flex items-center gap-2">
            <Users className="h-6 w-6 text-[#4F2D7F]" />
            Role Assignments
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Assign RBAC roles to employees with effective dates.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="rounded-lg bg-[#4F2D7F] px-4 py-2 text-sm font-medium text-white hover:bg-[#3d2363]"
        >
          Assign Role
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <input
          type="search"
          placeholder="Search by employee name or ID..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full max-w-md rounded-lg border border-border bg-background px-3 py-2 text-sm"
        />
        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          className="rounded-lg border border-border bg-background px-3 py-2 text-sm"
          aria-label="Filter by role"
        >
          <option value="">All roles</option>
          {roles.map((role) => (
            <option key={role.id} value={role.id}>
              {role.label} ({role.code})
            </option>
          ))}
        </select>
      </div>

      <div className="rounded-2xl border border-border bg-card overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-muted/40 text-left">
            <tr>
              <th className="px-4 py-3 font-medium">Employee</th>
              <th className="px-4 py-3 font-medium">Current Roles</th>
              <th className="px-4 py-3 font-medium">Actions</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <tr>
                <td colSpan={3} className="px-4 py-8 text-center text-muted-foreground">
                  Loading assignments...
                </td>
              </tr>
            ) : groupedByEmployee.length === 0 ? (
              <tr>
                <td colSpan={3} className="px-4 py-8 text-center text-muted-foreground">
                  No role assignments found.
                </td>
              </tr>
            ) : (
              groupedByEmployee.map(([employeeId, rows]) => (
                <tr key={employeeId} className="border-t border-border align-top">
                  <td className="px-4 py-3">
                    <p className="font-medium text-sm">{rows[0]?.employee_name ?? employeeId}</p>
                    <p className="font-mono text-xs text-muted-foreground">{employeeId}</p>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-2">
                      {rows.map((row) => (
                        <span
                          key={row.id}
                          className="inline-flex items-center gap-1 rounded-full bg-purple-100 text-purple-800 px-2.5 py-1 text-xs font-semibold"
                          title={`Data scope: ${row.scope_type ?? "SELF"}`}
                        >
                          {row.role_label ?? row.role_code}
                          {row.scope_type && (
                            <span className="font-normal text-purple-600">
                              · {SCOPE_TYPE_LABELS[row.scope_type] ?? row.scope_type}
                            </span>
                          )}
                          <button
                            type="button"
                            className="hover:text-rose-700"
                            onClick={() => {
                              if (
                                window.confirm(
                                  `Remove role ${row.role_label} from ${row.employee_name}?`,
                                )
                              ) {
                                removeMutation.mutate(row.id);
                              }
                            }}
                          >
                            ×
                          </button>
                        </span>
                      ))}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <button
                      type="button"
                      className="text-[#4F2D7F] hover:underline text-sm"
                      onClick={() => {
                        setPresetEmployeeId(employeeId);
                        setModalOpen(true);
                      }}
                    >
                      Assign Role
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <AssignRoleModal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setPresetEmployeeId("");
        }}
        defaultEmployeeId={presetEmployeeId}
        onSuccess={() => queryClient.invalidateQueries({ queryKey: ["employee-role-assignments"] })}
      />
    </div>
  );
}
