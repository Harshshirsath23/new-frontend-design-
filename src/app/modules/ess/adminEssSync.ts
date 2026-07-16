import type { Employee, NomineeEntry as AdminNominee } from "../../components/employees/mockData";
import type {
  EducationDetail,
  EmployeeProfile,
  FamilyMember,
  InsuranceDetail,
  LanguageDetail as EssLanguage,
  NomineeDetail,
  SectionKey,
} from "./types";
import type { EducationEntry, InsuranceEntry, WorkExperienceEntry } from "../../components/employees/mockData";

const splitName = (full: string) => {
  const p = full.trim().split(/\s+/);
  return {
    firstName: p[0] || "",
    middleName: p.length > 2 ? p.slice(1, -1).join(" ") : "",
    lastName: p.length > 1 ? p[p.length - 1] : "",
  };
};

/** Merge canonical admin employee row into ESS profile for shared employee-owned fields. */
export function mergeAdminEmployeeIntoEssProfile(admin: Employee, profile: EmployeeProfile): EmployeeProfile {
  const nameParts = admin.firstName
    ? { firstName: admin.firstName, middleName: admin.middleName || "", lastName: admin.lastName || "" }
    : splitName(admin.name);

  const languages: EssLanguage[] = (admin.languages || []).map((l, i) => ({
    id: `lng-sync-${admin.id}-${i}`,
    language: l.language,
    proficiencyLevel: (l.proficiency as EssLanguage["proficiencyLevel"]) || "Intermediate",
    canRead: l.canRead,
    canWrite: l.canWrite,
    canSpeak: l.canSpeak,
  }));

  const familyDetails: FamilyMember[] = (admin.family || []).map((m, i) => ({
    id: `fam-sync-${admin.id}-${i}`,
    name: m.name,
    relation: m.relationship,
    dateOfBirth: m.dob || "",
    gender: m.gender || "",
    bloodGroup: m.bloodGroup || "",
    phone: m.phone || "",
    occupation: m.occupation || "",
    isDependent: Boolean(m.isDependent),
    emergencyContact: Boolean(m.isEmergencyContact),
  }));

  const educationDetails: EducationDetail[] = (admin.education || []).map((ed: EducationEntry, i) => ({
    id: `edu-sync-${admin.id}-${i}`,
    qualification: ed.qualification || "",
    specialization: ed.specialization || "",
    institutionName: ed.institutionName || "",
    university: ed.university || "",
    fromDate: ed.fromDate || "",
    toDate: ed.toDate || "",
    percentageCgpa: ed.percentageCgpa || "",
    grade: ed.grade || "",
  }));

  const insurancePolicies = admin.insurance || [];
  const primaryInsurance: InsuranceEntry | undefined = insurancePolicies[0];
  const insuranceDetails: InsuranceDetail = primaryInsurance
    ? {
        policyNumber: primaryInsurance.policyNumber || "",
        provider: primaryInsurance.insuranceProvider || "",
        startDate: "",
        endDate: primaryInsurance.validTill || "",
        coverageAmount: primaryInsurance.coverageAmount || "",
        nomineeName: primaryInsurance.dependentsCovered || "",
      }
    : profile.insuranceDetails;

  const nomineeDetails: NomineeDetail[] = (admin.nominees || []).map((n: AdminNominee, i) => ({
    id: n.id || `nom-sync-${i}`,
    name: n.nomineeName,
    relation: n.relationship,
    sharePercentage: (n as AdminNominee & { sharePercentage?: string }).sharePercentage ?? n.epfPercentage ?? "",
    phone: n.contactNumber,
    dateOfBirth: n.dateOfBirth,
    address: n.address,
    idProofFileName: n.idProofFileName,
    epfPercentage: n.epfPercentage || "",
    epsPercentage: n.epsPercentage || "",
    gratuityPercentage: n.gratuityPercentage || "",
    customPercentage: n.customPercentage || "",
    nomineeType: n.nomineeType || "EPF",
    isMinor: Boolean(n.isMinor),
    guardian: n.guardian || undefined,
  }));

  return {
    ...profile,
    profile: {
      ...profile.profile,
      ...nameParts,
      personalMobile: admin.phone || profile.profile.personalMobile,
      personalEmail: admin.email || profile.profile.personalEmail,
      workMobile: profile.profile.workMobile,
      alternateMobileNumber: admin.alternateMobile ?? (profile.profile as any).alternateMobileNumber ?? "",
      officialEmail: (profile.profile as any).officialEmail || admin.email || profile.profile.personalEmail,
      emergencyContactName: admin.emergencyContact?.name ?? profile.profile.emergencyContactName,
      emergencyContactNumber: admin.emergencyContact?.phone ?? profile.profile.emergencyContactNumber,
    },
    personalDetails: {
      ...profile.personalDetails,
      dateOfBirth: admin.dateOfBirth || profile.personalDetails.dateOfBirth,
      actualDateOfBirth: admin.actualDob || profile.personalDetails.actualDateOfBirth,
      gender: admin.gender || profile.personalDetails.gender,
      bloodGroup: admin.bloodGroup || profile.personalDetails.bloodGroup,
      maritalStatus: admin.maritalStatus || profile.personalDetails.maritalStatus,
      spouseName: admin.spouseName || profile.personalDetails.spouseName,
      fatherName: admin.fathersName || profile.personalDetails.fatherName,
      placeOfBirth: admin.placeOfBirth || profile.personalDetails.placeOfBirth,
      nationality: admin.nationality || profile.personalDetails.nationality,
      religion: admin.religion || profile.personalDetails.religion,
      residentialStatus: admin.residentialStatus || profile.personalDetails.residentialStatus,
      identificationMark: admin.identificationMark || profile.personalDetails.identificationMark,
      panNumber: admin.panNumber || profile.personalDetails.panNumber,
      aadhaarNumber: admin.aadhaarNumber || profile.personalDetails.aadhaarNumber,
      passportNumber: admin.passportNumber || profile.personalDetails.passportNumber,
      uanNumber: admin.uanNumber || profile.personalDetails.uanNumber,
      physicallyChallenged: admin.isPhysicallyChallenged ?? profile.personalDetails.physicallyChallenged,
      internationalEmployee: admin.isInternationalEmployee ?? profile.personalDetails.internationalEmployee,
    },
    addresses: {
      current: {
        addressLine1: admin.currentAddress?.addressLine1 ?? profile.addresses.current.addressLine1,
        addressLine2: admin.currentAddress?.addressLine2 ?? profile.addresses.current.addressLine2,
        landmark: admin.currentAddress?.landmark ?? profile.addresses.current.landmark,
        city: admin.currentAddress?.city ?? profile.addresses.current.city,
        state: admin.currentAddress?.state ?? profile.addresses.current.state,
        country: admin.currentAddress?.country ?? profile.addresses.current.country,
        pincode: admin.currentAddress?.pincode ?? profile.addresses.current.pincode,
      },
      permanent: {
        addressLine1: admin.permanentAddress?.addressLine1 ?? profile.addresses.permanent.addressLine1,
        addressLine2: admin.permanentAddress?.addressLine2 ?? profile.addresses.permanent.addressLine2,
        landmark: admin.permanentAddress?.landmark ?? profile.addresses.permanent.landmark,
        city: admin.permanentAddress?.city ?? profile.addresses.permanent.city,
        state: admin.permanentAddress?.state ?? profile.addresses.permanent.state,
        country: admin.permanentAddress?.country ?? profile.addresses.permanent.country,
        pincode: admin.permanentAddress?.pincode ?? profile.addresses.permanent.pincode,
      },
      temporary: profile.addresses.temporary,
    },
    languageDetails: languages.length ? languages : profile.languageDetails,
    familyDetails: familyDetails.length ? familyDetails : profile.familyDetails,
    educationDetails: educationDetails.length ? educationDetails : profile.educationDetails,
    nomineeDetails: nomineeDetails.length ? nomineeDetails : profile.nomineeDetails,
    insuranceDetails,
    employmentDetails: {
      ...profile.employmentDetails,
      department: admin.department || profile.employmentDetails.department,
      designation: admin.designation || profile.employmentDetails.designation,
      workLocation: admin.location || profile.employmentDetails.workLocation,
      employeeStatus: admin.status || profile.employmentDetails.employeeStatus,
      reportingManager: admin.reportingTo || profile.employmentDetails.reportingManager,
      employmentType: admin.employeeType || profile.employmentDetails.employmentType,
      employeeCategory: admin.employeeCategory || profile.employmentDetails.employeeCategory,
      shift: admin.shift || profile.employmentDetails.shift,
      noticePeriod: admin.noticePeriodDays || admin.noticePeriod || profile.employmentDetails.noticePeriod,
      functionalManager: admin.functionalManager || profile.employmentDetails.functionalManager,
      hrPartner: admin.hrPartner || profile.employmentDetails.hrPartner,
    },
    employeeDocuments: {
      ...(profile as any).employeeDocuments,
      ...(admin.employeeDocuments || {}),
    },
    emergencyAndMedical: {
      emergencyContactName: admin.emergencyContact?.name || profile.emergencyAndMedical?.emergencyContactName || "",
      emergencyContactNumber: admin.emergencyContact?.phone || profile.emergencyAndMedical?.emergencyContactNumber || "",
      relationship:
        admin.emergencyContact?.relationship ||
        admin.medicalInfo?.relationship ||
        profile.emergencyAndMedical?.relationship ||
        "",
      medicalConditions: admin.medicalInfo?.conditions || profile.emergencyAndMedical?.medicalConditions || "",
      allergies: admin.medicalInfo?.allergies || profile.emergencyAndMedical?.allergies || "",
      bloodGroup: admin.medicalInfo?.bloodGroup || profile.emergencyAndMedical?.bloodGroup || "",
      doctorName: admin.medicalInfo?.doctorName || profile.emergencyAndMedical?.doctorName || "",
      insuranceProvider: admin.medicalInfo?.insuranceProvider || profile.emergencyAndMedical?.insuranceProvider || "",
      insurancePolicyNumber:
        admin.medicalInfo?.insurancePolicyNumber || profile.emergencyAndMedical?.insurancePolicyNumber || "",
    },
    profilePhotoDataUrl: admin.avatar || profile.profilePhotoDataUrl,
  };
}

