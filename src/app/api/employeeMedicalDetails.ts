import { Employee } from "../components/employees/mockData";

import { apiAuthHeaders, resolveApiBase } from '../../api/apiBase';
const API_BASE_URL = resolveApiBase();

const MY_MEDICAL_DETAILS_URL = `${API_BASE_URL}/api/employee/my-medical-details/`;
const EMPLOYEE_MEDICAL_DETAILS_URL = `${API_BASE_URL}/api/admin/employees`;

export interface EmployeeMedicalDetailsApi {
  emergency_contact_name?: string | null;
  emergency_contact_number?: string | null;
  emergency_contact_relationship?: string | null;
  medical_conditions?: string | null;
  any_disease?: boolean | null;
  has_disease?: boolean | null;
  disease_description?: string | null;
  pre_existing_diseases?: string | null;
  undergone_major_surgery?: boolean | null;
  any_surgery_operation_done?: boolean | null;
  surgery_details?: string | null;
  surgery_operation_description?: string | null;
  allergies?: string | null;
  doctor_name?: string | null;
}

export interface MedicalDetailsSubmitPayload {
  medical_details: EmployeeMedicalDetailsApi;
  remarks?: string;
}

interface MedicalDetailsResponse {
  medical_details?: EmployeeMedicalDetailsApi;
}


async function parseApiError(response: Response) {
  try {
    const data = await response.json();
    return data?.detail || data?.non_field_errors || JSON.stringify(data);
  } catch {
    return `Request failed with status ${response.status}`;
  }
}

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: {
      ...apiAuthHeaders(),
      ...(init?.headers ?? {}),
    },
  });

  if (!response.ok) {
    throw new Error(await parseApiError(response));
  }

  return (await response.json()) as T;
}

export async function getMyMedicalDetails() {
  const data = await requestJson<MedicalDetailsResponse>(MY_MEDICAL_DETAILS_URL, {
    method: "GET",
  });
  return data.medical_details ?? {};
}

export async function postMyMedicalDetails(payload: MedicalDetailsSubmitPayload) {
  return requestJson(MY_MEDICAL_DETAILS_URL, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function patchMyMedicalDetails(payload: MedicalDetailsSubmitPayload) {
  return requestJson(MY_MEDICAL_DETAILS_URL, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export async function getEmployeeMedicalDetails(employeeId: string) {
  const data = await requestJson<MedicalDetailsResponse>(
    `${EMPLOYEE_MEDICAL_DETAILS_URL}/${employeeId}/medical-details/`,
    { method: "GET" }
  );
  return data.medical_details ?? {};
}

export async function patchEmployeeMedicalDetails(
  employeeId: string,
  payload: MedicalDetailsSubmitPayload
) {
  const data = await requestJson<MedicalDetailsResponse>(
    `${EMPLOYEE_MEDICAL_DETAILS_URL}/${employeeId}/medical-details/`,
    {
      method: "PATCH",
      body: JSON.stringify(payload),
    }
  );
  return data.medical_details ?? {};
}

export function medicalDetailsToEmployeePatch(details: EmployeeMedicalDetailsApi): Partial<Employee> {
  const diseaseDetails = details.disease_description || details.pre_existing_diseases || "";
  const surgeryDetails = details.surgery_operation_description || details.surgery_details || "";
  const allergyDetails = details.allergies || "";

  return {
    emergencyContact: {
      name: details.emergency_contact_name || "",
      phone: details.emergency_contact_number || "",
      relationship: details.emergency_contact_relationship || "",
    },
    medicalInfo: {
      conditions: details.medical_conditions || "",
      hasDisease: Boolean(details.has_disease ?? details.any_disease ?? diseaseDetails),
      diseaseDetails,
      hasSurgery: Boolean(details.undergone_major_surgery ?? details.any_surgery_operation_done ?? surgeryDetails),
      surgeryDetails,
      hasAllergies: Boolean(allergyDetails),
      allergyDetails,
      allergies: details.allergies || "",
      doctorName: details.doctor_name || "",
      relationship: details.emergency_contact_relationship || "",
    },
  };
}

export function employeeMedicalDetailsToPayload(
  emergency: {
    ec?: Employee["emergencyContact"];
    med?: Employee["medicalInfo"];
  }
): MedicalDetailsSubmitPayload {
  const clean = (value?: string | null) => {
    const trimmed = value?.trim();
    return trimmed || null;
  };
  const cleanPhone = (value?: string | null) => {
    if (!value) return null;
    const digits = String(value).replace(/\D/g, '').slice(0, 10);
    return digits || null;
  };
  const diseaseDetails = clean(emergency.med?.diseaseDetails);
  const surgeryDetails = clean(emergency.med?.surgeryDetails);
  const allergyDetails = clean(emergency.med?.allergyDetails || emergency.med?.allergies);

  return {
    medical_details: {
      emergency_contact_name: clean(emergency.ec?.name),
      emergency_contact_number: cleanPhone(emergency.ec?.phone),
      emergency_contact_relationship:
        clean(emergency.ec?.relationship) || clean(emergency.med?.relationship),
      medical_conditions: clean(emergency.med?.conditions),
      has_disease: Boolean(emergency.med?.hasDisease),
      any_disease: Boolean(emergency.med?.hasDisease),
      disease_description: emergency.med?.hasDisease ? diseaseDetails : null,
      pre_existing_diseases: emergency.med?.hasDisease ? diseaseDetails : null,
      undergone_major_surgery: Boolean(emergency.med?.hasSurgery),
      any_surgery_operation_done: Boolean(emergency.med?.hasSurgery),
      surgery_details: emergency.med?.hasSurgery ? surgeryDetails : null,
      surgery_operation_description: emergency.med?.hasSurgery ? surgeryDetails : null,
      allergies: emergency.med?.hasAllergies ? allergyDetails : null,
      doctor_name: clean(emergency.med?.doctorName),
    },
  };
}

export function hasMedicalDetails(details: EmployeeMedicalDetailsApi) {
  return Boolean(
    details.emergency_contact_name ||
      details.emergency_contact_number ||
      details.emergency_contact_relationship ||
      details.medical_conditions ||
      details.has_disease ||
      details.any_disease ||
      details.disease_description ||
      details.pre_existing_diseases ||
      details.undergone_major_surgery ||
      details.any_surgery_operation_done ||
      details.surgery_details ||
      details.surgery_operation_description ||
      details.allergies ||
      details.doctor_name
  );
}
