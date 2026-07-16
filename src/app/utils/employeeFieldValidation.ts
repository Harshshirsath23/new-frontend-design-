import { validatePersonName } from "./personNameValidation";

export const ALPHANUMERIC_RE = /^[A-Za-z0-9]+$/;
export const ALPHANUMERIC_SPACE_RE = /^[A-Za-z0-9\s]+$/;
export const REMARKS_TEXT_RE = /^[A-Za-z\s.,'-]+$/;

export function sanitizeEmployeeCode(value: string, maxLength = 30): string {
  return value.replace(/[^A-Za-z0-9]/g, "").toUpperCase().slice(0, maxLength);
}

export function sanitizeAlphanumericSpaces(value: string, maxLength = 150): string {
  return value.replace(/[^A-Za-z0-9\s]/g, "").replace(/\s{2,}/g, " ").slice(0, maxLength);
}

export function sanitizeAlphanumeric(value: string, maxLength = 50): string {
  return value.replace(/[^A-Za-z0-9]/g, "").slice(0, maxLength);
}

export function sanitizeIntegerInput(value: string, maxLength = 3): string {
  return value.replace(/\D/g, "").slice(0, maxLength);
}

export function sanitizeRemarksInput(value: string, maxLength = 150): string {
  return value.replace(/[^A-Za-z\s.,'-]/g, "").slice(0, maxLength);
}

export function validateEmployeeCode(value: string, required = true): string | undefined {
  const trimmed = String(value ?? "").trim();
  if (!trimmed) {
    return required ? "This field is required" : undefined;
  }
  if (!ALPHANUMERIC_RE.test(trimmed)) {
    return "Employee number must contain only letters and numbers (no special characters).";
  }
  return undefined;
}

export function validateSpouseName(value: string): string | undefined {
  const trimmed = String(value ?? "").trim();
  if (!trimmed) return undefined;
  return validatePersonName(trimmed, false, "Spouse name");
}

export function validateHeight(value: string, required = false): string | undefined {
  const trimmed = String(value ?? "").trim();
  if (!trimmed) {
    return required ? "This field is required" : undefined;
  }
  if (!/^\d+$/.test(trimmed)) {
    return "Height must be a whole number (digits only).";
  }
  const num = Number(trimmed);
  if (num <= 0) {
    return "Height must be greater than 0.";
  }
  if (num > 300) {
    return "Height must be ≤ 300 cm.";
  }
  return undefined;
}

export function validateWeight(value: string, required = false): string | undefined {
  const trimmed = String(value ?? "").trim();
  if (!trimmed) {
    return required ? "This field is required" : undefined;
  }
  if (!/^\d+$/.test(trimmed)) {
    return "Weight must be a whole number (digits only).";
  }
  const num = Number(trimmed);
  if (num <= 0) {
    return "Weight must be greater than 0.";
  }
  if (num > 200) {
    return "Weight must be ≤ 200 kg.";
  }
  return undefined;
}

export function validateAgencyName(value: string): string | undefined {
  const trimmed = String(value ?? "").trim();
  if (!trimmed) return undefined;
  if (!ALPHANUMERIC_SPACE_RE.test(trimmed)) {
    return "Agency name must contain only letters, numbers, and spaces.";
  }
  return undefined;
}

export function validateReferenceNumber(value: string): string | undefined {
  const trimmed = String(value ?? "").trim();
  if (!trimmed) return undefined;
  if (!ALPHANUMERIC_RE.test(trimmed)) {
    return "Reference number must be alphanumeric only.";
  }
  return undefined;
}

export function validateRemarksText(value: string, fieldLabel = "Remarks"): string | undefined {
  const trimmed = String(value ?? "").trim();
  if (!trimmed) return undefined;
  if (!REMARKS_TEXT_RE.test(trimmed)) {
    return `${fieldLabel} must contain only letters, spaces, and basic punctuation.`;
  }
  return undefined;
}

export function validateAssetName(value: string, required = false): string | undefined {
  const trimmed = String(value ?? "").trim();
  if (!trimmed) {
    return required ? "This field is required" : undefined;
  }
  if (!ALPHANUMERIC_SPACE_RE.test(trimmed)) {
    return "Asset name must contain only letters, numbers, and spaces.";
  }
  return undefined;
}

export function validateAssetId(value: string, required = false): string | undefined {
  const trimmed = String(value ?? "").trim();
  if (!trimmed) {
    return required ? "This field is required" : undefined;
  }
  if (!ALPHANUMERIC_RE.test(trimmed)) {
    return "Asset ID must be alphanumeric only (no special characters).";
  }
  return undefined;
}

/** Optional-field validation for bulk import rows (display column headers). */
export function validateBulkImportFields(
  row: Record<string, unknown>,
  rowNum: number,
): string[] {
  const errors: string[] = [];
  const push = (msg: string | undefined) => {
    if (msg) errors.push(`Row ${rowNum}: ${msg}`);
  };
  const cell = (header: string) => String(row[header] ?? "").trim();

  push(validateEmployeeCode(cell("Employee No"), true));
  push(validateSpouseName(cell("Spouse Name")));
  push(validateHeight(cell("Height")));
  push(validateWeight(cell("Weight")));
  push(validateAgencyName(cell("Agency Name")));
  push(validateReferenceNumber(cell("Reference Number")));
  push(validateRemarksText(cell("Remarks"), "Remarks"));

  const assetName = cell("Asset Name");
  const assetId = cell("Asset ID");
  if (assetName || assetId) {
    push(validateAssetName(assetName, true));
    push(validateAssetId(assetId, true));
    if (assetName && !assetId) {
      push("Asset ID is required when Asset Name is provided.");
    }
    if (assetId && !assetName) {
      push("Asset Name is required when Asset ID is provided.");
    }
  }
  push(validateRemarksText(cell("Asset Remarks"), "Asset Remarks"));

  return errors;
}
