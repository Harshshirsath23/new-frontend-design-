import type { MasterFieldConfig } from "../types";
import {
  ACCRUAL_METHOD_OPTIONS,
  ENCASHMENT_CYCLE_OPTIONS,
  JOINER_PRORATION_STRATEGY_OPTIONS,
  MONTH_OPTIONS,
  PERIOD_TYPE_OPTIONS,
} from "./constants";

const GENDER_OPTIONS = [
  { value: "MALE", label: "Male" },
  { value: "FEMALE", label: "Female" },
  { value: "ALL", label: "All" },
];

const LEAVE_YEAR_OPTIONS = [
  { value: "CALENDAR", label: "Calendar" },
  { value: "FISCAL", label: "Fiscal" },
  { value: "CUSTOM", label: "Custom" },
];

const ACCRUAL_FREQUENCY_OPTIONS = [
  { value: "MONTHLY", label: "Monthly" },
  { value: "QUARTERLY", label: "Quarterly" },
  { value: "ANNUAL", label: "Annual" },
];

const ACCRUAL_PRORATION_OPTIONS = [
  { value: "CALENDAR_DAYS", label: "Calendar Days" },
  { value: "WORKING_DAYS", label: "Working Days" },
];

const ROUNDING_RULE_OPTIONS = [
  { value: "FLOOR", label: "Floor" },
  { value: "CEIL", label: "Ceil" },
  { value: "ROUND", label: "Round" },
];

const FORMULA_BASIS_OPTIONS = [
  { value: "BASIC_SALARY", label: "Basic Salary" },
  { value: "GROSS_SALARY", label: "Gross Salary" },
  { value: "CTC", label: "CTC" },
];

const PAYOUT_TIMING_OPTIONS = [
  { value: "ANNUAL", label: "Annual" },
  { value: "ON_EXIT", label: "On Exit" },
  { value: "CUSTOM", label: "Custom" },
];

const TAX_TREATMENT_OPTIONS = [
  { value: "TAXABLE", label: "Taxable" },
  { value: "EXEMPT", label: "Exempt" },
  { value: "PARTIAL_EXEMPT", label: "Partial Exempt" },
];

const MODULE_OPTIONS = [
  { value: "LEAVE", label: "Leave" },
  { value: "GATE_PASS", label: "Gate Pass" },
  { value: "OUT_DUTY", label: "Out Duty" },
  { value: "REGULARIZATION", label: "Regularization" },
  { value: "COMP_OFF", label: "Comp Off" },
];

const LOCATION_SCOPE_OPTIONS = [
  { value: "GLOBAL", label: "Global (All Locations)" },
  { value: "CITY", label: "City" },
  { value: "STATE", label: "State" },
  { value: "COUNTRY", label: "Country" },
];

export const LEAVE_TYPE_FIELDS: MasterFieldConfig[] = [
  { key: "code", label: "Code", type: "text", required: true, section: "Basic Information", placeholder: "Enter code" },
  { key: "name", label: "Name", type: "text", required: true, section: "Basic Information", placeholder: "Enter name" },
  { key: "color_code", label: "Color", type: "color", section: "Basic Information", placeholder: "Select color" },
  { key: "description", label: "Description", type: "textarea", section: "Basic Information", placeholder: "Enter description" },
  { key: "is_active", label: "Active", type: "boolean", defaultValue: true, section: "System" },
];

export const LEAVE_POLICY_FIELDS: MasterFieldConfig[] = [
  { key: "code", label: "Code", type: "text", required: true, placeholder: "Enter code" },
  { key: "name", label: "Name", type: "text", required: true, placeholder: "Enter policy name" },
  { key: "description", label: "Description", type: "textarea", placeholder: "Enter description" },
  { key: "effective_from", label: "Effective From", type: "date" },
  { key: "effective_to", label: "Effective To", type: "date" },
  {
    key: "location_scope",
    label: "Location Scope",
    type: "select",
    options: LOCATION_SCOPE_OPTIONS,
    defaultValue: "GLOBAL",
    section: "Location",
  },
  {
    key: "city",
    label: "City",
    type: "select",
    relationMaster: "City",
    section: "Location",
    hiddenWhen: { field: "location_scope", notEquals: "CITY" },
  },
  {
    key: "state",
    label: "State",
    type: "select",
    relationMaster: "State",
    section: "Location",
    hiddenWhen: { field: "location_scope", notEquals: "STATE" },
  },
  {
    key: "country",
    label: "Country",
    type: "select",
    relationMaster: "Country",
    section: "Location",
    hiddenWhen: { field: "location_scope", notEquals: "COUNTRY" },
  },
  { key: "version", label: "Version", type: "text", placeholder: "e.g. 1.0" },
  { key: "is_active", label: "Active", type: "boolean", defaultValue: true },
];

