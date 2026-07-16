import type { LeaveApplicationAPI, LeaveWithdrawalRequestAPI } from "../../../modules/leaves/types";
import type { UnifiedApprovalRow } from "../../../modules/manager-attendance/approvalsMappers";
import {
  levelsFromLeaveApplication,
  levelsAfterManagerApproval,
  levelsFullyApproved,
  mergeApprovalLevels,
  type ApprovalLevels,
} from "../../../modules/manager-attendance/approvalLevelUtils";

export type RequestStatus = "Pending" | "Approved" | "Rejected" | "Sent Back" | "Escalated";

export type RequestRow = UnifiedApprovalRow & {
  _apiLeave?: LeaveApplicationAPI;
  _apiWithdrawal?: LeaveWithdrawalRequestAPI;
  approvalLevels?: ApprovalLevels;
};

/** Attendance = regularization + overtime only */
export function isAttendanceRow(row: RequestRow): boolean {
  return (
    row.category === "Attendance" ||
    row.source === "api-reg" ||
    row.source === "api-ot"
  );
}

/** Leave = applications + withdrawal requests only */
export function isLeaveRow(row: RequestRow): boolean {
  return (
    row.category === "Leave" ||
    row.source === "api-leave" ||
    row.source === "api-leave-withdrawal"
  );
}

export function asApprovedRow(row: RequestRow, approvalLevels?: ApprovalLevels): RequestRow {
  const leaveStatus = (row._apiLeave?.leave_status ?? row._apiLeave?.status ?? "").toUpperCase();
  const resolvedLevels =
    approvalLevels ??
    row.approvalLevels ??
    (leaveStatus === "APPROVED" || leaveStatus === "AUTO_APPROVED"
      ? levelsFromLeaveApplication(row._apiLeave)
      : levelsAfterManagerApproval());

  return {
    ...row,
    status: "Approved",
    approvalLevels: resolvedLevels,
  };
}

export function leaveApiToRow(app: LeaveApplicationAPI): RequestRow {
  const apiStatus = (app.leave_status ?? app.status ?? "").toUpperCase();
  let status: RequestStatus = "Pending";
  if (apiStatus === "APPROVED") status = "Approved";
  else if (apiStatus === "REJECTED") status = "Rejected";

  const submittedDate = app.applied_on?.slice(0, 10) ?? app.applied_at?.slice(0, 10) ?? app.from_date?.slice(0, 10) ?? "";
  const fromDate = app.from_date?.slice(0, 10) ?? "";
  const toDate = app.to_date?.slice(0, 10) ?? "";
  const isShortLeave = app.request_type === "short_leave";
  const isOutDuty = app.request_type === "out_duty";
  const shortLeaveLabel = isShortLeave
    ? `${app.leave_type_detail?.name ?? app.leave_type_name ?? "Short Leave"}${
        app.instance_name ? ` — ${app.instance_name}` : ""
      }`
    : null;
  const outDutyLabel = isOutDuty
    ? `${app.leave_type_detail?.name ?? app.leave_type_name ?? "Out Duty"}${
        app.purpose_type_name ? ` — ${app.purpose_type_name}` : ""
      }`
    : null;
  const waitDays =
    status === "Pending"
      ? Math.max(0, Math.floor((Date.now() - new Date(submittedDate).getTime()) / 86_400_000))
      : 0;

  return {
    id: `api-${app.id}`,
    source: "api-leave",
    _apiLeave: app,
    requestId: `LVE-${app.id.slice(0, 8).toUpperCase()}`,
    employeeName: app.employee_name ?? "—",
    employeeId: app.employee_code ?? "—",
    photoUrl: `https://api.dicebear.com/9.x/notionists/svg?seed=${encodeURIComponent(app.employee_name ?? app.id)}`,
    department: "—",
    team: "—",
    requestType:
      shortLeaveLabel ??
      outDutyLabel ??
      app.leave_type_detail?.name ??
      app.leave_type_name ??
      "Leave",
    category: "Leave",
    requestDate: fromDate,
    effectiveDate: fromDate,
    submittedOn: submittedDate,
    status,
    priority: "Medium",
    waitingDays: waitDays,
    daysAffected: isShortLeave
      ? Number(app.duration_minutes ?? 0) / 60 || 0
      : Number(app.total_days ?? 0),
    currentApprover: status === "Pending" ? "You" : "Completed",
    designation: "—",
    reportingTo: "—",
    reason: app.reason ?? "—",
    attachments: [],
    commentsCount: 0,
    existingData: isShortLeave
      ? `${app.duration_minutes ?? 0} min short leave`
      : isOutDuty
        ? `${app.total_days ?? 0} day(s) out duty`
        : `${app.total_days ?? 0} day(s) requested.`,
    leaveBalance: "—",
    previousRequests: "—",
    leaveTypeCode: app.leave_type_detail?.code ?? app.leave_type_code,
    leaveTypeName: app.leave_type_detail?.name ?? app.leave_type_name,
    fromDate,
    toDate,
    timeline: [
      {
        step: "Submitted",
        date: submittedDate,
        actor: app.employee_name ?? "Employee",
        status: "Pending",
      },
    ],
    approvalLevels: apiStatus === "APPROVED" ? levelsFromLeaveApplication(app) : undefined,
  };
}

