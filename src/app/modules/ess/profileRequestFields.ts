import type { Employee } from "../../components/employees/mockData";
import {
  mapEducationToEssPayload,
  mapFamilyToEssPayload,
  mapNomineesToEssPayload,
  mapWorkExperienceRowToAdminPayload,
} from "../../utils/employeeApiMappers";

export type FieldInputType = "text" | "email" | "tel" | "date" | "textarea" | "boolean";

export interface ProfileRequestField {
  key: string;
  label: string;
  module: string;
  currentValue: unknown;
  inputType?: FieldInputType;
  buildData: (newValue: string, meta?: Record<string, unknown>) => Record<string, unknown>;
}

type SelfSection =
  | "profile"
  | "education"
  | "family"
  | "nominee"
  | "insurance"
  | "work"
  | "bank"
  | "passport"
  | "documents"
  | "language"
  | "medical"
  | "salary"
  | "myRequest";

type ListFieldDef = {
  readKeys: string[];
  updateKey: string;
  label: string;
  inputType?: FieldInputType;
  masterIdKey?: string;
};

const getAny = (source: Record<string, unknown>, keys: string[]): unknown => {
  for (const key of keys) {
    const value = source[key];
    if (value !== undefined && value !== null && value !== "") return value;
  }
  return "";
};

const replaceArrayItemValue = (
  rows: Record<string, unknown>[],
  index: number,
  key: string,
  value: string,
) =>
  rows.map((row, rowIndex) => (rowIndex === index ? { ...row, [key]: value } : row));

const mapBankAccountsToEssPayload = (rows: Record<string, unknown>[]) =>
  rows.map((row) => ({
    ...(row.id && !String(row.id).startsWith("bank-") && !String(row.id).startsWith("ba-")
      ? { id: row.id }
      : {}),
    bank: row.bank ?? row.bankName,
    bank_id: row.bank_id ?? row.bankId,
    account_no: row.account_no ?? row.accountNumber,
    ifsc: row.ifsc ?? row.ifsc_code ?? row.ifscCode,
    type: row.type ?? row.account_type ?? row.accountType,
    account_type_id: row.account_type_id ?? row.accountTypeId,
    primary: row.primary ?? row.is_primary ?? row.isPrimary,
    account_holder_name: row.account_holder_name ?? row.accountHolderName,
    branch_name: row.branch_name ?? row.branchName,
    payment_type_id: row.payment_type_id ?? row.paymentTypeId,
  }));

const replaceNomineeRowValue = (
  rows: Record<string, unknown>[],
  index: number,
  updateKey: string,
  value: string,
) =>
  rows.map((row, rowIndex) => {
    if (rowIndex !== index) return row;
    if (updateKey.startsWith("guardian.")) {
      const guardianKey = updateKey.slice("guardian.".length);
      const guardian = (row.guardian as Record<string, unknown> | undefined) ?? {};
      return { ...row, guardian: { ...guardian, [guardianKey]: value } };
    }
    return { ...row, [updateKey]: value };
  });

function listSectionFields(
  sectionLabel: string,
  module: string,
  payloadKey: string,
  rows: Record<string, unknown>[],
  fieldDefs: ListFieldDef[],
  buildPayload: (updatedRows: Record<string, unknown>[]) => unknown,
  replaceRow: (
    rows: Record<string, unknown>[],
    index: number,
    updateKey: string,
    value: string,
  ) => Record<string, unknown>[] = replaceArrayItemValue,
): ProfileRequestField[] {
  if (!rows.length) return [];

  return rows.flatMap((row, index) =>
    fieldDefs.map((def) => ({
      key: `${payloadKey}.${index}.${def.updateKey}`,
      label: `${def.label} — ${sectionLabel} ${index + 1}`,
      module,
      currentValue: getAny(row, def.readKeys),
      inputType:
        def.inputType ??
        (def.readKeys.some((key) => key.toLowerCase().includes("date")) ? "date" : "text"),
      buildData: (newValue: string, meta?: Record<string, unknown>) => {
        const coerced = def.inputType === "boolean" ? newValue === "true" : newValue;
        const updated = rows.map((row, rowIndex) => {
          if (rowIndex !== index) return row;
          const next = { ...row, [def.updateKey]: coerced };
          if (def.masterIdKey) {
            next[def.masterIdKey] = meta?.valueId ? String(meta.valueId) : undefined;
          }
          return next;
        });
        return { [payloadKey]: buildPayload(updated) };
      },
    })),
  );
}

