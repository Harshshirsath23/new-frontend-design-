import { format, parseISO } from 'date-fns';
import type {
  AttendanceRequestApi,
  AttendanceRequestStatsApi,
  DashboardSummaryApi,
  DashboardTrendApi,
  DashboardWhosInApi,
  DepartmentInsightApi,
  ExceptionSummaryApi,
  IntelligenceDashboardApi,
  IntelligenceDashboardResponseApi,
  IntelligenceTrendPointApi,
  LateEntrySummaryApi,
  MissingPunchSummaryApi,
  MatrixGridApi,
  MatrixRowApi,
  MatrixSummaryApi,
  PaginatedResponse,
  RosterCalendarApi,
  RosterShiftOptionApi,
  SwipeLiveSummaryApi,
  SwipeLogApi,
  WhoIsInEmployeeApi,
  WhoIsInSummaryApi,
} from './apiTypes';
import type { DailyAttendance, DeviceHealth, RosterRecord, ShiftDefinition, SwipeLog } from './types';
import type { AttendanceStatus } from './types';
import type { ShiftMasterApi } from './apiTypes';

function toNumber(value: unknown, fallback = 0): number {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (value == null || value === '') return fallback;
  const num = Number(value);
  return Number.isFinite(num) ? num : fallback;
}

export function mapDashboardSummaryToMetrics(summary: DashboardSummaryApi) {
  const totalPresent = toNumber(summary.total_present);
  const totalAbsent = toNumber(summary.total_absent);
  return {
    avgWorkHours: toNumber(summary.avg_work_hours),
    totalAbsent,
    holidays: toNumber(summary.total_holidays),
    lateLogins: toNumber(summary.total_late_logins),
    avgAttendance: totalPresent
      ? (totalPresent / Math.max(totalPresent + totalAbsent, 1)) * 100
      : 0,
    totalEmployees: 0,
  };
}

export function mapTrendToChartData(trend: DashboardTrendApi) {
  return (trend.trend_data ?? []).map((p) => ({
    day: p.date ? format(parseISO(p.date), 'dd MMM') : '',
    hours: toNumber(p.work_hours),
    employees: p.status === 'Present' ? 1 : 0,
  }));
}

export function mapIntelligenceTrendsToChartData(points: IntelligenceTrendPointApi[] | undefined) {
  return (points ?? []).map((p) => ({
    day: p.date ? format(parseISO(p.date), 'dd MMM') : '',
    rate: Math.round(toNumber(p.present_percentage) * 10) / 10,
    employees: toNumber(p.total_employees),
  }));
}

export function mapLateEntrySummary(summary: LateEntrySummaryApi | undefined) {
  const byDepartment = (summary?.by_department ?? []).map((row) => ({
    department: row.dept || 'Unknown',
    lateCount: toNumber(row.late_count),
  }));
  return {
    totalLate: toNumber(summary?.total_late),
    byDepartment,
  };
}

export function mapDepartmentInsights(rows: DepartmentInsightApi[] | undefined) {
  return (rows ?? [])
    .map((row) => ({
      department: row.department || 'Unassigned',
      present: toNumber(row.present),
      absent: toNumber(row.absent),
      late: toNumber(row.late),
      leave: toNumber(row.leave),
      issueCount: toNumber(row.issue_count),
      attendanceRate: toNumber(row.attendance_rate),
    }))
    .filter((row) => row.present + row.absent + row.late + row.leave > 0)
    .slice(0, 8);
}

export function mapMissingPunchSummary(summary: MissingPunchSummaryApi | undefined) {
  return {
    totalMissing: toNumber(summary?.total_missing),
    criticalCount: toNumber(summary?.critical_count),
  };
}

export function mapExceptionSummary(summary: ExceptionSummaryApi | undefined) {
  const unresolved = (summary?.by_type ?? []).reduce(
    (acc, row) => acc + toNumber(row.unresolved),
    0,
  );
  return {
    total: toNumber(summary?.total),
    criticalUnresolved: toNumber(summary?.critical_unresolved),
    unresolved,
  };
}

