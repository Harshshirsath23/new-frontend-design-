/**
 * Type definitions for Documents module
 */

/** Category code from DocumentCategory master (backend stores/returns CODE). */
export type DocCategory = string;

export type PublishStatus = "Draft" | "Published" | "Archived";
export type TargetAudience = "All Employees" | "Selected Employees" | "Department" | "Designation";

export interface Document {
  id: string;
  name: string;
  /** Backend category CODE */
  category: DocCategory;
  uploadedBy: string;
  uploadDate: string;
  size: string;
  type: "PDF" | "DOC" | "XLSX" | "IMG" | "ZIP";
  employeeName?: string;
  employeeId?: string;
  publishedStatus: PublishStatus;
  targetAudience: TargetAudience;
  targetValue?: string;
  batchName?: string;
  fileCount?: number;
  fileUrl?: string | null;
  originalFileName?: string;
}

export interface BulkBatch {
  id: string;
  batchName: string;
  uploadDate: string;
  totalFiles: number;
  /** Uploaded successfully (success_count) */
  successCount: number;
  matchedCount: number;
  pendingCount: number;
  unmatchedCount: number;
  failedCount: number;
  publishToEmployees?: boolean;
  errors: string[];
  /** Backend category CODE */
  category: DocCategory;
}