/** Apply employee-owned ESS sections back onto admin Employee (partial update). */
export function mergeEssEmployeeOwnedIntoAdmin(admin: Employee, profile: EmployeeProfile): Employee {
  const nm = profile.profile;
  const fullName = [nm.firstName, nm.middleName, nm.lastName].filter(Boolean).join(" ").trim() || admin.name;

  const family = (profile.familyDetails || []).map((m) => ({
    name: m.name,
    relationship: m.relation,
    dob: m.dateOfBirth,
    gender: m.gender,
    bloodGroup: m.bloodGroup,
    phone: m.phone,
    occupation: m.occupation,
    isDependent: m.isDependent,
    isEmergencyContact: m.emergencyContact,
  }));

  const education: EducationEntry[] = (profile.educationDetails || []).map((ed) => ({
    qualification: ed.qualification,
    specialization: ed.specialization,
    institutionName: ed.institutionName,
    university: ed.university,
    fromDate: ed.fromDate || "",
    toDate: ed.toDate || "",
    percentageCgpa: ed.percentageCgpa,
    grade: ed.grade,
  }));

  const workExperience: WorkExperienceEntry[] = ((profile as EmployeeProfile & { previousEmployment?: WorkExperienceEntry[] }).previousEmployment
    || (admin.workExperience || [])).map((w, i) => ({
    id: w.id || `we-${admin.id}-${i}`,
    companyName: w.companyName || "",
    jobTitle: w.jobTitle || "",
    employmentType: w.employmentType || "",
    department: w.department || "",
    responsibilities: w.responsibilities || "",
    technologiesUsed: w.technologiesUsed || "",
    location: w.location || "",
    experienceLetterFileName: w.experienceLetterFileName,
    experienceLetterDataUrl: w.experienceLetterDataUrl,
    reasonForLeaving: w.reasonForLeaving || "",
    startDate: w.startDate || "",
    endDate: w.endDate || "",
  }));

  const insurance: InsuranceEntry[] = profile.insuranceDetails?.provider
    ? [
        {
          id: `ins-sync-${admin.id}`,
          insuranceProvider: profile.insuranceDetails.provider,
          policyNumber: profile.insuranceDetails.policyNumber,
          coverageType: "",
          coverageAmount: profile.insuranceDetails.coverageAmount,
          validTill: profile.insuranceDetails.endDate,
          dependentsCovered: profile.insuranceDetails.nomineeName,
        },
      ]
    : admin.insurance || [];

  const nominees: AdminNominee[] = (profile.nomineeDetails || []).map((n) => ({
    id: n.id,
    nomineeName: n.name,
    nomineeEmail: (n as any).nominee_email || (n as any).email || '',
    relationship: n.relation,
    dateOfBirth: n.dateOfBirth || "",
    contactNumber: n.phone,
    address: n.address || "",
    nomineeType: (n as any).nomineeType || 'EPF',
    epfPercentage: (n as any).epfPercentage || (n as any).sharePercentage || '',
    epsPercentage: (n as any).epsPercentage || '',
    gratuityPercentage: (n as any).gratuityPercentage || '',
    customPercentage: (n as any).customPercentage || '',
    isMinor: Boolean((n as any).isMinor),
    guardian: (n as any).guardian || undefined,
    idProofFileName: n.idProofFileName,
  }));

  const languages = (profile.languageDetails || []).map((l) => ({
    language: l.language,
    proficiency: l.proficiencyLevel,
    canRead: l.canRead,
    canWrite: l.canWrite,
    canSpeak: l.canSpeak,
  }));

  const em = profile.emergencyAndMedical;

  return {
    ...admin,
    name: fullName,
    firstName: nm.firstName,
    middleName: nm.middleName,
    lastName: nm.lastName,
    email: nm.officialEmail || nm.personalEmail || admin.email,
    phone: nm.personalMobile || admin.phone,
    alternateMobile: nm.alternateMobileNumber || admin.alternateMobile,
    dateOfBirth: profile.personalDetails.dateOfBirth,
    actualDob: profile.personalDetails.actualDateOfBirth,
    gender: profile.personalDetails.gender,
    bloodGroup: profile.personalDetails.bloodGroup,
    maritalStatus: profile.personalDetails.maritalStatus,
    spouseName: profile.personalDetails.spouseName,
    fathersName: profile.personalDetails.fatherName,
    placeOfBirth: profile.personalDetails.placeOfBirth,
    nationality: profile.personalDetails.nationality,
    religion: profile.personalDetails.religion,
    residentialStatus: profile.personalDetails.residentialStatus,
    identificationMark: profile.personalDetails.identificationMark,
    panNumber: profile.personalDetails.panNumber,
    aadhaarNumber: profile.personalDetails.aadhaarNumber,
    passportNumber: profile.personalDetails.passportNumber,
    uanNumber: profile.personalDetails.uanNumber,
    isPhysicallyChallenged: profile.personalDetails.physicallyChallenged,
    isInternationalEmployee: profile.personalDetails.internationalEmployee,
    currentAddress: {
      addressLine1: profile.addresses.current.addressLine1,
      addressLine2: profile.addresses.current.addressLine2,
      landmark: profile.addresses.current.landmark,
      city: profile.addresses.current.city,
      state: profile.addresses.current.state,
      country: profile.addresses.current.country,
      pincode: profile.addresses.current.pincode,
      startDate: admin.currentAddress?.startDate || "",
      toDate: admin.currentAddress?.toDate || "",
      isSameAsPermanent: admin.currentAddress?.isSameAsPermanent ?? false,
    },
    permanentAddress: {
      addressLine1: profile.addresses.permanent.addressLine1,
      addressLine2: profile.addresses.permanent.addressLine2,
      landmark: profile.addresses.permanent.landmark,
      city: profile.addresses.permanent.city,
      state: profile.addresses.permanent.state,
      country: profile.addresses.permanent.country,
      pincode: profile.addresses.permanent.pincode,
      startDate: admin.permanentAddress?.startDate || "",
      toDate: admin.permanentAddress?.toDate || "",
    },
    languages,
    family: family.length ? family : admin.family,
    education: education.length ? education : admin.education,
    workExperience: workExperience.length ? workExperience : admin.workExperience,
    insurance: insurance.length ? insurance : admin.insurance,
    nominees,
    emergencyContact: {
      name: em?.emergencyContactName || "",
      relationship: em?.relationship || "",
      phone: em?.emergencyContactNumber || "",
    },
    medicalInfo: {
      relationship: em?.relationship,
      conditions: em?.medicalConditions,
      allergies: em?.allergies,
      bloodGroup: em?.bloodGroup,
      doctorName: em?.doctorName,
      insuranceProvider: em?.insuranceProvider,
      insurancePolicyNumber: em?.insurancePolicyNumber,
    },
    designation: profile.employmentDetails.designation || admin.designation,
    department: profile.employmentDetails.department || admin.department,
    location: profile.employmentDetails.workLocation || admin.location,
    status: (profile.employmentDetails.employeeStatus as typeof admin.status) || admin.status,
    reportingTo: profile.employmentDetails.reportingManager || admin.reportingTo,
    employeeDocuments: {
      ...(admin.employeeDocuments || {}),
      ...((profile as any).employeeDocuments || {}),
    },
    avatar: (() => {
      const photo = profile.profilePhotoDataUrl;
      if (photo === "") return "";
      if (photo && (photo.startsWith("http") || photo.startsWith("data:"))) return photo;
      return admin.avatar;
    })(),
  };
}

