/**
 * API origin for fetch/axios.
 * In dev, leave VITE_API_BASE_URL empty to use the Vite proxy (/api → backend).
 * In production with a shared backend, set VITE_API_BASE_URL to the backend origin
 * (e.g. https://hrms-api.atpl.corp) and send X-Tenant-Domain on every request.
 *
 * Optional runtime override (e.g. in index.html before the app bundle loads):
 *   window.__HRMS_API_BASE__ = 'https://hrms-api.atpl.corp';
 */

/** Shared production API — both tenant frontends use this single backend. */

export function resolveApiBase(): string {
  const configured = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim();
  return configured ? configured.replace(/\/$/, '') : '';
}

export function getTenantDomain(): string {
  return window.location.hostname;
}

/** Active tenant schema (build-time env wins for dedicated tenant builds). */
export function getTenantSchemaHeader(): string {
  const buildSchema = (import.meta.env.VITE_TENANT_SCHEMA as string | undefined)?.trim();
  if (buildSchema) {
    return buildSchema;
  }
  return localStorage.getItem("hrms_tenant_schema") || "";
}

/** Headers required by the shared multi-tenant backend on every API request. */
export function tenantDomainHeaders(): Record<string, string> {
  const headers: Record<string, string> = {
    'X-Tenant-Domain': getTenantDomain(),
  };
  const schema = getTenantSchemaHeader();
  if (schema) {
    headers['X-Tenant-Schema'] = schema;
  }
  return headers;
}

/** Standard JSON + tenant + auth headers for raw fetch() calls to the HRMS API. */
export function apiAuthHeaders(extra?: Record<string, string>): Record<string, string> {
  const token = localStorage.getItem('hrms_access_token');
  return {
    'Content-Type': 'application/json',
    ...tenantDomainHeaders(),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(extra ?? {}),
  };
}


/** Build a full URL for raw fetch (path must start with /api/...). */
export function apiUrl(path: string): string {
  const base = resolveApiBase();
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return base ? `${base}${normalized}` : normalized;
}

/** Resolve stored document/media paths to a browser-openable URL. */
export function resolveMediaUrl(path: string): string {
  const trimmed = path.trim();
  if (!trimmed) return trimmed;
  if (
    trimmed.startsWith('data:') ||
    trimmed.startsWith('blob:')
  ) {
    return trimmed;
  }

  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    try {
      const parsed = new URL(trimmed);
      if (parsed.pathname.startsWith('/media/') || parsed.pathname.startsWith('/api/')) {
        const base = resolveApiBase();
        return base ? `${base}${parsed.pathname}` : parsed.pathname;
      }
    } catch {
      return trimmed;
    }
    return trimmed;
  }

  const normalized = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  const base = resolveApiBase();
  return base ? `${base}${normalized}` : normalized;
}

function triggerBrowserDownload(href: string, downloadName: string) {
  const link = document.createElement('a');
  link.href = href;
  link.download = downloadName;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  link.remove();
}

/** Fetch a stored media URL and open it in a new browser tab. */
export async function openMediaFile(url: string, downloadName = 'document'): Promise<void> {
  const resolved = resolveMediaUrl(url);
  if (!resolved) return;

  if (resolved.startsWith('data:')) {
    try {
      const parts = resolved.split(',');
      if (parts.length < 2) throw new Error('Invalid data URL');
      const byteString = atob(parts[1]);
      const mimeString = parts[0].split(':')[1]?.split(';')[0] || 'application/octet-stream';
      const bytes = new Uint8Array(byteString.length);
      for (let i = 0; i < byteString.length; i += 1) {
        bytes[i] = byteString.charCodeAt(i);
      }
      const blob = new Blob([bytes], { type: mimeString });
      const objectUrl = URL.createObjectURL(blob);
      const opened = window.open(objectUrl, '_blank', 'noopener,noreferrer');
      if (!opened) {
        triggerBrowserDownload(objectUrl, downloadName);
      }
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000);
      return;
    } catch {
      triggerBrowserDownload(resolved, downloadName);
      return;
    }
  }

  const token = localStorage.getItem('hrms_access_token');
  const headers: HeadersInit = {
    ...tenantDomainHeaders(),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(resolved, {
    credentials: 'include',
    headers,
  });
  if (!response.ok) {
    throw new Error(`Could not open document (${response.status})`);
  }

  const blob = await response.blob();
  const objectUrl = URL.createObjectURL(blob);
  const opened = window.open(objectUrl, '_blank', 'noopener,noreferrer');
  if (!opened) {
    triggerBrowserDownload(objectUrl, downloadName);
  }
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000);
}

/** Fetch a stored media URL and save it to the user's device. */
export async function downloadMediaFile(url: string, downloadName: string): Promise<void> {
  const fileName = downloadName.trim() || 'document';

  if (url.startsWith('data:')) {
    triggerBrowserDownload(url, fileName);
    return;
  }

  const token = localStorage.getItem('hrms_access_token');
  const headers: HeadersInit = {
    ...tenantDomainHeaders(),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(resolveMediaUrl(url), {
    credentials: 'include',
    headers,
  });
  if (!response.ok) {
    throw new Error(`Download failed (${response.status})`);
  }

  const blob = await response.blob();
  const objectUrl = URL.createObjectURL(blob);
  try {
    triggerBrowserDownload(objectUrl, fileName);
  } finally {
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 0);
  }
}
