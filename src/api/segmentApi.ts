/**
 * Employee Segment Setup API — Admin
 * Base: /api/employees/segments/
 */

import api from './client';

const BASE = '/employees/segments';

interface ApiEnvelope<T> {
  success?: boolean;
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

export interface SegmentRecord {
  id: string;
  code?: string;
  title?: string;
  segmentTitle?: string;
  sourceMode: 'FILTER' | 'MANUAL';
  sourceLabel?: string;
  employeeFilterId?: string | null;
  filterName?: string | null;
  ruleConfig?: Record<string, unknown> | null;
  quickFilterTags?: string[];
  memberCount: number;
  staffCount?: number;
  createdBy?: string | null;
  createdAt?: string;
  updatedAt?: string;
  is_active?: boolean;
}

export interface SegmentMember {
  id: string;
  empId: string;
  employeeCode: string;
  fullName: string;
  name: string;
  department?: string | null;
  designation?: string | null;
  roleName?: string | null;
  location?: string | null;
  status: string;
}

export interface SegmentListResponse {
  count: number;
  page: number;
  limit: number;
  data: SegmentRecord[];
}

export interface SegmentMembersResponse {
  success: boolean;
  page: number;
  limit: number;
  count: number;
  segment: SegmentRecord;
  members: SegmentMember[];
}

export interface SegmentPreviewPayload {
  quickFilters?: string[];
  customCriteria?: Record<string, unknown>;
}

export async function listEmployeeSegments(params?: {
  search?: string;
  sourceMode?: string;
  page?: number;
  limit?: number;
}): Promise<SegmentListResponse> {
  const response = await api.get<ApiEnvelope<SegmentRecord[]>>(`${BASE}/`, {
    params: {
      search: params?.search || undefined,
      sourceMode: params?.sourceMode || undefined,
      page: params?.page ?? 1,
      limit: params?.limit ?? 100,
    },
  });
  const body = response.data as ApiEnvelope<SegmentRecord[]>;
  return {
    count: body.count ?? body.data.length,
    page: body.page ?? 1,
    limit: body.limit ?? 100,
    data: body.data,
  };
}

export async function getEmployeeSegment(segmentId: string): Promise<SegmentRecord> {
  const response = await api.get(`${BASE}/${segmentId}/`);
  return unwrapData<SegmentRecord>(response);
}

export async function createEmployeeSegment(payload: {
  segmentTitle: string;
  sourceMode: 'FILTER' | 'MANUAL';
  quickFilters?: string[];
  ruleConfig?: Record<string, unknown>;
  employeeIds?: string[];
  manualEmployeeIds?: string[];
  code?: string;
  employeeFilterId?: string | null;
}): Promise<SegmentRecord> {
  const response = await api.post(`${BASE}/`, payload);
  return unwrapData<SegmentRecord>(response);
}

export async function updateEmployeeSegment(
  segmentId: string,
  payload: {
    segmentTitle?: string;
    sourceMode?: 'FILTER' | 'MANUAL';
    quickFilters?: string[];
    ruleConfig?: Record<string, unknown>;
    employeeIds?: string[];
    manualEmployeeIds?: string[];
    code?: string;
    employeeFilterId?: string | null;
  },
): Promise<SegmentRecord> {
  const response = await api.put(`${BASE}/${segmentId}/`, payload);
  return unwrapData<SegmentRecord>(response);
}

export async function deleteEmployeeSegment(segmentId: string): Promise<void> {
  await api.delete(`${BASE}/${segmentId}/`);
}

export async function archiveEmployeeSegment(
  segmentId: string,
  archived: boolean,
): Promise<SegmentRecord> {
  const response = await api.patch(`${BASE}/${segmentId}/archive/`, {
    archived,
  });
  return unwrapData<SegmentRecord>(response);
}

export async function getSegmentMembers(
  segmentId: string,
  params?: { page?: number; limit?: number },
): Promise<SegmentMembersResponse> {
  const response = await api.get<ApiEnvelope<SegmentMembersResponse>>(
    `${BASE}/${segmentId}/members/`,
    {
      params: {
        page: params?.page ?? 1,
        limit: params?.limit ?? 100,
      },
    },
  );
  return response.data as SegmentMembersResponse;
}

export async function searchSegmentEmployees(
  search?: string,
): Promise<SegmentMember[]> {
  const response = await api.get<SegmentMember[]>(`${BASE}/employees/`, {
    params: {
      search: search || undefined,
    },
  });
  return unwrapData<SegmentMember[]>(response);
}

export async function previewSegmentCount(
  payload: SegmentPreviewPayload,
): Promise<{ count: number }> {
  const response = await api.post<{ count: number }>(`${BASE}/preview-count/`, payload);
  return response.data;
}
