import { z } from "zod";

const optionalNumber = z.coerce.number().optional();

export const leaveTypeValidationSchema = z.object({
  code: z.string().trim().min(1, "Code is required"),
  name: z.string().trim().min(1, "Name is required"),
  description: z.string().optional(),
  is_active: z.boolean().optional(),
});

export const leavePolicyValidationSchema = z
  .object({
    code: z.string().trim().min(1, "Code is required"),
    name: z.string().trim().min(1, "Name is required"),
    description: z.string().optional(),
    effective_from: z.string().trim().min(1, "Effective from is required"),
    effective_to: z.string().optional(),
    location_scope: z.string().optional(),
    city: z.string().optional(),
    state: z.string().optional(),
    country: z.string().optional(),
    version: z.string().optional(),
    is_active: z.boolean().optional(),
    created_at: z.string().optional(),
    updated_at: z.string().optional(),
    created_by: z.string().optional(),
    updated_by: z.string().optional(),
  })
  .superRefine((data, ctx) => {
    const scope = String(data.location_scope || "GLOBAL").toUpperCase();
    if (scope === "CITY" && !data.city?.trim()) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "City is required", path: ["city"] });
    }
    if (scope === "STATE" && !data.state?.trim()) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "State is required", path: ["state"] });
    }
    if (scope === "COUNTRY" && !data.country?.trim()) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Country is required", path: ["country"] });
    }
  });

export const leavePolicyRuleValidationSchema = z
  .object({
    policy: z.string().trim().min(1, "Policy is required"),
    leave_type: z.string().trim().min(1, "Leave type is required"),
    probation_restricted: z.boolean().optional(),
    notice_period_restricted: z.boolean().optional(),
    grade: z.string().optional(),
    employee_type: z.string().optional(),
    max_days_per_year: optionalNumber,
    carry_forward_enabled: z.boolean().optional(),
    max_carry_forward_days: optionalNumber,
    encashable: z.boolean().optional(),
    max_encashable_days: optionalNumber,
    requires_attachment: z.boolean().optional(),
    applicable_gender: z.string().optional(),
    has_expiry: z.boolean().optional(),
    expiry_days: optionalNumber,
    is_paid: z.boolean().optional(),
    backdate_allowed_days: optionalNumber,
    future_apply_cap_days: optionalNumber,
    leave_year_type: z.string().optional(),
    accrual_enabled: z.boolean().optional(),
    accrual_method: z.string().optional(),
    accrual_frequency: z.string().optional(),
    annual_entitlement_days: z.coerce.number().min(0).optional(),
    accrual_min_unit: z.coerce.number().min(0.01).optional(),
    joiner_proration_strategy: z.string().optional(),
    accrual_proration_basis: z.string().optional(),
    rounding_rule: z.string().optional(),
  })
  .superRefine((data, ctx) => {
    if (
      data.carry_forward_enabled &&
      (data.max_carry_forward_days === undefined || Number.isNaN(data.max_carry_forward_days))
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Max carry forward days is required",
        path: ["max_carry_forward_days"],
      });
    }
    if (
      data.encashable &&
      (data.max_encashable_days === undefined || Number.isNaN(data.max_encashable_days))
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Max encashable days is required",
        path: ["max_encashable_days"],
      });
    }
    if (data.has_expiry && (!data.expiry_days || data.expiry_days < 1)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Expiry days is required when expiry is enabled", path: ["expiry_days"] });
    }
  });

export const accrualScheduleValidationSchema = z
  .object({
    policy_rule: z.string().trim().min(1, "Policy rule is required"),
    run_day_of_month: z.coerce.number().min(1, "Run day must be at least 1").max(31, "Run day cannot exceed 31"),
    run_month: z.string().optional(),
    is_active: z.boolean().optional(),
    version: z.string().optional(),
    created_at: z.string().optional(),
    updated_at: z.string().optional(),
    accrual_frequency: z.string().optional(),
    joiner_proration_strategy: z.string().optional(),
    rounding_rule: z.string().optional(),
  })
  .superRefine((data, ctx) => {
    const freq = data.accrual_frequency;
    if ((freq === "QUARTERLY" || freq === "ANNUAL") && !data.run_month?.trim()) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Run month is required for this frequency", path: ["run_month"] });
    }
  });

export const leaveEncashmentPolicyValidationSchema = z.object({
  leave_type: z.string().trim().min(1, "Leave type is required"),
  formula_basis: z.string().trim().min(1, "Formula basis is required"),
  working_days_divisor: z.coerce.number().min(1).default(26),
  max_encashable_days_per_year: z.coerce.number().min(0).optional(),
  min_balance_to_retain: z.coerce.number().min(0).optional(),
  payout_timing: z.string().optional(),
  tax_treatment: z.string().optional(),
  is_active: z.boolean().optional(),
});

export const leaveReasonValidationSchema = z.object({
  module: z.string().trim().min(1, "Module is required"),
  code: z.string().trim().min(1, "Code is required"),
  label: z.string().trim().min(1, "Label is required"),
  is_active: z.boolean().optional(),
});

export const calendarPeriodValidationSchema = z
  .object({
    period_type: z.string().trim().min(1, "Period type is required"),
    year_start_month: z.string().trim().min(1, "Year start month is required"),
    year_start_day: z.coerce.number().min(1).max(31),
    cf_reset_date: z.string().optional(),
    accrual_start_month: z.string().optional(),
    encashment_cycle: z.string().optional(),
    is_active: z.boolean().optional(),
    version: z.string().optional(),
    created_at: z.string().optional(),
    updated_at: z.string().optional(),
  })
  .superRefine((data, ctx) => {
    const month = Number(data.year_start_month);
    const day = Number(data.year_start_day);
    const maxDays = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1];
    if (!month || month < 1 || month > 12) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Invalid month", path: ["year_start_month"] });
      return;
    }
    if (!maxDays || day > maxDays) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `Day must be between 1 and ${maxDays} for selected month`,
        path: ["year_start_day"],
      });
    }
  });

