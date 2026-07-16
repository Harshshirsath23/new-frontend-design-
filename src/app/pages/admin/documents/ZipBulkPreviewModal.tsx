import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  X,
  Search,
  FileArchive,
  Loader2,
  Eye,
  AlertTriangle,
} from "lucide-react";
import { toast } from "sonner";
import documentsApi, {
  type BulkDistributionBatch,
  type BulkDistributionItem,
} from "../../../../api/documentsApi";
import { isBulkItemSelectable } from "../DocumentsUtils";

type StatusFilter = "All" | "Matched" | "Unmatched" | "Pending";

interface ZipBulkPreviewModalProps {
  batch: BulkDistributionBatch;
  publishToEmployees?: boolean;
  /** Optional file-type master labels keyed by extension (e.g. .pdf → PDF) */
  fileTypeLabels?: Record<string, string>;
  onClose: () => void;
  onUploadComplete: () => void;
}

function statusOf(item: BulkDistributionItem): string {
  return (item.status || "").toUpperCase();
}

function statusTone(status: string): string {
  const s = status.toUpperCase();
  if (s === "MATCHED") return "text-emerald-400 bg-emerald-500/10 border-emerald-500/20";
  if (s === "SUCCESS") return "text-emerald-400 bg-emerald-500/10 border-emerald-500/20";
  if (s === "UNMATCHED") return "text-rose-400 bg-rose-500/10 border-rose-500/20";
  if (s === "FAILED" || s === "DUPLICATE") return "text-rose-400 bg-rose-500/10 border-rose-500/20";
  if (s === "PENDING") return "text-amber-400 bg-amber-500/10 border-amber-500/20";
  return "text-muted-foreground bg-secondary border-border";
}

/** Filter buckets: Matched = identified employees; Unmatched; Pending = deferred. */
function matchesFilter(item: BulkDistributionItem, filter: StatusFilter): boolean {
  const s = statusOf(item);
  if (filter === "All") return true;
  if (filter === "Matched") return s === "MATCHED" || s === "SUCCESS";
  if (filter === "Unmatched") return s === "UNMATCHED" || s === "FAILED" || s === "DUPLICATE";
  if (filter === "Pending") return s === "PENDING";
  return true;
}

function extOf(filename: string): string {
  const i = filename.lastIndexOf(".");
  return i >= 0 ? filename.slice(i).toLowerCase() : "";
}

