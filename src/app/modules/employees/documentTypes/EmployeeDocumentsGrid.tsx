import { useCallback, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import {
  Download,
  Eye,
  FileCheck2,
  FileText,
  Landmark,
  LayoutGrid,
  LayoutList,
  Pencil,
  ShieldCheck,
  Trash,
  Trash2,
  UploadCloud,
  X,
} from "lucide-react";
import type { EmployeeDocumentMeta } from "../../../components/employees/mockData";
import type { DocumentTypeConfig } from "./types";
import { fileTypesToAccept, getStorageKeys, validateFileAgainstTypes } from "./types";
import api from "../../../../api/client";
import { normalizeApiFilePath } from "../../../utils/documentUpload";
import { toast } from "sonner";

export type EmployeeDocumentsMap = Partial<Record<string, EmployeeDocumentMeta>>;
type DocumentFilter = string;

interface Props {
  documentTypes: DocumentTypeConfig[];
  docs: EmployeeDocumentsMap;
  isEditing: boolean;
  onChange: (docs: EmployeeDocumentsMap) => void;
  showTypeControls?: boolean;
  showVerificationControls?: boolean;
  /** Categories with master "Show to Employee" — shown as tabs next to Personal */
  employeeVisibleCategories?: { id: string; label: string }[];
  onEditType?: (type: DocumentTypeConfig) => void;
  onRemoveType?: (type: DocumentTypeConfig) => void;
  onUploadFile?: (file: File, documentName: string, storageKey: string, type: DocumentTypeConfig) => Promise<{ dataUrl: string; id?: string }>;
  onVerifyChange?: (type: DocumentTypeConfig, verified: boolean) => void | Promise<void>;
}

interface FrontBackPreview {
  front: EmployeeDocumentMeta | null;
  back: EmployeeDocumentMeta | null;
  docName: string;
}

function sideLabel(side: string | null): string | null {
  if (!side) return null;
  if (side === "front") return "Front Side";
  if (side === "back") return "Back Side";
  if (/^\d+$/.test(side)) return `File ${Number(side) + 1}`;
  return side;
}

function parseStorageKey(storageKey: string, typeId: string): string | null {
  if (storageKey === typeId) return null;
  return storageKey.replace(`${typeId}_`, "");
}

const BASE_DOCUMENT_FILTERS: { id: DocumentFilter; label: string; description: string }[] = [
  { id: "all", label: "All", description: "All employee documents" },
  { id: "personal", label: "Personal", description: "KYC, education, travel and personal certificates" },
];

function formatBytes(bytes?: number) {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function getPreviewKind(fileName?: string, mimeType?: string) {
  const mime = (mimeType || "").toLowerCase();
  if (mime.startsWith("image/")) return "image" as const;
  if (mime.includes("pdf")) return "pdf" as const;
  if (!fileName) return "unsupported" as const;
  if (/\.(png|jpe?g|gif|webp|bmp)$/i.test(fileName)) return "image" as const;
  if (/\.pdf$/i.test(fileName)) return "pdf" as const;
  return "unsupported" as const;
}

function guessMimeFromName(fileName?: string): string | undefined {
  if (!fileName) return undefined;
  if (/\.pdf$/i.test(fileName)) return "application/pdf";
  if (/\.png$/i.test(fileName)) return "image/png";
  if (/\.jpe?g$/i.test(fileName)) return "image/jpeg";
  if (/\.gif$/i.test(fileName)) return "image/gif";
  if (/\.webp$/i.test(fileName)) return "image/webp";
  if (/\.bmp$/i.test(fileName)) return "image/bmp";
  return undefined;
}

async function detectMimeFromBlob(blob: Blob): Promise<string | undefined> {
  if (blob.type && blob.type !== "application/octet-stream") return blob.type;
  try {
    const header = new Uint8Array(await blob.slice(0, 8).arrayBuffer());
    if (header.length >= 4 && header[0] === 0x25 && header[1] === 0x50 && header[2] === 0x44 && header[3] === 0x46) {
      return "application/pdf"; // %PDF
    }
    if (header.length >= 8 && header[0] === 0x89 && header[1] === 0x50 && header[2] === 0x4e && header[3] === 0x47) {
      return "image/png";
    }
    if (header.length >= 3 && header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff) {
      return "image/jpeg";
    }
    if (header.length >= 6) {
      const ascii = String.fromCharCode(...header.slice(0, 6));
      if (ascii.startsWith("GIF87a") || ascii.startsWith("GIF89a")) return "image/gif";
    }
  } catch {
    // ignore
  }
  return undefined;
}

export function EmployeeDocumentsGrid({
  documentTypes,
  docs,
  isEditing,
  onChange,
  showTypeControls,
  showVerificationControls,
  employeeVisibleCategories = [],
  onEditType,
  onRemoveType,
  onUploadFile,
  onVerifyChange,
}: Props) {
  const [progress, setProgress] = useState<Record<string, number>>({});
  const [err, setErr] = useState<string | null>(null);
  const [previewMeta, setPreviewMeta] = useState<EmployeeDocumentMeta | null>(null);
  const [previewKind, setPreviewKind] = useState<"image" | "pdf" | "unsupported">("unsupported");
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [frontBackPreview, setFrontBackPreview] = useState<FrontBackPreview | null>(null);
  const [activeFilter, setActiveFilter] = useState<DocumentFilter>("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [expandedRows, setExpandedRows] = useState<Record<string, boolean>>({});
  const [verifyingTypeId, setVerifyingTypeId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<"list" | "card">("list");

  const now = useMemo(() => new Date(), []);
  const [selectedSlipYear, setSelectedSlipYear] = useState<number>(now.getFullYear());
  const [selectedSlipMonth, setSelectedSlipMonth] = useState<number>(now.getMonth());

  const documentFilters = useMemo(() => {
    const fromDocs = documentTypes
      .map((t) => t.category)
      .filter((c) => c && c.toLowerCase() !== "personal" && c.toLowerCase() !== "company" && c.toLowerCase() !== "official");
    const fromMaster = employeeVisibleCategories.map((c) => c.label).filter(Boolean);
    const extras = Array.from(new Set([...fromMaster, ...fromDocs])).sort((a, b) =>
      a.localeCompare(b),
    );
    return [
      ...BASE_DOCUMENT_FILTERS,
      ...extras.map((label) => ({
        id: label.toLowerCase(),
        label,
        description: `${label} documents (view only when issued by HR)`,
      })),
    ];
  }, [documentTypes, employeeVisibleCategories]);

  const toggleRow = (id: string) => {
    setExpandedRows((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const [activeKeysState, setActiveKeysState] = useState<Record<string, string[]>>({});

  const getKeysForMultiple = useCallback((typeId: string) => {
    const activeKeys = activeKeysState[typeId] || [];
    const existing = Object.keys(docs).filter((k) => k.startsWith(`${typeId}_`));
    const hasNonNumericSuffix = existing.some((key) => {
      const suffix = key.substring(key.lastIndexOf("_") + 1);
      return !/^\\d+$/.test(suffix);
    });
    const baseKeys = hasNonNumericSuffix ? [] : [`${typeId}_0`, `${typeId}_1`, `${typeId}_2`];
    const combined = Array.from(new Set([...existing, ...activeKeys, ...baseKeys]));

    const sortBySuffix = (a: string, b: string) => {
      const suffixA = a.substring(a.lastIndexOf("_") + 1);
      const suffixB = b.substring(b.lastIndexOf("_") + 1);
      const numA = Number(suffixA);
      const numB = Number(suffixB);
      const aIsNum = !Number.isNaN(numA);
      const bIsNum = !Number.isNaN(numB);
      if (aIsNum && bIsNum) return numA - numB;
      if (aIsNum) return -1;
      if (bIsNum) return 1;
      return suffixA.localeCompare(suffixB, undefined, { numeric: true });
    };

    return combined.sort(sortBySuffix);
  }, [docs, activeKeysState]);

  const addSlot = (typeId: string) => {
    const currentKeys = getKeysForMultiple(typeId);
    const indices = currentKeys.map((k) => Number(k.split("_").pop())).filter((n) => !isNaN(n));
    const nextIdx = indices.length > 0 ? Math.max(...indices) + 1 : 0;
    const newKey = `${typeId}_${nextIdx}`;
    setActiveKeysState((prev) => ({
      ...prev,
      [typeId]: [...currentKeys, newKey],
    }));
  };

  const removeSlot = (typeId: string, storageKey: string) => {
    const updatedDocs = { ...docs };
    delete updatedDocs[storageKey];
    onChange(updatedDocs);
    const currentKeys = getKeysForMultiple(typeId);
    const updatedKeys = currentKeys.filter((k) => k !== storageKey);
    setActiveKeysState((prev) => ({
      ...prev,
      [typeId]: updatedKeys,
    }));
  };

  const handleVerifyToggle = async (type: DocumentTypeConfig, verified: boolean) => {
    if (!onVerifyChange || verifyingTypeId) return;
    setVerifyingTypeId(type.id);
    try {
      await onVerifyChange(type, verified);
    } finally {
      setVerifyingTypeId(null);
    }
  };

  const getDynamicStorageKeys = useCallback((type: DocumentTypeConfig): string[] => {
    if (type.uploadType === "multiple") {
      return getKeysForMultiple(type.id);
    }
    return getStorageKeys(type);
  }, [getKeysForMultiple]);

  const filteredDocumentTypes = useMemo(() => {
    // Always hide Company-section docs from the employee profile view
    let visible = documentTypes.filter((type) => type.category !== "Company");
    if (activeFilter !== "all") {
      visible = visible.filter((type) => type.category.toLowerCase() === activeFilter);
    }
    // Date-wise filter only (employee list / my profile)
    if (dateFrom || dateTo) {
      visible = visible.filter((type) => {
        const keys = getDynamicStorageKeys(type);
        return keys.some((key) => {
          const uploadedAt = docs[key]?.uploadedAt;
          if (!uploadedAt) return false;
          const d = String(uploadedAt).slice(0, 10);
          if (dateFrom && d < dateFrom) return false;
          if (dateTo && d > dateTo) return false;
          return true;
        });
      });
    }
    return visible;
  }, [activeFilter, dateFrom, dateTo, docs, documentTypes, getDynamicStorageKeys]);

  const filteredStorageKeys = useMemo(
    () => Array.from(new Set(filteredDocumentTypes.flatMap((type) => getDynamicStorageKeys(type)))),
    [filteredDocumentTypes, getDynamicStorageKeys]
  );
  const filteredUploadedCount = filteredDocumentTypes.reduce((count, type) => {
    const isUploaded = (key: string) => Boolean(docs[key]?.fileName || docs[key]?.dataUrl);
    if (type.uploadType === "multiple" || type.uploadType === "frontBack") {
      const prefix = `${type.id}_`;
      const hasAnyFile =
        Object.keys(docs).filter((key) => key === type.id || key.startsWith(prefix)).some(isUploaded);
      return count + (hasAnyFile ? 1 : 0);
    }
    return count + (isUploaded(type.id) ? 1 : 0);
  }, 0);
  const filteredRequiredCount = filteredDocumentTypes.filter((type) => type.mandatory).length;

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  useMemo(() => {
    const buckets = new Map<string, { category: string; types: DocumentTypeConfig[] }>();

    filteredDocumentTypes
      .slice()
      .sort((a, b) => (a.displayOrder ?? 999) - (b.displayOrder ?? 999))
      .forEach((type) => {
        const category = type.category;
        const existing = buckets.get(category);
        if (existing) {
          existing.types.push(type);
        } else {
          buckets.set(category, { category, types: [type] });
        }
      });

    return [...buckets.values()];
  }, [filteredDocumentTypes]);

  const readFile = useCallback(
    async (file: File, storageKey: string, type: DocumentTypeConfig) => {
      const e = validateFileAgainstTypes(file, type.allowedFileTypes);
      if (e) {
        setErr(e);
        return;
      }
      setErr(null);
      setProgress((p) => ({ ...p, [storageKey]: 10 }));
      
      try {
        let uploadedUrl = "";
        let docId = "";
        if (onUploadFile) {
          // Upload to server and get URL
          setProgress((p) => ({ ...p, [storageKey]: 40 }));
          const res = await onUploadFile(file, type.documentName, storageKey, type);
          uploadedUrl = res.dataUrl;
          docId = res.id || "";
        } else {
          // Fallback to Base64 (legacy behavior)
          uploadedUrl = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result || ""));
            reader.onerror = () => reject(new Error("File read error"));
            reader.readAsDataURL(file);
          });
        }

        setProgress((p) => ({ ...p, [storageKey]: 90 }));
        
        onChange({
          ...docs,
          [storageKey]: {
            ...docs[storageKey],
            fileName: file.name,
            dataUrl: uploadedUrl,
            uploadedAt: new Date().toISOString(),
            sizeBytes: file.size,
            id: docId || docs[storageKey]?.id,
          },
        });
        setProgress((p) => ({ ...p, [storageKey]: 100 }));
        setTimeout(() => setProgress((p) => ({ ...p, [storageKey]: 0 })), 600);
      } catch (error: any) {
        setErr(error.message || "Failed to upload file");
        setProgress((p) => ({ ...p, [storageKey]: 0 }));
      }
    },
    [docs, onChange, onUploadFile]
  );

  const fetchAuthenticatedFileBlob = async (url: string, fileName?: string) => {
    if (!url) throw new Error("Missing document URL");
    if (url.startsWith("data:") || url.startsWith("blob:")) {
      const res = await fetch(url);
      const blob = await res.blob();
      const detected =
        (await detectMimeFromBlob(blob)) ||
        guessMimeFromName(fileName) ||
        blob.type ||
        "application/octet-stream";
      const typed = blob.type === detected ? blob : new Blob([blob], { type: detected });
      return { blob: typed, objectUrl: URL.createObjectURL(typed), contentType: detected };
    }

    const apiPath = normalizeApiFilePath(url);
    const needsAuthFetch =
      apiPath.startsWith("/employee/") ||
      apiPath.startsWith("/admin/") ||
      apiPath.startsWith("/media/") ||
      url.includes("/api/");

    if (!needsAuthFetch) {
      throw new Error("This document has no accessible file URL");
    }

    const response = await api.get(apiPath, {
      responseType: "blob",
      maxRedirects: 0,
      validateStatus: (status) => status >= 200 && status < 300,
    });

    const headerType = String(response.headers?.["content-type"] || "").split(";")[0].trim();
    let blob: Blob = response.data;
    if (!(blob instanceof Blob) || blob.size === 0) {
      throw new Error("Empty file response");
    }
    if (headerType.includes("application/json") || headerType.includes("text/html")) {
      throw new Error("Server returned a non-file response");
    }

    const detected =
      (headerType && !headerType.includes("octet-stream") ? headerType : undefined) ||
      (await detectMimeFromBlob(blob)) ||
      guessMimeFromName(fileName) ||
      blob.type ||
      "application/octet-stream";

    if (blob.type !== detected) {
      blob = new Blob([blob], { type: detected });
    }

    return { blob, objectUrl: URL.createObjectURL(blob), contentType: detected };
  };

  const closePreview = () => {
    if (previewMeta?.dataUrl?.startsWith("blob:")) {
      URL.revokeObjectURL(previewMeta.dataUrl);
    }
    setPreviewMeta(null);
    setPreviewError(null);
    setPreviewLoading(false);
    setPreviewKind("unsupported");
  };

  const download = async (meta: EmployeeDocumentMeta) => {
    if (!meta.dataUrl || !meta.fileName) return;
    try {
      // Prefer the authenticated API download endpoint when we have a document id.
      const sourceUrl =
        meta.id && !meta.dataUrl.startsWith("blob:") && !meta.dataUrl.startsWith("data:")
          ? `${normalizeApiFilePath(meta.dataUrl).split("?")[0]}?download=1`
          : meta.dataUrl;
      const { objectUrl, blob } = await fetchAuthenticatedFileBlob(sourceUrl, meta.fileName);
      const a = document.createElement("a");
      a.href = objectUrl;
      a.download = meta.fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      // Keep blob URLs briefly so the download can start.
      setTimeout(() => {
        if (objectUrl.startsWith("blob:") && objectUrl !== meta.dataUrl) {
          URL.revokeObjectURL(objectUrl);
        }
      }, 1500);
      if (!blob.size) toast.error("Downloaded file was empty.");
    } catch (e) {
      console.error("Failed to download file", e);
      toast.error("Unable to download document. Please try again.");
    }
  };

  const previewDocument = async (meta: EmployeeDocumentMeta) => {
    if (!meta.dataUrl || !meta.fileName) return;
    setPreviewLoading(true);
    setPreviewError(null);
    // Keep the original API URL so Download still works if preview fails.
    setPreviewMeta(meta);
    try {
      const { objectUrl, contentType } = await fetchAuthenticatedFileBlob(meta.dataUrl, meta.fileName);
      const kind = getPreviewKind(meta.fileName, contentType);
      if (kind === "unsupported") {
        URL.revokeObjectURL(objectUrl);
        await download(meta);
        setPreviewMeta(null);
        return;
      }
      setPreviewKind(kind);
      setPreviewMeta({ ...meta, dataUrl: objectUrl });
    } catch (e: any) {
      console.error("Failed to preview file", e);
      setPreviewError(e?.message || "Unable to open document. Please try again.");
      toast.error("Unable to open document. Please try again.");
    } finally {
      setPreviewLoading(false);
    }
  };

  const remove = (storageKey: string) => {
    const n = { ...docs };
    delete n[storageKey];
    onChange(n);
  };

  const downloadAll = (type: DocumentTypeConfig) => {
    const keys =
      type.id === "salarySlips"
        ? Object.keys(docs).filter((k) => k.startsWith("salarySlips_"))
        : getStorageKeys(type);
    keys.forEach((key) => {
      const meta = docs[key];
      if (meta?.fileName && meta?.dataUrl) {
        download(meta);
      }
    });
  };

  const deleteAll = (type: DocumentTypeConfig) => {
    if (!window.confirm(`Delete all files for "${type.documentName}"?`)) return;
    const keys =
      type.id === "salarySlips"
        ? Object.keys(docs).filter((k) => k.startsWith("salarySlips_"))
        : getStorageKeys(type);
    const n = { ...docs };
    keys.forEach((key) => {
      delete n[key];
    });
    onChange(n);
  };

  const PROTECTED_IDS = ["panCard", "aadhaarCard", "educationalCertificates", "salarySlips", "insuranceDocuments"];
  const isPublishedOfficial = (type: DocumentTypeConfig) =>
    String(type.id).startsWith("published_") || (Boolean(type.isSystem) && type.allowEmployeeEdit === false);

  if (!documentTypes.length) {
    return (
      <p className="py-8 text-center text-sm text-muted-foreground">
        No document types configured. Add a document type to get started.
      </p>
    );
  }

  return (
    <>
      {err ? (
        <div className="mb-4 rounded-lg border border-destructive/20 bg-destructive/10 px-4 py-3 text-sm font-medium text-destructive">
          {err}
        </div>
      ) : null}

      <div className="space-y-5">
        {/* Filter Bar — date filter on its own row above category pills */}
        <div className="rounded-2xl border border-border bg-background p-4 space-y-3">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-xs font-black uppercase tracking-widest text-muted-foreground">Document Category</p>
              <p className="mt-1 text-sm font-medium text-foreground">
                {documentFilters.find((filter) => filter.id === activeFilter)?.description || "All employee documents"}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-[10px] font-black uppercase tracking-widest text-muted-foreground">
              <label className="flex items-center gap-1.5 text-[10px] font-bold text-muted-foreground">
                From
                <input
                  type="date"
                  value={dateFrom}
                  onChange={(e) => setDateFrom(e.target.value)}
                  className="h-8 rounded-md border border-border bg-card px-2 text-[10px] font-semibold text-foreground normal-case"
                />
              </label>
              <label className="flex items-center gap-1.5 text-[10px] font-bold text-muted-foreground">
                To
                <input
                  type="date"
                  value={dateTo}
                  onChange={(e) => setDateTo(e.target.value)}
                  className="h-8 rounded-md border border-border bg-card px-2 text-[10px] font-semibold text-foreground normal-case"
                />
              </label>
              {(dateFrom || dateTo) && (
                <button
                  type="button"
                  onClick={() => {
                    setDateFrom("");
                    setDateTo("");
                  }}
                  className="text-[10px] font-bold text-rose-500 hover:underline"
                >
                  Clear dates
                </button>
              )}
              <span className="rounded-full border border-border bg-card px-3 py-1.5">
                {filteredUploadedCount}/{filteredDocumentTypes.length} Uploaded
              </span>
              <span className="rounded-full border border-amber-200 bg-amber-50 px-3 py-1.5 text-amber-700">
                {filteredRequiredCount} Required
              </span>
              <div className="flex items-center rounded-lg border border-border bg-card overflow-hidden ml-1">
                <button
                  type="button"
                  onClick={() => setViewMode("list")}
                  className={[
                    "p-1.5 transition-colors",
                    viewMode === "list"
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:text-foreground hover:bg-secondary/50",
                  ].join(" ")}
                  title="List view"
                >
                  <LayoutList className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("card")}
                  className={[
                    "p-1.5 transition-colors",
                    viewMode === "card"
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:text-foreground hover:bg-secondary/50",
                  ].join(" ")}
                  title="Card view"
                >
                  <LayoutGrid className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>

          <div className="hidden flex-wrap items-center gap-2 md:flex border-t border-border/60 pt-3">
            {documentFilters.map((filter) => {
              const active = activeFilter === filter.id;
              return (
                <button
                  key={filter.id}
                  type="button"
                  onClick={() => setActiveFilter(filter.id)}
                  className={[
                    "rounded-full border px-4 py-2 text-xs font-black uppercase tracking-widest transition-colors",
                    active
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-card text-muted-foreground hover:bg-secondary hover:text-foreground",
                  ].join(" ")}
                >
                  {filter.label}
                </button>
              );
            })}
          </div>

          <select
            value={activeFilter}
            onChange={(e) => setActiveFilter(e.target.value as DocumentFilter)}
            className="h-10 w-full rounded-lg border border-border bg-card px-3 text-xs font-black uppercase tracking-widest text-foreground md:hidden"
          >
            {documentFilters.map((filter) => (
              <option key={filter.id} value={filter.id}>
                {filter.label}
              </option>
            ))}
          </select>
        </div>

        {viewMode === "list" ? (
        /* Unified Document Table */
        <div className="overflow-hidden rounded-2xl border border-border bg-background shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead className="bg-secondary/40 border-b border-border text-xs font-black uppercase tracking-widest text-muted-foreground select-none">
                <tr>
                  <th scope="col" className="w-8 py-3.5 pl-4"></th>
                  <th scope="col" className="px-6 py-3.5">Document Name</th>
                  <th scope="col" className="px-6 py-3.5">Category</th>
                  <th scope="col" className="px-6 py-3.5">Uploaded Files</th>
                  <th scope="col" className="px-6 py-3.5 text-left">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {filteredDocumentTypes.map((type) => {
                  const typeStorageKeys = getDynamicStorageKeys(type);
                  const isExpandable = type.uploadType !== "single";
                  const isExpanded = !!expandedRows[type.id];
                  const accept = fileTypesToAccept(type.allowedFileTypes);
                  const completeCount =
                    type.id === "salarySlips"
                      ? Object.keys(docs).filter((k) => k.startsWith("salarySlips_") && docs[k]?.fileName).length
                      : typeStorageKeys.filter((key) => docs[key]?.fileName).length;
                  const singleKey = typeStorageKeys[0];
                  const singleMeta = docs[singleKey];
                  const canShowAdminVerify = Boolean(type.mandatory) && showVerificationControls;
                  const showEssVerified =
                    Boolean(type.mandatory) && Boolean(type.isVerified) && !showVerificationControls;

                  const isEmployeeEditAllowed =
                    type.allowEmployeeEdit &&
                    (showVerificationControls || !isPublishedOfficial(type)) &&
                    (type.id !== "salarySlips" || showVerificationControls);

                  return (
                    <>
                      <tr key={type.id} className="hover:bg-secondary/5 transition-colors">
                        {/* Expand toggle cell */}
                        <td className="pl-4 py-4">
                          {isExpandable && (
                            <button
                              type="button"
                              onClick={() => toggleRow(type.id)}
                              className="flex h-5 w-5 items-center justify-center rounded text-muted-foreground hover:text-foreground"
                              title={isExpanded ? "Collapse" : "Expand"}
                            >
                              <span className="text-base leading-none">{isExpanded ? "▾" : "▸"}</span>
                            </button>
                          )}
                        </td>

                        {/* Document Name */}
                        <td className="px-6 py-4">
                          <div className="flex flex-col gap-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-bold text-foreground">{type.documentName}</span>
                              {type.mandatory && (
                                <span className="rounded-full bg-rose-50 border border-rose-100 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-rose-600">
                                  Required
                                </span>
                              )}

                              {canShowAdminVerify && (
                                <label className="inline-flex items-center gap-1.5 cursor-pointer select-none ml-1">
                                  <input
                                    type="checkbox"
                                    checked={!!type.isVerified}
                                    disabled={completeCount === 0 || verifyingTypeId === type.id}
                                    onChange={(e) => handleVerifyToggle(type, e.target.checked)}
                                    className="h-3.5 w-3.5 rounded accent-emerald-600"
                                  />
                                  <span
                                    className={[
                                      "text-[10px] font-bold uppercase tracking-wider",
                                      type.isVerified ? "text-emerald-600" : "text-muted-foreground",
                                    ].join(" ")}
                                  >
                                    {type.isVerified ? "Verified" : "Verify"}
                                  </span>
                                </label>
                              )}

                              {showEssVerified && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-100 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-emerald-700">
                                  <ShieldCheck className="h-3 w-3" />
                                  Verified
                                </span>
                              )}
                            </div>
                            {!isExpandable && singleMeta?.fileName && (
                              <span className="text-[11px] text-muted-foreground mt-0.5 truncate max-w-xs font-mono">
                                📄 {singleMeta.fileName} ({formatBytes(singleMeta.sizeBytes)})
                              </span>
                            )}
                          </div>
                        </td>

                        {/* Category */}
                        <td className="px-6 py-4">
                          <span className="inline-flex items-center rounded-md bg-secondary/80 border border-border/70 px-2.5 py-0.5 text-xs font-bold text-foreground">
                            {type.category}
                          </span>
                        </td>

                        {/* Uploaded Files Count */}
                        <td className="px-6 py-4 font-mono text-xs font-semibold text-muted-foreground">
                          {type.id === "salarySlips"
                            ? `${completeCount} slip${completeCount !== 1 ? "s" : ""}`
                            : `${completeCount}/${typeStorageKeys.length} files`}
                        </td>

                        {/* Actions */}
                        <td className="px-6 py-4 text-left">
                          <div className="flex items-center justify-start gap-1.5">
                            {/* Single upload: preview + download if file exists */}
                            {!isExpandable && singleMeta?.fileName && (
                              <>
                                <button
                                  type="button"
                                  title="Preview"
                                  className="p-1.5 rounded-lg border border-border bg-card text-muted-foreground hover:text-foreground hover:bg-secondary/40 transition-colors"
                                  onClick={() => previewDocument(singleMeta)}
                                >
                                  <Eye className="h-4 w-4" />
                                </button>
                                <button
                                  type="button"
                                  title="Download"
                                  className="p-1.5 rounded-lg border border-border bg-card text-muted-foreground hover:text-foreground hover:bg-secondary/40 transition-colors"
                                  onClick={() => download(singleMeta)}
                                >
                                  <Download className="h-4 w-4" />
                                </button>
                              </>
                            )}

                            {/* Front/Back: side-by-side preview button */}
                            {type.uploadType === "frontBack" && completeCount > 0 && (
                              <button
                                type="button"
                                title="View side-by-side"
                                className="p-1.5 rounded-lg border border-border bg-card text-muted-foreground hover:text-foreground hover:bg-secondary/40 transition-colors"
                                onClick={async () => {
                                  const frontMeta = docs[`${type.id}_front`];
                                  const backMeta = docs[`${type.id}_back`];
                                  try {
                                    const front = frontMeta?.dataUrl
                                      ? {
                                          ...frontMeta,
                                          dataUrl: (await fetchAuthenticatedFileBlob(frontMeta.dataUrl, frontMeta.fileName)).objectUrl,
                                        }
                                      : null;
                                    const back = backMeta?.dataUrl
                                      ? {
                                          ...backMeta,
                                          dataUrl: (await fetchAuthenticatedFileBlob(backMeta.dataUrl, backMeta.fileName)).objectUrl,
                                        }
                                      : null;
                                    setFrontBackPreview({
                                      front,
                                      back,
                                      docName: type.documentName,
                                    });
                                  } catch (e) {
                                    console.error(e);
                                    toast.error("Unable to open document. Please try again.");
                                  }
                                }}
                              >
                                <Eye className="h-4 w-4" />
                              </button>
                            )}

                            {/* Edit Document Settings */}
                            {((showTypeControls || !PROTECTED_IDS.includes(type.id)) && onEditType && !isPublishedOfficial(type) && (showVerificationControls || !isPublishedOfficial(type))) && (
                              <button
                                type="button"
                                title="Edit Document Settings"
                                className="p-1.5 rounded-lg border border-border bg-card text-muted-foreground hover:text-foreground hover:bg-secondary/40 transition-colors"
                                onClick={() => onEditType?.(type)}
                              >
                                <Pencil className="h-4 w-4" />
                              </button>
                            )}

                            {/* Single upload: upload / replace button — hidden for company-issued docs */}
                            {!isExpandable && isEditing && isEmployeeEditAllowed && (
                              <label className="cursor-pointer">
                                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-dashed border-border bg-card text-xs font-bold text-muted-foreground hover:bg-secondary/50 hover:text-foreground transition-all">
                                  <UploadCloud className="h-3.5 w-3.5" />
                                  {singleMeta ? "Replace" : "Upload"}
                                </span>
                                <input
                                  type="file"
                                  accept={accept}
                                  className="hidden"
                                  onChange={(e) => {
                                    const f = e.target.files?.[0];
                                    if (f) readFile(f, singleKey, type);
                                    e.target.value = "";
                                  }}
                                />
                              </label>
                            )}

                            {/* Expandable: Edit Files / Collapse toggle — hidden for company-issued docs */}
                            {isExpandable && isEditing && isEmployeeEditAllowed && (
                              <button
                                type="button"
                                onClick={() => toggleRow(type.id)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-border bg-card text-xs font-bold text-muted-foreground hover:bg-secondary/55 hover:text-foreground transition-all"
                              >
                                {isExpanded ? "Collapse" : "Edit Files"}
                              </button>
                            )}

                            {/* Expandable: Download All */}
                            {isExpandable && completeCount > 0 && (
                              <button
                                type="button"
                                title="Download all files"
                                className="p-1.5 rounded-lg border border-border bg-card text-muted-foreground hover:text-foreground hover:bg-secondary/40 transition-colors"
                                onClick={() => downloadAll(type)}
                              >
                                <Download className="h-4 w-4" />
                              </button>
                            )}

                            {/* Single: Delete — hidden for company-issued docs */}
                            {!isExpandable && singleMeta && isEditing && isEmployeeEditAllowed && (
                              <button
                                type="button"
                                title="Delete file"
                                className="p-1.5 rounded-lg border border-destructive/20 bg-card text-destructive hover:bg-destructive/10 transition-colors"
                                onClick={() => remove(singleKey)}
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            )}

                            {/* Expandable: Delete All — hidden for company-issued docs */}
                            {isExpandable && completeCount > 0 && isEditing && isEmployeeEditAllowed && (
                              <button
                                type="button"
                                title="Delete all files"
                                className="p-1.5 rounded-lg border border-destructive/20 bg-card text-destructive hover:bg-destructive/10 transition-colors"
                                onClick={() => deleteAll(type)}
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            )}

                            {/* Delete Document Type (Only for Expandable types, to avoid duplicate trash icons on single docs) */}
                            {isExpandable && (!PROTECTED_IDS.includes(type.id) || !isPublishedOfficial(type)) && onRemoveType && !isPublishedOfficial(type) && (showVerificationControls || !isPublishedOfficial(type)) && (
                              <button
                                type="button"
                                title="Delete Document Type"
                                className="p-1.5 rounded-lg border border-destructive/20 bg-card text-destructive hover:bg-destructive/10 transition-colors"
                                onClick={() => onRemoveType?.(type)}
                              >
                                <Trash className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>

                      {/* Expandable Sub-Rows */}
                      {isExpandable && isExpanded && (
                        <tr key={`${type.id}-expanded`}>
                          {type.id === "salarySlips" ? (
                            <td colSpan={5} className="bg-secondary/10 px-6 py-4 border-t border-b border-border/40">
                              <div className="rounded-xl border border-border/80 bg-background overflow-hidden shadow-inner p-4">
                                {/* Month-wise filter */}
                                <div className="flex flex-wrap items-center gap-4 mb-4 pb-4 border-b border-border/60">
                                  <div className="flex flex-col gap-1">
                                    <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">
                                      Select Year
                                    </label>
                                    <select
                                      value={selectedSlipYear}
                                      onChange={(e) => setSelectedSlipYear(Number(e.target.value))}
                                      className="h-9 rounded-lg border border-border bg-card px-3 text-xs font-bold text-foreground"
                                    >
                                      {[0, 1, 2, 3, 4].map((offset) => {
                                        const y = now.getFullYear() - offset;
                                        return (
                                          <option key={y} value={y}>
                                            {y}
                                          </option>
                                        );
                                      })}
                                    </select>
                                  </div>

                                  <div className="flex flex-col gap-1">
                                    <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">
                                      Select Month
                                    </label>
                                    <select
                                      value={selectedSlipMonth}
                                      onChange={(e) => setSelectedSlipMonth(Number(e.target.value))}
                                      className="h-9 rounded-lg border border-border bg-card px-3 text-xs font-bold text-foreground"
                                    >
                                      {[
                                        "January", "February", "March", "April", "May", "June",
                                        "July", "August", "September", "October", "November", "December",
                                      ].map((m, idx) => (
                                        <option key={idx} value={idx}>
                                          {m}
                                        </option>
                                      ))}
                                    </select>
                                  </div>

                                  <div className="ml-auto text-xs font-semibold text-muted-foreground">
                                    Total Slips Uploaded:{" "}
                                    <span className="font-black text-foreground">{completeCount}</span>
                                  </div>
                                </div>

                                {/* Selected month slip */}
                                {(() => {
                                  const key = `salarySlips_${selectedSlipYear}-${String(selectedSlipMonth + 1).padStart(2, "0")}`;
                                  const meta = docs[key];
                                  const pct = progress[key] || 0;
                                  const monthName = [
                                    "January", "February", "March", "April", "May", "June",
                                    "July", "August", "September", "October", "November", "December",
                                  ][selectedSlipMonth];

                                  return (
                                    <div className="flex flex-col gap-3">
                                      <div className="flex items-center justify-between">
                                        <h4 className="text-xs font-bold text-foreground">
                                          Salary Slip for {monthName} {selectedSlipYear}
                                        </h4>
                                      </div>

                                      {meta?.fileName ? (
                                        <div className="flex items-center justify-between gap-2 rounded-xl border border-border bg-secondary/20 p-3">
                                          <div className="flex min-w-0 items-center gap-2">
                                            <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600">
                                              <FileCheck2 className="h-4 w-4" />
                                            </div>
                                            <div className="min-w-0">
                                              <p className="truncate text-xs font-bold text-foreground font-mono">
                                                {meta.fileName}
                                              </p>
                                              <p className="text-[10px] font-medium text-muted-foreground">
                                                Uploaded · {formatBytes(meta.sizeBytes)}
                                              </p>
                                            </div>
                                          </div>
                                          <div className="flex flex-shrink-0 items-center gap-1.5">
                                            <button
                                              type="button"
                                              title="Preview"
                                              className="p-1.5 rounded-lg border border-border bg-card text-muted-foreground hover:text-foreground hover:bg-secondary/40 transition-colors"
                                              onClick={() => previewDocument(meta)}
                                            >
                                              <Eye className="h-4 w-4" />
                                            </button>
                                            <button
                                              type="button"
                                              title="Download"
                                              className="p-1.5 rounded-lg border border-border bg-card text-muted-foreground hover:text-foreground hover:bg-secondary/40 transition-colors"
                                              onClick={() => download(meta)}
                                            >
                                              <Download className="h-4 w-4" />
                                            </button>
                                            {isEditing && (
                                              <button
                                                type="button"
                                                title="Delete"
                                                className="p-1.5 rounded-lg border border-destructive/20 bg-card text-destructive hover:bg-destructive/10 transition-colors"
                                                onClick={() => remove(key)}
                                              >
                                                <Trash2 className="h-4 w-4" />
                                              </button>
                                            )}
                                          </div>
                                        </div>
                                      ) : (
                                        <div className="rounded-xl border border-dashed border-border bg-secondary/5 p-4 text-center">
                                          <span className="text-xs text-muted-foreground italic">
                                            No slip uploaded for this month
                                          </span>
                                        </div>
                                      )}

                                      {pct > 0 && pct < 100 && (
                                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                                          <div
                                            className="h-full bg-primary transition-all duration-300"
                                            style={{ width: `${pct}%` }}
                                          />
                                        </div>
                                      )}

                                      {isEditing && (
                                        <label className="cursor-pointer mt-1">
                                          <span className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-dashed border-border bg-card text-xs font-bold text-muted-foreground hover:bg-secondary/50 hover:text-foreground transition-all w-full">
                                            <UploadCloud className="h-4 w-4" />
                                            {meta ? "Replace Slip" : "Upload Salary Slip"}
                                          </span>
                                          <input
                                            type="file"
                                            accept={accept}
                                            className="hidden"
                                            onChange={(e) => {
                                              const f = e.target.files?.[0];
                                              if (f) readFile(f, key, type);
                                              e.target.value = "";
                                            }}
                                          />
                                        </label>
                                      )}
                                    </div>
                                  );
                                })()}
                              </div>
                            </td>
                          ) : (
                            <td colSpan={5} className="bg-secondary/10 px-6 py-4 border-t border-b border-border/40">
                              <div className="rounded-xl border border-border/80 bg-background overflow-hidden shadow-inner">
                                <table className="w-full border-collapse text-left text-xs">
                                  <thead>
                                    <tr className="bg-secondary/20 border-b border-border/70 text-[10px] font-black uppercase tracking-wider text-muted-foreground select-none">
                                      <th className="px-4 py-2.5 w-1/4">Side / File Slot</th>
                                      <th className="px-4 py-2.5 w-2/5">File Details</th>
                                      <th className="px-4 py-2.5 text-right pr-4">Actions</th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-border/50">
                                    {typeStorageKeys.map((storageKey) => {
                                      const side = parseStorageKey(storageKey, type.id);
                                      const meta = docs[storageKey];
                                      const pct = progress[storageKey] || 0;
                                      const sideTitle = sideLabel(side);

                                      return (
                                        <tr key={storageKey} className="hover:bg-secondary/5 transition-colors">
                                          <td className="px-4 py-3 font-semibold text-foreground">
                                            {sideTitle || "File Slot"}
                                          </td>

                                          <td className="px-4 py-3">
                                            {meta?.fileName ? (
                                              <div className="flex flex-col min-w-0">
                                                <span className="font-bold text-foreground truncate max-w-sm font-mono">
                                                  {meta.fileName}
                                                </span>
                                                <span className="text-[10px] text-muted-foreground mt-0.5">
                                                  Size: {formatBytes(meta.sizeBytes)}
                                                </span>
                                              </div>
                                            ) : (
                                              <span className="text-muted-foreground italic font-medium">
                                                No file uploaded
                                              </span>
                                            )}
                                            {pct > 0 && pct < 100 && (
                                              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                                                <div
                                                  className="h-full bg-primary transition-all duration-300"
                                                  style={{ width: `${pct}%` }}
                                                />
                                              </div>
                                            )}
                                          </td>

                                          <td className="px-4 py-3 text-right pr-4">
                                            <div className="flex items-center justify-end gap-1.5">
                                              {meta?.fileName && (
                                                <>
                                                  <button
                                                    type="button"
                                                    title="Preview"
                                                    className="p-1 rounded border border-border bg-card text-muted-foreground hover:text-foreground hover:bg-secondary/40 transition-colors"
                                                    onClick={() => previewDocument(meta)}
                                                  >
                                                    <Eye className="h-3.5 w-3.5" />
                                                  </button>
                                                  <button
                                                    type="button"
                                                    title="Download"
                                                    className="p-1 rounded border border-border bg-card text-muted-foreground hover:text-foreground hover:bg-secondary/40 transition-colors"
                                                    onClick={() => download(meta)}
                                                  >
                                                    <Download className="h-3.5 w-3.5" />
                                                  </button>
                                                </>
                                              )}

                                              {isEditing && isEmployeeEditAllowed && (
                                                <label className="cursor-pointer">
                                                  <span className="inline-flex items-center gap-1 px-2 py-1 rounded border border-dashed border-border bg-card text-[10px] font-bold text-muted-foreground hover:bg-secondary/50 hover:text-foreground transition-all">
                                                    <UploadCloud className="h-3 w-3" />
                                                    {meta ? "Replace" : "Upload"}
                                                  </span>
                                                  <input
                                                    type="file"
                                                    accept={accept}
                                                    className="hidden"
                                                    onChange={(e) => {
                                                      const f = e.target.files?.[0];
                                                      if (f) readFile(f, storageKey, type);
                                                      e.target.value = "";
                                                    }}
                                                  />
                                                </label>
                                              )}

                                              {isEditing && isEmployeeEditAllowed && (type.uploadType === "multiple" || meta) && (
                                                <button
                                                  type="button"
                                                  title={
                                                    type.uploadType === "multiple" ? "Delete slot" : "Delete file"
                                                  }
                                                  className="p-1 rounded border border-destructive/20 bg-card text-destructive hover:bg-destructive/10 transition-colors"
                                                  onClick={() => {
                                                    if (type.uploadType === "multiple") {
                                                      removeSlot(type.id, storageKey);
                                                    } else {
                                                      remove(storageKey);
                                                    }
                                                  }}
                                                >
                                                  <Trash2 className="h-3.5 w-3.5" />
                                                </button>
                                              )}
                                            </div>
                                          </td>
                                        </tr>
                                      );
                                    })}
                                  </tbody>
                                </table>
                                {type.uploadType === "multiple" && isEditing && isEmployeeEditAllowed && (
                                  <div className="px-4 py-2.5 border-t border-border/50 bg-secondary/5">
                                    <button
                                      type="button"
                                      onClick={() => addSlot(type.id)}
                                      className="inline-flex items-center gap-1.5 text-[11px] font-bold text-primary hover:underline"
                                    >
                                      <span className="text-base leading-none">+</span> Add Document
                                    </button>
                                  </div>
                                )}
                              </div>
                            </td>
                          )}
                        </tr>
                      )}
                    </>
                  );
                })}

                {filteredDocumentTypes.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-sm font-semibold text-muted-foreground">
                      No documents found in this category
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
        ) : (
          /* Card View */
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredDocumentTypes.map((type) => {
              const typeStorageKeys = getDynamicStorageKeys(type);
              const isExpandable = type.uploadType !== "single";
              const accept = fileTypesToAccept(type.allowedFileTypes);
              const completeCount =
                type.id === "salarySlips"
                  ? Object.keys(docs).filter((k) => k.startsWith("salarySlips_") && docs[k]?.fileName).length
                  : typeStorageKeys.filter((key) => docs[key]?.fileName).length;
              const singleKey = typeStorageKeys[0];
              const singleMeta = docs[singleKey];
              const canShowAdminVerify = Boolean(type.mandatory) && showVerificationControls;
              const showEssVerified =
                Boolean(type.mandatory) && Boolean(type.isVerified) && !showVerificationControls;

              const isEmployeeEditAllowed = type.allowEmployeeEdit && (showVerificationControls || !isPublishedOfficial(type));

              return (
                <div
                  key={type.id}
                  className="group relative flex flex-col rounded-xl border border-border bg-card p-4 hover:shadow-md hover:border-primary/20 transition-all duration-200"
                >
                  {/* Top: icon + badges */}
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                      <FileText className="h-5 w-5" />
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 justify-end">
                      {type.mandatory && (
                        <span className="rounded-full bg-rose-50 border border-rose-100 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-rose-600">
                          Required
                        </span>
                      )}
                      {showEssVerified && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-100 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-emerald-700">
                          <ShieldCheck className="h-3 w-3" />
                          Verified
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Document name */}
                  <h4 className="font-bold text-sm text-foreground truncate" title={type.documentName}>
                    {type.documentName}
                  </h4>

                  {/* File info */}
                  <p className="mt-1 text-xs text-muted-foreground font-mono">
                    {type.id === "salarySlips"
                      ? `${completeCount} slip${completeCount !== 1 ? "s" : ""}`
                      : `${completeCount}/${typeStorageKeys.length} files`}
                    {!isExpandable && singleMeta?.sizeBytes ? ` · ${formatBytes(singleMeta.sizeBytes)}` : ""}
                  </p>

                  {/* Category + verification */}
                  <div className="mt-3 flex flex-wrap items-center gap-1.5">
                    <span className="inline-flex items-center rounded-md bg-secondary/80 border border-border/70 px-2 py-0.5 text-[10px] font-bold text-foreground">
                      {type.category}
                    </span>
                    {canShowAdminVerify && (
                      <label className="inline-flex items-center gap-1 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={!!type.isVerified}
                          disabled={completeCount === 0 || verifyingTypeId === type.id}
                          onChange={(e) => handleVerifyToggle(type, e.target.checked)}
                          className="h-3 w-3 rounded accent-emerald-600"
                        />
                        <span
                          className={[
                            "text-[9px] font-bold uppercase tracking-wider",
                            type.isVerified ? "text-emerald-600" : "text-muted-foreground",
                          ].join(" ")}
                        >
                          {type.isVerified ? "Verified" : "Verify"}
                        </span>
                      </label>
                    )}
                  </div>

                  {/* File name preview */}
                  {!isExpandable && singleMeta?.fileName && (
                    <p className="mt-2 text-[11px] text-muted-foreground truncate font-mono" title={singleMeta.fileName}>
                      📄 {singleMeta.fileName}
                    </p>
                  )}

                  {/* Upload progress */}
                  {progress[singleKey] !== undefined && progress[singleKey] < 100 && (
                    <div className="mt-3 h-1.5 w-full rounded-full bg-secondary overflow-hidden">
                      <div
                        className="h-full rounded-full bg-primary transition-all"
                        style={{ width: `${progress[singleKey]}%` }}
                      />
                    </div>
                  )}

                  {/* Actions */}
                  <div className="mt-auto pt-3 border-t border-border/60 flex items-center gap-1.5 flex-wrap" style={{ marginTop: "auto", paddingTop: "0.75rem" }}>
                    {/* Preview + Download for single uploads */}
                    {!isExpandable && singleMeta?.fileName && (
                      <>
                        <button
                          type="button"
                          title="Preview"
                          className="p-1.5 rounded-lg border border-border bg-card text-muted-foreground hover:text-foreground hover:bg-secondary/40 transition-colors"
                          onClick={() => previewDocument(singleMeta)}
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          title="Download"
                          className="p-1.5 rounded-lg border border-border bg-card text-muted-foreground hover:text-foreground hover:bg-secondary/40 transition-colors"
                          onClick={() => download(singleMeta)}
                        >
                          <Download className="h-3.5 w-3.5" />
                        </button>
                      </>
                    )}

                    {/* Front/Back preview */}
                    {type.uploadType === "frontBack" && completeCount > 0 && (
                      <button
                        type="button"
                        title="View side-by-side"
                        className="p-1.5 rounded-lg border border-border bg-card text-muted-foreground hover:text-foreground hover:bg-secondary/40 transition-colors"
                        onClick={async () => {
                          const frontMeta = docs[`${type.id}_front`];
                          const backMeta = docs[`${type.id}_back`];
                          try {
                            const front = frontMeta?.dataUrl
                              ? {
                                  ...frontMeta,
                                  dataUrl: (await fetchAuthenticatedFileBlob(frontMeta.dataUrl, frontMeta.fileName)).objectUrl,
                                }
                              : null;
                            const back = backMeta?.dataUrl
                              ? {
                                  ...backMeta,
                                  dataUrl: (await fetchAuthenticatedFileBlob(backMeta.dataUrl, backMeta.fileName)).objectUrl,
                                }
                              : null;
                            setFrontBackPreview({
                              front,
                              back,
                              docName: type.documentName,
                            });
                          } catch (e) {
                            console.error(e);
                            toast.error("Unable to open document. Please try again.");
                          }
                        }}
                      >
                        <Eye className="h-3.5 w-3.5" />
                      </button>
                    )}

                    {/* Edit settings */}
                    {((showTypeControls || !PROTECTED_IDS.includes(type.id)) && onEditType && !isPublishedOfficial(type) && (showVerificationControls || !isPublishedOfficial(type))) && (
                      <button
                        type="button"
                        title="Edit Document Settings"
                        className="p-1.5 rounded-lg border border-border bg-card text-muted-foreground hover:text-foreground hover:bg-secondary/40 transition-colors"
                        onClick={() => onEditType?.(type)}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                    )}

                    {/* Single upload */}
                    {!isExpandable && isEditing && isEmployeeEditAllowed && (
                      <label className="cursor-pointer">
                        <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-dashed border-border bg-card text-[10px] font-bold text-muted-foreground hover:bg-secondary/50 hover:text-foreground transition-all">
                          <UploadCloud className="h-3 w-3" />
                          {singleMeta ? "Replace" : "Upload"}
                        </span>
                        <input
                          type="file"
                          accept={accept}
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) readFile(f, singleKey, type);
                            e.target.value = "";
                          }}
                        />
                      </label>
                    )}

                    {/* Expandable: Edit Files toggle */}
                    {isExpandable && isEditing && isEmployeeEditAllowed && (
                      <button
                        type="button"
                        onClick={() => setViewMode("list")}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-border bg-card text-[10px] font-bold text-muted-foreground hover:bg-secondary/55 hover:text-foreground transition-all"
                      >
                        Edit Files
                      </button>
                    )}

                    {/* Download all */}
                    {isExpandable && completeCount > 0 && (
                      <button
                        type="button"
                        title="Download all files"
                        className="p-1.5 rounded-lg border border-border bg-card text-muted-foreground hover:text-foreground hover:bg-secondary/40 transition-colors"
                        onClick={() => downloadAll(type)}
                      >
                        <Download className="h-3.5 w-3.5" />
                      </button>
                    )}

                    {/* Single delete */}
                    {!isExpandable && singleMeta && isEditing && isEmployeeEditAllowed && (
                      <button
                        type="button"
                        title="Delete file"
                        className="p-1.5 rounded-lg border border-destructive/20 bg-card text-destructive hover:bg-destructive/10 transition-colors"
                        onClick={() => remove(singleKey)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}

                    {/* Delete type (Only for Expandable types, to avoid duplicate trash icons on single docs) */}
                    {isExpandable && (!PROTECTED_IDS.includes(type.id) || !isPublishedOfficial(type)) && onRemoveType && !isPublishedOfficial(type) && (showVerificationControls || !isPublishedOfficial(type)) && (
                      <button
                        type="button"
                        title="Delete Document Type"
                        className="p-1.5 rounded-lg border border-destructive/20 bg-card text-destructive hover:bg-destructive/10 transition-colors"
                        onClick={() => onRemoveType?.(type)}
                      >
                        <Trash className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
            {filteredDocumentTypes.length === 0 && (
              <div className="col-span-full py-10 text-center text-sm font-semibold text-muted-foreground">
                No documents found in this category
              </div>
            )}
          </div>
        )}
      </div>

      {/* Single document preview modal — portal avoids transform/overflow ancestors offsetting `fixed` */}
      {(previewMeta || previewLoading)
        ? createPortal(
            <div
              className="fixed inset-0 z-[200] flex items-center justify-center bg-black/55 p-4"
              onClick={closePreview}
            >
              <div
                className="flex h-[88vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-2xl"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-4">
                  <div className="min-w-0">
                    <h3 className="truncate text-sm font-black uppercase tracking-widest text-foreground">
                      Document Preview
                    </h3>
                    <p className="mt-0.5 truncate text-xs font-medium text-muted-foreground">
                      {previewMeta?.fileName || "Loading…"}
                    </p>
                  </div>
                  <div className="flex flex-shrink-0 items-center gap-2">
                    {previewMeta?.dataUrl ? (
                      <button
                        type="button"
                        title="Download"
                        className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border hover:bg-secondary"
                        onClick={() => previewMeta && download(previewMeta)}
                      >
                        <Download className="h-4 w-4" />
                      </button>
                    ) : null}
                    <button
                      type="button"
                      title="Close"
                      className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border hover:bg-secondary"
                      onClick={closePreview}
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                </div>
                <div className="min-h-0 flex-1 bg-neutral-900/95 p-4">
                  {previewLoading ? (
                    <div className="flex h-full items-center justify-center text-sm font-medium text-white/80">
                      Loading document…
                    </div>
                  ) : previewError ? (
                    <div className="flex h-full flex-col items-center justify-center gap-3 text-center">
                      <p className="text-sm font-medium text-white/90">{previewError}</p>
                      {previewMeta ? (
                        <button
                          type="button"
                          className="rounded-lg bg-white px-4 py-2 text-sm font-semibold text-neutral-900"
                          onClick={() => download(previewMeta)}
                        >
                          Download instead
                        </button>
                      ) : null}
                    </div>
                  ) : previewKind === "image" && previewMeta?.dataUrl ? (
                    <div className="flex h-full items-center justify-center overflow-auto rounded-xl bg-neutral-950">
                      <img
                        src={previewMeta.dataUrl}
                        alt={previewMeta.fileName || "Document preview"}
                        className="max-h-full max-w-full object-contain"
                      />
                    </div>
                  ) : previewKind === "pdf" && previewMeta?.dataUrl ? (
                    <object
                      data={previewMeta.dataUrl}
                      type="application/pdf"
                      title={previewMeta.fileName || "Document preview"}
                      className="h-full w-full rounded-xl border border-white/10 bg-white"
                    >
                      <iframe
                        title={previewMeta.fileName || "Document preview"}
                        src={previewMeta.dataUrl}
                        className="h-full w-full rounded-xl border-0 bg-white"
                      />
                    </object>
                  ) : (
                    <div className="flex h-full items-center justify-center text-sm text-white/80">
                      Preview unavailable
                    </div>
                  )}
                </div>
              </div>
            </div>,
            document.body
          )
        : null}

      {/* Front / Back side-by-side preview modal */}
      {frontBackPreview
        ? createPortal(
            <div
              className="fixed inset-0 z-[200] flex items-center justify-center bg-black/55 p-4"
              onClick={() => setFrontBackPreview(null)}
            >
              <div
                className="flex h-[88vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-2xl"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-4">
                  <div className="min-w-0">
                    <h3 className="truncate text-sm font-black uppercase tracking-widest text-foreground">
                      {frontBackPreview.docName}
                    </h3>
                    <p className="mt-0.5 text-xs font-medium text-muted-foreground">Front &amp; Back</p>
                  </div>
                  <button
                    type="button"
                    title="Close"
                    className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border hover:bg-secondary"
                    onClick={() => setFrontBackPreview(null)}
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <div className="min-h-0 flex-1 grid grid-cols-2 gap-4 bg-secondary/20 p-4">
                  {(["front", "back"] as const).map((side) => {
                    const meta = frontBackPreview[side];
                    return (
                      <div key={side} className="flex flex-col gap-2 overflow-hidden rounded-xl border border-border bg-background">
                        <p className="px-3 pt-3 text-[10px] font-black uppercase tracking-widest text-muted-foreground">
                          {side === "front" ? "Front Side" : "Back Side"}
                        </p>
                        {meta?.dataUrl ? (
                          getPreviewKind(meta.fileName) === "image" ? (
                            <div className="flex flex-1 items-center justify-center overflow-auto p-2">
                              <img
                                src={meta.dataUrl}
                                alt={meta.fileName || side}
                                className="max-h-full max-w-full object-contain"
                              />
                            </div>
                          ) : (
                            <iframe
                              title={meta.fileName || side}
                              src={meta.dataUrl}
                              className="h-full w-full border-0"
                            />
                          )
                        ) : (
                          <div className="flex flex-1 items-center justify-center text-xs text-muted-foreground italic">
                            No file uploaded
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>,
            document.body
          )
        : null}
    </>
  );
}