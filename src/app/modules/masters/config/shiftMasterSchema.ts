import { z } from "zod";

const WEEKDAY_TO_CODE: Record<string, string> = {
  MONDAY: "MON",
  TUESDAY: "TUE",
  WEDNESDAY: "WED",
  THURSDAY: "THU",
  FRIDAY: "FRI",
  SATURDAY: "SAT",
  SUNDAY: "SUN",
};

const optionalNumber = (min?: number, max?: number) => {
  let base = z.coerce.number();
  if (min !== undefined) base = base.min(min);
  if (max !== undefined) base = base.max(max);
  return z.preprocess(
    (value) => (value === "" || value === null || value === undefined ? undefined : value),
    base.optional(),
  );
};

export const shiftMasterValidationSchema = z
  .object({
    code: z.preprocess((value) => value ?? "", z.string().trim().min(1, "Shift Code is required")),
    name: z.preprocess((value) => value ?? "", z.string().trim().min(1, "Shift Name is required")),
    shift_type: z.preprocess((value) => value ?? "", z.string().trim().min(1, "Shift Type is required")),
    start_time: z.preprocess((value) => value ?? "", z.string().trim().min(1, "Start Time is required")),
    end_time: z.preprocess((value) => value ?? "", z.string().trim().min(1, "End Time is required")),
    total_mins: z.preprocess(
      (value) => (value === "" || value === null ? undefined : value),
      z.coerce.number().min(60).max(1440),
    ),
    grace_mins: optionalNumber(0, 60),
    half_day_mins: optionalNumber(60, 720),
    full_day_mins: optionalNumber(120, 1440),
    ot_after_mins: optionalNumber(0, 1440),
    weekly_off_days: z.array(z.string()).optional(),
    half_day_enabled: z.boolean().optional(),
    half_day_day: z.preprocess(
      (value) => (value === "" || value === null ? undefined : value),
      z.string().optional(),
    ),
    half_day_session: z.preprocess(
      (value) => (value === "" || value === null ? undefined : value),
      z.string().optional(),
    ),
    is_active: z.boolean().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.half_day_mins !== undefined && data.full_day_mins !== undefined && data.half_day_mins >= data.full_day_mins) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["half_day_mins"],
        message: "Half-Day Minutes must be less than Full-Day Minutes.",
      });
    }
    if (data.full_day_mins !== undefined && data.full_day_mins > data.total_mins) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["full_day_mins"],
        message: "Full-Day Minutes cannot exceed Total Minutes.",
      });
    }
    if (!data.half_day_enabled) return;

    if (!data.half_day_day) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["half_day_day"],
        message: "Half-Day Day is required when half-day is enabled.",
      });
    }
    if (!data.half_day_session) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["half_day_session"],
        message: "Half-Day Session is required when half-day is enabled.",
      });
    }
    if (!data.half_day_day || !Array.isArray(data.weekly_off_days)) return;

    const halfCode = WEEKDAY_TO_CODE[data.half_day_day.toUpperCase()];
    if (halfCode && data.weekly_off_days.includes(halfCode)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["half_day_day"],
        message: "Half-Day day cannot be the same as Weekly Off day.",
      });
    }
  });