export function writeEssProfileToStorage(employeeId: string, profile: EmployeeProfile) {
  const raw = localStorage.getItem("hrms_ess_profiles") || "{}";
  const profiles = JSON.parse(raw) as Record<string, EmployeeProfile>;
  profiles[employeeId] = profile;
  localStorage.setItem("hrms_ess_profiles", JSON.stringify(profiles));
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function textValue(value: unknown, fallback = "") {
  if (value === null || value === undefined) return fallback;
  const text = String(value).trim();
  return text || fallback;
}

function findAddressRow(
  payload: Record<string, unknown>,
  key: "current_address" | "permanent_address",
  addressType: "CURRENT" | "PERMANENT",
): Record<string, unknown> | null {
  if (isRecord(payload[key])) return payload[key] as Record<string, unknown>;
  const nested = isRecord(payload.address_details) ? payload.address_details : null;
  if (nested && isRecord(nested[key])) return nested[key] as Record<string, unknown>;
  const rows = Array.isArray(payload.address_details)
    ? payload.address_details
    : nested && Array.isArray(nested.address_details)
      ? nested.address_details
      : [];
  return (rows.find((row) => isRecord(row) && row.address_type === addressType) as Record<string, unknown> | undefined) ?? null;
}

function mapApprovedAddressRow(
  existing: Employee["currentAddress"] | Employee["permanentAddress"] | undefined,
  row: Record<string, unknown>,
  current: boolean,
): NonNullable<Employee["currentAddress"]> | NonNullable<Employee["permanentAddress"]> {
  const mapped = {
    addressLine1: textValue(row.address_line1, existing?.addressLine1 ?? ""),
    addressLine2: textValue(row.address_line2, existing?.addressLine2 ?? ""),
    landmark: textValue(row.landmark, existing?.landmark ?? ""),
    city: textValue(row.city, existing?.city ?? ""),
    state: textValue(row.state, existing?.state ?? ""),
    country: textValue(row.country, existing?.country ?? ""),
    pincode: textValue(row.pincode, existing?.pincode ?? ""),
    startDate: textValue(row.start_date, existing?.startDate ?? ""),
    toDate: textValue(row.to_date, existing?.toDate ?? ""),
  };

  if (current) {
    return {
      ...mapped,
      isSameAsPermanent: Boolean(row.is_same_as_permanent ?? (existing as Employee["currentAddress"] | undefined)?.isSameAsPermanent),
    };
  }

  return mapped;
}

function mapApprovedEducationRow(
  existing: EducationEntry | undefined,
  row: Record<string, unknown>,
): EducationEntry {
  return {
    id: textValue(row.id, existing?.id ?? "") || undefined,
    qualification_id: textValue(row.qualification_id, existing?.qualification_id ?? "") || undefined,
    qualification: textValue(row.qualification, existing?.qualification ?? ""),
    specialization_id: textValue(row.specialization_id, existing?.specialization_id ?? "") || undefined,
    specialization: textValue(row.specialization, existing?.specialization ?? ""),
    institution_id: textValue(row.institution_id, existing?.institution_id ?? "") || undefined,
    institutionName: textValue(row.institution_name ?? row.institution, existing?.institutionName ?? ""),
    university_id: textValue(row.university_id, existing?.university_id ?? "") || undefined,
    university: textValue(row.university, existing?.university ?? ""),
    fromDate: textValue(row.from_date, existing?.fromDate ?? ""),
    toDate: textValue(row.to_date, existing?.toDate ?? ""),
    percentageCgpa: textValue(
      row.percentage_or_cgpa ?? row.percentage_cgpa,
      existing?.percentageCgpa ?? "",
    ),
    grade: textValue(row.grade, existing?.grade ?? ""),
  };
}

function approvedEducationRows(payload: Record<string, unknown>): Record<string, unknown>[] {
  const rows = payload.education_details;
  if (Array.isArray(rows)) return rows.filter(isRecord);
  if (isRecord(rows) && Array.isArray(rows.education_details)) {
    return rows.education_details.filter(isRecord);
  }
  return [];
}

function mapApprovedEducation(
  existing: Employee["education"] | undefined,
  payload: Record<string, unknown>,
): Employee["education"] {
  const rows = approvedEducationRows(payload);
  if (!rows.length) return existing ?? [];

  const existingRows = existing ?? [];
  return rows.map((row, index) => {
    const rowId = textValue(row.id);
    const current = rowId
      ? existingRows.find((item) => item.id && item.id === rowId)
      : existingRows[index];
    return mapApprovedEducationRow(current, row);
  });
}
/** Apply an approved My Request section payload onto the admin Employee row. */
export function applyApprovedSectionToAdmin(
  admin: Employee,
  section: SectionKey,
  newValue: unknown,
): Employee {
  const v = newValue as Record<string, unknown>;

  switch (section) {
    case "personalDetails": {
      const patch = { ...(v as Partial<Employee>) };
      if (patch._profilePhoto && typeof patch._profilePhoto === "object" && (patch._profilePhoto as { dataUrl?: string }).dataUrl) {
        patch.avatar = (patch._profilePhoto as { dataUrl: string }).dataUrl;
      }
      delete (patch as Record<string, unknown>)._profilePhoto;
      const next: Employee = { ...admin, ...patch };
      if (!patch.name && (patch.firstName || patch.lastName)) {
        next.name = [patch.firstName, patch.middleName, patch.lastName].filter(Boolean).join(" ").trim() || admin.name;
      }
      if (v.emergencyContact) {
        next.emergencyContact = { ...admin.emergencyContact, ...(v.emergencyContact as Employee["emergencyContact"]) };
      }
      if (v.medicalInfo) {
        next.medicalInfo = { ...admin.medicalInfo, ...(v.medicalInfo as Employee["medicalInfo"]) };
      }
      if (v.currentAddress) {
        next.currentAddress = { ...admin.currentAddress, ...(v.currentAddress as Employee["currentAddress"]) };
      }
      if (v.permanentAddress) {
        next.permanentAddress = { ...admin.permanentAddress, ...(v.permanentAddress as Employee["permanentAddress"]) };
      }
      if (Array.isArray(v.languages)) {
        next.languages = v.languages as Employee["languages"];
      }
      return next;
    }
    case "familyDetails":
      return { ...admin, family: newValue as Employee["family"] };
    case "educationDetails":
      return { ...admin, education: mapApprovedEducation(admin.education, v) };
    case "previousEmployment":
      return { ...admin, workExperience: newValue as Employee["workExperience"] };
    case "nomineeDetails":
      return { ...admin, nominees: newValue as Employee["nominees"] };
    case "insuranceDetails":
      return { ...admin, insurance: newValue as Employee["insurance"] };
    case "addresses": {
      const current = findAddressRow(v, "current_address", "CURRENT");
      const permanent = findAddressRow(v, "permanent_address", "PERMANENT");
      return {
        ...admin,
        currentAddress: current
          ? (mapApprovedAddressRow(admin.currentAddress, current, true) as Employee["currentAddress"])
          : admin.currentAddress,
        permanentAddress: permanent
          ? (mapApprovedAddressRow(admin.permanentAddress, permanent, false) as Employee["permanentAddress"])
          : admin.permanentAddress,
      };
    }
    case "bankAndStatutoryDetails":
      return { ...admin, ...(newValue as Partial<Employee>) };
    case "passportAndVisa":
      return { ...admin, ...(newValue as Partial<Employee>) };
    case "documentsRepository":
      return { ...admin, employeeDocuments: newValue as Employee["employeeDocuments"] };
    case "languageDetails":
      return { ...admin, languages: newValue as Employee["languages"] };
    default:
      return admin;
  }
}
