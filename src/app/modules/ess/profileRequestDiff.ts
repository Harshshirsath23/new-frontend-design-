export interface ProfileDiffRow {
  field: string;
  oldValue: string;
  newValue: string;
}

const ARRAY_SECTION_KEYS = new Set([
  "work_experience",
  "work_experience_details",
  "education_details",
  "family_details",
  "family_members",
  "nominee_details",
  "nominees",
  "insurance_details",
  "insurance_policies",
  "language_details",
  "languages",
  "bank_accounts",
  "passport_visa_records",
]);

const SECTION_LABELS: Record<string, string> = {
  work_experience: "Work Experience",
  work_experience_details: "Work Experience",
  education_details: "Education",
  family_details: "Family",
  family_members: "Family",
  nominee_details: "Nominee",
  nominees: "Nominee",
  insurance_details: "Insurance",
  insurance_policies: "Insurance",
  language_details: "Language",
  languages: "Language",
  bank_accounts: "Bank Account",
  passport_visa_records: "Passport / Visa",
  current_address: "Current Address",
  permanent_address: "Permanent Address",
  personal_details: "Personal",
  employment_details: "Employment",
  statutory_details: "Statutory",
  address_details: "Address",
};

const FIELD_LABELS: Record<string, string> = {
  first_name: "First Name",
  middle_name: "Middle Name",
  last_name: "Last Name",
  preferred_name: "Preferred Name",
  personal_email: "Personal Email",
  personal_mobile: "Phone",
  alternate_mobile_number: "Alternate Mobile",
  date_of_birth: "Date of Birth",
  actual_dob: "Actual Date of Birth",
  place_of_birth: "Place of Birth",
  marital_status: "Marital Status",
  blood_group: "Blood Group",
  fathers_name: "Father's Name",
  father_name: "Father's Name",
  mother_name: "Mother's Name",
  spouse_name: "Spouse Name",
  identification_mark: "Identification Mark",
  is_physically_challenged: "Physically Challenged",
  is_international_employee: "International Employee",
  passport_size_photo_url: "Passport Size Photo",
  passport_size_photo_file_name: "Passport Size Photo",
  job_title: "Job Title",
  company_name: "Company Name",
  employment_type: "Employment Type",
  department: "Department",
  start_date: "Start Date",
  end_date: "End Date",
  reason_for_leaving: "Reason for Leaving",
  technologies_used: "Technologies Used",
  responsibilities: "Responsibilities",
  location: "Location",
  last_ctc: "Last CTC",
  designation: "Designation",
  qualification: "Qualification",
  specialization: "Specialization",
  institution_name: "Institution Name",
  university_name: "University",
  university: "University",
  from_date: "From Date",
  to_date: "To Date",
  grade_or_cgpa: "Percentage / CGPA",
  percentage_cgpa: "Percentage / CGPA",
  grade: "Grade",
  name: "Name",
  relationship: "Relationship",
  relation: "Relationship",
  date_of_birth_member: "Date of Birth",
  gender: "Gender",
  phone: "Phone",
  occupation: "Occupation",
  is_dependent: "Dependent",
  is_emergency_contact: "Emergency Contact",
  nominee_name: "Nominee Name",
  contact_number: "Contact Number",
  address: "Address",
  share_percentage: "Share Percentage",
  epf_percentage: "EPF (%)",
  eps_percentage: "EPS (%)",
  gratuity_percentage: "Gratuity (%)",
  custom_percentage: "Custom (%)",
  insurance_provider: "Insurance Provider",
  policy_number: "Policy Number",
  coverage_type: "Coverage Type",
  coverage_amount: "Coverage Amount",
  valid_till: "Valid Till",
  dependents_covered: "Dependents Covered",
  language: "Language",
  proficiency: "Proficiency",
  can_read: "Can Read",
  can_write: "Can Write",
  can_speak: "Can Speak",
  account_number: "Account Number",
  account_no: "Account Number",
  ifsc_code: "IFSC Code",
  ifsc: "IFSC Code",
  bank_name: "Bank Name",
  account_type: "Account Type",
  account_holder_name: "Account Holder Name",
  pan_number: "PAN Number",
  aadhaar_number: "Aadhaar Number",
  uan_number: "UAN Number",
  pf_number: "PF Number",
  esi_number: "ESI Number",
  passport_number: "Passport Number",
  passport_holder_name: "Passport Holder Name",
  passport_issue_date: "Issue Date",
  passport_expiry: "Expiry Date",
  visa_number: "Visa Number",
  visa_type: "Visa Type",
  visa_status: "Visa Status",
  visa_country: "Visa Country",
  visa_sponsor: "Visa Sponsor",
  visa_issue_date: "Visa Issue Date",
  visa_expiry: "Visa Expiry",
  visa_expiry_date: "Visa Expiry",
  address_line1: "Address Line 1",
  address_line2: "Address Line 2",
  landmark: "Landmark",
  pincode: "Pincode",
  city: "City",
  state: "State",
  country: "Country",
};

