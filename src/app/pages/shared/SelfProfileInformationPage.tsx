import { cloneElement, isValidElement, useCallback, useEffect, useMemo, useRef, useState, type ReactElement } from "react";
import { toast } from "sonner";
import {
  Building2,
  Check,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  CreditCard,
  Edit2,
  FileText,
  Globe,
  GraduationCap,
  IndianRupee,
  Lock,
  Paperclip,
  Plus,
  Send,
  ShieldCheck,
  Trash2,
  Upload,
  User,
  Users,
  X,
  Home,
} from "lucide-react";
import { useDispatch } from "react-redux";
import { AppDispatch } from "../../../store";
import { addNotification } from "../../../store/slices/notificationSlice";
import { validateDocumentFileSize } from "@/app/utils/documentUpload";
import { buildEssStatutoryDetailsPayload, buildEmployeeDocumentsSubmitPayload, mapNomineesToEssPayload, mapWorkExperienceRowToAdminPayload, normalizeDocumentsDraftPayload, persistedDocumentUrl } from "@/app/utils/employeeApiMappers";
import { ContentSection } from "../../components/employees/ContentSection";
import { ProfileInfoField, ProfileMultiSelectField } from "../../components/employees/employee-details";
import { EmployeeFormProvider } from "../../components/employees/employee-details/EmployeeFormContext";
import { SidebarSection } from "../../components/employees/SidebarMenu";
import { Employee, InsuranceEntry } from "../../components/employees/mockData";
import { EssEmployeeProfile } from "../../components/employees/sections/EssEmployeeProfile";
import { useAuth } from "../../context/AuthContext";
import {
  deleteDraftChangeRequest,
  getChangeRequests,
  saveDraftChangeRequest,
} from "../../modules/ess/storage";
import { ProfileChangeRequest, SectionKey } from "../../modules/ess/types";
import { employeeIdAliases } from "../../utils/resolveLoggedInEmployee";
import { useMyEmployeeModuleProfile } from "../../../hooks/useEmployeeModuleProfile";
import { cacheEmployeeInRedux } from "../../services/employeeProfilePersistence";
import type { EmployeePortal } from "../../../api/employeeModuleApi";
import {
  getLanguageChoices,
  getLanguageProficiencyChoices,
  type LanguageMasterOption,
  type LanguageProficiencyMasterOption,
} from "../../api/employeeLanguageDetails";
import {
  fetchSectionAccess,
  fetchMyRequests,
  SECTION_TO_MODULE,
  finalSubmitEmployeeProfile,
  submitFieldUpdateBatch,
  type SectionAccessMap,
  type MyRequestItem,
} from "../../modules/ess/profileWorkflowApi";
import { buildProfileDiffRows } from "../../modules/ess/profileRequestDiff";
import { submitNewRecordDraft } from "../../modules/ess/submitNewRecord";
import {
  getAddressRequestFields,
  getProfileRequestFields,
} from "../../modules/ess/profileRequestFields";
import {
  validateAddNewRecordDraft,
  validateEmployeeProfileDraftSection,
  validateSpecificFieldValue,
  validateSpecificRequestPayload,
} from "../../modules/ess/requestValidation";
import { usePassportVisaMasterOptions } from "../../components/employees/sections/usePassportVisaMasterOptions";
import { useMasterOptions } from "../../components/employees/sections/useMasterOptions";
import {
  fetchBankStatutorySection,
  fetchListSection,
  fetchPassportVisaSection,
  lookupBankByIfsc,
  type ListSectionKey,
} from "../../../api/employeeModuleApi";
import {
  addressDetailsToEmployeePatch,
  employeeAddressToSubmitRow,
  getAddressChoicesForFinalSubmit,
  getAddressCityChoices,
  getAddressStateChoices,
  getMyAddressDetails,
  loadAddressChoiceBundle,
  mergeAddressChoices,
  type AddressChoiceApi,
  type EmployeeProfileAddress,
} from "../../api/employeeAddressDetails";
import {
  employeeToPersonalDetailsPayload,
  getMyPersonalDetails,
  personalDetailsToEmployee,
  type EmployeePersonalDetailsApi,
} from "../../api/employeePersonalDetails";
import {
  validateEmail,
  validateMobile,
  validatePassport,
  validateDateOrder,
  validatePercentageCgpa,
} from "../../components/employees/employee-details/employeeValidation";

/* ─── Validation Helpers for ESS drafts ───────────────────────────────────── */

function getFamilyFormErrors(value: any[]): Record<number, Record<string, string>> {
  const rowErrors: Record<number, Record<string, string>> = {};
  (value || []).forEach((row, i) => {
    const errors: Record<string, string> = {};
    const name = String(row.name || "").trim();
    if (!name) {
      errors.name = "Name is required.";
    }
    if (!String(row.relationship || "").trim()) {
      errors.relationship = "Relationship is required.";
    }
    if (row.dob) {
      const time = new Date(row.dob).getTime();
      if (Number.isNaN(time)) {
        errors.dob = "Enter a valid date of birth.";
      } else {
        const today = new Date();
        today.setHours(23, 59, 59, 999);
        if (time > today.getTime()) {
          errors.dob = "Date of birth cannot be in the future.";
        }
      }
    }
    const phone = String(row.phone || "").trim();
    if (row.isEmergencyContact) {
      const cleaned = phone.replace(/\D/g, "");
      if (!cleaned || cleaned.length !== 10) {
        errors.phone = "Emergency contact must contain exactly 10 digits.";
      }
    } else if (phone) {
      const cleaned = phone.replace(/\D/g, "");
      if (!cleaned || cleaned.length !== 10) {
        errors.phone = "Phone must contain exactly 10 digits.";
      }
    }
    if (Object.keys(errors).length > 0) {
      rowErrors[i] = errors;
    }
  });
  return rowErrors;
}

function getEducationFormErrors(value: any[]): Record<number, Record<string, string>> {
  const rowErrors: Record<number, Record<string, string>> = {};
  (value || []).forEach((row, i) => {
    const errors: Record<string, string> = {};
    if (!String(row.qualification_id ?? row.qualification ?? "").trim()) {
      errors.qualification = "Qualification is required.";
    }
    if (!String(row.institution_id ?? row.institutionName ?? "").trim()) {
      errors.institutionName = "Institution name is required.";
    }
    if (row.fromDate && row.toDate) {
      const err = validateDateOrder(row.fromDate, row.toDate);
      if (err) {
        errors.toDate = err;
      }
    }
    if (row.percentageCgpa) {
      const err = validatePercentageCgpa(row.percentageCgpa);
      if (err) {
        errors.percentageCgpa = err;
      }
    }
    if (Object.keys(errors).length > 0) {
      rowErrors[i] = errors;
    }
  });
  return rowErrors;
}

function getNomineeFormErrors(value: any[]): Record<number, Record<string, string>> {
  const rowErrors: Record<number, Record<string, string>> = {};
  const totals: Record<string, number> = { EPF: 0, EPS: 0, Gratuity: 0, Custom: 0 };
  
  (value || []).forEach((row, i) => {
    const errors: Record<string, string> = {};
    if (!String(row.nomineeName || "").trim()) {
      errors.nomineeName = "Nominee name is required.";
    }
    if (!String(row.relationship || "").trim()) {
      errors.relationship = "Relationship is required.";
    }
    if (row.nomineeEmail) {
      const err = validateEmail(row.nomineeEmail);
      if (err) {
        errors.nomineeEmail = err;
      }
    }
    if (!row.dateOfBirth) {
      errors.dateOfBirth = "Date of birth is required.";
    } else {
      const time = new Date(row.dateOfBirth).getTime();
      if (Number.isNaN(time)) {
        errors.dateOfBirth = "Enter a valid date of birth.";
      } else {
        const today = new Date();
        today.setHours(23, 59, 59, 999);
        if (time > today.getTime()) {
          errors.dateOfBirth = "Date of birth cannot be in the future.";
        }
      }
    }
    const contact = String(row.contactNumber || "").trim();
    if (!contact) {
      errors.contactNumber = "Contact number is required.";
    } else {
      const err = validateMobile(contact);
      if (err) {
        errors.contactNumber = err;
      }
    }

    const type = row.nomineeType || "EPF";
    const parsePct = (v?: string) => {
      if (!v) return 0;
      const num = Number(v);
      return Number.isNaN(num) ? NaN : num;
    };
    const pctFields = {
      EPF: parsePct(row.epfPercentage),
      EPS: parsePct(row.epsPercentage),
      Gratuity: parsePct(row.gratuityPercentage),
      Custom: parsePct(row.customPercentage),
    } as Record<string, number>;

    const chosenPct = pctFields[type];
    if (Number.isNaN(chosenPct) || chosenPct < 0 || chosenPct > 100) {
      errors[`${type}Percentage`] = "Enter a value between 0 and 100.";
    } else {
      totals[type] += chosenPct;
    }

    if (row.isMinor) {
      const g = row.guardian || {};
      if (!String(g.guardianName || "").trim()) {
        errors.guardianName = "Guardian name required for minor nominee.";
      }
      if (!String(g.relationshipWithMinor || "").trim()) {
        errors.guardianRelationship = "Relationship with minor required.";
      }
      if (g.contactNumber) {
        const err = validateMobile(g.contactNumber);
        if (err) errors.guardianContactNumber = err;
      }
      if (g.dateOfBirth) {
        const time = new Date(g.dateOfBirth).getTime();
        if (Number.isNaN(time)) {
          errors.guardianDateOfBirth = "Enter a valid date.";
        } else {
          const today = new Date();
          today.setHours(23, 59, 59, 999);
          if (time > today.getTime()) {
            errors.guardianDateOfBirth = "Guardian date of birth cannot be in the future.";
          }
        }
      }
    }

    if (Object.keys(errors).length > 0) {
      rowErrors[i] = errors;
    }
  });

  return rowErrors;
}

function getWorkFormErrors(value: any[]): Record<number, Record<string, string>> {
  const rowErrors: Record<number, Record<string, string>> = {};
  (value || []).forEach((row, i) => {
    const errors: Record<string, string> = {};
    if (!String(row.companyName || "").trim()) {
      errors.companyName = "Company name is required.";
    }
    if (!String(row.jobTitle || "").trim()) {
      errors.jobTitle = "Job title is required.";
    }
    if (!String(row.startDate || "").trim()) {
      errors.startDate = "Start date is required.";
    } else {
      const today = new Date().toISOString().slice(0, 10);
      if (row.startDate > today) {
        errors.startDate = "Start date cannot be in the future.";
      }
    }
    const today = new Date().toISOString().slice(0, 10);
    if (row.endDate && row.endDate > today) {
      errors.endDate = "End date cannot be in the future.";
    }
    if (row.startDate && row.endDate) {
      const err = validateDateOrder(row.startDate, row.endDate);
      if (err) {
        errors.endDate = err;
      }
    }
    if (Object.keys(errors).length > 0) {
      rowErrors[i] = errors;
    }
  });
  return rowErrors;
}

function getPassportFormErrors(value: any): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!value) return errors;

  const passportNumber = String(value.passportNumber || "").trim();
  if (passportNumber) {
    const pErr = validatePassport(passportNumber);
    if (pErr) errors.passportNumber = pErr;
  }
  
  const isFutureDate = (val?: string) => {
    if (!val) return false;
    const input = new Date(`${val}T00:00:00`);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return input > today;
  };

  if (value.passportIssueDate && isFutureDate(value.passportIssueDate)) {
    errors.passportIssueDate = "Passport issue date cannot be in the future.";
  }
  if (
    value.passportIssueDate &&
    value.passportExpiry &&
    value.passportExpiry <= value.passportIssueDate
  ) {
    errors.passportExpiry = "Passport expiry date must be after issue date.";
  }

  const visaNumber = String(value.visaNumber || "").trim();
  if (visaNumber && !/^[A-Za-z0-9/-]{3,30}$/.test(visaNumber)) {
    errors.visaNumber = "Visa number must be 3 to 30 letters, numbers, slash, or hyphen.";
  }
  if (value.visaIssueDate && isFutureDate(value.visaIssueDate)) {
    errors.visaIssueDate = "Visa issue date cannot be in the future.";
  }
  if (value.visaIssueDate && value.visaExpiry && value.visaExpiry <= value.visaIssueDate) {
    errors.visaExpiry = "Visa expiry date must be after issue date.";
  }
  return errors;
}

/* ─── Types & helpers ─────────────────────────────────────────────────────── */

type SelfSection = SidebarSection | "myRequest";

