import { useCallback, useMemo } from "react";
import { endOfMonth, format, startOfMonth } from "date-fns";
import { useQuery } from "@tanstack/react-query";
import {
  useWhoIsInSummary,
  useAttendanceRequestStats,
  useMissingPunchSummary,
  useExceptionSummary,
  useDepartmentInsights,
  useMatrixSummary,
  useIntelligenceTrends,
  attendanceKeys,
} from "../../../modules/attendance/hooks";
import * as api from "../../../modules/attendance/api";
import { unwrapList } from "../../../modules/attendance/mappers";
import type { IntelligenceTrendPointApi } from "../../../modules/attendance/apiTypes";
import {
  mapDepartmentInsights,
  mapExceptionSummary,
  mapMatrixSummaryToDashboard,
  mapMissingPunchSummary,
  mapRequestStats,
  mapWhoIsInSummaryToStats,
  unwrapAttendanceData,
} from "../../../modules/attendance/mappers";
import { useAdminCompanyAttendance } from "../../../hooks/useAdminCompanyAttendance";
import {
  combineSearch,
  toDepartmentId,
  toOptionalId,
} from "../attendanceFilter";
import type { AttendanceCommonFilterValues } from "../attendanceFilter";
import { mapTrendPoints, pct } from "./utils";

const DASHBOARD_POLL_MS = 45_000;

/** Admin attendance dashboard — all metrics from attendance module APIs (no mock fallbacks). */
export function useAdminAttendanceDashboardSummary() {
  const today = useMemo(() => new Date(), []);
  const month = today.getMonth() + 1;
  const year = today.getFullYear();
  const dateStr = format(today, "yyyy-MM-dd");
  const periodStart = format(startOfMonth(today), "yyyy-MM-dd");
  const periodEnd = format(endOfMonth(today), "yyyy-MM-dd");

  const whosInQ = useQuery({
    queryKey: attendanceKeys.whoIsInSummary(dateStr, "dashboard"),
    queryFn: async () =>
      mapWhoIsInSummaryToStats(
        unwrapAttendanceData(await api.fetchWhoIsInSummary({ date: dateStr })),
      ),
    refetchInterval: DASHBOARD_POLL_MS,
    staleTime: 30_000,
  });

  const requestsQ = useQuery({
    queryKey: attendanceKeys.requestStats("dashboard-summary"),
    queryFn: async () => mapRequestStats(await api.fetchAttendanceRequestStats()),
    refetchInterval: DASHBOARD_POLL_MS,
    staleTime: 30_000,
  });

  const departmentsQ = useQuery({
    queryKey: [...attendanceKeys.departmentInsights(month, year), "dashboard"],
    queryFn: async () => {
      const raw = await api.fetchDepartmentInsights({ month, year });
      return mapDepartmentInsights(Array.isArray(raw) ? raw : unwrapList(raw));
    },
    staleTime: 60_000,
  });

  const missingQ = useQuery({
    queryKey: [...attendanceKeys.missingPunchSummary(dateStr), "dashboard"],
    queryFn: async () =>
      mapMissingPunchSummary(await api.fetchMissingPunchSummary({ date: dateStr })),
    refetchInterval: DASHBOARD_POLL_MS,
    staleTime: 30_000,
  });

  const exceptionsQ = useQuery({
    queryKey: [...attendanceKeys.exceptionSummary(periodStart, periodEnd), "dashboard"],
    queryFn: async () =>
      mapExceptionSummary(
        await api.fetchExceptionSummary({ from_date: periodStart, to_date: periodEnd }),
      ),
    staleTime: 60_000,
  });

  const overview = useMemo(
    () => ({
      onTime: whosInQ.data?.onTime ?? 0,
      late: whosInQ.data?.lateIn ?? 0,
      notYetIn: whosInQ.data?.notYetIn ?? 0,
      onLeave: whosInQ.data?.onLeave ?? 0,
      outOfOffice: whosInQ.data?.outOfOffice ?? 0,
      pendingRequests:
        (requestsQ.data?.pending ?? 0) + (requestsQ.data?.pendingAdmin ?? 0),
    }),
    [whosInQ.data, requestsQ.data],
  );

  const alerts = useMemo(
    () => ({
      missingPunches: missingQ.data?.totalMissing ?? 0,
      pendingAdmin: requestsQ.data?.pendingAdmin ?? 0,
      needsAttention:
        exceptionsQ.data?.criticalUnresolved ?? exceptionsQ.data?.unresolved ?? 0,
    }),
    [missingQ.data, requestsQ.data, exceptionsQ.data],
  );

  const isLoading =
    whosInQ.isLoading ||
    requestsQ.isLoading ||
    departmentsQ.isLoading ||
    missingQ.isLoading ||
    exceptionsQ.isLoading;

  const isError =
    whosInQ.isError ||
    requestsQ.isError ||
    departmentsQ.isError ||
    missingQ.isError ||
    exceptionsQ.isError;

  const errorMessage = useMemo(() => {
    const failed = [
      whosInQ.isError && "Who's In summary",
      requestsQ.isError && "Request stats",
      departmentsQ.isError && "Department insights",
      missingQ.isError && "Missing punch summary",
      exceptionsQ.isError && "Exception summary",
    ].filter(Boolean);
    return failed.length > 0
      ? `Failed to load: ${failed.join(", ")}. Showing available data only.`
      : null;
  }, [
    whosInQ.isError,
    requestsQ.isError,
    departmentsQ.isError,
    missingQ.isError,
    exceptionsQ.isError,
  ]);

  const refetchAll = useCallback(async () => {
    await Promise.all([
      whosInQ.refetch(),
      requestsQ.refetch(),
      departmentsQ.refetch(),
      missingQ.refetch(),
      exceptionsQ.refetch(),
    ]);
  }, [whosInQ, requestsQ, departmentsQ, missingQ, exceptionsQ]);

  const lastUpdated = Math.max(
    whosInQ.dataUpdatedAt,
    requestsQ.dataUpdatedAt,
    departmentsQ.dataUpdatedAt,
    missingQ.dataUpdatedAt,
    exceptionsQ.dataUpdatedAt,
  );

  return {
    today,
    month,
    year,
    overview,
    alerts,
    departments: departmentsQ.data ?? [],
    isLoading,
    isError,
    errorMessage,
    isFetching:
      whosInQ.isFetching ||
      requestsQ.isFetching ||
      departmentsQ.isFetching ||
      missingQ.isFetching ||
      exceptionsQ.isFetching,
    lastUpdated,
    refetchAll,
  };
}

