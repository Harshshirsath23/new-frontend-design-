import { useMemo, useState, useCallback } from "react";
import { ChevronRight } from "lucide-react";
import { EmployeePicker, employeeDisplayName } from "../../rbac/EmployeePicker";
import { RegularizationTab } from "./RegularizationTab";
import { attendanceDataset } from "../../../modules/attendance/store";
import type { EmployeeDirectoryItem } from "@/hooks/useEmployees";
import { toast } from "../../../../components/ui/Toast";
import type { RegularizationBulkPayload } from "../../../../api/employeeAttendanceClient";

interface OnBehalfOfEmployeeTabProps {
  defaultEmployeeId?: string;
}

export function OnBehalfOfEmployeeTab({ defaultEmployeeId }: OnBehalfOfEmployeeTabProps) {
  const [selectedEmployeeId, setSelectedEmployeeId] = useState(defaultEmployeeId ?? "");
  const [selectedEmployee, setSelectedEmployee] = useState<EmployeeDirectoryItem | null>(null);

  const selectedEmployeeRecords = useMemo(() => {
    if (!selectedEmployeeId) return [];
    return attendanceDataset.records.filter((record) => record.employeeId === selectedEmployeeId);
  }, [selectedEmployeeId]);

  const handleSubmitRegularization = useCallback(async (payload: RegularizationBulkPayload) => {
    try {
      // Call manager API to submit on-behalf regularization
      const { submitManagerOnBehalfRegularization } = await import("../../../../api/managerAttendanceClient");
      await submitManagerOnBehalfRegularization({
        employee_id: selectedEmployeeId,
        ...payload,
      });

      toast.success(
        "Request submitted",
        `Regularization request submitted on behalf of ${selectedEmployee?.full_name || selectedEmployeeId}.`,
      );
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to submit request';
      toast.error('Submit failed', message);
      throw err;
    }
  }, [selectedEmployee, selectedEmployeeId]);

  const displayEmployeeName = selectedEmployee
    ? employeeDisplayName(selectedEmployee)
    : selectedEmployeeId;

  return (
    <div className="space-y-8">
      <div className="grid gap-6 rounded-[2rem] border border-border bg-card p-6 shadow-sm">
        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h1 className="text-2xl font-semibold text-foreground">On Behalf of Employee</h1>
              <p className="text-sm text-muted-foreground">
                Submit regularization requests for your direct-report employees using the familiar attendance UI.
              </p>
            </div>
          </div>

          <div className="grid gap-4 lg:grid-cols-[1.25fr_2fr]">
            <div className="space-y-3">
              <label className="text-sm font-semibold text-slate-700">Select Employee</label>
              <EmployeePicker
                value={selectedEmployeeId}
                onChange={(id, employee) => {
                  setSelectedEmployeeId(id);
                  setSelectedEmployee(employee);
                }}
                placeholder="Search direct report by name, code, or email..."
              />
            </div>

            <div className="rounded-[1.5rem] border border-slate-200 bg-slate-50/80 p-5 shadow-sm">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold text-slate-700">Employee details</p>
                  <p className="text-xs text-slate-500">Selected employee for on-behalf regularization</p>
                </div>
                <ChevronRight size={18} className="text-slate-400" />
              </div>

              <div className="mt-5 grid gap-3 sm:grid-cols-2">
                <div className="rounded-2xl bg-white p-4 shadow-sm border border-slate-200">
                  <p className="text-[11px] uppercase tracking-[0.2em] text-slate-500">Name</p>
                  <p className="mt-2 text-sm font-semibold text-slate-900">{displayEmployeeName || "Not selected"}</p>
                </div>
                <div className="rounded-2xl bg-white p-4 shadow-sm border border-slate-200">
                  <p className="text-[11px] uppercase tracking-[0.2em] text-slate-500">Employee ID</p>
                  <p className="mt-2 text-sm font-semibold text-slate-900">{selectedEmployee?.employee_code || "—"}</p>
                </div>
                <div className="rounded-2xl bg-white p-4 shadow-sm border border-slate-200">
                  <p className="text-[11px] uppercase tracking-[0.2em] text-slate-500">Department</p>
                  <p className="mt-2 text-sm font-semibold text-slate-900">{selectedEmployee?.department || "—"}</p>
                </div>
                <div className="rounded-2xl bg-white p-4 shadow-sm border border-slate-200">
                  <p className="text-[11px] uppercase tracking-[0.2em] text-slate-500">Designation</p>
                  <p className="mt-2 text-sm font-semibold text-slate-900">{selectedEmployee?.designation || "—"}</p>
                </div>
                <div className="sm:col-span-2 rounded-2xl bg-white p-4 shadow-sm border border-slate-200">
                  <p className="text-[11px] uppercase tracking-[0.2em] text-slate-500">Reporting Manager</p>
                  <p className="mt-2 text-sm font-semibold text-slate-900">{(selectedEmployee as any)?.reporting_manager || "Not available"}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {selectedEmployeeId ? (
        <RegularizationTab
          employeeId={selectedEmployeeId}
          records={selectedEmployeeRecords}
          onSubmitRegularization={handleSubmitRegularization}
        />
      ) : (
        <div className="attendance-empty flex min-h-[260px] items-center justify-center rounded-[2rem] border border-border bg-card p-10 text-center shadow-sm">
          <div>
            <h2 className="text-xl font-semibold text-foreground">Pick an employee to start</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Select a direct-report employee above to view their attendance calendar and submit a regularization request on their behalf.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
