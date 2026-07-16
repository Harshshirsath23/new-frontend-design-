import { apiAuthHeaders, apiUrl } from "../../api/apiBase";

export interface ResignationTypeChoiceApi {
  id: number;
  code: string;
  label: string;
}

export interface OffboardingResignationDetailsApi {
  id: string;
  employee_id: string;
  employee_code: string;
  employee_name: string;
  resignation_date: string;
  last_working_day: string;
  notice_period_days: number;
  resignation_type: number;
  resignation_type_code?: string;
  resignation_type_label?: string;
  reason_for_leaving?: string | null;
}

export interface OffboardingResignationDetailsPayload {
  employee_id: string;
  resignationDate: string;
  lastWorkingDay: string;
  noticePeriodDays: number;
  resignationType: number;
  reasonForLeaving?: string;
}

interface ResignationTypeChoicesResponse {
  resignation_types?: ResignationTypeChoiceApi[];
}

interface ResignationDetailsListResponse {
  resignation_details?: OffboardingResignationDetailsApi[];
}

async function parseApiError(response: Response) {
  try {
    const data = await response.json();
    return data?.detail || data?.non_field_errors || JSON.stringify(data);
  } catch {
    return `Request failed with status ${response.status}`;
  }
}

export async function getAdminOffboardingResignationTypes() {
  const response = await fetch(apiUrl("/api/admin/offbording/resignation-types/choices/"), {
    method: "GET",
    headers: apiAuthHeaders(),
  });

  if (!response.ok) {
    throw new Error(await parseApiError(response));
  }

  const data = (await response.json()) as ResignationTypeChoicesResponse;
  return data.resignation_types ?? [];
}

export async function getAdminOffboardingResignationDetails(employeeId?: string) {
  const query = employeeId ? `?employee_id=${encodeURIComponent(employeeId)}` : "";
  const response = await fetch(apiUrl(`/api/admin/offbording/resignation-details/${query}`), {
    method: "GET",
    headers: apiAuthHeaders(),
  });

  if (!response.ok) {
    throw new Error(await parseApiError(response));
  }

  const data = (await response.json()) as ResignationDetailsListResponse;
  return data.resignation_details ?? [];
}

export async function saveAdminOffboardingResignationDetails(payload: OffboardingResignationDetailsPayload) {
  const existing = await getAdminOffboardingResignationDetails(payload.employee_id);
  const saved = existing[0];
  const url = saved?.employee_id
    ? `/api/admin/offbording/resignation-details/${saved.employee_id}/`
    : "/api/admin/offbording/resignation-details/";
  const method = saved?.employee_id ? "PATCH" : "POST";

  const response = await fetch(apiUrl(url), {
    method,
    headers: apiAuthHeaders(),
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error(await parseApiError(response));
  }

  return (await response.json()) as OffboardingResignationDetailsApi;
}