interface MenuItem {
  id: SelfSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const menuItems: MenuItem[] = [
  { id: "profile", label: "Employee Profile", icon: User },
  { id: "education", label: "Education Details", icon: GraduationCap },
  { id: "family", label: "Family Details", icon: Users },
  { id: "nominee", label: "Nominee Details", icon: Users },
  { id: "insurance", label: "Insurance Details", icon: ShieldCheck },
  { id: "work", label: "Work Experience", icon: Building2 },
  { id: "bank", label: "Bank / PF / ESI", icon: CreditCard },
  { id: "passport", label: "Passport & Visa", icon: Globe },
  { id: "facilities", label: "Facilities", icon: Home },
  { id: "documents", label: "Employee Documents", icon: FileText },
  { id: "salary", label: "Employee Salary", icon: IndianRupee },
  { id: "myRequest", label: "My Request", icon: ClipboardList },
];

/** Sections that are editable inside My Request */
const EDITABLE_SECTIONS: SelfSection[] = [
  "profile",
  "education",
  "family",
  "nominee",
  "insurance",
  "work",
  "bank",
  "passport",
  "facilities",
  "documents",
];

/** Sections that can create additional records after final submission. */
const ADD_NEW_RECORD_SECTIONS: SelfSection[] = [
  "education",
  "family",
  "nominee",
  "insurance",
  "work",
  "bank",
];

const MY_REQUEST_SECTION_ITEMS = menuItems.filter(
  (item) =>
    EDITABLE_SECTIONS.includes(item.id as SelfSection) &&
    item.id !== "myRequest" &&
    item.id !== "salary",
);

const ADD_NEW_RECORD_SECTION_ITEMS = menuItems.filter((item) =>
  ADD_NEW_RECORD_SECTIONS.includes(item.id as SelfSection),
);

const isAddNewRecordSection = (section: SelfSection): boolean =>
  ADD_NEW_RECORD_SECTIONS.includes(section);

type MyRequestFocusSection = SelfSection | "address";

function mapSectionCardIdToRequestSection(sectionId: string): MyRequestFocusSection {
  if (sectionId === "profile-address") return "address";
  if (
    sectionId === "profile-personal" ||
    sectionId === "profile-languages" ||
    sectionId === "profile-medical" ||
    sectionId === "profile"
  ) {
    return "profile";
  }
  if (sectionId.startsWith("education")) return "education";
  if (sectionId.startsWith("family")) return "family";
  if (sectionId.startsWith("nominee")) return "nominee";
  if (sectionId.startsWith("insurance")) return "insurance";
  if (sectionId.startsWith("work")) return "work";
  if (sectionId.startsWith("bank")) return "bank";
  if (sectionId.startsWith("passport") || sectionId.startsWith("visa")) return "passport";
  if (sectionId.startsWith("documents")) return "documents";
  if (sectionId.startsWith("language")) return "profile";
  return "profile";
}

const sectionToStorageKey: Partial<Record<SelfSection, SectionKey>> = {
  education: "educationDetails",
  family: "familyDetails",
  nominee: "nomineeDetails",
  insurance: "insuranceDetails",
  work: "previousEmployment",
  bank: "bankAndStatutoryDetails",
};

const MY_REQUEST_LOCKED_MESSAGE =
  "My Request will be available after your final profile submission is approved by admin.";

function MyRequestLockedNotice() {
  return (
    <div className="rounded-xl border border-border bg-card p-8 text-center space-y-3">
      <Lock className="h-8 w-8 mx-auto text-muted-foreground/40" />
      <p className="text-base font-semibold text-foreground">My Request is not available yet</p>
      <p className="text-sm text-muted-foreground max-w-lg mx-auto">
        {MY_REQUEST_LOCKED_MESSAGE}
      </p>
    </div>
  );
}

const PROFILE_DRAFT_STORAGE_KEY = "hrms_employee_profile_drafts";

type StoredProfileDraft = {
  profileDraft?: Partial<Employee>;
  finalSubmitPayload?: Record<string, unknown>;
};

function readStoredProfileDraft(employeeId: string): StoredProfileDraft {
  try {
    const raw = localStorage.getItem(PROFILE_DRAFT_STORAGE_KEY);
    if (!raw) return {};
    const store = JSON.parse(raw) as Record<string, StoredProfileDraft>;
    return store[employeeId] ?? {};
  } catch {
    return {};
  }
}

function writeStoredProfileDraft(employeeId: string, draft: StoredProfileDraft) {
  try {
    const raw = localStorage.getItem(PROFILE_DRAFT_STORAGE_KEY);
    const store = raw ? (JSON.parse(raw) as Record<string, StoredProfileDraft>) : {};
    store[employeeId] = draft;
    localStorage.setItem(PROFILE_DRAFT_STORAGE_KEY, JSON.stringify(store));
  } catch {
    /* localStorage can fail; keep current in-memory draft */
  }
}

function clearStoredProfileDraft(employeeId: string) {
  try {
    const raw = localStorage.getItem(PROFILE_DRAFT_STORAGE_KEY);
    if (!raw) return;
    const store = JSON.parse(raw) as Record<string, StoredProfileDraft>;
    delete store[employeeId];
    localStorage.setItem(PROFILE_DRAFT_STORAGE_KEY, JSON.stringify(store));
  } catch {
    /* ignore corrupt draft cache */
  }
}

function mergeInsuranceDraftRows(
  serverRows: InsuranceEntry[] | undefined,
  draftRows: InsuranceEntry[],
): InsuranceEntry[] {
  const serverById = new Map((serverRows ?? []).map((row) => [row.id, row]));
  return draftRows.map((draftRow) => {
    const serverRow = draftRow.id ? serverById.get(draftRow.id) : undefined;
    if (!serverRow) return draftRow;
    return {
      ...serverRow,
      ...draftRow,
      insuranceProviderId: draftRow.insuranceProviderId || serverRow.insuranceProviderId,
      insuranceProvider: draftRow.insuranceProvider || serverRow.insuranceProvider,
      policyTypeId: draftRow.policyTypeId || serverRow.policyTypeId,
      policyType: draftRow.policyType || serverRow.policyType,
      coverageTypeId: draftRow.coverageTypeId || serverRow.coverageTypeId,
      coverageType: draftRow.coverageType || serverRow.coverageType,
    };
  });
}

/** Merge local draft over API profile without dropping server-only master fields (e.g. policy type). */
function mergeEmployeeProfileDraft(employee: Employee, draft: Partial<Employee>): Employee {
  if (!draft || Object.keys(draft).length === 0) return employee;
  const merged: Employee = { ...employee, ...draft };
  if (draft.currentAddress) {
    merged.currentAddress = { ...(employee.currentAddress ?? {}), ...draft.currentAddress };
  }
  if (draft.permanentAddress) {
    merged.permanentAddress = { ...(employee.permanentAddress ?? {}), ...draft.permanentAddress };
  }
  if (draft.emergencyContact) {
    merged.emergencyContact = { ...(employee.emergencyContact ?? {}), ...draft.emergencyContact };
  }
  if (draft.medicalInfo) {
    merged.medicalInfo = { ...(employee.medicalInfo ?? {}), ...draft.medicalInfo };
  }
  if (draft.languages?.length) {
    merged.languages = draft.languages;
  }
  if (draft.nominees?.length) {
    merged.nominees = draft.nominees;
  }
  if (draft.insurance?.length) {
    merged.insurance = mergeInsuranceDraftRows(employee.insurance, draft.insurance);
  }
  return merged;
}

const statusStyle: Record<string, string> = {
  Active: "bg-[#212529] text-[#F8F9FA]",
  "On Leave": "bg-[#6C757D] text-white",
  Inactive: "bg-[#CED4DA] text-[#212529]",
};

const requestStatusColors: Record<string, string> = {
  draft: "bg-slate-100 border-slate-300 text-slate-600",
  pending: "bg-amber-50 border-amber-200 text-amber-700",
  approved: "bg-emerald-50 border-emerald-200 text-emerald-700",
  rejected: "bg-rose-50 border-rose-200 text-rose-700",
};

function hasText(value: unknown) {
  if (typeof value === "string") return value.trim().length > 0;
  if (Array.isArray(value)) return value.some(hasText);
  if (value && typeof value === "object") return Object.values(value).some(hasText);
  return Boolean(value);
}

function pickValue(source: unknown, keys: string[]) {
  const record = (source ?? {}) as Record<string, unknown>;
  for (const key of keys) {
    const value = record[key];
    if (hasText(value)) return value;
  }
  return undefined;
}

function activeRows(rows: unknown[]): Array<Record<string, unknown>> {
  return rows
    .filter((row) => row && typeof row === "object")
    .map((row) => row as Record<string, unknown>)
    .filter((row) => !row.remove && !row.delete && !row.delete_policy);
}

function nomineeShareValue(row: Record<string, unknown>) {
  return (
    row.share_percentage ??
    row.epfPercentage ??
    row.epsPercentage ??
    row.gratuityPercentage ??
    row.customPercentage
  );
}

function numericId(value: unknown) {
  if (typeof value === "number") return value;
  if (typeof value === "string" && /^\d+$/.test(value.trim())) return Number(value.trim());
  return undefined;
}

function splitEmployeeName(employee: Employee) {
  const parts = String((employee as any).name ?? "").trim().split(/\s+/).filter(Boolean);
  return {
    firstName: parts[0] ?? "",
    lastName: parts.length > 1 ? parts[parts.length - 1] : "",
  };
}

function firstMissingRequired(
  employee: Employee,
  payload: Record<string, unknown>,
): { section: SelfSection; label: string } | null {
  const fallbackName = splitEmployeeName(employee);
  const personalPayload =
    (payload.personal_details as Record<string, unknown> | undefined) ?? {};
  const firstName = pickValue(personalPayload, ["first_name", "firstName"]) ??
    pickValue(employee, ["firstName", "first_name"]) ??
    fallbackName.firstName;
  const lastName = pickValue(personalPayload, ["last_name", "lastName"]) ??
    pickValue(employee, ["lastName", "last_name"]) ??
    fallbackName.lastName;

  if (!hasText(firstName)) {
    return { section: "profile", label: "First Name" };
  }
  if (!hasText(lastName)) {
    return { section: "profile", label: "Last Name" };
  }

  const addressPayload = payload.address_details as
    | { current_address?: Record<string, unknown>; permanent_address?: Record<string, unknown> }
    | undefined;
  const currentAddress = addressPayload?.current_address ?? employee.currentAddress;
  if (currentAddress && Object.values(currentAddress).some(hasText)) {
    if (!hasText((currentAddress as any).address_line1 ?? (currentAddress as any).addressLine1)) {
      return { section: "profile", label: "Current Address Line 1" };
    }
    if (!hasText((currentAddress as any).state_id ?? (currentAddress as any).state)) {
      return { section: "profile", label: "Current Address State" };
    }
    if (!hasText((currentAddress as any).country_id ?? (currentAddress as any).country)) {
      return { section: "profile", label: "Current Address Country" };
    }
  }

  const educationPayload = payload.education_details as { education_details?: Array<Record<string, unknown>> } | undefined;
  const educationRows = activeRows(educationPayload?.education_details ?? employee.education ?? []);
  for (const row of educationRows) {
    if (!Object.values(row).some(hasText)) continue;
    if (!hasText(row.qualification_id ?? row.qualification)) {
      return { section: "education", label: "Education Qualification" };
    }
    if (!hasText(row.institution_id ?? row.institution_name ?? row.institutionName)) {
      return { section: "education", label: "Education Institution Name" };
    }
  }

  const familyPayload = payload.family_details as { family_details?: Array<Record<string, unknown>> } | undefined;
  const familyRows = activeRows(familyPayload?.family_details ?? employee.family ?? []);
  for (const row of familyRows) {
    if (!Object.values(row).some(hasText)) continue;
    if (!hasText(row.name)) {
      return { section: "family", label: "Family Member Name" };
    }
    if (!hasText(row.relation_id ?? row.relationship)) {
      return { section: "family", label: "Family Relationship" };
    }
  }

  const nomineePayload = payload.nominee_details as { nominee_details?: Array<Record<string, unknown>> } | undefined;
  const nomineeRows = activeRows(nomineePayload?.nominee_details ?? employee.nominees ?? []);
  if (nomineeRows.length < 1) {
    return { section: "nominee", label: "At least one nominee" };
  }
  const nomineeTypeCounts: Record<string, number> = {};
  for (const row of nomineeRows) {
    const type = String(row.nominee_type || "EPF");
    nomineeTypeCounts[type] = (nomineeTypeCounts[type] || 0) + 1;
  }
  if (Object.values(nomineeTypeCounts).some((count) => count > 3)) {
    return { section: "nominee", label: "Maximum 3 nominees per nominee type" };
  }
  for (const row of nomineeRows) {
    if (!Object.values(row).some(hasText)) continue;
    if (!hasText(row.name ?? row.nomineeName)) {
      return { section: "nominee", label: "Nominee Name" };
    }
    if (!hasText(row.relation_id ?? row.relation ?? row.relationship)) {
      return { section: "nominee", label: "Nominee Relationship" };
    }
    if (!hasText(nomineeShareValue(row))) {
      return { section: "nominee", label: "Nominee Percentage" };
    }
  }

  const bankPayload = payload.bank_statutory_details as { bank_accounts?: Array<Record<string, unknown>> } | undefined;
  const bankRows = bankPayload?.bank_accounts ?? employee.bankAccounts ?? [];
  for (const row of bankRows as Array<Record<string, unknown>>) {
    if (!Object.values(row).some(hasText)) continue;
    if (!hasText(row.account_no ?? row.accountNumber)) {
      return { section: "bank", label: "Bank Account Number" };
    }
    if (!hasText(row.ifsc ?? row.ifscCode)) {
      return { section: "bank", label: "IFSC Code" };
    }
    if (!hasText(row.bank_id ?? row.bank ?? row.bankName)) {
      return { section: "bank", label: "Bank Name" };
    }
  }

  return null;
}

function finalSubmitFriendlyError(error?: unknown) {
  const fallback = "We could not submit your profile. Please check the required fields and try again.";
  if (!(error instanceof Error) || !error.message) {
    return fallback;
  }
  const message = error.message;
  if (message.toLowerCase().includes("network") || message.toLowerCase().includes("failed to fetch")) {
    return "We could not connect to the server. Please check your connection and try again.";
  }
  return message;
}

function hasAnyValue(row: Record<string, unknown>) {
  return Object.values(row).some(hasText);
}

function hasMeaningfulRowValue(row: Record<string, unknown>) {
  return Object.entries(row).some(([key, value]) => {
    if (["id", "remove", "delete", "delete_policy"].includes(key)) return false;
    return hasText(value);
  });
}

function mergeProfilePayload(
  base: Record<string, unknown>,
  drafts: Record<string, unknown>,
) {
  const merged = { ...base };
  Object.entries(drafts).forEach(([section, value]) => {
    if (
      value &&
      typeof value === "object" &&
      !Array.isArray(value) &&
      merged[section] &&
      typeof merged[section] === "object" &&
      !Array.isArray(merged[section])
    ) {
      merged[section] = {
        ...(merged[section] as Record<string, unknown>),
        ...(value as Record<string, unknown>),
      };
    } else {
      merged[section] = value;
    }
  });
  return merged;
}

function buildFinalSubmitPayload(
  employee: Employee,
  drafts: Record<string, unknown>,
  addressChoices: {
    countries: AddressChoiceApi[];
    states: AddressChoiceApi[];
    cities: AddressChoiceApi[];
  } = { countries: [], states: [], cities: [] },
): Record<string, unknown> {
  const personalApi = (employee as Employee & { _personalDetailsApi?: EmployeePersonalDetailsApi })
    ._personalDetailsApi;
  const personalPayload = employeeToPersonalDetailsPayload(employee, personalApi);
  const payload: Record<string, unknown> = {
    personal_details: {
      ...personalPayload,
      gender: employee.gender || personalApi?.gender || undefined,
      marital_status: employee.maritalStatus || personalApi?.marital_status || undefined,
      blood_group: employee.bloodGroup || personalApi?.blood_group || undefined,
      nationality: employee.nationality || personalApi?.nationality || undefined,
      religion: employee.religion || personalApi?.religion || undefined,
      caste: employee.caste || personalApi?.caste || undefined,
      caste_category: employee.casteCategory || personalApi?.caste_category || undefined,
      alternate_mobile_number: employee.alternateMobile?.trim() || undefined,
      mobile_no: employee.phone?.trim() || undefined,
    },
  };

  const documentPayload = buildEmployeeDocumentsSubmitPayload(employee.employeeDocuments);
  if (documentPayload) {
    payload.document_details = documentPayload;
  }

  const educationRows = (employee.education ?? [])
    .map((row) => ({
      id: (row as typeof row & { id?: string }).id,
      qualification_id: row.qualification_id,
      qualification: row.qualification,
      specialization_id: row.specialization_id,
      specialization: row.specialization,
      institution_id: row.institution_id,
      institution_name: row.institutionName,
      university_id: row.university_id,
      university: row.university,
      from_date: row.fromDate || null,
      to_date: row.toDate || null,
      percentage_or_cgpa: row.percentageCgpa,
      grade: row.grade,
    }))
    .filter(hasAnyValue);
  if (educationRows.length) payload.education_details = { education_details: educationRows };

  const familyRows = (employee.family ?? [])
    .map((member) => ({
      name: member.name,
      relation_id: numericId(member.relationship),
      relationship: member.relationship,
      date_of_birth: member.dob || null,
      gender: member.gender,
      blood_group: member.bloodGroup,
      phone: member.phone,
      occupation: member.occupation,
      is_dependent: member.isDependent,
      is_emergency_contact: member.isEmergencyContact,
    }))
    .filter(hasAnyValue);
  if (familyRows.length) payload.family_details = { family_details: familyRows };

  const nomineeRows = mapNomineesToEssPayload(employee.nominees ?? []).filter(hasAnyValue);
  if (nomineeRows.length) payload.nominee_details = { nominee_details: nomineeRows };

  const insuranceRows = (employee.insurance ?? [])
    .map((policy) => ({
      id: policy.id && !String(policy.id).startsWith("ins-") ? policy.id : undefined,
      insurance_provider: policy.insuranceProvider,
      insurance_provider_id: policy.insuranceProviderId
        ? Number(policy.insuranceProviderId)
        : undefined,
      policy_type_id: policy.policyTypeId ? Number(policy.policyTypeId) : undefined,
      policy_number: policy.policyNumber,
      coverage_type: policy.coverageType,
      coverage_type_id: policy.coverageTypeId ? Number(policy.coverageTypeId) : undefined,
      coverage_amount: policy.coverageAmount,
      valid_till: policy.validTill || null,
      dependents_covered_ids: (policy.dependentsCoveredIds ?? [])
        .map((id: string) => Number(id))
        .filter((id: number) => Number.isFinite(id)),
      dependents_covered: policy.dependentsCovered,
      insurance_document_url: persistedDocumentUrl(policy),
    }))
    .filter(hasAnyValue);
  if (insuranceRows.length) payload.insurance_details = { insurance_details: insuranceRows };

  const bankRows = (employee.bankAccounts ?? [])
    .map((row) => ({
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
      payment_type_id: row.paymentTypeId || undefined,
    }))
    .filter(hasAnyValue);
  if (bankRows.length) {
    payload.bank_statutory_details = {
      bank_accounts: bankRows,
      statutory_details: buildEssStatutoryDetailsPayload(employee),
    };
  }

  const workRows = (employee.workExperience ?? [])
    .map((row) => mapWorkExperienceRowToAdminPayload(row))
    .filter(hasAnyValue);
  if (workRows.length) payload.work_experience_details = { work_experience: workRows };

  const currentAddress = employee.currentAddress as EmployeeProfileAddress | undefined;
  const permanentAddress = employee.permanentAddress as EmployeeProfileAddress | undefined;
  if (currentAddress || permanentAddress) {
    payload.address_details = {
      current_address: currentAddress
        ? employeeAddressToSubmitRow(
            currentAddress,
            "CURRENT",
            addressChoices,
            currentAddress.isSameAsPermanent ?? false,
          )
        : undefined,
      permanent_address: permanentAddress
        ? employeeAddressToSubmitRow(permanentAddress, "PERMANENT", addressChoices, false)
        : undefined,
    };
  }

  const merged = mergeProfilePayload(payload, drafts);
  if (!merged.document_details) {
    const draftDocuments =
      normalizeDocumentsDraftPayload(merged.documents) ??
      normalizeDocumentsDraftPayload(merged.document_details);
    if (draftDocuments) {
      merged.document_details = draftDocuments;
    }
  }
  if (merged.documents) {
    delete merged.documents;
  }
  const nomineePayload = merged.nominee_details as
    | { nominee_details?: Array<Record<string, unknown>> }
    | undefined;
  if (nomineePayload?.nominee_details) {
    nomineePayload.nominee_details = nomineePayload.nominee_details.map((row) => {
      const next = { ...row };
      delete next.relationship;
      return next;
    });
  }
  const insurancePayload = merged.insurance_details as
    | { insurance_details?: Array<Record<string, unknown>> }
    | undefined;
  if (
    insurancePayload &&
    !activeRows(insurancePayload.insurance_details ?? []).some(hasMeaningfulRowValue)
  ) {
    delete merged.insurance_details;
  } else if (insurancePayload?.insurance_details) {
    insurancePayload.insurance_details = insurancePayload.insurance_details.map((row) => {
      const next = { ...row };
      delete next.policy_type;
      delete next.policyType;
      return next;
    });
  }
  const workPayload = merged.work_experience_details as
    | { work_experience?: Array<Record<string, unknown>> }
    | undefined;
  if (
    workPayload &&
    !activeRows(workPayload.work_experience ?? []).some(hasMeaningfulRowValue)
  ) {
    delete merged.work_experience_details;
  }

  return merged;
}

async function hydrateEmployeeForFinalSubmit(employee: Employee) {
  try {
    const [personalDetails, addressDetails] = await Promise.all([
      getMyPersonalDetails(),
      getMyAddressDetails(),
    ]);
    let next = employee;
    if (personalDetails) {
      next = personalDetailsToEmployee(next, personalDetails);
      (next as Employee & { _personalDetailsApi?: EmployeePersonalDetailsApi })._personalDetailsApi =
        personalDetails;
    }
    if (addressDetails) {
      const hasDraftAddress =
        Boolean(
          (employee.currentAddress as EmployeeProfileAddress | undefined)?.addressLine1?.trim() ||
            (employee.permanentAddress as EmployeeProfileAddress | undefined)?.addressLine1?.trim(),
        );
      if (!hasDraftAddress) {
        next = { ...next, ...addressDetailsToEmployeePatch(next, addressDetails) };
      }
    }
    return next;
  } catch {
    return employee;
  }
}

/* ─── Shared small UI ─────────────────────────────────────────────────────── */

type RequestInputRule = {
  maxLength?: number;
  inputMode?: React.HTMLAttributes<HTMLInputElement>["inputMode"];
};

function collapseInputSpaces(value: string) {
  return value.replace(/\s{2,}/g, " ");
}

function sanitizeRequestPersonName(value: string) {
  return collapseInputSpaces(value.replace(/[^A-Za-z\s.'-]/g, "")).slice(0, 50);
}

function sanitizeRequestSingleName(value: string) {
  return value.replace(/[^A-Za-z]/g, "").slice(0, 50);
}

function sanitizeRequestAlphaText(value: string, maxLength = 80) {
  return collapseInputSpaces(value.replace(/[^A-Za-z\s.'-]/g, "")).slice(0, maxLength);
}

function sanitizeRequestGeneralText(value: string, maxLength = 120) {
  return collapseInputSpaces(value.replace(/[^A-Za-z0-9\s.,'()&/-]/g, "")).slice(0, maxLength);
}

function sanitizeRequestFreeText(value: string, maxLength = 300) {
  return collapseInputSpaces(value.replace(/[^A-Za-z0-9\s.,'()&/:;#@+-]/g, "")).slice(0, maxLength);
}

function sanitizeRequestDecimal(value: string, maxLength = 12) {
  const cleaned = value.replace(/[^0-9.]/g, "");
  const parts = cleaned.split(".");
  const normalized = parts.length > 1 ? `${parts[0]}.${parts.slice(1).join("")}` : cleaned;
  return normalized.slice(0, maxLength);
}

function sanitizeRequestEmailInput(value: string) {
  const cleaned = value.replace(/\s/g, "").replace(/[^A-Za-z0-9._%+\-@]/g, "");
  const [local = "", ...domainParts] = cleaned.split("@");
  const domain = domainParts.join("").replace(/@/g, "");
  return domainParts.length ? `${local}@${domain}`.slice(0, 254) : local.slice(0, 254);
}

function sanitizeRemarkReasonInput(value: string) {
  return collapseInputSpaces(value.replace(/[^A-Za-z0-9\s.,'()&/:;#@+-]/g, "")).slice(0, 500);
}

function getRemarkReasonError(value: string) {
  const raw = value.trim();
  if (!raw) return null;
  if (raw.length > 500) return "Remark/reason must be 500 characters or less.";
  return /^[A-Za-z0-9][A-Za-z0-9\s.,'()&/:;#@+-]*$/.test(raw)
    ? null
    : "Remark/reason contains invalid characters.";
}

const REMARK_REASON_RULE =
  "Allowed letters, numbers, spaces, and . , ' ( ) & / : ; # @ + - up to 500 characters.";

function normalizedRequestLabel(label?: string) {
  return String(label ?? "").replace(/\s+[\u2013\u2014]\s+.*$/, "").trim();
}

function getRequestInputRule(label?: string, type = "text"): RequestInputRule {
  if (type === "date" || type === "select") return {};
  const baseLabel = normalizedRequestLabel(label);
  const lower = baseLabel.toLowerCase();
  if (lower.includes("email")) return { maxLength: 254 };
  if (STRICT_SINGLE_NAME_REQUEST_LABELS.has(baseLabel)) return { maxLength: 50 };
  if (PERSON_NAME_REQUEST_LABELS.has(baseLabel) || lower === "name" || lower.includes("holder name")) return { maxLength: 50 };
  if (lower.includes("mobile") || lower.includes("phone") || lower.includes("contact")) return { maxLength: 10, inputMode: "numeric" };
  if (lower.includes("aadhaar") || lower.includes("aadhar") || lower.includes("uan")) return { maxLength: 12, inputMode: "numeric" };
  if (lower.includes("esi") || lower.includes("esic")) return { maxLength: 17, inputMode: "numeric" };
  if (lower.includes("account number")) return { maxLength: 17, inputMode: "numeric" };
  if (lower.includes("pincode") || lower.includes("pin code") || lower.includes("postal")) return { maxLength: 6, inputMode: "numeric" };
  if (lower.includes("pan")) return { maxLength: 10 };
  if (lower.includes("ifsc")) return { maxLength: 11 };
  if (lower.includes("passport number")) return { maxLength: 8 };
  if (lower.includes("visa number")) return { maxLength: 30 };
  if (lower.includes("pf number")) return { maxLength: 25 };
  if (/\b(lin|lwf)\b/.test(lower)) return { maxLength: 30 };
  if (lower.includes("policy number")) return { maxLength: 17 };
  if (lower.includes("%") || lower.includes("percentage") || lower.includes("cgpa") || lower.includes("amount") || lower.includes("salary")) {
    return { maxLength: 12, inputMode: "decimal" };
  }
  if (lower === "grade" || lower.endsWith(" grade")) return { maxLength: 20 };
  if (lower.includes("company")) return { maxLength: 150 };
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
    return { maxLength: 80 };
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
    return { maxLength: type === "textarea" ? 300 : 160 };
  }
  return { maxLength: 120 };
}

function cleanRequestInputValue(value: string, label?: string, type = "text") {
  if (type === "date" || type === "select") return value;
  const baseLabel = normalizedRequestLabel(label);
  const lower = baseLabel.toLowerCase();
  if (lower.includes("email")) return sanitizeRequestEmailInput(value);
  if (STRICT_SINGLE_NAME_REQUEST_LABELS.has(baseLabel)) return sanitizeRequestSingleName(value);
  if (PERSON_NAME_REQUEST_LABELS.has(baseLabel) || lower === "name" || lower.includes("holder name")) return sanitizeRequestPersonName(value);
  if (lower.includes("mobile") || lower.includes("phone") || lower.includes("contact")) return value.replace(/\D/g, "").slice(0, 10);
  if (lower.includes("aadhaar") || lower.includes("aadhar") || lower.includes("uan")) return value.replace(/\D/g, "").slice(0, 12);
  if (lower.includes("esi") || lower.includes("esic")) return value.replace(/\D/g, "").slice(0, 17);
  if (lower.includes("account number")) return value.replace(/\D/g, "").slice(0, 17);
  if (lower.includes("pincode") || lower.includes("pin code") || lower.includes("postal")) return value.replace(/\D/g, "").slice(0, 6);
  if (lower.includes("pan")) return value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 10);
  if (lower.includes("ifsc")) return value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 11);
  if (lower.includes("passport number")) return value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8);
  if (lower.includes("visa number")) return value.toUpperCase().replace(/[^A-Z0-9/-]/g, "").slice(0, 30);
  if (lower.includes("pf number")) return value.toUpperCase().replace(/[^A-Z0-9/]/g, "").slice(0, 25);
  if (/\b(lin|lwf)\b/.test(lower)) return value.toUpperCase().replace(/[^A-Z0-9/-]/g, "").slice(0, 30);
  if (lower.includes("policy number")) return value.toUpperCase().replace(/[^A-Z0-9/-]/g, "").slice(0, 17);
  if (lower.includes("%") || lower.includes("percentage") || lower.includes("cgpa") || lower.includes("amount") || lower.includes("salary")) {
    return sanitizeRequestDecimal(value, 12);
  }
  if (lower === "grade" || lower.endsWith(" grade")) return sanitizeRequestAlphaText(value, 20);
  if (lower.includes("company")) return sanitizeRequestGeneralText(value, 150);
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
    return sanitizeRequestAlphaText(value, 80);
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
    return sanitizeRequestFreeText(value, type === "textarea" ? 300 : 160);
  }
  return sanitizeRequestGeneralText(value, 120);
}

function getRequestInputMessage(label?: string, type = "text") {
  if (type === "date" || type === "select") return null;
  const baseLabel = normalizedRequestLabel(label);
  const lower = baseLabel.toLowerCase();
  if (lower.includes("email")) return "Format: name@example.com.";
  if (STRICT_SINGLE_NAME_REQUEST_LABELS.has(baseLabel)) return "Only alphabets are allowed. No spaces, numbers, or special characters.";
  if (PERSON_NAME_REQUEST_LABELS.has(baseLabel) || lower === "name" || lower.includes("holder name")) return "Only alphabets, spaces, dot, apostrophe, or hyphen are allowed.";
  if (lower.includes("mobile") || lower.includes("phone") || lower.includes("contact")) return "Enter exactly 10 digits.";
  if (lower.includes("aadhaar") || lower.includes("aadhar") || lower.includes("uan")) return "Enter exactly 12 digits.";
  if (lower.includes("esi") || lower.includes("esic")) return "Enter up to 17 digits.";
  if (lower.includes("account number")) return "Enter 14 to 17 digits.";
  if (lower.includes("pincode") || lower.includes("pin code") || lower.includes("postal")) return "Enter exactly 6 digits.";
  if (lower.includes("pan")) return "Format: 10 uppercase letters/numbers.";
  if (lower.includes("ifsc")) return "Format: 11 uppercase letters/numbers.";
  if (lower.includes("passport number")) return "Format: up to 8 uppercase letters/numbers.";
  if (lower.includes("visa number")) return "Letters, numbers, slash, or hyphen only.";
  if (lower.includes("pf number")) return "Uppercase letters, numbers, and slash only.";
  if (/\b(lin|lwf)\b/.test(lower)) return "Uppercase letters, numbers, slash, or hyphen only.";
  if (lower.includes("policy number")) return "Uppercase letters, numbers, slash, or hyphen only.";
  if (lower.includes("%") || lower.includes("percentage") || lower.includes("cgpa")) return "Enter a numeric value only.";
  if (lower.includes("amount") || lower.includes("salary")) return "Enter numbers only.";
  if (lower === "grade" || lower.endsWith(" grade")) return "Only alphabets are allowed, up to 20 characters.";
  if (lower.includes("company")) return "Letters, numbers, spaces, and . ' ( ) & / - are allowed.";
  return `Allowed characters only, up to ${getRequestInputRule(label, type).maxLength ?? 120} characters.`;
}

function getRequestInputError(label: string | undefined, type: string, value: string) {
  const raw = value.trim();
  if (!raw || type === "date" || type === "select") return null;
  const baseLabel = normalizedRequestLabel(label);
  const lower = baseLabel.toLowerCase();
  const maxLength = getRequestInputRule(label, type).maxLength;
  if (maxLength && raw.length > maxLength) return `Maximum ${maxLength} characters allowed.`;
  if (lower.includes("email")) return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(raw) ? null : "Enter a valid email address.";
  if (STRICT_SINGLE_NAME_REQUEST_LABELS.has(baseLabel)) return /^[A-Za-z]+$/.test(raw) ? null : "Only alphabets are allowed.";
  if (PERSON_NAME_REQUEST_LABELS.has(baseLabel) || lower === "name" || lower.includes("holder name")) {
    return /^[A-Za-z][A-Za-z\s.'-]*$/.test(raw) ? null : "Only valid name characters are allowed.";
  }
  if (lower.includes("mobile") || lower.includes("phone") || lower.includes("contact")) return /^\d{10}$/.test(raw) ? null : "Enter exactly 10 digits.";
  if (lower.includes("aadhaar") || lower.includes("aadhar") || lower.includes("uan")) return /^\d{12}$/.test(raw) ? null : "Enter exactly 12 digits.";
  if (lower.includes("esi") || lower.includes("esic")) return /^\d{1,17}$/.test(raw) ? null : "Enter up to 17 digits.";
  if (lower.includes("account number")) return /^\d{14,17}$/.test(raw) ? null : "Enter 14 to 17 digits.";
  if (lower.includes("pincode") || lower.includes("pin code") || lower.includes("postal")) return /^\d{6}$/.test(raw) ? null : "Enter exactly 6 digits.";
  if (lower.includes("pan")) return /^[A-Z0-9]{10}$/.test(raw) ? null : "Enter 10 uppercase letters/numbers.";
  if (lower.includes("ifsc")) return /^[A-Z0-9]{11}$/.test(raw) ? null : "Enter 11 uppercase letters/numbers.";
  if (lower.includes("passport number")) return /^[A-Z0-9]{1,8}$/.test(raw) ? null : "Only uppercase letters/numbers are allowed.";
  if (lower.includes("visa number")) return /^[A-Z0-9/-]{1,30}$/.test(raw) ? null : "Only uppercase letters, numbers, slash, or hyphen are allowed.";
  if (lower.includes("pf number")) return /^[A-Z0-9/]{1,25}$/.test(raw) ? null : "Only uppercase letters, numbers, and slash are allowed.";
  if (/\b(lin|lwf)\b/.test(lower)) return /^[A-Z0-9/-]{1,30}$/.test(raw) ? null : "Only uppercase letters, numbers, slash, or hyphen are allowed.";
  if (lower.includes("policy number")) return /^[A-Z0-9/-]{1,17}$/.test(raw) ? null : "Only uppercase letters, numbers, slash, or hyphen are allowed.";
  if (lower.includes("%") || lower.includes("percentage") || lower.includes("cgpa") || lower.includes("amount") || lower.includes("salary")) {
    return /^\d+(\.\d+)?$/.test(raw) ? null : "Enter a numeric value.";
  }
  if (lower === "grade" || lower.endsWith(" grade")) return /^[A-Za-z\s.'-]+$/.test(raw) ? null : "Only alphabets are allowed.";
  if (lower.includes("company")) return /^[A-Za-z0-9][A-Za-z0-9\s.,'()&/-]*$/.test(raw) ? null : "Company name contains invalid characters.";
  return null;
}

function FieldRow({
  label,
  children,
  required = false,
  error,
}: {
  label: string;
  children: React.ReactNode;
  required?: boolean;
  error?: string | null;
}) {
  const content =
    isValidElement(children) && children.type === Input
      ? cloneElement(children as ReactElement<InputProps>, { fieldLabel: label })
      : children;
  return (
    <div className="space-y-1">
      <label className="block text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
        {label}
        {required ? <span className="ml-0.5 text-rose-500">*</span> : null}
      </label>
      {content}
      {error ? <p className="hrms-field-error text-xs">{error}</p> : null}
    </div>
  );
}

type InputProps = {
  value: string;
  onChange: (v: string) => void;
  type?: string;
  placeholder?: string;
  disabled?: boolean;
  error?: boolean;
  fieldLabel?: string;
};

function Input({
  value,
  onChange,
  type = "text",
  placeholder = "",
  disabled = false,
  error,
  fieldLabel,
}: InputProps) {
  const inputRule = getRequestInputRule(fieldLabel || placeholder, type);
  const ruleMessage = getRequestInputMessage(fieldLabel || placeholder, type);
  const ruleError = getRequestInputError(fieldLabel || placeholder, type, value);
  const isRuleValid = Boolean(value.trim() && !ruleError && !error && type !== "date");
  const [rejectedInputMessage, setRejectedInputMessage] = useState<string | null>(null);
  return (
    <>
      <input
        type={type}
        value={value}
        onChange={(e) => {
          const cleaned = cleanRequestInputValue(e.target.value, fieldLabel || placeholder, type);
          setRejectedInputMessage(cleaned !== e.target.value ? ruleMessage : null);
          onChange(cleaned);
        }}
        maxLength={type === "text" || type === "email" || type === "tel" ? inputRule.maxLength : undefined}
        inputMode={inputRule.inputMode}
        placeholder={placeholder}
        disabled={disabled}
        className={`w-full h-9 rounded-md border bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 ${
          error || ruleError || rejectedInputMessage
            ? "border-rose-500 focus:ring-rose-500/25 hrms-field-error-input"
            : isRuleValid && !rejectedInputMessage
              ? "border-emerald-500 focus:ring-emerald-500/25"
              : "border-border focus:ring-primary/30"
        }`}
      />
      {ruleError || rejectedInputMessage ? (
        <p className="text-xs text-rose-600">
          {ruleError ?? rejectedInputMessage}
        </p>
      ) : null}
    </>
  );
}

type SelectOption =
  | string
  | { value: string; label: string; disabled?: boolean };

type BasicOption = {
  value: string;
  label: string;
  disabled?: boolean;
  valueId?: string;
  universityId?: string;
  university?: string;
};

function masterOptionsAsLabels(options: Array<{
  value: string;
  label: string;
  university_id?: string;
  university?: string;
}>): BasicOption[] {
  return options.map((option) => ({
    value: option.label,
    label: option.label,
    valueId: option.value,
    universityId: option.university_id,
    university: option.university,
  }));
}

function addressChoicesAsLabels(choices: AddressChoiceApi[]): BasicOption[] {
  return choices.map((choice) => ({ value: choice.label, label: choice.label, valueId: String(choice.id) }));
}

function normalizeAddressChoiceLabel(label?: string | null) {
  return (label || "").trim().toLocaleLowerCase();
}

function findAddressChoiceByLabel(choices: AddressChoiceApi[], label?: string | null) {
  const normalized = normalizeAddressChoiceLabel(label);
  if (!normalized) return undefined;
  return choices.find((choice) => normalizeAddressChoiceLabel(choice.label) === normalized);
}

function filteredStateChoicesForAddress(
  address: Record<string, unknown> | undefined,
  states: AddressChoiceApi[],
  countries: AddressChoiceApi[],
) {
  const countryId =
    (address as EmployeeProfileAddress | undefined)?.countryId ??
    findAddressChoiceByLabel(countries, String(address?.country ?? ""))?.id;
  if (!countryId) return states;
  return states.filter((choice) => choice.country_id === countryId);
}

function filteredCityChoicesForAddress(
  address: Record<string, unknown> | undefined,
  cities: AddressChoiceApi[],
  states: AddressChoiceApi[],
) {
  const stateId =
    (address as EmployeeProfileAddress | undefined)?.stateId ??
    findAddressChoiceByLabel(states, String(address?.state ?? ""))?.id;
  if (!stateId) return [];
  return cities.filter((choice) => choice.state_id === stateId);
}

function staticOptionsAsLabels(values: string[]): BasicOption[] {
  return values.map((value) => ({ value, label: value }));
}

function baseRequestFieldLabel(label?: string) {
  return normalizedRequestLabel(label).toLowerCase();
}

function requestFieldMatches(fieldKey: string, label: string, keyParts: string[], labelParts: string[]) {
  const lowerKey = fieldKey.toLowerCase();
  return keyParts.some((part) => lowerKey.includes(part)) || labelParts.some((part) => label.includes(part));
}

function mergeRequestPayloads(
  left: Record<string, unknown>,
  right: Record<string, unknown>,
): Record<string, unknown> {
  const result = { ...left };
  Object.entries(right).forEach(([key, value]) => {
    const current = result[key];
    result[key] = current && value && typeof current === "object" && typeof value === "object"
      && !Array.isArray(current) && !Array.isArray(value)
      ? mergeRequestPayloads(current as Record<string, unknown>, value as Record<string, unknown>)
      : value;
  });
  return result;
}

function Select({
  value,
  onChange,
  options,
  emptyLabel = "— Select —",
  error,
}: {
  value: string;
  onChange: (v: string) => void;
  options: SelectOption[];
  emptyLabel?: string;
  error?: boolean;
}) {
  const normalized = options.map((o) =>
    typeof o === "string" ? { value: o, label: o, disabled: false } : o,
  );
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={`w-full h-9 rounded-md border bg-background px-2.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 ${
        error ? "hrms-field-error-input" : "border-border"
      }`}
    >
      <option value="">{emptyLabel}</option>
      {normalized.map((o) => (
        <option key={o.value} value={o.value} disabled={o.disabled}>
          {o.label}
        </option>
      ))}
    </select>
  );
}

function Checkbox({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label className="flex items-center gap-2 cursor-pointer select-none text-sm text-foreground">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="h-4 w-4 rounded border-border accent-foreground"
      />
      {label}
    </label>
  );
}

function CardRow({
  index,
  onRemove,
  children,
}: {
  index: number;
  onRemove: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border border-border bg-card/60 p-4 space-y-3 relative">
      <div className="flex items-center justify-between mb-1">
        <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
          Record #{index + 1}
        </span>
        <button
          type="button"
          onClick={onRemove}
          className="h-7 w-7 flex items-center justify-center rounded-lg text-muted-foreground hover:bg-rose-50 hover:text-rose-600 transition-colors"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">{children}</div>
    </div>
  );
}

function AddMoreBtn({
  label,
  onClick,
  disabled = false,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="inline-flex items-center gap-1.5 rounded-lg border border-dashed border-border px-4 py-2 text-xs font-bold text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
    >
      <Plus className="h-3.5 w-3.5" />
      {label}
    </button>
  );
}

/* ─── File upload helper ──────────────────────────────────────────────────── */

interface UploadedFile {
  fileName: string;
  dataUrl: string;
  uploadedAt: string;
}

function FileUploadField({
  label,
  file,
  onChange,
  required,
}: {
  label: string;
  file: UploadedFile | null;
  onChange: (f: UploadedFile | null) => void;
  required?: boolean;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const sizeError = validateDocumentFileSize(f);
    if (sizeError) {
      toast.error(sizeError);
      e.target.value = "";
      return;
    }
    const reader = new FileReader();
    reader.onload = () =>
      onChange({
        fileName: f.name,
        dataUrl: reader.result as string,
        uploadedAt: new Date().toISOString(),
      });
    reader.readAsDataURL(f);
  };
  return (
    <div className="space-y-1.5">
      <label className="block text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
        {label}
        {required && <span className="text-rose-500 ml-0.5">*</span>}
      </label>
      {file ? (
        <div className="flex items-center gap-2 rounded-lg border border-border bg-secondary/30 px-3 py-2 text-xs font-medium text-foreground">
          <Paperclip className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
          <span className="truncate flex-1">{file.fileName}</span>
          <button
            type="button"
            onClick={() => onChange(null)}
            className="text-muted-foreground hover:text-rose-600 transition-colors"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => ref.current?.click()}
          className="flex items-center gap-2 rounded-lg border border-dashed border-border px-3 py-2 text-xs font-medium text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors w-full"
        >
          <Upload className="h-3.5 w-3.5" />
          Click to upload
        </button>
      )}
      <input
        ref={ref}
        type="file"
        accept="image/*,application/pdf,.doc,.docx"
        className="hidden"
        onChange={handleChange}
      />
    </div>
  );
}

/* ─── Section form components ─────────────────────────────────────────────── */

/* 1. EMPLOYEE PROFILE ─────────────────────────────────────────────────────── */
function ProfileForm({
  employee,
  value,
  onChange,
}: {
  employee: Employee;
  value: any;
  onChange: (v: any) => void;
}) {
  const [languageChoices, setLanguageChoices] = useState<LanguageMasterOption[]>([]);
  const [proficiencyChoices, setProficiencyChoices] = useState<LanguageProficiencyMasterOption[]>([]);
  const [languageMastersError, setLanguageMastersError] = useState<string | null>(null);
  const genderOptions = useMasterOptions("Gender");
  const maritalStatusOptions = useMasterOptions("MaritalStatus");
  const bloodGroupOptions = useMasterOptions("BloodGroup");
  const nationalityOptions = useMasterOptions("Nationality");
  const religionOptions = useMasterOptions("Religion");
  const casteOptions = useMasterOptions("Caste");
  const casteCategoryOptions = useMasterOptions("CasteCategory");
  const relationOptions = useMasterOptions("Relation");
  const [addressChoices, setAddressChoices] = useState<{
    countries: AddressChoiceApi[];
    states: AddressChoiceApi[];
    cities: AddressChoiceApi[];
  }>({ countries: [], states: [], cities: [] });

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const bundle = await loadAddressChoiceBundle([
          value.currentAddress ?? employee.currentAddress,
          value.permanentAddress ?? employee.permanentAddress,
        ]);
        if (!cancelled) setAddressChoices(bundle);
      } catch {
        if (!cancelled) setAddressChoices({ countries: [], states: [], cities: [] });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [value.currentAddress, value.permanentAddress, employee.currentAddress, employee.permanentAddress]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      if (!addressChoices.countries.length) return;
      const countryIds = new Set<number>();
      for (const address of [value.currentAddress ?? employee.currentAddress, value.permanentAddress ?? employee.permanentAddress]) {
        const countryId =
          (address as EmployeeProfileAddress | undefined)?.countryId ??
          findAddressChoiceByLabel(addressChoices.countries, String((address as Record<string, unknown> | undefined)?.country ?? ""))?.id;
        if (countryId != null) countryIds.add(Number(countryId));
      }
      if (!countryIds.size) return;
      const batches = await Promise.all([...countryIds].map((id) => getAddressStateChoices(id)));
      if (cancelled) return;
      setAddressChoices((prev) => ({
        ...prev,
        states: mergeAddressChoices(prev.states, batches.flat()),
      }));
    })();
    return () => {
      cancelled = true;
    };
  }, [
    value.currentAddress,
    value.permanentAddress,
    employee.currentAddress,
    employee.permanentAddress,
    addressChoices.countries,
  ]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const stateIds = new Set<number>();
      for (const address of [value.currentAddress ?? employee.currentAddress, value.permanentAddress ?? employee.permanentAddress]) {
        const stateId =
          (address as EmployeeProfileAddress | undefined)?.stateId ??
          findAddressChoiceByLabel(addressChoices.states, String((address as Record<string, unknown> | undefined)?.state ?? ""))?.id;
        if (stateId != null) stateIds.add(Number(stateId));
      }
      if (!stateIds.size) return;
      const batches = await Promise.all([...stateIds].map((id) => getAddressCityChoices(id)));
      if (cancelled) return;
      setAddressChoices((prev) => ({
        ...prev,
        cities: mergeAddressChoices(prev.cities, batches.flat()),
      }));
    })();
    return () => {
      cancelled = true;
    };
  }, [
    value.currentAddress,
    value.permanentAddress,
    employee.currentAddress,
    employee.permanentAddress,
    addressChoices.states,
  ]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [languages, proficiencies] = await Promise.all([
          getLanguageChoices(),
          getLanguageProficiencyChoices(),
        ]);
        if (cancelled) return;
        setLanguageChoices(languages);
        setProficiencyChoices(proficiencies);
        if (!proficiencies.length) {
          setLanguageMastersError(
            "Language proficiency options could not be loaded. Ask HR to configure Language Proficiency master data.",
          );
        } else {
          setLanguageMastersError(null);
        }
      } catch {
        if (!cancelled) {
          setLanguageMastersError(
            "Could not load language master data. Refresh the page or contact HR if this continues.",
          );
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const languageOptions = useMemo(
    () => languageChoices.map((choice) => choice.label),
    [languageChoices],
  );
  const proficiencyOptions = useMemo(
    () => proficiencyChoices.map((choice) => choice.label),
    [proficiencyChoices],
  );

  const set = useCallback(
    (key: string, v: any) => onChange({ ...value, [key]: v }),
    [value, onChange]
  );
  const setLang = (idx: number, patch: any) => {
    patchLanguageRow(idx, patch);
  };
  const defaultProficiency = proficiencyChoices[0];
  const addLang = () => {
    const arr = [...(value.languages || employee.languages || [])];
    arr.push({
      language: "",
      proficiency: defaultProficiency?.label ?? "",
      languageId: null,
      proficiencyLevelId: defaultProficiency?.id ?? null,
      canRead: true,
      canWrite: true,
      canSpeak: true,
    });
    set("languages", arr);
  };
  const patchLanguageRow = (idx: number, patch: Record<string, unknown>) => {
    const arr = [...(value.languages || employee.languages || [])];
    const current = { ...arr[idx], ...patch };
    if (typeof patch.language === "string") {
      const match = languageChoices.find((item) => item.label === patch.language);
      current.languageId = match?.id ?? null;
    }
    if (typeof patch.proficiency === "string") {
      const match = proficiencyChoices.find((item) => item.label === patch.proficiency);
      current.proficiencyLevelId = match?.id ?? null;
    }
    arr[idx] = current;
    set("languages", arr);
  };
  const removeLang = (idx: number) => {
    const arr = (value.languages || employee.languages || []).filter((_: any, i: number) => i !== idx);
    set("languages", arr);
  };

  const langs: any[] = value.languages ?? employee.languages ?? [];
  const ec = value.emergencyContact ?? employee.emergencyContact ?? {};
  const med = value.medicalInfo ?? employee.medicalInfo ?? {};
  const cur = value.currentAddress ?? employee.currentAddress ?? {};
  const perm = value.permanentAddress ?? employee.permanentAddress ?? {};

  const setAddr = (type: "currentAddress" | "permanentAddress", key: string, v: string) => {
    const existing = value[type] ?? (type === "currentAddress" ? employee.currentAddress : employee.permanentAddress) ?? {};
    let next: Record<string, unknown> = { ...existing, [key]: v };
    if (key === "country") {
      const country = findAddressChoiceByLabel(addressChoices.countries, v);
      next = { ...next, countryId: country?.id ?? null, state: "", stateId: null, city: "", cityId: null };
    }
    if (key === "state") {
      const state = findAddressChoiceByLabel(addressChoices.states, v);
      next = { ...next, stateId: state?.id ?? null, city: "", cityId: null };
    }
    if (key === "city") {
      const city = findAddressChoiceByLabel(addressChoices.cities, v);
      next = { ...next, cityId: city?.id ?? null };
    }
    set(type, next);
  };
  const setEc = (key: string, v: string) => onChange({ ...value, emergencyContact: { ...ec, [key]: v } });
  const setMed = (key: string, v: any) => onChange({ ...value, medicalInfo: { ...med, [key]: v } });
  const renderAddressInput = (
    addressType: "currentAddress" | "permanentAddress",
    row: Record<string, unknown>,
    key: string,
  ) => {
    const countryOptions = addressChoicesAsLabels(addressChoices.countries);
    const stateOptions = addressChoicesAsLabels(
      filteredStateChoicesForAddress(row, addressChoices.states, addressChoices.countries),
    );
    const cityOptions = addressChoicesAsLabels(
      filteredCityChoicesForAddress(row, addressChoices.cities, addressChoices.states),
    );
    if (key === "city" && cityOptions.length) {
      return <Select value={String(row.city ?? "")} onChange={(v) => setAddr(addressType, key, v)} options={cityOptions} emptyLabel="Select City" />;
    }
    if (key === "state" && stateOptions.length) {
      return <Select value={String(row.state ?? "")} onChange={(v) => setAddr(addressType, key, v)} options={stateOptions} emptyLabel="Select State" />;
    }
    if (key === "country" && countryOptions.length) {
      return <Select value={String(row.country ?? "")} onChange={(v) => setAddr(addressType, key, v)} options={countryOptions} emptyLabel="Select Country" />;
    }
    return <Input value={String(row[key] ?? "")} onChange={(v) => setAddr(addressType, key, v)} />;
  };

  return (
    <div className="space-y-6">
      {/* Personal Information — fields aligned with Employee Profile / Admin employee section */}
      <div>
        <h4 className="text-xs font-black uppercase tracking-widest text-muted-foreground mb-3">Personal Information</h4>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FieldRow label="First Name" required>
            <Input value={value.firstName ?? pickValue(employee, ["firstName", "first_name"]) ?? ""} onChange={(v) => set("firstName", v)} />
          </FieldRow>
          <FieldRow label="Middle Name">
            <Input value={value.middleName ?? pickValue(employee, ["middleName", "middle_name"]) ?? ""} onChange={(v) => set("middleName", v)} />
          </FieldRow>
          <FieldRow label="Last Name" required>
            <Input value={value.lastName ?? pickValue(employee, ["lastName", "last_name"]) ?? ""} onChange={(v) => set("lastName", v)} />
          </FieldRow>
          <FieldRow label="Father's Name">
            <Input value={value.fathersName ?? pickValue(employee, ["fathersName", "fatherName", "father_name"]) ?? ""} onChange={(v) => set("fathersName", v)} />
          </FieldRow>
          <FieldRow label="Spouse's Name">
            <Input value={value.spouseName ?? pickValue(employee, ["spouseName", "spouse_name"]) ?? ""} onChange={(v) => set("spouseName", v)} />
          </FieldRow>
          <FieldRow label="Date of Birth">
            <Input type="date" value={value.dateOfBirth ?? pickValue(employee, ["dateOfBirth", "date_of_birth"]) ?? ""} onChange={(v) => set("dateOfBirth", v)} />
          </FieldRow>
          <FieldRow label="Actual DOB">
            <Input type="date" value={value.actualDob ?? pickValue(employee, ["actualDob", "actual_dob", "actual_date_of_birth"]) ?? ""} onChange={(v) => set("actualDob", v)} />
          </FieldRow>
          <FieldRow label="Place of Birth">
            <Input value={value.placeOfBirth ?? pickValue(employee, ["placeOfBirth", "place_of_birth"]) ?? ""} onChange={(v) => set("placeOfBirth", v)} />
          </FieldRow>
          <FieldRow label="Gender">
            {genderOptions.length ? (
              <MasterSelect value={value.gender ?? employee.gender ?? ""} onChange={(v) => {
                const opt = genderOptions.find((option) => option.value === v);
                set("gender", opt?.label ?? v);
              }} options={genderOptions} emptyLabel="Select Gender" />
            ) : (
              <Select value={value.gender ?? employee.gender ?? ""} onChange={(v) => set("gender", v)} options={["Male", "Female", "Other", "Prefer not to say"]} />
            )}
          </FieldRow>
          <FieldRow label="Marital Status">
            {maritalStatusOptions.length ? (
              <MasterSelect value={value.maritalStatus ?? employee.maritalStatus ?? ""} onChange={(v) => {
                const opt = maritalStatusOptions.find((option) => option.value === v);
                set("maritalStatus", opt?.label ?? v);
              }} options={maritalStatusOptions} emptyLabel="Select Marital Status" />
            ) : (
              <Select value={value.maritalStatus ?? employee.maritalStatus ?? ""} onChange={(v) => set("maritalStatus", v)} options={["Single", "Married", "Divorced", "Widowed", "Separated"]} />
            )}
          </FieldRow>
          <FieldRow label="Blood Group">
            {bloodGroupOptions.length ? (
              <MasterSelect value={value.bloodGroup ?? employee.bloodGroup ?? ""} onChange={(v) => {
                const opt = bloodGroupOptions.find((option) => option.value === v);
                set("bloodGroup", opt?.label ?? v);
              }} options={bloodGroupOptions} emptyLabel="Select Blood Group" />
            ) : (
              <Select value={value.bloodGroup ?? employee.bloodGroup ?? ""} onChange={(v) => set("bloodGroup", v)} options={["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"]} />
            )}
          </FieldRow>
          <FieldRow label="Nationality">
            {nationalityOptions.length ? (
              <MasterSelect value={value.nationality ?? employee.nationality ?? ""} onChange={(v) => {
                const opt = nationalityOptions.find((option) => option.value === v);
                set("nationality", opt?.label ?? v);
              }} options={nationalityOptions} emptyLabel="Select Nationality" />
            ) : (
              <Input value={value.nationality ?? employee.nationality ?? ""} onChange={(v) => set("nationality", v)} />
            )}
          </FieldRow>
          <FieldRow label="Religion">
            {religionOptions.length ? (
              <MasterSelect value={value.religion ?? employee.religion ?? ""} onChange={(v) => {
                const opt = religionOptions.find((option) => option.value === v);
                set("religion", opt?.label ?? v);
              }} options={religionOptions} emptyLabel="Select Religion" />
            ) : (
              <Input value={value.religion ?? employee.religion ?? ""} onChange={(v) => set("religion", v)} />
            )}
          </FieldRow>
          <FieldRow label="Caste">
            {casteOptions.length ? (
              <MasterSelect value={value.caste ?? employee.caste ?? ""} onChange={(v) => {
                const opt = casteOptions.find((option) => option.value === v);
                set("caste", opt?.label ?? v);
              }} options={casteOptions} emptyLabel="Select Caste" />
            ) : (
              <Input value={value.caste ?? employee.caste ?? ""} onChange={(v) => set("caste", v)} />
            )}
          </FieldRow>
          <FieldRow label="Caste Category">
            {casteCategoryOptions.length ? (
              <MasterSelect value={value.casteCategory ?? employee.casteCategory ?? ""} onChange={(v) => {
                const opt = casteCategoryOptions.find((option) => option.value === v);
                set("casteCategory", opt?.label ?? v);
              }} options={casteCategoryOptions} emptyLabel="Select Caste Category" />
            ) : (
              <Select value={value.casteCategory ?? employee.casteCategory ?? ""} onChange={(v) => set("casteCategory", v)} options={["General", "OBC", "SC", "ST", "EWS"]} />
            )}
          </FieldRow>
          <FieldRow label="Identification Mark">
            <Input value={value.identificationMark ?? pickValue(employee, ["identificationMark", "identification_mark"]) ?? ""} onChange={(v) => set("identificationMark", v)} />
          </FieldRow>
          <div className="sm:col-span-2 flex flex-wrap gap-4">
            <Checkbox label="Physically Challenged" checked={value.isPhysicallyChallenged ?? employee.isPhysicallyChallenged ?? false} onChange={(v) => set("isPhysicallyChallenged", v)} />
            <Checkbox label="International Employee" checked={value.isInternationalEmployee ?? employee.isInternationalEmployee ?? false} onChange={(v) => set("isInternationalEmployee", v)} />
          </div>
        </div>
      </div>

      {/* Address Details */}
      <div>
        <h4 className="text-xs font-black uppercase tracking-widest text-muted-foreground mb-3">Current Address</h4>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {["addressLine1", "addressLine2", "landmark", "city", "state", "country", "pincode"].map((k) => (
            <FieldRow key={k} label={k.replace(/([A-Z])/g, " $1").trim()} required={["addressLine1", "state", "country"].includes(k)}>
              {renderAddressInput("currentAddress", cur, k)}
            </FieldRow>
          ))}
        </div>
      </div>
      <div>
        <h4 className="text-xs font-black uppercase tracking-widest text-muted-foreground mb-3">Permanent Address</h4>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {["addressLine1", "addressLine2", "landmark", "city", "state", "country", "pincode"].map((k) => (
            <FieldRow key={k} label={k.replace(/([A-Z])/g, " $1").trim()} required={["addressLine1", "state", "country"].includes(k)}>
              {renderAddressInput("permanentAddress", perm, k)}
            </FieldRow>
          ))}
        </div>
      </div>

      {/* Emergency & Medical — aligned with Employee Profile section */}
      <div>
        <h4 className="text-xs font-black uppercase tracking-widest text-muted-foreground mb-3">Emergency & Medical Information</h4>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FieldRow label="Emergency Contact Name">
            <Input value={ec.name ?? ""} onChange={(v) => setEc("name", v)} />
          </FieldRow>
          <FieldRow label="Emergency Contact #">
            <Input value={ec.phone ?? ""} onChange={(v) => setEc("phone", v)} />
          </FieldRow>
          <FieldRow label="Relationship">
            {relationOptions.length ? (
              <MasterSelect value={ec.relationship ?? med.relationship ?? ""} onChange={(v) => {
                const opt = relationOptions.find((option) => option.value === v);
                const label = opt?.label ?? v;
                onChange({
                  ...value,
                  emergencyContact: { ...ec, relationship: label },
                  medicalInfo: { ...med, relationship: label },
                });
              }} options={relationOptions} emptyLabel="Select Relationship" />
            ) : (
              <Input value={ec.relationship ?? med.relationship ?? ""} onChange={(v) => {
                onChange({
                  ...value,
                  emergencyContact: { ...ec, relationship: v },
                  medicalInfo: { ...med, relationship: v },
                });
              }} />
            )}
          </FieldRow>
          <div className="sm:col-span-2 space-y-3">
            <Checkbox
              label="Has Any Disease?"
              checked={med.hasDisease ?? false}
              onChange={(v) => setMed("hasDisease", v)}
            />
            {med.hasDisease ? (
              <FieldRow label="Disease Details">
                <Input value={med.diseaseDetails ?? ""} onChange={(v) => setMed("diseaseDetails", v)} />
              </FieldRow>
            ) : null}
            <Checkbox
              label="Any Surgery or Operation Done?"
              checked={med.hasSurgery ?? false}
              onChange={(v) => setMed("hasSurgery", v)}
            />
            {med.hasSurgery ? (
              <FieldRow label="Surgery / Operation Details">
                <Input value={med.surgeryDetails ?? ""} onChange={(v) => setMed("surgeryDetails", v)} />
              </FieldRow>
            ) : null}
            <Checkbox
              label="Any Allergies?"
              checked={med.hasAllergies ?? false}
              onChange={(v) => setMed("hasAllergies", v)}
            />
            {med.hasAllergies ? (
              <FieldRow label="Allergy Details">
                <Input value={med.allergyDetails ?? med.allergies ?? ""} onChange={(v) => {
                  setMed("allergyDetails", v);
                  setMed("allergies", v);
                }} />
              </FieldRow>
            ) : null}
          </div>
        </div>
      </div>

      {/* Language Details */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h4 className="text-xs font-black uppercase tracking-widest text-muted-foreground">Language Details</h4>
          <AddMoreBtn label="Add Language" onClick={addLang} disabled={!proficiencyChoices.length} />
        </div>
        {languageMastersError ? (
          <p className="text-sm text-rose-600 mb-3">{languageMastersError}</p>
        ) : null}
        {langs.length === 0 ? (
          <p className="text-sm text-muted-foreground italic">No languages added.</p>
        ) : (
          <div className="space-y-3">
            {langs.map((lang, i) => (
              <CardRow key={i} index={i} onRemove={() => removeLang(i)}>
                <FieldRow label="Language">
                  {languageOptions.length ? (
                    <Select
                      value={lang.language ?? ""}
                      onChange={(v) => setLang(i, { language: v })}
                      options={languageOptions}
                    />
                  ) : (
                    <Input value={lang.language ?? ""} onChange={(v) => setLang(i, { language: v })} />
                  )}
                </FieldRow>
                <FieldRow label="Proficiency Level">
                  {proficiencyOptions.length ? (
                    <Select
                      value={lang.proficiency ?? ""}
                      onChange={(v) => setLang(i, { proficiency: v })}
                      options={proficiencyOptions}
                    />
                  ) : (
                    <Input
                      value={lang.proficiency ?? ""}
                      onChange={(v) => setLang(i, { proficiency: v })}
                      placeholder="Proficiency masters unavailable"
                      disabled
                    />
                  )}
                </FieldRow>
                <div className="sm:col-span-2 flex gap-4 flex-wrap">
                  <Checkbox label="Can Read" checked={lang.canRead ?? false} onChange={(v) => setLang(i, { canRead: v })} />
                  <Checkbox label="Can Write" checked={lang.canWrite ?? false} onChange={(v) => setLang(i, { canWrite: v })} />
                  <Checkbox label="Can Speak" checked={lang.canSpeak ?? false} onChange={(v) => setLang(i, { canSpeak: v })} />
                </div>
              </CardRow>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/* 2. EDUCATION DETAILS ────────────────────────────────────────────────────── */
type EducationMasterName = "Qualification" | "EducationSpecialization" | "Institution" | "University";

type EducationMasterOption = {
  value: string;
  label: string;
  university_id?: string;
  university?: string;
};

function educationOptionsWithCurrent(
  options: EducationMasterOption[],
  value?: string | number | null,
  label?: string | number | null,
): EducationMasterOption[] {
  if (value == null || value === "") return options;
  const currentValue = String(value);
  if (options.some((option) => option.value === currentValue)) return options;
  return [{ value: currentValue, label: String(label || value) }, ...options];
}

function EducationMasterSearchSelect({
  label,
  masterName,
  value,
  selectedLabel,
  onSelect,
  extraParams,
  searchPlaceholder,
  hideLabel = false,
  inlineDropdown = false,
  forceDropdownBelow = false,
}: {
  label: string;
  masterName: EducationMasterName;
  value: string;
  selectedLabel?: string;
  onSelect: (value: string, label: string, option?: EducationMasterOption) => void;
  extraParams?: Record<string, string | number | undefined>;
  searchPlaceholder?: string;
  hideLabel?: boolean;
  inlineDropdown?: boolean;
  forceDropdownBelow?: boolean;
}) {
  const [search, setSearch] = useState("");
  const options = useMasterOptions(masterName, search, true, extraParams ?? {});
  const selectOptions = useMemo(
    () => educationOptionsWithCurrent(options, value, selectedLabel),
    [options, selectedLabel, value],
  );

  return (
    <ProfileInfoField
      label={label}
      value={value}
      editing
      onChange={(nextValue) => {
        const option = selectOptions.find((item) => item.value === nextValue);
        onSelect(nextValue, option?.label ?? "", option);
      }}
      options={selectOptions}
      placeholder={`Select ${label}`}
      searchValue={search}
      onSearch={setSearch}
      searchPlaceholder={searchPlaceholder}
      loadingOptions={options.loading}
      hasMoreOptions={options.hasMore}
      loadingMoreOptions={options.loadingMore}
      onLoadMoreOptions={options.loadMore}
      inlineDropdown={inlineDropdown}
      forceDropdownBelow={forceDropdownBelow}
      className={hideLabel ? "space-y-0 [&>span:first-child]:hidden" : undefined}
    />
  );
}

function EducationForm({ employee: _employee, value, onChange }: { employee: Employee; value: any[]; onChange: (v: any[]) => void }) {
  const add = () => onChange([...value, { qualification: "", qualification_id: "", specialization: "", specialization_id: "", institutionName: "", institution_id: "", university: "", university_id: "", fromDate: "", toDate: "", percentageCgpa: "", grade: "" }]);
  const remove = (i: number) => onChange(value.filter((_, idx) => idx !== i));
  const update = (i: number, patch: Record<string, unknown>) => {
    const arr = [...value];
    arr[i] = { ...arr[i], ...patch };
    onChange(arr);
  };
  return (
    <div className="space-y-4">
      {value.length === 0 && <p className="text-sm text-muted-foreground italic">No education records. Add one below.</p>}
      {value.map((row, i) => (
        <CardRow key={i} index={i} onRemove={() => remove(i)}>
          <FieldRow label="Qualification" required>
            <EducationMasterSearchSelect
              label="Qualification"
              masterName="Qualification"
              value={row.qualification_id ?? row.qualification ?? ""}
              selectedLabel={row.qualification ?? ""}
              onSelect={(id, label) => update(i, { qualification_id: id, qualification: label })}
            />
          </FieldRow>
          <FieldRow label="Specialization">
            <EducationMasterSearchSelect
              label="Specialization"
              masterName="EducationSpecialization"
              value={row.specialization_id ?? row.specialization ?? ""}
              selectedLabel={row.specialization ?? ""}
              onSelect={(id, label) => update(i, { specialization_id: id, specialization: label })}
            />
          </FieldRow>
          <FieldRow label="Institution Name" required>
            <EducationMasterSearchSelect
              label="Institution Name"
              masterName="Institution"
              value={row.institution_id ?? row.institutionName ?? ""}
              selectedLabel={row.institutionName ?? ""}
              extraParams={{ university_id: row.university_id }}
              searchPlaceholder={row.university_id ? "Search institutions in selected university..." : "Search institution name..."}
              onSelect={(id, label, option) =>
                update(i, {
                  institution_id: id,
                  institutionName: label,
                  ...(option?.university_id
                    ? { university_id: option.university_id, university: option.university ?? row.university }
                    : {}),
                })
              }
            />
          </FieldRow>
          <FieldRow label="University / Board">
            <EducationMasterSearchSelect
              label="University / Board"
              masterName="University"
              value={row.university_id ?? row.university ?? ""}
              selectedLabel={row.university ?? ""}
              onSelect={(id, label) =>
                update(i, {
                  university_id: id,
                  university: label,
                  institution_id: "",
                  institutionName: "",
                })
              }
            />
          </FieldRow>
          <FieldRow label="From Date"><Input type="date" value={row.fromDate ?? ""} onChange={(v) => update(i, { fromDate: v })} /></FieldRow>
          <FieldRow label="To Date"><Input type="date" value={row.toDate ?? ""} onChange={(v) => update(i, { toDate: v })} /></FieldRow>
          <FieldRow label="Percentage / CGPA"><Input value={row.percentageCgpa ?? ""} onChange={(v) => update(i, { percentageCgpa: v })} /></FieldRow>
          <FieldRow label="Grade"><Input value={row.grade ?? ""} onChange={(v) => update(i, { grade: v })} /></FieldRow>
        </CardRow>
      ))}
      <AddMoreBtn label="Add Education Record" onClick={add} />
    </div>
  );
}

/* 3. FAMILY DETAILS ──────────────────────────────────────────────────────── */
function FamilyForm({ employee: _employee, value, onChange }: { employee: Employee; value: any[]; onChange: (v: any[]) => void }) {
  const relationOptions = useMasterOptions("Relation");
  const genderOptions = useMasterOptions("Gender");
  const bloodGroupOptions = useMasterOptions("BloodGroup");
  const occupationOptions = useMasterOptions("Occupation");
  const add = () => onChange([...value, { name: "", relationship: "", dob: "", gender: "", bloodGroup: "", phone: "", occupation: "", isDependent: false, isEmergencyContact: false, isNominee: false }]);
  const remove = (i: number) => onChange(value.filter((_, idx) => idx !== i));
  const update = (i: number, key: string, v: any) => {
    const arr = [...value];
    arr[i] = { ...arr[i], [key]: v };
    onChange(arr);
  };
  return (
    <div className="space-y-4">
      {value.length === 0 && <p className="text-sm text-muted-foreground italic">No family records.</p>}
      {value.map((row, i) => (
        <CardRow key={i} index={i} onRemove={() => remove(i)}>
          <FieldRow label="Name" required><Input value={row.name ?? ""} onChange={(v) => update(i, "name", v)} /></FieldRow>
          <FieldRow label="Relationship" required>
            {relationOptions.length ? (
              <MasterSelect value={row.relationship ?? ""} onChange={(v) => update(i, "relationship", v)} options={relationOptions} emptyLabel="Select Relationship" />
            ) : (
              <Input value={row.relationship ?? ""} onChange={(v) => update(i, "relationship", v)} />
            )}
          </FieldRow>
          <FieldRow label="Date of Birth"><Input type="date" value={row.dob ?? ""} onChange={(v) => update(i, "dob", v)} /></FieldRow>
          <FieldRow label="Gender">
            {genderOptions.length ? (
              <MasterSelect value={row.gender ?? ""} onChange={(v) => update(i, "gender", v)} options={genderOptions} emptyLabel="Select Gender" />
            ) : (
              <Select value={row.gender ?? ""} onChange={(v) => update(i, "gender", v)} options={["Male", "Female", "Other"]} />
            )}
          </FieldRow>
          <FieldRow label="Blood Group">
            {bloodGroupOptions.length ? (
              <MasterSelect value={row.bloodGroup ?? ""} onChange={(v) => update(i, "bloodGroup", v)} options={bloodGroupOptions} emptyLabel="Select Blood Group" />
            ) : (
              <Select value={row.bloodGroup ?? ""} onChange={(v) => update(i, "bloodGroup", v)} options={["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"]} />
            )}
          </FieldRow>
          <FieldRow label="Phone"><Input value={row.phone ?? ""} onChange={(v) => update(i, "phone", v)} /></FieldRow>
          <FieldRow label="Occupation">
            {occupationOptions.length ? (
              <MasterSelect value={row.occupation ?? ""} onChange={(v) => update(i, "occupation", v)} options={occupationOptions} emptyLabel="Select Occupation" />
            ) : (
              <Input value={row.occupation ?? ""} onChange={(v) => update(i, "occupation", v)} />
            )}
          </FieldRow>
          <div className="sm:col-span-2 flex flex-wrap gap-4">
            <Checkbox label="Dependent" checked={row.isDependent ?? false} onChange={(v) => update(i, "isDependent", v)} />
            <Checkbox label="Emergency Contact" checked={row.isEmergencyContact ?? false} onChange={(v) => update(i, "isEmergencyContact", v)} />
            <Checkbox label="Is Nominee" checked={row.isNominee ?? false} onChange={(v) => update(i, "isNominee", v)} />
          </div>
        </CardRow>
      ))}
      <AddMoreBtn label="Add Family Member" onClick={add} />
    </div>
  );
}

/* 4. NOMINEE DETAILS ─────────────────────────────────────────────────────── */
function familyMemberOptionValue(member: { id?: string; name?: string }, index: number) {
  const name = String(member.name || "").trim().toLowerCase();
  return member.id ? `family:${member.id}` : `family:${index}:${name}`;
}

function NomineeForm({ employee, value, onChange }: { employee: Employee; value: any[]; onChange: (v: any[]) => void }) {
  const relationOptions = useMasterOptions("Relation");
  // Nominees must be picked from Family Details — add the person there first,
  // then select them here (mirrors the onboarding Nominee Details behavior).
  const familyMemberOptions = useMemo(
    () =>
      (employee.family || [])
        .map((member, index) => {
          const name = String(member.name || "").trim();
          if (!name) return null;
          const relationLabel = (member as any).relationshipLabel || member.relationship;
          return {
            value: familyMemberOptionValue(member, index),
            label: relationLabel ? `${name} (${relationLabel})` : name,
            member,
          };
        })
        .filter(Boolean) as Array<{ value: string; label: string; member: Employee["family"][number] }>,
    [employee.family],
  );
  const selectedFamilyValueFor = (row: any): string => {
    if (row.selectedFamily) return row.selectedFamily;
    const name = String(row.nomineeName || "").trim().toLowerCase();
    if (!name) return "";
    return familyMemberOptions.find((o) => String(o.member.name || "").trim().toLowerCase() === name)?.value ?? "";
  };
  const add = () => onChange([...value, { id: `nom-${Date.now()}`, selectedFamily: "", nomineeName: "", nomineeEmail: "", relationship: "", dateOfBirth: "", contactNumber: "", address: "", nomineeType: 'EPF', epfPercentage: "", epsPercentage: "", gratuityPercentage: "", customPercentage: "", isMinor: false, guardian: {} }]);
  const remove = (i: number) => onChange(value.filter((_, idx) => idx !== i));
  const update = (i: number, key: string, v: any) => {
    const arr = [...value];
    arr[i] = { ...arr[i], [key]: v };
    onChange(arr);
  };
  const updateFields = (i: number, patch: Record<string, any>) => {
    const arr = [...value];
    arr[i] = { ...arr[i], ...patch };
    onChange(arr);
  };
  const applyFamilyMemberToRow = (i: number, optionValue: string) => {
    const selected = familyMemberOptions.find((o) => o.value === optionValue);
    if (!selected) return;
    const member = selected.member as any;
    const relationId = member.relationId != null ? String(member.relationId) : "";
    const relationOpt = relationOptions.find((o) => o.value === relationId);
    updateFields(i, {
      selectedFamily: optionValue,
      nomineeName: String(member.name || "").trim(),
      relationship: relationOpt?.label ?? (member.relationshipLabel || member.relationship || ""),
      dateOfBirth: member.dob || "",
      contactNumber: String(member.phone || "").replace(/\D/g, "").slice(0, 10),
    });
  };
  const computeTotals = (rows: any[]) => {
    const totals: Record<string, number> = { EPF: 0, EPS: 0, Gratuity: 0, Custom: 0 };
    rows.forEach((r) => {
      const add = (v?: string) => (v ? Number(v) || 0 : 0);
      totals.EPF += add(r.epfPercentage);
      totals.EPS += add(r.epsPercentage);
      totals.Gratuity += add(r.gratuityPercentage);
      totals.Custom += add(r.customPercentage);
    });
    return totals;
  };
  const computeCounts = (rows: any[]) => {
    const counts: Record<string, number> = { EPF: 0, EPS: 0, Gratuity: 0, Custom: 0 };
    rows.forEach((r) => {
      const type = r.nomineeType || 'EPF';
      counts[type] = (counts[type] || 0) + 1;
    });
    return counts;
  };
  // Max 3 nominees per type — allow adding more only while at least one type is under its cap.
  const nomineeCounts = computeCounts(value);
  const allTypesFull = Object.values(nomineeCounts).every((count) => count >= 3);
  return (
    <div className="space-y-4">
      {!familyMemberOptions.length && (
        <p className="text-sm text-amber-600 font-medium">
          No family members found. Add the person under Family Details first, then select them here as a nominee.
        </p>
      )}
      {value.length === 0 && <p className="text-sm text-muted-foreground italic">No nominee records. Add at least one nominee.</p>}
      {value.map((row, i) => {
        const totals = computeTotals(value);
        const countsExcludingRow = computeCounts(value.filter((_, idx) => idx !== i));
        const typeIsFull = (type: string) => (countsExcludingRow[type] || 0) >= 3;
        const remainingFor = (type: string) => Math.max(0, 100 - (totals[type] - (type === 'EPF' ? Number(row.epfPercentage || 0) : type === 'EPS' ? Number(row.epsPercentage || 0) : type === 'Gratuity' ? Number(row.gratuityPercentage || 0) : Number(row.customPercentage || 0))));
        const currentType = row.nomineeType || 'EPF';
        // Same family member cannot be selected twice for the same nominee type
        // (a different type for the same person is fine).
        const usedFamilyValuesForType = new Set(
          value
            .filter((_, idx) => idx !== i)
            .filter((r) => (r.nomineeType || 'EPF') === currentType)
            .map((r) => selectedFamilyValueFor(r))
            .filter(Boolean),
        );
        const nameOptions = familyMemberOptions.length
          ? familyMemberOptions.map((o) => ({ value: o.value, label: o.label, disabled: usedFamilyValuesForType.has(o.value) }))
          : [{ value: "", label: "No family members available", disabled: true }];
        return (
          <CardRow key={i} index={i} onRemove={() => remove(i)}>
            <FieldRow label="Nominee Name" required>
              <Select value={selectedFamilyValueFor(row)} onChange={(v) => applyFamilyMemberToRow(i, v)} options={nameOptions} emptyLabel="Select nominee from family" />
            </FieldRow>
            <FieldRow label="Relationship" required>
              {relationOptions.length ? (
                <MasterSelect value={row.relationship ?? ""} onChange={(v) => {
                  const opt = relationOptions.find((option) => option.value === v);
                  update(i, "relationship", opt?.label ?? v);
                }} options={relationOptions} emptyLabel="Select Relationship" />
              ) : (
                <Input value={row.relationship ?? ""} onChange={(v) => update(i, "relationship", v)} />
              )}
            </FieldRow>
            <FieldRow label="Date of Birth"><Input type="date" value={row.dateOfBirth ?? ""} onChange={(v) => update(i, "dateOfBirth", v)} /></FieldRow>
            <FieldRow label="Contact Number"><Input value={row.contactNumber ?? ""} onChange={(v) => update(i, "contactNumber", v)} /></FieldRow>
            <FieldRow label="Email"><Input type="email" value={row.nomineeEmail ?? row.email ?? ""} onChange={(v) => update(i, "nomineeEmail", v)} /></FieldRow>
            <FieldRow label="Address"><Input value={row.address ?? ""} onChange={(v) => update(i, "address", v)} /></FieldRow>
            <FieldRow label="Nominee Type">
              <Select
                value={row.nomineeType ?? 'EPF'}
                onChange={(v) => {
                  const currentPct = v === 'EPF' ? Number(row.epfPercentage || 0) : v === 'EPS' ? Number(row.epsPercentage || 0) : v === 'Gratuity' ? Number(row.gratuityPercentage || 0) : Number(row.customPercentage || 0);
                  const rem = remainingFor(v);
                  if (rem <= 0 && currentPct <= 0) return; // prevent selection if no allocation
                  update(i, "nomineeType", v);
                }}
                options={[
                  { value: "EPF", label: "EPF", disabled: typeIsFull("EPF") || (totals.EPF >= 100 && Number(row.epfPercentage || 0) <= 0) },
                  { value: "EPS", label: "EPS", disabled: typeIsFull("EPS") || (totals.EPS >= 100 && Number(row.epsPercentage || 0) <= 0) },
                  { value: "Gratuity", label: "Gratuity", disabled: typeIsFull("Gratuity") || (totals.Gratuity >= 100 && Number(row.gratuityPercentage || 0) <= 0) },
                  { value: "Custom", label: "Custom", disabled: typeIsFull("Custom") || (totals.Custom >= 100 && Number(row.customPercentage || 0) <= 0) },
                ]}
              />
            </FieldRow>
            { (row.nomineeType || 'EPF') === 'EPF' && <FieldRow label="EPF (%)" required><Input value={row.epfPercentage ?? ''} onChange={(v) => update(i, 'epfPercentage', v)} /></FieldRow> }
            { (row.nomineeType || 'EPF') === 'EPS' && <FieldRow label="EPS (%)" required><Input value={row.epsPercentage ?? ''} onChange={(v) => update(i, 'epsPercentage', v)} /></FieldRow> }
            { (row.nomineeType || 'EPF') === 'Gratuity' && <FieldRow label="Gratuity (%)" required><Input value={row.gratuityPercentage ?? ''} onChange={(v) => update(i, 'gratuityPercentage', v)} /></FieldRow> }
            { (row.nomineeType || 'EPF') === 'Custom' && <FieldRow label="Custom (%)" required><Input value={row.customPercentage ?? ''} onChange={(v) => update(i, 'customPercentage', v)} /></FieldRow> }
            <div className="sm:col-span-2">
              <Checkbox label="Minor Nominee" checked={row.isMinor ?? false} onChange={(v) => update(i, "isMinor", v)} />
            </div>
            {row.isMinor && (
              <>
                <FieldRow label="Guardian Name"><Input value={row.guardian?.guardianName ?? row.guardian?.name ?? ""} onChange={(v) => update(i, "guardian", { ...(row.guardian ?? {}), guardianName: v })} /></FieldRow>
                <FieldRow label="Guardian Relationship">
                  {relationOptions.length ? (
                    <MasterSelect value={row.guardian?.relationshipWithMinor ?? row.guardian?.relationship ?? ""} onChange={(v) => {
                      const opt = relationOptions.find((option) => option.value === v);
                      update(i, "guardian", { ...(row.guardian ?? {}), relationshipWithMinor: opt?.label ?? v });
                    }} options={relationOptions} emptyLabel="Select Relationship" />
                  ) : (
                    <Input value={row.guardian?.relationshipWithMinor ?? row.guardian?.relationship ?? ""} onChange={(v) => update(i, "guardian", { ...(row.guardian ?? {}), relationshipWithMinor: v })} />
                  )}
                </FieldRow>
                <FieldRow label="Guardian Contact"><Input value={row.guardian?.contactNumber ?? ""} onChange={(v) => update(i, "guardian", { ...(row.guardian ?? {}), contactNumber: v })} /></FieldRow>
                <FieldRow label="Guardian DOB"><Input type="date" value={row.guardian?.dateOfBirth ?? ""} onChange={(v) => update(i, "guardian", { ...(row.guardian ?? {}), dateOfBirth: v })} /></FieldRow>
                <FieldRow label="Guardian Address"><Input value={row.guardian?.address ?? ""} onChange={(v) => update(i, "guardian", { ...(row.guardian ?? {}), address: v })} /></FieldRow>
                <div className="sm:col-span-2">
                  <FileUploadField
                    label="Guardian ID Proof"
                    file={row.guardian?.idProofFileName || row.guardian?.idProofDataUrl ? {
                      fileName: row.guardian?.idProofFileName || "guardian-id-proof",
                      dataUrl: row.guardian?.idProofDataUrl || "",
                      uploadedAt: row.guardian?.idProofUploadedAt || "",
                    } : null}
                    onChange={(f) => update(i, "guardian", f ? {
                      ...(row.guardian ?? {}),
                      idProofFileName: f.fileName,
                      idProofDataUrl: f.dataUrl,
                      idProofUploadedAt: f.uploadedAt,
                    } : {
                      ...(row.guardian ?? {}),
                      idProofFileName: undefined,
                      idProofDataUrl: undefined,
                      idProofUploadedAt: undefined,
                    })}
                  />
                </div>
              </>
            )}
          </CardRow>
        );
      })}
      <AddMoreBtn label="Add Nominee" onClick={add} disabled={allTypesFull} />
    </div>
  );
}

/* 5. INSURANCE DETAILS ───────────────────────────────────────────────────── */
function InsuranceForm({ employee: _employee, value, onChange }: { employee: Employee; value: any[]; onChange: (v: any[]) => void }) {
  const insuranceCompanyOptions = useMasterOptions("InsuranceCompany");
  const insuranceTypeOptions = useMasterOptions("InsuranceType");
  const policyTypeOptions = useMasterOptions("PolicyType");
  const relationOptions = useMasterOptions("Relation");
  const coverageOptions = insuranceTypeOptions.length ? insuranceTypeOptions : policyTypeOptions;
  const relationLabel = (id: string) => relationOptions.find((option) => option.value === id)?.label ?? "";
  const resolveDependentsCoveredIds = (row: Record<string, unknown>) => {
    if (Array.isArray(row.dependentsCoveredIds) && row.dependentsCoveredIds.length) {
      return row.dependentsCoveredIds.map((id) => String(id));
    }
    const text = String(row.dependentsCovered ?? "");
    if (!text || !relationOptions.length) return [] as string[];
    return text
      .split(",")
      .map((part) => part.trim())
      .map((part) => relationOptions.find((option) => option.label.toLowerCase() === part.toLowerCase())?.value)
      .filter((id): id is string => Boolean(id));
  };
  const add = () =>
    onChange([
      ...value,
      {
        id: `ins-${Date.now()}`,
        insuranceProvider: "",
        policyNumber: "",
        coverageType: "",
        coverageAmount: "",
        validTill: "",
        dependentsCoveredIds: [],
        dependentsCovered: "",
        documentFileName: "",
        documentDataUrl: "",
      },
    ]);
  const remove = (i: number) => onChange(value.filter((_, idx) => idx !== i));
  const update = (i: number, key: string, v: string) => {
    const arr = [...value];
    arr[i] = { ...arr[i], [key]: v };
    onChange(arr);
  };
  return (
    <div className="space-y-4">
      {value.length === 0 && <p className="text-sm text-muted-foreground italic">No insurance records.</p>}
      {value.map((row, i) => (
        <CardRow key={i} index={i} onRemove={() => remove(i)}>
          <FieldRow label="Insurance Provider">
            {insuranceCompanyOptions.length ? (
              <MasterSelect value={row.insuranceProvider ?? ""} onChange={(v) => update(i, "insuranceProvider", v)} options={insuranceCompanyOptions} emptyLabel="Select Provider" />
            ) : (
              <Input value={row.insuranceProvider ?? ""} onChange={(v) => update(i, "insuranceProvider", v)} />
            )}
          </FieldRow>
          <FieldRow label="Policy Number"><Input value={row.policyNumber ?? ""} onChange={(v) => update(i, "policyNumber", v)} /></FieldRow>
          <FieldRow label="Coverage Type">
            {coverageOptions.length ? (
              <MasterSelect value={row.coverageType ?? ""} onChange={(v) => update(i, "coverageType", v)} options={coverageOptions} emptyLabel="Select Coverage Type" />
            ) : (
              <Select value={row.coverageType ?? ""} onChange={(v) => update(i, "coverageType", v)} options={["Health", "Life", "Accidental", "Term", "Group"]} />
            )}
          </FieldRow>
          <FieldRow label="Coverage Amount"><Input value={row.coverageAmount ?? ""} onChange={(v) => update(i, "coverageAmount", v)} placeholder="e.g. 1000000" /></FieldRow>
          <FieldRow label="Valid Till"><Input type="date" value={row.validTill ?? ""} onChange={(v) => update(i, "validTill", v)} /></FieldRow>
          <div className="sm:col-span-2">
            <ProfileMultiSelectField
              label="Dependents Covered"
              values={resolveDependentsCoveredIds(row)}
              editing
              options={relationOptions}
              loadingOptions={relationOptions.loading}
              placeholder="Select relations"
              onChange={(ids) => {
                const arr = [...value];
                arr[i] = {
                  ...arr[i],
                  dependentsCoveredIds: ids,
                  dependentsCovered: ids.map(relationLabel).filter(Boolean).join(", "),
                };
                onChange(arr);
              }}
            />
          </div>
          <div className="sm:col-span-2">
            <FileUploadField
              label="Insurance Document"
              file={
                row.documentFileName
                  ? { fileName: row.documentFileName, dataUrl: row.documentDataUrl ?? "", uploadedAt: "" }
                  : null
              }
              onChange={(f) => {
                const arr = [...value];
                arr[i] = {
                  ...arr[i],
                  documentFileName: f?.fileName ?? "",
                  documentDataUrl: f?.dataUrl ?? "",
                  documentUrl: f ? "" : arr[i].documentUrl,
                };
                onChange(arr);
              }}
            />
          </div>
        </CardRow>
      ))}
      <AddMoreBtn label="Add Insurance Record" onClick={add} />
    </div>
  );
}

/* 6. WORK EXPERIENCE ─────────────────────────────────────────────────────── */
function WorkExperienceForm({ employee: _employee, value, onChange }: { employee: Employee; value: any[]; onChange: (v: any[]) => void }) {
  const employeeTypeOptions = useMasterOptions("EmployeeType");
  const departmentOptions = useMasterOptions("Department");
  const add = () => onChange([...value, { id: `we-${Date.now()}`, companyName: "", jobTitle: "", employmentType: "", department: "", location: "", startDate: "", endDate: "", responsibilities: "", technologiesUsed: "", reasonForLeaving: "", experienceLetterFileName: "", experienceLetterDataUrl: "" }]);
  const remove = (i: number) => onChange(value.filter((_, idx) => idx !== i));
  const update = (i: number, key: string, v: string) => {
    const arr = [...value];
    arr[i] = { ...arr[i], [key]: v };
    onChange(arr);
  };
  return (
    <div className="space-y-4">
      {value.length === 0 && <p className="text-sm text-muted-foreground italic">No work experience records.</p>}
      {value.map((row, i) => (
        <CardRow key={i} index={i} onRemove={() => remove(i)}>
          <FieldRow label="Company Name"><Input value={row.companyName ?? ""} onChange={(v) => update(i, "companyName", v)} /></FieldRow>
          <FieldRow label="Job Title"><Input value={row.jobTitle ?? ""} onChange={(v) => update(i, "jobTitle", v)} /></FieldRow>
          <FieldRow label="Employment Type">
            {employeeTypeOptions.length ? (
              <MasterSelect value={row.employmentType ?? ""} onChange={(v) => update(i, "employmentType", v)} options={employeeTypeOptions} emptyLabel="Select Employment Type" />
            ) : (
              <Select value={row.employmentType ?? ""} onChange={(v) => update(i, "employmentType", v)} options={["Full Time", "Part Time", "Contract", "Internship", "Freelance"]} />
            )}
          </FieldRow>
          <FieldRow label="Department">
            {departmentOptions.length ? (
              <MasterSelect value={row.department ?? ""} onChange={(v) => update(i, "department", v)} options={departmentOptions} emptyLabel="Select Department" />
            ) : (
              <Input value={row.department ?? ""} onChange={(v) => update(i, "department", v)} />
            )}
          </FieldRow>
          <FieldRow label="Location"><Input value={row.location ?? ""} onChange={(v) => update(i, "location", v)} /></FieldRow>
          <FieldRow label="Start Date"><Input type="date" value={row.startDate ?? ""} onChange={(v) => update(i, "startDate", v)} /></FieldRow>
          <FieldRow label="End Date"><Input type="date" value={row.endDate ?? ""} onChange={(v) => update(i, "endDate", v)} /></FieldRow>
          <FieldRow label="Reason for Leaving"><Input value={row.reasonForLeaving ?? ""} onChange={(v) => update(i, "reasonForLeaving", v)} /></FieldRow>
          <FieldRow label="Responsibilities"><Input value={row.responsibilities ?? ""} onChange={(v) => update(i, "responsibilities", v)} /></FieldRow>
          <FieldRow label="Technologies Used"><Input value={row.technologiesUsed ?? ""} onChange={(v) => update(i, "technologiesUsed", v)} /></FieldRow>
          <div className="sm:col-span-2">
            <FileUploadField
              label="Experience Letter"
              file={
                row.experienceLetterFileName
                  ? { fileName: row.experienceLetterFileName, dataUrl: row.experienceLetterDataUrl ?? "", uploadedAt: "" }
                  : null
              }
              onChange={(f) => {
                const arr = [...value];
                arr[i] = {
                  ...arr[i],
                  experienceLetterFileName: f?.fileName ?? "",
                  experienceLetterDataUrl: f?.dataUrl ?? "",
                };
                onChange(arr);
              }}
            />
          </div>
        </CardRow>
      ))}
      <AddMoreBtn label="Add Work Experience" onClick={add} />
    </div>
  );
}

/* 7. BANK / PF / ESI ─────────────────────────────────────────────────────── */
function BankForm({
  employee,
  value,
  onChange,
  supportingDoc,
  onSupportingDocChange,
  addOnly = false,
}: {
  employee: Employee;
  value: any;
  onChange: (v: any) => void;
  supportingDoc: UploadedFile | null;
  onSupportingDocChange: (f: UploadedFile | null) => void;
  addOnly?: boolean;
}) {
  const accountTypeOptions = useMasterOptions("AccountType");
  const paymentTypeOptions = useMasterOptions("PaymentType");
  const [ifscMessages, setIfscMessages] = useState<Record<number, string>>({});
  const [resolvingIfscIndex, setResolvingIfscIndex] = useState<number | null>(null);
  const ifscLookupSeqRef = useRef<Record<number, number>>({});
  const set = (key: string, v: any) => onChange({ ...value, [key]: v });

  const bankSource = () => (addOnly ? (value.bankAccounts ?? []) : (value.bankAccounts ?? employee.bankAccounts ?? []));
  const updateBank = (i: number, patch: Record<string, unknown>) => {
    const arr = [...bankSource()];
    arr[i] = { ...arr[i], ...patch };
    set("bankAccounts", arr);
  };
  const addBank = () => {
    const arr = [...bankSource()];
    const defaultAccountType =
      accountTypeOptions.find((o) => /savings/i.test(o.label)) ?? accountTypeOptions[0];
    arr.push({
      id: `ba-${Date.now()}`,
      accountHolderName: employee.name ?? "",
      ifscCode: "",
      bankId: "",
      bankName: "",
      branchName: "",
      accountNumber: "",
      accountTypeId: defaultAccountType?.value ?? "",
      accountType: defaultAccountType?.label ?? "",
      paymentTypeId: "",
      paymentType: "",
      isPrimary: arr.length === 0,
    });
    set("bankAccounts", arr);
  };
  const removeBank = (i: number) => set("bankAccounts", bankSource().filter((_: any, idx: number) => idx !== i));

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
        updateBank(index, {
          ifscCode: code,
          bankId: match.id,
          bankName: match.name,
          branchName: match.branch ?? "",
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

  const banks: any[] = addOnly
    ? (value.bankAccounts ?? [])
    : (value.bankAccounts ?? employee.bankAccounts ?? []);

  return (
    <div className="space-y-6">
      {!addOnly ? (
        <div>
          <h4 className="text-xs font-black uppercase tracking-widest text-muted-foreground mb-3">Statutory Numbers</h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FieldRow label="PAN Number"><Input value={value.panNumber ?? employee.panNumber ?? ""} onChange={(v) => set("panNumber", v)} /></FieldRow>
            <FieldRow label="Aadhaar Number"><Input value={value.aadhaarNumber ?? employee.aadhaarNumber ?? ""} onChange={(v) => set("aadhaarNumber", v)} /></FieldRow>
            <FieldRow label="UAN Number"><Input value={value.uanNumber ?? employee.uanNumber ?? ""} onChange={(v) => set("uanNumber", v)} /></FieldRow>
            <FieldRow label="PF Number"><Input value={value.pfNumber ?? employee.pfNumber ?? ""} onChange={(v) => set("pfNumber", v)} /></FieldRow>
            <FieldRow label="ESI Number"><Input value={value.esiNumber ?? employee.esiNumber ?? ""} onChange={(v) => set("esiNumber", v)} /></FieldRow>
            <FieldRow label="LWF/LIN Number"><Input value={value.linNumber ?? employee.linNumber ?? ""} onChange={(v) => set("linNumber", v)} /></FieldRow>
            <FieldRow label="Tax Regime">
              <Select value={value.taxRegime ?? employee.taxRegime ?? ""} onChange={(v) => set("taxRegime", v)} options={["Old Regime", "New Regime"]} />
            </FieldRow>
            <div className="sm:col-span-2 flex flex-wrap gap-4">
              <Checkbox label="PF Covered" checked={value.isPfCovered ?? employee.isPfCovered ?? false} onChange={(v) => set("isPfCovered", v)} />
              <Checkbox label="ESI Covered" checked={value.isEsiCovered ?? employee.isEsiCovered ?? false} onChange={(v) => set("isEsiCovered", v)} />
              <Checkbox label="LWF Covered" checked={value.isLwfCovered ?? employee.isLwfCovered ?? false} onChange={(v) => set("isLwfCovered", v)} />
              <Checkbox label="Earlier Member of Pension on Higher Wages" checked={value.isEarlierMemberOfPensionOnHigherWages ?? employee.isEarlierMemberOfPensionOnHigherWages ?? false} onChange={(v) => set("isEarlierMemberOfPensionOnHigherWages", v)} />
            </div>
          </div>
        </div>
      ) : null}

      <div>
        <div className="flex items-center justify-between mb-3">
          <h4 className="text-xs font-black uppercase tracking-widest text-muted-foreground">Bank Accounts</h4>
          <AddMoreBtn label="Add Bank Account" onClick={addBank} />
        </div>
        {banks.length === 0 && <p className="text-sm text-muted-foreground italic">No bank accounts.</p>}
        {banks.map((bank, i) => (
          <CardRow key={i} index={i} onRemove={() => removeBank(i)}>
            <div className="sm:col-span-2">
              <FieldRow label="Account Holder">
                <Input
                  value={bank.accountHolderName ?? employee.name ?? ""}
                  onChange={(v) => updateBank(i, { accountHolderName: v })}
                />
              </FieldRow>
            </div>
            <FieldRow label="IFSC">
              <input
                type="text"
                value={bank.ifscCode ?? ""}
                onChange={(e) => {
                  const nextCode = e.target.value.toUpperCase();
                  updateBank(i, {
                    ifscCode: nextCode,
                    bankId: "",
                    bankName: "",
                    branchName: "",
                  });
                  if (nextCode.length === 11) {
                    void resolveIfsc(nextCode, i);
                  }
                }}
                onBlur={(e) => void resolveIfsc(e.target.value, i)}
                maxLength={11}
                placeholder="HDFC0004673"
                className="w-full h-9 rounded-md border border-border bg-background px-3 text-sm font-mono uppercase text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
              />
              {resolvingIfscIndex === i && (
                <p className="mt-1 text-xs text-muted-foreground">Looking up bank...</p>
              )}
              {ifscMessages[i] ? (
                <p className="mt-1 text-xs text-amber-600">{ifscMessages[i]}</p>
              ) : null}
            </FieldRow>
            <FieldRow label="Bank Name">
              <div className="flex h-9 items-center rounded-md border border-border bg-secondary/30 px-3 text-sm font-semibold text-foreground">
                {bank.bankName || "Enter IFSC to load"}
              </div>
            </FieldRow>
            <FieldRow label="Bank Account Number">
              <Input
                value={bank.accountNumber ?? ""}
                onChange={(v) => updateBank(i, { accountNumber: v.replace(/\D/g, "").slice(0, 30) })}
                placeholder="Account number"
              />
            </FieldRow>
            <FieldRow label="Bank Branch">
              <Input
                value={bank.branchName ?? ""}
                onChange={(v) => updateBank(i, { branchName: v })}
                placeholder="Branch name"
              />
            </FieldRow>
            <FieldRow label="Account Type">
              {accountTypeOptions.length ? (
                <MasterSelect
                  value={bank.accountTypeId ?? bank.accountType ?? ""}
                  onChange={(v) => {
                    const opt = accountTypeOptions.find((o) => o.value === v);
                    updateBank(i, { accountTypeId: v, accountType: opt?.label ?? "" });
                  }}
                  options={accountTypeOptions}
                  emptyLabel="Select Account Type"
                />
              ) : (
                <Select
                  value={bank.accountType ?? ""}
                  onChange={(v) => updateBank(i, { accountType: v })}
                  options={["Savings", "Current", "Salary", "NRE Account", "NRI"]}
                />
              )}
            </FieldRow>
            <FieldRow label="Payment Type">
              {paymentTypeOptions.length ? (
                <MasterSelect
                  value={bank.paymentTypeId ?? bank.paymentType ?? ""}
                  onChange={(v) => {
                    const opt = paymentTypeOptions.find((o) => o.value === v);
                    updateBank(i, { paymentTypeId: v, paymentType: opt?.label ?? "" });
                  }}
                  options={paymentTypeOptions}
                  emptyLabel="Select Payment Type"
                />
              ) : (
                <Select
                  value={bank.paymentType ?? ""}
                  onChange={(v) => updateBank(i, { paymentType: v })}
                  options={["Cheque", "Cash", "NEFT", "RTGS", "IMPS"]}
                />
              )}
            </FieldRow>
            <div className="sm:col-span-2">
              <Checkbox
                label="Primary Account"
                checked={bank.isPrimary ?? false}
                onChange={(v) => updateBank(i, { isPrimary: v })}
              />
            </div>
          </CardRow>
        ))}
      </div>

      {/* Mandatory proof upload */}
      <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-4 space-y-3">
        <div className="flex items-start gap-2">
          <div className="h-5 w-5 rounded-full bg-amber-500 flex items-center justify-center shrink-0 mt-0.5">
            <span className="text-white text-[10px] font-black">!</span>
          </div>
          <div>
            <p className="text-sm font-bold text-amber-800">Supporting Document Required</p>
            <p className="text-xs text-amber-700 mt-0.5">
              Any change to Bank, PF, ESI, UAN, LWF or statutory details requires an uploaded proof document before submission.
            </p>
          </div>
        </div>
        <FileUploadField
          label="Upload Supporting Proof (Bank Statement / Passbook / PF Statement)"
          file={supportingDoc}
          onChange={onSupportingDocChange}
          required
        />
      </div>
    </div>
  );
}

/* 8. PASSPORT & VISA ─────────────────────────────────────────────────────── */
function resolveMasterSelectValue(
  options: Array<{ value: string; label: string }>,
  current?: string,
): string {
  if (!current) return "";
  if (options.some((o) => o.value === current)) return current;
  const byLabel = options.find((o) => o.label.toLowerCase() === current.toLowerCase());
  return byLabel?.value ?? current;
}

function MasterSelect({
  value,
  onChange,
  options,
  emptyLabel = "— Select —",
}: {
  value: string;
  onChange: (v: string) => void;
  options: Array<{ value: string; label: string }>;
  emptyLabel?: string;
}) {
  return (
    <select
      value={resolveMasterSelectValue(options, value)}
      onChange={(e) => onChange(e.target.value)}
      className="w-full h-9 rounded-md border border-border bg-background px-2.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
    >
      <option value="">{emptyLabel}</option>
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}

function PassportForm({ employee, value, onChange }: { employee: Employee; value: any; onChange: (v: any) => void }) {
  const nationalityOptions = useMasterOptions("Nationality");
  const countryOptions = useMasterOptions("Country");
  const { options: passportCategoryOptions } = usePassportVisaMasterOptions("passport-categories");
  const { options: passportStatusOptions } = usePassportVisaMasterOptions("passport-statuses");
  const { options: visaTypeOptions } = usePassportVisaMasterOptions("visa-types");
  const { options: visaStatusOptions } = usePassportVisaMasterOptions("visa-statuses");
  const set = (key: string, v: string) => onChange({ ...value, [key]: v });
  const field = (key: keyof Employee) => (value[key] ?? employee[key] ?? "") as string;

  return (
    <div className="space-y-6">
      <div>
        <h4 className="text-xs font-black uppercase tracking-widest text-muted-foreground mb-3">Passport Details</h4>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FieldRow label="Passport Number"><Input value={field("passportNumber")} onChange={(v) => set("passportNumber", v)} /></FieldRow>
          <FieldRow label="Nationality">
            {nationalityOptions.length ? (
              <MasterSelect
                value={field("nationality")}
                onChange={(v) => set("nationality", v)}
                options={nationalityOptions}
                emptyLabel="Select Nationality"
              />
            ) : (
              <Input value={field("nationality")} onChange={(v) => set("nationality", v)} />
            )}
          </FieldRow>
          <div className="sm:col-span-2">
            <FieldRow label="Passport Holder Name">
              <Input value={field("passportHolderName")} onChange={(v) => set("passportHolderName", v)} />
            </FieldRow>
          </div>
          <FieldRow label="Place of Issue"><Input value={field("passportPlaceOfIssue")} onChange={(v) => set("passportPlaceOfIssue", v)} /></FieldRow>
          <FieldRow label="Country of Issue">
            {countryOptions.length ? (
              <MasterSelect
                value={field("passportCountryOfIssue")}
                onChange={(v) => set("passportCountryOfIssue", v)}
                options={countryOptions}
                emptyLabel="Select Country of Issue"
              />
            ) : (
              <Input value={field("passportCountryOfIssue")} onChange={(v) => set("passportCountryOfIssue", v)} />
            )}
          </FieldRow>
          <FieldRow label="Passport Category">
            <MasterSelect
              value={field("passportCategory")}
              onChange={(v) => set("passportCategory", v)}
              options={passportCategoryOptions}
              emptyLabel={
                passportCategoryOptions.length
                  ? "Select Category"
                  : "No categories configured in Masters"
              }
            />
          </FieldRow>
          <FieldRow label="Passport Status">
            <MasterSelect
              value={field("passportStatus")}
              onChange={(v) => set("passportStatus", v)}
              options={passportStatusOptions}
              emptyLabel={
                passportStatusOptions.length
                  ? "Select Status"
                  : "No statuses configured in Masters"
              }
            />
          </FieldRow>
          <FieldRow label="Issue Date"><Input type="date" value={field("passportIssueDate")} onChange={(v) => set("passportIssueDate", v)} /></FieldRow>
          <FieldRow label="Expiry Date"><Input type="date" value={field("passportExpiry")} onChange={(v) => set("passportExpiry", v)} /></FieldRow>
        </div>
      </div>
      <div>
        <h4 className="text-xs font-black uppercase tracking-widest text-muted-foreground mb-3">Visa Details</h4>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FieldRow label="Visa Country">
            {countryOptions.length ? (
              <MasterSelect
                value={field("visaCountry")}
                onChange={(v) => set("visaCountry", v)}
                options={countryOptions}
                emptyLabel="Select Visa Country"
              />
            ) : (
              <Input value={field("visaCountry")} onChange={(v) => set("visaCountry", v)} />
            )}
          </FieldRow>
          <FieldRow label="Visa Type">
            <MasterSelect
              value={field("visaType")}
              onChange={(v) => set("visaType", v)}
              options={visaTypeOptions}
              emptyLabel={
                visaTypeOptions.length ? "Select Visa Type" : "No visa types configured in Masters"
              }
            />
          </FieldRow>
          <FieldRow label="Visa Sponsor"><Input value={field("visaSponsor")} onChange={(v) => set("visaSponsor", v)} /></FieldRow>
          <FieldRow label="Visa Status">
            <MasterSelect
              value={field("visaStatus")}
              onChange={(v) => set("visaStatus", v)}
              options={visaStatusOptions}
              emptyLabel={
                visaStatusOptions.length ? "Select Status" : "No statuses configured in Masters"
              }
            />
          </FieldRow>
          <div className="sm:col-span-2">
            <FieldRow label="Visa Number">
              <Input value={field("visaNumber")} onChange={(v) => set("visaNumber", v)} />
            </FieldRow>
          </div>
          <FieldRow label="Visa Issue Date"><Input type="date" value={field("visaIssueDate")} onChange={(v) => set("visaIssueDate", v)} /></FieldRow>
          <FieldRow label="Visa Expiry"><Input type="date" value={field("visaExpiry")} onChange={(v) => set("visaExpiry", v)} /></FieldRow>
        </div>
      </div>
    </div>
  );
}

/* 9. EMPLOYEE DOCUMENTS ──────────────────────────────────────────────────── */
const DOC_KEYS = [
  { key: "panCard", label: "PAN Card" },
  { key: "aadhaarCard", label: "Aadhaar Card" },
  { key: "resume", label: "Resume / CV" },
  { key: "offerLetter", label: "Offer Letter" },
  { key: "joiningDocuments", label: "Joining Documents" },
  { key: "educationalCertificates", label: "Educational Certificates" },
  { key: "salarySlips", label: "Salary Slips" },
  { key: "experienceLetters", label: "Experience Letters" },
  { key: "passport", label: "Passport Copy" },
  { key: "visa", label: "Visa Copy" },
  { key: "taxDocuments", label: "Tax Documents" },
  { key: "insuranceDocuments", label: "Insurance Documents" },
  { key: "relievingLetter", label: "Relieving Letter" },
  { key: "appraisalLetters", label: "Appraisal Letters" },
  { key: "incrementLetters", label: "Increment Letters" },
];

function DocumentsForm({
  employee,
  value,
  onChange,
  addOnly = false,
}: {
  employee: Employee;
  value: any;
  onChange: (v: any) => void;
  addOnly?: boolean;
}) {
  const set = (key: string, f: UploadedFile | null) => {
    if (f) onChange({ ...value, [key]: { fileName: f.fileName, dataUrl: f.dataUrl, uploadedAt: f.uploadedAt } });
    else {
      const next = { ...value };
      delete next[key];
      onChange(next);
    }
  };
  const docKeys = addOnly
    ? DOC_KEYS.filter(({ key }) => !employee.employeeDocuments?.[key]?.fileName)
    : DOC_KEYS;
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      {docKeys.length === 0 ? (
        <p className="text-sm text-muted-foreground italic sm:col-span-2">All document types are already on file.</p>
      ) : (
        docKeys.map(({ key, label }) => {
          const existing = (value[key] ?? employee.employeeDocuments?.[key]) as any;
          return (
            <FileUploadField
              key={key}
              label={label}
              file={existing ? { fileName: existing.fileName ?? key, dataUrl: existing.dataUrl ?? "", uploadedAt: existing.uploadedAt ?? "" } : null}
              onChange={(f) => set(key, f)}
            />
          );
        })
      )}
    </div>
  );
}
/** Empty templates for adding new records (Submit Profile Changes). */
function buildAddNewValue(section: SelfSection): any {
  switch (section) {
    case "profile":
      return {
        firstName: "",
        middleName: "",
        lastName: "",
        dateOfBirth: "",
        actualDob: "",
        placeOfBirth: "",
        gender: "",
        maritalStatus: "",
        bloodGroup: "",
        nationality: "",
        religion: "",
        caste: "",
        casteCategory: "",
        fathersName: "",
        spouseName: "",
        identificationMark: "",
        isPhysicallyChallenged: false,
        isInternationalEmployee: false,
        languages: [
          { language: "", proficiency: "", canRead: false, canWrite: false, canSpeak: false },
        ],
        emergencyContact: {},
        medicalInfo: {},
        currentAddress: {},
        permanentAddress: {},
      };
    case "education":
      return [
        {
          qualification: "",
          specialization: "",
          institutionName: "",
          university: "",
          fromDate: "",
          toDate: "",
          percentageCgpa: "",
          grade: "",
        },
      ];
    case "family":
      return [
        {
          name: "",
          relationship: "",
          dob: "",
          gender: "",
          bloodGroup: "",
          phone: "",
          occupation: "",
          isDependent: false,
          isEmergencyContact: false,
        },
      ];
    case "nominee":
      return [
        {
          id: `nom-${Date.now()}`,
          nomineeName: "",
          nomineeEmail: "",
          relationship: "",
          dateOfBirth: "",
          contactNumber: "",
          address: "",
          nomineeType: "EPF",
          epfPercentage: "",
          epsPercentage: "",
          gratuityPercentage: "",
          customPercentage: "",
          isMinor: false,
          guardian: {},
        },
      ];
    case "insurance":
      return [
        {
          id: `ins-${Date.now()}`,
          insuranceProvider: "",
          policyNumber: "",
          coverageType: "",
          coverageAmount: "",
          validTill: "",
          dependentsCovered: "",
          documentFileName: "",
          documentDataUrl: "",
        },
      ];
    case "work":
      return [
        {
          id: `we-${Date.now()}`,
          companyName: "",
          jobTitle: "",
          employmentType: "",
          department: "",
          location: "",
          startDate: "",
          endDate: "",
          responsibilities: "",
          technologiesUsed: "",
          reasonForLeaving: "",
          experienceLetterFileName: "",
          experienceLetterDataUrl: "",
        },
      ];
    case "bank":
      return {
        bankAccounts: [
          {
            id: `ba-${Date.now()}`,
            accountHolderName: "",
            ifscCode: "",
            bankId: "",
            bankName: "",
            branchName: "",
            accountNumber: "",
            accountTypeId: "",
            accountType: "Savings",
            paymentTypeId: "",
            paymentType: "",
            isPrimary: false,
          },
        ],
      };
    case "passport":
      return {
        passportNumber: "",
        passportHolderName: "",
        passportIssueDate: "",
        passportPlaceOfIssue: "",
        passportCountryOfIssue: "",
        passportCategory: "",
        passportStatus: "",
        passportExpiry: "",
        visaNumber: "",
        visaType: "",
        visaIssueDate: "",
        visaExpiry: "",
        visaCountry: "",
        visaSponsor: "",
        visaStatus: "",
      };
    case "documents":
      return {};
    default:
      return {};
  }
}

/* ─── My Request Section ──────────────────────────────────────────────────── */

function portalFromRole(role?: string): EmployeePortal {
  if (role === "admin") return "admin";
  if (role === "manager") return "manager";
  return "employee";
}

/** Backend module code → inline-section editableSections ids used by section cards. */
const MODULE_TO_SECTION_IDS: Record<string, string[]> = {
  PROFILE: ["profile-personal", "profile-address", "profile-work", "profile-languages", "profile-medical"],
  PERSONAL: ["profile-personal"],
  EDUCATION: ["education-details"],
  FAMILY: ["family-details"],
  NOMINEE: ["nominee-details"],
  INSURANCE: ["insurance-details"],
  EXPERIENCE: ["work-experience"],
  LANGUAGE: ["profile-languages"],
  BANK: ["bank-pf-esi-details"],
  PASSPORT: ["passport-details", "visa-details"],
  DOCUMENT: ["employee-documents"],
};

const EMPLOYEE_PROFILE_SECTION_IDS = new Set(MODULE_TO_SECTION_IDS.PROFILE);

/** ESS self-fill sections — Work Details stays admin-managed. */
const ESS_SELF_FILL_PROFILE_SECTION_IDS = [
  "profile-personal",
  "profile-address",
  "profile-languages",
  "profile-medical",
] as const;

/** Status badge styling for the full backend status set. */
const workflowStatusMeta: Record<string, { label: string; cls: string }> = {
  PENDING: { label: "Pending", cls: "bg-amber-50 border-amber-200 text-amber-700" },
  UNDER_REVIEW: { label: "Under Review", cls: "bg-sky-50 border-sky-200 text-sky-700" },
  APPROVED: { label: "Approved", cls: "bg-emerald-50 border-emerald-200 text-emerald-700" },
  REJECTED: { label: "Rejected", cls: "bg-rose-50 border-rose-200 text-rose-700" },
  COMPLETED: { label: "Completed", cls: "bg-indigo-50 border-indigo-200 text-indigo-700" },
  CANCELLED: { label: "Cancelled", cls: "bg-slate-100 border-slate-200 text-slate-600" },
};

/** Whether a profile section already holds approved data (drives lock state). */
function essSectionHasData(section: SelfSection, employee: Employee): boolean {
  const len = (v: unknown) => (Array.isArray(v) ? v.length > 0 : false);
  switch (section) {
    case "education":
      return len((employee as any).education) || len((employee as any).educationDetails);
    case "family":
      return (
        len((employee as any).family) ||
        len((employee as any).familyMembers) ||
        len((employee as any).familyDetails)
      );
    case "nominee":
      return len((employee as any).nominees) || len((employee as any).nomineeDetails);
    case "work":
      return len((employee as any).workExperience) || len((employee as any).previousEmployment);
    case "bank":
      return len((employee as any).bankAccounts) || len((employee as any).bankAndStatutoryDetails);
    case "insurance":
      return (
        len((employee as any).insurance) ||
        len((employee as any).insurancePolicies) ||
        Boolean((employee as any).insuranceProvider)
      );
    case "passport":
      return Boolean((employee as any).passportNumber) || len((employee as any).passportVisa);
    case "documents":
      return Object.keys((employee as any).employeeDocuments ?? {}).length > 0;
    case "profile":
      return Boolean((employee as any).firstName || (employee as any).personalEmail);
    default:
      return false;
  }
}

const toText = (value: unknown): string => {
  if (value === true) return "Yes";
  if (value === false) return "No";
  if (value === null || value === undefined || value === "") return "";
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
};

const PERSON_NAME_REQUEST_LABELS = new Set([
  "First Name",
  "Middle Name",
  "Last Name",
  "Father's Name",
  "Spouse's Name",
  "Emergency Contact Name",
  "Nominee Name",
  "Guardian Name",
]);

const STRICT_SINGLE_NAME_REQUEST_LABELS = new Set([
  "First Name",
  "Middle Name",
  "Last Name",
]);

function sanitizeRequestFieldInput(value: string, label?: string) {
  return cleanRequestInputValue(value, label, "text");
}

const LIST_SECTIONS = new Set<ListSectionKey>(["education", "family", "nominee", "insurance", "work"]);

function MyRequestSection({
  employee,
  requestEmployeeIds,
  focusRequestSection = null,
  onFocusRequestSectionHandled,
}: {
  employee: Employee;
  requestEmployeeIds: string[];
  focusRequestSection?: MyRequestFocusSection | null;
  onFocusRequestSectionHandled?: () => void;
}) {
  const dispatch = useDispatch<AppDispatch>();
  const { user } = useAuth();
  const portal: EmployeePortal = "employee"; // Always use employee portal for ESS to avoid 404s on admin endpoints
  void RequestCard;
  const [tick, setTick] = useState(0); // force re-read from storage
  const [filter, setFilter] = useState<"ALL" | "PENDING" | "APPROVED" | "COMPLETED" | "REJECTED">("ALL");
  const [expandedBackendRequest, setExpandedBackendRequest] = useState<string | null>(null);
  const [activeSection, setActiveSection] = useState<SelfSection | "">("");
  const [formValue, setFormValue] = useState<any>(null);
  const [supportingDoc, setSupportingDoc] = useState<UploadedFile | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [editingDraftId, setEditingDraftId] = useState<string | null>(null);

  // ── Backend-driven two-phase workflow state ──────────────────────────────
  const [sectionAccess, setSectionAccess] = useState<SectionAccessMap>({});
  const [backendRequests, setBackendRequests] = useState<MyRequestItem[]>([]);
  const [requestSection, setRequestSection] = useState<SelfSection | "address">("profile");
  const [requestFieldKey, setRequestFieldKey] = useState("");
  const [requestedValue, setRequestedValue] = useState("");
  const [requestedEducationMasterId, setRequestedEducationMasterId] = useState("");
  const [requestedValueRejectedMessage, setRequestedValueRejectedMessage] = useState<string | null>(null);
  const [requestReason, setRequestReason] = useState("");
  const [requestReasonRejectedMessage, setRequestReasonRejectedMessage] = useState<string | null>(null);
  const [requestDocument, setRequestDocument] = useState<UploadedFile | null>(null);
  const [queuedFieldUpdates, setQueuedFieldUpdates] = useState<Array<{
    fieldKey: string;
    label: string;
    sectionLabel: string;
    module: string;
    description: string;
    newValueDisplay: string;
    requestData: Record<string, unknown>;
    linkedFields: string[];
  }>>([]);
  const [dependentStateValue, setDependentStateValue] = useState("");
  const [dependentCityValue, setDependentCityValue] = useState("");
  const [dependentInstitutionValue, setDependentInstitutionValue] = useState("");
  const [dependentInstitutionId, setDependentInstitutionId] = useState("");
  const [dependentStateOptions, setDependentStateOptions] = useState<BasicOption[]>([]);
  const [dependentCityOptions, setDependentCityOptions] = useState<BasicOption[]>([]);
  const [isSubmittingFieldRequest, setIsSubmittingFieldRequest] = useState(false);
  const [requestEmployee, setRequestEmployee] = useState(employee);
  const [sectionFieldsLoading, setSectionFieldsLoading] = useState(false);
  const requestGenderOptions = useMasterOptions("Gender");
  const requestMaritalStatusOptions = useMasterOptions("MaritalStatus");
  const requestBloodGroupOptions = useMasterOptions("BloodGroup");
  const requestNationalityOptions = useMasterOptions("Nationality");
  const requestReligionOptions = useMasterOptions("Religion");
  const requestCasteOptions = useMasterOptions("Caste");
  const requestCasteCategoryOptions = useMasterOptions("CasteCategory");
  const requestRelationOptions = useMasterOptions("Relation");
  const requestOccupationOptions = useMasterOptions("Occupation");
  const requestQualificationOptions = useMasterOptions("Qualification");
  const requestSpecializationOptions = useMasterOptions("EducationSpecialization");
  const requestInstitutionOptions = useMasterOptions("Institution");
  const requestUniversityOptions = useMasterOptions("University");
  const requestEmployeeTypeOptions = useMasterOptions("EmployeeType");
  const requestDepartmentOptions = useMasterOptions("Department");
  const requestInsuranceCompanyOptions = useMasterOptions("InsuranceCompany");
  const requestInsuranceTypeOptions = useMasterOptions("InsuranceType");
  const requestPolicyTypeOptions = useMasterOptions("PolicyType");
  const requestAccountTypeOptions = useMasterOptions("AccountType");
  const requestPaymentTypeOptions = useMasterOptions("PaymentType");
  const requestCountryOptions = useMasterOptions("Country");
  const { options: requestPassportCategoryOptions } = usePassportVisaMasterOptions("passport-categories");
  const { options: requestPassportStatusOptions } = usePassportVisaMasterOptions("passport-statuses");
  const { options: requestVisaTypeOptions } = usePassportVisaMasterOptions("visa-types");
  const { options: requestVisaStatusOptions } = usePassportVisaMasterOptions("visa-statuses");
  const [requestAddressChoices, setRequestAddressChoices] = useState<{
    countries: AddressChoiceApi[];
    states: AddressChoiceApi[];
    cities: AddressChoiceApi[];
  }>({ countries: [], states: [], cities: [] });

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const bundle = await loadAddressChoiceBundle([
          employee.currentAddress,
          employee.permanentAddress,
        ]);
        if (!cancelled) setRequestAddressChoices(bundle);
      } catch {
        if (!cancelled) setRequestAddressChoices({ countries: [], states: [], cities: [] });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [employee.currentAddress, employee.permanentAddress, employee.id]);

  useEffect(() => {
    setRequestEmployee(employee);
  }, [employee]);

  useEffect(() => {
    let cancelled = false;

    async function loadSectionData() {
      if (!employee?.id) return;
      setSectionFieldsLoading(true);
      try {
        let patch: Partial<Employee> = {};
        if (LIST_SECTIONS.has(requestSection as ListSectionKey)) {
          patch = await fetchListSection(portal, employee.id, requestSection as ListSectionKey);
        } else if (requestSection === "bank") {
          patch = await fetchBankStatutorySection(portal, employee.id);
        } else if (requestSection === "passport") {
          patch = await fetchPassportVisaSection(portal, employee.id);
        } else if (requestSection === "address") {
          const details = await getMyAddressDetails();
          patch = addressDetailsToEmployeePatch(employee, details);
        }
        if (!cancelled) {
          setRequestEmployee({ ...employee, ...patch });
        }
      } catch {
        if (!cancelled) setRequestEmployee(employee);
      } finally {
        if (!cancelled) setSectionFieldsLoading(false);
      }
    }

    loadSectionData();
    return () => {
      cancelled = true;
    };
  }, [requestSection, employee, portal]);

  const reloadWorkflow = useCallback(async () => {
    const [access, mine] = await Promise.all([fetchSectionAccess(), fetchMyRequests()]);
    setSectionAccess(access);
    setBackendRequests(mine.results);
  }, []);

  useEffect(() => {
    reloadWorkflow();
  }, [reloadWorkflow, tick]);

  const requestFields = useMemo(() => {
    if (requestSection === "address") return getAddressRequestFields(requestEmployee);
    return getProfileRequestFields(
      requestSection as Parameters<typeof getProfileRequestFields>[0],
      requestEmployee,
      DOC_KEYS,
    );
  }, [requestEmployee, requestSection]);

  const selectedRequestField = useMemo(
    () => requestFields.find((field) => field.key === requestFieldKey) ?? null,
    [requestFields, requestFieldKey],
  );

  const educationRowIndex = useMemo(() => {
    const match = selectedRequestField?.key.match(/^education_details\.(\d+)\./);
    return match ? Number(match[1]) : null;
  }, [selectedRequestField]);
  const educationDependency = selectedRequestField?.key.endsWith(".university") ?? false;
  const selectedEducationMaster = selectedRequestField?.key.endsWith(".university")
    ? "University" as const
    : selectedRequestField?.key.endsWith(".institutionName")
      ? "Institution" as const
      : null;
  const requestedUniversityId = educationDependency
    ? requestedEducationMasterId
    : educationRowIndex !== null
      ? String(
          requestEmployee.education?.[educationRowIndex]?.university_id
            ?? requestUniversityOptions.find(
              (option) => option.label === requestEmployee.education?.[educationRowIndex]?.university,
            )?.value
            ?? "",
        )
      : "";

  const selectedRequestOptions = useMemo((): BasicOption[] => {
    if (!selectedRequestField) return [];
    if (selectedRequestField.inputType === "date" || selectedRequestField.inputType === "boolean" || selectedRequestField.inputType === "textarea") {
      return [];
    }
    const key = selectedRequestField.key.toLowerCase();
    const label = baseRequestFieldLabel(selectedRequestField.label);
    if (requestFieldMatches(key, label, ["gender"], ["gender"])) return masterOptionsAsLabels(requestGenderOptions);
    if (requestFieldMatches(key, label, ["maritalstatus", "marital_status"], ["marital status"])) return masterOptionsAsLabels(requestMaritalStatusOptions);
    if (requestFieldMatches(key, label, ["bloodgroup", "blood_group"], ["blood group"])) return masterOptionsAsLabels(requestBloodGroupOptions);
    if (requestFieldMatches(key, label, ["nationality"], ["nationality"])) return masterOptionsAsLabels(requestNationalityOptions);
    if (requestFieldMatches(key, label, ["religion"], ["religion"])) return masterOptionsAsLabels(requestReligionOptions);
    if (requestFieldMatches(key, label, ["castecategory", "caste_category"], ["caste category"])) return masterOptionsAsLabels(requestCasteCategoryOptions);
    if (requestFieldMatches(key, label, ["caste"], ["caste"])) return masterOptionsAsLabels(requestCasteOptions);
    const isAddressField = key.startsWith("current_address.") || key.startsWith("permanent_address.") || label.startsWith("current ") || label.startsWith("permanent ");
    if (isAddressField && requestFieldMatches(key, label, ["city"], ["city"])) return addressChoicesAsLabels(requestAddressChoices.cities);
    if (isAddressField && requestFieldMatches(key, label, ["state"], ["state"])) return addressChoicesAsLabels(requestAddressChoices.states);
    if (isAddressField && requestFieldMatches(key, label, ["country"], ["country"])) return addressChoicesAsLabels(requestAddressChoices.countries);
    if (requestFieldMatches(key, label, ["relationship", "relation"], ["relationship", "dependents covered"])) return masterOptionsAsLabels(requestRelationOptions);
    if (requestFieldMatches(key, label, ["occupation"], ["occupation"])) return masterOptionsAsLabels(requestOccupationOptions);
    if (requestFieldMatches(key, label, ["qualification"], ["qualification"])) return masterOptionsAsLabels(requestQualificationOptions);
    if (requestFieldMatches(key, label, ["specialization"], ["specialization"])) return masterOptionsAsLabels(requestSpecializationOptions);
    if (requestFieldMatches(key, label, ["institution"], ["institution"])) return masterOptionsAsLabels(requestInstitutionOptions);
    if (requestFieldMatches(key, label, ["university"], ["university", "board"])) return masterOptionsAsLabels(requestUniversityOptions);
    if (requestFieldMatches(key, label, ["employmenttype", "employment_type"], ["employment type"])) return masterOptionsAsLabels(requestEmployeeTypeOptions);
    if (requestFieldMatches(key, label, ["department"], ["department"])) return masterOptionsAsLabels(requestDepartmentOptions);
    if (requestFieldMatches(key, label, ["insuranceprovider", "insurance_provider"], ["insurance provider"])) return masterOptionsAsLabels(requestInsuranceCompanyOptions);
    if (requestFieldMatches(key, label, ["coveragetype", "coverage_type"], ["coverage type"])) {
      const coverageOptions = requestInsuranceTypeOptions.length ? requestInsuranceTypeOptions : requestPolicyTypeOptions;
      return masterOptionsAsLabels(coverageOptions);
    }
    if (requestFieldMatches(key, label, ["accounttype", "account_type"], ["account type"])) return masterOptionsAsLabels(requestAccountTypeOptions);
    if (requestFieldMatches(key, label, ["paymenttype", "payment_type"], ["payment type"])) return masterOptionsAsLabels(requestPaymentTypeOptions);
    if (requestFieldMatches(key, label, ["passport_category"], ["passport category"])) return masterOptionsAsLabels(requestPassportCategoryOptions);
    if (requestFieldMatches(key, label, ["passport_status"], ["passport status"])) return masterOptionsAsLabels(requestPassportStatusOptions);
    if (requestFieldMatches(key, label, ["visa_type"], ["visa type"])) return masterOptionsAsLabels(requestVisaTypeOptions);
    if (requestFieldMatches(key, label, ["visa_status"], ["visa status"])) return masterOptionsAsLabels(requestVisaStatusOptions);
    if (requestFieldMatches(key, label, ["visa_country", "issue_country", "passportcountryofissue"], ["visa country", "country of issue", "issue country"])) {
      return masterOptionsAsLabels(requestCountryOptions);
    }
    if (requestFieldMatches(key, label, ["nomineetype"], ["nominee type"])) return staticOptionsAsLabels(["EPF", "EPS", "Gratuity", "Custom"]);
    return [];
  }, [
    selectedRequestField,
    requestGenderOptions,
    requestMaritalStatusOptions,
    requestBloodGroupOptions,
    requestNationalityOptions,
    requestReligionOptions,
    requestCasteOptions,
    requestCasteCategoryOptions,
    requestAddressChoices,
    requestRelationOptions,
    requestOccupationOptions,
    requestQualificationOptions,
    requestSpecializationOptions,
    requestInstitutionOptions,
    requestUniversityOptions,
    requestEmployeeTypeOptions,
    requestDepartmentOptions,
    requestInsuranceCompanyOptions,
    requestInsuranceTypeOptions,
    requestPolicyTypeOptions,
    requestAccountTypeOptions,
    requestPaymentTypeOptions,
    requestCountryOptions,
    requestPassportCategoryOptions,
    requestPassportStatusOptions,
    requestVisaTypeOptions,
    requestVisaStatusOptions,
  ]);

  const selectedRequestCurrentDisplay = useMemo(() => {
    const raw = selectedRequestField?.currentValue;
    const rawText = String(raw ?? "").trim();
    if (!rawText) return "";
    const option = selectedRequestOptions.find(
      (item) => item.value === rawText || item.valueId === rawText || item.label === rawText,
    );
    return option?.label ?? toText(raw);
  }, [selectedRequestField, selectedRequestOptions]);

  const addressDependency = useMemo<"country" | "state" | null>(() => {
    const key = selectedRequestField?.key.toLowerCase() ?? "";
    if (!key.startsWith("current_address.") && !key.startsWith("permanent_address.")) return null;
    if (key.endsWith(".country")) return "country";
    if (key.endsWith(".state")) return "state";
    return null;
  }, [selectedRequestField]);

  useEffect(() => {
    setDependentStateValue("");
    setDependentCityValue("");
    setDependentInstitutionValue("");
    setDependentInstitutionId("");
    setRequestedEducationMasterId("");
    setDependentStateOptions([]);
    setDependentCityOptions([]);
  }, [requestFieldKey]);

  useEffect(() => {
    setDependentInstitutionValue("");
    setDependentInstitutionId("");
  }, [requestedValue]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      if (!requestedValue || !addressDependency) {
        setDependentStateOptions([]);
        setDependentCityOptions([]);
        return;
      }
      if (addressDependency === "country") {
        const country = findAddressChoiceByLabel(requestAddressChoices.countries, requestedValue);
        if (!country) return;
        const states = await getAddressStateChoices(country.id);
        if (!cancelled) setDependentStateOptions(addressChoicesAsLabels(states));
        return;
      }
      const state = findAddressChoiceByLabel(requestAddressChoices.states, requestedValue);
      if (!state) return;
      const cities = await getAddressCityChoices(state.id);
      if (!cancelled) setDependentCityOptions(addressChoicesAsLabels(cities));
    })();
    return () => { cancelled = true; };
  }, [addressDependency, requestedValue, requestAddressChoices.countries, requestAddressChoices.states]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      if (addressDependency !== "country" || !dependentStateValue) return;
      const selected = dependentStateOptions.find((option) => option.value === dependentStateValue);
      if (!selected?.valueId) return;
      const cities = await getAddressCityChoices(Number(selected.valueId));
      if (!cancelled) setDependentCityOptions(addressChoicesAsLabels(cities));
    })();
    return () => { cancelled = true; };
  }, [addressDependency, dependentStateValue, dependentStateOptions]);

  useEffect(() => {
    const first = requestFields[0];
    setRequestFieldKey(first?.key ?? "");
    setRequestedValue("");
    setRequestedValueRejectedMessage(null);
  }, [requestFields]);

  const sectionStateFor = useCallback(
    (section: SelfSection) => {
      const module = SECTION_TO_MODULE[section];
      const entry = module ? sectionAccess[module] : undefined;
      const hasData = essSectionHasData(section, employee);
      if (entry?.change_status === "PENDING") return "CHANGE_PENDING" as const;
      if (entry?.edit_access_status === "PENDING") return "ACCESS_PENDING" as const;
      if (entry?.editable) return "EDITABLE" as const;
      if (!hasData) return "EMPTY" as const;
      return "LOCKED" as const;
    },
    [sectionAccess, employee],
  );

  const allRequests: ProfileChangeRequest[] = useMemo(() => {
    return getChangeRequests(requestEmployeeIds);
  }, [requestEmployeeIds, tick]);

  const pendingDrafts = useMemo(
    () =>
      allRequests.filter((request) => {
        if (request.status !== "draft") return false;
        return Object.values(sectionToStorageKey).includes(request.section);
      }),
    [allRequests],
  );

  const openSection = (section: SelfSection) => {
    if (!isAddNewRecordSection(section)) {
      dispatch(addNotification({
        type: "warning",
        message: "This section supports update requests only. Use Update Specific Details above.",
      }));
      return;
    }
    const state = sectionStateFor(section);
    if (state === "CHANGE_PENDING") {
      dispatch(addNotification({ type: "warning", message: "A change request for this section is already pending admin review." }));
      return;
    }
    setActiveSection(section);
    setSupportingDoc(null);
    setEditingDraftId(null);
    setFormValue(buildAddNewValue(section));
  };

  const closeForm = () => {
    setActiveSection("");
    setFormValue(null);
    setSupportingDoc(null);
    setEditingDraftId(null);
  };

  const addFieldChangeToRequest = async () => {
    if (!selectedRequestField) {
      dispatch(addNotification({ type: "warning", message: "Select a field to change." }));
      return;
    }
    if (!requestedValue.trim() && selectedRequestField.inputType !== "boolean") {
      dispatch(addNotification({ type: "warning", message: "Enter the new value." }));
      return;
    }
    if (selectedRequestField.inputType === "boolean" && requestedValue !== "true" && requestedValue !== "false") {
      dispatch(addNotification({ type: "warning", message: "Select the new value." }));
      return;
    }
    if (!requestReason.trim()) {
      dispatch(addNotification({ type: "warning", message: "Enter a remark/reason for this change." }));
      return;
    }
    const reasonError = getRemarkReasonError(requestReason);
    if (reasonError) {
      dispatch(addNotification({ type: "warning", message: reasonError }));
      return;
    }

    const value =
      selectedRequestField.inputType === "boolean"
        ? requestedValue === "true"
        : requestedValue.trim();
    const fieldValidationError = validateSpecificFieldValue(selectedRequestField, String(value));
    if (fieldValidationError) {
      dispatch(addNotification({ type: "warning", message: fieldValidationError }));
      return;
    }

    const selectedOption = selectedRequestOptions.find((option) => option.value === String(value));
    const currentRawText = String(selectedRequestField.currentValue ?? "").trim();
    const isSameValue =
      currentRawText === String(value).trim() ||
      selectedRequestCurrentDisplay === String(value).trim() ||
      (selectedOption?.valueId ? selectedOption.valueId === currentRawText : false) ||
      (requestedEducationMasterId ? requestedEducationMasterId === currentRawText : false);
    if (isSameValue) {
      dispatch(addNotification({ type: "warning", message: "New value must be different from the current value." }));
      return;
    }

    let requestData = selectedRequestField.buildData(
      String(value),
      selectedOption?.valueId || requestedEducationMasterId
        ? { valueId: selectedOption?.valueId ?? requestedEducationMasterId }
        : undefined,
    );
    const linkedFields: string[] = [];
    const linkedLabels: string[] = [];
    if (addressDependency) {
      if (!dependentCityValue || (addressDependency === "country" && !dependentStateValue)) {
        dispatch(addNotification({
          type: "warning",
          message: addressDependency === "country"
            ? "State depends on country, and city depends on state. Select a valid state and city."
            : "City depends on state. Select a city that belongs to the new state.",
        }));
        return;
      }
      const prefix = selectedRequestField.key.slice(0, selectedRequestField.key.lastIndexOf("."));
      const cityField = requestFields.find((field) => field.key === `${prefix}.city`);
      const cityOption = dependentCityOptions.find((option) => option.value === dependentCityValue);
      if (!cityField || !cityOption?.valueId) {
        dispatch(addNotification({ type: "warning", message: "Select a valid city for this location." }));
        return;
      }
      if (addressDependency === "country") {
        const stateField = requestFields.find((field) => field.key === `${prefix}.state`);
        const stateOption = dependentStateOptions.find((option) => option.value === dependentStateValue);
        if (!stateField || !stateOption?.valueId) {
          dispatch(addNotification({ type: "warning", message: "Select a valid state for this country." }));
          return;
        }
        requestData = mergeRequestPayloads(
          requestData,
          stateField.buildData(dependentStateValue, { valueId: stateOption.valueId }),
        );
        linkedFields.push(stateField.key);
        linkedLabels.push(`${stateField.label}: ${dependentStateValue}`);
      }
      requestData = mergeRequestPayloads(
        requestData,
        cityField.buildData(dependentCityValue, { valueId: cityOption.valueId }),
      );
      linkedFields.push(cityField.key);
      linkedLabels.push(`${cityField.label}: ${dependentCityValue}`);
    }
    if (educationDependency) {
      if (!dependentInstitutionValue) {
        dispatch(addNotification({
          type: "warning",
          message: "Institution depends on university. Select an institution that belongs to the new university.",
        }));
        return;
      }
      const prefix = selectedRequestField.key.slice(0, selectedRequestField.key.lastIndexOf("."));
      const institutionField = requestFields.find((field) => field.key === `${prefix}.institutionName`);
      if (!institutionField || !dependentInstitutionId) {
        dispatch(addNotification({ type: "warning", message: "Select a valid institution for this university." }));
        return;
      }
      const institutionData = institutionField.buildData(
        dependentInstitutionValue,
        { valueId: dependentInstitutionId },
      );
      const universityRows = Array.isArray(requestData.education_details)
        ? requestData.education_details.map((row) => ({ ...(row as Record<string, unknown>) }))
        : [];
      const institutionRows = Array.isArray(institutionData.education_details)
        ? institutionData.education_details as Array<Record<string, unknown>>
        : [];
      const rowIndex = educationRowIndex ?? -1;
      if (!universityRows[rowIndex] || !institutionRows[rowIndex]) {
        dispatch(addNotification({ type: "warning", message: "The selected education record could not be verified." }));
        return;
      }
      universityRows[rowIndex] = {
        ...universityRows[rowIndex],
        institution_id: institutionRows[rowIndex].institution_id,
        institution_name: institutionRows[rowIndex].institution_name,
      };
      requestData = { ...requestData, education_details: universityRows };
      linkedFields.push(institutionField.key);
      linkedLabels.push(`${institutionField.label}: ${dependentInstitutionValue}`);
    }
    const bankIfscMatch = selectedRequestField.key.match(/^bank\.(\d+)\.ifscCode$/);
    if (bankIfscMatch) {
      let bankMatch: Awaited<ReturnType<typeof lookupBankByIfsc>>;
      try {
        bankMatch = await lookupBankByIfsc(String(value));
      } catch {
        dispatch(addNotification({ type: "warning", message: "Could not verify this IFSC. Please try again." }));
        return;
      }
      if (!bankMatch?.name) {
        dispatch(addNotification({
          type: "warning",
          message: "No bank is mapped to this IFSC. Check the IFSC or contact HR before requesting the change.",
        }));
        return;
      }
      const accountIndex = Number(bankIfscMatch[1]);
      const bankAccounts = Array.isArray(requestData.bank_accounts)
        ? requestData.bank_accounts.map((row) => ({ ...(row as Record<string, unknown>) }))
        : [];
      if (!bankAccounts[accountIndex]) {
        dispatch(addNotification({ type: "warning", message: "The selected bank account could not be verified." }));
        return;
      }
      bankAccounts[accountIndex] = {
        ...bankAccounts[accountIndex],
        ifsc: String(value).toUpperCase(),
        bank: bankMatch.name,
        bank_id: bankMatch.id,
        branch_name: bankMatch.branch ?? "",
      };
      requestData = { ...requestData, bank_accounts: bankAccounts };
      const branchKey = `bank.${accountIndex}.branchName`;
      linkedFields.push(branchKey);
      linkedLabels.push(`Bank: ${bankMatch.name}`, `Branch: ${bankMatch.branch || "Not provided in bank master"}`);
    }
    if (requestDocument) requestData = { ...requestData, supporting_document: requestDocument };

    const requestedKeys = new Set([selectedRequestField.key, ...linkedFields]);
    const conflicts = queuedFieldUpdates.some((item) =>
      [item.fieldKey, ...item.linkedFields].some((key) => requestedKeys.has(key)),
    );
    if (conflicts) {
      dispatch(addNotification({ type: "warning", message: "This field is already included in the request." }));
      return;
    }

    const requestValidationError = validateSpecificRequestPayload(selectedRequestField.module, requestData);
    if (requestValidationError) {
      dispatch(addNotification({ type: "warning", message: requestValidationError }));
      return;
    }
    const sectionLabel = requestSection === "address"
      ? "Address Details"
      : menuItems.find((item) => item.id === requestSection)?.label ?? "Profile";
    setQueuedFieldUpdates((items) => [...items, {
      fieldKey: selectedRequestField.key,
      label: selectedRequestField.label,
      sectionLabel,
      module: selectedRequestField.module,
      description: `${selectedRequestField.label}: ${requestReason.trim()}`,
      newValueDisplay: [String(value), ...linkedLabels].join(" • "),
      requestData,
      linkedFields,
    }]);
    setRequestedValue("");
    setDependentStateValue("");
    setDependentCityValue("");
    setDependentInstitutionValue("");
    setDependentInstitutionId("");
    setRequestedEducationMasterId("");
    setRequestReason("");
    setRequestReasonRejectedMessage(null);
    setRequestDocument(null);
    dispatch(addNotification({ type: "info", message: "Field added. Add more changes or submit the request." }));
  };

  const submitQueuedFieldUpdates = async () => {
    if (!queuedFieldUpdates.length || isSubmittingFieldRequest) return;
    setIsSubmittingFieldRequest(true);
    try {
      const response = await submitFieldUpdateBatch(queuedFieldUpdates.map((item) => ({
        module: item.module,
        description: item.description,
        request_data: item.requestData,
        action: "UPDATE",
        field_key: item.fieldKey,
        linked_fields: item.linkedFields,
      })));
      if (!response.ok) {
        dispatch(addNotification({ type: "error", message: response.detail ?? "Could not submit field updates." }));
        return;
      }
      dispatch(addNotification({
        type: "success",
        message: `${queuedFieldUpdates.length} field update request${queuedFieldUpdates.length === 1 ? "" : "s"} submitted.`,
      }));
      setQueuedFieldUpdates([]);
      await reloadWorkflow();
    } finally {
      setIsSubmittingFieldRequest(false);
    }
  };

  const handleSaveDraft = async () => {
    if (!activeSection) return;
    const sectionKey = sectionToStorageKey[activeSection];
    if (!sectionKey) return;
    const validationError = validateAddNewRecordDraft(sectionKey, employee, formValue, supportingDoc);
    if (validationError) {
      dispatch(addNotification({ type: "warning", message: validationError }));
      return;
    }
    setIsSaving(true);
    try {
      saveDraftChangeRequest({
        employeeId: employee.id,
        section: sectionKey,
        newValue: formValue,
        supportingDoc: supportingDoc ?? undefined,
        draftId: editingDraftId ?? undefined,
        replaceExistingDraft: Boolean(editingDraftId),
      });
      dispatch(addNotification({
        type: "info",
        message: "Draft saved. Use “Submit All Saved Records” when you are ready to send for admin approval.",
      }));
      setTick((t) => t + 1);
      closeForm();
    } catch (err: any) {
      dispatch(addNotification({ type: "error", message: err?.message ?? "Failed to save draft." }));
    } finally {
      setIsSaving(false);
    }
  };

  const handleSubmitAllDrafts = async () => {
    if (activeSection && formValue !== null) {
      dispatch(addNotification({
        type: "warning",
        message: "Save or cancel the open form before submitting all saved records.",
      }));
      return;
    }
    if (!pendingDrafts.length) {
      dispatch(addNotification({
        type: "warning",
        message: "No saved drafts. Add a record, click “Save Draft”, then submit all at once.",
      }));
      return;
    }

    setIsSubmitting(true);
    const failures: string[] = [];
    let successCount = 0;

    try {
      for (const draft of pendingDrafts) {
        try {
          await submitNewRecordDraft(
            portal,
            employee,
            draft.section,
            draft.changes.newValue,
            draft.supportingDoc,
          );
          deleteDraftChangeRequest(draft.id);
          successCount += 1;
        } catch (err: unknown) {
          const message = err instanceof Error ? err.message : "Submission failed.";
          failures.push(`${draft.section_label}: ${message}`);
        }
      }

      await reloadWorkflow();
      setTick((t) => t + 1);

      if (successCount > 0) {
        dispatch(addNotification({
          type: "success",
          message: `${successCount} record request${successCount === 1 ? "" : "s"} sent for admin approval.`,
        }));
      }
      if (failures.length) {
        dispatch(addNotification({
          type: "error",
          message: failures.join(" • "),
        }));
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const renderForm = () => {
    if (!activeSection || formValue === null) return null;
    switch (activeSection) {
      case "profile": return <ProfileForm employee={employee} value={formValue} onChange={setFormValue} />;
      case "education": return <EducationForm employee={employee} value={formValue} onChange={setFormValue} />;
      case "family": return <FamilyForm employee={employee} value={formValue} onChange={setFormValue} />;
      case "nominee": return <NomineeForm employee={employee} value={formValue} onChange={setFormValue} />;
      case "insurance": return <InsuranceForm employee={employee} value={formValue} onChange={setFormValue} />;
      case "work": return <WorkExperienceForm employee={employee} value={formValue} onChange={setFormValue} />;
      case "bank": return <BankForm employee={employee} value={formValue} onChange={setFormValue} supportingDoc={supportingDoc} onSupportingDocChange={setSupportingDoc} addOnly />;
      case "passport": return <PassportForm employee={employee} value={formValue} onChange={setFormValue} />;
      case "documents": return <DocumentsForm employee={employee} value={formValue} onChange={setFormValue} addOnly />;
      default: return null;
    }
  };

  useEffect(() => {
    if (!focusRequestSection) return;
    if (focusRequestSection === "address") {
      setRequestSection("address");
      setActiveSection("");
      setFormValue(null);
    } else if (isAddNewRecordSection(focusRequestSection)) {
      openSection(focusRequestSection);
    } else {
      setRequestSection(focusRequestSection);
      setActiveSection("");
      setFormValue(null);
    }
    onFocusRequestSectionHandled?.();
  }, [focusRequestSection, onFocusRequestSectionHandled]);

  useEffect(() => {
    const pending = (window as any).__ess_open_request_for as SelfSection | undefined;
    if (pending) {
      try { delete (window as any).__ess_open_request_for; } catch { (window as any).__ess_open_request_for = undefined; }
      if (isAddNewRecordSection(pending)) {
        openSection(pending);
      } else if (pending === "profile") {
        setRequestSection("profile");
      }
    }
  }, []);

  const sectionLabel = activeSection
    ? MY_REQUEST_SECTION_ITEMS.find((m) => m.id === activeSection)?.label
    : "";

  return (
    <div className="space-y-6 pb-16">
      {/* Header */}
      <div>
        <h2 className="text-xl font-bold text-foreground">My Request</h2>
        <p className="text-sm text-muted-foreground mt-0.5">Submit and track profile update requests for admin approval.</p>
      </div>

      {/* Stats — backend two-phase workflow statuses */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        {([
          ["Total", backendRequests.length, ""],
          ["Pending", backendRequests.filter((r) => r.status === "PENDING" || r.status === "UNDER_REVIEW").length, "text-amber-600"],
          ["Approved", backendRequests.filter((r) => r.status === "APPROVED").length, "text-emerald-600"],
          ["Completed", backendRequests.filter((r) => r.status === "COMPLETED").length, "text-indigo-600"],
          ["Rejected", backendRequests.filter((r) => r.status === "REJECTED").length, "text-rose-600"],
        ] as const).map(([label, value, cls]) => (
          <div key={label} className="rounded-xl border border-border bg-card p-4">
            <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">{label}</p>
            <p className={`mt-1 text-2xl font-black text-foreground ${cls}`}>{value}</p>
          </div>
        ))}
      </div>

      {/* Update Specific Details — field-level edits via dropdown */}
      {!activeSection && (
        <div className="relative overflow-visible rounded-2xl border border-border bg-card shadow-sm">
          <div className="border-l-4 border-l-indigo-500 border-b border-border bg-gradient-to-r from-indigo-500/[0.06] to-transparent px-5 py-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-3 min-w-0">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-indigo-500/10 text-indigo-600 ring-1 ring-indigo-500/15">
                  <ClipboardList className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-base font-bold text-indigo-700">Update Specific Details</h3>
                  <p className="text-xs text-muted-foreground mt-1 max-w-2xl leading-relaxed">
                    Add one or more existing-field changes, then submit them together. Admin can review each independent change separately.
                  </p>
                </div>
              </div>
              <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-border bg-background px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                <Lock className="h-3 w-3" />
                Profile locked
              </span>
            </div>
          </div>

          <div className="grid gap-6 p-5 lg:grid-cols-[1fr_300px] lg:items-start">
            <div className="space-y-5 min-w-0">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FieldRow label="Section">
                  <select
                    value={requestSection}
                    onChange={(event) => setRequestSection(event.target.value as SelfSection | "address")}
                    className="h-10 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-indigo-500/25"
                  >
                    <option value="profile">Employee Profile</option>
                    <option value="address">Address Details</option>
                    <option value="education">Education Details</option>
                    <option value="family">Family Details</option>
                    <option value="work">Work Experience</option>
                    <option value="nominee">Nominee Details</option>
                    <option value="insurance">Insurance Details</option>
                    <option value="bank">Bank / PF / ESI</option>
                    <option value="passport">Passport & Visa</option>
                    <option value="documents">Employee Documents</option>
                  </select>
                </FieldRow>

                <FieldRow label="Field">
                  <select
                    value={requestFieldKey}
                    onChange={(event) => {
                      setRequestFieldKey(event.target.value);
                      setRequestedValue("");
                      setRequestedValueRejectedMessage(null);
                    }}
                    disabled={sectionFieldsLoading || !requestFields.length}
                    className="h-10 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-indigo-500/25 disabled:opacity-60"
                  >
                    {sectionFieldsLoading ? (
                      <option value="">Loading fields…</option>
                    ) : requestFields.length === 0 ? (
                      <option value="">
                        No saved records in this section — use Add New Record below
                      </option>
                    ) : (
                      requestFields.map((field) => (
                        <option key={field.key} value={field.key}>
                          {field.label}
                        </option>
                      ))
                    )}
                  </select>
                </FieldRow>

                <FieldRow label="Current Value">
                  <div className="flex min-h-10 items-center rounded-lg border border-border bg-muted/40 px-3 text-sm font-medium text-muted-foreground">
                    <span className="truncate">{selectedRequestField ? selectedRequestCurrentDisplay || "Not available" : "No field selected"}</span>
                  </div>
                </FieldRow>

                <FieldRow label="New Value">
                  {selectedRequestField?.inputType === "textarea" ? (
                    <>
                      <textarea
                        value={requestedValue}
                        onChange={(event) => {
                          const cleaned = cleanRequestInputValue(event.target.value, selectedRequestField?.label, "textarea");
                          setRequestedValueRejectedMessage(cleaned !== event.target.value ? getRequestInputMessage(selectedRequestField?.label, "textarea") : null);
                          setRequestedValue(cleaned);
                        }}
                        maxLength={getRequestInputRule(selectedRequestField?.label, "textarea").maxLength}
                        rows={3}
                        className={`w-full resize-none rounded-lg border bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 ${
                          getRequestInputError(selectedRequestField?.label, "textarea", requestedValue)
                            || requestedValueRejectedMessage
                            ? "border-rose-500 focus:ring-rose-500/25 hrms-field-error-input"
                            : requestedValue.trim()
                              ? "border-emerald-500 focus:ring-emerald-500/25"
                              : "border-border focus:ring-indigo-500/25"
                        }`}
                      />
                      {getRequestInputError(selectedRequestField?.label, "textarea", requestedValue) || requestedValueRejectedMessage ? (
                        <p className="text-xs text-rose-600">
                          {getRequestInputError(selectedRequestField?.label, "textarea", requestedValue) ?? requestedValueRejectedMessage}
                        </p>
                      ) : null}
                    </>
                  ) : selectedRequestField?.inputType === "boolean" ? (
                    <select
                      value={requestedValue}
                      onChange={(event) => setRequestedValue(event.target.value)}
                      className="h-10 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-indigo-500/25"
                    >
                      <option value="">Select value</option>
                      <option value="true">Yes</option>
                      <option value="false">No</option>
                    </select>
                  ) : selectedEducationMaster ? (
                    <EducationMasterSearchSelect
                      key={selectedRequestField?.key}
                      label={selectedEducationMaster === "University" ? "University / Board" : "Institution Name"}
                      masterName={selectedEducationMaster}
                      value={requestedEducationMasterId}
                      selectedLabel={requestedValue}
                      extraParams={selectedEducationMaster === "Institution" && requestedUniversityId
                        ? { university_id: requestedUniversityId }
                        : undefined}
                      searchPlaceholder={selectedEducationMaster === "University"
                        ? "Search university / board..."
                        : requestedUniversityId
                          ? "Search institutions in current university..."
                          : "Search institution name..."}
                      hideLabel
                      forceDropdownBelow
                      onSelect={(id, label) => {
                        setRequestedEducationMasterId(id);
                        setRequestedValue(label);
                        setRequestedValueRejectedMessage(null);
                      }}
                    />
                  ) : selectedRequestOptions.length ? (
                    <select
                      value={requestedValue}
                      onChange={(event) => {
                        setRequestedValue(event.target.value);
                        setRequestedValueRejectedMessage(null);
                      }}
                      className={`h-10 w-full rounded-lg border bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 ${
                        requestedValue
                          ? "border-emerald-500 focus:ring-emerald-500/25"
                          : "border-border focus:ring-indigo-500/25"
                      }`}
                    >
                      <option value="">Select value</option>
                      {selectedRequestOptions.map((option) => (
                        <option key={option.value} value={option.value} disabled={option.disabled}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <>
                      <input
                        type={selectedRequestField?.inputType ?? "text"}
                        value={requestedValue}
                        onChange={(event) => {
                          const cleaned = sanitizeRequestFieldInput(event.target.value, selectedRequestField?.label);
                          setRequestedValueRejectedMessage(cleaned !== event.target.value ? getRequestInputMessage(selectedRequestField?.label, selectedRequestField?.inputType ?? "text") : null);
                          setRequestedValue(cleaned);
                        }}
                        maxLength={getRequestInputRule(selectedRequestField?.label, selectedRequestField?.inputType ?? "text").maxLength}
                        inputMode={getRequestInputRule(selectedRequestField?.label, selectedRequestField?.inputType ?? "text").inputMode}
                        className={`h-10 w-full rounded-lg border bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 ${
                          getRequestInputError(selectedRequestField?.label, selectedRequestField?.inputType ?? "text", requestedValue)
                            || requestedValueRejectedMessage
                            ? "border-rose-500 focus:ring-rose-500/25 hrms-field-error-input"
                            : requestedValue.trim()
                              ? "border-emerald-500 focus:ring-emerald-500/25"
                              : "border-border focus:ring-indigo-500/25"
                        }`}
                      />
                      {getRequestInputError(selectedRequestField?.label, selectedRequestField?.inputType ?? "text", requestedValue) || requestedValueRejectedMessage ? (
                        <p className="text-xs text-rose-600">
                          {getRequestInputError(selectedRequestField?.label, selectedRequestField?.inputType ?? "text", requestedValue) ?? requestedValueRejectedMessage}
                        </p>
                      ) : null}
                    </>
                  )}
                </FieldRow>
              </div>

              {addressDependency ? (
                <div className="rounded-xl border border-amber-300/70 bg-amber-50/60 p-4 dark:bg-amber-950/15">
                  <p className="mb-3 text-xs font-semibold text-amber-800 dark:text-amber-300">
                    {addressDependency === "country"
                      ? "State depends on country, and city depends on state. Select both for the new country."
                      : "City depends on state. Select a city that belongs to the new state before adding this change."}
                  </p>
                  <div className="grid gap-4 sm:grid-cols-2">
                    {addressDependency === "country" ? (
                      <FieldRow label="New State (Required)">
                        <select
                          value={dependentStateValue}
                          onChange={(event) => {
                            setDependentStateValue(event.target.value);
                            setDependentCityValue("");
                          }}
                          className="h-10 w-full rounded-lg border border-border bg-background px-3 text-sm"
                        >
                          <option value="">Select state</option>
                          {dependentStateOptions.map((option) => <option key={option.valueId ?? option.value} value={option.value}>{option.label}</option>)}
                        </select>
                      </FieldRow>
                    ) : null}
                    <FieldRow label="New City (Required)">
                      <select
                        value={dependentCityValue}
                        onChange={(event) => setDependentCityValue(event.target.value)}
                        disabled={addressDependency === "country" && !dependentStateValue}
                        className="h-10 w-full rounded-lg border border-border bg-background px-3 text-sm disabled:opacity-60"
                      >
                        <option value="">Select city</option>
                        {dependentCityOptions.map((option) => <option key={option.valueId ?? option.value} value={option.value}>{option.label}</option>)}
                      </select>
                    </FieldRow>
                  </div>
                </div>
              ) : null}

              {educationDependency ? (
                <div className="relative z-30 overflow-visible rounded-xl border border-amber-300/70 bg-amber-50/60 p-4 dark:bg-amber-950/15">
                  <p className="mb-3 text-xs font-semibold text-amber-800 dark:text-amber-300">
                    Institution depends on University. Select an institution belonging to the new university before adding this change.
                  </p>
                  <FieldRow label="New Institution (Required)">
                    <EducationMasterSearchSelect
                      label="Institution"
                      masterName="Institution"
                      value={dependentInstitutionId}
                      selectedLabel={dependentInstitutionValue}
                      extraParams={{ university_id: requestedUniversityId }}
                      searchPlaceholder="Search institutions in selected university..."
                      hideLabel
                      inlineDropdown
                      onSelect={(id, label) => {
                        setDependentInstitutionId(id);
                        setDependentInstitutionValue(label);
                      }}
                    />
                  </FieldRow>
                </div>
              ) : null}

              <div className="relative z-0 rounded-xl border border-border bg-muted/20 p-4">
                <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-3">
                  Supporting Information
                </p>
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <FieldRow label="Remark/Reason">
                    <>
                      <textarea
                        value={requestReason}
                        onChange={(event) => {
                          const cleaned = sanitizeRemarkReasonInput(event.target.value);
                          setRequestReasonRejectedMessage(cleaned !== event.target.value ? REMARK_REASON_RULE : null);
                          setRequestReason(cleaned);
                        }}
                        maxLength={500}
                        rows={4}
                        placeholder="Explain why this update is needed..."
                        className={`w-full resize-none rounded-lg border bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 ${
                          getRemarkReasonError(requestReason) || requestReasonRejectedMessage
                            ? "border-rose-500 focus:ring-rose-500/25 hrms-field-error-input"
                            : requestReason.trim()
                              ? "border-emerald-500 focus:ring-emerald-500/25"
                              : "border-border focus:ring-indigo-500/25"
                        }`}
                      />
                      {getRemarkReasonError(requestReason) || requestReasonRejectedMessage ? (
                        <p className="text-xs text-rose-600">
                          {getRemarkReasonError(requestReason) ?? requestReasonRejectedMessage}
                        </p>
                      ) : null}
                    </>
                  </FieldRow>
                  <FileUploadField
                    label="Valid Document (Optional)"
                    file={requestDocument}
                    onChange={setRequestDocument}
                  />
                </div>
              </div>
            </div>

            <aside className="flex min-h-[320px] flex-col rounded-xl border border-border bg-muted/25 p-4 lg:sticky lg:top-4">
              <div className="flex items-center gap-2 border-b border-border pb-3">
                <Send className="h-4 w-4 text-indigo-600" />
                <p className="text-sm font-bold text-foreground">Request Preview</p>
              </div>
              <dl className="mt-4 flex-1 space-y-3 text-xs">
                {([
                  ["Section", requestSection === "address" ? "Address Details" : menuItems.find((item) => item.id === requestSection)?.label ?? "—"],
                  ["Field", selectedRequestField?.label ?? "—"],
                  ["New Value", requestedValue.trim() || "—"],
                  ["Remark", requestReason.trim() ? "Added" : "Required"],
                  ["Document", requestDocument?.fileName ?? "Optional"],
                ] as const).map(([label, val]) => (
                  <div key={label} className="flex flex-col gap-0.5 sm:flex-row sm:items-start sm:justify-between sm:gap-3">
                    <dt className="shrink-0 font-medium text-muted-foreground">{label}</dt>
                    <dd className={`font-semibold text-foreground sm:text-right break-words ${label === "Remark" && !requestReason.trim() ? "text-amber-600" : ""}`}>
                      {val}
                    </dd>
                  </div>
                ))}
              </dl>
              <button
                type="button"
                onClick={addFieldChangeToRequest}
                disabled={isSubmittingFieldRequest || sectionFieldsLoading}
                className="mt-4 inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg border border-indigo-500 bg-background px-5 text-xs font-bold text-indigo-700 transition-colors hover:bg-indigo-50 disabled:opacity-50"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Field to Request
              </button>
              {queuedFieldUpdates.length ? (
                <div className="mt-4 border-t border-border pt-4">
                  <p className="mb-2 text-xs font-bold text-foreground">Added changes ({queuedFieldUpdates.length})</p>
                  <ul className="max-h-48 space-y-2 overflow-y-auto">
                    {queuedFieldUpdates.map((item) => (
                      <li key={item.fieldKey} className="rounded-lg border border-border bg-background p-2 text-[11px]">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="font-bold text-foreground">{item.label}</p>
                            <p className="break-words text-muted-foreground">{item.newValueDisplay}</p>
                          </div>
                          <button
                            type="button"
                            aria-label={`Remove ${item.label}`}
                            onClick={() => setQueuedFieldUpdates((items) => items.filter((entry) => entry.fieldKey !== item.fieldKey))}
                            className="text-rose-600"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                  <button
                    type="button"
                    onClick={submitQueuedFieldUpdates}
                    disabled={isSubmittingFieldRequest}
                    className="mt-3 inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-foreground px-5 text-xs font-bold text-primary-foreground disabled:opacity-50"
                  >
                    <Send className="h-3.5 w-3.5" />
                    {isSubmittingFieldRequest ? "Submitting..." : `Submit All Field Updates (${queuedFieldUpdates.length})`}
                  </button>
                </div>
              ) : null}
            </aside>
          </div>
        </div>
      )}

      {/* Add New Record — add new profile records */}
      {!activeSection && (
        <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
          <div className="border-l-4 border-l-emerald-500 border-b border-border bg-gradient-to-r from-emerald-500/[0.06] to-transparent px-5 py-4">
            <div className="flex items-start gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 ring-1 ring-emerald-500/15">
                <Plus className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <h3 className="text-base font-bold text-emerald-700">Add New Record</h3>
                <p className="text-xs text-muted-foreground mt-1 max-w-2xl leading-relaxed">
                  Add new records section by section, click <span className="font-semibold">Save Draft</span> for each, then use <span className="font-semibold text-emerald-700">Submit All Saved Records</span> once to send everything to admin. To update an existing value, use <span className="font-semibold text-indigo-600">Update Specific Details</span> above.
                </p>
              </div>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3 p-5 sm:grid-cols-3 lg:grid-cols-4">
            {ADD_NEW_RECORD_SECTION_ITEMS.map((item) => {
              const state = sectionStateFor(item.id);
              if (state === "CHANGE_PENDING") return null;
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => openSection(item.id)}
                  className="group flex flex-col items-center gap-2.5 rounded-xl border border-border bg-card p-4 text-center transition-all hover:border-emerald-500/30 hover:bg-emerald-500/[0.04] hover:shadow-sm"
                >
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 ring-1 ring-emerald-500/15 transition-colors group-hover:bg-emerald-500/15">
                    <Icon className="h-4 w-4" />
                  </span>
                  <span className="text-[11px] font-bold leading-snug text-foreground">{item.label}</span>
                  <span className="text-[10px] font-semibold text-emerald-600 opacity-0 transition-opacity group-hover:opacity-100">
                    + Add new
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Saved drafts — single submit for all new records */}
      {!activeSection && (
        <div className="rounded-xl border border-border bg-card overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-secondary/20 px-5 py-4">
            <div>
              <p className="text-sm font-bold text-foreground">Saved Drafts</p>
              <p className="text-[11px] text-muted-foreground mt-0.5">
                {pendingDrafts.length
                  ? `${pendingDrafts.length} section${pendingDrafts.length === 1 ? "" : "s"} ready to submit for admin approval.`
                  : "No drafts yet. Open a section above, fill details, and click Save Draft."}
              </p>
            </div>
            <button
              type="button"
              onClick={handleSubmitAllDrafts}
              disabled={isSubmitting || pendingDrafts.length === 0}
              className="inline-flex items-center gap-2 h-10 rounded-lg bg-foreground text-primary-foreground px-5 text-xs font-bold hover:opacity-90 transition-opacity disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Send className="h-3.5 w-3.5" />
              {isSubmitting
                ? "Submitting..."
                : `Submit All Saved Records${pendingDrafts.length ? ` (${pendingDrafts.length})` : ""}`}
            </button>
          </div>
          {pendingDrafts.length > 0 && (
            <ul className="divide-y divide-border px-5 py-2">
              {pendingDrafts.map((draft) => (
                <li key={draft.id} className="flex items-center justify-between gap-3 py-2.5 text-xs">
                  <span className="font-semibold text-foreground">{draft.section_label}</span>
                  <span className="text-muted-foreground">
                    Saved {new Date(draft.created_at).toLocaleString("en-IN")}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* Edit Form */}
      {activeSection && formValue !== null && (
        <div className="rounded-xl border border-border bg-card overflow-hidden">
          {/* Form header */}
          <div className="flex items-center justify-between px-5 py-4 border-b border-border bg-secondary/20">
            <div className="flex items-center gap-3">
              <div className="h-8 w-8 rounded-lg bg-foreground flex items-center justify-center">
                <Edit2 className="h-4 w-4 text-primary-foreground" />
              </div>
              <div>
                <p className="text-sm font-bold text-foreground">Add New: {sectionLabel}</p>
                <p className="text-[10px] text-muted-foreground font-medium">Fill in the new record, then click Save Draft. Submit all drafts together from the panel below.</p>
                {editingDraftId && (
                  <p className="text-[10px] text-muted-foreground font-medium">Editing saved draft — save again to update it.</p>
                )}
              </div>
            </div>
            <button onClick={closeForm} className="h-8 w-8 flex items-center justify-center rounded-lg text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors">
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Form body */}
          <div className="p-5">
            {renderForm()}
          </div>

          {/* Form actions */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-5 py-4 bg-secondary/10">
            <p className="text-[11px] text-muted-foreground max-w-md">
              Save this section as a draft, then add more sections if needed. Use <span className="font-semibold text-foreground">Submit All Saved Records</span> below to send every draft to admin in one go.
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={closeForm}
                className="h-10 rounded-lg border border-border px-4 text-xs font-bold text-muted-foreground hover:bg-secondary transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveDraft}
                disabled={isSaving}
                className="inline-flex items-center gap-2 h-10 rounded-lg bg-emerald-600 text-white px-5 text-xs font-bold hover:bg-emerald-700 transition-colors disabled:opacity-50"
              >
                <Check className="h-3.5 w-3.5" />
                {isSaving ? "Saving..." : "Save Draft"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Requests list — backend two-phase workflow */}
      <div className="space-y-3">
        <div className="flex flex-wrap gap-2">
          {(["ALL", "PENDING", "APPROVED", "COMPLETED", "REJECTED"] as const).map((f) => {
            const count =
              f === "ALL"
                ? backendRequests.length
                : f === "PENDING"
                  ? backendRequests.filter((r) => r.status === "PENDING" || r.status === "UNDER_REVIEW").length
                  : backendRequests.filter((r) => r.status === f).length;
            return (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`h-8 rounded-lg border px-4 text-xs font-bold capitalize transition-colors ${filter === f
                  ? "border-foreground bg-foreground text-primary-foreground"
                  : "border-border bg-card text-muted-foreground hover:bg-secondary hover:text-foreground"
                  }`}
              >
                {f.toLowerCase()} ({count})
              </button>
            );
          })}
        </div>

        {(() => {
          const visible = backendRequests.filter((r) => {
            if (filter === "ALL") return true;
            if (filter === "PENDING") return r.status === "PENDING" || r.status === "UNDER_REVIEW";
            return r.status === filter;
          });
          if (visible.length === 0) {
            return (
              <div className="rounded-xl border border-dashed border-border bg-card p-10 text-center text-sm text-muted-foreground">
                No requests found.
              </div>
            );
          }
          return (
            <div className="space-y-3">
              {visible.map((request) => (
                <BackendRequestCard
                  key={request.id}
                  request={request}
                  isExpanded={expandedBackendRequest === request.id}
                  onToggle={() =>
                    setExpandedBackendRequest(expandedBackendRequest === request.id ? null : request.id)
                  }
                />
              ))}
            </div>
          );
        })()}
      </div>
    </div>
  );
}

/* ─── Backend Request Card (two-phase workflow) ───────────────────────────── */
function BackendRequestCard({
  request,
  isExpanded,
  onToggle,
}: {
  request: MyRequestItem;
  isExpanded: boolean;
  onToggle: () => void;
}) {
  const meta = workflowStatusMeta[request.status] ?? workflowStatusMeta.PENDING;
  const isEditAccess = request.request_type === "EDIT_ACCESS";
  return (
    <div className="rounded-xl border border-border bg-card shadow-sm overflow-hidden">
      <button
        className="flex w-full items-center justify-between gap-3 px-5 py-4 hover:bg-secondary/20 transition-colors text-left"
        onClick={onToggle}
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="shrink-0">
            {isExpanded ? (
              <ChevronDown className="h-4 w-4 text-muted-foreground" />
            ) : (
              <ChevronRight className="h-4 w-4 text-muted-foreground" />
            )}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <p className="text-sm font-bold text-foreground truncate">{request.title}</p>
              <span className="rounded-full border border-border bg-secondary/40 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-muted-foreground">
                {isEditAccess ? "Edit Access" : "Data Change"}
              </span>
            </div>
            <p className="text-[11px] text-muted-foreground mt-0.5">
              {new Date(request.submitted_at).toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}
            </p>
          </div>
        </div>
        <span className={`rounded-full border px-3 py-1 text-[10px] font-bold uppercase tracking-wider ${meta.cls}`}>
          {meta.label}
        </span>
      </button>

      {isExpanded && (
        <div className="border-t border-border px-5 py-4 space-y-3 bg-secondary/5 text-xs">
          {request.employee_remarks && (
            <div>
              <p className="font-bold text-foreground">Your note:</p>
              <p className="text-muted-foreground mt-0.5">{request.employee_remarks}</p>
            </div>
          )}
          {request.admin_remarks && (
            <div className={`rounded-lg p-3 ${request.status === "REJECTED" ? "bg-rose-50/60 border border-rose-100" : "bg-secondary/30 border border-border"}`}>
              <p className={`font-bold ${request.status === "REJECTED" ? "text-rose-700" : "text-foreground"}`}>
                {request.status === "REJECTED" ? "Rejection reason" : "Admin remarks"}:
              </p>
              <p className={`mt-0.5 ${request.status === "REJECTED" ? "text-rose-600" : "text-muted-foreground"}`}>{request.admin_remarks}</p>
            </div>
          )}
          {request.reviewed_at && (
            <p className="text-muted-foreground">
              Reviewed on {new Date(request.reviewed_at).toLocaleDateString("en-IN")}
            </p>
          )}
          {isEditAccess && request.status === "APPROVED" && (
            <div className="flex items-center gap-2 text-emerald-700 font-medium">
              <Check className="h-4 w-4" />
              Edit access granted — open the section above to make your changes.
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/* ─── Request Card ────────────────────────────────────────────────────────── */
function RequestCard({
  request,
  isExpanded,
  onToggle,
  onResumeDraft,
}: {
  request: ProfileChangeRequest;
  isExpanded: boolean;
  onToggle: () => void;
  onResumeDraft: (r: ProfileChangeRequest) => void;
}) {
  return (
    <div className="rounded-xl border border-border bg-card shadow-sm overflow-hidden">
      {/* Header */}
      <button
        className="flex w-full items-center justify-between gap-3 px-5 py-4 hover:bg-secondary/20 transition-colors text-left"
        onClick={onToggle}
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="shrink-0">
            {isExpanded ? (
              <ChevronDown className="h-4 w-4 text-muted-foreground" />
            ) : (
              <ChevronRight className="h-4 w-4 text-muted-foreground" />
            )}
          </div>
          <div className="min-w-0">
            <p className="text-sm font-bold text-foreground truncate">{request.section_label}</p>
            <p className="text-[11px] text-muted-foreground mt-0.5">
              {new Date(request.created_at).toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {request.status === "draft" && (
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); onResumeDraft(request); }}
              className="inline-flex items-center gap-1.5 h-7 rounded-lg border border-border bg-card px-3 text-[10px] font-bold text-foreground hover:bg-secondary transition-colors"
            >
              <Edit2 className="h-3 w-3" /> Resume
            </button>
          )}
          <span className={`rounded-full border px-3 py-1 text-[10px] font-bold uppercase tracking-wider ${requestStatusColors[request.status] ?? ""}`}>
            {request.status}
          </span>
        </div>
      </button>

      {/* Expanded diff */}
      {isExpanded && (
        <div className="border-t border-border px-5 py-4 space-y-4 bg-secondary/5">
          <ChangeDiff oldValue={request.changes.oldValue} newValue={request.changes.newValue} />
          {request.supportingDoc && (
            <div className="flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-2 text-xs font-medium text-foreground">
              <Paperclip className="h-3.5 w-3.5 text-muted-foreground" />
              <span>Supporting Doc: {request.supportingDoc.fileName}</span>
              <span className="text-muted-foreground text-[10px] ml-auto">
                {new Date(request.supportingDoc.uploadedAt).toLocaleDateString("en-IN")}
              </span>
            </div>
          )}
          {request.rejection_comment && (
            <div className="rounded-lg bg-rose-50/60 border border-rose-100 p-3 text-xs">
              <p className="font-bold text-rose-700">Rejection Reason:</p>
              <p className="text-rose-600 mt-1">{request.rejection_comment}</p>
            </div>
          )}
          {request.status === "approved" && (
            <div className="flex items-center gap-2 text-emerald-700 text-xs font-medium">
              <Check className="h-4 w-4" />
              Approved by {request.reviewed_by ?? "Admin"} on{" "}
              {request.reviewed_at ? new Date(request.reviewed_at).toLocaleDateString("en-IN") : "—"}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/* ─── Diff viewer ─────────────────────────────────────────────────────────── */
function ChangeDiff({ oldValue, newValue }: { oldValue: unknown; newValue: unknown }) {
  const rows = useMemo(
    () =>
      buildProfileDiffRows(oldValue, newValue).map((row) => ({
        field: row.field,
        old: row.oldValue || "—",
        new: row.newValue || "—",
      })),
    [oldValue, newValue],
  );

  if (rows.length === 0) {
    return <p className="text-xs text-muted-foreground italic">No field-level changes detected.</p>;
  }

  return (
    <div className="overflow-x-auto rounded-lg border border-border">
      <table className="w-full text-xs">
        <thead className="bg-secondary/60">
          <tr>
            <th className="text-left p-2.5 font-bold text-muted-foreground uppercase tracking-wider text-[10px]">Field</th>
            <th className="text-left p-2.5 font-bold text-muted-foreground uppercase tracking-wider text-[10px]">Previous Value</th>
            <th className="text-left p-2.5 font-bold text-foreground uppercase tracking-wider text-[10px]">Requested Value</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border/60">
          {rows.map((row) => (
            <tr key={row.field}>
              <td className="p-2.5 text-xs font-semibold text-foreground">{row.field}</td>
              <td className="p-2.5 text-muted-foreground">{String(row.old).startsWith("data:") ? "[file]" : (row.old || "—")}</td>
              <td className="p-2.5 text-foreground font-semibold">{String(row.new).startsWith("data:") ? "[file]" : (row.new || "—")}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ─── Main page ───────────────────────────────────────────────────────────── */

export function SelfProfileInformationPage() {
  const { user } = useAuth();
  const [activeSection, setActiveSection] = useState<SelfSection>("profile");
  const dispatch = useDispatch<AppDispatch>();
  const [ack, setAck] = useState(false);
  const [localSubmitted, setLocalSubmitted] = useState(false);
  const [isFinalSubmitting, setIsFinalSubmitting] = useState(false);
  const [finalSubmitMessage, setFinalSubmitMessage] = useState<{
    type: "info" | "success" | "warning" | "error";
    text: string;
  } | null>(null);
  const [profileDraft, setProfileDraft] = useState<Partial<Employee>>({});
  const [finalSubmitPayload, setFinalSubmitPayload] = useState<Record<string, unknown>>({});
  const [myRequestFocusSection, setMyRequestFocusSection] = useState<MyRequestFocusSection | null>(null);
  const mainContentRef = useRef<HTMLElement | null>(null);

  const { data: employee, isLoading, isError, error, refetch, dataUpdatedAt } = useMyEmployeeModuleProfile();

  useEffect(() => {
    if (employee) cacheEmployeeInRedux(dispatch, employee);
  }, [dispatch, employee]);

  useEffect(() => {
    if (!employee?.id) return;
    const stored = readStoredProfileDraft(employee.id);
    setProfileDraft(stored.profileDraft ?? {});
    setFinalSubmitPayload(stored.finalSubmitPayload ?? {});
  }, [employee?.id]);

  const requestEmployeeIds = useMemo(
    () => (employee ? employeeIdAliases(employee, user) : []),
    [employee, user],
  );

  const employeeId = employee?.id;

  // Backend-driven section edit-access → drives inline section lock/unlock.
  const [sectionAccess, setSectionAccess] = useState<SectionAccessMap>({});
  useEffect(() => {
    if (!employeeId) return;
    let cancelled = false;
    fetchSectionAccess().then((access) => {
      if (!cancelled) setSectionAccess(access);
    });
    return () => {
      cancelled = true;
    };
  }, [employeeId, activeSection]);

  const grantedSectionIds = useMemo(() => {
    const ids = new Set<string>();
    Object.values(sectionAccess).forEach((entry) => {
      if (entry.editable) {
        (MODULE_TO_SECTION_IDS[entry.module] ?? []).forEach((id) => ids.add(id));
      }
    });
    return ids;
  }, [sectionAccess]);

  const draftEmployee = useMemo(() => {
    if (!employee) return employee;
    return mergeEmployeeProfileDraft(employee, profileDraft);
  }, [employee, profileDraft]);

  const isProfileFinalSubmitted = useMemo(() => {
    if (localSubmitted) return true;
    if (employee?.profileLocked) return true;
    const status = employee?.profileFinalSubmitStatus;
    if (status && status !== "NOT_SUBMITTED") return true;
    return false;
  }, [localSubmitted, employee?.profileLocked, employee?.profileFinalSubmitStatus]);

  const isProfileFinalApproved = useMemo(() => {
    const status = String(employee?.profileFinalSubmitStatus ?? "").toUpperCase();
    return status === "APPROVED" || status === "COMPLETED";
  }, [employee?.profileFinalSubmitStatus]);

  const enrichedEmployee = useMemo(() => {
    if (!draftEmployee) return draftEmployee;
    const allowProfileSelfFill = !isProfileFinalSubmitted;
    const baseEditableSections = (draftEmployee.editableSections ?? []).filter(
      (sectionId) => allowProfileSelfFill || !EMPLOYEE_PROFILE_SECTION_IDS.has(sectionId),
    );
    const merged = new Set<string>([...baseEditableSections, ...grantedSectionIds]);
    if (allowProfileSelfFill) {
      ESS_SELF_FILL_PROFILE_SECTION_IDS.forEach((sectionId) => merged.add(sectionId));
    }
    return { ...draftEmployee, editableSections: Array.from(merged) };
  }, [draftEmployee, grantedSectionIds, isProfileFinalSubmitted]);

  const handleDraftSave = useCallback(
    (
      sectionKey: string,
      employeePatch: Record<string, unknown>,
      submitPayload?: unknown,
    ) => {
      if (!employee?.id) return false;
      const validationError = validateEmployeeProfileDraftSection(sectionKey, employeePatch, submitPayload);
      if (validationError) {
        dispatch(addNotification({ type: "warning", message: validationError }));
        return false;
      }
      const nextDraft = { ...profileDraft, ...(employeePatch as Partial<Employee>) };
      const nextPayload = submitPayload
        ? { ...finalSubmitPayload, [sectionKey]: submitPayload }
        : finalSubmitPayload;
      setProfileDraft(nextDraft);
      setFinalSubmitPayload(nextPayload);
      writeStoredProfileDraft(employee.id, {
        profileDraft: nextDraft,
        finalSubmitPayload: nextPayload,
      });
      return true;
    },
    [dispatch, employee?.id, finalSubmitPayload, profileDraft],
  );

  const navigateToMyRequest = useCallback((sectionId?: string) => {
    if (!isProfileFinalApproved) {
      dispatch(addNotification({ type: "warning", message: MY_REQUEST_LOCKED_MESSAGE }));
      return;
    }
    if (sectionId) {
      setMyRequestFocusSection(mapSectionCardIdToRequestSection(sectionId));
    }
    setActiveSection("myRequest");
    requestAnimationFrame(() => {
      mainContentRef.current?.scrollTo({ top: 0, behavior: "smooth" });
    });
  }, [dispatch, isProfileFinalApproved]);

  const handleRequestChangeFromSection = useCallback(
    (sectionId: string) => {
      navigateToMyRequest(sectionId);
    },
    [navigateToMyRequest],
  );

  // Legacy window event for sections that dispatch ess:request_change directly.
  useEffect(() => {
    const handler = (e: Event) => {
      const sectionId: string = (e as CustomEvent).detail?.sectionId;
      if (!sectionId) return;
      handleRequestChangeFromSection(sectionId);
    };
    window.addEventListener("ess:request_change", handler as EventListener);
    return () => window.removeEventListener("ess:request_change", handler as EventListener);
  }, [handleRequestChangeFromSection]);

  useEffect(() => {
    if (activeSection === "myRequest" && !isProfileFinalApproved) {
      setActiveSection("profile");
      dispatch(addNotification({ type: "warning", message: MY_REQUEST_LOCKED_MESSAGE }));
    }
  }, [activeSection, dispatch, isProfileFinalApproved]);

  if (isLoading) {
    return (
      <div className="flex h-full items-center justify-center p-6 text-sm text-muted-foreground">
        Loading profile…
      </div>
    );
  }

  if (isError || !employee) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center">
        <p className="text-sm font-semibold text-foreground">Unable to load profile</p>
        <p className="text-xs text-muted-foreground max-w-md">
          {(error as Error)?.message ?? "Connect to the HRMS API and ensure your account is linked to an employee record."}
        </p>
        <button
          type="button"
          onClick={() => refetch()}
          className="rounded-lg border border-border px-3 py-1.5 text-xs font-bold hover:bg-secondary"
        >
          Retry
        </button>
      </div>
    );
  }

  const activeLabel = menuItems.find((item) => item.id === activeSection)?.label ?? "Employee Profile";
  const currentEmployee = (enrichedEmployee ?? employee) as Employee;

  const notifyFinalSubmit = (
    type: "info" | "success" | "warning" | "error",
    message: string,
  ) => {
    setFinalSubmitMessage({ type, text: message });
    if (type === "success") toast.success(message);
    else if (type === "error") toast.error(message);
    else if (type === "warning") toast.warning(message);
    else toast.info(message);
  };

  const handleFinalSubmit = async () => {
    if (!ack) {
      const message = "Please acknowledge before final submission.";
      notifyFinalSubmit("warning", message);
      return;
    }
    if (isProfileFinalSubmitted) {
      notifyFinalSubmit("info", "This profile is already final submitted.");
      return;
    }
    if (isFinalSubmitting) return;

    setIsFinalSubmitting(true);
    setFinalSubmitMessage({ type: "info", text: "Submitting profile..." });

    try {
      const employeeForSubmit = await hydrateEmployeeForFinalSubmit(currentEmployee);
      const addressChoices = await getAddressChoicesForFinalSubmit(
        employeeForSubmit.currentAddress as EmployeeProfileAddress | undefined,
        employeeForSubmit.permanentAddress as EmployeeProfileAddress | undefined,
      );
      const submitPayload = buildFinalSubmitPayload(employeeForSubmit, finalSubmitPayload, addressChoices);
      const missing = firstMissingRequired(employeeForSubmit, submitPayload);
      if (missing) {
        const message = `${missing.label} is required. Please fill it before final submission.`;
        setActiveSection(missing.section);
        notifyFinalSubmit("warning", message);
        return;
      }

      const response = await finalSubmitEmployeeProfile(submitPayload);
      if (!response.ok) {
        throw new Error(response.detail || "profile submit failed");
      }

      setFinalSubmitPayload({});
      setProfileDraft({});
      clearStoredProfileDraft(employee.id);
      setLocalSubmitted(true);
      await refetch();
      const message = "Profile final submitted for admin approval. My Request will be available after approval.";
      notifyFinalSubmit("success", message);
    } catch (error) {
      const message = finalSubmitFriendlyError(error);
      notifyFinalSubmit("error", message);
    } finally {
      setIsFinalSubmitting(false);
    }
  };

  // Keep these sections visible in the main view (render ContentSection)
  // but they remain non-editable via My Request (not listed in EDITABLE_SECTIONS).
  const isReadOnlySection = false;
  const isMyRequest = activeSection === "myRequest";

  return (
    <EmployeeFormProvider
      value={{
        finalSubmitted: isProfileFinalSubmitted,
        essReadOnly: isProfileFinalSubmitted,
        draftOnly: !isProfileFinalSubmitted,
        onDraftSave: handleDraftSave,
        onRequestChange: handleRequestChangeFromSection,
      }}
    >
    <div className="flex h-full flex-col bg-background">
      {/* Top bar */}
      <div className="flex flex-shrink-0 items-center justify-between border-b border-border bg-card px-6 py-3">
        <div className="flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground">
          <span className="font-medium">My Profile</span>
          <span className="text-border">/</span>
          <span className="font-semibold text-foreground">{currentEmployee.name}</span>
          <span className="text-border">/</span>
          <span className="rounded-md border border-border bg-secondary px-2.5 py-0.5 text-xs font-semibold text-foreground">{activeLabel}</span>
        </div>
        <div className="flex items-center gap-4">
          {!isProfileFinalSubmitted ? (
            <>
              <div className="flex items-center gap-2">
                <input
                  id="final-ack"
                  type="checkbox"
                  checked={ack}
                  onChange={(e) => setAck(e.target.checked)}
                  className="h-4 w-4 rounded border-border"
                />
                <label htmlFor="final-ack" className="text-xs text-muted-foreground">
                  I understand I cannot directly edit after final submission.
                </label>
              </div>
              <button
                type="button"
                onClick={handleFinalSubmit}
                disabled={isFinalSubmitting}
                className={`inline-flex items-center gap-2 h-9 px-3 rounded-lg text-xs font-bold bg-foreground text-primary-foreground transition-opacity ${
                  isFinalSubmitting ? "opacity-60 cursor-not-allowed" : "hover:opacity-95"
                }`}
              >
                {isFinalSubmitting ? "Submitting..." : "Final Submit"}
              </button>
              {finalSubmitMessage ? (
                <span
                  aria-live="polite"
                  className={`max-w-[260px] text-xs font-semibold ${
                    finalSubmitMessage.type === "success"
                      ? "text-emerald-600"
                      : finalSubmitMessage.type === "error"
                        ? "text-rose-600"
                        : finalSubmitMessage.type === "warning"
                          ? "text-amber-600"
                          : "text-muted-foreground"
                  }`}
                >
                  {finalSubmitMessage.text}
                </span>
              ) : null}
            </>
          ) : isProfileFinalApproved ? (
            !isMyRequest && (
              <button
                type="button"
                onClick={() => navigateToMyRequest()}
                className="inline-flex items-center gap-2 h-9 px-3 rounded-lg border border-border text-xs font-bold hover:bg-secondary transition-colors"
              >
                <Send className="h-3.5 w-3.5" />
                Update via My Request
              </button>
            )
          ) : (
            <span className="max-w-[300px] text-xs font-semibold text-muted-foreground">
              Final submission is pending admin approval.
            </span>
          )}
          <span className={`rounded-md px-3 py-1.5 text-[10px] font-bold uppercase tracking-widest ${statusStyle[employee.status] ?? "bg-secondary text-muted-foreground"}`}>
            {employee.status}
          </span>
        </div>
      </div>

      <div className="relative flex flex-1 overflow-hidden">
        {/* Sidebar */}
        <aside className="w-60 min-w-[240px] flex-shrink-0 overflow-y-auto border-r border-border bg-card">
          <div className="px-3 py-5">
            <p className="px-3 pb-3 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
              Employee Sections
            </p>
            <nav className="space-y-0.5">
              {menuItems.map((item) => {
                const Icon = item.icon;
                const isActive = activeSection === item.id;
                const isMyRequestItem = item.id === "myRequest";
                const myRequestLocked = isMyRequestItem && !isProfileFinalApproved;
                return (
                  <button
                    key={item.id}
                    type="button"
                    disabled={myRequestLocked}
                    title={myRequestLocked ? MY_REQUEST_LOCKED_MESSAGE : undefined}
                    onClick={() => {
                      if (myRequestLocked) {
                        dispatch(addNotification({ type: "warning", message: MY_REQUEST_LOCKED_MESSAGE }));
                        return;
                      }
                      setActiveSection(item.id);
                    }}
                    className={`relative flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium transition-all ${isActive
                      ? "bg-secondary font-semibold text-foreground"
                      : myRequestLocked
                        ? "cursor-not-allowed text-muted-foreground/50"
                        : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                      }`}
                  >
                    {isActive && <span className="absolute left-0 top-1/2 h-5 w-0.5 -translate-y-1/2 rounded-r-full bg-foreground" />}
                    <Icon className="h-4 w-4 flex-shrink-0" />
                    <span className="truncate flex-1">{item.label}</span>
                    {myRequestLocked && <Lock className="h-3 w-3 text-muted-foreground/50 shrink-0" />}
                    {isActive && <span className="h-1.5 w-1.5 flex-shrink-0 rounded-full bg-foreground" />}
                  </button>
                );
              })}
            </nav>
          </div>
        </aside>

        {/* Main content */}
        <main ref={mainContentRef} className="flex-1 overflow-y-auto p-6">
          {isMyRequest ? (
            isProfileFinalApproved ? (
              <MyRequestSection
                employee={currentEmployee}
                requestEmployeeIds={requestEmployeeIds}
                focusRequestSection={myRequestFocusSection}
                onFocusRequestSectionHandled={() => setMyRequestFocusSection(null)}
              />
            ) : (
              <MyRequestLockedNotice />
            )
          ) : isReadOnlySection ? (
            <div className="rounded-xl border border-border bg-card p-8 text-center space-y-3">
              <Lock className="h-8 w-8 mx-auto text-muted-foreground/40" />
              <p className="text-base font-semibold text-foreground">{activeLabel}</p>
              <p className="text-sm text-muted-foreground max-w-sm mx-auto">
                This section is managed by your administrator and cannot be updated via My Request.
              </p>
            </div>
          ) : activeSection === "profile" ? (
            <EssEmployeeProfile
              employee={currentEmployee}
              profileRefreshKey={dataUpdatedAt}
              onProfilePictureRemoved={async () => {
                await refetch();
              }}
            />
          ) : (
            <div className="space-y-4">
              {isProfileFinalSubmitted && (
                <div className="rounded-xl border border-border bg-secondary/30 px-4 py-3 text-sm text-muted-foreground">
                  {isProfileFinalApproved ? (
                    <>
                      Your profile has been approved. To update information, open{" "}
                      <button type="button" onClick={() => navigateToMyRequest()} className="font-semibold text-foreground underline underline-offset-2 hover:opacity-80">
                        My Request
                      </button>{" "}
                      and submit changes for admin approval.
                    </>
                  ) : (
                    "Your final profile submission is pending admin approval. My Request will be available after approval."
                  )}
                </div>
              )}
              <ContentSection
                employee={currentEmployee}
                activeSection={activeSection}
                essMode
                essReadOnly={isProfileFinalSubmitted}
                showAssetAccessActions={false}
                showSalaryActions={false}
                showAddButtons={!isProfileFinalSubmitted}
                isFinalSubmitted={isProfileFinalSubmitted}
              />
            </div>
          )}
        </main>
      </div>
    </div>
    </EmployeeFormProvider>
  );
}
