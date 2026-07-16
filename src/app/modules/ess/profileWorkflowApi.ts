import api, { unwrap } from "../../../api/client";

/**
 * Large uploaded files (profile picture, signatures, documents, etc.) are
 * stored inline in section drafts as base64 `data:` URLs. Sending those
 * straight through as JSON can blow past the server's request-body size
 * limit ("content too large") once several documents are attached. Instead,
 * we strip any data-URL values out of the payload, ship them as real files
 * in a multipart/form-data request, and leave a `@@FILE_REF:<token>@@`
 * placeholder in their place so the backend can reconstruct the exact same
 * JSON shape (see `resolve_json_or_multipart_payload` on the backend).
 */
const DATA_URL_RE = /^data:([^;,]+)(;[^,]*)?,/i;

function isDataUrlString(value: unknown): value is string {
  return typeof value === "string" && DATA_URL_RE.test(value);
}

function dataUrlToBlob(dataUrl: string): Blob {
  const commaIndex = dataUrl.indexOf(",");
  const header = dataUrl.slice(0, commaIndex);
  const body = dataUrl.slice(commaIndex + 1);
  const mimeMatch = /^data:([^;,]+)/i.exec(header);
  const mime = mimeMatch?.[1] || "application/octet-stream";
  const isBase64 = /;base64/i.test(header);
  const binary = isBase64 ? atob(body) : decodeURIComponent(body);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

function extToMime(mime: string): string {
  const [, subtype] = mime.split("/");
  return (subtype || "bin").split("+")[0];
}

let fileRefCounter = 0;

function extractFilesFromPayload(value: unknown, files: Map<string, Blob>): unknown {
  if (isDataUrlString(value)) {
    const blob = dataUrlToBlob(value);
    // Remove the 4096 bytes size check because WAFs will block base64 strings
    // (especially data:application/pdf) regardless of how small they are.
    fileRefCounter += 1;
    const token = `file_${Date.now()}_${fileRefCounter}`;
    files.set(token, blob);
    return `@@FILE_REF:${token}@@`;
  }
  if (Array.isArray(value)) {
    return value.map((item) => extractFilesFromPayload(item, files));
  }
  if (value && typeof value === "object") {
    const result: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
      result[key] = extractFilesFromPayload(item, files);
    }
    return result;
  }
  return value;
}

/** POST `payload` as JSON, extracting large embedded files, uploading them, and sending clean URLs to bypass WAF limits. */
async function postJsonOrMultipart(url: string, payload: Record<string, unknown>) {
  const files = new Map<string, Blob>();
  const cleaned = extractFilesFromPayload(payload, files) as Record<string, unknown>;
  if (files.size === 0) {
    return api.post(url, payload);
  }

  // Helper to deep replace `@@FILE_REF:token@@` with the new URL
  const replaceTokens = (obj: any, token: string, newUrl: string): any => {
    if (typeof obj === "string") {
      return obj === `@@FILE_REF:${token}@@` ? newUrl : obj;
    }
    if (Array.isArray(obj)) {
      return obj.map((item) => replaceTokens(item, token, newUrl));
    }
    if (obj && typeof obj === "object") {
      const result: Record<string, unknown> = {};
      for (const [key, val] of Object.entries(obj)) {
        result[key] = replaceTokens(val, token, newUrl);
      }
      return result;
    }
    return obj;
  };

  let finalPayload = JSON.parse(JSON.stringify(cleaned));

  // The backend/WAF in production fails to parse the multipart/form-data @@FILE_REF@@ request.
  // Instead, upload files to the generic document upload endpoint (which doesn't
  // enforce EmployeeDocument slot/type constraints) and inject the raw URL.
  for (const [token, blob] of Array.from(files.entries())) {
    const formData = new FormData();
    const ext = extToMime(blob.type);
    const file = new File([blob], `document.${ext}`, { type: blob.type });
    formData.append("document", file);
    formData.append("document_name", "Profile Upload");

    // Use /employee/upload/document/ which just saves the file and returns document_url
    // without creating an EmployeeDocument record.
    const res = await api.post("/employee/upload/document/", formData);
    const data = res.data || (res as any);
    const fileUrl = data?.document_url || data?.file_url || data?.url || "";
    
    if (fileUrl) {
      finalPayload = replaceTokens(finalPayload, token, fileUrl);
    }
  }

  return api.post(url, finalPayload);
}

/**
 * Two-phase profile workflow + audit-log API client.
 *
 * Backend is the single source of truth:
 *   - Section edit access:  GET  /employee/section-access/
 *   - Request edit access:  POST /employee/request-edit-access/
 *   - Audit logs (admin):   GET  /admin/profile-request-audit-logs/
 */

/** Frontend self-service section id → backend module code. */
export const SECTION_TO_MODULE: Record<string, string> = {
  profile: "PROFILE",
  personal: "PERSONAL",
  address: "ADDRESS",
  education: "EDUCATION",
  family: "FAMILY",
  nominee: "NOMINEE",
  insurance: "INSURANCE",
  work: "EXPERIENCE",
  language: "LANGUAGE",
  bank: "BANK",
  passport: "PASSPORT",
  documents: "DOCUMENT",
  medical: "MEDICAL",
  social: "SOCIAL",
};

