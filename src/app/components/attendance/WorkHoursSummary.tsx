import { BarChart, Bar, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis, CartesianGrid, ReferenceLine } from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "../ui/card";
import { Percent, AlertCircle, UserX, TrendingUp, HelpCircle, Loader2 } from "lucide-react";
import { Tooltip as UITooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "../ui/tooltip";
import { cn } from "../ui/utils";

interface AttendanceTrendProps {
  data: { day: string; rate: number; employees: number }[];
  summary: {
    attendanceRate: number;
    lateArrivals: number;
    missingPunches: number;
    monthChange: number;
  };
  periodLabel?: string;
  loading?: boolean;
}

const ATTENDANCE_TARGET = 90;

export function WorkHoursSummary({ data, summary, periodLabel, loading }: AttendanceTrendProps) {
  const getBarColor = (rate: number) => {
    if (rate === 0) return "var(--muted)";
    if (rate < ATTENDANCE_TARGET) return "#f59e0b";
    if (rate < 95) return "#10b981";
    return "#0ea5e9";
  };

  const monthChangeLabel =
    summary.monthChange === 0
      ? "0%"
      : `${summary.monthChange > 0 ? "+" : ""}${summary.monthChange.toFixed(1)}%`;

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-card border border-border p-2 rounded-lg shadow-xl space-y-1">
          <p className="text-[9px] font-black text-muted-foreground uppercase tracking-widest">{label}</p>
          <div className="flex items-center gap-1.5">
            <div className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: getBarColor(payload[0].value) }} />
            <p className="text-xs font-bold text-foreground">{payload[0].value.toFixed(1)}% Attendance</p>
          </div>
          <p className="text-[9px] font-bold text-muted-foreground">{payload[0].payload.employees} Employees</p>
        </div>
      );
    }
    return null;
  };

  return (
    <Card className="shadow-sm border-border h-full">
      <CardHeader className="pb-2 border-b border-border/50 p-4">
        <div className="flex items-center justify-between">
          <div className="space-y-0.5">
            <CardTitle className="text-sm font-black text-foreground flex items-center gap-1.5">
              Attendance Trend
              <TooltipProvider>
                <UITooltip>
                  <TooltipTrigger asChild>
                    <HelpCircle className="w-3 h-3 text-muted-foreground cursor-help" />
                  </TooltipTrigger>
                  <TooltipContent>
                    <p className="text-[10px]">Daily attendance percentage across the organization.</p>
                  </TooltipContent>
                </UITooltip>
              </TooltipProvider>
            </CardTitle>
            <p className="text-[9px] font-bold text-muted-foreground uppercase tracking-widest">
              {periodLabel ?? "Selected period"}
            </p>
          </div>
          <div className="flex items-center gap-3 text-[9px] font-black uppercase tracking-tighter">
            <div className="flex items-center gap-1">
              <div className="w-1.5 h-1.5 rounded-full bg-amber-500" /> <span className="text-slate-500">Below</span>
            </div>
            <div className="flex items-center gap-1">
              <div className="w-1.5 h-1.5 rounded-full bg-emerald-500" /> <span className="text-slate-500">On Track</span>
            </div>
            <div className="flex items-center gap-1">
              <div className="w-1.5 h-1.5 rounded-full bg-sky-500" /> <span className="text-slate-500">Strong</span>
            </div>
          </div>
        </div>
      </CardHeader>
      <CardContent className="pt-4 p-4">
        <div className="grid grid-cols-4 gap-3 mb-4">
          {[
            {
              label: "Attendance Rate",
              value: `${summary.attendanceRate.toFixed(1)}%`,
              icon: Percent,
              color: "text-emerald-500",
              bg: "bg-emerald-500/10",
            },
            {
              label: "Late Arrivals",
              value: String(summary.lateArrivals),
              icon: AlertCircle,
              color: "text-amber-500",
              bg: "bg-amber-500/10",
            },
            {
              label: "Missing Punches",
              value: String(summary.missingPunches),
              icon: UserX,
              color: "text-red-500",
              bg: "bg-red-500/10",
            },
            {
              label: "Punctuality MoM",
              value: monthChangeLabel,
              icon: TrendingUp,
              color: summary.monthChange >= 0 ? "text-emerald-500" : "text-amber-500",
              bg: summary.monthChange >= 0 ? "bg-emerald-500/10" : "bg-amber-500/10",
            },
          ].map((chip) => (
            <div key={chip.label} className="flex flex-col p-2 rounded-xl bg-secondary/20 border border-border/50">
              <div className="flex items-center gap-1.5 mb-0.5">
                <chip.icon className={cn("w-3 h-3", chip.color)} />
                <span className="text-[9px] font-black text-muted-foreground uppercase tracking-wider">{chip.label}</span>
              </div>
              <span className="text-base font-black text-foreground">{chip.value}</span>
            </div>
          ))}
        </div>

        <div className="h-[200px] w-full relative">
          {loading ? (
            <div className="absolute inset-0 flex items-center justify-center text-muted-foreground gap-2">
              <Loader2 className="h-5 w-5 animate-spin" />
              <span className="text-xs font-semibold">Loading trend…</span>
            </div>
          ) : data.length === 0 ? (
            <div className="absolute inset-0 flex items-center justify-center text-muted-foreground text-xs font-semibold">
              No attendance data for this period
            </div>
          ) : (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 10, right: 10, left: -25, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" opacity={0.5} />
              <XAxis
                dataKey="day"
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 9, fill: "var(--muted-foreground)", fontWeight: 700 }}
                interval={Math.max(0, Math.floor(data.length / 10))}
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                tick={{ fontSize: 9, fill: "var(--muted-foreground)", fontWeight: 700 }}
                domain={[0, 100]}
              />
              <Tooltip content={<CustomTooltip />} cursor={{ fill: "var(--secondary)", opacity: 0.4 }} />
              <ReferenceLine
                y={ATTENDANCE_TARGET}
                stroke="#10b981"
                strokeDasharray="4 4"
                strokeWidth={2}
                label={{
                  position: "right",
                  value: "TARGET",
                  fill: "#10b981",
                  fontSize: 9,
                  fontWeight: 900,
                }}
              />
              <Bar dataKey="rate" radius={[4, 4, 0, 0]} barSize={data.length > 20 ? 10 : 20}>
                {data.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={getBarColor(entry.rate)} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
