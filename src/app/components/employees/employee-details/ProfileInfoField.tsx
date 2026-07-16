import { useEffect, useRef, useState, type HTMLAttributes } from "react";
import { cn } from "../../ui/utils";

interface ProfileInfoFieldProps {
  label: string;
  value: string;
  editing?: boolean;
  onChange?: (v: string) => void;
  type?: "text" | "date" | "email" | "tel" | "number" | "textarea" | "select";
  options?: Array<{ value: string; label: string; disabled?: boolean }>;
  readOnly?: boolean;
  placeholder?: string;
  className?: string;
  error?: string | null;
  min?: string;
  max?: string;
  searchValue?: string;
  onSearch?: (v: string) => void;
  loadingOptions?: boolean;
  searchPlaceholder?: string;
  hasMoreOptions?: boolean;
  loadingMoreOptions?: boolean;
  onLoadMoreOptions?: () => void;
  inlineDropdown?: boolean;
  forceDropdownBelow?: boolean;
  maxLength?: number;
  sanitize?: (value: string) => string;
}

const PERSON_NAME_LABELS = new Set([
  "First Name",
  "Middle Name",
  "Last Name",
  "Father's Name",
  "Spouse's Name",
  "Emergency Contact Name",
  "Nominee Name",
  "Guardian Name",
]);

const STRICT_SINGLE_NAME_LABELS = new Set([
  "First Name",
  "Middle Name",
  "Last Name",
]);

type InputMode = HTMLAttributes<HTMLInputElement>["inputMode"];

type InputRule = {
  maxLength?: number;
  inputMode?: InputMode;
  sanitize: (value: string) => string;
};

function cleanSpaces(value: string) {
  return value.replace(/\s{2,}/g, " ");
}