function camelToSnake(value: string): string {
  return value
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/-/g, "_")
    .toLowerCase();
}

function humanizeKey(key: string): string {
  return camelToSnake(key)
    .split("_")
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function canonicalFieldKey(key: string): string {
  return camelToSnake(key);
}

function shouldSkipFieldKey(key: string): boolean {
  const k = canonicalFieldKey(key);
  if (!k || k === "id" || k.endsWith("_id")) return true;
  if (k.startsWith("_")) return true;
  if (k.endsWith("_label")) return true;
  if (k.includes("data_url") || k.includes("dataurl")) return true;
  if (k.endsWith("_url") || k === "url") return true;
  if (k.includes("file_name") || k.includes("filename")) return true;
  if (k.includes("mime_type") || k.includes("mimetype")) return true;
  if (
    [
      "remove",
      "delete",
      "is_current",
      "index",
      "created_at",
      "updated_at",
      "supporting_document",
      "employee_remarks",
      "remarks",
      "submit_for_approval",
    ].includes(k)
  ) {
    return true;
  }
  return false;
}

function stringifyValue(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "number") return String(value);
  if (typeof value === "string") return value.trim();
  if (Array.isArray(value)) return value.length ? JSON.stringify(value) : "";
  if (typeof value === "object") return "";
  return String(value);
}

function normalizeArray(value: unknown): Record<string, unknown>[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item) => item && typeof item === "object") as Record<string, unknown>[];
}

function pickFieldValue(record: Record<string, unknown> | undefined, canonKey: string): unknown {
  if (!record) return undefined;
  if (canonKey in record) return record[canonKey];
  const camel = canonKey.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase());
  if (camel in record) return record[camel];
  for (const [k, v] of Object.entries(record)) {
    if (canonicalFieldKey(k) === canonKey) return v;
  }
  return undefined;
}

function stringifyFieldValue(record: Record<string, unknown> | undefined, canonKey: string): string {
  const labelVal = pickFieldValue(record, `${canonKey}_label`);
  if (labelVal !== undefined && labelVal !== null && String(labelVal).trim()) {
    return stringifyValue(labelVal);
  }
  return stringifyValue(pickFieldValue(record, canonKey));
}

function formatArrayFieldLabel(_sectionKey: string, _index: number, fieldKey: string): string {
  return FIELD_LABELS[fieldKey] ?? humanizeKey(fieldKey);
}

function formatScalarFieldLabel(path: string): string {
  const arrayMatch = path.match(/^(.+?)\[(\d+)\]\.(.+)$/);
  if (arrayMatch) {
    const [, section, index, field] = arrayMatch;
    return formatArrayFieldLabel(section, Number(index), canonicalFieldKey(field));
  }
  const leaf = path.split(".").pop() ?? path;
  return FIELD_LABELS[canonicalFieldKey(leaf)] ?? humanizeKey(leaf);
}

