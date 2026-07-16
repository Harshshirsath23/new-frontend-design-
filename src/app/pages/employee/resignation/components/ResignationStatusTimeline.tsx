import { CheckCircle2, Circle, XCircle, PauseCircle } from "lucide-react";
import { cn } from "@/app/components/ui/utils";
import {
  RESIGNATION_TIMELINE_STEPS,
  type EmployeeResignation,
  type ResignationStatus,
} from "../types";

function getStepIndex(status: ResignationStatus): number {
  if (status === "Manager Rejected") return 3;
  if (status === "On Hold") return 2;
  const idx = RESIGNATION_TIMELINE_STEPS.indexOf(status);
  return idx >= 0 ? idx : 0;
}

function formatDate(iso?: string): string | null {
  if (!iso) return null;
  try {
    return new Date(iso).toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return null;
  }
}

export function ResignationStatusTimeline({
  resignation,
}: {
  resignation: EmployeeResignation;
}) {
  const currentIndex = getStepIndex(resignation.resignationStatus);
  const isRejected = resignation.resignationStatus === "Manager Rejected";
  const isOnHold = resignation.resignationStatus === "On Hold";

  const steps: { label: ResignationStatus | "Manager Rejected"; date?: string | null }[] =
    isRejected
      ? [
          { label: "Draft", date: null },
          { label: "Submitted", date: formatDate(resignation.submittedAt) },
          { label: "Pending Manager Approval", date: formatDate(resignation.submittedAt) },
          { label: "Manager Rejected", date: formatDate(resignation.rejectedAt) },
        ]
      : isOnHold
        ? [
            { label: "Draft", date: null },
            { label: "Submitted", date: formatDate(resignation.submittedAt) },
            { label: "Pending Manager Approval", date: formatDate(resignation.submittedAt) },
            { label: "On Hold", date: formatDate(resignation.submittedAt) },
          ]
        : RESIGNATION_TIMELINE_STEPS.map((label) => ({
            label,
            date:
              label === "Submitted" || label === "Pending Manager Approval"
                ? formatDate(resignation.submittedAt)
                : label === "Manager Approved"
                  ? formatDate(resignation.approvedAt)
                  : null,
          }));

  return (
    <div className="bg-card border border-border rounded-2xl p-5 shadow-sm">
      <h3 className="text-sm font-bold text-foreground mb-4">Resignation Progress</h3>
      <div className="space-y-0">
        {steps.map((step, index) => {
          const isLast = index === steps.length - 1;
          const isComplete = index < currentIndex || (index === currentIndex && !isRejected);
          const isCurrent = index === currentIndex;
          const isFailed = isRejected && step.label === "Manager Rejected";
          const isHold = isOnHold && step.label === "On Hold";

          return (
            <div key={`${step.label}-${index}`} className="flex gap-3">
              <div className="flex flex-col items-center">
                {isFailed ? (
                  <XCircle className="w-5 h-5 text-rose-500 flex-shrink-0" />
                ) : isHold ? (
                  <PauseCircle className="w-5 h-5 text-orange-500 flex-shrink-0" />
                ) : isComplete || isCurrent ? (
                  <CheckCircle2
                    className={cn(
                      "w-5 h-5 flex-shrink-0",
                      isCurrent ? "text-[#2B1555]" : "text-emerald-500"
                    )}
                  />
                ) : (
                  <Circle className="w-5 h-5 text-muted-foreground/40 flex-shrink-0" />
                )}
                {!isLast && (
                  <div
                    className={cn(
                      "w-0.5 flex-1 min-h-[24px] my-1",
                      isComplete ? "bg-emerald-500/40" : "bg-border"
                    )}
                  />
                )}
              </div>
              <div className={cn("pb-4", isLast && "pb-0")}>
                <p
                  className={cn(
                    "text-xs font-bold",
                    isCurrent || isFailed || isHold
                      ? "text-foreground"
                      : isComplete
                        ? "text-muted-foreground"
                        : "text-muted-foreground/60"
                  )}
                >
                  {step.label}
                </p>
                {step.date && (
                  <p className="text-[10px] text-muted-foreground mt-0.5">{step.date}</p>
                )}
              </div>
            </div>
          );
        })}
      </div>
      {resignation.managerRemarks && (
        <div className="mt-3 pt-3 border-t border-border">
          <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
            Manager Remarks
          </p>
          <p className="text-xs text-foreground mt-1">{resignation.managerRemarks}</p>
        </div>
      )}
    </div>
  );
}
