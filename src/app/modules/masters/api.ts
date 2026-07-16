import type { MasterListQuery, MasterRecord, PaginatedMasterResponse } from "./types";

import { resolveApiBase, tenantDomainHeaders } from '../../../api/apiBase';
import { getTenantSchema,  } from '../../../api/authClient';
const API_BASE_URL = resolveApiBase();

const BASE_URL = `${API_BASE_URL}/api/masters`;
const DEMO_STORAGE_PREFIX = "hrms-superadmin-demo-masters";
const DELETED_STORAGE_PREFIX = "hrms-deleted-master-ids";
const ALLOW_DEMO_MASTER_FALLBACK =
  import.meta.env.VITE_ALLOW_DEMO_MASTER_FALLBACK === "true";

// These keys must NEVER be seeded from demo data — always fetched from the real API.
const REAL_API_ONLY_MASTERS = new Set([
  "ReportingManager",
  "ShiftMaster",
  "ShiftRotation",
  "AttendanceShiftDefinition",
  "AttendanceShiftType",
  "ShiftType",
  "AttendanceStatus",
  "AttendanceTrackingMode",
  "AttendanceScheme",
  "AttendancePolicy",
  "AttendanceCycle",
  "AttendanceMatrixLockConfig",
  "EmployeeAttendanceConfig",
  "AttendanceEmployeeOption",
]);
// Clear any stale demo cache for real-API-only masters on every load.
REAL_API_ONLY_MASTERS.forEach((key) =>
  localStorage.removeItem(`${DEMO_STORAGE_PREFIX}:${key}`)
);

// These masters only exist on the frontend via localStorage for now.
const FRONTEND_ONLY_MASTERS = new Set([""]);

function deletedStorageKey(masterApiName: string) {
  return `${DELETED_STORAGE_PREFIX}:${masterApiName}`;
}

function readDeletedMasterIds(masterApiName: string) {
  try {
    const raw = localStorage.getItem(deletedStorageKey(masterApiName));
    const ids = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(ids) ? ids.map(String) : []);
  } catch {
    return new Set<string>();
  }
}

function markMasterDeleted(masterApiName: string, id: string | number) {
  const ids = readDeletedMasterIds(masterApiName);
  ids.add(String(id));
  localStorage.setItem(deletedStorageKey(masterApiName), JSON.stringify(Array.from(ids)));
}

function unmarkMasterDeleted(masterApiName: string, id: string | number) {
  const ids = readDeletedMasterIds(masterApiName);
  ids.delete(String(id));
  localStorage.setItem(deletedStorageKey(masterApiName), JSON.stringify(Array.from(ids)));
}

function filterDeletedMasters(masterApiName: string, records: MasterRecord[]) {
  const deletedIds = readDeletedMasterIds(masterApiName);
  if (!deletedIds.size) return records;

  // If the API returns a record as active again (e.g. restored after soft-delete),
  // drop the stale local hide so Masters UI shows it.
  let changed = false;
  for (const record of records) {
    const id = String(record.id ?? "");
    if (!id || !deletedIds.has(id)) continue;
    if (record.is_active === false) continue;
    deletedIds.delete(id);
    changed = true;
  }
  if (changed) {
    localStorage.setItem(
      deletedStorageKey(masterApiName),
      JSON.stringify(Array.from(deletedIds)),
    );
  }

  if (!deletedIds.size) return records;
  return records.filter((record) => !deletedIds.has(String(record.id)));
}

function filterDeletedMasterResponse(
  masterApiName: string,
  response: PaginatedMasterResponse<MasterRecord>,
): PaginatedMasterResponse<MasterRecord> {
  const results = filterDeletedMasters(masterApiName, response.results);
  const removed = response.results.length - results.length;
  return {
    ...response,
    count: Math.max(0, Number(response.count ?? response.results.length) - removed),
    results,
  };
}

