export const LEAVE_TYPE_DEFAULTS = {
  color_code: "#3B82F6",
  is_active: true,
};

export const LEAVE_POLICY_DEFAULTS = {
  is_active: true,
  location_scope: "GLOBAL",
};

export const LEAVE_POLICY_RULE_DEFAULTS = {
  probation_restricted: false,
  notice_period_restricted: false,
  carry_forward_enabled: false,
  encashable: false,
  requires_attachment: false,
  has_expiry: false,
  is_paid: true,
  applicable_gender: "ALL",
  leave_year_type: "CALENDAR",
  accrual_enabled: false,
  accrual_method: "PERIODIC",
  accrual_min_unit: 0.5,
  joiner_proration_strategy: "DAY_PRORATED",
};

export const LEAVE_ENCASHMENT_POLICY_DEFAULTS = {
  working_days_divisor: 26,
  is_active: true,
};

export const LEAVE_REASON_DEFAULTS = {
  is_active: true,
};

export const CALENDAR_PERIOD_DEFAULTS = {
  period_type: "CALENDAR",
  year_start_month: "1",
  year_start_day: 1,
  is_active: true,
};

export const ACCRUAL_SCHEDULE_DEFAULTS = {
  run_day_of_month: 1,
  is_active: true,
};

export const SHORT_LEAVE_INSTANCE_DEFAULTS = {
  max_duration_minutes: 180,
  requires_return_time: false,
  requires_security_approval: false,
  is_active: true,
};

export const SHORT_LEAVE_POLICY_DEFAULTS = {
  monthly_cap: 3,
  allowed_instances: [] as string[],
  is_active: true,
};

export const OUT_DUTY_POLICY_DEFAULTS = {
  is_active: true,
};

export const CALENDAR_PERIOD_FORM_BEHAVIORS = [
  {
    when: { field: "period_type", equals: "CALENDAR" },
    set: { year_start_month: "1", year_start_day: 1 },
  },
] as const;
