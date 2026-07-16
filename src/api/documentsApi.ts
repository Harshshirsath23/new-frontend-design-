/**
 * Documents API Service
 *
 * Connects to backend endpoints:
 * - /admin/documents/ (list, create, detail, update, delete)
 * - /admin/documents/statistics/ (dashboard stats)
 * - /admin/documents/categories/ (outer document category tabs)
 * - /admin/documents/bulk-distribution/ (ZIP bulk upload + preview wizard)
 */

import api, { unwrap } from './client';

// ─── Types matching backend models ────────────────────────────────────────────

/** Category CODE from DocumentCategory master (dynamic). */
export type DocumentCategory = string;

export type DocumentStatus = 'DRAFT' | 'PUBLISHED' | 'UNPUBLISHED';

export type AudienceType =
  | 'ALL_EMPLOYEES'
  | 'SPECIFIC_EMPLOYEES'
  | 'DEPARTMENT'
  | 'DESIGNATION'
  | 'TEAM'
  | 'BATCH';

export type MappingStrategy = 'EMPLOYEE_ID' | 'EXACT_FILENAME_METADATA';

export type BulkItemStatus =
  | 'MATCHED'
  | 'UNMATCHED'
  | 'PENDING'
  | 'SUCCESS'
  | 'FAILED'
  | 'DUPLICATE';

export interface AdminDocumentCategory {
  id: string;
  code: string;
  label: string;
  is_active: boolean;
  is_visible: boolean;
  show_to_employee?: boolean;
  sort_order: number;
}

export interface DocumentAudience {
  id: string;
  audience_type: AudienceType;
  department?: string;
  department_name?: string;
  designation?: string;
  designation_name?: string;
  team?: string;
  team_name?: string;
  batch?: string;
  batch_name?: string;
}

export interface Document {
  id: string;
  document_name: string;
  original_file_name: string;
  file_url: string | null;
  file_type: string;
  file_size: number;
  category: DocumentCategory;
  description?: string;
  status: DocumentStatus;
  publish_to_employees: boolean;
  target_audience_name?: string;
  target_audience_type_label?: string;
  batch_name?: string;
  file_count: number;
  uploaded_by?: string;
  uploaded_by_name?: string;
  created_at: string;
  published_at?: string;
  audience?: DocumentAudience;
  assigned_employee_count?: number;
  updated_at: string;
  is_active: boolean;
}

export interface DocumentStatistics {
  total_documents: number;
  published_documents: number;
  archived_documents: number;
  draft_documents?: number;
  bulk_upload_batches: number;
  total_employee_assignments?: number;
}

export interface BulkDistributionItem {
  id: string;
  original_filename: string;
  employee_code_extracted?: string;
  employee?: string;
  employee_code?: string;
  employee_name?: string;
  document?: string;
  status: BulkItemStatus | string;
  failure_reason?: string;
  created_at: string;
  is_selectable?: boolean;
  archive_path?: string;
}

export interface BulkDistributionBatch {
  id: string;
  batch_name: string;
  category: DocumentCategory;
  mapping_strategy: MappingStrategy;
  status: string;
  total_files: number;
  matched_count: number;
  failed_count: number;
  duplicate_count: number;
  unmatched_count?: number;
  pending_count?: number;
  success_count?: number;
  publish_to_employees?: boolean;
  created_at: string;
  processed_at?: string;
  error_message?: string | null;
  items?: BulkDistributionItem[];
}

export interface DocumentListParams {
  page?: number;
  page_size?: number;
  search?: string;
  category?: DocumentCategory;
  file_type?: string;
  status?: DocumentStatus;
  published_status?: DocumentStatus;
  uploaded_by?: string;
  employee?: string;
  department?: string;
  designation?: string;
  upload_date_from?: string;
  upload_date_to?: string;
  month?: number | string;
  year?: number | string;
  batch?: string;
  publish_to_employees?: boolean;
}