const EDUCATION_FIELD_DEFS: ListFieldDef[] = [
  { readKeys: ["qualification"], updateKey: "qualification", label: "Qualification", masterIdKey: "qualification_id" },
  { readKeys: ["specialization"], updateKey: "specialization", label: "Specialization", masterIdKey: "specialization_id" },
  { readKeys: ["institutionName", "institution_name", "institution"], updateKey: "institutionName", label: "Institution Name", masterIdKey: "institution_id" },
  { readKeys: ["university", "university_name"], updateKey: "university", label: "University / Board", masterIdKey: "university_id" },
  { readKeys: ["fromDate", "from_date", "start_date"], updateKey: "fromDate", label: "From Date", inputType: "date" },
  { readKeys: ["toDate", "to_date", "end_date"], updateKey: "toDate", label: "To Date", inputType: "date" },
  { readKeys: ["percentageCgpa", "percentage_or_cgpa", "percentage_cgpa"], updateKey: "percentageCgpa", label: "Percentage / CGPA" },
  { readKeys: ["grade"], updateKey: "grade", label: "Grade" },
];

const FAMILY_FIELD_DEFS: ListFieldDef[] = [
  { readKeys: ["name"], updateKey: "name", label: "Name" },
  { readKeys: ["relationshipLabel", "relation_label", "relationship", "relation"], updateKey: "relationship", label: "Relationship", masterIdKey: "relation_id" },
  { readKeys: ["dob", "dateOfBirth", "date_of_birth"], updateKey: "dob", label: "Date of Birth", inputType: "date" },
  { readKeys: ["genderLabel", "gender_label", "gender"], updateKey: "gender", label: "Gender", masterIdKey: "gender_id" },
  { readKeys: ["bloodGroupLabel", "blood_group_label", "bloodGroup", "blood_group"], updateKey: "bloodGroup", label: "Blood Group", masterIdKey: "blood_group_id" },
  { readKeys: ["phone", "mobile_no"], updateKey: "phone", label: "Phone", inputType: "tel" },
  { readKeys: ["occupationLabel", "occupation_label", "occupation"], updateKey: "occupation", label: "Occupation", masterIdKey: "occupation_id" },
  { readKeys: ["isDependent", "is_dependent"], updateKey: "isDependent", label: "Dependent", inputType: "boolean" },
  { readKeys: ["isEmergencyContact", "emergency_contact"], updateKey: "isEmergencyContact", label: "Emergency Contact", inputType: "boolean" },
  { readKeys: ["isNominee", "is_nominee"], updateKey: "isNominee", label: "Is Nominee", inputType: "boolean" },
];

const WORK_FIELD_DEFS: ListFieldDef[] = [
  { readKeys: ["companyName", "company_name", "company"], updateKey: "companyName", label: "Company Name" },
  { readKeys: ["jobTitle", "designation", "job_title"], updateKey: "jobTitle", label: "Job Title" },
  { readKeys: ["employmentType", "employment_type"], updateKey: "employmentType", label: "Employment Type" },
  { readKeys: ["department"], updateKey: "department", label: "Department" },
  { readKeys: ["location"], updateKey: "location", label: "Location" },
  { readKeys: ["startDate", "start_date"], updateKey: "startDate", label: "Start Date", inputType: "date" },
  { readKeys: ["endDate", "end_date"], updateKey: "endDate", label: "End Date", inputType: "date" },
  { readKeys: ["reasonForLeaving", "reason_for_leaving"], updateKey: "reasonForLeaving", label: "Reason for Leaving" },
  { readKeys: ["responsibilities"], updateKey: "responsibilities", label: "Responsibilities", inputType: "textarea" },
  { readKeys: ["technologiesUsed", "technologies_used"], updateKey: "technologiesUsed", label: "Technologies Used" },
];

