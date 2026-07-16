import type { ManagerAttendanceListRecord, AttendanceCalendarDayApi } from '../../../api/managerAttendanceTypes';
import type { ManagerAttendanceSummaryResponse } from '../../../api/managerAttendanceTypes';
import type { RegularizationHistoryRecord } from '../../../api/employeeAttendanceClient';
import type { AttendanceStatus, DailyAttendance, WorkMode } from '../attendance/types';
import type { AttendanceRequest } from '../attendance/types';
import type { AttendanceMetrics } from '../../components/attendance/my-attendance/utils';

function formatTime12h(value: string | null | undefined): string {
  if (!value) return '';
  const match = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (!match) return value;
  let hours = Number(match[1]);
  const mins = match[2];
  const suffix = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12 || 12;
  return `${String(hours).padStart(2, '0')}:${mins} ${suffix}`;
}

export function mapApiStatusToUi(status: string, statusLabel?: string | null): AttendanceStatus {
  const normalized = status.toUpperCase().replace(/\s+/g, '_');
  const map: Record<string, AttendanceStatus> = {
    P: 'Present',
    A: 'Absent',
    HD: 'Half Day',
    L: 'Leave',
    H: 'Holiday',
    HO: 'Holiday',
    WO: 'Week Off',
    PRESENT: 'Present',
    ABSENT: 'Absent',
    HALF_DAY: 'Half Day',
    HALFDAY: 'Half Day',
    LEAVE: 'Leave',
    ON_LEAVE: 'Leave',
    HOLIDAY: 'Holiday',
    WEEK_OFF: 'Week Off',
    WEEKOFF: 'Week Off',
    WORK_FROM_HOME: 'Present',
    WFH: 'Present',
    LATE_IN: 'Present',
    EARLY_OUT: 'Present',
    EARLY_EXIT: 'Present',
    MISSING_PUNCH: 'Absent',
    MISSING_RECORD: 'Absent',
    NO_DATA: 'No Data',
    NO_DATA_LABEL: 'No Data',
    NOT_COMPUTED: 'No Data',
    SCHEDULED: 'Scheduled',
  };
  if (map[normalized]) {
    return map[normalized];
  }
  if (statusLabel) {
    const labelNorm = statusLabel.toUpperCase().replace(/\s+/g, '_');
    if (labelNorm !== normalized && map[labelNorm]) {
      return map[labelNorm];
    }
    if (labelNorm === 'NO_DATA' || labelNorm === 'NO DATA') {
      return 'No Data';
    }
  }
  if (normalized === 'NO_DATA' || normalized === 'NO DATA') return 'No Data';
  if (normalized.includes('LEAVE')) return 'Leave';
  if (normalized.includes('HOLIDAY')) return 'Holiday';
  if (normalized.includes('WEEK')) return 'Week Off';
  if (normalized.includes('HALF')) return 'Half Day';
  if (normalized.includes('ABSENT') || normalized.includes('MISSING')) return 'Absent';
  if (normalized.includes('PRESENT') || normalized.includes('LATE') || normalized.includes('EARLY')) {
    return 'Present';
  }
  return 'Absent';
}

function mapWorkMode(value: string | null | undefined): WorkMode {
  const normalized = (value || '').toUpperCase();
  if (normalized.includes('REMOTE') || normalized.includes('WFH') || normalized.includes('HOME')) {
    return 'WFH';
  }
  if (normalized.includes('FIELD')) return 'Field';
  return 'WFO';
}

function formatIsoTime(value: string | null | undefined): string {
  if (!value) return '';
  const match = /T(\d{2}):(\d{2})/.exec(value);
  if (!match) return formatTime12h(value);
  const hours = Number(match[1]);
  const mins = match[2];
  const suffix = hours >= 12 ? 'PM' : 'AM';
  const displayHour = hours % 12 || 12;
  return `${String(displayHour).padStart(2, '0')}:${mins} ${suffix}`;
}

export function isPreJoiningCalendarDay(day: AttendanceCalendarDayApi): boolean {
  return (day.status || '').toUpperCase().replace(/\s+/g, '_') === 'NO_DATA';
}