export function mapMatrixSummaryToDashboard(matrix: MatrixSummaryApi | undefined) {
  const totalPresent = toNumber(matrix?.total_present);
  const totalAbsent = toNumber(matrix?.total_absent);
  const onLeave = toNumber(matrix?.on_leave);
  const activeTotal = totalPresent + totalAbsent + onLeave;
  const attendanceRate =
    activeTotal > 0
      ? Math.round((totalPresent / activeTotal) * 1000) / 10
      : toNumber(matrix?.punctuality_percent);

  return {
    attendanceRate,
    punctualityRate: toNumber(matrix?.punctuality_percent),
    monthChange: toNumber(matrix?.punctuality_change),
    totalPresent,
    totalAbsent,
    onLeave,
  };
}

export function mapIntelligenceDashboardResponse(response: IntelligenceDashboardResponseApi | undefined) {
  const kpis = response?.kpis;
  return {
    workFromHome: toNumber(kpis?.work_from_home),
    presentPercentage: toNumber(kpis?.present_percentage),
    trends: mapIntelligenceTrendsToChartData(response?.trends_7_days),
  };
}

export function buildAttendanceInsightText(input: {
  monthChange?: number;
  pendingActions?: number;
  criticalUnresolved?: number;
  missingPunches?: number;
}): string {
  const parts: string[] = [];
  const change = input.monthChange ?? 0;
  if (change !== 0) {
    parts.push(
      `Punctuality ${change > 0 ? 'improved' : 'declined'} by ${Math.abs(change).toFixed(1)}% vs last month`,
    );
  }
  if ((input.pendingActions ?? 0) > 0) {
    parts.push(`${input.pendingActions} attendance request${input.pendingActions === 1 ? '' : 's'} awaiting action`);
  }
  if ((input.criticalUnresolved ?? 0) > 0) {
    parts.push(`${input.criticalUnresolved} critical exception${input.criticalUnresolved === 1 ? '' : 's'} unresolved`);
  }
  if ((input.missingPunches ?? 0) > 0) {
    parts.push(`${input.missingPunches} missing punch${input.missingPunches === 1 ? '' : 'es'} flagged today`);
  }
  return parts.length > 0
    ? `${parts.join('. ')}.`
    : 'No urgent attendance issues detected for this period.';
}

export function mapWhoIsInSummaryToStats(summary: WhoIsInSummaryApi) {
  const s = summary.summary ?? {};
  return {
    onTime: toNumber(s.on_time),
    lateIn: toNumber(s.late_arrivals),
    notYetIn: toNumber(s.not_yet_in),
    onLeave: toNumber(s.on_leave),
    outOfOffice: toNumber(s.out_of_office),
  };
}

function mapPresenceToStatus(emp: WhoIsInEmployeeApi): AttendanceStatus {
  const label = emp.work_status_label?.toLowerCase() ?? '';
  if (label.includes('leave')) return 'Leave';
  if (label.includes('holiday')) return 'Holiday';
  if (label.includes('week off') || label.includes('week-off')) return 'Week Off';
  if (emp.presence_state === 'OUT' && !emp.login_time) return 'Absent';
  if (emp.is_late) return 'Present';
  if (emp.login_time) return 'Present';
  return 'Absent';
}

function formatLoginTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  try {
    return format(parseISO(iso), 'hh:mm a');
  } catch {
    return iso;
  }
}

export function mapWhoIsInEmployeeToDaily(
  emp: WhoIsInEmployeeApi,
  dateStr: string,
): DailyAttendance {
  const workMode =
    emp.work_mode === 'REMOTE' || emp.work_mode === 'WFH'
      ? 'WFH'
      : emp.work_mode === 'CLIENT_SITE'
        ? 'Field'
        : 'WFO';

  return {
    id: `${emp.employee_id}-${dateStr}`,
    employeeId: emp.employee_code ?? emp.employee_id,
    employeeName: emp.name,
    department: emp.department ?? '—',
    designation: emp.designation ?? '—',
    team: emp.team ?? '—',
    date: dateStr,
    status: mapPresenceToStatus(emp),
    workMode,
    shiftName: emp.shift ?? 'General',
    firstIn: formatLoginTime(emp.login_time),
    lastOut: '—',
    workHours: 0,
    lateMins: emp.is_late ? 1 : 0,
    earlyExitMins: 0,
    lop: 0,
    otMins: 0,
    exception: false,
    approvalPending: false,
    geoViolation: false,
    locked: false,
    isLate: !!emp.is_late,
    isAbsent: !emp.login_time && emp.presence_state !== 'IN',
    isHalfDay: false,
    expectedInTime: '09:00 AM',
    email: undefined,
  };
}

