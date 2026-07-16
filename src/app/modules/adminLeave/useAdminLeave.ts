import { useMutation, useQuery } from "@tanstack/react-query";
import api from "../../../api/client";
import {
  assignEmployeePolicy,
  assignLeavePolicies,
  carryForwardAdminLeave,
  createWeekendConfig,
  creditAdminLeaveBalance,
  deleteWeekendConfig,
  debitAdminLeaveBalance,
  downloadLeaveReport,
  grantAdvanceLeave,
  grantMaternityLeave,
  applyLeaveOnBehalf,
  listAdminLeaveApplications,
  listAdminLeaveAuditLogs,
  listAdminLeaveBalances,
  listWeekendConfigs,
  updateWeekendConfig,
  type AdminAuditLogApiRow,
  type AdminLeaveApplicationApiRow,
  type AdminLeaveBalanceApiRow,
  type AdminLeaveHolidayApiRow,
  type AdvanceLeaveGrantPayload,
  type ApplyLeaveOnBehalfPayload,
  type BalanceAdjustmentPayload,
  type CarryForwardPayload,
  type DownloadLeaveReportParams,
  type EmployeePolicyAssignPayload,
  type LeavePolicyAssignPayload,
  type MaternityLeaveGrantPayload,
  type WeekendConfigApiRow,
  type WeekendConfigPayload,
} from "./api";

export type {
  AdminAuditLogApiRow,
  AdminLeaveApplicationApiRow,
  AdminLeaveBalanceApiRow,
  AdminLeaveHolidayApiRow,
  AdvanceLeaveGrantPayload,
  ApplyLeaveOnBehalfPayload,
  BalanceAdjustmentPayload,
  CarryForwardPayload,
  EmployeePolicyAssignPayload,
  LeavePolicyAssignPayload,
  MaternityLeaveGrantPayload,
  WeekendConfigApiRow,
  WeekendConfigPayload,
} from "./api";

async function fetchAdminLeaveApplications(page = 1) {
  return listAdminLeaveApplications(page);
}

export function useAdminLeaveApplications(page?: number) {
  return useQuery<{ items: AdminLeaveApplicationApiRow[]; total: number }>({
    queryKey: ["admin-leave-applications", page ?? 1],
    queryFn: () => fetchAdminLeaveApplications(page ?? 1),
    staleTime: 60_000,
    gcTime: 5 * 60 * 1000,
    retry: 1,
    retryDelay: 1000,
  });
}

async function fetchAdminLeaveHolidays(year?: number) {
  const response = await api.get("/leave/admin/holidays", {
    params: year ? { year } : undefined,
  });

  return (response.data?.data ?? response.data ?? []) as AdminLeaveHolidayApiRow[];
}

export function useAdminLeaveHolidays(year: number) {
  return useQuery<AdminLeaveHolidayApiRow[]>({
    queryKey: ["admin-leave-holidays", year],
    queryFn: () => fetchAdminLeaveHolidays(year),
    staleTime: 60_000,
    gcTime: 5 * 60 * 1000,
    retry: 1,
    retryDelay: 1000,
  });
}

async function fetchAdminLeaveBalances() {
  const response = await listAdminLeaveBalances();
  return response.items;
}

export function useAdminLeaveBalances() {
  return useQuery<AdminLeaveBalanceApiRow[]>({
    queryKey: ["admin-leave-balances"],
    queryFn: fetchAdminLeaveBalances,
    staleTime: 60_000,
    gcTime: 5 * 60 * 1000,
    retry: 1,
    retryDelay: 1000,
  });
}

export function useAdminLeaveAuditLogs() {
  return useQuery<{ items: AdminAuditLogApiRow[]; total: number }>({
    queryKey: ["admin-leave-audit-logs"],
    queryFn: listAdminLeaveAuditLogs,
    staleTime: 60_000,
    gcTime: 5 * 60 * 1000,
    retry: 1,
    retryDelay: 1000,
  });
}

export function useAdminWeekendConfigs(params?: { branch_id?: string; is_active?: boolean }) {
  return useQuery<{ items: WeekendConfigApiRow[]; total: number }>({
    queryKey: ["admin-leave-weekend-configs", params?.branch_id ?? null, params?.is_active ?? null],
    queryFn: () => listWeekendConfigs(params),
    staleTime: 60_000,
    gcTime: 5 * 60 * 1000,
    retry: 1,
    retryDelay: 1000,
  });
}

export const adminLeaveApi = {
  credit: creditAdminLeaveBalance,
  debit: debitAdminLeaveBalance,
  carryForward: carryForwardAdminLeave,
  assignLeavePolicies,
  assignEmployeePolicy,
  createWeekendConfig,
  updateWeekendConfig,
  deleteWeekendConfig,
  grantAdvance: grantAdvanceLeave,
  grantMaternity: grantMaternityLeave,
  applyOnBehalf: applyLeaveOnBehalf,
};

export function useDownloadLeaveReport() {
  return useMutation({
    mutationFn: async (params: DownloadLeaveReportParams) => {
      const response = await downloadLeaveReport(params);
      return { response, params };
    },
  });
}
 