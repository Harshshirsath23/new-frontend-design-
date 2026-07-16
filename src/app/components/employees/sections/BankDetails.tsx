import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useDispatch } from "react-redux";
import { BankAccount, Employee } from "../mockData";
import { CreditCard, Shield, Building2, Plus, Trash2, Check, FileText, Eye, EyeOff } from "lucide-react";
import { useAdminSync } from "../../admin/useAdminSync";
import { useAuth } from "../../../context/AuthContext";
import { addNotification } from "../../../../store/slices/notificationSlice";
import type { AppDispatch } from "../../../../store";
import {
  cacheEmployeeInRedux,
  persistEmployeeProfile,
} from "../../../services/employeeProfilePersistence";
import {
  hasValidationErrors,
  validateAccountNumber,
  validateAadhaarNumber,
  validateBankStatutoryClient,
  validateEsiNumber,
  validateIfscCode,
  validateLinNumber,
  validatePanNumber,
  validatePfNumber,
  validateUanNumber,
  type BankRowFieldErrors,
  type BankStatutoryFieldErrors,
} from "../../../utils/bankStatutoryValidation";
import { useInvalidateEmployeeProfile } from "../../../../hooks/useEmployeeModuleProfile";
import { EditableSectionCard } from "../employee-details/EditableSectionCard";
import { ProfileInfoField } from "../employee-details";
import { useEmployeeFormContext } from "../employee-details/EmployeeFormContext";
import { useMasterOptions } from "./useMasterOptions";
import { useMasterList } from "../../../modules/masters/hooks";
import { lookupBankByIfsc } from "../../../../api/employeeModuleApi";
import {
  buildEssStatutoryDetailsPayload,
  dedupeBankAccountRows,
  isValidUuid,
  normalizeTaxRegimeId,
} from "../../../utils/employeeApiMappers";
import { deleteAdminBankAccount } from "../../../../api/employeeModuleApi";
import { useCustomMastersForSection } from "../../../hooks/useCustomMastersForSection";
import { CustomMasterFieldsBlock } from "../../CustomMasterFieldsBlock";

interface Props {
  employee: Employee;
  disableEdit?: boolean;
  /** Show Add / Edit for bank details (enabled on admin, employee, and manager) */
  showAddButton?: boolean;
}

const emptyBank = (employeeId: string, index: number, isPrimary: boolean): BankAccount => ({
  id: `bank-${employeeId}-${index}`,
  accountNumber: "",
  bankName: "",
  ifscCode: "",
  accountType: "Savings",
  isPrimary,
  accountHolderName: "",
});

function normalizeBankAccountsFromEmployee(employee: Employee): BankAccount[] {
  const rows = employee.bankAccounts ?? [];
  if (rows.length) {
    return dedupeBankAccountRows(
      rows.map((row, index) => ({
        ...row,
        id: row.id || `bank-${employee.id}-${index}`,
      })),
    );
  }
  if (employee.accountNumber || employee.ifscCode || employee.bankName) {
    return [
      {
        ...emptyBank(employee.id, 0, true),
        accountNumber: employee.accountNumber ?? "",
        bankName: employee.bankName ?? "",
        ifscCode: employee.ifscCode ?? "",
        isPrimary: true,
      },
    ];
  }
  return [];
}

function hasAnyBankRecord(employee: Employee): boolean {
  return normalizeBankAccountsFromEmployee(employee).some(
    (r) =>
      Boolean(r.accountNumber?.trim()) ||
      Boolean(r.ifscCode?.trim()) ||
      Boolean(r.bankName?.trim()) ||
      Boolean(r.accountNumberMasked),
  );
}

function bankRowHasInput(row: BankAccount): boolean {
  return Boolean(
    row.accountNumber?.trim() ||
      row.ifscCode?.trim() ||
      row.bankId ||
      row.bankName?.trim() ||
      row.accountNumberMasked,
  );
}

function bankInputRowIndex(rows: BankAccount[], displayIndex: number): number | null {
  if (!bankRowHasInput(rows[displayIndex])) return null;
  let n = 0;
  for (let i = 0; i < displayIndex; i += 1) {
    if (bankRowHasInput(rows[i])) n += 1;
  }
  return n;
}

const BANK_PAYMENT_CODES = new Set(["BANK", "BANK_TRANSFER", "NEFT", "RTGS", "IMPS"]);

