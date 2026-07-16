import { apiAuthHeaders, apiUrl } from "../../api/apiBase";

export type OffboardingDocumentType =
  | "RESIGNATION_LETTER"
  | "CLEARANCE_FORM"
  | "RELIEVING_LETTER"
  | "EXPERIENCE_LETTER"
  | "SETTLEMENT_COPY"
  | "FORM_16";

export interface OffboardingDocumentApi {
  id: string;
  employee_id: string;
  employee_code: string;
  document_type: OffboardingDocumentType;
  document_type_label: string;
  file_name: string;
  file_size_bytes: number;
  mime_type: string;
  file_url: string;
  created_at: string;
  updated_at: string;
}

async function parseApiError(response: Response) {
  try {
    const data = await response.json();
    return data?.detail || data?.file?.[0] || JSON.stringify(data);
  } catch {
    return `Request failed with status ${response.status}`;
  }
}

export async function getAdminOffboardingDocuments(employeeId: string) {
  const response = await fetch(
    apiUrl(`/api/admin/offbording/documents/${encodeURIComponent(employeeId)}/`),
    { headers: apiAuthHeaders() },
  );
  if (!response.ok) throw new Error(await parseApiError(response));
  const data = (await response.json()) as { documents?: OffboardingDocumentApi[] };
  return data.documents ?? [];
}

export async function uploadAdminOffboardingDocument(
  employeeId: string,
  documentType: OffboardingDocumentType,
  file: File,
) {
  const formData = new FormData();
  formData.append("document_type", documentType);
  formData.append("file", file);
  const headers = apiAuthHeaders();
  delete headers["Content-Type"];

  const response = await fetch(
    apiUrl(`/api/admin/offbording/documents/${encodeURIComponent(employeeId)}/`),
    { method: "POST", headers, body: formData },
  );
  if (!response.ok) throw new Error(await parseApiError(response));
  return (await response.json()) as OffboardingDocumentApi;
}

export async function deleteAdminOffboardingDocument(employeeId: string, documentId: string) {
  const response = await fetch(
    apiUrl(`/api/admin/offbording/documents/${encodeURIComponent(employeeId)}/${documentId}/`),
    { method: "DELETE", headers: apiAuthHeaders() },
  );
  if (!response.ok && response.status !== 204) throw new Error(await parseApiError(response));
}

export async function sendAdminOffboardingDocument(employeeId: string, documentId: string) {
  const response = await fetch(
    apiUrl(`/api/admin/offbording/documents/${encodeURIComponent(employeeId)}/${documentId}/send/`),
    { method: "POST", headers: apiAuthHeaders() },
  );
  if (!response.ok) throw new Error(await parseApiError(response));
  return (await response.json()) as { detail: string };
}

export async function sendAdminOffboardingDocuments(employeeId: string, documentIds: string[]) {
  const response = await fetch(
    apiUrl(`/api/admin/offbording/documents/${encodeURIComponent(employeeId)}/send/`),
    {
      method: "POST",
      headers: apiAuthHeaders(),
      body: JSON.stringify({ document_ids: documentIds }),
    },
  );
  if (!response.ok) throw new Error(await parseApiError(response));
  return (await response.json()) as { detail: string; sent_count: number };
}
