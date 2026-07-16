/**
 * Add Employee API — Admin Side
 *
 * All calls go to the Django backend via the shared axios client.
 * Token is injected by the interceptor in client.ts (patched separately).
 *
 * Endpoints:
 *   GET    /api/admin/employees/shift-definitions/
 *   POST   /api/admin/employees/rehire/
 *   GET    /api/admin/employees/former/
 *   POST   /api/admin/employees/bulk-import/
 *   GET    /api/admin/employees/bulk-import/template/
 *   POST   /api/admin/employees/draft/
 *   GET    /api/admin/employees/draft/<draft_id>/
 */

import api from './client';

// ─── Types ────────────────────────────────────────────────────────────────────

export interface AddEmployeePayload {
  // Section 1 – Basic
  employee_code: string;
  first_name: string;
  last_name: string;
  date_of_birth: string;
  /** Optional — employee can be added without a joining date and it can be filled in later. */
  joining_date?: string | null;
  official_email: string;
  mobile_number: string;
  emergency_contact_name: string;
  emergency_contact_number: string;
  gender?: string | null;
  salutation?: string | null;
  middle_name?: string | null;
  marital_status?: string | null;
  blood_group?: string | null;
  personal_email?: string | null;
  alternate_mobile_number?: string | null;
  date_of_confirmation?: string | null;
  employee_status?: string;
  referred_by?: string | null;
  onboarding_policy?: string | null;
  allow_employee_to_fill_information?: boolean;
  probation_period?: number | null;
  /** Preferred field — total probation length stored as days. */
  probation_period_days?: number | null;
  employee_number_series?: string | null;
  father_name?: string | null;
  spouse_name?: string | null;
  emergency_contact_relationship?: string | null;
  profile_photo?: string | null;
  // Section 2 – Job
  employment_type?: string | null;
  department?: string | null;
  designation?: string | null;
  work_location?: string | null;
  company?: string | null;
  business_unit?: string | null;
  grade?: string | null;
  shift?: string | null;
  reporting_manager?: string | null;
  employee_category?: string | null;
  team?: string | null;
  division?: string | null;
  on_site_director?: string | null;
  support_to_client?: string | null;
  cost_center?: string | null;
  batch?: string | null;
  client?: string | null;
  head_count?: number | null;
  increment_due_month?: string | null;
  building?: string | null;
  floor?: string | null;
  // Section 3 – Attendance
  weekly_off?: string | null;
  working_hours_start?: string | null;
  working_hours_end?: string | null;
  weekly_off_days?: string[];
  attendance_tracking_mode?: string | null;
  shift_schedule?: string | null;
  // Section 4 – Payroll
  salary_structure?: string | null;
  basic_salary?: number | null;
  bank_account?: {
    bank_name?: string;
    account_number?: string;
    ifsc_code?: string;
    account_type?: string;
    account_holder_name?: string;
  } | null;
  pan_number?: string | null;
  // Section 5 – Leave
  leave_policy?: string | null;
  annual_leave_balance?: number | null;
  sick_leave_balance?: number | null;
  leave_entitlement?: string | null;
  // Section 6 – Background
  verification_status?: string | null;
  agency_name?: string | null;
  verified_by?: string | null;
  reference_number?: string | null;
  background_remarks?: string | null;
  // Section 7 – Assets
  assets?: Array<{
    asset_name: string;
    asset_id: string;
    asset_category?: string;
    asset_condition?: string;
    serial_number?: string;
    asset_assign_date: string;
    asset_return_date?: string;
    asset_status?: string;
    asset_remarks?: string;
  }>;
  // Section 8 – Account
  temporary_password?: string | null;
  send_welcome_email?: boolean;
  system_role?: string | null;
  // Misc
  aadhaar_number?: string | null;
  uan_number?: string | null;
  esi_number?: string | null;
  height?: number | null;
  weight?: number | null;
  qualification?: string | null;
  facility_food?: string | null;
  facility_wfh?: string | null;
  facility_cab?: string | null;
  facility_pickup_drop?: string | null;
  facility_route?: string | null;
  pf_enabled?: boolean;
  esi_enabled?: boolean;
  lwf_enabled?: boolean;
  pf_number?: string | null;
  lwf_number?: string | null;
  pension_on_higher_wages?: boolean;
  payment_type?: string | null;
  passport_number?: string | null;
  is_draft?: boolean;
  is_active?: boolean;
  is_bulk_import?: boolean;
}

export interface AddEmployeeResponse {
  employee_id: string;
  employee_code: string;
  full_name: string;
  official_email: string;
  mobile_number: string;
  employee_status: string;
  company: { id: string; code: string | null; name: string | null } | null;
  department: { id: string; code: string | null; name: string | null } | null;
  designation: { id: string; code: string | null; name: string | null } | null;
  is_draft: boolean;
  is_active: boolean;
  welcome_email_status?: 'sent' | 'queued' | 'skipped' | 'failed' | null;
  welcome_email_reason?: string | null;
}

export interface FormerEmployee {
  employee_id: string;
  employee_code: string;
  full_name: string;
  department: string | null;
  designation: string | null;
  last_working_date: string | null;
  separation_reason: string | null;
  status: string;
  profile_picture_url: string | null;
}