const NOMINEE_FIELD_DEFS: ListFieldDef[] = [
  { readKeys: ["nomineeName", "name"], updateKey: "nomineeName", label: "Nominee Name" },
  { readKeys: ["nomineeEmail", "email"], updateKey: "nomineeEmail", label: "Nominee Email", inputType: "email" },
  { readKeys: ["relationship", "relation"], updateKey: "relationship", label: "Relationship" },
  { readKeys: ["dateOfBirth", "date_of_birth"], updateKey: "dateOfBirth", label: "Date of Birth", inputType: "date" },
  { readKeys: ["contactNumber", "phone"], updateKey: "contactNumber", label: "Contact Number", inputType: "tel" },
  { readKeys: ["address"], updateKey: "address", label: "Address", inputType: "textarea" },
  { readKeys: ["nomineeType"], updateKey: "nomineeType", label: "Nominee Type" },
  { readKeys: ["epfPercentage", "epf_percentage", "share_percentage"], updateKey: "epfPercentage", label: "EPF (%)" },
  { readKeys: ["epsPercentage", "eps_percentage"], updateKey: "epsPercentage", label: "EPS (%)" },
  { readKeys: ["gratuityPercentage", "gratuity_percentage"], updateKey: "gratuityPercentage", label: "Gratuity (%)" },
  { readKeys: ["customPercentage", "custom_percentage"], updateKey: "customPercentage", label: "Custom (%)" },
  { readKeys: ["isMinor", "is_minor"], updateKey: "isMinor", label: "Minor Nominee", inputType: "boolean" },
  { readKeys: ["guardian.guardianName", "guardian.name"], updateKey: "guardian.guardianName", label: "Guardian Name" },
  { readKeys: ["guardian.relationshipWithMinor", "guardian.relationship"], updateKey: "guardian.relationshipWithMinor", label: "Guardian Relationship" },
  { readKeys: ["guardian.contactNumber", "guardian.phone"], updateKey: "guardian.contactNumber", label: "Guardian Contact", inputType: "tel" },
  { readKeys: ["guardian.dateOfBirth", "guardian.dob"], updateKey: "guardian.dateOfBirth", label: "Guardian DOB", inputType: "date" },
  { readKeys: ["guardian.address"], updateKey: "guardian.address", label: "Guardian Address", inputType: "textarea" },
];

const INSURANCE_FIELD_DEFS: ListFieldDef[] = [
  { readKeys: ["insuranceProvider", "insurance_provider", "provider"], updateKey: "insuranceProvider", label: "Insurance Provider" },
  { readKeys: ["policyNumber", "policy_number"], updateKey: "policyNumber", label: "Policy Number" },
  { readKeys: ["coverageType", "coverage_type"], updateKey: "coverageType", label: "Coverage Type" },
  { readKeys: ["coverageAmount", "coverage_amount"], updateKey: "coverageAmount", label: "Coverage Amount" },
  { readKeys: ["validTill", "valid_till", "end_date"], updateKey: "validTill", label: "Valid Till", inputType: "date" },
  { readKeys: ["dependentsCovered", "dependents_covered"], updateKey: "dependentsCovered", label: "Dependents Covered" },
];

function normalizeAddressRow(address: Record<string, unknown> | undefined, type: "CURRENT" | "PERMANENT") {
  return {
    id: getAny(address ?? {}, ["id", "apiId"]),
    address_type: getAny(address ?? {}, ["address_type", "addressType"]) || type,
    address_line1: getAny(address ?? {}, ["address_line1", "addressLine1"]),
    address_line2: getAny(address ?? {}, ["address_line2", "addressLine2"]),
    landmark: getAny(address ?? {}, ["landmark"]),
    city_id: getAny(address ?? {}, ["city_id", "cityId"]),
    city: getAny(address ?? {}, ["city"]),
    state_id: getAny(address ?? {}, ["state_id", "stateId"]),
    state: getAny(address ?? {}, ["state"]),
    country_id: getAny(address ?? {}, ["country_id", "countryId"]),
    country: getAny(address ?? {}, ["country"]),
    pincode: getAny(address ?? {}, ["pincode", "pinCode", "postalCode"]),
    start_date: getAny(address ?? {}, ["start_date", "startDate"]),
    to_date: getAny(address ?? {}, ["to_date", "toDate"]),
    is_same_as_permanent: Boolean(getAny(address ?? {}, ["is_same_as_permanent", "isSameAsPermanent"])),
  };
}

