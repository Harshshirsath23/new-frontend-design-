import { Paperclip, Eye, Download, Trash2 } from "lucide-react";
import { downloadMediaFile, resolveMediaUrl } from "@api/apiBase";
import { validateDocumentFileSize, MAX_DOCUMENT_MB } from "@/app/utils/documentUpload";

interface UploadFieldProps {
  label: string;
  fileName?: string;
  dataUrl?: string;
  editing: boolean;
  onFileChange?: (fileName: string, dataUrl: string, file?: File) => void;
  onRemove?: () => void;
  accept?: string;
}

function fileNameFromUrl(dataUrl: string): string {
  const clean = dataUrl.split("?")[0].split("#")[0];
  const tail = clean.split("/").filter(Boolean).pop();
  return tail ? decodeURIComponent(tail) : "Uploaded document";
}

export function UploadField({ label, fileName, dataUrl, editing, onFileChange, onRemove, accept }: UploadFieldProps) {
  const resolvedFileName =
    fileName?.trim() || (dataUrl?.trim() ? fileNameFromUrl(dataUrl) : "");
  const resolvedDocumentUrl = dataUrl?.trim() ? resolveMediaUrl(dataUrl) : "";

  const handleView = () => {
    if (!resolvedDocumentUrl) {
      if (resolvedFileName) {
        alert("Viewing functionality is limited for mock files without data. Try uploading a new file.");
      }
      return;
    }

    const isWord =
      resolvedFileName.toLowerCase().endsWith(".doc") ||
      resolvedFileName.toLowerCase().endsWith(".docx");
    if (isWord) {
      void handleDownload();
      return;
    }

    if (
      resolvedDocumentUrl.startsWith("http://") ||
      resolvedDocumentUrl.startsWith("https://") ||
      resolvedDocumentUrl.startsWith("/")
    ) {
      window.open(resolvedDocumentUrl, "_blank", "noopener,noreferrer");
      return;
    }

    try {
      const parts = resolvedDocumentUrl.split(",");
      if (parts.length < 2) throw new Error("Invalid data URL");
      const byteString = atob(parts[1]);
      const mimeString = parts[0].split(":")[1].split(";")[0];
      const ab = new ArrayBuffer(byteString.length);
      const ia = new Uint8Array(ab);
      for (let i = 0; i < byteString.length; i++) {
        ia[i] = byteString.charCodeAt(i);
      }
      const blob = new Blob([ab], { type: mimeString });
      const url = URL.createObjectURL(blob);
      window.open(url, "_blank", "noopener,noreferrer");
    } catch (e) {
      console.error("Preview failed:", e);
      window.open(resolvedDocumentUrl, "_blank", "noopener,noreferrer");
    }
  };

  const handleDownload = async () => {
    if (!resolvedDocumentUrl) {
      if (resolvedFileName) {
        alert("Download functionality is limited for mock files without data. Try uploading a new file.");
      }
      return;
    }

    try {
      await downloadMediaFile(resolvedDocumentUrl, resolvedFileName || "document");
    } catch (error) {
      console.error("Download failed:", error);
      alert("Could not download the file. Please try again.");
    }
  };

  if (!editing) {
    return (
      <div className="space-y-1.5">
        <span className="block text-[11px] font-semibold text-muted-foreground tracking-wide">{label}</span>
        <div className="rounded-lg border border-border bg-secondary/30 px-3 py-2 text-sm font-medium text-foreground min-h-[2.5rem] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 overflow-hidden">
            <Paperclip className="w-4 h-4 text-muted-foreground flex-shrink-0" />
            <span className="truncate">{resolvedFileName || "—"}</span>
          </div>
          {resolvedFileName && resolvedDocumentUrl ? (
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handleView}
                className="p-1.5 hover:bg-secondary rounded-md transition-colors text-muted-foreground hover:text-foreground"
                title="View"
              >
                <Eye className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => void handleDownload()}
                className="p-1.5 hover:bg-secondary rounded-md transition-colors text-muted-foreground hover:text-foreground"
                title="Download"
              >
                <Download className="w-4 h-4" />
              </button>
              {onRemove ? (
                <button
                  type="button"
                  onClick={onRemove}
                  className="p-1.5 hover:bg-destructive/10 rounded-md transition-colors text-muted-foreground hover:text-destructive"
                  title="Remove"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              ) : null}
            </div>
          ) : resolvedFileName && onRemove ? (
            <button
              type="button"
              onClick={onRemove}
              className="p-1.5 hover:bg-destructive/10 rounded-md transition-colors text-muted-foreground hover:text-destructive"
              title="Remove"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          ) : null}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-1.5">
      <span className="block text-[11px] font-semibold text-muted-foreground tracking-wide">{label}</span>
      <div className="flex flex-col gap-2">
        <label className="cursor-pointer w-fit">
          <span className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-dashed border-border bg-secondary/20 text-xs font-semibold hover:bg-secondary/40 transition-colors">
            <Paperclip className="w-3.5 h-3.5" />
            Choose file
          </span>
          <input
            type="file"
            accept={accept}
            className="sr-only"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) {
                const sizeError = validateDocumentFileSize(f);
                if (sizeError) {
                  alert(sizeError);
                  e.target.value = "";
                  return;
                }
                const reader = new FileReader();
                reader.onload = () => {
                  onFileChange?.(f.name, String(reader.result || ""), f);
                };
                reader.readAsDataURL(f);
              }
            }}
          />
        </label>
        <p className="text-[11px] text-muted-foreground">Maximum file size: {MAX_DOCUMENT_MB} MB</p>
        {resolvedFileName ? (
          <div className="flex items-center gap-3 px-1">
            <span className="text-xs text-muted-foreground truncate max-w-[200px]">{resolvedFileName}</span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handleView}
                className="p-1 hover:bg-secondary rounded transition-colors text-muted-foreground hover:text-foreground"
                title="View"
              >
                <Eye className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => void handleDownload()}
                className="p-1 hover:bg-secondary rounded transition-colors text-muted-foreground hover:text-foreground"
                title="Download"
              >
                <Download className="w-3.5 h-3.5" />
              </button>
              {onRemove ? (
                <button
                  type="button"
                  onClick={onRemove}
                  className="p-1 hover:bg-destructive/10 rounded transition-colors text-muted-foreground hover:text-destructive"
                  title="Remove"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              ) : null}
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
