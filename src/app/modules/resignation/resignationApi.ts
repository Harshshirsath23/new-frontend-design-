import type {
  EmployeeResignation,
  ResignationActionContext,
  ResignationFormValues,
} from "../../pages/employee/resignation/types";
import {
  adminApproveResignation,
  adminHoldResignation,
  adminRejectResignation,
  adminStartOffboarding,
  generateResignationId,
  getMyResignation,
  getSuperAdminResignationRequests,
  getTeamResignations,
  managerApproveResignation,
  managerHoldResignation,
  managerRejectResignation,
  migrateResignationRecord,
  saveResignation,
  submitResignationRecord,
} from "./resignationRepository";

/** API-ready resignation client — swap to HTTP when backend is ready */
export const resignationApi = {
  getMine: async (employeeId: string): Promise<EmployeeResignation | null> => {
    const record = getMyResignation(employeeId);
    return record ? migrateResignationRecord(record) : null;
  },

  listTeam: async (
    managerIds: string[],
    managerName?: string
  ): Promise<EmployeeResignation[]> => {
    return getTeamResignations(managerIds, managerName).map(migrateResignationRecord);
  },

  listSuperAdminRequests: async (): Promise<EmployeeResignation[]> => {
    return getSuperAdminResignationRequests().map(migrateResignationRecord);
  },

  saveDraft: async (
    details: Omit<
      EmployeeResignation,
      | "id"
      | "resignationStatus"
      | "managerStatus"
      | "adminStatus"
      | "statusHistory"
      | "readyForAdmin"
    >,
    values: ResignationFormValues,
    ctx: ResignationActionContext
  ): Promise<EmployeeResignation> => {
    const existing = getMyResignation(details.employeeId);
    const record: EmployeeResignation = migrateResignationRecord({
      id: existing?.id ?? generateResignationId(),
      ...details,
      resignationDate: values.resignationDate,
      requestedLastWorkingDay: values.requestedLastWorkingDay,
      reason: values.reason,
      additionalComments: values.additionalComments || undefined,
      attachmentName: values.attachmentName,
      resignationStatus: "Draft",
      managerStatus: "Draft",
      adminStatus: "Awaiting Manager Review",
      statusHistory: existing?.statusHistory ?? [],
      readyForAdmin: false,
      submittedAt: existing?.submittedAt,
      approvedAt: existing?.approvedAt,
      managerRemarks: existing?.managerRemarks,
      adminRemarks: existing?.adminRemarks,
    });
    return migrateResignationRecord(saveResignation(record, ctx));
  },

  submit: async (
    details: Omit<
      EmployeeResignation,
      | "id"
      | "resignationStatus"
      | "managerStatus"
      | "adminStatus"
      | "statusHistory"
      | "readyForAdmin"
    >,
    values: ResignationFormValues,
    ctx: ResignationActionContext
  ): Promise<EmployeeResignation> => {
    const draft = await resignationApi.saveDraft(details, values, ctx);
    return migrateResignationRecord(submitResignationRecord(draft, ctx)!);
  },

  managerApprove: (id: string, remarks: string | undefined, ctx: ResignationActionContext) =>
    managerApproveResignation(id, remarks, ctx),

  managerReject: (id: string, remarks: string, ctx: ResignationActionContext) =>
    managerRejectResignation(id, remarks, ctx),

  managerHold: (id: string, remarks: string, ctx: ResignationActionContext) =>
    managerHoldResignation(id, remarks, ctx),

  adminApprove: (id: string, remarks: string | undefined, ctx: ResignationActionContext) =>
    adminApproveResignation(id, remarks, ctx),

  adminReject: (id: string, remarks: string, ctx: ResignationActionContext) =>
    adminRejectResignation(id, remarks, ctx),

  adminHold: (id: string, remarks: string, ctx: ResignationActionContext) =>
    adminHoldResignation(id, remarks, ctx),

  adminStartOffboarding: (id: string, ctx: ResignationActionContext) =>
    adminStartOffboarding(id, ctx),
};

export type ResignationApi = typeof resignationApi;
