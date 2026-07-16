import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Plus,
  X,
  Trash2,
  GripVertical,
  ChevronDown,
  ChevronUp,
  Settings2,
  GitBranch,
  Loader2,
} from "lucide-react";
import { useSystemRoleOptions } from "@/app/hooks/useSystemRoles";
import { EmployeePicker } from "@/app/components/rbac/EmployeePicker";
import {
  APPROVER_TYPES,
  WORKFLOW_MODULES,
  activateWorkflowConfig,
  createWorkflowConfig,
  deactivateWorkflowConfig,
  deleteWorkflowConfig,
  getWorkflowConfig,
  listWorkflowConfigs,
  moduleLabel,
  stepDisplayLabel,
  updateWorkflowConfig,
  type ApprovalWorkflowConfigApi,
  type ApprovalWorkflowConfigPayload,
  type ApproverType,
  type WorkflowModule,
} from "@/app/modules/adminLeave/workflowApi";

// ─── Form types ───────────────────────────────────────────────────────────────

type WorkflowStepForm = {
  key: string;
  step_order: number;
  approver_type: ApproverType;
  role_name: string;
  custom_approver: string;
  custom_approver_name: string;
  sla_hours: string;
  auto_approve_on_timeout: boolean;
  is_mandatory: boolean;
  escalate_after_hours: string;
  escalate_to: ApproverType | "";
  allow_delegation: boolean;
};

type WorkflowForm = {
  id?: string;
  workflow_name: string;
  module: WorkflowModule;
  is_active: boolean;
  is_default: boolean;
  overall_sla_days: string;
  steps: WorkflowStepForm[];
};

function uid() {
  return Math.random().toString(36).slice(2, 9);
}

function emptyStep(order = 1): WorkflowStepForm {
  return {
    key: uid(),
    step_order: order,
    approver_type: "reporting_manager",
    role_name: "",
    custom_approver: "",
    custom_approver_name: "",
    sla_hours: "24",
    auto_approve_on_timeout: false,
    is_mandatory: true,
    escalate_after_hours: "",
    escalate_to: "",
    allow_delegation: false,
  };
}

function emptyWorkflowForm(): WorkflowForm {
  return {
    workflow_name: "",
    module: "leave",
    is_active: true,
    is_default: false,
    overall_sla_days: "",
    steps: [emptyStep(1)],
  };
}

function apiToForm(config: ApprovalWorkflowConfigApi): WorkflowForm {
  return {
    id: config.id,
    workflow_name: config.workflow_name,
    module: config.module,
    is_active: config.is_active,
    is_default: config.is_default,
    overall_sla_days:
      config.overall_sla_days != null ? String(config.overall_sla_days) : "",
    steps: (config.steps ?? [])
      .slice()
      .sort((a, b) => a.step_order - b.step_order)
      .map((step) => ({
        key: step.id ?? uid(),
        step_order: step.step_order,
        approver_type: step.approver_type,
        role_name: step.role_name ?? "",
        custom_approver: step.custom_approver ?? "",
        custom_approver_name: step.custom_approver_name ?? "",
        sla_hours: String(step.sla_hours ?? 24),
        auto_approve_on_timeout: step.auto_approve_on_timeout ?? false,
        is_mandatory: step.is_mandatory ?? true,
        escalate_after_hours:
          step.escalate_after_hours != null ? String(step.escalate_after_hours) : "",
        escalate_to: step.escalate_to ?? "",
        allow_delegation: step.allow_delegation ?? false,
      })),
  };
}

function formToPayload(form: WorkflowForm): ApprovalWorkflowConfigPayload {
  return {
    module: form.module,
    workflow_name: form.workflow_name.trim(),
    is_active: form.is_active,
    is_default: form.is_default,
    overall_sla_days: form.overall_sla_days.trim()
      ? Number(form.overall_sla_days)
      : null,
    steps: form.steps.map((step, index) => ({
      step_order: index + 1,
      approver_type: step.approver_type,
      role_name:
        step.approver_type === "role_based" ? step.role_name || null : null,
      custom_approver:
        step.approver_type === "custom" ? step.custom_approver || null : null,
      sla_hours: Number(step.sla_hours) || 24,
      auto_approve_on_timeout: step.auto_approve_on_timeout,
      is_mandatory: step.is_mandatory,
      escalate_after_hours: step.escalate_after_hours.trim()
        ? Number(step.escalate_after_hours)
        : null,
      escalate_to: step.escalate_to || null,
      allow_delegation: step.allow_delegation,
    })),
  };
}

