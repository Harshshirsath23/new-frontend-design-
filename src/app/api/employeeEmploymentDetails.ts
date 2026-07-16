import { Employee } from "../components/employees/mockData";

export type ProbationPeriodUnit = "days" | "months";

/** Convert admin probation input to stored days (months use 30-day blocks). */
export function probationInputToDays(
  value: number | string | null | undefined,
  unit: ProbationPeriodUnit = "days",
): number | null {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) return null;
  const rounded = Math.round(n);
  if (rounded === 0) return 0;
  return unit === "months" ? rounded * 30 : rounded;
}

import { apiAuthHeaders, resolveApiBase } from '../../api/apiBase';
const API_BASE_URL = resolveApiBase();

const MY_EMPLOYMENT_DETAILS_URL = `${API_BASE_URL}/api/employee/my-employment/`;
const adminEmploymentDetailsUrl = (employeeId: string) =>
  `${API_BASE_URL}/api/admin/employees/${encodeURIComponent(employeeId)}/employment-details/`;
const adminProfileUrl = (employeeId: string) =>
  `${API_BASE_URL}/api/admin/employees/${encodeURIComponent(employeeId)}/profile/`;

export interface EmployeeEmploymentDetailsApi {
  employee_id: string | null;
  employee_category_id: number | string | null;
  employee_category: string | null;
  department_id: string | null;
  department: string | null;
  team_id: string | null;
  team: string | null;
  designation_id: string | null;
  designation: string | null;
  shift_id: string | null;
  shift_definition_id?: string | null;
  shift_master_id?: string | null;
  shift: string | null;
  work_location_id: number | string | null;
  work_location: string | null;
  leave_policy_id: string | null;
  leave_policy: string | null;
  leave_policy_effective_from: string | null;
  employee_type_id: number | string | null;
  employee_type: string | null;
  grade_band_id?: string | null;
  grade_band?: string | null;
  confirmation_date: string | null;
  employment_status: string | null;
  probation_period: string | null;
  probation_period_days?: number | string | null;
  notice_period: string | null;
  notice_period_days: number | string | null;
  referred_by_id: number | string | null;
  referred_by_employee_id?: string | null;
  referred_by: string | null;
  reporting_to_id: string | null;
  reporting_to: string | null;
  functional_manager_id: string | null;
  functional_manager: string | null;
  hr_partner_id: string | null;
  hr_partner: string | null;
  support_to_client?: string | null;
  cost_center?: string | null;
  division_id?: string | number | null;
  division?: string | null;
  on_site_director_id?: string | null;
  on_site_director?: string | null;
  batch?: string | null;
  client?: string | null;
  building_id?: number | string | null;
  building?: string | null;
  floor_id?: number | string | null;
  floor?: string | null;
  head_count?: number | string | null;
  increment_due_month?: string | null;
}

export type EmploymentDetailsSubmitPayload = Partial<{
  department_id: string | null;
  sub_department_id: string | null;
  team_id: string | null;
  designation_id: string | null;
  employee_type_id: number | null;
  employment_type_id: number | null;
  employee_category_id: number | null;
  work_location_id: number | null;
  shift_id: string | null;
  confirmation_date: string | null;
  employment_status: string | null;
  probation_period_days: number | null;
  probation_status: string | null;
  notice_period_days: number | null;
  referred_by_id: number | null;
  referred_by_employee_id: string | null;
  referred_by: string | null;
  source_of_hire_id: number | null;
  reporting_to_id: string | null;
  reporting_manager_id: string | null;
  functional_manager_id: string | null;
  hr_partner_id: string | null;
  grade_band_id: string | null;
  support_to_client: string | null;
  cost_center: string | null;
  division_id: number | null;
  on_site_director_id: string | null;
  batch: string | null;
  client: string | null;
  building_id: number | null;
  floor_id: number | null;
  head_count: number | null;
  increment_due_month: string | null;
  remarks: string;
}>;

interface EmploymentDetailsResponse {
  employment_details?: EmployeeEmploymentDetailsApi;
}


async function parseApiError(response: Response) {
  try {
    const data = await response.json();
    return data?.detail || data?.non_field_errors || JSON.stringify(data);
  } catch {
    return `Request failed with status ${response.status}`;
  }
}

function toInputDate(value: string | null | undefined) {
  if (!value) return "";
  const match = /^(\d{2})-(\d{2})-(\d{4})$/.exec(value);
  if (match) return `${match[3]}-${match[2]}-${match[1]}`;
  return value;
}