const DEMO_MASTERS: Record<string, MasterRecord[]> = {
  Company: [
    { id: "company-1", code: "COOL", label: "Coolor HRMS Pvt Ltd", name: "Coolor HRMS Pvt Ltd", is_active: true },
    { id: "company-2", code: "NOVA", label: "Nova Manufacturing", name: "Nova Manufacturing", is_active: true },
  ],
  // LeaveType: [
  //   { id: "ltype-1", code: "CL", label: "Casual Leave", name: "Casual Leave", is_active: true },
  //   { id: "ltype-2", code: "SL", label: "Sick Leave", name: "Sick Leave", is_active: true },
  //   { id: "ltype-3", code: "EL", label: "Earned Leave", name: "Earned Leave", is_active: true },
  // ],
  // LeavePolicy: [
  //   { id: "lpol-1", code: "STD", label: "Standard Leave Policy", name: "Standard Leave Policy", is_active: true },
  //   { id: "lpol-2", code: "SEN", label: "Senior Employee Policy", name: "Senior Employee Policy", is_active: true },
  // ],
  Gender: [
    { id: "gender-1", code: "M", label: "Male", name: "Male", is_active: true },
    { id: "gender-2", code: "F", label: "Female", name: "Female", is_active: true },
    { id: "gender-3", code: "O", label: "Other", name: "Other", is_active: true },
  ],
  Salutation: [
    { id: "salutation-1", code: "MR", label: "Mr.", name: "Mr.", is_active: true },
    { id: "salutation-2", code: "MS", label: "Ms.", name: "Ms.", is_active: true },
    { id: "salutation-3", code: "DR", label: "Dr.", name: "Dr.", is_active: true },
  ],
  Department: [
    { id: "department-1", code: "HR", label: "Human Resources", name: "Human Resources", is_active: true, company: "company-1", company_name: "Coolor HRMS Pvt Ltd" },
    { id: "department-2", code: "FIN", label: "Finance", name: "Finance", is_active: true, company: "company-1", company_name: "Coolor HRMS Pvt Ltd" },
    { id: "department-3", code: "OPS", label: "Operations", name: "Operations", is_active: true, company: "company-2", company_name: "Nova Manufacturing" },
  ],
  Designation: [
    { id: "designation-1", code: "HRM", title: "HR Manager", label: "HR Manager", name: "HR Manager", is_active: true, company: "company-1", company_name: "Coolor HRMS Pvt Ltd" },
    { id: "designation-2", code: "SWE", title: "Software Engineer", label: "Software Engineer", name: "Software Engineer", is_active: true, company: "company-1", company_name: "Coolor HRMS Pvt Ltd" },
    { id: "designation-3", code: "SUP", title: "Production Supervisor", label: "Production Supervisor", name: "Production Supervisor", is_active: true, company: "company-2", company_name: "Nova Manufacturing" },
  ],
  Grade: [
    { id: "grade-1", code: "G1", label: "Junior", name: "Junior", is_active: true, company: "company-1", company_name: "Coolor HRMS Pvt Ltd" },
    { id: "grade-2", code: "G2", label: "Senior", name: "Senior", is_active: true, company: "company-1", company_name: "Coolor HRMS Pvt Ltd" },
  ],
  Country: [
    { id: "country-1", code: "IN", iso3_code: "IND", numeric_code: 356, label: "India", name: "India", is_active: true },
    { id: "country-2", code: "US", iso3_code: "USA", numeric_code: 840, label: "United States", name: "United States", is_active: true },
  ],
  State: [
    { id: "state-1", code: "MH", label: "Maharashtra", name: "Maharashtra", country: "country-1", country_name: "India", is_active: true },
    { id: "state-2", code: "KA", label: "Karnataka", name: "Karnataka", country: "country-1", country_name: "India", is_active: true },
  ],
  City: [
    { id: "city-1", code: "MUM", label: "Mumbai", name: "Mumbai", state: "state-1", state_name: "Maharashtra", pincode: "400001", is_active: true },
    { id: "city-2", code: "BLR", label: "Bengaluru", name: "Bengaluru", state: "state-2", state_name: "Karnataka", pincode: "560001", is_active: true },
  ],
  PaymentType: [
    { id: "paytype-1", code: "NEFT", label: "NEFT", name: "NEFT", is_active: true },
    { id: "paytype-2", code: "RTGS", label: "RTGS", name: "RTGS", is_active: true },
    { id: "paytype-3", code: "IMPS", label: "IMPS", name: "IMPS", is_active: true },
    { id: "paytype-4", code: "CHEQUE", label: "Cheque", name: "Cheque", is_active: true },
    { id: "paytype-5", code: "CASH", label: "Cash", name: "Cash", is_active: true },
  ],
  FoodEligibility: [
    { id: "YES", code: "YES", label: "Yes", name: "Yes", is_active: true },
    { id: "NO", code: "NO", label: "No", name: "No", is_active: true },
  ],
  WFHEligibility: [
    { id: "YES", code: "YES", label: "Yes", name: "Yes", is_active: true },
    { id: "NO", code: "NO", label: "No", name: "No", is_active: true },
  ],
  CabFacility: [
    { id: "YES", code: "YES", label: "Yes", name: "Yes", is_active: true },
    { id: "NO", code: "NO", label: "No", name: "No", is_active: true },
  ],
  PickupDrop: [
    { id: "PICKUP", code: "PICKUP", label: "Pickup", name: "Pickup", is_active: true },
    { id: "DROP", code: "DROP", label: "Drop", name: "Drop", is_active: true },
    { id: "BOTH", code: "BOTH", label: "Both", name: "Both", is_active: true },
  ],
  EmployeeDocumentName: [
    { id: "docname-1", code: "PAN_CARD", label: "PAN Card", name: "PAN Card", is_active: true },
    { id: "docname-2", code: "AADHAAR_CARD", label: "Aadhaar Card", name: "Aadhaar Card", is_active: true },
    { id: "docname-3", code: "PASSPORT", label: "Passport", name: "Passport", is_active: true },
    { id: "docname-4", code: "VISA", label: "Visa", name: "Visa", is_active: true },
    { id: "docname-5", code: "FORM_16", label: "Form 16", name: "Form 16", is_active: true },
  ],
};