function diffArrayRecords(
  sectionKey: string,
  oldArr: Record<string, unknown>[],
  newArr: Record<string, unknown>[],
): ProfileDiffRow[] {
  const rows: ProfileDiffRow[] = [];
  const maxIdx = Math.max(oldArr.length, newArr.length);

  for (let i = 0; i < maxIdx; i += 1) {
    const oldRec = oldArr[i];
    const newRec = newArr[i];
    const isNewRecord = !oldRec && Boolean(newRec);
    const fieldKeys = new Set<string>();

    if (oldRec) Object.keys(oldRec).forEach((k) => fieldKeys.add(canonicalFieldKey(k)));
    if (newRec) Object.keys(newRec).forEach((k) => fieldKeys.add(canonicalFieldKey(k)));

    for (const canonKey of fieldKeys) {
      if (shouldSkipFieldKey(canonKey)) continue;

      const oldVal = stringifyFieldValue(oldRec, canonKey);
      const newVal = stringifyFieldValue(newRec, canonKey);

      if (oldVal === newVal) continue;
      if (!oldVal && !newVal) continue;
      if (isNewRecord && !newVal) continue;
      if (!isNewRecord && !newVal) continue;

      rows.push({
        field: formatArrayFieldLabel(sectionKey, i, canonKey),
        oldValue: oldVal,
        newValue: newVal,
      });
    }
  }

  return rows;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function diffScalars(
  oldObj: Record<string, unknown>,
  newObj: Record<string, unknown>,
  skipTopKeys: Set<string>,
  prefix = "",
): ProfileDiffRow[] {
  const rows: ProfileDiffRow[] = [];
  const keys = new Set([...Object.keys(oldObj), ...Object.keys(newObj)]);

  for (const key of keys) {
    if (!prefix && skipTopKeys.has(key)) continue;

    const oldV = oldObj[key];
    const newV = newObj[key];

    if (Array.isArray(oldV) || Array.isArray(newV)) continue;

    if (isPlainObject(oldV) || isPlainObject(newV)) {
      if (isPlainObject(oldV) && isPlainObject(newV)) {
        const nextPrefix = prefix ? `${prefix}.${key}` : key;
        rows.push(...diffScalars(oldV, newV, skipTopKeys, nextPrefix));
      }
      continue;
    }

    const canonKey = canonicalFieldKey(key);
    if (shouldSkipFieldKey(canonKey)) continue;

    const oldStr = stringifyValue(oldV);
    const newStr = stringifyValue(newV);
    if (oldStr === newStr) continue;
    if (!oldStr && !newStr) continue;

    const path = prefix ? `${prefix}.${key}` : key;
    rows.push({
      field: formatScalarFieldLabel(path),
      oldValue: oldStr,
      newValue: newStr,
    });
  }

  return rows;
}

function asRecord(value: unknown): Record<string, unknown> {
  if (!isPlainObject(value)) return {};
  return value;
}

/** Build admin-friendly diff rows: human labels, only meaningful changes. */
export function buildProfileDiffRows(oldValue: unknown, newValue: unknown): ProfileDiffRow[] {
  const oldObj = asRecord(oldValue);
  const newObj = asRecord(newValue);
  const rows: ProfileDiffRow[] = [];

  for (const sectionKey of ARRAY_SECTION_KEYS) {
    const oldArr = normalizeArray(oldObj[sectionKey]);
    const newArr = normalizeArray(newObj[sectionKey]);
    if (!oldArr.length && !newArr.length) continue;
    rows.push(...diffArrayRecords(sectionKey, oldArr, newArr));
  }

  rows.push(...diffScalars(oldObj, newObj, ARRAY_SECTION_KEYS));

  const seen = new Set<string>();
  return rows.filter((row) => {
    const sig = `${row.field}::${row.oldValue}::${row.newValue}`;
    if (seen.has(sig)) return false;
    seen.add(sig);
    return true;
  });
}

/** @deprecated Use buildProfileDiffRows */
export const buildDiffRows = buildProfileDiffRows;