function getGuardianValue(row: Record<string, unknown>, key: string): unknown {
  if (!key.startsWith("guardian.")) return getAny(row, [key]);
  const guardianKey = key.slice("guardian.".length);
  const guardian = (row.guardian as Record<string, unknown> | undefined) ?? {};
  const altKeys =
    guardianKey === "guardianName"
      ? ["guardianName", "name"]
      : guardianKey === "relationshipWithMinor"
        ? ["relationshipWithMinor", "relationship"]
        : guardianKey === "contactNumber"
          ? ["contactNumber", "phone"]
          : [guardianKey];
  return getAny(guardian, altKeys);
}

function nomineeSectionFields(rows: Record<string, unknown>[]): ProfileRequestField[] {
  if (!rows.length) return [];
  return rows.flatMap((row, index) =>
    NOMINEE_FIELD_DEFS.map((def) => ({
      key: `nominee.${index}.${def.updateKey}`,
      label: `${def.label} — Nominee ${index + 1}`,
      module: "NOMINEE",
      currentValue: def.readKeys[0].startsWith("guardian.")
        ? getGuardianValue(row, def.readKeys[0])
        : getAny(row, def.readKeys),
      inputType: def.inputType ?? (def.updateKey.toLowerCase().includes("date") ? "date" : "text"),
      buildData: (newValue: string) => ({
        nominee_details: mapNomineesToEssPayload(
          replaceNomineeRowValue(rows, index, def.updateKey, newValue) as Employee["nominees"],
        ),
      }),
    })),
  );
}