const MASTER_ENDPOINTS: Record<string, string> = {
  Gender: "personal/genders",
  Salutation: "personal/salutations",
  MaritalStatus: "personal/marital-statuses",
  Religion: "personal/religions",
  Caste: "personal/castes",
  CasteCategory: "personal/caste-categories",
  MotherTongue: "personal/mother-tongues",
  Nationality: "personal/nationalities",
  BloodGroup: "personal/blood-groups",

  EmployeeType: "employment/employee-types",
  EmployeeNumberSeries: "organization/companies",
  Employee: "Employee",
  EmployeeStatus: "employment/employee-statuses",
  ResignationType: "employment/resignation-types",
  EmployeeCategory: "employment/employee-categories",
  SourceOfHire: "employment/sources-of-hire",
  SourceOfHireType: "employment/source-of-hire-types",
  TransportType: "employment/transport-types",
  PayrollStatus: "employment/payroll-statuses",
  PayrollMode: "employment/payroll-modes",
  PayrollGroup: "employment/payroll-groups",
  WorkExperienceRange: "employment/work-experience-ranges",
  RelevantExperienceRange: "employment/relevant-experience-ranges",

  Company: "organization/companies",
  Client: "organization/clients",
  SupportToClientList: "organization/support-to-client-lists",
  Department: "organization/departments",
  Team: "organization/teams",
  Designation: "organization/designations",
  Grade: "organization/grades",
  DepartmentDivision: "organization/department-divisions",
  Division: "organization/department-divisions",
  Bank: "organization/banks",
  BankStatus: "organization/bank-statuses",
  AccountType: "organization/account-types",
  Batch: "organization/batches",
  Cab: "organization/cabs",

  Branch: "hr-setup/branches",
  BusinessUnit: "hr-setup/business-units",
  CostCenter: "hr-setup/cost-centers",
  ProfitCenter: "hr-setup/profit-centers",
  Band: "hr-setup/bands",
  ShiftType: "hr-setup/shift-types",
  Shift: "hr-setup/shifts",
  ShiftGroup: "hr-setup/shifts",
  ShiftSchedule: "hr-setup/shifts",
  Holiday: "hr-setup/holidays",
  WorkWeekPolicy: "hr-setup/work-week-policies",
  HolidayCalendar: "hr-setup/holiday-calendars",

  LeaveType: "leave/leave-types",
  LeavePolicy: "leave/policies",
  LeaveEntitlement: "leave/policies",
  LeavePolicyRule: "leave/leave-policy-rules",
  ShortLeaveInstance: "leave/short-leave-instances",
  ShortLeavePolicy: "leave/short-leave-policies",
  OutDutyPolicy: "leave/out-duty-policies",
  LeaveEncashmentPolicy: "leave/leave-encashment-policies",
  LeaveReason: "leave/leave-reasons",
  CalendarPeriod: "leave/calendar-periods",
  AccrualSchedule: "leave/accrual-schedules",
  AttendanceTrackingMode: "attendance-tracking-mode",
  AttendanceStatus: "AttendanceStatus",
  AttendanceScheme: "attendance-scheme",
  // TODO: Temporarily disabled Shift Rotation Master. Will be re-enabled after completing the execution layer.
  // ShiftRotation: "shift-rotation",
  ShiftRotation: "shift-rotation",
  AttendancePolicy: "attendance-policy",
  AttendanceCycle: "attendance-cycle",
  EmployeeAttendanceConfig: "employee-attendance-config",
  AttendanceEmployeeOption: "employee-attendance-config",
  AttendanceMatrixLockConfig: "attendance-matrix-lock-config",
  WeeklyOffDays: "WeeklyOffDays",

  Country: "location/countries",
  State: "location/states",
  City: "location/cities",
  HeadquarterLocation: "location/headquarter-locations",
  OfficeLocation: "location/office-locations",
  Building: "organization/buildings",
  LocationType: "location/location-types",
  ProductionCell: "location/production-cells",
  Floor: "location/floors",

  Qualification: "education/qualifications",
  EducationLevel: "education/levels",
  EducationStatus: "education/statuses",
  Board: "education/boards",
  Specialization: "education/specializations",
  StudyMode: "education/study-modes",

  Language: "misc/languages",
  LanguageProficiency: "misc/language-proficiencies",
  ProficiencyLevel: "misc/proficiency-levels",
  NomineePurpose: "misc/nominee-purposes",
  Relation: "misc/relations",
  Occupation: "misc/occupations",
  Profession: "misc/professions",
  CommunicationChannel: "misc/communication-channels",
  CommunicationTask: "misc/communication-tasks",
  DocumentType: "misc/document-types",
  DocumentSide: "misc/document-sides",
  EmployeeDocumentName: "misc/employee-document-names",
  DocumentCategory: "organization/document-categories",
  DocumentFileType: "organization/document-file-types",

  PolicyType: "insurance/policy-types",
  InsuranceType: "insurance/insurance-types",
  CoverType: "insurance/cover-types",
  PremiumFrequency: "insurance/premium-frequencies",
  InsuranceCompany: "insurance/insurance-companies",

  SeparationMode: "audit-additions/separation-modes",
  PositionChangeReason: "audit-additions/position-change-reasons",
  EmployeeFilter: "audit-additions/employee-filters",
  ContractStatus: "audit-additions/contract-statuses",
  VerificationStatus: "audit-additions/verification-statuses",
  ResidentialStatus: "audit-additions/residential-statuses",
  ReportingManagerMapping: "audit-additions/reporting-managers",
  BulletinCategory: "audit-additions/bulletin-categories",
  PolicyCategory: "audit-additions/policy-categories",
  FormCategory: "audit-additions/form-categories",
  ImportType: "audit-additions/import-types",
  LetterApprovalType: "audit-additions/letter-approval-types",
  ClearanceItemType: "audit-additions/clearance-item-types",
  CounterParty: "audit-additions/counter-parties",
  AuthorizedSignatory: "audit-additions/authorized-signatories",
  PaymentType: "audit-additions/payment-types",
  FoodEligibility: "FoodEligibility",
  WFHEligibility: "WFHEligibility",
  CabFacility: "CabFacility",
  PickupDrop: "PickupDrop",
  Route: "organization/transport-routes",
  TransportRoute: "organization/transport-routes",
  Manager: "Employee",

  PayComponentGroup: "payroll/pay-component-groups",
  PayComponent: "payroll/pay-components",
  SalaryStructure: "payroll/salary-structures",
  SalaryStructureComponent: "payroll/salary-structure-components",
  ReimbursementType: "payroll/reimbursement-types",
  LoanType: "payroll/loan-types",
  PayrollCycle: "payroll/payroll-cycles",
  TaxRegime: "payroll/tax-regimes",
  TdsSection: "payroll/tds-sections",
  ArrearType: "payroll/arrear-types",
  StatutoryComponent: "payroll/statutory-components",
  PfScheme: "payroll/pf-schemes",
  EsiScheme: "payroll/esi-schemes",
  PtStateSlab: "payroll/pt-state-slabs",
  LwfSlab: "payroll/lwf-slabs",
  LabourRegisterType: "payroll/labour-register-types",

  AppraisalCycle: "performance-training/appraisal-cycles",
  RatingScale: "performance-training/rating-scales",
  GoalCategory: "performance-training/goal-categories",
  KpiLibrary: "performance-training/kpi-library",
  KraLibrary: "performance-training/kra-library",
  CompetencyGroup: "performance-training/competency-groups",
  Competency: "performance-training/competencies",
  TrainingCategory: "performance-training/training-categories",
  TrainingMode: "performance-training/training-modes",
  Course: "performance-training/courses",
  CertificationBody: "performance-training/certification-bodies",
  AssetCategory: "performance-training/asset-categories",
  AssetCondition: "performance-training/asset-conditions",
  AssetType: "performance-training/asset-types",
  Vendor: "performance-training/vendors",

  WorkflowType: "workflow-security/workflow-types",
  ApprovalAction: "workflow-security/approval-actions",
  EscalationType: "workflow-security/escalation-types",
  AuditEventType: "workflow-security/audit-event-types",
  PasswordPolicy: "workflow-security/password-policies",
  SessionPolicy: "workflow-security/session-policies",
  NotificationChannel: "workflow-security/notification-channels",
  NotificationTemplate: "workflow-security/notification-templates",
  NotificationTrigger: "workflow-security/notification-triggers",
};

function storageKey(masterApiName: string) {
  return `${DEMO_STORAGE_PREFIX}:${masterApiName}`;
}

function formatMasterName(masterApiName: string) {
  return masterApiName.replace(/([a-z])([A-Z])/g, "$1 $2").trim();
}

function createGenericSeed(masterApiName: string): MasterRecord[] {
  const label = formatMasterName(masterApiName);
  return [
    {
      id: `${masterApiName.toLowerCase()}-demo-1`,
      code: `${masterApiName.replace(/[^A-Z0-9]/gi, "").slice(0, 4).toUpperCase() || "MST"}01`,
      label: `Default ${label}`,
      name: `Default ${label}`,
      is_active: true,
    },
  ];
}

function readDemoMasters(masterApiName: string): MasterRecord[] {
  const raw = localStorage.getItem(storageKey(masterApiName));
  if (raw) {
    try {
      return JSON.parse(raw) as MasterRecord[];
    } catch {
      // Fall through to a fresh seed.
    }
  }
  const seeded = DEMO_MASTERS[masterApiName] ?? createGenericSeed(masterApiName);
  localStorage.setItem(storageKey(masterApiName), JSON.stringify(seeded));
  return seeded;
}

function writeDemoMasters(masterApiName: string, records: MasterRecord[]) {
  localStorage.setItem(storageKey(masterApiName), JSON.stringify(records));
}

