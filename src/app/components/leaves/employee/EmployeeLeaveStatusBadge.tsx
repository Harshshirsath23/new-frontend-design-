import type { LeaveApplicationStatus } from "../../../modules/leaves/types";
import { cn } from "../../ui/utils";

const DISPLAY: Record<string, string> = {
  DRAFT: "Draft",
  SUBMITTED: "Pending",
  PENDING: "Pending",
  APPROVED: "Approved",
  REJECTED: "Rejected",
  CANCELLED: "Cancelled",
  REVOKED: "Withdrawn",
  WITHDRAWN: "Withdrawn",
  WITHDRAWAL_PENDING: "Withdrawal Pending",
  ESCALATED: "Escalated",
  AUTO_APPROVED: "Auto Approved",
};

const STYLE: Record<string, string> = {
  DRAFT: "bg-muted/80 text-foreground border-border",

  SUBMITTED:
    "bg-yellow-100 text-yellow-800 border-yellow-300 dark:bg-yellow-950/40 dark:text-yellow-200",

  PENDING:
    "bg-yellow-100 text-yellow-800 border-yellow-300 dark:bg-yellow-950/40 dark:text-yellow-200",

  APPROVED:
    "bg-green-100 text-green-800 border-green-300 dark:bg-green-950/40 dark:text-green-200",

  REJECTED:
    "bg-red-100 text-red-800 border-red-300 dark:bg-red-950/40 dark:text-red-200",

  CANCELLED:
    "bg-muted/50 text-muted-foreground border-border",

  REVOKED:
    "bg-muted/50 text-muted-foreground border-border",

  WITHDRAWN:
    "bg-muted/50 text-muted-foreground border-border",

  WITHDRAWAL_PENDING:
    "bg-amber-100 text-amber-800 border-amber-300 dark:bg-amber-950/40 dark:text-amber-200",

  ESCALATED:
    "bg-orange-100 text-orange-800 border-orange-300 dark:bg-orange-950/40 dark:text-orange-200",

  AUTO_APPROVED:
    "bg-green-100 text-green-800 border-green-300 dark:bg-green-950/40 dark:text-green-200",
};

function normalizeKey(status?: string | null): string {
  return String(status ?? "")
    .trim()
    .replace(/[- ]/g, "_")
    .toUpperCase();
}

export function employeeLeaveStatusLabel(
  status?: LeaveApplicationStatus | string | null,
): string {
  const key = normalizeKey(status);

  return DISPLAY[key] ?? "Unknown";
}

export function EmployeeLeaveStatusBadge({
  status,
  className,
}: {
  status?: LeaveApplicationStatus | string | null;
  className?: string;
}) {
  const key = normalizeKey(status);

  const label =
    DISPLAY[key] ??
    (status
      ? String(status)
          .replace(/_/g, " ")
          .replace(/\b\w/g, c => c.toUpperCase())
      : "Pending");

  const style =
    STYLE[key] ??
    "bg-secondary text-foreground border-border";

  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 rounded-md border px-2 py-1 text-[11px] font-medium whitespace-nowrap",
        style,
        className,
      )}
    >
      <span
        className="h-2 w-2 rounded-full bg-current opacity-70 shrink-0"
        aria-hidden
      />

      <span>{label}</span>
    </span>
  );
}