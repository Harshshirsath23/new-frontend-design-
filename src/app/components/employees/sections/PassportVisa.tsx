import { useEffect, useState } from "react";
import { useDispatch } from "react-redux";
import { Employee } from "../mockData";
import { Globe, BookOpen, AlertCircle, CheckCircle2, Edit2, Save, X, Send, Eye, EyeOff } from "lucide-react";
import { useAdminSync } from "../../admin/useAdminSync";
import { addNotification } from "../../../../store/slices/notificationSlice";
import { AppDispatch } from "../../../../store";
import { validatePassport } from "../employee-details";
import { useMasterOptions } from "./useMasterOptions";
import { mapEmployeeToEssPassportPayload } from "../../../utils/employeeApiMappers";
import { usePassportVisaMasterOptions } from "./usePassportVisaMasterOptions";
import { useEmployeeFormContext } from "../employee-details/EmployeeFormContext";


interface Props {
  employee: Employee;
  essMode?: boolean;
}

function isExpired(dateStr: string): boolean {
  if (!dateStr) return false;
  return new Date(dateStr) < new Date();
}

function isExpiringSoon(dateStr: string): boolean {
  if (!dateStr) return false;
  const expiry = new Date(dateStr);
  const cutoff = new Date();
  cutoff.setMonth(cutoff.getMonth() + 3);
  return expiry > new Date() && expiry <= cutoff;
}

const VALID_BADGE   = "bg-[#212529] text-[#F8F9FA]";
const EXPIRING_BADGE = "bg-[#6C757D] text-white";
const EXPIRED_BADGE  = "bg-[#CED4DA] text-[#212529]";

function withCurrentOption(options: Array<{ value: string; label: string }>, _value?: string) {
  return options;
}

function resolveSelectValue(
  options: Array<{ value: string; label: string }>,
  current?: string,
): string {
  if (!current) return "";
  if (options.some((o) => o.value === current)) return current;
  const byLabel = options.find(
    (o) => o.label.toLowerCase() === current.toLowerCase(),
  );
  return byLabel?.value ?? current;
}

function labelForSelect(
  options: Array<{ value: string; label: string }>,
  current?: string,
): string {
  if (!current) return "—";
  const match = options.find((o) => o.value === current || o.label === current);
  return match?.label ?? current;
}

function formatDisplayDate(value?: string): string {
  if (!value) return "—";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
}

