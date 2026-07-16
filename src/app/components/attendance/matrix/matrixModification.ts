export type MatrixModificationType = "MATRIX_OVERRIDE" | "REGULARIZATION";

export interface MatrixCellModification {
  modification_type?: MatrixModificationType | null;
  original_status_code?: string | null;
  updated_status_code?: string | null;
  modified_by?: string | null;
  modified_on?: string | null;
}

export interface MatrixCellData extends MatrixCellModification {
  status: string;
  is_locked?: boolean;
  history?: unknown[];
}

/** Reference palette: Override = pale pink, Regularized = yellow/gold. */
export const MATRIX_MODIFICATION_STYLES = {
  MATRIX_OVERRIDE: {
    label: "Override",
    description: "Attendance manipulated manually from the matrix",
    cellClass: "bg-[#FFD1D1] text-rose-900 border-[#F5B8B8] ring-1 ring-rose-200 shadow-sm",
    legendClass: "bg-[#FFD1D1] text-rose-900 border-[#F5B8B8] shadow-sm",
  },
  REGULARIZATION: {
    label: "Regularized",
    description: "Attendance manipulated using the regularization feature",
    cellClass: "bg-[#FDE68A] text-amber-950 border-[#F59E0B] ring-1 ring-amber-200 shadow-sm",
    legendClass: "bg-[#FBBF24] text-amber-950 border-[#F59E0B] shadow-sm",
  },
} as const;

export function getModificationLabel(type?: MatrixModificationType | null): string | null {
  if (!type) return null;
  return MATRIX_MODIFICATION_STYLES[type]?.label ?? null;
}

/** Full cell styling when a modification type applies (replaces base status color). */
export function getMatrixModificationCellClasses(type?: MatrixModificationType | null): string {
  if (!type) return "";
  return MATRIX_MODIFICATION_STYLES[type]?.cellClass ?? "";
}

/** @deprecated Use getMatrixModificationCellClasses — kept for any ring-accent usage. */
export function getMatrixModificationClasses(type?: MatrixModificationType | null): string {
  return getMatrixModificationCellClasses(type);
}

export function formatMatrixStatusCode(code?: string | null): string {
  if (!code) return "—";
  return code.replace(/_/g, " ");
}

export function formatModifiedOn(value?: string | null): string {
  if (!value) return "—";
  try {
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return value;
    return d.toLocaleString(undefined, {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return value;
  }
}

export const MATRIX_MODIFICATION_LEGEND = (
  Object.entries(MATRIX_MODIFICATION_STYLES) as Array<
    [MatrixModificationType, (typeof MATRIX_MODIFICATION_STYLES)[MatrixModificationType]]
  >
).map(([type, style]) => ({
  type,
  label: style.label,
  description: style.description,
  previewClass: style.legendClass,
}));
