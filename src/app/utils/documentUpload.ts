export const MAX_DOCUMENT_BYTES = 5 * 1024 * 1024;
export const MAX_DOCUMENT_MB = MAX_DOCUMENT_BYTES / (1024 * 1024);

export const PASSPORT_PHOTO_ACCEPT = "image/jpeg,image/jpg,image/png,.jpg,.jpeg,.png";

const PASSPORT_PHOTO_MIME_TYPES = new Set(["image/jpeg", "image/jpg", "image/png"]);
const PASSPORT_PHOTO_EXTENSIONS = new Set(["jpg", "jpeg", "png"]);

export function validateDocumentFileSize(file: File): string | null {
  if (file.size > MAX_DOCUMENT_BYTES) {
    return `File size must be ${MAX_DOCUMENT_MB} MB or less.`;
  }
  return null;
}

export function validatePassportPhotoFile(file: File): string | null {
  const sizeError = validateDocumentFileSize(file);
  if (sizeError) return sizeError;

  const mime = file.type.trim().toLowerCase();
  const extension = file.name.split(".").pop()?.trim().toLowerCase() ?? "";
  if (!PASSPORT_PHOTO_MIME_TYPES.has(mime) && !PASSPORT_PHOTO_EXTENSIONS.has(extension)) {
    return "Passport photo must be a JPG, JPEG, or PNG image.";
  }
  return null;
}

/** Axios baseURL already includes `/api`, so return paths without that prefix. */
export function buildEmployeeDocumentFileApiPath(
  portal: "admin" | "employee" | string,
  employeeId: string,
  documentId: string,
  download = false,
): string {
  const qs = download ? "?download=1" : "";
  if (portal === "admin") {
    return `/admin/employees/${employeeId}/documents/${documentId}/file/${qs}`;
  }
  return `/employee/my-documents/${documentId}/file/${qs}`;
}

/**
 * Prefer authenticated API file endpoints over raw storage `fileUrl` values.
 * Also normalizes absolute `/api/...` URLs for the shared axios client.
 */
export function resolveEmployeeDocumentViewUrl(options: {
  portal: "admin" | "employee" | string;
  employeeId: string;
  documentId?: string | null;
  viewUrl?: string | null;
  downloadUrl?: string | null;
  fileUrl?: string | null;
  download?: boolean;
}): string | null {
  const { portal, employeeId, documentId, viewUrl, downloadUrl, fileUrl, download } = options;

  if (documentId) {
    return buildEmployeeDocumentFileApiPath(portal, employeeId, documentId, !!download);
  }

  const preferred = download ? downloadUrl || viewUrl : viewUrl || downloadUrl;
  if (preferred) {
    return normalizeApiFilePath(preferred);
  }

  if (fileUrl && (fileUrl.startsWith("data:") || fileUrl.startsWith("blob:"))) {
    return fileUrl;
  }

  // Raw storage paths are not browser-openable without auth — ignore them.
  return null;
}

export function normalizeApiFilePath(url: string): string {
  const trimmed = url.trim();
  if (!trimmed) return trimmed;
  if (trimmed.startsWith("data:") || trimmed.startsWith("blob:")) return trimmed;

  try {
    if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
      const parsed = new URL(trimmed);
      return normalizeApiFilePath(parsed.pathname + parsed.search);
    }
  } catch {
    // fall through
  }

  // axios baseURL is `/api` — strip a leading `/api` so we don't request `/api/api/...`
  if (trimmed.startsWith("/api/")) {
    return trimmed.slice(4);
  }
  return trimmed;
}

