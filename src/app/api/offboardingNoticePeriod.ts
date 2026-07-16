import { apiAuthHeaders, apiUrl } from "../../api/apiBase";

export interface OffboardingNoticePeriodApi {
  id: string;
  employee_id: string;
  employee_code: string;
  employee_name: string;
  notice_start_date: string;
  notice_end_date: string;
  notice_period_days: number;
  buyout_required: boolean;
  notice_period_waiver: boolean;
  early_release_approved: boolean;
}

export interface OffboardingNoticePeriodPayload {
  employee_id: string;
  noticeStartDate: string;
  noticeEndDate: string;
  buyoutRequired: boolean;
  noticePeriodWaiver: boolean;
  earlyReleaseApproved: boolean;
}

interface NoticePeriodListResponse {
  notice_period_details?: OffboardingNoticePeriodApi[];
}

async function parseApiError(response: Response) {
  try {
    const data = await response.json();
    return data?.detail || data?.non_field_errors || JSON.stringify(data);
  } catch {
    return `Request failed with status ${response.status}`;
  }
}

export async function getAdminOffboardingNoticePeriod(employeeId?: string) {
  const query = employeeId ? `?employee_id=${encodeURIComponent(employeeId)}` : "";
  const response = await fetch(apiUrl(`/api/admin/offbording/notice-period/${query}`), {
    method: "GET",
    headers: apiAuthHeaders(),
  });

  if (!response.ok) {
    throw new Error(await parseApiError(response));
  }

  const data = (await response.json()) as NoticePeriodListResponse;
  return data.notice_period_details ?? [];
}

export async function saveAdminOffboardingNoticePeriod(payload: OffboardingNoticePeriodPayload) {
  const existing = await getAdminOffboardingNoticePeriod(payload.employee_id);
  const saved = existing[0];
  const url = saved?.employee_id
    ? `/api/admin/offbording/notice-period/${saved.employee_id}/`
    : "/api/admin/offbording/notice-period/";
  const method = saved?.employee_id ? "PATCH" : "POST";

  const response = await fetch(apiUrl(url), {
    method,
    headers: apiAuthHeaders(),
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error(await parseApiError(response));
  }

  return (await response.json()) as OffboardingNoticePeriodApi;
}
