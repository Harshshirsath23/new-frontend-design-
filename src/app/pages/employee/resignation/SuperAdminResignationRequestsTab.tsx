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
import {
  SuperAdminActionDialog,
  type SuperAdminAction,
} from "./components/SuperAdminActionDialog";
import type { EmployeeResignation } from "./types";

export function SuperAdminResignationRequestsTab() {
  const location = useLocation();
  const basePath = resignationBasePath(location.pathname);
  const {
    superAdminRequests,
    canViewSuperAdmin,
    adminApproveResignation,
    adminRejectResignation,
    adminHoldResignation,
    adminStartOffboarding,
  } = useResignationPortal();

  const filterState = useResignationFilters(superAdminRequests, "superadmin");
  const [viewRecord, setViewRecord] = useState<EmployeeResignation | null>(null);
  const [actionRecord, setActionRecord] = useState<EmployeeResignation | null>(null);
  const [actionType, setActionType] = useState<SuperAdminAction | null>(null);

  const handleAction = (record: EmployeeResignation, action: ResignationTableAction) => {
    setActionRecord(record);
    setActionType(action);
  };

  const handleActionConfirm = async (remarks: string) => {
    if (!actionRecord || !actionType) return;
    const name = actionRecord.employeeName;

    if (actionType === "approve") {
      await adminApproveResignation(actionRecord.id, remarks || undefined);
      toast.success(`${name}'s resignation approved by admin.`);
    } else if (actionType === "reject") {
      await adminRejectResignation(actionRecord.id, remarks);
      toast.error(`${name}'s resignation rejected by admin.`);
    } else if (actionType === "hold") {
      await adminHoldResignation(actionRecord.id, remarks);
      toast.info(`${name}'s resignation placed on hold.`);
    } else {
      await adminStartOffboarding(actionRecord.id);
      toast.success(`Offboarding started for ${name}.`);
    }

    setActionRecord(null);
    setActionType(null);
  };

  const canTakeAdminAction = (record: EmployeeResignation) =>
    record.managerStatus === "Manager Approved" &&
    (record.adminStatus === "Pending Admin Review" || record.adminStatus === "On Hold");

  const canStartOffboarding = (record: EmployeeResignation) =>
    record.adminStatus === "Admin Approved" && record.resignationStatus !== "Offboarding Started";

  if (!canViewSuperAdmin) {
    return <Navigate to={`${basePath}/my`} replace />;
  }

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-bold text-foreground">Resignation Requests</h2>
        <p className="text-sm text-muted-foreground mt-1">
          Review all resignation requests. Requests appear here after manager approval.
        </p>
      </div>

      <ResignationFiltersBar mode="superadmin" {...filterState} />

      <ResignationRequestsTable
        mode="superadmin"
        records={superAdminRequests}
        filtered={filterState.filtered}
        onView={setViewRecord}
        onAction={handleAction}
        canTakeAction={canTakeAdminAction}
        canStartOffboarding={canStartOffboarding}
        emptyTitle="No resignation requests found"
        emptyDescription="No resignation requests have been submitted yet."
      />

      <TeamResignationViewDrawer record={viewRecord} onClose={() => setViewRecord(null)} />

      <SuperAdminActionDialog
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
