import { useState, useEffect } from "react";
import { CheckCircle2, XCircle, PauseCircle } from "lucide-react";

type ManagerAction = "approve" | "reject" | "hold";

interface Props {
  open: boolean;
  action: ManagerAction | null;
  employeeName: string;
  onClose: () => void;
  onConfirm: (remarks: string) => void;
}

const ACTION_CONFIG: Record<
  ManagerAction,
  { title: string; description: string; icon: typeof CheckCircle2; requireRemarks: boolean }
> = {
  approve: {
    title: "Approve Resignation",
    description: "This will mark the resignation as Manager Approved and forward it to HR.",
    icon: CheckCircle2,
    requireRemarks: false,
  },
  reject: {
    title: "Reject Resignation",
    description: "Please provide remarks explaining the rejection.",
    icon: XCircle,
    requireRemarks: true,
  },
  hold: {
    title: "Hold / Ask for Discussion",
    description: "Place this request on hold and add discussion notes for the employee.",
    icon: PauseCircle,
    requireRemarks: true,
  },
};

export function ManagerActionDialog({
  open,
  action,
  employeeName,
  onClose,
  onConfirm,
}: Props) {
  const [remarks, setRemarks] = useState("");

  useEffect(() => {
    if (open) setRemarks("");
  }, [open, action]);

  if (!open || !action) return null;

  const config = ACTION_CONFIG[action];
  const Icon = config.icon;

  const handleConfirm = () => {
    if (config.requireRemarks && !remarks.trim()) return;
    onConfirm(remarks.trim());
  };

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
      <div className="bg-card w-full max-w-md rounded-2xl border border-border shadow-2xl p-6 animate-in fade-in zoom-in-95">
        <div className="flex items-start gap-3">
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${
              action === "approve"
                ? "bg-emerald-500/10 text-emerald-600"
                : action === "reject"
                  ? "bg-rose-500/10 text-rose-600"
                  : "bg-orange-500/10 text-orange-600"
            }`}
          >
            <Icon className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-foreground">{config.title}</h3>
            <p className="text-sm text-muted-foreground mt-1">
              {employeeName} — {config.description}
            </p>
          </div>
        </div>

        <div className="mt-4">
          <label className="text-xs font-bold text-muted-foreground">
            Manager Remarks {config.requireRemarks && <span className="text-rose-500">*</span>}
          </label>
          <textarea
            rows={3}
            value={remarks}
            onChange={(e) => setRemarks(e.target.value)}
            placeholder={
              action === "approve"
                ? "Optional remarks..."
                : "Enter your remarks..."
            }
            className="mt-1.5 w-full px-3 py-2.5 text-sm bg-background border border-border rounded-xl outline-none focus:ring-2 focus:ring-[#2B1555]/20 resize-none"
          />
        </div>

        <div className="flex justify-end gap-3 mt-6">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-bold border border-border rounded-xl hover:bg-secondary"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={config.requireRemarks && !remarks.trim()}
            className={`px-4 py-2 text-sm font-bold text-white rounded-xl disabled:opacity-50 ${
              action === "approve"
                ? "bg-emerald-600 hover:bg-emerald-700"
                : action === "reject"
                  ? "bg-rose-600 hover:bg-rose-700"
                  : "bg-orange-600 hover:bg-orange-700"
            }`}
          >
            Confirm
          </button>
        </div>
      </div>
    </div>
  );
}
