import { cn } from "@/app/components/ui/utils";
import type { AdminStatus, ManagerStatus, ResignationStatus } from "../types";

const WORKFLOW_STYLES: Record<ResignationStatus, string> = {
  Draft: "bg-slate-500/10 text-slate-600 border-slate-500/20",
  Submitted: "bg-blue-500/10 text-blue-600 border-blue-500/20",
  "Pending Manager Approval": "bg-amber-500/10 text-amber-600 border-amber-500/20",
  "Manager Approved": "bg-emerald-500/10 text-emerald-600 border-emerald-500/20",
  "Manager Rejected": "bg-rose-500/10 text-rose-600 border-rose-500/20",
  "On Hold": "bg-orange-500/10 text-orange-600 border-orange-500/20",
  "HR Review Pending": "bg-purple-500/10 text-purple-600 border-purple-500/20",
  "Offboarding Started": "bg-indigo-500/10 text-indigo-600 border-indigo-500/20",
  "Notice Period": "bg-violet-500/10 text-violet-600 border-violet-500/20",
  "Clearance Pending": "bg-orange-500/10 text-orange-700 border-orange-500/20",
  Completed: "bg-slate-500/10 text-slate-500 border-slate-500/20",
};

const MANAGER_STYLES: Record<ManagerStatus | "Draft", string> = {
  Draft: "bg-slate-500/10 text-slate-600 border-slate-500/20",
  "Pending Manager Approval": "bg-amber-500/10 text-amber-600 border-amber-500/20",
  "Manager Approved": "bg-emerald-500/10 text-emerald-600 border-emerald-500/20",
  "Rejected By Manager": "bg-rose-500/10 text-rose-600 border-rose-500/20",
  "On Hold": "bg-orange-500/10 text-orange-600 border-orange-500/20",
};

const ADMIN_STYLES: Record<AdminStatus, string> = {
  "Awaiting Manager Review": "bg-slate-500/10 text-slate-500 border-slate-500/20",
  "Pending Admin Review": "bg-purple-500/10 text-purple-600 border-purple-500/20",
  "Admin Approved": "bg-emerald-500/10 text-emerald-600 border-emerald-500/20",
  "Admin Rejected": "bg-rose-500/10 text-rose-600 border-rose-500/20",
  "On Hold": "bg-orange-500/10 text-orange-600 border-orange-500/20",
  "Offboarding Started": "bg-indigo-500/10 text-indigo-600 border-indigo-500/20",
};

function StatusPill({ label, className }: { label: string; className: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider whitespace-nowrap",
        className
      )}
    >
      {label}
    </span>
  );
}

export function ResignationStatusBadge({ status }: { status: ResignationStatus }) {
  return <StatusPill label={status} className={WORKFLOW_STYLES[status]} />;
}

export function ManagerStatusBadge({ status }: { status: ManagerStatus | "Draft" }) {
  return <StatusPill label={status} className={MANAGER_STYLES[status]} />;
}

export function AdminStatusBadge({ status }: { status: AdminStatus }) {
  return <StatusPill label={status} className={ADMIN_STYLES[status]} />;
}
