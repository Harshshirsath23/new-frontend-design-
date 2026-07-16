import { Employee } from "../components/employees/mockData";
import { resolveMediaUrl } from "../../api/apiBase";
import { getMasterList } from "../modules/masters/api";
import type { MasterRecord } from "../modules/masters/types";

import { apiAuthHeaders, resolveApiBase } from '../../api/apiBase';
const API_BASE_URL = resolveApiBase();

const MY_PERSONAL_DETAILS_URL = `${API_BASE_URL}/api/employee/my-personal-details/`;
const MY_PROFILE_PICTURE_URL = `${API_BASE_URL}/api/employee/profile-picture/`;
const adminPersonalDetailsUrl = (employeeId: string) =>
  `${API_BASE_URL}/api/admin/employees/${encodeURIComponent(employeeId)}/personal-details/`;

export interface EmployeePersonalDetailsApi {
  first_name: string | null;
  middle_name: string | null;
  last_name: string | null;
  date_of_birth: string | null;
  actual_dob: string | null;
  actual_date_of_birth: string | null;
  joining_date: string | null;
  date_of_joining?: string | null;
  gender_id: number | null;
  gender: string | null;
  marital_status_id: number | null;
  marital_status: string | null;
  religion_id: number | null;
  religion: string | null;
  caste_category_id: number | null;
  caste_category: string | null;
  place_of_birth: string | null;
  is_physically_challenged: boolean;
  father_name: string | null;
  spouse_name: string | null;
  blood_group_id: number | null;
  blood_group: string | null;
  nationality_id: number | null;
  nationality: string | null;
  caste_id: number | null;
  caste: string | null;
  identification_mark: string | null;
  height: string | null;
  height_cm: string | null;
  weight: string | null;
  weight_kg: string | null;
  is_international_employee: boolean;
  passport_size_photo_url: string | null;
  passport_size_photo_file_name: string | null;
}

export type PersonalDetailsSubmitPayload = Partial<{
  first_name: string | null;
  middle_name: string | null;
  last_name: string | null;
  date_of_birth: string | null;
  actual_dob: string | null;
  actual_date_of_birth: string | null;
  joining_date: string | null;
  gender_id: number | null;
  marital_status_id: number | null;
  religion_id: number | null;
  caste_category_id: number | null;
  place_of_birth: string | null;
  is_physically_challenged: boolean;
  father_name: string | null;
  spouse_name: string | null;
  blood_group_id: number | null;
  nationality_id: number | null;
  caste_id: number | null;
  identification_mark: string | null;
  height_cm: string | null;
  weight_kg: string | null;
  is_international_employee: boolean;
  passport_size_photo_url: string | null;
  passport_size_photo_file_name: string | null;
  alternate_mobile_number: string | null;
  remarks: string;
}>;

interface PersonalDetailsResponse {
  personal_details?: EmployeePersonalDetailsApi;
}

function toInputDate(value: string | null | undefined) {
  if (!value) return "";
  const text = value.trim();
  const dmy = /^(\d{2})-(\d{2})-(\d{4})$/.exec(text);
  if (dmy) return `${dmy[3]}-${dmy[2]}-${dmy[1]}`;
  const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(text);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;
  return text;
}


async function parseApiError(response: Response) {
  try {
    const data = await response.json();
    return data?.detail || data?.non_field_errors || JSON.stringify(data);
  } catch {
    return `Request failed with status ${response.status}`;
  }
}

export async function getMyPersonalDetails() {
  const response = await fetch(MY_PERSONAL_DETAILS_URL, {
    method: "GET",
    headers: apiAuthHeaders(),
  });

  if (!response.ok) {
    throw new Error(await parseApiError(response));
  }

  const data = (await response.json()) as PersonalDetailsResponse;
  return data.personal_details;
}

export async function getAdminEmployeePersonalDetails(employeeId: string) {
  const response = await fetch(adminPersonalDetailsUrl(employeeId), {
    method: "GET",
    headers: apiAuthHeaders(),
  });

  if (!response.ok) {
    throw new Error(await parseApiError(response));
  }

  const data = (await response.json()) as PersonalDetailsResponse;
  return data.personal_details;
}