export function getProfileRequestFields(
  section: SelfSection,
  employee: Employee,
  documentKeys: Array<{ key: string; label: string }>,
): ProfileRequestField[] {
  const field = (
    key: string,
    label: string,
    module: string,
    currentValue: unknown,
    backendKey: string,
    inputType: FieldInputType = "text",
  ): ProfileRequestField => ({
    key,
    label,
    module,
    currentValue,
    inputType,
    buildData: (newValue) => ({ [backendKey]: newValue }),
  });

  if (section === "profile") {
    return [
      field("firstName", "First Name", "PROFILE", employee.firstName, "first_name"),
      field("middleName", "Middle Name", "PROFILE", employee.middleName, "middle_name"),
      field("lastName", "Last Name", "PROFILE", employee.lastName, "last_name"),
      field("fathersName", "Father's Name", "PERSONAL", employee.fathersName, "father_name"),
      field("spouseName", "Spouse's Name", "PERSONAL", employee.spouseName, "spouse_name"),
      field("dateOfBirth", "Date of Birth", "PERSONAL", employee.dateOfBirth, "date_of_birth", "date"),
      field("actualDob", "Actual DOB", "PERSONAL", employee.actualDob, "actual_dob", "date"),
      field("placeOfBirth", "Place of Birth", "PERSONAL", employee.placeOfBirth, "place_of_birth"),
      field("gender", "Gender", "PERSONAL", employee.gender, "gender"),
      field("maritalStatus", "Marital Status", "PERSONAL", employee.maritalStatus, "marital_status"),
      field("bloodGroup", "Blood Group", "PERSONAL", employee.bloodGroup, "blood_group"),
      field("nationality", "Nationality", "PERSONAL", employee.nationality, "nationality"),
      field("religion", "Religion", "PERSONAL", employee.religion, "religion"),
      field("caste", "Caste", "PERSONAL", employee.caste, "caste"),
      field("casteCategory", "Caste Category", "PERSONAL", employee.casteCategory, "caste_category"),
      field("identificationMark", "Identification Mark", "PERSONAL", employee.identificationMark, "identification_mark"),
      field("isPhysicallyChallenged", "Physically Challenged", "PERSONAL", employee.isPhysicallyChallenged, "is_physically_challenged", "boolean"),
      field("isInternationalEmployee", "International Employee", "PERSONAL", employee.isInternationalEmployee, "is_international_employee", "boolean"),
      field("passportSizePhotoUrl", "Passport Size Photo", "PERSONAL", employee.passportSizePhotoUrl, "passport_size_photo_url"),
      field(
        "alternateMobile",
        "Alternate Mobile No",
        "PROFILE",
        employee.alternateMobile,
        "alternate_mobile_number",
        "tel",
      ),
    ];
  }

  if (section === "education") {
    const rows = [...(employee.education ?? [])] as Record<string, unknown>[];
    return listSectionFields(
      "Record",
      "EDUCATION",
      "education_details",
      rows,
      EDUCATION_FIELD_DEFS,
      (updated) => mapEducationToEssPayload(updated as Employee["education"]),
    );
  }

  if (section === "family") {
    const rows = [
      ...((employee.family ?? (employee as Employee & { familyMembers?: Employee["family"] }).familyMembers) ?? []),
    ] as Record<string, unknown>[];
    return listSectionFields(
      "Member",
      "FAMILY",
      "family_details",
      rows,
      FAMILY_FIELD_DEFS,
      (updated) => mapFamilyToEssPayload(updated as Employee["family"]),
    );
  }

  if (section === "work") {
    const rows = [...(employee.workExperience ?? [])] as Record<string, unknown>[];
    if (!rows.length) return [];
    return rows.flatMap((row, index) =>
      WORK_FIELD_DEFS.map((def) => ({
        key: `work.${index}.${def.updateKey}`,
        label: `${def.label} — Record ${index + 1}`,
        module: "EXPERIENCE",
        currentValue: getAny(row, def.readKeys),
        inputType:
          def.inputType ??
          (def.readKeys.some((key) => key.toLowerCase().includes("date")) ? "date" : "text"),
        buildData: (newValue: string) => {
          const updated = replaceArrayItemValue(rows, index, def.updateKey, newValue) as Employee["workExperience"];
          return {
            work_experience: updated.map((item) => mapWorkExperienceRowToAdminPayload(item)),
          };
        },
      })),
    );
  }

  if (section === "nominee") {
    return nomineeSectionFields([...(employee.nominees ?? [])] as Record<string, unknown>[]);
  }

  if (section === "insurance") {
    const rows = [...(employee.insurance ?? [])] as Record<string, unknown>[];
    return listSectionFields(
      "Record",
      "INSURANCE",
      "insurance_details",
      rows,
      INSURANCE_FIELD_DEFS,
      (updated) => updated,
    );
  }

  if (section === "bank") {
    const accounts = [...(employee.bankAccounts ?? [])] as Record<string, unknown>[];
    const accountFields = accounts.flatMap((row, index) =>
      [
        { readKeys: ["accountHolderName", "account_holder_name"], updateKey: "accountHolderName", label: "Account Holder Name" },
        { readKeys: ["accountNumber", "account_number"], updateKey: "accountNumber", label: "Account Number" },
        { readKeys: ["ifscCode", "ifsc_code"], updateKey: "ifscCode", label: "IFSC Code" },
        { readKeys: ["branchName", "branch_name"], updateKey: "branchName", label: "Branch Name" },
        { readKeys: ["accountType", "account_type"], updateKey: "accountType", label: "Account Type" },
        { readKeys: ["paymentType", "payment_type"], updateKey: "paymentType", label: "Payment Type" },
      ].map((def) => ({
        key: `bank.${index}.${def.updateKey}`,
        label: `${def.label} — Account ${index + 1}`,
        module: "BANK",
        currentValue: getAny(row, def.readKeys),
        buildData: (newValue: string) => ({
          bank_accounts: mapBankAccountsToEssPayload(
            replaceArrayItemValue(accounts, index, def.updateKey, newValue),
          ),
        }),
      })),
    );
    const statutoryFields = [
      field("panNumber", "PAN Number", "BANK", employee.panNumber, "pan_number"),
      field("aadhaarNumber", "Aadhaar Number", "BANK", employee.aadhaarNumber, "aadhaar_number"),
      field("uanNumber", "UAN Number", "BANK", employee.uanNumber, "uan_number"),
      field("pfNumber", "PF Number", "BANK", employee.pfNumber, "pf_number"),
      field("esiNumber", "ESI Number", "BANK", employee.esiNumber, "esic_number"),
    ].map((entry) =>
      entry.module === "BANK" && !entry.key.startsWith("bank.")
        ? { ...entry, buildData: (newValue: string) => ({ statutory_details: entry.buildData(newValue) }) }
        : entry,
    );
    return [...accountFields, ...statutoryFields];
  }

  if (section === "passport") {
    const rows = [
      {
        passport_number: employee.passportNumber,
        passport_holder_name: employee.passportHolderName,
        issue_date: employee.passportIssueDate,
        issue_place: employee.passportPlaceOfIssue,
        issue_country: employee.passportCountryOfIssue,
        passport_category: employee.passportCategory,
        passport_status: employee.passportStatus,
        nationality: employee.nationality,
        expiry_date: employee.passportExpiry,
        visa_number: employee.visaNumber,
        visa_type: employee.visaType,
        visa_status: employee.visaStatus,
        visa_country: employee.visaCountry,
        visa_sponsor: employee.visaSponsor,
        visa_issue_date: employee.visaIssueDate,
        visa_expiry_date: employee.visaExpiry,
      },
    ];
    return Object.entries(rows[0]).map(([key, value]) => ({
      key: `passport.${key}`,
      label: key.replace(/_/g, " ").replace(/\b\w/g, (match: string) => match.toUpperCase()),
      module: "PASSPORT",
      currentValue: value,
      inputType: key.includes("date") ? "date" : "text",
      buildData: (newValue: string) => ({
        passport_visa_records: replaceArrayItemValue(rows, 0, key, newValue),
      }),
    }));
  }

  if (section === "documents") {
    return documentKeys.map(({ key, label }) => ({
      key: `documents.${key}`,
      label,
      module: "DOCUMENT",
      currentValue: employee.employeeDocuments?.[key]?.fileName ?? "",
      buildData: (newValue: string) => ({
        document_name: label,
        remarks: newValue,
      }),
    }));
  }

  return [];
}

