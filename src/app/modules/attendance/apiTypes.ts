export interface PaginatedResponse<T> {
  count?: number;
  next?: string | null;
  previous?: string | null;
  results?: T[];
}

export interface FilterOption {
  id: string;
  name: string;
  code?: string;
}

export interface DashboardSummaryApi {
  avg_work_hours?: number | string;
  total_present?: number | string;
  total_absent?: number | string;
  total_holidays?: number | string;
  total_late_logins?: number | string;
  total_half_days?: number | string;
}

export interface DashboardTrendPointApi {
  date: string;
  day_name?: string;
  work_hours?: number | string;
  is_holiday?: boolean;
  is_weekend?: boolean;
  status?: string;
}

export interface DashboardTrendApi {
  month?: number;
  year?: number;
  trend_data?: DashboardTrendPointApi[];
}

export interface DashboardWhosInApi {
  on_time?: number;
  late?: number;
  not_yet_in?: number;
  on_leave?: number;
  out_of_office?: number;
}

export interface DashboardFilterApi {
  departments?: FilterOption[];
  designations?: FilterOption[];
  teams?: FilterOption[];
}

export type WhoIsInStatus = 'NOT_IN' | 'LATE' | 'ON_TIME' | 'OUT_OF_OFFICE';

export interface WhoIsInSummaryApi {
  summary?: {
    not_yet_in?: number;
    late_arrivals?: number;
    on_time?: number;
    on_leave?: number;
    out_of_office?: number;
    total_employees?: number;
  };
}

export interface WhoIsInEmployeeApi {
  employee_id: string;
  employee_code?: string | null;
  name: string;
  designation?: string | null;
  department?: string | null;
  team?: string | null;
  login_time?: string | null;
  shift?: string | null;
  work_mode?: string | null;
  work_status_label?: string | null;
  is_late?: boolean;
  presence_state?: string;
}

export interface WhoIsInEmployeesApi {
  employees: WhoIsInEmployeeApi[];
  total?: number;
  page?: number;
}

export interface WhoIsInLiveApi {
  summary?: WhoIsInSummaryApi['summary'];
  last_refreshed?: string;
}

export interface SwipeLogApi {
  id: string;
  company_id?: string;
  employee_id?: string;
  employee_code?: string;
  employee_name?: string;
  department_name?: string;
  punch_time: string;
  punch_type: string;
  punch_source?: string;
  device_id?: string | null;
  shift_name?: string | null;
  is_within_geofence?: boolean;
}

export type SwipeLogListApi = PaginatedResponse<SwipeLogApi> | SwipeLogApi[];

export interface SwipeLiveSummaryApi {
  date?: string;
  total_swipes?: number;
  total_swipes_today?: number;
  total_in?: number;
  total_out?: number;
  missing_punch_count?: number;
  late_entry_count?: number;
  device_offline_count?: number;
  wfh_count?: number;
  office_count?: number;
  last_updated?: string;
}

export interface MatrixDayCellApi {
  date: string;
  cell_code?: string | null;
  status_code?: string | null;
  work_mode?: string | null;
  is_late?: boolean;
  is_locked?: boolean;
  modification_type?: 'MATRIX_OVERRIDE' | 'REGULARIZATION' | null;
  original_status_code?: string | null;
  updated_status_code?: string | null;
  modified_by?: string | null;
  modified_on?: string | null;
}

export interface MatrixRowApi {
  employee_id: string;
  employee_code: string;
  full_name: string;
  department?: string | null;
  designation?: string | null;
  days: MatrixDayCellApi[];
  summary?: { present?: number; absent?: number; leave?: number };
}

export interface MatrixGridApi {
  meta?: {
    total_records?: number;
    page?: number;
    page_size?: number;
    dates?: Array<{ date: string; day_label?: string; is_weekend?: boolean; is_holiday?: boolean }>;
  };
  rows: MatrixRowApi[];
}

export interface MatrixLegendApi {
  id: string;
  code: string;
  label: string;
  display_order: number;
  is_active: boolean;
  is_present_equivalent?: boolean;
  counts_as_leave?: boolean;
  is_paid?: boolean;
  requires_regularization?: boolean;
}

export type AttendanceStatusMaster = MatrixLegendApi;