function matchesSearch(record: MasterRecord, search: string) {
  const haystack = [record.code, record.label, record.name, record.title, record.description]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
  return haystack.includes(search.toLowerCase());
}

function applyDemoQuery(records: MasterRecord[], query: MasterListQuery): MasterRecord[] {
  return records.filter((record) => {
    if (query.is_active === "true" && !record.is_active) return false;
    if (query.is_active === "false" && record.is_active) return false;
    if (query.search && !matchesSearch(record, query.search)) return false;
    return true;
  });
}

function listDemoMasters(masterApiName: string, query: MasterListQuery): PaginatedMasterResponse<MasterRecord> {
  const results = applyDemoQuery(readDemoMasters(masterApiName), query).map(normalizeRecord);
  return { count: results.length, next: null, previous: null, results };
}

function makeDemoRecord(masterApiName: string, payload: Record<string, unknown>): MasterRecord {
  const normalizedPayload = normalizePayload(payload);
  const labelValue = String(
    normalizedPayload.label ?? normalizedPayload.name ?? normalizedPayload.title ?? `New ${formatMasterName(masterApiName)}`,
  );
  return normalizeRecord({
    id: crypto.randomUUID(),
    code: String(normalizedPayload.code ?? labelValue.replace(/\W+/g, "_").toUpperCase()),
    label: labelValue,
    name: String(normalizedPayload.name ?? labelValue),
    is_active: normalizedPayload.is_active === undefined ? true : Boolean(normalizedPayload.is_active),
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    ...normalizedPayload,
  });
}

function getEndpoint(masterApiName: string) {
  return MASTER_ENDPOINTS[masterApiName] ?? masterApiName;
}

function toQueryString(query: MasterListQuery, masterApiName?: string) {
  const params = new URLSearchParams();
  if (query.search) params.set("search", query.search);
  if (query.is_active) params.set("is_active", query.is_active);
  if (query.include_inactive) params.set("include_inactive", "true");
  if (query.is_current) params.set("is_current", query.is_current);
  if (query.page) params.set("page", String(query.page));
  if (query.page_size) params.set("page_size", String(query.page_size));
  if (query.country) params.set("country", query.country);
  if (query.state) params.set("state", query.state);
  if (query.city) params.set("city", query.city);
  const str = params.toString();
  return str ? `?${str}` : "";
}

function toLeaveAccrualScheduleQueryString(query: MasterListQuery) {
  const params = new URLSearchParams();
  if (query.search) params.set("search", query.search);
  if (query.is_active === "true") params.set("is_active", "true");
  if (query.page) params.set("page", String(query.page));
  if (query.page_size) params.set("page_size", String(query.page_size));
  const str = params.toString();
  return str ? `?${str}` : "";
}

function listQueryString(masterApiName: string, query: MasterListQuery) {
  if (masterApiName === "AccrualSchedule") {
    return toLeaveAccrualScheduleQueryString(query);
  }
  return toQueryString(query, masterApiName);
}

function normalizeRecord(record: MasterRecord): MasterRecord {
  const id = record.leave_type_id ?? record.id;
  const label = record.label ?? record.name ?? record.title ?? record.code;
  const attendancePolicyName = record.attendance_policy_name ?? (record.attendance_policy as Record<string, unknown>)?.name;
  const normalizedRelations: Record<string, unknown> = {};

  for (const key of ["country", "state", "city"] as const) {
    const value = record[key];
    if (value && typeof value === "object") {
      const related = value as Record<string, unknown>;
      normalizedRelations[`${key}_id`] = record[`${key}_id`] ?? related.id;
      normalizedRelations[`${key}_name`] =
        record[`${key}_name`] ?? related.label ?? related.name ?? related.title ?? related.code;
    } else {
      const existingId = record[`${key}_id`];
      if (existingId !== undefined && existingId !== null && existingId !== "") {
        normalizedRelations[`${key}_id`] = existingId;
      }
      if (value !== undefined && value !== null && value !== "") {
        normalizedRelations[`${key}_name`] = record[`${key}_name`] ?? value;
      }
    }
  }

  return {
    ...record,
    ...normalizedRelations,
    id: id as string | number,
    label: label === undefined ? undefined : String(label),
    name: record.name ?? (label === undefined ? undefined : String(label)),
    attendance_policy_name: attendancePolicyName === undefined ? record.attendance_policy_name : String(attendancePolicyName),
    is_active: record.is_active ?? true,
  };
}

function normalizePayload(payload: Record<string, unknown>, masterApiName?: string) {
  const next = { ...payload };
  if (next.label === undefined && next.name !== undefined) {
    next.label = next.name;
  }

  // Shift Master: omit empty optional half-day fields; backend clears them when disabled.
  if ("half_day_enabled" in next && !next.half_day_enabled) {
    next.half_day_day = null;
    next.half_day_session = null;
  } else {
    if (next.half_day_day === "") next.half_day_day = null;
    if (next.half_day_session === "") next.half_day_session = null;
  }

  if (masterApiName === "ShiftMaster") {
    return normalizeShiftMasterPayload(next);
  }

  if (masterApiName === "AttendanceScheme" && typeof next.code === "string") {
    next.code = next.code.trim().toUpperCase();
  }

  if (masterApiName === "AttendanceTrackingMode" && typeof next.code === "string") {
    next.code = next.code.trim().toUpperCase();
  }

  if (masterApiName === "AttendancePolicy") {
    return normalizeAttendancePolicyPayload(next);
  }

  if (masterApiName === "AttendanceCycle") {
    return normalizeAttendanceCyclePayload(next);
  }

  if (masterApiName === "EmployeeAttendanceConfig") {
    return normalizeEmployeeAttendanceConfigPayload(next);
  }

  if (masterApiName === "LeavePolicy" || masterApiName === "LeaveEntitlement") {
    return normalizeLeavePolicyPayload(next);
  }

  if (masterApiName === "ShortLeavePolicy" || masterApiName === "OutDutyPolicy") {
    return normalizeScopedLeavePolicyPayload(next);
  }

  if (masterApiName === "AttendanceMatrixLockConfig") {
    const category = String(next.category ?? next.lock_type ?? "").toUpperCase();
    next.category = category;
    next.lock_type = category;
    if (category === "MONTHLY_AUTO_LOCK") {
      next.from_date = null;
      next.to_date = null;
    } else if (category === "MANUAL_LOCK" || category === "MANUAL") {
      next.effective_date = null;
    }

    for (const key of Object.keys(next)) {
      const value = next[key];
      if (value === undefined || value === "") {
        delete next[key];
      }
    }
  }

  return next;
}

