import { format, parseISO, addDays, startOfWeek, endOfWeek, isWithinInterval } from 'date-fns';
import type {
  AttendanceAnalyticsResponse,
  ClockStatusResponse,
  EmployeeDashboardApiResponse,
} from '../../../api/employeeAttendanceClient';
import type { ManagerAttendanceListRecord } from '../../../api/managerAttendanceTypes';
import { mapApiStatusToUi } from './mappers';

function formatTime12h(value: string | null | undefined): string {
  if (!value) return '—';
  const match = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (!match) return value;
  let hours = Number(match[1]);
  const mins = match[2];
  const suffix = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12 || 12;
  return `${String(hours).padStart(2, '0')}:${mins} ${suffix}`;
}

export function formatDurationFromHours(hours: number): string {
  if (!Number.isFinite(hours) || hours <= 0) return '0h';
  const totalMins = Math.round(hours * 60);
  const h = Math.floor(totalMins / 60);
  const m = totalMins % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

function parseShiftDurationHours(start?: string | null, end?: string | null): number {
  if (!start || !end) return 9;
  const startMatch = /^(\d{1,2}):(\d{2})$/.exec(start.trim());
  const endMatch = /^(\d{1,2}):(\d{2})$/.exec(end.trim());
  if (!startMatch || !endMatch) return 9;
  const startMins = Number(startMatch[1]) * 60 + Number(startMatch[2]);
  const endMins = Number(endMatch[1]) * 60 + Number(endMatch[2]);
  const diff = endMins - startMins;
  return diff > 0 ? diff / 60 : 9;
}

export function getGreetingLabel(date = new Date()): string {
  const hour = date.getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export interface TodayPanelData {
  checkedIn: boolean;
  checkInTime: string;
  elapsed: string;
  scheduledHours: number;
  workedHours: number;
  progressPct: number;
  remaining: string;
  statusLabel: string;
}

function parseTodayPunchIn(
  firstIn: string | null | undefined,
  referenceDate = new Date(),
): Date | null {
  if (!firstIn) return null;
  const match = /^(\d{1,2}):(\d{2})$/.exec(firstIn.trim());
  if (!match) return null;
  const parsed = new Date(referenceDate);
  parsed.setHours(Number(match[1]), Number(match[2]), 0, 0);
  return parsed;
}

function elapsedHoursSince(punchInAt: Date, now = new Date()): number {
  const diffMs = now.getTime() - punchInAt.getTime();
  return Math.max(0, diffMs / (1000 * 60 * 60));
}

export function mapTodayToPanel(
  today: ClockStatusResponse | null,
  now = new Date(),
): TodayPanelData {
  const checkedIn = Boolean(
    today?.is_currently_in || (today?.first_in && !today?.last_out),
  );
  const scheduledHours = parseShiftDurationHours(today?.shift_start, today?.shift_end);

  let workedHours = today?.work_hours ?? (today?.work_minutes ? today.work_minutes / 60 : 0);
  if (checkedIn && today?.first_in) {
    const punchInAt = parseTodayPunchIn(today.first_in, now);
    if (punchInAt) {
      workedHours = elapsedHoursSince(punchInAt, now);
    }
  }

  const progressPct = scheduledHours > 0 ? Math.min(100, (workedHours / scheduledHours) * 100) : 0;
  const remainingHours = Math.max(0, scheduledHours - workedHours);

  return {
    checkedIn,
    checkInTime: formatTime12h(today?.first_in),
    elapsed: formatDurationFromHours(workedHours),
    scheduledHours,
    workedHours,
    progressPct,
    remaining: formatDurationFromHours(remainingHours),
    statusLabel: today?.status ? mapApiStatusToUi(today.status) : 'Not checked in',
  };
}

export function mapAnalyticsToWeeklyHours(
  analytics: AttendanceAnalyticsResponse | null,
  referenceDate = new Date(),
): Array<{ day: string; hours: number }> {
  const trend = analytics?.work_hours_trend ?? [];
  if (!trend.length) {
    const weekStart = startOfWeek(referenceDate, { weekStartsOn: 1 });
    const weekEnd = endOfWeek(referenceDate, { weekStartsOn: 1 });
    const days: Array<{ day: string; hours: number }> = [];
    for (let i = 0; i < 7; i += 1) {
      const d = new Date(weekStart);
      d.setDate(weekStart.getDate() + i);
      if (d > weekEnd) break;
      days.push({ day: format(d, 'EEE'), hours: 0 });
    }
    return days;
  }

  const weekStart = startOfWeek(referenceDate, { weekStartsOn: 1 });
  const weekEnd = endOfWeek(referenceDate, { weekStartsOn: 1 });
  const inWeek = trend.filter((point) => {
    try {
      const d = parseISO(point.date);
      return isWithinInterval(d, { start: weekStart, end: weekEnd });
    } catch {
      return false;
    }
  });

  const source = inWeek.length ? inWeek : trend.slice(-7);
  return source.map((point) => ({
    day: format(parseISO(point.date), 'EEE'),
    hours: Number(point.hours) || 0,
  }));
}

export interface RecentAttendanceRow {
  day: string;
  status: string;
  checkIn: string;
  checkOut: string;
  hours: string;
}

export function mapListRecordToRecentRow(record: ManagerAttendanceListRecord): RecentAttendanceRow {
  const status = mapApiStatusToUi(record.status, record.status_label);
  const dateLabel = (() => {
    try {
      return format(parseISO(record.date), 'EEE d MMM');
    } catch {
      return record.date;
    }
  })();

  return {
    day: dateLabel,
    status,
    checkIn: formatTime12h(record.timing?.in),
    checkOut: formatTime12h(record.timing?.out),
    hours: record.work_hours ? formatDurationFromHours(record.work_hours) : '—',
  };
}

export function mapDashboardRecentRows(
  rows: EmployeeDashboardApiResponse['recent_attendance'],
): RecentAttendanceRow[] {
  return rows.slice(0, 5).map((row) => {
    const dateLabel = (() => {
      try {
        const raw = typeof row.date === 'string' ? row.date : String(row.date);
        return format(parseISO(raw), 'EEE d MMM');
      } catch {
        return String(row.date);
      }
    })();

    const punchIn =
      row.punch_in && typeof row.punch_in === 'string'
        ? formatTime12h(row.punch_in.includes('T') ? row.punch_in.split('T')[1]?.slice(0, 5) : row.punch_in)
        : row.punch_in
          ? formatTime12h(String(row.punch_in).slice(11, 16))
          : '—';

    const punchOut =
      row.punch_out && typeof row.punch_out === 'string'
        ? formatTime12h(row.punch_out.includes('T') ? row.punch_out.split('T')[1]?.slice(0, 5) : row.punch_out)
        : row.punch_out
          ? formatTime12h(String(row.punch_out).slice(11, 16))
          : '—';

    return {
      day: dateLabel,
      status: mapApiStatusToUi(String(row.status)),
      checkIn: punchIn,
      checkOut: punchOut,
      hours: row.hours ? formatDurationFromHours(Number(row.hours)) : '—',
    };
  });
}

export function mapDashboardWeeklyHours(
  rows: EmployeeDashboardApiResponse['weekly_hours'],
): Array<{ day: string; hours: number }> {
  return (rows ?? []).map((row) => ({
    day: row.day,
    hours: Number(row.hours) || 0,
  }));
}

export function mapListToRecentRows(records: ManagerAttendanceListRecord[]): RecentAttendanceRow[] {
  return records
    .filter((record) => {
      const status = mapApiStatusToUi(record.status, record.status_label);
      return status !== 'Scheduled' && status !== 'Week Off' && status !== 'No Data';
    })
    .slice(0, 5)
    .map(mapListRecordToRecentRow);
}

export function formatHolidayDate(dateStr: string): string {
  try {
    const d = parseISO(dateStr);
    const today = new Date();
    const tomorrow = addDays(today, 1);
    if (format(d, 'yyyy-MM-dd') === format(today, 'yyyy-MM-dd')) return 'Today';
    if (format(d, 'yyyy-MM-dd') === format(tomorrow, 'yyyy-MM-dd')) return 'Tomorrow';
    return format(d, 'd MMM');
  } catch {
    return dateStr;
  }
}
