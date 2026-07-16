import {
  useState,
  useEffect,
  useCallback,
  useRef,
  useMemo,
  type ReactNode,
  type InputHTMLAttributes,
  type SelectHTMLAttributes,
  type ElementType,
  type FormEvent,
} from "react";
import { useNavigate } from "react-router";
import { toast } from "sonner";
import { useDispatch, useSelector } from "react-redux";
import { useQueryClient, useQuery } from "@tanstack/react-query";
import { addAdminEmployee } from "@/store/slices/adminSlice";
import { Employee, normalizeLegacyEmployee } from "@/app/components/employees/mockData";
import {
  createEmployee,
  getFormerEmployees,
  listAddEmployeeShiftDefinitions,
  rehireEmployee,
  saveDraft,
  type AddEmployeePayload,
  type AddEmployeeResponse,
  type FormerEmployee,
  type RehirePayload,
} from "@/api/addEmployeeApi";
import {
  extractHrmsFieldErrors,
  getHrmsApiErrorData,
  resolveHrmsApiErrorMessage,
} from "@/api/apiErrorUtils";
import api from "@/api/client";
import { lookupBankByIfsc } from "@/api/employeeModuleApi";
import { probationInputToDays } from "@/app/api/employeeEmploymentDetails";
import {
  User,
  Briefcase,
  Clock,
  CreditCard,
  Calendar,
  FileText,
  Shield,
  Search,
  Mail,
  Hash,
  Phone,
  MapPin,
  UserPlus,
  Building2,
  RefreshCw,
  Eye,
  EyeOff,
  Upload,
  X,
  Check,
  AlertCircle,
  CheckCircle,
  ChevronDown,
  Loader2,
  ArrowLeft,
  Save,
  ExternalLink,
  GraduationCap,
  Plus,
  Trash2,
  Monitor,
  Home,
} from "lucide-react";
import { MasterSelect } from "@/app/components/ui/MasterSelect";
import { SearchableSelect } from "@/app/components/ui/SearchableSelect";
import {
  MasterDropdown,
  MasterMultiDropdown,
  MasterSearchableDropdown,
} from "@/app/components/ui/MasterDropdown";
import { BulkImportTab } from "./BulkImportTab";
// import { useSystemRoleOptions } from "@/app/hooks/useSystemRoles";
import { FacilitiesSelect } from "@/app/components/employees/FacilitiesSelect";
import {
  PICKUP_DROP_FACILITY_OPTIONS,
  YES_NO_FACILITY_OPTIONS,
} from "@/app/constants/facilitiesOptions";
import { useMasterList } from "@/app/modules/masters/hooks";
import type { MasterRecord } from "@/app/modules/masters/types";
import {
  validateAccountNumber,
  validateAadhaarNumber,
  validateIfscCode,
  validatePanNumber,
} from "@/app/utils/bankStatutoryValidation";
import {
  sanitizePersonNameInput,
  validatePersonName,
} from "@/app/utils/personNameValidation";
import {
  sanitizeAlphanumeric,
  sanitizeAlphanumericSpaces,
  sanitizeEmployeeCode,
  sanitizeIntegerInput,
  sanitizeRemarksInput,
  validateAgencyName,
  validateAssetId,
  validateAssetName,
  validateEmployeeCode,
  validateHeight,
  validateReferenceNumber,
  validateRemarksText,
  validateSpouseName,
  validateWeight,
} from "@/app/utils/employeeFieldValidation";

// ═══════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════

interface UploadedFile {
  name: string;
  size: number;
  type: string;
  url: string;
}

interface FormState {
  seriesMode: string;
  employeeSeries: string;
  employeeId: string;
  firstName: string;
  lastName: string;
  dob: string;
  aadhaarNumber: string;
  gender: string;
  reportingManager: string;
  status: string;
  joiningDate: string;
  referredBy: string;
  allowSelfFill: boolean;
  probationPeriod: string;
  probationUnit: string;
  email: string;
  phoneCode: string;
  phone: string;
  emergencyName: string;
  emergencyPhone: string;
  fathersName: string;
  spouseName: string;
  photo: UploadedFile | null;
  department: string;
  designation: string;
  employmentType: string;
  workLocation: string;
  shiftType: string;
  workStart: string;
  workEnd: string;
  trackingMode: string;
  salaryStructure: string;
  basicSalary: string;
  bankName: string;
  bankId: string;
  branchName: string;
  accountHolderName: string;
  accountNumber: string;
  accountType: string;
  ifscCode: string;
  taxId: string;
  leavePolicy: string;
  annualLeave: string;
  sickLeave: string;
  username: string;
  password: string;
  role: string;
  sendInvite: boolean;
  salutation: string;
  attendanceSchemeId: string;
  shiftAssignmentId: string;
  assetCategory: string;
  assetCondition: string;
  assetName: string;
  assetId: string;
  serialNumber: string;
  assignDate: string;
  returnDate: string;
  assetStatus: string;
  assetRemarks: string;
  activeTab: "new" | "rehire" | "bulk";
  // NEW FIELDS
  bgcStatus: string;
  bgcAgency: string;
  bgcVerifiedBy: string;
  bgcReference: string;
  bgcCompletionDate: string;
  bgcRemarks: string;
  rehireDate: string;
  rehireRemarks: string;
  restoreSalary: boolean;
  restoreAssets: boolean;
  restoreLeaves: boolean;
  formerEmployeeId: string;
  height: string;
  weight: string;
  // Facilities
  foodEligibility: string;
  wfhEligibility: string;
  cabFacility: string;
  pickupDrop: string;
  route: string;
  // Statutory Info
  pfEnabled: boolean;
  esIEnabled: boolean;
  lwfEnabled: boolean;
  pfNumber: string;
  uanNumber: string;
  esiNumber: string;
  lwfNumber: string;
  pensionOnHigherWages: boolean;
  // Payment Mode
  paymentType: string;
  // Job Details Enhancement - 6 new dropdowns
  supportToClientList: string;
  grade: string;
  costCenter: string;
  division: string;
  onsiteDirector: string;
  batch: string;
  // Additional Job Details Fields (13 new)
  client: string;
  employeeCategory: string;
  team: string;
  headCount: string;
  incrementDueMonth: string;
  building: string;
  floor: string;
  // Basic Information - Qualification
  qualification: string;
  // Attendance Settings - Shift Schedule
  shiftSchedule: string;
  // Leave Configuration - Leave Entitlement
  leaveEntitlement: string;
}

type Errors = Partial<Record<keyof FormState, string>>;
type Touched = Partial<Record<keyof FormState, boolean>>;

const ADD_EMPLOYEE_API_TO_FORM: Partial<Record<string, keyof FormState>> = {
  employee_code: "employeeId",
  first_name: "firstName",
  last_name: "lastName",
  date_of_birth: "dob",
  official_email: "email",
  mobile_number: "phone",
  emergency_contact_number: "emergencyPhone",
  aadhaar_number: "aadhaarNumber",
  joining_date: "joiningDate",
  employment_type: "employmentType",
  department: "department",
  designation: "designation",
  work_location: "workLocation",
  shift_schedule: "shiftSchedule",
  shift: "shiftSchedule",
  attendance_tracking_mode: "trackingMode",
  salary_structure: "salaryStructure",
  basic_salary: "basicSalary",
  pan_number: "taxId",
  leave_policy: "leavePolicy",
  payment_type: "paymentType",
  gender: "gender",
  salutation: "salutation",
  employee_category: "employeeCategory",
  grade: "grade",
  reporting_manager: "reportingManager",
  spouse_name: "spouseName",
  agency_name: "bgcAgency",
  reference_number: "bgcReference",
  background_remarks: "bgcRemarks",
  height: "height",
  weight: "weight",
};

const ADD_EMPLOYEE_FIELD_TO_SECTION: Partial<Record<keyof FormState, string>> = {
  salutation: "s-basic",
  firstName: "s-basic",
  lastName: "s-basic",
  dob: "s-basic",
  gender: "s-basic",
  email: "s-basic",
  phone: "s-basic",
  emergencyName: "s-basic",
  emergencyPhone: "s-basic",
  employeeSeries: "s-job",
  employeeId: "s-job",
  department: "s-job",
  designation: "s-job",
  employmentType: "s-job",
  workLocation: "s-job",
  joiningDate: "s-job",
  reportingManager: "s-job",
  shiftSchedule: "s-attendance",
  trackingMode: "s-attendance",
  aadhaarNumber: "s-statutory",
  taxId: "s-statutory",
  accountType: "s-payment",
  accountNumber: "s-payment",
  ifscCode: "s-payment",
  bankName: "s-payment",
  height: "s-facilities",
  weight: "s-facilities",
  assetName: "s-assets",
  assetId: "s-assets",
  assetCategory: "s-assets",
  assignDate: "s-assets",
  spouseName: "s-basic",
  bgcAgency: "s-background",
  bgcReference: "s-background",
  bgcRemarks: "s-background",
  assetRemarks: "s-assets",
};

function mapAddEmployeeApiErrorsToForm(apiErrors: Record<string, string>): Errors {
  const mapped: Errors = {};
  for (const [apiKey, message] of Object.entries(apiErrors)) {
    if (apiKey === "bank_account" && message) {
      mapped.ifscCode = message;
      continue;
    }
    const formKey = ADD_EMPLOYEE_API_TO_FORM[apiKey];
    if (formKey) mapped[formKey] = message;
  }
  return mapped;
}

function focusAddEmployeeField(field?: keyof FormState) {
  if (!field) return;
  window.setTimeout(() => {
    const el = document.getElementById(`field-${field}`);
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    const focusable = el.querySelector<HTMLElement>(
      "input, select, textarea, button, [tabindex]:not([tabindex='-1'])",
    );
    focusable?.focus();
  }, 250);
}

// ═══════════════════════════════════════════════════════════
// CONSTANTS
// ═══════════════════════════════════════════════════════════

const SECTIONS = [
  { id: "s-verify", label: "Employee Verification", Icon: Search },
  { id: "s-basic", label: "Basic Information", Icon: User },
  { id: "s-job", label: "Job Details", Icon: Briefcase },
  { id: "s-attendance", label: "Attendance Settings", Icon: Clock },
  { id: "s-leave", label: "Leave Configuration", Icon: Calendar },
  { id: "s-background", label: "Background Check", Icon: Shield },
  { id: "s-assets", label: "Asset Management", Icon: Monitor },
  { id: "s-facilities", label: "Facilities", Icon: Home },
  { id: "s-statutory", label: "Statutory Info", Icon: FileText },
  { id: "s-payment", label: "Payment Mode", Icon: CreditCard },
  { id: "s-account", label: "Account Access", Icon: Shield },
];

const DEPTS = [
  "Engineering",
  "Product",
  "Design",
  "Marketing",
  "Sales",
  "Human Resources",
  "Finance",
  "Operations",
  "Legal",
];
const ROLES = [
  "Software Engineer",
  "Senior Software Engineer",
  "Engineering Manager",
  "Product Manager",
  "UX / UI Designer",
  "Marketing Specialist",
  "Sales Executive",
  "HR Business Partner",
  "Finance Analyst",
  "Operations Lead",
];
const SALARY_STRUCTS = ["Standard", "Senior", "Executive", "Contract", "Intern / Trainee"];
const LEAVE_POLICIES = [
  { v: "standard", l: "Standard Policy  — 24 AL + 12 SL" },
  { v: "senior", l: "Senior Policy    — 30 AL + 15 SL" },
  { v: "executive", l: "Executive Policy — 36 AL + 18 SL" },
  { v: "contract", l: "Contract Policy  — 14 AL + 7 SL" },
];
const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const PHONE_CODES = [
  { v: "+1", l: "+1 (US)" },
  { v: "+44", l: "+44 (UK)" },
  { v: "+91", l: "+91 (IN)" },
  { v: "+49", l: "+49 (DE)" },
  { v: "+33", l: "+33 (FR)" },
  { v: "+81", l: "+81 (JP)" },
  { v: "+86", l: "+86 (CN)" },
  { v: "+61", l: "+61 (AU)" },
  { v: "+65", l: "+65 (SG)" },
];

const SERIES = [
  { v: "EMP", l: "EMP - Standard" },
  { v: "TECH", l: "TECH - Technology" },
  { v: "SALES", l: "SALES - Sales" },
  { v: "HR", l: "HR - Human Resources" },
];

const GENDER_OPTS = [
  { v: "male", l: "Male" },
  { v: "female", l: "Female" },
  { v: "others", l: "Others" },
];

const normalizeEmployeeSeriesCode = (code?: string | null) =>
  (code || "").replace(/[^a-z0-9]/gi, "").toUpperCase();

const normalizeEmployeeCode = (value: string) => sanitizeEmployeeCode(value);

const genId = (companyCode?: string | null) => {
  const code = normalizeEmployeeSeriesCode(companyCode);
  const sequence = Math.floor(10000 + Math.random() * 90000);
  return code ? `${code}${sequence}` : String(sequence);
};
const genPwd = () => {
  const c = "ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789@#$!";
  return Array.from({ length: 14 }, () => c[Math.floor(Math.random() * c.length)]).join("");
};
const fmtSize = (b: number) =>
  b < 1024
    ? `${b} B`
    : b < 1048576
      ? `${(b / 1024).toFixed(1)} KB`
      : `${(b / 1048576).toFixed(1)} MB`;

const INIT: FormState = {
  seriesMode: "manual",
  employeeSeries: "",
  employeeId: "",
  firstName: "",
  lastName: "",
  dob: "",
  aadhaarNumber: "",
  gender: "",
  reportingManager: "",
  status: "ACTIVE",
  joiningDate: "",
  referredBy: "",
  allowSelfFill: false,
  probationPeriod: "90",
  probationUnit: "days",

  email: "",
  phoneCode: "+91",
  phone: "",
  emergencyName: "",
  emergencyPhone: "",
  fathersName: "",
  spouseName: "",
  photo: null,
  department: "",
  designation: "",
  employmentType: "",
  workLocation: "",
  shiftType: "general",
  workStart: "09:00",
  workEnd: "18:00",
  trackingMode: "biometric",
  salaryStructure: "",
  basicSalary: "",
  bankName: "",
  bankId: "",
  branchName: "",
  accountHolderName: "",
  accountNumber: "",
  accountType: "",
  ifscCode: "",
  taxId: "",
  leavePolicy: "",
  annualLeave: "",
  sickLeave: "",
  username: "",
  password: "",
  role: "employee",
  sendInvite: true,
  salutation: "",
  attendanceSchemeId: "",
  shiftAssignmentId: "",
  assetCategory: "",
  assetCondition: "",
  assetName: "",
  assetId: "",
  serialNumber: "",
  assignDate: "",
  returnDate: "",
  assetStatus: "ASSIGNED",
  assetRemarks: "",
  activeTab: "new",
  rehireDate: "",
  rehireRemarks: "",
  restoreSalary: false,
  restoreAssets: false,
  restoreLeaves: false,
  formerEmployeeId: "",
  height: "",
  weight: "",
  bgcStatus: "",
  bgcAgency: "",
  bgcVerifiedBy: "",
  bgcReference: "",
  bgcCompletionDate: "",
  bgcRemarks: "",
  // Facilities
  foodEligibility: "",
  wfhEligibility: "",
  cabFacility: "",
  pickupDrop: "",
  route: "",
  // Statutory Info
  pfEnabled: false,
  esIEnabled: false,
  lwfEnabled: false,
  pfNumber: "",
  uanNumber: "",
  esiNumber: "",
  lwfNumber: "",
  pensionOnHigherWages: false,
  // Payment Mode
  paymentType: "",
  // Job Details Enhancement
  supportToClientList: "",
  grade: "",
  costCenter: "",
  division: "",
  onsiteDirector: "",
  batch: "",
  // Additional Job Details Fields
  client: "",
  employeeCategory: "",
  team: "",
  headCount: "",
  incrementDueMonth: "",
  building: "",
  floor: "",
  // Basic Information
  qualification: "",
  // Attendance Settings
  shiftSchedule: "",
  // Leave Configuration
  leaveEntitlement: "",
};

const NEW_EMPLOYEE_REQUIRED_FIELDS: (keyof FormState)[] = [
  "salutation",
  "employeeSeries",
  "employeeId",
  "firstName",
  "lastName",
  "dob",
  "gender",
  "status",
  "email",
  "phone",
  "department",
  "designation",
  "employmentType",
  "workLocation",
  "aadhaarNumber",
];

const COMPANY_SCOPED_JOB_FIELDS: (keyof FormState)[] = [
  "department",
  "designation",
  "grade",
  "division",
  "costCenter",
  "reportingManager",
];

const REHIRE_REQUIRED_FIELDS: (keyof FormState)[] = [
  "formerEmployeeId",
  "rehireDate",
  ...NEW_EMPLOYEE_REQUIRED_FIELDS.filter((field) => field !== "employeeSeries" && field !== "employeeId" && field !== "joiningDate"),
];

const getRequiredFields = (activeTab: FormState["activeTab"]) =>
  activeTab === "rehire" ? REHIRE_REQUIRED_FIELDS : NEW_EMPLOYEE_REQUIRED_FIELDS;

const BANK_PAYMENT_CODES = new Set(["BANK", "BANK_TRANSFER", "NEFT", "RTGS", "IMPS"]);
const ALLOWED_PAYMENT_CODES = new Set(["CASH", ...BANK_PAYMENT_CODES]);