function normalizeLeavePolicyPayload(payload: Record<string, unknown>) {
  const out = { ...payload };
  const scope = String(out.location_scope ?? "GLOBAL").trim().toUpperCase();

  if (!scope || scope === "GLOBAL") {
    out.location_scope = null;
    out.city = null;
    out.state = null;
    out.country = null;
  } else {
    out.location_scope = scope.toLowerCase();
    out.city = scope === "CITY" && out.city ? Number(out.city) : null;
    out.state = scope === "STATE" && out.state ? Number(out.state) : null;
    out.country = scope === "COUNTRY" && out.country ? Number(out.country) : null;
  }

  if (out.effective_to === "") out.effective_to = null;
  return out;
}

/** Blank org-scope selects mean "all" — send null, not empty string. */
function normalizeScopedLeavePolicyPayload(payload: Record<string, unknown>) {
  const out = { ...payload };
  for (const key of ["employee_type", "grade", "department", "team", "effective_from", "effective_to", "description"]) {
    if (out[key] === "" || out[key] === undefined) {
      out[key] = null;
    }
  }
  return out;
}

const ATTENDANCE_POLICY_PAYLOAD_KEYS = [
  "name",
  "version",
  "is_current",
  "employment_type",
  "late_login_cycle_limit",
  "late_login_grace_mins",
  "late_login_max_grace_mins",
  "early_exit_max_grace_mins",
  "short_leave_max_mins",
  "monthly_grace_instance_limit",
  "half_day_min_work_mins",
  "half_day_min_mins",
  "half_day_max_mins",
  "full_day_min_mins",
  "lop_deduction_unit",
  "ot_enabled",
  "ot_min_mins",
  "max_regularizations_month",
  "is_active",
  "meta_data",
] as const;

function normalizeAttendancePolicyPayload(payload: Record<string, unknown>) {
  const out: Record<string, unknown> = {};
  for (const key of ATTENDANCE_POLICY_PAYLOAD_KEYS) {
    if (key in payload) out[key] = payload[key];
  }

  if (out.employment_type === "" || out.employment_type === undefined) {
    out.employment_type = null;
  }

  for (const numKey of [
    "version",
    "late_login_cycle_limit",
    "late_login_grace_mins",
    "late_login_max_grace_mins",
    "early_exit_max_grace_mins",
    "short_leave_max_mins",
    "monthly_grace_instance_limit",
    "half_day_min_work_mins",
    "half_day_min_mins",
    "half_day_max_mins",
    "full_day_min_mins",
    "ot_min_mins",
    "max_regularizations_month",
  ] as const) {
    if (out[numKey] === undefined || out[numKey] === null || out[numKey] === "") continue;
    out[numKey] = Number(out[numKey]);
  }

  if (out.lop_deduction_unit !== undefined && out.lop_deduction_unit !== null && out.lop_deduction_unit !== "") {
    out.lop_deduction_unit = Number(out.lop_deduction_unit);
  }

  if ("ot_enabled" in out && !out.ot_enabled) {
    out.ot_min_mins = null;
  }

  return out;
}

function normalizeAttendanceCyclePayload(payload: Record<string, unknown>) {
  const out: Record<string, unknown> = {};
  for (const key of ["name", "cycle_start_day", "is_default", "is_active", "meta_data"] as const) {
    if (key in payload) out[key] = payload[key];
  }
  if (out.cycle_start_day !== undefined && out.cycle_start_day !== null && out.cycle_start_day !== "") {
    out.cycle_start_day = Number(out.cycle_start_day);
  }
  return out;
}

function normalizeEmployeeAttendanceConfigPayload(payload: Record<string, unknown>) {
  const out: Record<string, unknown> = {};
  for (const key of [
    "employee",
    "policy",
    "shift",
    "cycle",
    "location",
    "effective_from",
    "effective_to",
    "is_active",
    "meta_data",
  ] as const) {
    if (key in payload) out[key] = payload[key];
  }
  for (const fk of ["employee", "policy", "shift", "cycle", "location"] as const) {
    if (out[fk] === "" || out[fk] === undefined) {
      if (fk === "location") out[fk] = null;
      else delete out[fk];
    }
  }
  if (out.effective_to === "") out.effective_to = null;
  return out;
}

function normalizeAttendanceCompanyConfigPayload(payload: Record<string, unknown>) {
  const out: Record<string, unknown> = {};
  for (const key of [
    "timezone",
    "fiscal_year_start",
    "week_start_day",
    "default_policy",
    "default_cycle",
    "default_shift",
    "geofence_required",
    "is_active",
    "meta_data",
  ] as const) {
    if (key in payload) out[key] = payload[key];
  }

  for (const fk of ["default_policy", "default_cycle", "default_shift"] as const) {
    if (out[fk] === "" || out[fk] === undefined) out[fk] = null;
  }

  if (out.fiscal_year_start !== undefined && out.fiscal_year_start !== null && out.fiscal_year_start !== "") {
    out.fiscal_year_start = Number(out.fiscal_year_start);
  }
  if (out.week_start_day !== undefined && out.week_start_day !== null && out.week_start_day !== "") {
    out.week_start_day = Number(out.week_start_day);
  }

  return out;
}

const SHIFT_MASTER_PAYLOAD_KEYS = [
  "name",
  "code",
  "shift_type",
  "start_time",
  "end_time",
  "total_mins",
  "grace_mins",
  "half_day_mins",
  "full_day_mins",
  "ot_after_mins",
  "weekly_off_days",
  "half_day_enabled",
  "half_day_day",
  "half_day_session",
  "is_active",
  "meta_data",
] as const;

function normalizeShiftMasterPayload(payload: Record<string, unknown>) {
  const out: Record<string, unknown> = {};
  for (const key of SHIFT_MASTER_PAYLOAD_KEYS) {
    if (key in payload) out[key] = payload[key];
  }

  for (const timeKey of ["start_time", "end_time"] as const) {
    const value = out[timeKey];
    if (typeof value === "string" && /^\d{2}:\d{2}$/.test(value)) {
      out[timeKey] = `${value}:00`;
    }
  }

  for (const numKey of ["total_mins", "grace_mins", "half_day_mins", "full_day_mins", "ot_after_mins"] as const) {
    if (out[numKey] === undefined || out[numKey] === null || out[numKey] === "") continue;
    out[numKey] = Number(out[numKey]);
  }

  if (out.weekly_off_days === undefined || out.weekly_off_days === null) {
    out.weekly_off_days = [];
  }

  if (out.half_day_enabled === undefined) {
    out.half_day_enabled = false;
  }

  return out;
}

