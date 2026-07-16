import { useMemo, useState } from "react";
import {
  format,
  startOfMonth,
  endOfMonth,
  eachDayOfInterval,
  isSameMonth,
  isToday,
  startOfWeek,
  endOfWeek,
} from "date-fns";
import { motion } from "motion/react";
import { cn } from "../ui/utils";
import type { HolidayAPI } from "../../modules/leaves/types";

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

const TYPE_COLOR: Record<
  string,
  { bg: string; border: string; dot: string; text: string }
> = {
  NATIONAL: {
    bg: "bg-[#3B82F6]/8 dark:bg-[#3B82F6]/15",
    border: "border-[#3B82F6]/25 dark:border-[#3B82F6]/35",
    dot: "#3B82F6",
    text: "text-[#3B82F6]",
  },
  RESTRICTED: {
    bg: "bg-[#F97316]/8 dark:bg-[#F97316]/15",
    border: "border-[#F97316]/25 dark:border-[#F97316]/35",
    dot: "#F97316",
    text: "text-[#F97316]",
  },
  OPTIONAL: {
    bg: "bg-[#8B5CF6]/8 dark:bg-[#8B5CF6]/15",
    border: "border-[#8B5CF6]/25 dark:border-[#8B5CF6]/35",
    dot: "#8B5CF6",
    text: "text-[#8B5CF6]",
  },
  COMPANY: {
    bg: "bg-[#10B981]/8 dark:bg-[#10B981]/15",
    border: "border-[#10B981]/25 dark:border-[#10B981]/35",
    dot: "#10B981",
    text: "text-[#10B981]",
  },
};

const EMPTY_COLOR = {
  bg: "bg-white/40 dark:bg-[#0F172A]/40",
  border: "border-[rgba(15,23,42,0.04)] dark:border-[rgba(255,255,255,0.04)]",
  dot: "#9CA3AF",
  text: "text-muted-foreground",
};

function getColor(type?: string) {
  return (type && TYPE_COLOR[type]) ?? EMPTY_COLOR;
}

