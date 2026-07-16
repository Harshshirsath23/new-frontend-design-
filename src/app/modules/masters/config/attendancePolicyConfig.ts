import type { MasterFieldConfig, MasterTableColumnConfig } from "../types";
import { attendancePolicyValidationSchema, attendanceCycleValidationSchema, attendanceCompanyConfigValidationSchema, employeeAttendanceConfigValidationSchema } from "./attendancePolicySchema";

const WEEK_START_OPTIONS = [
  { value: "0", label: "Sunday" },
  { value: "1", label: "Monday" },
  { value: "2", label: "Tuesday" },
  { value: "3", label: "Wednesday" },
  { value: "4", label: "Thursday" },
  { value: "5", label: "Friday" },
  { value: "6", label: "Saturday" },
];

const FISCAL_MONTH_OPTIONS = [
  { value: "1", label: "January" },
  { value: "2", label: "February" },
  { value: "3", label: "March" },
  { value: "4", label: "April" },
  { value: "5", label: "May" },
  { value: "6", label: "June" },
  { value: "7", label: "July" },
  { value: "8", label: "August" },
  { value: "9", label: "September" },
  { value: "10", label: "October" },
  { value: "11", label: "November" },
  { value: "12", label: "December" },
];

export const attendancePolicyFormFields: MasterFieldConfig[] = [
  { key: "name", label: "Policy Name", type: "text", required: true, placeholder: "e.g. General Policy", section: "Basic Details" },
  { key: "version", label: "Version", type: "number", min: 1, defaultValue: 1, section: "Basic Details" },
  { key: "is_current", label: "Current Version", type: "boolean", defaultValue: true, section: "Basic Details" },
  {
    key: "employment_type",
    label: "Employment Type",
    type: "select",
    relationMaster: "EmployeeType",
    section: "Basic Details",
  },
  { key: "is_active", label: "Active", type: "boolean", defaultValue: true, section: "Status" },
  { key: "late_login_cycle_limit", label: "Late Login Cycle Limit", type: "number", min: 0, defaultValue: 3, section: "Late Login" },
  { key: "late_login_grace_mins", label: "Late Login Grace (mins)", type: "number", min: 0, defaultValue: 0, section: "Late Login" },
  { key: "late_login_max_grace_mins", label: "Late Login Max Grace (mins)", type: "number", min: 0, defaultValue: 0, section: "Late Login" },
  { key: "early_exit_max_grace_mins", label: "Early Exit Max Grace (mins)", type: "number", min: 0, defaultValue: 0, section: "Grace & Leave" },
  { key: "short_leave_max_mins", label: "Short Leave Max (mins)", type: "number", min: 0, defaultValue: 0, section: "Grace & Leave" },
  { key: "monthly_grace_instance_limit", label: "Monthly Grace Instance Limit", type: "number", min: 0, defaultValue: 0, section: "Grace & Leave" },
  { key: "half_day_min_work_mins", label: "Half-Day Min Work (mins)", type: "number", min: 1, defaultValue: 240, section: "Day Thresholds" },
  { key: "half_day_min_mins", label: "Half-Day Min (mins)", type: "number", min: 1, defaultValue: 240, section: "Day Thresholds" },
  { key: "half_day_max_mins", label: "Half-Day Max (mins)", type: "number", min: 1, defaultValue: 360, section: "Day Thresholds" },
  { key: "full_day_min_mins", label: "Full-Day Min (mins)", type: "number", min: 1, defaultValue: 480, section: "Day Thresholds" },
  { key: "lop_deduction_unit", label: "LOP Deduction Unit", type: "number", min: 0, max: 9.99, defaultValue: 1, section: "LOP & Overtime" },
  { key: "ot_enabled", label: "Overtime Enabled", type: "boolean", defaultValue: false, section: "LOP & Overtime" },
  {
    key: "ot_min_mins",
    label: "OT Minimum (mins)",
    type: "number",
    min: 1,
    section: "LOP & Overtime",
    disabledWhen: { field: "ot_enabled", equals: false },
  },
  { key: "max_regularizations_month", label: "Max Regularizations / Month", type: "number", min: 0, defaultValue: 0, section: "Regularization" },
];

