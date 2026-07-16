import { apiAuthHeaders, apiUrl } from "../../api/apiBase";

export interface OffboardingEmployeeInformationApi {
  employee_id: string;
  employee_name: string;
  department: string | null;
  designation: string | null;
  reporting_manager: string | null;
  date_of_joining: string | null;
  notice_period_days: number | null;
}

interface OffboardingEmployeeInformationResponse {
  employee_information?: OffboardingEmployeeInformationApi[];
}

async function parseApiError(response: Response) {
  try {
    const data = await response.json();
    return data?.detail || data?.non_field_errors || JSON.stringify(data);
  } catch {
    return `Request failed with status ${response.status}`;
  }
}

export async function getAdminOffboardingEmployeeInformation(employeeId?: string) {
  const query = employeeId ? `?employee_id=${encodeURIComponent(employeeId)}` : "";
  const response = await fetch(apiUrl(`/api/admin/offbording/employee-information/${query}`), {
    method: "GET",
    headers: apiAuthHeaders(),
  });

  if (!response.ok) {
    throw new Error(await parseApiError(response));
  }

  const data = (await response.json()) as OffboardingEmployeeInformationResponse;
  return data.employee_information ?? [];
}