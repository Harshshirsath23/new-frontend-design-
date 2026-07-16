import { useMemo, useState, useEffect } from "react";
import { useNavigate } from "react-router";
import { useAuth } from "../../context/AuthContext";
import {
  LogIn,
  LogOut,
  CalendarDays,
  Wallet,
  CheckCircle2,
  AlertCircle,
  TrendingUp,
  Clock,
  ChevronRight,
  RefreshCw,
  Loader2,
} from "lucide-react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import {
  PortalPage,
  SectionLabel,
  KpiCard,
  MaskableKpiCard,
  WidgetHeader,
  ChartTooltip,
  STATUS_BADGE_CLASS,
} from "../../../components/design-system";
import { useEmployeeDashboard } from "../../hooks/useEmployeeDashboard";
import { useMyLeaveBalances, useUpcomingHolidays } from "../../modules/leaves/useLeaves";
import { useMyPayslips } from "../../../hooks/usePayroll";
import { getGreetingLabel, formatHolidayDate } from "../../modules/employee-attendance/dashboardMappers";
import { resolveAttendanceSubjectId } from "../../modules/employee-attendance/attendanceSubjectId";
import { useAuthStore } from "../../../store/authStore";
import { format, parseISO } from "date-fns";

type FeedTab = "Events" | "Holidays" | "Birthdays";

function LiveClock() {
  const [time, setTime] = useState(new Date());
  useEffect(() => {
    const t = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(t);
  }, []);
  return (
    <span className="font-mono text-lg font-bold text-foreground tabular-nums">
      {time.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
    </span>
  );
}

function WorkElapsedTimer({ punchInTime }: { punchInTime: string }) {
  const [elapsed, setElapsed] = useState("00:00:00");

  useEffect(() => {
    const match = /^(\d{1,2}):(\d{2})\s*(AM|PM)?$/i.exec(punchInTime.trim());
    if (!match) return undefined;

    let hours = Number(match[1]);
    const mins = Number(match[2]);
    const meridiem = match[3]?.toUpperCase();
    if (meridiem === "PM" && hours < 12) hours += 12;
    if (meridiem === "AM" && hours === 12) hours = 0;

    const punchInAt = new Date();
    punchInAt.setHours(hours, mins, 0, 0);

    const tick = () => {
      const diffMs = Math.max(0, Date.now() - punchInAt.getTime());
      const totalSeconds = Math.floor(diffMs / 1000);
      const h = Math.floor(totalSeconds / 3600);
      const m = Math.floor((totalSeconds % 3600) / 60);
      const s = totalSeconds % 60;
      setElapsed(
        [h, m, s].map((part) => String(part).padStart(2, "0")).join(":"),
      );
    };

    tick();
    const interval = window.setInterval(tick, 1000);
    return () => window.clearInterval(interval);
  }, [punchInTime]);

  return (
    <div className="text-right">
      <span className="font-mono text-lg font-bold text-foreground tabular-nums">{elapsed}</span>
      <p className="mt-0.5 text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
        Time worked
      </p>
    </div>
  );
}

function statusBadgeClass(status: string): string {
  return STATUS_BADGE_CLASS[status] ?? "dashboard-badge-later";
}

function formatCurrency(value: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(value);
}

function SectionSkeleton({ rows = 1 }: { rows?: number }) {
  return (
    <div className="dashboard-widget animate-pulse space-y-3 p-5">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="h-10 rounded-md bg-secondary" />
      ))}
    </div>
  );
}

