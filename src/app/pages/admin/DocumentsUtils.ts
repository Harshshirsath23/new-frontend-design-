import type {
  Document as BackendDocument,
  DocumentCategory as BackendCategory,
  DocumentStatus as BackendStatus,
  BulkDistributionBatch,
  AdminDocumentCategory,
} from '../../../api/documentsApi';
import type { Document as FrontendDocument, DocCategory, PublishStatus, BulkBatch, TargetAudience } from './DocumentsTypes';

/** Resolve display label for a category CODE from loaded masters. */
export function getCategoryLabel(
  code: string,
  categories: Pick<AdminDocumentCategory, 'code' | 'label'>[],
): string {
  if (!code) return '';
  const found = categories.find((c) => c.code === code);
  return found?.label || code;
}

/**
 * Category is stored as CODE end-to-end.
 * Kept for call-site compatibility — identity mapping.
 */
export function mapBackendCategoryToFrontend(category: BackendCategory): DocCategory {
  return category || '';
}

/**
 * Upload/filter payloads send CODE directly.
 */
export function mapFrontendCategoryToBackend(category: DocCategory): BackendCategory {
  return category || '';
}

// Map backend status to frontend
export function mapBackendStatusToFrontend(status: BackendStatus): PublishStatus {
  const mapping: Record<BackendStatus, PublishStatus> = {
    DRAFT: 'Draft',
    PUBLISHED: 'Published',
    UNPUBLISHED: 'Archived',
  };
  return mapping[status] || 'Draft';
}

// Map frontend status to backend
export function mapFrontendStatusToBackend(status: PublishStatus): BackendStatus {
  const mapping: Record<PublishStatus, BackendStatus> = {
    Draft: 'DRAFT',
    Published: 'PUBLISHED',
    Archived: 'UNPUBLISHED',
  };
  return mapping[status] || 'DRAFT';
}

function mapAudienceType(label?: string | null, name?: string | null): TargetAudience {
  const type = (label || '').toLowerCase();
  if (type.includes('department')) return 'Department';
  if (type.includes('designation')) return 'Designation';
  if (type.includes('specific') || type.includes('selected')) return 'Selected Employees';
  if (name && name !== 'All Employees' && /employee/i.test(name)) return 'Selected Employees';
  return 'All Employees';
}

// Get file type from file name / backend file_type
export function getFileType(filename: string, fileType?: string): FrontendDocument['type'] {
  const raw = (fileType || filename.split('.').pop() || '').toUpperCase();
  if (raw === 'PDF') return 'PDF';
  if (raw === 'DOC' || raw === 'DOCX') return 'DOC';
  if (raw === 'XLS' || raw === 'XLSX') return 'XLSX';
  if (raw === 'ZIP') return 'ZIP';
  if (['PNG', 'JPG', 'JPEG', 'GIF', 'IMG'].includes(raw)) return 'IMG';
  return 'PDF';
}

// Format file size
export function formatFileSize(bytes: number): string {
  if (!bytes && bytes !== 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function formatUploadDate(iso: string): string {
  if (!iso) return '';
  return iso.split('T')[0];
}

// Map backend document to frontend format (category kept as CODE)
export function mapBackendDocumentToFrontend(doc: BackendDocument): FrontendDocument {
  const audienceType = mapAudienceType(doc.target_audience_type_label, doc.target_audience_name);
  return {
    id: doc.id,
    name: doc.document_name,
    category: mapBackendCategoryToFrontend(doc.category),
    uploadedBy: doc.uploaded_by_name || 'System',
    uploadDate: formatUploadDate(doc.created_at),
    size: formatFileSize(doc.file_size),
    type: getFileType(doc.original_file_name, doc.file_type),
    publishedStatus: mapBackendStatusToFrontend(doc.status),
    targetAudience: audienceType,
    targetValue: doc.target_audience_name || 'All Employees',
    batchName: doc.batch_name || undefined,
    fileCount: doc.file_count || 1,
    fileUrl: doc.file_url,
    originalFileName: doc.original_file_name,
  };
}

export function mapBackendBatchToFrontend(batch: BulkDistributionBatch): BulkBatch {
  const errors =
    batch.items
      ?.filter((item) => item.status === 'FAILED' || item.status === 'DUPLICATE')
      .map((item) => {
        const reason = item.failure_reason || item.status;
        return `${item.original_filename}: ${reason}`;
      }) ?? [];

  if (!errors.length && batch.error_message) {
    errors.push(batch.error_message);
  }

  return {
    id: batch.id,
    batchName: batch.batch_name,
    uploadDate: formatUploadDate(batch.created_at || batch.processed_at || ''),
    totalFiles: batch.total_files,
    successCount: batch.success_count ?? 0,
    matchedCount: batch.matched_count ?? 0,
    pendingCount: batch.pending_count ?? 0,
    unmatchedCount: batch.unmatched_count ?? 0,
    failedCount: (batch.failed_count ?? 0) + (batch.duplicate_count || 0),
    publishToEmployees: batch.publish_to_employees,
    errors,
    category: mapBackendCategoryToFrontend(batch.category),
  };
}

export function isBulkItemSelectable(item: {
  status: string;
  is_selectable?: boolean;
}): boolean {
  if (typeof item.is_selectable === 'boolean') return item.is_selectable;
  const status = (item.status || '').toUpperCase();
  return status === 'MATCHED' || status === 'PENDING';
}
