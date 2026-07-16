import type { ResignationRequest } from "../../pages/admin/employees/offboarding/OffboardingPage";
import type { AdminStatus, EmployeeResignation, ManagerStatus } from "../../pages/employee/resignation/types";
import {
  adminHoldResignation,
  adminStartOffboarding,
  getSuperAdminResignationRequests,
  listAllResignations,
  patchResignation,
} from "./resignationRepository";
import { migrateLegacyResignationRequests } from "./resignationLegacyMigration";

function mapManagerStatus(
  status: ManagerStatus | "Draft"
): ResignationRequest["managerStatus"] {
  if (status === "Manager Approved") return "Approved";
  if (status === "Rejected By Manager") return "Rejected";
  return "Pending";
}

function mapHrStatus(record: EmployeeResignation): ResignationRequest["hrStatus"] {
  switch (record.adminStatus) {
    case "Awaiting Manager Review":
      return "Resignation Request Received";
    case "Pending Admin Review":
      return "Manager Approved";
    case "Admin Approved":
      return "HR Review Pending";
    case "Admin Rejected":
      return "Rejected";
    case "On Hold":
      return "On Hold";
    case "Offboarding Started":
      return "Offboarding Started";
    default:
      break;
  }

  switch (record.resignationStatus) {
    case "Offboarding Started":
    case "Notice Period":
      return "Offboarding Started";
    case "Clearance Pending":
      return "Clearance Pending";
    case "Completed":
      return "Completed";
    case "Manager Approved":
      return "Manager Approved";
    case "HR Review Pending":
      return "HR Review Pending";
    default:
      return "Resignation Request Received";
  }
}

export function toOffboardingResignationRequest(
  record: EmployeeResignation
): ResignationRequest {
  return {
    id: record.id,
    employeeId: record.employeeId,
    name: record.employeeName,
    department: record.department,
    designation: record.designation,
    reportingManager: record.reportingManager,
    resignationDate: record.resignationDate,
    requestedLastWorkingDay: record.requestedLastWorkingDay,
    managerStatus: mapManagerStatus(record.managerStatus),
    hrStatus: mapHrStatus(record),
    reason: record.reason,
  };
}

/** Load resignation requests for the offboarding modal from the shared store */
export function loadOffboardingResignationRequests(): ResignationRequest[] {
  migrateLegacyResignationRequests();
  return getSuperAdminResignationRequests().map(toOffboardingResignationRequest);
}

/** Sync modal bulk updates back to the shared resignation store */
export function syncOffboardingResignationRequests(
  requests: ResignationRequest[],
  actor?: { name?: string }
): void {
  const ctx = { actorRole: "admin" as const, actorName: actor?.name };

  for (const req of requests) {
    const existing = listAllResignations().find((r) => r.id === req.id);
    if (!existing) continue;

    const current = toOffboardingResignationRequest(existing);
    if (
      current.hrStatus === req.hrStatus &&
      current.managerStatus === req.managerStatus
    ) {
      continue;
    }

    if (req.hrStatus === "On Hold" && existing.adminStatus !== "On Hold") {
      adminHoldResignation(req.id, "Placed on hold from offboarding.", ctx);
      continue;
    }

    if (req.hrStatus === "Rejected" && existing.adminStatus !== "Admin Rejected") {
      patchResignation(
        req.id,
        {
          adminStatus: "Admin Rejected" as AdminStatus,
          resignationStatus: "Manager Rejected",
        },
        {
          action: "Rejected from Offboarding",
          statusTo: "Admin Rejected",
          actorRole: "admin",
          actorName: actor?.name,
        }
      );
      continue;
    }

    if (
      req.hrStatus === "Offboarding Started" &&
      existing.adminStatus !== "Offboarding Started"
    ) {
      adminStartOffboarding(req.id, ctx);
      continue;
    }

    patchResignation(req.id, {
      adminStatus: mapHrStatusToAdmin(req.hrStatus),
      resignationStatus: mapHrStatusToWorkflow(req.hrStatus, existing),
    });
  }

  window.dispatchEvent(new CustomEvent("resignation-data-changed"));
}

function mapHrStatusToAdmin(hrStatus: ResignationRequest["hrStatus"]): AdminStatus {
  switch (hrStatus) {
    case "Manager Approved":
      return "Pending Admin Review";
    case "HR Review Pending":
      return "Admin Approved";
    case "Rejected":
      return "Admin Rejected";
    case "On Hold":
      return "On Hold";
    case "Offboarding Started":
    case "Notice Period":
      return "Offboarding Started";
    case "Clearance Pending":
      return "Offboarding Started";
    case "Completed":
      return "Offboarding Started";
    default:
      return "Awaiting Manager Review";
  }
}

function mapHrStatusToWorkflow(
  hrStatus: ResignationRequest["hrStatus"],
  existing: EmployeeResignation
): EmployeeResignation["resignationStatus"] {
  switch (hrStatus) {
    case "Offboarding Started":
    case "Notice Period":
      return "Offboarding Started";
    case "Clearance Pending":
      return "Clearance Pending";
    case "Completed":
      return "Completed";
    case "HR Review Pending":
      return "HR Review Pending";
    case "Rejected":
      return "Manager Rejected";
    case "On Hold":
      return "On Hold";
    default:
      return existing.resignationStatus;
  }
}

export function markOffboardingStartedForResignation(
  employeeId: string,
  actor?: { name?: string }
): void {
  const record = listAllResignations().find((r) => r.employeeId === employeeId);
  if (!record) return;
  adminStartOffboarding(record.id, {
    actorRole: "admin",
    actorName: actor?.name,
  });
}