export interface RehirePayload {
  former_employee_id: string;
  rehire_date: string;
  new_employee_code?: string;
  rehire_remarks?: string;
  restore_salary?: boolean;
  restore_assets?: boolean;
  restore_leaves?: boolean;
  employment_type?: string | null;
  department?: string | null;
  designation?: string | null;
  reporting_manager?: string | null;
  work_location?: string | null;
  shift?: string | null;
  username?: string | null;
  temporary_password?: string | null;
  send_welcome_email?: boolean;
  // Contact fields required for rehire
  official_email?: string;
  mobile_number?: string;
  personal_email?: string;
  alternate_mobile_number?: string;
  emergency_contact_name?: string;
  emergency_contact_number?: string;
  emergency_contact_relationship?: string | null;
}

export interface BulkImportResult {
  total_rows: number;
  success_count: number;
  failed_count: number;
  results: Array<{
    row: number;
    employee_code: string | null;
    status: 'success' | 'failed';
    errors?: Record<string, string>;
  }>;
}

export interface DraftResponse {
  draft_id: string;
  draft_type: string;
  saved_at: string;
}

// ─── API Functions ─────────────────────────────────────────────────────────────

export interface ShiftDefinitionOption {
  id: string;
  shift_definition_id?: string;
  name: string;
  code: string;
  label?: string;
  start_time?: string;
  end_time?: string;
}

const BASE = '/admin/employees';

/** GET /api/admin/employees/shift-definitions/ — mst_shift_definition options */
export async function listAddEmployeeShiftDefinitions(
  search?: string,
): Promise<ShiftDefinitionOption[]> {
  const res = await api.get<ShiftDefinitionOption[]>(`${BASE}/shift-definitions/`, {
    params: search ? { q: search } : undefined,
  });
  return res.data ?? [];
}

/** POST /api/admin/employees/add/ */
export async function createEmployee(
  payload: AddEmployeePayload,
): Promise<AddEmployeeResponse> {
  const res = await api.post<AddEmployeeResponse>(`${BASE}/add/`, payload);
  return res.data;
}

/** POST /api/admin/employees/rehire/ */
export async function rehireEmployee(
  payload: RehirePayload,
): Promise<AddEmployeeResponse> {
  const res = await api.post<AddEmployeeResponse>(`${BASE}/rehire/`, payload);
  return res.data;
}

/** GET /api/admin/employees/former/ */
export async function getFormerEmployees(params?: {
  search?: string;
  department_id?: string;
  designation_id?: string;
  reason?: string;
}): Promise<FormerEmployee[]> {
  const res = await api.get<FormerEmployee[]>(`${BASE}/former/`, { params });
  return res.data;
}

/** POST /api/admin/employees/bulk-import/ */
export async function bulkImportEmployees(
  file: File,
  options?: {
    sendWelcomeEmail?: boolean;
    allowEmployeeToFillInformation?: boolean;
  },
): Promise<BulkImportResult> {
  const form = new FormData();
  form.append('file', file);
  if (options?.sendWelcomeEmail) {
    form.append('send_welcome_email', 'true');
  }
  if (options?.allowEmployeeToFillInformation !== false) {
    form.append('allow_employee_to_fill_information', 'true');
  } else {
    form.append('allow_employee_to_fill_information', 'false');
  }
  const res = await api.post<BulkImportResult>(`${BASE}/bulk-import/`, form, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return res.data;
}

/** GET /api/admin/employees/bulk-import/template/ — returns a Blob */
export async function downloadBulkImportTemplate(): Promise<Blob> {
  const res = await api.get(`${BASE}/bulk-import/template/`, {
    responseType: 'blob',
  });
  return res.data as Blob;
}

/** POST /api/admin/employees/draft/ */
export async function saveDraft(
  draftData: Record<string, unknown>,
  draftType: 'new' | 'rehire' = 'new',
  draftId?: string,
): Promise<DraftResponse> {
  const res = await api.post<DraftResponse>(`${BASE}/draft/`, {
    draft_data: draftData,
    draft_type: draftType,
    ...(draftId ? { draft_id: draftId } : {}),
  });
  return res.data;
}

/** GET /api/admin/employees/draft/<draft_id>/ */
export async function getDraft(draftId: string): Promise<Record<string, unknown>> {
  const res = await api.get<Record<string, unknown>>(`${BASE}/draft/${draftId}/`);
  return res.data;
}

// ─── Employee Verification ────────────────────────────────────────────────────

export type VerificationAction = 'duplicate' | 'rehire' | 'create_new';

export interface VerificationEmployeeCard {
  employee_id: string;
  employee_code: string;
  employee_name: string;
  employee_status: string;
  designation: string | null;
  department: string | null;
  date_of_joining: string | null;
}

export interface EmployeeVerificationResponse {
  action: VerificationAction;
  employee: VerificationEmployeeCard | null;
  message: string;
}

/**
 * POST /api/admin/employees/verify/
 *
 * Lookup-only — never creates or modifies employee records.
 * At least one of aadhaar_number or pan_number must be provided.
 */
export async function verifyEmployee(params: {
  aadhaar_number?: string;
  pan_number?: string;
}): Promise<EmployeeVerificationResponse> {
  const res = await api.post<EmployeeVerificationResponse>(
    `${BASE}/verify/`,
    params,
  );
  return res.data;
}
