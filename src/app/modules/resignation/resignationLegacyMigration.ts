import type { ResignationRequest } from "../../pages/admin/employees/offboarding/OffboardingPage";
import type { EmployeeResignation } from "../../pages/employee/resignation/types";

const LEGACY_STORAGE_KEY = "resignation-requests";
const STORAGE_KEY = "employee-resignations";

function migrateRecord(item: ResignationRequest): EmployeeResignation {
  return {
    id: item.id,
    employeeId: item.employeeId,
    employeeName: item.name,
    department: item.department,
    designation: item.designation,
    reportingManager: item.reportingManager,
    resignationDate: item.resignationDate,
    requestedLastWorkingDay: item.requestedLastWorkingDay,
    reason: item.reason,
    resignationStatus:
      item.hrStatus === "Offboarding Started"
        ? "Offboarding Started"
        : item.managerStatus === "Approved"
          ? "Manager Approved"
          : item.managerStatus === "Rejected"
            ? "Manager Rejected"
            : "Pending Manager Approval",
    managerStatus:
      item.managerStatus === "Approved"
        ? "Manager Approved"
        : item.managerStatus === "Rejected"
          ? "Rejected By Manager"
          : "Pending Manager Approval",
    adminStatus:
      item.hrStatus === "Offboarding Started"
        ? "Offboarding Started"
        : item.hrStatus === "HR Review Pending"
          ? "Admin Approved"
          : item.hrStatus === "Manager Approved"
            ? "Pending Admin Review"
            : "Awaiting Manager Review",
    readyForAdmin: item.managerStatus === "Approved",
    statusHistory: [],
  };
}

/** One-time migration from legacy offboarding localStorage into shared store */
export function migrateLegacyResignationRequests(): void {
  try {
    const current = localStorage.getItem(STORAGE_KEY);
    if (current && (JSON.parse(current) as EmployeeResignation[]).length > 0) return;
  } catch {
    localStorage.removeItem(STORAGE_KEY);
  }

  try {
    const raw = localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!raw) return;

    const legacy = JSON.parse(raw) as ResignationRequest[];
    if (!legacy.length) return;

    localStorage.setItem(STORAGE_KEY, JSON.stringify(legacy.map(migrateRecord)));
    window.dispatchEvent(new CustomEvent("resignation-data-changed"));
  } catch {
    localStorage.removeItem(LEGACY_STORAGE_KEY);
  }
}
