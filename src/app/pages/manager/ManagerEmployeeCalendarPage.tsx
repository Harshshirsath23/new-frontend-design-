import { useMemo, useState } from "react";
import { useNavigate } from "react-router";
import { Eye, List, Search, Users } from "lucide-react";
import { cn } from "../../components/ui/utils";
import { useManagerTeamAttendance } from "../../hooks/useManagerTeamAttendance";
import { teamStatusLabel } from "../../modules/manager-attendance/mappers";

type DirectoryView = "card" | "list";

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
    default:
      return "bg-secondary text-muted-foreground border border-border";
  }
}

export function ManagerEmployeeCalendarPage() {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [department, setDepartment] = useState("ALL");
  const [status, setStatus] = useState("ALL");
  const [view, setView] = useState<DirectoryView>("card");

  const { members: employees, loading, error } = useManagerTeamAttendance();

  const departments = useMemo(
    () => ["ALL", ...Array.from(new Set(employees.map((employee) => employee.department))).sort()],
    [employees],
  );

  const statuses = useMemo(
    () => [
      "ALL",
      ...Array.from(new Set(employees.map((employee) => teamStatusLabel(employee.raw.status)))).sort(),
    ],
    [employees],
  );

  const filteredEmployees = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();

    return employees.filter((employee) => {
      const matchesQuery =
        !normalizedQuery ||
        employee.name.toLowerCase().includes(normalizedQuery) ||
        employee.displayId.toLowerCase().includes(normalizedQuery) ||
        employee.id.toLowerCase().includes(normalizedQuery);
      const matchesDepartment = department === "ALL" || employee.department === department;
      const employeeStatus = teamStatusLabel(employee.raw.status);
      const matchesStatus = status === "ALL" || employeeStatus === status;

      return matchesQuery && matchesDepartment && matchesStatus;
    });
  }, [employees, query, department, status]);

  const openEmployeeAttendance = (employeeId: string) => {
    navigate(`/manager/attendance/employee-calendar/${employeeId}`);
  };

  return (
    <div className="attendance-liquid team-attendance-page space-y-6 p-4 md:p-6 md:space-y-7">
      <div className="attendance-hero p-6">
        {error ? (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
            {error}
          </div>
        ) : null}

        <div className={cn("attendance-team-toolbar grid gap-3 lg:grid-cols-[minmax(220px,1fr)_180px_160px_auto]", error ? "mt-4" : "")}>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="        Search by employee name or ID"
              className="attendance-form-control h-10 w-full pl-9 pr-3 text-sm text-foreground outline-none"
            />
          </div>

          <select
            value={department}
            onChange={(event) => setDepartment(event.target.value)}
            className="attendance-form-control h-10 px-3 text-sm text-foreground outline-none"
          >
            {departments.map((option) => (
              <option key={option} value={option} className="bg-card text-foreground">
                {option === "ALL" ? "Department" : option}
              </option>
            ))}
          </select>

          <select
            value={status}
            onChange={(event) => setStatus(event.target.value)}
            className="attendance-form-control h-10 px-3 text-sm text-foreground outline-none"
          >
            {statuses.map((option) => (
              <option key={option} value={option} className="bg-card text-foreground">
                {option === "ALL" ? "Status" : option}
              </option>
            ))}
          </select>

          <div className="attendance-segment inline-flex p-1">
            <button
              onClick={() => setView("card")}
              className={cn(
                "attendance-segment-button inline-flex h-8 items-center gap-2 px-3 text-sm font-semibold",
                view === "card" ? "is-active" : "text-muted-foreground hover:text-foreground",
              )}
            >
              <Users className="h-4 w-4" /> Card View
            </button>
            <button
              onClick={() => setView("list")}
              className={cn(
                "attendance-segment-button inline-flex h-8 items-center gap-2 px-3 text-sm font-semibold",
                view === "list" ? "is-active" : "text-muted-foreground hover:text-foreground",
              )}
            >
              <List className="h-4 w-4" /> List View
            </button>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="attendance-empty flex min-h-[260px] items-center justify-center p-8 text-center text-muted-foreground">
          Loading employee attendance…
        </div>
      ) : null}

      {!loading && view === "card" ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filteredEmployees.map((employee) => {
            const statusLabel = teamStatusLabel(employee.raw.status);
            return (
              <div
                key={employee.id}
                role="button"
                tabIndex={0}
                onClick={() => openEmployeeAttendance(employee.id)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") openEmployeeAttendance(employee.id);
                }}
                className="attendance-team-card cursor-pointer p-5 text-left transition-all"
              >
                <div className="flex items-start gap-4">
                  <img
                    src={employee.avatar}
                    alt={employee.name}
                    className="h-12 w-12 rounded-full border border-border bg-secondary object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h2 className="truncate text-sm font-bold text-foreground">{employee.name}</h2>
                        <p className="text-xs text-muted-foreground">{employee.displayId}</p>
                      </div>
                      <span className={cn("rounded-md px-2 py-1 text-[10px] font-bold uppercase", statusClass(statusLabel))}>
                        {statusLabel}
                      </span>
                    </div>
                    <p className="mt-3 text-xs font-medium text-foreground">{employee.designation}</p>
                    <p className="text-xs text-muted-foreground">{employee.department}</p>
                  </div>
                </div>

                <div className="attendance-mini-metrics mt-4 grid grid-cols-3 gap-2 p-3">
                  <MiniMetric label="Punch In" value={employee.today?.firstIn || "No Punch In"} />
                  <MiniMetric label="Punch Out" value={employee.today?.lastOut || "No Punch Out"} />
                  <MiniMetric label="Hours" value={formatHours(employee.today?.workHours)} />
                </div>

                <div className="mt-4 flex gap-2">
                  <button
                    type="button"
                    onClick={(event) => {
                      event.stopPropagation();
                      openEmployeeAttendance(employee.id);
                    }}
                    className="attendance-submit-button inline-flex h-8 flex-1 items-center justify-center gap-2 text-sm font-semibold text-primary-foreground"
                  >
                    <Eye className="h-4 w-4" /> View Attendance
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : null}

      {!loading && view === "list" ? (
        <div className="attendance-list-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr>
                  <th className="px-4 py-3">Employee</th>
                  <th className="px-4 py-3">Department</th>
                  <th className="px-4 py-3">Designation</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Punch In</th>
                  <th className="px-4 py-3">Punch Out</th>
                  <th className="px-4 py-3">Working Hours</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredEmployees.map((employee) => {
                  const statusLabel = teamStatusLabel(employee.raw.status);
                  return (
                    <tr
                      key={employee.id}
                      onClick={() => openEmployeeAttendance(employee.id)}
                      className="attendance-list-row cursor-pointer"
                    >
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <img
                            src={employee.avatar}
                            alt={employee.name}
                            className="h-9 w-9 rounded-full border border-border bg-secondary object-cover"
                          />
                          <div>
                            <p className="text-sm font-semibold text-foreground">{employee.name}</p>
                            <p className="text-xs text-muted-foreground">{employee.displayId}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-sm">{employee.department}</td>
                      <td className="px-4 py-3 text-sm">{employee.designation}</td>
                      <td className="px-4 py-3">
                        <span className={cn("rounded-md px-2 py-1 text-[10px] font-bold uppercase", statusClass(statusLabel))}>
                          {statusLabel}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-sm">{employee.today?.firstIn || "No Punch In"}</td>
                      <td className="px-4 py-3 text-sm">{employee.today?.lastOut || "No Punch Out"}</td>
                      <td className="px-4 py-3 text-sm">{formatHours(employee.today?.workHours)}</td>
                      <td className="px-4 py-3">
                        <div className="flex justify-end gap-2">
                          <button
                            className="attendance-submit-button px-3 py-1.5 text-xs font-semibold text-primary-foreground"
                            onClick={(event) => {
                              event.stopPropagation();
                              openEmployeeAttendance(employee.id);
                            }}
                          >
                            View Attendance
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}

      {!loading && filteredEmployees.length === 0 ? (
        <div className="attendance-empty flex min-h-[200px] flex-col items-center justify-center gap-2 p-8 text-center text-muted-foreground">
          {employees.length === 0 && !error ? (
            <>
              <p className="text-sm font-semibold text-foreground">No direct reports assigned</p>
              <p className="max-w-md text-sm">
                Only employees linked to you in reporting relationships (PRIMARY manager) appear here.
                Ask HR to assign reportees if this list should not be empty.
              </p>
            </>
          ) : (
            <p>No employees match your filters.</p>
          )}
        </div>
      ) : null}
    </div>
  );
}

function MiniMetric({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[10px] font-semibold uppercase text-muted-foreground">{label}</p>
      <p className="mt-1 truncate text-xs font-bold text-foreground">{value}</p>
    </div>
  );
}