export function mapCalendarDayToDaily(
  day: AttendanceCalendarDayApi,
  meta: { employeeId: string; employeeName: string; department?: string; designation?: string },
): DailyAttendance {
  const rawStatus = (day.status || '').toUpperCase();
  const status =
    rawStatus === 'NO_DATA'
      ? 'No Data'
      : day.is_holiday || rawStatus === 'HOLIDAY'
      ? 'Holiday'
      : rawStatus === 'WEEK_OFF'
        ? 'Week Off'
        : rawStatus === 'SCHEDULED'
          ? 'Scheduled'
          : mapApiStatusToUi(day.status);
  const isLate = rawStatus === 'LATE_IN' || rawStatus.includes('LATE');
  const earlyExitMins = rawStatus === 'EARLY_OUT' || rawStatus.includes('EARLY') ? 1 : 0;

  return {
    id: `${meta.employeeId}-${day.date}`,
    employeeId: meta.employeeId,
    employeeName: meta.employeeName,
    department: meta.department ?? '',
    designation: meta.designation ?? '',
    team: '',
    date: day.date,
    status,
    workMode: day.wfh ? 'WFH' : 'WFO',
    shiftName: day.shift || 'General Shift',
    firstIn: formatIsoTime(day.punch_in),
    lastOut: formatIsoTime(day.punch_out),
    workHours: day.work_hours ?? 0,
    lateMins: isLate ? 1 : 0,
    earlyExitMins,
    lop: 0,
    otMins: 0,
    exception: isLate || earlyExitMins > 0,
    approvalPending: false,
    geoViolation: false,
    locked: false,
    isLate,
    isAbsent: status === 'Absent',
    isHalfDay: status === 'Half Day',
    isFullyRegularized: day.has_regularization_flag,
  };
}

export function mapEmployeeListRecordToDaily(
  record: ManagerAttendanceListRecord,
  meta: { employeeId: string; employeeName: string; department?: string; designation?: string },
): DailyAttendance {
  const status = mapApiStatusToUi(record.status, record.status_label);
  const isLate =
    record.status.toUpperCase().includes('LATE') || ((record as { late_mins?: number }).late_mins ?? 0) > 0;
  const lateMins = (record as { late_mins?: number }).late_mins ?? 0;
  const earlyExitMins = (record as { early_exit_mins?: number }).early_exit_mins ?? 0;
  const otMins = (record as { ot_mins?: number }).ot_mins ?? 0;

  return {
    id: (record as { id?: string }).id ?? `${meta.employeeId}-${record.date}`,
    employeeId: meta.employeeId,
    employeeName: meta.employeeName,
    department: meta.department ?? '',
    designation: meta.designation ?? '',
    team: '',
    date: record.date,
    status,
    workMode: mapWorkMode(record.work_mode),
    shiftName: (record as { shift_name?: string }).shift_name || 'General Shift',
    firstIn: formatTime12h(record.timing?.in),
    lastOut: formatTime12h(record.timing?.out),
    workHours: record.work_hours ?? 0,
    lateMins,
    earlyExitMins,
    lop: 0,
    otMins,
    exception: isLate || earlyExitMins > 0,
    approvalPending: false,
    geoViolation: false,
    locked: false,
    isLate,
    isAbsent: status === 'Absent',
    isHalfDay: status === 'Half Day',
  };
}

function formatDelta(delta?: { pct_change?: number | null; count_change?: number | null }): string {
  if (!delta) return '—';
  if (delta.pct_change != null && Number.isFinite(delta.pct_change)) {
    const sign = delta.pct_change > 0 ? '+' : '';
    return `${sign}${Math.round(delta.pct_change)}%`;
  }
  if (delta.count_change != null) {
    const sign = delta.count_change > 0 ? '+' : '';
    return `${sign}${delta.count_change}`;
  }
  return 'Stable';
}

