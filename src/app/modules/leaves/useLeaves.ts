import { useCallback, useEffect, useState } from "react";
import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import {
  useApplyLeave as useApplyLeaveApi,
  useCancelLeave as useCancelLeaveApi,
  useMyLeaveApplications as useMyLeaveApplicationsApi,
  useMyLeaveBalances as useMyLeaveBalancesApi,
  useLeaveApplicationDetail as useLeaveApplicationDetailApi,
  useManagerLeaveApplicationDetail as useManagerLeaveApplicationDetailApi,
  useLeaveTypes as useLeaveTypesApi,
  useResubmitLeave as useResubmitLeaveApi,
  useUpdateLeave as useUpdateLeaveApi,
  useUpcomingHolidays as useUpcomingHolidaysApi,
  useManagerTeamLeaveApplications as useManagerTeamLeaveApplicationsApi,
  useManagerTeamLeaveBalances as useManagerTeamLeaveBalancesApi,
  useManagerLeaveApplicationApprove as useManagerLeaveApplicationApproveApi,
  useManagerLeaveApplicationReject as useManagerLeaveApplicationRejectApi,
  useManagerShortLeaveApprove as useManagerShortLeaveApproveApi,
  useManagerOutDutyApprove as useManagerOutDutyApproveApi,
  useWithdrawLeave as useWithdrawLeaveApi,
  useManagerWithdrawalRequests as useManagerWithdrawalRequestsApi,
  useManagerWithdrawalApprove as useManagerWithdrawalApproveApi,
  useManagerWithdrawalReject as useManagerWithdrawalRejectApi,
  useShortLeaveInstances as useShortLeaveInstancesApi,
  useShortLeaveSummary as useShortLeaveSummaryApi,
  useApplyShortLeave as useApplyShortLeaveApi,
  useOutDutySummary as useOutDutySummaryApi,
  useOutDutyPurposes as useOutDutyPurposesApi,
  useApplyOutDuty as useApplyOutDutyApi,
  DEMO_APPLICATIONS,
  readStore,
  writeStore,
} from "../../../hooks/useLeave";
import { ALLOW_DEMO_LEAVE_FALLBACK } from "./storage";
import type {
  ApplyLeavePayload,
  ApplyShortLeavePayload,
  HolidayAPI,
  LeaveApplicationAPI,
  LeaveApplicationStatus,
  LeaveBalanceAPI,
  LeaveTypeRef,
  OutDutyPurposeAPI,
  OutDutySummaryAPI,
  ApplyOutDutyPayload,
  ShortLeaveInstanceAPI,
  ShortLeaveSummaryAPI,
  UpdateLeavePayload,
  LeaveWithdrawalRequestAPI,
} from "./types";

const LEAVE_APP_KEY = "hrms-demo-leave-applications";

// ── Re-export types needed by components ─────────────────────────────────────
export type {
  ApplyLeavePayload,
  ApplyShortLeavePayload,
  ApplyOutDutyPayload,
  HolidayAPI,
  LeaveApplicationAPI,
  LeaveApplicationStatus,
  LeaveBalanceAPI,
  LeaveTypeRef,
  OutDutyPurposeAPI,
  OutDutySummaryAPI,
  ShortLeaveInstanceAPI,
  ShortLeaveSummaryAPI,
  UpdateLeavePayload,
  LeaveWithdrawalRequestAPI,
};

// ─────────────────────────────────────────────────────────────────────────────
// ESS hooks (employee self-service)
// ─────────────────────────────────────────────────────────────────────────────

export function useLeaveTypes() {
  const q = useLeaveTypesApi();
  return {
    data: q.data ?? [],
    refresh: q.refetch,
    isLoading: q.isLoading,
    isError: q.isError,
    error: q.error,
  };
}

/** employeeCode is accepted for API compatibility; the real filter happens on the backend. */
export function useMyLeaveBalances(_employeeCode?: string) {
  const q = useMyLeaveBalancesApi();
  return { data: q.data ?? [], refresh: q.refetch, isLoading: q.isLoading, error: q.error };
}

/** year is accepted for API compatibility; the real filter happens on the backend. */
export function useMyLeaveApplications(_employeeCode?: string) {
  const q = useMyLeaveApplicationsApi();
  return {
    data: q.data ?? [],
    refresh: q.refetch,
    isLoading: q.isLoading,
    isError: q.isError,
    error: q.error,
  };
}

export function useLeaveApplicationDetail(id: string | null): {
  data: LeaveApplicationAPI | null;
  refresh: UseQueryResult<LeaveApplicationAPI, Error>["refetch"];
  isLoading: boolean;
  isError: boolean;
  error: Error | null;
} {
  const q = useLeaveApplicationDetailApi(id);
  return {
    data: q.data as LeaveApplicationAPI | null,
    refresh: q.refetch,
    isLoading: q.isLoading,
    isError: q.isError,
    error: q.error ?? null,
  };
}