export const LEAVE_POLICY_RULE_FIELDS: MasterFieldConfig[] = [
  { key: "policy", label: "Policy", type: "select", relationMaster: "LeavePolicy", required: true },
  { key: "leave_type", label: "Leave Type", type: "select", relationMaster: "LeaveType", required: true },
  { key: "probation_restricted", label: "Probation Restricted", type: "boolean", defaultValue: false },
  { key: "notice_period_restricted", label: "Notice Period Restricted", type: "boolean", defaultValue: false },
  { key: "grade", label: "Grade", type: "select", relationMaster: "Grade" },
  { key: "employee_type", label: "Employee Type", type: "select", relationMaster: "EmployeeType" },

  { key: "max_days_per_year", label: "Max Days", type: "number", min: 0, section: "Leave Limits" },

  { key: "carry_forward_enabled", label: "Carry Forward", type: "boolean", defaultValue: false, section: "Carry Forward" },
  {
    key: "max_carry_forward_days",
    label: "Max Carry Forward Days",
    type: "number",
    min: 0,
    section: "Carry Forward",
    disabledWhen: { field: "carry_forward_enabled", equals: false },
  },
  { key: "encashable", label: "Encashable", type: "boolean", defaultValue: false, section: "Encashment" },
  {
    key: "max_encashable_days",
    label: "Max Encashable Days",
    type: "number",
    min: 0,
    section: "Encashment",
    disabledWhen: { field: "encashable", equals: false },
  },

  { key: "requires_attachment", label: "Requires Attachment", type: "boolean", defaultValue: false, section: "Attachment Rules" },

  { key: "applicable_gender", label: "Applicable Gender", type: "select", options: GENDER_OPTIONS, section: "Application Rules", defaultValue: "ALL" },
  { key: "has_expiry", label: "Has Expiry", type: "boolean", defaultValue: false, section: "Application Rules" },
  {
    key: "expiry_days",
    label: "Expiry Days",
    type: "number",
    min: 1,
    section: "Application Rules",
    disabledWhen: { field: "has_expiry", equals: false },
  },
  { key: "is_paid", label: "Is Paid", type: "boolean", defaultValue: true, section: "Application Rules" },

  { key: "backdate_allowed_days", label: "Backdate Allowed Days", type: "number", min: 0, section: "Backdate / Future Apply" },
  { key: "future_apply_cap_days", label: "Future Apply Cap Days", type: "number", min: 0, section: "Backdate / Future Apply" },

  { key: "leave_year_type", label: "Leave Year Type", type: "select", options: LEAVE_YEAR_OPTIONS, section: "Leave Year", defaultValue: "CALENDAR" },

  { key: "accrual_enabled", label: "Accrual Enabled", type: "boolean", defaultValue: false, section: "Additional Rule Config" },
  { key: "accrual_method", label: "Accrual Method", type: "select", options: ACCRUAL_METHOD_OPTIONS, section: "Additional Rule Config", defaultValue: "PERIODIC" },
  {
    key: "accrual_frequency",
    label: "Accrual Frequency",
    type: "select",
    options: ACCRUAL_FREQUENCY_OPTIONS,
    section: "Additional Rule Config",
    disabledWhen: { field: "accrual_method", equals: "LUMPSUM" },
  },
  { key: "annual_entitlement_days", label: "Annual Entitlement Days", type: "number", min: 0, section: "Additional Rule Config" },
  { key: "accrual_min_unit", label: "Accrual Min Unit", type: "number", min: 0.01, section: "Additional Rule Config", defaultValue: 0.5 },
  { key: "joiner_proration_strategy", label: "Joiner Proration Strategy", type: "select", options: JOINER_PRORATION_STRATEGY_OPTIONS, section: "Additional Rule Config", defaultValue: "DAY_PRORATED" },
  { key: "accrual_proration_basis", label: "Accrual Proration Basis", type: "select", options: ACCRUAL_PRORATION_OPTIONS, section: "Additional Rule Config" },
  { key: "rounding_rule", label: "Rounding Rule", type: "select", options: ROUNDING_RULE_OPTIONS, section: "Additional Rule Config" },
];