export interface DocumentUploadPayload {
  files: File[];
  category?: DocumentCategory | "";
  description?: string;
  document_name?: string;
  publish_to_employees: boolean;
  batch_name?: string;
  audience?: {
    audience_type: AudienceType;
    department?: string;
    designation?: string;
    team?: string;
    batch?: string;
    employee_ids?: string[];
  };
}

export interface DocumentUpdatePayload {
  document_name?: string;
  description?: string;
  category?: DocumentCategory;
}

export interface PublishPayload {
  audience: {
    audience_type: AudienceType;
    department?: string;
    designation?: string;
    team?: string;
    batch?: string;
    employee_ids?: string[];
  };
}

export interface BulkDistributionPayload {
  zip_file: File;
  batch_name: string;
  category?: DocumentCategory | "";
  mapping_strategy?: MappingStrategy;
  publish_to_employees?: boolean;
}

export interface PaginatedDocuments {
  count: number;
  next: string | null;
  previous: string | null;
  results: Document[];
}

export interface PaginatedBulkBatches {
  count: number;
  next: string | null;
  previous: string | null;
  results: BulkDistributionBatch[];
}

function normalizeCategoryList(body: unknown): AdminDocumentCategory[] {
  if (Array.isArray(body)) return body as AdminDocumentCategory[];
  if (body && typeof body === 'object') {
    const obj = body as { results?: AdminDocumentCategory[]; data?: AdminDocumentCategory[] | { results?: AdminDocumentCategory[] } };
    if (Array.isArray(obj.results)) return obj.results;
    if (Array.isArray(obj.data)) return obj.data;
    if (obj.data && typeof obj.data === 'object' && Array.isArray((obj.data as { results?: AdminDocumentCategory[] }).results)) {
      return (obj.data as { results: AdminDocumentCategory[] }).results;
    }
  }
  return [];
}

// ─── Document CRUD ────────────────────────────────────────────────────────────

