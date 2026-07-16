/**
 * Employee Filter Setup API — Admin
 * Base: /api/admin/setup/employee-filters/
 */

import api from './client';

const BASE = '/admin/setup/employee-filters';

// ─── Types ────────────────────────────────────────────────────────────────────

export interface FilterFieldMeta {
  field: string;
  label: string;
  type: 'STRING' | 'NUMBER' | 'DATE';
}

export interface QuickFilterPayload {
  categoryType?: string | null;
  employeeType?: string | null;
  employeeStatus?: string | null;
}

export interface LogicRulePayload {
  field: string;
  condition: string;
  value: string | number | string[] | null;
}

export interface LogicGroupPayload {
  operator: 'AND' | 'OR';
  rules: LogicRulePayload[];
}

export interface EmployeeFilterRecord {
  id: string;
  code?: string;
  title?: string;
  filterName: string;
  filterType: 'QUICK' | 'CUSTOM';
  isShared: boolean;
  isFavourite: boolean;
  isSystem: boolean;
  ruleConfig?: { groups?: unknown[] } & Record<string, unknown>;
  logicGroups?: Array<{ operator?: 'AND' | 'OR'; rules?: unknown[] }>;
  predefinedCodes?: string[];
  lastMatchedCount?: number | null;
  lastExecutedAt?: string | null;
  createdAt?: string;
  updatedAt?: string;
  createdBy?: string | null;
}

export interface FilterEmployeeResult {
  employeeId: string;
  employeeNumber: string;
  name: string;
  department?: string | null;
  designation?: string | null;
  location?: string | null;
  status: string;
}

export interface FilterExecuteResult {
  totalEmployees: number;
  employees: FilterEmployeeResult[];
}

export interface FilterListResponse {
  count: number;
  page: number;
  limit: number;
  data: EmployeeFilterRecord[];
}

interface ApiEnvelope<T> {
  success: boolean;
  data: T;
  count?: number;
  page?: number;
  limit?: number;
}

function unwrapData<T>(response: { data: ApiEnvelope<T> | T }): T {
  const body = response.data;
  if (typeof body === 'object' && body !== null && 'data' in body) {
    return (body as ApiEnvelope<T>).data;
  }
  return body as T;
}

// ─── Label ↔ API value mappers ────────────────────────────────────────────────

export const CATEGORY_LABEL_TO_API: Record<string, string> = {
  Designation: 'DESIGNATION',
  Department: 'DEPARTMENT',
  Grade: 'GRADE',
  Location: 'LOCATION',
  'Attendance Scheme': 'ATTENDANCE_SCHEME',
};

export const CATEGORY_API_TO_LABEL: Record<string, string> = Object.fromEntries(
  Object.entries(CATEGORY_LABEL_TO_API).map(([k, v]) => [v, k]),
);

export const EMP_TYPE_LABEL_TO_API: Record<string, string> = {
  All: 'ALL',
  Current: 'CURRENT',
  Resigned: 'RESIGNED',
};

export const EMP_TYPE_API_TO_LABEL: Record<string, string> = Object.fromEntries(
  Object.entries(EMP_TYPE_LABEL_TO_API).map(([k, v]) => [v, k]),
);

export const EMP_STATUS_LABEL_TO_API: Record<string, string> = {
  Probation: 'PROBATION',
  Confirmed: 'CONFIRMED',
  Contract: 'CONTRACT',
  Trainee: 'TRAINEE',
};

export const EMP_STATUS_API_TO_LABEL: Record<string, string> = Object.fromEntries(
  Object.entries(EMP_STATUS_LABEL_TO_API).map(([k, v]) => [v, k]),
);

export const CONDITION_LABEL_TO_API: Record<string, string> = {
  'EQUAL TO': 'EQUALS',
  'NOT EQUAL TO': 'NOT_EQUALS',
  LIKE: 'CONTAINS',
  'NOT LIKE': 'NOT_CONTAINS',
  'IS NULL': 'IS_EMPTY',
  'IS NOT NULL': 'IS_NOT_EMPTY',
  'GREATER THAN': 'GREATER_THAN',
  'LESS THAN': 'LESS_THAN',
  IN: 'IN',
  'NOT IN': 'NOT_IN',
  BETWEEN: 'BETWEEN',
  EQUALS: 'EQUALS',
  NOT_EQUALS: 'NOT_EQUALS',
  CONTAINS: 'CONTAINS',
  NOT_CONTAINS: 'NOT_CONTAINS',
  IS_EMPTY: 'IS_EMPTY',
  IS_NOT_EMPTY: 'IS_NOT_EMPTY',
  GREATER_THAN: 'GREATER_THAN',
  LESS_THAN: 'LESS_THAN',
  NOT_IN: 'NOT_IN',
};

export const CONDITION_API_TO_LABEL: Record<string, string> = {
  EQUALS: 'EQUAL TO',
  NOT_EQUALS: 'NOT EQUAL TO',
  CONTAINS: 'LIKE',
  NOT_CONTAINS: 'NOT LIKE',
  IS_EMPTY: 'IS NULL',
  IS_NOT_EMPTY: 'IS NOT NULL',
  GREATER_THAN: 'GREATER THAN',
  LESS_THAN: 'LESS THAN',
  IN: 'IN',
  NOT_IN: 'NOT IN',
  BETWEEN: 'BETWEEN',
  GREATER_THAN_OR_EQUAL: 'GREATER THAN',
  LESS_THAN_OR_EQUAL: 'LESS THAN',
  BEFORE: 'LESS THAN',
  AFTER: 'GREATER THAN',
  STARTS_WITH: 'LIKE',
  ENDS_WITH: 'LIKE',
};

