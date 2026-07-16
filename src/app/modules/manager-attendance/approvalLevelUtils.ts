import type { ApprovalTimelineEntry } from "../../../api/managerAttendanceTypes";
import type { LeaveApplicationAPI } from "../leaves/types";

export type ApprovalLevelState = "approved" | "pending" | "rejected" | "not_started" | "hidden";

export interface ApprovalLevels {
  level1: ApprovalLevelState;
  level2: ApprovalLevelState;
}

export function mapWorkflowStatus(status: string | null | undefined): ApprovalLevelState {
  const normalized = (status ?? "").toUpperCase();
  if (normalized === "APPROVED") return "approved";
  if (normalized === "REJECTED") return "rejected";
  if (normalized === "PENDING") return "pending";
  return "not_started";
}

export function levelsAfterManagerApproval(): ApprovalLevels {
  return { level1: "approved", level2: "pending" };
}

/** Short leave is a 1-step workflow — Level 2 (Admin) must not appear. */
export function levelsShortLeaveApproved(): ApprovalLevels {
  return { level1: "approved", level2: "hidden" };
}

export function levelsFullyApproved(): ApprovalLevels {
  return { level1: "approved", level2: "approved" };
}

export function levelsFromRegStatuses(
  managerStatus: string | null | undefined,
  adminStatus: string | null | undefined,
  finalStatus?: string | null,
): ApprovalLevels {
  const final = (finalStatus ?? "").toUpperCase();
  if (final === "FULLY_APPROVED") return levelsFullyApproved();
  if (final === "REJECTED") {
    const l1 = mapWorkflowStatus(managerStatus);
    const l2 = mapWorkflowStatus(adminStatus);
    if (l1 === "rejected") return { level1: "rejected", level2: l2 === "not_started" ? "not_started" : l2 };
    if (l2 === "rejected") return { level1: l1 === "approved" ? "approved" : l1, level2: "rejected" };
    return { level1: l1, level2: l2 };
  }
  return {
    level1: mapWorkflowStatus(managerStatus),
    level2: mapWorkflowStatus(adminStatus),
  };
}

export function levelsFromTimeline(entries: ApprovalTimelineEntry[] | undefined): ApprovalLevels {
  if (!entries?.length) return { level1: "not_started", level2: "not_started" };

  const byOrder = (order: number) =>
    entries.find((e) => e.step_order === order) ?? entries[order - 1];

  const managerEntry =
    entries.find((e) => e.approver_type === "reporting_manager") ?? byOrder(1);
  const adminEntry =
    entries.find((e) => e.approver_type === "hr" || e.approver_type === "admin") ?? byOrder(2);

  const allApproved = entries.every((e) => (e.status ?? "").toUpperCase() === "APPROVED");
  if (allApproved && entries.length >= 2) return levelsFullyApproved();

  return {
    level1: mapWorkflowStatus(managerEntry?.status),
    level2: mapWorkflowStatus(adminEntry?.status),
  };
}

export function levelsFromLeaveApplication(
  app: LeaveApplicationAPI | undefined,
  managerJustApproved = false,
): ApprovalLevels {
  const isShortLeave = app.request_type === "short_leave";
  const isOutDuty = app.request_type === "out_duty";
  const isSingleStepOther = isShortLeave || isOutDuty;

  if (managerJustApproved) {
    return isSingleStepOther ? levelsShortLeaveApproved() : levelsAfterManagerApproval();
  }

  const status = (app?.leave_status ?? app?.status ?? "").toUpperCase();
  if (status === "APPROVED" || status === "AUTO_APPROVED") {
    return isSingleStepOther ? levelsShortLeaveApproved() : levelsFullyApproved();
  }
  if (status === "REJECTED") {
    return isSingleStepOther
      ? { level1: "rejected", level2: "hidden" }
      : { level1: "rejected", level2: "not_started" };
  }

  const approvals = app?.approvals;
  if (approvals?.length) {
    const l1 = approvals.find((a) => a.approval_level === 1);
    const l2 = approvals.find((a) => a.approval_level === 2);
    if (isSingleStepOther) {
      return {
        level1: mapWorkflowStatus(l1?.status),
        level2: "hidden",
      };
    }
    return {
      level1: mapWorkflowStatus(l1?.status),
      level2: l2 ? mapWorkflowStatus(l2.status) : "not_started",
    };
  }

  return isSingleStepOther
    ? { level1: "not_started", level2: "hidden" }
    : { level1: "not_started", level2: "not_started" };
}

export function mergeApprovalLevels(
  rowLevels: ApprovalLevels | undefined,
  enriched: ApprovalLevels | undefined,
): ApprovalLevels | undefined {
  if (!rowLevels && !enriched) return undefined;
  if (!enriched) return rowLevels;
  if (!rowLevels) return enriched;
  return {
    level1:
      rowLevels.level1 !== "not_started" && rowLevels.level1 !== "hidden"
        ? rowLevels.level1
        : enriched.level1,
    level2:
      rowLevels.level2 === "hidden" || enriched.level2 === "hidden"
        ? "hidden"
        : rowLevels.level2 !== "not_started"
          ? rowLevels.level2
          : enriched.level2,
  };
}
