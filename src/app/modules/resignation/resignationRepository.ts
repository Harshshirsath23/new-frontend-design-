import type {
  AdminStatus,
  EmployeeResignation,
  ManagerStatus,
  ResignationActionContext,
  ResignationAuditEntry,
  ResignationStatus,
} from "../../pages/employee/resignation/types";
import { normalizeEmployeeId } from "./resignationRoleUtils";
import { migrateLegacyResignationRequests } from "./resignationLegacyMigration";

const STORAGE_KEY = "employee-resignations";

function readAll(): EmployeeResignation[] {
  migrateLegacyResignationRequests();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      return (JSON.parse(raw) as EmployeeResignation[]).map(migrateResignationRecord);
    }
  } catch {
    localStorage.removeItem(STORAGE_KEY);
  }
  return [];
}

function writeAll(records: EmployeeResignation[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
  window.dispatchEvent(new CustomEvent("resignation-data-changed"));
}

function auditId(): string {
  return `AUD-${Date.now().toString(36).toUpperCase()}`;
}

function appendAudit(
  record: EmployeeResignation,
  entry: Omit<ResignationAuditEntry, "id" | "createdAt"> & { createdAt?: string }
): EmployeeResignation {
  const history = record.statusHistory ?? [];
  return {
    ...record,
    statusHistory: [
      ...history,
      {
        id: auditId(),
        createdAt: entry.createdAt ?? new Date().toISOString(),
        ...entry,
      },
    ],
  };
}

export function generateResignationId(): string {
  return `RES-${Date.now().toString(36).toUpperCase()}`;
}

export function listAllResignations(): EmployeeResignation[] {
  return readAll();
}

export function getMyResignation(employeeId: string): EmployeeResignation | null {
  const normalized = normalizeEmployeeId(employeeId);
  return (
    readAll().find((r) => normalizeEmployeeId(r.employeeId) === normalized) ?? null
  );
}

export function getTeamResignations(
  managerIds: string[],
  managerName?: string
): EmployeeResignation[] {
  const normalizedIds = new Set(managerIds.map(normalizeEmployeeId));
  const normalizedName = managerName?.trim().toLowerCase();

  return readAll().filter((r) => {
    if (r.resignationStatus === "Draft") return false;
    if (r.reportingManagerId && normalizedIds.has(normalizeEmployeeId(r.reportingManagerId))) {
      return true;
    }
    if (normalizedName && r.reportingManager.trim().toLowerCase() === normalizedName) {
      return true;
    }
    return false;
  });
}

export function getSuperAdminResignationRequests(): EmployeeResignation[] {
  return readAll().filter((r) => r.resignationStatus !== "Draft");
}

export function saveResignation(
  record: EmployeeResignation,
  ctx?: ResignationActionContext
): EmployeeResignation {
  const records = readAll();
  const index = records.findIndex((r) => r.id === record.id);
  const withAudit =
    index >= 0 || (record.statusHistory?.length ?? 0) > 0
      ? record
      : appendAudit(record, {
          action: index >= 0 ? "Updated" : "Created",
          statusTo: record.resignationStatus,
          actorRole: ctx?.actorRole ?? "employee",
          actorName: ctx?.actorName,
        });

  if (index >= 0) records[index] = withAudit;
  else records.push(withAudit);

  writeAll(records);
  return withAudit;
}

export function patchResignation(
  id: string,
  patch: Partial<EmployeeResignation>,
  audit?: Omit<ResignationAuditEntry, "id" | "createdAt">
): EmployeeResignation | null {
  const records = readAll();
  const index = records.findIndex((r) => r.id === id);
  if (index < 0) return null;

  let updated: EmployeeResignation = { ...records[index], ...patch };
  if (audit) {
    updated = appendAudit(updated, audit);
  }

  records[index] = updated;
  writeAll(records);
  return updated;
}

export function submitResignationRecord(
  record: EmployeeResignation,
  ctx: ResignationActionContext
): EmployeeResignation {
  const now = new Date().toISOString();
  return patchResignation(
    record.id,
    {
      resignationStatus: "Pending Manager Approval",
      managerStatus: "Pending Manager Approval",
      adminStatus: "Awaiting Manager Review",
      submittedAt: now,
      readyForAdmin: false,
    },
    {
      action: "Submitted",
      statusFrom: record.resignationStatus,
      statusTo: "Pending Manager Approval",
      actorRole: ctx.actorRole,
      actorName: ctx.actorName,
    }
  )!;
}

export function managerApproveResignation(
  id: string,
  remarks: string | undefined,
  ctx: ResignationActionContext
): EmployeeResignation | null {
  const now = new Date().toISOString();
  return patchResignation(
    id,
    {
      resignationStatus: "Manager Approved",
      managerStatus: "Manager Approved",
      adminStatus: "Pending Admin Review",
      approvedAt: now,
      readyForAdmin: true,
      managerRemarks: remarks,
    },
    {
      action: "Manager Approved",
      statusFrom: "Pending Manager Approval",
      statusTo: "Manager Approved",
      actorRole: ctx.actorRole,
      actorName: ctx.actorName,
      remarks,
    }
  );
}

export function managerRejectResignation(
  id: string,
  remarks: string,
  ctx: ResignationActionContext
): EmployeeResignation | null {
  return patchResignation(
    id,
    {
      resignationStatus: "Manager Rejected",
      managerStatus: "Rejected By Manager",
      adminStatus: "Awaiting Manager Review",
      rejectedAt: new Date().toISOString(),
      readyForAdmin: false,
      managerRemarks: remarks,
    },
    {
      action: "Manager Rejected",
      statusFrom: "Pending Manager Approval",
      statusTo: "Rejected By Manager",
      actorRole: ctx.actorRole,
      actorName: ctx.actorName,
      remarks,
    }
  );
}

export function managerHoldResignation(
  id: string,
  remarks: string,
  ctx: ResignationActionContext
): EmployeeResignation | null {
  return patchResignation(
    id,
    {
      resignationStatus: "On Hold",
      managerStatus: "On Hold",
      managerRemarks: remarks,
    },
    {
      action: "Manager On Hold",
      statusTo: "On Hold",
      actorRole: ctx.actorRole,
      actorName: ctx.actorName,
      remarks,
    }
  );
}

export function adminApproveResignation(
  id: string,
  remarks: string | undefined,
  ctx: ResignationActionContext
): EmployeeResignation | null {
  const now = new Date().toISOString();
  return patchResignation(
    id,
    {
      resignationStatus: "HR Review Pending",
      adminStatus: "Admin Approved",
      adminApprovedAt: now,
      adminRemarks: remarks,
    },
    {
      action: "Admin Approved",
      statusFrom: "Pending Admin Review",
      statusTo: "Admin Approved",
      actorRole: ctx.actorRole,
      actorName: ctx.actorName,
      remarks,
    }
  );
}

export function adminRejectResignation(
  id: string,
  remarks: string,
  ctx: ResignationActionContext
): EmployeeResignation | null {
  return patchResignation(
    id,
    {
      resignationStatus: "Manager Rejected",
      adminStatus: "Admin Rejected",
      adminRemarks: remarks,
    },
    {
      action: "Admin Rejected",
      statusTo: "Admin Rejected",
      actorRole: ctx.actorRole,
      actorName: ctx.actorName,
      remarks,
    }
  );
}

export function adminHoldResignation(
  id: string,
  remarks: string,
  ctx: ResignationActionContext
): EmployeeResignation | null {
  return patchResignation(
    id,
    {
      adminStatus: "On Hold",
      adminRemarks: remarks,
    },
    {
      action: "Admin On Hold",
      statusTo: "On Hold",
      actorRole: ctx.actorRole,
      actorName: ctx.actorName,
      remarks,
    }
  );
}

export function adminStartOffboarding(
  id: string,
  ctx: ResignationActionContext
): EmployeeResignation | null {
  return patchResignation(
    id,
    {
      resignationStatus: "Offboarding Started",
      adminStatus: "Offboarding Started",
    },
    {
      action: "Offboarding Started",
      statusTo: "Offboarding Started",
      actorRole: ctx.actorRole,
      actorName: ctx.actorName,
    }
  );
}

function mapLegacyManagerStatus(status?: ResignationStatus): ManagerStatus | "Draft" {
  switch (status) {
    case "Draft":
      return "Draft";
    case "Manager Approved":
    case "HR Review Pending":
    case "Offboarding Started":
    case "Notice Period":
    case "Clearance Pending":
    case "Completed":
      return "Manager Approved";
    case "Manager Rejected":
      return "Rejected By Manager";
    case "On Hold":
      return "On Hold";
    default:
      return "Pending Manager Approval";
  }
}

function mapLegacyAdminStatus(raw: Partial<EmployeeResignation>): AdminStatus {
  if (raw.adminStatus) return raw.adminStatus as AdminStatus;
  if (raw.resignationStatus === "Offboarding Started") return "Offboarding Started";
  if (raw.readyForAdmin || raw.managerStatus === "Manager Approved") {
    return "Pending Admin Review";
  }
  return "Awaiting Manager Review";
}

export function migrateResignationRecord(raw: Partial<EmployeeResignation>): EmployeeResignation {
  const managerStatus = (raw.managerStatus ??
    mapLegacyManagerStatus(raw.resignationStatus)) as ManagerStatus | "Draft";
  const adminStatus = mapLegacyAdminStatus({ ...raw, managerStatus });

  return {
    ...(raw as EmployeeResignation),
    managerStatus,
    adminStatus,
    statusHistory: raw.statusHistory ?? [],
    readyForAdmin:
      raw.readyForAdmin ??
      (managerStatus === "Manager Approved" || adminStatus === "Pending Admin Review"),
  };
}