export const attendancePolicyListColumns: Array<string | MasterTableColumnConfig> = [
  { key: "name", label: "Policy Name" },
  { key: "version", label: "Version" },
  { key: "is_current", label: "Current", render: "boolean" },
  { key: "employment_type_label", label: "Employment Type", altKeys: ["employment_type"] },
  { key: "late_login_grace_mins", label: "Late Grace (mins)" },
  { key: "full_day_min_mins", label: "Full-Day Min" },
  { key: "ot_enabled", label: "OT", render: "boolean" },
  { key: "is_active", label: "Active", render: "status" },
];

export const attendanceCycleFormFields: MasterFieldConfig[] = [
  { key: "name", label: "Cycle Name", type: "text", required: true, placeholder: "e.g. Monthly Cycle", section: "Basic Details" },
  {
    key: "cycle_start_day",
    label: "Cycle Start Day (1–28)",
    type: "number",
    required: true,
    min: 1,
    max: 28,
    defaultValue: 1,
    section: "Basic Details",
  },
  { key: "is_default", label: "Default Cycle", type: "boolean", defaultValue: false, section: "Status" },
  { key: "is_active", label: "Active", type: "boolean", defaultValue: true, section: "Status" },
];

export const attendanceCycleListColumns: Array<string | MasterTableColumnConfig> = [
  { key: "name", label: "Cycle Name" },
  { key: "cycle_start_day", label: "Start Day" },
  { key: "is_default", label: "Default", render: "boolean" },
  { key: "is_active", label: "Active", render: "status" },
];

export const attendanceCompanyConfigFormFields: MasterFieldConfig[] = [
  { key: "timezone", label: "Timezone", type: "text", required: true, placeholder: "Asia/Kolkata", section: "Company Defaults" },
  {
    key: "fiscal_year_start",
    label: "Fiscal Year Start",
    type: "select",
    required: true,
    options: FISCAL_MONTH_OPTIONS,
    defaultValue: "4",
    section: "Company Defaults",
  },
  {
    key: "week_start_day",
    label: "Week Starts On",
    type: "select",
    required: true,
    options: WEEK_START_OPTIONS,
    defaultValue: "1",
    section: "Company Defaults",
  },
  {
    key: "default_policy",
    label: "Default Policy",
    type: "select",
    relationMaster: "AttendancePolicy",
    relationQuery: { is_current: "true" },
    section: "Company Defaults",
  },
  {
    key: "default_cycle",
    label: "Default Cycle",
    type: "select",
    relationMaster: "AttendanceCycle",
    section: "Company Defaults",
  },
  {
    key: "default_shift",
    label: "Default Shift",
    type: "select",
    relationMaster: "AttendanceShiftDefinition",
    section: "Company Defaults",
  },
  { key: "geofence_required", label: "Geofence Required", type: "boolean", defaultValue: false, section: "Company Defaults" },
  { key: "is_active", label: "Active", type: "boolean", defaultValue: true, section: "Status" },
];

export const attendanceCycleMasterConfig = {
  key: "attendance_cycle",
  apiName: "AttendanceCycle",
  label: "Attendance Cycles",
  category: "attendance",
  formFields: attendanceCycleFormFields,
  listColumns: attendanceCycleListColumns,
  validationSchema: attendanceCycleValidationSchema,
  searchPlaceholder: "Search by cycle name",
  defaultValues: {
    cycle_start_day: 1,
    is_default: false,
    is_active: true,
  },
};

