import { z } from "zod";

const optionalNumber = (min?: number, max?: number) => {
  let base = z.coerce.number();
  if (min !== undefined) base = base.min(min);
  if (max !== undefined) base = base.max(max);
  return z.preprocess(
    (value) => (value === "" || value === null || value === undefined ? undefined : value),
    base,
  );
};

const requiredNumber = (min?: number, max?: number) => {
  let base = z.coerce.number();
  if (min !== undefined) base = base.min(min);
  if (max !== undefined) base = base.max(max);
  return z.preprocess(
    (value) => (value === "" || value === null || value === undefined ? undefined : value),
    base,
  );
};

export const attendancePolicyValidationSchema = z
  .object({
    name: z.preprocess(
      (value) => (value === "" || value === null || value === undefined ? "" : String(value).trim()),
      z.string().min(1, "Policy name is required"),
    ),
    version: requiredNumber(1).optional(),
    is_current: z.boolean().optional(),
    employment_type: z.preprocess(
      (value) => (value === "" || value === null || value === undefined ? undefined : value),
      z.string().optional(),
    ),
    late_login_cycle_limit: requiredNumber(0).optional(),
    late_login_grace_mins: requiredNumber(0).optional(),
    late_login_max_grace_mins: requiredNumber(0).optional(),
    early_exit_max_grace_mins: requiredNumber(0).optional(),
    short_leave_max_mins: requiredNumber(0).optional(),
    monthly_grace_instance_limit: requiredNumber(0).optional(),
    half_day_min_work_mins: requiredNumber(1).optional(),
    half_day_min_mins: requiredNumber(1).optional(),
    half_day_max_mins: requiredNumber(1).optional(),
    full_day_min_mins: requiredNumber(1).optional(),
    lop_deduction_unit: optionalNumber(0, 9.99).optional(),
    ot_enabled: z.boolean().optional(),
    ot_min_mins: optionalNumber(1).optional(),
    max_regularizations_month: requiredNumber(0).optional(),
    is_active: z.boolean().optional(),
  })
  .superRefine((data, ctx) => {
    const lateGrace = Number(data.late_login_grace_mins ?? 0);
    const maxLateGrace = Number(data.late_login_max_grace_mins ?? 0);
    const halfDayMin = Number(data.half_day_min_mins ?? 240);
    const halfDayMax = Number(data.half_day_max_mins ?? 360);
    const fullDayMin = Number(data.full_day_min_mins ?? 480);
    const otEnabled = Boolean(data.ot_enabled);

    if (maxLateGrace > 0 && lateGrace > 0 && maxLateGrace < lateGrace) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["late_login_max_grace_mins"],
        message: "Max grace minutes must be greater than or equal to grace minutes.",
      });
    }

    if (halfDayMin > halfDayMax) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["half_day_max_mins"],
        message: "Half-day max minutes must be greater than half-day min minutes.",
      });
    }

    if (halfDayMax >= fullDayMin) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["full_day_min_mins"],
        message: "Full-day min minutes must be greater than half-day max minutes.",
      });
    }

    if (otEnabled && !data.ot_min_mins) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["ot_min_mins"],
        message: "OT minimum minutes is required when OT is enabled.",
      });
    }
  });

export const attendanceCycleValidationSchema = z.object({
  name: z.preprocess(
    (value) => (value === "" || value === null || value === undefined ? "" : String(value).trim()),
    z.string().min(1, "Cycle name is required"),
  ),
  cycle_start_day: z.preprocess(
    (value) => (value === "" || value === null || value === undefined ? undefined : value),
    z.coerce.number().min(1, "Start day must be between 1 and 28").max(28, "Start day must be between 1 and 28"),
  ),
  is_default: z.boolean().optional(),
  is_active: z.boolean().optional(),
});

export const attendanceCompanyConfigValidationSchema = z.object({
  timezone: z.preprocess(
    (value) => (value === "" || value === null || value === undefined ? "" : String(value).trim()),
    z.string().min(1, "Timezone is required"),
  ),
  fiscal_year_start: z.preprocess(
    (value) => (value === "" || value === null || value === undefined ? undefined : value),
    z.coerce.number().min(1).max(12),
  ),
  week_start_day: z.preprocess(
    (value) => (value === "" || value === null || value === undefined ? undefined : value),
    z.coerce.number().min(0).max(6),
  ),
  default_policy: z.preprocess(
    (value) => (value === "" || value === null || value === undefined ? undefined : value),
    z.string().optional(),
  ),
  default_cycle: z.preprocess(
    (value) => (value === "" || value === null || value === undefined ? undefined : value),
    z.string().optional(),
  ),
  default_shift: z.preprocess(
    (value) => (value === "" || value === null || value === undefined ? undefined : value),
    z.string().optional(),
  ),
  geofence_required: z.boolean().optional(),
  is_active: z.boolean().optional(),
});

export const employeeAttendanceConfigValidationSchema = z
  .object({
    employees: z.array(z.string()).optional(),
    employee: z.preprocess(
      (value) => (value === "" || value === null || value === undefined ? undefined : value),
      z.string().optional(),
    ),
    policy: z.preprocess(
      (value) => (value === "" || value === null || value === undefined ? undefined : value),
      z.string().min(1, "Policy is required"),
    ),
    shift: z.preprocess(
      (value) => (value === "" || value === null || value === undefined ? undefined : value),
      z.string().min(1, "Shift is required"),
    ),
    cycle: z.preprocess(
      (value) => (value === "" || value === null || value === undefined ? undefined : value),
      z.string().min(1, "Cycle is required"),
    ),
    effective_from: z.string().min(1, "Effective from is required"),
    effective_to: z.preprocess(
      (value) => (value === "" || value === null || value === undefined ? undefined : value),
      z.string().optional(),
    ),
    is_active: z.boolean().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.effective_from && data.effective_to && data.effective_to < data.effective_from) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["effective_to"],
        message: "Effective to must be on or after effective from.",
      });
    }
  });

export const employeeAttendanceConfigCreateValidationSchema = employeeAttendanceConfigValidationSchema.superRefine(
  (data, ctx) => {
    if (!data.employees?.length) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["employees"],
        message: "Select at least one employee.",
      });
    }
  },
);