function sanitizePersonName(value: string, maxLength = 50) {
  return value.replace(/[^A-Za-z\s.'-]/g, "").replace(/\s{2,}/g, " ").slice(0, maxLength);
}

function sanitizeSingleName(value: string, maxLength = 50) {
  return value.replace(/[^A-Za-z]/g, "").slice(0, maxLength);
}

function sanitizeAlphaText(value: string, maxLength = 80) {
  return cleanSpaces(value.replace(/[^A-Za-z\s.'-]/g, "")).slice(0, maxLength);
}

function sanitizeGeneralText(value: string, maxLength = 120) {
  return cleanSpaces(value.replace(/[^A-Za-z0-9\s.,'()&/-]/g, "")).slice(0, maxLength);
}

function sanitizeFreeText(value: string, maxLength = 300) {
  return cleanSpaces(value.replace(/[^A-Za-z0-9\s.,'()&/:;#@+-]/g, "")).slice(0, maxLength);
}

function sanitizeDecimal(value: string, maxLength = 12) {
  const cleaned = value.replace(/[^0-9.]/g, "");
  const parts = cleaned.split(".");
  const normalized = parts.length > 1 ? `${parts[0]}.${parts.slice(1).join("")}` : cleaned;
  return normalized.slice(0, maxLength);
}

function sanitizeEmailInput(value: string) {
  const cleaned = value.replace(/\s/g, "").replace(/[^A-Za-z0-9._%+\-@]/g, "");
  const [local = "", ...domainParts] = cleaned.split("@");
  const domain = domainParts.join("").replace(/@/g, "");
  return domainParts.length ? `${local}@${domain}`.slice(0, 254) : local.slice(0, 254);
}

function getFieldInputRule(label: string, type: ProfileInfoFieldProps["type"]): InputRule | undefined {
  if (type === "date" || type === "select") return undefined;
  const baseLabel = label.trim();
  const lower = baseLabel.toLowerCase();

  if (lower.includes("email")) {
    return {
      maxLength: 254,
      sanitize: sanitizeEmailInput,
    };
  }
  if (STRICT_SINGLE_NAME_LABELS.has(baseLabel)) {
    return {
      maxLength: 50,
      sanitize: (value) => sanitizeSingleName(value, 50),
    };
  }
  if (PERSON_NAME_LABELS.has(baseLabel) || lower === "name" || lower.includes("holder name")) {
    return {
      maxLength: 50,
      sanitize: (value) => sanitizePersonName(value, 50),
    };
  }
  if (lower.includes("mobile") || lower.includes("phone") || lower.includes("contact")) {
    return {
      maxLength: 10,
      inputMode: "numeric",
      sanitize: (value) => value.replace(/\D/g, "").slice(0, 10),
    };
  }
  if (lower.includes("aadhaar") || lower.includes("aadhar") || lower.includes("uan")) {
    return {
      maxLength: 12,
      inputMode: "numeric",
      sanitize: (value) => value.replace(/\D/g, "").slice(0, 12),
    };
  }
  if (lower.includes("esi") || lower.includes("esic")) {
    return {
      maxLength: 17,
      inputMode: "numeric",
      sanitize: (value) => value.replace(/\D/g, "").slice(0, 17),
    };
  }
  if (lower.includes("account number")) {
    return {
      maxLength: 17,
      inputMode: "numeric",
      sanitize: (value) => value.replace(/\D/g, "").slice(0, 17),
    };
  }
  if (lower.includes("pincode") || lower.includes("pin code") || lower.includes("postal")) {
    return {
      maxLength: 6,
      inputMode: "numeric",
      sanitize: (value) => value.replace(/\D/g, "").slice(0, 6),
    };
  }
  if (/\bpan\b/.test(lower)) {
    return {
      maxLength: 10,
      sanitize: (value) => value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 10),
    };
  }
  if (lower.includes("ifsc")) {
    return {
      maxLength: 11,
      sanitize: (value) => value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 11),
    };
  }
  if (lower.includes("passport number")) {
    return {
      maxLength: 8,
      sanitize: (value) => value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8),
    };
  }
  if (lower.includes("visa number")) {
    return {
      maxLength: 30,
      sanitize: (value) => value.toUpperCase().replace(/[^A-Z0-9/-]/g, "").slice(0, 30),
    };
  }
  if (lower.includes("pf number")) {
    return {
      maxLength: 25,
      sanitize: (value) => value.toUpperCase().replace(/[^A-Z0-9/]/g, "").slice(0, 25),
    };
  }
  if (/\b(lin|lwf)\b/.test(lower)) {
    return {
      maxLength: 30,
      sanitize: (value) => value.toUpperCase().replace(/[^A-Z0-9/-]/g, "").slice(0, 30),
    };
  }
  if (lower.includes("policy number")) {
    return {
      maxLength: 17,
      sanitize: (value) => value.toUpperCase().replace(/[^A-Z0-9/-]/g, "").slice(0, 17),
    };
  }
  if (lower.includes("%") || lower.includes("percentage") || lower.includes("cgpa") || lower.includes("amount") || lower.includes("salary")) {
    return {
      maxLength: 12,
      inputMode: "decimal",
      sanitize: (value) => sanitizeDecimal(value, 12),
    };
  }
  if (lower === "grade" || lower.endsWith(" grade")) {
    return {
      maxLength: 20,
      sanitize: (value) => sanitizeAlphaText(value, 20),
    };
  }
  if (lower.includes("company")) {
    return {
      maxLength: 150,
      sanitize: (value) => sanitizeGeneralText(value, 150),
    };
  }
  if (
    lower.includes("city") ||
    lower.includes("state") ||
    lower.includes("country") ||
    lower.includes("nationality") ||
    lower.includes("religion") ||
    lower.includes("caste") ||
    lower.includes("relationship") ||
    lower.includes("occupation") ||
    lower.includes("department") ||
    lower.includes("designation") ||
    lower.includes("job title") ||
    lower.includes("location") ||
    lower.includes("qualification") ||
    lower.includes("specialization") ||
    lower.includes("institution") ||
    lower.includes("university") ||
    lower.includes("board") ||
    lower.includes("language") ||
    lower.includes("proficiency") ||
    lower.includes("provider") ||
    lower.includes("bank name") ||
    lower.includes("branch") ||
    lower.includes("place")
  ) {
    return {
      maxLength: 80,
      sanitize: (value) => sanitizeAlphaText(value, 80),
    };
  }
  if (
    lower.includes("address") ||
    lower.includes("landmark") ||
    lower.includes("reason") ||
    lower.includes("responsibilities") ||
    lower.includes("technologies") ||
    lower.includes("details") ||
    lower.includes("mark") ||
    type === "textarea"
  ) {
    return {
      maxLength: type === "textarea" ? 300 : 160,
      sanitize: (value) => sanitizeFreeText(value, type === "textarea" ? 300 : 160),
    };
  }
  if (type === "text" || type === "tel" || type === "email" || type === "number") {
    return {
      maxLength: 120,
      sanitize: (value) => sanitizeGeneralText(value, 120),
    };
  }
  return undefined;
}

function getFieldRuleMessage(label: string, type: ProfileInfoFieldProps["type"], maxLength?: number): string | null {
  if (type === "date" || type === "select") return null;
  const baseLabel = label.trim();
  const lower = baseLabel.toLowerCase();
  if (lower.includes("email")) return "Format: name@example.com.";
  if (STRICT_SINGLE_NAME_LABELS.has(baseLabel)) return "Only alphabets are allowed. No spaces, numbers, or special characters.";
  if (PERSON_NAME_LABELS.has(baseLabel) || lower === "name" || lower.includes("holder name")) {
    return "Only alphabets, spaces, dot, apostrophe, or hyphen are allowed.";
  }
  if (lower.includes("mobile") || lower.includes("phone") || lower.includes("contact")) return "Enter exactly 10 digits.";
  if (lower.includes("aadhaar") || lower.includes("aadhar") || lower.includes("uan")) return "Enter exactly 12 digits.";
  if (lower.includes("esi") || lower.includes("esic")) return "Enter up to 17 digits.";
  if (lower.includes("account number")) return "Enter 14 to 17 digits.";
  if (lower.includes("pincode") || lower.includes("pin code") || lower.includes("postal")) return "Enter exactly 6 digits.";
  if (/\bpan\b/.test(lower)) return "Format: 10 uppercase letters/numbers.";
  if (lower.includes("ifsc")) return "Format: 11 uppercase letters/numbers.";
  if (lower.includes("passport number")) return "Format: up to 8 uppercase letters/numbers.";
  if (lower.includes("visa number")) return "Letters, numbers, slash, or hyphen only.";
  if (lower.includes("pf number")) return "Uppercase letters, numbers, and slash only.";
  if (/\b(lin|lwf)\b/.test(lower)) return "Uppercase letters, numbers, slash, or hyphen only.";
  if (lower.includes("policy number")) return "Uppercase letters, numbers, slash, or hyphen only.";
  if (lower.includes("%") || lower.includes("percentage") || lower.includes("cgpa")) return "Enter a numeric value only.";
  if (lower.includes("coverage amount")) {
    return maxLength
      ? `Enter numbers only, up to ${maxLength} characters (max 2 decimal places).`
      : "Enter a valid amount with up to 2 decimal places.";
  }
  if (lower.includes("amount") || lower.includes("salary")) {
    return maxLength ? `Enter numbers only, up to ${maxLength} characters.` : "Enter numbers only.";
  }
  if (lower === "grade" || lower.endsWith(" grade")) return "Only alphabets are allowed, up to 20 characters.";
  if (lower.includes("company")) return "Letters, numbers, spaces, and . ' ( ) & / - are allowed.";
  if (type === "textarea") return `Allowed text up to ${maxLength ?? 300} characters.`;
  return maxLength ? `Allowed characters only, up to ${maxLength} characters.` : null;
}

function getFieldInputError(label: string, type: ProfileInfoFieldProps["type"], value: string, maxLength?: number): string | null {
  const raw = value.trim();
  if (!raw || type === "date" || type === "select") return null;
  const baseLabel = label.trim();
  const lower = baseLabel.toLowerCase();
  if (maxLength && raw.length > maxLength) return `Maximum ${maxLength} characters allowed.`;
  if (lower.includes("email")) return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(raw) ? null : "Enter a valid email address.";
  if (STRICT_SINGLE_NAME_LABELS.has(baseLabel)) return /^[A-Za-z]+$/.test(raw) ? null : "Only alphabets are allowed.";
  if (PERSON_NAME_LABELS.has(baseLabel) || lower === "name" || lower.includes("holder name")) {
    return /^[A-Za-z][A-Za-z\s.'-]*$/.test(raw) ? null : "Only valid name characters are allowed.";
  }
  if (lower.includes("mobile") || lower.includes("phone") || lower.includes("contact")) return /^\d{10}$/.test(raw) ? null : "Enter exactly 10 digits.";
  if (lower.includes("aadhaar") || lower.includes("aadhar") || lower.includes("uan")) return /^\d{12}$/.test(raw) ? null : "Enter exactly 12 digits.";
  if (lower.includes("esi") || lower.includes("esic")) return /^\d{1,17}$/.test(raw) ? null : "Enter up to 17 digits.";
  if (lower.includes("account number")) return /^\d{14,17}$/.test(raw) ? null : "Enter 14 to 17 digits.";
  if (lower.includes("pincode") || lower.includes("pin code") || lower.includes("postal")) return /^\d{6}$/.test(raw) ? null : "Enter exactly 6 digits.";
  if (/\bpan\b/.test(lower)) return /^[A-Z0-9]{10}$/.test(raw) ? null : "Enter 10 uppercase letters/numbers.";
  if (lower.includes("ifsc")) return /^[A-Z0-9]{11}$/.test(raw) ? null : "Enter 11 uppercase letters/numbers.";
  if (lower.includes("passport number")) return /^[A-Z0-9]{1,8}$/.test(raw) ? null : "Only uppercase letters/numbers are allowed.";
  if (lower.includes("visa number")) return /^[A-Z0-9/-]{1,30}$/.test(raw) ? null : "Only uppercase letters, numbers, slash, or hyphen are allowed.";
  if (lower.includes("pf number")) return /^[A-Z0-9/]{1,25}$/.test(raw) ? null : "Only uppercase letters, numbers, and slash are allowed.";
  if (/\b(lin|lwf)\b/.test(lower)) return /^[A-Z0-9/-]{1,30}$/.test(raw) ? null : "Only uppercase letters, numbers, slash, or hyphen are allowed.";
  if (lower.includes("policy number")) return /^[A-Z0-9/-]{1,17}$/.test(raw) ? null : "Only uppercase letters, numbers, slash, or hyphen are allowed.";
  if (lower.includes("%") || lower.includes("percentage") || lower.includes("cgpa") || lower.includes("amount") || lower.includes("salary")) {
    if (lower.includes("coverage amount")) {
      return /^\d+(\.\d{1,2})?$/.test(raw) ? null : "Enter a valid amount with up to 2 decimal places.";
    }
    return /^\d+(\.\d+)?$/.test(raw) ? null : "Enter a numeric value.";
  }
  if (lower === "grade" || lower.endsWith(" grade")) return /^[A-Za-z\s.'-]+$/.test(raw) ? null : "Only alphabets are allowed.";
  if (lower.includes("company")) return /^[A-Za-z0-9][A-Za-z0-9\s.,'()&/-]*$/.test(raw) ? null : "Company name contains invalid characters.";
  return null;
}

function resolveRejectedInputMessage(
  nextValue: string,
  cleaned: string,
  fieldRule: InputRule | undefined,
  ruleMessage: string | null,
  inputMaxLength?: number,
): string | null {
  if (!fieldRule || cleaned === nextValue) return null;

  if (inputMaxLength && nextValue.length > inputMaxLength) {
    const sanitized = fieldRule.sanitize(nextValue);
    if (sanitized.length > inputMaxLength && cleaned === sanitized.slice(0, inputMaxLength)) {
      return `Maximum ${inputMaxLength} characters allowed.`;
    }
  }

  return ruleMessage;
}

export function ProfileInfoField({
  label,
  value,
  editing,
  onChange,
  type = "text",
  options,
  readOnly = false,
  placeholder,
  className,
  error,
  min,
  max,
  searchValue = "",
  onSearch,
  loadingOptions = false,
  searchPlaceholder,
  hasMoreOptions = false,
  loadingMoreOptions = false,
  onLoadMoreOptions,
  inlineDropdown = false,
  forceDropdownBelow = false,
  maxLength,
  sanitize,
}: ProfileInfoFieldProps) {
  const [open, setOpen] = useState(false);
  const [openUpward, setOpenUpward] = useState(false);
  const [rejectedInputMessage, setRejectedInputMessage] = useState<string | null>(null);
  const dropdownRef = useRef<HTMLDivElement | null>(null);
  const isSearching = Boolean(searchValue.trim());
  const selectOptions = options?.length
    ? options.some((option) => option.value === value) || !value || isSearching
      ? options
      : [{ value, label: value }, ...options]
    : undefined;

  const selectedOption = selectOptions?.find(
    (option) => option.value === value || option.label === value,
  );
  const selectedLabel = selectedOption?.label;
  const display = value === "" ? "—" : selectedLabel ?? value;
  const effectiveType: ProfileInfoFieldProps["type"] = onSearch || selectOptions?.length ? "select" : type;
  const fieldRule = getFieldInputRule(label, effectiveType);
  const inputMaxLength = maxLength ?? fieldRule?.maxLength;
  const ruleMessage = fieldRule ? getFieldRuleMessage(label, effectiveType, inputMaxLength) : null;
  const ruleError = fieldRule ? getFieldInputError(label, effectiveType, value, inputMaxLength) : null;
  const hasValidatedValue = Boolean(fieldRule && value.trim());
  const isRuleValid = hasValidatedValue && !ruleError && !error;
  const cleanInput = (nextValue: string) => {
    const cleaned = sanitize
      ? sanitize(nextValue)
      : fieldRule
        ? fieldRule.sanitize(nextValue)
        : nextValue;
    return inputMaxLength ? cleaned.slice(0, inputMaxLength) : cleaned;
  };
  const handleTextChange = (nextValue: string) => {
    const cleaned = cleanInput(nextValue);
    setRejectedInputMessage(
      resolveRejectedInputMessage(nextValue, cleaned, fieldRule, ruleMessage, inputMaxLength),
    );
    onChange?.(cleaned);
  };
  const controlClass = cn(
    "w-full rounded-lg border border-border bg-secondary/40 px-3 py-2 text-sm font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-primary/20",
    (error || ruleError || rejectedInputMessage) && "border-rose-500 focus:ring-rose-500/25 hrms-field-error-input",
    isRuleValid && !rejectedInputMessage && "border-emerald-500 focus:ring-emerald-500/25",
  );

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!dropdownRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  return (
    <div className={cn("space-y-1.5", className)}>
      <span className="block text-[11px] font-semibold text-muted-foreground tracking-wide">{label}</span>
      {editing && !readOnly ? (
        <>
          {onSearch ? (
            <div className="relative" ref={dropdownRef}>
              <button
                type="button"
                onClick={(event) => {
                  if (!open) {
                    const rect = event.currentTarget.getBoundingClientRect();
                    const spaceBelow = window.innerHeight - rect.bottom;
                    const spaceAbove = rect.top;
                    setOpenUpward(spaceBelow < 320 && spaceAbove > spaceBelow);
                  }
                  setOpen((current) => !current);
                }}
                className={cn(controlClass, "flex min-h-10 items-center justify-between text-left")}
              >
                <span className={value ? "text-foreground" : "text-muted-foreground"}>
                  {value ? display : placeholder ?? `Select ${label}`}
                </span>
                <span className="text-xs text-muted-foreground">v</span>
              </button>
              {open ? (
                <div className={cn(
                  "z-50 w-full overflow-hidden rounded-lg border border-border bg-background shadow-lg",
                  inlineDropdown
                    ? "relative mt-1"
                    : cn(
                        "absolute",
                        !forceDropdownBelow && openUpward ? "bottom-full mb-1" : "top-full mt-1",
                      ),
                )}>
                  <div className="border-b border-border p-2">
                    <input
                      type="search"
                      value={searchValue}
                      onChange={(e) => onSearch(e.target.value)}
                      placeholder={searchPlaceholder ?? `Search ${label}...`}
                      className={controlClass}
                      autoFocus
                    />
                  </div>
                  <div
                    className="max-h-64 snap-y snap-proximity scroll-pb-4 overflow-y-auto pb-4 pt-1"
                    onScroll={(event) => {
                      const target = event.currentTarget;
                      const nearBottom = target.scrollTop + target.clientHeight >= target.scrollHeight - 12;
                      if (nearBottom && hasMoreOptions && !loadingMoreOptions) onLoadMoreOptions?.();
                    }}
                  >
                    <button
                      type="button"
                      className="w-full px-3 py-2 text-left text-sm text-muted-foreground hover:bg-secondary"
                      onMouseDown={(event) => {
                        event.preventDefault();
                        onChange?.("");
                        setOpen(false);
                      }}
                    >
                      {loadingOptions ? `Loading ${label}...` : placeholder ?? `Select ${label}`}
                    </button>
                    {(selectOptions ?? []).length ? (
                      (selectOptions ?? []).map((option) => (
                        <button
                          key={option.value}
                          type="button"
                          disabled={(option as any).disabled}
                          className={cn(
                            "w-full snap-start scroll-mb-3 whitespace-normal break-words px-3 py-2 text-left text-sm leading-5 hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-50",
                            option.value === value && "bg-primary/10 font-semibold text-primary",
                          )}
                          onMouseDown={(event) => {
                            event.preventDefault();
                            onChange?.(option.value);
                            setOpen(false);
                          }}
                        >
                          {option.label}
                        </button>
                      ))
                    ) : (
                      <div className="px-3 py-3 text-sm text-muted-foreground">
                        {loadingOptions ? "Loading..." : "No matching options"}
                      </div>
                    )}
                    {hasMoreOptions ? (
                      <button
                        type="button"
                        disabled={loadingMoreOptions}
                        className="w-full border-t border-border px-3 py-2 text-left text-sm font-semibold text-primary hover:bg-primary/10 disabled:cursor-wait disabled:opacity-60"
                        onMouseDown={(event) => {
                          event.preventDefault();
                          onLoadMoreOptions?.();
                        }}
                      >
                        {loadingMoreOptions ? "Loading more..." : "Load more"}
                      </button>
                    ) : null}
                  </div>
                </div>
              ) : null}
            </div>
          ) : selectOptions?.length ? (
              <select
                value={value}
                onChange={(e) => onChange?.(e.target.value)}
                className={controlClass}
              >
                <option value="">
                  {loadingOptions ? `Loading ${label}...` : placeholder ?? `Select ${label}`}
                </option>
                {(selectOptions ?? []).map((option) => (
                  <option key={option.value} value={option.value} disabled={(option as any).disabled}>
                    {option.label}
                  </option>
                ))}
              </select>
          ) : type === "textarea" ? (
            <textarea
              value={value}
              onChange={(e) => handleTextChange(e.target.value)}
              placeholder={placeholder}
              maxLength={inputMaxLength}
              rows={3}
              className={controlClass}
            />
          ) : (
            <input
              type={type}
              value={value}
              min={type === "date" || type === "number" ? min : undefined}
              max={type === "date" || type === "number" ? max : undefined}
              maxLength={type === "text" || type === "email" || type === "tel" ? inputMaxLength : undefined}
              inputMode={fieldRule?.inputMode}
              onChange={(e) => handleTextChange(e.target.value)}
              placeholder={placeholder}
              className={controlClass}
            />
          )}
          {error ? <p className="hrms-field-error text-xs">{error}</p> : null}
          {!error && (ruleError || rejectedInputMessage) ? (
            <p className="text-xs text-rose-600">
              {ruleError ?? rejectedInputMessage}
            </p>
          ) : null}
        </>
      ) : (
        <div className="w-full rounded-lg border border-border bg-secondary/30 px-3 py-2 text-sm font-semibold text-foreground min-h-10 flex items-center shadow-sm">
          {display}
        </div>
      )}
    </div>
  );
}