export function mapSwipeLogApi(
  row: SwipeLogApi,
  sourceLabels?: Record<string, string>,
): SwipeLog {
  const punchTime = row.punch_time ?? '';
  let swipeDate = '';
  let swipeTime = punchTime;
  try {
    const d = parseISO(punchTime);
    swipeDate = format(d, 'yyyy-MM-dd');
    swipeTime = format(d, 'hh:mm a');
  } catch {
    swipeDate = punchTime.slice(0, 10);
  }

  const punchSource = row.punch_source ?? '';
  const deviceType =
    (punchSource && sourceLabels?.[punchSource.toUpperCase()]) ||
    (punchSource && sourceLabels?.[punchSource]) ||
    punchSource ||
    '—';

  return {
    id: String(row.id),
    employeeId: row.employee_id ?? '',
    employeeName: row.employee_name ?? '—',
    employeeCode: row.employee_code ?? '—',
    department: row.department_name ?? '—',
    designation: '—',
    swipeTime,
    swipeDate,
    type: row.punch_type === 'OUT' ? 'OUT' : 'IN',
    shiftName: row.shift_name ?? '—',
    shiftTiming: '—',
    deviceName: row.device_id ? String(row.device_id) : '—',
    deviceId: row.device_id ? String(row.device_id) : '—',
    deviceType,
    punchSource,
    accessCardId: '—',
    branch: '—',
    doorName: '—',
    ipAddress: '—',
    gpsCoordinates: '—',
    receivedOn: punchTime,
    syncTime: punchTime,
    status: 'Approved',
    verificationMethod: 'Fingerprint',
    spoofDetection: 'N/A',
  };
}

const CELL_STATUS: Record<string, AttendanceStatus> = {
  P: 'Present',
  A: 'Absent',
  L: 'Leave',
  H: 'Holiday',
  W: 'Week Off',
  HD: 'Half Day',
};

export function mapMatrixRowToUi(row: MatrixRowApi, year: number, month: number): {
  employeeId: string;
  employeeName: string;
  employeeCode: string;
  department: string;
  days: Record<string, AttendanceStatus | string>;
} {
  const days: Record<string, AttendanceStatus | string> = {};
  row.days.forEach((cell) => {
    const code = cell.cell_code ?? cell.status_code ?? '';
    days[cell.date] = CELL_STATUS[code] ?? code;
  });
  return {
    employeeId: row.employee_id,
    employeeName: row.full_name,
    employeeCode: row.employee_code,
    department: row.department ?? '—',
    days,
  };
}

function isInternalShiftCode(code: string): boolean {
  const c = code.toUpperCase();
  return c.startsWith('SD_') || (c.length > 10 && c.includes('_'));
}

/** Map internal definition codes to legend display names (e.g. SD_US1_* → "US 1 Shift"). */
export function buildShiftNameDisplayMap(
  options?: RosterShiftOptionApi[],
  masters?: ShiftMasterApi[],
): Map<string, string> {
  const map = new Map<string, string>();

  for (const opt of options ?? []) {
    const name = (opt.name ?? '').trim();
    if (!name) continue;
    const def = (opt.definition_code ?? opt.code ?? '').toUpperCase();
    const code = (opt.code ?? '').toUpperCase();
    if (def) map.set(def, name);
    if (code) map.set(code, name);
    map.set(name.toUpperCase(), name);
    if (opt.start_time && opt.end_time) {
      map.set(`time:${opt.start_time}-${opt.end_time}`, name);
    }
  }

  for (const m of masters ?? []) {
    const name = (m.name ?? '').trim();
    if (!name) continue;
    const code = (m.code ?? '').toUpperCase();
    if (code) map.set(code, name);
    const start = m.start_time?.slice(0, 5);
    const end = m.end_time?.slice(0, 5);
    if (start && end) {
      map.set(`time:${start}-${end}`, name);
    }
  }

  return map;
}