export function EmployeeDashboard() {
  const navigate = useNavigate();
  const { user, isAuthenticated } = useAuth();
  const authStoreEmployeeId = useAuthStore((state) => state.employeeId);
  const refreshPermissions = useAuthStore((state) => state.refreshPermissions);
  const [activeTab, setActiveTab] = useState<FeedTab>("Holidays");

  useEffect(() => {
    if (!isAuthenticated) return;
    void refreshPermissions();
  }, [isAuthenticated, refreshPermissions]);

  const attendanceSubjectId = resolveAttendanceSubjectId(authStoreEmployeeId ?? user?.employeeId);
  const firstName = user?.name?.split(" ")[0] ?? "there";

  const {
    todayPanel,
    summary,
    analytics,
    weeklyHours,
    recentAttendance,
    loading,
    error,
    partialErrors,
    reload,
    monthKey,
  } = useEmployeeDashboard({
    employeeId: attendanceSubjectId,
    enabled: isAuthenticated,
  });

  const { data: leaveBalances = [], isLoading: leaveLoading } = useMyLeaveBalances();
  const { data: holidays = [], isLoading: holidaysLoading } = useUpcomingHolidays(new Date().getFullYear());
  const { data: payslips = [], isLoading: payslipLoading } = useMyPayslips();

  const presentKpi = useMemo(() => {
    const present = summary?.present_days ?? analytics?.status_mix.present ?? 0;
    const total = analytics?.status_mix.total_working_days;
    return {
      value: total ? `${present} / ${total}` : `${present}`,
      sub: total ? "Working days logged this month" : `Logged in ${monthKey}`,
    };
  }, [summary, analytics, monthKey]);

  const leaveKpi = useMemo(() => {
    const primary =
      leaveBalances.find((b) => /annual|privilege|earned|pl\b/i.test(b.leave_type)) ?? leaveBalances[0];
    if (!primary) return { value: "—", sub: "Leave balance unavailable" };
    const balance = Number(primary.balance ?? primary.available ?? 0);
    return {
      value: `${balance} day${balance === 1 ? "" : "s"}`,
      sub: primary.leave_type || "Available leave",
    };
  }, [leaveBalances]);

  const salaryKpi = useMemo(() => {
    const latest = payslips[0] as Record<string, unknown> | undefined;
    if (!latest) return { value: "—", sub: "No payslip available" };
    const net = Number(latest.net_pay ?? latest.net ?? 0);
    const periodEnd = String(latest.period_end ?? latest.pay_date ?? "");
    let periodLabel = "Latest payslip";
    try {
      if (periodEnd) periodLabel = format(parseISO(periodEnd), "MMMM yyyy");
    } catch {
      // keep default label
    }
    return {
      value: net > 0 ? formatCurrency(net) : "—",
      sub: periodLabel,
    };
  }, [payslips]);

  const upcomingHolidays = useMemo(
    () =>
      holidays
        .filter((h) => {
          try {
            return parseISO(h.date) >= new Date(new Date().toDateString());
          } catch {
            return true;
          }
        })
        .slice(0, 6)
        .map((h) => ({ title: h.name, date: formatHolidayDate(h.date) })),
    [holidays],
  );

  const feedTabs: FeedTab[] = ["Events", "Holidays", "Birthdays"];
  const feed =
    activeTab === "Holidays"
      ? upcomingHolidays
      : activeTab === "Events"
        ? []
        : [];

  const isRefreshing = loading || leaveLoading || holidaysLoading || payslipLoading;

  return (
    <PortalPage>
      {error ? (
        <div className="mb-4 flex items-center justify-between gap-3 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-900/40 dark:bg-rose-950/30 dark:text-rose-300">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => void reload()}
            className="shrink-0 text-xs font-semibold underline underline-offset-2"
          >
            Retry
          </button>
        </div>
      ) : null}

      {!error && partialErrors.length > 0 ? (
        <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900 dark:border-amber-900/40 dark:bg-amber-950/30 dark:text-amber-200">
          Some dashboard sections could not be refreshed: {partialErrors.join(' · ')}
        </div>
      ) : null}

      <section>
        <div className="mb-2 flex items-center justify-between gap-3">
          <SectionLabel label="Today" />
          <button
            type="button"
            onClick={() => void reload()}
            disabled={isRefreshing}
            className="inline-flex items-center gap-1.5 rounded-md border border-border bg-card px-2.5 py-1.5 text-[10px] font-semibold text-muted-foreground transition-colors hover:text-foreground disabled:opacity-60"
          >
            <RefreshCw className={`h-3 w-3 ${isRefreshing ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>

        {loading ? (
          <SectionSkeleton rows={2} />
        ) : (
          <div className="dashboard-widget">
            <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
              <div className="min-w-0">
                <h2 className="text-[15px] font-semibold text-foreground">
                  {getGreetingLabel()}, {firstName}
                </h2>
                <p className="mt-1 text-[11px] text-muted-foreground">
                  {new Date().toLocaleDateString("en-IN", {
                    weekday: "long",
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                  })}
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <span
                    className={`inline-flex items-center gap-1.5 rounded px-2 py-1 text-[10px] font-semibold ${
                      todayPanel.checkedIn ? "dashboard-badge-today" : "dashboard-badge-later"
                    }`}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        todayPanel.checkedIn ? "bg-primary-foreground" : "bg-muted-foreground"
                      }`}
                    />
                    {todayPanel.checkedIn
                      ? `Working · Checked in ${todayPanel.checkInTime}`
                      : todayPanel.statusLabel !== "Not checked in"
                        ? todayPanel.statusLabel
                        : "Not checked in"}
                  </span>
                  {todayPanel.checkedIn ? (
                    <span className="rounded border border-border bg-secondary px-2 py-1 text-[10px] font-medium text-foreground">
                      {todayPanel.elapsed} elapsed
                    </span>
                  ) : null}
                </div>
              </div>
              <div className="flex flex-shrink-0 flex-col items-start gap-2 md:items-end">
                {todayPanel.checkedIn && todayPanel.checkInTime !== "—" ? (
                  <WorkElapsedTimer punchInTime={todayPanel.checkInTime} />
                ) : (
                  <LiveClock />
                )}
              </div>
            </div>

            {todayPanel.checkedIn ? (
              <div className="mt-4 border-t border-border pt-4">
                <div className="relative h-1.5 overflow-hidden rounded-full bg-secondary">
                  <div
                    className="absolute left-0 top-0 h-full rounded-full bg-primary transition-all duration-500"
                    style={{ width: `${todayPanel.progressPct}%` }}
                  />
                </div>
                <div className="mt-2 flex justify-between text-[10px] font-medium text-muted-foreground">
                  <span>Scheduled: {todayPanel.scheduledHours.toFixed(1)}h</span>
                  <span className="font-semibold text-foreground">{todayPanel.elapsed} worked</span>
                  <span>Remaining: {todayPanel.remaining}</span>
                </div>
              </div>
            ) : null}
          </div>
        )}
      </section>

      <section>
        <SectionLabel label="Overview" />
        <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          {loading ? (
            Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="flat-card animate-pulse bg-card p-5">
                <div className="h-11 w-11 rounded-lg bg-secondary" />
                <div className="mt-4 h-4 w-24 rounded bg-secondary" />
                <div className="mt-2 h-7 w-16 rounded bg-secondary" />
              </div>
            ))
          ) : (
            <>
              <KpiCard
                icon={CheckCircle2}
                label="Present This Month"
                value={presentKpi.value}
                sub={presentKpi.sub}
                tone="green"
              />
              <KpiCard
                icon={CalendarDays}
                label="Leave Balance"
                value={leaveKpi.value}
                sub={leaveKpi.sub}
                tone="purple"
              />
              <KpiCard
                icon={AlertCircle}
                label="Late Arrivals"
                value={String(summary?.late_in ?? analytics?.status_mix.late_in ?? 0)}
                sub="This month"
                tone="orange"
              />
              <MaskableKpiCard
                icon={Wallet}
                label="Last Net Salary"
                value={salaryKpi.value}
                sub={salaryKpi.sub}
                tone="gray"
                defaultVisible={false}
              />
            </>
          )}
        </div>
      </section>

      <section>
        <SectionLabel label="Analytics" />
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
          <div className="dashboard-widget lg:col-span-2">
            <WidgetHeader icon={TrendingUp} title="Weekly Hours" subtitle="Hours worked this week" tone="purple" />
            {loading ? (
              <div className="flex h-[152px] items-center justify-center text-sm text-muted-foreground">
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Loading chart…
              </div>
            ) : weeklyHours.length === 0 ? (
              <div className="flex h-[152px] items-center justify-center text-sm text-muted-foreground">
                No hours logged this week yet.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={152}>
                <AreaChart data={weeklyHours} margin={{ top: 2, right: 4, left: -24, bottom: 0 }}>
                  <defs>
                    <linearGradient id="empHoursGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="var(--primary)" stopOpacity={0.2} />
                      <stop offset="95%" stopColor="var(--primary)" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                  <XAxis
                    dataKey="day"
                    tick={{ fontSize: 9, fill: "var(--muted-foreground)" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 9, fill: "var(--muted-foreground)" }}
                    axisLine={false}
                    tickLine={false}
                    domain={[0, "auto"]}
                    width={28}
                  />
                  <Tooltip content={<ChartTooltip valueSuffix="h" />} cursor={{ stroke: "var(--border)" }} />
                  <Area
                    type="monotone"
                    dataKey="hours"
                    stroke="var(--primary)"
                    strokeWidth={2}
                    fill="url(#empHoursGrad)"
                    dot={{ fill: "var(--primary)", r: 2, strokeWidth: 0 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>

          <div className="dashboard-widget flex min-h-0 flex-col">
            <WidgetHeader icon={CalendarDays} title="What's Coming" subtitle="Events, holidays & birthdays" tone="green" />
            <div className="dashboard-tab-strip">
              {feedTabs.map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setActiveTab(tab)}
                  className={`dashboard-tab-btn ${activeTab === tab ? "is-active" : ""}`}
                >
                  {tab}
                </button>
              ))}
            </div>
            <div className="max-h-[220px] min-h-0 flex-1 space-y-1.5 overflow-y-auto">
              {holidaysLoading && activeTab === "Holidays" ? (
                <div className="flex items-center justify-center py-8 text-xs text-muted-foreground">
                  <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />
                  Loading…
                </div>
              ) : feed.length === 0 ? (
                <div className="flex items-center justify-center py-8 text-center text-xs text-muted-foreground">
                  {activeTab === "Holidays"
                    ? "No upcoming holidays scheduled."
                    : activeTab === "Events"
                      ? "No upcoming events right now."
                      : "Birthday feed is not available yet."}
                </div>
              ) : (
                feed.map((item, i) => (
                  <div key={i} className="dashboard-event-row">
                    <p className="truncate text-[12px] font-medium text-foreground">{item.title}</p>
                    <span className="dashboard-badge-soon flex-shrink-0 rounded px-1.5 py-0.5 text-[9px] font-semibold">
                      {item.date}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </section>

      <section>
        <SectionLabel label="Recent Activity" />
        <div className="dashboard-widget overflow-hidden p-0">
          <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
            <div>
              <h2 className="dashboard-widget-title">Recent Attendance</h2>
              <p className="dashboard-widget-subtitle">Last 5 working days</p>
            </div>
            <button
              type="button"
              onClick={() => navigate("/employee/attendance")}
              className="flex items-center gap-0.5 text-[10px] font-semibold text-primary transition-opacity hover:opacity-80"
            >
              View all
              <ChevronRight className="h-3 w-3" />
            </button>
          </div>

          {loading ? (
            <div className="flex items-center justify-center gap-2 px-4 py-12 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              Loading attendance…
            </div>
          ) : recentAttendance.length === 0 ? (
            <div className="px-4 py-12 text-center text-sm text-muted-foreground">
              No recent attendance records found.
            </div>
          ) : (
            <div className="hrms-table-wrap">
              <table className="w-full">
                <thead>
                  <tr>
                    {["Day", "Status", "Check In", "Check Out", "Hours"].map((h) => (
                      <th key={h}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {recentAttendance.map((row, i) => (
                    <tr key={i}>
                      <td className="font-medium">{row.day}</td>
                      <td>
                        <span
                          className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${statusBadgeClass(row.status)}`}
                        >
                          {row.status}
                        </span>
                      </td>
                      <td>
                        {row.checkIn !== "—" ? (
                          <span className="inline-flex items-center gap-1">
                            <LogIn className="h-3 w-3 text-muted-foreground" />
                            {row.checkIn}
                          </span>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td>
                        {row.checkOut !== "—" ? (
                          <span className="inline-flex items-center gap-1">
                            <LogOut className="h-3 w-3 text-muted-foreground" />
                            {row.checkOut}
                          </span>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="font-medium">{row.hours}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>
    </PortalPage>
  );
}
