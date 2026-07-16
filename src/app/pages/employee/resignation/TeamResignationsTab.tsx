import { useState } from "react";
import { Navigate, useLocation } from "react-router";
import { toast } from "sonner";
import { resignationBasePath } from "../../../modules/resignation/resignationRoleUtils";
import { useResignationPortal } from "./ResignationContext";
import { ResignationFiltersBar, useResignationFilters } from "./hooks/useResignationFilters";
import {
  ResignationRequestsTable,
  type ResignationTableAction,
} from "./components/ResignationRequestsTable";
import { TeamResignationViewDrawer } from "./components/TeamResignationViewDrawer";
import { ManagerActionDialog } from "./components/ManagerActionDialog";
import type { EmployeeResignation } from "./types";

type ManagerAction = "approve" | "reject" | "hold";

export function TeamResignationsTab() {
  const location = useLocation();
  const basePath = resignationBasePath(location.pathname);
  const {
    teamResignations,
    canViewTeam,
    approveResignation,
    rejectResignation,
    holdResignation,
  } = useResignationPortal();

  const filterState = useResignationFilters(teamResignations, "manager");
  const [viewRecord, setViewRecord] = useState<EmployeeResignation | null>(null);
  const [actionRecord, setActionRecord] = useState<EmployeeResignation | null>(null);
  const [actionType, setActionType] = useState<ManagerAction | null>(null);

  const handleAction = (record: EmployeeResignation, action: ResignationTableAction) => {
    if (action === "offboarding") return;
    setActionRecord(record);
    setActionType(action);
  };

  const handleActionConfirm = async (remarks: string) => {
    if (!actionRecord || !actionType) return;
    if (actionType === "approve") {
      await approveResignation(actionRecord.id, remarks || undefined);
      toast.success(`${actionRecord.employeeName}'s resignation approved.`);
    } else if (actionType === "reject") {
      await rejectResignation(actionRecord.id, remarks);
      toast.error(`${actionRecord.employeeName}'s resignation rejected.`);
    } else {
      await holdResignation(actionRecord.id, remarks);
      toast.info(`${actionRecord.employeeName}'s resignation placed on hold.`);
    }
    setActionRecord(null);
    setActionType(null);
  };

  const canTakeAction = (record: EmployeeResignation) =>
    record.managerStatus === "Pending Manager Approval";

  if (!canViewTeam) {
    return <Navigate to={`${basePath}/my`} replace />;
  }

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-bold text-foreground">Team Resignations</h2>
        <p className="text-sm text-muted-foreground mt-1">
          Review and act on resignation requests from your direct reports.
        </p>
      </div>

      <ResignationFiltersBar mode="manager" {...filterState} />

      <ResignationRequestsTable
        mode="manager"
        records={teamResignations}
        filtered={filterState.filtered}
        onView={setViewRecord}
        onAction={handleAction}
        canTakeAction={canTakeAction}
        emptyTitle="No team resignation requests found"
        emptyDescription="No team members have submitted resignations yet."
      />

      <TeamResignationViewDrawer record={viewRecord} onClose={() => setViewRecord(null)} />

      <ManagerActionDialog
        open={Boolean(actionRecord && actionType)}
        action={actionType}
        employeeName={actionRecord?.employeeName ?? ""}
        onClose={() => {
          setActionRecord(null);
          setActionType(null);
        }}
        onConfirm={handleActionConfirm}
      />
    </div>
  );
}