export function mapSummaryToMetrics(
  summary: ManagerAttendanceSummaryResponse,
  records: DailyAttendance[],
): AttendanceMetrics {
  const fromRecords = records.reduce(
    (acc, record) => {
      if (record.status === 'No Data') return acc;
      if (record.status === 'Present' || record.status === 'Work From Home') acc.presentDays += 1;
      if (record.status === 'Half Day') acc.presentDays += 0.5;
      if (record.status === 'Absent') acc.absentDays += 1;
      if (record.status === 'Leave') acc.leaveTaken += 1;
      if (record.status === 'Holiday') acc.holidayDays += 1;
      if (record.isLate) acc.lateInCount += 1;
      if ((record.earlyExitMins || 0) > 0) acc.earlyOutCount += 1;
      return acc;
    },
    { presentDays: 0, absentDays: 0, leaveTaken: 0, holidayDays: 0, lateInCount: 0, earlyOutCount: 0 },
  );

  const computed = fromRecords;
  const useRecordCounts = records.length > 0;

  return {
    avgWorkHours: summary.avg_work_hours,
    avgActualWorkHours: summary.avg_actual_work,
    presentDays: useRecordCounts ? fromRecords.presentDays : summary.present_days,
    absentDays: useRecordCounts ? fromRecords.absentDays : summary.absent_days,
    leaveTaken: useRecordCounts ? fromRecords.leaveTaken : summary.leave_taken,
    holidayDays: useRecordCounts ? fromRecords.holidayDays : (summary.holiday_days ?? 0),
    lateInCount: summary.late_in ?? computed.lateInCount,
    totalWorkingDays: records.filter(
      (r) =>
        r.status !== 'Week Off' &&
        r.status !== 'Holiday' &&
        r.status !== 'Scheduled' &&
        r.status !== 'No Data',
    ).length,
    penaltyDays: 0,
    earlyOutCount: computed.earlyOutCount,
    firstInAvg: '—',
    lastOutAvg: '—',
    bestStreak: 0,
    currentStreak: 0,
    deltas: {
      avgWorkHours: formatDelta(summary.deltas?.avg_work_hours),
      avgActualWork: formatDelta(summary.deltas?.avg_actual_work),
      presentDays: formatDelta(summary.deltas?.present_days),
      absentDays: formatDelta(summary.deltas?.absent_days),
      leaveTaken: formatDelta(summary.deltas?.leave_taken),
      holidayDays: formatDelta(summary.deltas?.holiday_days),
      lateIn: formatDelta(summary.deltas?.late_in),
    },
  };
}

function mapRequestStatus(status: string): AttendanceRequest['status'] {
  const normalized = status.toUpperCase();
  if (normalized === 'APPROVED' || normalized === 'FULLY_APPROVED') return 'Approved';
  if (normalized === 'REJECTED') return 'Rejected';
  if (normalized === 'CANCELLED') return 'Cancelled';
  if (normalized === 'IN_REVIEW' || normalized === 'UNDER_REVIEW') return 'Under Review';
  if (normalized === 'PENDING ADMIN REVIEW' || normalized === 'PENDING_ADMIN_REVIEW') return 'Under Review';
  return 'Pending';
}

/** True only while a regularization request is still awaiting final approval. */
export function isRegularizationPendingApproval(status: string | null | undefined): boolean {
  const normalized = (status ?? '').toUpperCase();
  if (!normalized) return false;
  if (normalized === 'APPROVED' || normalized === 'FULLY_APPROVED') return false;
  if (normalized === 'REJECTED' || normalized === 'CANCELLED') return false;
  return (
    normalized === 'PENDING' ||
    normalized === 'IN_REVIEW' ||
    normalized === 'UNDER_REVIEW' ||
    normalized === 'PENDING ADMIN REVIEW' ||
    normalized === 'PENDING_ADMIN_REVIEW'
  );
}

export function mapRegularizationHistoryToRequest(
  record: RegularizationHistoryRecord,
  employeeId: string,
  employeeName: string,
): AttendanceRequest {
  return {
    id: record.regularization_id,
    employeeId,
    employeeName,
    type: 'Regularization',
    date: record.date,
    reason: record.reason || '',
    status: mapRequestStatus(record.status),
    attendanceDate: record.date,
    requestedStatus: record.requested_status,
    submittedDate: record.submitted_at || undefined,
    lastUpdated: record.reviewed_at || record.submitted_at || undefined,
    comments: record.reviewer_comment || undefined,
  };
}
