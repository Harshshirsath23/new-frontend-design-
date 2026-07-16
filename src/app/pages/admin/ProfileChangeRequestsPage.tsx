import { useMemo, useState, useEffect } from "react";
import { Check, ChevronDown, ChevronRight, Download, Eye, FileText, Paperclip, X, Calendar, Building2, Search, KeyRound, PencilLine, ExternalLink, ScrollText } from "lucide-react";
import { downloadMediaFile, openMediaFile, resolveMediaUrl } from "@api/apiBase";
import { useDispatch, useSelector } from "react-redux";
import { useSearchParams } from "react-router";
import { useAuth } from "../../context/AuthContext";
import { updateAdminEmployee } from "../../../store/slices/adminSlice";
import { addNotification } from "../../../store/slices/notificationSlice";
import { applyApprovedSectionToAdmin } from "../../modules/ess/adminEssSync";
import { fetchWorkExperienceSection, saveAddressSection, saveEducationSection } from "../../../api/employeeModuleApi";
import { AppDispatch, RootState } from "../../../store";
import {
  getEmployeeDisplayName,
  reviewChangeRequest,
} from "../../modules/ess/storage";
import {
  approveApiChangeRequest,
  fetchAdminChangeRequests,
  isApiRequestId,
  rejectApiChangeRequest,
} from "../../modules/ess/changeRequestApi";
import { ProfileChangeRequest, RequestStatus } from "../../modules/ess/types";
import type { Employee } from "../../components/employees/mockData";
import { useInvalidateEmployeeProfile } from "../../../hooks/useEmployeeModuleProfile";
import { buildProfileDiffRows } from "../../modules/ess/profileRequestDiff";
import { ProfileRequestAuditLogsPanel } from "./ProfileRequestAuditLogsPanel";
import { usePermission } from "../../../hooks/usePermission";
import { PERMISSIONS } from "@/constants/permissions";

/* ─── Helpers ──────────────────────────────────────────────────────────────── */

const SENSITIVE_PATTERNS = [
  "account", "pan", "aadhaar", "uan", "pf", "esi", "passport", "visa",
];

function maskSensitive(field: string, value: string): string {
  const low = field.toLowerCase();
  const isSensitive = SENSITIVE_PATTERNS.some((p) => low.includes(p));
  if (!isSensitive) return value;
  if (value.startsWith("data:")) return "[file]";
  if (value.length > 6) {
    return value.slice(0, 2) + "••••" + value.slice(-2);
  }
  return value;
}

function isDataUrl(value: string) {
  return typeof value === "string" && value.startsWith("data:");
}

function isViewableFileRef(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const v = value.trim();
  if (!v) return false;
  return (
    v.startsWith("data:") ||
    /^https?:\/\//i.test(v) ||
    v.startsWith("/media/") ||
    v.startsWith("/api/") ||
    /^(employees|uploads)\//i.test(v) ||
    (/\.(png|jpe?g|gif|webp|pdf|docx?)(\?|$)/i.test(v) && v.includes("/"))
  );
}

function isDocumentMeta(value: unknown): value is Record<string, unknown> {
  if (!isPlainRecord(value)) return false;
  return Boolean(
    value.dataUrl ||
      value.file_url ||
      value.fileUrl ||
      value.url ||
      (value.fileName && (value.dataUrl || value.file_url)) ||
      (value.file_name && (value.dataUrl || value.file_url)),
  );
}

function resolveDocumentMetaUrl(meta: Record<string, unknown>): string | null {
  for (const key of ["file_url", "dataUrl", "data_url", "fileUrl", "url"]) {
    const candidate = meta[key];
    if (typeof candidate === "string" && candidate.trim()) {
      return candidate.trim();
    }
  }
  return null;
}

function resolveFileRef(
  value: unknown,
  key?: string,
  record?: Record<string, unknown>,
): string | null {
  if (isViewableFileRef(value)) return value;
  if (isDocumentMeta(value)) {
    const url = resolveDocumentMetaUrl(value);
    return url && isViewableFileRef(url) ? url : null;
  }
  if (key && record) {
    const normalized = key.toLowerCase();
    if (normalized.endsWith("_file_name") || normalized.endsWith("_filename")) {
      const base = normalized.replace(/_file_name$|_filename$/, "");
      const url = record[`${base}_url`];
      if (typeof url === "string" && isViewableFileRef(url)) return url;
    }
    if (normalized.endsWith("_url") || normalized.endsWith("_upload")) {
      const nameKey = normalized.replace(/_url$|_upload$/, "_file_name");
      const url = record[key];
      if (typeof url === "string" && isViewableFileRef(url)) return url;
      if (typeof url === "string" && url.trim() && !isViewableFileRef(url)) {
        const fileName = record[nameKey];
        if (typeof fileName === "string" && fileName.trim()) return url.trim();
      }
    }
  }
  return null;
}

function fileRefDisplayName(value: string, fallback: string): string {
  const trimmed = value.trim();
  if (trimmed.startsWith("data:")) return fallback;
  const name = trimmed.split("/").pop();
  return name?.trim() || fallback;
}

const FINAL_FIELD_LABELS: Record<string, string> = {
  first_name: "First Name",
  middle_name: "Middle Name",
  last_name: "Last Name",
  gender: "Gender",
  date_of_birth: "Date of Birth",
  actual_dob: "Actual Date of Birth",
  joining_date: "Joining Date",
  marital_status: "Marital Status",
  blood_group: "Blood Group",
  nationality: "Nationality",
  religion: "Religion",
  caste: "Caste",
  caste_category: "Caste Category",
  place_of_birth: "Place of Birth",
  father_name: "Father's Name",
  spouse_name: "Spouse Name",
  identification_mark: "Identification Mark",
  mobile_no: "Contact Number",
  alternate_mobile_number: "Alternate Mobile Number",
  company_name: "Company Name",
  job_title: "Job Title",
  designation: "Job Title",
  department: "Department",
  employment_type: "Employment Type",
  location: "Location",
  start_date: "Start Date",
  end_date: "End Date",
  responsibilities: "Responsibilities",
  technologies_used: "Technologies Used",
  reason_for_leaving: "Reason for Leaving",
  experience_letter_url: "Experience Letter",
  offer_letter_url: "Offer Letter",
  experience_letter_file_name: "Experience Letter File",
  passport_size_photo_url: "Passport Size Photo",
  insurance_document_url: "Insurance Document",
  identity_proof_url: "Identity Proof",
  pan_card_url: "PAN Card",
  aadhaar_card_url: "Aadhaar Card",
  file_url: "Document",
  file_name: "Document File",
  document_label: "Document Type",
  qualification: "Highest Qualification",
};

const PERSONAL_FIELD_ORDER = [
  "first_name",
  "middle_name",
  "last_name",
  "gender",
  "date_of_birth",
  "actual_dob",
  "marital_status",
  "blood_group",
  "mobile_no",
  "alternate_mobile_number",
  "nationality",
  "religion",
  "caste",
  "caste_category",
  "place_of_birth",
  "father_name",
  "spouse_name",
  "identification_mark",
  "joining_date",
  "passport_size_photo_url",
  "is_physically_challenged",
  "is_international_employee",
];