export function findShiftDefinition(
  definitions: ShiftDefinition[],
  cellValue: string | undefined,
): ShiftDefinition | undefined {
  const v = (cellValue ?? '').trim();
  if (!v) return undefined;
  const upper = v.toUpperCase();
  return definitions.find(
    (s) =>
      s.name === v
      || s.code.toUpperCase() === upper
      || s.name.toUpperCase() === upper,
  );
}

const JS_WEEKDAY_TO_OFF_CODE = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'] as const;
const JS_WEEKDAY_TO_FULL_NAME = [
  'SUNDAY',
  'MONDAY',
  'TUESDAY',
  'WEDNESDAY',
  'THURSDAY',
  'FRIDAY',
  'SATURDAY',
] as const;

export type RosterCellDisplayKind = 'empty' | 'off' | 'weekly_off' | 'half_day' | 'shift';

export interface RosterCellDisplay {
  kind: RosterCellDisplayKind;
  label: string;
  shift?: ShiftDefinition;
}

function formatHalfDaySessionLabel(session: string | null | undefined): string {
  if (session === 'FIRST_HALF') return '1st Half';
  if (session === 'SECOND_HALF') return '2nd Half';
  return '';
}

export function enrichShiftDefinitionsFromMasters(
  definitions: ShiftDefinition[],
  masters?: ShiftMasterApi[],
): ShiftDefinition[] {
  if (!masters?.length) return definitions;

  const masterByName = new Map<string, ShiftMasterApi>();
  const masterByCode = new Map<string, ShiftMasterApi>();
  for (const master of masters) {
    const name = (master.name ?? '').trim().toLowerCase();
    const code = (master.code ?? '').trim().toUpperCase();
    if (name) masterByName.set(name, master);
    if (code) masterByCode.set(code, master);
  }

  return definitions.map((def) => {
    const hasWeeklyOff = (def.weeklyOffDays?.length ?? 0) > 0;
    const hasHalfDay = def.halfDayEnabled && def.halfDayDay;
    if (hasWeeklyOff || hasHalfDay) return def;

    const master =
      masterByName.get(def.name.trim().toLowerCase())
      ?? masterByCode.get(def.code.toUpperCase());

    if (!master) return def;

    return {
      ...def,
      weeklyOffDays: master.weekly_off_days ?? def.weeklyOffDays ?? [],
      halfDayEnabled: master.half_day_enabled ?? def.halfDayEnabled ?? false,
      halfDayDay: master.half_day_day ?? def.halfDayDay ?? null,
      halfDaySession: master.half_day_session ?? def.halfDaySession ?? null,
    };
  });
}

export function getRosterCellDisplay(
  cellValue: string | undefined,
  day: Date,
  definitions: ShiftDefinition[],
): RosterCellDisplay {
  const v = (cellValue ?? '').trim();
  if (!v || v === '—') {
    return { kind: 'empty', label: '—' };
  }

  const upper = v.toUpperCase();
  if (upper === 'OFF' || upper === 'WO' || upper === 'WEEK OFF' || upper === 'WEEKLY OFF') {
    return {
      kind: upper === 'OFF' ? 'off' : 'weekly_off',
      label: upper === 'OFF' ? 'OFF' : 'Weekly Off',
    };
  }
  if (upper === 'HL' || upper === 'HOLIDAY') {
    return { kind: 'off', label: 'Holiday' };
  }

  const shift = findShiftDefinition(definitions, v);
  const weekdayCode = JS_WEEKDAY_TO_OFF_CODE[day.getDay()];
  const weekdayFull = JS_WEEKDAY_TO_FULL_NAME[day.getDay()];

  if (shift?.weeklyOffDays?.includes(weekdayCode)) {
    return { kind: 'weekly_off', label: 'Weekly Off', shift };
  }

  if (
    shift?.halfDayEnabled
    && shift.halfDayDay
    && shift.halfDayDay.toUpperCase() === weekdayFull
  ) {
    const sessionLabel = formatHalfDaySessionLabel(shift.halfDaySession);
    return {
      kind: 'half_day',
      label: sessionLabel ? `Half-Day (${sessionLabel})` : 'Half-Day',
      shift,
    };
  }

  return {
    kind: 'shift',
    label: shift?.name ?? v,
    shift,
  };
}

