import type { BankAccount, Employee } from '../components/employees/mockData';
import { normalizeTaxRegimeId } from './employeeApiMappers';

export const PAN_RE = /^[A-Z]{5}[0-9]{4}[A-Z]$/;
export const IFSC_RE = /^[A-Z]{4}0[A-Z0-9]{6}$/;
export const ACCOUNT_RE = /^[0-9]{14,17}$/;
export const AADHAAR_RE = /^\d{12}$/;
export const UAN_RE = /^\d{12}$/;
export const ESIC_RE = /^\d{17}$/;
/** EPFO member account: ST/XXX/0000000/000/0000000 */
export const PF_RE = /^[A-Z]{2}\/[A-Z]{3}\/[0-9]{7}\/[0-9]{3}\/[0-9]{7}$/;
export const LIN_RE = /^[A-Z0-9/-]{6,30}$/;

export type BankRowFieldErrors = Partial<
  Record<'accountHolderName' | 'ifscCode' | 'bankName' | 'accountNumber' | 'accountType' | 'paymentType', string>
>;

export type BankStatutoryFieldErrors = Partial<
  Record<
    | 'panNumber'
    | 'aadhaarNumber'
    | 'taxRegimeId'
    | 'uanNumber'
    | 'pfNumber'
    | 'esiNumber'
    | 'linNumber',
    string
  >
>;

export class BankStatutoryApiError extends Error {
  fieldErrors: BankStatutoryFieldErrors;
  bankRowErrors: Record<number, BankRowFieldErrors>;

  constructor(
    message: string,
    fieldErrors: BankStatutoryFieldErrors = {},
    bankRowErrors: Record<number, BankRowFieldErrors> = {},
  ) {
    super(message);
    this.name = 'BankStatutoryApiError';
    this.fieldErrors = fieldErrors;
    this.bankRowErrors = bankRowErrors;
  }
}

function firstMessage(value: unknown): string | undefined {
  if (Array.isArray(value) && typeof value[0] === 'string') return value[0];
  if (typeof value === 'string' && value.trim()) return value;
  return undefined;
}

const STATUTORY_API_TO_UI: Record<string, keyof BankStatutoryFieldErrors> = {
  pan: 'panNumber',
  pan_number: 'panNumber',
  aadhaar_no: 'aadhaarNumber',
  aadhaar_number: 'aadhaarNumber',
  tax_regime: 'taxRegimeId',
  tax_regime_id: 'taxRegimeId',
  uan: 'uanNumber',
  uan_number: 'uanNumber',
  pf_account_no: 'pfNumber',
  pf_number: 'pfNumber',
  esic_no: 'esiNumber',
  esic_number: 'esiNumber',
  esi_number: 'esiNumber',
  lin_number: 'linNumber',
};

const BANK_API_TO_UI: Record<string, keyof BankRowFieldErrors> = {
  ifsc: 'ifscCode',
  ifsc_code: 'ifscCode',
  account_no: 'accountNumber',
  account_number: 'accountNumber',
  bank: 'bankName',
  bank_name: 'bankName',
  type: 'accountType',
  account_type: 'accountType',
  account_type_id: 'accountType',
  account_holder_name: 'accountHolderName',
  payment_type_id: 'paymentType',
};

function mapStatutoryBlock(
  block: Record<string, unknown>,
  target: BankStatutoryFieldErrors,
) {
  for (const [key, val] of Object.entries(block)) {
    const uiKey = STATUTORY_API_TO_UI[key];
    const msg = firstMessage(val);
    if (uiKey && msg) target[uiKey] = msg;
  }
}

function mapBankRowBlock(
  block: Record<string, unknown>,
  rowIndex: number,
  target: Record<number, BankRowFieldErrors>,
) {
  const row: BankRowFieldErrors = target[rowIndex] ?? {};
  for (const [key, val] of Object.entries(block)) {
    const uiKey = BANK_API_TO_UI[key];
    const msg = firstMessage(val);
    if (uiKey && msg) row[uiKey] = msg;
  }
  if (Object.keys(row).length) target[rowIndex] = row;
}