export const LEAVE_ENCASHMENT_POLICY_FIELDS: MasterFieldConfig[] = [
  { key: "leave_type", label: "Leave Type", type: "select", relationMaster: "LeaveType", required: true, section: "Policy Mapping" },
  { key: "formula_basis", label: "Formula Basis", type: "select", options: FORMULA_BASIS_OPTIONS, required: true, section: "Formula" },
  { key: "working_days_divisor", label: "Working Days Divisor", type: "number", min: 1, defaultValue: 26, section: "Formula" },
  { key: "max_encashable_days_per_year", label: "Max Encashable Days Per Year", type: "number", min: 0, section: "Limits" },
  { key: "min_balance_to_retain", label: "Min Balance To Retain", type: "number", min: 0, section: "Limits" },
  { key: "payout_timing", label: "Payout Timing", type: "select", options: PAYOUT_TIMING_OPTIONS, section: "Processing" },
  { key: "tax_treatment", label: "Tax Treatment", type: "select", options: TAX_TREATMENT_OPTIONS, section: "Processing" },
  { key: "is_active", label: "Active", type: "boolean", defaultValue: true, section: "Flags" },
];

export const LEAVE_REASON_FIELDS: MasterFieldConfig[] = [
  { key: "module", label: "Module", type: "select", options: MODULE_OPTIONS, required: true },
  { key: "code", label: "Code", type: "text", required: true, placeholder: "Enter code" },
  { key: "label", label: "Label", type: "text", required: true, placeholder: "Enter label" },
  { key: "is_active", label: "Active", type: "boolean", defaultValue: true },
];

export const CALENDAR_PERIOD_FIELDS: MasterFieldConfig[] = [
  { key: "period_type", label: "Period Type", type: "select", options: PERIOD_TYPE_OPTIONS, required: true, section: "Basic Configuration" },
  {
    key: "year_start_month",
    label: "Year Start Month",
    type: "select",
    options: MONTH_OPTIONS,
    required: true,
    section: "Basic Configuration",
    disabledWhen: { field: "period_type", equals: "CALENDAR" },
  },
  {
    key: "year_start_day",
    label: "Year Start Day",
    type: "number",
    required: true,
    min: 1,
    max: 31,
    section: "Basic Configuration",
    disabledWhen: { field: "period_type", equals: "CALENDAR" },
  },
  { key: "cf_reset_date", label: "CF Reset Date", type: "date", section: "Carry Forward" },
  { key: "accrual_start_month", label: "Accrual Start Month", type: "select", options: MONTH_OPTIONS, section: "Accrual" },
  { key: "encashment_cycle", label: "Encashment Cycle", type: "select", options: ENCASHMENT_CYCLE_OPTIONS, section: "Encashment" },
  { key: "is_active", label: "Active", type: "boolean", defaultValue: true, section: "System" },
  { key: "version", label: "Version", type: "text", section: "Metadata" },
  { key: "created_at", label: "Created At", type: "text", readOnly: true, section: "Metadata" },
  { key: "updated_at", label: "Updated At", type: "text", readOnly: true, section: "Metadata" },
];

export const SHORT_LEAVE_INSTANCE_FIELDS: MasterFieldConfig[] = [
  { key: "leave_type", label: "Leave Type", type: "select", relationMaster: "LeaveType", required: true },
  {
    key: "code",
    label: "Code",
    type: "select",
    options: [
      { value: "EARLY_LOGOUT", label: "Early Logout" },
      { value: "LATE_LOGIN", label: "Late Login" },
      { value: "GATE_PASS", label: "Gate Pass" },
    ],
    required: true,
  },
  { key: "name", label: "Name", type: "text", required: true },
  {
    key: "attendance_behavior",
    label: "Attendance Behavior",
    type: "select",
    options: [
      { value: "early_logout", label: "Early Logout" },
      { value: "late_login", label: "Late Login" },
      { value: "gate_pass", label: "Gate Pass" },
    ],
    required: true,
  },
  { key: "max_duration_minutes", label: "Max Duration (minutes)", type: "number", min: 1, defaultValue: 180 },
  { key: "requires_return_time", label: "Requires Return Time", type: "boolean", defaultValue: false },
  { key: "requires_security_approval", label: "Requires Security Approval", type: "boolean", defaultValue: false },
  {
    key: "default_time_slot",
    label: "Default Time Slot",
    type: "select",
    options: [
      { value: "day_in", label: "Day In" },
      { value: "day_out", label: "Day Out" },
      { value: "in_between", label: "In Between" },
    ],
  },
  { key: "is_active", label: "Active", type: "boolean", defaultValue: true },
];

