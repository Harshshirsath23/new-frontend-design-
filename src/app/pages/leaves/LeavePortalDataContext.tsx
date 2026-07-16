import React, { createContext, useCallback, useContext, useMemo } from "react";
import { useAuth } from "../../context/AuthContext";
import { usePermission } from "@/hooks/usePermission";
import { PERMISSIONS } from "@/constants/permissions";
import {
  useAllLeaveApplications,
  useLeaveTypes,
  useMyLeaveApplications,
  useMyLeaveBalances,
  useUpcomingHolidays,
  useManagerTeamLeaveApplications,
  useManagerWithdrawalRequests,
} from "../../modules/leaves/useLeaves";
import type { LeavePortalRole } from "../../modules/leaves/leavePortalConfig";
import type {
  HolidayAPI,
  LeaveApplicationAPI,
  LeaveBalanceAPI,
  LeaveTypeRef,
  LeaveWithdrawalRequestAPI,
} from "../../modules/leaves/types";

function employeeCodeFromUser(
  user: ReturnType<typeof useAuth>["user"],
): string {
  if (!user?.employeeId) return "EMP-0001";
  return `EMP-${String(user.employeeId).padStart(4, "0")}`;
}

export interface LeavePortalDataContextValue {
  role: LeavePortalRole;
  employeeCode: string;
  employeeName: string;
  year: number;
  leaveTypes: LeaveTypeRef[];
  balances: LeaveBalanceAPI[];
  balancesLoading: boolean;
  balancesError: Error | null;
  leaveTypesError: Error | null;
  applicationsError: Error | null;
  applications: LeaveApplicationAPI[];
  teamApplications: LeaveApplicationAPI[];
  teamPendingApplications: LeaveApplicationAPI[];
  teamPendingWithdrawals: LeaveWithdrawalRequestAPI[];
  holidays: HolidayAPI[];
  refreshBalances: () => void;
  refreshApplications: () => void;
  refreshTeam: () => void;
  refreshAll: () => void;
}

const Ctx = createContext<LeavePortalDataContextValue | null>(null);

export function LeavePortalDataProvider({
  role,
  children,
}: {
  role: LeavePortalRole;
  children: React.ReactNode;
}) {
  const { user } = useAuth();
  const { hasPermission, isSuperAdmin } = usePermission();
  const employeeCode = employeeCodeFromUser(user);
  const employeeName = user?.name ?? (role === "manager" ? "Manager" : "Employee");
  const year = new Date().getFullYear();
  const canViewTeam =
    isSuperAdmin ||
    (role === "manager" &&
      (hasPermission(PERMISSIONS.LEAVE.VIEW_TEAM) ||
        hasPermission(PERMISSIONS.LEAVE.APPROVE)));

  const leaveTypesQ = useLeaveTypes();
  const balancesQ = useMyLeaveBalances(employeeCode);
  const appsQ = useMyLeaveApplications(employeeCode);
  const managerTeamAllQ = useManagerTeamLeaveApplications("all", { enabled: canViewTeam });
  const teamInboxQ = useManagerTeamLeaveApplications("inbox", { enabled: canViewTeam });
  const allAppsQ = useAllLeaveApplications();
  const teamAppsQ = canViewTeam ? managerTeamAllQ : allAppsQ;
  const teamWithdrawalsQ = useManagerWithdrawalRequests({ enabled: canViewTeam });
  const holidaysQ = useUpcomingHolidays(year);

  const refreshAll = useCallback(() => {
    balancesQ.refresh();
    appsQ.refresh();
    teamAppsQ.refresh();
    teamInboxQ.refresh();
    if (canViewTeam) {
      teamWithdrawalsQ.refresh();
    }
  }, [balancesQ, appsQ, teamAppsQ, teamInboxQ, teamWithdrawalsQ, canViewTeam]);

  const teamApplications = useMemo(
    () =>
      (teamAppsQ.data ?? []).filter((a) => {
        const status = (a.leave_status ?? a.status ?? "").toString().toLowerCase();
        const isApproved = status === "approved" || status === "auto_approved";
        const isSelf = Boolean(user?.employeeId && a.employee_id === user.employeeId);
        return isApproved && !isSelf;
      }),
    [teamAppsQ.data, user?.employeeId],
  );

  const teamPendingApplications = useMemo(() => {
    if (!canViewTeam) return [];
    return teamInboxQ.data;
  }, [teamInboxQ.data, canViewTeam]);

  const teamPendingWithdrawals = useMemo(() => {
    if (!canViewTeam) return [];
    return teamWithdrawalsQ.data ?? [];
  }, [teamWithdrawalsQ.data, canViewTeam]);

  const value = useMemo<LeavePortalDataContextValue>(
    () => ({
      role,
      employeeCode,
      employeeName,
      year,
      leaveTypes: leaveTypesQ.data ?? [],
      balances: balancesQ.data ?? [],
      balancesLoading: balancesQ.isLoading,
      balancesError: balancesQ.error instanceof Error ? balancesQ.error : null,
      leaveTypesError: leaveTypesQ.error instanceof Error ? leaveTypesQ.error : null,
      applicationsError: appsQ.error instanceof Error ? appsQ.error : null,
      applications: appsQ.data ?? [],
      teamApplications,
      teamPendingApplications,
      teamPendingWithdrawals,
      holidays: holidaysQ.data ?? [],
      refreshBalances: balancesQ.refresh,
      refreshApplications: () => {
        appsQ.refresh();
        teamAppsQ.refresh();
        teamInboxQ.refresh();
        if (canViewTeam) {
          teamWithdrawalsQ.refresh();
        }
      },
      refreshTeam: () => {
        teamAppsQ.refresh();
        teamInboxQ.refresh();
        if (canViewTeam) {
          teamWithdrawalsQ.refresh();
        }
      },
      refreshAll,
    }),
    [
      role,
      refreshAll,
      canViewTeam,
      employeeCode,
      employeeName,
      year,
      leaveTypesQ.data,
      balancesQ.data,
      balancesQ.isLoading,
      balancesQ.error,
      leaveTypesQ.error,
      appsQ.error,
      appsQ.data,
      teamApplications,
      teamPendingApplications,
      teamPendingWithdrawals,
      holidaysQ.data,
      balancesQ.refresh,
      appsQ.refresh,
      teamAppsQ.refresh,
      teamInboxQ.refresh,
      teamWithdrawalsQ.refresh,
    ],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useLeavePortalData() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useLeavePortalData must be used within LeavePortalDataProvider");
  return v;
}
 