const DOCUMENT_FIELD_ORDER = ["document_label", "file_url", "file_name"];

const RECORD_FIELD_ORDER = [
  "company_name",
  "job_title",
  "designation",
  "department",
  "employment_type",
  "location",
  "start_date",
  "end_date",
  "responsibilities",
  "technologies_used",
  "reason_for_leaving",
  "experience_letter_url",
  "offer_letter_url",
];

function finalFieldLabel(key: string): string {
  return FINAL_FIELD_LABELS[key.toLowerCase()] ?? humanizeFieldName(key);
}

function orderedRecordEntries(
  record: Record<string, unknown>,
  preferredOrder?: string[],
): Array<[string, unknown]> {
  const entries = Object.entries(record);
  const rank = (key: string) => {
    const normalized = key.toLowerCase();
    const order = preferredOrder ?? RECORD_FIELD_ORDER;
    const idx = order.indexOf(normalized);
    return idx === -1 ? 1000 : idx;
  };
  return entries.sort(([a], [b]) => {
    const diff = rank(a) - rank(b);
    return diff !== 0 ? diff : a.localeCompare(b);
  });
}

const FINAL_SUBMIT_SECTION_LABELS: Record<string, string> = {
  personal_details: "Personal Information",
  address_details: "Address Details",
  education_details: "Education Details",
  family_details: "Family Details",
  nominee_details: "Nominee Details",
  bank_statutory_details: "Bank / PF / ESI Details",
  insurance_details: "Insurance Details",
  language_details: "Language Details",
  medical_details: "Emergency & Medical Information",
  passport_visa_details: "Passport & Visa Details",
  work_experience_details: "Work Experience",
  document_details: "Employee Documents",
  social_profile: "Social Profile",
};

const FINAL_SUBMIT_ARRAY_KEYS: Record<string, string[]> = {
  education_details: ["education_details"],
  family_details: ["family_details", "family_members"],
  nominee_details: ["nominee_details", "nominees"],
  bank_statutory_details: ["bank_accounts"],
  insurance_details: ["insurance_details", "insurance_policies"],
  language_details: ["language_details", "languages"],
  passport_visa_details: ["passport_visa_records"],
  work_experience_details: ["work_experience", "work_experience_details"],
  document_details: ["documents"],
};

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function recordFieldDisplayValue(
  key: string,
  record: Record<string, unknown>,
  value: unknown,
): string {
  const normalized = key.toLowerCase();
  if (normalized.endsWith("_label")) return "";
  if (normalized === "department") {
    const label = record.department_label;
    if (label !== undefined && label !== null && String(label).trim()) {
      return displayFinalValue(label);
    }
    const text = String(value ?? "").trim();
    if (text) return displayFinalValue(text);
    return "—";
  }
  if (normalized === "employment_type") {
    const label = record.employment_type_label;
    if (label !== undefined && label !== null && String(label).trim()) {
      return displayFinalValue(label);
    }
    const text = String(value ?? "").trim();
    if (text) return displayFinalValue(text);
    return "—";
  }
  return displayFinalValue(value);
}

function isFinalProfileSubmit(request: ProfileChangeRequest): boolean {
  return Boolean((request.changes.newValue as Record<string, unknown> | undefined)?._final_profile_submit);
}

function humanizeFieldName(field: string): string {
  return field
    .replace(/^_+/, "")
    .replace(/_/g, " ")
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

function displayFinalValue(value: unknown): string {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "number") return String(value);
  if (typeof value === "string") {
    if (value.startsWith("data:")) return "[Uploaded file]";
    if (/^https?:\/\//i.test(value) || value.startsWith("/media/")) {
      return fileRefDisplayName(value, "Document");
    }
    return value;
  }
  if (Array.isArray(value)) return value.length ? `${value.length} item${value.length === 1 ? "" : "s"}` : "—";
  if (isPlainRecord(value)) {
    const label = value.label ?? value.name ?? value.display ?? value.value;
    return label ? String(label) : "—";
  }
  return String(value);
}

function shouldShowFinalField(
  key: string,
  value: unknown,
  record?: Record<string, unknown>,
): boolean {
  const normalized = key.toLowerCase();
  if (!key || normalized.startsWith("_")) return false;
  if (normalized.endsWith("_label")) return false;
  if (normalized === "designation" && record?.job_title) return false;
  if (normalized.endsWith("_file_name") || normalized.endsWith("_filename")) {
    const base = normalized.replace(/_file_name$|_filename$/, "");
    if (record?.[`${base}_url`]) return false;
  }
  if (normalized === "file_name" && (record?.file_url || record?.dataUrl)) return false;
  if (normalized === "document_label" && record?.file_url) return false;
  if (["id", "remove", "delete", "delete_policy", "submit_for_approval", "is_current"].includes(normalized)) {
    return false;
  }
  if (normalized.endsWith("_id")) return false;
  if (value === undefined || value === null || value === "") return false;
  if (Array.isArray(value) && value.length === 0) return false;
  if (isPlainRecord(value) && Object.keys(value).length === 0) return false;
  return true;
}

type FinalSubmitField = {
  field: string;
  currentValue: string;
  submittedValue: string;
  currentRaw?: unknown;
  submittedRaw?: unknown;
  changed: boolean;
};

type FinalSubmitRecord = {
  title: string;
  fields: FinalSubmitField[];
};

type FinalSubmitSection = {
  key: string;
  label: string;
  records: FinalSubmitRecord[];
};

function flattenFinalFields(
  submittedValue: unknown,
  currentValue: unknown,
  prefix = "",
  submittedRecord?: Record<string, unknown>,
  currentRecord?: Record<string, unknown>,
  preferredOrder?: string[],
): FinalSubmitField[] {
  if (!isPlainRecord(submittedValue)) return [];
  const rows: FinalSubmitField[] = [];
  orderedRecordEntries(submittedValue, preferredOrder).forEach(([key, rawSubmitted]) => {
    const record = isPlainRecord(submittedRecord) ? submittedRecord : undefined;
    if (!shouldShowFinalField(key, rawSubmitted, record)) return;
    const label = prefix ? `${prefix} / ${finalFieldLabel(key)}` : finalFieldLabel(key);
    const rawCurrent = isPlainRecord(currentValue) ? currentValue[key] : undefined;
    if (isDocumentMeta(rawSubmitted)) {
      const docLabel =
        str(rawSubmitted.document_label) ||
        (prefix ? prefix : finalFieldLabel(key));
      const submittedUrl = resolveFileRef(rawSubmitted, key, record);
      const currentUrl = isDocumentMeta(rawCurrent)
        ? resolveFileRef(rawCurrent, key, isPlainRecord(currentRecord) ? currentRecord : undefined)
        : resolveFileRef(rawCurrent, key, isPlainRecord(currentRecord) ? currentRecord : undefined);
      const submittedText = submittedUrl
        ? fileRefDisplayName(submittedUrl, docLabel)
        : str(rawSubmitted.file_name ?? rawSubmitted.fileName) || "—";
      const currentText = currentUrl
        ? fileRefDisplayName(currentUrl, docLabel)
        : displayFinalValue(rawCurrent);
      rows.push({
        field: docLabel,
        currentValue: currentText,
        submittedValue: submittedText,
        currentRaw: currentUrl ?? rawCurrent,
        submittedRaw: submittedUrl ?? rawSubmitted,
        changed: currentText !== submittedText,
      });
      return;
    }
    if (isPlainRecord(rawSubmitted)) {
      rows.push(
        ...flattenFinalFields(
          rawSubmitted,
          rawCurrent,
          label,
          isPlainRecord(submittedRecord) ? submittedRecord : undefined,
          isPlainRecord(currentRecord) ? currentRecord : undefined,
          preferredOrder,
        ),
      );
      return;
    }
    if (Array.isArray(rawSubmitted)) return;
    const submittedText = record
      ? recordFieldDisplayValue(key, record, rawSubmitted)
      : displayFinalValue(rawSubmitted);
    if (!submittedText || submittedText === "—") return;
    const currentRecordObj = isPlainRecord(currentRecord) ? currentRecord : undefined;
    const currentText = currentRecordObj
      ? recordFieldDisplayValue(key, currentRecordObj, rawCurrent)
      : displayFinalValue(rawCurrent);
    rows.push({
      field: label,
      currentValue: currentText,
      submittedValue: submittedText,
      currentRaw: resolveFileRef(rawCurrent, key, currentRecordObj) ?? rawCurrent,
      submittedRaw: resolveFileRef(rawSubmitted, key, record) ?? rawSubmitted,
      changed: currentText !== submittedText,
    });
  });
  return rows;
}