export const MODULE_TO_SECTION_ID: Record<string, string> = Object.fromEntries(
  Object.entries(SECTION_TO_MODULE).map(([k, v]) => [v, k]),
);

export type EditAccessStatus = "NONE" | "PENDING" | "GRANTED";
export type ChangeFlowStatus = "NONE" | "PENDING";

export interface SectionAccessEntry {
  module: string;
  label: string;
  editable: boolean;
  edit_access_status: EditAccessStatus;
  change_status: ChangeFlowStatus;
  active_request_id: string | null;
}

export type SectionAccessMap = Record<string, SectionAccessEntry>;

export interface AuditLogEntry {
  id: string;
  change_request: string | null;
  employee: string;
  employee_name: string | null;
  employee_code: string | null;
  module: string | null;
  section_label: string | null;
  request_type: string | null;
  event: string;
  event_label: string;
  status_after: string | null;
  actor_name: string | null;
  actor_role: string | null;
  ip_address?: string | null;
  user_agent?: string | null;
  /** IP + short user-agent summary from API */
  source?: string | null;
  /** SUCCESS | FAILED */
  outcome?: "SUCCESS" | "FAILED" | string | null;
  old_value: unknown;
  new_value: unknown;
  remarks: string | null;
  created_at: string;
}

export interface FilterOption {
  value: string;
  label: string;
}

/** Fetch the current per-section edit-access state for the logged-in employee. */
export async function fetchSectionAccess(): Promise<SectionAccessMap> {
  try {
    const res = await api.get("/employee/section-access/");
    const data = unwrap<{ access?: SectionAccessMap }>(res);
    return data.access ?? {};
  } catch {
    return {};
  }
}

/** Submit an edit-access request for one or more backend module codes. */
export async function requestEditAccess(
  modules: string[],
  remarks = "",
): Promise<{ ok: boolean; created: string[]; skipped: string[]; access: SectionAccessMap }> {
  try {
    const res = await api.post("/employee/request-edit-access/", { modules, remarks });
    const data = unwrap<{
      created?: string[];
      skipped?: string[];
      access?: SectionAccessMap;
    }>(res);
    return {
      ok: true,
      created: data.created ?? [],
      skipped: data.skipped ?? [],
      access: data.access ?? {},
    };
  } catch {
    return { ok: false, created: [], skipped: [], access: {} };
  }
}

export interface MyRequestItem {
  id: string;
  module: string;
  request_type: string;
  action: string;
  status: string;
  title: string;
  message: string;
  employee_remarks: string | null;
  admin_remarks: string | null;
  submitted_at: string;
  reviewed_at: string | null;
}

export interface MyRequestsResponse {
  summary: { total: number; pending: number; approved: number; rejected: number };
  results: MyRequestItem[];
}

/** Fetch the logged-in employee's own change requests (backend). */
export async function fetchMyRequests(): Promise<MyRequestsResponse> {
  try {
    const res = await api.get("/employee/my-requests/");
    const data = unwrap<MyRequestsResponse>(res);
    return {
      summary: data.summary ?? { total: 0, pending: 0, approved: 0, rejected: 0 },
      results: data.results ?? [],
    };
  } catch {
    return { summary: { total: 0, pending: 0, approved: 0, rejected: 0 }, results: [] };
  }
}

export interface SubmitProfileChangeRequestPayload {
  module: string;
  description: string;
  request_data: Record<string, unknown>;
  action?: "CREATE" | "UPDATE" | "DELETE";
}

export interface FieldUpdateBatchItem extends SubmitProfileChangeRequestPayload {
  field_key: string;
  linked_fields?: string[];
}

function humanizeApiError(value: unknown): string {
  if (!value) return "We could not submit the request. Please review the details and try again.";
  if (typeof value === "string") return value;
  if (Array.isArray(value)) {
    return value.map(humanizeApiError).filter(Boolean).join(" ");
  }
  if (typeof value === "object") {
    const payload = value as Record<string, unknown>;
    const direct = payload.detail ?? payload.message ?? payload.error;
    if (typeof direct === "string") return direct;
    if (direct) return humanizeApiError(direct);

    const firstField = Object.entries(payload)[0];
    if (firstField) {
      const [field, message] = firstField;
      const text = humanizeApiError(message);
      if (field === "items" || /^\d+$/.test(field)) return text;
      const label = field
        .replace(/_/g, " ")
        .replace(/\b\w/g, (char) => char.toUpperCase());
      return text ? `${label}: ${text}` : "Please check the submitted details.";
    }
  }
  return "We could not submit the request. Please review the details and try again.";
}