export function getRosterShiftDisplayLabel(
  cellValue: string | undefined,
  definitions: ShiftDefinition[],
  day?: Date,
): string {
  if (day) {
    return getRosterCellDisplay(cellValue, day, definitions).label;
  }

  const v = (cellValue ?? '').trim();
  if (!v) return '—';
  if (v.toUpperCase() === 'OFF' || v.toUpperCase() === 'WO' || v.toUpperCase() === 'HL') {
    return v.toUpperCase() === 'WO' ? 'Week Off' : v.toUpperCase() === 'HL' ? 'Holiday' : 'OFF';
  }
  const shift = findShiftDefinition(definitions, v);
  return shift?.name ?? v;
}

function resolveRosterShiftLabel(raw: string, nameMap: Map<string, string>): string {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) return trimmed;
  const upper = trimmed.toUpperCase();
  if (upper === 'OFF' || upper === 'WO' || upper === 'HL') {
    return upper === 'WO' ? 'Week Off' : upper === 'HL' ? 'Holiday' : 'OFF';
  }
  const mapped = nameMap.get(upper);
  if (mapped) return mapped;
  if (!isInternalShiftCode(upper)) return trimmed;
  return trimmed;
}

export function mapRosterCalendarToUi(
  data: RosterCalendarApi,
  masters?: ShiftMasterApi[],
): RosterRecord[] {
  const nameMap = buildShiftNameDisplayMap(data.shift_options, masters);
  const baseDefinitions = data.shift_options?.length
    ? mapRosterShiftOptionsToDefinitions(data.shift_options)
    : mapShiftMastersToDefinitions(masters ?? []);
  const definitions = enrichShiftDefinitionsFromMasters(baseDefinitions, masters);

  return (data.employees ?? []).map((emp) => {
    const shifts: Record<string, string> = {};
    let workingDays = 0;
    let weekOffs = 0;

    for (const [date, raw] of Object.entries(emp.shifts ?? {})) {
      const label = resolveRosterShiftLabel(String(raw), nameMap);
      shifts[date] = label;
      const display = getRosterCellDisplay(label, parseISO(date), definitions);
      if (display.kind === 'weekly_off' || display.kind === 'off') {
        weekOffs += 1;
      } else if (display.kind === 'shift' || display.kind === 'half_day') {
        workingDays += 1;
      }
    }

    return {
      id: emp.id,
      employeeId: emp.id,
      employeeName: emp.name,
      employeeCode: emp.code,
      department: emp.department ?? '—',
      designation: '—',
      team: '—',
      workingDays,
      weekOffs,
      shifts,
      recurringAssignment: emp.recurring_assignment
        ? {
            id: emp.recurring_assignment.id,
            isRecurring: emp.recurring_assignment.is_recurring,
            recurrenceType: emp.recurring_assignment.recurrence_type,
            status: emp.recurring_assignment.status,
            shiftCode: emp.recurring_assignment.shift_code,
            startDate: emp.recurring_assignment.start_date,
            endDate: emp.recurring_assignment.end_date,
          }
        : undefined,
    };
  });
}

export interface MatrixPageEmployee {
  id: string;
  employeeUuid: string;
  name: string;
  department: string;
  designation?: string;
  attendance: Record<
    string,
    {
      status: string;
      is_locked?: boolean;
      history: unknown[];
      modification_type?: 'MATRIX_OVERRIDE' | 'REGULARIZATION' | null;
      original_status_code?: string | null;
      updated_status_code?: string | null;
      modified_by?: string | null;
      modified_on?: string | null;
    }
  >;
  summary?: { P: number; A: number; L: number };
}

