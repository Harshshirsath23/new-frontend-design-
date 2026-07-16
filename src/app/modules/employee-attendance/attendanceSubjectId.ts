const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/** Only a real employee UUID may be sent as `employee_id`; codes break self-service APIs. */
export function isAttendanceSubjectUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID_RE.test(value.trim());
}

export function resolveAttendanceSubjectId(
  employeeId?: string | number | null,
): string | undefined {
  if (employeeId == null || employeeId === '') return undefined;
  const normalized = String(employeeId).trim();
  return isAttendanceSubjectUuid(normalized) ? normalized : undefined;
}