export interface MatrixSummaryApi {
  total_present?: number;
  present_change_today?: number;
  total_absent?: number;
  absent_change_today?: number;
  on_leave?: number;
  leave_pending_count?: number;
  holidays_remaining?: number;
  next_holiday_date?: string | null;
  next_holiday_name?: string | null;
  avg_hours?: number;
  avg_hours_goal?: number;
  punctuality_percent?: number;
  punctuality_change?: number;
}

export interface MatrixExportJobApi {
  job_id: string;
  status: string;
  message?: string;
}

export interface MatrixExportStatusApi {
  job_id: string;
  status: string;
  download_url?: string | null;
  expires_at?: string | null;
  error?: string | null;
}

export interface SwipeLogExportJobApi {
  job_id: string;
  status: string;
  estimated_secs?: number;
  message?: string;
}

export interface SwipeLogExportStatusApi {
  id: string;
  status: string;
  export_format?: string;
  total_records?: number;
  processed_records?: number;
  file_url?: string | null;
  error_message?: string | null;
}

export interface MatrixImportStatusApi {
  job_id: string;
  status: string;
  rows_received?: number;
  records_parsed?: number;
  processed?: number;
  skipped?: number;
  failed?: number;
  validation_errors?: Array<Record<string, unknown>>;
  error?: string | null;
}

export interface MatrixLockStatusApi {
  year: number;
  month: number;
  is_locked: boolean;
  locked_daily_records?: number;
  total_daily_records?: number;
}

export interface RosterCalendarEmployeeApi {
  id: string;
  name: string;
  code: string;
  department?: string | null;
  shifts: Record<string, string>;
  recurring_assignment?: RecurringAssignmentSummaryApi | null;
}

export interface RecurringAssignmentSummaryApi {
  id: string;
  is_recurring: boolean;
  recurrence_type: string;
  status: string;
  shift_code?: string;
  start_date: string;
  end_date?: string | null;
}

export interface RecurringShiftAssignmentApi {
  id: string;
  shift_id: string;
  shift_code?: string;
  shift_name?: string;
  start_date: string;
  end_date?: string | null;
  recurrence_type: string;
  status: string;
  is_recurring: boolean;
  is_week_off: boolean;
  is_active: boolean;
  stopped_at?: string | null;
  created_at: string;
  updated_at: string;
  generated_months?: string[];
  next_generated_month?: string | null;
  employees?: Array<{ id: string; code: string; name: string }>;
  generated_month_records?: Array<{
    year: number;
    month: number;
    month_key: string;
    roster_entries_created: number;
    roster_entries_skipped: number;
    generated_at: string;
  }>;
}

export interface RecurringShiftAssignmentListApi {
  results: RecurringShiftAssignmentApi[];
  count: number;
}

/** Roster shift picker / legend — ShiftDefinition id with display code from Shift Master. */
export interface RosterShiftOptionApi {
  id: string;
  code: string;
  name: string;
  definition_code?: string;
  start_time?: string;
  end_time?: string;
  weekly_off_days?: string[];
  half_day_enabled?: boolean;
  half_day_day?: string | null;
  half_day_session?: string | null;
}

export interface MatrixCycleBoundsApi {
  cycle_id?: string | null;
  cycle_start: string;
  cycle_end: string;
  display_label: string;
}

export interface RosterCalendarApi {
  month: number;
  year: number;
  cycle_id?: string | null;
  cycle_start?: string;
  cycle_end?: string;
  employees: RosterCalendarEmployeeApi[];
  shift_options?: RosterShiftOptionApi[];
  holidays?: string[];
  is_published?: boolean;
  published_at?: string | null;
  published_by?: string | null;
  is_locked?: boolean;
  can_edit?: boolean;
}

export interface RosterPublishStatusApi {
  status?: string;
  data?: { is_published?: boolean; published_at?: string; published_by?: string };
}

export interface ShiftMasterApi {
  id: string;
  code?: string;
  name?: string;
  start_time?: string;
  end_time?: string;
  weekly_off_days?: string[];
  half_day_enabled?: boolean;
  half_day_day?: string | null;
  half_day_session?: string | null;
}

export interface AttendanceRequestEmployeeApi {
  id: string;
  employee_code?: string;
  name: string;
  department?: string;
  designation?: string;
}