function paymentTypeKey(paymentType: MasterRecord): string {
  return String(paymentType.code ?? paymentType.name ?? paymentType.label ?? "")
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

function paymentTypeLabel(paymentType: MasterRecord): string {
  const key = paymentTypeKey(paymentType);
  if (isBankPaymentType(paymentType)) return "Bank Transfer";
  if (key === "CASH") return "Cash";
  return String(paymentType.label ?? paymentType.name ?? paymentType.code ?? paymentType.id);
}

function isAllowedPaymentType(paymentType: MasterRecord): boolean {
  return ALLOWED_PAYMENT_CODES.has(paymentTypeKey(paymentType)) || isBankPaymentType(paymentType);
}

function isBankPaymentType(paymentType: MasterRecord): boolean {
  if (typeof paymentType.requires_bank_account === "boolean") {
    return paymentType.requires_bank_account;
  }
  return BANK_PAYMENT_CODES.has(paymentTypeKey(paymentType));
}

function paymentTypeRequiresBankAccount(
  paymentTypeId: string,
  paymentTypes: MasterRecord[] | undefined,
): boolean {
  if (!paymentTypeId) return false;
  const selected = paymentTypes?.find((item) => String(item.id) === paymentTypeId);
  if (!selected) return false;
  return isBankPaymentType(selected);
}

// ═══════════════════════════════════════════════════════════
// PRIMITIVES
// ═══════════════════════════════════════════════════════════

function FF({
  label,
  icon,
  required,
  error,
  ok,
  hint,
  children,
  span2,
  id,
}: {
  label: string;
  icon?: ReactNode;
  required?: boolean;
  error?: string;
  ok?: boolean;
  hint?: string;
  children: ReactNode;
  span2?: boolean;
  id?: string;
}) {
  const hasError = Boolean(error);
  return (
    <div className={span2 ? "sm:col-span-2" : ""} id={id}>
      <label
        className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider mb-2"
        style={{ color: hasError ? '#f70909' : undefined }}
      >
        {icon && (
          <span style={{ color: hasError ? '#f70909' : undefined }} className="shrink-0">
            {icon}
          </span>
        )}
        <span>
          {label}
          {required && <span className="ml-1" style={{ color: '#f70909' }}>*</span>}
        </span>
      </label>
      <div
        className={hasError ? "rounded-lg" : ""}
        style={
          hasError
            ? {
              border: '1px solid #f70909',
              backgroundColor: 'rgba(247,9,9,0.04)',
              boxShadow: '0 0 0 3px rgba(247,9,9,0.08)'
            }
            : undefined
        }
      >
        {children}
      </div>
      {error ? (
        <div className="flex items-center gap-1 mt-1.5 text-xs text-destructive font-medium">
          <AlertCircle size={14} strokeWidth={2} />
          <span>{error}</span>
        </div>
      ) : hint ? (
        <p className="mt-1.5 text-xs text-muted-foreground">{hint}</p>
      ) : null}
    </div>
  );
}

function Inp({
  err,
  success,
  icon,
  wfull = true,
  ...p
}: InputHTMLAttributes<HTMLInputElement> & {
  err?: boolean;
  success?: boolean;
  icon?: ReactNode;
  wfull?: boolean;
}) {
  return (
    <div className="relative">
      {icon && (
        <div className="form-control-icon-left">
          {icon}
        </div>
      )}
      <input
        {...p}
        id={p.id}
        className={[
          "form-control",
          wfull ? "w-full" : "",
          icon ? "form-control--icon-left" : "",
          err ? "form-control--error" : "",
          success && !err ? "form-control--success border-success" : "",
          p.readOnly ? "opacity-60 cursor-not-allowed" : "",
          p.className || "",
        ]
          .filter(Boolean)
          .join(" ")}
      />

    </div>
  );
}

function Sel({
  err,
  success,
  opts,
  ph,
  ...p
}: SelectHTMLAttributes<HTMLSelectElement> & {
  err?: boolean;
  success?: boolean;
  opts: { v: string; l: string }[];
  ph?: string;
}) {
  const { value, onChange } = p;

  return (
    <div className={[err ? "rounded-lg ring-1 ring-destructive" : "", success && !err ? "rounded-lg ring-1 ring-success" : ""].filter(Boolean).join(" ")}>
      <SearchableSelect
        value={String(value ?? "")}
        onChange={(nextValue) => {
          onChange?.({ target: { value: nextValue } } as any);
        }}
        options={opts.map((o) => ({ value: o.v, label: o.l }))}
        placeholder={ph}
        id={p.id}
      />
    </div>
  );
}

function MultiSel({
  opts,
  sel,
  onChange,
  ph = "Select…",
  id,
}: {
  opts: string[];
  sel: string[];
  onChange: (v: string[]) => void;
  ph?: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const h = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, []);
  const toggle = (v: string) => onChange(sel.includes(v) ? sel.filter((s) => s !== v) : [...sel, v]);
  return (
    <div ref={ref} className="relative">
      <button
        id={id}
        type="button"
        onClick={() => setOpen(!open)}
        className="flat-input w-full h-9 px-3 text-sm flex items-center justify-between gap-2 text-left"
      >
        <span className={`truncate ${sel.length ? "text-foreground" : "text-muted-foreground"}`}>
          {sel.length ? sel.join(", ") : ph}
        </span>
        <ChevronDown
          size={13}
          className={`text-muted-foreground shrink-0 transition-transform duration-150 ${open ? "rotate-180" : ""
            }`}
        />
      </button>
      {open && (
        <div className="absolute top-full left-0 right-0 mt-1 bg-card border border-border rounded-lg shadow-lg z-50 py-1 overflow-hidden">
          {opts.map((o) => (
            <button
              key={o}
              type="button"
              onClick={() => toggle(o)}
              className="w-full px-3 py-2 text-sm flex items-center gap-2.5 hover:bg-secondary transition-colors text-left"
            >
              <span
                className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-all ${sel.includes(o) ? "bg-foreground border-foreground" : "border-border bg-card"
                  }`}
              >
                {sel.includes(o) && (
                  <Check size={10} className="text-primary-foreground" strokeWidth={3} />
                )}
              </span>
              <span className="text-foreground">{o}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function PhoneInp({
  cc,
  ph,
  onCC,
  onPh,
  err,
  id,
}: {
  cc: string;
  ph: string;
  onCC: (v: string) => void;
  onPh: (v: string) => void;
  err?: boolean;
  id?: string;
}) {
  return (
    <div className={`flex h-11 items-center form-control p-0 border border-border rounded-xl bg-card ${err ? "border-destructive" : ""}`}>
      <SearchableSelect
        value={cc}
        onChange={onCC}
        options={PHONE_CODES.map((c) => ({ value: c.v, label: c.l }))}
        searchable={false}
        className="shrink-0 w-[125px]"
        buttonClassName="h-11 rounded-l-xl rounded-r-none border-0 border-r border-border bg-secondary px-3 text-sm font-medium flex items-center"
      />
      <input
        type="tel"
        id={id}
        value={ph}
        onChange={(e) => onPh(e.target.value)}
        placeholder="Phone number"
        className="flex-1 h-11 px-3 text-sm bg-transparent focus:outline-none focus:outline-none text-foreground placeholder:text-muted-foreground border-0"
      />
    </div>
  );
}

function MaskInp({
  val,
  onChange,
  ph = "••••••••",
  onBlur,
  id,
  disabled = false,
  autoComplete = "new-password",
}: {
  val: string;
  onChange: (v: string) => void;
  ph?: string;
  onBlur?: () => void;
  id?: string;
  disabled?: boolean;
  autoComplete?: string;
}) {
  const [show, setShow] = useState(false);
  const [readOnly, setReadOnly] = useState(true);
  return (
    <div className="flex h-10 form-control overflow-hidden p-0 border border-border rounded-lg bg-card">
      <input
        id={id}
        type={show ? "text" : "password"}
        name="new-employee-temporary-password"
        autoComplete={autoComplete}
        readOnly={readOnly}
        onFocus={() => setReadOnly(false)}
        value={val}
        onChange={(e) => onChange(e.target.value)}
        onBlur={onBlur}
        placeholder={ph}
        disabled={disabled}
        className="flex-1 px-3 text-sm bg-transparent focus:outline-none text-foreground placeholder:text-muted-foreground font-mono border-0 disabled:cursor-not-allowed disabled:opacity-60"
      />
      <button
        type="button"
        onClick={() => setShow(!show)}
        tabIndex={-1}
        className="w-10 flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors shrink-0"
      >
        {show ? <EyeOff size={16} /> : <Eye size={16} />}
      </button>
    </div>
  );
}

function SearchSel({
  value,
  onChange,
  opts,
  ph = "Search…",
  id,
}: {
  value: string;
  onChange: (v: string) => void;
  opts: { v: string; l: string }[];
  ph?: string;
  id?: string;
}) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const ref = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const filtered = opts.filter((o) => o.l.toLowerCase().includes(q.toLowerCase()));
  const selected = opts.find((o) => o.v === value);

  useEffect(() => {
    const h = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
        setQ("");
      }
    };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, []);

  return (
    <div ref={ref} className="relative">
      <button
        id={id}
        type="button"
        onClick={() => {
          setOpen(!open);
          setTimeout(() => inputRef.current?.focus(), 50);
          setQ("");
        }}
        className="form-control w-full flex items-center justify-between gap-2 text-left px-3"
      >
        <span className={selected ? "text-foreground truncate" : "text-muted-foreground"}>
          {selected?.l ?? ph}
        </span>
        <ChevronDown
          size={16}
          className={`text-muted-foreground shrink-0 transition-transform duration-150 ${open ? "rotate-180" : ""
            }`}
        />
      </button>
      {open && (
        <div className="absolute top-full left-0 right-0 mt-1 bg-card dark:bg-slate-900 border border-border dark:border-slate-700 rounded-lg shadow-lg z-50 overflow-hidden">
          <div className="p-2 border-b border-border dark:border-slate-700">
            <div className="relative">
              <Search
                size={13}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground dark:text-slate-400 pointer-events-none"
              />
              <input
                ref={inputRef}
                type="text"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search managers…"
                className="w-full h-8 pl-9 pr-3 text-xs bg-background dark:bg-slate-800 rounded-md border border-border dark:border-slate-700 focus:outline-none focus:border-foreground/40 dark:focus:border-slate-500 text-foreground dark:text-white placeholder:text-muted-foreground dark:placeholder:text-slate-400"
              />
            </div>
          </div>
          <div className="max-h-44 overflow-y-auto py-1">
            {filtered.length === 0 ? (
              <p className="px-3 py-2.5 text-xs text-muted-foreground dark:text-slate-400">No results</p>
            ) : (
              filtered.map((o) => (
                <button
                  key={o.v}
                  type="button"
                  onClick={() => {
                    onChange(o.v);
                    setOpen(false);
                    setQ("");
                  }}
                  className={`w-full px-3 py-2 text-sm text-left transition-colors flex items-center gap-2 ${value === o.v
                    ? "bg-secondary font-medium text-foreground"
                    : "hover:bg-secondary text-foreground"
                    }`}
                >
                  {value === o.v && (
                    <Check size={12} className="text-foreground shrink-0" strokeWidth={2.5} />
                  )}
                  <span className={value === o.v ? "" : "pl-[20px]"}>{o.l}</span>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function Toggle({
  on,
  setOn,
  label,
  desc,
}: {
  on: boolean;
  setOn: (v: boolean) => void;
  label: string;
  desc?: string;
}) {
  return (
    <div
      className="flex items-center justify-between gap-6 p-4 rounded-lg border border-border bg-secondary/30 cursor-pointer select-none"
      onClick={() => setOn(!on)}
    >
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-foreground">{label}</p>
        {desc && <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">{desc}</p>}
      </div>
      <div
        className={`relative shrink-0 w-10 rounded-full transition-colors duration-200 ${on ? "bg-foreground" : "bg-muted"
          }`}
        style={{ height: "22px" }}
      >
        <span
          className={`absolute top-[3px] left-[3px] w-4 h-4 rounded-full bg-card shadow transition-transform duration-200 ${on ? "translate-x-[18px]" : ""
            }`}
        />
      </div>
    </div>
  );
}

function FileUp({
  label,
  file,
  onChange,
  accept = "*",
}: {
  label: string;
  file: UploadedFile | null;
  onChange: (f: UploadedFile | null) => void;
  accept?: string;
}) {
  const [drag, setDrag] = useState(false);
  const ref = useRef<HTMLInputElement>(null);
  const handle = (f: File) => {
    const url = URL.createObjectURL(f);
    onChange({ name: f.name, size: f.size, type: f.type, url });
  };

  if (file)
    return (
      <div className="flex items-center gap-3 p-3 rounded-lg border border-border bg-card">
        <div className="w-8 h-8 rounded-lg bg-secondary flex items-center justify-center shrink-0">
          <FileText size={14} className="text-muted-foreground" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs font-semibold text-foreground truncate">{file.name}</p>
          <p className="text-[11px] text-green-600 flex items-center gap-1 mt-0.5">
            <CheckCircle size={10} strokeWidth={2.5} />
            {fmtSize(file.size)} · Uploaded
          </p>
        </div>
        <button
          type="button"
          onClick={() => onChange(null)}
          className="w-6 h-6 rounded-md border border-border flex items-center justify-center hover:bg-secondary transition-colors shrink-0"
        >
          <X size={11} className="text-muted-foreground" />
        </button>
      </div>
    );

  return (
    <div
      className={`border-2 border-dashed rounded-lg p-5 text-center cursor-pointer transition-all duration-150 ${drag
        ? "border-foreground bg-secondary/60 scale-[0.99]"
        : "border-border hover:border-muted hover:bg-secondary/20"
        }`}
      onDragOver={(e) => {
        e.preventDefault();
        setDrag(true);
      }}
      onDragLeave={() => setDrag(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDrag(false);
        const f = e.dataTransfer.files[0];
        if (f) handle(f);
      }}
      onClick={() => ref.current?.click()}
    >
      <input
        ref={ref}
        type="file"
        accept={accept}
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handle(f);
        }}
      />
      <Upload size={16} className="mx-auto mb-2 text-muted-foreground" />
      <p className="text-xs text-foreground">
        <span className="font-semibold">Click to upload</span>
        <span className="text-muted-foreground"> or drag & drop</span>
      </p>
      <p className="text-[11px] text-muted-foreground mt-1">{label}</p>
    </div>
  );
}

function PhotoUp({
  file,
  onChange,
}: {
  file: UploadedFile | null;
  onChange: (f: UploadedFile | null) => void;
}) {
  const [drag, setDrag] = useState(false);
  const ref = useRef<HTMLInputElement>(null);
  const handle = (f: File) => {
    const url = URL.createObjectURL(f);
    onChange({ name: f.name, size: f.size, type: f.type, url });
  };
  return (
    <div className="flex items-center gap-5">
      <div
        className={`relative w-[80px] h-[80px] rounded-xl overflow-hidden cursor-pointer shrink-0 border-2 transition-all duration-150 ${file
          ? "border-border"
          : `border-dashed ${drag ? "border-foreground" : "border-border hover:border-muted"}`
          }`}
        onDragOver={(e) => {
          e.preventDefault();
          setDrag(true);
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDrag(false);
          const f = e.dataTransfer.files[0];
          if (f) handle(f);
        }}
        onClick={() => ref.current?.click()}
      >
        {file ? (
          <img src={file.url} alt="Profile preview" className="w-full h-full object-cover" />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-secondary/50">
            <User size={26} className="text-muted-foreground" />
          </div>
        )}
        <input
          ref={ref}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) handle(f);
          }}
        />
      </div>
      <div>
        <button
          type="button"
          onClick={() => ref.current?.click()}
          className="text-sm font-semibold text-foreground hover:text-muted-foreground transition-colors underline-offset-2 hover:underline"
        >
          {file ? "Change photo" : "Upload photo"}
        </button>
        <p className="text-xs text-muted-foreground mt-1">
          JPG or PNG · Recommended 400×400 px · Max 2 MB
        </p>
        {file && (
          <button
            type="button"
            onClick={() => onChange(null)}
            className="mt-1.5 text-xs text-red-500 hover:text-red-600 transition-colors flex items-center gap-1"
          >
            <X size={10} />
            Remove photo
          </button>
        )}
      </div>
    </div>
  );
}

// Section card wrapper
function SC({
  id,
  n,
  title,
  desc,
  Icon,
  children,
  compact = false,
}: {
  id: string;
  n: number;
  title: string;
  desc: string;
  Icon: ElementType;
  children: ReactNode;
  compact?: boolean;
}) {
  return (
    <section id={id} className="flat-card bg-card p-6 scroll-mt-24">
      <div className="flex items-start gap-4 pb-5 mb-6 border-b border-border">
        <div className="w-10 h-10 rounded-xl bg-foreground flex items-center justify-center shrink-0">
          <Icon size={16} className="text-primary-foreground" />
        </div>
        <div>
          <h2 className="text-[15px] font-semibold text-foreground mt-0.5 leading-snug">{title}</h2>
          <p className="text-xs text-muted-foreground mt-0.5">{desc}</p>
        </div>
      </div>
      <div className={`grid grid-cols-1 sm:grid-cols-2 gap-x-6 ${compact ? 'gap-y-3' : 'gap-y-5'}`}>{children}</div>
    </section>
  );
}

// Segment button group
function Segs({ opts, val, set }: { opts: string[]; val: string; set: (v: string) => void }) {
  return (
    <div className="flex gap-2 flex-wrap">
      {opts.map((o) => (
        <button
          key={o}
          type="button"
          onClick={() => set(o)}
          className={`h-9 px-4 rounded-lg text-sm font-medium transition-all border capitalize ${val === o
            ? "bg-foreground text-primary-foreground border-foreground"
            : "border-border text-muted-foreground hover:text-foreground hover:border-muted"
            }`}
        >
          {o}
        </button>
      ))}
    </div>
  );
}

function Radio({
  opts,
  val,
  set,
  name,
}: {
  opts: { v: string; l: string }[];
  val: string;
  set: (v: string) => void;
  name: string;
}) {
  return (
    <div className="flex items-center gap-6 h-9">
      {opts.map((o) => (
        <label key={o.v} className="flex items-center gap-2.5 cursor-pointer group">
          <div className="relative flex items-center justify-center">
            <input
              type="radio"
              name={name}
              value={o.v}
              checked={val === o.v}
              onChange={() => set(o.v)}
              className="sr-only"
            />
            <div
              className={`w-4 h-4 rounded-full border transition-all duration-150 ${val === o.v
                ? "border-foreground bg-foreground shadow-[0_0_0_3px_rgba(0,0,0,0.05)]"
                : "border-border bg-card group-hover:border-muted-foreground"
                }`}
            />
            {val === o.v && <div className="w-1.5 h-1.5 rounded-full bg-primary-foreground absolute" />}
          </div>
          <span className="text-sm text-foreground font-medium">{o.l}</span>
        </label>
      ))}
    </div>
  );
}

function CheckInput({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label className="flex items-center gap-3 p-3 rounded-lg border border-border bg-secondary/20 hover:bg-secondary/40 transition-colors cursor-pointer group">
      <div className="relative flex items-center justify-center">
        <input
          type="checkbox"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          className="sr-only"
        />
        <div
          className={`w-5 h-5 rounded border transition-all duration-150 ${checked ? "bg-foreground border-foreground" : "border-border bg-card group-hover:border-muted-foreground"
            }`}
        />
        {checked && (
          <CheckCircle size={14} className="text-primary-foreground absolute" strokeWidth={3} />
        )}
      </div>
      <span className="text-sm font-medium text-foreground">{label}</span>
    </label>
  );
}

// Section nav
function SectionNav({ active, onSelect }: { active: string; onSelect: (id: string) => void }) {
  return (
    <aside className="hidden lg:block w-[200px] shrink-0 relative">
      <div className="sticky top-6 z-20 space-y-4">
        <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-[0.14em] px-2 mb-3">
          Form Sections
        </p>
        <nav className="flex flex-col gap-0.5">
          {SECTIONS.map(({ id, label, Icon }) => {
            const isActive = active === id;
            return (
              <a
                key={id}
                href={`#${id}`}
                onClick={(e) => {
                  e.preventDefault();
                  onSelect(id);
                }}
                className={`flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium transition-colors transition-transform duration-200 ease-out ${isActive
                  ? "bg-foreground text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground hover:bg-secondary"
                  }`}
              >
                <span
                  className={`w-[24px] h-[24px] rounded flex items-center justify-center text-[12px] font-medium shrink-0 ${isActive ? "bg-white/10 text-primary-foreground" : "text-muted-foreground"
                    }`}
                >
                  <Icon size={14} />
                </span>
                <span className="truncate">{label}</span>
              </a>
            );
          })}
        </nav>
      </div>
    </aside>
  );
}

const REHIRE_ALLOWED_STATUSES = new Set([
  "Permenant",
  "SUSPENDED",
  "RESIGNED",
  "TERMINATED",
  "ABSCONDED",
  "RETIRED",
]);

const isRehireEligible = (employee: FormerEmployee) =>
  REHIRE_ALLOWED_STATUSES.has(String(employee.status || employee.separation_reason || "").toUpperCase());

const formatFormerStatus = (employee: FormerEmployee) =>
  String(employee.status || employee.separation_reason || "")
    .replace(/_/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());

function RehireSearch({ onSelect }: { onSelect: (emp: FormerEmployee) => void }) {
  const [q, setQ] = useState("");
  const [reason, setReason] = useState<
    "all" | "inactive" | "suspended" | "resigned" | "terminated" | "absconded" | "retired"
  >("all");
  const [departmentId, setDepartmentId] = useState("");
  const [designationId, setDesignationId] = useState("");
  const [rows, setRows] = useState<FormerEmployee[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const hasFilters = Boolean(q.trim() || departmentId || designationId || reason !== "all");

  useEffect(() => {
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setLoading(true);
      setError("");
      try {
        const responses = [
          await getFormerEmployees({
            search: q.trim() || undefined,
            department_id: departmentId || undefined,
            designation_id: designationId || undefined,
            reason: reason === "all" ? undefined : reason,
          }),
        ];
        if (cancelled) return;
        const deduped = new Map<string, FormerEmployee>();
        responses.flat().filter(isRehireEligible).forEach((employee) => {
          deduped.set(employee.employee_id, employee);
        });
        setRows(Array.from(deduped.values()));
      } catch (err: any) {
        if (cancelled) return;
        setRows([]);
        setError(err?.response?.data?.detail || "Failed to load former employees.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 250);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [q, reason, departmentId, designationId]);

  return (
    <div className="flex flex-col gap-6 animate-in fade-in slide-in-from-bottom-2 duration-500">
      <div className="flat-card p-6 border-indigo-500/20 bg-indigo-500/5">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-xl bg-indigo-500 flex items-center justify-center text-white shadow-lg shadow-indigo-500/20">
            <Search size={20} />
          </div>
          <div>
            <h3 className="text-sm font-black text-foreground">Find Former Employee</h3>
            <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Search by ID, Name, Email or Mobile</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 items-center">
          <div>
            <div className="relative">
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search employee ID or name..."
                className="form-control w-full pr-10"
              />
              <Search
                size={14}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none"
              />
            </div>
          </div>
          <div className="relative">
            <MasterDropdown
              masterName="Department"
              value={departmentId}
              onChange={setDepartmentId}
              placeholder="All departments"
            />
            {departmentId && (
              <button
                type="button"
                onClick={() => setDepartmentId("")}
                className="absolute right-9 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                aria-label="Clear department filter"
              >
                <X size={14} />
              </button>
            )}
          </div>
          <div className="relative">
            <MasterDropdown
              masterName="Designation"
              value={designationId}
              onChange={setDesignationId}
              placeholder="All designations"
            />
            {designationId && (
              <button
                type="button"
                onClick={() => setDesignationId("")}
                className="absolute right-9 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                aria-label="Clear designation filter"
              >
                <X size={14} />
              </button>
            )}
          </div>
          <Sel
            value={reason}
            onChange={(e) =>
              setReason(
                e.target.value as
                | "all"
                | "inactive"
                | "suspended"
                | "resigned"
                | "terminated"
                | "absconded"
                | "retired",
              )
            }
            opts={[
              { v: "all", l: "All" },
              { v: "inactive", l: "Inactive" },
              { v: "suspended", l: "Suspended" },
              { v: "resigned", l: "Resigned" },
              { v: "terminated", l: "Terminated" },
              { v: "absconded", l: "Absconded" },
              { v: "retired", l: "Retired" },
            ]}
          />
        </div>
        {hasFilters && (
          <button
            type="button"
            onClick={() => {
              setQ("");
              setDepartmentId("");
              setDesignationId("");
              setReason("all");
            }}
            className="mt-4 inline-flex items-center gap-1.5 text-[11px] font-bold text-muted-foreground hover:text-foreground transition-colors"
          >
            <X size={12} />
            Clear filters
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 gap-3">
        {loading && (
          <div className="p-10 text-center border border-border rounded-3xl bg-card">
            <Loader2 size={24} className="mx-auto mb-3 text-indigo-500 animate-spin" />
            <p className="text-sm font-bold text-muted-foreground">Loading former employees...</p>
          </div>
        )}
        {!loading && error && (
          <div className="p-10 text-center border border-destructive/30 rounded-3xl bg-destructive/5">
            <AlertCircle size={28} className="mx-auto mb-3 text-destructive" />
            <p className="text-sm font-bold text-destructive">{error}</p>
          </div>
        )}
        {!loading && !error && rows.map(emp => (
          <button
            key={emp.employee_id}
            type="button"
            onClick={() => onSelect(emp)}
            className="group flex items-center justify-between p-4 rounded-2xl border border-border bg-card hover:border-indigo-500/50 hover:bg-indigo-500/[0.02] hover:shadow-xl hover:shadow-indigo-500/5 transition-all duration-300 text-left"
          >
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-full bg-indigo-600 dark:bg-indigo-400 flex items-center justify-center text-xs font-black text-white dark:text-indigo-950 transition-colors">
                {emp.full_name.split(' ').map(n => n[0]).join('').slice(0, 2)}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-black text-foreground">{emp.full_name}</span>
                  <span className="text-[9px] font-black px-1.5 py-0.5 rounded bg-secondary text-muted-foreground uppercase tracking-widest">{emp.employee_code}</span>
                </div>
                <div className="flex items-center gap-3 mt-1">
                  <span className="text-[10px] font-bold text-muted-foreground">
                    {[emp.designation, emp.department].filter(Boolean).join(" · ") || "Previous role unavailable"}
                  </span>
                  <span className="w-1 h-1 rounded-full bg-border" />
                  <span className="text-[10px] font-bold text-indigo-500">Last Day: {emp.last_working_date || "Not recorded"}</span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-4">
              <div className="text-right hidden sm:block">
                <p className="text-[10px] font-black text-muted-foreground uppercase tracking-widest">Reason</p>
                <p className="text-[11px] font-black text-foreground mt-0.5">{formatFormerStatus(emp)}</p>
              </div>
              <div className="w-8 h-8 rounded-full border border-border flex items-center justify-center text-muted-foreground group-hover:text-indigo-500 group-hover:border-indigo-500/30 group-hover:bg-indigo-500/10 transition-all">
                <Plus size={16} />
              </div>
            </div>
          </button>
        ))}
        {!loading && !error && rows.length === 0 && (
          <div className="p-12 text-center border-2 border-dashed border-border rounded-3xl">
            <User size={32} className="mx-auto mb-3 text-muted-foreground/30" />
            <p className="text-sm font-bold text-muted-foreground">No resigned or terminated employees found.</p>
          </div>
        )}
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════
// SYSTEM ROLE SELECT — hidden; new employees are always EMPLOYEE
// ═══════════════════════════════════════════════════════════

// function SystemRoleSelect({
//   value,
//   onChange,
// }: {
//   value: string;
//   onChange: (v: string) => void;
// }) {
//   const { data: roles = [], isLoading, isError } = useSystemRoleOptions();
//
//   if (isLoading) {
//     return (
//       <div className="form-control w-full flex items-center gap-2 text-muted-foreground text-sm">
//         <Loader2 size={13} className="animate-spin shrink-0" />
//         Loading roles…
//       </div>
//     );
//   }
//
//   if (isError) {
//     return (
//       <div className="form-control w-full flex items-center gap-2 text-destructive text-sm">
//         <AlertCircle size={13} className="shrink-0" />
//         Failed to load roles
//       </div>
//     );
//   }
//
//   return (
//     <Sel
//       value={value}
//       onChange={(e) => onChange(e.target.value)}
//       opts={roles}
//       ph="Select role"
//     />
//   );
// }

/** System role assigned to every newly created employee. */
const NEW_EMPLOYEE_SYSTEM_ROLE = "EMPLOYEE";

// ═══════════════════════════════════════════════════════════
// EMPLOYEE VERIFICATION BLOCK
// ═══════════════════════════════════════════════════════════

type VerifyState = "idle" | "checking" | "not_found" | "active_found" | "inactive_found";

interface VerifiedEmployee {
  id: string;
  name: string;
  employeeId: string;
  designation: string;
  department: string;
  status: string;
  aadhaarNumber?: string;
  panNumber?: string;
  formerEmployeeId?: string;
}

function EmployeeVerificationBlock({
  onRehire,
}: {
  onClear: () => void;
  onRehire: (emp: { id: string; name: string }) => void;
}) {
  const [aadhaar, setAadhaar] = useState("");
  const [pan, setPan] = useState("");
  const [state, setState] = useState<VerifyState>("idle");
  const [found, setFound] = useState<VerifiedEmployee | null>(null);
  const [error, setError] = useState("");

  const normalize = (v: string) => v.trim().toLowerCase().replace(/\s/g, "");

  const handleVerify = async () => {
    const inputAadhaar = (aadhaar || "").trim().replace(/\s/g, "");
    const inputPan = (pan || "").trim().toUpperCase();

    if (!inputAadhaar && !inputPan) {
      setError("Enter at least Aadhaar Number or PAN Number to verify.");
      return;
    }

    if (inputAadhaar && inputAadhaar.length !== 12) {
      setError("Aadhaar Number must be exactly 12 digits (e.g., 123456789012).");
      return;
    }

    if (inputPan && !/^[A-Z]{5}[0-9]{4}[A-Z]{1}$/.test(inputPan)) {
      setError("PAN must be in format ABCDE1234F (5 letters, 4 digits, 1 letter).");
      return;
    }

    setError("");
    setState("checking");
    setFound(null);

    try {
      // Use the shared axios client so Authorization + X-Tenant-Schema
      // headers are injected automatically by the interceptor.
      const { data: result } = await api.post<{
        action: string;
        employee?: Record<string, string> | null;
        message?: string;
      }>("/admin/employees/verify/", {
        aadhaar_number: inputAadhaar,
        pan_number: inputPan,
      });

      // Guard — backend always returns {action, employee, message}
      if (!result || typeof result.action !== "string") {
        setError(result?.message || "Unexpected response from server. Please try again.");
        setState("idle");
        return;
      }

      const { action, employee, message } = result;

      if (action === "duplicate") {
        setState("active_found");
        setFound({
          id: employee?.employee_id ?? "",
          name: employee?.employee_name ?? "",
          employeeId: employee?.employee_code ?? "",
          designation: employee?.designation ?? "",
          department: employee?.department ?? "",
          status: employee?.employee_status ?? "ACTIVE",
        });
      } else if (action === "rehire") {
        setState("inactive_found");
        setFound({
          id: employee?.employee_id ?? "",
          name: employee?.employee_name ?? "",
          employeeId: employee?.employee_code ?? "",
          designation: employee?.designation ?? "",
          department: employee?.department ?? "",
          status: employee?.employee_status ?? "INACTIVE",
          formerEmployeeId: employee?.employee_id ?? "",
        });
      } else if (action === "create_new") {
        setState("not_found");
      } else {
        // action === "error"
        setError(message || "Verification failed. Please try again.");
        setState("idle");
      }
    } catch (err: unknown) {
      console.error("Verification error:", err);
      // The axios interceptor unwraps the backend message into err.message
      const msg =
        err instanceof Error
          ? err.message
          : "Could not reach the verification service. Check your network and try again.";
      setError(msg);
      setState("idle");
    }
  };

  const reset = () => {
    setState("idle");
    setFound(null);
    setAadhaar("");
    setPan("");
    setError("");
  };

  const statusColor = (s: string) => {
    const u = s.toUpperCase();
    if (u === "ACTIVE") return "bg-emerald-500/10 text-emerald-600 border-emerald-200";
    if (["RESIGNED", "TERMINATED", "INACTIVE", "ABSCONDED"].some((x) => u.includes(x)))
      return "bg-amber-500/10 text-amber-600 border-amber-200";
    return "bg-slate-100 text-slate-600 border-slate-200";
  };

  return (
    <div className="w-full">
      {/* Clear button — shown after a check */}
      {state !== "idle" && state !== "checking" && (
        <div className="flex justify-end mb-3">
          <button
            type="button"
            onClick={reset}
            className="flex items-center gap-1 text-[11px] font-semibold text-muted-foreground hover:text-foreground transition-colors"
          >
            <X size={12} /> Clear
          </button>
        </div>
      )}

      {/* Input Row */}
      {(state === "idle" || state === "checking") && (
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="flex-1">
            <label className="block text-[10px] font-bold uppercase tracking-wider text-muted-foreground mb-1.5">
              Aadhaar Number
            </label>
            <input
              type="text"
              inputMode="numeric"
              value={aadhaar}
              onChange={(e) => setAadhaar(e.target.value.replace(/\D/g, "").slice(0, 12))}
              onPaste={(e) => {
                e.preventDefault();
                const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 12);
                setAadhaar(pasted);
              }}
              placeholder="123456789012"
              maxLength={12}
              className="w-full h-9 rounded-lg border border-border bg-background px-3 text-sm font-medium text-foreground placeholder:text-muted-foreground/50 focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all"
            />
          </div>
          <div className="flex items-end justify-center">
            <span className="text-[10px] font-bold text-muted-foreground mb-2.5">OR</span>
          </div>
          <div className="flex-1">
            <label className="block text-[10px] font-bold uppercase tracking-wider text-muted-foreground mb-1.5">
              PAN Number
            </label>
            <input
              type="text"
              value={pan}
              onChange={(e) => setPan(e.target.value.toUpperCase())}
              placeholder="ABCDE1234F"
              maxLength={10}
              className="w-full h-9 rounded-lg border border-border bg-background px-3 text-sm font-medium text-foreground placeholder:text-muted-foreground/50 focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all"
            />
          </div>
          <div className="flex items-end">
            <button
              type="button"
              onClick={handleVerify}
              disabled={state === "checking"}
              className="h-9 px-5 rounded-lg bg-foreground text-primary-foreground text-xs font-bold hover:opacity-90 active:scale-95 transition-all disabled:opacity-60 flex items-center gap-2 whitespace-nowrap"
            >
              {state === "checking" ? (
                <><Loader2 size={13} className="animate-spin" /> Checking…</>
              ) : (
                <><Search size={13} /> Verify Employee</>
              )}
            </button>
          </div>
        </div>
      )}

      {error && (
        <p className="mt-2 text-xs text-rose-600 flex items-center gap-1.5">
          <AlertCircle size={12} /> {error}
        </p>
      )}

      {/* Not Found — proceed */}
      {state === "not_found" && (
        <div className="flex items-center gap-3 p-3 rounded-xl bg-emerald-500/5 border border-emerald-200">
          <CheckCircle size={18} className="text-emerald-500 shrink-0" />
          <div className="flex-1 min-w-0">
            <p className="text-sm font-bold text-emerald-700">No Existing Employee Found</p>
            <p className="text-[11px] text-emerald-600">No records match the provided Aadhaar / PAN. You can proceed to create the employee.</p>
          </div>
          <button
            type="button"
            onClick={reset}
            className="shrink-0 h-8 px-3 rounded-lg border border-emerald-300 bg-emerald-50 text-emerald-700 text-[11px] font-bold hover:bg-emerald-100 transition-colors"
          >
            Continue →
          </button>
        </div>
      )}

      {/* Active Employee Found — block creation */}
      {state === "active_found" && found && (
        <div className="rounded-xl border-2 border-rose-200 bg-rose-500/5 p-4 space-y-3">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-rose-100 flex items-center justify-center shrink-0">
              <AlertCircle size={16} className="text-rose-600" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-black text-rose-700">Active Employee Already Exists</p>
              <p className="text-[11px] text-rose-500 mt-0.5">Cannot create a duplicate employee. This person is already registered.</p>
            </div>
            <span className={`text-[9px] font-black uppercase tracking-widest px-2 py-0.5 rounded border ${statusColor(found.status)}`}>
              {found.status}
            </span>
          </div>
          <div className="rounded-lg border border-rose-200 bg-white/70 p-3 grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div>
              <p className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground">Name</p>
              <p className="text-xs font-bold text-foreground truncate">{found.name}</p>
            </div>
            <div>
              <p className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground">Employee ID</p>
              <p className="text-xs font-bold text-foreground">{found.employeeId}</p>
            </div>
            <div>
              <p className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground">Department</p>
              <p className="text-xs font-bold text-foreground truncate">{found.department || "—"}</p>
            </div>
            <div>
              <p className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground">Designation</p>
              <p className="text-xs font-bold text-foreground truncate">{found.designation || "—"}</p>
            </div>
            {found.aadhaarNumber && (
              <div>
                <p className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground">Aadhaar</p>
                <p className="text-xs font-bold text-foreground">••••{found.aadhaarNumber.slice(-4)}</p>
              </div>
            )}
            {found.panNumber && (
              <div>
                <p className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground">PAN</p>
                <p className="text-xs font-bold text-foreground">{found.panNumber}</p>
              </div>
            )}
          </div>
          <div className="flex items-center justify-between gap-3 pt-1">
            <p className="text-[10px] text-rose-500 font-semibold">Please verify with the existing employee record before proceeding.</p>
            <button
              type="button"
              onClick={reset}
              className="h-7 px-3 rounded-lg border border-rose-300 bg-rose-50 text-rose-700 text-[10px] font-bold hover:bg-rose-100 transition-colors whitespace-nowrap"
            >
              Search Again
            </button>
          </div>
        </div>
      )}

      {/* Inactive/Resigned/Terminated Found — offer Rehire */}
      {state === "inactive_found" && found && (
        <div className="rounded-xl border-2 border-amber-200 bg-amber-500/5 p-4 space-y-3">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-100 flex items-center justify-center shrink-0">
              <AlertCircle size={16} className="text-amber-600" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-black text-amber-700">Former Employee Found</p>
              <p className="text-[11px] text-amber-600 mt-0.5">This person has a previous employment record. Consider rehiring instead of creating a new profile.</p>
            </div>
            <span className={`text-[9px] font-black uppercase tracking-widest px-2 py-0.5 rounded border ${statusColor(found.status)}`}>
              {found.status}
            </span>
          </div>
          <div className="rounded-lg border border-amber-200 bg-white/70 p-3 grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div>
              <p className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground">Name</p>
              <p className="text-xs font-bold text-foreground truncate">{found.name}</p>
            </div>
            <div>
              <p className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground">Employee ID</p>
              <p className="text-xs font-bold text-foreground">{found.employeeId}</p>
            </div>
            <div>
              <p className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground">Department</p>
              <p className="text-xs font-bold text-foreground truncate">{found.department || "—"}</p>
            </div>
            <div>
              <p className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground">Designation</p>
              <p className="text-xs font-bold text-foreground truncate">{found.designation || "—"}</p>
            </div>
          </div>
          <div className="flex items-center justify-between gap-3 pt-1">
            <button
              type="button"
              onClick={reset}
              className="h-8 px-3 rounded-lg border border-border text-muted-foreground text-[11px] font-bold hover:bg-secondary transition-colors"
            >
              Add as New
            </button>
            <button
              type="button"
              onClick={() => onRehire({ id: found.id, name: found.name })}
              className="h-8 px-4 rounded-lg bg-amber-500 text-white text-[11px] font-black hover:bg-amber-600 transition-colors flex items-center gap-2"
            >
              <RefreshCw size={12} /> Rehire Employee →
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════
// MAIN PAGE
// ═══════════════════════════════════════════════════════════

export function AddEmployeePage() {


  const navigate = useNavigate();
  const dispatch = useDispatch();
  const queryClient = useQueryClient();
  const [form, setForm] = useState<FormState>({ ...INIT });
  const [errors, setErrors] = useState<Errors>({});
  const [touched, setTouched] = useState<Touched>({});
  const [submitting, setSubmitting] = useState(false);
  const [draftSaving, setDraftSaving] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [submittedEmployee, setSubmittedEmployee] = useState<AddEmployeeResponse | null>(null);
  const [activeSection, setActiveSection] = useState("s-verify");
  const scrollRef = useRef<HTMLDivElement>(null);
  const isScrollingRef = useRef(false);
  const scrollTimerRef = useRef<number | null>(null);
  const { data: paymentTypeData } = useMasterList("PaymentType", {
    is_active: "true",
    page_size: 200,
  });
  const { data: shiftMasterOptions = [], isLoading: shiftMasterLoading } = useQuery({
    queryKey: ["shift-definition-options"],
    queryFn: () => listAddEmployeeShiftDefinitions(),
    staleTime: 60_000,
  });
  const shiftScheduleOptions = useMemo(
    () =>
      shiftMasterOptions.map((shift) => ({
        value: shift.id,
        label: shift.label || shift.name || shift.code,
      })),
    [shiftMasterOptions],
  );
  const paymentRequiresBank = paymentTypeRequiresBankAccount(
    form.paymentType,
    paymentTypeData?.results,
  );
  const paymentTypeOptions = useMemo(
    () => {
      const seenLabels = new Set<string>();
      return (paymentTypeData?.results ?? [])
        .filter(isAllowedPaymentType)
        .map((item) => ({
          value: String(item.id),
          label: paymentTypeLabel(item),
        }))
        .filter((option) => {
          if (seenLabels.has(option.label)) return false;
          seenLabels.add(option.label);
          return true;
        });
    },
    [paymentTypeData?.results],
  );
  const [resolvingIfsc, setResolvingIfsc] = useState(false);
  const [ifscMessage, setIfscMessage] = useState<string | null>(null);
  const ifscLookupSeqRef = useRef(0);

  const defaultAccountHolderName = useMemo(
    () => `${form.firstName} ${form.lastName}`.trim(),
    [form.firstName, form.lastName],
  );

  const resolveIfsc = useCallback(async (rawIfsc: string) => {
    const code = rawIfsc.trim().toUpperCase();
    if (code.length < 11) {
      setIfscMessage(null);
      return;
    }
    const seq = ++ifscLookupSeqRef.current;
    setResolvingIfsc(true);
    setIfscMessage(null);
    try {
      const match = await lookupBankByIfsc(code);
      if (ifscLookupSeqRef.current !== seq) return;
      if (match?.name) {
        setForm((prev) => ({
          ...prev,
          ifscCode: code,
          bankId: match.id || prev.bankId,
          bankName: match.name,
          branchName: match.branch || prev.branchName || "",
        }));
        setErrors((prev) => ({ ...prev, bankName: undefined, ifscCode: undefined }));
      } else {
        setIfscMessage("No bank found for this IFSC. Check the code or contact HR.");
      }
    } catch {
      if (ifscLookupSeqRef.current !== seq) return;
      setIfscMessage("Could not look up bank. Try again.");
    } finally {
      if (ifscLookupSeqRef.current === seq) {
        setResolvingIfsc(false);
      }
    }
  }, []);

  const activeMasterQuery = { is_active: "true" as const };

  const scrollToSection = useCallback((id: string) => {
    isScrollingRef.current = true;
    setActiveSection(id);

    if (scrollTimerRef.current !== null) {
      window.clearTimeout(scrollTimerRef.current);
    }

    const el = document.getElementById(id);
    const container = scrollRef.current;

    if (el && container) {
      requestAnimationFrame(() => {
        const top = el.offsetTop - 24;
        container.scrollTo({ top, behavior: "smooth" });

        scrollTimerRef.current = window.setTimeout(() => {
          isScrollingRef.current = false;
        }, 700);
      });
    } else {
      isScrollingRef.current = false;
    }
  }, []);

  // IntersectionObserver for active section
  useEffect(() => {
    const obs = new IntersectionObserver(
      (entries) => {
        if (isScrollingRef.current) return;

        let mostVisibleId: string | null = null;
        entries.forEach((e) => {
          if (e.isIntersecting) {
            mostVisibleId = e.target.id;
          }
        });

        if (mostVisibleId) {
          setActiveSection(mostVisibleId);
        }
      },
      {
        root: scrollRef.current,
        rootMargin: "-10% 0px -80% 0px",
        threshold: 0
      }
    );
    SECTIONS.forEach((s) => {
      const el = document.getElementById(s.id);
      if (el) obs.observe(el);
    });
    return () => obs.disconnect();
  }, [submitted, form.activeTab]);

  // Auto-generate username from name
  useEffect(() => {
    const u = `${form.firstName}${form.firstName && form.lastName ? "." : ""}${form.lastName}`
      .toLowerCase()
      .replace(/[^a-z0-9.]/g, "");
    setForm((f) => ({ ...f, username: u }));
  }, [form.firstName, form.lastName]);

  // date limits for inputs
  const _today = new Date();
  const DOB_MAX_ISO = new Date(_today.getFullYear() - 18, _today.getMonth(), _today.getDate()).toISOString().split('T')[0];
  const DOJ_MIN_ISO = new Date(_today.getFullYear(), _today.getMonth(), _today.getDate() - 15).toISOString().split('T')[0];
  const DOJ_MAX_ISO = new Date(_today.getFullYear(), _today.getMonth(), _today.getDate() + 15).toISOString().split('T')[0];
  const REHIRE_MAX_ISO = new Date(_today.getFullYear(), _today.getMonth(), _today.getDate()).toISOString().split('T')[0];



  const set = useCallback(<K extends keyof FormState>(k: K, v: FormState[K]) => {
    let value: any = v;
    // sanitize and enforce limits for specific fields
    try {
      const key = String(k);
      if (typeof value === 'string') {
        // limit all text inputs to 150 chars
        if (value.length > 150) value = value.slice(0, 150);

        if (key === 'phone' || key === 'emergencyPhone') {
          // keep digits only and max 10
          value = value.replace(/\D/g, '').slice(0, 10);
        }
        if (key === 'aadhaarNumber') {
          value = value.replace(/\D/g, '').slice(0, 12);
        }
        if (key === 'taxId') {
          value = value.replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 10);
        }
        if (key === 'accountNumber') {
          value = value.replace(/\D/g, '').slice(0, 17);
        }
        if (key === 'ifscCode') {
          value = value.replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 11);
        }
        if (key === 'uanNumber') {
          value = value.replace(/\D/g, '').slice(0, 12);
        }
        if (key === 'esiNumber') {
          value = value.replace(/\D/g, '').slice(0, 17);
        }
        if (key === 'pfNumber') {
          value = value.toUpperCase().replace(/[^A-Z0-9/]/g, '').slice(0, 26);
        }
        if (key === 'lwfNumber') {
          value = value.toUpperCase().replace(/[^A-Z0-9/-]/g, '').slice(0, 30);
        }
        if (key === 'employeeId') {
          value = sanitizeEmployeeCode(value);
        }
        if (key === 'firstName' || key === 'lastName' || key === 'emergencyName' || key === 'spouseName') {
          value = sanitizePersonNameInput(value, 100);
        }
        if (key === 'height' || key === 'weight') {
          value = sanitizeIntegerInput(value);
        }
        if (key === 'bgcAgency') {
          value = sanitizeAlphanumericSpaces(value);
        }
        if (key === 'bgcReference' || key === 'assetId') {
          value = sanitizeAlphanumeric(value);
        }
        if (key === 'assetName') {
          value = sanitizeAlphanumericSpaces(value);
        }
        if (key === 'bgcRemarks' || key === 'assetRemarks') {
          value = sanitizeRemarksInput(value);
        }
      }
    } catch (err) {
      // ignore sanitization errors
    }
    setForm((f) => ({ ...f, [k]: value }));
    setErrors((e) => ({ ...e, [k]: undefined }));
  }, []);

  const setPaymentType = useCallback(
    (value: string) => {
      const selected = paymentTypeData?.results?.find((item) => String(item.id) === value);
      set("paymentType", value);
      if (!selected || !isBankPaymentType(selected)) {
        setForm((prev) => ({
          ...prev,
          accountHolderName: "",
          ifscCode: "",
          bankId: "",
          bankName: "",
          branchName: "",
          accountNumber: "",
          accountType: "",
        }));
        setIfscMessage(null);
      }
    },
    [paymentTypeData?.results, set],
  );

  // Title case helper for name fields
  const toTitleCase = (s: string) => {
    if (!s || typeof s !== 'string') return s || '';
    const capitalizeToken = (token: string) =>
      token
        .split(/(-|')/)
        .map((part) => (/[-']/.test(part) ? part : part ? part.charAt(0).toUpperCase() + part.slice(1).toLowerCase() : part))
        .join('');
    return s.trim().replace(/\s+/g, ' ').split(' ').map(capitalizeToken).join(' ');
  };

  const blur = (k: keyof FormState) => {
    setTouched((t) => ({ ...t, [k]: true }));
    vField(k);
  };

  const vField = useCallback(
    (k: keyof FormState): boolean => {
      const REQ = getRequiredFields(form.activeTab);

      if (REQ.includes(k) && !form[k]) {
        setErrors((e) => ({ ...e, [k]: "This field is required" }));
        return false;
      }
      if (k === "firstName") {
        const msg = validatePersonName(form.firstName, true, "First name");
        if (msg) {
          setErrors((e) => ({ ...e, firstName: msg }));
          return false;
        }
      }
      if (k === "lastName") {
        const msg = validatePersonName(form.lastName, true, "Last name");
        if (msg) {
          setErrors((e) => ({ ...e, lastName: msg }));
          return false;
        }
      }
      if (k === "emergencyName" && form.emergencyName) {
        const msg = validatePersonName(form.emergencyName, false, "Emergency contact name");
        if (msg) {
          setErrors((e) => ({ ...e, emergencyName: msg }));
          return false;
        }
      }
      if (k === "employeeId") {
        const msg = validateEmployeeCode(form.employeeId, REQ.includes("employeeId"));
        if (msg) {
          setErrors((e) => ({ ...e, employeeId: msg }));
          return false;
        }
      }
      if (k === "spouseName" && form.spouseName) {
        const msg = validateSpouseName(form.spouseName);
        if (msg) {
          setErrors((e) => ({ ...e, spouseName: msg }));
          return false;
        }
      }
      // Phone number validation (10 digits)
      if ((k === 'phone' || k === 'emergencyPhone') && form[k]) {
        const digits = String(form[k]).replace(/\D/g, '');
        if (digits.length !== 10) {
          setErrors((e) => ({ ...e, [k]: 'Enter a 10-digit mobile number' }));
          return false;
        }
      }
      // Aadhaar: 12 digits
      if (k === 'aadhaarNumber' && form.aadhaarNumber) {
        const msg = validateAadhaarNumber(form.aadhaarNumber);
        if (msg) {
          setErrors((e) => ({ ...e, aadhaarNumber: msg }));
          return false;
        }
      }
      if (k === 'taxId' && form.taxId) {
        const msg = validatePanNumber(form.taxId);
        if (msg) {
          setErrors((e) => ({ ...e, taxId: msg }));
          return false;
        }
      }
      if (k === 'accountNumber') {
        const msg = validateAccountNumber(form.accountNumber, paymentRequiresBank);
        if (msg) {
          setErrors((e) => ({ ...e, accountNumber: msg }));
          return false;
        }
      }
      if (k === 'ifscCode') {
        const msg = validateIfscCode(form.ifscCode, paymentRequiresBank);
        if (msg) {
          setErrors((e) => ({ ...e, ifscCode: msg }));
          return false;
        }
      }
      // DOB: at least 18 years old
      if (k === 'dob' && form.dob) {
        const d = new Date(String(form.dob));
        if (isNaN(d.getTime())) {
          setErrors((e) => ({ ...e, dob: 'Enter a valid date' }));
          return false;
        }
        const today = new Date();
        const minDob = new Date(today.getFullYear() - 18, today.getMonth(), today.getDate());
        if (d > minDob) {
          setErrors((e) => ({ ...e, dob: 'Employee must be at least 18 years old' }));
          return false;
        }
      }
      // Joining date: within -15..+15 days of today
      if (k === 'joiningDate' && form.joiningDate) {
        const jd = new Date(String(form.joiningDate));
        if (isNaN(jd.getTime())) {
          setErrors((e) => ({ ...e, joiningDate: 'Enter a valid date' }));
          return false;
        }
        const today = new Date();
        const low = new Date(today);
        low.setDate(today.getDate() - 15);
        const high = new Date(today);
        high.setDate(today.getDate() + 15);
        // normalize
        low.setHours(0, 0, 0, 0); high.setHours(23, 59, 59, 999);
        if (jd < low || jd > high) {
          setErrors((e) => ({ ...e, joiningDate: 'Joining date must be within 15 days before or after today' }));
          return false;
        }
      }
      if (k === 'rehireDate' && form.rehireDate) {
        const rd = new Date(String(form.rehireDate));
        const today = new Date();
        today.setHours(23, 59, 59, 999);
        if (isNaN(rd.getTime())) {
          setErrors((e) => ({ ...e, rehireDate: 'Enter a valid date' }));
          return false;
        }
        if (rd > today) {
          setErrors((e) => ({ ...e, rehireDate: 'Rehire date cannot be in the future' }));
          return false;
        }
      }
      if (k === "height" && form.height) {
        const msg = validateHeight(form.height);
        if (msg) {
          setErrors((e) => ({ ...e, height: msg }));
          return false;
        }
      }
      if (k === "weight" && form.weight) {
        const msg = validateWeight(form.weight);
        if (msg) {
          setErrors((e) => ({ ...e, weight: msg }));
          return false;
        }
      }
      if (k === "bgcAgency" && form.bgcAgency) {
        const msg = validateAgencyName(form.bgcAgency);
        if (msg) {
          setErrors((e) => ({ ...e, bgcAgency: msg }));
          return false;
        }
      }
      if (k === "bgcReference" && form.bgcReference) {
        const msg = validateReferenceNumber(form.bgcReference);
        if (msg) {
          setErrors((e) => ({ ...e, bgcReference: msg }));
          return false;
        }
      }
      if (k === "bgcRemarks" && form.bgcRemarks) {
        const msg = validateRemarksText(form.bgcRemarks, "Remarks");
        if (msg) {
          setErrors((e) => ({ ...e, bgcRemarks: msg }));
          return false;
        }
      }
      if (k === "assetName" && form.assetName) {
        const msg = validateAssetName(form.assetName);
        if (msg) {
          setErrors((e) => ({ ...e, assetName: msg }));
          return false;
        }
      }
      if (k === "assetId" && form.assetId) {
        const msg = validateAssetId(form.assetId);
        if (msg) {
          setErrors((e) => ({ ...e, assetId: msg }));
          return false;
        }
      }
      if (k === "assetRemarks" && form.assetRemarks) {
        const msg = validateRemarksText(form.assetRemarks, "Remarks");
        if (msg) {
          setErrors((e) => ({ ...e, assetRemarks: msg }));
          return false;
        }
      }
      if (k === "email" && form.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) {
        setErrors((e) => ({ ...e, email: "Enter a valid email address" }));
        return false;
      }
      if (
        k === "aadhaarNumber" &&
        form.aadhaarNumber
      ) {
        const msg = validateAadhaarNumber(form.aadhaarNumber);
        if (msg) {
          setErrors((e) => ({ ...e, aadhaarNumber: msg }));
          return false;
        }
      }
      if (k === "basicSalary" && form.basicSalary && isNaN(Number(form.basicSalary))) {
        setErrors((e) => ({ ...e, basicSalary: "Must be a valid number" }));
        return false;
      }
      return true;
    },
    [form, paymentRequiresBank]
  );

  const validateAll = (): boolean => {
    const REQ = getRequiredFields(form.activeTab);

    const errs: Errors = {};
    let ok = true;
    REQ.forEach((k) => {
      if (!form[k]) {
        errs[k] = "This field is required";
        ok = false;
      }
    });
    if (form.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) {
      errs.email = "Enter a valid email address";
      ok = false;
    }
    const firstNameErr = validatePersonName(form.firstName, true, "First name");
    if (firstNameErr) {
      errs.firstName = firstNameErr;
      ok = false;
    }
    const lastNameErr = validatePersonName(form.lastName, true, "Last name");
    if (lastNameErr) {
      errs.lastName = lastNameErr;
      ok = false;
    }
    const employeeIdErr = validateEmployeeCode(
      form.employeeId,
      REQ.includes("employeeId"),
    );
    if (employeeIdErr) {
      errs.employeeId = employeeIdErr;
      ok = false;
    }
    const spouseNameErr = validateSpouseName(form.spouseName);
    if (spouseNameErr) {
      errs.spouseName = spouseNameErr;
      ok = false;
    }
    if (form.emergencyName) {
      const emergencyNameErr = validatePersonName(form.emergencyName, false, "Emergency contact name");
      if (emergencyNameErr) {
        errs.emergencyName = emergencyNameErr;
        ok = false;
      }
    }
    const aadhaarErr = validateAadhaarNumber(form.aadhaarNumber, true);
    if (aadhaarErr) {
      errs.aadhaarNumber = aadhaarErr;
      ok = false;
    }
    const panErr = validatePanNumber(form.taxId);
    if (panErr) {
      errs.taxId = panErr;
      ok = false;
    }
    // phone checks
    if (form.phone) {
      const digits = String(form.phone).replace(/\D/g, '');
      if (digits.length !== 10) {
        errs.phone = 'Enter a 10-digit mobile number';
        ok = false;
      }
    }
    if (form.emergencyPhone) {
      const digits = String(form.emergencyPhone).replace(/\D/g, '');
      if (digits.length !== 10) {
        errs.emergencyPhone = 'Enter a 10-digit mobile number';
        ok = false;
      }
    }
    // DOB age
    if (form.dob) {
      const d = new Date(String(form.dob));
      const today = new Date();
      const minDob = new Date(today.getFullYear() - 18, today.getMonth(), today.getDate());
      if (isNaN(d.getTime()) || d > minDob) {
        errs.dob = 'Employee must be at least 18 years old';
        ok = false;
      }
    }
    // joining date range
    if (form.joiningDate) {
      const jd = new Date(String(form.joiningDate));
      const today = new Date();
      const low = new Date(today); low.setDate(today.getDate() - 15); low.setHours(0, 0, 0, 0);
      const high = new Date(today); high.setDate(today.getDate() + 15); high.setHours(23, 59, 59, 999);
      if (isNaN(jd.getTime()) || jd < low || jd > high) {
        errs.joiningDate = 'Joining date must be within 15 days before or after today';
        ok = false;
      }
    }
    const heightErr = validateHeight(form.height);
    if (heightErr) {
      errs.height = heightErr;
      ok = false;
    }
    const weightErr = validateWeight(form.weight);
    if (weightErr) {
      errs.weight = weightErr;
      ok = false;
    }
    const bgcAgencyErr = validateAgencyName(form.bgcAgency);
    if (bgcAgencyErr) {
      errs.bgcAgency = bgcAgencyErr;
      ok = false;
    }
    const bgcReferenceErr = validateReferenceNumber(form.bgcReference);
    if (bgcReferenceErr) {
      errs.bgcReference = bgcReferenceErr;
      ok = false;
    }
    const bgcRemarksErr = validateRemarksText(form.bgcRemarks, "Remarks");
    if (bgcRemarksErr) {
      errs.bgcRemarks = bgcRemarksErr;
      ok = false;
    }
    if (form.assetName || form.assetId || form.assetCategory || form.assignDate) {
      (["assetName", "assetId", "assetCategory", "assignDate"] as (keyof FormState)[]).forEach((k) => {
        if (!form[k]) {
          errs[k] = "This field is required when assigning an asset";
          ok = false;
        }
      });
      const assetNameErr = validateAssetName(form.assetName, true);
      if (assetNameErr) {
        errs.assetName = assetNameErr;
        ok = false;
      }
      const assetIdErr = validateAssetId(form.assetId, true);
      if (assetIdErr) {
        errs.assetId = assetIdErr;
        ok = false;
      }
    }
    const assetRemarksErr = validateRemarksText(form.assetRemarks, "Remarks");
    if (assetRemarksErr) {
      errs.assetRemarks = assetRemarksErr;
      ok = false;
    }
    if (paymentRequiresBank) {
      if (!form.accountType) {
        errs.accountType = "Account type is required for the selected payment type";
        ok = false;
      }
      const accountErr = validateAccountNumber(form.accountNumber, true);
      if (accountErr) {
        errs.accountNumber = accountErr;
        ok = false;
      }
      const ifscErr = validateIfscCode(form.ifscCode, true);
      if (ifscErr) {
        errs.ifscCode = ifscErr;
        ok = false;
      }
      if (!form.bankId && !form.bankName?.trim()) {
        errs.bankName = "Enter a valid IFSC to load the bank name from masters.";
        ok = false;
      }
    }
    setErrors(errs);
    const allT: Touched = {};
    (Object.keys(form) as (keyof FormState)[]).forEach((k) => (allT[k] = true));
    setTouched(allT);
    if (!ok) {
      // Find the first error based on ordered fields
      const orderedFields: (keyof FormState)[] = [
        ...REQ,
        "taxId",
        "email",
        "emergencyPhone",
        "employeeId",
        "spouseName",
        "height",
        "weight",
        "bgcAgency",
        "bgcReference",
        "bgcRemarks",
        "assetName", "assetId", "assetCategory", "assignDate", "assetRemarks",
        "accountType", "accountNumber", "ifscCode", "bankName"
      ];

      const firstErrorField = orderedFields.find(k => errs[k]);

      const targetSection = firstErrorField
        ? (ADD_EMPLOYEE_FIELD_TO_SECTION[firstErrorField] || "s-basic")
        : (paymentRequiresBank && (errs.accountType || errs.accountNumber || errs.ifscCode)
          ? "s-payment"
          : form.activeTab === "rehire"
            ? "s-rehire"
            : "s-basic");

      scrollToSection(targetSection);

      if (firstErrorField) {
        toast.error("Please complete required fields before creating employee.", {
          position: "top-right",
          duration: 3000,
          style: {
            marginTop: '72px',
            zIndex: 9999,
            background: '#1f1235',
            color: '#ffffff',
            border: '1px solid rgba(255,255,255,0.1)',
            borderRadius: '12px',
            boxShadow: '0 8px 24px rgba(0,0,0,0.18)',
            padding: '16px 20px',
            fontSize: '14px',
            fontWeight: 600
          },
          icon: <AlertCircle size={20} className="text-rose-400 mr-1" />
        });

        setTimeout(() => {
          const el = document.getElementById(`field-${firstErrorField}`);
          if (el) {
            el.focus({ preventScroll: true });
          }
        }, 800);
      }
    }
    if (form.rehireDate) {
      const rd = new Date(String(form.rehireDate));
      const today = new Date();
      today.setHours(23, 59, 59, 999);
      if (isNaN(rd.getTime()) || rd > today) {
        errs.rehireDate = 'Rehire date cannot be in the future';
        ok = false;
      }
    }
    return ok;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!validateAll()) return;
    setSubmitting(true);

    const formatAssetDate = (dateStr?: string) => {
      if (!dateStr) return undefined;
      const parts = dateStr.split('-');
      if (parts.length === 3 && parts[2].length === 4) {
        return `${parts[2]}-${parts[1]}-${parts[0]}`;
      }
      return dateStr;
    };

    const formatAssetStatus = (status?: string) => {
      if (!status) return "assigned";
      const s = status.toLowerCase();
      if (s.includes("return")) return "returned";
      if (s.includes("lost")) return "lost";
      if (s.includes("damage")) return "damaged";
      return "assigned";
    };

    const formatAssetCondition = (condition?: string) => {
      if (!condition) return undefined;
      const c = condition.toLowerCase();
      if (c.includes("new")) return "new";
      if (c.includes("good")) return "good";
      if (c.includes("damage")) return "damaged";
      return c;
    };

    const assets =
      form.assetId && form.assetName
        ? [
          {
            asset_name: form.assetName,
            asset_id: form.assetId,
            asset_category: form.assetCategory || undefined,
            asset_condition: formatAssetCondition(form.assetCondition),
            serial_number: form.serialNumber || undefined,
            asset_assign_date: formatAssetDate(form.assignDate),
            asset_return_date: formatAssetDate(form.returnDate),
            asset_status: formatAssetStatus(form.assetStatus),
            asset_remarks: form.assetRemarks || undefined,
          },
        ]
        : [];

    if (assets.length > 0) {
      console.log("Submitting assets[0] payload:", assets[0]);
    }

    const masterValue = (value: string) =>
      value && !value.includes("-demo-") ? value : null;

    const rehirePayload: RehirePayload = {
      former_employee_id: form.formerEmployeeId,
      rehire_date: form.rehireDate,
      new_employee_code: form.employeeId ? normalizeEmployeeCode(form.employeeId) : undefined,
      rehire_remarks: form.rehireRemarks || undefined,
      restore_salary: form.restoreSalary,
      restore_assets: form.restoreAssets,
      restore_leaves: form.restoreLeaves,
      employment_type: masterValue(form.employmentType),
      department: masterValue(form.department),
      designation: masterValue(form.designation),
      reporting_manager: masterValue(form.reportingManager),
      work_location: masterValue(form.workLocation),
      shift: null,
      username: form.username || null,
      temporary_password: form.sendInvite ? null : form.password.trim() || null,
      send_welcome_email: form.sendInvite,
      // Add required contact fields for rehire
      official_email: form.email,
      mobile_number: form.phone ? `${form.phoneCode}${form.phone}` : undefined,
      personal_email: form.personalEmail || undefined,
      alternate_mobile_number: form.alternatePhone || undefined,
      emergency_contact_name: form.emergencyName || undefined,
      emergency_contact_number: form.emergencyPhone || undefined,
      emergency_contact_relationship: masterValue(form.emergencyRelation),
    };

    // Log rehire payload for debugging
    if (form.activeTab === "rehire") {
      console.log("Rehire Payload:", rehirePayload);
      console.log("Official Email:", rehirePayload.official_email);
    }

    const payload: AddEmployeePayload = {
      employee_code: normalizeEmployeeCode(form.employeeId),
      first_name: form.firstName,
      last_name: form.lastName,
      date_of_birth: form.dob,
      joining_date: form.joiningDate || null,
      official_email: form.email,
      mobile_number: `${form.phoneCode}${form.phone}`,
      emergency_contact_name: form.emergencyName,
      emergency_contact_number: form.emergencyPhone,
      gender: masterValue(form.gender),
      salutation: masterValue(form.salutation),
      marital_status: null,
      blood_group: null,
      personal_email: null,

      employee_status: form.status,
      referred_by: masterValue(form.referredBy),
      allow_employee_to_fill_information: form.allowSelfFill,
      probation_period_days: probationInputToDays(
        form.probationPeriod,
        form.probationUnit === "months" ? "months" : "days",
      ),
      employee_number_series: form.employeeSeries || null,
      father_name: form.fathersName || null,
      spouse_name: form.spouseName || null,
      employment_type: masterValue(form.employmentType),
      department: masterValue(form.department),
      designation: masterValue(form.designation),
      work_location: masterValue(form.workLocation),
      reporting_manager: masterValue(form.reportingManager),
      grade: masterValue(form.grade),
      employee_category: masterValue(form.employeeCategory),
      team: masterValue(form.team),
      division: masterValue(form.division),
      on_site_director: masterValue(form.onsiteDirector),
      support_to_client: masterValue(form.supportToClientList),
      cost_center: masterValue(form.costCenter),
      batch: masterValue(form.batch),
      client: masterValue(form.client),
      head_count: form.headCount ? parseInt(form.headCount) : null,
      increment_due_month: masterValue(form.incrementDueMonth),
      building: masterValue(form.building),
      floor: masterValue(form.floor),
      working_hours_start: form.workStart || null,
      working_hours_end: form.workEnd || null,
      attendance_tracking_mode: masterValue(form.trackingMode),
      shift_schedule: masterValue(form.shiftSchedule),
      salary_structure: masterValue(form.salaryStructure),
      basic_salary: form.basicSalary ? parseFloat(form.basicSalary) : null,
      bank_account:
        paymentRequiresBank && form.accountNumber && form.accountType
          ? {
            ...(form.bankId
              ? { bank: form.bankId }
              : form.bankName?.trim()
                ? { bank_name: form.bankName.trim() }
                : {}),
            account_number: form.accountNumber,
            account_type: form.accountType,
            ifsc_code: form.ifscCode || undefined,
            branch_name: form.branchName || undefined,
            account_holder_name:
              (form.accountHolderName || defaultAccountHolderName) || undefined,
          }
          : null,
      pan_number: form.taxId || null,
      aadhaar_number: form.aadhaarNumber?.replace(/\s/g, "") || null,
      leave_policy: masterValue(form.leavePolicy),
      annual_leave_balance:
        form.leavePolicy && form.annualLeave ? parseInt(form.annualLeave, 10) : null,
      sick_leave_balance:
        form.leavePolicy && form.sickLeave ? parseInt(form.sickLeave, 10) : null,
      leave_entitlement: masterValue(form.leaveEntitlement),
      verification_status: masterValue(form.bgcStatus),
      agency_name: form.bgcAgency || null,
      verified_by: form.bgcVerifiedBy || null,
      reference_number: form.bgcReference || null,
      completion_date: form.bgcCompletionDate || null,
      background_remarks: form.bgcRemarks || null,
      height: form.height ? parseInt(form.height, 10) : null,
      weight: form.weight ? parseInt(form.weight, 10) : null,
      qualification: masterValue(form.qualification),
      facility_food: masterValue(form.foodEligibility),
      facility_wfh: masterValue(form.wfhEligibility),
      facility_cab: masterValue(form.cabFacility),
      facility_pickup_drop: masterValue(form.pickupDrop),
      facility_route: masterValue(form.route),
      pf_enabled: form.pfEnabled,
      esi_enabled: form.esIEnabled,
      lwf_enabled: form.lwfEnabled,
      pf_number: form.pfNumber || null,
      uan_number: form.uanNumber || null,
      esi_number: form.esiNumber || null,
      lwf_number: form.lwfNumber || null,
      pension_on_higher_wages: form.pensionOnHigherWages,
      payment_type: masterValue(form.paymentType),
      assets,
      username: form.username || null,
      temporary_password: form.sendInvite ? null : form.password.trim() || null,
      send_welcome_email: form.sendInvite,
      system_role: NEW_EMPLOYEE_SYSTEM_ROLE,
      is_draft: false,
      is_active: form.status === "ACTIVE" || form.status === "ON_NOTICE",
    };

    try {
      // Enhanced logging for debugging
      if (form.activeTab === "rehire") {
        console.log("=== REHIRE API CALL ===");
        console.log("Full Rehire Payload:", JSON.stringify(rehirePayload, null, 2));
        console.log("Official Email in payload:", rehirePayload.official_email);
        console.log("Form email value:", form.email);
      } else {
        console.log("=== CREATE EMPLOYEE API CALL ===");
        console.log("Official Email:", payload.official_email);
      }
      
      const response: AddEmployeeResponse =
        form.activeTab === "rehire"
          ? await rehireEmployee(rehirePayload)
          : await createEmployee(payload);

      // Also keep local Redux store in sync so the directory updates immediately
      const newEmp = normalizeLegacyEmployee({
        ...form,
        id: response.employee_id,
        name: response.full_name,
        employeeId: response.employee_code,
        phone: form.phone ? `${form.phoneCode}${form.phone}` : "",
        status: response.employee_status || form.status,
      });
      dispatch(addAdminEmployee(newEmp));
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["admin-employee-directory"] }),
        queryClient.invalidateQueries({ queryKey: ["employees-list"] }),
        queryClient.invalidateQueries({ queryKey: ["masters", "Employee"] }),
      ]);

      setSubmitting(false);
      setSubmittedEmployee(response);
      setSubmitted(true);
    } catch (err: unknown) {
      setSubmitting(false);
      const responseData = getHrmsApiErrorData(err);
      const action = form.activeTab === "rehire" ? "rehire" : "create";
      const fallback = `Failed to ${action} employee. Please check your inputs and try again.`;
      const message = resolveHrmsApiErrorMessage(err, fallback);
      const hasSpecificMessage = message !== fallback;

      toast.error(hasSpecificMessage ? message : `Failed to ${action} employee`, {
        description: hasSpecificMessage ? undefined : fallback,
        position: "top-right",
        duration: 10000,
        style: {
          marginTop: "72px",
          zIndex: 9999,
          background: "#1f1235",
          color: "#ffffff",
        },
      });

      const apiFieldErrors = mapAddEmployeeApiErrorsToForm(
        extractHrmsFieldErrors(responseData),
      );
      if (Object.keys(apiFieldErrors).length > 0) {
        setErrors((prev) => ({ ...prev, ...apiFieldErrors }));
        setTouched((prev) => {
          const next = { ...prev };
          for (const key of Object.keys(apiFieldErrors) as (keyof FormState)[]) {
            next[key] = true;
          }
          return next;
        });
        const firstField = Object.keys(apiFieldErrors)[0] as keyof FormState;
        const targetSection = ADD_EMPLOYEE_FIELD_TO_SECTION[firstField] || "s-basic";
        scrollToSection(targetSection);
        focusAddEmployeeField(firstField);
      }
    }
  };

  const handleDraft = async () => {
    setDraftSaving(true);
    try {
      await saveDraft(
        {
          ...form,
          // strip File objects — not serialisable
          photo: null,
        },
        form.activeTab === "rehire" ? "rehire" : "new",
      );
    } catch {
      // draft save is best-effort; silently ignore network errors
    } finally {
      setDraftSaving(false);
    }
  };

  const ok = (k: keyof FormState) => !!(touched[k] && !errors[k] && form[k]);

  // ── Success screen ───────────────────────────────────────
  if (submitted) {
    return (
      <div className="flex items-center justify-center p-8 min-h-full bg-background">
        <div className="flat-card bg-card p-10 max-w-sm w-full text-center">
          <div className="w-14 h-14 rounded-2xl bg-foreground flex items-center justify-center mx-auto mb-6">
            <Check size={22} className="text-primary-foreground" strokeWidth={2.5} />
          </div>
          <h2 className="text-lg font-semibold text-foreground">Employee Created</h2>
          <p className="text-sm text-muted-foreground mt-2 leading-relaxed">
            <span className="font-semibold text-foreground">
              {submittedEmployee?.full_name || `${form.firstName} ${form.lastName}`}
            </span>{" "}
            has been successfully {form.activeTab === "rehire" ? "rehired" : "added"} with ID{" "}
            <span className="font-mono font-semibold text-foreground">{submittedEmployee?.employee_code || form.employeeId}</span>.
          </p>
          {form.sendInvite && form.email && (
            <p className="mt-3 text-xs text-muted-foreground p-3 bg-secondary rounded-lg leading-relaxed">
              {submittedEmployee?.welcome_email_status === "sent"
                ? "A welcome email has been sent to"
                : submittedEmployee?.welcome_email_status === "queued"
                  ? "A welcome email has been queued to"
                  : submittedEmployee?.welcome_email_status === "skipped"
                    ? "Welcome email could not be sent to"
                    : submittedEmployee?.welcome_email_status === "failed"
                      ? "Welcome email failed for"
                      : "Welcome email requested for"}{" "}
              <span className="font-semibold text-foreground">{form.email}</span>
              {submittedEmployee?.welcome_email_status === "skipped" &&
                submittedEmployee?.welcome_email_reason === "smtp_not_configured" && (
                  <span className="block mt-1 text-amber-700">
                    SMTP is not configured on the server — add SMTP_USER and SMTP_PASS to backend .env and restart.
                  </span>
                )}
              {submittedEmployee?.welcome_email_status === "skipped" &&
                submittedEmployee?.welcome_email_reason === "missing_email_or_password" && (
                  <span className="block mt-1 text-amber-700">
                    No login account or password was created — share credentials manually.
                  </span>
                )}
              {submittedEmployee?.welcome_email_status === "failed" && (
                <span className="block mt-1 text-amber-700">
                  Email delivery failed — please share credentials manually.
                </span>
              )}
            </p>
          )}
          <div className="flex gap-3 mt-8">
            <button
              onClick={() => {
                setSubmitted(false);
                setSubmittedEmployee(null);
                setForm({ ...INIT, employeeId: genId() });
                setErrors({});
                setTouched({});
              }}
              className="flex-1 h-9 rounded-lg border border-border text-sm font-medium text-foreground hover:bg-secondary transition-colors"
            >
              Add Another
            </button>
            <button
              onClick={() => navigate("/admin/employees")}
              className="flex-1 h-9 rounded-lg bg-foreground text-primary-foreground text-sm font-semibold hover:bg-accent transition-colors"
            >
              View Directory
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ── Form ─────────────────────────────────────────────────

  return (
    <div className="flex flex-col h-full min-h-0">
      {/* Tabs Navigation */}
      <div className="px-6 py-3 border-b border-border bg-card/50 backdrop-blur-md sticky top-0 z-30">
        <div className="flex items-center gap-1 p-1 bg-secondary/50 rounded-xl w-fit border border-border/50">
          <button
            type="button"
            onClick={() => {
              if (form.activeTab === "new") return;
              setSubmittedEmployee(null);
              setForm({ ...INIT, employeeId: genId(), activeTab: "new" });
              setErrors({});
              setTouched({});
              setActiveSection("s-verify");
              requestAnimationFrame(() => {
                if (scrollRef.current) scrollRef.current.scrollTop = 0;
              });
            }}
            className={`px-6 py-2 text-xs font-bold rounded-lg transition-colors transition-transform duration-200 ease-out ${form.activeTab === "new"
              ? "bg-foreground text-primary-foreground"
              : "text-muted-foreground hover:text-foreground hover:bg-secondary"
              }`}
          >
            New Employee
          </button>
          <button
            type="button"
            onClick={() => {
              if (form.activeTab === "bulk") return;
              set("activeTab", "bulk");
              requestAnimationFrame(() => {
                if (scrollRef.current) scrollRef.current.scrollTop = 0;
              });
            }}
            className={`px-6 py-2 text-xs font-bold rounded-lg transition-colors transition-transform duration-200 ease-out ${form.activeTab === "bulk"
              ? "bg-foreground text-primary-foreground"
              : "text-muted-foreground hover:text-foreground hover:bg-secondary"
              }`}
          >
            Bulk Import
          </button>
          <button
            type="button"
            onClick={() => {
              if (form.activeTab === "rehire") return;
              setSubmittedEmployee(null);
              setForm({ ...INIT, employeeId: "", activeTab: "rehire" });
              setErrors({});
              setTouched({});
              requestAnimationFrame(() => {
                if (scrollRef.current) scrollRef.current.scrollTop = 0;
              });
            }}
            className={`px-6 py-2 text-xs font-bold rounded-lg transition-colors transition-transform duration-200 ease-out ${form.activeTab === "rehire"
              ? "bg-foreground text-primary-foreground"
              : "text-muted-foreground hover:text-foreground hover:bg-secondary"
              }`}
          >
            Rehire Employee
          </button>

        </div>
      </div>

      {/* Scrollable form area */}
      <div ref={scrollRef} className="flex-1 min-h-0 overflow-y-auto p-6 pb-4">
        {/* Page header removed for cleaner layout */}

        {/* Layout: SectionNav + Form */}
        <div className="flex gap-8 items-stretch">
          {form.activeTab === "new" || (form.activeTab === "rehire" && form.firstName) ? (
            <SectionNav active={activeSection} onSelect={scrollToSection} />
          ) : null}

          <div className="flex-1 min-w-0">
            <div
              className="w-full animate-in fade-in duration-300"
            >
              {form.activeTab === "bulk" ? (
                <BulkImportTab />
              ) : form.activeTab === "rehire" && !form.firstName ? (
                <RehireSearch
                  onSelect={(emp) => {
                    const [firstName = "", ...restName] = emp.full_name.trim().split(/\s+/);
                    setForm(f => ({
                      ...f,
                      formerEmployeeId: emp.employee_id,
                      employeeId: "",
                      firstName,
                      lastName: restName.join(" "),
                      email: "",
                      phone: "",
                      department: "",
                      designation: "",
                      employmentType: "",
                      workLocation: "",
                      reportingManager: "",
                    }));
                  }}
                />
              ) : (
                <form
                  id="add-employee-form"
                  onSubmit={handleSubmit}
                  noValidate
                  className="flex flex-col gap-4"
                >
                  {form.activeTab === "rehire" && (
                    <div>
                      {/* Back Button */}
                      <button
                        type="button"
                        onClick={() => {
                          setForm(f => ({
                            ...f,
                            firstName: "",
                            lastName: "",
                            email: "",
                            phone: "",
                            department: "",
                            designation: "",
                            rehireDate: "",
                            rehireRemarks: "",
                            employeeId: "",
                            formerEmployeeId: "",
                            restoreSalary: false,
                            restoreAssets: false,
                            restoreLeaves: false,
                          }));
                        }}
                        className="mb-4 flex items-center gap-2 h-9 px-4 rounded-lg border border-border text-xs font-semibold text-muted-foreground hover:text-foreground hover:bg-secondary transition-all"
                      >
                        <ArrowLeft size={14} />
                        Back to Employees
                      </button>

                      <div id="s-rehire" className="p-6 rounded-3xl border-2 border-indigo-500/30 bg-indigo-500/[0.03] shadow-xl shadow-indigo-500/5 mb-6 animate-in zoom-in-95 duration-500">
                        <div className="flex items-center gap-3 mb-6">
                          <div className="w-10 h-10 rounded-xl bg-indigo-500 flex items-center justify-center text-white shadow-lg">
                            <RefreshCw size={20} />
                          </div>
                          <div>
                            <h3 className="text-sm font-black text-foreground">Rehire Configuration</h3>
                            <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Update details for the new employment period</p>
                          </div>
                          <div className="ml-auto">
                            <span className="
                              inline-flex items-center justify-center
                              min-w-[72px] px-3 py-1 rounded-full
                              bg-[#4f46e5] text-white
                              dark:bg-[#a5b4fc] dark:text-[#1e1b4b]
                              border border-[#3730a3] dark:border-[#c7d2fe]
                              text-[10px] font-bold uppercase tracking-wider
                              shadow
                            ">
                              Rehiring
                            </span>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                          <FF label="New Rehire Date" required id="field-rehireDate" error={errors.rehireDate}>
                            <Inp
                              type="date"
                              value={form.rehireDate}
                              onChange={(e) => set("rehireDate", e.target.value)}
                              onBlur={() => blur("rehireDate")}
                              max={REHIRE_MAX_ISO}
                              err={!!errors.rehireDate}
                            />
                          </FF>
                          {/* <FF label="New Employee ID (Optional)" hint="Leave blank for auto-generation">
                            <Inp
                              value={form.employeeId}
                              onChange={(e) => set("employeeId", normalizeEmployeeCode(e.target.value))}
                              placeholder="E.g. EMP-2024-001"
                            /> */}
                          {/* </FF> */}
                          <div className="md:col-span-2">
                            <FF label="Rehire Remarks">
                              <Inp
                                value={form.rehireRemarks}
                                onChange={(e) => set("rehireRemarks", e.target.value)}
                                placeholder="Reason for rehire or additional notes..."
                              />
                            </FF>
                          </div>
                        </div>

                        {/* <div className="mt-6 pt-6 border-t border-indigo-500/10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                          <Toggle on={form.restoreSalary} setOn={(v) => set("restoreSalary", v)} label="Restore Salary" desc="Prev. structure" />
                          <Toggle on={form.restoreAssets} setOn={(v) => set("restoreAssets", v)} label="Restore Assets" desc="Prev. assignments" />
                          <Toggle on={form.restoreLeaves} setOn={(v) => set("restoreLeaves", v)} label="Restore Leaves" desc="Prev. balances" />
                        </div> */}
                      </div>
                    </div>
                  )}

                  {/* ─────────────────────────────────────────────
                    EMPLOYEE VERIFICATION (New Employee only)
                ───────────────────────────────────────────── */}
                  {form.activeTab === "new" && (
                    <section id="s-verify" className="flat-card bg-card p-6 scroll-mt-4">
                      <div className="flex items-start gap-4 pb-5 mb-6 border-b border-border">
                        <div className="w-10 h-10 rounded-xl bg-foreground flex items-center justify-center shrink-0">
                          <Search size={16} className="text-primary-foreground" />
                        </div>
                        <div>
                          <h2 className="text-[15px] font-semibold text-foreground mt-0.5 leading-snug">Employee Verification</h2>
                          <p className="text-xs text-muted-foreground mt-0.5">Check for existing employees before creating a new record</p>
                        </div>
                      </div>
                      <EmployeeVerificationBlock
                        onClear={() => { }}
                        onRehire={({ id, name }) => {
                          const [firstName = "", ...restName] = name.trim().split(/\s+/);
                          setForm(f => ({
                            ...f,
                            activeTab: "rehire",
                            formerEmployeeId: id,
                            employeeId: "",
                            firstName,
                            lastName: restName.join(" "),
                            email: "",
                            phone: "",
                            department: "",
                            designation: "",
                            employmentType: "",
                            workLocation: "",
                            reportingManager: "",
                          }));
                          setErrors({});
                          setTouched({});
                          scrollRef.current?.scrollTo({ top: 0, behavior: "smooth" });
                        }}
                      />
                    </section>
                  )}

                  {/* ─────────────────────────────────────────────
                    SECTION 1 · BASIC INFORMATION
                ───────────────────────────────────────────── */}
                  <SC
                    id="s-basic"
                    n={1}
                    title="Basic Information"
                    desc="Personal details, employment setup, and contact information"
                    Icon={User}
                  >
                    <FF label="Salutation" required id="field-salutation" error={errors.salutation} ok={ok("salutation")}>
                      <MasterSelect
                        masterName="Salutation"
                        value={form.salutation}
                        onChange={(v) => set("salutation", v)}
                      />
                    </FF>

                    <FF label="Employee Series" required id="field-employeeSeries" error={errors.employeeSeries} ok={ok("employeeSeries")}>
                      <Sel
                        value={form.employeeSeries}
                        onChange={(e) => set("employeeSeries", e.target.value)}
                        opts={[
                          { v: "manual", l: "Manual" },
                          { v: "automatic", l: "System Generated" },
                        ]}
                        ph="Select Series"
                      />
                    </FF>

                    <FF label="Employee No" icon={<Hash size={13} />} required hint="Enter employee ID manually" id="field-employeeId" error={errors.employeeId} ok={ok("employeeId")}>
                      <Inp
                        value={form.employeeId}
                        onChange={(e) => set("employeeId", normalizeEmployeeCode(e.target.value))}
                        onBlur={() => blur("employeeId")}
                        placeholder="EMP001"
                        err={!!errors.employeeId}
                      />
                    </FF>

                    <FF label="Probation Period" hint="Stored as total days in employment details">
                      <div className="flex items-center gap-2">
                        <Inp
                          type="number"
                          min={0}
                          value={form.probationPeriod}
                          onChange={(e) => set("probationPeriod", e.target.value)}
                          placeholder={form.probationUnit === "months" ? "3" : "90"}
                          className="flex-1"
                        />
                        <div className="min-w-[110px]">
                          <Sel
                            value={form.probationUnit}
                            onChange={(e) => set("probationUnit", e.target.value)}
                            opts={[
                              { v: "days", l: "Days" },
                              { v: "months", l: "Months" },
                            ]}
                          />
                        </div>
                      </div>
                    </FF>

                    <FF label="First Name" required id="field-firstName" error={errors.firstName} ok={ok("firstName")}>
                      <Inp
                        name="firstName"
                        value={form.firstName}
                        onChange={(e) => set("firstName", e.target.value)}
                        onBlur={(e: React.FocusEvent<HTMLInputElement>) => {
                          set("firstName", toTitleCase(e.target.value));
                          blur("firstName");
                        }}
                        placeholder="James"
                        err={!!errors.firstName}
                        success={ok("firstName")}
                      />
                    </FF>

                    <FF label="Last Name" required id="field-lastName" error={errors.lastName} ok={ok("lastName")}>
                      <Inp
                        name="lastName"
                        value={form.lastName}
                        onChange={(e) => set("lastName", e.target.value)}
                        onBlur={(e: React.FocusEvent<HTMLInputElement>) => {
                          set("lastName", toTitleCase(e.target.value));
                          blur("lastName");
                        }}
                        placeholder="Anderson"
                        err={!!errors.lastName}
                        success={ok("lastName")}
                      />
                    </FF>

                    <FF label="Date of Birth" required id="field-dob" error={errors.dob} ok={ok("dob")}>
                      <Inp
                        type="date"
                        value={form.dob}
                        onChange={(e) => set("dob", e.target.value)}
                        max={DOB_MAX_ISO}
                        className="cursor-pointer employee-date-input"
                        err={!!errors.dob}
                        onBlur={() => blur("dob")}
                      />
                    </FF>

                    <FF label="Email" icon={<Mail size={13} />} required id="field-email" error={errors.email} ok={ok("email")}>
                      <Inp
                        name="email"
                        type="email"
                        value={form.email}
                        onChange={(e) => set("email", e.target.value)}
                        onBlur={() => blur("email")}
                        placeholder="official@company.com"
                        err={!!errors.email}
                        success={ok("email")}
                      />
                    </FF>

                    <FF label="Aadhaar Number" icon={<FileText size={13} />} required id="field-aadhaarNumber" error={errors.aadhaarNumber} ok={ok("aadhaarNumber")}>
                      <Inp
                        value={form.aadhaarNumber}
                        onChange={(e) => set("aadhaarNumber", e.target.value)}
                        placeholder="XXXX XXXX XXXX"
                        err={!!errors.aadhaarNumber}
                        success={ok("aadhaarNumber")}
                      />
                    </FF>

                    <FF label="Mobile Number" required hint="Include area code" id="field-phone" error={errors.phone} ok={ok("phone")}>
                      <PhoneInp
                        cc={form.phoneCode}
                        ph={form.phone}
                        onCC={(v) => set("phoneCode", v)}
                        onPh={(v) => set("phone", v)}
                        err={!!errors.phone}
                      />
                    </FF>

                    <FF label="Gender" required id="field-gender" error={errors.gender} ok={ok("gender")}>
                      <MasterSelect
                        masterName="Gender"
                        value={form.gender}
                        onChange={(v) => set("gender", v)}
                      />
                    </FF>

                    <FF label="Emergency Contact Name" icon={<UserPlus size={13} />}>
                      <Inp
                        value={form.emergencyName}
                        onChange={(e) => set("emergencyName", e.target.value)}
                        placeholder="Contact Name"
                      />
                    </FF>

                    <FF label="Reporting Manager" hint="">
                      <MasterSearchableDropdown
                        masterName="Employee"
                        value={form.reportingManager}
                        onChange={(v) => set("reportingManager", v)}
                        placeholder="Search active employees..."
                      />
                    </FF>

                    <FF label="Emergency Contact Number" icon={<Phone size={13} />} id="field-emergencyPhone" error={errors.emergencyPhone} ok={ok("emergencyPhone")}>
                      <Inp
                        value={form.emergencyPhone}
                        onChange={(e) => set("emergencyPhone", e.target.value)}
                        placeholder="Contact Number"
                        err={!!errors.emergencyPhone}
                      />
                    </FF>

                    <FF label="Status" required id="field-status" error={errors.status} ok={ok("status")}>
                      <MasterSelect
                        masterName="EmployeeStatus"
                        value={form.status}
                        valueField="code"
                        onChange={(v) => set("status", v)}
                      />
                    </FF>

                    <FF label="Father's Name" icon={<User size={13} />}>
                      <Inp
                        value={form.fathersName}
                        onChange={(e) => set("fathersName", e.target.value)}
                        placeholder="Full Name"
                      />
                    </FF>

                    <FF label="Date of Joining" id="field-joiningDate" error={errors.joiningDate} ok={ok("joiningDate")}>
                      <Inp
                        type="date"
                        value={form.joiningDate}
                        onChange={(e) => set("joiningDate", e.target.value)}
                        min={DOJ_MIN_ISO}
                        max={DOJ_MAX_ISO}
                        onBlur={() => blur("joiningDate")}
                        err={!!errors.joiningDate}
                        success={ok("joiningDate")}
                        className="cursor-pointer employee-date-input"
                      />
                    </FF>

                    <FF label="Spouse Name" icon={<User size={13} />} id="field-spouseName" error={errors.spouseName} ok={ok("spouseName")}>
                      <Inp
                        value={form.spouseName}
                        onChange={(e) => set("spouseName", e.target.value)}
                        onBlur={() => blur("spouseName")}
                        placeholder="Full Name"
                        err={!!errors.spouseName}
                      />
                    </FF>

                    <FF label="Referred By">
                      <MasterSearchableDropdown
                        masterName="Employee"
                        value={form.referredBy}
                        onChange={(v) => set("referredBy", v)}
                        placeholder="Search employee name or code"
                      />
                    </FF>

                    <FF label="Qualification">
                      <MasterDropdown
                        masterName="Qualification"
                        value={form.qualification}
                        onChange={(v) => set("qualification", v)}
                        placeholder="Select qualification"
                      />
                    </FF>

                    <FF label="Height" id="field-height" error={errors.height} ok={ok("height")}>
                      <Inp
                        value={form.height}
                        onChange={(e) => set("height", e.target.value)}
                        onBlur={() => blur("height")}
                        placeholder="e.g. 175"
                        err={!!errors.height}
                      />
                    </FF>

                    <FF label="Weight" id="field-weight" error={errors.weight} ok={ok("weight")}>
                      <Inp
                        value={form.weight}
                        onChange={(e) => set("weight", e.target.value)}
                        onBlur={() => blur("weight")}
                        placeholder="e.g. 72"
                        err={!!errors.weight}
                      />
                    </FF>

                    <div className="sm:col-span-2 pt-1">
                      <CheckInput
                        label="Allow the employee to fill in their information"
                        checked={form.allowSelfFill}
                        onChange={(v) => set("allowSelfFill", v)}
                      />
                    </div>
                  </SC>



                  {/* ─────────────────────────────────────────────
                SECTION 2 · JOB DETAILS
            ───────────────────────────────────────────── */}
                  <SC
                    id="s-job"
                    n={2}
                    title="Job Details"
                    desc="Role, department, and employment configuration"
                    Icon={Briefcase}
                  >
                    <FF
                      label="Department"
                      required
                      id="field-department" error={errors.department}
                      ok={ok("department")}
                    >
                      <MasterDropdown
                        masterName="Department"
                        value={form.department}
                        onChange={(v) => {
                          set("department", v);
                          setTouched((t) => ({ ...t, department: true }));
                        }}
                        placeholder="Select department"
                        required
                        listQuery={activeMasterQuery}
                      />
                    </FF>

                    <FF
                      label="Designation / Role"
                      required
                      id="field-designation" error={errors.designation}
                      ok={ok("designation")}
                    >
                      <MasterDropdown
                        masterName="Designation"
                        value={form.designation}
                        onChange={(v) => {
                          set("designation", v);
                          setTouched((t) => ({ ...t, designation: true }));
                        }}
                        placeholder="Select role"
                        required
                        listQuery={activeMasterQuery}
                      />
                    </FF>

                    <FF label="Employment Type" required id="field-employmentType" error={errors.employmentType} ok={ok("employmentType")}>
                      <MasterDropdown
                        masterName="EmployeeType"
                        value={form.employmentType}
                        onChange={(v) => {
                          set("employmentType", v);
                          setTouched((t) => ({ ...t, employmentType: true }));
                        }}
                        placeholder="Select type"
                        required
                      />
                    </FF>

                    <FF label="Work Location" required id="field-workLocation" error={errors.workLocation} ok={ok("workLocation")} icon={<MapPin size={13} />}>
                      <MasterDropdown
                        masterName="OfficeLocation"
                        value={form.workLocation}
                        onChange={(v) => {
                          set("workLocation", v);
                          setTouched((t) => ({ ...t, workLocation: true }));
                        }}
                        placeholder="Select work location"
                        required
                      />
                    </FF>

                    {/* NEW JOB DETAILS FIELDS - API-based Masters */}
                    <FF label="Support to Client List">
                      <MasterDropdown
                        masterName="SupportToClientList"
                        value={form.supportToClientList}
                        onChange={(v) => set("supportToClientList", v)}
                        placeholder="Select support to client"
                      />
                    </FF>

                    <FF label="Grade">
                      <MasterDropdown
                        masterName="Grade"
                        value={form.grade}
                        onChange={(v) => set("grade", v)}
                        placeholder="Select grade"
                        listQuery={activeMasterQuery}
                      />
                    </FF>

                    <FF label="Cost Center">
                      <MasterDropdown
                        masterName="CostCenter"
                        value={form.costCenter}
                        onChange={(v) => set("costCenter", v)}
                        placeholder="Select cost center"
                        listQuery={activeMasterQuery}
                      />
                    </FF>

                    <FF label="Division">
                      <MasterDropdown
                        masterName="Division"
                        value={form.division}
                        onChange={(v) => set("division", v)}
                        placeholder="Select division"
                        listQuery={activeMasterQuery}
                      />
                    </FF>

                    <FF label="On-site Director">
                      <MasterDropdown
                        masterName="Manager"
                        value={form.onsiteDirector}
                        onChange={(v) => set("onsiteDirector", v)}
                        placeholder="Select director"
                      />
                    </FF>

                    <FF label="Batch">
                      <MasterDropdown
                        masterName="Batch"
                        value={form.batch}
                        onChange={(v) => set("batch", v)}
                        placeholder="Select batch"
                      />
                    </FF>

                    {/* Additional Job Details Fields */}
                    <FF label="Client">
                      <MasterDropdown
                        masterName="Client"
                        value={form.client}
                        onChange={(v) => set("client", v)}
                        placeholder="Select client"
                      />
                    </FF>

                    <FF label="Employee Category">
                      <MasterDropdown
                        masterName="EmployeeCategory"
                        value={form.employeeCategory}
                        onChange={(v) => set("employeeCategory", v)}
                        placeholder="Select category"
                      />
                    </FF>

                    <FF label="Team">
                      <MasterDropdown
                        masterName="Team"
                        value={form.team}
                        onChange={(v) => set("team", v)}
                        placeholder="Select team"
                        listQuery={activeMasterQuery}
                      />
                    </FF>

                    <FF label="Head Count">
                      <Inp
                        type="number"
                        value={form.headCount}
                        onChange={(e) => set("headCount", e.target.value)}
                        placeholder="Enter head count"
                        min="0"
                      />
                    </FF>

                    <FF label="Increment Due Month">
                      <MasterDropdown
                        masterName="Month"
                        value={form.incrementDueMonth}
                        onChange={(v) => set("incrementDueMonth", v)}
                        placeholder="Select month"
                      />
                    </FF>

                    <FF label="Building">
                      <MasterDropdown
                        masterName="Building"
                        value={form.building}
                        onChange={(v) => set("building", v)}
                        placeholder="Select building"
                      />
                    </FF>

                    <FF label="Floor">
                      <MasterDropdown
                        masterName="Floor"
                        value={form.floor}
                        onChange={(v) => set("floor", v)}
                        placeholder="Select floor"
                      />
                    </FF>
                  </SC>

                  {/* ─────────────────────────────────────────────
                SECTION 3 · ATTENDANCE SETTINGS
            ───────────────────────────────────────────── */}
                  <SC
                    id="s-attendance"
                    n={3}
                    title="Attendance Settings"
                    desc="Shift allocation, leave policy, and attendance tracking"
                    Icon={Clock}
                    compact
                  >
                    <FF label="Attendance Tracking Mode">
                      <MasterDropdown
                        masterName="AttendanceTrackingMode"
                        value={form.trackingMode}
                        onChange={(v) => set("trackingMode", v)}
                        placeholder="Select mode"
                      />
                    </FF>

                    <FF label="Shift Schedule" id="field-shiftSchedule" error={errors.shiftSchedule}>
                      <SearchableSelect
                        id="field-shiftSchedule"
                        value={form.shiftSchedule}
                        onChange={(v) => set("shiftSchedule", v)}
                        options={shiftScheduleOptions}
                        placeholder={shiftMasterLoading ? "Loading shifts..." : "Select shift schedule"}
                        disabled={shiftMasterLoading}
                      />
                    </FF>

                    <FF label="Working Hours Start">
                      <Inp
                        type="time"
                        value={form.workStart}
                        onChange={(e) => set("workStart", e.target.value)}
                        min="00:00"
                        max="23:59"
                      />
                    </FF>

                    <FF label="Working Hours End">
                      <Inp
                        type="time"
                        value={form.workEnd}
                        onChange={(e) => set("workEnd", e.target.value)}
                        min="00:00"
                        max="23:59"
                      />
                    </FF>
                  </SC>

                  {/* ─────────────────────────────────────────────
                SECTION 4 · PAYROLL INFORMATION
            ───────────────────────────────────────────── */}
                  {/* <SC
              id="s-payroll"
              n={4}
              title="Payroll Information"
              desc="Salary structure and banking details"
              Icon={CreditCard}
            >
              <FF label="Salary Structure">
                <MasterDropdown
                  masterName="SalaryStructure"
                  value={form.salaryStructure}
                  onChange={(v) => set("salaryStructure", v)}
                  placeholder="Select structure"
                />
              </FF>

              <FF label="Basic Salary (Annual)" id="field-basicSalary" error={errors.basicSalary} ok={ok("basicSalary")}>
                <Inp
                  type="number"
                  name="basicSalary"
                  value={form.basicSalary}
                  onChange={(e) => set("basicSalary", e.target.value)}
                  onBlur={() => blur("basicSalary")}
                  placeholder="85,000"
                  icon={<span className="text-xs font-bold">₹</span>}
                  err={!!errors.basicSalary}
                  success={ok("basicSalary")}
                />
              </FF>

              <FF label="Bank Name">
                <MasterDropdown
                  masterName="Bank"
                  value={form.bankName}
                  onChange={(v) => set("bankName", v)}
                  placeholder="Select bank"
                />
              </FF>

              <FF label="Account Type" required hint="Required for bank account">
                <MasterDropdown
                  masterName="AccountType"
                  value={form.accountType}
                  onChange={(v) => set("accountType", v)}
                  placeholder="Select account type"
                />
              </FF>

              <FF label="Account Number" hint="Encrypted at rest — masked for security">
                <MaskInp
                  val={form.accountNumber}
                  onChange={(v) => set("accountNumber", v)}
                  ph="Enter account number"
                />
              </FF>

              <FF label="IFSC / Routing Code">
                <Inp
                  value={form.ifscCode}
                  onChange={(e) => set("ifscCode", e.target.value.toUpperCase())}
                  placeholder="HDFC0001234"
                  className="font-mono tracking-wider"
                />
              </FF>

              <FF label="Tax ID / PAN">
                <Inp
                  value={form.taxId}
                  onChange={(e) => set("taxId", e.target.value.toUpperCase())}
                  placeholder="ABCDE1234F"
                  className="font-mono tracking-wider"
                />
              </FF>
            </SC> */}

                  {/* ─────────────────────────────────────────────
                SECTION 5 · LEAVE CONFIGURATION
            ───────────────────────────────────────────── */}
                  <SC
                    id="s-leave"
                    n={5}
                    title="Leave Configuration"
                    desc="Leave policy and opening balances for the employee"
                    Icon={Calendar}
                  >
                    <FF label="Leave Policy">
                      <MasterDropdown
                        masterName="LeavePolicy"
                        value={form.leavePolicy}
                        onChange={(v) => {
                          set("leavePolicy", v);
                        }}
                        placeholder="Select policy"
                      />
                    </FF>

                    <FF
                      label="Leave Entitlement"
                    >
                      <Sel
                        value={form.leaveEntitlement}
                        onChange={(e) => {
                          set("leaveEntitlement", e.target.value);
                        }}
                        opts={[
                          { v: "Consultant", l: "Consultant" },
                          { v: "In-house", l: "In-house" },
                        ]}
                        ph="Select entitlement"
                      />
                    </FF>


                  </SC>



                  {/* ─────────────────────────────────────────────
                SECTION 8 · BACKGROUND CHECK
            ───────────────────────────────────────────── */}
                  <SC
                    id="s-background"
                    n={6}
                    title="Background Check"
                    desc="Verification status and agency audit details"
                    Icon={Shield}
                  >
                    <FF label="Verification Status">
                      <MasterDropdown
                        masterName="VerificationStatus"
                        value={form.bgcStatus}
                        onChange={(v) => set("bgcStatus", v)}
                        placeholder="Select status"
                      />
                    </FF>
                    <FF label="Agency Name" id="field-bgcAgency" error={errors.bgcAgency} ok={ok("bgcAgency")}>
                      <Inp
                        value={form.bgcAgency}
                        onChange={(e) => set("bgcAgency", e.target.value)}
                        onBlur={() => blur("bgcAgency")}
                        placeholder="Verification Agency"
                        err={!!errors.bgcAgency}
                      />
                    </FF>
                    <FF label="Verified By">
                      <Inp
                        value={form.bgcVerifiedBy}
                        onChange={(e) => set("bgcVerifiedBy", e.target.value)}
                        placeholder="Auditor Name"
                      />
                    </FF>
                    <FF label="Reference Number" id="field-bgcReference" error={errors.bgcReference} ok={ok("bgcReference")}>
                      <Inp
                        value={form.bgcReference}
                        onChange={(e) => set("bgcReference", e.target.value)}
                        onBlur={() => blur("bgcReference")}
                        placeholder="Case Reference ID"
                        err={!!errors.bgcReference}
                      />
                    </FF>
                    <FF label="Completion Date">
                      <Inp
                        type="date"
                        value={form.bgcCompletionDate}
                        onChange={(e) => set("bgcCompletionDate", e.target.value)}
                        max={new Date().toISOString().slice(0, 10)}
                      />
                    </FF>
                    <FF label="Remarks" span2 id="field-bgcRemarks" error={errors.bgcRemarks} ok={ok("bgcRemarks")}>
                      <textarea
                        value={form.bgcRemarks}
                        onChange={(e) => set("bgcRemarks", e.target.value)}
                        onBlur={() => blur("bgcRemarks")}
                        placeholder="Add any internal remarks regarding the background check..."
                        className="flat-input w-full min-h-[80px] p-3 text-sm resize-none"
                      />
                    </FF>
                  </SC>

                  <SC
                    id="s-assets"
                    n={7}
                    title="Asset Management"
                    desc="Company property and equipment assigned to the employee"
                    Icon={Monitor}
                  >
                    <FF label="Asset Name" id="field-assetName" error={errors.assetName} ok={ok("assetName")}>
                      <Inp
                        value={form.assetName}
                        onChange={(e) => set("assetName", e.target.value)}
                        onBlur={() => blur("assetName")}
                        placeholder="E.g. MacBook Pro M3"
                        err={!!errors.assetName}
                      />
                    </FF>

                    <FF label="Asset ID" icon={<Hash size={13} />} id="field-assetId" error={errors.assetId} ok={ok("assetId")}>
                      <Inp
                        value={form.assetId}
                        onChange={(e) => set("assetId", e.target.value)}
                        onBlur={() => blur("assetId")}
                        placeholder="E.g. AST2024001"
                        err={!!errors.assetId}
                      />
                    </FF>

                    <FF label="Asset Category" id="field-assetCategory" error={errors.assetCategory}>
                      <MasterDropdown
                        masterName="AssetCategory"
                        value={form.assetCategory}
                        onChange={(v) => {
                          set("assetCategory", v);
                          setTouched((t) => ({ ...t, assetCategory: true }));
                        }}
                        placeholder="Select category"
                      />
                    </FF>

                    <FF label="Serial Number" id="field-serialNumber" error={errors.serialNumber}>
                      <Inp
                        value={form.serialNumber}
                        onChange={(e) => set("serialNumber", e.target.value)}
                        placeholder="E.g. C02X1234YYYY"
                      />
                    </FF>

                    <FF label="Assign Date" id="field-assignDate" error={errors.assignDate}>
                      <Inp
                        type="date"
                        value={form.assignDate}
                        onChange={(e) => set("assignDate", e.target.value)}
                        className="cursor-pointer employee-date-input"
                      />
                    </FF>

                    <FF label="Return Date" id="field-returnDate" error={errors.returnDate}>
                      <Inp
                        type="date"
                        value={form.returnDate}
                        onChange={(e) => set("returnDate", e.target.value)}
                        className="cursor-pointer employee-date-input"
                      />
                    </FF>

                    <FF label="Asset Condition" id="field-assetCondition" error={errors.assetCondition}>
                      <MasterDropdown
                        masterName="AssetCondition"
                        value={form.assetCondition}
                        onChange={(v) => {
                          set("assetCondition", v);
                          setTouched((t) => ({ ...t, assetCondition: true }));
                        }}
                        placeholder="Select condition"
                      />
                    </FF>

                    <FF label="Status" id="field-assetStatus" error={errors.assetStatus}>
                      <MasterDropdown
                        masterName="AssetStatus"
                        value={form.assetStatus}
                        onChange={(v) => set("assetStatus", v)}
                        placeholder="Select status"
                      />
                    </FF>

                    <FF label="Remarks" span2 id="field-assetRemarks" error={errors.assetRemarks} ok={ok("assetRemarks")}>
                      <textarea
                        value={form.assetRemarks}
                        onChange={(e) => set("assetRemarks", e.target.value)}
                        onBlur={() => blur("assetRemarks")}
                        placeholder="Add any internal remarks regarding the asset..."
                        className="flat-input w-full min-h-[80px] p-3 text-sm resize-none"
                      />
                    </FF>
                  </SC>

                  {/* ─────────────────────────────────────────────
                SECTION 8 · FACILITIES
            ───────────────────────────────────────────── */}
                  <SC
                    id="s-facilities"
                    n={8}
                    title="Facilities"
                    desc="Employee facilities and workplace benefits"
                    Icon={Home}
                  >
                    <FF label="Food Eligibility">
                      <FacilitiesSelect
                        options={YES_NO_FACILITY_OPTIONS}
                        value={form.foodEligibility}
                        onChange={(v) => set("foodEligibility", v)}
                        placeholder="Select option"
                      />
                    </FF>

                    <FF label="WFH Eligibility">
                      <FacilitiesSelect
                        options={YES_NO_FACILITY_OPTIONS}
                        value={form.wfhEligibility}
                        onChange={(v) => set("wfhEligibility", v)}
                        placeholder="Select option"
                      />
                    </FF>

                    <FF label="Cab Facility">
                      <FacilitiesSelect
                        options={YES_NO_FACILITY_OPTIONS}
                        value={form.cabFacility}
                        onChange={(v) => set("cabFacility", v)}
                        placeholder="Select option"
                      />
                    </FF>

                    <FF label="Pickup & Drop">
                      <FacilitiesSelect
                        options={PICKUP_DROP_FACILITY_OPTIONS}
                        value={form.pickupDrop}
                        onChange={(v) => set("pickupDrop", v)}
                        placeholder="Select option"
                      />
                    </FF>

                    <FF label="Route" id="field-route" error={errors.route}>
                      <MasterDropdown
                        masterName="Route"
                        value={form.route}
                        onChange={(value) => set("route", value)}
                        placeholder="Select route"
                      />
                    </FF>
                  </SC>

                  {/* ─────────────────────────────────────────────
                SECTION 9 · STATUTORY INFO
            ───────────────────────────────────────────── */}
                  <SC
                    id="s-statutory"
                    n={9}
                    title="Statutory Info"
                    desc="Social security and statutory compliance information"
                    Icon={FileText}
                  >
                    <div className="sm:col-span-2 space-y-3">
                      <label className="flex items-center gap-3 p-3 rounded-lg border border-border bg-secondary/20 hover:bg-secondary/40 transition-colors cursor-pointer group">
                        <div className="relative flex items-center justify-center">
                          <input
                            type="checkbox"
                            checked={form.pfEnabled}
                            onChange={(e) => set("pfEnabled", e.target.checked)}
                            className="sr-only"
                          />
                          <div
                            className={`w-5 h-5 rounded border transition-all duration-150 ${form.pfEnabled
                              ? "border-foreground bg-foreground shadow-[0_0_0_3px_rgba(0,0,0,0.05)]"
                              : "border-border bg-card group-hover:border-muted-foreground"
                              }`}
                          >
                            {form.pfEnabled && (
                              <Check size={12} className="text-primary-foreground absolute" strokeWidth={3} />
                            )}
                          </div>
                        </div>
                        <span className="text-sm font-medium text-foreground">PF (Provident Fund)</span>
                      </label>

                      <label className="flex items-center gap-3 p-3 rounded-lg border border-border bg-secondary/20 hover:bg-secondary/40 transition-colors cursor-pointer group">
                        <div className="relative flex items-center justify-center">
                          <input
                            type="checkbox"
                            checked={form.esIEnabled}
                            onChange={(e) => set("esIEnabled", e.target.checked)}
                            className="sr-only"
                          />
                          <div
                            className={`w-5 h-5 rounded border transition-all duration-150 ${form.esIEnabled
                              ? "border-foreground bg-foreground shadow-[0_0_0_3px_rgba(0,0,0,0.05)]"
                              : "border-border bg-card group-hover:border-muted-foreground"
                              }`}
                          >
                            {form.esIEnabled && (
                              <Check size={12} className="text-primary-foreground absolute" strokeWidth={3} />
                            )}
                          </div>
                        </div>
                        <span className="text-sm font-medium text-foreground">ESI (Employee State Insurance)</span>
                      </label>

                      <label className="flex items-center gap-3 p-3 rounded-lg border border-border bg-secondary/20 hover:bg-secondary/40 transition-colors cursor-pointer group">
                        <div className="relative flex items-center justify-center">
                          <input
                            type="checkbox"
                            checked={form.lwfEnabled}
                            onChange={(e) => set("lwfEnabled", e.target.checked)}
                            className="sr-only"
                          />
                          <div
                            className={`w-5 h-5 rounded border transition-all duration-150 ${form.lwfEnabled
                              ? "border-foreground bg-foreground shadow-[0_0_0_3px_rgba(0,0,0,0.05)]"
                              : "border-border bg-card group-hover:border-muted-foreground"
                              }`}
                          >
                            {form.lwfEnabled && (
                              <Check size={12} className="text-primary-foreground absolute" strokeWidth={3} />
                            )}
                          </div>
                        </div>
                        <span className="text-sm font-medium text-foreground">LWF (Labour Welfare Fund)</span>
                      </label>
                    </div>
                  </SC>

                  {/* ─────────────────────────────────────────────
                SECTION 9 · PAYMENT MODE
            ───────────────────────────────────────────── */}
                  <SC
                    id="s-payment"
                    n={10}
                    title="Payment Mode"
                    desc="Salary payment method configuration"
                    Icon={CreditCard}
                  >
                    <FF label="Payment Type" id="field-paymentType" error={errors.paymentType} ok={ok("paymentType")}>
                      <SearchableSelect
                        value={form.paymentType}
                        onChange={setPaymentType}
                        options={paymentTypeOptions}
                        placeholder="Select payment type"
                        searchable={false}
                      />
                    </FF>

                    {paymentRequiresBank ? (
                      <div className="sm:col-span-2 rounded-lg border border-border bg-secondary/20 p-6 space-y-5">
                        <FF label="Account Holder" span2>
                          <Inp
                            value={form.accountHolderName || defaultAccountHolderName}
                            onChange={(e) => set("accountHolderName", e.target.value)}
                            placeholder="Account holder name"
                          />
                        </FF>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-5">
                          <FF label="IFSC" required id="field-ifscCode" error={errors.ifscCode} ok={ok("ifscCode")}>
                            <Inp
                              value={form.ifscCode}
                              onChange={(e) => {
                                const nextCode = e.target.value.toUpperCase();
                                set("ifscCode", nextCode);
                                set("bankName", "");
                                set("bankId", "");
                                set("branchName", "");
                                setIfscMessage(null);
                                if (nextCode.length === 11) {
                                  void resolveIfsc(nextCode);
                                }
                              }}
                              onBlur={() => {
                                blur("ifscCode");
                                void resolveIfsc(form.ifscCode);
                              }}
                              placeholder="HDFC0004673"
                              className="font-mono tracking-wider uppercase"
                              err={!!errors.ifscCode}
                              success={ok("ifscCode")}
                            />
                            {resolvingIfsc ? (
                              <p className="text-xs mt-1 text-muted-foreground">Looking up bank…</p>
                            ) : null}
                            {ifscMessage ? (
                              <p className="text-xs mt-1 text-amber-600">{ifscMessage}</p>
                            ) : null}
                          </FF>

                          <FF label="Bank Name" id="field-bankName" error={errors.bankName} ok={ok("bankName")}>
                            <Inp
                              value={form.bankName}
                              disabled
                              placeholder={resolvingIfsc ? "Loading…" : "Enter IFSC to load"}
                              className="bg-secondary/40"
                            />
                          </FF>

                          <FF
                            label="Bank Account Number"
                            required
                            id="field-accountNumber" error={errors.accountNumber}
                            ok={ok("accountNumber")}
                            hint="14 to 17 digits · encrypted at rest"
                          >
                            <MaskInp
                              val={form.accountNumber}
                              onChange={(v) => set("accountNumber", v)}
                              onBlur={() => blur("accountNumber")}
                              ph="Enter account number"
                            />
                          </FF>

                          <FF label="Bank Branch">
                            <Inp
                              value={form.branchName}
                              onChange={(e) => set("branchName", e.target.value)}
                              placeholder="Branch name"
                            />
                          </FF>

                          <FF
                            label="Account Type"
                            required
                            id="field-accountType" error={errors.accountType}
                            ok={ok("accountType")}
                          >
                            <MasterDropdown
                              masterName="AccountType"
                              value={form.accountType}
                              onChange={(v) => set("accountType", v)}
                              placeholder="Select account type"
                            />
                          </FF>
                        </div>
                      </div>
                    ) : null}
                  </SC>

                  {/* ─────────────────────────────────────────────
                SECTION 11 · ACCOUNT ACCESS
            ───────────────────────────────────────────── */}
                  <SC
                    id="s-account"
                    n={11}
                    title="Account Access"
                    desc="System credentials and role-based access permissions"
                    Icon={Shield}
                  >
                    <FF label="Employee ID" icon={<User size={13} />} hint="Login username — automatically set from employee ID">
                      <Inp
                        value={form.employeeId}
                        disabled={true}
                        placeholder="Employee ID"
                      />
                    </FF>

                    <FF
                      label="Temporary Password"
                      hint={
                        form.sendInvite
                          ? "A unique password will be generated automatically and sent in the welcome email."
                          : "Leave blank to auto-generate on creation, or set a custom password."
                      }
                    >
                      <div className="flex flex-col gap-2">
                        <MaskInp
                          val={form.password}
                          onChange={(v) => set("password", v)}
                          ph={form.sendInvite ? "Auto-generated on save" : "Auto-generate if empty"}
                          disabled={form.sendInvite}
                        />
                        {!form.sendInvite && (
                          <button
                            type="button"
                            onClick={() => set("password", genPwd())}
                            className="flex items-center gap-1.5 text-[11px] text-muted-foreground hover:text-foreground transition-colors w-fit font-medium"
                          >
                            <RefreshCw size={11} />
                            Generate strong password
                          </button>
                        )}
                      </div>
                    </FF>

                    {/* System role is fixed to EMPLOYEE for all new hires — no admin selection */}
                    {/* <FF label="System Role">
                    <SystemRoleSelect
                      value={form.role}
                      onChange={(v) => set("role", v)}
                    />
                  </FF> */}

                    <div className="sm:col-span-2">
                      <Toggle
                        on={form.sendInvite}
                        setOn={(v) => {
                          set("sendInvite", v);
                          if (v) set("password", "");
                        }}
                        label="Send Welcome Email"
                        desc="An email with login credentials and onboarding info will be sent to the employee upon account creation."
                      />
                    </div>
                  </SC>
                </form>
              )}
            </div>
          </div>
        </div>

        {/* ── Sticky Action Bar ─────────────────────────────── */}
        {(form.activeTab === "new" || (form.activeTab === "rehire" && form.firstName)) && (
          <div className="sticky bottom-0 z-10 bg-card border-t border-border">
            <div className="px-6 py-3 flex items-center justify-between gap-4">
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <AlertCircle size={12} className="shrink-0" />
                <span className="hidden sm:block">
                  Fields marked <span className="text-red-500 font-bold mx-0.5">*</span> are required
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => navigate("/admin/employees")}
                  className="h-8 px-4 rounded-lg border border-border text-xs font-semibold text-muted-foreground hover:text-foreground hover:bg-secondary transition-all"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleDraft}
                  disabled={draftSaving}
                  className="flex items-center gap-1.5 h-8 px-4 rounded-lg border border-border text-xs font-semibold text-foreground hover:bg-secondary transition-all disabled:opacity-50"
                >
                  {draftSaving ? <Loader2 size={12} className="animate-spin" /> : <Save size={12} />}
                  Save Draft
                </button>
                <button
                  type="submit"
                  form="add-employee-form"
                  disabled={submitting}
                  className="flex items-center gap-1.5 h-8 px-5 rounded-lg bg-foreground text-primary-foreground text-xs font-bold hover:bg-accent transition-all disabled:opacity-60"
                >
                  {submitting ? (
                    <>
                      <Loader2 size={12} className="animate-spin" />
                      {form.activeTab === "rehire" ? "Rehiring..." : "Creating..."}
                    </>
                  ) : (
                    <>
                      <UserPlus size={12} />
                      {form.activeTab === "rehire" ? "Rehire Employee" : "Create Employee"}
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