function maskSensitiveValue(value?: string, visible = 4): string {
  const text = String(value ?? "").trim();
  if (!text) return "";
  if (/[*X]{2,}/i.test(text)) return text;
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
  const display = revealed && raw && !/[*X]{2,}/i.test(raw) ? raw : masked;
  if (!display) return <span className={className}>—</span>;
  const canReveal = Boolean(raw && !/[*X]{2,}/i.test(raw) && raw !== masked);
  return (
    <span className="inline-flex items-center gap-2">
      <span className={className}>{display}</span>
      {canReveal ? (
        <button
          type="button"
          onClick={onToggle}
          className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-current/30 text-current opacity-70 hover:bg-current/10 hover:opacity-100"
          title={revealed ? "Hide value" : "Show value"}
          aria-label={revealed ? "Hide value" : "Show value"}
        >
          {revealed ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
        </button>
      ) : null}
    </span>
  );
}

const passportDarkInput =
  "text-sm font-bold mt-0.5 bg-white/10 border border-white/20 rounded px-2 py-1 text-white w-full focus:outline-none focus:ring-2 focus:ring-white/20";
const passportDarkSelect = passportDarkInput;
const passportDateInput = `${passportDarkInput} [color-scheme:light] cursor-pointer min-h-[2.25rem]`;

function sanitizePassportVisaName(value: string) {
  return value.replace(/[^A-Za-z\s.'-]/g, "").replace(/\s{2,}/g, " ").slice(0, 50);
}

function sanitizePassportVisaAlpha(value: string, maxLength = 80) {
  return value.replace(/[^A-Za-z\s.'-]/g, "").replace(/\s{2,}/g, " ").slice(0, maxLength);
}

function sanitizePassportVisaText(value: string, maxLength = 120) {
  return value.replace(/[^A-Za-z0-9\s.,'()&/-]/g, "").replace(/\s{2,}/g, " ").slice(0, maxLength);
}

function normalizeDateForInput(value?: string): string {
  if (!value) return "";
  const dmy = value.match(/^(\d{2})-(\d{2})-(\d{4})$/);
  if (dmy) return `${dmy[3]}-${dmy[2]}-${dmy[1]}`;
  const iso = value.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;
  return value;
}

const isFutureDate = (value?: string) => {
  if (!value) return false;
  const input = new Date(`${value}T00:00:00`);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return input > today;
};

function getPassportVisaErrors(data: Employee): Record<string, string> {
  const errors: Record<string, string> = {};
  const passportNumber = (data.passportNumber || "").trim();
  if (passportNumber) {
    const pErr = validatePassport(passportNumber);
    if (pErr) errors.passportNumber = pErr;
  }
  if (data.passportIssueDate && isFutureDate(data.passportIssueDate)) {
    errors.passportIssueDate = "Passport issue date cannot be in the future.";
  }
  if (
    data.passportIssueDate &&
    data.passportExpiry &&
    data.passportExpiry <= data.passportIssueDate
  ) {
    errors.passportExpiry = "Passport expiry date must be after issue date.";
  }

  const visaNumber = (data.visaNumber || "").trim();
  if (visaNumber && !/^[A-Za-z0-9/-]{3,30}$/.test(visaNumber)) {
    errors.visaNumber = "Visa number must be 3 to 30 letters, numbers, slash, or hyphen.";
  }
  if (data.visaIssueDate && isFutureDate(data.visaIssueDate)) {
    errors.visaIssueDate = "Visa issue date cannot be in the future.";
  }
  if (data.visaIssueDate && data.visaExpiry && data.visaExpiry <= data.visaIssueDate) {
    errors.visaExpiry = "Visa expiry date must be after issue date.";
  }
  return errors;
}

function withNormalizedPassportDates(employee: Employee): Employee {
  return {
    ...employee,
    passportIssueDate: normalizeDateForInput(employee.passportIssueDate),
    passportExpiry: normalizeDateForInput(employee.passportExpiry),
    visaIssueDate: normalizeDateForInput(employee.visaIssueDate),
    visaExpiry: normalizeDateForInput(employee.visaExpiry),
  };
}

export function PassportVisa({ employee }: Props) {
  const nationalityOptions = useMasterOptions("Nationality");
  const countryOptions = useMasterOptions("Country");
  const { options: passportCategoryOptions } = usePassportVisaMasterOptions("passport-categories");
  const { options: passportStatusOptions } = usePassportVisaMasterOptions("passport-statuses");
  const { options: visaTypeOptions } = usePassportVisaMasterOptions("visa-types");
  const { options: visaStatusOptions } = usePassportVisaMasterOptions("visa-statuses");
  const formContext = useEmployeeFormContext();
  const essReadOnly = formContext?.essReadOnly;
  const draftOnly = !!formContext?.draftOnly && !formContext?.finalSubmitted;
  const [isEditing, setIsEditing] = useState(false);
  const [editedData, setEditedData] = useState(() => withNormalizedPassportDates(employee));
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [revealedValues, setRevealedValues] = useState<Record<string, boolean>>({});
  const { saveSectionWithResult } = useAdminSync();

  useEffect(() => {
    setEditedData(withNormalizedPassportDates(employee));
    setFieldErrors({});
    setIsEditing(false);
    setRevealedValues({});
  }, [employee]);
  const dispatch = useDispatch<AppDispatch>();

  const handleUpdate = (field: keyof Employee, value: string) => {
    setEditedData(prev => ({ ...prev, [field]: value }));
    if (fieldErrors[field]) {
      setFieldErrors(prev => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  const toggleReveal = (key: string) => {
    setRevealedValues((current) => ({ ...current, [key]: !current[key] }));
  };

  const handleSave = async () => {
    const errors = getPassportVisaErrors(editedData);
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      dispatch(addNotification({ type: "warning", message: "Please fix the validation errors in the fields highlighted in red." }));
      return;
    }
    setFieldErrors({});
    // Coerce lookup fields (masters) to their option value (IDs) when possible
    const coerceToId = (value?: string, options?: Array<{ value: string; label: string }>) => {
      if (!value) return value;
      // already looks numeric (id) — keep as-is
      if (/^\d+$/.test(value)) return value;
      if (!options) return value;
      const byValue = options.find((o) => o.value === value);
      if (byValue) return byValue.value;
      const byLabel = options.find((o) => o.label?.toLowerCase() === value.toLowerCase());
      if (byLabel) return byLabel.value;
      return value;
    };

    const coercedData = {
      ...editedData,
      passportCategory: coerceToId(editedData.passportCategory, categorySelectOptions),
      passportStatus: coerceToId(editedData.passportStatus, statusSelectOptions),
      visaType: coerceToId(editedData.visaType, visaTypeSelectOptions),
      visaStatus: coerceToId(editedData.visaStatus, visaStatusSelectOptions),
      nationality: coerceToId(editedData.nationality, nationalitySelectOptions),
      passportCountryOfIssue: coerceToId(editedData.passportCountryOfIssue, passportCountryOptions),
      visaCountry: coerceToId(editedData.visaCountry, visaCountryOptions),
    } as Employee;

    // In draft-only (pre-final-submit) ESS mode, store the data locally and
    // do NOT fire a separate API request — it will be included in the single
    // final-submit POST to /employee/my-profile/.
    if (draftOnly) {
      const visaTypeVal = coercedData.visaType;
      const visaStatusVal = coercedData.visaStatus;
      const passportRecord: Record<string, unknown> = {
        id: coercedData.passportVisaRecordId || undefined,
        passport_number: coercedData.passportNumber || undefined,
        passport_holder_name: coercedData.passportHolderName || coercedData.name || undefined,
        nationality: coercedData.nationality || undefined,
        issue_date: coercedData.passportIssueDate || undefined,
        expiry_date: coercedData.passportExpiry || undefined,
        issue_place: coercedData.passportPlaceOfIssue || undefined,
        issue_country: coercedData.passportCountryOfIssue || undefined,
        passport_category: coercedData.passportCategory || undefined,
        passport_status: coercedData.passportStatus || undefined,
        has_visa: Boolean(
          coercedData.visaNumber ||
            coercedData.visaType ||
            coercedData.visaExpiry ||
            coercedData.visaCountry ||
            coercedData.visaSponsor ||
            coercedData.visaStatus,
        ),
        visa_type_id: /^\d+$/.test(visaTypeVal ?? "") ? visaTypeVal : undefined,
        visa_type: !/^\d+$/.test(visaTypeVal ?? "") ? visaTypeVal : undefined,
        visa_number: coercedData.visaNumber || undefined,
        visa_expiry_date: coercedData.visaExpiry || undefined,
        visa_issue_date: coercedData.visaIssueDate || undefined,
        visa_country: coercedData.visaCountry || undefined,
        visa_sponsor: coercedData.visaSponsor || undefined,
        visa_status_id: /^\d+$/.test(visaStatusVal ?? "") ? visaStatusVal : undefined,
        visa_status: !/^\d+$/.test(visaStatusVal ?? "") ? visaStatusVal : undefined,
      };
      const saved = formContext?.onDraftSave?.(
        "passport_visa_details",
        coercedData,
        { passport_visa_records: [passportRecord] },
      );
      if (saved === false) return;
      dispatch(addNotification({ type: "success", message: "Passport & Visa draft saved." }));
      setIsEditing(false);
      return;
    }

    const result = await saveSectionWithResult(
      'Passport & Visa Details',
      employee,
      coercedData,
    );
    if (!result.ok) {
      if (result.fieldErrors) {
        setFieldErrors((previous) => ({
          ...previous,
          ...result.fieldErrors,
        }));
      }
      return;
    }
    setIsEditing(false);
  };

  const passportExpired      = isExpired(editedData.passportExpiry);
  const passportExpiringSoon = isExpiringSoon(editedData.passportExpiry);
  const visaExpired          = editedData.visaExpiry ? isExpired(editedData.visaExpiry) : false;

  const isPassportEditable = !!employee.editableSections?.includes("passport-details");
  const isVisaEditable = !!employee.editableSections?.includes("visa-details");
  const nationalitySelectOptions = withCurrentOption(nationalityOptions, editedData.nationality);
  const passportCountryOptions = withCurrentOption(countryOptions, editedData.passportCountryOfIssue);
  const visaCountryOptions = withCurrentOption(countryOptions, editedData.visaCountry);
  const categorySelectOptions = withCurrentOption(
    passportCategoryOptions,
    editedData.passportCategory,
  );
  const statusSelectOptions = withCurrentOption(
    passportStatusOptions,
    editedData.passportStatus,
  );
  const visaTypeSelectOptions = withCurrentOption(visaTypeOptions, editedData.visaType);
  const visaStatusSelectOptions = withCurrentOption(visaStatusOptions, editedData.visaStatus);

  const hasVisaData = Boolean(
    editedData.visaCountry ||
      editedData.visaType ||
      editedData.visaNumber ||
      editedData.visaSponsor ||
      editedData.visaStatus ||
      editedData.visaIssueDate ||
      editedData.visaExpiry,
  );

  const getStatusLabel = (editable: boolean) => {
    if (employee.editRequestStatus === 'Pending') return { l: 'Pending Employee Update', c: 'bg-amber-500/10 text-amber-600 border-amber-200' };
    if (employee.editRequestStatus === 'Updated') return { l: 'Updated by Employee', c: 'bg-emerald-500/10 text-emerald-600 border-emerald-200' };
    if (editable) return { l: 'Editable by Employee', c: 'bg-indigo-500/10 text-indigo-600 border-indigo-200' };
    return { l: '', c: '' };
  };

  return (
    <div className="space-y-5 pb-24">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-foreground">Passport & Visa Details</h2>
          <p className="text-sm text-muted-foreground mt-1">Travel document information for {employee.name}</p>
        </div>
        <div className="flex items-center gap-2">
          {isEditing ? (
            <>
              <button onClick={handleSave} className="flex items-center gap-1.5 px-3 py-1.5 bg-primary text-white rounded-lg text-xs font-bold hover:bg-primary/90 transition-all">
                <Save size={12} /> {draftOnly ? "Save Draft" : "Save Changes"}
              </button>
              <button onClick={() => { setEditedData(withNormalizedPassportDates(employee)); setFieldErrors({}); setIsEditing(false); }}
                className="flex items-center gap-1.5 px-3 py-1.5 border border-border rounded-lg text-xs font-bold hover:bg-secondary transition-all">
                <X size={12} /> Cancel
              </button>
            </>
          ) : essReadOnly ? (
            <button
              type="button"
              onClick={() => window.dispatchEvent(new CustomEvent("ess:request_change", { detail: { sectionId: "passport-visa" } }))}
              className="flex items-center gap-1.5 px-3 py-1.5 border border-border rounded-lg text-xs font-bold hover:bg-secondary transition-all"
            >
              <Send size={12} /> Request Change
            </button>
          ) : (
            <button onClick={() => { setFieldErrors({}); setIsEditing(true); }} className="flex items-center gap-1.5 px-3 py-1.5 border border-border rounded-lg text-xs font-bold hover:bg-secondary transition-all">
              <Edit2 size={12} /> Edit
            </button>
          )}
        </div>
      </div>

      {/* ── Passport ──────────────────────────────────────── */}
      <div className="flat-card bg-card p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <div className="flex items-center gap-3">
            <h3 className="text-sm font-bold text-foreground flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-secondary border border-border flex items-center justify-center">
                <Globe className="w-4 h-4 text-foreground" />
              </div>
              Passport Details
            </h3>
            {(() => {
              const s = getStatusLabel(isPassportEditable);
              return s.l ? (
                <span className={`text-[9px] font-black uppercase tracking-widest px-2 py-0.5 rounded border transition-all ${s.c}`}>
                  {s.l}
                </span>
              ) : null;
            })()}
          </div>

          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              {passportExpired ? (
                <span className={`flex items-center gap-1.5 text-[10px] uppercase tracking-wider font-bold px-2.5 py-1 rounded-md ${EXPIRED_BADGE}`}>
                  <AlertCircle className="w-3.5 h-3.5" /> Expired
                </span>
              ) : passportExpiringSoon ? (
                <span className={`flex items-center gap-1.5 text-[10px] uppercase tracking-wider font-bold px-2.5 py-1 rounded-md ${EXPIRING_BADGE}`}>
                  <AlertCircle className="w-3.5 h-3.5" /> Expiring Soon
                </span>
              ) : (
                <span className={`flex items-center gap-1.5 text-[10px] uppercase tracking-wider font-bold px-2.5 py-1 rounded-md ${VALID_BADGE}`}>
                  <CheckCircle2 className="w-3.5 h-3.5" /> Valid
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Passport card — flat dark treatment */}
        <div className="bg-foreground text-primary-foreground rounded-lg p-6 mb-2">
          <div className="flex justify-between items-start mb-5">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-primary-foreground/60">Republic of India</p>
              <p className="text-base font-bold mt-0.5">Passport</p>
            </div>
            <Globe className="w-8 h-8 text-primary-foreground/30" />
          </div>
          <div className="grid grid-cols-2 gap-6 mb-5">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-primary-foreground/60">Passport Number</p>
              {isEditing ? (
                <>
                  <input type="text" value={editedData.passportNumber || ''} onChange={e => handleUpdate('passportNumber', e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8))}
                    className={`text-base font-mono font-bold mt-0.5 bg-white/10 border rounded px-2 py-1 text-white w-full focus:outline-none ${fieldErrors.passportNumber ? "hrms-field-error-input" : "border-white/20"}`} />
                  {fieldErrors.passportNumber ? <p className="hrms-field-error text-xs">{fieldErrors.passportNumber}</p> : null}
                </>
              ) : (
                <p className="text-base font-mono font-bold mt-0.5">
                  <SensitiveValue
                    value={editedData.passportNumber}
                    maskedValue={employee.passportNumberMasked}
                    revealed={Boolean(revealedValues.passportNumber)}
                    onToggle={() => toggleReveal("passportNumber")}
                    className="font-mono"
                  />
                </p>
              )}
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-primary-foreground/60">Nationality</p>
              {isEditing && nationalitySelectOptions.length ? (
                <select
                  value={resolveSelectValue(nationalitySelectOptions, editedData.nationality)}
                  onChange={e => {
                    const opt = nationalitySelectOptions.find((o) => o.value === e.target.value);
                    handleUpdate('nationality', opt?.value ?? e.target.value);
                  }}
                  className="text-base font-bold mt-0.5 bg-white/10 border border-white/20 rounded px-2 py-1 text-white w-full focus:outline-none">
                  <option value="">Select Nationality</option>
                  {nationalitySelectOptions.map((option) => (
                    <option key={option.value} value={option.value}>{option.label}</option>
                  ))}
                </select>
              ) : isEditing ? (
                <input type="text" value={editedData.nationality || ''} onChange={e => handleUpdate('nationality', sanitizePassportVisaAlpha(e.target.value))}
                  maxLength={80}
                  className="text-base font-bold mt-0.5 bg-white/10 border border-white/20 rounded px-2 py-1 text-white w-full focus:outline-none" />
              ) : (
                <p className="text-base font-bold mt-0.5">
                  {labelForSelect(nationalitySelectOptions, editedData.nationality)}
                </p>
              )}
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 pt-4 border-t border-primary-foreground/20">
            <div className="sm:col-span-2 lg:col-span-3">
              <p className="text-[10px] font-bold uppercase tracking-widest text-primary-foreground/60">
                Holder Name
              </p>
              {isEditing ? (
                <input
                  type="text"
                  value={editedData.passportHolderName || editedData.name}
                  onChange={(e) => handleUpdate("passportHolderName", sanitizePassportVisaName(e.target.value))}
                  maxLength={50}
                  className={passportDarkInput}
                />
              ) : (
                <p className="text-sm font-bold mt-0.5">
                  {editedData.passportHolderName || editedData.name || "—"}
                </p>
              )}
            </div>

            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-primary-foreground/60">
                Place of Issue
              </p>
              {isEditing ? (
                <input
                  type="text"
                  value={editedData.passportPlaceOfIssue || ""}
                  onChange={(e) => handleUpdate("passportPlaceOfIssue", sanitizePassportVisaAlpha(e.target.value))}
                  maxLength={80}
                  className={passportDarkInput}
                />
              ) : (
                <p className="text-sm font-bold mt-0.5">
                  {editedData.passportPlaceOfIssue || "—"}
                </p>
              )}
            </div>

            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-primary-foreground/60">
                Country of Issue
              </p>
              {isEditing && passportCountryOptions.length ? (
                <select
                  value={resolveSelectValue(
                    passportCountryOptions,
                    editedData.passportCountryOfIssue,
                  )}
                  onChange={(e) => {
                    const opt = passportCountryOptions.find((o) => o.value === e.target.value);
                    handleUpdate("passportCountryOfIssue", opt?.value ?? e.target.value);
                  }}
                  className={passportDarkSelect}
                >
                  <option value="">Select Country of Issue</option>
                  {passportCountryOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              ) : isEditing ? (
                <input
                  type="text"
                  value={editedData.passportCountryOfIssue || ""}
                  onChange={(e) => handleUpdate("passportCountryOfIssue", sanitizePassportVisaAlpha(e.target.value))}
                  maxLength={80}
                  className={passportDarkInput}
                />
              ) : (
                <p className="text-sm font-bold mt-0.5">
                  {labelForSelect(
                    passportCountryOptions,
                    editedData.passportCountryOfIssue,
                  )}
                </p>
              )}
            </div>

            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-primary-foreground/60">
                Category
              </p>
              {isEditing ? (
                <select
                  value={resolveSelectValue(
                    categorySelectOptions,
                    editedData.passportCategory,
                  )}
                  onChange={(e) => {
                    const opt = categorySelectOptions.find((o) => o.value === e.target.value);
                    handleUpdate("passportCategory", opt?.value ?? e.target.value);
                  }}
                  className={passportDarkSelect}
                >
                  <option value="">
                    {categorySelectOptions.length
                      ? "Select Category"
                      : "No categories in master — add under Masters"}
                  </option>
                  {categorySelectOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              ) : (
                <p className="text-sm font-bold mt-0.5">
                  {labelForSelect(categorySelectOptions, editedData.passportCategory)}
                </p>
              )}
            </div>

            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-primary-foreground/60">
                Status
              </p>
              {isEditing ? (
                <select
                  value={resolveSelectValue(statusSelectOptions, editedData.passportStatus)}
                  onChange={(e) => {
                    const opt = statusSelectOptions.find((o) => o.value === e.target.value);
                    handleUpdate("passportStatus", opt?.value ?? e.target.value);
                  }}
                  className={passportDarkSelect}
                >
                  <option value="">
                    {statusSelectOptions.length
                      ? "Select Status"
                      : "No statuses in master — add under Masters"}
                  </option>
                  {statusSelectOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              ) : (
                <p className="text-sm font-bold mt-0.5">
                  {labelForSelect(statusSelectOptions, editedData.passportStatus)}
                </p>
              )}
            </div>

            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-primary-foreground/60">
                Issue Date
              </p>
              {isEditing ? (
                <>
                  <input
                    type="date"
                    value={editedData.passportIssueDate || ""}
                    onChange={(e) => handleUpdate("passportIssueDate", e.target.value)}
                    className={`${passportDarkInput} [color-scheme:light] cursor-pointer min-h-[2.25rem] ${fieldErrors.passportIssueDate ? "hrms-field-error-input" : "border-white/20"}`}
                  />
                  {fieldErrors.passportIssueDate ? <p className="hrms-field-error text-xs">{fieldErrors.passportIssueDate}</p> : null}
                </>
              ) : (
                <p className="text-sm font-bold mt-0.5">
                  {formatDisplayDate(editedData.passportIssueDate)}
                </p>
              )}
            </div>

            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-primary-foreground/60">
                Expiry Date
              </p>
              {isEditing ? (
                <>
                  <input
                    type="date"
                    value={editedData.passportExpiry || ""}
                    onChange={(e) => handleUpdate("passportExpiry", e.target.value)}
                    className={`${passportDarkInput} [color-scheme:light] cursor-pointer min-h-[2.25rem] ${fieldErrors.passportExpiry ? "hrms-field-error-input" : "border-white/20"}`}
                  />
                  {fieldErrors.passportExpiry ? <p className="hrms-field-error text-xs">{fieldErrors.passportExpiry}</p> : null}
                </>
              ) : (
                <p className="text-sm font-bold mt-0.5">
                  {formatDisplayDate(editedData.passportExpiry)}
                </p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* ── Visa ─────────────────────────────────────────── */}
      <div className="flat-card bg-card p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <div className="flex items-center gap-3">
            <h3 className="text-sm font-bold text-foreground flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-secondary border border-border flex items-center justify-center">
                <BookOpen className="w-4 h-4 text-foreground" />
              </div>
              Visa Details
            </h3>
            <span className={`text-[9px] font-black uppercase tracking-widest px-2 py-0.5 rounded border transition-all ${getStatusLabel(isVisaEditable).c}`}>
               {getStatusLabel(isVisaEditable).l}
            </span>
          </div>

          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              {(editedData.visaStatus || visaExpired) && (
                <span
                  className={`flex items-center gap-1.5 text-[10px] uppercase tracking-wider font-bold px-2.5 py-1 rounded-md ${
                    visaExpired ||
                    labelForSelect(visaStatusSelectOptions, editedData.visaStatus)
                      .toLowerCase()
                      .includes("expired")
                      ? EXPIRED_BADGE
                      : VALID_BADGE
                  }`}
                >
                  {visaExpired ? (
                    <AlertCircle className="w-3.5 h-3.5" />
                  ) : (
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  )}
                  {labelForSelect(visaStatusSelectOptions, editedData.visaStatus) || (visaExpired ? "Expired" : "Active")}
                </span>
              )}
            </div>
          </div>
        </div>

        {hasVisaData || isEditing ? (
          <div className="bg-background border border-border rounded-lg p-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-4">
              <div className="space-y-1">
                <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Visa Country</p>
                {isEditing && visaCountryOptions.length ? (
                  <select
                    value={resolveSelectValue(visaCountryOptions, editedData.visaCountry)}
                    onChange={(e) => {
                      const opt = visaCountryOptions.find((o) => o.value === e.target.value);
                      handleUpdate("visaCountry", opt?.value ?? e.target.value);
                    }}
                    className="text-sm font-semibold text-foreground bg-secondary/50 border border-border rounded-md px-2 py-1.5 w-full focus:outline-none focus:ring-1 focus:ring-primary/30"
                  >
                    <option value="">Select Visa Country</option>
                    {visaCountryOptions.map((option) => (
                      <option key={option.value} value={option.value}>{option.label}</option>
                    ))}
                  </select>
                ) : isEditing ? (
                  <input type="text" value={editedData.visaCountry || ""} onChange={(e) => handleUpdate("visaCountry", sanitizePassportVisaAlpha(e.target.value))}
                    maxLength={80}
                    className="text-sm font-semibold text-foreground bg-secondary/50 border border-border rounded-md px-2 py-1.5 w-full focus:outline-none focus:ring-1 focus:ring-primary/30" />
                ) : (
                  <p className="text-sm font-semibold text-foreground">{labelForSelect(visaCountryOptions, editedData.visaCountry)}</p>
                )}
              </div>

              <div className="space-y-1">
                <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Visa Type</p>
                {isEditing ? (
                  <select
                    value={resolveSelectValue(visaTypeSelectOptions, editedData.visaType)}
                    onChange={(e) => {
                      const opt = visaTypeSelectOptions.find((o) => o.value === e.target.value);
                      handleUpdate("visaType", opt?.value ?? e.target.value);
                    }}
                    className="text-sm font-semibold text-foreground bg-secondary/50 border border-border rounded-md px-2 py-1.5 w-full focus:outline-none focus:ring-1 focus:ring-primary/30"
                  >
                    <option value="">
                      {visaTypeSelectOptions.length ? "Select Visa Type" : "No visa types in master — add under Masters"}
                    </option>
                    {visaTypeSelectOptions.map((option) => (
                      <option key={option.value} value={option.value}>{option.label}</option>
                    ))}
                  </select>
                ) : (
                  <p className="text-sm font-semibold text-foreground">{labelForSelect(visaTypeSelectOptions, editedData.visaType)}</p>
                )}
              </div>

              <div className="space-y-1">
                <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Visa Sponsor</p>
                {isEditing ? (
                  <input type="text" value={editedData.visaSponsor || ""} onChange={(e) => handleUpdate("visaSponsor", sanitizePassportVisaText(e.target.value))}
                    maxLength={120}
                    className="text-sm font-semibold text-foreground bg-secondary/50 border border-border rounded-md px-2 py-1.5 w-full focus:outline-none focus:ring-1 focus:ring-primary/30" />
                ) : (
                  <p className="text-sm font-semibold text-foreground">{editedData.visaSponsor || "—"}</p>
                )}
              </div>

              <div className="space-y-1">
                <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Visa Status</p>
                {isEditing ? (
                  <select
                    value={resolveSelectValue(visaStatusSelectOptions, editedData.visaStatus)}
                    onChange={(e) => {
                      const opt = visaStatusSelectOptions.find((o) => o.value === e.target.value);
                      handleUpdate("visaStatus", opt?.value ?? e.target.value);
                    }}
                    className="text-sm font-semibold text-foreground bg-secondary/50 border border-border rounded-md px-2 py-1.5 w-full focus:outline-none focus:ring-1 focus:ring-primary/30"
                  >
                    <option value="">
                      {visaStatusSelectOptions.length ? "Select Status" : "No statuses in master — add under Masters"}
                    </option>
                    {visaStatusSelectOptions.map((option) => (
                      <option key={option.value} value={option.value}>{option.label}</option>
                    ))}
                  </select>
                ) : (
                  <p className="text-sm font-semibold text-foreground">{labelForSelect(visaStatusSelectOptions, editedData.visaStatus)}</p>
                )}
              </div>

              <div className="space-y-1 md:col-span-2">
                <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Visa Number</p>
                {isEditing ? (
                  <>
                    <input type="text" value={editedData.visaNumber || ""} onChange={(e) => handleUpdate("visaNumber", e.target.value.toUpperCase().replace(/[^A-Z0-9/-]/g, "").slice(0, 30))}
                      className={`text-sm font-semibold text-foreground bg-secondary/50 border rounded-md px-2 py-1.5 w-full focus:outline-none focus:ring-1 focus:ring-primary/30 ${fieldErrors.visaNumber ? "hrms-field-error-input" : "border-border"}`} />
                    {fieldErrors.visaNumber ? <p className="hrms-field-error text-xs">{fieldErrors.visaNumber}</p> : null}
                  </>
                ) : (
                  <p className="text-sm font-semibold text-foreground">
                    <SensitiveValue
                      value={editedData.visaNumber}
                      maskedValue={employee.visaNumberMasked}
                      revealed={Boolean(revealedValues.visaNumber)}
                      onToggle={() => toggleReveal("visaNumber")}
                      className="font-mono"
                    />
                  </p>
                )}
              </div>

              <div className="space-y-1">
                <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Visa Issue Date</p>
                {isEditing ? (
                  <>
                    <input type="date" value={editedData.visaIssueDate || ""} onChange={(e) => handleUpdate("visaIssueDate", e.target.value)}
                      className={`text-sm font-semibold text-foreground bg-secondary/50 border rounded-md px-2 py-1.5 w-full focus:outline-none focus:ring-1 focus:ring-primary/30 ${fieldErrors.visaIssueDate ? "hrms-field-error-input" : "border-border"}`} />
                    {fieldErrors.visaIssueDate ? <p className="hrms-field-error text-xs">{fieldErrors.visaIssueDate}</p> : null}
                  </>
                ) : (
                  <p className="text-sm font-semibold text-foreground">{formatDisplayDate(editedData.visaIssueDate)}</p>
                )}
              </div>

              <div className="space-y-1">
                <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Visa Expiry</p>
                {isEditing ? (
                  <>
                    <input type="date" value={editedData.visaExpiry || ""} onChange={(e) => handleUpdate("visaExpiry", e.target.value)}
                      className={`text-sm font-semibold text-foreground bg-secondary/50 border rounded-md px-2 py-1.5 w-full focus:outline-none focus:ring-1 focus:ring-primary/30 ${fieldErrors.visaExpiry ? "hrms-field-error-input" : "border-border"}`} />
                    {fieldErrors.visaExpiry ? <p className="hrms-field-error text-xs">{fieldErrors.visaExpiry}</p> : null}
                  </>
                ) : (
                  <p className="text-sm font-semibold text-foreground">{formatDisplayDate(editedData.visaExpiry)}</p>
                )}
              </div>
            </div>
          </div>
        ) : (
          <div className="bg-background border border-dashed border-border rounded-lg p-10 text-center">
            <BookOpen className="w-8 h-8 mx-auto mb-3 text-muted-foreground opacity-30" />
            <p className="text-sm font-medium text-muted-foreground">No visa information available</p>
          </div>
        )}
      </div>
    </div>
  );
}