function normalizeList(data: unknown): PaginatedMasterResponse<MasterRecord> {
  if (Array.isArray(data)) {
    const results = data.map((record) => normalizeRecord(record as MasterRecord));
    return { count: results.length, next: null, previous: null, results };
  }

  const envelope = data as Partial<PaginatedMasterResponse<MasterRecord>> & {
    status?: string;
    data?: unknown;
    items?: unknown[];
    total?: number;
  };

  if (
    envelope
    && typeof envelope === "object"
    && envelope.status === "success"
    && envelope.data !== undefined
  ) {
    return normalizeList(envelope.data);
  }

  if (Array.isArray(envelope.results)) {
    const results = envelope.results.map((record) => normalizeRecord(record));
    return {
      count: Number(envelope.count ?? results.length),
      next: envelope.next ?? null,
      previous: envelope.previous ?? null,
      results,
    };
  }

  if (Array.isArray(envelope.items)) {
    const results = envelope.items.map((record) => normalizeRecord(record as MasterRecord));
    return {
      count: Number(envelope.total ?? results.length),
      next: envelope.next ?? null,
      previous: envelope.previous ?? null,
      results,
    };
  }

  if (envelope.data) return normalizeList(envelope.data);

  return { count: 0, next: null, previous: null, results: [] };
}

function buildAbsoluteMasterQuery(masterApiName: string, query: MasterListQuery) {
  const params = new URLSearchParams();
  if (query.search) params.set("search", query.search);

  if (masterApiName === "ShiftMaster") {
    if (query.is_active === "true") params.set("status", "active");
    else if (query.is_active === "false") params.set("status", "inactive");
    else if (query.include_inactive) params.set("status", "all");
    else params.set("status", "active");
    params.set("page_size", String(query.page_size ?? 200));
    params.set("page", String(query.page ?? 1));
  } else {
    if (query.page) params.set("page", String(query.page));
    if (query.page_size) params.set("page_size", String(query.page_size));
    if (query.is_active) params.set("is_active", query.is_active);
    if (query.is_current) params.set("is_current", query.is_current);
  }

  const qs = params.toString();
  return qs ? `?${qs}` : "";
}

async function fetchAbsoluteMasterList(
  masterApiName: string,
  absBase: string,
  query: MasterListQuery,
): Promise<PaginatedMasterResponse<MasterRecord>> {
  const pageSize = query.page_size ?? (masterApiName === "ShiftMaster" ? 200 : 50);
  let page = query.page ?? 1;
  const merged: MasterRecord[] = [];
  let totalCount = 0;
  let lastNext: string | null = null;

  for (let attempt = 0; attempt < 20; attempt += 1) {
    const qs = buildAbsoluteMasterQuery(masterApiName, { ...query, page, page_size: pageSize });
    const data = await request<unknown>(`${absBase}${qs}`);
    const normalized = normalizeList(data);
    merged.push(...normalized.results);
    totalCount = Number(normalized.count ?? merged.length);
    lastNext = normalized.next ?? null;
    if (query.singlePage || !lastNext || normalized.results.length === 0) {
      break;
    }
    page += 1;
  }

  return {
    count: Math.max(totalCount, merged.length),
    next: lastNext,
    previous: null,
    results: merged,
  };
}

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const token = localStorage.getItem("hrms_access_token");
  const res = await fetch(url, {
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      "X-Tenant-Schema": getTenantSchema(),
      ...tenantDomainHeaders(),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(init?.headers ?? {}),
    },
    ...init,
  });

  if (!res.ok) {
    let msg = `Request failed (${res.status})`;
    try {
      const body = await res.json();
      if (body) {
        if (typeof body === "string") {
          msg = body;
        } else if (body.detail) {
          msg = body.detail;
        } else if (body.message) {
          msg = body.message;
        } else if (body.error) {
          msg = body.error;
        } else if (typeof body === "object") {
          const errors = Object.entries(body)
            .map(([field, errs]) => {
              const fieldLabel = field.charAt(0).toUpperCase() + field.slice(1).replace(/_/g, " ");
              const errStr = Array.isArray(errs) ? errs.join(", ") : String(errs);
              return `${fieldLabel}: ${errStr}`;
            })
            .join(" | ");
          if (errors) msg = errors;
        }
      }
    } catch {
      // Keep the status-only message.
    }
    throw new Error(msg);
  }

  if (res.status === 204) return undefined as T;
  if (!res.headers.get("content-type")?.includes("application/json")) {
    throw new Error(`Expected JSON from ${url}, but received ${res.headers.get("content-type") ?? "unknown content"}.`);
  }
  return (await res.json()) as T;
}

function logMasterResponse(masterApiName: string, url: string, data: unknown) {
  const normalized = normalizeList(data);
  console.debug(`[masters] ${masterApiName} <- ${url}`, {
    count: normalized.count,
    resultsLength: normalized.results.length,
  });
}

function masterUrl(masterApiName: string, id?: string | number) {
  const endpoint = getEndpoint(masterApiName);
  const suffix = id === undefined ? "" : `${id}/`;
  return `${BASE_URL}/${endpoint}/${suffix}`;
}

// Masters that have a dedicated non-generic endpoint returning [{ value, label }].
const DEDICATED_MASTER_ENDPOINTS: Record<string, string> = {
  ReportingManager: "/api/admin/employees/reporting-managers/",
  AttendanceEmployeeOption: "/api/admin/attendance/employee-attendance-configs/employee-options/",
  AttendanceShiftDefinition: "/api/admin/attendance/shift-definitions/options/",
};

/**
 * Masters that live at a completely different base path from /api/masters/.
 * All CRUD operations (list, create, patch, delete) use these absolute paths.
 */
const ABSOLUTE_MASTER_ENDPOINTS: Record<string, string> = {
  // Shift Master → att_shift_master (same data as Masters → Attendance Masters UI)
  ShiftMaster: "/api/admin/attendance/shift-masters/",
  // Attendance ShiftType → att_shift_type_lookup (different from mst_shift_type)
  AttendanceShiftType: "/api/admin/attendance/shift-types/",
  AttendancePolicy: "/api/admin/attendance/attendance-policies/",
  AttendanceCycle: "/api/admin/attendance/attendance-cycles/",
  EmployeeAttendanceConfig: "/api/admin/attendance/employee-attendance-configs/",
  AttendanceMatrixLockConfig: "/api/masters/attendance-matrix-lock-config/",
};