export interface AttendanceRequestApi {
  id: string;
  regularization_id?: string;
  employee: AttendanceRequestEmployeeApi;
  request_type: string;
  request_type_display?: string;
  date: string;
  reason: string;
  manager_status: string;
  admin_status?: string;
  request_source?: string;
  request_creator_name?: string;
  final_status: string;
  created_at?: string;
  attendance?: {
    date?: string;
    shift_time?: string;
    punch_in?: string;
    punch_out?: string;
    working_hours?: string;
  };
  approval_workflow?: Array<{ stage?: string; status?: string; comment?: string }>;
}

export interface AttendanceRequestStatsApi {
  pending_requests?: number;
  pending?: number;
  approved_by_manager?: number;
  manager_approved?: number;
  pending_admin?: number;
  fully_approved?: number;
  rejected?: number;
}

export interface AttendanceRequestWorkflowStepApi {
  key: string;
  label: string;
  status: string;
  description?: string;
}

export interface AttendanceRequestWorkflowTimelineItemApi {
  step_order?: number | null;
  approver_type?: string | null;
  approver_name?: string | null;
  status?: string;
  acted_at?: string | null;
  remarks?: string;
}

export interface AttendanceRequestWorkflowApi {
  source?: string;
  regularization_id?: string;
  timeline?: AttendanceRequestWorkflowTimelineItemApi[];
  manager_status?: string;
  admin_status?: string;
  final_status?: string;
  current_step?: 'manager' | 'admin' | null;
  manager_approved_at?: string | null;
  admin_approved_at?: string | null;
  manager_approved_by_name?: string | null;
  admin_approved_by_name?: string | null;
  manager_comments?: string;
  admin_comments?: string;
  can_approve_manager?: boolean;
  can_approve_admin?: boolean;
  can_reject?: boolean;
  steps?: AttendanceRequestWorkflowStepApi[];
}

export interface IntelligenceDashboardApi {
  total_swipes_today?: number;
  total_in_entries?: number;
  total_out_entries?: number;
  missing_punch_count?: number;
  late_entry_count?: number;
  device_offline_count?: number;
  wfh_attendance_count?: number;
  office_attendance_count?: number;
}

export interface IntelligenceKpisApi {
  date?: string;
  total_employees?: number;
  present?: number;
  absent?: number;
  late?: number;
  leave?: number;
  work_from_home?: number;
  present_percentage?: number;
  absent_percentage?: number;
}

export interface IntelligenceTrendPointApi {
  date: string;
  total_employees?: number;
  present?: number;
  absent?: number;
  late?: number;
  present_percentage?: number;
}

export interface IntelligenceDashboardResponseApi {
  kpis?: IntelligenceKpisApi;
  trends_7_days?: IntelligenceTrendPointApi[];
}

export interface LateEntrySummaryApi {
  total_late?: number;
  avg_late_mins?: number;
  max_late_mins?: number;
  grace_consumed_count?: number;
  half_day_triggered_count?: number;
  by_department?: Array<{ dept?: string; late_count?: number | string }>;
}

export interface DepartmentInsightApi {
  department?: string;
  present?: number | string;
  absent?: number | string;
  late?: number | string;
  leave?: number | string;
  issue_count?: number | string;
  attendance_rate?: number | string;
}

export interface MissingPunchSummaryApi {
  date?: string;
  missing_in_count?: number;
  missing_out_count?: number;
  total_missing?: number;
  critical_count?: number;
  resolved_today?: number;
}

export interface ExceptionSummaryApi {
  by_type?: Array<{
    code?: string;
    label?: string;
    count?: number;
    unresolved?: number;
  }>;
  total?: number;
  critical_unresolved?: number;
}

// ─── Audit Logs ──────────────────────────────────────────────────────────────

export interface AuditLogEntryApi {
  id: number;
  table_name: string;
  record_id: string;
  action: string;
  old_data: Record<string, unknown> | null;
  new_data: Record<string, unknown> | null;
  changed_by: string | null;
  changed_by_name: string | null;
  changed_by_code: string | null;
  changed_by_role: string | null;
  action_source: string | null;
  created_at: string;
}

export interface AuditLogListResponseApi {
  data: AuditLogEntryApi[];
  total_events: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface AuditLogExportRequestApi {
  from_date?: string;
  to_date?: string;
  table_name?: string;
  record_id?: string;
  action?: string;
  changed_by?: string;
  action_source?: string;
  search?: string;
  format: 'CSV' | 'XLSX' | 'PDF';
  email_to?: string;
}

export interface AuditLogExportResponseApi {
  job_id: string;
  status: string;
  message: string;
  download_path: string | null;
}
