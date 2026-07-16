import { z } from "zod";

export const attendanceSchemeValidationSchema = z.object({
  code: z.preprocess(
    (value) => (value === "" || value === null || value === undefined ? "" : String(value).trim().toUpperCase()),
    z.string().min(1, "Code is required"),
  ),
  name: z.preprocess(
    (value) => (value === "" || value === null || value === undefined ? "" : String(value).trim()),
    z.string().min(1, "Name is required"),
  ),
  attendance_policy_id: z.preprocess(
    (value) => (value === "" || value === null || value === undefined ? "" : String(value).trim()),
    z.string().min(1, "Attendance Policy is required"),
  ),
  is_active: z.boolean().optional(),
});
