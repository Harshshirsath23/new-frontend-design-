import { apiUrl, tenantDomainHeaders } from './apiBase';


export function getTenantSchema(): string {
  const buildSchema = (import.meta.env.VITE_TENANT_SCHEMA as string | undefined)?.trim();
  if (buildSchema) {
    return buildSchema;
  }
  return localStorage.getItem("hrms_tenant_schema") || "";
}

export function setTenantSchema(schema: string) {
  localStorage.setItem('hrms_tenant_schema', schema);
}

/** Clear all auth-related browser storage (login session). */
export function clearAuthStorage() {
  localStorage.removeItem('hrms_user');
  localStorage.removeItem('hrms_access_token');
  localStorage.removeItem('hrms_refresh_token');
  localStorage.removeItem('hrms_company_id');
}

export function getAccessToken(): string | null {
  return localStorage.getItem('hrms_access_token');
}

export function getCompanyId(): string | null {
  return (
    localStorage.getItem('hrms_company_id') ||
    (import.meta.env.VITE_COMPANY_ID as string | undefined) ||
    null
  );
}

export function setAccessToken(token: string) {
  localStorage.setItem('hrms_access_token', token);
}

export interface LoginResponseUser {
  user_id?: string;
  email?: string;
  username?: string;
  employee_id?: string;
  employee_code?: string;
  full_name?: string;
  company_id?: string;
  company_name?: string;
}

export interface LoginResponse {
  access: string;
  refresh: string;
  user_type?: string;
  user?: LoginResponseUser;
  roles?: Array<{ role_code?: string; company_id?: string }>;
}

export interface LoginResult {
  success: boolean;
  message?: string;
  data?: LoginResponse;
}

export async function loginWithBackend(
  empcode: string,
  password: string,
): Promise<LoginResult> {
  const normalizedEmpcode = empcode.trim().toUpperCase();

  let response: Response;
  try {
    response = await fetch(apiUrl('/api/employees/login/login/'), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...tenantDomainHeaders(),
        'X-Tenant-Schema': getTenantSchema(),
      },
      credentials: 'include',
      body: JSON.stringify({
        employee_code: normalizedEmpcode,
        password: password.trim(),
      }),
    });
  } catch {
    return {
      success: false,
      message: 'Cannot reach the server. Check that the backend is running and VITE_API_BASE_URL / proxy settings are correct.',
    };
  }

  const payload = await response.json().catch(() => ({}));

  if (!response.ok) {
    const msg =
      payload.detail ||
      payload.message ||
      (Array.isArray(payload.non_field_errors) ? payload.non_field_errors[0] : undefined) ||
      (typeof payload === 'object' && payload !== null
        ? Object.values(payload)
            .flat()
            .find((v) => typeof v === 'string')
        : undefined) ||
      'Invalid employee code or password.';
    return { success: false, message: String(msg) };
  }

  if (!payload.access) {
    return { success: false, message: 'Login succeeded but no access token was returned.' };
  }

  return { success: true, data: payload as LoginResponse };
}

export async function refreshAccessToken(refresh: string): Promise<string | null> {
  const response = await fetch(apiUrl('/api/employees/login/refresh/'), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...tenantDomainHeaders(),
      'X-Tenant-Schema': getTenantSchema(),
    },
    credentials: 'include',
    body: JSON.stringify({ refresh }),
  });
  if (!response.ok) return null;
  const payload = await response.json();
  const access = payload.access ?? null;
  if (access) {
    localStorage.setItem('hrms_access_token', access);
    if (payload.refresh) {
      localStorage.setItem('hrms_refresh_token', payload.refresh);
    }
  }
  return access;
}

export interface PasswordActionResult {
  success: boolean;
  message?: string;
}

async function parseApiMessage(payload: unknown, fallback: string): Promise<string> {
  if (!payload || typeof payload !== "object") {
    return fallback;
  }
  const data = payload as Record<string, unknown>;
  if (typeof data.message === "string") {
    return data.message;
  }
  if (typeof data.detail === "string") {
    return data.detail;
  }
  const tokenError = data.token;
  if (Array.isArray(tokenError) && typeof tokenError[0] === "string") {
    return tokenError[0];
  }
  if (typeof tokenError === "string") {
    return tokenError;
  }
  const emailError = data.email;
  if (Array.isArray(emailError) && typeof emailError[0] === "string") {
    return emailError[0];
  }
  const nested = Object.values(data)
    .flat()
    .find((value) => typeof value === "string");
  return typeof nested === "string" ? nested : fallback;
}

export async function forgotPassword(email: string): Promise<PasswordActionResult> {
  let response: Response;
  try {
    response = await fetch(apiUrl('/api/auth/forgot-password/'), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...tenantDomainHeaders(),
        "X-Tenant-Schema": getTenantSchema(),
      },
      credentials: "include",
      body: JSON.stringify({
        email: email.trim(),
        frontend_url: window.location.origin,
        tenant_schema: getTenantSchema(),
      }),
    });
  } catch {
    return {
      success: false,
      message: "Cannot reach the server. Check that the backend is running.",
    };
  }

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    return {
      success: false,
      message: await parseApiMessage(payload, "Unable to process your request."),
    };
  }

  return {
    success: true,
    message: await parseApiMessage(
      payload,
      "If an account with that email exists, a password reset link has been sent.",
    ),
  };
}

export async function resetPassword(
  token: string,
  newPassword: string,
): Promise<PasswordActionResult> {
  let response: Response;
  try {
    response = await fetch(apiUrl('/api/auth/reset-password/'), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...tenantDomainHeaders(),
        "X-Tenant-Schema": getTenantSchema(),
      },
      credentials: "include",
      body: JSON.stringify({
        token,
        newPassword,
      }),
    });
  } catch {
    return {
      success: false,
      message: "Cannot reach the server. Check that the backend is running.",
    };
  }

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    return {
      success: false,
      message: await parseApiMessage(
        payload,
        "Unable to reset password. The link may have expired.",
      ),
    };
  }

  return {
    success: true,
    message: await parseApiMessage(payload, "Password reset successful."),
  };
}