import { useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "../ui/card";
import {
  Building2,
  HelpCircle,
  TrendingDown,
  TrendingUp,
  Users,
} from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "../ui/tooltip";
import { cn } from "../ui/utils";

export interface DepartmentInsightRow {
  department: string;
  present: number;
  absent: number;
  late: number;
  leave: number;
  issueCount: number;
  attendanceRate: number;
}

interface DepartmentInsightsChartProps {
  data: DepartmentInsightRow[];
  periodLabel?: string;
}

const SEGMENTS = [
  { key: "present" as const, label: "Present", color: "bg-emerald-500", text: "text-emerald-600" },
  { key: "leave" as const, label: "On Leave", color: "bg-sky-500", text: "text-sky-600" },
  { key: "late" as const, label: "Late", color: "bg-amber-500", text: "text-amber-600" },
  { key: "absent" as const, label: "Absent", color: "bg-rose-500", text: "text-rose-600" },
];

function rateTone(rate: number) {
  if (rate >= 85) return "text-emerald-600 bg-emerald-500/10 border-emerald-500/20";
  if (rate >= 70) return "text-amber-600 bg-amber-500/10 border-amber-500/20";
  return "text-rose-600 bg-rose-500/10 border-rose-500/20";
}

export function DepartmentInsightsChart({ data, periodLabel }: DepartmentInsightsChartProps) {
  const enriched = useMemo(
    () =>
      [...data]
        .map((row) => {
          const total = row.present + row.absent + row.late + row.leave;
          return { ...row, total };
        })
        .filter((row) => row.total > 0)
        .sort((a, b) => b.total - a.total),
    [data],
  );

  const totals = useMemo(() => {
    const present = enriched.reduce((s, r) => s + r.present, 0);
    const absent = enriched.reduce((s, r) => s + r.absent, 0);
    const late = enriched.reduce((s, r) => s + r.late, 0);
    const leave = enriched.reduce((s, r) => s + r.leave, 0);
    const all = present + absent + late + leave;
    return {
      present,
      absent,
      late,
      leave,
      all,
      overallRate: all > 0 ? Math.round((present / all) * 1000) / 10 : 0,
    };
  }, [enriched]);

  const bestDept = useMemo(() => {
    if (!enriched.length) return null;
    return enriched.reduce((best, row) => (row.attendanceRate > best.attendanceRate ? row : best));
  }, [enriched]);

  const attentionDept = useMemo(() => {
    if (!enriched.length) return null;
    return enriched.reduce((worst, row) => (row.attendanceRate < worst.attendanceRate ? row : worst));
  }, [enriched]);

  return (
    <Card className="shadow-sm border-border h-full">
      <CardHeader className="pb-3 border-b border-border/50 p-4">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
          <div className="space-y-1">
            <CardTitle className="text-sm font-black text-foreground flex items-center gap-1.5">
              Department Attendance Overview
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <HelpCircle className="w-3.5 h-3.5 text-muted-foreground cursor-help" />
                  </TooltipTrigger>
                  <TooltipContent className="max-w-xs">
                    <p className="text-[11px] leading-relaxed">
                      Each bar shows how person-days split across present, leave, late, and absent
                      for the selected month. Wider green = healthier attendance.
                    </p>
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
            </CardTitle>
            <p className="text-[10px] font-semibold text-muted-foreground">
              {periodLabel ?? "Selected period"} · person-days by department
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {SEGMENTS.map((seg) => (
              <div key={seg.key} className="flex items-center gap-1.5 text-[9px] font-bold text-muted-foreground">
                <span className={cn("w-2 h-2 rounded-full", seg.color)} />
                {seg.label}
              </div>
            ))}
          </div>
        </div>
      </CardHeader>

      <CardContent className="pt-4 p-4 space-y-4">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
          {[
            {
              label: "Departments",
              value: String(enriched.length),
              sub: "in view",
              icon: Building2,
              tone: "text-slate-600 bg-slate-500/10",
            },
            {
              label: "Overall Present",
              value: `${totals.overallRate}%`,
              sub: `${totals.present} of ${totals.all} days`,
              icon: Users,
              tone: "text-emerald-600 bg-emerald-500/10",
            },
            {
              label: "Best Dept",
              value: bestDept?.department ?? "—",
              sub: bestDept ? `${bestDept.attendanceRate.toFixed(1)}% present` : "No data",
              icon: TrendingUp,
              tone: "text-emerald-600 bg-emerald-500/10",
            },
            {
              label: "Needs Focus",
              value: attentionDept?.department ?? "—",
              sub: attentionDept ? `${attentionDept.attendanceRate.toFixed(1)}% present` : "No data",
              icon: TrendingDown,
              tone: "text-rose-600 bg-rose-500/10",
            },
          ].map((chip) => (
            <div
              key={chip.label}
              className="rounded-xl border border-border/50 bg-secondary/15 p-2.5 min-w-0"
            >
              <div className="flex items-center gap-1.5 mb-1">
                <div className={cn("w-6 h-6 rounded-lg flex items-center justify-center", chip.tone)}>
                  <chip.icon className="w-3 h-3" />
                </div>
                <span className="text-[9px] font-black text-muted-foreground uppercase tracking-wider truncate">
                  {chip.label}
                </span>
              </div>
              <p className="text-sm font-black text-foreground truncate" title={chip.value}>
                {chip.value}
              </p>
              <p className="text-[9px] font-semibold text-muted-foreground truncate">{chip.sub}</p>
            </div>
          ))}
        </div>

        {enriched.length === 0 ? (
          <div className="flex items-center justify-center py-14 text-muted-foreground text-xs font-semibold text-center px-6 rounded-xl border border-dashed border-border bg-muted/20">
            No department attendance data for this period. Try another month or clear filters.
          </div>
        ) : (
          <div className="space-y-3">
            <div className="hidden sm:grid grid-cols-[minmax(0,7rem)_1fr_3.5rem] gap-3 px-1 text-[9px] font-black uppercase tracking-widest text-muted-foreground">
              <span>Department</span>
              <span>Attendance mix</span>
              <span className="text-right">Rate</span>
            </div>

            {enriched.map((row) => (
              <div
                key={row.department}
                className="grid grid-cols-1 sm:grid-cols-[minmax(0,7rem)_1fr_3.5rem] gap-2 sm:gap-3 items-center group"
              >
                <div className="min-w-0">
                  <p
                    className="text-xs font-bold text-foreground truncate"
                    title={row.department}
                  >
                    {row.department}
                  </p>
                  <p className="text-[9px] font-semibold text-muted-foreground sm:hidden">
                    {row.total} person-days
                  </p>
                </div>

                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <div className="flex h-7 sm:h-8 w-full rounded-lg overflow-hidden bg-muted/30 border border-border/40 shadow-inner cursor-default">
                        {SEGMENTS.map((seg) => {
                          const value = row[seg.key];
                          if (value <= 0) return null;
                          const width = (value / row.total) * 100;
                          return (
                            <div
                              key={seg.key}
                              className={cn(
                                seg.color,
                                "h-full transition-opacity group-hover:opacity-95 min-w-[2px]",
                              )}
                              style={{ width: `${width}%` }}
                            />
                          );
                        })}
                      </div>
                    </TooltipTrigger>
                    <TooltipContent side="top" className="space-y-1.5 p-3">
                      <p className="text-[10px] font-black uppercase tracking-wider text-muted-foreground">
                        {row.department}
                      </p>
                      {SEGMENTS.map((seg) => {
                        const value = row[seg.key];
                        if (value <= 0) return null;
                        const pct = ((value / row.total) * 100).toFixed(1);
                        return (
                          <div key={seg.key} className="flex items-center justify-between gap-4 text-xs">
                            <span className={cn("font-bold", seg.text)}>{seg.label}</span>
                            <span className="font-black text-foreground">
                              {value} <span className="text-muted-foreground font-semibold">({pct}%)</span>
                            </span>
                          </div>
                        );
                      })}
                      <p className="text-[10px] font-semibold text-muted-foreground pt-1 border-t border-border/50">
                        {row.total} total person-days in period
                      </p>
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>

                <div className="flex sm:justify-end">
                  <span
                    className={cn(
                      "inline-flex items-center justify-center min-w-[3rem] px-2 py-0.5 rounded-full border text-[10px] font-black",
                      rateTone(row.attendanceRate),
                    )}
                  >
                    {row.attendanceRate.toFixed(0)}%
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}

        {enriched.length > 0 && (
          <p className="text-[9px] font-medium text-muted-foreground leading-relaxed pt-1 border-t border-border/40">
            Tip: Hover a bar to see exact counts. Green is present time; red and amber highlight areas
            that may need follow-up.
          </p>
        )}
      </CardContent>
    </Card>
  );
}

/** @deprecated Use DepartmentInsightsChart */
export const TotalLeaveTakenChart = DepartmentInsightsChart;