function validateForm(form: WorkflowForm): string | null {
  if (!form.workflow_name.trim()) return "Workflow name is required.";
  if (form.steps.length === 0) return "At least one approval step is required.";

  for (let i = 0; i < form.steps.length; i += 1) {
    const step = form.steps[i];
    if (step.approver_type === "role_based" && !step.role_name) {
      return `Step ${i + 1}: select a role for role-based approval.`;
    }
    if (step.approver_type === "custom" && !step.custom_approver) {
      return `Step ${i + 1}: select a custom approver.`;
    }
  }

  return null;
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function LevelRow({
  level,
  index,
  total,
  roleOptions,
  rolesLoading,
  onChange,
  onRemove,
}: {
  level: WorkflowStepForm;
  index: number;
  total: number;
  roleOptions: { v: string; l: string }[];
  rolesLoading: boolean;
  onChange: (updated: WorkflowStepForm) => void;
  onRemove: () => void;
}) {
  const [open, setOpen] = useState(true);

  const set = <K extends keyof WorkflowStepForm>(k: K, v: WorkflowStepForm[K]) =>
    onChange({ ...level, [k]: v });

  const headerLabel =
    level.approver_type === "role_based" && level.role_name
      ? roleOptions.find((r) => r.v === level.role_name)?.l ?? level.role_name
      : level.approver_type === "custom" && level.custom_approver_name
        ? level.custom_approver_name
        : APPROVER_TYPES.find((t) => t.value === level.approver_type)?.label ?? "Unset";

  return (
    <div className="rounded-xl border border-border bg-background overflow-hidden">
      <div className="flex items-center gap-3 px-4 py-3 bg-secondary/40 border-b border-border">
        <GripVertical className="w-4 h-4 text-muted-foreground flex-shrink-0" />

        <div className="flex items-center gap-2 flex-1 min-w-0">
          <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
            Step {index + 1}
          </span>
          <span className="text-xs text-muted-foreground">—</span>
          <span className="text-sm font-semibold text-foreground truncate">
            {headerLabel}
          </span>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            className="w-7 h-7 flex items-center justify-center rounded-md hover:bg-secondary transition-colors text-muted-foreground"
          >
            {open ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>

          {total > 1 && (
            <button
              type="button"
              onClick={onRemove}
              className="w-7 h-7 flex items-center justify-center rounded-md hover:bg-red-50 hover:text-red-500 transition-colors text-muted-foreground"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {open && (
        <div className="p-4 grid grid-cols-2 gap-3">
          <div>
            <label className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider block mb-1.5">
              Approver Type
            </label>
            <select
              value={level.approver_type}
              onChange={(e) => {
                const approver_type = e.target.value as ApproverType;
                onChange({
                  ...level,
                  approver_type,
                  role_name: approver_type === "role_based" ? level.role_name : "",
                  custom_approver: approver_type === "custom" ? level.custom_approver : "",
                  custom_approver_name:
                    approver_type === "custom" ? level.custom_approver_name : "",
                });
              }}
              className="flat-input h-9 px-3 text-sm w-full"
            >
              {APPROVER_TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>

          {level.approver_type === "role_based" && (
            <div>
              <label className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider block mb-1.5">
                Role
              </label>
              <select
                value={level.role_name}
                onChange={(e) => set("role_name", e.target.value)}
                disabled={rolesLoading}
                className="flat-input h-9 px-3 text-sm w-full"
              >
                <option value="">{rolesLoading ? "Loading roles…" : "Select role"}</option>
                {roleOptions.map((r) => (
                  <option key={r.v} value={r.v}>
                    {r.l}
                  </option>
                ))}
              </select>
            </div>
          )}

          {level.approver_type === "custom" && (
            <div className="col-span-2">
              <label className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider block mb-1.5">
                Custom Approver
              </label>
              <EmployeePicker
                value={level.custom_approver}
                onChange={(employeeId, employee) =>
                  onChange({
                    ...level,
                    custom_approver: employeeId,
                    custom_approver_name: employee
                      ? employee.full_name?.trim()
                          || `${employee.first_name ?? ""} ${employee.last_name ?? ""}`.trim()
                          || employee.employee_code
                          || employeeId
                      : "",
                  })
                }
              />
            </div>
          )}

          <div>
            <label className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider block mb-1.5">
              SLA (hours)
            </label>
            <input
              type="number"
              min="1"
              value={level.sla_hours}
              onChange={(e) => set("sla_hours", e.target.value)}
              className="flat-input h-9 px-3 text-sm w-full"
            />
          </div>

          <div>
            <label className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider block mb-1.5">
              Escalate After (hours)
            </label>
            <input
              type="number"
              min="1"
              value={level.escalate_after_hours}
              onChange={(e) => set("escalate_after_hours", e.target.value)}
              placeholder="Optional"
              className="flat-input h-9 px-3 text-sm w-full"
            />
          </div>

          <div>
            <label className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider block mb-1.5">
              Escalate To
            </label>
            <select
              value={level.escalate_to}
              onChange={(e) => set("escalate_to", e.target.value as ApproverType | "")}
              className="flat-input h-9 px-3 text-sm w-full"
            >
              <option value="">None</option>
              {APPROVER_TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>

          <div className="col-span-2 flex flex-wrap gap-4 pt-1">
            <label className="flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={level.is_mandatory}
                onChange={(e) => set("is_mandatory", e.target.checked)}
                className="h-4 w-4 rounded border-border"
              />
              <span className="text-sm text-foreground">Mandatory step</span>
            </label>

            <label className="flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={level.auto_approve_on_timeout}
                onChange={(e) => set("auto_approve_on_timeout", e.target.checked)}
                className="h-4 w-4 rounded border-border"
              />
              <span className="text-sm text-foreground">Auto-approve on timeout</span>
            </label>

            <label className="flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={level.allow_delegation}
                onChange={(e) => set("allow_delegation", e.target.checked)}
                className="h-4 w-4 rounded border-border"
              />
              <span className="text-sm text-foreground">Allow delegation</span>
            </label>
          </div>
        </div>
      )}
    </div>
  );
}

function WorkflowModal({
  initial,
  roleOptions,
  rolesLoading,
  saving,
  error,
  onSave,
  onClose,
}: {
  initial: WorkflowForm;
  roleOptions: { v: string; l: string }[];
  rolesLoading: boolean;
  saving: boolean;
  error: string | null;
  onSave: (form: WorkflowForm) => void;
  onClose: () => void;
}) {
  const [form, setForm] = useState<WorkflowForm>(initial);

  const setField = <K extends keyof WorkflowForm>(k: K, v: WorkflowForm[K]) =>
    setForm((prev) => ({ ...prev, [k]: v }));

  const updateLevel = (index: number, updated: WorkflowStepForm) =>
    setForm((prev) => {
      const steps = [...prev.steps];
      steps[index] = updated;
      return { ...prev, steps };
    });

  const removeLevel = (index: number) =>
    setForm((prev) => ({
      ...prev,
      steps: prev.steps.filter((_, i) => i !== index),
    }));

  const addLevel = () =>
    setForm((prev) => ({
      ...prev,
      steps: [...prev.steps, emptyStep(prev.steps.length + 1)],
    }));

  const roleLabels = useMemo(
    () => Object.fromEntries(roleOptions.map((r) => [r.v, r.l])),
    [roleOptions],
  );

  const approvalChain = form.steps
    .map((step) =>
      step.approver_type === "role_based" && step.role_name
        ? roleLabels[step.role_name] ?? step.role_name
        : step.approver_type === "custom" && step.custom_approver_name
          ? step.custom_approver_name
          : APPROVER_TYPES.find((t) => t.value === step.approver_type)?.label ?? "—",
    )
    .join(" → ");

  const validationError = validateForm(form);
  const isValid = !validationError;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50"
      onClick={onClose}
    >
      <div
        className="relative bg-background border border-border rounded-xl shadow-xl flex flex-col w-[92vw] max-w-2xl max-h-[90vh] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="border-b border-border bg-card px-5 py-4 flex items-start justify-between gap-3 flex-shrink-0">
          <div>
            <h2 className="text-base font-semibold text-foreground">
              {initial.id ? "Edit Workflow" : "Create Workflow"}
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              Define approval steps, escalation rules, and SLA.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 flex items-center justify-center rounded-lg border border-border text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors flex-shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="overflow-y-auto flex-1 p-5 space-y-5">
          {(error || validationError) && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {error ?? validationError}
            </div>
          )}

          <div className="flat-card bg-card p-4 space-y-3">
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              Basic Info
            </p>

            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2">
                <label className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider block mb-1.5">
                  Workflow Name
                </label>
                <input
                  value={form.workflow_name}
                  onChange={(e) => setField("workflow_name", e.target.value)}
                  placeholder="e.g. Standard Leave Approval"
                  className="flat-input h-10 px-3 text-sm w-full"
                />
              </div>

              <div>
                <label className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider block mb-1.5">
                  Module
                </label>
                <select
                  value={form.module}
                  onChange={(e) => setField("module", e.target.value as WorkflowModule)}
                  className="flat-input h-10 px-3 text-sm w-full"
                >
                  {WORKFLOW_MODULES.map((m) => (
                    <option key={m.value} value={m.value}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider block mb-1.5">
                  Overall SLA (days)
                </label>
                <input
                  type="number"
                  min="1"
                  value={form.overall_sla_days}
                  onChange={(e) => setField("overall_sla_days", e.target.value)}
                  placeholder="Optional"
                  className="flat-input h-10 px-3 text-sm w-full"
                />
              </div>

              <div className="col-span-2 flex flex-wrap gap-4">
                <label className="flex items-center gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={form.is_active}
                    onChange={(e) => setField("is_active", e.target.checked)}
                    className="h-4 w-4 rounded border-border"
                  />
                  <span className="text-sm text-foreground">
                    Active — applied to new requests
                  </span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={form.is_default}
                    onChange={(e) => setField("is_default", e.target.checked)}
                    className="h-4 w-4 rounded border-border"
                  />
                  <span className="text-sm text-foreground">
                    Default workflow for this module
                  </span>
                </label>
              </div>
            </div>
          </div>

          {form.steps.length > 0 && (
            <div className="px-4 py-3 rounded-lg border border-border bg-secondary/40 flex items-center gap-2 flex-wrap">
              <GitBranch className="w-4 h-4 text-muted-foreground flex-shrink-0" />
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                Chain:
              </p>
              <p className="text-sm text-foreground font-medium">{approvalChain}</p>
            </div>
          )}

          <div className="space-y-3">
            <div>
              <p className="text-sm font-semibold text-foreground">Approval Steps</p>
              <p className="text-xs text-muted-foreground mt-0.5">
                {form.steps.length} step{form.steps.length !== 1 ? "s" : ""} configured
              </p>
            </div>

            {form.steps.map((level, i) => (
              <LevelRow
                key={level.key}
                level={level}
                index={i}
                total={form.steps.length}
                roleOptions={roleOptions}
                rolesLoading={rolesLoading}
                onChange={(updated) => updateLevel(i, updated)}
                onRemove={() => removeLevel(i)}
              />
            ))}

            <button
              type="button"
              onClick={addLevel}
              className="w-full px-4 py-2.5 rounded-lg border border-dashed border-border text-xs font-semibold text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors flex items-center justify-center gap-2"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Approval Step
            </button>
          </div>
        </div>

        <div className="border-t border-border bg-card px-5 py-4 flex justify-end gap-2 flex-shrink-0">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="px-4 py-2 rounded-lg border border-border text-sm font-semibold"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!isValid || saving}
            onClick={() => {
              if (isValid) onSave(form);
            }}
            className="px-4 py-2 rounded-lg bg-foreground text-primary-foreground text-sm font-semibold disabled:opacity-40 inline-flex items-center gap-2"
          >
            {saving && <Loader2 className="w-4 h-4 animate-spin" />}
            {initial.id ? "Save Changes" : "Create Workflow"}
          </button>
        </div>
      </div>
    </div>
  );
}

function WorkflowCard({
  workflow,
  roleLabels,
  onEdit,
  onDelete,
  onToggle,
  busy,
}: {
  workflow: ApprovalWorkflowConfigApi;
  roleLabels: Record<string, string>;
  onEdit: () => void;
  onDelete: () => void;
  onToggle: () => void;
  busy: boolean;
}) {
  const steps = (workflow.steps ?? [])
    .slice()
    .sort((a, b) => a.step_order - b.step_order);

  const chain = steps
    .map((step) => stepDisplayLabel(step, roleLabels))
    .join(" → ");

  return (
    <div className="rounded-xl border border-border bg-secondary/20 overflow-hidden">
      <div className="px-5 py-4 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <p className="text-sm font-semibold text-foreground">
              {workflow.workflow_name}
            </p>
            <span
              className={`text-[10px] font-semibold px-2 py-0.5 rounded-md border ${
                workflow.is_active
                  ? "bg-green-50 text-green-700 border-green-200"
                  : "bg-secondary text-muted-foreground border-border"
              }`}
            >
              {workflow.is_active ? "Active" : "Inactive"}
            </span>
            {workflow.is_default && (
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md border bg-blue-50 text-blue-700 border-blue-200">
                Default
              </span>
            )}
          </div>

          <p className="text-xs text-muted-foreground mt-1">
            {moduleLabel(workflow.module)} · {steps.length} step
            {steps.length !== 1 ? "s" : ""}
            {workflow.overall_sla_days != null
              ? ` · SLA ${workflow.overall_sla_days} days`
              : ""}
          </p>

          {chain && (
            <div className="mt-2 px-3 py-1.5 rounded-md bg-secondary/60 border border-border inline-flex items-center gap-2">
              <GitBranch className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0" />
              <p className="text-xs text-muted-foreground">{chain}</p>
            </div>
          )}
        </div>

        <div className="flex items-center gap-1 flex-shrink-0">
          <button
            type="button"
            onClick={onToggle}
            disabled={busy}
            className="px-2.5 py-1.5 rounded-md border border-border text-xs font-semibold hover:bg-secondary transition-colors disabled:opacity-50"
          >
            {workflow.is_active ? "Disable" : "Enable"}
          </button>
          <button
            type="button"
            onClick={onEdit}
            disabled={busy}
            className="w-8 h-8 flex items-center justify-center rounded-md border border-border hover:bg-secondary transition-colors text-muted-foreground disabled:opacity-50"
          >
            <Settings2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onDelete}
            disabled={busy}
            className="w-8 h-8 flex items-center justify-center rounded-md border border-border hover:bg-red-50 hover:text-red-500 transition-colors text-muted-foreground disabled:opacity-50"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="px-5 pb-4 flex flex-wrap gap-2">
        {steps.map((step) => (
          <div
            key={step.id}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-card border border-border text-xs"
          >
            <span className="text-muted-foreground">S{step.step_order}</span>
            <span className="font-semibold text-foreground">
              {stepDisplayLabel(step, roleLabels)}
            </span>
            <span className="text-muted-foreground">·</span>
            <span className="text-muted-foreground">{step.sla_hours}h SLA</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── Main page ─────────────────────────────────────────────────────────────────

export function SuperadminWorkflowSettings() {
  const queryClient = useQueryClient();
  const [modalForm, setModalForm] = useState<WorkflowForm | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);
  const [actionId, setActionId] = useState<string | null>(null);
  const [loadingEditId, setLoadingEditId] = useState<string | null>(null);

  const { data: roles = [], isLoading: rolesLoading } = useSystemRoleOptions();

  const roleLabels = useMemo(
    () => Object.fromEntries(roles.map((r) => [r.v, r.l])),
    [roles],
  );

  const workflowsQ = useQuery({
    queryKey: ["leave", "workflow-configs"],
    queryFn: () => listWorkflowConfigs(),
  });

  const saveMutation = useMutation({
    mutationFn: async (form: WorkflowForm) => {
      const payload = formToPayload(form);
      if (form.id) return updateWorkflowConfig(form.id, payload);
      return createWorkflowConfig(payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["leave", "workflow-configs"] });
      setModalForm(null);
      setModalError(null);
    },
    onError: (err: Error) => setModalError(err.message),
  });

  const toggleMutation = useMutation({
    mutationFn: async (workflow: ApprovalWorkflowConfigApi) => {
      setActionId(workflow.id);
      if (workflow.is_active) return deactivateWorkflowConfig(workflow.id);
      return activateWorkflowConfig(workflow.id);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["leave", "workflow-configs"] });
      setActionId(null);
    },
    onError: () => setActionId(null),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      setActionId(id);
      await deleteWorkflowConfig(id);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["leave", "workflow-configs"] });
      setActionId(null);
    },
    onError: () => setActionId(null),
  });

  const workflows = workflowsQ.data ?? [];
  const isBusy =
    saveMutation.isPending ||
    toggleMutation.isPending ||
    deleteMutation.isPending;

  const openCreate = () => {
    setModalError(null);
    setModalForm(emptyWorkflowForm());
  };

  const openEdit = async (workflow: ApprovalWorkflowConfigApi) => {
    setModalError(null);
    setLoadingEditId(workflow.id);
    try {
      const full = await getWorkflowConfig(workflow.id);
      setModalForm(apiToForm(full));
    } catch (err) {
      setModalError(err instanceof Error ? err.message : "Failed to load workflow.");
    } finally {
      setLoadingEditId(null);
    }
  };

  const handleSave = (form: WorkflowForm) => {
    setModalError(null);
    saveMutation.mutate(form);
  };

  const handleDelete = (id: string) => {
    if (!window.confirm("Deactivate this workflow? It will no longer apply to new requests.")) {
      return;
    }
    deleteMutation.mutate(id);
  };

  return (
    <>
      <div className="flat-card bg-card p-6 space-y-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold text-foreground">Workflow Settings</h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              Configure approval routing, escalation policies, and SLAs per module.
            </p>
          </div>

          <button
            type="button"
            onClick={openCreate}
            disabled={workflowsQ.isLoading}
            className="px-3 py-2 rounded-lg text-xs font-semibold bg-foreground text-primary-foreground inline-flex items-center gap-2 flex-shrink-0 disabled:opacity-50"
          >
            <Plus className="w-4 h-4" />
            New Workflow
          </button>
        </div>

        {workflowsQ.isError && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {(workflowsQ.error as Error).message}
          </div>
        )}

        <div className="grid grid-cols-3 gap-3">
          {[
            { label: "Total Workflows", value: workflows.length },
            { label: "Active", value: workflows.filter((w) => w.is_active).length },
            { label: "Inactive", value: workflows.filter((w) => !w.is_active).length },
          ].map((s) => (
            <div
              key={s.label}
              className="p-4 rounded-xl border border-border bg-secondary/30 text-center"
            >
              <p className="text-2xl font-semibold text-foreground">
                {workflowsQ.isLoading ? "—" : s.value}
              </p>
              <p className="text-xs text-muted-foreground mt-0.5">{s.label}</p>
            </div>
          ))}
        </div>

        <div className="space-y-3">
          {workflowsQ.isLoading ? (
            <div className="py-12 flex items-center justify-center text-muted-foreground gap-2">
              <Loader2 className="w-5 h-5 animate-spin" />
              <span className="text-sm">Loading workflows…</span>
            </div>
          ) : workflows.length === 0 ? (
            <div className="py-12 text-center rounded-xl border border-dashed border-border">
              <p className="text-sm font-semibold text-foreground">No workflows yet</p>
              <p className="text-xs text-muted-foreground mt-1">
                Click &quot;New Workflow&quot; to create your first approval flow.
              </p>
            </div>
          ) : (
            workflows.map((wf) => (
              <WorkflowCard
                key={wf.id}
                workflow={wf}
                roleLabels={roleLabels}
                onEdit={() => void openEdit(wf)}
                onDelete={() => handleDelete(wf.id)}
                onToggle={() => toggleMutation.mutate(wf)}
                busy={(isBusy && actionId === wf.id) || loadingEditId === wf.id}
              />
            ))
          )}
        </div>
      </div>

      {modalForm && (
        <WorkflowModal
          initial={modalForm}
          roleOptions={roles}
          rolesLoading={rolesLoading}
          saving={saveMutation.isPending}
          error={modalError}
          onSave={handleSave}
          onClose={() => {
            if (!saveMutation.isPending) {
              setModalForm(null);
              setModalError(null);
            }
          }}
        />
      )}
    </>
  );
}