export const SHORT_LEAVE_POLICY_FIELDS: MasterFieldConfig[] = [
  { key: "name", label: "Name", type: "text", required: true },
  { key: "description", label: "Description", type: "textarea" },
  { key: "leave_type", label: "Leave Type", type: "select", relationMaster: "LeaveType", required: true },
  { key: "monthly_cap", label: "Monthly Cap", type: "number", min: 0, defaultValue: 3, required: true },
  { key: "allowed_instances", label: "Allowed Instances", type: "multiselect", relationMaster: "ShortLeaveInstance" },
  {
    key: "employee_type",
    label: "Employee Type (optional — all if blank)",
    type: "select",
    relationMaster: "EmployeeType",
    section: "Org Scope",
    required: false,
  },
  {
    key: "grade",
    label: "Grade (optional — all if blank)",
    type: "select",
    relationMaster: "Grade",
    section: "Org Scope",
    required: false,
  },
  {
    key: "department",
    label: "Department (optional — all if blank)",
    type: "select",
    relationMaster: "Department",
    section: "Org Scope",
    required: false,
  },
  {
    key: "team",
    label: "Team (optional — all if blank)",
    type: "select",
    relationMaster: "Team",
    section: "Org Scope",
    required: false,
  },
  { key: "effective_from", label: "Effective From", type: "date", section: "Validity" },
  { key: "effective_to", label: "Effective To", type: "date", section: "Validity" },
  { key: "is_active", label: "Active", type: "boolean", defaultValue: true },
];

export const OUT_DUTY_POLICY_FIELDS: MasterFieldConfig[] = [
  { key: "name", label: "Name", type: "text", required: true },
  { key: "description", label: "Description", type: "textarea" },
  { key: "leave_type", label: "Leave Type", type: "select", relationMaster: "LeaveType", required: true },
  {
    key: "employee_type",
    label: "Employee Type (optional — all if blank)",
    type: "select",
    relationMaster: "EmployeeType",
    section: "Org Scope",
    required: false,
  },
  {
    key: "grade",
    label: "Grade (optional — all if blank)",
    type: "select",
    relationMaster: "Grade",
    section: "Org Scope",
    required: false,
  },
  {
    key: "department",
    label: "Department (optional — all if blank)",
    type: "select",
    relationMaster: "Department",
    section: "Org Scope",
    required: false,
  },
  {
    key: "team",
    label: "Team (optional — all if blank)",
    type: "select",
    relationMaster: "Team",
    section: "Org Scope",
    required: false,
  },
  { key: "effective_from", label: "Effective From", type: "date", section: "Validity" },
  { key: "effective_to", label: "Effective To", type: "date", section: "Validity" },
  { key: "is_active", label: "Active", type: "boolean", defaultValue: true },
];

export const ACCRUAL_SCHEDULE_FIELDS: MasterFieldConfig[] = [
  {
    key: "policy_rule",
    label: "Policy Rule",
    type: "select",
    relationMaster: "LeavePolicyRule",
    relationLabelKey: "display_label",
    required: true,
    section: "Policy Mapping",
  },
  {
    key: "accrual_frequency",
    label: "Accrual Frequency (from policy rule)",
    type: "text",
    readOnly: true,
    derivedFromField: "policy_rule",
    relationValueKey: "accrual_frequency",
    section: "Policy Rule Settings (read-only)",
  },
  {
    key: "joiner_proration_strategy",
    label: "Joiner Proration Strategy (from policy rule)",
    type: "text",
    readOnly: true,
    derivedFromField: "policy_rule",
    relationValueKey: "joiner_proration_strategy",
    section: "Policy Rule Settings (read-only)",
  },
  {
    key: "rounding_rule",
    label: "Rounding Rule (from policy rule)",
    type: "text",
    readOnly: true,
    derivedFromField: "policy_rule",
    relationValueKey: "rounding_rule",
    section: "Policy Rule Settings (read-only)",
  },
  { key: "run_day_of_month", label: "Run Day Of Month", type: "number", required: true, min: 1, max: 31, section: "Schedule Configuration" },
  {
    key: "run_month",
    label: "Run Month",
    type: "select",
    options: MONTH_OPTIONS,
    section: "Schedule Configuration",
    disabledWhen: { field: "accrual_frequency", equals: "MONTHLY" },
  },
  { key: "is_active", label: "Active", type: "boolean", defaultValue: true, section: "System" },
  { key: "version", label: "Version", type: "text", section: "Metadata" },
  { key: "created_at", label: "Created At", type: "text", readOnly: true, section: "Metadata" },
  { key: "updated_at", label: "Updated At", type: "text", readOnly: true, section: "Metadata" },
];