/** Unwrap `{ data: T }` envelopes used by some attendance endpoints. */
export function unwrapAttendanceData<T>(payload: unknown): T {
  if (payload != null && typeof payload === 'object' && 'data' in payload) {
    return (payload as { data: T }).data;
  }
  return payload as T;
}

export function unwrapList<T>(data: unknown): T[] {
  const inner = unwrapAttendanceData<PaginatedResponse<T> | T[] | null | undefined>(data);
  if (!inner) return [];
  if (Array.isArray(inner)) return inner;
  if (typeof inner === 'object') {
    const obj = inner as Record<string, unknown>;
    if (Array.isArray(obj.results)) return obj.results as T[];
    if (Array.isArray(obj.history)) return obj.history as T[];
    if (Array.isArray(obj.requests)) return obj.requests as T[];
    if (Array.isArray(obj.items)) return obj.items as T[];
  }
  return [];
}

function capitalizeStatus(s: string): 'Pending' | 'Approved' | 'Rejected' {
  const lower = (s ?? '').toLowerCase();
  if (lower === 'approved') return 'Approved';
  if (lower === 'rejected') return 'Rejected';
  return 'Pending';
}

function mapAdminStatus(finalStatus: string): 'Pending' | 'Approved' | 'Rejected' {
  const lower = (finalStatus ?? '').toLowerCase();
  if (lower === 'fully_approved' || lower === 'approved') return 'Approved';
  if (lower === 'rejected') return 'Rejected';
  if (lower === 'pending_admin_approval') return 'Pending';
  return 'Pending';
}

export interface UiAttendanceRequest {
  id: string;
  employeeId: string;
  employeeName: string;
  department: string;
  designation: string;
  requestType: string;
  attendanceDate: string;
  submittedOn: string;
  managerStatus: 'Pending' | 'Approved' | 'Rejected';
  adminStatus: 'Pending' | 'Approved' | 'Rejected';
  reason: string;
  requestSource?: string;
  requestCreatorName?: string;
  shiftTiming?: string;
  punchIn?: string;
  punchOut?: string;
  workingHours?: string;
  managerRemarks?: string;
  adminRemarks?: string;
  rawId: string;
  // Shortfall info
  requiredWorkMins?: number;
  actualWorkMins?: number;
  shortfallMins?: number;
  shortfall?: string;
}

export function mapAttendanceRequestApi(r: AttendanceRequestApi): UiAttendanceRequest {
  const wf = r.approval_workflow ?? [];
  const managerRemark = wf.find((w) => w.stage === 'manager')?.comment;
  const adminRemark = wf.find((w) => w.stage === 'admin')?.comment;
  const rawId = r.regularization_id ?? (r.id.startsWith('REG-') ? r.id : r.id.replace(/^REQ-0*/, ''));
  return {
    id: r.id,
    rawId,
    employeeId: r.employee?.employee_code ?? r.employee?.id ?? '',
    employeeName: r.employee?.name ?? '—',
    department: r.employee?.department ?? '—',
    designation: r.employee?.designation ?? '—',
    requestType: r.request_type_display ?? r.request_type,
    attendanceDate: r.date,
    submittedOn: r.created_at?.slice(0, 10) ?? r.date,
    managerStatus: capitalizeStatus(r.manager_status),
    adminStatus:
      r.admin_status != null && String(r.admin_status).trim() !== ''
        ? capitalizeStatus(r.admin_status)
        : mapAdminStatus(r.final_status),
    reason: r.reason ?? '',
    requestSource: r.request_source,
    requestCreatorName: r.request_creator_name,
    shiftTiming: r.attendance?.shift_time,
    punchIn: r.attendance?.punch_in,
    punchOut: r.attendance?.punch_out,
    workingHours: r.attendance?.working_hours,
    managerRemarks: managerRemark,
    adminRemarks: adminRemark,
    requiredWorkMins: typeof r.attendance?.required_work_mins === 'number' ? r.attendance.required_work_mins : undefined,
    actualWorkMins: typeof r.attendance?.actual_work_mins === 'number' ? r.attendance.actual_work_mins : undefined,
    shortfallMins: typeof r.attendance?.shortfall_mins === 'number' ? r.attendance.shortfall_mins : undefined,
    shortfall:
      typeof r.attendance?.shortfall_mins === 'number'
        ? (r.attendance.shortfall_mins <= 0 ? 'On Time' : `${Math.floor(r.attendance.shortfall_mins / 60)}h ${r.attendance.shortfall_mins % 60}m`)
        : undefined,
  };
}

