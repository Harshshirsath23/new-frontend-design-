export const PERSON_NAME_RE = /^[A-Za-z][A-Za-z\s.'-]*$/;
export const PERSON_NAME_MIN_LENGTH = 2;

export function sanitizePersonNameInput(value: string, maxLength = 100): string {
  return value.replace(/[^A-Za-z\s.'-]/g, "").replace(/\s{2,}/g, " ").slice(0, maxLength);
}

export function validatePersonName(
  value: string,
  required = false,
  fieldLabel = "Name",
): string | undefined {
  const trimmed = String(value ?? "").trim();
  if (!trimmed) {
    return required ? "This field is required" : undefined;
  }
  if (trimmed.length < PERSON_NAME_MIN_LENGTH) {
    return `${fieldLabel} must be at least ${PERSON_NAME_MIN_LENGTH} characters.`;
  }
  if (!PERSON_NAME_RE.test(trimmed)) {
    return "Only alphabets, spaces, dot, apostrophe, or hyphen are allowed.";
  }
  return undefined;
}
