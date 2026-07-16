import { apiAuthHeaders, apiUrl } from "../../api/apiBase";

export interface OffboardingClearanceChecklistApi {
  id: string;
  employee_id: string;
  employee_code: string;
  employee_name: string;
  laptop_returned: boolean;
  id_card_returned: boolean;
  knowledge_transfer_done: boolean;
  email_access_disabled: boolean;
  assets_cleared: boolean;
  clearance_remarks?: string | null;
  clearance_progress: number;
}

export interface OffboardingClearanceChecklistPayload {
  employee_id: string;
  laptopReturned: boolean;
  idCardReturned: boolean;
  knowledgeTransferDone: boolean;
  emailAccessDisabled: boolean;
  assetsCleared: boolean;
  clearanceRemarks?: string;
}

interface ClearanceChecklistListResponse {
  clearance_checklist_details?: OffboardingClearanceChecklistApi[];
}

async function parseApiError(response: Response) {
  try {
    const data = await response.json();
    return data?.detail || data?.non_field_errors || JSON.stringify(data);
  } catch {
    return `Request failed with status ${response.status}`;
  }
}

export async function getAdminOffboardingClearanceChecklist(employeeId?: string) {
  const query = employeeId ? `?employee_id=${encodeURIComponent(employeeId)}` : "";
  const response = await fetch(apiUrl(`/api/admin/offbording/clearance-checklist/${query}`), {
    method: "GET",
    headers: apiAuthHeaders(),
  });

  if (!response.ok) {
    throw new Error(await parseApiError(response));
  }

  const data = (await response.json()) as ClearanceChecklistListResponse;
  return data.clearance_checklist_details ?? [];
}

export async function saveAdminOffboardingClearanceChecklist(payload: OffboardingClearanceChecklistPayload) {
  const existing = await getAdminOffboardingClearanceChecklist(payload.employee_id);
  const saved = existing[0];
  const url = saved?.employee_id
    ? `/api/admin/offbording/clearance-checklist/${saved.employee_id}/`
    : "/api/admin/offbording/clearance-checklist/";
  const method = saved?.employee_id ? "PATCH" : "POST";

  const response = await fetch(apiUrl(url), {
    method,
    headers: apiAuthHeaders(),
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error(await parseApiError(response));
  }

  return (await response.json()) as OffboardingClearanceChecklistApi;
}