export function withdrawalApiToRow(req: LeaveWithdrawalRequestAPI): RequestRow {
  const apiStatus = (req.status ?? "pending").toUpperCase();
  let status: RequestStatus = "Pending";
  if (apiStatus === "APPROVED") status = "Approved";
  else if (apiStatus === "REJECTED") status = "Rejected";

  const submittedDate = req.created_at?.slice(0, 10) ?? "";
  const fromDate = req.from_date?.slice(0, 10) ?? "";
  const toDate = req.to_date?.slice(0, 10) ?? "";
  const waitDays =
    status === "Pending"
      ? Math.max(0, Math.floor((Date.now() - new Date(submittedDate).getTime()) / 86_400_000))
      : 0;

  return {
    id: `withdraw-${req.id}`,
    source: "api-leave-withdrawal",
    _apiWithdrawal: req,
    requestId: `WDR-${req.id.slice(0, 8).toUpperCase()}`,
    employeeName: req.employee_name ?? "—",
    employeeId: req.employee_code ?? "—",
    photoUrl: `https://api.dicebear.com/9.x/notionists/svg?seed=${encodeURIComponent(req.employee_name ?? req.id)}`,
    department: "—",
    team: "—",
    requestType: "Leave Withdrawal",
    category: "Leave",
    requestDate: fromDate,
    effectiveDate: fromDate,
    submittedOn: submittedDate,
    status,
    priority: "Medium",
    waitingDays: waitDays,
    daysAffected: Number(req.total_days ?? 0),
    currentApprover: "You",
    designation: "—",
    reportingTo: "—",
    reason: req.cancellation_reason ?? "—",
    attachments: [],
    commentsCount: 0,
    existingData: `Withdrawal for approved leave (${req.total_days ?? 0} day(s)).`,
    leaveBalance: "—",
    previousRequests: "—",
    leaveTypeCode: req.leave_type_code,
    leaveTypeName: req.leave_type,
    fromDate,
    toDate,
    timeline: [
      {
        step: "Withdrawal Requested",
        date: submittedDate,
        actor: req.employee_name ?? "Employee",
        status: "Pending",
      },
    ],
  };
}

export function formatApprovalDate(value: string) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
}

export function matchesSearch(row: RequestRow, query: string) {
  const norm = query.trim().toLowerCase();
  if (!norm) return true;
  const blob = [
    row.employeeName,
    row.employeeId,
    row.requestId,
    row.requestType,
    row.reason,
    row.leaveTypeName,
    row.leaveTypeCode,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
  return blob.includes(norm);
}
