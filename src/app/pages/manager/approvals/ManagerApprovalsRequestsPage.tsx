import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Search,
  RefreshCw,
  CheckCircle2,
  XCircle,
  Clock,
  ChevronRight,
  CalendarDays,
  User,
  FileText,
  Loader2,
} from "lucide-react";
import { Input } from "../../../components/ui/input";
import { Button } from "../../../components/ui/button";
import { cn } from "../../../components/ui/utils";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from "../../../components/ui/drawer";
import { Textarea } from "../../../components/ui/textarea";
import {
  useManagerTeamLeaveApplications,
  useManagerWithdrawalRequests,
} from "../../../modules/leaves/useLeaves";
import { useManagerLeaveData } from "../leaves/ManagerLeaveDataContext";
import {
  useManagerLeaveApplicationApprove,
  useManagerShortLeaveApprove,
  useManagerOutDutyApprove,
  useManagerWithdrawalApprove,
} from "../../../modules/leaves/useLeaves";
import { useManagerApprovals } from "../../../hooks/useManagerApprovals";
import {
  mergeOvertimeDetail,
  mergeRegularizationDetail,
} from "../../../modules/manager-attendance/approvalsMappers";
import {
  approveManagerOvertime,
  approveManagerRegularization,
  fetchManagerOvertimeDetail,
  fetchManagerRegularizationDetail,
  ManagerAttendanceApiError,
} from "../../../../api/managerAttendanceClient";
import { EmployeeLeaveStatusBadge } from "../../../components/leaves/employee/EmployeeLeaveStatusBadge";
import { LeaveTypePill } from "../../../components/leaves/employee/LeaveTypePill";
import { formatLeaveShortDate } from "../../../components/leaves/employee/leaveDateUtils";
import { LeaveDocumentViewButton } from "../../../components/leaves/shared/LeaveDocumentViewButton";
import { useManagerLeaveApplicationDetail } from "../../../modules/leaves/useLeaves";
import {
  ApiAttendanceRejectDialog,
  ApiLeaveRejectDialog,
  ApiWithdrawalRejectDialog,
} from "./ApprovalRejectDialogs";
import {
  asApprovedRow,
  formatApprovalDate,
  isAttendanceRow,
  isLeaveRow,
  leaveApiToRow,
  matchesSearch,
  withdrawalApiToRow,
  type RequestRow,
} from "./approvalRowMappers";
import { ApprovalLevelIndicator } from "./ApprovalLevelIndicator";
import {
  levelsAfterManagerApproval,
  levelsFromLeaveApplication,
  levelsFromRegStatuses,
  levelsFromTimeline,
  levelsShortLeaveApproved,
  mergeApprovalLevels,
  type ApprovalLevels,
} from "../../../modules/manager-attendance/approvalLevelUtils";

type MainTab = "Pending" | "Approved" | "Rejected";
type SectionTab = "Attendance" | "Leave";

const TAB_MS = "duration-150 transition-colors";
const ATTENDANCE_LIST_PARAMS = { page: 1, per_page: 100 } as const;

function StatusChip({ status }: { status: string }) {
  const n = status.toLowerCase();
  const styles =
    n === "approved"
      ? "border-emerald-200 bg-emerald-50 text-emerald-700"
      : n === "rejected"
        ? "border-rose-200 bg-rose-50 text-rose-700"
        : n === "pending"
          ? "border-amber-200 bg-amber-50 text-amber-800"
          : "border-border bg-muted text-muted-foreground";
  return (
    <span className={cn("inline-flex rounded-md border px-2 py-0.5 text-[11px] font-medium", styles)}>
      {status}
    </span>
  );
}

function ColumnTab({
  label,
  count,
  active,
  onClick,
}: {
  label: string;
  count: number;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex flex-1 flex-col items-center justify-center rounded-lg border px-4 py-4 text-center",
        TAB_MS,
        active
          ? "border-primary bg-primary text-white shadow-sm"
          : "border-border bg-card hover:bg-muted/30",
      )}
    >
      <span className={cn("text-sm font-semibold", active ? "text-white" : "text-foreground")}>{label}</span>
      <span className={cn("mt-1 text-2xl font-bold tabular-nums", active ? "text-white" : "text-foreground")}>
        {count}
      </span>
      <span className={cn("mt-0.5 text-[11px]", active ? "text-white/90" : "text-muted-foreground")}>requests</span>
    </button>
  );
}

function SectionTabButton({
  label,
  count,
  active,
  onClick,
}: {
  label: string;
  count: number;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "inline-flex flex-1 items-center justify-center gap-2 rounded-md px-3 py-2 text-sm font-medium sm:flex-none",
        TAB_MS,
        active ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
      )}
    >
      {label}
      <span
        className={cn(
          "inline-flex min-w-[1.25rem] items-center justify-center rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums",
          active ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground",
        )}
      >
        {count}
      </span>
    </button>
  );
}