/** Parse DRF validation payloads for bank / statutory save. */
export function parseBankStatutoryApiError(err: unknown): BankStatutoryApiError {
  const fieldErrors: BankStatutoryFieldErrors = {};
  const bankRowErrors: Record<number, BankRowFieldErrors> = {};
  let message = 'Failed to save bank / statutory details.';

  const data =
    err && typeof err === 'object' && 'responseData' in err
      ? (err as { responseData?: unknown }).responseData
      : err && typeof err === 'object' && 'response' in err
        ? (err as { response?: { data?: unknown } }).response?.data
        : undefined;

  if (typeof data === 'string' && data.trim()) {
    return new BankStatutoryApiError(data, fieldErrors, bankRowErrors);
  }

  if (!data || typeof data !== 'object') {
    if (err instanceof Error && err.message.trim()) message = err.message;
    return new BankStatutoryApiError(message, fieldErrors, bankRowErrors);
  }

  const record = data as Record<string, unknown>;
  if (typeof record.detail === 'string' && record.detail.trim()) {
    message = record.detail;
  }

  for (const [key, val] of Object.entries(record)) {
    if (key === 'detail') continue;

    const rowMatch = key.match(/^bank_accounts(?:\.(\d+))?$/);
    if (rowMatch && val && typeof val === 'object' && !Array.isArray(val)) {
      const idx = rowMatch[1] ? Number(rowMatch[1]) : 0;
      mapBankRowBlock(val as Record<string, unknown>, idx, bankRowErrors);
      continue;
    }

    if (
      (key === 'statutory_details' || key === 'statutory_documents') &&
      val &&
      typeof val === 'object' &&
      !Array.isArray(val)
    ) {
      mapStatutoryBlock(val as Record<string, unknown>, fieldErrors);
      continue;
    }

    if (
      (key === 'pf_details' || key === 'esi_details' || key === 'lwf_details') &&
      val &&
      typeof val === 'object' &&
      !Array.isArray(val)
    ) {
      mapStatutoryBlock(val as Record<string, unknown>, fieldErrors);
      continue;
    }

    if (key === 'bank_account' && val && typeof val === 'object' && !Array.isArray(val)) {
      mapBankRowBlock(val as Record<string, unknown>, 0, bankRowErrors);
      continue;
    }

    const rowMsg = firstMessage(val);
    if (key === 'bank_accounts' && rowMsg) {
      const idxMatch = rowMsg.match(/Row\s+(\d+)/i);
      const idx = idxMatch ? Number(idxMatch[1]) - 1 : 0;
      bankRowErrors[idx] = { ...(bankRowErrors[idx] ?? {}), accountNumber: rowMsg };
      continue;
    }

    const uiKey = STATUTORY_API_TO_UI[key] ?? BANK_API_TO_UI[key];
    if (uiKey && rowMsg) {
      if (uiKey in BANK_API_TO_UI) {
        bankRowErrors[0] = { ...(bankRowErrors[0] ?? {}), [uiKey]: rowMsg };
      } else {
        fieldErrors[uiKey as keyof BankStatutoryFieldErrors] = rowMsg;
      }
    }
  }

  const firstField =
    Object.values(fieldErrors)[0] ?? Object.values(bankRowErrors[0] ?? {})[0];
  if (firstField) message = firstField;

  return new BankStatutoryApiError(message, fieldErrors, bankRowErrors);
}

export function validateAccountNumber(value: string, required = false): string | undefined {
  const acct = value.replace(/\s/g, '');
  if (!acct) return required ? 'Bank account number is required.' : undefined;
  if (!ACCOUNT_RE.test(acct)) return 'Account number must be 14 to 17 digits.';
  return undefined;
}

export function validateIfscCode(value: string, required = false): string | undefined {
  const ifsc = value.trim().toUpperCase();
  if (!ifsc) return required ? 'IFSC code is required.' : undefined;
  if (!IFSC_RE.test(ifsc)) return 'IFSC must be 11 characters (e.g. HDFC0001234).';
  return undefined;
}

export function validatePanNumber(value: string, required = false): string | undefined {
  const pan = value.trim().toUpperCase();
  if (!pan) return required ? 'PAN number is required.' : undefined;
  if (/X{2,}/i.test(pan) || /\*{2,}/.test(pan)) return undefined;
  if (!PAN_RE.test(pan)) return 'PAN must follow AAAAA9999A format.';
  return undefined;
}

export function validateAadhaarNumber(value: string, required = false): string | undefined {
  if (!value?.trim()) return required ? 'Aadhaar number is required.' : undefined;
  if (/X{2,}/i.test(value) || /\*{2,}/.test(value)) return undefined;
  const aadhaar = value.replace(/\D/g, '');
  if (!aadhaar) return required ? 'Aadhaar number is required.' : undefined;
  if (!AADHAAR_RE.test(aadhaar)) return 'Aadhaar must be exactly 12 digits.';
  return undefined;
}

export function validateUanNumber(value: string, required = false): string | undefined {
  const uan = value.replace(/[\s-]/g, '');
  if (!uan) return required ? 'UAN number is required.' : undefined;
  if (!UAN_RE.test(uan)) return 'UAN must be exactly 12 digits.';
  return undefined;
}

export function validatePfNumber(value: string, required = false): string | undefined {
  const pf = value.trim().toUpperCase().replace(/\s/g, '');
  if (!pf) return required ? 'PF number is required when PF coverage is selected.' : undefined;
  if (!PF_RE.test(pf)) {
    return 'PF number must follow ST/XXX/0000000/000/0000000 format (e.g. MH/BAN/0000064/000/0000123).';
  }
  return undefined;
}

