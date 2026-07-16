import { useState } from "react";
import { ExternalLink } from "lucide-react";
import { openMediaFile } from "@api/apiBase";
import { cn } from "../../ui/utils";

type LeaveDocumentViewButtonProps = {
  fileUrl: string;
  fileName: string;
  className?: string;
  variant?: "link" | "button";
};

export function LeaveDocumentViewButton({
  fileUrl,
  fileName,
  className,
  variant = "link",
}: LeaveDocumentViewButtonProps) {
  const [opening, setOpening] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleOpen = async () => {
    if (!fileUrl || opening) return;
    setOpening(true);
    setError(null);
    try {
      await openMediaFile(fileUrl, fileName);
    } catch {
      setError("Could not open this document.");
    } finally {
      setOpening(false);
    }
  };

  return (
    <div className="inline-flex flex-col items-start gap-1">
      <button
        type="button"
        disabled={opening || !fileUrl}
        onClick={() => void handleOpen()}
        className={cn(
          variant === "button"
            ? "inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-1 text-xs font-semibold hover:bg-secondary transition-colors disabled:opacity-50"
            : "inline-flex items-center gap-1 text-primary underline text-sm font-medium disabled:opacity-50",
          className,
        )}
      >
        {variant === "button" ? <ExternalLink className="h-3.5 w-3.5" /> : null}
        {opening ? "Opening…" : variant === "button" ? "View" : fileName}
      </button>
      {error ? <span className="text-xs text-red-600">{error}</span> : null}
    </div>
  );
}
