import { motion } from "motion/react";
import { format } from "date-fns";
import {
  AlertTriangle,
  BarChart3,
  Briefcase,
  Clock,
  Fingerprint,
  Loader2,
  Plane,
  RefreshCw,
  UserCheck,
  UserMinus,
} from "lucide-react";
import {
  SectionLabel,
  KpiCard,
  WidgetHeader,
  KPI_ICON_TONES,
  type KpiTone,
} from "../../../../components/design-system";
import {
  attendanceAdminRoot,
  attendanceAdminScroll,
  attendanceAdminInner,
  attendanceAdminCard,
} from "../../../components/attendance/attendanceFilter";
import { cn } from "../../../components/ui/utils";
import { Button } from "../../../components/ui/button";
import { useAdminAttendanceDashboardSummary } from "../../../components/attendance/dashboard/useAttendanceDashboardData";

function displayCount(value: number, loading: boolean) {
  return loading ? "—" : value;
}

export function AttendanceDashboard() {
  const {
    overview,
    alerts,
    departments,
    isLoading,
    isError,
    errorMessage,
    isFetching,
    lastUpdated,
    refetchAll,
  } = useAdminAttendanceDashboardSummary();

  return (
    <div className={attendanceAdminRoot}>
      <div className={attendanceAdminScroll}>
        <div className={cn(attendanceAdminInner, "space-y-6")}>
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.28, ease: [0.23, 1, 0.32, 1] }}
            className="space-y-6"
          >
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <p className="text-xs text-muted-foreground">
                  Live data from attendance APIs · refreshes every 45s
                </p>
                {lastUpdated > 0 ? (
                  <p className="text-[11px] text-muted-foreground mt-0.5 tabular-nums">
                    Last updated {format(new Date(lastUpdated), "h:mm:ss a")}
                    {isFetching ? (
                      <Loader2 className="inline w-3 h-3 ml-1.5 animate-spin" />
                    ) : null}
                  </p>
                ) : null}
              </div>
              <Button
                variant="outline"
                size="sm"
                className="gap-2 self-start sm:self-auto"
                onClick={() => void refetchAll()}
                disabled={isFetching}
              >
                <RefreshCw className={cn("w-3.5 h-3.5", isFetching && "animate-spin")} />
                Refresh
              </Button>
            </div>

            {isError && errorMessage ? (
              <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-900 dark:text-amber-200">
                {errorMessage}
              </div>
            ) : null}

            <section>
              <SectionLabel label="Overview" />
              <div className="grid gap-3 md:gap-4 [grid-template-columns:repeat(auto-fit,minmax(220px,1fr))]">
                <KpiCard
                  icon={UserCheck}
                  label="Present Today"
                  value={displayCount(overview.onTime, isLoading)}
                  sub="On time check-ins"
                  tone="green"
                />
                <KpiCard
                  icon={Clock}
                  label="Late Arrivals"
                  value={displayCount(overview.late, isLoading)}
                  sub="Arrived after grace"
                  tone="orange"
                />
                <KpiCard
                  icon={UserMinus}
                  label="Not Yet In"
                  value={displayCount(overview.notYetIn, isLoading)}
                  sub="Awaiting first swipe"
                  tone="gray"
                />
                <KpiCard
                  icon={Plane}
                  label="On Leave"
                  value={displayCount(overview.onLeave, isLoading)}
                  sub="Approved leave today"
                  tone="purple"
                />
                <KpiCard
                  icon={Briefcase}
                  label="Out of Office"
                  value={displayCount(overview.outOfOffice, isLoading)}
                  sub="WFH / remote today"
                  tone="gray"
                />
                <KpiCard
                  icon={Clock}
                  label="Pending Requests"
                  value={displayCount(overview.pendingRequests, isLoading)}
                  sub="Awaiting approval"
                  tone="orange"
                />
              </div>
            </section>

            <section>
              <SectionLabel label="Distribution & Alerts" />
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                <div className={cn(attendanceAdminCard, "lg:col-span-2 p-4 md:p-5")}>
                  <WidgetHeader
                    icon={BarChart3}
                    title="Attendance by Department"
                    tone="purple"
                  />
                  <div className="space-y-2 mt-4">
                    {isLoading ? (
                      <div className="flex items-center justify-center gap-2 py-8 text-muted-foreground">
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span className="text-sm">Loading department data…</span>
                      </div>
                    ) : departments.length === 0 ? (
                      <p className="text-sm text-muted-foreground py-4 text-center">
                        No department data available for this period.
                      </p>
                    ) : (
                      departments.map((row) => (
                        <div
                          key={row.department}
                          className="p-3 rounded-xl border border-border bg-secondary/30 flex items-center justify-between hover:bg-secondary/50 transition-colors duration-200"
                        >
                          <p className="text-sm font-semibold text-foreground">{row.department}</p>
                          <div className="text-right shrink-0 space-y-0.5">
                            <p className="text-[11px] font-bold text-primary tabular-nums">
                              {row.present} present 
                            </p>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                <div className={cn(attendanceAdminCard, "p-4 md:p-5")}>
                  <WidgetHeader
                    icon={AlertTriangle}
                    title="Command Center Alerts"
                    tone="orange"
                  />
                  <div className="space-y-2 mt-4">
                    {[
                      {
                        icon: Fingerprint,
                        label: "Missing Punches",
                        value: alerts.missingPunches,
                        tone: "red" as KpiTone,
                      },
                      {
                        icon: Clock,
                        label: "Pending Admin Approval",
                        value: alerts.pendingAdmin,
                        tone: "orange" as KpiTone,
                      },
                      {
                        icon: AlertTriangle,
                        label: "Needs Attention",
                        value: alerts.needsAttention,
                        tone: "purple" as KpiTone,
                      },
                    ].map(({ icon: Icon, label, value, tone }) => {
                      const iconTone = KPI_ICON_TONES[tone];
                      return (
                        <div key={label} className="dashboard-lifecycle-card">
                          <div className="flex items-center gap-3 justify-between">
                            <div className="flex items-center gap-3 min-w-0">
                              <div
                                className="dashboard-widget-icon w-8 h-8"
                                style={{
                                  background: iconTone.background,
                                  boxShadow: iconTone.boxShadow,
                                }}
                              >
                                <Icon className="w-3.5 h-3.5" />
                              </div>
                              <p className="text-[12px] font-semibold text-foreground truncate">
                                {label}
                              </p>
                            </div>
                            <span className="min-w-[24px] h-[24px] px-1.5 rounded bg-primary text-primary-foreground text-[9px] font-bold flex items-center justify-center flex-shrink-0 tabular-nums">
                              {isLoading ? "—" : value}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </section>
          </motion.div>
        </div>
      </div>
    </div>
  );
}