export function validateEsiNumber(value: string, required = false): string | undefined {
  const esic = value.replace(/[\s-]/g, '');
  if (!esic) return required ? 'ESI number is required when ESI coverage is selected.' : undefined;
  if (!ESIC_RE.test(esic)) return 'ESI number must be exactly 17 digits.';
  return undefined;
}

export function validateLinNumber(value: string, required = false): string | undefined {
  const lin = value.trim().toUpperCase().replace(/\s/g, '');
  if (!lin) return required ? 'LIN number is required when LWF coverage is selected.' : undefined;
  if (!LIN_RE.test(lin)) {
    return 'LIN number must be 6 to 30 characters (letters, numbers, slash, or hyphen).';
  }
  return undefined;
}

function bankRowHasInput(row: BankAccount): boolean {
  return Boolean(
    row.accountNumber?.trim() ||
      row.ifscCode?.trim() ||
      row.bankId ||
      row.bankName?.trim(),
  );
}

/** Client-side validation before API call (mirrors backend rules). */
export function validateBankStatutoryClient(
  employee: Employee,
  banks: BankAccount[],
): { fieldErrors: BankStatutoryFieldErrors; bankRowErrors: Record<number, BankRowFieldErrors> } {
  const fieldErrors: BankStatutoryFieldErrors = {};
  const bankRowErrors: Record<number, BankRowFieldErrors> = {};

  const rows = banks.filter(bankRowHasInput);
  rows.forEach((row, index) => {
    const rowErr: BankRowFieldErrors = {};
    const ifscErr = validateIfscCode(row.ifscCode ?? '', true);
    if (ifscErr) rowErr.ifscCode = ifscErr;
    if (!row.bankId && !row.bankName?.trim()) {
      rowErr.bankName = 'Enter a valid IFSC to load the bank name.';
    }
    if (!row.accountTypeId && !row.accountType) {
      rowErr.accountType = 'Account type is required.';
    }
    const acctRequired = !row.accountNumberMasked;
    const acctErr = validateAccountNumber(row.accountNumber ?? '', acctRequired);
    if (acctErr) rowErr.accountNumber = acctErr;
    if (Object.keys(rowErr).length) bankRowErrors[index] = rowErr;
  });

  const panErr = validatePanNumber(employee.panNumber ?? '');
  if (panErr) fieldErrors.panNumber = panErr;

  const aadhaarErr = validateAadhaarNumber(employee.aadhaarNumber ?? '');
  if (aadhaarErr) fieldErrors.aadhaarNumber = aadhaarErr;

  const taxId = normalizeTaxRegimeId(employee.taxRegimeId);
  if (employee.taxRegimeId && !taxId) {
    fieldErrors.taxRegimeId = 'Select a valid tax regime.';
  }

  if (employee.isPfCovered) {
    // PF coverage selected — do not *require* PF number, only validate format if provided
    const pfErr = validatePfNumber(employee.pfNumber ?? '', false);
    if (pfErr) fieldErrors.pfNumber = pfErr;
    const uanErr = validateUanNumber(employee.uanNumber ?? '');
    if (uanErr) fieldErrors.uanNumber = uanErr;
  } else {
    const uanErr = validateUanNumber(employee.uanNumber ?? '');
    if (uanErr) fieldErrors.uanNumber = uanErr;
    const pfErr = validatePfNumber(employee.pfNumber ?? '');
    if (pfErr) fieldErrors.pfNumber = pfErr;
  }

  if (employee.isEsiCovered) {
    // ESI coverage selected — do not *require* ESI number, only validate format if provided
    const esiErr = validateEsiNumber(employee.esiNumber ?? '', false);
    if (esiErr) fieldErrors.esiNumber = esiErr;
  } else {
    const esiErr = validateEsiNumber(employee.esiNumber ?? '');
    if (esiErr) fieldErrors.esiNumber = esiErr;
  }

  if (employee.isLwfCovered) {
    // LWF coverage selected — do not *require* LIN number, only validate format if provided
    const linErr = validateLinNumber(employee.linNumber ?? '', false);
    if (linErr) fieldErrors.linNumber = linErr;
  } else {
    const linErr = validateLinNumber(employee.linNumber ?? '');
    if (linErr) fieldErrors.linNumber = linErr;
  }

  return { fieldErrors, bankRowErrors };
}

export function hasValidationErrors(
  fieldErrors: BankStatutoryFieldErrors,
  bankRowErrors: Record<number, BankRowFieldErrors>,
): boolean {
  return Object.keys(fieldErrors).length > 0 || Object.keys(bankRowErrors).length > 0;
}
