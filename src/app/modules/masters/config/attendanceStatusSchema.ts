import { z } from "zod";

export const attendanceStatusValidationSchema = z.object({
  code: z.preprocess(
    (value) => (value === "" || value === null || value === undefined ? "" : String(value).trim().toUpperCase()),
    z
      .string()
      .min(1, "Attendance Status Code is required")
      .regex(/^[A-Z0-9_]+$/, "Code may contain only letters, numbers, and underscore."),
  ),
  label: z.preprocess(
    (value) => (value === "" || value === null || value === undefined ? "" : String(value).trim()),
    z
      .string()
      .min(1, "Attendance Status Name is required")
      .regex(/^[A-Za-z0-9 ]+$/, "Label may contain only letters, numbers, and spaces."),
  ),
  is_paid: z.boolean().optional(),
  counts_as_present: z.boolean().optional(),
  requires_regularization: z.boolean().optional(),
  display_order: z.preprocess(
    (value) => (value === "" || value === null || value === undefined ? undefined : Number(value)),
    z.number().int().positive("Display Order must be a positive integer."),
  ),
  is_active: z.boolean().optional(),
});