function paymentTypeKey(item: { code?: unknown; name?: unknown; label?: unknown }): string {
  return String(item.code ?? item.name ?? item.label ?? "")
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

function paymentTypeDisplayLabel(item: { code?: unknown; name?: unknown; label?: unknown; id?: unknown }): string {
  const key = paymentTypeKey(item);
  if (BANK_PAYMENT_CODES.has(key)) return "Bank Transfer";
  if (key === "CASH") return "Cash";
  return String(item.label ?? item.name ?? item.code ?? item.id ?? "");
}

function isMaskedIdentifier(value: string): boolean {
  return /X{2,}/i.test(value) || /\*{2,}/.test(value);
}

/** View-only fallback when API returns an unmasked PAN. */
function formatPanForDisplay(pan: string): string {
  const raw = pan.trim().toUpperCase();
  if (!raw || isMaskedIdentifier(raw)) return raw;
  if (raw.length <= 4) return raw;
  return `${"X".repeat(raw.length - 4)}${raw.slice(-4)}`;
}

/** Clear masked API values so edit fields are plain text inputs, not dropdowns. */
function clearMaskedForEdit(value: string | undefined): string {
  if (!value || isMaskedIdentifier(value)) return "";
  return value;
}

function maskSensitiveValue(value?: string, visible = 4): string {
  const text = String(value ?? "").trim();
  if (!text) return "";
  if (isMaskedIdentifier(text)) return text;
  if (text.length <= visible) return text;
  return `${"*".repeat(text.length - visible)}${text.slice(-visible)}`;
}

function SensitiveValue({
  value,
  maskedValue,
  revealed,
  onToggle,
  className,
}: {
  value?: string;
  maskedValue?: string;
  revealed: boolean;
  onToggle: () => void;
  className?: string;
}) {
  const raw = String(value ?? "").trim();
  const masked = String(maskedValue ?? "").trim() || maskSensitiveValue(raw);
  const display = revealed && raw && !isMaskedIdentifier(raw) ? raw : masked;
  if (!display) return <span className={className}>—</span>;
  const canReveal = Boolean(raw && !isMaskedIdentifier(raw) && raw !== masked);
  return (
    <span className="inline-flex items-center gap-2">
      <span className={className}>{display}</span>
      {canReveal ? (
        <button
          type="button"
          onClick={onToggle}
          className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-border text-muted-foreground hover:bg-secondary hover:text-foreground"
          title={revealed ? "Hide value" : "Show value"}
          aria-label={revealed ? "Hide value" : "Show value"}
        >
          {revealed ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
        </button>
      ) : null}
    </span>
  );
}

function statutoryFromEmployee(employee: Employee, forEdit = false): Employee {
  const pan = employee.panNumber ?? "";
  const aadhaar = employee.aadhaarNumber ?? "";
  return {
    ...employee,
    panNumber: pan,
    aadhaarNumber: aadhaar,
    uanNumber: forEdit ? clearMaskedForEdit(employee.uanNumber) : (employee.uanNumber ?? ""),
    pfNumber: forEdit ? clearMaskedForEdit(employee.pfNumber) : (employee.pfNumber ?? ""),
    esiNumber: forEdit ? clearMaskedForEdit(employee.esiNumber) : (employee.esiNumber ?? ""),
    linNumber: forEdit ? clearMaskedForEdit(employee.linNumber) : (employee.linNumber ?? ""),
    taxRegime: employee.taxRegime ?? "",
    taxRegimeId: normalizeTaxRegimeId(employee.taxRegimeId),
    isPfCovered: Boolean(employee.isPfCovered),
    isEsiCovered: Boolean(employee.isEsiCovered),
    isLwfCovered: Boolean(employee.isLwfCovered),
    isEarlierMemberOfPensionOnHigherWages: Boolean(
      employee.isEarlierMemberOfPensionOnHigherWages,
    ),
  };
}

/** Uses theme.css `.hrms-field-error` — Tailwind `text-danger-600` is not in config. */
const fieldErrorBorderClass = "hrms-field-error-input";
const fieldErrorTextClass = "hrms-field-error";

function sanitizeBankPersonName(value: string) {
  return value.replace(/[^A-Za-z\s.'-]/g, "").replace(/\s{2,}/g, " ").slice(0, 50);
}

function sanitizeBankText(value: string, maxLength = 80) {
  return value.replace(/[^A-Za-z0-9\s.,'()&/-]/g, "").replace(/\s{2,}/g, " ").slice(0, maxLength);
}

function sanitizeStatutoryInput(label: string, value: string) {
  const lower = label.toLowerCase();
  if (lower.includes("pan")) return value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 10);
  if (lower.includes("aadhaar") || lower.includes("aadhar") || lower.includes("uan")) return value.replace(/\D/g, "").slice(0, 12);
  if (lower.includes("esi")) return value.replace(/\D/g, "").slice(0, 17);
  if (lower.includes("pf")) return value.toUpperCase().replace(/[^A-Z0-9/]/g, "").slice(0, 25);
  if (lower.includes("lin") || lower.includes("lwf")) return value.toUpperCase().replace(/[^A-Z0-9/-]/g, "").slice(0, 30);
  return sanitizeBankText(value, 80);
}

function BankGridField({
  label,
  value,
  mono,
  isEditing,
  children,
  readNode,
  error,
}: {
  label: string;
  value: string;
  mono?: boolean;
  isEditing: boolean;
  children?: ReactNode;
  readNode?: ReactNode;
  error?: string;
}) {
  return (
    <div>
      <p className="text-xs font-medium text-muted-foreground mb-1">{label}</p>
      {isEditing && children ? (
        <>
          {children}
          {error ? <p className={fieldErrorTextClass}>{error}</p> : null}
        </>
      ) : readNode ? (
        <p className={`text-sm font-semibold text-foreground ${mono ? "font-mono" : ""}`}>
          {readNode}
        </p>
      ) : (
        <p className={`text-sm font-semibold text-foreground ${mono ? "font-mono" : ""}`}>
          {value || "—"}
        </p>
      )}
    </div>
  );
}

function StatutoryField({
  label,
  value,
  mono,
  isEditing,
  onChange,
  onBlur,
  options,
  placeholder,
  error,
}: {
  label: string;
  value: string;
  mono?: boolean;
  isEditing: boolean;
  onChange?: (v: string) => void;
  onBlur?: () => void;
  options?: Array<{ value: string; label: string }>;
  placeholder?: string;
  error?: string;
}) {
  const useSelect = Boolean(options?.length);
  const invalidClass = error ? fieldErrorBorderClass : "";

  return (
    <div className="flex justify-between items-start py-3 border-b border-border last:border-0 gap-4">
      <span className="text-sm text-muted-foreground font-medium shrink-0 pt-1">{label}</span>
      <div className="flex flex-col items-end min-w-[12rem]">
      {isEditing && useSelect ? (
        <select
          value={value}
          onChange={(e) => onChange?.(e.target.value)}
          className={`text-sm font-semibold text-foreground bg-secondary/50 border border-border rounded-md px-2 py-1 min-w-[12rem] focus:outline-none focus:ring-2 focus:ring-primary/30 ${invalidClass}`}
        >
          <option value="">Select {label}</option>
          {(options ?? []).map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      ) : isEditing ? (
        <input
          type="text"
          value={value}
          onChange={(e) => onChange?.(sanitizeStatutoryInput(label, e.target.value))}
          onBlur={onBlur}
          maxLength={label.toLowerCase().includes("esi") ? 17 : label.toLowerCase().includes("lin") || label.toLowerCase().includes("lwf") ? 30 : label.toLowerCase().includes("pf") ? 25 : label.toLowerCase().includes("pan") ? 10 : 12}
          placeholder={placeholder}
          className={`text-sm font-semibold text-foreground bg-secondary/50 border border-border rounded-md px-2 py-1 min-w-[12rem] focus:outline-none focus:ring-2 focus:ring-primary/30 ${mono ? "font-mono" : ""} ${invalidClass}`}
        />
      ) : (
        <span className={`text-sm font-semibold text-foreground text-right ${mono ? "font-mono" : ""}`}>
          {value || "—"}
        </span>
      )}
      {error && isEditing ? (
        <p className={`${fieldErrorTextClass} text-right`}>{error}</p>
      ) : null}
      </div>
    </div>
  );
}

export function BankDetails({ employee, disableEdit = false, showAddButton = true }: Props) {
  const dispatch = useDispatch<AppDispatch>();
  const { user } = useAuth();
  const formContext = useEmployeeFormContext();
  const draftOnly = !!formContext?.draftOnly && !formContext?.finalSubmitted;
  const invalidateProfile = useInvalidateEmployeeProfile();
  const taxRegimeOptions = useMasterOptions("TaxRegime");
  const accountTypeOptions = useMasterOptions("AccountType");
  const paymentTypeQuery = useMemo(
    () => ({ is_active: "true" as const, page: 1, page_size: 200 }),
    [],
  );
  const {
    data: paymentTypeData,
    isLoading: paymentTypesLoading,
  } = useMasterList("PaymentType", paymentTypeQuery);
  const paymentTypeOptions = useMemo(
    () =>
      (paymentTypeData?.results ?? []).map((item) => {
        const id = String(item.id ?? "");
        const label = paymentTypeDisplayLabel(item);
        return { value: id, label };
      }),
    [paymentTypeData?.results],
  );
  const { handleToggleEditAccess } = useAdminSync();
  const portal =
    user?.role === "admin" ? "admin" : user?.role === "manager" ? "manager" : "employee";

  const bankCustomMasters = useCustomMastersForSection({
    module: "employee",
    section: "profile-bank",
    employeeId: employee.id,
    enabled: Boolean(employee.id),
  });

  const [fieldErrors, setFieldErrors] = useState<BankStatutoryFieldErrors>({});
  const [bankRowErrors, setBankRowErrors] = useState<Record<number, BankRowFieldErrors>>({});

  const baselineBanks = useMemo(() => normalizeBankAccountsFromEmployee(employee), [employee]);
  const [banks, setBanks] = useState<BankAccount[]>(baselineBanks);
  const [statutory, setStatutory] = useState<Employee>(() => statutoryFromEmployee(employee));
  const [sectionEditing, setSectionEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [ifscMessages, setIfscMessages] = useState<Record<number, string>>({});
  const [resolvingIfscIndex, setResolvingIfscIndex] = useState<number | null>(null);
  const [revealedValues, setRevealedValues] = useState<Record<string, boolean>>({});
  const ifscLookupSeqRef = useRef<Record<number, number>>({});

  useEffect(() => {
    setBanks(baselineBanks);
    setStatutory(statutoryFromEmployee(employee));
    setSectionEditing(false);
    setIfscMessages({});
    setResolvingIfscIndex(null);
    setRevealedValues({});
  }, [employee, baselineBanks]);

  const toggleReveal = (key: string) => {
    setRevealedValues((current) => ({ ...current, [key]: !current[key] }));
  };

  const defaultAccountType = useMemo(() => {
    const savings = accountTypeOptions.find((o) => /savings/i.test(o.label));
    return savings ?? accountTypeOptions[0];
  }, [accountTypeOptions]);

  const applyDefaultAccountType = useCallback(
    (row: BankAccount): BankAccount => {
      if (row.accountTypeId) return row;
      if (!defaultAccountType) return row;
      return {
        ...row,
        accountTypeId: defaultAccountType.value,
        accountType: defaultAccountType.label,
      };
    },
    [defaultAccountType],
  );

  const updateBank = (index: number, patch: Partial<BankAccount>) => {
    setBanks((prev) => prev.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  };

  const setBankFieldError = (
    displayIndex: number,
    field: keyof BankRowFieldErrors,
    message?: string,
  ) => {
    const inputIdx = bankInputRowIndex(banks, displayIndex);
    if (inputIdx === null) return;
    setBankRowErrors((prev) => {
      const next = { ...prev };
      const row = { ...(next[inputIdx] ?? {}) };
      if (message) row[field] = message;
      else delete row[field];
      if (Object.keys(row).length) next[inputIdx] = row;
      else delete next[inputIdx];
      return next;
    });
  };

  const setStatutoryFieldError = (
    field: keyof BankStatutoryFieldErrors,
    message?: string,
  ) => {
    setFieldErrors((prev) => {
      const next = { ...prev };
      if (message) next[field] = message;
      else delete next[field];
      return next;
    });
  };

  const resolveIfsc = async (ifsc: string, index: number) => {
    const code = ifsc.trim().toUpperCase();
    if (code.length < 11) {
      setIfscMessages((prev) => {
        const next = { ...prev };
        delete next[index];
        return next;
      });
      return;
    }
    const seq = (ifscLookupSeqRef.current[index] ?? 0) + 1;
    ifscLookupSeqRef.current[index] = seq;
    setResolvingIfscIndex(index);
    setIfscMessages((prev) => {
      const next = { ...prev };
      delete next[index];
      return next;
    });
    try {
      const match = await lookupBankByIfsc(code);
      if (ifscLookupSeqRef.current[index] !== seq) return;

      if (match?.name) {
        setBanks((prev) =>
          prev.map((row, i) =>
            i === index
              ? {
                  ...row,
                  ifscCode: code,
                  bankId: match.id || row.bankId,
                  bankName: match.name,
                  branchName: match.branch || row.branchName || "",
                }
              : row,
          ),
        );
        setIfscMessages((prev) => {
          const next = { ...prev };
          delete next[index];
          return next;
        });
      } else {
        setIfscMessages((prev) => ({
          ...prev,
          [index]: "No bank found for this IFSC. Check the code or contact HR.",
        }));
      }
    } catch {
      if (ifscLookupSeqRef.current[index] !== seq) return;
      setIfscMessages((prev) => ({
        ...prev,
        [index]: "Could not look up bank. Try again.",
      }));
    } finally {
      if (ifscLookupSeqRef.current[index] === seq) {
        setResolvingIfscIndex(null);
      }
    }
  };

  const addBankAccount = () => {
    setBanks((prev) => {
      const next = [
        ...prev,
        applyDefaultAccountType(
          emptyBank(employee.id, prev.length, prev.length === 0),
        ),
      ];
      if (next.length === 1) {
        next[0] = { ...next[0], isPrimary: true };
      }
      return next;
    });
    setSectionEditing(true);
  };

  const removeBankAccount = async (index: number) => {
    const row = banks[index];
    const dropFromState = () => {
      setBanks((prev) => {
        const next = prev.filter((_, i) => i !== index);
        if (next.length && !next.some((r) => r.isPrimary)) {
          next[0] = { ...next[0], isPrimary: true };
        }
        return next;
      });
    };

    if (portal === "admin" && isValidUuid(row.id)) {
      try {
        const patch = await deleteAdminBankAccount(employee.id, row.id);
        const merged: Employee = { ...employee, ...patch, id: employee.id };
        cacheEmployeeInRedux(dispatch, merged);
        invalidateProfile(portal, employee.id, merged);
        dropFromState();
        dispatch(
          addNotification({
            type: "success",
            message: "Bank account removed successfully.",
          }),
        );
        return;
      } catch (err) {
        const message = err instanceof Error ? err.message : "Could not remove bank account.";
        dispatch(addNotification({ type: "error", message }));
        return;
      }
    }

    dropFromState();
    if (portal === "admin" && !isValidUuid(row.id)) {
      dispatch(
        addNotification({
          type: "warning",
          message: "Bank removed from the form. Click Save to delete it from the server.",
        }),
      );
    }
  };

  const setPrimaryBank = (index: number) => {
    setBanks((prev) =>
      prev.map((row, i) => ({
        ...row,
        isPrimary: i === index,
      })),
    );
  };

  const employeePaymentTypeLabel = useMemo(() => {
    const fromMaster = paymentTypeOptions.find((option) => option.value === employee.paymentTypeId)?.label;
    return fromMaster || paymentTypeDisplayLabel({ label: employee.paymentType }) || "";
  }, [employee.paymentType, employee.paymentTypeId, paymentTypeOptions]);

  const employeePaymentTypeId = employee.paymentTypeId || "";

  const withEmployeePaymentType = useCallback(
    (row: BankAccount): BankAccount => ({
      ...row,
      paymentTypeId: row.paymentTypeId || employeePaymentTypeId,
      paymentType: row.paymentType || employeePaymentTypeLabel,
    }),
    [employeePaymentTypeId, employeePaymentTypeLabel],
  );

  const withResolvedBankRows = (rows: BankAccount[]): BankAccount[] =>
    rows.map((row) =>
      withEmployeePaymentType({
        ...row,
        paymentType:
          paymentTypeOptions.find((option) => option.value === row.paymentTypeId)?.label ||
          paymentTypeDisplayLabel({ label: row.paymentType }) ||
          "",
      }),
    );

  const startEdit = () => {
    const initial =
      baselineBanks.length > 0
        ? withResolvedBankRows(baselineBanks).map((row) => applyDefaultAccountType({ ...row }))
        : [];
    setBanks(initial);
    setStatutory(statutoryFromEmployee(employee, true));
    setSectionEditing(true);
    setIfscMessages({});
    setFieldErrors({});
    setBankRowErrors({});
  };

  const cancelEdit = () => {
    setBanks(baselineBanks);
    setStatutory(statutoryFromEmployee(employee));
    setSectionEditing(false);
    setIfscMessages({});
    setFieldErrors({});
    setBankRowErrors({});
  };

  const saveSection = async () => {
    if (isSaving) return;

    const warn = (message: string) => {
      dispatch(addNotification({ type: "warning", message }));
    };

    const rowsWithInput = dedupeBankAccountRows(banks.filter(bankRowHasInput));
    for (let i = 0; i < rowsWithInput.length; i += 1) {
      const row = applyDefaultAccountType(rowsWithInput[i]);
      const label = rowsWithInput.length > 1 ? `Bank account ${i + 1}` : "Bank account";
      const ifsc = row.ifscCode?.trim().toUpperCase() ?? "";
      if (ifsc.length !== 11) {
        warn(`${label}: IFSC code must be 11 characters (e.g. HDFC0004673).`);
        return;
      }
      if (!row.bankId && !row.bankName?.trim()) {
        warn(`${label}: enter a valid IFSC to load the bank name from masters.`);
        return;
      }
      if (!row.accountTypeId && !row.accountType) {
        warn(`${label}: please select an account type.`);
        return;
      }
      if (!row.accountNumber?.trim() && !row.accountNumberMasked) {
        warn(`${label}: bank account number is required.`);
        return;
      }
    }

    let normalizedRows = rowsWithInput.map((row) =>
      applyDefaultAccountType({
        ...row,
        ifscCode: row.ifscCode?.trim().toUpperCase() || row.ifscCode,
        accountHolderName: row.accountHolderName || employee.name,
        paymentTypeId: row.paymentTypeId || employeePaymentTypeId || undefined,
        paymentType: employeePaymentTypeLabel || paymentTypeDisplayLabel({ label: row.paymentType }),
      }),
    );
    if (normalizedRows.length && !normalizedRows.some((row) => row.isPrimary)) {
      normalizedRows = normalizedRows.map((row, index) => ({
        ...row,
        isPrimary: index === 0,
      }));
    }

    const primary =
      normalizedRows.find((row) => row.isPrimary) ?? normalizedRows[0];
    const taxRegimeId = normalizeTaxRegimeId(statutory.taxRegimeId);
    const taxLabel =
      taxRegimeOptions.find((o) => o.value === taxRegimeId)?.label ?? statutory.taxRegime;
    const updated: Employee = {
      ...employee,
      ...statutory,
      taxRegime: taxLabel,
      taxRegimeId,
      bankAccounts: normalizedRows,
      bankName: primary?.bankName ?? "",
      accountNumber: primary?.accountNumber ?? "",
      ifscCode: primary?.ifscCode ?? "",
    };

    const clientValidation = validateBankStatutoryClient(updated, normalizedRows);
    if (hasValidationErrors(clientValidation.fieldErrors, clientValidation.bankRowErrors)) {
      setFieldErrors(clientValidation.fieldErrors);
      setBankRowErrors(clientValidation.bankRowErrors);
      // Build a helpful message listing the validation problems so user knows which fields to fix
      const fieldLabel: Record<string, string> = {
        panNumber: "PAN number",
        aadhaarNumber: "Aadhaar number",
        taxRegimeId: "Tax regime",
        uanNumber: "UAN number",
        pfNumber: "PF number",
        esiNumber: "ESI number",
        linNumber: "LIN number",
      };

      const msgs: string[] = [];
      for (const [k, v] of Object.entries(clientValidation.fieldErrors)) {
        const label = fieldLabel[k] ?? k;
        msgs.push(`${label}: ${v}`);
      }
      for (const [rowIdx, rowErr] of Object.entries(clientValidation.bankRowErrors)) {
        const i = Number(rowIdx) + 1;
        for (const [field, msg] of Object.entries(rowErr)) {
          msgs.push(`Bank ${i} ${field}: ${msg}`);
        }
      }

      const notif = msgs.length ? msgs.join("; ") : "Please correct the highlighted fields.";
      warn(notif);

      // Attempt to scroll to first highlighted input for clarity
      try {
        const el = document.querySelector('.' + fieldErrorBorderClass) || document.querySelector('.' + fieldErrorTextClass);
        if (el && typeof (el as HTMLElement).scrollIntoView === 'function') {
          (el as HTMLElement).scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      } catch {
        // ignore DOM errors
      }

      return;
    }

    setFieldErrors({});
    setBankRowErrors({});
    const originalForSave: Employee = {
      ...employee,
      bankAccounts: baselineBanks,
    };

    if (draftOnly) {
      const saved = formContext?.onDraftSave?.(
        "bank_statutory_details",
        {
          ...statutory,
          taxRegime: taxLabel,
          taxRegimeId,
          bankAccounts: normalizedRows,
          bankName: primary?.bankName ?? "",
          accountNumber: primary?.accountNumber ?? "",
          ifscCode: primary?.ifscCode ?? "",
        },
        {
          bank_accounts: normalizedRows.map((row) => ({
            id: row.id && !String(row.id).startsWith("bank-") ? row.id : undefined,
            bank: row.bankName,
            bank_id: row.bankId,
            account_no: row.accountNumber,
            ifsc: row.ifscCode,
            type: row.accountType,
            account_type_id: row.accountTypeId,
            primary: row.isPrimary,
            account_holder_name: row.accountHolderName || employee.name,
            branch_name: row.branchName || undefined,
            payment_type_id: row.paymentTypeId,
          })),
          statutory_details: buildEssStatutoryDetailsPayload({
            ...employee,
            ...statutory,
            taxRegime: taxLabel,
            taxRegimeId,
          }),
        },
      );
      if (saved === false) return;
      setStatutory(statutoryFromEmployee(updated));
      if (bankCustomMasters.definitions.length > 0) {
        try {
          await bankCustomMasters.save([""]);
        } catch {
          /* non-fatal */
        }
      }
      dispatch(addNotification({ type: "success", message: "Bank and statutory draft saved." }));
      setSectionEditing(false);
      return;
    }

    setIsSaving(true);
    try {
      const result = await persistEmployeeProfile(
        dispatch,
        portal,
        employee.id,
        originalForSave,
        updated,
        "Bank / PF / ESI Details",
      );
      if (!result.ok) {
        setFieldErrors(result.fieldErrors ?? {});
        setBankRowErrors(result.bankRowErrors ?? {});
        dispatch(addNotification({ type: "error", message: result.message }));
        return;
      }

      cacheEmployeeInRedux(dispatch, result.employee);
      invalidateProfile(portal, employee.id, result.employee);
      setBanks(normalizeBankAccountsFromEmployee(result.employee));
      setStatutory(statutoryFromEmployee(result.employee));
      if (bankCustomMasters.definitions.length > 0) {
        try {
          await bankCustomMasters.save([""]);
        } catch {
          /* non-fatal */
        }
      }
      dispatch(
        addNotification({
          type: "success",
          message:
            portal === "admin"
              ? "Bank and statutory details saved successfully."
              : "Bank and statutory changes submitted for HR approval.",
        }),
      );
      setSectionEditing(false);
    } finally {
      setIsSaving(false);
    }
  };

  const isEditing = sectionEditing && !disableEdit;
  const displayBanks = withResolvedBankRows(sectionEditing ? banks : baselineBanks);
  const bankOnFile = hasAnyBankRecord(employee);
  const canAddOrEdit = showAddButton && !disableEdit;
  const adminStatutoryConfigured = Boolean(
    statutory.isPfCovered ||
      statutory.isEsiCovered ||
      statutory.isLwfCovered ||
      statutory.isEarlierMemberOfPensionOnHigherWages,
  );

  const accountTypeSelectOptions =
    accountTypeOptions.length > 0 ? accountTypeOptions : [];
  const taxRegimeSelectValue = normalizeTaxRegimeId(statutory.taxRegimeId);
  const taxRegimeDisplay =
    taxRegimeOptions.find((o) => o.value === taxRegimeSelectValue)?.label ||
    statutory.taxRegime ||
    "—";

  const inputClass =
    "w-full text-sm font-semibold text-foreground bg-secondary/50 border border-border rounded-md px-2 py-1.5 focus:outline-none focus:ring-2 focus:ring-primary/30";
  const selectClass = `${inputClass} min-w-0`;

  return (
    <div className="space-y-6 pb-24">
      <div>
        <h2 className="text-lg font-bold text-foreground">Bank / PF / ESI Details</h2>
        <p className="text-sm text-muted-foreground mt-1">
          Financial and statutory details for {employee.name}
        </p>
      </div>

      <EditableSectionCard
        title="Bank / PF / ESI Details"
        icon={Building2}
        sectionId="bank-pf-esi-details"
        canEmployeeEdit={employee.editableSections?.includes("bank-pf-esi-details")}
        onToggleEmployeeEdit={(v) => handleToggleEditAccess(employee, "bank-pf-esi-details", v)}
        requestStatus={employee.editRequestStatus}
        isEditing={sectionEditing}
        onEdit={canAddOrEdit ? startEdit : undefined}
        onSave={saveSection}
        saveDisabled={isSaving}
        onCancel={cancelEdit}
        editLabel={bankOnFile ? "Edit" : "Edit Statutory"}
        editDisabled={!canAddOrEdit}
        allowEssDirectEdit={showAddButton}
        headerExtra={
          isEditing && showAddButton ? (
            <button
              type="button"
              onClick={addBankAccount}
              className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-bold transition-colors hover:bg-secondary"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Bank Account
            </button>
          ) : null
        }
      >
        <div className="space-y-8">
          <div className="space-y-4">
            {displayBanks.length === 0 ? (
              <div className="rounded-lg border border-dashed border-border bg-secondary/20 p-8 text-center">
                <p className="text-sm font-semibold text-muted-foreground">No bank accounts on file</p>
                <p className="text-xs text-muted-foreground mt-1">
                  {canAddOrEdit
                    ? "Use Add or Add Bank Account to register bank details."
                    : "Bank details are not recorded yet."}
                </p>
              </div>
            ) : (
              displayBanks.map((bank, index) => {
                const inputIdx = bankInputRowIndex(displayBanks, index);
                const rowErr = inputIdx !== null ? bankRowErrors[inputIdx] : undefined;
                const holderName = bank.accountHolderName || employee.name;
                const rowAccountTypeOptions =
                  accountTypeSelectOptions.length > 0
                    ? accountTypeSelectOptions
                    : bank.accountType
                      ? [
                          {
                            value: bank.accountTypeId || bank.accountType,
                            label: bank.accountType,
                          },
                        ]
                      : [];
                const displayAccountNumber =
                  bank.accountNumber ||
                  (bank.accountNumberMasked ? "•••• (re-enter to change)" : "");

                return (
                  <div key={bank.id || `bank-row-${index}`} className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
                        <CreditCard className="w-4 h-4 text-muted-foreground" />
                        Bank Account{displayBanks.length > 1 ? ` ${index + 1}` : ""}
                        {bank.isPrimary ? (
                          <span className="text-[10px] font-bold uppercase tracking-wider text-primary px-2 py-0.5 rounded border border-primary/30 bg-primary/5">
                            Primary
                          </span>
                        ) : null}
                      </h3>
                      {isEditing ? (
                        <div className="flex flex-wrap items-center gap-2">
                          {displayBanks.length > 1 ? (
                            <label className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground cursor-pointer">
                              <input
                                type="radio"
                                name="primary-bank"
                                checked={Boolean(bank.isPrimary)}
                                onChange={() => setPrimaryBank(index)}
                                className="h-3.5 w-3.5"
                              />
                              Primary
                            </label>
                          ) : null}
                          <button
                            type="button"
                            onClick={() => void removeBankAccount(index)}
                            className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1 text-xs font-bold text-rose-600 hover:bg-rose-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Remove
                          </button>
                        </div>
                      ) : null}
                    </div>
                    <div className="rounded-lg border border-border bg-card p-6 space-y-6">
                      <BankGridField label="Account Holder" value={holderName} isEditing={isEditing}>
                        <input
                          type="text"
                          value={bank.accountHolderName || employee.name}
                          onChange={(e) =>
                            updateBank(index, { accountHolderName: sanitizeBankPersonName(e.target.value) })
                          }
                          maxLength={50}
                          className={inputClass}
                        />
                      </BankGridField>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <BankGridField
                          label="IFSC"
                          value={bank.ifscCode}
                          mono
                          isEditing={isEditing}
                          error={rowErr?.ifscCode}
                        >
                          <input
                            type="text"
                            value={bank.ifscCode}
                            onChange={(e) => {
                              const nextCode = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 11);
                              updateBank(index, {
                                ifscCode: nextCode,
                                bankName: "",
                                bankId: "",
                                branchName: "",
                              });
                              if (nextCode.length === 11) {
                                void resolveIfsc(nextCode, index);
                              }
                            }}
                            onBlur={(e) => {
                              void resolveIfsc(e.target.value, index);
                              const msg = validateIfscCode(e.target.value);
                              setBankFieldError(index, "ifscCode", msg);
                            }}
                            className={`${inputClass} uppercase font-mono ${rowErr?.ifscCode ? fieldErrorBorderClass : ""}`}
                            placeholder="HDFC0004673"
                            maxLength={11}
                          />
                          {resolvingIfscIndex === index && (
                            <p className="text-xs mt-1 text-muted-foreground">Looking up bank…</p>
                          )}
                          {ifscMessages[index] ? (
                            <p className="text-xs mt-1 text-amber-600">{ifscMessages[index]}</p>
                          ) : null}
                        </BankGridField>

                        <BankGridField
                          label="Bank Name"
                          value={bank.bankName || (isEditing ? "Enter IFSC to load" : "")}
                          isEditing={isEditing}
                          error={rowErr?.bankName}
                        />
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <BankGridField
                          label="Bank Account Number"
                          value={displayAccountNumber}
                          mono
                          isEditing={isEditing}
                          readNode={
                            <SensitiveValue
                              value={bank.accountNumber}
                              maskedValue={bank.accountNumberDisplay}
                              revealed={Boolean(revealedValues[`bank-${bank.id || index}`])}
                              onToggle={() => toggleReveal(`bank-${bank.id || index}`)}
                              className="font-mono"
                            />
                          }
                          error={rowErr?.accountNumber}
                        >
                          <input
                            type="text"
                            value={bank.accountNumber}
                            onChange={(e) => {
                              updateBank(index, {
                                accountNumber: e.target.value.replace(/\D/g, "").slice(0, 17),
                                accountNumberMasked: false,
                              });
                              setBankFieldError(index, "accountNumber");
                            }}
                            onBlur={() => {
                              const msg = validateAccountNumber(bank.accountNumber ?? "");
                              setBankFieldError(index, "accountNumber", msg);
                            }}
                            inputMode="numeric"
                            pattern="[0-9]*"
                            className={`${inputClass} font-mono ${rowErr?.accountNumber ? fieldErrorBorderClass : ""}`}
                            placeholder={
                              bank.accountNumberMasked
                                ? "Re-enter full account number"
                                : "14 to 17 digits"
                            }
                          />
                        </BankGridField>

                        <BankGridField label="Bank Branch" value={bank.branchName ?? ""} isEditing={isEditing}>
                          <input
                            type="text"
                            value={bank.branchName ?? ""}
                            onChange={(e) => updateBank(index, { branchName: sanitizeBankText(e.target.value, 80) })}
                            maxLength={80}
                            className={inputClass}
                            placeholder="Branch name"
                          />
                        </BankGridField>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <BankGridField
                          label="Account Type"
                          value={bank.accountType || ""}
                          isEditing={isEditing}
                          error={rowErr?.accountType}
                        >
                          <select
                            value={bank.accountTypeId || ""}
                            onChange={(e) => {
                              const opt = rowAccountTypeOptions.find(
                                (o) => o.value === e.target.value,
                              );
                              updateBank(index, {
                                accountTypeId: e.target.value,
                                accountType: opt?.label ?? "",
                              });
                            }}
                            className={`${selectClass} ${rowErr?.accountType ? fieldErrorBorderClass : ""}`}
                          >
                            <option value="">Select account type</option>
                            {rowAccountTypeOptions.map((o) => (
                              <option key={o.value} value={o.value}>
                                {o.label}
                              </option>
                            ))}
                          </select>
                        </BankGridField>

                        <BankGridField
                          label="Payment Type"
                          value={
                            paymentTypesLoading
                              ? "Loading payment type..."
                              : bank.paymentType || employeePaymentTypeLabel || ""
                          }
                          isEditing={false}
                        />
                      </div>
                    </div>
                  </div>
                );
              })
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-4 pt-2">
              <CustomMasterFieldsBlock
                custom={bankCustomMasters}
                Field={ProfileInfoField}
                editing={isEditing}
                subsection="bank-account"
              />
            </div>
          </div>

          <div>
            <h3 className="text-sm font-bold text-foreground flex items-center gap-2 mb-4">
              <Shield className="w-4 h-4 text-muted-foreground" />
              Statutory Documents
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8">
              <StatutoryField
                label="PAN Number"
                value={
                  isEditing
                    ? statutory.panNumber || ""
                    : formatPanForDisplay(
                        employee.panNumber || statutory.panNumber || "",
                      )
                }
                mono
                isEditing={isEditing}
                error={fieldErrors.panNumber}
                placeholder={
                  isEditing && isMaskedIdentifier(employee.panNumber ?? "")
                    ? "Enter full PAN (e.g. ABCDE1234F)"
                    : undefined
                }
                onChange={(v) => {
                  setStatutory((p) => ({
                    ...p,
                    panNumber: v.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 10),
                  }));
                  setStatutoryFieldError("panNumber");
                }}
                onBlur={() => {
                  const val = statutory.panNumber ?? "";
                  if (!val || isMaskedIdentifier(val)) {
                    setStatutoryFieldError("panNumber");
                    return;
                  }
                  const msg = validatePanNumber(val);
                  setStatutoryFieldError("panNumber", msg);
                }}
              />
              <StatutoryField
                label="Aadhaar Number"
                value={
                  isEditing
                    ? statutory.aadhaarNumber || ""
                    : employee.aadhaarNumber || statutory.aadhaarNumber || ""
                }
                mono
                isEditing={isEditing}
                error={fieldErrors.aadhaarNumber}
                placeholder={
                  isEditing && isMaskedIdentifier(employee.aadhaarNumber ?? "")
                    ? "Saved on file — enter full 12-digit Aadhaar only to change"
                    : undefined
                }
                onChange={(v) => {
                  const digits = v.replace(/\D/g, "").slice(0, 12);
                  setStatutory((p) => ({
                    ...p,
                    aadhaarNumber: digits,
                  }));
                  setStatutoryFieldError("aadhaarNumber");
                }}
                onBlur={() => {
                  const val = statutory.aadhaarNumber ?? "";
                  if (!val || isMaskedIdentifier(val)) {
                    setStatutoryFieldError("aadhaarNumber");
                    return;
                  }
                  const msg = validateAadhaarNumber(val);
                  setStatutoryFieldError("aadhaarNumber", msg);
                }}
              />
              <StatutoryField
                label="Tax Regime"
                value={isEditing ? taxRegimeSelectValue : taxRegimeDisplay}
                isEditing={isEditing}
                error={fieldErrors.taxRegimeId}
                onChange={(v) => {
                  const regimeId = normalizeTaxRegimeId(v);
                  const label =
                    taxRegimeOptions.find((o) => o.value === regimeId)?.label ?? "";
                  setStatutory((p) => ({ ...p, taxRegimeId: regimeId, taxRegime: label }));
                }}
                options={taxRegimeOptions}
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-4 mt-4">
              <CustomMasterFieldsBlock
                custom={bankCustomMasters}
                Field={ProfileInfoField}
                editing={isEditing}
                subsection="statutory-documents"
              />
            </div>

            <div className="mt-6 border-t border-border pt-4 space-y-4">
              {/* ── Employee portal: hide applicability checkboxes, show numbers read-only ── */}
              {portal !== "admin" ? (
                <>
                  {/* PF — only show if admin enabled it */}
                  {statutory.isPfCovered && (
                    <div className="flex flex-wrap items-end gap-4 py-2 border-b border-border">
                      <div className="flex flex-col gap-1">
                        <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                          PF Number
                        </span>
                        <p className="text-sm font-mono font-semibold text-foreground">
                          <SensitiveValue
                            value={statutory.pfNumber}
                            maskedValue={employee.pfNumberMasked}
                            revealed={Boolean(revealedValues.pfNumber)}
                            onToggle={() => toggleReveal("pfNumber")}
                            className="font-mono"
                          />
                        </p>
                      </div>
                      <div className="flex flex-col gap-1">
                        <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                          UAN Number
                        </span>
                        <p className="text-sm font-mono font-semibold text-foreground">
                          <SensitiveValue
                            value={statutory.uanNumber}
                            maskedValue={employee.uanNumberMasked}
                            revealed={Boolean(revealedValues.uanNumber)}
                            onToggle={() => toggleReveal("uanNumber")}
                            className="font-mono"
                          />
                        </p>
                      </div>
                    </div>
                  )}

                  {/* ESI — only show if admin enabled it */}
                  {statutory.isEsiCovered && (
                    <div className="flex flex-wrap items-end gap-4 py-2 border-b border-border">
                      <div className="flex flex-col gap-1">
                        <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                          ESI Number
                        </span>
                        <p className="text-sm font-mono font-semibold text-foreground">
                          <SensitiveValue
                            value={statutory.esiNumber}
                            maskedValue={employee.esiNumberMasked}
                            revealed={Boolean(revealedValues.esiNumber)}
                            onToggle={() => toggleReveal("esiNumber")}
                            className="font-mono"
                          />
                        </p>
                      </div>
                    </div>
                  )}

                  {/* LWF — only show if admin enabled it */}
                  {statutory.isLwfCovered && (
                    <div className="flex flex-wrap items-end gap-4 py-2 border-b border-border">
                      <div className="flex flex-col gap-1">
                        <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                          LIN Number
                        </span>
                        <p className="text-sm font-mono font-semibold text-foreground">
                          {statutory.linNumber || "—"}
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Pension on Higher Wages — only show if admin enabled it */}
                  {statutory.isEarlierMemberOfPensionOnHigherWages && (
                    <div className="flex items-center gap-3 py-2">
                      <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                        Pension on Higher Wages
                      </span>
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/10 text-emerald-600 border border-emerald-200">
                        Applicable
                      </span>
                    </div>
                  )}

                  {/* Nothing applicable */}
                  {!statutory.isPfCovered &&
                    !statutory.isEsiCovered &&
                    !statutory.isLwfCovered &&
                    !statutory.isEarlierMemberOfPensionOnHigherWages && (
                      <p className="text-xs text-muted-foreground italic py-2">
                        No statutory coverage has been configured for your profile. Contact HR for details.
                      </p>
                    )}
                </>
              ) : (
                /* ── Admin portal: statutory coverage + identifier fields ── */
                <>
                  <div className="flex items-start gap-3 pb-1">
                    <div className="w-9 h-9 rounded-xl bg-foreground flex items-center justify-center shrink-0">
                      <FileText className="w-4 h-4 text-primary-foreground" />
                    </div>
                    <div>
                      <h4 className="text-sm font-semibold text-foreground">Statutory Info</h4>
                      <p className="text-xs text-muted-foreground">
                        Social security and statutory compliance information
                      </p>
                    </div>
                  </div>

                  {!isEditing ? (
                    <p className="text-xs text-muted-foreground rounded-lg border border-dashed border-border bg-secondary/20 px-3 py-2">
                      Click{" "}
                      <span className="font-semibold text-foreground">
                        {bankOnFile ? "Edit" : "Edit Statutory"}
                      </span>{" "}
                      to configure PF, ESI, and LWF coverage
                      {!adminStatutoryConfigured ? " for this employee" : ""}.
                    </p>
                  ) : null}

                  <div className="space-y-3">
                    {(
                      [
                        {
                          key: "isPfCovered" as const,
                          label: "PF (Provident Fund)",
                        },
                        {
                          key: "isEsiCovered" as const,
                          label: "ESI (Employee State Insurance)",
                        },
                        {
                          key: "isLwfCovered" as const,
                          label: "LWF (Labour Welfare Fund)",
                        },
                      ] as const
                    ).map(({ key, label }) => {
                      const checked = Boolean(statutory[key]);
                      return (
                        <label
                          key={key}
                          className={`flex items-center gap-3 p-3 rounded-lg border border-border bg-secondary/20 transition-colors ${
                            isEditing ? "hover:bg-secondary/40 cursor-pointer" : "opacity-80"
                          }`}
                        >
                          <div className="relative flex items-center justify-center">
                            <input
                              type="checkbox"
                              checked={checked}
                              disabled={!isEditing}
                              onChange={(e) =>
                                setStatutory((p) => ({ ...p, [key]: e.target.checked }))
                              }
                              className="sr-only"
                            />
                            <div
                              className={`w-5 h-5 rounded border transition-all duration-150 ${
                                checked
                                  ? "border-foreground bg-foreground shadow-[0_0_0_3px_rgba(0,0,0,0.05)]"
                                  : "border-border bg-card"
                              }`}
                            >
                              {checked ? (
                                <Check
                                  size={12}
                                  className="text-primary-foreground absolute"
                                  strokeWidth={3}
                                />
                              ) : null}
                            </div>
                          </div>
                          <span className="text-sm font-medium text-foreground">{label}</span>
                        </label>
                      );
                    })}
                  </div>

                  {statutory.isPfCovered ? (
                    <div className="flex flex-wrap items-end gap-4 py-2 border-b border-border">
                      <div className="flex flex-col gap-1">
                        <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                          PF Number
                        </span>
                        {!isEditing ? (
                          <SensitiveValue
                            value={statutory.pfNumber}
                            maskedValue={employee.pfNumberMasked}
                            revealed={Boolean(revealedValues.adminPfNumber)}
                            onToggle={() => toggleReveal("adminPfNumber")}
                            className="font-mono text-sm font-semibold text-foreground"
                          />
                        ) : (
                        <input
                          type="text"
                          value={statutory.pfNumber || ""}
                          disabled={!isEditing}
                          onChange={(e) => {
                            setStatutory((p) => ({
                              ...p,
                              pfNumber: e.target.value
                                .toUpperCase()
                                .replace(/[^A-Z0-9/]/g, "")
                                .slice(0, 26),
                            }));
                            setStatutoryFieldError("pfNumber");
                          }}
                          onBlur={() => {
                            const msg = validatePfNumber(
                              statutory.pfNumber ?? "",
                              Boolean(statutory.isPfCovered),
                            );
                            setStatutoryFieldError("pfNumber", msg);
                          }}
                          placeholder="PF Number"
                          className={`text-sm font-mono font-semibold bg-secondary/50 border border-border rounded-md px-2.5 py-1.5 w-44 focus:outline-none focus:ring-2 focus:ring-primary/30 disabled:opacity-80 ${fieldErrors.pfNumber ? fieldErrorBorderClass : ""}`}
                        />
                        )}
                        {fieldErrors.pfNumber ? (
                          <p className={fieldErrorTextClass}>{fieldErrors.pfNumber}</p>
                        ) : null}
                      </div>
                      <div className="flex flex-col gap-1">
                        <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                          UAN Number
                        </span>
                        {!isEditing ? (
                          <SensitiveValue
                            value={statutory.uanNumber}
                            maskedValue={employee.uanNumberMasked}
                            revealed={Boolean(revealedValues.adminUanNumber)}
                            onToggle={() => toggleReveal("adminUanNumber")}
                            className="font-mono text-sm font-semibold text-foreground"
                          />
                        ) : (
                        <input
                          type="text"
                          value={statutory.uanNumber || ""}
                          disabled={!isEditing}
                          onChange={(e) => {
                            setStatutory((p) => ({
                              ...p,
                              uanNumber: e.target.value.replace(/\D/g, "").slice(0, 12),
                            }));
                            setStatutoryFieldError("uanNumber");
                          }}
                          onBlur={() => {
                            const msg = validateUanNumber(statutory.uanNumber ?? "");
                            setStatutoryFieldError("uanNumber", msg);
                          }}
                          placeholder="UAN Number"
                          className={`text-sm font-mono font-semibold bg-secondary/50 border border-border rounded-md px-2.5 py-1.5 w-44 focus:outline-none focus:ring-2 focus:ring-primary/30 disabled:opacity-80 ${fieldErrors.uanNumber ? fieldErrorBorderClass : ""}`}
                        />
                        )}
                        {fieldErrors.uanNumber ? (
                          <p className={fieldErrorTextClass}>{fieldErrors.uanNumber}</p>
                        ) : null}
                      </div>
                    </div>
                  ) : null}

                  {statutory.isEsiCovered ? (
                    <div className="flex flex-wrap items-end gap-4 py-2 border-b border-border">
                      <div className="flex flex-col gap-1">
                        <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                          ESI Number
                        </span>
                        {!isEditing ? (
                          <SensitiveValue
                            value={statutory.esiNumber}
                            maskedValue={employee.esiNumberMasked}
                            revealed={Boolean(revealedValues.adminEsiNumber)}
                            onToggle={() => toggleReveal("adminEsiNumber")}
                            className="font-mono text-sm font-semibold text-foreground"
                          />
                        ) : (
                        <input
                          type="text"
                          value={statutory.esiNumber || ""}
                          disabled={!isEditing}
                          onChange={(e) => {
                            setStatutory((p) => ({
                              ...p,
                              esiNumber: e.target.value.replace(/\D/g, "").slice(0, 17),
                            }));
                            setStatutoryFieldError("esiNumber");
                          }}
                          onBlur={() => {
                            const msg = validateEsiNumber(
                              statutory.esiNumber ?? "",
                              Boolean(statutory.isEsiCovered),
                            );
                            setStatutoryFieldError("esiNumber", msg);
                          }}
                          placeholder="ESI Number"
                          className={`text-sm font-mono font-semibold bg-secondary/50 border border-border rounded-md px-2.5 py-1.5 w-56 focus:outline-none focus:ring-2 focus:ring-primary/30 disabled:opacity-80 ${fieldErrors.esiNumber ? fieldErrorBorderClass : ""}`}
                        />
                        )}
                        {fieldErrors.esiNumber ? (
                          <p className={fieldErrorTextClass}>{fieldErrors.esiNumber}</p>
                        ) : null}
                      </div>
                    </div>
                  ) : null}

                  {statutory.isLwfCovered ? (
                    <div className="flex flex-wrap items-end gap-4 py-2 border-b border-border">
                      <div className="flex flex-col gap-1">
                        <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                          LIN Number
                        </span>
                        <input
                          type="text"
                          value={statutory.linNumber || ""}
                          disabled={!isEditing}
                          onChange={(e) => {
                            setStatutory((p) => ({
                              ...p,
                              linNumber: e.target.value
                                .toUpperCase()
                                .replace(/[^A-Z0-9/-]/g, "")
                                .slice(0, 30),
                            }));
                            setStatutoryFieldError("linNumber");
                          }}
                          onBlur={() => {
                            const msg = validateLinNumber(
                              statutory.linNumber ?? "",
                              Boolean(statutory.isLwfCovered),
                            );
                            setStatutoryFieldError("linNumber", msg);
                          }}
                          placeholder="LIN Number"
                          className={`text-sm font-mono font-semibold bg-secondary/50 border border-border rounded-md px-2.5 py-1.5 w-56 focus:outline-none focus:ring-2 focus:ring-primary/30 disabled:opacity-80 ${fieldErrors.linNumber ? fieldErrorBorderClass : ""}`}
                        />
                        {fieldErrors.linNumber ? (
                          <p className={fieldErrorTextClass}>{fieldErrors.linNumber}</p>
                        ) : null}
                      </div>
                    </div>
                  ) : null}

                  <label
                    className={`flex items-center gap-3 py-2 ${
                      isEditing ? "cursor-pointer" : "opacity-80"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={Boolean(statutory.isEarlierMemberOfPensionOnHigherWages)}
                      disabled={!isEditing}
                      onChange={(e) =>
                        setStatutory((p) => ({
                          ...p,
                          isEarlierMemberOfPensionOnHigherWages: e.target.checked,
                        }))
                      }
                      className="h-4 w-4 rounded border-border text-primary-600"
                    />
                    <span>
                      <span className="text-sm font-medium block">
                        Earlier Member of Pension on Higher Wages?
                      </span>
                      <span className="text-xs text-muted-foreground">Check if applicable</span>
                    </span>
                  </label>
                </>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-4 pt-2">
                <CustomMasterFieldsBlock
                  custom={bankCustomMasters}
                  Field={ProfileInfoField}
                  editing={isEditing}
                  subsection="statutory-info"
                />
              </div>
            </div>
          </div>
        </div>
      </EditableSectionCard>
    </div>
  );
}