function toNumericDisplay(value: string | number | null | undefined) {
  if (value == null) return "";
  if (typeof value === "number") return String(value);
  const match = value.match(/\d+/);
  return match?.[0] ?? "";
}

export async function getMyEmploymentDetails() {
  const response = await fetch(MY_EMPLOYMENT_DETAILS_URL, {
    method: "GET",
    headers: apiAuthHeaders(),
  });

  if (!response.ok) {
    throw new Error(await parseApiError(response));
  }

  const data = (await response.json()) as EmploymentDetailsResponse;
  return data.employment_details;
}

export async function getAdminEmployeeEmploymentDetails(employeeId: string) {
  const response = await fetch(adminEmploymentDetailsUrl(employeeId), {
    method: "GET",
    headers: apiAuthHeaders(),
  });

  if (!response.ok) {
    throw new Error(await parseApiError(response));
  }

  const data = (await response.json()) as EmploymentDetailsResponse;
  return data.employment_details;
}

export async function patchAdminEmployeeEmploymentDetails(
  employeeId: string,
  payload: EmploymentDetailsSubmitPayload
) {
  const response = await fetch(adminEmploymentDetailsUrl(employeeId), {
    method: "PATCH",
    headers: apiAuthHeaders(),
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error(await parseApiError(response));
  }

  const data = (await response.json()) as EmploymentDetailsResponse;
  return data.employment_details;
}

export async function patchAdminEmployeeProfileEmploymentDetails(
  employeeId: string,
  payload: { team?: string | null }
) {
  const response = await fetch(adminProfileUrl(employeeId), {
    method: "PATCH",
    headers: apiAuthHeaders(),
    body: JSON.stringify({ employment_details: payload }),
  });

  if (!response.ok) {
    throw new Error(await parseApiError(response));
  }

  return response.json();
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function employmentDisplayLabel(value: string | null | undefined): string {
  const text = (value ?? "").trim();
  if (!text || UUID_RE.test(text)) return "";
  return text;
}

export function employmentDetailsToEmployee(
  employee: Employee,
  details: EmployeeEmploymentDetailsApi
): Employee {
  return {
    ...employee,
    employeeId: details.employee_id ?? employee.employeeId,
    employeeCategory: employmentDisplayLabel(details.employee_category),
    department: employmentDisplayLabel(details.department),
    teamId: details.team_id ?? undefined,
    team: employmentDisplayLabel(details.team),
    designation: employmentDisplayLabel(details.designation),
    shift: employmentDisplayLabel(details.shift),
    location: employmentDisplayLabel(details.work_location),
    employeeType: employmentDisplayLabel(details.employee_type),
    client: employmentDisplayLabel(details.client),
    supportToClientList: employmentDisplayLabel(details.support_to_client),
    grade: employmentDisplayLabel(details.grade_band),
    costCenter: details.cost_center ?? "",
    division: employmentDisplayLabel(details.division),
    onSiteDirector: employmentDisplayLabel(details.on_site_director),
    batch: employmentDisplayLabel(details.batch),
    headCount: details.head_count == null ? "" : String(details.head_count),
    incrementDueMonth: details.increment_due_month ?? "",
    building: employmentDisplayLabel(details.building),
    floor: employmentDisplayLabel(details.floor),
    confirmationDate: toInputDate(details.confirmation_date),
    employmentStatus: details.employment_status ?? "",
    probationPeriod: toNumericDisplay(
      details.probation_period_days ?? details.probation_period,
    ),
    noticePeriod: toNumericDisplay(details.notice_period),
    noticePeriodDays: details.notice_period_days == null ? "" : String(details.notice_period_days),
    referredById: details.referred_by_employee_id ?? undefined,
    referredBy: details.referred_by ?? "",
    reportingToId: details.reporting_to_id ?? undefined,
    reportingTo: details.reporting_to ?? "",
    functionalManagerId: details.functional_manager_id ?? undefined,
    functionalManager: details.functional_manager ?? "",
    hrPartnerId: details.hr_partner_id ?? undefined,
    hrPartner: details.hr_partner ?? "",

    supportToClientListId: undefined,
    gradeId: details.grade_band_id ?? undefined,
    costCenterId: undefined,
    divisionId: details.division_id ?? undefined,
    onSiteDirectorId: details.on_site_director_id ?? undefined,
    batchId: undefined,
    buildingId: details.building_id ?? undefined,
    floorId: details.floor_id ?? undefined,
  };
}
