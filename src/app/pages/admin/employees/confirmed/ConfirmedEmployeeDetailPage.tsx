import type { LucideIcon } from "lucide-react";
import { useNavigate, useParams } from "react-router";
import {
  ArrowLeft,
  Briefcase,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  MapPin,
  User,
} from "lucide-react";
import { cn } from "@/app/components/ui/utils";
import { getConfirmedEmployeeById } from "./mockData";

type Props = {
  /** Base path for list navigation (no trailing slash). */
  basePath: string;
};

function InfoCell({
  label,
  value,
  icon: Icon,
}: {
  label: string;
  value: string;
  icon: LucideIcon;
}) {
  return (
    <div className="flex min-w-0 items-start gap-3 rounded-xl border border-border bg-card px-4 py-3">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-secondary">
        <Icon className="h-4 w-4 text-muted-foreground" />
      </div>
      <div className="min-w-0">
        <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{label}</p>
        <p className="truncate text-sm font-semibold text-foreground">{value}</p>
      </div>
    </div>
  );
}

export function ConfirmedEmployeeDetailPage({ basePath }: Props) {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const employee = id ? getConfirmedEmployeeById(id) : undefined;

  if (!employee) {
    return (
      <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3 p-6 text-center">
        <p className="text-sm font-semibold text-foreground">Employee record not found</p>
        <button
          type="button"
          onClick={() => navigate(basePath)}
          className="text-sm font-semibold text-primary hover:underline"
        >
          Back to Confirmed Employees
        </button>
      </div>
    );
  }

  return (
    <div className="portal-page space-y-5 p-4 md:p-6">
      <button
        type="button"
        onClick={() => navigate(basePath)}
        className="inline-flex items-center gap-2 text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Confirmed Employees
      </button>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <InfoCell label="Location" value={employee.location} icon={MapPin} />
        <InfoCell label="Department" value={employee.department} icon={Building2} />
        <InfoCell label="Reporting Manager" value={employee.reportingManager} icon={User} />
        <InfoCell label="Total Experience" value={employee.totalExperience} icon={Briefcase} />
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <InfoCell label="Join Date" value={employee.joiningDate} icon={Calendar} />
        <InfoCell
          label="Confirmation Initiated On"
          value={employee.confirmationInitiatedOn}
          icon={Clock}
        />
        <InfoCell
          label="Confirmation Due Date"
          value={employee.confirmationDueDate}
          icon={Calendar}
        />
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="space-y-5 rounded-xl border border-border bg-card p-5 shadow-sm md:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
            <div className="flex items-center gap-3">
              <div
                className="flex h-12 w-12 items-center justify-center rounded-xl text-sm font-bold text-white"
                style={{ backgroundColor: employee.avatarColor }}
              >
                {employee.initials}
              </div>
              <div>
                <h2 className="text-lg font-bold tracking-tight text-foreground">
                  Confirmation for {employee.name}
                </h2>
                <p className="font-mono text-xs text-muted-foreground">{employee.employeeId}</p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/20 bg-emerald-500/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-emerald-600">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Confirmed
            </span>
          </div>

          <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-4">
            <div className="mb-2 flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              <p className="text-xs font-black uppercase tracking-widest text-emerald-700">
                Confirmation Status
              </p>
            </div>
            <p className="text-sm font-medium leading-relaxed text-foreground/85">
              This employee has already been confirmed on{" "}
              <span className="font-bold text-foreground">{employee.confirmationOn}</span>. No further
              confirmation or probation extension actions are available on this completed record.
            </p>
            <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div className="rounded-lg bg-card/80 px-3 py-2">
                <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                  Designation
                </p>
                <p className="text-sm font-semibold">{employee.designation}</p>
              </div>
              <div className="rounded-lg bg-card/80 px-3 py-2">
                <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                  Currently With
                </p>
                <p className="text-sm font-semibold">{employee.currentlyWith}</p>
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
              Feedback
            </label>
            <div className="min-h-[96px] rounded-xl border border-border bg-secondary/30 px-4 py-3 text-sm leading-relaxed text-foreground/90">
              {employee.feedback}
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
              Remarks
            </label>
            <div className="min-h-[80px] rounded-xl border border-border bg-secondary/30 px-4 py-3 text-sm leading-relaxed text-foreground/90">
              {employee.remarks}
            </div>
          </div>
        </div>

        <aside className="h-fit rounded-xl border border-border bg-card p-5 shadow-sm">
          <h3 className="mb-5 text-sm font-bold text-foreground">Confirmation Timeline</h3>
          <ol className="relative space-y-0">
            {employee.timeline.map((step, index) => {
              const isLast = index === employee.timeline.length - 1;
              const done = step.status === "completed";
              return (
                <li key={step.label} className="relative flex gap-3 pb-6 last:pb-0">
                  {!isLast && (
                    <span
                      className={cn(
                        "absolute left-[11px] top-6 h-[calc(100%-8px)] w-0.5",
                        done ? "bg-emerald-500" : "bg-border",
                      )}
                    />
                  )}
                  <div
                    className={cn(
                      "relative z-[1] flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2",
                      done
                        ? "border-emerald-500 bg-emerald-500 text-white"
                        : step.status === "current"
                          ? "border-primary bg-primary/10 text-primary"
                          : "border-border bg-secondary text-muted-foreground",
                    )}
                  >
                    {done ? (
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    ) : (
                      <span className="text-[10px] font-bold">{index + 1}</span>
                    )}
                  </div>
                  <div className="min-w-0 pt-0.5">
                    <p
                      className={cn(
                        "text-xs font-bold",
                        done ? "text-foreground" : "text-muted-foreground",
                      )}
                    >
                      {step.label}
                      {step.actor ? (
                        <span className="ml-1 font-medium text-muted-foreground">
                          ({step.actor})
                        </span>
                      ) : null}
                    </p>
                    <p className="mt-0.5 text-[11px] font-medium text-muted-foreground">{step.date}</p>
                  </div>
                </li>
              );
            })}
          </ol>
        </aside>
      </div>
    </div>
  );
}