function str(value: unknown): string {
  if (value === null || value === undefined) return "";
  return String(value);
}

function buildFinalSubmitSections(request: ProfileChangeRequest): FinalSubmitSection[] {
  const payload = isPlainRecord(request.changes.newValue) ? request.changes.newValue : {};
  const currentPayload = isPlainRecord(request.changes.oldValue) ? request.changes.oldValue : {};
  return Object.entries(FINAL_SUBMIT_SECTION_LABELS)
    .map(([sectionKey, label]) => {
      const sectionValue = payload[sectionKey];
      const currentSectionValue = currentPayload[sectionKey];
      if (!isPlainRecord(sectionValue)) return null;
      const arrayKeys = FINAL_SUBMIT_ARRAY_KEYS[sectionKey] ?? [];
      const records: FinalSubmitRecord[] = [];

      const scalarSource = Object.fromEntries(
        Object.entries(sectionValue).filter(([key, value]) => !arrayKeys.includes(key) && !Array.isArray(value)),
      );
      const currentScalarSource = isPlainRecord(currentSectionValue)
        ? Object.fromEntries(
            Object.entries(currentSectionValue).filter(([key, value]) => !arrayKeys.includes(key) && !Array.isArray(value)),
          )
        : {};
      const preferredOrder = sectionKey === "personal_details" ? PERSONAL_FIELD_ORDER : undefined;
      const scalarFields = flattenFinalFields(
        scalarSource,
        currentScalarSource,
        "",
        isPlainRecord(scalarSource) ? scalarSource : undefined,
        isPlainRecord(currentScalarSource) ? currentScalarSource : undefined,
        preferredOrder,
      );
      if (scalarFields.length) records.push({ title: "Details", fields: scalarFields });

      arrayKeys.forEach((arrayKey) => {
        const rows = sectionValue[arrayKey];
        const currentRows = isPlainRecord(currentSectionValue) ? currentSectionValue[arrayKey] : undefined;
        if (isPlainRecord(rows)) {
          Object.entries(rows).forEach(([docKey, row]) => {
            const currentRow = isPlainRecord(currentRows) ? currentRows[docKey] : undefined;
            if (isDocumentMeta(row)) {
              const docLabel =
                str(row.document_label) || finalFieldLabel(docKey);
              const submittedUrl = resolveFileRef(row);
              const currentUrl = isDocumentMeta(currentRow)
                ? resolveFileRef(currentRow)
                : null;
              const submittedText = submittedUrl
                ? fileRefDisplayName(submittedUrl, docLabel)
                : str(row.file_name ?? row.fileName) || "—";
              const currentText = currentUrl
                ? fileRefDisplayName(currentUrl, docLabel)
                : displayFinalValue(currentRow);
              records.push({
                title: docLabel,
                fields: [
                  {
                    field: docLabel,
                    currentValue: currentText,
                    submittedValue: submittedText,
                    currentRaw: currentUrl ?? currentRow,
                    submittedRaw: submittedUrl ?? row,
                    changed: currentText !== submittedText,
                  },
                ],
              });
              return;
            }
            const fields = flattenFinalFields(
              row,
              currentRow,
              "",
              isPlainRecord(row) ? row : undefined,
              isPlainRecord(currentRow) ? currentRow : undefined,
              DOCUMENT_FIELD_ORDER,
            );
            const title =
              isPlainRecord(row) && str(row.document_label)
                ? str(row.document_label)
                : finalFieldLabel(docKey);
            if (fields.length) records.push({ title, fields });
          });
          return;
        }
        if (!Array.isArray(rows)) return;
        rows.forEach((row, index) => {
          const currentRow = Array.isArray(currentRows) ? currentRows[index] : undefined;
          const fields = flattenFinalFields(
            row,
            currentRow,
            "",
            isPlainRecord(row) ? row : undefined,
            isPlainRecord(currentRow) ? currentRow : undefined,
          );
          if (fields.length) records.push({ title: `Record ${index + 1}`, fields });
        });
      });

      return records.length ? { key: sectionKey, label, records } : null;
    })
    .filter(Boolean) as FinalSubmitSection[];
}

const requestStatusColors: Record<string, string> = {
  draft: "bg-slate-100 border-slate-200 text-slate-600",
  pending: "bg-amber-50 border-amber-200 text-amber-700",
  under_review: "bg-amber-50 border-amber-200 text-amber-700",
  approved: "bg-emerald-50 border-emerald-200 text-emerald-700",
  completed: "bg-indigo-50 border-indigo-200 text-indigo-700",
  rejected: "bg-rose-50 border-rose-200 text-rose-700",
};

function getRequestTypeMeta(request: ProfileChangeRequest) {
  switch (request.request_type) {
    case "EDIT_ACCESS":
      return { label: "Edit Access", cls: "bg-violet-50 border-violet-200 text-violet-700", Icon: KeyRound };
    case "DATA_CHANGE":
      return { label: "Data Change", cls: "bg-sky-50 border-sky-200 text-sky-700", Icon: PencilLine };
    default:
      return { label: "Update", cls: "bg-slate-100 border-slate-200 text-slate-600", Icon: PencilLine };
  }
}

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function isWithinDateRange(isoDate: string, from: string, to: string): boolean {
  if (!from && !to) return true;
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return false;
  if (from) {
    const start = new Date(from);
    start.setHours(0, 0, 0, 0);
    if (date < start) return false;
  }
  if (to) {
    const end = new Date(to);
    end.setHours(23, 59, 59, 999);
    if (date > end) return false;
  }
  return true;
}

