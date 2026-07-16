import { useMemo, useState } from "react";
import { HolidayCalendarView } from "../../../components/leaves/HolidayCalendarView";
import { HolidayListGrouped } from "../../../components/leaves/employee/HolidayListGrouped";
import { HolidayYearOverview } from "../../../components/leaves/employee/HolidayYearOverview";
import { cn } from "../../../components/ui/utils";
import type { LeavePortalDataContextValue } from "../LeavePortalDataContext";

const VIEWS = [
  { id: "month", label: "Month" },
  { id: "year", label: "Year" },
] as const;

export function LeaveHolidaysPage({
  useLeaveData,
}: {
  useLeaveData: () => Pick<
    LeavePortalDataContextValue,
    "holidays" | "year"
  >;
}) {
  const { holidays, year } = useLeaveData();

  const upcomingHolidays = useMemo(
    () =>
      [...holidays]
        .filter((h) => h.date >= new Date().toISOString().slice(0, 10))
        .sort((a, b) => a.date.localeCompare(b.date))
        .slice(0, 5),
    [holidays],
  );

  const [view, setView] = useState<
  (typeof VIEWS)[number]["id"]
  >("month");

  return (
    <div className="space-y-2">
      <header className="mb-2 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          {upcomingHolidays.length > 0 && (
            <p className="text-xs text-muted-foreground mt-2">
              Next up: {upcomingHolidays.map((h) => `${h.name} (${h.date})`).join(" · ")}
            </p>
          )}
        </div>

        <div className="flex gap-1 rounded-xl border border-border bg-secondary/50 p-1">
          {VIEWS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setView(t.id)}
              className={cn(
                "rounded-lg px-3 py-1.5 text-xs font-semibold transition-all duration-150",
                view === t.id
                  ? "border border-border bg-card text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {t.label}
            </button>
          ))}
        </div>
      </header>

      {view === "month" && (
        <div className="grid gap-6 xl:grid-cols-[2fr_1fr] items-start">
          <HolidayCalendarView
            holidays={holidays}
            initialYear={year}
          />

          <div className="min-w-0">
            <HolidayListGrouped holidays={holidays} />
          </div>
        </div>
      )}

      {view === "year" && (
        <HolidayYearOverview
          holidays={holidays}
          year={year}
        />
      )}
    </div>
  );
}
