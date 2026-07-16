import { useMemo, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { Link, Navigate, useParams } from "react-router";
import { MyAttendanceModule } from "../../components/attendance/my-attendance/MyAttendanceModule";
import { cn } from "../../components/ui/utils";
import { useEmployeeAttendance } from "../../hooks/useEmployeeAttendance";
import { useManagerTeamAttendance } from "../../hooks/useManagerTeamAttendance";
import { teamStatusLabel } from "../../modules/manager-attendance/mappers";

function formatHours(hours?: number) {
  return typeof hours === "number" && hours > 0 ? `${hours.toFixed(1)}h` : "-";
}

function statusClass(status?: string) {
  switch (status) {
    case "Present":
      return "bg-emerald-100 text-emerald-700 border border-emerald-200 dark:bg-emerald-500/20 dark:text-emerald-400 dark:border-emerald-500/30";
    case "Absent":
      return "bg-rose-100 text-rose-700 border border-rose-200 dark:bg-rose-500/20 dark:text-rose-400 dark:border-rose-500/30";
    case "Leave":
      return "bg-blue-100 text-blue-700 border border-blue-200 dark:bg-blue-500/20 dark:text-blue-400 dark:border-blue-500/30";
    case "Half Day":
    case "Late":
      return "bg-amber-100 text-amber-700 border border-amber-200 dark:bg-amber-500/20 dark:text-amber-400 dark:border-amber-500/30";
    case "Holiday":
      return "bg-purple-100 text-purple-700 border border-purple-200 dark:bg-purple-500/20 dark:text-purple-400 dark:border-purple-500/30";
    case "Week Off":
      return "bg-slate-100 text-slate-700 border border-slate-200 dark:bg-slate-500/20 dark:text-slate-400 dark:border-slate-500/30";
    case "No Record":
      return "bg-secondary text-muted-foreground border border-border";
    default:
      return "bg-secondary text-muted-foreground border border-border";
  }
}

export function ManagerEmployeeAttendanceDetailPage() {
  const { employeeId } = useParams<{ employeeId: string }>();
  const [periodDate, setPeriodDate] = useState(() => new Date());

  const { members: employees, loading: directoryLoading, error: directoryError } = useManagerTeamAttendance();

  const employee = useMemo(
    () => employees.find((member) => member.id === employeeId || member.displayId === employeeId) ?? null,
    [employees, employeeId],
  );

  const {
    records,
    regularizationRequests,
    metrics,
    loading: historyLoading,
    error: historyError,
    fetchPunchDetails,
  } = useEmployeeAttendance({
    monthDate: periodDate,
    employeeId: employee?.id ?? "",
    employeeName: employee?.name ?? "Employee",
    department: employee?.department ?? "",
    designation: employee?.designation ?? "",
  });

  if (!employeeId) {
    return <Navigate to="/manager/attendance/employee-calendar" replace />;
  }

  if (!directoryLoading && !directoryError && !employee) {
    return (
      <div className="attendance-liquid team-attendance-page space-y-6 p-4 md:p-6">
        <Link
          to="/manager/attendance/employee-calendar"
          className="inline-flex items-center gap-2 text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Employee Calendar
        </Link>
        <div className="attendance-empty flex min-h-[320px] flex-col items-center justify-center p-8 text-center">
          <h2 className="text-lg font-semibold text-foreground">Employee not found</h2>
          <p className="mt-2 max-w-md text-sm text-muted-foreground">
            This employee is not in your direct reports or you do not have permission to view their attendance.
          </p>
        </div>
      </div>
    );
  }

  const todayRecord = employee?.today;
  const statusLabel = employee ? teamStatusLabel(employee.raw.status) : "";

  return (
    <div className="attendance-liquid team-attendance-page space-y-6 p-4 md:p-6 md:space-y-7">
      <div className="flex flex-col gap-4">
        <Link
          to="/manager/attendance/employee-calendar"
          className="inline-flex w-fit items-center gap-2 text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Employee Calendar
        </Link>

        {directoryError ? (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
            {directoryError}
          </div>
        ) : null}

        {/* {employee ? (
          <div className="attendance-modal-profile flex flex-col gap-6 p-6 xl:flex-row">
            <div className="flex items-center gap-5 xl:w-1/3">
              <img
                src={employee.avatar}
                alt={employee.name}
                className="h-20 w-20 rounded-full border-4 border-card object-cover shadow-sm"
              />
              <div>
                <h1 className="text-xl font-bold text-foreground">{employee.name}</h1>
                <p className="mb-1 text-sm font-medium text-muted-foreground">{employee.displayId}</p>
                <div className="flex flex-col gap-0.5">
                  <span className="text-sm text-foreground">{employee.designation}</span>
                  <span className="text-xs text-muted-foreground">{employee.department}</span>
                </div>
                <div className="mt-2">
                  <span
                    className={cn(
                      "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold shadow-sm",
                      statusClass(statusLabel),
                    )}
                  >
                    {statusLabel}
                  </span>
                </div>
              </div>
            </div>

            <div className="grid flex-1 grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
              <MiniPanel label="Punch In" value={todayRecord?.firstIn || "--:--"} />
              <MiniPanel label="Punch Out" value={todayRecord?.lastOut || "--:--"} />
              <MiniPanel label="Working Hours" value={formatHours(todayRecord?.workHours)} />
              <MiniPanel
                label="Late By"
                value={todayRecord?.lateMins ? `${todayRecord.lateMins}m` : "-"}
                valueClassName="text-amber-600 dark:text-amber-400"
              />
              <MiniPanel
                label="Early Out"
                value={todayRecord?.earlyExitMins ? `${todayRecord.earlyExitMins}m` : "-"}
                valueClassName="text-rose-600 dark:text-rose-400"
              />
              <MiniPanel
                label="Overtime"
                value={todayRecord?.otMins ? `${todayRecord.otMins}m` : "-"}
                valueClassName="text-emerald-600 dark:text-emerald-400"
              />
            </div>
          </div>
        ) : null} */}
      </div>

      <div className="attendance-ambient relative min-h-[60vh]">
        <div className="relative z-10 mx-auto max-w-[1600px]">
          {directoryLoading && !employee ? (
            <div className="attendance-empty flex min-h-[320px] items-center justify-center text-muted-foreground">
              Loading employee attendance…
            </div>
          ) : employee ? (
            <MyAttendanceModule
              employeeId={employee.id}
              title={employee.name}
              readOnly
              showTitle={false}
              disableMockData
              externalRecords={records}
              externalRegularizationRequests={regularizationRequests}
              externalMetrics={metrics ?? undefined}
              externalLoading={historyLoading}
              externalError={historyError}
              onPeriodChange={setPeriodDate}
              onFetchPunchDetails={fetchPunchDetails}
              showRegularizationHistory
            />
          ) : null}
        </div>
      </div>
    </div>
  );
}

function MiniPanel({
  label,
  value,
  valueClassName,
}: {
  label: string;
  value: string;
  valueClassName?: string;
}) {
  return (
    <div className="attendance-mini-panel flex flex-col justify-center p-4">
      <p className="mb-1 text-[10px] font-bold uppercase text-muted-foreground">{label}</p>
      <p className={cn("text-sm font-semibold text-foreground", valueClassName)}>{value}</p>
    </div>
  );
}