export function ZipBulkPreviewModal({
  batch,
  publishToEmployees = false,
  fileTypeLabels = {},
  onClose,
  onUploadComplete,
}: ZipBulkPreviewModalProps) {
  const items = batch.items ?? [];
  const listRef = useRef<HTMLUListElement>(null);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("All");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => {
    const initial = new Set<string>();
    items.forEach((item) => {
      const s = statusOf(item);
      if ((s === "MATCHED" || s === "PENDING") && isBulkItemSelectable(item)) {
        initial.add(item.id);
      }
    });
    return initial;
  });
  const [activeItemId, setActiveItemId] = useState<string | null>(
    items.find((i) => {
      const s = statusOf(i);
      return s === "MATCHED" || s === "PENDING";
    })?.id ?? items[0]?.id ?? null,
  );
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewMime, setPreviewMime] = useState<string>("");
  const [previewLoading, setPreviewLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [publishToggle, setPublishToggle] = useState(publishToEmployees);

  useEffect(() => {
    setPublishToggle(publishToEmployees);
  }, [publishToEmployees, batch.id]);

  const liveStats = useMemo(() => {
    let matched = 0;
    let unmatched = 0;
    let pending = 0;
    items.forEach((i) => {
      const s = statusOf(i);
      if (s === "MATCHED" || s === "SUCCESS") matched += 1;
      else if (s === "UNMATCHED" || s === "FAILED" || s === "DUPLICATE") unmatched += 1;
      else if (s === "PENDING") pending += 1;
    });
    return {
      total: items.length || batch.total_files || 0,
      matched,
      unmatched,
      pending,
      selected: selectedIds.size,
    };
  }, [batch.total_files, items, selectedIds]);

  const unsupportedSummary = useMemo(() => {
    const extCounts = new Map<string, number>();
    let count = 0;
    items.forEach((item) => {
      const reason = (item.failure_reason || "").toLowerCase();
      if (!reason.includes("unsupported")) return;
      count += 1;
      const ext = extOf(item.original_filename || "") || "unknown";
      extCounts.set(ext, (extCounts.get(ext) || 0) + 1);
    });
    if (count === 0) return null;
    const topExts = Array.from(extCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4)
      .map(([ext]) => ext);
    return { count, topExts };
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (!matchesFilter(item, statusFilter)) return false;
      if (!q) return true;
      const hay = [
        item.employee_name,
        item.employee_code,
        item.employee_code_extracted,
        item.original_filename,
        item.status,
        item.failure_reason,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [items, search, statusFilter]);

  const selectableFiltered = useMemo(
    () => filteredItems.filter(isBulkItemSelectable),
    [filteredItems],
  );

  const allFilteredSelected =
    selectableFiltered.length > 0 &&
    selectableFiltered.every((item) => selectedIds.has(item.id));

  const loadPreview = useCallback(
    async (itemId: string) => {
      setPreviewLoading(true);
      setPreviewUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return null;
      });
      try {
        const blob = await documentsApi.fetchBulkBatchItemPreview(batch.id, itemId);
        const url = URL.createObjectURL(blob);
        setPreviewUrl(url);
        setPreviewMime(blob.type || "");
      } catch (err: any) {
        toast.error(err?.message || "Failed to load file preview");
        setPreviewUrl(null);
        setPreviewMime("");
      } finally {
        setPreviewLoading(false);
      }
    },
    [batch.id],
  );

  useEffect(() => {
    if (activeItemId) void loadPreview(activeItemId);
    return () => {
      setPreviewUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return null;
      });
    };
  }, [activeItemId, loadPreview]);

  const toggleSelect = (item: BulkDistributionItem) => {
    if (!isBulkItemSelectable(item)) return;
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(item.id)) next.delete(item.id);
      else next.add(item.id);
      return next;
    });
  };

  const toggleSelectAll = (checked: boolean) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (checked) {
        selectableFiltered.forEach((item) => next.add(item.id));
      } else {
        selectableFiltered.forEach((item) => next.delete(item.id));
      }
      return next;
    });
  };

  const moveActive = (delta: number) => {
    if (filteredItems.length === 0) return;
    const idx = filteredItems.findIndex((i) => i.id === activeItemId);
    const nextIdx =
      idx < 0
        ? 0
        : Math.max(0, Math.min(filteredItems.length - 1, idx + delta));
    const next = filteredItems[nextIdx];
    if (next) {
      setActiveItemId(next.id);
      requestAnimationFrame(() => {
        const el = listRef.current?.querySelector(`[data-item-id="${next.id}"]`);
        el?.scrollIntoView({ block: "nearest" });
      });
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") {
        if (e.key === "Escape") (e.target as HTMLElement).blur();
        return;
      }
      if (e.key === "ArrowDown") {
        e.preventDefault();
        moveActive(1);
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        moveActive(-1);
      } else if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        const item = filteredItems.find((i) => i.id === activeItemId);
        if (item) toggleSelect(item);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeItemId, filteredItems, selectedIds]);

  const handleStartUpload = async () => {
    if (selectedIds.size === 0) {
      toast.error("Select at least one matched or pending file to upload");
      return;
    }
    setUploading(true);
    try {
      await documentsApi.uploadBulkBatchSelected(batch.id, {
        item_ids: Array.from(selectedIds),
        publish_to_employees: publishToggle,
      });
      toast.success(`Uploaded ${selectedIds.size} file(s) from batch "${batch.batch_name}"`);
      onUploadComplete();
      onClose();
    } catch (err: any) {
      toast.error(err?.message || "Failed to upload selected files");
    } finally {
      setUploading(false);
    }
  };

  const activeItem = items.find((i) => i.id === activeItemId) ?? null;
  const isPdf =
    previewMime.includes("pdf") ||
    (activeItem?.original_filename || "").toLowerCase().endsWith(".pdf");
  const isImage =
    previewMime.startsWith("image/") ||
    /\.(png|jpe?g|gif|webp)$/i.test(activeItem?.original_filename || "");

  const unmatchedMessage = (item: BulkDistributionItem) => {
    const s = statusOf(item);
    const reason = item.failure_reason || "";
    if (s === "UNMATCHED") {
      return reason || "No matching employee found for this file name. Use EmployeeCode.ext (e.g. EMP001.pdf).";
    }
    if (s === "FAILED" || s === "DUPLICATE") {
      if (/unsupported file type/i.test(reason)) {
        const m = reason.match(/'([^']+)'/i);
        const ext = m?.[1] || "this type";
        return `File type ${ext} is not allowed. Only PDF, DOC, DOCX, XLS, XLSX, JPG, and PNG are accepted.`;
      }
      if (s === "DUPLICATE") {
        return reason || "Duplicate file name in this ZIP — only one copy can be uploaded.";
      }
      return reason || "This file failed validation and cannot be uploaded.";
    }
    if (s === "SUCCESS") return null;
    return null;
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div
        className="bg-card border border-border w-full max-w-5xl rounded-2xl shadow-xl overflow-hidden animate-in fade-in zoom-in-95 duration-150 flex flex-col max-h-[90vh]"
        role="dialog"
        aria-modal="true"
        aria-label="ZIP bulk preview"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-border shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <FileArchive className="w-4 h-4 text-primary shrink-0" />
            <div className="min-w-0">
              <h3 className="font-bold text-foreground truncate">
                ZIP Bulk Preview — {batch.batch_name}
              </h3>
              <p className="text-[10px] text-muted-foreground mt-0.5">
                Review matches, preview files, then upload selected items
                {batch.category ? "" : " · No category (Bulk only)"}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-muted-foreground hover:text-foreground shrink-0"
            disabled={uploading}
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-6 py-3 border-b border-border bg-secondary/20 flex flex-wrap gap-2 shrink-0">
          {[
            { label: "Total", val: liveStats.total },
            { label: "Matched", val: liveStats.matched },
            { label: "Unmatched", val: liveStats.unmatched },
            { label: "Pending", val: liveStats.pending },
            { label: "Selected", val: liveStats.selected },
          ].map((s) => (
            <span
              key={s.label}
              className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full border border-border bg-card text-muted-foreground"
            >
              {s.label}: <span className="text-foreground">{s.val}</span>
            </span>
          ))}
        </div>

        {unsupportedSummary && (
          <div className="px-6 py-2.5 border-b border-amber-500/20 bg-amber-500/10 flex items-start gap-2 shrink-0">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
            <p className="text-[11px] text-amber-800 dark:text-amber-200 font-medium leading-relaxed">
              {unsupportedSummary.count} file{unsupportedSummary.count === 1 ? "" : "s"} skipped — unsupported type
              {unsupportedSummary.topExts.length > 0
                ? ` (${unsupportedSummary.topExts.join(", ")})`
                : ""}
              . Only PDF, DOC, DOCX, XLS, XLSX, JPG, and PNG are accepted. Name files as EmployeeCode.ext (e.g. EMP001.pdf).
            </p>
          </div>
        )}

        <div className="px-6 py-3 border-b border-border flex flex-wrap items-center gap-3 shrink-0">
          <div className="relative flex-1 min-w-[200px]">
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by employee, code or filename"
              className="w-full text-xs bg-background border border-border rounded-lg pl-3 pr-9 py-2 text-foreground outline-none focus:ring-1 focus:ring-primary placeholder:text-muted-foreground/70"
              aria-label="Search files"
            />
            <Search className="w-3.5 h-3.5 absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
          </div>
          <div className="flex items-center gap-1 flex-wrap" role="tablist" aria-label="Status filter">
            {(["All", "Matched", "Unmatched", "Pending"] as StatusFilter[]).map((f) => (
              <button
                key={f}
                type="button"
                role="tab"
                aria-selected={statusFilter === f}
                onClick={() => setStatusFilter(f)}
                className={`px-2.5 py-1.5 text-[10px] font-bold rounded-lg border transition-colors ${
                  statusFilter === f
                    ? "bg-primary text-primary-foreground border-transparent"
                    : "bg-card text-muted-foreground border-border hover:text-foreground"
                }`}
              >
                {f}
              </button>
            ))}
          </div>
          <label className="flex items-center gap-2 px-2.5 py-1.5 text-[10px] font-bold border border-border rounded-lg bg-card text-foreground select-none cursor-pointer shrink-0">
            <input
              type="checkbox"
              checked={allFilteredSelected}
              disabled={selectableFiltered.length === 0}
              onChange={(e) => toggleSelectAll(e.target.checked)}
              className="w-3.5 h-3.5 rounded border-border text-primary focus:ring-primary bg-secondary disabled:opacity-40"
              aria-label="Select all visible matched or pending files"
            />
            Select All
          </label>
        </div>

        <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-2">
          <div className="border-r border-border overflow-y-auto max-h-[50vh] md:max-h-none">
            {filteredItems.length === 0 ? (
              <div className="p-8 text-center text-xs text-muted-foreground">
                No files in this filter
              </div>
            ) : (
              <ul ref={listRef} className="divide-y divide-border" role="listbox">
                {filteredItems.map((item) => {
                  const selectable = isBulkItemSelectable(item);
                  const selected = selectedIds.has(item.id);
                  const active = activeItemId === item.id;
                  const err = unmatchedMessage(item);
                  const s = statusOf(item);
                  return (
                    <li
                      key={item.id}
                      data-item-id={item.id}
                      role="option"
                      aria-selected={active}
                      tabIndex={-1}
                      className={`px-4 py-3 flex items-start gap-3 cursor-pointer transition-colors outline-none ${
                        active ? "bg-primary/5 ring-1 ring-inset ring-primary/20" : "hover:bg-secondary/40"
                      }`}
                      onClick={() => setActiveItemId(item.id)}
                      onDoubleClick={() => toggleSelect(item)}
                    >
                      <input
                        type="checkbox"
                        checked={selected}
                        disabled={!selectable}
                        onChange={() => toggleSelect(item)}
                        onClick={(e) => e.stopPropagation()}
                        className="mt-0.5 w-3.5 h-3.5 rounded border-border text-primary focus:ring-primary bg-secondary cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                      />
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-foreground truncate">
                            {item.employee_name || (s === "UNMATCHED" ? "Unknown employee" : "—")}
                          </span>
                          <span
                            className={`shrink-0 text-[9px] font-bold uppercase px-1.5 py-0.5 rounded-full border ${statusTone(item.status)}`}
                          >
                            {item.status}
                          </span>
                        </div>
                        <div className="text-[10px] text-muted-foreground font-mono truncate">
                          {item.employee_code || item.employee_code_extracted || "No employee code"}
                        </div>
                        <div className="text-[10px] text-foreground/80 truncate">
                          {item.original_filename}
                        </div>
                        {err && (
                          <div className="flex items-start gap-1 text-[10px] text-rose-400">
                            <AlertTriangle className="w-3 h-3 shrink-0 mt-0.5" />
                            <span>{err}</span>
                          </div>
                        )}
                        {s === "SUCCESS" && (
                          <div className="text-[10px] text-emerald-500">Already uploaded</div>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <div className="flex flex-col min-h-[280px] bg-secondary/10">
            <div className="px-4 py-2.5 border-b border-border flex items-center gap-2 shrink-0">
              <Eye className="w-3.5 h-3.5 text-primary" />
              <span className="text-xs font-bold text-foreground truncate">
                {activeItem?.original_filename || "Select a file to preview"}
              </span>
            </div>
            <div className="flex-1 min-h-0 p-4 flex items-center justify-center">
              {previewLoading ? (
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <Loader2 className="w-4 h-4 animate-spin" /> Loading preview...
                </div>
              ) : !previewUrl ? (
                <p className="text-xs text-muted-foreground text-center px-4">
                  Preview unavailable for this file
                </p>
              ) : isPdf ? (
                <iframe
                  title="Preview"
                  src={previewUrl}
                  className="w-full h-full min-h-[320px] rounded-lg border border-border bg-background"
                />
              ) : isImage ? (
                <img
                  src={previewUrl}
                  alt="Preview"
                  className="max-w-full max-h-[360px] object-contain rounded-lg border border-border"
                />
              ) : (
                <div className="text-center space-y-2">
                  <p className="text-xs text-muted-foreground">
                    Inline preview not available for this file type
                  </p>
                  <a
                    href={previewUrl}
                    download={activeItem?.original_filename || "preview"}
                    className="inline-flex text-xs font-semibold text-primary hover:underline"
                  >
                    Download to view
                  </a>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 px-6 py-4 border-t border-border bg-secondary/15 shrink-0 flex-wrap">
          <label className="flex items-center gap-2 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={publishToggle}
              onChange={(e) => setPublishToggle(e.target.checked)}
              disabled={uploading}
              className="w-3.5 h-3.5 rounded border-border text-primary focus:ring-primary bg-secondary disabled:opacity-60"
            />
            <span className="text-xs font-semibold text-foreground">Publish to Employee</span>
          </label>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={uploading}
              className="px-4 py-2 text-xs font-semibold text-muted-foreground hover:text-foreground transition-colors disabled:opacity-60"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleStartUpload}
              disabled={uploading || selectedIds.size === 0}
              className="px-4 py-2 bg-primary text-primary-foreground text-xs font-bold rounded-lg hover:bg-primary/95 transition-all shadow-sm disabled:opacity-60 flex items-center gap-1.5"
            >
              {uploading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {uploading ? "Uploading..." : `Start Upload (${selectedIds.size})`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