// ---- Shortfall mapping helpers (added) ----
// Note: API returns minutes numbers in `attendance.required_work_mins`, `attendance.actual_work_mins`, `attendance.shortfall_mins`.
// We map those into the UI model so the drawer can show a human-friendly shortfall string.


export function mapRequestStats(stats: unknown) {
  const s = unwrapAttendanceData<AttendanceRequestStatsApi>(stats) ?? {};
  const row = s as AttendanceRequestStatsApi & Record<string, unknown>;
  return {
    pending: toNumber(row.pending_requests ?? row.pending),
    managerApproved: toNumber(row.approved_by_manager ?? row.manager_approved),
    pendingAdmin: toNumber(row.pending_admin),
    approved: toNumber(row.fully_approved),
    rejected: toNumber(row.rejected),
  };
}

export function mapSwipeLiveSummaryToAnalytics(s: SwipeLiveSummaryApi) {
  return {
    totalSwipesToday: toNumber(s.total_swipes ?? s.total_swipes_today),
    totalInEntries: toNumber(s.total_in),
    totalOutEntries: toNumber(s.total_out),
    missingPunchCount: toNumber(s.missing_punch_count),
    lateEntryCount: toNumber(s.late_entry_count),
    wfhAttendanceCount: toNumber(s.wfh_count),
    officeAttendanceCount: toNumber(s.office_count),
  };
}

export function computeSwipeAnalyticsFromLogs(logs: SwipeLog[]) {
  const mobileOrWeb = (l: SwipeLog) => {
    const code = (l.punchSource ?? '').toUpperCase();
    return code === 'MOBILE' || code === 'WEB';
  };
  const office = (l: SwipeLog) => (l.punchSource ?? '').toUpperCase() === 'BIOMETRIC';

  return {
    totalSwipesToday: logs.length,
    totalInEntries: logs.filter((l) => l.type === 'IN').length,
    totalOutEntries: logs.filter((l) => l.type === 'OUT').length,
    missingPunchCount: 0,
    lateEntryCount: logs.filter((l) => l.status === 'Late Entry').length,
    wfhAttendanceCount: logs.filter(mobileOrWeb).length,
    officeAttendanceCount: logs.filter(office).length,
  };
}

export function mapIntelligenceToSwipeAnalytics(
  s: IntelligenceDashboardApi | IntelligenceDashboardResponseApi,
) {
  const nested = s as IntelligenceDashboardResponseApi;
  if (nested.kpis) {
    return {
      totalSwipesToday: 0,
      totalInEntries: toNumber(nested.kpis.present),
      totalOutEntries: 0,
      missingPunchCount: 0,
      lateEntryCount: toNumber(nested.kpis.late),
      wfhAttendanceCount: toNumber(nested.kpis.work_from_home),
      officeAttendanceCount: toNumber(nested.kpis.present),
    };
  }
  const flat = s as IntelligenceDashboardApi;
  return {
    totalSwipesToday: toNumber(flat.total_swipes_today),
    totalInEntries: toNumber(flat.total_in_entries),
    totalOutEntries: toNumber(flat.total_out_entries),
    missingPunchCount: toNumber(flat.missing_punch_count),
    lateEntryCount: toNumber(flat.late_entry_count),
    wfhAttendanceCount: toNumber(flat.wfh_attendance_count),
    officeAttendanceCount: toNumber(flat.office_attendance_count),
  };
}

