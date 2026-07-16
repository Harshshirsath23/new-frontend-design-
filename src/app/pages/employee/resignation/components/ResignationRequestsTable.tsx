import {
  Eye,
  CheckCircle2,
  XCircle,
  PauseCircle,
  PlayCircle,
  Users,
} from "lucide-react";
import type { EmployeeResignation } from "../types";
import {
  AdminStatusBadge,
  ManagerStatusBadge,
  ResignationStatusBadge,
} from "./ResignationStatusBadge";

export type ResignationTableAction = "approve" | "reject" | "hold" | "offboarding";

interface Props {
  mode: "manager" | "superadmin";
  records: EmployeeResignation[];
  filtered: EmployeeResignation[];
  onView: (record: EmployeeResignation) => void;
  onAction?: (record: EmployeeResignation, action: ResignationTableAction) => void;
  canTakeAction?: (record: EmployeeResignation) => boolean;
  canStartOffboarding?: (record: EmployeeResignation) => boolean;
  emptyTitle: string;
  emptyDescription: string;
}

export function ResignationRequestsTable({
  mode,
  records,
  filtered,
  onView,
  onAction,
  canTakeAction,
  canStartOffboarding,
  emptyTitle,
  emptyDescription,
}: Props) {
  if (filtered.length === 0) {
    return (
      <div className="bg-card border border-border rounded-2xl flex flex-col items-center justify-center py-16 shadow-sm">
        <div className="w-16 h-16 bg-[#2B1555]/10 rounded-full flex items-center justify-center mb-3">
          <Users className="w-8 h-8 text-[#2B1555]/40" />
        </div>
        <h3 className="text-base font-bold text-foreground">{emptyTitle}</h3>
        <p className="text-xs text-muted-foreground mt-1 text-center max-w-md px-4">
          {records.length === 0 ? emptyDescription : "Try adjusting your filters."}
        </p>
      </div>
    );
  }

  const managerHeaders = [
    "Employee ID",
    "Employee Name",
    "Department",
    "Designation",
    "Resignation Date",
    "Requested LWD",
    "Reason",
    "Status",
    "Actions",
  ];

  const superAdminHeaders = [
    "Employee ID",
    "Employee Name",
    "Department",
    "Designation",
    "Reporting Manager",
    "Resignation Date",
    "Requested LWD",
    "Reason",
    "Manager Status",
    "Admin Status",
    "Actions",
  ];

  const headers = mode === "superadmin" ? superAdminHeaders : managerHeaders;

  return (
    <div className="bg-card border border-border rounded-2xl shadow-sm overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left">
          <thead className="bg-secondary/50 border-b border-border">
            <tr>
              {headers.map((h) => (
                <th
                  key={h}
                  className="px-3 py-3 text-[10px] font-black text-muted-foreground uppercase tracking-widest whitespace-nowrap"
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {filtered.map((req) => (
              <tr key={req.id} className="hover:bg-secondary/20 transition-colors">
                <td className="px-3 py-2.5">
                  <span className="text-xs font-bold text-[#2B1555]">{req.employeeId}</span>
                </td>
                <td className="px-3 py-2.5">
                  <p className="text-xs font-bold">{req.employeeName}</p>
                </td>
                <td className="px-3 py-2.5 text-xs text-muted-foreground">{req.department}</td>
                <td className="px-3 py-2.5 text-xs text-muted-foreground">{req.designation}</td>
                {mode === "superadmin" && (
                  <td className="px-3 py-2.5 text-xs text-muted-foreground">
                    {req.reportingManager}
                  </td>
                )}
                <td className="px-3 py-2.5 text-xs font-semibold">{req.resignationDate}</td>
                <td className="px-3 py-2.5 text-xs font-semibold text-rose-600">
                  {req.requestedLastWorkingDay}
                </td>
                <td className="px-3 py-2.5 text-xs text-muted-foreground max-w-[180px] truncate">
                  {req.reason}
                </td>
                {mode === "manager" ? (
                  <td className="px-3 py-2.5">
                    <ResignationStatusBadge status={req.resignationStatus} />
                  </td>
                ) : (
                  <>
                    <td className="px-3 py-2.5">
                      <ManagerStatusBadge status={req.managerStatus} />
                    </td>
                    <td className="px-3 py-2.5">
                      <AdminStatusBadge status={req.adminStatus} />
                    </td>
                  </>
                )}
                <td className="px-3 py-2.5">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onView(req)}
                      className="p-1.5 hover:bg-secondary rounded-lg text-muted-foreground hover:text-foreground"
                      title="View Resignation Details"
                    >
                      <Eye className="w-4 h-4" />
                    </button>
                    {canTakeAction?.(req) && onAction && (
                      <>
                        <button
                          type="button"
                          onClick={() => onAction(req, "approve")}
                          className="p-1.5 hover:bg-emerald-50 rounded-lg text-emerald-600"
                          title="Approve"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onAction(req, "reject")}
                          className="p-1.5 hover:bg-rose-50 rounded-lg text-rose-600"
                          title="Reject"
                        >
                          <XCircle className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onAction(req, "hold")}
                          className="p-1.5 hover:bg-orange-50 rounded-lg text-orange-600"
                          title="Put On Hold"
                        >
                          <PauseCircle className="w-4 h-4" />
                        </button>
                      </>
                    )}
                    {canStartOffboarding?.(req) && onAction && (
                      <button
                        type="button"
                        onClick={() => onAction(req, "offboarding")}
                        className="p-1.5 hover:bg-indigo-50 rounded-lg text-indigo-600"
                        title="Start Offboarding"
                      >
                        <PlayCircle className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="px-4 py-3 border-t border-border bg-secondary/20">
        <p className="text-xs font-medium text-muted-foreground">
          Showing {filtered.length} of {records.length} request
          {records.length !== 1 ? "s" : ""}
        </p>
      </div>
    </div>
  );
}
