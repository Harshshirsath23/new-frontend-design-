import { useEffect, useState } from "react";
import { format, parseISO } from "date-fns";
import { Clock, LogIn, LogOut, CalendarDays, Briefcase, ClipboardCheck, Loader2 } from "lucide-react";
import type { DailyAttendance } from "../../../modules/attendance/types";
import type { PunchDetailsResponse } from "../../../../api/employeeAttendanceClient";
import { fetchEmployeeDayDetail } from "../../../modules/attendance/api";
import { unwrapAttendanceData } from "../../../modules/attendance/mappers";

interface EmployeeCalendarDayPanelProps {
  employeeId: string;
  selectedDate: string | null;
  record: DailyAttendance | null;
  onFetchPunchDetails?: (date: string) => Promise<PunchDetailsResponse>;
}

function formatPunchTime(value: string | null | undefined): string {
  if (!value) return "—";
  const isoMatch = value.match(/T(\d{2}):(\d{2})/);
  const raw = isoMatch ? `${isoMatch[1]}:${isoMatch[2]}` : value.trim();
  const match = /^(\d{1,2}):(\d{2})$/.exec(raw);
  if (!match) return value;
  let hours = Number(match[1]);
  const mins = match[2];
  const suffix = hours >= 12 ? "PM" : "AM";
  hours = hours % 12 || 12;
  return `${String(hours).padStart(2, "0")}:${mins} ${suffix}`;
}

function formatWorkHours(hours: number | null | undefined): string {
  if (hours == null || Number.isNaN(hours)) return "—";
  const h = Math.floor(hours);
  const m = Math.round((hours - h) * 60);
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}

function formatRegularizationStatus(
  reg: { status?: string; final_status?: string; reg_type?: string } | null | undefined,
): string {
  if (!reg?.status) return "Not applicable";
  // Only display regularization details if it's fully approved
  if (reg.final_status === "FULLY_APPROVED") {
    const status = reg.status.replace(/_/g, " ");
    const type = reg.reg_type ? reg.reg_type.replace(/_/g, " ") : "";
    return type ? `${status} (${type})` : status;
  }
  return "Not applicable";
}

export function EmployeeCalendarDayPanel({
  employeeId,
  selectedDate,
  record,
  onFetchPunchDetails,
}: EmployeeCalendarDayPanelProps) {
  const [punchDetails, setPunchDetails] = useState<PunchDetailsResponse | null>(null);
  interface MatrixDayDetail {
    regularization?: { status?: string; reg_type?: string } | null;
    shift_name?: string | null;
    shift_start?: string | null;
    shift_end?: string | null;
    first_in?: string | null;
    last_out?: string | null;
    actual_work_mins?: number;
    status_code?: string;
  }

  const [dayDetail, setDayDetail] = useState<MatrixDayDetail | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!selectedDate || !employeeId) {
      setPunchDetails(null);
      setDayDetail(null);
      return;
    }

    let active = true;
    setLoading(true);

    const tasks: Promise<void>[] = [];

    if (onFetchPunchDetails) {
      tasks.push(
        onFetchPunchDetails(selectedDate)
          .then((data) => {
            if (active) setPunchDetails(data);
          })
          .catch(() => {
            if (active) setPunchDetails(null);
          }),
      );
    }

    tasks.push(
      fetchEmployeeDayDetail(employeeId, selectedDate)
        .then((raw) => {
          if (active) {
            setDayDetail(unwrapAttendanceData<MatrixDayDetail>(raw));
          }
        })
        .catch(() => {
          if (active) setDayDetail(null);
        }),
    );

    Promise.all(tasks).finally(() => {
      if (active) setLoading(false);
    });

    return () => {
      active = false;
    };
  }, [employeeId, selectedDate, onFetchPunchDetails]);

  if (!selectedDate) {
    return (
      <div className="flex flex-col items-center justify-center h-full min-h-[320px] text-muted-foreground text-sm font-medium px-6 text-center">
        Select a date on the calendar to view attendance details.
      </div>
    );
  }

  const firstIn =
    punchDetails?.punch_in?.time
      ? formatPunchTime(punchDetails.punch_in.time)
      : dayDetail?.first_in
        ? formatPunchTime(dayDetail.first_in)
        : record?.firstIn || "—";

  const lastOut =
    punchDetails?.punch_out?.time
      ? formatPunchTime(punchDetails.punch_out.time)
      : dayDetail?.last_out
        ? formatPunchTime(dayDetail.last_out)
        : record?.lastOut || "—";

  const workHours =
    punchDetails?.work_hours ??
    (dayDetail?.actual_work_mins != null ? dayDetail.actual_work_mins / 60 : record?.workHours);

  const shiftName = punchDetails?.shift || dayDetail?.shift_name || record?.shiftName || "—";
  const shiftTiming =
    punchDetails?.shift_start && punchDetails?.shift_end
      ? `${formatPunchTime(punchDetails.shift_start)} – ${formatPunchTime(punchDetails.shift_end)}`
      : dayDetail?.shift_start && dayDetail?.shift_end
        ? `${formatPunchTime(dayDetail.shift_start)} – ${formatPunchTime(dayDetail.shift_end)}`
        : null;

  const status = record?.status || punchDetails?.status || dayDetail?.status_code || "—";

  const rows = [
    { label: "First In Time", value: firstIn, icon: LogIn },
    { label: "Last Out Time", value: lastOut, icon: LogOut },
    { label: "Total Working Hours", value: formatWorkHours(workHours), icon: Clock },
    { label: "Attendance Status", value: status, icon: CalendarDays },
    {
      label: "Shift Details",
      value: shiftTiming ? `${shiftName} (${shiftTiming})` : shiftName,
      icon: Briefcase,
    },
    {
      label: "Regularization Status",
      value: formatRegularizationStatus(dayDetail?.regularization),
      icon: ClipboardCheck,
    },
  ];

  return (
    <div className="rounded-[24px] border border-[rgba(15,23,42,0.06)] dark:border-[rgba(255,255,255,0.06)] bg-white/72 dark:bg-[#0F172A]/72 backdrop-blur-md shadow-sm overflow-hidden h-full">
      <div className="px-5 py-4 border-b border-[rgba(15,23,42,0.06)] dark:border-[rgba(255,255,255,0.06)]">
        <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Day Details</p>
        <h3 className="text-base font-semibold text-foreground mt-1">
          {format(parseISO(selectedDate), "EEEE, dd MMMM yyyy")}
        </h3>
      </div>

      {loading ? (
        <div className="flex items-center justify-center gap-2 py-16 text-muted-foreground">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span className="text-sm font-medium">Loading details…</span>
        </div>
      ) : !record ? (
        <div className="px-5 py-10 text-sm text-muted-foreground font-medium text-center">
          No attendance record for this date.
        </div>
      ) : (
        <div className="p-5 space-y-4">
          {rows.map((row) => (
            <div key={row.label} className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-xl bg-[#6366F1]/10 flex items-center justify-center shrink-0">
                <row.icon className="w-4 h-4 text-[#6366F1]" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">{row.label}</p>
                <p className="text-sm font-semibold text-foreground mt-0.5 break-words">{row.value}</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