export function getAddressRequestFields(employee: Employee): ProfileRequestField[] {
  const current = normalizeAddressRow(employee.currentAddress as Record<string, unknown> | undefined, "CURRENT");
  const permanent = normalizeAddressRow(employee.permanentAddress as Record<string, unknown> | undefined, "PERMANENT");
  const make = (
    type: "current_address" | "permanent_address",
    row: Record<string, unknown>,
    key: string,
    label: string,
  ): ProfileRequestField => ({
    key: `${type}.${key}`,
    label,
    module: "ADDRESS",
    currentValue: row[key],
    buildData: (newValue) => ({
      [type]: {
        ...(row.id ? { id: row.id } : {}),
        address_type: row.address_type,
        [key]: newValue,
      },
    }),
  });
  const makeLocation = (
    type: "current_address" | "permanent_address",
    row: Record<string, unknown>,
    key: "city" | "state" | "country",
    label: string,
  ): ProfileRequestField => {
    const idKey = `${key}_id`;
    return {
      key: `${type}.${key}`,
      label,
      module: "ADDRESS",
      currentValue: row[key],
      buildData: (newValue, meta) => ({
        [type]: {
          ...(row.id ? { id: row.id } : {}),
          address_type: row.address_type,
          [key]: newValue,
          [idKey]: meta?.valueId ?? newValue,
        },
      }),
    };
  };
  return [
    make("current_address", current, "address_line1", "Current Address Line 1"),
    make("current_address", current, "address_line2", "Current Address Line 2"),
    make("current_address", current, "landmark", "Current Landmark"),
    makeLocation("current_address", current, "city", "Current City"),
    makeLocation("current_address", current, "state", "Current State"),
    makeLocation("current_address", current, "country", "Current Country"),
    make("current_address", current, "pincode", "Current Pincode"),
    make("permanent_address", permanent, "address_line1", "Permanent Address Line 1"),
    make("permanent_address", permanent, "address_line2", "Permanent Address Line 2"),
    make("permanent_address", permanent, "landmark", "Permanent Landmark"),
    makeLocation("permanent_address", permanent, "city", "Permanent City"),
    makeLocation("permanent_address", permanent, "state", "Permanent State"),
    makeLocation("permanent_address", permanent, "country", "Permanent Country"),
    make("permanent_address", permanent, "pincode", "Permanent Pincode"),
  ];
}
