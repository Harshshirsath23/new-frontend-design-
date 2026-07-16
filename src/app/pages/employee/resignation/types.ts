export type ResignationStatus =
  | "Draft"
  | "Submitted"
  | "Pending Manager Approval"
  | "Manager Approved"
  | "Manager Rejected"
  | "On Hold"
  | "HR Review Pending"
  | "Offboarding Started"
  | "Notice Period"
  | "Clearance Pending"
  | "Completed";

export type ManagerStatus =
  | "Pending Manager Approval"
  | "Manager Approved"
  | "Rejected By Manager"
  | "On Hold";

export type AdminStatus =
  | "Awaiting Manager Review"
  | "Pending Admin Review"
  | "Admin Approved"
  | "Admin Rejected"
  | "On Hold"
  | "Offboarding Started";

export const RESIGNATION_TIMELINE_STEPS: ResignationStatus[] = [
  "Draft",
  "Submitted",
  "Pending Manager Approval",
  "Manager Approved",
  "HR Review Pending",
  "Offboarding Started",
  "Notice Period",
  "Clearance Pending",
  "Completed",
];

export interface ResignationAuditEntry {
  id: string;
  action: string;
  statusFrom?: string;
  statusTo: string;
  actorRole: "employee" | "manager" | "admin";
  actorName?: string;
  remarks?: string;
  createdAt: string;
}

export interface EmployeeResignation {
  id: string;
  employeeId: string;
  employeeName: string;
  department: string;
  designation: string;
  reportingManager: string;
  reportingManagerId?: string;
  team?: string;
  resignationDate: string;
  requestedLastWorkingDay: string;
  reason: string;
  additionalComments?: string;
  attachmentName?: string;
  resignationStatus: ResignationStatus;
  managerStatus: ManagerStatus | "Draft";
  adminStatus: AdminStatus;
  managerRemarks?: string;
  adminRemarks?: string;
  submittedAt?: string;
  approvedAt?: string;
  rejectedAt?: string;
  adminApprovedAt?: string;
  readyForAdmin?: boolean;
  statusHistory?: ResignationAuditEntry[];
}

export interface ResignationFormValues {
  resignationDate: string;
  requestedLastWorkingDay: string;
  reason: string;
  additionalComments: string;
  attachmentName?: string;
}

export interface ResignationEmployeeDetails {
  employeeId: string;
  employeeName: string;
  department: string;
  designation: string;
  reportingManager: string;
  reportingManagerId?: string;
}

export interface ResignationPortalState {
  myResignation: EmployeeResignation | null;
  teamResignations: EmployeeResignation[];
  superAdminRequests: EmployeeResignation[];
}

export interface ResignationActionContext {
  actorRole: "employee" | "manager" | "admin";
  actorName?: string;
}
