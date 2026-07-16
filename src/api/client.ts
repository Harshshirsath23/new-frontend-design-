import axios, { type AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { getTenantSchema, refreshAccessToken, clearAuthStorage } from './authClient';
import { resolveApiBase, tenantDomainHeaders } from './apiBase';
import { formatHrmsApiErrorMessage, type HrmsApiError } from './apiErrorUtils';

const api = axios.create({
  baseURL: '/api',
});

api.interceptors.request.use((config) => {
  const base = resolveApiBase();
  config.baseURL = base ? `${base}/api` : '/api';

  const token = localStorage.getItem('hrms_access_token');
  config.headers = config.headers ?? {};
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  config.headers['X-Tenant-Schema'] = getTenantSchema();
  Object.assign(config.headers, tenantDomainHeaders());
  return config;
});

let refreshPromise: Promise<string | null> | null = null;

async function refreshAccess(): Promise<string | null> {
  const refresh = localStorage.getItem('hrms_refresh_token');
  if (!refresh) return null;
  if (!refreshPromise) {
    refreshPromise = refreshAccessToken(refresh).finally(() => {
      refreshPromise = null;
    });
  }
  return refreshPromise;
}

// Single response interceptor: try token refresh on 401 first,
// then normalise error messages. Order matters — 401 handling must
// see the raw AxiosError before we convert it to a plain Error.
api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const original = error.config as (InternalAxiosRequestConfig & { _retry?: boolean }) | undefined;
    const url = original?.url ?? '';

    // ── 401 → attempt silent token refresh and retry once ──────────────
    if (
      error.response?.status === 401 &&
      original &&
      !original._retry &&
      !url.includes('/employee/login/') &&
      !url.includes('/employees/login/') &&
      !url.includes('/employee/refresh/') &&
      !url.includes('/employees/login/refresh/')
    ) {
      original._retry = true;
      const access = await refreshAccess();
      if (access) {
        original.headers = original.headers ?? {};
        original.headers.Authorization = `Bearer ${access}`;
        return api(original);
      }
      if (error.response?.status === 401) {
        clearAuthStorage();
      }
    }

    // ── Normalise error message for all other failures ──────────────────
    const data = error.response?.data;
    const message = formatHrmsApiErrorMessage(data, 'Something went wrong');
    const apiError = new Error(message) as HrmsApiError;
    apiError.responseData = data;
    return Promise.reject(apiError);
  },
);

export default api;

export function unwrap<T>(response: { data: { data: T } | T }): T {
  if (
    typeof response.data === 'object' &&
    response.data !== null &&
    'data' in response.data
  ) {
    return response.data.data as T;
  }

  return response.data as T;
}