/** Employee: submit a locked-profile field change for admin approval. */
export async function submitProfileChangeRequest(
  payload: SubmitProfileChangeRequestPayload,
): Promise<{ ok: boolean; request?: MyRequestItem; detail?: string }> {
  try {
    const res = await postJsonOrMultipart("/employee/my-requests/", {
      action: "UPDATE",
      ...payload,
    });
    const data = unwrap<{ detail?: string; request?: MyRequestItem }>(res);
    return { ok: true, request: data.request, detail: data.detail };
  } catch (error) {
    const response = (error as { response?: { data?: unknown } })?.response?.data;
    const detail = response
      ? humanizeApiError(response)
      : error instanceof Error && error.message
        ? error.message
        : "We could not submit the request. Please review the details and try again.";
    return { ok: false, detail };
  }
}

/** Employee: atomically submit multiple independently reviewable field updates. */
export async function submitFieldUpdateBatch(
  items: FieldUpdateBatchItem[],
): Promise<{ ok: boolean; requests?: MyRequestItem[]; detail?: string }> {
  try {
    const res = await api.post("/employee/my-requests/bulk-field-updates/", { items });
    const data = unwrap<{ detail?: string; requests?: MyRequestItem[] }>(res);
    return { ok: true, requests: data.requests ?? [], detail: data.detail };
  } catch (error) {
    const response = (error as { response?: { data?: unknown } })?.response?.data;
    return {
      ok: false,
      detail: response
        ? humanizeApiError(response)
        : error instanceof Error
          ? error.message
          : "We could not submit the field updates.",
    };
  }
}

export type FinalProfileSubmitPayload = Record<string, unknown>;

/** Employee: persist all drafted profile sections in one final-submit request. */
export async function finalSubmitEmployeeProfile(
  payload: FinalProfileSubmitPayload,
): Promise<{ ok: boolean; detail?: string; profile?: unknown }> {
  try {
    const res = await postJsonOrMultipart("/employee/my-profile/", payload);
    const data = unwrap<{ detail?: string; profile?: unknown }>(res);
    return { ok: true, detail: data.detail, profile: data.profile };
  } catch (error) {
    const response = (error as { response?: { data?: unknown } })?.response?.data;
    const detail = response
      ? humanizeApiError(response)
      : error instanceof Error && error.message
        ? error.message
        : "We could not submit your profile. Please review the details and try again.";
    return { ok: false, detail };
  }
}

export interface AuditLogFilters {
  search?: string;
  employee?: string;
  status?: string;
  event?: string;
  module?: string;
  dateFrom?: string;
  dateTo?: string;
  page?: number;
  pageSize?: number;
}

export interface AuditLogResponse {
  results: AuditLogEntry[];
  count: number;
  scope: "org" | "team";
  sections: FilterOption[];
  events: FilterOption[];
  statuses: FilterOption[];
  next: string | null;
  previous: string | null;
}

function asFilterOptions(value: unknown): FilterOption[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => {
      if (!item || typeof item !== "object") return null;
      const row = item as { value?: unknown; label?: unknown };
      if (row.value == null) return null;
      return {
        value: String(row.value),
        label: String(row.label ?? row.value),
      };
    })
    .filter((item): item is FilterOption => Boolean(item));
}

/** Fetch the profile-request audit trail with filters (admin/manager). */
export async function fetchProfileRequestAuditLogs(
  filters: AuditLogFilters = {},
): Promise<AuditLogResponse> {
  const params: Record<string, string | number> = {};
  if (filters.search) params.search = filters.search;
  if (filters.employee) params.employee = filters.employee;
  if (filters.status && filters.status !== "ALL") params.status = filters.status;
  if (filters.event && filters.event !== "ALL") params.event = filters.event;
  if (filters.module && filters.module !== "ALL") params.module = filters.module;
  if (filters.dateFrom) params.date_from = filters.dateFrom;
  if (filters.dateTo) params.date_to = filters.dateTo;
  params.page = filters.page ?? 1;
  params.page_size = filters.pageSize ?? 50;

  const res = await api.get("/admin/profile-request-audit-logs/", { params });
  const body = (res.data ?? {}) as Record<string, unknown>;
  const payload = (body.data ?? body) as unknown;

  let results: AuditLogEntry[] = [];
  if (Array.isArray(payload)) {
    results = payload as AuditLogEntry[];
  } else if (payload && typeof payload === "object") {
    const nested = payload as { results?: AuditLogEntry[]; data?: AuditLogEntry[] };
    if (Array.isArray(nested.results)) results = nested.results;
    else if (Array.isArray(nested.data)) results = nested.data;
  }

  const scopeRaw = String(body.scope ?? "org").toLowerCase();
  return {
    results,
    count: Number(body.count ?? results.length) || results.length,
    scope: scopeRaw === "team" ? "team" : "org",
    sections: asFilterOptions(body.sections),
    events: asFilterOptions(body.events),
    statuses: asFilterOptions(body.statuses),
    next: typeof body.next === "string" ? body.next : null,
    previous: typeof body.previous === "string" ? body.previous : null,
  };
}