export function useManagerLeaveApplicationDetail(id: string | null): {
  data: LeaveApplicationAPI | null;
  isLoading: boolean;
  isError: boolean;
} {
  const q = useManagerLeaveApplicationDetailApi(id);
  return {
    data: q.data as LeaveApplicationAPI | null,
    isLoading: q.isLoading,
    isError: q.isError,
  };
}

export function useUpcomingHolidays(year?: number) {
  const q = useUpcomingHolidaysApi(year);
  return { data: q.data ?? [], refresh: q.refetch, isLoading: q.isLoading, error: q.error };
}

/**
* useApplyLeave
*
* Payload shape (LeaveApplicationCreateSerializer):
*   { leave_type_id, from_date, to_date, reason?, is_half_day }
*
* Note: `employee` param is kept for call-site compatibility but not sent to
* the API (the backend derives employee from the auth token).
*/
export function useApplyLeave(_employee?: { employee_code: string; employee_name: string }) {
  const mutation = useApplyLeaveApi();
  return { ...mutation, isPending: mutation.isPending };
}

export function useShortLeaveInstances(
  leaveTypeId: string | null | undefined,
  options?: { enabled?: boolean },
) {
  const q = useShortLeaveInstancesApi(leaveTypeId, options);
  return {
    data: q.data ?? [],
    refresh: q.refetch,
    isLoading: q.isLoading,
    isFetched: q.isFetched,
    isError: q.isError,
    error: q.error,
  };
}

export function useShortLeaveSummary(
  leaveTypeId: string | null | undefined,
  options?: { enabled?: boolean; month?: string },
) {
  const q = useShortLeaveSummaryApi(leaveTypeId, options);
  return {
    data: q.data ?? null,
    refresh: q.refetch,
    isLoading: q.isLoading,
    isError: q.isError,
    error: q.error,
  };
}

export function useApplyShortLeave() {
  const mutation = useApplyShortLeaveApi();
  return { ...mutation, isPending: mutation.isPending };
}

export function useOutDutySummary(
  leaveTypeId: string | null | undefined,
  options?: { enabled?: boolean; month?: string },
) {
  const q = useOutDutySummaryApi(leaveTypeId, options);
  return {
    data: q.data ?? null,
    isSuccess: q.isSuccess,
    refresh: q.refetch,
    isLoading: q.isLoading,
    isError: q.isError,
    error: q.error,
  };
}

export function useOutDutyPurposes(options?: { enabled?: boolean }) {
  const q = useOutDutyPurposesApi(options);
  return {
    data: q.data ?? [],
    isLoading: q.isLoading,
    isError: q.isError,
    error: q.error,
  };
}

export function useApplyOutDuty() {
  const mutation = useApplyOutDutyApi();
  return { ...mutation, isPending: mutation.isPending };
}

/**
* useCancelLeave
*
* mutateAsync({ id, reason? })
* Payload: { reason: string }  (LeaveApplicationCancelSerializer)
*/
export function useCancelLeave() {
  const mutation = useCancelLeaveApi();
  return { ...mutation, isPending: mutation.isPending };
}

/**
* useUpdateLeave
*
* mutateAsync({ id, payload })
* Payload: LeaveApplicationUpdateSerializer
*   { leave_type_id?, from_date?, to_date?, is_half_day?, reason? }
*/
export function useUpdateLeave() {
  const mutation = useUpdateLeaveApi();
  return { ...mutation, isPending: mutation.isPending };
}

export function useResubmitLeave() {
  const mutation = useResubmitLeaveApi();
  return { ...mutation, isPending: mutation.isPending };
}

export function useManagerTeamLeaveApplications(
  scope: "inbox" | "all" = "inbox",
  options?: { enabled?: boolean; managerAction?: "approved" | "rejected" },
) {
  const q = useManagerTeamLeaveApplicationsApi(scope, options);
  return { data: q.data ?? [], refresh: q.refetch, isLoading: q.isLoading, error: q.error };
}

export function useManagerTeamLeaveBalances() {
  const q = useManagerTeamLeaveBalancesApi();
  return { data: q.data ?? [], refresh: q.refetch, isLoading: q.isLoading, error: q.error };
}

export function useManagerLeaveApplicationApprove() {
  const mutation = useManagerLeaveApplicationApproveApi();
  return { ...mutation, isPending: mutation.isPending };
}

