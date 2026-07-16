export type FacilityOption = { value: string; label: string };

export const YES_NO_FACILITY_OPTIONS: FacilityOption[] = [
  { value: "YES", label: "Yes" },
  { value: "NO", label: "No" },
];

export const PICKUP_DROP_FACILITY_OPTIONS: FacilityOption[] = [
  { value: "PICKUP", label: "Pickup" },
  { value: "DROP", label: "Drop" },
  { value: "BOTH", label: "Both" },
];

export function facilityOptionLabel(
  options: FacilityOption[],
  value?: string | null,
): string {
  if (!value) return "—";
  const normalized = String(value).trim();
  const match = options.find(
    (option) =>
      option.value === normalized ||
      option.label.toLowerCase() === normalized.toLowerCase(),
  );
  return match?.label ?? normalized;
}

export function withFacilityOption(
  options: FacilityOption[],
  value?: string | null,
): FacilityOption[] {
  if (!value) return options;
  const normalized = String(value).trim();
  if (
    options.some(
      (option) =>
        option.value === normalized ||
        option.label.toLowerCase() === normalized.toLowerCase(),
    )
  ) {
    return options;
  }
  return [{ value: normalized, label: normalized }, ...options];
}

export function resolveFacilityValue(
  options: FacilityOption[],
  value?: string | null,
): string {
  if (!value) return "";
  const normalized = String(value).trim();
  if (options.some((option) => option.value === normalized)) return normalized;
  const byLabel = options.find(
    (option) => option.label.toLowerCase() === normalized.toLowerCase(),
  );
  return byLabel?.value ?? normalized;
}