/** Returns the absolute base URL for masters in ABSOLUTE_MASTER_ENDPOINTS, or null. */
function absoluteMasterUrl(masterApiName: string, id?: string | number, action?: string): string | null {
  const base = ABSOLUTE_MASTER_ENDPOINTS[masterApiName];
  if (!base) return null;
  const suffix = id === undefined ? "" : `${id}/`;
  const actionSuffix = action ? `${action}/` : "";
  return `${API_BASE_URL}${base}${suffix}${actionSuffix}`;
}

/** Fallback paths when generic `/api/masters/{category}/{endpoint}/` is unavailable. */
const MASTER_LIST_FALLBACKS: Record<string, string[]> = {
  PaymentType: ["/api/masters/audit-additions/payment-types/"],
};

/** Fetch every page of a master list (for searchable dropdowns in forms). */
export async function getMasterListAll(masterApiName: string, query: MasterListQuery = {}) {
  const pageSize = query.page_size ?? 200;
  let page = 1;
  const merged: MasterRecord[] = [];
  let totalCount = 0;

  for (let attempt = 0; attempt < 50; attempt += 1) {
    const data = await getMasterList(masterApiName, {
      ...query,
      page,
      page_size: pageSize,
      singlePage: true,
    });
    merged.push(...data.results);
    totalCount = Number(data.count ?? merged.length);
    if (!data.next || data.results.length === 0) {
      break;
    }
    page += 1;
  }

  const results = filterDeletedMasters(masterApiName, merged);
  const removed = merged.length - results.length;
  return {
    count: Math.max(0, Math.max(totalCount, merged.length) - removed),
    next: null,
    previous: null,
    results,
  };
}

export async function getMasterList(masterApiName: string, query: MasterListQuery) {
  if (FRONTEND_ONLY_MASTERS.has(masterApiName)) {
    return filterDeletedMasterResponse(masterApiName, listDemoMasters(masterApiName, query));
  }

  const dedicatedUrl = DEDICATED_MASTER_ENDPOINTS[masterApiName];
  if (dedicatedUrl) {
    const queryString = listQueryString(masterApiName, query);
    try {
      if (masterApiName === "AttendanceEmployeeOption") {
        const data = await request<{ count: number; results: Array<{ id: string; label: string; code?: string; name?: string }> }>(
          `${API_BASE_URL}${dedicatedUrl}${queryString}`,
        );
        const results = (data.results ?? []).map((item) =>
          normalizeRecord({
            id: item.id,
            code: item.code ?? item.id,
            label: item.label,
            name: item.name ?? item.label,
            is_active: true,
          }),
        );
        return filterDeletedMasterResponse(masterApiName, { count: results.length, next: null, previous: null, results });
      }

      if (masterApiName === "AttendanceShiftDefinition") {
        const data = await request<{ count: number; results: Array<{ id: string; label: string; code?: string; name?: string; is_active?: boolean }> }>(
          `${API_BASE_URL}${dedicatedUrl}${queryString}`,
        );
        const results = (data.results ?? []).map((item) =>
          normalizeRecord({
            id: item.id,
            code: item.code ?? item.id,
            label: item.label,
            name: item.name ?? item.label,
            is_active: item.is_active ?? true,
          }),
        );
        return filterDeletedMasterResponse(masterApiName, { count: results.length, next: null, previous: null, results });
      }

      const data = await request<{ value: string; label: string }[]>(`${API_BASE_URL}${dedicatedUrl}${queryString}`);
      const results = data.map((item) =>
        normalizeRecord({
          id: item.value,
          code: item.value,
          label: item.label,
          name: item.label,
          is_active: true,
        }),
      );
      console.debug(`[masters] ${masterApiName} <- ${API_BASE_URL}${dedicatedUrl}${queryString}`, {
        count: results.length,
        resultsLength: results.length,
      });
      return filterDeletedMasterResponse(masterApiName, { count: results.length, next: null, previous: null, results });
    } catch (error) {
      if (!ALLOW_DEMO_MASTER_FALLBACK) {
        console.error(`Failed to load master '${masterApiName}'`, error);
        throw error;
      }
      return filterDeletedMasterResponse(masterApiName, listDemoMasters(masterApiName, query));
    }
  }

  const absBase = absoluteMasterUrl(masterApiName);
  if (absBase) {
    try {
      const data = await fetchAbsoluteMasterList(masterApiName, absBase, query);
      logMasterResponse(masterApiName, absBase, data);
      return filterDeletedMasterResponse(masterApiName, data);
    } catch (error) {
      if (!ALLOW_DEMO_MASTER_FALLBACK) {
        console.error(`Failed to load master '${masterApiName}'`, error);
        throw error;
      }
      return filterDeletedMasterResponse(masterApiName, listDemoMasters(masterApiName, query));
    }
  }

  const queryString = listQueryString(masterApiName, query);
  const attempts = [
    `${masterUrl(masterApiName)}${queryString}`,
    ...(MASTER_LIST_FALLBACKS[masterApiName] ?? []).map((path) => `${API_BASE_URL}${path}${queryString}`),
  ];

  for (const url of attempts) {
    try {
      const data = await request<unknown>(url);
      logMasterResponse(masterApiName, url, data);
      const normalized = normalizeList(data);
      if (normalized.results.length || url === attempts[attempts.length - 1]) {
        return filterDeletedMasterResponse(masterApiName, normalized);
      }
    } catch (error) {
      if (url === attempts[attempts.length - 1]) {
        if (!ALLOW_DEMO_MASTER_FALLBACK) {
          console.error(`Failed to load master '${masterApiName}'`, error);
          throw error;
        }
        return filterDeletedMasterResponse(masterApiName, listDemoMasters(masterApiName, query));
      }
    }
  }

  return filterDeletedMasterResponse(masterApiName, { count: 0, next: null, previous: null, results: [] });
}

/** Fetch active-only master records from GET /api/masters/{name}/active/ */
export async function getActiveMasterRecords(masterApiName: string) {
  if (FRONTEND_ONLY_MASTERS.has(masterApiName)) {
    return filterDeletedMasterResponse(masterApiName, listDemoMasters(masterApiName, { is_active: "true" })).results;
  }

  const url = `${masterUrl(masterApiName)}active/`;
  try {
    const data = await request<unknown>(url);
    if (!Array.isArray(data)) {
      return [];
    }
    return filterDeletedMasters(masterApiName, data.map((record) => normalizeRecord(record as MasterRecord)));
  } catch (error) {
    console.error(`Failed to load active records for '${masterApiName}'`, error);
    if (!ALLOW_DEMO_MASTER_FALLBACK || REAL_API_ONLY_MASTERS.has(masterApiName)) {
      return [];
    }
    return filterDeletedMasterResponse(masterApiName, listDemoMasters(masterApiName, { is_active: "true" })).results;
  }
}