export async function patchAdminEmployeePersonalDetails(
  employeeId: string,
  payload: PersonalDetailsSubmitPayload
) {
  const response = await fetch(adminPersonalDetailsUrl(employeeId), {
    method: "PATCH",
    headers: apiAuthHeaders(),
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error(await parseApiError(response));
  }

  const data = (await response.json()) as PersonalDetailsResponse;
  return data.personal_details;
}

export async function patchMyPersonalDetails(payload: PersonalDetailsSubmitPayload) {
  const response = await fetch(MY_PERSONAL_DETAILS_URL, {
    method: "PATCH",
    headers: apiAuthHeaders(),
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error(await parseApiError(response));
  }

  return response.json();
}

export async function postMyPersonalDetails(payload: PersonalDetailsSubmitPayload) {
  const response = await fetch(MY_PERSONAL_DETAILS_URL, {
    method: "POST",
    headers: apiAuthHeaders(),
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error(await parseApiError(response));
  }

  return response.json();
}

export async function removeMyProfilePicture() {
  const response = await fetch(MY_PROFILE_PICTURE_URL, {
    method: "DELETE",
    headers: apiAuthHeaders(),
  });

  if (!response.ok) {
    throw new Error(await parseApiError(response));
  }

  return response.json();
}

export function persistedPassportPhotoUrl(employee: Employee): string | undefined {
  const dataUrl = employee.passportSizePhotoDataUrl?.trim();
  const url = employee.passportSizePhotoUrl?.trim();
  if (dataUrl?.startsWith("data:")) return dataUrl;
  return url || dataUrl || "";
}

export function personalDetailsToEmployee(
  employee: Employee,
  details: EmployeePersonalDetailsApi
): Employee {
  const firstName = details.first_name ?? "";
  const middleName = details.middle_name ?? "";
  const lastName = details.last_name ?? "";
  const fullName = [firstName, middleName, lastName].filter(Boolean).join(" ");
  const photoRaw = details.passport_size_photo_url?.trim() || "";
  const avatarUrl = photoRaw ? resolveMediaUrl(photoRaw) : "";
  const joiningDate = toInputDate(details.joining_date ?? details.date_of_joining ?? employee.joiningDate);

  return {
    ...employee,
    name: fullName || employee.name,
    firstName,
    middleName,
    lastName,
    dateOfBirth: details.date_of_birth ?? "",
    actualDob: details.actual_dob ?? details.actual_date_of_birth ?? "",
    joiningDate,
    gender: details.gender ?? "",
    maritalStatus: details.marital_status ?? "",
    bloodGroup: details.blood_group ?? "",
    nationality: details.nationality ?? "",
    religion: details.religion ?? "",
    caste: details.caste ?? "",
    casteCategory: details.caste_category ?? "",
    placeOfBirth: details.place_of_birth ?? "",
    identificationMark: details.identification_mark ?? "",
    isPhysicallyChallenged: details.is_physically_challenged,
    isInternationalEmployee: details.is_international_employee,
    fathersName: details.father_name ?? "",
    spouseName: details.spouse_name ?? "",
    passportSizePhotoUrl: photoRaw,
    passportSizePhotoFileName: details.passport_size_photo_file_name ?? "",
    passportSizePhotoDataUrl: photoRaw,
    avatar: avatarUrl || undefined,
  };
}

export function employeeToPersonalDetailsPayload(
  employee: Employee,
  source?: EmployeePersonalDetailsApi
): PersonalDetailsSubmitPayload {
  return {
    first_name: employee.firstName ?? "",
    middle_name: employee.middleName ?? "",
    last_name: employee.lastName ?? "",
    father_name: employee.fathersName ?? "",
    spouse_name: employee.spouseName ?? "",
    date_of_birth: employee.dateOfBirth || null,
    actual_dob: employee.actualDob || null,
    joining_date: employee.joiningDate || null,
    place_of_birth: employee.placeOfBirth ?? "",
    identification_mark: employee.identificationMark ?? "",
    is_physically_challenged: !!employee.isPhysicallyChallenged,
    is_international_employee: !!employee.isInternationalEmployee,
    gender_id: source?.gender_id ?? undefined,
    marital_status_id: source?.marital_status_id ?? undefined,
    religion_id: source?.religion_id ?? undefined,
    caste_category_id: source?.caste_category_id ?? undefined,
    blood_group_id: source?.blood_group_id ?? undefined,
    nationality_id: source?.nationality_id ?? undefined,
    caste_id: source?.caste_id ?? undefined,
    passport_size_photo_url: persistedPassportPhotoUrl(employee),
    passport_size_photo_file_name: employee.passportSizePhotoFileName?.trim() || undefined,
    alternate_mobile_number: employee.alternateMobile?.trim() || undefined,
  };
}

const PERSONAL_MASTER_QUERY = { is_active: "true" as const, page: 1, page_size: 200 };

export interface PersonalMasterChoices {
  genders: MasterRecord[];
  maritalStatuses: MasterRecord[];
  bloodGroups: MasterRecord[];
  nationalities: MasterRecord[];
  religions: MasterRecord[];
  castes: MasterRecord[];
  casteCategories: MasterRecord[];
}

function masterLabel(record: MasterRecord) {
  return String(record.label ?? record.name ?? record.title ?? record.code ?? record.id);
}

function toNumericId(value: string | number | null | undefined) {
  if (typeof value === "number") return value;
  if (typeof value === "string" && /^\d+$/.test(value)) return Number(value);
  return undefined;
}

function resolvePersonalMasterId(
  label: string | undefined,
  records: MasterRecord[],
  currentId?: number | null,
) {
  if (!label?.trim()) return currentId ?? undefined;
  const selected = records.find((record) => masterLabel(record) === label.trim());
  return toNumericId(selected?.id) ?? currentId ?? undefined;
}

function hasText(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

export async function fetchPersonalMasterChoices(): Promise<PersonalMasterChoices> {
  const [genders, maritalStatuses, bloodGroups, nationalities, religions, castes, casteCategories] =
    await Promise.all([
      getMasterList("Gender", PERSONAL_MASTER_QUERY),
      getMasterList("MaritalStatus", PERSONAL_MASTER_QUERY),
      getMasterList("BloodGroup", PERSONAL_MASTER_QUERY),
      getMasterList("Nationality", PERSONAL_MASTER_QUERY),
      getMasterList("Religion", PERSONAL_MASTER_QUERY),
      getMasterList("Caste", PERSONAL_MASTER_QUERY),
      getMasterList("CasteCategory", PERSONAL_MASTER_QUERY),
    ]);

  return {
    genders: genders.results,
    maritalStatuses: maritalStatuses.results,
    bloodGroups: bloodGroups.results,
    nationalities: nationalities.results,
    religions: religions.results,
    castes: castes.results,
    casteCategories: casteCategories.results,
  };
}

/** Build PERSONAL change-request payload using *_id master fields (not label strings). */
export function buildPersonalDetailsSubmitPayloadFromForm(
  formValue: Record<string, unknown>,
  source?: EmployeePersonalDetailsApi | null,
  masters?: PersonalMasterChoices,
): PersonalDetailsSubmitPayload {
  const payload: PersonalDetailsSubmitPayload = {};
  const textMap: [string, keyof PersonalDetailsSubmitPayload][] = [
    ["firstName", "first_name"],
    ["middleName", "middle_name"],
    ["lastName", "last_name"],
    ["dateOfBirth", "date_of_birth"],
    ["actualDob", "actual_dob"],
    ["placeOfBirth", "place_of_birth"],
    ["fathersName", "father_name"],
    ["spouseName", "spouse_name"],
    ["identificationMark", "identification_mark"],
  ];

  for (const [uiKey, apiKey] of textMap) {
    if (hasText(formValue[uiKey])) {
      (payload as Record<string, unknown>)[apiKey] = formValue[uiKey];
    }
  }

  if (formValue.isPhysicallyChallenged === true) {
    payload.is_physically_challenged = true;
  }
  if (formValue.isInternationalEmployee === true) {
    payload.is_international_employee = true;
  }

  if (!masters) return payload;

  const masterFieldMap: Array<{
    uiKey: string;
    apiKey: keyof PersonalDetailsSubmitPayload;
    records: MasterRecord[];
    sourceId?: number | null;
    label: string;
  }> = [
    { uiKey: "gender", apiKey: "gender_id", records: masters.genders, sourceId: source?.gender_id, label: "Gender" },
    {
      uiKey: "maritalStatus",
      apiKey: "marital_status_id",
      records: masters.maritalStatuses,
      sourceId: source?.marital_status_id,
      label: "Marital Status",
    },
    {
      uiKey: "bloodGroup",
      apiKey: "blood_group_id",
      records: masters.bloodGroups,
      sourceId: source?.blood_group_id,
      label: "Blood Group",
    },
    {
      uiKey: "nationality",
      apiKey: "nationality_id",
      records: masters.nationalities,
      sourceId: source?.nationality_id,
      label: "Nationality",
    },
    {
      uiKey: "religion",
      apiKey: "religion_id",
      records: masters.religions,
      sourceId: source?.religion_id,
      label: "Religion",
    },
    { uiKey: "caste", apiKey: "caste_id", records: masters.castes, sourceId: source?.caste_id, label: "Caste" },
    {
      uiKey: "casteCategory",
      apiKey: "caste_category_id",
      records: masters.casteCategories,
      sourceId: source?.caste_category_id,
      label: "Caste Category",
    },
  ];

  for (const field of masterFieldMap) {
    if (!hasText(formValue[field.uiKey])) continue;
    const resolvedId = resolvePersonalMasterId(
      String(formValue[field.uiKey]),
      field.records,
      field.sourceId,
    );
    if (resolvedId == null) {
      const options = field.records.map((record) => masterLabel(record)).join(", ");
      throw new Error(
        `${field.label} "${formValue[field.uiKey]}" must match an active master. Valid options: ${options || "none loaded"}.`,
      );
    }
    (payload as Record<string, unknown>)[field.apiKey] = resolvedId;
  }

  return payload;
}

export function personalFormHasInput(formValue: Record<string, unknown>): boolean {
  const textKeys = [
    "firstName",
    "middleName",
    "lastName",
    "dateOfBirth",
    "actualDob",
    "placeOfBirth",
    "fathersName",
    "spouseName",
    "identificationMark",
    "gender",
    "maritalStatus",
    "bloodGroup",
    "nationality",
    "religion",
    "caste",
    "casteCategory",
  ];
  return (
    textKeys.some((key) => hasText(formValue[key])) ||
    formValue.isPhysicallyChallenged === true ||
    formValue.isInternationalEmployee === true
  );
}