function RequestListRow({
  row,
  mainTab,
  onOpen,
  onApprove,
  onReject,
}: {
  row: RequestRow;
  mainTab: MainTab;
  onOpen: () => void;
  onApprove: (e: React.MouseEvent) => void;
  onReject: (e: React.MouseEvent) => void;
}) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className="group flex w-full items-center gap-3 border-b border-border px-5 py-3.5 text-left last:border-b-0 hover:bg-muted/30 sm:gap-4"
    >
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="text-sm font-medium text-foreground">{row.employeeName}</span>
          <span className="text-xs text-muted-foreground">{row.employeeId}</span>
        </div>
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
          <span>{row.requestType}</span>
          <span className="hidden sm:inline">·</span>
          <span>{formatApprovalDate(row.requestDate || row.effectiveDate)}</span>
          <span className="hidden sm:inline">·</span>
          <span>Submitted {formatApprovalDate(row.submittedOn)}</span>
        </div>
      </div>
      <div className="hidden shrink-0 sm:block">
        <p className="text-[11px] text-muted-foreground">Request ID</p>
        <p className="text-xs font-mono text-foreground">{row.requestId}</p>
      </div>
      <div className="shrink-0">
        {mainTab === "Approved" && row.approvalLevels ? (
          <ApprovalLevelIndicator levels={row.approvalLevels} compact />
        ) : row.source === "api-leave" && row._apiLeave ? (
          <EmployeeLeaveStatusBadge status={row._apiLeave.leave_status} />
        ) : (
          <StatusChip status={row.status} />
        )}
      </div>
      {mainTab === "Pending" ? (
        <div className="flex shrink-0 items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
          <Button type="button" size="sm" variant="outline" className="h-8 px-2.5 text-xs" onClick={onReject}>
            Reject
          </Button>
          <Button type="button" size="sm" className="h-8 px-2.5 text-xs" onClick={onApprove}>
            Approve
          </Button>
        </div>
      ) : (
        <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground opacity-60 group-hover:opacity-100" />
      )}
    </button>
  );
}

function resolveRowLevels(row: RequestRow, enriched?: ApprovalLevels): ApprovalLevels | undefined {
  const merged = mergeApprovalLevels(row.approvalLevels, enriched);
  if (merged) return merged;
  const leaveStatus = (row._apiLeave?.leave_status ?? row._apiLeave?.status ?? "").toUpperCase();
  if (leaveStatus === "APPROVED" || leaveStatus === "AUTO_APPROVED") {
    return levelsFromLeaveApplication(row._apiLeave);
  }
  return undefined;
}

