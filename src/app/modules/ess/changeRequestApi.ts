import api, { unwrap } from "../../../api/client";
import type { ProfileChangeRequest, RequestStatus, SectionKey } from "./types";

export interface ApiChangeRequest {
  id: string;
  module: string;
  request_type?: string;
  status: string;
  request_data: Record<string, unknown>;
  old_data: Record<string, unknown>;
  employee: string;
  employee_name?: string;
  employee_code?: string;
  reviewed_by_name?: string | null;
  reviewed_at?: string | null;
  admin_remarks?: string | null;
  created_at: string;
}

type AdminChangeRequestResponse =
  | ApiChangeRequest[]
  | {
      data?: ApiChangeRequest[];
      results?: ApiChangeRequest[];
      count?: number;
      next?: string | null;
      previous?: string | null;
      success?: boolean;
    };

const MODULE_LABELS: Record<string, string> = {
  PROFILE: "Employee Profile",
  PERSONAL: "Personal Details",
  ADDRESS: "Address Section",
  FAMILY: "Family Details",
  EDUCATION: "Education Details",
  EMPLOYMENT: "Employment Details",
  BANK: "Bank & Statutory Details",
  NOMINEE: "Nominee Details",
  INSURANCE: "Insurance Details",
  LANGUAGE: "Language Details",
  PASSPORT: "Passport & Visa",
  EXPERIENCE: "Work Experience",
  DOCUMENT: "Employee Documents",
  MEDICAL: "Medical Details",
  SOCIAL: "Social Profile",
};

const MODULE_TO_SECTION: Record<string, SectionKey> = {
  PROFILE: "personalDetails",
  PERSONAL: "personalDetails",
  ADDRESS: "addresses",
  FAMILY: "familyDetails",
  EDUCATION: "educationDetails",
  EMPLOYMENT: "employmentDetails",
  BANK: "bankAndStatutoryDetails",
  NOMINEE: "nomineeDetails",
  INSURANCE: "insuranceDetails",
  LANGUAGE: "languageDetails",
  EXPERIENCE: "previousEmployment",
  PASSPORT: "passportAndVisa",
  DOCUMENT: "documentsRepository",
};

function normalizeStatus(status: string): RequestStatus {
  const value = (status ?? "").toLowerCase();
  const allowed: RequestStatus[] = [
    "draft",
    "pending",
    "under_review",
    "approved",
    "rejected",
    "completed",
  ];
  if ((allowed as string[]).includes(value)) {
    return value as RequestStatus;
  }
  // Backend CANCELLED has no direct ESS equivalent → treat as rejected for display.
  if (value === "cancelled") return "rejected";
  return "pending";
}

export function mapApiChangeRequest(row: ApiChangeRequest): ProfileChangeRequest {
  const moduleKey = row.module?.toUpperCase() ?? "PERSONAL";
  const isFinalProfileSubmit = row.request_data?._final_profile_submit === true;
  return {
    id: row.id,
    employee_id: row.employee,
    section: (MODULE_TO_SECTION[moduleKey] ?? "personalDetails") as SectionKey,
    section_label: isFinalProfileSubmit
      ? "Final Profile Submission"
      : MODULE_LABELS[moduleKey] ?? moduleKey,
    changes: {
      oldValue: row.old_data ?? {},
      newValue: row.request_data ?? {},
    },
    status: normalizeStatus(row.status),
    request_type: (row.request_type?.toUpperCase() as "EDIT_ACCESS" | "DATA_CHANGE") ?? "DATA_CHANGE",
    created_at: row.created_at,
    reviewed_by: row.reviewed_by_name ?? null,
    reviewed_at: row.reviewed_at ?? null,
    rejection_comment: row.status?.toUpperCase() === "REJECTED" ? row.admin_remarks ?? "" : undefined,
    _source: "api",
    _employeeName: row.employee_name,
    _employeeCode: row.employee_code,
  };
}

export async function fetchAdminChangeRequests(): Promise<ProfileChangeRequest[]> {
  try {
    const response = await api.get("/admin/change-requests/", {
      params: { page_size: 500 },
    });
    const payload = unwrap<AdminChangeRequestResponse>(response);
    const rows = Array.isArray(payload)
      ? payload
      : Array.isArray(payload?.data)
        ? payload.data
        : Array.isArray(payload?.results)
          ? payload.results
          : [];
    return rows.map(mapApiChangeRequest);
  } catch {
    throw new Error("Could not load profile change requests. Please refresh and try again.");
  }
}

function extractApiErrorMessage(error: unknown): string {
  const response = (error as { response?: { data?: unknown } })?.response?.data;
  if (!response) {
    return error instanceof Error ? error.message : "Request failed.";
  }
  if (typeof response === "string") return response;
  const payload = response as Record<string, unknown>;
  if (typeof payload.detail === "string") return payload.detail;
  if (typeof payload.message === "string") return payload.message;
  const workExperience = payload.work_experience;
  if (typeof workExperience === "string") return workExperience;
  return "Request failed.";
}

export async function approveApiChangeRequest(
  requestId: string,
  adminRemarks?: string,
): Promise<{ ok: boolean; detail?: string }> {
  try {
    const response = await api.post(`/admin/change-request/${requestId}/approve/`, {
      admin_remarks: adminRemarks ?? "",
    });
    const detail =
      (response.data?.data as { detail?: string } | undefined)?.detail ??
      (response.data as { detail?: string } | undefined)?.detail;
    return { ok: true, detail };
  } catch (error) {
    return { ok: false, detail: extractApiErrorMessage(error) };
  }
}

export async function rejectApiChangeRequest(
  requestId: string,
  adminRemarks: string,
): Promise<{ ok: boolean; detail?: string }> {
  try {
    const response = await api.post(`/admin/change-request/${requestId}/reject/`, {
      admin_remarks: adminRemarks,
    });
    const detail =
      (response.data?.data as { detail?: string } | undefined)?.detail ??
      (response.data as { detail?: string } | undefined)?.detail;
    return { ok: true, detail };
  } catch (error) {
    return { ok: false, detail: extractApiErrorMessage(error) };
  }
}

export function isApiRequestId(id: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
}
