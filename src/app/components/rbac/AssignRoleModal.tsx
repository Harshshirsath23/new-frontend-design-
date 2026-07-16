import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { assignRole, fetchSystemRoles } from "@/api/securityApi";
import {
  SCOPE_TYPE_LABELS,
  SCOPE_TYPE_OPTIONS,
  defaultScopeForRoleCode,
} from "@/constants/scopes";
import { EmployeePicker } from "./EmployeePicker";

type AssignRoleModalProps = {
  open: boolean;
  onClose: () => void;
  defaultRoleId?: string;
  defaultEmployeeId?: string;
  lockRole?: boolean;
  onSuccess?: () => void;
};

export function AssignRoleModal({
  open,
  onClose,
  defaultRoleId = "",
  defaultEmployeeId = "",
  lockRole = false,
  onSuccess,
}: AssignRoleModalProps) {
  const queryClient = useQueryClient();
  const [employeeId, setEmployeeId] = useState(defaultEmployeeId);
  const [roleId, setRoleId] = useState(defaultRoleId);
  const [effectiveFrom, setEffectiveFrom] = useState(
    new Date().toISOString().slice(0, 10),
  );
  const [error, setError] = useState<string | null>(null);

  const { data: roles = [] } = useQuery({
    queryKey: ["system-roles"],
    queryFn: () => fetchSystemRoles(),
    enabled: open,
  });

  useEffect(() => {
    if (open) {
      setEmployeeId(defaultEmployeeId);
      setRoleId(defaultRoleId);
      setEffectiveFrom(new Date().toISOString().slice(0, 10));
      setError(null);
    }
  }, [open, defaultEmployeeId, defaultRoleId]);

  // Scope is determined by the role's configured mapping; shown read-only.
  const selectedRole = roles.find((r) => r.id === roleId);
  const derivedScope =
    selectedRole?.scope_type ?? defaultScopeForRoleCode(selectedRole?.code);
  const derivedScopeOption = SCOPE_TYPE_OPTIONS.find(
    (o) => o.value === derivedScope,
  );

  const assignMutation = useMutation({
    mutationFn: () =>
      // scope_type is intentionally omitted — the backend stamps the
      // role-level scope mapping onto the assignment.
      assignRole({
        employee_id: employeeId,
        role_id: roleId,
        effective_from: effectiveFrom,
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["employee-role-assignments"] });
      await queryClient.invalidateQueries({ queryKey: ["role-assignments"] });
      onSuccess?.();
      onClose();
    },
    onError: (err: unknown) => {
      const detail =
        (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail ??
        "Failed to assign role.";
      setError(typeof detail === "string" ? detail : "Failed to assign role.");
    },
  });

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-md rounded-2xl bg-card border border-border shadow-xl">
        <div className="border-b border-border px-6 py-4">
          <h2 className="text-lg font-semibold">Assign Role to Employee</h2>
          <p className="text-xs text-muted-foreground mt-1">
            Search for an employee, pick a role, and set the effective date.
          </p>
        </div>
        <div className="px-6 py-4 space-y-4">
          {error && (
            <p className="text-sm text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
              {error}
            </p>
          )}
          <label className="block space-y-1.5">
            <span className="text-sm font-medium">Employee</span>
            <EmployeePicker
              value={employeeId}
              onChange={(id) => setEmployeeId(id)}
            />
          </label>
          <label className="block space-y-1.5">
            <span className="text-sm font-medium">Role</span>
            <select
              value={roleId}
              disabled={lockRole}
              onChange={(e) => setRoleId(e.target.value)}
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm disabled:opacity-60"
            >
              <option value="">Select role...</option>
              {roles.map((role) => (
                <option key={role.id} value={role.id}>
                  {role.label} ({role.code})
                </option>
              ))}
            </select>
          </label>
          {roleId && (
            <div className="space-y-1.5">
              <span className="text-sm font-medium">Data Scope</span>
              <p className="rounded-lg border border-border bg-muted/40 px-3 py-2 text-sm">
                {SCOPE_TYPE_LABELS[derivedScope] ?? derivedScope}
                {derivedScopeOption ? ` — ${derivedScopeOption.description}` : ""}
              </p>
              <span className="block text-xs text-muted-foreground">
                Determined by the role. Change it on the role's Edit
                Permissions page.
              </span>
            </div>
          )}
          <label className="block space-y-1.5">
            <span className="text-sm font-medium">Effective From</span>
            <input
              type="date"
              value={effectiveFrom}
              onChange={(e) => setEffectiveFrom(e.target.value)}
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
            />
          </label>
        </div>
        <div className="flex justify-end gap-2 border-t border-border px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-border px-4 py-2 text-sm"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!employeeId || !roleId || assignMutation.isPending}
            onClick={() => assignMutation.mutate()}
            className="rounded-lg bg-[#4F2D7F] px-4 py-2 text-sm font-medium text-white disabled:opacity-50 hover:bg-[#3d2363]"
          >
            {assignMutation.isPending ? "Assigning..." : "Assign Role"}
          </button>
        </div>
      </div>
    </div>
  );
}