export const attendancePolicyMasterOverrides = {
  label: "Attendance Policy Setup",
  customView: "attendanceSetup" as const,
  validationSchema: attendancePolicyValidationSchema,
  formFields: attendancePolicyFormFields,
  listColumns: attendancePolicyListColumns,
  searchPlaceholder: "Search by policy name",
  formBehaviors: [
    {
      when: { field: "ot_enabled", equals: false },
      set: { ot_min_mins: undefined },
    },
  ],
  defaultValues: {
    version: 1,
    is_current: true,
    is_active: true,
    late_login_cycle_limit: 3,
    late_login_grace_mins: 0,
    late_login_max_grace_mins: 0,
    early_exit_max_grace_mins: 0,
    short_leave_max_mins: 0,
    monthly_grace_instance_limit: 0,
    half_day_min_work_mins: 240,
    half_day_min_mins: 240,
    half_day_max_mins: 360,
    full_day_min_mins: 480,
    lop_deduction_unit: 1,
    ot_enabled: false,
    max_regularizations_month: 0,
  },
};

export const attendanceCompanyConfigMasterConfig = {
  key: "attendance_company_config",
  apiName: "AttendanceCompanyConfig",
  label: "Company Attendance Defaults",
  category: "attendance",
  formFields: attendanceCompanyConfigFormFields,
  validationSchema: attendanceCompanyConfigValidationSchema,
  defaultValues: {
    timezone: "Asia/Kolkata",
    fiscal_year_start: "4",
    week_start_day: "1",
    geofence_required: false,
    is_active: true,
  },
};

const employeeAttendanceConfigSharedFields: MasterFieldConfig[] = [
  {
    key: "policy",
    label: "Attendance Policy",
    type: "select",
    required: true,
    relationMaster: "AttendancePolicy",
    relationQuery: { is_current: "true" },
    section: "Assignment",
  },
  {
    key: "shift",
    label: "Shift",
    type: "select",
    required: true,
    relationMaster: "AttendanceShiftDefinition",
    section: "Assignment",
  },
  {
    key: "cycle",
    label: "Attendance Cycle",
    type: "select",
    required: true,
    relationMaster: "AttendanceCycle",
    section: "Assignment",
  },
  { key: "effective_from", label: "Effective From", type: "date", required: true, section: "Validity" },
  { key: "effective_to", label: "Effective To", type: "date", section: "Validity" },
  { key: "is_active", label: "Active", type: "boolean", defaultValue: true, section: "Status" },
];

export const employeeAttendanceConfigCreateFields: MasterFieldConfig[] = [
  {
    key: "employees",
    label: "Employees",
    type: "multiselect",
    required: true,
    relationMaster: "AttendanceEmployeeOption",
    section: "Employees",
    placeholder: "Select one or more employees",
  },
  ...employeeAttendanceConfigSharedFields,
];

export const employeeAttendanceConfigEditFields: MasterFieldConfig[] = [
  {
    key: "employee",
    label: "Employee",
    type: "select",
    relationMaster: "AttendanceEmployeeOption",
    readOnly: true,
    section: "Employees",
  },
  ...employeeAttendanceConfigSharedFields,
];

export const employeeAttendanceConfigListColumns: Array<string | MasterTableColumnConfig> = [
  { key: "employee_code", label: "Employee Code" },
  { key: "employee_name", label: "Employee Name" },
  { key: "policy_name", label: "Policy", altKeys: ["policy"] },
  { key: "shift_name", label: "Shift", altKeys: ["shift"] },
  { key: "cycle_name", label: "Cycle", altKeys: ["cycle"] },
  { key: "effective_from", label: "Effective From" },
  { key: "effective_to", label: "Effective To" },
  { key: "is_active", label: "Active", render: "status" },
];

export const employeeAttendanceConfigMasterConfig = {
  key: "employee_attendance_config",
  apiName: "EmployeeAttendanceConfig",
  label: "Employee Attendance Configuration",
  category: "attendance",
  formFields: employeeAttendanceConfigCreateFields,
  listColumns: employeeAttendanceConfigListColumns,
  validationSchema: employeeAttendanceConfigValidationSchema,
  searchPlaceholder: "Search by employee, policy, shift, or cycle",
  defaultValues: {
    employees: [],
    is_active: true,
  },
};