export function useAttendanceDashboardData(filters: AttendanceCommonFilterValues) {
  const viewDate = filters.dateFrom ?? new Date();
  const month = viewDate.getMonth() + 1;
  const year = viewDate.getFullYear();
  const departmentId = toDepartmentId(filters.department);
  const teamId = toOptionalId(filters.team);
  const search = combineSearch(filters);

  const apiFilters = useMemo(
    () => ({
      search: search || undefined,
      department_id: departmentId,
      team_id: teamId,
    }),
    [search, departmentId, teamId],
  );

  const whosInQ = useWhoIsInSummary(viewDate, apiFilters);
  const requestsQ = useAttendanceRequestStats({
    search,
    department: departmentId,
  });
  const missingQ = useMissingPunchSummary(viewDate);
  const exceptionsQ = useExceptionSummary(month, year);
  const departmentsQ = useDepartmentInsights(month, year, departmentId, search);
  const matrixQ = useMatrixSummary(year, month, departmentId, search, teamId);
  const trendsQ = useIntelligenceTrends(month, year);
  const companyQ = useAdminCompanyAttendance();

  const rawTrendsQ = useQuery({
    queryKey: [...attendanceKeys.intelligenceTrends(month, year), "raw"],
    queryFn: async () => {
      const raw = await api.fetchIntelligenceTrends({ month, year });
      return Array.isArray(raw) ? raw : unwrapList<IntelligenceTrendPointApi>(raw);
    },
    staleTime: 60_000,
  });

  const kpis = useMemo(() => {
    const w = whosInQ.data;
    const onTime = w?.onTime ?? 0;
    const late = w?.lateIn ?? 0;
    const notCheckedIn = w?.notYetIn ?? 0;
    const onLeave = w?.onLeave ?? 0;
    const remote = w?.outOfOffice ?? 0;
    const total = onTime + late + notCheckedIn + onLeave + remote;
    const absent = companyQ.members.filter(
      (m) => m.today?.isAbsent || m.today?.status === "Absent",
    ).length;

    const attendanceRate = pct(onTime + late, total || 1);

    const rawPoints = rawTrendsQ.data ?? [];
    const yesterdayPresent =
      rawPoints.length >= 2
        ? Number(rawPoints[rawPoints.length - 2].present) || 0
        : onTime;
    const presentDelta = onTime - yesterdayPresent;

    return {
      present: onTime,
      late,
      notCheckedIn,
      onLeave,
      remote,
      absent,
      total,
      attendanceRate,
      presentDelta,
    };
  }, [whosInQ.data, companyQ.members, rawTrendsQ.data]);

  const requests = useMemo(
    () => ({
      pending: requestsQ.data?.pending ?? 0,
      pendingAdmin: requestsQ.data?.pendingAdmin ?? 0,
      approved: requestsQ.data?.approved ?? 0,
      rejected: requestsQ.data?.rejected ?? 0,
    }),
    [requestsQ.data],
  );

  const requestTotal = requests.pending + requests.pendingAdmin + requests.approved + requests.rejected;

  const snapshot = useMemo(
    () => ({
      late: kpis.late,
      missingPunches: missingQ.data?.totalMissing ?? 0,
      pendingApprovals: requests.pending + requests.pendingAdmin,
      exceptions: exceptionsQ.data?.criticalUnresolved ?? exceptionsQ.data?.unresolved ?? 0,
      remote: kpis.remote,
      leave: kpis.onLeave,
    }),
    [kpis, missingQ.data, requests, exceptionsQ.data],
  );

  const matrixMetrics = useMemo(() => mapMatrixSummaryToDashboard(matrixQ.data), [matrixQ.data]);

  const trendSeries = useMemo(
    () => mapTrendPoints(rawTrendsQ.data),
    [rawTrendsQ.data],
  );

  const employees = useMemo(() => {
    let rows = companyQ.members.map((m) => ({
      id: m.id,
      name: m.name,
      department: m.department,
      checkIn: m.today?.firstIn || "—",
      status: m.today?.status ?? "No Data",
      workHours: m.today?.workHours ? `${m.today.workHours.toFixed(1)}h` : "—",
      location: m.today?.workMode === "WFH" ? "Remote" : m.today?.workMode ?? "Office",
      avatar: m.avatar,
      isLate: m.today?.isLate,
      workMode: m.today?.workMode,
    }));

    if (search) {
      const q = search.toLowerCase();
      rows = rows.filter(
        (r) =>
          r.name.toLowerCase().includes(q) ||
          r.department.toLowerCase().includes(q),
      );
    }
    return rows;
  }, [companyQ.members, search]);

  const holidays = useMemo(() => {
    const next = matrixQ.data?.next_holiday_name;
    const date = matrixQ.data?.next_holiday_date;
    const remaining = matrixQ.data?.holidays_remaining ?? 0;
    return { next, date, remaining };
  }, [matrixQ.data]);

  const isLoading =
    whosInQ.isLoading ||
    requestsQ.isLoading ||
    companyQ.loading ||
    departmentsQ.isLoading;

  const refetchAll = useCallback(async () => {
    await Promise.all([
      whosInQ.refetch(),
      requestsQ.refetch(),
      missingQ.refetch(),
      exceptionsQ.refetch(),
      departmentsQ.refetch(),
      matrixQ.refetch(),
      trendsQ.refetch(),
      rawTrendsQ.refetch(),
      companyQ.reload(),
    ]);
  }, [
    whosInQ,
    requestsQ,
    missingQ,
    exceptionsQ,
    departmentsQ,
    matrixQ,
    trendsQ,
    rawTrendsQ,
    companyQ,
  ]);

  return {
    viewDate,
    month,
    year,
    kpis,
    requests,
    requestTotal,
    snapshot,
    departments: departmentsQ.data ?? [],
    matrixMetrics,
    trendSeries,
    employees,
    holidays,
    birthdays: [] as Array<{ name: string; code: string; date: string }>,
    isLoading,
    isFetching: whosInQ.isFetching,
    lastUpdated: whosInQ.dataUpdatedAt,
    refetchAll,
    matrixSummary: matrixQ.data,
  };
}

export function formatDashboardDate(d: Date) {
  return format(d, "EEEE, MMMM d, yyyy");
}