export function mapDashboardWhosInToStats(d: DashboardWhosInApi) {
  return {
    onTime: toNumber(d.on_time),
    lateIn: toNumber(d.late),
    notYetIn: toNumber(d.not_yet_in),
    onLeave: toNumber(d.on_leave),
    outOfOffice: toNumber(d.out_of_office),
  };
}

const SHIFT_COLORS = [
  'bg-blue-500',
  'bg-indigo-600',
  'bg-emerald-500',
  'bg-amber-500',
  'bg-purple-500',
  'bg-cyan-500',
];

export function mapRosterShiftOptionsToDefinitions(
  options: RosterShiftOptionApi[],
): ShiftDefinition[] {
  const offCodes = new Set(['OFF', 'WO', 'HL']);
  return options.map((opt, i) => {
    const code = (opt.definition_code ?? opt.code ?? '').trim();
    const name = (opt.name ?? code).trim();
    return {
      id: opt.id,
      code,
      name,
      startTime: opt.start_time?.slice(0, 5) ?? '09:00',
      endTime: opt.end_time?.slice(0, 5) ?? '18:00',
      color: SHIFT_COLORS[i % SHIFT_COLORS.length],
      type: offCodes.has(code) ? 'General' : 'General',
      weeklyOffDays: opt.weekly_off_days ?? [],
      halfDayEnabled: opt.half_day_enabled ?? false,
      halfDayDay: opt.half_day_day ?? null,
      halfDaySession: opt.half_day_session ?? null,
    };
  });
}

export function mapShiftMastersToDefinitions(masters: ShiftMasterApi[]): ShiftDefinition[] {
  const offCodes = new Set(['OFF', 'WO', 'HL']);
  return masters.map((m, i) => {
    const code = (m.code ?? m.name ?? 'SHIFT').toUpperCase();
    return {
      id: m.id,
      code,
      name: m.name ?? code,
      startTime: m.start_time?.slice(0, 5) ?? '09:00',
      endTime: m.end_time?.slice(0, 5) ?? '18:00',
      color: SHIFT_COLORS[i % SHIFT_COLORS.length],
      type: offCodes.has(code) ? 'General' : 'General',
      weeklyOffDays: m.weekly_off_days ?? [],
      halfDayEnabled: m.half_day_enabled ?? false,
      halfDayDay: m.half_day_day ?? null,
      halfDaySession: m.half_day_session ?? null,
    };
  });
}

export function mapDeviceDistributionToHealth(
  items: Array<{ device_id?: number; device_code?: string; device_name?: string; punch_count?: number }>,
): DeviceHealth[] {
  return items.map((d) => ({
    id: String(d.device_id ?? d.device_code ?? ''),
    name: d.device_name ?? d.device_code ?? 'Device',
    status: (d.punch_count ?? 0) > 0 ? 'Online' : 'Offline',
    lastSyncTime: '—',
    batteryStatus: (d.punch_count ?? 0) > 0 ? 100 : 0,
    location: d.device_code ?? '—',
  }));
}

function normalizeMatrixCellCode(code: string | null | undefined): string {
  return (code ?? 'MR').trim().toUpperCase() || 'MR';
}

export function mapMatrixGridToPageData(grid: MatrixGridApi): MatrixPageEmployee[] {
  return (grid.rows ?? []).map((row) => {
    const attendance: MatrixPageEmployee['attendance'] = {};
    row.days.forEach((cell) => {
      attendance[cell.date] = {
        status: normalizeMatrixCellCode(cell.cell_code ?? cell.status_code),
        is_locked: !!cell.is_locked,
        history: [],
        modification_type: cell.modification_type ?? null,
        original_status_code: cell.original_status_code ?? null,
        updated_status_code: cell.updated_status_code ?? null,
        modified_by: cell.modified_by ?? null,
        modified_on: cell.modified_on ?? null,
      };
    });
    return {
      id: row.employee_code,
      employeeUuid: row.employee_id,
      name: row.full_name,
      department: row.department ?? '—',
      designation: row.designation ?? undefined,
      attendance,
      summary: {
        P: row.summary?.present ?? 0,
        A: row.summary?.absent ?? 0,
        L: row.summary?.leave ?? 0,
      },
    };
  });
}