function getEmployeeDepartmentForRequest(
  request: ProfileChangeRequest,
  employees: Employee[],
): string {
  const primary = getEmployeeDepartment(request.employee_id, employees);
  if (primary) return primary;
  if (request._employeeCode) {
    return getEmployeeDepartment(request._employeeCode, employees);
  }
  return "";
}

function getEmployeeDepartment(employeeId: string, employees: Employee[]): string {
  const emp = employees.find(
    (e) => e.id === employeeId || e.employeeId === employeeId,
  );
  if (emp?.department?.trim()) return emp.department.trim();

  try {
    const raw = localStorage.getItem("admin_employees_db");
    if (raw) {
      const stored = JSON.parse(raw) as Employee[];
      const match = stored.find(
        (e) => e.id === employeeId || e.employeeId === employeeId,
      );
      if (match?.department?.trim()) return match.department.trim();
    }
  } catch {
    /* ignore */
  }

  return "";
}

/* ─── File Preview Modal ───────────────────────────────────────────────────── */
function FilePreviewModal({
  dataUrl,
  fileName,
  onClose,
}: {
  dataUrl: string;
  fileName: string;
  onClose: () => void;
}) {
  const resolvedUrl = resolveMediaUrl(dataUrl);
  const lower = resolvedUrl.toLowerCase();
  const isImage =
    resolvedUrl.startsWith("data:image") ||
    /\.(png|jpe?g|gif|webp)(\?|$)/i.test(lower);
  const isPdf =
    resolvedUrl.startsWith("data:application/pdf") ||
    /\.pdf(\?|$)/i.test(lower);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm" onClick={onClose}>
      <div
        className="relative bg-card rounded-2xl border border-border shadow-2xl max-w-3xl w-full mx-4 max-h-[90vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-border shrink-0">
          <div className="flex items-center gap-2">
            <FileText className="h-4 w-4 text-muted-foreground" />
            <span className="text-sm font-semibold text-foreground truncate max-w-xs">{fileName}</span>
          </div>
          <div className="flex items-center gap-2">
            <a
              href={resolvedUrl}
              download={fileName}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 h-8 rounded-lg border border-border bg-secondary px-3 text-xs font-bold text-foreground hover:bg-secondary/80 transition-colors"
            >
              <Download className="h-3.5 w-3.5" /> Download
            </a>
            <button
              onClick={onClose}
              className="h-8 w-8 flex items-center justify-center rounded-lg text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
        {/* Content */}
        <div className="flex-1 overflow-auto p-4">
          {isImage ? (
            <img src={resolvedUrl} alt={fileName} className="max-w-full mx-auto rounded-lg" />
          ) : isPdf ? (
            <iframe src={resolvedUrl} title={fileName} className="w-full h-[600px] rounded-lg border border-border" />
          ) : (
            <div className="flex flex-col items-center justify-center py-16 text-muted-foreground gap-3">
              <FileText className="h-12 w-12" />
              <p className="text-sm">Preview not available for this file type.</p>
              <a
                href={resolvedUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-sm font-bold text-primary hover:opacity-80"
              >
                <Eye className="h-4 w-4" /> Open document
              </a>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function FinalSubmitRequestedValue({
  fieldLabel,
  value,
  rawValue,
}: {
  fieldLabel: string;
  value: string;
  rawValue?: unknown;
}) {
  const [opening, setOpening] = useState(false);
  const [openError, setOpenError] = useState<string | null>(null);
  const fileRef =
    resolveFileRef(rawValue, undefined, isPlainRecord(rawValue) ? rawValue : undefined) ||
    (typeof rawValue === "string" ? resolveFileRef(rawValue) : null) ||
    (isDocumentMeta(rawValue) ? resolveFileRef(rawValue) : null);

  const handleOpenDocument = async () => {
    if (!fileRef || opening) return;
    setOpening(true);
    setOpenError(null);
    try {
      const name = fileRefDisplayName(fileRef, fieldLabel);
      await openMediaFile(fileRef, name);
    } catch {
      setOpenError("Could not open this document. Try downloading instead.");
    } finally {
      setOpening(false);
    }
  };

  const handleDownloadDocument = async () => {
    if (!fileRef || opening) return;
    setOpening(true);
    setOpenError(null);
    try {
      await downloadMediaFile(resolveMediaUrl(fileRef), fileRefDisplayName(fileRef, fieldLabel));
    } catch {
      setOpenError("Could not download this document.");
    } finally {
      setOpening(false);
    }
  };

  if (fileRef) {
    const displayName = fileRefDisplayName(fileRef, fieldLabel);
    return (
      <div className="space-y-2">
        <div className="flex items-center gap-2 text-xs font-medium text-foreground">
          <Paperclip className="h-3.5 w-3.5 shrink-0 text-primary" />
          <span className="truncate" title={displayName}>
            {displayName}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={opening}
            onClick={() => void handleOpenDocument()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-primary/25 bg-primary/5 px-2.5 py-1.5 text-[11px] font-bold text-primary hover:bg-primary/10 disabled:opacity-60"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            {opening ? "Opening…" : "View document"}
          </button>
          <button
            type="button"
            disabled={opening}
            onClick={() => void handleDownloadDocument()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-secondary px-2.5 py-1.5 text-[11px] font-semibold text-foreground hover:bg-secondary/80 disabled:opacity-60"
          >
            <Download className="h-3.5 w-3.5" />
            Download
          </button>
        </div>
        {openError ? <p className="text-[10px] text-rose-600">{openError}</p> : null}
      </div>
    );
  }

  return <p className="break-words text-xs font-semibold text-foreground">{value || "—"}</p>;
}

/* ─── Diff Table ───────────────────────────────────────────────────────────── */
function DiffTable({ rows }: { rows: { field: string; oldValue: string; newValue: string }[] }) {
  const [preview, setPreview] = useState<{ dataUrl: string; fileName: string } | null>(null);
  if (rows.length === 0) {
    return <p className="text-xs text-muted-foreground italic py-2">No field-level differences detected.</p>;
  }
  return (
    <>
      <div className="overflow-x-auto rounded-lg border border-border">
        <table className="w-full text-xs">
          <thead className="bg-secondary/60">
            <tr>
              <th className="text-left p-2.5 font-bold text-muted-foreground uppercase tracking-wider text-[10px] w-1/3">Field</th>
              <th className="text-left p-2.5 font-bold text-muted-foreground uppercase tracking-wider text-[10px]">Current Value</th>
              <th className="text-left p-2.5 font-bold text-foreground uppercase tracking-wider text-[10px]">Requested Value</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/60">
            {rows.map((row) => (
              <tr key={row.field} className="hover:bg-secondary/20 transition-colors">
                <td className="p-2.5 text-xs font-semibold text-foreground align-top">{row.field}</td>
                <td className="p-2.5 text-muted-foreground align-top">
                  {(() => {
                    const fileRef = resolveFileRef(row.oldValue);
                    if (fileRef) {
                      return (
                        <button
                          onClick={() => setPreview({ dataUrl: fileRef, fileName: row.field + "_current" })}
                          className="inline-flex items-center gap-1 text-[10px] text-muted-foreground hover:text-foreground transition-colors"
                        >
                          <Eye className="h-3 w-3" /> View file
                        </button>
                      );
                    }
                    return <span>{maskSensitive(row.field, row.oldValue) || "—"}</span>;
                  })()}
                </td>
                <td className="p-2.5 text-foreground font-semibold align-top">
                  {(() => {
                    const fileRef = resolveFileRef(row.newValue);
                    if (fileRef) {
                      return (
                        <button
                          onClick={() => setPreview({ dataUrl: fileRef, fileName: row.field + "_new" })}
                          className="inline-flex items-center gap-1.5 text-[10px] text-primary font-bold hover:opacity-80 transition-opacity"
                        >
                          <Eye className="h-3 w-3" /> Preview new file
                        </button>
                      );
                    }
                    return (
                      <span className={row.newValue !== row.oldValue ? "text-foreground" : "text-muted-foreground"}>
                        {maskSensitive(row.field, row.newValue) || "—"}
                      </span>
                    );
                  })()}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {preview && (
        <FilePreviewModal
          dataUrl={preview.dataUrl}
          fileName={preview.fileName}
          onClose={() => setPreview(null)}
        />
      )}
    </>
  );
}

/* ─── Request Card ─────────────────────────────────────────────────────────── */
function FinalSubmitDetails({ request }: { request: ProfileChangeRequest }) {
  const sections = useMemo(() => buildFinalSubmitSections(request), [request]);

  if (!sections.length) {
    return (
      <div className="rounded-lg border border-amber-200 bg-amber-50/60 p-3 text-xs text-amber-800">
        No submitted section details were found in this final profile request.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-sky-200 bg-sky-50/80 px-4 py-3 text-xs text-sky-800">
        This is the employee final submission. Review the requested values for each section before approving.
      </div>
      {sections.map((section) => (
        <div key={section.key} className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-secondary/30 px-4 py-3">
            <div>
              <h4 className="text-sm font-bold text-foreground">{section.label}</h4>
              <p className="text-[11px] text-muted-foreground">
                {section.records.length} submitted record{section.records.length !== 1 ? "s" : ""}
              </p>
            </div>
            <span className="rounded-full border border-primary/20 bg-primary/5 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-primary">
              Final Submit
            </span>
          </div>
          <div className="space-y-4 p-4">
            {section.records.map((record, index) => (
              <div key={`${section.key}-${index}`} className="rounded-xl border border-border bg-background/80 p-3">
                <p className="mb-3 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                  {record.title}
                </p>
                <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                  {record.fields.map((row) => {
                    const submittedValue = maskSensitive(row.field, row.submittedValue);
                    return (
                      <div
                        key={`${record.title}-${row.field}`}
                        className="rounded-xl border border-border bg-card p-3"
                      >
                        <p className="mb-2 text-[11px] font-bold text-foreground">{row.field}</p>
                        <FinalSubmitRequestedValue
                          fieldLabel={row.field}
                          value={submittedValue}
                          rawValue={row.submittedRaw}
                        />
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

function RequestCard({
  request,
  employeeName,
  isExpanded,
  onToggle,
  onApprove,
  rejectingId,
  setRejectingId,
  rejectionComment,
  setRejectionComment,
  onConfirmReject,
  actingId,
  nested,
}: {
  request: ProfileChangeRequest;
  employeeName: string;
  isExpanded: boolean;
  onToggle: () => void;
  onApprove: () => void;
  rejectingId: string | null;
  setRejectingId: (id: string | null) => void;
  rejectionComment: string;
  setRejectionComment: (v: string) => void;
  onConfirmReject: () => void;
  actingId: string | null;
  nested?: boolean;
}) {
  const diffRows = useMemo(
    () => buildProfileDiffRows(request.changes.oldValue, request.changes.newValue),
    [request.changes],
  );
  const finalSubmit = isFinalProfileSubmit(request);
  const finalSections = useMemo(
    () => (finalSubmit ? buildFinalSubmitSections(request) : []),
    [finalSubmit, request],
  );
  const changeCount = finalSubmit
    ? finalSections.reduce(
        (total, section) =>
          total + section.records.reduce((count, record) => count + record.fields.length, 0),
        0,
      )
    : diffRows.length;
  const isPending = request.status === "pending" || request.status === "under_review";
  const isEditAccess = request.request_type === "EDIT_ACCESS";
  const typeMeta = getRequestTypeMeta(request);

  return (
    <section className={nested ? "overflow-hidden" : "rounded-xl border border-border bg-card overflow-hidden shadow-sm"}>
      {/* Card Header */}
      <button
        className="flex w-full items-center justify-between gap-3 px-5 py-4 hover:bg-secondary/20 transition-colors text-left"
        onClick={onToggle}
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="shrink-0">
            {isExpanded ? <ChevronDown className="h-4 w-4 text-muted-foreground" /> : <ChevronRight className="h-4 w-4 text-muted-foreground" />}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-sm font-bold text-foreground truncate">{request.section_label}</h3>
              <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider ${typeMeta.cls}`}>
                <typeMeta.Icon className="h-2.5 w-2.5" /> {typeMeta.label}
              </span>
            </div>
            <p className="text-[11px] text-muted-foreground mt-0.5">
              {new Date(request.created_at).toLocaleString("en-IN")}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {!isEditAccess && (
            <span className="text-[10px] text-muted-foreground font-medium hidden sm:inline">{changeCount} field{changeCount !== 1 ? "s" : ""}</span>
          )}
          <span className={`rounded-full border px-3 py-1 text-[10px] font-bold uppercase tracking-wider ${requestStatusColors[request.status] ?? ""}`}>
            {request.status.replace("_", " ")}
          </span>
        </div>
      </button>

      {/* Expanded body */}
      {isExpanded && (
        <div className="border-t border-border px-5 py-4 space-y-4 bg-secondary/5">
          {isEditAccess ? (
            <div className="flex items-start gap-3 rounded-lg border border-violet-200 bg-violet-50/60 p-3.5">
              <KeyRound className="h-4 w-4 text-violet-600 shrink-0 mt-0.5" />
              <div className="text-xs text-violet-800">
                <p className="font-bold">Edit access request</p>
                <p className="mt-0.5 text-violet-700">
                  {employeeName} is requesting permission to edit the
                  <span className="font-semibold"> {request.section_label}</span> section. Approving unlocks
                  editing for that section only; the actual changes will come back as a separate request for your review.
                </p>
              </div>
            </div>
          ) : (
            finalSubmit ? <FinalSubmitDetails request={request} /> : <DiffTable rows={diffRows} />
          )}

          {/* Supporting Document */}
          {request.supportingDoc && (
            <div className="flex items-center gap-3 rounded-lg border border-border bg-card px-4 py-3">
              <Paperclip className="h-4 w-4 text-muted-foreground shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="text-xs font-bold text-foreground">Supporting Document</p>
                <p className="text-[11px] text-muted-foreground truncate">{request.supportingDoc.fileName}</p>
              </div>
              <a
                href={request.supportingDoc.dataUrl}
                download={request.supportingDoc.fileName}
                className="inline-flex items-center gap-1.5 h-8 rounded-lg bg-foreground text-primary-foreground px-3 text-[10px] font-bold hover:opacity-90 transition-opacity"
              >
                <Download className="h-3 w-3" /> Download
              </a>
            </div>
          )}

          {/* Rejection comment (read-only if already rejected) */}
          {request.rejection_comment && (
            <div className="rounded-lg bg-rose-50/60 border border-rose-100 p-3 text-xs">
              <p className="font-bold text-rose-700">Rejection Reason:</p>
              <p className="text-rose-600 mt-1">{request.rejection_comment}</p>
            </div>
          )}

          {/* Approval notice */}
          {request.status === "approved" && (
            <div className="flex items-center gap-2 text-emerald-700 text-xs font-medium bg-emerald-50 border border-emerald-100 rounded-lg px-3 py-2">
              <Check className="h-4 w-4" />
              Approved by <span className="font-bold ml-1">{request.reviewed_by ?? "Admin"}</span>
              {request.reviewed_at && (
                <span className="ml-1">on {new Date(request.reviewed_at).toLocaleDateString("en-IN")}</span>
              )}
            </div>
          )}

          {/* Action buttons (only for pending) */}
          {isPending && (
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={onApprove}
                disabled={actingId === request.id}
                className="inline-flex items-center gap-2 h-9 rounded-lg bg-foreground text-primary-foreground px-5 text-xs font-bold hover:opacity-90 transition-opacity disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Check className="h-3.5 w-3.5" /> {actingId === request.id ? "Approving…" : "Approve"}
              </button>
              <button
                type="button"
                onClick={() => setRejectingId(request.id)}
                disabled={actingId === request.id}
                className="h-9 rounded-lg border border-border bg-card px-4 text-xs font-bold text-foreground hover:bg-secondary transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Reject
              </button>
              {rejectingId === request.id && (
                <div className="flex items-center gap-2 flex-wrap">
                  <input
                    value={rejectionComment}
                    onChange={(e) => setRejectionComment(e.target.value)}
                    placeholder="Rejection reason (optional)"
                    className="h-9 rounded-lg border border-border bg-background px-3 text-sm min-w-64 focus:outline-none focus:ring-2 focus:ring-primary/30"
                  />
                  <button
                    onClick={onConfirmReject}
                    className="h-9 rounded-lg bg-rose-600 text-white px-4 text-xs font-bold hover:bg-rose-700 transition-colors"
                  >
                    Confirm Reject
                  </button>
                  <button
                    onClick={() => { setRejectingId(null); setRejectionComment(""); }}
                    className="h-9 w-9 flex items-center justify-center rounded-lg border border-border text-muted-foreground hover:bg-secondary transition-colors"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}

/* ─── Main Page ────────────────────────────────────────────────────────────── */

export function ProfileChangeRequestsPage() {
  const { user } = useAuth();
  const dispatch = useDispatch<AppDispatch>();
  const { isSuperAdmin, hasAnyPermission } = usePermission();
  const [searchParams, setSearchParams] = useSearchParams();
  const invalidateEmployeeProfile = useInvalidateEmployeeProfile();
  const adminEmployees = useSelector((state: RootState) => state.admin.employees);
  const [refreshTick, setRefreshTick] = useState(0);
  const [statusFilter, setStatusFilter] = useState<RequestStatus | "all">("pending");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectionComment, setRejectionComment] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [collapsedGroups, setCollapsedGroups] = useState<Set<string>>(new Set());
  const [apiRequests, setApiRequests] = useState<ProfileChangeRequest[]>([]);
  const [loadingRequests, setLoadingRequests] = useState(true);
  const [actingId, setActingId] = useState<string | null>(null);

  const canManageRequests =
    isSuperAdmin || hasAnyPermission([PERMISSIONS.EMPLOYEE.MANAGE_CHANGE_REQUEST]);
  const canViewAudit =
    canManageRequests ||
    hasAnyPermission([PERMISSIONS.EMPLOYEE.VIEW_AUDIT, PERMISSIONS.ADMIN.VIEW_AUDIT]);

  const activeTab: "requests" | "audit" = useMemo(() => {
    const tab = (searchParams.get("tab") || "").toLowerCase();
    if (tab === "audit" && canViewAudit) return "audit";
    if (!canManageRequests && canViewAudit) return "audit";
    return "requests";
  }, [searchParams, canManageRequests, canViewAudit]);

  const setActiveTab = (tab: "requests" | "audit") => {
    const next = new URLSearchParams(searchParams);
    if (tab === "audit") next.set("tab", "audit");
    else next.delete("tab");
    setSearchParams(next, { replace: true });
  };

  useEffect(() => {
    let cancelled = false;
    setLoadingRequests(true);
    fetchAdminChangeRequests()
      .then((rows) => {
        if (!cancelled) setApiRequests(rows);
      })
      .catch((error) => {
        if (!cancelled) {
          setApiRequests([]);
          dispatch(addNotification({
            type: "error",
            message: error instanceof Error && error.message
              ? error.message
              : "Could not load profile requests from the server.",
          }));
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingRequests(false);
      });
    return () => {
      cancelled = true;
    };
  }, [dispatch, refreshTick]);

  const allRequests = useMemo(
    () => apiRequests,
    [apiRequests],
  );

  const departmentOptions = useMemo(() => {
    const depts = new Set<string>();
    adminEmployees.forEach((emp) => {
      if (emp.department?.trim()) depts.add(emp.department.trim());
    });
    allRequests.forEach((req) => {
      const dept = getEmployeeDepartmentForRequest(req, adminEmployees);
      if (dept) depts.add(dept);
    });
    return Array.from(depts).sort((a, b) => a.localeCompare(b));
  }, [adminEmployees, allRequests]);

  const filteredRequests = useMemo(() => {
    const term = search.trim().toLowerCase();
    return allRequests
      .filter((r) => r.status !== "draft")
      .filter((r) => isWithinDateRange(r.created_at, dateFrom, dateTo))
      .filter((r) => {
        if (departmentFilter === "all") return true;
        return getEmployeeDepartmentForRequest(r, adminEmployees) === departmentFilter;
      })
      .filter((r) => {
        if (!term) return true;
        const name = getEmployeeDisplayName(r.employee_id, adminEmployees, r).toLowerCase();
        const code = (r._employeeCode || r.employee_id || "").toLowerCase();
        const section = (r.section_label || "").toLowerCase();
        return name.includes(term) || code.includes(term) || section.includes(term);
      });
  }, [allRequests, dateFrom, dateTo, departmentFilter, adminEmployees, search]);

  const isPendingStatus = (s: string) => s === "pending" || s === "under_review";

  const requests = useMemo(() => {
    if (statusFilter === "all") return filteredRequests;
    if (statusFilter === "pending") return filteredRequests.filter((r) => isPendingStatus(r.status));
    if (statusFilter === "approved") return filteredRequests.filter((r) => r.status === "approved" || r.status === "completed");
    return filteredRequests.filter((r) => r.status === statusFilter);
  }, [filteredRequests, statusFilter]);

  const counts = useMemo(() => ({
    all: filteredRequests.length,
    pending: filteredRequests.filter((r) => isPendingStatus(r.status)).length,
    approved: filteredRequests.filter((r) => r.status === "approved" || r.status === "completed").length,
    rejected: filteredRequests.filter((r) => r.status === "rejected").length,
  }), [filteredRequests]);

  // Group the visible requests by employee so admins can scan one person at a time.
  const employeeGroups = useMemo(() => {
    const map = new Map<string, { name: string; code: string; department: string; items: ProfileChangeRequest[] }>();
    for (const r of requests) {
      const name = getEmployeeDisplayName(r.employee_id, adminEmployees, r);
      const code = r._employeeCode || r.employee_id || "";
      const key = code || name;
      if (!map.has(key)) {
        map.set(key, { name, code, department: getEmployeeDepartmentForRequest(r, adminEmployees), items: [] });
      }
      map.get(key)!.items.push(r);
    }
    const groups = Array.from(map.entries()).map(([key, g]) => {
      const items = [...g.items].sort((a, b) => {
        const ap = isPendingStatus(a.status) ? 0 : 1;
        const bp = isPendingStatus(b.status) ? 0 : 1;
        if (ap !== bp) return ap - bp;
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      });
      const pendingCount = items.filter((i) => isPendingStatus(i.status)).length;
      return { key, ...g, items, pendingCount };
    });
    groups.sort((a, b) => b.pendingCount - a.pendingCount || a.name.localeCompare(b.name));
    return groups;
  }, [requests, adminEmployees]);

  const hasDateFilter = Boolean(dateFrom || dateTo);
  const hasDepartmentFilter = departmentFilter !== "all";
  const hasSearch = Boolean(search.trim());
  const hasActiveFilters = hasDateFilter || hasDepartmentFilter || hasSearch;

  const isAddressOrEducationSection = (section: ProfileChangeRequest["section"]) =>
    section === "addresses" || section === "educationDetails";

  const cacheApprovedEmployeeProfile = (request: ProfileChangeRequest, employee: Employee) => {
    const aliases = new Set(
      [request.employee_id, request._employeeCode, employee.id, employee.employeeId].filter(Boolean) as string[],
    );
    aliases.forEach((alias) => invalidateEmployeeProfile("admin", alias, employee));
  };

  const syncApprovedEmployeeSection = async (request: ProfileChangeRequest): Promise<Employee | null> => {
    const empId = request.employee_id;
    const base =
      adminEmployees.find((e) => e.id === empId || e.employeeId === empId || e.employeeId === request._employeeCode) ??
      (() => {
        try {
          const raw = localStorage.getItem("admin_employees_db");
          if (!raw) return null;
          const emps = JSON.parse(raw) as Employee[];
          return emps.find((e) => e.id === empId || e.employeeId === empId || e.employeeId === request._employeeCode) ?? null;
        } catch {
          return null;
        }
      })();
    if (!base) return null;

    if (request.section === "previousEmployment") {
      const patch = await fetchWorkExperienceSection("admin", empId);
      const updated = applyApprovedSectionToAdmin(base, request.section, patch.workExperience);
      dispatch(updateAdminEmployee(updated));
      return updated;
    }

    const updated = applyApprovedSectionToAdmin(base, request.section, request.changes.newValue);
    dispatch(updateAdminEmployee(updated));

    if (request.section === "educationDetails") {
      try {
        await saveEducationSection("admin", empId, updated.education ?? [], "Approved profile change request", base.education ?? []);
      } catch {
        /* cache update below still reflects the approved request */
      }
    } else if (request.section === "addresses") {
      try {
        await saveAddressSection(
          "admin",
          empId,
          { currentAddress: updated.currentAddress, permanentAddress: updated.permanentAddress },
          "Approved profile change request",
        );
      } catch {
        /* cache update below still reflects the approved request */
      }
    }

    return updated;
  };

  const approve = async (id: string) => {
    const pending = allRequests.find((r) => r.id === id);
    if (!pending || actingId) return;

    setActingId(id);
    try {
      if (isApiRequestId(id)) {
        const result = await approveApiChangeRequest(id);
        if (!result.ok) {
          dispatch(addNotification({
            type: "error",
            message: result.detail ?? "Failed to approve request.",
          }));
          return;
        }
        let syncedEmployee: Employee | null = null;
        try {
          syncedEmployee = await syncApprovedEmployeeSection(pending);
        } catch {
          /* profile refresh is best-effort */
        }
        if (syncedEmployee && isAddressOrEducationSection(pending.section)) {
          cacheApprovedEmployeeProfile(pending, syncedEmployee);
        } else {
          invalidateEmployeeProfile("admin", pending.employee_id);
          invalidateEmployeeProfile("employee", pending.employee_id);
          invalidateEmployeeProfile("manager", pending.employee_id);
        }
        dispatch(addNotification({
          type: "success",
          message: result.detail ?? "Request approved and employee profile updated.",
        }));
        setRefreshTick((v) => v + 1);
        return;
      }

      reviewChangeRequest({ requestId: id, reviewer: user?.name ?? "Admin", status: "approved" });
      const empId = pending.employee_id;
      const fromStorage = (() => {
        try {
          const raw = localStorage.getItem("admin_employees_db");
          if (!raw) return null;
          const emps = JSON.parse(raw) as typeof adminEmployees;
          return emps.find((e) => e.id === empId || e.employeeId === empId) ?? null;
        } catch {
          return null;
        }
      })();
      const fromRedux = adminEmployees.find((e) => e.id === empId || e.employeeId === empId);
      const base = fromStorage ?? fromRedux;
      let syncedEmployee: Employee | null = null;
      if (base) {
        syncedEmployee = applyApprovedSectionToAdmin(base, pending.section, pending.changes.newValue);
        dispatch(updateAdminEmployee(syncedEmployee));
      }
      if (syncedEmployee && isAddressOrEducationSection(pending.section)) {
        cacheApprovedEmployeeProfile(pending, syncedEmployee);
      } else {
        invalidateEmployeeProfile("admin", empId);
        invalidateEmployeeProfile("employee", empId);
        invalidateEmployeeProfile("manager", empId);
      }
      dispatch(addNotification({ type: "success", message: "Request approved successfully." }));
      setRefreshTick((v) => v + 1);
    } finally {
      setActingId(null);
    }
  };

  const reject = async (id: string) => {
    if (actingId) return;
    setActingId(id);
    try {
      if (isApiRequestId(id)) {
        const result = await rejectApiChangeRequest(id, rejectionComment.trim() || "Rejected by admin");
        if (!result.ok) {
          dispatch(addNotification({
            type: "error",
            message: result.detail ?? "Failed to reject request.",
          }));
          return;
        }
        dispatch(addNotification({ type: "success", message: "Request rejected." }));
      } else {
        reviewChangeRequest({ requestId: id, reviewer: user?.name ?? "Admin", status: "rejected", rejectionComment });
        dispatch(addNotification({ type: "success", message: "Request rejected." }));
      }
      setRejectingId(null);
      setRejectionComment("");
      setRefreshTick((v) => v + 1);
    } finally {
      setActingId(null);
    }
  };

  return (
    <div className="portal-page admin-dashboard">
      {/* Header */}
      <div className="rounded-xl border border-border bg-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-foreground">Profile Requests</h2>
            <p className="text-sm text-muted-foreground mt-0.5">
              {activeTab === "audit"
                ? "Employee-module audit trail — who, what, when, where, changes, and outcome."
                : "Review and approve employee-submitted profile update requests."}
            </p>
          </div>
          {activeTab === "requests" ? (
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-amber-50 border border-amber-200 text-amber-700 text-xs font-bold px-3 py-1">
                {counts.pending} Pending
              </span>
              <span className="rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold px-3 py-1">
                {counts.approved} Approved
              </span>
              <span className="rounded-full bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold px-3 py-1">
                {counts.rejected} Rejected
              </span>
            </div>
          ) : null}
        </div>

        {(canManageRequests || canViewAudit) ? (
          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border pt-4">
            {canManageRequests ? (
              <button
                type="button"
                onClick={() => setActiveTab("requests")}
                className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-4 text-sm font-semibold transition-colors ${
                  activeTab === "requests"
                    ? "bg-foreground border-foreground text-primary-foreground"
                    : "border-border text-muted-foreground hover:text-foreground hover:bg-secondary"
                }`}
              >
                <FileText className="h-3.5 w-3.5" />
                Requests
              </button>
            ) : null}
            {canViewAudit ? (
              <button
                type="button"
                onClick={() => setActiveTab("audit")}
                className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-4 text-sm font-semibold transition-colors ${
                  activeTab === "audit"
                    ? "bg-foreground border-foreground text-primary-foreground"
                    : "border-border text-muted-foreground hover:text-foreground hover:bg-secondary"
                }`}
              >
                <ScrollText className="h-3.5 w-3.5" />
                Audit Logs
              </button>
            ) : null}
          </div>
        ) : null}

        {activeTab === "requests" ? (
        <>
        {/* Filter tabs + date range */}
        <div className="flex flex-wrap items-center justify-between gap-3 mt-4 border-t border-border pt-4">
          <div className="flex flex-wrap items-center gap-2">
            {(["all", "pending", "approved", "rejected"] as const).map((status) => (
              <button
                key={status}
                onClick={() => setStatusFilter(status)}
                className={`h-9 px-4 rounded-lg text-sm font-semibold border transition-colors capitalize ${statusFilter === status
                  ? "bg-foreground border-foreground text-primary-foreground"
                  : "border-border text-muted-foreground hover:text-foreground hover:bg-secondary"
                  }`}
              >
                {status} ({counts[status as keyof typeof counts] ?? counts.all})
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search employee, code, or section"
                className="h-9 w-56 rounded-lg border border-border bg-background pl-8 pr-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
              />
            </div>
            <div className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
              <Building2 className="h-3.5 w-3.5" />
              <label htmlFor="department-filter">Department</label>
            </div>
            <select
              id="department-filter"
              value={departmentFilter}
              onChange={(e) => setDepartmentFilter(e.target.value)}
              className="h-9 min-w-[160px] rounded-lg border border-border bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
            >
              <option value="all">All Departments</option>
              {departmentOptions.map((dept) => (
                <option key={dept} value={dept}>
                  {dept}
                </option>
              ))}
            </select>

            <div className="hidden sm:block w-px h-6 bg-border mx-1" />

            <div className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
              <Calendar className="h-3.5 w-3.5" />
              <span>From</span>
            </div>
            <input
              type="date"
              value={dateFrom}
              max={dateTo || undefined}
              onChange={(e) => setDateFrom(e.target.value)}
              className="h-9 rounded-lg border border-border bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
            />
            <span className="text-xs font-semibold text-muted-foreground">To</span>
            <input
              type="date"
              value={dateTo}
              min={dateFrom || undefined}
              onChange={(e) => setDateTo(e.target.value)}
              className="h-9 rounded-lg border border-border bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
            />
            {hasActiveFilters && (
              <button
                type="button"
                onClick={() => {
                  setDateFrom("");
                  setDateTo("");
                  setDepartmentFilter("all");
                  setSearch("");
                }}
                className="h-9 px-3 rounded-lg border border-border text-xs font-bold text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors"
              >
                Reset filters
              </button>
            )}
          </div>
        </div>
        </>
        ) : null}
      </div>

      {activeTab === "audit" ? (
        <ProfileRequestAuditLogsPanel embedded />
      ) : (
        <>
      {/* Empty state */}
      {!loadingRequests && requests.length === 0 && (
        <div className="rounded-xl border border-dashed border-border bg-card p-12 text-center">
          <FileText className="h-10 w-10 mx-auto text-muted-foreground/40 mb-3" />
          <p className="text-sm font-semibold text-foreground">No requests found</p>
          <p className="text-xs text-muted-foreground mt-1">
            {hasActiveFilters
              ? "No profile change requests match the selected status, department, or date range."
              : "No profile change requests match the selected filter."}
          </p>
        </div>
      )}

      {loadingRequests && requests.length === 0 && (
        <div className="rounded-xl border border-border bg-card p-12 text-center">
          <p className="text-sm text-muted-foreground">Loading profile change requests…</p>
        </div>
      )}

      {/* Request groups (one card per employee) */}
      <div className="space-y-3">
        {employeeGroups.map((group) => {
          const collapsed = collapsedGroups.has(group.key);
          return (
            <div key={group.key} className="rounded-xl border border-border bg-card overflow-hidden shadow-sm">
              {/* Employee group header */}
              <button
                type="button"
                onClick={() =>
                  setCollapsedGroups((prev) => {
                    const next = new Set(prev);
                    if (next.has(group.key)) next.delete(group.key);
                    else next.add(group.key);
                    return next;
                  })
                }
                className="flex w-full items-center gap-3 px-4 py-3.5 bg-secondary/30 hover:bg-secondary/50 transition-colors text-left"
              >
                {collapsed ? (
                  <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
                ) : (
                  <ChevronDown className="h-4 w-4 text-muted-foreground shrink-0" />
                )}
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-foreground text-[11px] font-bold text-primary-foreground">
                  {initialsOf(group.name)}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-foreground truncate">{group.name}</p>
                  <p className="text-[11px] text-muted-foreground truncate">
                    {group.code}
                    {group.department ? ` • ${group.department}` : ""}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {group.pendingCount > 0 && (
                    <span className="rounded-full bg-amber-50 border border-amber-200 text-amber-700 text-[10px] font-bold px-2.5 py-1">
                      {group.pendingCount} pending
                    </span>
                  )}
                  <span className="rounded-full bg-secondary border border-border text-muted-foreground text-[10px] font-bold px-2.5 py-1">
                    {group.items.length} total
                  </span>
                </div>
              </button>

              {/* Requests for this employee */}
              {!collapsed && (
                <div className="divide-y divide-border border-t border-border">
                  {group.items.map((request) => (
                    <RequestCard
                      key={request.id}
                      nested
                      request={request}
                      employeeName={group.name}
                      isExpanded={expandedId === request.id}
                      onToggle={() => setExpandedId(expandedId === request.id ? null : request.id)}
                      onApprove={() => approve(request.id)}
                      rejectingId={rejectingId}
                      setRejectingId={setRejectingId}
                      rejectionComment={rejectionComment}
                      setRejectionComment={setRejectionComment}
                      onConfirmReject={() => reject(request.id)}
                      actingId={actingId}
                    />
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
        </>
      )}
    </div>
  );
}
