import type { ComponentType } from "react";
import { Users, CalendarCheck, Hash, Repeat } from "lucide-react";
import { cn } from "../../ui/utils";

interface RosterAnalyticsProps {
  data: {
    totalEmployees: number;
    assignedShifts: number;
    totalShiftCounts: number;
    recurringShiftPatterns: number;
  };
}

const colorMap: Record<string, string> = {
  blue: "bg-blue-500/10 text-blue-600 border-blue-500/20",
  emerald: "bg-emerald-500/10 text-emerald-600 border-emerald-500/20",
  indigo: "bg-indigo-500/10 text-indigo-600 border-indigo-500/20",
  violet: "bg-violet-500/10 text-violet-600 border-violet-500/20",
};

function AnalyticsCard({
  icon: Icon,
  label,
  value,
  color,
}: {
  icon: ComponentType<{ className?: string }>;
  label: string;
  value: number;
  color: keyof typeof colorMap;
}) {
  return (
    <div className="flex items-center gap-2.5 min-w-0 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-3 py-2 rounded-xl shadow-sm">
      <div className={cn("p-1.5 rounded-lg border shrink-0", colorMap[color])}>
        <Icon className="w-3.5 h-3.5" />
      </div>
      <div className="min-w-0 leading-tight">
        <p className="text-lg font-bold text-slate-900 dark:text-slate-100 tabular-nums">{value}</p>
        <p className="text-[9px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider truncate">
          {label}
        </p>
      </div>
    </div>
  );
}

export function RosterAnalytics({ data }: RosterAnalyticsProps) {
  const {
    totalEmployees,
    assignedShifts,
    totalShiftCounts,
    recurringShiftPatterns,
  } = data;

  return (
    <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-3">
      <AnalyticsCard
        icon={Users}
        label="Total Employees"
        value={totalEmployees}
        color="blue"
      />
      <AnalyticsCard
        icon={CalendarCheck}
        label="Assigned Shifts"
        value={assignedShifts}
        color="emerald"
      />
      <AnalyticsCard
        icon={Hash}
        label="Total Shift Counts"
        value={totalShiftCounts}
        color="indigo"
      />
      <AnalyticsCard
        icon={Repeat}
        label="Recurring Patterns"
        value={recurringShiftPatterns}
        color="violet"
      />
    </div>
  );
}