export function HolidayCalendarView({
  holidays,
  initialYear,
}: {
  holidays: HolidayAPI[];
  initialYear: number;
}) {
  const currentDate = new Date();
  const [selectedMonth, setSelectedMonth] = useState(currentDate.getMonth());
  const [selectedYear, setSelectedYear] = useState(initialYear);

  const years = useMemo(() => {
    const start = Math.max(2024, initialYear - 2);
    return Array.from({ length: 6 }, (_, i) => start + i);
  }, [initialYear]);

  const calendarDate = new Date(selectedYear, selectedMonth, 1);
  const monthStart = startOfMonth(calendarDate);
  const monthEnd = endOfMonth(monthStart);
  const calendarDays = eachDayOfInterval({
    start: startOfWeek(monthStart),
    end: endOfWeek(monthEnd),
  });

  const holidayByDate = useMemo(() => {
    const map = new Map<string, HolidayAPI[]>();
    for (const h of holidays) {
      map.set(h.date, [...(map.get(h.date) ?? []), h]);
    }
    return map;
  }, [holidays]);

  return (
    <div className="w-full rounded-[24px] overflow-hidden border border-[rgba(15,23,42,0.06)] dark:border-[rgba(255,255,255,0.06)] bg-white/72 dark:bg-[#0F172A]/72 backdrop-blur-md shadow-sm transition-all duration-300">

      {/* Month / Year selectors */}
      <div className="px-5 py-4 border-b border-[rgba(15,23,42,0.06)] dark:border-[rgba(255,255,255,0.06)] flex items-center justify-end gap-2">
        <select
          value={selectedMonth}
          onChange={(e) => setSelectedMonth(Number(e.target.value))}
          className="flat-input px-3 py-2 text-sm font-medium cursor-pointer appearance-none"
        >
          {MONTHS.map((m, idx) => (
            <option key={m} value={idx}>{m}</option>
          ))}
        </select>
        <select
          value={selectedYear}
          onChange={(e) => setSelectedYear(Number(e.target.value))}
          className="flat-input px-3 py-2 text-sm font-medium cursor-pointer appearance-none"
        >
          {years.map((y) => (
            <option key={y} value={y}>{y}</option>
          ))}
        </select>
      </div>

      {/* Week Header — matches attendance CalendarView exactly */}
      <div className="grid grid-cols-7 border-b border-[rgba(15,23,42,0.06)] dark:border-[rgba(255,255,255,0.06)] px-4 py-3">
        {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => (
          <div
            key={day}
            className="text-center text-[11px] font-semibold tracking-[0.18em] uppercase text-slate-500 dark:text-slate-400"
          >
            {day}
          </div>
        ))}
      </div>

      {/* Calendar Grid */}
      <div className="grid grid-cols-7 gap-1.5 p-1.5 bg-black/[0.02] dark:bg-white/[0.02]">
        {calendarDays.map((day) => {
          const dateStr = format(day, "yyyy-MM-dd");
          const dayHolidays = holidayByDate.get(dateStr) ?? [];
          const primary = dayHolidays[0];
          const isCurrentMonth = isSameMonth(day, monthStart);
          const isTodayDate = isToday(day);
          const color = getColor(primary?.holiday_type);

          return (
            <motion.div
              key={dateStr}
              initial={{ opacity: 0 }}
              animate={{ opacity: isCurrentMonth ? 1 : 0.28 }}
              whileHover={{
                scale: isCurrentMonth && primary ? 1.025 : 1,
                y: isCurrentMonth && primary ? -1.5 : 0,
              }}
              transition={{ duration: 0.2, ease: "easeOut" }}
              title={
                dayHolidays
                  .map((h) => `${h.name}${h.is_optional ? " (Optional)" : ""}`)
                  .join(", ") || undefined
              }
              className={cn(
                "relative h-[94px] w-full overflow-hidden rounded-2xl border p-2.5 flex flex-col justify-between transition-all duration-300",
                primary
                  ? `${color.bg} ${color.border}`
                  : "bg-white/40 dark:bg-[#0F172A]/40 border-[rgba(15,23,42,0.04)] dark:border-[rgba(255,255,255,0.04)]",
                isTodayDate &&
                  "bg-[#6366F1]/8 dark:bg-[#6366F1]/15 border-[#6366F1]/40 dark:border-[#6366F1]/50 shadow-[0_0_12px_rgba(99,102,241,0.15)]",
                !isCurrentMonth && "opacity-25"
              )}
            >
              {/* Today glow overlay */}
              {isTodayDate && (
                <div className="absolute inset-0 bg-gradient-to-br from-[#6366F1]/10 to-violet-500/10 dark:from-[#6366F1]/15 dark:to-violet-500/15 pointer-events-none rounded-2xl" />
              )}

              {/* Top row: date number + type dot */}
              <div className="relative z-10 flex items-center justify-between w-full">
                <div
                  className={cn(
                    "flex items-center justify-center w-6 h-6 rounded-full text-xs font-bold transition-all",
                    isTodayDate
                      ? "bg-[#6366F1] text-white shadow-md shadow-[#6366F1]/30"
                      : "text-[#0F172A] dark:text-[#F8FAFC]"
                  )}
                >
                  {format(day, "d")}
                </div>
                {primary && (
                  <span
                    className="w-1.5 h-1.5 rounded-full flex-shrink-0"
                    style={{ backgroundColor: color.dot }}
                  />
                )}
              </div>

              {/* Bottom row: holiday name + overflow count */}
              <div className="relative z-10 flex flex-col gap-0.5 mt-auto w-full">
                {primary && (
                  <span
                    className={cn(
                      "text-[10px] font-bold tracking-wide uppercase leading-tight truncate",
                      color.text
                    )}
                  >
                    {primary.name}
                  </span>
                )}
                {dayHolidays.length > 1 && (
                  <span className="text-[9px] font-semibold text-muted-foreground">
                    +{dayHolidays.length - 1} more
                  </span>
                )}
              </div>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}