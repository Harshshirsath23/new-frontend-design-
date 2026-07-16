import { UserX, AlertCircle, Users, Percent, ClipboardList, UserCog, HelpCircle, Fingerprint, Loader2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "../ui/card";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "../ui/tooltip";

interface AnalyticsPanelProps {
  metrics: {
    attendanceRate: number;
    totalAbsent: number;
    lateArrivals: number;
    missingPunches: number;
    pendingActions: number;
    employeesRequiringAttention: number;
    totalEmployees: number;
  };
  insight: string;
  isCurrentMonth?: boolean;
  loading?: boolean;
}

export function AnalyticsPanel({ metrics, insight, isCurrentMonth = true, loading }: AnalyticsPanelProps) {
  const summaryItems = [
    {
      label: "Attendance Rate",
      value: `${Number(metrics.attendanceRate).toFixed(1)}%`,
      icon: Percent,
      color: "text-emerald-500",
      bg: "bg-emerald-500/10",
      tooltip: isCurrentMonth
        ? "Today's present share among employees in scope."
        : "Present person-days as a share of all recorded person-days in the selected month.",
    },
    {
      label: "Total Absent",
      value: metrics.totalAbsent,
      icon: UserX,
      color: "text-red-500",
      bg: "bg-red-500/10",
      tooltip: isCurrentMonth
        ? "Employees marked absent today."
        : "Total absent person-days in the selected month.",
    },
    {
      label: "Late Arrivals",
      value: metrics.lateArrivals,
      icon: AlertCircle,
      color: "text-amber-500",
      bg: "bg-amber-500/10",
      tooltip: "Late arrivals recorded in the selected period.",
    },
    {
      label: "Missing Punches",
      value: metrics.missingPunches,
      icon: Fingerprint,
      color: "text-orange-500",
      bg: "bg-orange-500/10",
      tooltip: isCurrentMonth
        ? "Unresolved missing punch exceptions flagged for today."
        : "Unresolved missing punch exceptions as of the selected period end.",
    },
    {
      label: "Pending Actions",
      value: metrics.pendingActions,
      icon: ClipboardList,
      color: "text-blue-500",
      bg: "bg-blue-500/10",
      tooltip: "Attendance requests awaiting manager or HR approval.",
    },
    {
      label: "Needs Attention",
      value: metrics.employeesRequiringAttention,
      icon: UserCog,
      color: "text-purple-500",
      bg: "bg-purple-500/10",
      tooltip: "Unresolved attendance exceptions requiring follow-up.",
    },
    {
      label: "Employees",
      value: metrics.totalEmployees,
      icon: Users,
      color: "text-slate-500",
      bg: "bg-slate-500/10",
      tooltip: isCurrentMonth
        ? "Active employees in scope today."
        : "Employees in scope for the selected filters.",
    },
  ];

  const needsAttention = metrics.pendingActions > 0 || metrics.employeesRequiringAttention > 0;

  return (
    <Card className="shadow-sm border-border h-full flex flex-col">
      <CardHeader className="pb-3 border-b border-border/50 p-4">
        <CardTitle className="text-sm font-black text-foreground uppercase tracking-wider">
          Attendance Summary
        </CardTitle>
      </CardHeader>
      <CardContent className="pt-4 p-4 space-y-4 flex-1">
        {loading ? (
          <div className="flex items-center justify-center py-16 text-muted-foreground gap-2">
            <Loader2 className="h-5 w-5 animate-spin" />
            <span className="text-xs font-semibold">Loading summary…</span>
          </div>
        ) : (
        <>
        <div className="space-y-2">
          <TooltipProvider>
            {summaryItems.map((item) => (
              <div key={item.label} className="flex items-center justify-between group">
                <div className="flex items-center gap-2">
                  <div
                    className={`w-7 h-7 rounded-lg ${item.bg} flex items-center justify-center flex-shrink-0 transition-transform group-hover:scale-110`}
                  >
                    <item.icon className={`w-3.5 h-3.5 ${item.color}`} />
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-[9px] font-bold text-muted-foreground uppercase tracking-widest">
                      {item.label}
                    </span>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <HelpCircle className="w-2.5 h-2.5 text-muted-foreground/50 cursor-help" />
                      </TooltipTrigger>
                      <TooltipContent side="right">
                        <p className="text-[10px] font-bold">{item.tooltip}</p>
                      </TooltipContent>
                    </Tooltip>
                  </div>
                </div>
                <span className="text-xs font-black text-foreground">{item.value}</span>
              </div>
            ))}
          </TooltipProvider>
        </div>

        <div className="mt-auto pt-4 border-t border-border/50">
          <div
            className={`p-3 rounded-xl border ${
              needsAttention
                ? "bg-amber-500/5 border-amber-500/10"
                : "bg-emerald-500/5 border-emerald-500/10"
            }`}
          >
            <p
              className={`text-[9px] font-black uppercase tracking-[0.2em] mb-0.5 ${
                needsAttention ? "text-amber-600" : "text-emerald-600"
              }`}
            >
              {needsAttention ? "Attention Required" : "Attendance Insights"}
            </p>
            <p
              className={`text-[11px] font-bold leading-relaxed ${
                needsAttention ? "text-amber-700" : "text-emerald-700"
              }`}
            >
              {insight}
            </p>
          </div>
        </div>
        </>
        )}
      </CardContent>
    </Card>
  );
}