export default function ManagerApprovalsRequestsPage() {
  const { teamPendingWithdrawals, refreshTeam } = useManagerLeaveData();
  const teamLeaveInboxQ = useManagerTeamLeaveApplications("inbox");
  const teamLeaveManagerApprovedQ = useManagerTeamLeaveApplications("all", {
    managerAction: "approved",
  });
  const teamLeaveManagerRejectedQ = useManagerTeamLeaveApplications("all", {
    managerAction: "rejected",
  });
  const teamRejectedWithdrawalsQ = useManagerWithdrawalRequests({ status: "rejected" });
  const approveLeave = useManagerLeaveApplicationApprove();
  const approveShortLeave = useManagerShortLeaveApprove();
  const approveOutDuty = useManagerOutDutyApprove();
  const approveWithdrawal = useManagerWithdrawalApprove();

  const [mainTab, setMainTab] = useState<MainTab>("Pending");
  const [section, setSection] = useState<SectionTab>("Attendance");
  const [query, setQuery] = useState("");
  const [drawerRow, setDrawerRow] = useState<RequestRow | null>(null);
  const leaveDetailId =
    drawerRow?.source === "api-leave" &&
    drawerRow._apiLeave?.id &&
    drawerRow._apiLeave.request_type !== "short_leave" &&
    drawerRow._apiLeave.request_type !== "out_duty"
      ? drawerRow._apiLeave.id
      : null;
  const leaveDetailQuery = useManagerLeaveApplicationDetail(leaveDetailId);
  const [detailLoading, setDetailLoading] = useState(false);
  const [remarks, setRemarks] = useState("");
  const [actionBusy, setActionBusy] = useState(false);
  const [apiRejectTarget, setApiRejectTarget] = useState<RequestRow | null>(null);
  const [withdrawalRejectTarget, setWithdrawalRejectTarget] = useState<RequestRow | null>(null);
  const [attendanceRejectTarget, setAttendanceRejectTarget] = useState<RequestRow | null>(null);
  const [localApprovedAttendance, setLocalApprovedAttendance] = useState<RequestRow[]>([]);
  const [localApprovedLeave, setLocalApprovedLeave] = useState<RequestRow[]>([]);
  const [localRejectedAttendanceIds, setLocalRejectedAttendanceIds] = useState<Set<string>>(
    () => new Set(),
  );
  const [localRejectedLeaveIds, setLocalRejectedLeaveIds] = useState<Set<string>>(() => new Set());
  const [levelEnrichment, setLevelEnrichment] = useState<Record<string, ApprovalLevels>>({});
  const enrichedFetchRef = useRef<Set<string>>(new Set());
  const [toast, setToast] = useState<{ message: string; type: "success" | "error" } | null>(null);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3000);
    return () => clearTimeout(t);
  }, [toast]);

  const showToast = (message: string, type: "success" | "error" = "success") =>
    setToast({ message, type });

  const {
    rows: pendingAttendanceRows,
    loading: pendingAttendanceLoading,
    error: pendingAttendanceError,
    reload: reloadPendingAttendance,
  } = useManagerApprovals({ status: "PENDING", ...ATTENDANCE_LIST_PARAMS });

  const {
    rows: approvedAttendanceRows,
    loading: approvedAttendanceLoading,
    error: approvedAttendanceError,
    reload: reloadApprovedAttendance,
  } = useManagerApprovals({ status: "APPROVED", ...ATTENDANCE_LIST_PARAMS });

  const {
    rows: rejectedAttendanceRows,
    loading: rejectedAttendanceLoading,
    error: rejectedAttendanceError,
    reload: reloadRejectedAttendance,
  } = useManagerApprovals({ status: "REJECTED", ...ATTENDANCE_LIST_PARAMS });

  const reloadAllAttendance = useCallback(() => {
    reloadPendingAttendance();
    reloadApprovedAttendance();
    reloadRejectedAttendance();
  }, [reloadPendingAttendance, reloadApprovedAttendance, reloadRejectedAttendance]);

  const attendanceError =
    mainTab === "Pending"
      ? pendingAttendanceError
      : mainTab === "Approved"
        ? approvedAttendanceError
        : rejectedAttendanceError;

  const attendanceLoading =
    mainTab === "Pending"
      ? pendingAttendanceLoading
      : mainTab === "Approved"
        ? approvedAttendanceLoading
        : rejectedAttendanceLoading;

  const refreshLeaveQueue = useCallback(async () => {
    await Promise.all([
      teamLeaveInboxQ.refresh(),
      teamLeaveManagerApprovedQ.refresh(),
      teamLeaveManagerRejectedQ.refresh(),
      teamRejectedWithdrawalsQ.refresh(),
      refreshTeam(),
    ]);
  }, [
    teamLeaveInboxQ,
    teamLeaveManagerApprovedQ,
    teamLeaveManagerRejectedQ,
    teamRejectedWithdrawalsQ,
    refreshTeam,
  ]);

  const localApprovedAttendanceIds = useMemo(
    () => new Set(localApprovedAttendance.map((r) => r.id)),
    [localApprovedAttendance],
  );
  const localApprovedLeaveIds = useMemo(
    () => new Set(localApprovedLeave.map((r) => r.id)),
    [localApprovedLeave],
  );

  const pendingLeaveRows = useMemo<RequestRow[]>(
    () =>
      [...(teamLeaveInboxQ.data ?? []).map(leaveApiToRow), ...teamPendingWithdrawals.map(withdrawalApiToRow)].filter(
        isLeaveRow,
      ),
    [teamLeaveInboxQ.data, teamPendingWithdrawals],
  );

  const approvedLeaveRows = useMemo(
    () =>
      (teamLeaveManagerApprovedQ.data ?? [])
        .map((app) => asApprovedRow(leaveApiToRow(app)))
        .filter(isLeaveRow),
    [teamLeaveManagerApprovedQ.data],
  );

  const rejectedLeaveRows = useMemo(
    () =>
      [
        ...(teamLeaveManagerRejectedQ.data ?? []).map(leaveApiToRow),
        ...(teamRejectedWithdrawalsQ.data ?? []).map(withdrawalApiToRow),
      ].filter(isLeaveRow),
    [teamLeaveManagerRejectedQ.data, teamRejectedWithdrawalsQ.data],
  );

  const pendingAttendanceBase = useMemo(
    () =>
      pendingAttendanceRows.filter(
        (r) =>
          isAttendanceRow(r) &&
          r.status === "Pending" &&
          !localApprovedAttendanceIds.has(r.id) &&
          !localRejectedAttendanceIds.has(r.id),
      ),
    [pendingAttendanceRows, localApprovedAttendanceIds, localRejectedAttendanceIds],
  );

  const approvedAttendanceBase = useMemo(() => {
    const fromApi = approvedAttendanceRows.filter((r) => isAttendanceRow(r));
    const apiIds = new Set(fromApi.map((r) => r.id));
    const fromLocal = localApprovedAttendance.filter(
      (r) => isAttendanceRow(r) && !apiIds.has(r.id),
    );
    return [...fromLocal, ...fromApi];
  }, [approvedAttendanceRows, localApprovedAttendance]);

  const rejectedAttendanceBase = useMemo(
    () => rejectedAttendanceRows.filter((r) => isAttendanceRow(r)),
    [rejectedAttendanceRows],
  );

  const pendingLeaveBase = useMemo(
    () =>
      pendingLeaveRows.filter(
        (r) =>
          isLeaveRow(r) &&
          r.status === "Pending" &&
          !localApprovedLeaveIds.has(r.id) &&
          !localRejectedLeaveIds.has(r.id),
      ),
    [pendingLeaveRows, localApprovedLeaveIds, localRejectedLeaveIds],
  );

  const approvedLeaveBase = useMemo(() => {
    const fromApi = approvedLeaveRows;
    const apiIds = new Set(fromApi.map((r) => r.id));
    const fromLocal = localApprovedLeave.filter((r) => isLeaveRow(r) && !apiIds.has(r.id));
    return [...fromLocal, ...fromApi];
  }, [approvedLeaveRows, localApprovedLeave]);

  const rejectedLeaveBase = useMemo(() => rejectedLeaveRows, [rejectedLeaveRows]);

  const pendingAttendance = useMemo(
    () => pendingAttendanceBase.filter((r) => matchesSearch(r, query)),
    [pendingAttendanceBase, query],
  );

  const approvedAttendance = useMemo(
    () => approvedAttendanceBase.filter((r) => matchesSearch(r, query)),
    [approvedAttendanceBase, query],
  );

  const rejectedAttendance = useMemo(
    () => rejectedAttendanceBase.filter((r) => matchesSearch(r, query)),
    [rejectedAttendanceBase, query],
  );

  const pendingLeave = useMemo(
    () => pendingLeaveBase.filter((r) => matchesSearch(r, query)),
    [pendingLeaveBase, query],
  );

  const approvedLeave = useMemo(
    () => approvedLeaveBase.filter((r) => matchesSearch(r, query)),
    [approvedLeaveBase, query],
  );

  const rejectedLeave = useMemo(
    () => rejectedLeaveBase.filter((r) => matchesSearch(r, query)),
    [rejectedLeaveBase, query],
  );

  const pendingAttendanceCount = pendingAttendanceBase.length;
  const pendingLeaveCount = pendingLeaveBase.length;
  const approvedAttendanceCount = approvedAttendanceBase.length;
  const approvedLeaveCount = approvedLeaveBase.length;
  const rejectedAttendanceCount = rejectedAttendanceBase.length;
  const rejectedLeaveCount = rejectedLeaveBase.length;
  const totalPending = pendingAttendanceCount + pendingLeaveCount;
  const totalApproved = approvedAttendanceCount + approvedLeaveCount;
  const totalRejected = rejectedAttendanceCount + rejectedLeaveCount;

  const sectionCount =
    mainTab === "Pending"
      ? section === "Attendance"
        ? pendingAttendanceCount
        : pendingLeaveCount
      : mainTab === "Approved"
        ? section === "Attendance"
          ? approvedAttendanceCount
          : approvedLeaveCount
        : section === "Attendance"
          ? rejectedAttendanceCount
          : rejectedLeaveCount;

  const activeRows = useMemo(() => {
    const base =
      mainTab === "Pending"
        ? section === "Attendance"
          ? pendingAttendance
          : pendingLeave
        : mainTab === "Approved"
          ? section === "Attendance"
            ? approvedAttendance
            : approvedLeave
          : section === "Attendance"
            ? rejectedAttendance
            : rejectedLeave;
    return base.map((row) => ({
      ...row,
      approvalLevels: resolveRowLevels(row, levelEnrichment[row.id]),
    }));
  }, [
    mainTab,
    section,
    pendingAttendance,
    pendingLeave,
    approvedAttendance,
    approvedLeave,
    rejectedAttendance,
    rejectedLeave,
    levelEnrichment,
  ]);

  useEffect(() => {
    if (mainTab !== "Approved") return;

    const targets = section === "Attendance" ? approvedAttendance : approvedLeave;
    let cancelled = false;

    void (async () => {
      for (const row of targets) {
        if (cancelled || enrichedFetchRef.current.has(row.id)) continue;
        if (row.approvalLevels?.level1 === "approved" && row.approvalLevels.level2 !== "not_started") {
          enrichedFetchRef.current.add(row.id);
          continue;
        }

        enrichedFetchRef.current.add(row.id);
        try {
          let levels: ApprovalLevels | undefined;
          if (row.source === "api-reg" && row.attendanceRegId) {
            const detail = await fetchManagerRegularizationDetail(row.attendanceRegId);
            levels = levelsFromRegStatuses(
              detail.manager_approval_status,
              detail.admin_approval_status,
              detail.final_status,
            );
          } else if (row.source === "api-ot" && row.attendanceOtId) {
            const detail = await fetchManagerOvertimeDetail(row.attendanceOtId);
            levels = levelsFromTimeline(detail.timeline);
          } else if (row._apiLeave) {
            levels = levelsFromLeaveApplication(row._apiLeave);
          }
          if (!cancelled && levels) {
            setLevelEnrichment((prev) => ({ ...prev, [row.id]: levels }));
          }
        } catch {
          enrichedFetchRef.current.delete(row.id);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [mainTab, section, approvedAttendance, approvedLeave]);

  const markLocallyApproved = useCallback((row: RequestRow, levels?: ApprovalLevels) => {
    const approved = asApprovedRow(row, levels ?? levelsAfterManagerApproval());
    if (isAttendanceRow(row)) {
      setLocalApprovedAttendance((prev) => [approved, ...prev.filter((r) => r.id !== row.id)]);
      setLevelEnrichment((prev) => ({ ...prev, [row.id]: approved.approvalLevels! }));
      setMainTab("Approved");
      setSection("Attendance");
      return;
    }
    if (isLeaveRow(row)) {
      setLocalApprovedLeave((prev) => [approved, ...prev.filter((r) => r.id !== row.id)]);
      setLevelEnrichment((prev) => ({ ...prev, [row.id]: approved.approvalLevels! }));
      setMainTab("Approved");
      setSection("Leave");
    }
  }, []);

  const openDrawer = async (row: RequestRow) => {
    const levels = resolveRowLevels(row, levelEnrichment[row.id]);
    setDrawerRow({ ...row, approvalLevels: levels });
    setRemarks("");

    if (row.source !== "api-reg" && row.source !== "api-ot") return;

    setDetailLoading(true);
    try {
      if (row.source === "api-reg" && row.attendanceRegId) {
        const detail = await fetchManagerRegularizationDetail(row.attendanceRegId);
        const merged = mergeRegularizationDetail(row, detail);
        setDrawerRow((current) => (current?.id === row.id ? merged : current));
        if (merged.approvalLevels) {
          setLevelEnrichment((prev) => ({ ...prev, [row.id]: merged.approvalLevels! }));
        }
      } else if (row.source === "api-ot" && row.attendanceOtId) {
        const detail = await fetchManagerOvertimeDetail(row.attendanceOtId);
        const merged = mergeOvertimeDetail(row, detail);
        setDrawerRow((current) => (current?.id === row.id ? merged : current));
        if (merged.approvalLevels) {
          setLevelEnrichment((prev) => ({ ...prev, [row.id]: merged.approvalLevels! }));
        }
      }
    } catch (err) {
      showToast(
        err instanceof ManagerAttendanceApiError ? err.message : "Could not load request details.",
        "error",
      );
    } finally {
      setDetailLoading(false);
    }
  };

  const handleApprove = async (row: RequestRow, inlineRemarks?: string) => {
    const finalRemarks = inlineRemarks ?? remarks;
    setActionBusy(true);
    try {
      if (row.source === "api-leave" && row._apiLeave) {
        if (row._apiLeave.request_type === "short_leave") {
          await approveShortLeave.mutateAsync(row._apiLeave.id);
          await refreshLeaveQueue();
          markLocallyApproved(row, levelsShortLeaveApproved());
        } else if (row._apiLeave.request_type === "out_duty") {
          await approveOutDuty.mutateAsync(row._apiLeave.id);
          await refreshLeaveQueue();
          markLocallyApproved(row, levelsShortLeaveApproved());
        } else {
          await approveLeave.mutateAsync(row._apiLeave.id);
          await refreshLeaveQueue();
          markLocallyApproved(row);
        }
        showToast(`${row.requestId} approved.`);
      } else if (row.source === "api-leave-withdrawal" && row._apiWithdrawal) {
        await approveWithdrawal.mutateAsync({ id: row._apiWithdrawal.id, remarks: finalRemarks });
        await refreshLeaveQueue();
        markLocallyApproved(row);
        showToast(`${row.requestId} approved.`);
      } else if (row.source === "api-reg" && row.attendanceRegId) {
        await approveManagerRegularization(row.attendanceRegId, { remarks: finalRemarks });
        try {
          const detail = await fetchManagerRegularizationDetail(row.attendanceRegId);
          const levels = levelsFromRegStatuses(
            detail.manager_approval_status,
            detail.admin_approval_status,
            detail.final_status,
          );
          markLocallyApproved(mergeRegularizationDetail(row, detail), levels);
        } catch {
          markLocallyApproved(row);
        }
        reloadAllAttendance();
        showToast(`${row.requestId} approved.`);
      } else if (row.source === "api-ot" && row.attendanceOtId) {
        await approveManagerOvertime(row.attendanceOtId, {
          remarks: finalRemarks,
          approved_ot_mins: row.claimedOtMins,
        });
        try {
          const detail = await fetchManagerOvertimeDetail(row.attendanceOtId);
          const levels = levelsFromTimeline(detail.timeline);
          markLocallyApproved(mergeOvertimeDetail(row, detail), levels);
        } catch {
          markLocallyApproved(row);
        }
        reloadAllAttendance();
        showToast(`${row.requestId} approved.`);
      }
      setDrawerRow(null);
      setRemarks("");
    } catch (err) {
      showToast(
        err instanceof ManagerAttendanceApiError ? err.message : "Approval failed.",
        "error",
      );
    } finally {
      setActionBusy(false);
    }
  };

  const triggerRejectDialog = (row: RequestRow) => {
    setDrawerRow(null);
    if (row.source === "api-leave") setApiRejectTarget(row);
    else if (row.source === "api-leave-withdrawal") setWithdrawalRejectTarget(row);
    else setAttendanceRejectTarget(row);
  };

  const isLoading =
    (section === "Attendance" && attendanceLoading) ||
    (section === "Leave" && mainTab === "Pending" && teamLeaveInboxQ.isLoading) ||
    (section === "Leave" && mainTab === "Approved" && teamLeaveManagerApprovedQ.isLoading) ||
    (section === "Leave" &&
      mainTab === "Rejected" &&
      (teamLeaveManagerRejectedQ.isLoading || teamRejectedWithdrawalsQ.isLoading));

  const sectionLabel =
    mainTab === "Pending"
      ? section === "Attendance"
        ? "Attendance Requests"
        : "Leave Requests"
      : mainTab === "Approved"
        ? section === "Attendance"
          ? "Attendance History"
          : "Leave History"
        : section === "Attendance"
          ? "Rejected Attendance"
          : "Rejected Leave";

  const attendanceSectionCount =
    mainTab === "Pending"
      ? pendingAttendanceCount
      : mainTab === "Approved"
        ? approvedAttendanceCount
        : rejectedAttendanceCount;

  const leaveSectionCount =
    mainTab === "Pending"
      ? pendingLeaveCount
      : mainTab === "Approved"
        ? approvedLeaveCount
        : rejectedLeaveCount;

  const mainTabSectionsLabel =
    mainTab === "Pending"
      ? "Pending sections"
      : mainTab === "Approved"
        ? "Approved sections"
        : "Rejected sections";

  return (
    <div className="portal-page mx-auto w-full max-w-7xl space-y-4">
      {toast && (
        <div className="fixed right-4 top-4 z-50 flex items-center gap-2 rounded-lg border border-border bg-card px-4 py-2.5 text-sm shadow-sm">
          {toast.type === "success" ? (
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          ) : (
            <XCircle className="h-4 w-4 text-rose-600" />
          )}
          {toast.message}
        </div>
      )}

      <div className="rounded-xl border border-border bg-card shadow-sm">
        <div className="flex flex-col gap-3 border-b border-border p-4 md:flex-row md:items-center md:justify-between md:p-5">
          <div className="relative min-w-0 flex-1 md:max-w-xl">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search name, employee code, request ID, type…"
              className="h-9 border-border bg-background pl-9"
            />
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-9 shrink-0"
            onClick={() => {
              setLocalApprovedAttendance([]);
              setLocalApprovedLeave([]);
              setLocalRejectedAttendanceIds(new Set());
              setLocalRejectedLeaveIds(new Set());
              setLevelEnrichment({});
              enrichedFetchRef.current.clear();
              void refreshLeaveQueue();
              reloadAllAttendance();
            }}
          >
            <RefreshCw
              className={cn(
                "mr-2 h-4 w-4",
                (pendingAttendanceLoading ||
                  approvedAttendanceLoading ||
                  rejectedAttendanceLoading ||
                  teamLeaveInboxQ.isLoading) &&
                  "animate-spin",
              )}
            />
            Refresh
          </Button>
        </div>

        <div className="grid grid-cols-3 gap-3 p-4 md:p-5">
          <ColumnTab
            label="Pending"
            count={totalPending}
            active={mainTab === "Pending"}
            onClick={() => setMainTab("Pending")}
          />
          <ColumnTab
            label="Approved"
            count={totalApproved}
            active={mainTab === "Approved"}
            onClick={() => setMainTab("Approved")}
          />
          <ColumnTab
            label="Rejected"
            count={totalRejected}
            active={mainTab === "Rejected"}
            onClick={() => setMainTab("Rejected")}
          />
        </div>

        <div className="border-t border-border px-4 py-3 md:px-5">
          <p className="mb-2 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
            {mainTabSectionsLabel}
          </p>
          <div className="inline-flex w-full rounded-lg border border-border bg-muted/30 p-1 sm:w-auto">
            <SectionTabButton
              label="Attendance"
              count={attendanceSectionCount}
              active={section === "Attendance"}
              onClick={() => setSection("Attendance")}
            />
            <SectionTabButton
              label="Leave"
              count={leaveSectionCount}
              active={section === "Leave"}
              onClick={() => setSection("Leave")}
            />
          </div>
        </div>
      </div>

      {attendanceError && section === "Attendance" ? (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-300">
          {attendanceError}
        </div>
      ) : null}

      <div>
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-sm font-medium text-foreground">{sectionLabel}</h2>
          <span className="text-xs text-muted-foreground tabular-nums">{sectionCount} items</span>
        </div>

        <div className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
          {isLoading && activeRows.length === 0 ? (
            <div className="flex items-center justify-center gap-2 px-4 py-16 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              Loading requests…
            </div>
          ) : activeRows.length === 0 ? (
            <div className="px-6 py-16 text-center text-sm text-muted-foreground">
              {mainTab === "Pending"
                ? "No pending requests in this section."
                : mainTab === "Approved"
                  ? "No approved history in this section."
                  : "No rejected requests in this section."}
            </div>
          ) : (
            <>
              <div
                className={cn(
                  "hidden border-b border-border bg-muted/20 px-5 py-2.5 text-[11px] font-medium uppercase tracking-wide text-muted-foreground sm:grid sm:gap-4",
                  mainTab === "Approved"
                    ? "sm:grid-cols-[1fr_120px_minmax(160px,auto)_auto]"
                    : "sm:grid-cols-[1fr_120px_100px_140px]",
                )}
              >
                <span>Employee / Request</span>
                <span>Request ID</span>
                <span>{mainTab === "Approved" ? "Approval levels" : "Status"}</span>
                <span className="text-right">{mainTab === "Pending" ? "Actions" : ""}</span>
              </div>
              {activeRows.map((row) => (
                <RequestListRow
                  key={row.id}
                  row={row}
                  mainTab={mainTab}
                  onOpen={() => void openDrawer(row)}
                  onApprove={(e) => {
                    e.stopPropagation();
                    void handleApprove(row, "Quick approve");
                  }}
                  onReject={(e) => {
                    e.stopPropagation();
                    triggerRejectDialog(row);
                  }}
                />
              ))}
            </>
          )}
        </div>
      </div>

      <Drawer
        open={!!drawerRow}
        onOpenChange={(open) => {
          if (!open) {
            setDrawerRow(null);
            setRemarks("");
          }
        }}
      >
        <DrawerContent
          direction="right"
          className="fixed inset-y-0 right-0 z-50 flex h-full w-full flex-col border-l border-border bg-background sm:max-w-[480px]"
        >
          <DrawerHeader className="border-b border-border px-5 py-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <DrawerTitle className="text-base font-semibold">Request details</DrawerTitle>
                <DrawerDescription className="mt-0.5 font-mono text-xs">{drawerRow?.requestId}</DrawerDescription>
              </div>
              <DrawerClose asChild>
                <Button type="button" variant="ghost" size="sm" className="h-8 px-2">
                  Close
                </Button>
              </DrawerClose>
            </div>
          </DrawerHeader>

          <div className="flex-1 space-y-6 overflow-y-auto px-5 py-5">
            {detailLoading ? (
              <p className="flex items-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" />
                Loading details…
              </p>
            ) : null}

            {drawerRow ? (
              <>
                <section className="space-y-3">
                  <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    <User className="h-3.5 w-3.5" />
                    Employee information
                  </h3>
                  <div className="rounded-lg border border-border bg-muted/20 px-4 py-3">
                    <p className="text-sm font-medium text-foreground">{drawerRow.employeeName}</p>
                    <p className="mt-1 text-xs text-muted-foreground">Code: {drawerRow.employeeId}</p>
                  </div>
                </section>

                <section className="space-y-3">
                  <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    <FileText className="h-3.5 w-3.5" />
                    Request information
                  </h3>
                  <div className="space-y-3 rounded-lg border border-border bg-muted/20 px-4 py-3 text-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-muted-foreground">Type</span>
                      {drawerRow.leaveTypeCode ? (
                        <div className="flex items-center gap-2">
                          <LeaveTypePill code={drawerRow.leaveTypeCode} />
                          <span className="font-medium">{drawerRow.leaveTypeName}</span>
                        </div>
                      ) : (
                        <span className="font-medium">{drawerRow.requestType}</span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-muted-foreground">Request date</span>
                      <span className="font-medium">
                        {drawerRow.fromDate
                          ? `${formatLeaveShortDate(drawerRow.fromDate)}${drawerRow.toDate && drawerRow.toDate !== drawerRow.fromDate
                            ? ` – ${formatLeaveShortDate(drawerRow.toDate)}`
                            : ""
                          }`
                          : formatApprovalDate(drawerRow.requestDate)}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-muted-foreground">Submitted on</span>
                      <span className="font-medium">{formatApprovalDate(drawerRow.submittedOn)}</span>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-muted-foreground">Status</span>
                      {drawerRow._apiLeave ? (
                        <EmployeeLeaveStatusBadge status={drawerRow._apiLeave.leave_status} />
                      ) : (
                        <StatusChip status={drawerRow.status} />
                      )}
                    </div>
                  </div>
                </section>

                <section className="space-y-3">
                  <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    <CalendarDays className="h-3.5 w-3.5" />
                    Supporting details
                  </h3>
                  <div className="rounded-lg border border-border bg-muted/20 px-4 py-3 text-sm">
                    <p className="text-xs text-muted-foreground">Reason</p>
                    <p className="mt-1 leading-relaxed text-foreground">{drawerRow.reason || "—"}</p>
                    {drawerRow.existingData && drawerRow.existingData !== "—" ? (
                      <p className="mt-3 text-xs text-muted-foreground">
                        Context: <span className="text-foreground">{drawerRow.existingData}</span>
                      </p>
                    ) : null}
                  </div>
                </section>

                {leaveDetailId ? (
                  <section className="space-y-3">
                    <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      <FileText className="h-3.5 w-3.5" />
                      Attachments
                    </h3>
                    <div className="rounded-lg border border-border bg-muted/20 px-4 py-3 text-sm">
                      {leaveDetailQuery.isLoading ? (
                        <p className="text-xs text-muted-foreground">Loading attachments…</p>
                      ) : leaveDetailQuery.data?.documents?.length ? (
                        <div className="space-y-2">
                          {leaveDetailQuery.data.documents.map((doc) => (
                            <div
                              key={doc.id}
                              className="flex items-center justify-between gap-3 rounded-md border border-border bg-background/80 px-3 py-2"
                            >
                              <span className="truncate text-sm text-foreground">{doc.file_name}</span>
                              <LeaveDocumentViewButton
                                fileUrl={doc.file_url}
                                fileName={doc.file_name}
                                variant="button"
                              />
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="text-xs text-muted-foreground">No documents attached.</p>
                      )}
                    </div>
                  </section>
                ) : null}

                {drawerRow.timeline.length > 0 ? (
                  <section className="space-y-3">
                    <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      <Clock className="h-3.5 w-3.5" />
                      Timeline
                    </h3>
                    <div className="space-y-3 border-l border-border pl-4">
                      {drawerRow.timeline.map((step, idx) => (
                        <div key={idx}>
                          <p className="text-sm font-medium text-foreground">{step.step}</p>
                          <p className="text-xs text-muted-foreground">
                            {step.actor} · {step.date}
                          </p>
                        </div>
                      ))}
                    </div>
                  </section>
                ) : null}

                {mainTab === "Approved" && drawerRow.approvalLevels ? (
                  <section className="space-y-3">
                    <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Approval levels
                    </h3>
                    <ApprovalLevelIndicator levels={drawerRow.approvalLevels} />
                    <p className="text-xs text-muted-foreground">
                      {drawerRow.approvalLevels.level2 === "hidden"
                        ? "Level 1 = Manager approval"
                        : "Level 1 = Manager approval · Level 2 = Admin approval"}
                    </p>
                  </section>
                ) : null}
              </>
            ) : null}
          </div>

          {drawerRow?.status === "Pending" && mainTab === "Pending" ? (
            <DrawerFooter className="gap-3 border-t border-border px-5 py-4">
              <Textarea
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                rows={2}
                placeholder="Remarks (optional for approve)"
                className="resize-none text-sm"
              />
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  className="flex-1"
                  disabled={actionBusy}
                  onClick={() => drawerRow && triggerRejectDialog(drawerRow)}
                >
                  Reject
                </Button>
                <Button
                  type="button"
                  className="flex-1"
                  disabled={actionBusy}
                  onClick={() => drawerRow && void handleApprove(drawerRow)}
                >
                  {actionBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Approve"}
                </Button>
              </div>
            </DrawerFooter>
          ) : drawerRow?.approvalLevels && mainTab === "Approved" ? (
            <DrawerFooter className="border-t border-border px-5 py-4">
              <ApprovalLevelIndicator levels={drawerRow.approvalLevels} />
            </DrawerFooter>
          ) : null}
        </DrawerContent>
      </Drawer>

      {apiRejectTarget ? (
        <ApiLeaveRejectDialog
          row={apiRejectTarget}
          onClose={() => setApiRejectTarget(null)}
          onDone={async () => {
            const rejected = apiRejectTarget;
            setApiRejectTarget(null);
            setLocalRejectedLeaveIds((prev) => new Set(prev).add(apiRejectTarget.id));
            await refreshLeaveQueue();
            // Navigate to the Rejected tab so the user can see the result
            setMainTab("Rejected");
            setSection("Leave");
            showToast(`${rejected.requestId} rejected.`, "success");
          }}
        />
      ) : null}
      {withdrawalRejectTarget ? (
        <ApiWithdrawalRejectDialog
          row={withdrawalRejectTarget}
          onClose={() => setWithdrawalRejectTarget(null)}
          onDone={async () => {
            const rejected = withdrawalRejectTarget;
            setWithdrawalRejectTarget(null);
            setLocalRejectedLeaveIds((prev) => new Set(prev).add(withdrawalRejectTarget.id));
            await refreshLeaveQueue();
            // Navigate to the Rejected tab so the user can see the result
            setMainTab("Rejected");
            setSection("Leave");
            showToast(`${rejected.requestId} rejected.`, "success");
          }}
        />
      ) : null}
      {attendanceRejectTarget ? (
        <ApiAttendanceRejectDialog
          row={attendanceRejectTarget}
          onClose={() => setAttendanceRejectTarget(null)}
          onDone={() => {
            const rejected = attendanceRejectTarget;
            if (!rejected) return;
            setAttendanceRejectTarget(null);
            setLocalRejectedAttendanceIds((prev) => new Set(prev).add(rejected.id));
            reloadAllAttendance();
            showToast(`${rejected.requestId} rejected.`, "success");
          }}
        />
      ) : null}
    </div>
  );
}
