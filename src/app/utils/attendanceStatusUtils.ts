import { AttendanceStatusMaster } from "../modules/attendance/apiTypes";

/**
 * Returns the Tailwind CSS classes for an attendance status based on its flags.
 */
export function resolveStatusColor(item: Partial<AttendanceStatusMaster>): string {
  // Return a consistent neutral style for all normal statuses as requested
  // This keeps the UI clean and uncluttered.
  return "bg-white text-slate-700 border-slate-200 hover:bg-slate-50 dark:bg-slate-900 dark:text-slate-300 dark:border-slate-800 dark:hover:bg-slate-800";
}

/**
 * Returns a CSS class name for a "dot" indicator based on status flags.
 */
export function resolveStatusDotClass(item: Partial<AttendanceStatusMaster>): string {
  if (item.is_present_equivalent) return "attendance-dot-present";
  if (item.counts_as_leave) return "attendance-dot-holiday"; // Blue dot
  if (item.is_paid === false && !item.is_present_equivalent && !item.counts_as_leave) return "attendance-dot-absent";
  return "attendance-dot-weekoff";
}

/**
 * Maps the status to a specific legacy color name if required by legacy components.
 */
export function resolveLegacyStatusColor(item: Partial<AttendanceStatusMaster>): string {
  if (item.is_present_equivalent) return "attendance-status-present";
  if (item.counts_as_leave) return "attendance-status-leave";
  if (item.is_paid === false && !item.is_present_equivalent && !item.counts_as_leave) return "attendance-status-absent";
  // Fallbacks for amber/slate
  const normalized = (item.label || "").toUpperCase();
  if (normalized.includes("HOLIDAY")) return "attendance-status-holiday";
  if (normalized.includes("HALF DAY")) return "attendance-status-halfday";
  return "attendance-status-weekoff";
}

/**
 * Matrix shortcut shown in cells — uses the master code (e.g. P, A, WO).
 * The master label/name is the human-readable meaning (e.g. Present).
 */
export function resolveStatusAbbr(item: AttendanceStatusMaster, _existingAbbrs?: Set<string>): string {
  return item.code.trim().toUpperCase();
}

/** Legacy grid/import shortcuts that may differ from current master codes. */
export const LEGACY_STATUS_ALIASES: Record<string, string[]> = {
  PRESENT: ["P"],
  ABSENT: ["A"],
  LEAVE: ["L"],
  HOLIDAY: ["H", "HO"],
  WEEK_OFF: ["WO"],
  HALF_DAY: ["HD"],
  MISSING_RECORD: ["MR", "NC"],
  IN_PROGRESS: ["I"],
};

export const DEFAULT_MATRIX_STATUS_COLOR =
  "bg-white text-slate-700 border-slate-200 hover:bg-slate-50 dark:bg-slate-900 dark:text-slate-300 dark:border-slate-800 dark:hover:bg-slate-800";

export function createMissingRecordFallback(): AttendanceStatusMaster & {
  abbr: string;
  colorClass: string;
  legacyColorClass: string;
  dotClass: string;
} {
  return {
    id: "mr-fallback",
    code: "MR",
    label: "Missing Record",
    display_order: 999,
    is_active: true,
    is_present_equivalent: false,
    counts_as_leave: false,
    is_paid: false,
    abbr: "MR",
    colorClass: DEFAULT_MATRIX_STATUS_COLOR,
    legacyColorClass: "attendance-status-absent",
    dotClass: "attendance-dot-absent",
  };
}

type StatusWithAbbr = AttendanceStatusMaster & { abbr: string };

function activeMatrixStatuses(statuses: StatusWithAbbr[]) {
  return statuses.filter((s) => s.is_active !== false && s.code !== "MISSING_RECORD" && s.abbr);
}

/**
 * Exact abbreviation match for matrix keyboard entry (e.g. "p" → "P", "lop" → "LOP").
 */
export function resolveMatrixKeyboardStatus(
  typedKey: string,
  statuses: StatusWithAbbr[],
): string | null {
  const normalized = typedKey.trim().toLowerCase();
  if (!normalized) return null;
  const match = activeMatrixStatuses(statuses).find(
    (s) => s.abbr.toLowerCase() === normalized,
  );
  return match?.abbr ?? null;
}

/**
 * True when typedKey is a prefix of at least one active status abbreviation.
 */
export function isMatrixKeyboardPrefix(typedKey: string, statuses: StatusWithAbbr[]): boolean {
  const normalized = typedKey.trim().toLowerCase();
  if (!normalized) return false;
  return activeMatrixStatuses(statuses).some((s) =>
    s.abbr.toLowerCase().startsWith(normalized),
  );
}

/**
 * Whether appending key to the current buffer can still resolve to a status.
 */
export function canAppendMatrixKeyboardKey(
  current: string,
  key: string,
  statuses: StatusWithAbbr[],
): boolean {
  const next = `${current}${key}`.toLowerCase();
  return isMatrixKeyboardPrefix(next, statuses);
}

/**
 * Whether Tab should commit the current buffer (exact match, not a prefix of a longer code).
 */
export function canMatrixKeyboardApplyOnTab(
  typedKey: string,
  statuses: StatusWithAbbr[],
): boolean {
  const abbr = resolveMatrixKeyboardStatus(typedKey, statuses);
  if (!abbr) return false;
  const normalized = typedKey.trim().toLowerCase();
  const hasLongerMatch = activeMatrixStatuses(statuses).some(
    (s) =>
      s.abbr.toLowerCase().startsWith(normalized) &&
      s.abbr.toLowerCase().length > normalized.length,
  );
  return !hasLongerMatch;
}

/**
 * Builds a collision-free shortcut map mapping single character keys to status codes.
 */
export function buildShortcutMap(statuses: StatusWithAbbr[]): Record<string, string> {
  const proposals: Record<string, string[]> = {};
  
  for (const status of statuses) {
    if (!status.abbr) continue;
    const key = status.abbr.charAt(0).toLowerCase();
    if (!proposals[key]) proposals[key] = [];
    proposals[key].push(status.code);
  }

  const shortcuts: Record<string, string> = {};
  for (const [key, codes] of Object.entries(proposals)) {
    // Only assign if there is exactly one proposal (no collision)
    if (codes.length === 1) {
      shortcuts[key] = codes[0];
    }
  }
  
  return shortcuts;
}
