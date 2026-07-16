import { useCallback, useEffect, useMemo, useState, type ComponentType } from "react";
import { format } from "date-fns";
import { useNavigate } from "react-router";
import { motion } from "motion/react";
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Briefcase,
  CalendarDays,
  CheckCircle2,
  Clock,
  Download,
  FileText,
  Fingerprint,
  Gift,
  Loader2,
  LogIn,
  Plane,
  RefreshCw,
  Search,
  ShieldAlert,
  UserCheck,
  UserMinus,
  XCircle,
} from "lucide-react";
import {
  Line,
  LineChart,
  CartesianGrid,
  XAxis,
  YAxis,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "../../ui/card";
import { Button } from "../../ui/button";
import { Input } from "../../ui/input";
import { Badge } from "../../ui/badge";
import { Skeleton } from "../../ui/Skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "../../ui/table";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "../../ui/chart";
import { Avatar, AvatarFallback, AvatarImage } from "../../ui/avatar";
import { Popover, PopoverContent, PopoverTrigger } from "../../ui/popover";
import { Calendar } from "../../ui/calendar";
import { cn } from "../../ui/utils";
import {
  attendanceAdminRoot,
  attendanceAdminScroll,
  attendanceAdminInner,
  createDefaultAttendanceFilters,
  useAttendanceModuleFilterOptions,
} from "../attendanceFilter";
import type { AttendanceCommonFilterValues } from "../attendanceFilter";
import { useAnimatedNumber } from "./useAnimatedNumber";
import {
  filterTrendRange,
  initials,
  pct,
  sparklinePath,
  type TrendRange,
} from "./utils";
import {
  formatDashboardDate,
  useAttendanceDashboardData,
} from "./useAttendanceDashboardData";

const PRIMARY = "#5B3DF5";
const SUCCESS = "#16A34A";
const WARNING = "#F59E0B";
const DANGER = "#EF4444";

const chartConfig = {
  presentPct: { label: "Present", color: SUCCESS },
  latePct: { label: "Late", color: WARNING },
  absentPct: { label: "Absent", color: DANGER },
};

function AnimatedValue({ value }: { value: number }) {
  const n = useAnimatedNumber(value);
  return <>{n}</>;
}

function KpiCard({
  label,
  value,
  sub,
  pctLabel,
  delta,
  icon: Icon,
  accent,
  loading,
}: {
  label: string;
  value: number;
  sub: string;
  pctLabel?: string;
  delta?: { diff: number; positive: boolean };
  icon: ComponentType<{ className?: string }>;
  accent: "success" | "warning" | "danger" | "neutral" | "primary";
  loading?: boolean;
}) {
  const accents = {
    success: "border-emerald-500/20 bg-emerald-500/[0.04]",
    warning: "border-amber-500/20 bg-amber-500/[0.04]",
    danger: "border-red-500/20 bg-red-500/[0.04]",
    neutral: "border-border bg-card",
    primary: "border-violet-500/20 bg-violet-500/[0.04]",
  };
  const iconColors = {
    success: "text-emerald-600 bg-emerald-500/10",
    warning: "text-amber-600 bg-amber-500/10",
    danger: "text-red-600 bg-red-500/10",
    neutral: "text-slate-600 bg-slate-500/10",
    primary: "text-violet-600 bg-violet-500/10",
  };

  return (
    <motion.div
      whileHover={{ y: -2, boxShadow: "0 8px 24px rgba(0,0,0,0.06)" }}
      transition={{ duration: 0.2 }}
      className={cn(
        "rounded-2xl border p-5 flex flex-col gap-3 min-h-[140px] transition-shadow",
        accents[accent],
      )}
    >
      <div className="flex items-center justify-between">
        <p className="text-[13px] font-medium text-muted-foreground">{label}</p>
        <div className={cn("p-2 rounded-xl", iconColors[accent])}>
          <Icon className="h-4 w-4" />
        </div>
      </div>
      <div>
        <p className="text-[36px] font-bold leading-none tabular-nums tracking-tight text-foreground">
          {loading ? "—" : <AnimatedValue value={value} />}
        </p>
        {pctLabel ? (
          <p className="text-sm font-semibold text-muted-foreground mt-1">{pctLabel}</p>
        ) : null}
      </div>
      <div className="flex items-center justify-between gap-2 mt-auto">
        <p className="text-[11px] text-muted-foreground">{sub}</p>
        {delta && delta.diff !== 0 ? (
          <span
            className={cn(
              "inline-flex items-center gap-0.5 text-[11px] font-semibold",
              delta.positive ? "text-emerald-600" : "text-red-600",
            )}
          >
            {delta.positive ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />}
            {Math.abs(delta.diff)}
          </span>
        ) : null}
      </div>
    </motion.div>
  );
}

function MiniSparkline({ values, color }: { values: number[]; color: string }) {
  const path = sparklinePath(values);
  if (!path) return <div className="h-6 w-16 bg-muted/40 rounded" />;
  return (
    <svg width={64} height={24} className="overflow-visible">
      <path d={path} fill="none" stroke={color} strokeWidth={1.5} strokeLinecap="round" />
    </svg>
  );
}

function StatusBadge({ status, isLate, workMode }: { status: string; isLate?: boolean; workMode?: string }) {
  if (isLate || status === "Late") {
    return <Badge className="bg-amber-500/10 text-amber-700 border-amber-500/20 hover:bg-amber-500/10">Late</Badge>;
  }
  if (workMode === "WFH" || status.toLowerCase().includes("remote")) {
    return <Badge className="bg-violet-500/10 text-violet-700 border-violet-500/20 hover:bg-violet-500/10">Remote</Badge>;
  }
  if (status === "Leave" || status === "On Leave") {
    return <Badge className="bg-blue-500/10 text-blue-700 border-blue-500/20 hover:bg-blue-500/10">Leave</Badge>;
  }
  if (status === "Absent") {
    return <Badge className="bg-red-500/10 text-red-700 border-red-500/20 hover:bg-red-500/10">Absent</Badge>;
  }
  if (status === "Present") {
    return <Badge className="bg-emerald-500/10 text-emerald-700 border-emerald-500/20 hover:bg-emerald-500/10">Present</Badge>;
  }
  return <Badge variant="secondary">{status}</Badge>;
}

export function AttendanceDashboardView() {
  const navigate = useNavigate();
  const [filters, setFilters] = useState<AttendanceCommonFilterValues>(() =>
    createDefaultAttendanceFilters(),
  );
  const [tableSearch, setTableSearch] = useState("");
  const [sortKey, setSortKey] = useState<"name" | "department" | "status">("name");
  const [sortAsc, setSortAsc] = useState(true);
  const [trendRange, setTrendRange] = useState<TrendRange>("month");
  const [isRefreshing, setIsRefreshing] = useState(false);
  const autoRefresh = true;

  const filterOptions = useAttendanceModuleFilterOptions(filters);
  const data = useAttendanceDashboardData(filters);

  useEffect(() => {
    if (!autoRefresh) return;
    const id = window.setInterval(() => void data.refetchAll(), 45_000);
    return () => window.clearInterval(id);
  }, [autoRefresh, data.refetchAll]);

  const trendData = useMemo(
    () => filterTrendRange(data.trendSeries, trendRange),
    [data.trendSeries, trendRange],
  );

  const sortedEmployees = useMemo(() => {
    let rows = [...data.employees];
    if (tableSearch.trim()) {
      const q = tableSearch.toLowerCase();
      rows = rows.filter(
        (r) =>
          r.name.toLowerCase().includes(q) ||
          r.department.toLowerCase().includes(q),
      );
    }
    rows.sort((a, b) => {
      const av = a[sortKey] ?? "";
      const bv = b[sortKey] ?? "";
      const cmp = String(av).localeCompare(String(bv));
      return sortAsc ? cmp : -cmp;
    });
    return rows.slice(0, 50);
  }, [data.employees, tableSearch, sortKey, sortAsc]);

  const requestSpark = useMemo(
    () => [
      data.requests.pending,
      data.requests.pendingAdmin,
      data.requests.approved,
      data.requests.rejected,
      data.requests.pending + data.requests.approved,
    ],
    [data.requests],
  );

  const handleRefresh = useCallback(async () => {
    setIsRefreshing(true);
    try {
      await data.refetchAll();
    } finally {
      setIsRefreshing(false);
    }
  }, [data]);

  const toggleSort = (key: typeof sortKey) => {
    if (sortKey === key) setSortAsc((v) => !v);
    else {
      setSortKey(key);
      setSortAsc(true);
    }
  };

  const lastUpdated =
    data.lastUpdated > 0 ? format(new Date(data.lastUpdated), "h:mm:ss a") : "—";

  return (
    <div className={attendanceAdminRoot}>
      <div className={attendanceAdminScroll}>
        <div className={cn(attendanceAdminInner, "space-y-8 pb-8")}>
          {/* ── HEADER ── */}
          <header className="col-span-12 flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
            <div>
              <h1 className="text-[32px] font-bold tracking-tight text-foreground leading-tight">
                Attendance Dashboard
              </h1>
              <p className="text-sm text-muted-foreground mt-1">
                {formatDashboardDate(data.viewDate)}
              </p>
              <div className="flex flex-wrap items-center gap-3 mt-2 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  {autoRefresh ? (
                    <>
                      <span className="relative flex h-1.5 w-1.5">
                        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
                        <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-500" />
                      </span>
                      Auto-refresh on
                    </>
                  ) : (
                    "Auto-refresh off"
                  )}
                </span>
                <span>·</span>
                <span>Last updated {lastUpdated}</span>
                {data.isFetching ? <Loader2 className="h-3 w-3 animate-spin" /> : null}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 lg:justify-end">
              <div className="relative w-full sm:w-48">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                <Input
                  placeholder="Search..."
                  value={filters.search}
                  onChange={(e) =>
                    setFilters((p) => ({ ...p, search: e.target.value }))
                  }
                  className="h-9 pl-8 rounded-xl text-xs"
                />
              </div>
              <Button
                variant="outline"
                size="sm"
                className="h-9 rounded-xl gap-1.5"
                onClick={() => void handleRefresh()}
                disabled={isRefreshing}
              >
                <RefreshCw className={cn("h-3.5 w-3.5", isRefreshing && "animate-spin")} />
                Refresh
              </Button>
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline" size="sm" className="h-9 rounded-xl gap-1.5">
                    <CalendarDays className="h-3.5 w-3.5" />
                    {format(data.viewDate, "MMM d")}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="end">
                  <Calendar
                    mode="single"
                    selected={data.viewDate}
                    onSelect={(d) => d && setFilters((p) => ({ ...p, dateFrom: d, dateTo: d }))}
                  />
                </PopoverContent>
              </Popover>
              <Select
                value={filters.department}
                onValueChange={(v) => setFilters((p) => ({ ...p, department: v, team: "all" }))}
              >
                <SelectTrigger className="h-9 w-[130px] rounded-xl text-xs">
                  <SelectValue placeholder="Department" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Departments</SelectItem>
                  {filterOptions.departments.map((d) => (
                    <SelectItem key={d.id} value={d.id}>
                      {d.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select
                value={filters.team}
                onValueChange={(v) => setFilters((p) => ({ ...p, team: v }))}
              >
                <SelectTrigger className="h-9 w-[120px] rounded-xl text-xs">
                  <SelectValue placeholder="Location" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Locations</SelectItem>
                  {filterOptions.teams.map((t) => (
                    <SelectItem key={t.id} value={t.id}>
                      {t.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </header>

          {/* ── KPI SUMMARY ── */}
          <section aria-label="KPI Summary">
            <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
              <KpiCard
                label="Present"
                value={data.kpis.present}
                sub="On time today"
                pctLabel={`${data.kpis.attendanceRate}%`}
                delta={{ diff: data.kpis.presentDelta, positive: data.kpis.presentDelta >= 0 }}
                icon={UserCheck}
                accent="success"
                loading={data.isLoading}
              />
              <KpiCard
                label="Late"
                value={data.kpis.late}
                sub="After grace period"
                icon={Clock}
                accent="warning"
                loading={data.isLoading}
              />
              <KpiCard
                label="Not Checked In"
                value={data.kpis.notCheckedIn}
                sub="Awaiting first swipe"
                icon={UserMinus}
                accent="neutral"
                loading={data.isLoading}
              />
              <KpiCard
                label="On Leave"
                value={data.kpis.onLeave}
                sub="Approved leave"
                icon={Plane}
                accent="primary"
                loading={data.isLoading}
              />
              <KpiCard
                label="Remote"
                value={data.kpis.remote}
                sub="WFH / out of office"
                icon={Briefcase}
                accent="primary"
                loading={data.isLoading}
              />
              <KpiCard
                label="Absent"
                value={data.kpis.absent}
                sub="Marked absent today"
                icon={XCircle}
                accent="danger"
                loading={data.isLoading}
              />
            </div>
          </section>

          {/* ── MAIN ANALYTICS 70/30 ── */}
          <section aria-label="Main Analytics" className="grid grid-cols-12 gap-6">
            <div className="col-span-12 xl:col-span-8 space-y-6">
              <Card className="rounded-2xl border-border/60 shadow-sm">
                <CardHeader className="pb-2">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <CardTitle className="text-lg font-semibold">Attendance Trend</CardTitle>
                      <CardDescription className="text-[13px]">
                        Present, late & absent rates over time
                      </CardDescription>
                    </div>
                    <div className="flex rounded-xl border border-border p-0.5 bg-muted/30">
                      {(["week", "month", "quarter"] as TrendRange[]).map((r) => (
                        <button
                          key={r}
                          type="button"
                          onClick={() => setTrendRange(r)}
                          className={cn(
                            "px-3 py-1 text-[11px] font-semibold rounded-lg capitalize transition-colors",
                            trendRange === r
                              ? "bg-card text-foreground shadow-sm"
                              : "text-muted-foreground hover:text-foreground",
                          )}
                        >
                          {r}
                        </button>
                      ))}
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="pt-2">
                  {trendData.length === 0 ? (
                    <Skeleton className="h-[280px] w-full rounded-xl" />
                  ) : (
                    <ChartContainer config={chartConfig} className="h-[280px] w-full aspect-auto">
                      <LineChart data={trendData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} />
                        <XAxis dataKey="date" tickLine={false} axisLine={false} fontSize={11} />
                        <YAxis tickLine={false} axisLine={false} fontSize={11} unit="%" width={36} />
                        <ChartTooltip content={<ChartTooltipContent />} />
                        <Line
                          type="monotone"
                          dataKey="presentPct"
                          stroke={SUCCESS}
                          strokeWidth={2}
                          dot={false}
                          animationDuration={800}
                        />
                        <Line
                          type="monotone"
                          dataKey="latePct"
                          stroke={WARNING}
                          strokeWidth={2}
                          dot={false}
                          animationDuration={900}
                        />
                        <Line
                          type="monotone"
                          dataKey="absentPct"
                          stroke={DANGER}
                          strokeWidth={2}
                          dot={false}
                          animationDuration={1000}
                        />
                      </LineChart>
                    </ChartContainer>
                  )}
                </CardContent>
              </Card>

              <Card className="rounded-2xl border-border/60 shadow-sm">
                <CardHeader className="pb-3">
                  <CardTitle className="text-lg font-semibold">Attendance by Department</CardTitle>
                  <CardDescription className="text-[13px]">Headcount and attendance rate</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  {data.departments.length === 0 ? (
                    <p className="text-sm text-muted-foreground py-6 text-center">No department data</p>
                  ) : (
                    data.departments.map((dept) => {
                      const headcount = dept.present + dept.absent + dept.late + dept.leave;
                      const rate =
                        dept.attendanceRate > 0
                          ? dept.attendanceRate
                          : pct(dept.present, headcount);
                      return (
                        <div key={dept.department} className="space-y-2">
                          <div className="flex items-center justify-between text-[13px]">
                            <span className="font-semibold text-foreground">{dept.department}</span>
                            <span className="text-muted-foreground tabular-nums">
                              {headcount} employees · {rate}%
                            </span>
                          </div>
                          <div className="h-2 rounded-full bg-muted overflow-hidden">
                            <motion.div
                              initial={{ width: 0 }}
                              animate={{ width: `${Math.min(rate, 100)}%` }}
                              transition={{ duration: 0.6, ease: "easeOut" }}
                              className="h-full rounded-full"
                              style={{ background: PRIMARY }}
                            />
                          </div>
                        </div>
                      );
                    })
                  )}
                </CardContent>
              </Card>
            </div>

            {/* Today's Snapshot */}
            <div className="col-span-12 xl:col-span-4">
              <Card className="rounded-2xl border-border/60 shadow-sm h-full">
                <CardHeader>
                  <CardTitle className="text-lg font-semibold">Today&apos;s Snapshot</CardTitle>
                  <CardDescription className="text-[13px]">Quick counts · click to open</CardDescription>
                </CardHeader>
                <CardContent className="grid gap-2">
                  {[
                    { label: "Late Employees", value: data.snapshot.late, icon: Clock, to: "/admin/attendance/whos-in", color: WARNING },
                    { label: "Missing Punches", value: data.snapshot.missingPunches, icon: Fingerprint, to: "/admin/attendance/swipe-logs", color: DANGER },
                    { label: "Pending Approvals", value: data.snapshot.pendingApprovals, icon: ShieldAlert, to: "/admin/attendance/requests", color: PRIMARY },
                    { label: "Exceptions", value: data.snapshot.exceptions, icon: AlertTriangle, to: "/admin/attendance/matrix", color: WARNING },
                    { label: "Remote", value: data.snapshot.remote, icon: Briefcase, to: "/admin/attendance/whos-in", color: PRIMARY },
                    { label: "On Leave", value: data.snapshot.leave, icon: Plane, to: "/admin/attendance/whos-in", color: "#6366F1" },
                  ].map(({ label, value, icon: Icon, to, color }) => (
                    <button
                      key={label}
                      type="button"
                      onClick={() => navigate(to)}
                      className="flex items-center justify-between rounded-xl border border-border/60 px-3 py-2.5 hover:bg-muted/40 transition-colors text-left w-full"
                    >
                      <div className="flex items-center gap-2.5">
                        <div className="p-1.5 rounded-lg bg-muted/60" style={{ color }}>
                          <Icon className="h-3.5 w-3.5" />
                        </div>
                        <span className="text-[13px] font-medium">{label}</span>
                      </div>
                      <span className="text-lg font-bold tabular-nums">{value}</span>
                    </button>
                  ))}
                </CardContent>
              </Card>
            </div>
          </section>

          {/* ── REQUEST PIPELINE ── */}
          <section aria-label="Request Pipeline">
            <h2 className="text-lg font-semibold mb-4">Request Pipeline</h2>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                { key: "pending", label: "Pending", value: data.requests.pending, color: WARNING, icon: Clock },
                { key: "admin", label: "Admin Review", value: data.requests.pendingAdmin, color: PRIMARY, icon: ShieldAlert },
                { key: "approved", label: "Approved", value: data.requests.approved, color: SUCCESS, icon: CheckCircle2 },
                { key: "rejected", label: "Rejected", value: data.requests.rejected, color: DANGER, icon: XCircle },
              ].map(({ key, label, value, color, icon: Icon }) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => navigate("/admin/attendance/requests")}
                  className="rounded-2xl border border-border/60 bg-card p-5 text-left hover:shadow-md hover:-translate-y-0.5 transition-all"
                >
                  <div className="flex items-center justify-between mb-3">
                    <Icon className="h-4 w-4" style={{ color }} />
                    <MiniSparkline values={requestSpark} color={color} />
                  </div>
                  <p className="text-[13px] text-muted-foreground font-medium">{label}</p>
                  <p className="text-[36px] font-bold tabular-nums mt-1 leading-none">
                    <AnimatedValue value={value} />
                  </p>
                  <p className="text-[11px] text-muted-foreground mt-2">
                    {data.requestTotal > 0 ? `${pct(value, data.requestTotal)}% of total` : "0% of total"}
                  </p>
                </button>
              ))}
            </div>
          </section>

          {/* ── EMPLOYEE TABLE + ALERTS ── */}
          <section aria-label="Employee Activity" className="grid grid-cols-12 gap-6">
            <Card className="col-span-12 lg:col-span-8 rounded-2xl border-border/60 shadow-sm overflow-hidden">
              <CardHeader className="border-b border-border/50 pb-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <CardTitle className="text-lg font-semibold">Live Employee Status</CardTitle>
                    <CardDescription className="text-[13px]">
                      Real-time workforce activity
                    </CardDescription>
                  </div>
                  <div className="relative w-full sm:w-56">
                    <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                    <Input
                      placeholder="Search employees..."
                      value={tableSearch}
                      onChange={(e) => setTableSearch(e.target.value)}
                      className="h-8 pl-8 rounded-xl text-xs"
                    />
                  </div>
                </div>
              </CardHeader>
              <CardContent className="p-0">
                <div className="max-h-[420px] overflow-auto">
                  <Table>
                    <TableHeader className="sticky top-0 bg-card z-10">
                      <TableRow>
                        <TableHead className="w-[220px]">
                          <button type="button" onClick={() => toggleSort("name")} className="font-semibold text-[13px]">
                            Employee
                          </button>
                        </TableHead>
                        <TableHead>
                          <button type="button" onClick={() => toggleSort("department")} className="font-semibold text-[13px]">
                            Department
                          </button>
                        </TableHead>
                        <TableHead className="text-[13px]">Check In</TableHead>
                        <TableHead>
                          <button type="button" onClick={() => toggleSort("status")} className="font-semibold text-[13px]">
                            Status
                          </button>
                        </TableHead>
                        <TableHead className="text-[13px]">Hours</TableHead>
                        <TableHead className="text-[13px]">Location</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {sortedEmployees.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={6} className="text-center py-10 text-muted-foreground text-sm">
                            No employees found
                          </TableCell>
                        </TableRow>
                      ) : (
                        sortedEmployees.map((emp) => (
                          <TableRow key={emp.id} className="hover:bg-muted/30">
                            <TableCell>
                              <div className="flex items-center gap-2.5">
                                <Avatar className="h-8 w-8">
                                  <AvatarImage src={emp.avatar} alt={emp.name} />
                                  <AvatarFallback className="text-[10px]">{initials(emp.name)}</AvatarFallback>
                                </Avatar>
                                <span className="text-[13px] font-medium truncate">{emp.name}</span>
                              </div>
                            </TableCell>
                            <TableCell className="text-[13px] text-muted-foreground">{emp.department}</TableCell>
                            <TableCell className="text-[13px] tabular-nums">{emp.checkIn}</TableCell>
                            <TableCell>
                              <StatusBadge status={emp.status} isLate={emp.isLate} workMode={emp.workMode} />
                            </TableCell>
                            <TableCell className="text-[13px] tabular-nums">{emp.workHours}</TableCell>
                            <TableCell className="text-[13px] text-muted-foreground">{emp.location}</TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>

            {/* Alerts sidebar */}
            <Card className="col-span-12 lg:col-span-4 rounded-2xl border-border/60 shadow-sm">
              <CardHeader>
                <CardTitle className="text-lg font-semibold">Needs Attention</CardTitle>
                <CardDescription className="text-[13px]">Priority follow-ups</CardDescription>
              </CardHeader>
              <CardContent className="space-y-2">
                {[
                  { label: "Missing Punches", value: data.snapshot.missingPunches, icon: Fingerprint, priority: "high" as const, to: "/admin/attendance/swipe-logs" },
                  { label: "Late beyond threshold", value: data.snapshot.late, icon: Clock, priority: "medium" as const, to: "/admin/attendance/whos-in" },
                  { label: "Pending approvals", value: data.snapshot.pendingApprovals, icon: LogIn, priority: "high" as const, to: "/admin/attendance/requests" },
                  { label: "Exceptions", value: data.snapshot.exceptions, icon: AlertTriangle, priority: "medium" as const, to: "/admin/attendance/matrix" },
                ].map(({ label, value, icon: Icon, priority, to }) => (
                  <button
                    key={label}
                    type="button"
                    onClick={() => navigate(to)}
                    className={cn(
                      "w-full flex items-center gap-3 rounded-xl border px-3 py-3 text-left transition-colors hover:bg-muted/40",
                      priority === "high" ? "border-red-500/20 bg-red-500/[0.03]" : "border-amber-500/20 bg-amber-500/[0.03]",
                    )}
                  >
                    <div
                      className={cn(
                        "p-2 rounded-lg",
                        priority === "high" ? "bg-red-500/10 text-red-600" : "bg-amber-500/10 text-amber-600",
                      )}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-[13px] font-semibold truncate">{label}</p>
                      <p className="text-[11px] text-muted-foreground">{value} employees</p>
                    </div>
                    <span
                      className={cn(
                        "text-xs font-bold px-2 py-1 rounded-lg",
                        value > 0 ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground",
                      )}
                    >
                      {value}
                    </span>
                  </button>
                ))}
              </CardContent>
            </Card>
          </section>

          {/* ── BONUS ROW ── */}
          <section className="grid grid-cols-12 gap-6">
            <Card className="col-span-12 md:col-span-4 rounded-2xl border-border/60 shadow-sm">
              <CardHeader>
                <CardTitle className="text-lg font-semibold">Quick Actions</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-2">
                {[
                  { label: "Approve Requests", icon: CheckCircle2, to: "/admin/attendance/requests" },
                  { label: "Export Attendance", icon: Download, to: "/admin/attendance/matrix" },
                  { label: "View Swipe Logs", icon: Fingerprint, to: "/admin/attendance/swipe-logs" },
                  { label: "View Audit Logs", icon: FileText, to: "/admin/attendance/audit-logs" },
                ].map(({ label, icon: Icon, to }) => (
                  <Button
                    key={label}
                    variant="outline"
                    className="justify-start h-10 rounded-xl gap-2 font-medium"
                    onClick={() => navigate(to)}
                  >
                    <Icon className="h-4 w-4 text-muted-foreground" />
                    {label}
                  </Button>
                ))}
              </CardContent>
            </Card>

            <Card className="col-span-12 md:col-span-4 rounded-2xl border-border/60 shadow-sm">
              <CardHeader>
                <CardTitle className="text-lg font-semibold">Recent Activity</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {[
                  { text: `${data.kpis.present} employees checked in`, time: "Today" },
                  { text: `${data.requests.pending} requests pending review`, time: "Live" },
                  { text: `${data.snapshot.missingPunches} missing punch alerts`, time: "Today" },
                ].map((item) => (
                  <div key={item.text} className="flex gap-3">
                    <div className="w-1.5 rounded-full bg-primary/60 shrink-0" />
                    <div>
                      <p className="text-[13px] font-medium">{item.text}</p>
                      <p className="text-[11px] text-muted-foreground">{item.time}</p>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card className="col-span-12 md:col-span-4 rounded-2xl border-border/60 shadow-sm">
              <CardHeader>
                <CardTitle className="text-lg font-semibold">Upcoming</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {data.holidays.next ? (
                  <div className="flex items-center gap-2.5 rounded-xl border border-border/60 px-3 py-2">
                    <CalendarDays className="h-4 w-4 text-primary" />
                    <div>
                      <p className="text-[13px] font-medium">{data.holidays.next}</p>
                      <p className="text-[11px] text-muted-foreground">
                        {data.holidays.date ? format(new Date(data.holidays.date), "MMM d, yyyy") : "Next holiday"}
                        {data.holidays.remaining ? ` · ${data.holidays.remaining} remaining` : ""}
                      </p>
                    </div>
                  </div>
                ) : null}
                {data.birthdays.slice(0, 3).map((b) => (
                  <div key={b.code} className="flex items-center gap-2.5 rounded-xl border border-border/60 px-3 py-2">
                    <Gift className="h-4 w-4 text-pink-500" />
                    <div>
                      <p className="text-[13px] font-medium">{b.name}</p>
                      <p className="text-[11px] text-muted-foreground">Birthday · {b.code}</p>
                    </div>
                  </div>
                ))}
                {!data.holidays.next && data.birthdays.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No upcoming events</p>
                ) : null}
              </CardContent>
            </Card>
          </section>
        </div>
      </div>
    </div>
  );
}
