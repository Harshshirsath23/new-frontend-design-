import type { MasterTableColumnConfig } from "../types";

export const STANDARD_LEAVE_COLUMNS: MasterTableColumnConfig[] = [
  { key: "code", label: "Code", sortable: true, render: "code" },
  { key: "label", label: "Name / Label", sortable: true, render: "label", altKeys: ["name"] },
  { key: "is_active", label: "Status", sortable: true, render: "status" },
  { key: "updated_at", label: "Updated At", sortable: true, render: "datetime" },
];

export const LEAVE_POLICY_COLUMNS: MasterTableColumnConfig[] = [
  { key: "code", label: "Code", sortable: true, render: "code" },
  { key: "name", label: "Name", sortable: true, render: "label" },
  { key: "location_scope", label: "Location Scope", sortable: true },
  { key: "location_name", label: "Location", sortable: true, altKeys: ["location"] },
  { key: "version", label: "Version", sortable: true },
  { key: "effective_from", label: "Effective From", sortable: true },
  { key: "is_active", label: "Status", sortable: true, render: "status" },
  { key: "updated_at", label: "Updated At", sortable: true, render: "datetime" },
];

export const LEAVE_POLICY_RULE_COLUMNS: MasterTableColumnConfig[] = [
  { key: "display_label", label: "Rule", sortable: true, altKeys: ["policy", "leave_type"] },
  { key: "accrual_method", label: "Accrual Method", sortable: true },
  { key: "accrual_enabled", label: "Accrual Enabled", sortable: true, render: "boolean" },
  { key: "employee_type", label: "Employee Type", sortable: true },
  { key: "policy_location_name", label: "Policy Location", sortable: true, altKeys: ["policy_location"] },
  { key: "updated_at", label: "Updated At", sortable: true, render: "datetime" },
];

export const SHORT_LEAVE_INSTANCE_COLUMNS: MasterTableColumnConfig[] = [
  { key: "code", label: "Code", sortable: true, render: "code" },
  { key: "name", label: "Name", sortable: true, render: "label" },
  { key: "leave_type_name", label: "Leave Type", sortable: true },
  { key: "attendance_behavior", label: "Attendance Behavior", sortable: true },
  { key: "max_duration_minutes", label: "Max Minutes", sortable: true },
  { key: "is_active", label: "Status", sortable: true, render: "status" },
  { key: "updated_at", label: "Updated At", sortable: true, render: "datetime" },
];

export const SHORT_LEAVE_POLICY_COLUMNS: MasterTableColumnConfig[] = [
  { key: "name", label: "Name", sortable: true, render: "label" },
  { key: "leave_type_name", label: "Leave Type", sortable: true },
  { key: "monthly_cap", label: "Monthly Cap", sortable: true },
  { key: "employee_type", label: "Employee Type", sortable: true },
  { key: "team", label: "Team", sortable: true },
  { key: "department", label: "Department", sortable: true },
  { key: "is_active", label: "Status", sortable: true, render: "status" },
  { key: "updated_at", label: "Updated At", sortable: true, render: "datetime" },
];

export const OUT_DUTY_POLICY_COLUMNS: MasterTableColumnConfig[] = [
  { key: "name", label: "Name", sortable: true, render: "label" },
  { key: "leave_type_name", label: "Leave Type", sortable: true },
  { key: "employee_type", label: "Employee Type", sortable: true },
  { key: "team", label: "Team", sortable: true },
  { key: "department", label: "Department", sortable: true },
  { key: "is_active", label: "Status", sortable: true, render: "status" },
  { key: "updated_at", label: "Updated At", sortable: true, render: "datetime" },
];

export const LEAVE_ENCASHMENT_POLICY_COLUMNS: MasterTableColumnConfig[] = [
  { key: "leave_type", label: "Leave Type", sortable: true },
  { key: "formula_basis", label: "Formula Basis", sortable: true },
  { key: "payout_timing", label: "Payout Timing", sortable: true },
  { key: "is_active", label: "Status", sortable: true, render: "status" },
  { key: "updated_at", label: "Updated At", sortable: true, render: "datetime" },
];

export const CALENDAR_PERIOD_COLUMNS: MasterTableColumnConfig[] = [
  { key: "period_type", label: "Period Type", sortable: true },
  { key: "year_start_month", label: "Start Month", sortable: true },
  { key: "year_start_day", label: "Start Day", sortable: true },
  { key: "encashment_cycle", label: "Encashment Cycle", sortable: true },
  { key: "is_active", label: "Active Status", sortable: true, render: "status" },
  { key: "updated_at", label: "Updated At", sortable: true, render: "datetime" },
];

export const ACCRUAL_SCHEDULE_COLUMNS: MasterTableColumnConfig[] = [
  { key: "policy_rule_label", label: "Policy Rule", sortable: true, altKeys: ["policy_rule"] },
  { key: "frequency", label: "Frequency", sortable: true, altKeys: ["accrual_frequency"] },
  { key: "run_day_of_month", label: "Run Day", sortable: true },
  { key: "run_month", label: "Run Month", sortable: true },
  { key: "is_active", label: "Active Status", sortable: true, render: "status" },
  { key: "updated_at", label: "Updated At", sortable: true, render: "datetime" },
];
