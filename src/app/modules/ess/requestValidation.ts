import type { Employee, BankAccount } from "../../components/employees/mockData";
import {
  validateEmail,
  validateMobile,
  validatePassport,
  validateDateOrder,
  validatePercentageCgpa,
} from "../../components/employees/employee-details/employeeValidation";
import {
  hasValidationErrors,
  validateAadhaarNumber,
  validateAccountNumber,
  validateBankStatutoryClient,
  validateEsiNumber,
  validateIfscCode,
  validateLinNumber,
  validatePanNumber,
  validatePfNumber,
  validateUanNumber,
} from "../../utils/bankStatutoryValidation";
import type { ProfileRequestField } from "./profileRequestFields";
import type { SectionKey } from "./types";

type UploadedFile = { fileName: string; dataUrl: string; uploadedAt: string };

const todayIso = () => new Date().toISOString().slice(0, 10);
const PERSON_NAME_RE = /^[A-Za-z][A-Za-z\s.'-]*$/;
const SINGLE_NAME_RE = /^[A-Za-z]+$/;
const SIMPLE_TEXT_RE = /^[A-Za-z0-9][A-Za-z0-9\s.,'&()/-]*$/;
const ADDRESS_TEXT_RE = /^[A-Za-z0-9][A-Za-z0-9\s.,#'&()/:-]*$/;
const PINCODE_RE = /^\d{6}$/;

function text(value: unknown): string {
  return value == null ? "" : String(value).trim();
}

function hasText(value: unknown): boolean {
  if (typeof value === "string") return text(value).length > 0;
  if (Array.isArray(value)) return value.some(hasText);
  if (value && typeof value === "object") return Object.values(value).some(hasText);
  return text(value).length > 0;
}

function rowHasInput(row: Record<string, unknown>): boolean {
  return Object.entries(row).some(([key, value]) => {
    if (["id", "guardian", "remove", "delete", "delete_policy"].includes(key)) return false;
    if (typeof value === "boolean") return value;
    return hasText(value);
  });
}

function firstRowError(errors: Record<number, Record<string, string>>): string | null {
  const firstIndex = Object.keys(errors)[0];
  if (firstIndex === undefined) return null;
  const firstMessage = Object.values(errors[Number(firstIndex)] ?? {})[0];
  return firstMessage ? `Row ${Number(firstIndex) + 1}: ${firstMessage}` : null;
}

function parseDate(value: unknown): number {
  const raw = text(value);
  if (!raw) return NaN;
  return new Date(`${raw}T00:00:00`).getTime();
}

function isFutureDate(value: unknown): boolean {
  const time = parseDate(value);
  if (Number.isNaN(time)) return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return time > today.getTime();
}

function normalizeName(value: unknown): string {
  return text(value).replace(/\s+/g, " ").toLowerCase();
}

function getAny(row: Record<string, unknown>, keys: string[]): unknown {
  for (const key of keys) {
    const value = row[key];
    if (value !== undefined && value !== null && value !== "") return value;
  }
  return "";
}

function getGuardian(row: Record<string, unknown>, key: string): unknown {
  const guardian = (row.guardian as Record<string, unknown> | undefined) ?? {};
  return getAny(guardian, [key, key === "guardianName" ? "name" : key]);
}

function validatePersonName(value: unknown, label: string, required = false): string | null {
  const raw = text(value);
  if (!raw) return required ? `${label} is required.` : null;
  if (raw.length > 50) return `${label} must be 50 characters or less.`;
  if (!PERSON_NAME_RE.test(raw)) return `${label} can contain only letters, spaces, apostrophe, dot, or hyphen.`;
  return null;
}

function validateSingleName(value: unknown, label: string, required = false): string | null {
  const raw = text(value);
  if (!raw) return required ? `${label} is required.` : null;
  if (raw.length > 50) return `${label} must be 50 characters or less.`;
  if (!SINGLE_NAME_RE.test(raw)) return `${label} can contain only letters with no spaces, numbers, or special characters.`;
  return null;
}

function validateSimpleText(value: unknown, label: string, maxLength = 120, required = false): string | null {
  const raw = text(value);
  if (!raw) return required ? `${label} is required.` : null;
  if (raw.length > maxLength) return `${label} must be ${maxLength} characters or less.`;
  if (!SIMPLE_TEXT_RE.test(raw)) return `${label} contains invalid characters.`;
  return null;
}

function validateAddressText(value: unknown, label: string, maxLength = 160, required = false): string | null {
  const raw = text(value);
  if (!raw) return required ? `${label} is required.` : null;
  if (raw.length > maxLength) return `${label} must be ${maxLength} characters or less.`;
  if (!ADDRESS_TEXT_RE.test(raw)) return `${label} contains invalid characters.`;
  return null;
}

function validatePostalCode(value: unknown, required = false): string | null {
  const raw = text(value);
  if (!raw) return required ? "Pincode is required." : null;
  if (!PINCODE_RE.test(raw)) return "Pincode must be exactly 6 digits.";
  return null;
}

function validatePastOrTodayDate(value: unknown, label: string, required = false): string | null {
  const raw = text(value);
  if (!raw) return required ? `${label} is required.` : null;
  if (Number.isNaN(parseDate(raw))) return `Enter a valid ${label.toLowerCase()}.`;
  if (isFutureDate(raw)) return `${label} cannot be in the future.`;
  return null;
}

function addError(errors: Record<string, string>, key: string, message: string | null) {
  if (message) errors[key] = message;
}

function validateAddressRow(value: Record<string, unknown>, prefix: "current" | "permanent" = "current"): Record<string, string> {
  const errors: Record<string, string> = {};
  const hasAnyAddress = [
    "addressLine1",
    "address_line1",
    "addressLine2",
    "address_line2",
    "landmark",
    "city",
    "state",
    "country",
    "pincode",
    "pinCode",
    "postalCode",
    "startDate",
    "start_date",
    "toDate",
    "to_date",
  ].some((key) => hasText(value[key]));
  if (!hasAnyAddress) return errors;

  addError(errors, "addressLine1", validateAddressText(getAny(value, ["addressLine1", "address_line1"]), "Address Line 1", 160, true));
  addError(errors, "addressLine2", validateAddressText(getAny(value, ["addressLine2", "address_line2"]), "Address Line 2"));
  addError(errors, "landmark", validateAddressText(value.landmark, "Landmark"));
  addError(errors, "city", validateSimpleText(value.city, "City", 80));
  addError(errors, "state", validateSimpleText(value.state, "State", 80, true));
  addError(errors, "country", validateSimpleText(value.country, "Country", 80, true));
  addError(errors, "pincode", validatePostalCode(getAny(value, ["pincode", "pinCode", "postalCode"])));
  const startDate = text(getAny(value, ["startDate", "start_date"]));
  const toDate = text(getAny(value, ["toDate", "to_date"]));
  if (startDate && Number.isNaN(parseDate(startDate))) errors.startDate = "Enter a valid start date.";
  if (toDate && Number.isNaN(parseDate(toDate))) errors.toDate = "Enter a valid to date.";
  const dateErr = validateDateOrder(startDate, toDate);
  if (dateErr) errors.toDate = dateErr;
  return Object.fromEntries(
    Object.entries(errors).map(([key, message]) => [prefix === "current" ? key : key, message]),
  );
}

export function getProfileFieldErrors(value: Record<string, unknown>): Record<string, string> {
  const errors: Record<string, string> = {};
  addError(errors, "firstName", validateSingleName(getAny(value, ["firstName", "first_name"]), "First name", true));
  addError(errors, "middleName", validateSingleName(getAny(value, ["middleName", "middle_name"]), "Middle name"));
  addError(errors, "lastName", validateSingleName(getAny(value, ["lastName", "last_name"]), "Last name", true));
  addError(errors, "fathersName", validatePersonName(getAny(value, ["fathersName", "fatherName", "father_name"]), "Father's name"));
  addError(errors, "spouseName", validatePersonName(getAny(value, ["spouseName", "spouse_name"]), "Spouse's name"));
  addError(errors, "dateOfBirth", validatePastOrTodayDate(getAny(value, ["dateOfBirth", "date_of_birth"]), "Date of birth"));
  addError(errors, "actualDob", validatePastOrTodayDate(getAny(value, ["actualDob", "actual_dob", "actual_date_of_birth"]), "Actual DOB"));
  addError(errors, "placeOfBirth", validateSimpleText(getAny(value, ["placeOfBirth", "place_of_birth"]), "Place of birth", 80));
  addError(errors, "nationality", validateSimpleText(value.nationality, "Nationality", 80));
  addError(errors, "religion", validateSimpleText(value.religion, "Religion", 80));
  addError(errors, "caste", validateSimpleText(value.caste, "Caste", 80));
  addError(errors, "identificationMark", validateAddressText(getAny(value, ["identificationMark", "identification_mark"]), "Identification mark", 160));
  addError(errors, "alternateMobile", validateMobile(text(getAny(value, ["alternateMobile", "alternate_mobile_number"]))));
  return errors;
}

export function getAddressFieldErrors(value: unknown): { current?: Record<string, string>; permanent?: Record<string, string> } {
  const row = (value ?? {}) as Record<string, unknown>;
  const current = (row.currentAddress ?? row.current_address ?? row.current ?? {}) as Record<string, unknown>;
  const permanent = (row.permanentAddress ?? row.permanent_address ?? row.permanent ?? {}) as Record<string, unknown>;
  const same = Boolean(row.same ?? current.isSameAsPermanent ?? current.is_same_as_permanent);
  const currentErrors = validateAddressRow(current, "current");
  const permanentErrors = same ? {} : validateAddressRow(permanent, "permanent");
  return {
    ...(Object.keys(currentErrors).length ? { current: currentErrors } : {}),
    ...(Object.keys(permanentErrors).length ? { permanent: permanentErrors } : {}),
  };
}

export function getMedicalFieldErrors(value: Record<string, unknown>): Record<string, string> {
  const errors: Record<string, string> = {};
  const ec = (value.emergencyContact ?? value.ec ?? {}) as Record<string, unknown>;
  const med = (value.medicalInfo ?? value.med ?? {}) as Record<string, unknown>;
  addError(errors, "name", validatePersonName(ec.name, "Emergency contact name", true));
  const phone = text(ec.phone);
  if (!phone) errors.phone = "Emergency contact number is required.";
  else {
    const phoneErr = validateMobile(phone);
    if (phoneErr) errors.phone = phoneErr;
  }
  addError(errors, "relationship", validateSimpleText(getAny(ec, ["relationship"]) || med.relationship, "Relationship", 80, true));
  if (med.hasDisease) addError(errors, "diseaseDetails", validateAddressText(med.diseaseDetails, "Disease details", 300, true));
  if (med.hasSurgery) addError(errors, "surgeryDetails", validateAddressText(med.surgeryDetails, "Surgery / operation details", 300, true));
  if (med.hasAllergies) addError(errors, "allergyDetails", validateAddressText(getAny(med, ["allergyDetails", "allergies"]), "Allergy details", 300, true));
  return errors;
}

export function getLanguageRequestErrors(value: unknown[]): Record<number, Record<string, string>> {
  const rowErrors: Record<number, Record<string, string>> = {};
  (value || []).forEach((rowValue, i) => {
    const row = rowValue as Record<string, unknown>;
    const errors: Record<string, string> = {};
    addError(errors, "language", validateSimpleText(row.language, "Language name", 80, true));
    addError(errors, "proficiency", validateSimpleText(getAny(row, ["proficiency", "proficiencyLevel"]), "Proficiency level", 80, true));
    if (!row.canRead && !row.canWrite && !row.canSpeak) {
      errors.language = errors.language ?? "Select at least one language ability.";
    }
    if (Object.keys(errors).length) rowErrors[i] = errors;
  });
  return rowErrors;
}

export function getEducationRequestErrors(value: unknown[]): Record<number, Record<string, string>> {
  const rowErrors: Record<number, Record<string, string>> = {};
  (value || []).forEach((rowValue, i) => {
    const row = rowValue as Record<string, unknown>;
    if (!rowHasInput(row)) return;
    const errors: Record<string, string> = {};
    if (!hasText(getAny(row, ["qualification_id", "qualification"]))) {
      errors.qualification = "Qualification is required.";
    }
    if (!hasText(getAny(row, ["institution_id", "institutionName", "institution_name", "institution"]))) {
      errors.institutionName = "Institution name is required.";
    }
    addError(errors, "qualification", validateSimpleText(getAny(row, ["qualification"]), "Qualification", 100));
    addError(errors, "specialization", validateSimpleText(getAny(row, ["specialization"]), "Specialization", 100));
    addError(errors, "institutionName", validateAddressText(getAny(row, ["institutionName", "institution_name", "institution"]), "Institution name", 160));
    addError(errors, "university", validateAddressText(getAny(row, ["university", "university_name"]), "University / Board", 160));
    const fromDate = text(getAny(row, ["fromDate", "from_date", "start_date"]));
    const toDate = text(getAny(row, ["toDate", "to_date", "end_date"]));
    const dateErr = validateDateOrder(fromDate, toDate);
    if (dateErr) errors.toDate = dateErr;
    const pct = text(getAny(row, ["percentageCgpa", "percentage_or_cgpa", "percentage_cgpa"]));
    const pctErr = validatePercentageCgpa(pct);
    if (pctErr) errors.percentageCgpa = pctErr;
    addError(errors, "grade", validateSimpleText(row.grade, "Grade", 20));
    if (Object.keys(errors).length) rowErrors[i] = errors;
  });
  return rowErrors;
}

export function getFamilyRequestErrors(value: unknown[]): Record<number, Record<string, string>> {
  const rowErrors: Record<number, Record<string, string>> = {};
  (value || []).forEach((rowValue, i) => {
    const row = rowValue as Record<string, unknown>;
    if (!rowHasInput(row)) return;
    const errors: Record<string, string> = {};
    if (!hasText(getAny(row, ["name"]))) errors.name = "Name is required.";
    if (!hasText(getAny(row, ["relationship", "relationshipLabel", "relation", "relation_id"]))) {
      errors.relationship = "Relationship is required.";
    }
    addError(errors, "name", validatePersonName(row.name, "Name"));
    addError(errors, "relationship", validateSimpleText(getAny(row, ["relationship", "relationshipLabel", "relation"]), "Relationship", 80));
    addError(errors, "gender", validateSimpleText(getAny(row, ["gender", "genderLabel"]), "Gender", 40));
    addError(errors, "bloodGroup", validateSimpleText(getAny(row, ["bloodGroup", "bloodGroupLabel", "blood_group"]), "Blood group", 10));
    addError(errors, "occupation", validateSimpleText(getAny(row, ["occupation", "occupationLabel"]), "Occupation", 100));
    const dob = getAny(row, ["dob", "dateOfBirth", "date_of_birth"]);
    if (hasText(dob)) {
      const time = parseDate(dob);
      if (Number.isNaN(time)) errors.dob = "Enter a valid date of birth.";
      else if (isFutureDate(dob)) errors.dob = "Date of birth cannot be in the future.";
    }
    const phone = text(getAny(row, ["phone", "mobile_no"]));
    if (phone || row.isEmergencyContact || row.emergency_contact) {
      const err = validateMobile(phone);
      if (err || (!phone && (row.isEmergencyContact || row.emergency_contact))) {
        errors.phone = row.isEmergencyContact || row.emergency_contact
          ? "Emergency contact must contain exactly 10 digits."
          : err ?? "Phone must contain exactly 10 digits.";
      }
    }
    if (Object.keys(errors).length) rowErrors[i] = errors;
  });
  return rowErrors;
}

export function getNomineeRequestErrors(
  value: unknown[],
  existingRows: unknown[] = [],
): Record<number, Record<string, string>> {
  const rowErrors: Record<number, Record<string, string>> = {};
  const rows = (value || []).filter((row) => rowHasInput(row as Record<string, unknown>));
  const totals: Record<string, number> = { EPF: 0, EPS: 0, Gratuity: 0, Custom: 0 };
  const counts: Record<string, number> = { EPF: 0, EPS: 0, Gratuity: 0, Custom: 0 };
  const pctKeysByType: Record<string, string[]> = {
    EPF: ["epfPercentage", "epf_percentage", "share_percentage"],
    EPS: ["epsPercentage", "eps_percentage"],
    Gratuity: ["gratuityPercentage", "gratuity_percentage"],
    Custom: ["customPercentage", "custom_percentage"],
  };

  // Same nominee (same person) cannot be added twice for the same nominee
  // type — the same family member can, however, be a nominee under a
  // different type. Seeded from existing nominees, then checked as new
  // rows are processed below.
  const seenNamesByType: Record<string, Set<string>> = { EPF: new Set(), EPS: new Set(), Gratuity: new Set(), Custom: new Set() };

  // Seed totals/counts with the employee's already-approved nominees so a
  // fresh "add new record" request is checked against what's already on
  // file, not just the rows being added in this submission. Rows already
  // present in `value` (matched by id, i.e. being edited in place) are
  // skipped here since they're counted from the submitted row instead.
  if (existingRows.length) {
    const submittedIds = new Set(
      rows
        .map((row) => (row as Record<string, unknown>).id)
        .filter((id) => id != null && String(id).trim())
        .map((id) => String(id)),
    );
    existingRows.forEach((rowValue) => {
      const row = rowValue as Record<string, unknown>;
      if (!rowHasInput(row)) return;
      const rowId = row.id == null ? "" : String(row.id);
      if (rowId && submittedIds.has(rowId)) return;
      const type = text(getAny(row, ["nomineeType", "nominee_type"])) || "EPF";
      counts[type] = (counts[type] || 0) + 1;
      const pct = Number(text(getAny(row, pctKeysByType[type] ?? pctKeysByType.EPF)));
      if (Number.isFinite(pct)) totals[type] += pct;
      const nameKey = normalizeName(getAny(row, ["nomineeName", "name"]));
      if (nameKey) (seenNamesByType[type] ??= new Set()).add(nameKey);
    });
  }

  rows.forEach((rowValue, i) => {
    const row = rowValue as Record<string, unknown>;
    const errors: Record<string, string> = {};
    if (!hasText(getAny(row, ["nomineeName", "name"]))) errors.nomineeName = "Nominee name is required.";
    if (!hasText(getAny(row, ["relationship", "relation", "relation_id"]))) {
      errors.relationship = "Relationship is required.";
    }
    addError(errors, "nomineeName", validatePersonName(getAny(row, ["nomineeName", "name"]), "Nominee name"));
    addError(errors, "relationship", validateSimpleText(getAny(row, ["relationship", "relation"]), "Relationship", 80));
    addError(errors, "address", validateAddressText(row.address, "Address", 200));
    const email = text(getAny(row, ["nomineeEmail", "email"]));
    if (email) {
      const err = validateEmail(email);
      if (err) errors.nomineeEmail = err;
    }
    const dob = getAny(row, ["dateOfBirth", "date_of_birth"]);
    if (!hasText(dob)) errors.dateOfBirth = "Date of birth is required.";
    else if (Number.isNaN(parseDate(dob))) errors.dateOfBirth = "Enter a valid date of birth.";
    else if (isFutureDate(dob)) errors.dateOfBirth = "Date of birth cannot be in the future.";

    const contact = text(getAny(row, ["contactNumber", "phone"]));
    if (!contact) errors.contactNumber = "Contact number is required.";
    else {
      const err = validateMobile(contact);
      if (err) errors.contactNumber = err;
    }

    const type = text(getAny(row, ["nomineeType", "nominee_type"])) || "EPF";
    counts[type] = (counts[type] || 0) + 1;
    const pct = Number(text(getAny(row, pctKeysByType[type] ?? pctKeysByType.EPF)));
    if (!Number.isFinite(pct) || pct < 0 || pct > 100) {
      errors[`${type}Percentage`] = "Enter a value between 0 and 100.";
    } else {
      totals[type] += pct;
    }

    // Same person cannot be added twice as a nominee of the same type
    // (they can, however, be added under a different nominee type).
    const nameKey = normalizeName(getAny(row, ["nomineeName", "name"]));
    if (nameKey) {
      const seenSet = seenNamesByType[type] ?? (seenNamesByType[type] = new Set());
      if (seenSet.has(nameKey)) {
        errors.nomineeName = `This nominee is already added as a ${type} nominee. Choose a different nominee type or a different family member.`;
      } else {
        seenSet.add(nameKey);
      }
    }

    if (row.isMinor || row.is_minor) {
      if (!hasText(getGuardian(row, "guardianName"))) {
        errors.guardianName = "Guardian name required for minor nominee.";
      }
      if (!hasText(getGuardian(row, "relationshipWithMinor"))) {
        errors.guardianRelationship = "Relationship with minor required.";
      }
      addError(errors, "guardianName", validatePersonName(getGuardian(row, "guardianName"), "Guardian name"));
      addError(errors, "guardianRelationship", validateSimpleText(getGuardian(row, "relationshipWithMinor"), "Guardian relationship", 80));
      addError(errors, "guardianAddress", validateAddressText(getGuardian(row, "address"), "Guardian address", 200));
      const guardianPhone = text(getGuardian(row, "contactNumber"));
      if (guardianPhone) {
        const err = validateMobile(guardianPhone);
        if (err) errors.guardianContactNumber = err;
      }
      const guardianDob = getGuardian(row, "dateOfBirth");
      if (hasText(guardianDob)) {
        if (Number.isNaN(parseDate(guardianDob))) errors.guardianDateOfBirth = "Enter a valid date.";
        else if (isFutureDate(guardianDob)) errors.guardianDateOfBirth = "Guardian date of birth cannot be in the future.";
      }
    }
    if (Object.keys(errors).length) rowErrors[i] = errors;
  });

  Object.entries(counts).forEach(([type, count]) => {
    if (count > 3) {
      rowErrors[0] = {
        ...(rowErrors[0] ?? {}),
        [`${type}Percentage`]: `Maximum 3 nominees are allowed for ${type}.`,
      };
    }
  });

  Object.entries(totals).forEach(([type, total]) => {
    if (total > 100) {
      rowErrors[0] = {
        ...(rowErrors[0] ?? {}),
        [`${type}Percentage`]: `${type} percentage cannot exceed 100 across nominees.`,
      };
    }
  });

  return rowErrors;
}

export function getWorkRequestErrors(value: unknown[]): Record<number, Record<string, string>> {
  const rowErrors: Record<number, Record<string, string>> = {};
  (value || []).forEach((rowValue, i) => {
    const row = rowValue as Record<string, unknown>;
    if (!rowHasInput(row)) return;
    const errors: Record<string, string> = {};
    if (!hasText(getAny(row, ["companyName", "company_name", "company"]))) {
      errors.companyName = "Company name is required.";
    }
    if (!hasText(getAny(row, ["jobTitle", "designation", "job_title"]))) {
      errors.jobTitle = "Job title is required.";
    }
    addError(errors, "companyName", validateAddressText(getAny(row, ["companyName", "company_name", "company"]), "Company name", 160));
    addError(errors, "jobTitle", validateSimpleText(getAny(row, ["jobTitle", "designation", "job_title"]), "Job title", 120));
    addError(errors, "employmentType", validateSimpleText(getAny(row, ["employmentType", "employment_type"]), "Employment type", 80));
    addError(errors, "department", validateSimpleText(row.department, "Department", 100));
    addError(errors, "location", validateAddressText(row.location, "Location", 160));
    addError(errors, "reasonForLeaving", validateAddressText(getAny(row, ["reasonForLeaving", "reason_for_leaving"]), "Reason for leaving", 200));
    addError(errors, "responsibilities", validateAddressText(row.responsibilities, "Responsibilities", 300));
    addError(errors, "technologiesUsed", validateAddressText(getAny(row, ["technologiesUsed", "technologies_used"]), "Technologies used", 200));
    const startDate = text(getAny(row, ["startDate", "start_date"]));
    const endDate = text(getAny(row, ["endDate", "end_date"]));
    if (!startDate) errors.startDate = "Start date is required.";
    else if (startDate > todayIso()) errors.startDate = "Start date cannot be in the future.";
    if (endDate && endDate > todayIso()) errors.endDate = "End date cannot be in the future.";
    const dateErr = validateDateOrder(startDate, endDate);
    if (dateErr) errors.endDate = dateErr;
    if (Object.keys(errors).length) rowErrors[i] = errors;
  });
  return rowErrors;
}

export function getInsuranceRequestErrors(value: unknown[]): Record<number, Record<string, string>> {
  const rowErrors: Record<number, Record<string, string>> = {};
  const seen = new Map<string, number>();
  (value || []).forEach((rowValue, i) => {
    const row = rowValue as Record<string, unknown>;
    if (!rowHasInput(row)) return;
    const errors: Record<string, string> = {};
    if (!hasText(getAny(row, ["insuranceProviderId", "insuranceProvider", "insurance_provider", "provider"]))) {
      errors.insuranceProvider = "Insurance provider is required.";
    }
    if (!hasText(getAny(row, ["coverageTypeId", "coverageType", "coverage_type_id", "coverage_type"]))) {
      errors.coverageType = "Coverage type is required.";
    }
    addError(errors, "insuranceProvider", validateAddressText(getAny(row, ["insuranceProvider", "insurance_provider", "provider"]), "Insurance provider", 160));
    addError(errors, "coverageType", validateSimpleText(getAny(row, ["coverageType", "coverage_type"]), "Coverage type", 80));
    addError(errors, "dependentsCovered", validateSimpleText(getAny(row, ["dependentsCovered", "dependents_covered"]), "Dependents covered", 160));
    const policyNumber = text(getAny(row, ["policyNumber", "policy_number"]));
    if (!policyNumber) errors.policyNumber = "Policy number is required.";
    else if (!/^[A-Za-z0-9/-]{7,17}$/.test(policyNumber)) {
      errors.policyNumber = "Policy number must be 7 to 17 characters.";
    } else {
      const duplicate = seen.get(policyNumber.toLowerCase());
      if (duplicate !== undefined) {
        errors.policyNumber = "Policy number is already used in this form.";
        rowErrors[duplicate] = {
          ...(rowErrors[duplicate] ?? {}),
          policyNumber: "Policy number is already used in this form.",
        };
      } else {
        seen.set(policyNumber.toLowerCase(), i);
      }
    }
    const amount = text(getAny(row, ["coverageAmount", "coverage_amount"]));
    const amountNumber = Number(amount);
    if (!amount) errors.coverageAmount = "Coverage amount is required.";
    else if (!/^\d+(\.\d{1,2})?$/.test(amount)) errors.coverageAmount = "Enter a valid amount with up to 2 decimals.";
    else if (!Number.isFinite(amountNumber) || amountNumber <= 0) errors.coverageAmount = "Coverage amount must be greater than zero.";
    else if (amountNumber > 999999999.99) errors.coverageAmount = "Coverage amount is too large.";
    const validTill = text(getAny(row, ["validTill", "valid_till", "end_date"]));
    if (!validTill) errors.validTill = "Valid till date is required.";
    else if (validTill < todayIso()) errors.validTill = "Valid till date cannot be in the past.";
    if (Object.keys(errors).length) rowErrors[i] = errors;
  });
  return rowErrors;
}

export function getPassportRequestErrors(value: Record<string, unknown>): Record<string, string> {
  const errors: Record<string, string> = {};
  const passportNumber = text(getAny(value, ["passportNumber", "passport_number"]));
  const passportErr = validatePassport(passportNumber);
  if (passportErr) errors.passportNumber = passportErr;
  addError(errors, "passportHolderName", validatePersonName(getAny(value, ["passportHolderName", "passport_holder_name"]), "Passport holder name"));
  addError(errors, "passportPlaceOfIssue", validateSimpleText(getAny(value, ["passportPlaceOfIssue", "issue_place"]), "Passport place of issue", 100));
  addError(errors, "passportCountryOfIssue", validateSimpleText(getAny(value, ["passportCountryOfIssue", "country_of_issue"]), "Passport country of issue", 100));
  addError(errors, "passportCategory", validateSimpleText(getAny(value, ["passportCategory", "passport_category"]), "Passport category", 80));
  addError(errors, "passportStatus", validateSimpleText(getAny(value, ["passportStatus", "passport_status"]), "Passport status", 80));
  const issueDate = text(getAny(value, ["passportIssueDate", "issue_date"]));
  const expiryDate = text(getAny(value, ["passportExpiry", "expiry_date"]));
  if (issueDate && isFutureDate(issueDate)) errors.passportIssueDate = "Passport issue date cannot be in the future.";
  if (issueDate && expiryDate && expiryDate <= issueDate) errors.passportExpiry = "Passport expiry date must be after issue date.";
  const visaNumber = text(getAny(value, ["visaNumber", "visa_number"]));
  if (visaNumber && !/^[A-Za-z0-9/-]{3,30}$/.test(visaNumber)) {
    errors.visaNumber = "Visa number must be 3 to 30 letters, numbers, slash, or hyphen.";
  }
  addError(errors, "visaType", validateSimpleText(getAny(value, ["visaType", "visa_type"]), "Visa type", 80));
  addError(errors, "visaCountry", validateSimpleText(getAny(value, ["visaCountry", "visa_country"]), "Visa country", 100));
  addError(errors, "visaSponsor", validateAddressText(getAny(value, ["visaSponsor", "visa_sponsor"]), "Visa sponsor", 160));
  addError(errors, "visaStatus", validateSimpleText(getAny(value, ["visaStatus", "visa_status"]), "Visa status", 80));
  const visaIssueDate = text(getAny(value, ["visaIssueDate", "visa_issue_date"]));
  const visaExpiry = text(getAny(value, ["visaExpiry", "visa_expiry_date"]));
  if (visaIssueDate && isFutureDate(visaIssueDate)) errors.visaIssueDate = "Visa issue date cannot be in the future.";
  if (visaIssueDate && visaExpiry && visaExpiry <= visaIssueDate) {
    errors.visaExpiry = "Visa expiry date must be after issue date.";
  }
  return errors;
}

function getBankDraftError(employee: Employee, formValue: unknown, supportingDoc?: UploadedFile | null): string | null {
  const value = (formValue ?? {}) as { bankAccounts?: BankAccount[] };
  const banks = (value.bankAccounts ?? []).filter((row) => rowHasInput(row as unknown as Record<string, unknown>));
  if (!banks.length) return "Add at least one bank account before saving.";
  if (!supportingDoc) return "Upload a supporting document for bank details before saving.";
  const merged = { ...employee, bankAccounts: banks } as Employee;
  const { fieldErrors, bankRowErrors } = validateBankStatutoryClient(merged, banks);
  if (hasValidationErrors(fieldErrors, bankRowErrors)) {
    return Object.values(fieldErrors)[0] ?? firstRowError(bankRowErrors as Record<number, Record<string, string>>);
  }
  return null;
}

export function validateAddNewRecordDraft(
  section: SectionKey,
  employee: Employee,
  formValue: unknown,
  supportingDoc?: UploadedFile | null,
): string | null {
  switch (section) {
    case "educationDetails": {
      const rows = Array.isArray(formValue) ? formValue : [];
      if (!rows.some((row) => rowHasInput(row as Record<string, unknown>))) return "Add at least one education record before saving.";
      return firstRowError(getEducationRequestErrors(rows));
    }
    case "familyDetails": {
      const rows = Array.isArray(formValue) ? formValue : [];
      if (!rows.some((row) => rowHasInput(row as Record<string, unknown>))) return "Add at least one family member before saving.";
      return firstRowError(getFamilyRequestErrors(rows));
    }
    case "nomineeDetails": {
      const rows = Array.isArray(formValue) ? formValue : [];
      if (!rows.some((row) => rowHasInput(row as Record<string, unknown>))) return "Add at least one nominee before saving.";
      // Max 3 nominees + 100% share per nominee type, checked against the
      // employee's existing (already approved) nominees as well.
      return firstRowError(getNomineeRequestErrors(rows, (employee.nominees ?? []) as unknown[]));
    }
    case "insuranceDetails": {
      const rows = Array.isArray(formValue) ? formValue : [];
      if (!rows.some((row) => rowHasInput(row as Record<string, unknown>))) return "Add at least one insurance record before saving.";
      return firstRowError(getInsuranceRequestErrors(rows));
    }
    case "previousEmployment": {
      const rows = Array.isArray(formValue) ? formValue : [];
      if (!rows.some((row) => rowHasInput(row as Record<string, unknown>))) return "Add at least one work experience record before saving.";
      return firstRowError(getWorkRequestErrors(rows));
    }
    case "bankAndStatutoryDetails":
      return getBankDraftError(employee, formValue, supportingDoc);
    case "passportAndVisa": {
      const errors = getPassportRequestErrors((formValue ?? {}) as Record<string, unknown>);
      return Object.values(errors)[0] ?? null;
    }
    default:
      return null;
  }
}

export function validateEmployeeProfileDraftSection(
  sectionKey: string,
  employeePatch: Record<string, unknown>,
  submitPayload?: unknown,
): string | null {
  if (sectionKey === "personal_details") {
    const errors = getProfileFieldErrors(employeePatch);
    return Object.values(errors)[0] ?? null;
  }
  if (sectionKey === "address_details") {
    const errors = getAddressFieldErrors(employeePatch);
    return Object.values(errors.current ?? {})[0] ?? Object.values(errors.permanent ?? {})[0] ?? null;
  }
  if (sectionKey === "medical_details") {
    const errors = getMedicalFieldErrors(employeePatch);
    return Object.values(errors)[0] ?? null;
  }
  if (sectionKey === "language_details") {
    const languages =
      (employeePatch.languages as unknown[] | undefined) ??
      ((submitPayload as { languages?: unknown[] } | undefined)?.languages) ??
      [];
    return firstRowError(getLanguageRequestErrors(languages));
  }
  if (sectionKey === "education_details") {
    const rows =
      (employeePatch.education as unknown[] | undefined) ??
      ((submitPayload as { education_details?: unknown[] } | undefined)?.education_details) ??
      [];
    return firstRowError(getEducationRequestErrors(rows));
  }
  if (sectionKey === "family_details") {
    const rows =
      (employeePatch.family as unknown[] | undefined) ??
      ((submitPayload as { family_details?: unknown[] } | undefined)?.family_details) ??
      [];
    return firstRowError(getFamilyRequestErrors(rows));
  }
  if (sectionKey === "nominee_details") {
    const rows =
      (employeePatch.nominees as unknown[] | undefined) ??
      ((submitPayload as { nominee_details?: unknown[] } | undefined)?.nominee_details) ??
      [];
    return firstRowError(getNomineeRequestErrors(rows));
  }
  if (sectionKey === "insurance_details") {
    const rows =
      (employeePatch.insurance as unknown[] | undefined) ??
      ((submitPayload as { insurance_details?: unknown[] } | undefined)?.insurance_details) ??
      [];
    return firstRowError(getInsuranceRequestErrors(rows));
  }
  if (sectionKey === "work_experience_details") {
    const rows =
      (employeePatch.workExperience as unknown[] | undefined) ??
      ((submitPayload as { work_experience?: unknown[] } | undefined)?.work_experience) ??
      [];
    return firstRowError(getWorkRequestErrors(rows));
  }
  if (sectionKey === "bank_statutory_details") {
    const banks =
      (employeePatch.bankAccounts as BankAccount[] | undefined) ??
      ((submitPayload as { bank_accounts?: BankAccount[] } | undefined)?.bank_accounts) ??
      [];
    const employee = employeePatch as Employee;
    const { fieldErrors, bankRowErrors } = validateBankStatutoryClient(employee, banks);
    return Object.values(fieldErrors)[0] ?? firstRowError(bankRowErrors as Record<number, Record<string, string>>);
  }
  if (sectionKey === "passport_visa_details") {
    return Object.values(getPassportRequestErrors(employeePatch))[0] ?? null;
  }
  return null;
}

export function validateSpecificFieldValue(field: ProfileRequestField, newValue: string): string | null {
  const value = text(newValue);
  const key = field.key.toLowerCase();
  const label = field.label.toLowerCase();

  if (field.inputType === "email" || label.includes("email")) return validateEmail(value);
  if (field.inputType === "tel" || label.includes("mobile") || label.includes("phone") || label.includes("contact")) {
    return validateMobile(value);
  }
  if (field.inputType === "date") {
    if (Number.isNaN(parseDate(value))) return "Enter a valid date.";
    if ((label.includes("birth") || label.includes("issue") || label.includes("start")) && isFutureDate(value)) {
      return `${field.label} cannot be in the future.`;
    }
  }
  if (key.includes("pannumber") || label.includes("pan number")) return validatePanNumber(value) ?? null;
  if (key.includes("aadhaarnumber") || label.includes("aadhaar")) return validateAadhaarNumber(value) ?? null;
  if (key.includes("ifsccode") || label.includes("ifsc")) return validateIfscCode(value, true) ?? null;
  if (key.includes("accountnumber") || label.includes("account number")) return validateAccountNumber(value, true) ?? null;
  if (key.includes("uannumber") || label.includes("uan")) return validateUanNumber(value) ?? null;
  if (key.includes("pfnumber") || label.includes("pf number")) return validatePfNumber(value) ?? null;
  if (key.includes("esinumber") || label.includes("esi number")) return validateEsiNumber(value) ?? null;
  if (key.includes("linnumber") || label.includes("lin number")) return validateLinNumber(value) ?? null;
  if (key.includes("passport") && label.includes("number")) return validatePassport(value);
  if (label.includes("%") || label.includes("percentage") || label.includes("cgpa")) {
    return validatePercentageCgpa(value);
  }
  if (label.includes("policy number") && !/^[A-Za-z0-9/-]{7,17}$/.test(value)) {
    return "Policy number must be 7 to 17 characters.";
  }
  if (label.includes("coverage amount")) {
    const amount = Number(value);
    if (!/^\d+(\.\d{1,2})?$/.test(value) || !Number.isFinite(amount) || amount <= 0) {
      return "Coverage amount must be greater than zero.";
    }
  }
  if (label.includes("pincode") || label.includes("postal")) return validatePostalCode(value);
  if (label.includes("first name")) return validateSingleName(value, "First name", true);
  if (label.includes("last name")) return validateSingleName(value, "Last name", true);
  if (label.includes("middle name")) return validateSingleName(value, "Middle name");
  if (label.includes("father")) return validatePersonName(value, "Father's name");
  if (label.includes("spouse")) return validatePersonName(value, "Spouse's name");
  if (label.includes("nominee name")) return validatePersonName(value, "Nominee name", true);
  if (label.includes("guardian name")) return validatePersonName(value, "Guardian name", true);
  if (label.includes("contact name") || label === "name") return validatePersonName(value, field.label, true);
  if (label.includes("address") || label.includes("landmark") || label.includes("responsibilities") || label.includes("reason") || label.includes("sponsor") || label.includes("identification mark")) {
    return validateAddressText(value, field.label, label.includes("responsibilities") ? 300 : 160);
  }
  if (label.includes("city") || label.includes("state") || label.includes("country") || label.includes("place") || label.includes("location") || label.includes("nationality") || label.includes("religion") || label.includes("caste") || label.includes("relationship") || label.includes("occupation") || label.includes("designation") || label.includes("job title") || label.includes("department") || label.includes("type") || label.includes("status") || label.includes("grade") || label.includes("language") || label.includes("proficiency")) {
    return validateSimpleText(value, field.label, 120);
  }
  return null;
}

export function validateSpecificRequestPayload(module: string, requestData: Record<string, unknown>): string | null {
  switch (module) {
    case "EDUCATION":
      return firstRowError(getEducationRequestErrors((requestData.education_details as unknown[]) ?? []));
    case "FAMILY":
      return firstRowError(getFamilyRequestErrors((requestData.family_details as unknown[]) ?? []));
    case "NOMINEE":
      return firstRowError(getNomineeRequestErrors((requestData.nominee_details as unknown[]) ?? []));
    case "INSURANCE":
      return firstRowError(getInsuranceRequestErrors((requestData.insurance_details as unknown[]) ?? []));
    case "EXPERIENCE":
      return firstRowError(getWorkRequestErrors((requestData.work_experience as unknown[]) ?? []));
    case "PASSPORT": {
      const rows = requestData.passport_visa_records as Array<Record<string, unknown>> | undefined;
      return Object.values(getPassportRequestErrors(rows?.[0] ?? requestData))[0] ?? null;
    }
    case "ADDRESS":
      return null;
    case "LANGUAGE":
      return firstRowError(getLanguageRequestErrors((requestData.language_details as unknown[]) ?? []));
    case "MEDICAL":
      return Object.values(getMedicalFieldErrors(requestData))[0] ?? null;
    default:
      return null;
  }
}
