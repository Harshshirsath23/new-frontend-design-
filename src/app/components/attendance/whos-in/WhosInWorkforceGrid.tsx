import { ReactNode } from "react";
import { DailyAttendance } from "../../../modules/attendance/types";
import { EmployeeAttendanceRow } from "./EmployeeAttendanceRow";
import { cn } from "../../ui/utils";

type AccentColor = "red" | "amber" | "green" | "blue";

interface ColumnConfig {
  key: string;
  title: string;
  count: number;
  employees: DailyAttendance[];
  accent: AccentColor;
  emptyMessage: string;
  visible?: boolean;
  headerExtra?: ReactNode;
}

interface WhosInWorkforceGridProps {
  columns: ColumnConfig[];
}

const accentStyles: Record<AccentColor, string> = {
  red: "border-t-red-500 bg-red-500/[0.04] dark:bg-red-500/[0.08]",
  amber: "border-t-amber-500 bg-amber-500/[0.04] dark:bg-amber-500/[0.08]",
  green: "border-t-green-500 bg-green-500/[0.04] dark:bg-green-500/[0.08]",
  blue: "border-t-blue-500 bg-blue-500/[0.04] dark:bg-blue-500/[0.08]",
};

const accentText: Record<AccentColor, string> = {
  red: "text-red-600 dark:text-red-400",
  amber: "text-amber-600 dark:text-amber-400",
  green: "text-green-600 dark:text-green-400",
  blue: "text-blue-600 dark:text-blue-400",
};

function EmptyCell() {
  return (
    <div className="min-h-[32px] px-2 py-1 border-b border-black/[0.04] dark:border-white/[0.06]">
      <span className="text-[10px] text-muted-foreground/40">—</span>
    </div>
  );
}

export function WhosInWorkforceGrid({ columns }: WhosInWorkforceGridProps) {
  const visibleColumns = columns.filter((c) => c.visible !== false);
  const maxRows = Math.max(...visibleColumns.map((c) => c.employees.length), 0);

  return (
    <div className="attendance-whos-in-grid w-full">
      <div className="attendance-whos-in-grid-inner border border-black/[0.06] dark:border-white/10 rounded-md overflow-hidden bg-white/60 dark:bg-black/30">
      <div
        className="grid border-b border-black/[0.06] dark:border-white/10 sticky top-0 z-10"
        style={{ gridTemplateColumns: `repeat(${visibleColumns.length}, minmax(160px, 1fr))` }}
      >
        {visibleColumns.map((col) => (
          <div
            key={col.key}
            className={cn(
              "border-t-2 px-2 py-1.5 border-r last:border-r-0 border-black/[0.04] dark:border-white/[0.06]",
              accentStyles[col.accent],
            )}
          >
            <div className="flex items-center justify-between gap-1 min-w-0">
              <h3 className={cn("text-[10px] font-bold uppercase tracking-wide truncate", accentText[col.accent])}>
                {col.title}
              </h3>
              <span className={cn("text-[10px] font-bold tabular-nums shrink-0", accentText[col.accent])}>
                {col.count}
              </span>
            </div>
            {col.headerExtra && <div className="mt-1">{col.headerExtra}</div>}
          </div>
        ))}
      </div>

      {/* Employee rows */}
      {maxRows === 0 ? (
        <div
          className="grid"
          style={{ gridTemplateColumns: `repeat(${visibleColumns.length}, minmax(160px, 1fr))` }}
        >
          {visibleColumns.map((col) => (
            <div
              key={col.key}
              className="border-r last:border-r-0 border-black/[0.04] dark:border-white/[0.06] px-2 py-4 text-center"
            >
              <p className="text-[10px] text-muted-foreground/70">{col.emptyMessage}</p>
            </div>
          ))}
        </div>
      ) : (
        Array.from({ length: maxRows }, (_, rowIndex) => (
          <div
            key={rowIndex}
            className="grid"
            style={{ gridTemplateColumns: `repeat(${visibleColumns.length}, minmax(160px, 1fr))` }}
          >
            {visibleColumns.map((col) => (
              <div
                key={col.key}
                className="border-r last:border-r-0 border-black/[0.04] dark:border-white/[0.06]"
              >
                {col.employees[rowIndex] ? (
                  <EmployeeAttendanceRow record={col.employees[rowIndex]} />
                ) : (
                  <EmptyCell />
                )}
              </div>
            ))}
          </div>
        ))
      )}
      </div>
    </div>
  );
}

