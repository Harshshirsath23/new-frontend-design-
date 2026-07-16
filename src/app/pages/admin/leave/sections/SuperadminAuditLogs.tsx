import { useMemo, useState } from "react";
import { motion } from "motion/react";
import { FileText, Search } from "lucide-react";
import { useAdminLeaveRequestsStore } from "../../../../modules/adminLeave/store";
import {
  LeaveFilterBar,
  type LeaveFilterValues,
  type LeaveFilterOptions,
} from "../../../../components/leaves/LeaveFilterBar";
import { LeaveAdminPageShell } from "../../../../components/leaves/admin/LeaveAdminPageShell";
import { leaveAdminCard } from "../../../../components/leaves/admin/adminLeaveShell";
import { cn } from "../../../../components/ui/utils";

const STATUS_FILTER_OPTIONS = [
  { value: "all", label: "All Status" },
  { value: "SUBMITTED", label: "Pending" },
  { value: "DRAFT", label: "Draft" },
  { value: "APPROVED", label: "Approved" },
  { value: "REJECTED", label: "Rejected" },
  { value: "CANCELLED", label: "Cancelled" },
  { value: "REVOKED", label: "Revoked" },
];

export function SuperadminAuditLogs() {
  const { rows } = useAdminLeaveRequestsStore();

  const [filters, setFilters] = useState<LeaveFilterValues>({
    search: "",
    department: "all",
    teams: "all",
    dateFrom: "",
    dateTo: "",
    leaveType: "all",
    status: "all",
  });

  const departmentOptions = useMemo(() => {
    const all = Array.from(
      new Set(rows.map((r) => r.employee.department))
    ).sort();
    return all.map((name) => ({ id: name, name }));
  }, [rows]);

  const teamOptions = useMemo(() => {
    const all = Array.from(
      new Set(rows.map((r) => r.employee.department).filter(Boolean))
    ).sort();
    return all.map((name) => ({ id: name!, name: name! }));
  }, [rows]);

  const leaveTypeOptions = useMemo(() => {
    const all = Array.from(new Set(rows.map((r) => r.leave_type.code)));
    return all.map((code) => {
      const leaveType = rows.find((r) => r.leave_type.code === code)?.leave_type;
      return { code, name: leaveType?.name || code };
    });
  }, [rows]);

  const filterOptions: LeaveFilterOptions = useMemo(
    () => ({
      departments: departmentOptions,
      teams: teamOptions,
      leaveTypes: leaveTypeOptions,
      statuses: STATUS_FILTER_OPTIONS,
    }),
    [departmentOptions, teamOptions, leaveTypeOptions]
  );

  const events = useMemo(() => {
    const q = filters.search.trim().toLowerCase();

    let filtered = rows
      .flatMap((r) =>
        (r.audit ?? []).map((a) => ({
          ...a,
          requestId: r.id,
          employee: r.employee?.employee_name ?? "Unknown",
          employeeData: r.employee,
        }))
      )
      .sort((a, b) => b.at.localeCompare(a.at));

    filtered = filtered.filter((event) => {
      const queryOk =
        !q ||
        event.employee.toLowerCase().includes(q) ||
        event.action.toLowerCase().includes(q) ||
        event.actor.toLowerCase().includes(q);

      const departmentOk =
        filters.department === "all" ||
        event.employeeData?.department === filters.department;

      const teamsOk =
        filters.teams === "all" ||
        event.employeeData?.department === filters.teams;

      let dateOk = true;
      if (filters.dateFrom || filters.dateTo) {
        const eventDate = new Date(event.at);
        if (filters.dateFrom) {
          dateOk = dateOk && eventDate >= new Date(filters.dateFrom);
        }
        if (filters.dateTo) {
          dateOk = dateOk && eventDate <= new Date(filters.dateTo);
        }
      }

      return queryOk && departmentOk && teamsOk && dateOk;
    });

    return filtered;
  }, [rows, filters]);

  const handleResetFilters = () => {
    setFilters({
      search: "",
      department: "all",
      teams: "all",
      dateFrom: "",
      dateTo: "",
      leaveType: "all",
      status: "all",
    });
  };

  return (
    <LeaveAdminPageShell
      filterBar={
        <LeaveFilterBar
          filters={filters}
          setFilters={setFilters}
          options={filterOptions}
          onReset={handleResetFilters}
        />
      }
    >
      <motion.div
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, ease: [0.23, 1, 0.32, 1] }}
        className="space-y-4"
      >
        <div>
          <h2 className="text-sm font-semibold text-foreground flex items-center gap-2">
            <FileText className="w-4 h-4 text-primary" />
            Audit Logs
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            Track all leave-related actions and changes
          </p>
        </div>

        <div className={cn(leaveAdminCard, "overflow-hidden")}>
          <div className="divide-y divide-border max-h-[620px] overflow-y-auto">
            {events.length === 0 ? (
              <div className="flex flex-col items-center gap-2 py-12 text-muted-foreground">
                <Search className="w-8 h-8 opacity-20" />
                <p className="text-sm">No audit events match your filters.</p>
              </div>
            ) : (
              events.map((e, index) => (
                <motion.div
                  key={e.id}
                  initial={{ opacity: 0, x: -6 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{
                    duration: 0.22,
                    delay: Math.min(index * 0.02, 0.3),
                    ease: [0.23, 1, 0.32, 1],
                  }}
                  className="px-4 py-3 hover:bg-secondary/30 transition-colors duration-200"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-foreground">
                      {e.action}
                    </p>
                    <span className="text-[11px] font-medium text-muted-foreground bg-secondary border border-border px-2 py-0.5 rounded-md shrink-0">
                      {new Date(e.at).toLocaleString()}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">
                    Actor: {e.actor} ({e.actor_role ?? "unknown"}) · Request:{" "}
                    {e.requestId} · Employee: {e.employee}
                  </p>
                  {(e.meta || e.previous_value || e.new_value) && (
                    <p className="text-xs text-foreground mt-1.5">
                      {e.meta ?? ""}{" "}
                      {e.previous_value ? `From ${e.previous_value}` : ""}{" "}
                      {e.new_value ? `to ${e.new_value}` : ""}
                    </p>
                  )}
                </motion.div>
              ))
            )}
          </div>
        </div>
      </motion.div>
    </LeaveAdminPageShell>
  );
}