export async function createMaster(masterApiName: string, payload: Record<string, unknown>) {
  if (FRONTEND_ONLY_MASTERS.has(masterApiName)) {
    const record = makeDemoRecord(masterApiName, payload);
    unmarkMasterDeleted(masterApiName, record.id);
    writeDemoMasters(masterApiName, [record, ...readDemoMasters(masterApiName)]);
    return record;
  }

  const absUrl = absoluteMasterUrl(masterApiName);
  const url = absUrl ?? masterUrl(masterApiName);
  try {
    const data = await request<MasterRecord>(url, {
      method: "POST",
      body: JSON.stringify(normalizePayload(payload, masterApiName)),
    });
    if (data?.id !== undefined) unmarkMasterDeleted(masterApiName, data.id);
    return normalizeRecord(data);
  } catch (error) {
    console.error(`Failed to create master '${masterApiName}':`, error);
    if (!ALLOW_DEMO_MASTER_FALLBACK || REAL_API_ONLY_MASTERS.has(masterApiName) || ABSOLUTE_MASTER_ENDPOINTS[masterApiName]) throw error;

    const record = makeDemoRecord(masterApiName, payload);
    unmarkMasterDeleted(masterApiName, record.id);
    writeDemoMasters(masterApiName, [record, ...readDemoMasters(masterApiName)]);
    return record;
  }
}

export async function patchMaster(masterApiName: string, id: string | number, payload: Record<string, unknown>) {
  if (FRONTEND_ONLY_MASTERS.has(masterApiName)) {
    const records = readDemoMasters(masterApiName);
    const updated = records.map((record) =>
      String(record.id) === String(id) ? normalizeRecord({ ...record, ...normalizePayload(payload), updated_at: new Date().toISOString() }) : record,
    );
    writeDemoMasters(masterApiName, updated);
    return updated.find((record) => String(record.id) === String(id)) ?? records[0];
  }

  const absUrl = absoluteMasterUrl(masterApiName, id);
  const url = absUrl ?? masterUrl(masterApiName, id);
  try {
    const data = await request<MasterRecord>(url, {
      method: "PATCH",
      body: JSON.stringify(normalizePayload(payload, masterApiName)),
    });
    return normalizeRecord(data);
  } catch (error) {
    console.error(`Failed to patch master '${masterApiName}':`, error);
    if (!ALLOW_DEMO_MASTER_FALLBACK || REAL_API_ONLY_MASTERS.has(masterApiName) || ABSOLUTE_MASTER_ENDPOINTS[masterApiName]) throw error;

    const records = readDemoMasters(masterApiName);
    const updated = records.map((record) =>
      String(record.id) === String(id) ? normalizeRecord({ ...record, ...normalizePayload(payload), updated_at: new Date().toISOString() }) : record,
    );
    writeDemoMasters(masterApiName, updated);
    return updated.find((record) => String(record.id) === String(id)) ?? records[0];
  }
}

/**
 * Calls a named sub-action on a master record.
 * Used for e.g. ShiftMaster activate/deactivate → PATCH /api/shifts/{id}/activate/
 */
export async function actionMaster(masterApiName: string, id: string | number, action: string) {
  const absUrl = absoluteMasterUrl(masterApiName, id, action);
  if (!absUrl) {
    // Fallback: treat action as a PATCH with is_active flag
    const isActive = action === "activate";
    return patchMaster(masterApiName, id, { is_active: isActive });
  }
  try {
    const data = await request<MasterRecord>(absUrl, { method: "PATCH" });
    return normalizeRecord(data);
  } catch (error) {
    console.error(`Failed action '${action}' on master '${masterApiName}':`, error);
    if (!ALLOW_DEMO_MASTER_FALLBACK || REAL_API_ONLY_MASTERS.has(masterApiName) || ABSOLUTE_MASTER_ENDPOINTS[masterApiName]) throw error;
    const records = readDemoMasters(masterApiName);
    const isActive = action === "activate";
    const updated = records.map((r) =>
      String(r.id) === String(id) ? { ...r, is_active: isActive } : r,
    );
    writeDemoMasters(masterApiName, updated);
    return normalizeRecord(updated.find((r) => String(r.id) === String(id)) ?? records[0]);
  }
}

export async function deleteMaster(masterApiName: string, id: string | number) {
  if (FRONTEND_ONLY_MASTERS.has(masterApiName)) {
    markMasterDeleted(masterApiName, id);
    return;
  }

  const absUrl = absoluteMasterUrl(masterApiName, id);
  const url = absUrl ?? masterUrl(masterApiName, id);
  try {
    await request<void>(url, { method: "DELETE" });
    markMasterDeleted(masterApiName, id);
  } catch (error) {
    console.error(`Failed to delete master '${masterApiName}':`, error);
    if (!ALLOW_DEMO_MASTER_FALLBACK || REAL_API_ONLY_MASTERS.has(masterApiName) || ABSOLUTE_MASTER_ENDPOINTS[masterApiName]) throw error;

    writeDemoMasters(
      masterApiName,
      readDemoMasters(masterApiName).filter((record) => String(record.id) !== String(id)),
    );
    markMasterDeleted(masterApiName, id);
  }
}

const ATTENDANCE_COMPANY_CONFIG_URL = `${API_BASE_URL}/api/admin/attendance/attendance-company-config/`;

export async function getAttendanceCompanyConfig() {
  const data = await request<Record<string, unknown>>(ATTENDANCE_COMPANY_CONFIG_URL);
  return data?.id ? normalizeRecord(data as MasterRecord) : null;
}

export async function saveAttendanceCompanyConfig(payload: Record<string, unknown>) {
  const data = await request<MasterRecord>(ATTENDANCE_COMPANY_CONFIG_URL, {
    method: "PUT",
    body: JSON.stringify(normalizeAttendanceCompanyConfigPayload(payload)),
  });
  return normalizeRecord(data);
}

const EMPLOYEE_ATTENDANCE_CONFIG_URL = `${API_BASE_URL}/api/admin/attendance/employee-attendance-configs/`;

export async function bulkAssignEmployeeAttendanceConfig(payload: Record<string, unknown>) {
  const body = {
    employees: payload.employees,
    policy: payload.policy,
    shift: payload.shift,
    cycle: payload.cycle,
    location: payload.location ?? null,
    effective_from: payload.effective_from,
    effective_to: payload.effective_to || null,
  };
  const data = await request<{ count: number; results: MasterRecord[] }>(
    `${EMPLOYEE_ATTENDANCE_CONFIG_URL}bulk-assign/`,
    {
      method: "POST",
      body: JSON.stringify(body),
    },
  );
  return data;
}