export function toApiCondition(label: string): string {
  return CONDITION_LABEL_TO_API[label] ?? label;
}

export function toDisplayCondition(apiValue: string): string {
  return CONDITION_API_TO_LABEL[apiValue] ?? apiValue;
}

export function formatRuleValueForDisplay(
  field: string,
  condition: string,
  value: unknown,
): string {
  if (value == null) return '';
  if (Array.isArray(value)) return value.join(', ');
  if (field === 'experience' && typeof value === 'number' && value > 100) {
    return String(Math.round(value / 12));
  }
  return String(value);
}

export function parseRuleValueForApi(
  field: string,
  condition: string,
  raw: string,
): string | number | string[] {
  const trimmed = raw.trim();
  if (!trimmed && condition !== 'IS_EMPTY' && condition !== 'IS_NOT_EMPTY') {
    return trimmed;
  }
  if (condition === 'BETWEEN' && trimmed.includes(',')) {
    return trimmed.split(',').map((p) => p.trim());
  }
  if (field === 'experience') {
    const num = Number(trimmed);
    if (!Number.isNaN(num)) return num;
  }
  return trimmed;
}

// ─── API calls ────────────────────────────────────────────────────────────────

export async function listEmployeeFilters(params?: {
  search?: string;
  page?: number;
  limit?: number;
}): Promise<FilterListResponse> {
  const response = await api.get<ApiEnvelope<EmployeeFilterRecord[]>>(`${BASE}/`, {
    params: {
      search: params?.search || undefined,
      page: params?.page ?? 1,
      limit: params?.limit ?? 100,
    },
  });
  const body = response.data as ApiEnvelope<EmployeeFilterRecord[]>;
  return {
    count: body.count ?? body.data.length,
    page: body.page ?? 1,
    limit: body.limit ?? 100,
    data: body.data,
  };
}

export async function getEmployeeFilter(filterId: string): Promise<EmployeeFilterRecord> {
  const response = await api.get(`${BASE}/${filterId}/`);
  return unwrapData<EmployeeFilterRecord>(response);
}

export async function createQuickFilter(payload: {
  title: string;
  shared: boolean;
  quickFilters: QuickFilterPayload;
}): Promise<EmployeeFilterRecord> {
  const response = await api.post(`${BASE}/`, {
    title: payload.title,
    shared: payload.shared,
    filterType: 'QUICK',
    quickFilters: payload.quickFilters,
  });
  return unwrapData<EmployeeFilterRecord>(response);
}

export async function createCustomFilter(payload: {
  title: string;
  shared: boolean;
  logicGroups: LogicGroupPayload[];
}): Promise<EmployeeFilterRecord> {
  const response = await api.post(`${BASE}/custom/`, {
    title: payload.title,
    shared: payload.shared,
    filterType: 'CUSTOM',
    logicGroups: payload.logicGroups,
  });
  return unwrapData<EmployeeFilterRecord>(response);
}

export async function updateEmployeeFilter(
  filterId: string,
  payload: {
    title?: string;
    shared?: boolean;
    filterType?: 'QUICK' | 'CUSTOM';
    quickFilters?: QuickFilterPayload;
    logicGroups?: LogicGroupPayload[];
  },
): Promise<EmployeeFilterRecord> {
  const response = await api.put(`${BASE}/${filterId}/`, payload);
  return unwrapData<EmployeeFilterRecord>(response);
}

export async function deleteEmployeeFilter(filterId: string): Promise<void> {
  await api.delete(`${BASE}/${filterId}/`);
}

export async function executeEmployeeFilter(filterId: string): Promise<FilterExecuteResult> {
  const response = await api.post(`${BASE}/${filterId}/execute/`);
  return unwrapData<FilterExecuteResult>(response);
}

export async function toggleFilterFavourite(
  filterId: string,
  favourite: boolean,
): Promise<EmployeeFilterRecord> {
  const response = await api.patch(`${BASE}/${filterId}/favorite/`, { favourite });
  return unwrapData<EmployeeFilterRecord>(response);
}

export async function exportEmployeeFilter(
  filterId: string,
  exportFormat: 'excel' | 'csv' = 'excel',
): Promise<Blob> {
  const response = await api.get(`${BASE}/export/`, {
    // DRF reserves `format` for content negotiation — use exportFormat instead.
    params: { filterId, exportFormat },
    responseType: 'blob',
  });
  return response.data as Blob;
}

export async function fetchFilterMetaCategoryTypes(): Promise<string[]> {
  const response = await api.get(`${BASE}/meta/category-types/`);
  return unwrapData<string[]>(response);
}

export async function fetchFilterMetaEmployeeTypes(): Promise<string[]> {
  const response = await api.get(`${BASE}/meta/employee-types/`);
  return unwrapData<string[]>(response);
}

export async function fetchFilterMetaEmployeeStatuses(): Promise<string[]> {
  const response = await api.get(`${BASE}/meta/employee-statuses/`);
  return unwrapData<string[]>(response);
}

export async function fetchFilterMetaFields(): Promise<FilterFieldMeta[]> {
  const response = await api.get(`${BASE}/meta/fields/`);
  return unwrapData<FilterFieldMeta[]>(response);
}

export async function fetchFilterMetaConditions(type: string): Promise<string[]> {
  const response = await api.get(`${BASE}/meta/conditions/`, { params: { type } });
  return unwrapData<string[]>(response);
}