export function useManagerLeaveApplicationReject() {
  const mutation = useManagerLeaveApplicationRejectApi();
  return { ...mutation, isPending: mutation.isPending };
}

export function useManagerShortLeaveApprove() {
  const mutation = useManagerShortLeaveApproveApi();
  return { ...mutation, isPending: mutation.isPending };
}

export function useManagerOutDutyApprove() {
  const mutation = useManagerOutDutyApproveApi();
  return { ...mutation, isPending: mutation.isPending };
}

export function useWithdrawLeave() {
  const mutation = useWithdrawLeaveApi();
  return { ...mutation, isPending: mutation.isPending };
}

export function useManagerWithdrawalRequests(options?: {
  enabled?: boolean;
  status?: "pending" | "approved" | "rejected";
}) {
  const q = useManagerWithdrawalRequestsApi(options);
  return {
    data: (q.data ?? []) as LeaveWithdrawalRequestAPI[],
    refresh: q.refetch,
    isLoading: q.isLoading,
    error: q.error,
  };
}

export function useManagerWithdrawalApprove() {
  const mutation = useManagerWithdrawalApproveApi();
  return { ...mutation, isPending: mutation.isPending };
}

export function useManagerWithdrawalReject() {
  const mutation = useManagerWithdrawalRejectApi();
  return { ...mutation, isPending: mutation.isPending };
}

// ─────────────────────────────────────────────────────────────────────────────
// Local / admin hooks (offline-first, localStorage backed)
// ─────────────────────────────────────────────────────────────────────────────

/** Returns all cached applications (used by admin views). */
export function useAllLeaveApplications() {
  const apiQ = useMyLeaveApplicationsApi();

  const [data, setData] = useState<LeaveApplicationAPI[]>(() =>
    ALLOW_DEMO_LEAVE_FALLBACK ? readStore(LEAVE_APP_KEY, DEMO_APPLICATIONS) : [],
  );

  const refresh = useCallback(() => {
    if (ALLOW_DEMO_LEAVE_FALLBACK) {
      setData(readStore(LEAVE_APP_KEY, DEMO_APPLICATIONS));
      return;
    }
    void apiQ.refetch();
  }, [apiQ]);

  useEffect(() => {
    if (!ALLOW_DEMO_LEAVE_FALLBACK) return;
    refresh();
  }, [refresh]);

  if (!ALLOW_DEMO_LEAVE_FALLBACK) {
    return {
      data: apiQ.data ?? [],
      refresh: apiQ.refetch,
      isLoading: apiQ.isLoading,
      isError: apiQ.isError,
      error: apiQ.error,
    };
  }

  return { data, refresh, isLoading: false, isError: false, error: null as unknown };
}

/** Admin: approve a leave application in the local cache. */
export function useApproveLeave() {
  const [isPending, setIsPending] = useState(false);

  const mutate = useCallback(async (id: string) => {
    if (!ALLOW_DEMO_LEAVE_FALLBACK) {
      throw new Error("Local leave approval is only available in demo mode.");
    }
    setIsPending(true);
    try {
      const apps = readStore<LeaveApplicationAPI>(LEAVE_APP_KEY, DEMO_APPLICATIONS).map((app) =>
        app.id === id
          ? {
              ...app,
              leave_status: "APPROVED" as LeaveApplicationStatus,
              status:       "APPROVED" as LeaveApplicationStatus,
              approved_at:  new Date().toISOString(),
            }
          : app,
      );
      writeStore(LEAVE_APP_KEY, apps);
      return apps.find((a) => a.id === id);
    } finally {
      setIsPending(false);
    }
  }, []);

  return { mutate, isPending };
}

/** Admin: reject a leave application in the local cache. */
export function useRejectLeave() {
  const [isPending, setIsPending] = useState(false);

  const mutate = useCallback(async ({ id, remarks }: { id: string; remarks?: string }) => {
    if (!ALLOW_DEMO_LEAVE_FALLBACK) {
      throw new Error("Local leave rejection is only available in demo mode.");
    }
    setIsPending(true);
    try {
      const apps = readStore<LeaveApplicationAPI>(LEAVE_APP_KEY, DEMO_APPLICATIONS).map((app) =>
        app.id === id
          ? {
              ...app,
              leave_status: "REJECTED" as LeaveApplicationStatus,
              status:       "REJECTED" as LeaveApplicationStatus,
              reason: remarks?.trim()
                ? `${app.reason ?? ""} (Rejected: ${remarks.trim()})`
                : app.reason,
            }
          : app,
      );
      writeStore(LEAVE_APP_KEY, apps);
      return apps.find((a) => a.id === id);
    } finally {
      setIsPending(false);
    }
  }, []);

  return { mutate, isPending };
}