import api from "../../../api/client";

export const WORKFLOW_MODULES = [
  { value: "leave", label: "Leave" },
  { value: "comp_off", label: "Comp Off" },
  { value: "gate_pass", label: "Gate Pass" },
  { value: "short_leave", label: "Short Leave" },
  { value: "out_duty", label: "Out Duty" },
  { value: "regularization", label: "Regularization" },
  { value: "encashment", label: "Encashment" },
] as const;

export const APPROVER_TYPES = [
  { value: "reporting_manager", label: "Reporting Manager" },
  { value: "role_based", label: "Role Based" },
  { value: "dept_head", label: "Department Head" },
  { value: "hr", label: "HR" },
  { value: "custom", label: "Custom" },
] as const;

export type WorkflowModule = (typeof WORKFLOW_MODULES)[number]["value"];
export type ApproverType = (typeof APPROVER_TYPES)[number]["value"];

export interface ApprovalWorkflowStepApi {
  id: string;
  step_order: number;
  approver_type: ApproverType;
  role_name: string | null;
  custom_approver: string | null;
  custom_approver_name?: string | null;
  sla_hours: number;
  auto_approve_on_timeout: boolean;
  is_mandatory: boolean;
  escalate_after_hours: number | null;
  escalate_to: ApproverType | null;
  allow_delegation: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface ApprovalWorkflowConfigApi {
  id: string;
  module: WorkflowModule;
  workflow_name: string;
  is_default: boolean;
  is_active: boolean;
  overall_sla_days: number | null;
  version?: number;
  step_count?: number;
  steps: ApprovalWorkflowStepApi[];
  created_at?: string;
  updated_at?: string;
}

export type ApprovalWorkflowStepPayload = {
  step_order: number;
  approver_type: ApproverType;
  role_name?: string | null;
  custom_approver?: string | null;
  sla_hours: number;
  auto_approve_on_timeout?: boolean;
  is_mandatory?: boolean;
  escalate_after_hours?: number | null;
  escalate_to?: ApproverType | null;
  allow_delegation?: boolean;
};

export type ApprovalWorkflowConfigPayload = {
  module: WorkflowModule;
  workflow_name: string;
  is_default?: boolean;
  is_active?: boolean;
  overall_sla_days?: number | null;
  steps: ApprovalWorkflowStepPayload[];
};

function extractData<T>(response: { data: unknown }): T {
  const payload = response.data as { data?: T } | T;
  if (payload && typeof payload === "object" && payload !== null && "data" in payload) {
    return (payload.data as T) ?? (payload as T);
  }
  return payload as T;
}

function extractList<T>(response: { data: unknown }): T[] {
  const payload = response.data as
    | { data?: T[] | { results?: T[]; items?: T[] } }
    | T[]
    | { results?: T[]; items?: T[] };

  if (Array.isArray(payload)) return payload;

  if (payload && typeof payload === "object" && "data" in payload) {
    const inner = payload.data;
    if (Array.isArray(inner)) return inner;
    if (inner && typeof inner === "object") {
      return (inner as { results?: T[]; items?: T[] }).results
        ?? (inner as { results?: T[]; items?: T[] }).items
        ?? [];
    }
  }

  if (payload && typeof payload === "object") {
    return (payload as { results?: T[]; items?: T[] }).results
      ?? (payload as { results?: T[]; items?: T[] }).items
      ?? [];
  }

  return [];
}

export async function listWorkflowConfigs(params?: {
  module?: WorkflowModule;
  is_active?: boolean;
}): Promise<ApprovalWorkflowConfigApi[]> {
  const response = await api.get("/leave/workflow-configs/", { params });
  return extractList<ApprovalWorkflowConfigApi>(response);
}

export async function getWorkflowConfig(id: string): Promise<ApprovalWorkflowConfigApi> {
  const response = await api.get(`/leave/workflow-configs/${id}/`);
  return extractData<ApprovalWorkflowConfigApi>(response);
}

export async function createWorkflowConfig(
  payload: ApprovalWorkflowConfigPayload,
): Promise<ApprovalWorkflowConfigApi> {
  const response = await api.post("/leave/workflow-configs/", payload);
  return extractData<ApprovalWorkflowConfigApi>(response);
}

export async function updateWorkflowConfig(
  id: string,
  payload: ApprovalWorkflowConfigPayload,
): Promise<ApprovalWorkflowConfigApi> {
  const response = await api.put(`/leave/workflow-configs/${id}/`, payload);
  return extractData<ApprovalWorkflowConfigApi>(response);
}

export async function deleteWorkflowConfig(id: string): Promise<void> {
  await api.delete(`/leave/workflow-configs/${id}/`);
}

export async function activateWorkflowConfig(id: string): Promise<ApprovalWorkflowConfigApi> {
  const response = await api.post(`/leave/workflow-configs/${id}/activate/`);
  return extractData<ApprovalWorkflowConfigApi>(response);
}

export async function deactivateWorkflowConfig(id: string): Promise<ApprovalWorkflowConfigApi> {
  const response = await api.post(`/leave/workflow-configs/${id}/deactivate/`);
  return extractData<ApprovalWorkflowConfigApi>(response);
}

export async function setDefaultWorkflowConfig(id: string): Promise<ApprovalWorkflowConfigApi> {
  const response = await api.post(`/leave/workflow-configs/${id}/set_default/`);
  return extractData<ApprovalWorkflowConfigApi>(response);
}

export function approverTypeLabel(value: string): string {
  return APPROVER_TYPES.find((t) => t.value === value)?.label ?? value;
}

export function moduleLabel(value: string): string {
  return WORKFLOW_MODULES.find((m) => m.value === value)?.label ?? value;
}

export function stepDisplayLabel(
  step: Pick<ApprovalWorkflowStepApi, "approver_type" | "role_name" | "custom_approver_name">,
  roleLabels?: Record<string, string>,
): string {
  if (step.approver_type === "role_based" && step.role_name) {
    return roleLabels?.[step.role_name] ?? step.role_name;
  }
  if (step.approver_type === "custom" && step.custom_approver_name) {
    return step.custom_approver_name;
  }
  return approverTypeLabel(step.approver_type);
}