export const documentsApi = {
  /**
   * GET /admin/documents/
   * List documents with filters and pagination
   */
  async listDocuments(params: DocumentListParams = {}): Promise<PaginatedDocuments> {
    const response = await api.get('/admin/documents/', { params });
    const body = response.data as PaginatedDocuments & { data?: PaginatedDocuments };
    if (body && Array.isArray(body.results)) {
      return body;
    }
    return unwrap<PaginatedDocuments>(response);
  },

  /**
   * GET /admin/documents/statistics/
   * Get dashboard statistics
   */
  async getStatistics() {
    const response = await api.get('/admin/documents/statistics/');
    return unwrap<DocumentStatistics>(response);
  },

  /**
   * GET /admin/documents/categories/
   * Outer document categories for tabs / upload targeting
   */
  async listDocumentCategories(): Promise<AdminDocumentCategory[]> {
    const response = await api.get('/admin/documents/categories/');
    const normalized = normalizeCategoryList(response.data);
    if (normalized.length) return normalized;
    try {
      return unwrap<AdminDocumentCategory[]>(response);
    } catch {
      return [];
    }
  },

  /**
   * PUT /admin/documents/categories/visibility/
   * Persist which active categories appear as tabs
   */
  async saveCategoryVisibility(categories: { code: string; is_visible: boolean }[]) {
    const response = await api.put('/admin/documents/categories/visibility/', { categories });
    return unwrap<{ categories?: AdminDocumentCategory[] } | AdminDocumentCategory[]>(response);
  },

  /**
   * POST /admin/documents/
   * Upload one or more documents
   */
  async uploadDocuments(payload: DocumentUploadPayload) {
    const formData = new FormData();

    payload.files.forEach((file) => {
      formData.append('files', file);
    });

    formData.append('category', payload.category || '');
    if (payload.description) {
      formData.append('description', payload.description);
    }
    if (payload.document_name) {
      formData.append('document_name', payload.document_name);
    }
    formData.append('publish_to_employees', String(payload.publish_to_employees));

    if (payload.batch_name) {
      formData.append('batch_name', payload.batch_name);
    }

    if (payload.audience) {
      formData.append('audience', JSON.stringify(payload.audience));
    }

    const response = await api.post('/admin/documents/', formData);
    return unwrap<Document[]>(response);
  },

  /**
   * GET /admin/documents/<id>/
   * Get document details
   */
  async getDocument(documentId: string) {
    const response = await api.get(`/admin/documents/${documentId}/`);
    return unwrap<Document>(response);
  },

  /**
   * PATCH /admin/documents/<id>/
   * Update document metadata
   */
  async updateDocument(documentId: string, payload: DocumentUpdatePayload) {
    const response = await api.patch(`/admin/documents/${documentId}/`, payload);
    return unwrap<Document>(response);
  },

  /**
   * DELETE /admin/documents/<id>/
   * Soft delete document
   */
  async deleteDocument(documentId: string) {
    await api.delete(`/admin/documents/${documentId}/`);
  },

  /**
   * POST /admin/documents/<id>/replace-file/
   * Replace document file
   */
  async replaceFile(documentId: string, file: File) {
    const formData = new FormData();
    formData.append('file', file);

    // Do not set Content-Type manually — axios/browser must add the multipart boundary.
    const response = await api.post(`/admin/documents/${documentId}/replace-file/`, formData);
    return unwrap<Document>(response);
  },

  /**
   * POST /admin/documents/<id>/publish/
   * Publish document to employees
   */
  async publishDocument(documentId: string, payload: PublishPayload) {
    const response = await api.post(`/admin/documents/${documentId}/publish/`, payload);
    return unwrap<Document>(response);
  },

  /**
   * POST /admin/documents/<id>/unpublish/
   * Unpublish document
   */
  async unpublishDocument(documentId: string) {
    const response = await api.post(`/admin/documents/${documentId}/unpublish/`);
    return unwrap<Document>(response);
  },

  /**
   * GET /admin/documents/<id>/download/
   * Authenticated blob download
   */
  async downloadDocument(documentId: string, filename?: string) {
    const response = await api.get(`/admin/documents/${documentId}/download/`, {
      params: { download: true },
      responseType: 'blob',
    });
    const blob = response.data as Blob;
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename || 'document';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  },

  /**
   * Preview URL helper (auth still required — prefer downloadDocument for blobs)
   */
  getDownloadUrl(documentId: string, download = false) {
    const downloadParam = download ? '?download=true' : '';
    return `/api/admin/documents/${documentId}/download/${downloadParam}`;
  },

  /**
   * GET /admin/employees/<id>/published-documents/
   * Published admin/bulk docs visible to a specific employee (Official section).
   */
  async listPublishedForEmployee(employeeId: string) {
    const response = await api.get(`/admin/employees/${employeeId}/published-documents/`);
    const body = response.data as { count?: number; results?: Document[] } & { data?: { results?: Document[] } };
    if (Array.isArray(body?.results)) return body.results;
    if (Array.isArray(body?.data?.results)) return body.data.results;
    return unwrap<{ results: Document[] }>(response).results ?? [];
  },

  /**
   * GET /employee/published-documents/
   * ESS: published docs for the logged-in employee (Official section).
   */
  async listMyPublishedDocuments() {
    const response = await api.get('/employee/published-documents/');
    const body = response.data as { count?: number; results?: Document[] } & { data?: { results?: Document[] } };
    if (Array.isArray(body?.results)) return body.results;
    if (Array.isArray(body?.data?.results)) return body.data.results;
    return unwrap<{ results: Document[] }>(response).results ?? [];
  },

  getEmployeePublishedDownloadUrl(documentId: string, download = false) {
    const downloadParam = download ? '?download=true' : '';
    return `/api/employee/published-documents/${documentId}/download/${downloadParam}`;
  },

  // ─── Bulk Distribution ──────────────────────────────────────────────────────

  /**
   * POST /admin/documents/bulk-distribution/
   * Process ZIP bulk distribution (legacy full upload)
   */
  async bulkDistribute(payload: BulkDistributionPayload) {
    const formData = new FormData();
    formData.append('zip_file', payload.zip_file);
    formData.append('batch_name', payload.batch_name);
    formData.append('category', payload.category || '');
    formData.append('mapping_strategy', payload.mapping_strategy || 'EMPLOYEE_ID');
    formData.append(
      'publish_to_employees',
      String(payload.publish_to_employees ?? true),
    );

    const response = await api.post('/admin/documents/bulk-distribution/', formData);
    return unwrap<BulkDistributionBatch>(response);
  },

  /**
   * POST /admin/documents/bulk-distribution/preview/
   * Parse ZIP, match employees, return batch with selectable items (no publish yet)
   */
  async previewBulkDistribution(payload: BulkDistributionPayload) {
    const formData = new FormData();
    formData.append('zip_file', payload.zip_file);
    formData.append('batch_name', payload.batch_name);
    formData.append('category', payload.category || '');
    formData.append('mapping_strategy', payload.mapping_strategy || 'EMPLOYEE_ID');
    formData.append(
      'publish_to_employees',
      String(payload.publish_to_employees ?? true),
    );

    const response = await api.post('/admin/documents/bulk-distribution/preview/', formData);
    return unwrap<BulkDistributionBatch>(response);
  },

  /**
   * POST /admin/documents/bulk-distribution/batches/<id>/upload/
   * Upload selected matched/pending items from a preview batch
   */
  async uploadBulkBatchSelected(
    batchId: string,
    payload: { item_ids: string[]; publish_to_employees?: boolean },
  ) {
    const response = await api.post(
      `/admin/documents/bulk-distribution/batches/${batchId}/upload/`,
      payload,
    );
    return unwrap<BulkDistributionBatch>(response);
  },

  /**
   * Relative URL for item preview (auth required via api client when fetching blob)
   */
  getBulkBatchItemPreviewUrl(batchId: string, itemId: string) {
    return `/api/admin/documents/bulk-distribution/batches/${batchId}/items/${itemId}/preview/`;
  },

  /**
   * GET /admin/documents/bulk-distribution/batches/<id>/items/<item_id>/preview/
   * Fetch preview blob for a batch item
   */
  async fetchBulkBatchItemPreview(batchId: string, itemId: string): Promise<Blob> {
    const response = await api.get(
      `/admin/documents/bulk-distribution/batches/${batchId}/items/${itemId}/preview/`,
      { responseType: 'blob' },
    );
    return response.data as Blob;
  },

  /**
   * GET /admin/documents/bulk-distribution/batches/
   * List bulk distribution batches
   */
  async listBulkBatches(page = 1, page_size = 50): Promise<PaginatedBulkBatches> {
    const response = await api.get('/admin/documents/bulk-distribution/batches/', {
      params: { page, page_size },
    });
    const body = response.data as PaginatedBulkBatches;
    if (body && Array.isArray(body.results)) {
      return body;
    }
    return unwrap<PaginatedBulkBatches>(response);
  },

  /**
   * GET /admin/documents/bulk-distribution/batches/<id>/
   * Get bulk batch details
   */
  async getBulkBatch(batchId: string) {
    const response = await api.get(`/admin/documents/bulk-distribution/batches/${batchId}/`);
    return unwrap<BulkDistributionBatch>(response);
  },

  /**
   * DELETE /admin/documents/bulk-distribution/batches/<id>/
   * Soft-delete a bulk distribution batch
   */
  async deleteBulkBatch(batchId: string) {
    const response = await api.delete(`/admin/documents/bulk-distribution/batches/${batchId}/`);
    return unwrap(response);
  },
};

export default documentsApi;
