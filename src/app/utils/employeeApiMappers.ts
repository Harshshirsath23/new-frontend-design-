import type {
  BankAccount,
  EducationEntry,
  Employee,
  InsuranceEntry,
  NomineeEntry,
  PositionHistoryEntry,
  WorkExperienceEntry,
} from '../components/employees/mockData';
import { resolveMediaUrl } from '../../api/apiBase';

const str = (v: unknown) => (v == null ? '' : String(v));

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function employmentDisplayValue(
  employment: Record<string, unknown>,
  labelKey: string,
): string {
  const label = str(employment[labelKey] ?? '').trim();
  if (!label || UUID_RE.test(label)) return '';
  return label;
}

function masterLabelFromApiRow(
  row: Record<string, unknown>,
  idKey: string,
  labelKey: string,
): string {
  const explicit = str(row[labelKey] ?? row[`${labelKey}_label`]);
  if (explicit && !/^\d+$/.test(explicit)) return explicit;
  const raw = row[labelKey];
  if (raw && typeof raw === 'object') {
    const obj = raw as Record<string, unknown>;
    const nested = str(obj.label ?? obj.name ?? obj.title);
    if (nested) return nested;
  }
  return explicit;
}

function masterIdFromApiRow(row: Record<string, unknown>, idKey: string): string {
  const raw = row[idKey];
  if (raw == null || raw === '') return '';
  return String(raw);
}
const bool = (v: unknown) => {
  if (typeof v === 'boolean') return v;
  if (typeof v === 'string') return ['true', '1', 'yes'].includes(v.trim().toLowerCase());
  return Boolean(v);
};
const parseDateToInput = (v: unknown) => {
  if (v == null) return '';
  const s = str(v).trim();
  if (!s) return '';
  const dmy = s.match(/^(\d{2})-(\d{2})-(\d{4})$/);
  if (dmy) return `${dmy[3]}-${dmy[2]}-${dmy[1]}`;
  const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;
  return s;
};

function resolveContacts(data: Record<string, unknown>): Record<string, unknown> {
  const raw = data.contacts;
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    return raw as Record<string, unknown>;
  }
  if (Array.isArray(raw) && raw[0] && typeof raw[0] === 'object') {
    return raw[0] as Record<string, unknown>;
  }
  const profileSection = data.profile_section as Record<string, unknown> | undefined;
  if (profileSection) {
    return {
      official_email: profileSection.official_email,
      personal_email: profileSection.personal_email,
      mobile_no: profileSection.personal_mobile,
      personal_mobile: profileSection.personal_mobile,
      alternate_mobile_no: profileSection.alternate_mobile_number,
      alternate_mobile_number: profileSection.alternate_mobile_number,
      work_phone: profileSection.work_mobile,
      work_mobile: profileSection.work_mobile,
    };
  }
  return {};
}

function mapAlternateMobile(contacts: Record<string, unknown>): string {
  return str(contacts.alternate_mobile_no ?? contacts.alternate_mobile_number ?? '');
}

/** Resolve profile avatar from API profile_picture_url or passport_size_photo_url. */
export function resolveEmployeeAvatar(
  data: Record<string, unknown>,
  personal?: Record<string, unknown>,
): string | undefined {
  const personalBlock = personal ?? (data.personal_details as Record<string, unknown>) ?? {};
  const raw =
    data.profile_picture_url ??
    personalBlock.passport_size_photo_url ??
    data.passport_size_photo_url;
  if (raw == null || raw === '') return undefined;
  const text = String(raw).trim();
  if (!text) return undefined;
  return resolveMediaUrl(text);
}

export function mapMyProfileToEmployee(data: Record<string, unknown>): Employee {
  const contacts = resolveContacts(data);
  const employment = (data.employment_details as Record<string, unknown>) ?? {};
  const personal = (data.personal_details as Record<string, unknown>) ?? {};
  const extra = (employment.extra_attributes as Record<string, unknown>) ?? {};
  const first = str(personal.first_name ?? data.first_name);
  const last = str(personal.last_name ?? data.last_name);
  const name = [first, str(personal.middle_name), last].filter(Boolean).join(' ').trim() || str(data.employee_code);
  const meta = (data.meta_data as Record<string, unknown>) ?? {};
  const allowEmployeeToFillInfo = bool(
    data.allow_employee_to_fill_information ?? meta.allow_employee_to_fill_information,
  );
  const profileLocked = bool(data.profile_locked);

  return {
    id: str(data.id),
    employeeId: str(data.employee_code ?? data.id),
    name,
    firstName: first,
    middleName: str(personal.middle_name ?? data.middle_name),
    lastName: last,
    email: str(contacts.official_email ?? contacts.personal_email ?? ''),
    designation: employmentDisplayValue(employment, 'designation'),
    department: employmentDisplayValue(employment, 'department'),
    team: employmentDisplayValue(employment, 'team'),
    company: str(data.company ?? employment.company ?? ''),
    client: employmentDisplayValue(employment, 'client'),
    supportToClientList: employmentDisplayValue(employment, 'support_to_client') || str(employment.support_to_client ?? ''),
    grade: employmentDisplayValue(employment, 'grade_band') || employmentDisplayValue(employment, 'grade'),
    costCenter: str(employment.cost_center ?? ''),
    division: employmentDisplayValue(employment, 'division'),
    onSiteDirector: employmentDisplayValue(employment, 'on_site_director'),
    batch: employmentDisplayValue(employment, 'batch'),
    headCount: str(employment.head_count ?? extra.head_count ?? ''),
    incrementDueMonth: str(employment.increment_due_month ?? extra.increment_due_month ?? ''),
    building: employmentDisplayValue(employment, 'building'),
    floor: employmentDisplayValue(employment, 'floor'),
    phone: str(contacts.mobile_no ?? contacts.personal_mobile ?? ''),
    alternateMobile: mapAlternateMobile(contacts),
    joiningDate: parseDateToInput(
      personal.joining_date ??
        personal.date_of_joining ??
        employment.joining_date ??
        data.joining_date ??
        data.date_of_joining ??
        '',
    ),
    location: employmentDisplayValue(employment, 'work_location'),
    status: str(data.status ?? 'Active'),
    initials: name
      .split(/\s+/)
      .map((p) => p[0])
      .join('')
      .slice(0, 2)
      .toUpperCase(),
    avatarColor: '#64748B',
    avatar: resolveEmployeeAvatar(data, personal),
    passportSizePhotoUrl: str(personal.passport_size_photo_url ?? ''),
    passportSizePhotoFileName: str(personal.passport_size_photo_file_name ?? ''),
    passportSizePhotoDataUrl: resolveEmployeeAvatar(data, personal) ?? '',
    dateOfBirth: parseDateToInput(personal.date_of_birth),
    gender: str(personal.gender ?? data.gender ?? ''),
    maritalStatus: str(personal.marital_status ?? ''),
    bloodGroup: str(personal.blood_group ?? ''),
    nationality: str(personal.nationality ?? ''),
    bankName: '',
    accountNumber: '',
    ifscCode: '',
    pfNumber: '',
    esiNumber: '',
    family: [],
    education: [],
    nominees: [],
    insurance: [],
    workExperience: mapEssWorkExperienceList(
      data.work_experience ?? data.work_experience_records ?? [],
    ),
    allowEmployeeToFillInfo,
    profileLocked,
    profileFinalSubmitStatus: str(data.profile_final_submit_status ?? ''),
    profileFinalSubmitRequestId: data.profile_final_submit_request_id
      ? str(data.profile_final_submit_request_id)
      : null,
  } as unknown as Employee;
}

export function mapAdminProfileToEmployee(employeeId: string, data: Record<string, unknown>): Employee {
  const personal = (data.personal_details as Record<string, unknown>) ?? data;
  const contacts = resolveContacts(data);
  const employment = (data.employment_details as Record<string, unknown>) ?? {};
  const extra = (employment.extra_attributes as Record<string, unknown>) ?? {};
  const first = str(personal.first_name);
  const last = str(personal.last_name);
  const name = [first, str(personal.middle_name), last].filter(Boolean).join(' ').trim() || 'Employee';

  return {
    id: str(data.employee_id ?? employeeId),
    employeeId: str(data.employee_code ?? employeeId),
    name,
    firstName: first,
    middleName: str(personal.middle_name),
    lastName: last,
    email: str(contacts.official_email ?? contacts.personal_email ?? ''),
    designation: str(employment.designation ?? ''),
    department: str(employment.department ?? ''),
    team: str(employment.team ?? ''),
    company: str(data.company ?? employment.company ?? ''),
    client: str(employment.client ?? ''),
    supportToClientList: str(employment.support_to_client ?? ''),
    grade: str(employment.grade_band ?? employment.grade ?? ''),
    costCenter: str(employment.cost_center ?? ''),
    division: str(employment.division ?? ''),
    onSiteDirector: str(employment.on_site_director ?? ''),
    batch: str(employment.batch ?? ''),
    headCount: str(employment.head_count ?? extra.head_count ?? ''),
    incrementDueMonth: str(employment.increment_due_month ?? extra.increment_due_month ?? ''),
    building: str(employment.building ?? ''),
    floor: str(employment.floor ?? ''),
    phone: str(contacts.mobile_no ?? contacts.personal_mobile ?? ''),
    alternateMobile: mapAlternateMobile(contacts),
    joiningDate: str(employment.joining_date ?? ''),
    location: str(employment.work_location ?? ''),
    status: str(data.status ?? 'Active'),
    initials: name
      .split(/\s+/)
      .map((p) => p[0])
      .join('')
      .slice(0, 2)
      .toUpperCase(),
    avatarColor: '#64748B',
    avatar: resolveEmployeeAvatar(data, personal),
    passportSizePhotoUrl: str(personal.passport_size_photo_url ?? ''),
    passportSizePhotoFileName: str(personal.passport_size_photo_file_name ?? ''),
    passportSizePhotoDataUrl: resolveEmployeeAvatar(data, personal) ?? '',
    dateOfBirth: parseDateToInput(personal.date_of_birth),
    gender: str(personal.gender),
    maritalStatus: str(personal.marital_status),
    bloodGroup: str(personal.blood_group),
    nationality: str(personal.nationality),
    bankName: '',
    accountNumber: '',
    ifscCode: '',
    pfNumber: '',
    esiNumber: '',
    family: mapEssFamilyList(data.family_details ?? data.family_members ?? []),
    education: [],
    nominees: [],
    insurance: [],
    workExperience: mapEssWorkExperienceList(
      data.work_experience ?? data.work_experience_records ?? [],
    ),
  } as unknown as Employee;
}

export function sanitizeProfileChanges(changes: Record<string, unknown>) {
  const c = { ...changes } as Record<string, unknown>;
  if (c.emergency_contact_number != null) {
    const s = String(c.emergency_contact_number).replace(/\D/g, '').slice(0, 10);
    c.emergency_contact_number = s || '';
  }
  if (c.medical_details && typeof c.medical_details === 'object') {
    const md = { ...(c.medical_details as Record<string, unknown>) };
    if (md.emergency_contact_number != null) {
      md.emergency_contact_number = String(md.emergency_contact_number).replace(/\D/g, '').slice(0, 10) || '';
    }
    c.medical_details = md;
  }
  return c;
}

/* ─── ESS list rows (build_*_details shape) ──────────────────────────────── */

export function mapEssNomineeList(rows: unknown): NomineeEntry[] {
  const list = Array.isArray(rows) ? rows : [];
  return list.filter((r) => {
    const row = r as Record<string, unknown>;
    return row.remove !== true && row.delete !== true && row.is_active !== false && !row.deleted_at;
  }).map((r, i) => {
    const row = r as Record<string, unknown>;
    return {
      id: str(row.id || `nom-${i}`),
      nomineeName: str(row.name),
      nomineeEmail: str(row.nominee_email ?? row.email ?? ''),
      relationship: str(row.relation ?? row.relationship),
      dateOfBirth: parseDateToInput(row.date_of_birth),
      contactNumber: str(row.phone),
      address: str(row.address),
      nomineeType: str(row.nominee_type || 'EPF'),
      epfPercentage: (row.nominee_type ?? 'EPF') === 'EPF' ? str(row.share_percentage ?? '') : '',
      epsPercentage: row.nominee_type === 'EPS' ? str(row.share_percentage ?? '') : '',
      gratuityPercentage: row.nominee_type === 'GRATUITY' ? str(row.share_percentage ?? '') : '',
      customPercentage: row.nominee_type === 'CUSTOM' ? str(row.share_percentage ?? '') : '',
      isMinor: Boolean(row.is_minor_nominee ?? row.is_minor),
      guardian: {
        guardianName: str(row.guardian_name ?? (row.guardian as Record<string, unknown> | undefined)?.guardianName ?? ''),
        relationshipWithMinor: str(row.guardian_relation ?? row.relationship_with_minor ?? (row.guardian as Record<string, unknown> | undefined)?.relationshipWithMinor ?? ''),
        contactNumber: str(row.guardian_mobile_no ?? row.guardian_contact_number ?? (row.guardian as Record<string, unknown> | undefined)?.contactNumber ?? ''),
        address: str(row.guardian_address ?? (row.guardian as Record<string, unknown> | undefined)?.address ?? ''),
        dateOfBirth: parseDateToInput(row.guardian_date_of_birth ?? (row.guardian as Record<string, unknown> | undefined)?.dateOfBirth),
        idProofFileName: str(row.guardian_identity_proof_name ?? (row.guardian as Record<string, unknown> | undefined)?.idProofFileName ?? ''),
        idProofDataUrl: str(row.guardian_identity_proof_url ?? (row.guardian as Record<string, unknown> | undefined)?.idProofDataUrl ?? ''),
        idProofSizeBytes: Number(row.guardian_identity_proof_size_bytes ?? (row.guardian as Record<string, unknown> | undefined)?.idProofSizeBytes ?? 0) || undefined,
        idProofMimeType: str(row.guardian_identity_proof_mime_type ?? (row.guardian as Record<string, unknown> | undefined)?.idProofMimeType ?? ''),
      },
      idProofFileName: str(row.identity_proof_name ?? '') || fileNameFromUrl(row.identity_proof_url),
      idProofDataUrl: str(row.identity_proof_url ?? ''),
      idProofSizeBytes: Number(row.identity_proof_size_bytes ?? 0) || undefined,
      idProofMimeType: str(row.identity_proof_mime_type ?? ''),
    };
  });
}

export function mapEssEducationList(rows: unknown): EducationEntry[] {
  const list = Array.isArray(rows) ? rows : [];
  const mapped = list.map((r) => {
    const row = r as Record<string, unknown>;
    // Helper to extract id and label when API may return either primitive id/label
    const extractMaster = (val: unknown) => {
      if (val == null) return { id: undefined as string | undefined, label: '' };
      if (typeof val === 'object') {
        const obj = val as Record<string, unknown>;
        const id = obj.id ?? obj.value ?? obj.pk ?? obj.key ?? undefined;
        const label = obj.label ?? obj.name ?? obj.title ?? obj.display ?? id ?? '';
        return { id: id != null ? String(id) : undefined, label: String(label) };
      }
      // primitive (string/number)
      const s = String(val);
      return { id: /^\d+$/.test(s) || /^[0-9a-f-]{36}$/i.test(s) ? s : undefined, label: s };
    };

    const qual = row.qualification ?? row.qualification_name ?? row.education_level ?? row.education_level_name ?? undefined;
    const spec = row.specialization ?? row.specialization_name ?? undefined;
    const inst = row.institution ?? row.institution_name ?? undefined;
    const uni = row.university ?? row.university_name ?? row.board ?? row.board_name ?? undefined;
    const q = extractMaster(qual);
    const sVal = extractMaster(spec);
    const i = extractMaster(inst);
    const u = extractMaster(uni);

    return {
      id: str(row.id),
      qualification_id: row.qualification_id ? String(row.qualification_id) : q.id,
      qualification: q.label || str(row.qualification ?? row.education_level ?? ''),
      specialization_id: row.specialization_id ? String(row.specialization_id) : sVal.id,
      specialization: sVal.label || str(row.specialization ?? ''),
      institution_id: row.institution_id ? String(row.institution_id) : i.id,
      institutionName: i.label || str(row.institution_name ?? row.institution ?? ''),
      university_id: row.university_id ? String(row.university_id) : u.id,
      university: u.label || str(row.university ?? row.university_name ?? ''),
      fromDate: parseDateToInput(row.from_date ?? row.start_date),
      toDate: parseDateToInput(row.to_date ?? row.end_date),
      percentageCgpa: str(row.percentage_or_cgpa ?? row.percentage ?? row.grade_or_cgpa ?? row.percentage_cgpa ?? ''),
      grade: str(row.grade ?? ''),
    } as EducationEntry & { id?: string };
  });
  return mapped;
}

function parseMasterId(value: unknown): string {
  if (value === null || value === undefined || value === '') return '';
  const text = String(value).trim();
  if (!text) return '';
  const asNum = Number(text);
  if (Number.isFinite(asNum) && String(asNum) === text) return String(asNum);
  return text;
}

function masterFieldValue(
  row: Record<string, unknown>,
  idKey: string,
  altIdKey: string,
  labelKey: string,
  rawKey: string,
): { value: string; label: string } {
  const raw = row[rawKey];
  const id = row[idKey] ?? row[altIdKey];
  const label = str(row[labelKey] ?? '');
  if (id !== null && id !== undefined && id !== '') {
    return { value: parseMasterId(id), label: label || parseMasterId(raw) };
  }
  if (typeof raw === 'string' && raw.trim() && !Number.isFinite(Number(raw))) {
    return { value: raw.trim(), label: raw.trim() };
  }
  return { value: parseMasterId(raw), label: label || parseMasterId(raw) };
}

export function normalizeFamilyRows(raw: unknown): unknown[] {
  if (Array.isArray(raw)) return raw;
  if (raw && typeof raw === 'object') {
    const obj = raw as Record<string, unknown>;
    if (Array.isArray(obj.family_details)) return obj.family_details;
    if (Array.isArray(obj.family_members)) return obj.family_members;
    if (Array.isArray(obj.results)) return obj.results;
  }
  return [];
}

export function mapFamilyListFromApi(rows: unknown): Employee['family'] {
  const list = normalizeFamilyRows(rows);
  return list.map((r, i) => {
    const row = r as Record<string, unknown>;
    const relationship = masterFieldValue(
      row,
      'relation_id',
      'relationship_id',
      'relation_label',
      'relation',
    );
    const gender = masterFieldValue(row, 'gender_id', 'gender_id', 'gender_label', 'gender');
    const bloodGroup = masterFieldValue(
      row,
      'blood_group_id',
      'blood_group_id',
      'blood_group_label',
      'blood_group',
    );
    const occupation = masterFieldValue(
      row,
      'occupation_id',
      'occupation_id',
      'occupation_label',
      'occupation',
    );
    return {
      id: str(row.id || `fam-${i}`),
      name: str(
        row.name ??
          row.full_name ??
          [row.first_name, row.last_name].filter(Boolean).join(' '),
      ),
      relationship: relationship.value,
      relationshipLabel: relationship.label,
      dob: parseDateToInput(row.date_of_birth ?? row.dob),
      gender: gender.value,
      genderLabel: gender.label,
      bloodGroup: bloodGroup.value,
      bloodGroupLabel: bloodGroup.label,
      phone: str(row.phone ?? row.mobile_no),
      occupation: occupation.value,
      occupationLabel: occupation.label,
      isDependent: Boolean(row.is_dependent ?? row.isDependent),
      isEmergencyContact: Boolean(row.emergency_contact ?? row.is_emergency_contact),
      isNominee: Boolean(row.is_nominee),
    };
  });
}

export function mapEssFamilyList(rows: unknown): Employee['family'] {
  return mapFamilyListFromApi(rows);
}

export function mapEssInsuranceList(rows: unknown): InsuranceEntry[] {
  if (!rows) return [];
  const list = Array.isArray(rows) ? rows : [rows];
  return list.map((r, i) => {
    const row = r as Record<string, unknown>;
    const documentUrl = str(row.insurance_document_url ?? row.insurance_document_upload ?? row.document_url);
    const rawDependentIds = row.dependents_covered_ids;
    const dependentsCoveredIds = Array.isArray(rawDependentIds)
      ? rawDependentIds.map((id) => String(id))
      : [];
    return {
      id: str(row.id || `ins-${i}`),
      insuranceProviderId: masterIdFromApiRow(row, 'insurance_provider_id') || masterIdFromApiRow(row, 'insurance_company_id'),
      insuranceProvider: masterLabelFromApiRow(row, 'insurance_provider_id', 'insurance_provider') || str(row.provider),
      policyTypeId: masterIdFromApiRow(row, 'policy_type_id'),
      policyType: masterLabelFromApiRow(row, 'policy_type_id', 'policy_type'),
      coverageTypeId: masterIdFromApiRow(row, 'coverage_type_id') || masterIdFromApiRow(row, 'cover_type_id'),
      policyNumber: str(row.policy_number),
      coverageType: masterLabelFromApiRow(row, 'coverage_type_id', 'coverage_type'),
      coverageAmount: str(row.coverage_amount),
      validTill: parseDateToInput(row.valid_till ?? row.end_date),
      dependentsCoveredIds,
      dependentsCoveredId: dependentsCoveredIds[0] || "",
      dependentsCovered: str(row.dependents_covered ?? row.nominee_name),
      documentFileName: str(row.document_file_name) || fileNameFromUrl(documentUrl),
      documentDataUrl: documentUrl,
      documentUrl,
    };
  });
}

function fileNameFromUrl(value: unknown, fallback = ''): string {
  const text = str(value);
  if (!text) return fallback;
  if (text.startsWith('data:')) {
    const mime = text.slice(5, text.indexOf(';') > 5 ? text.indexOf(';') : undefined);
    if (mime.includes('pdf')) return fallback || 'experience-letter.pdf';
    if (mime.includes('png')) return fallback || 'experience-letter.png';
    if (mime.includes('jpeg') || mime.includes('jpg')) return fallback || 'experience-letter.jpg';
    return fallback || 'experience-letter';
  }
  const clean = text.split('?')[0].split('#')[0];
  const tail = clean.split('/').filter(Boolean).pop();
  return tail ? decodeURIComponent(tail) : fallback;
}

export function normalizeWorkExperienceRows(raw: unknown): unknown[] {
  if (Array.isArray(raw)) return raw;
  if (raw && typeof raw === 'object') {
    const obj = raw as Record<string, unknown>;
    if (Array.isArray(obj.work_experience)) return obj.work_experience;
    if (Array.isArray(obj.work_experience_records)) return obj.work_experience_records;
    if (Array.isArray(obj.results)) return obj.results;
    if (Array.isArray(obj.data)) return obj.data;
  }
  return [];
}

export function mapEssWorkExperienceList(rows: unknown): WorkExperienceEntry[] {
  const list = normalizeWorkExperienceRows(rows);
  return list.map((r, i) => {
    const row = r as Record<string, unknown>;
    return {
      id: str(row.id || `we-${i}`),
      companyName: str(row.company_name ?? row.company),
      jobTitle: str(row.job_title ?? row.designation),
      employmentType: str(row.employment_type),
      employmentTypeLabel: str(row.employment_type_label),
      department: str(row.department),
      departmentLabel: str(row.department_label),
      responsibilities: str(row.responsibilities),
      technologiesUsed: str(row.technologies_used),
      location: str(row.location),
      experienceLetterFileName: str(row.experience_letter_file_name) || fileNameFromUrl(row.experience_letter_url),
      experienceLetterDataUrl: str(row.experience_letter_url),
      reasonForLeaving: str(row.reason_for_leaving),
      startDate: parseDateToInput(row.start_date),
      endDate: parseDateToInput(row.end_date),
    };
  });
}

/* ─── Admin list serializers ───────────────────────────────────────────────── */

export function mapAdminNomineeList(rows: unknown[]): NomineeEntry[] {
  return rows.filter((r) => {
    const row = r as Record<string, unknown>;
    return row.remove !== true && row.delete !== true && row.is_active !== false && !row.deleted_at;
  }).map((r, i) => {
    const row = r as Record<string, unknown>;
    const first = str(row.first_name);
    const last = str(row.last_name);
    return {
      id: str(row.id || `nom-${i}`),
      nomineeName: str(row.full_name) || [first, last].filter(Boolean).join(' '),
      nomineeEmail: str(row.nominee_email ?? row.email ?? ''),
      relationship: str(row.relation_label ?? row.relation),
      dateOfBirth: parseDateToInput(row.date_of_birth),
      contactNumber: str(row.contact_number ?? row.mobile_no),
      address: str(row.address),
      nomineeType: str(row.nominee_type_label ?? row.nominee_purpose_label ?? row.nominee_purpose ?? 'EPF'),
      epfPercentage: str(row.epf_percentage ?? row.nominee_percentage ?? ''),
      epsPercentage: '',
      gratuityPercentage: '',
      customPercentage: '',
      isMinor: Boolean(row.is_minor_nominee ?? row.guardian_name),
      guardian: {
        guardianName: str(row.guardian_name ?? ''),
        relationshipWithMinor: str(row.guardian_relation ?? row.relationship_with_minor ?? ''),
        contactNumber: str(row.guardian_mobile_no ?? row.guardian_contact_number ?? ''),
        address: str(row.guardian_address ?? ''),
        dateOfBirth: parseDateToInput(row.guardian_date_of_birth),
        idProofFileName: str(row.guardian_identity_proof_name ?? ''),
        idProofDataUrl: str(row.guardian_identity_proof_url ?? ''),
        idProofSizeBytes: Number(row.guardian_identity_proof_size_bytes ?? 0) || undefined,
        idProofMimeType: str(row.guardian_identity_proof_mime_type ?? ''),
      },
      idProofFileName: str(row.identity_proof_name ?? '') || fileNameFromUrl(row.identity_proof_url),
      idProofDataUrl: str(row.identity_proof_url ?? ''),
      idProofSizeBytes: Number(row.identity_proof_size_bytes ?? 0) || undefined,
      idProofMimeType: str(row.identity_proof_mime_type ?? ''),
    };
  });
}

export function mapAdminEducationList(rows: unknown[]): EducationEntry[] {
  return rows.map((r) => {
    const row = r as Record<string, unknown>;
    return {
      id: str(row.id),
      education_level_id: str(row.education_level ?? row.education_level_id ?? ''),
      qualification_id: str(row.qualification ?? row.qualification_id ?? ''),
      qualification: str(
        row.qualification_name ??
          row.qualification_label ??
          row.education_level_name ??
          row.qualification ??
          row.education_level,
      ),
      specialization_id: str(row.specialization ?? row.specialization_id ?? ''),
      specialization: str(row.specialization_name ?? row.specialization_label ?? row.specialization),
      institution_id: str(row.institution ?? row.institution_id ?? ''),
      institutionName: str(row.institution_label ?? row.institution_name ?? row.institution),
      university_id: str(row.university ?? row.university_id ?? row.board ?? row.board_id ?? ''),
      university: str(
        row.university_label ??
          row.university_name ??
          row.university ??
          row.board_name ??
          row.board,
      ),
      fromDate: parseDateToInput(row.from_date ?? row.start_date),
      toDate: parseDateToInput(row.to_date ?? row.end_date),
      percentageCgpa: str(row.percentage ?? row.grade_or_cgpa ?? row.percentage_or_cgpa),
      grade: str(row.grade),
    } as EducationEntry & { id?: string };
  });
}

export function mapEducationRowToAdminPayload(row: EducationEntry): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    institution_name: row.institutionName?.trim() || null,
    university_name: row.university?.trim() || null,
    from_date: row.fromDate || null,
    to_date: row.toDate || null,
    grade_or_cgpa: row.percentageCgpa?.trim() || null,
    grade: row.grade?.trim() || null,
  };

  if (row.qualification_id) {
    payload.qualification = row.qualification_id;
  }
  const educationLevelId = (row as EducationEntry & { education_level_id?: string }).education_level_id;
  if (educationLevelId) payload.education_level = educationLevelId;
  if (row.specialization_id) payload.specialization = row.specialization_id;
  if (row.university_id) payload.board = row.university_id;

  return payload;
}

export function mapAdminFamilyList(rows: unknown): Employee['family'] {
  return mapFamilyListFromApi(rows);
}

export function mapAdminWorkExperienceList(rows: unknown[]): WorkExperienceEntry[] {
  return mapEssWorkExperienceList(rows);
}

export function mapAdminPositionHistoryList(rows: unknown[]): PositionHistoryEntry[] {
  return (rows as Record<string, unknown>[]).map((row, index) => {
    const isCurrent = Boolean(row.is_current ?? row.effective_to == null);
    const effectiveTo = row.effective_to;
    return {
      id: str(row.id || `pos-${index}`),
      designationId: str(row.designation ?? ''),
      departmentId: str(row.department ?? ''),
      title: str(row.designation_title ?? ''),
      department: str(row.department_name ?? ''),
      from: parseDateToInput(row.effective_from),
      to: isCurrent ? 'Present' : parseDateToInput(effectiveTo),
      reportingTo: str(row.reporting_to_name ?? ''),
      reportingManagerId: str(row.reporting_to_employee_id ?? ''),
      isCurrentPosition: isCurrent,
    };
  });
}

export function mapPositionHistoryRowToAdminPayload(
  row: PositionHistoryEntry,
): Record<string, unknown> {
  const isCurrent = Boolean(row.isCurrentPosition || row.to === 'Present');
  const payload: Record<string, unknown> = {
    effective_from: row.from,
    effective_to: isCurrent ? null : row.to?.trim() || null,
  };
  if (row.designationId?.trim()) payload.designation = row.designationId.trim();
  if (row.departmentId?.trim()) payload.department = row.departmentId.trim();
  if (row.reportingManagerId?.trim()) payload.reporting_to = row.reportingManagerId.trim();
  return payload;
}

/* ─── ESS submit payloads ─────────────────────────────────────────────────── */

export function mapNomineesToEssPayload(nominees: NomineeEntry[]) {
  return nominees.map((n) => {
    const hasGuardian = Boolean(
      n.guardian?.guardianName?.trim() ||
        n.guardian?.relationshipWithMinor?.trim() ||
        n.guardian?.contactNumber?.trim() ||
        n.guardian?.address?.trim() ||
        n.guardian?.dateOfBirth?.trim() ||
        n.guardian?.idProofDataUrl?.trim(),
    );
    const includeGuardian = Boolean(n.isMinor || hasGuardian);
    return {
    id: /^[0-9a-f-]{36}$/i.test(n.id) ? n.id : undefined,
    remove: Boolean(n.remove),
    delete: Boolean(n.delete),
    name: n.nomineeName,
    nominee_email: n.nomineeEmail || undefined,
    relation_id: Number.isFinite(Number(n.relationship)) ? Number(n.relationship) : undefined,
    relation: Number.isFinite(Number(n.relationship)) ? undefined : n.relationship || undefined,
    nominee_type: n.nomineeType || 'EPF',
    share_percentage: n.epfPercentage || n.epsPercentage || n.gratuityPercentage || n.customPercentage || undefined,
    phone: n.contactNumber ? String(n.contactNumber).replace(/\D/g, '').slice(0, 10) || undefined : undefined,
    date_of_birth: n.dateOfBirth || undefined,
    address: n.address || undefined,
    identity_proof_url: n.idProofDataUrl || undefined,
    identity_proof_name: n.idProofFileName || undefined,
    identity_proof_size_bytes: n.idProofSizeBytes ?? undefined,
    identity_proof_mime_type: n.idProofMimeType || undefined,
    is_minor_nominee: includeGuardian,
    guardian_name: includeGuardian ? n.guardian?.guardianName || undefined : undefined,
    guardian_relation: includeGuardian ? n.guardian?.relationshipWithMinor || undefined : undefined,
    guardian_mobile_no: includeGuardian ? n.guardian?.contactNumber || undefined : undefined,
    guardian_address: includeGuardian ? n.guardian?.address || undefined : undefined,
    guardian_date_of_birth: includeGuardian ? n.guardian?.dateOfBirth || undefined : undefined,
    guardian_identity_proof_url: includeGuardian ? n.guardian?.idProofDataUrl || undefined : undefined,
    guardian_identity_proof_name: includeGuardian ? n.guardian?.idProofFileName || undefined : undefined,
    guardian_identity_proof_size_bytes: includeGuardian ? n.guardian?.idProofSizeBytes ?? undefined : undefined,
    guardian_identity_proof_mime_type: includeGuardian ? n.guardian?.idProofMimeType || undefined : undefined,
  };
  });
}

export function mapEducationToEssPayload(education: EducationEntry[]) {
  return education.map((e) => ({
    id: (e as EducationEntry & { id?: string }).id,
    // Prefer explicit *_id fields when present (employee/manager flows).
    qualification_id: (() => {
      const v = (e as EducationEntry & { qualification_id?: string }).qualification_id ?? undefined;
      if (v == null) return undefined;
      const n = Number(v);
      return Number.isFinite(n) ? n : v;
    })(),
    qualification: (e as EducationEntry & { qualification?: string }).qualification ?? undefined,
    specialization_id: (() => {
      const v = (e as EducationEntry & { specialization_id?: string }).specialization_id ?? undefined;
      if (v == null) return undefined;
      const n = Number(v);
      return Number.isFinite(n) ? n : v;
    })(),
    specialization: (e as EducationEntry & { specialization?: string }).specialization ?? undefined,
    institution_id: (() => {
      const v = (e as EducationEntry & { institution_id?: string }).institution_id ?? undefined;
      if (v == null) return undefined;
      const n = Number(v);
      return Number.isFinite(n) ? n : v;
    })(),
    institution: e.institutionName,
    institution_name: e.institutionName,
    university_id: (() => {
      const v = (e as EducationEntry & { university_id?: string }).university_id ?? undefined;
      if (v == null) return undefined;
      const n = Number(v);
      return Number.isFinite(n) ? n : v;
    })(),
    university: e.university,
    from_date: e.fromDate,
    to_date: e.toDate,
    percentage_or_cgpa: e.percentageCgpa,
    grade: e.grade,
  }));
}

function toMasterId(value: string | undefined): number | undefined {
  if (!value?.trim()) return undefined;
  const n = Number(value);
  return Number.isFinite(n) ? n : undefined;
}

export function mapFamilyToEssPayload(family: Employee['family']) {
  return family
    .filter(
      (m) =>
        m.name?.trim() ||
        m.relationship?.trim() ||
        m.dob?.trim() ||
        m.phone?.trim(),
    )
    .map((m) => ({
      ...((m as { id?: string }).id &&
      UUID_RE.test(String((m as { id?: string }).id))
        ? { id: (m as { id?: string }).id }
        : {}),
      name: m.name?.trim() || undefined,
      relation_id: toMasterId(
        (m as { relationId?: string; relation_id?: string }).relationId ??
          (m as { relation_id?: string }).relation_id ??
          m.relationship,
      ),
      date_of_birth: m.dob || undefined,
      gender_id: toMasterId(
        (m as { genderId?: string; gender_id?: string }).genderId ??
          (m as { gender_id?: string }).gender_id ??
          m.gender,
      ),
      blood_group_id: toMasterId(
        (m as { bloodGroupId?: string; blood_group_id?: string }).bloodGroupId ??
          (m as { blood_group_id?: string }).blood_group_id ??
          m.bloodGroup,
      ),
      occupation_id: toMasterId(
        (m as { occupationId?: string; occupation_id?: string }).occupationId ??
          (m as { occupation_id?: string }).occupation_id ??
          m.occupation,
      ),
      phone: m.phone
        ? String(m.phone).replace(/\D/g, '').slice(0, 10) || undefined
        : undefined,
      mobile_no: m.phone
        ? String(m.phone).replace(/\D/g, '').slice(0, 10) || undefined
        : undefined,
      is_dependent: m.isDependent,
      emergency_contact: m.isEmergencyContact,
      is_emergency_contact: m.isEmergencyContact,
    }));
}

export function mapFamilyRowToAdminPayload(
  member: Employee['family'][number],
) {
  const [firstName, ...rest] = (member.name || '').trim().split(/\s+/);

  return {
    name: member.name?.trim() || undefined,
    first_name: firstName || undefined,
    last_name: rest.join(' ') || null,
    date_of_birth: member.dob || null,
    relation_id: toMasterId(member.relationship) ?? null,
    gender_id: toMasterId(member.gender) ?? null,
    blood_group_id: toMasterId(member.bloodGroup) ?? null,
    occupation_id: toMasterId(member.occupation) ?? null,
    mobile_no: member.phone?.trim() || null,
    is_dependent: member.isDependent,
  };
}

export function familyRowHasInput(
  member: Employee['family'][number],
): boolean {
  return Boolean(
    member.name?.trim() ||
      member.relationship?.trim() ||
      member.dob?.trim() ||
      member.phone?.trim(),
  );
}



export function mapInsuranceToEssPayload(insurance: InsuranceEntry[]) {
  return insurance.map((p) => ({
    ...(isPersistedInsuranceId(p.id) ? { id: p.id } : {}),
    insurance_provider_id: p.insuranceProviderId ? Number(p.insuranceProviderId) : undefined,
    insurance_provider: p.insuranceProvider,
    policy_type_id: p.policyTypeId ? Number(p.policyTypeId) : undefined,
    coverage_type_id: p.coverageTypeId ? Number(p.coverageTypeId) : undefined,
    policy_number: p.policyNumber,
    coverage_type: p.coverageType,
    coverage_amount: p.coverageAmount,
    valid_till: p.validTill,
    dependents_covered_ids: (p.dependentsCoveredIds ?? [])
      .map((id) => Number(id))
      .filter((id) => Number.isFinite(id)),
    dependents_covered: p.dependentsCovered,
    insurance_document_url: persistedDocumentUrl(p),
    insurance_document_upload: persistedDocumentUrl(p),
  }));
}

export function persistedDocumentUrl(row: InsuranceEntry): string | undefined {
  const dataUrl = row.documentDataUrl?.trim();
  const url = row.documentUrl?.trim();
  if (dataUrl?.startsWith("data:")) return dataUrl;
  return url || dataUrl || undefined;
}

const EMPLOYEE_DOCUMENT_LABELS: Record<string, string> = {
  panCard: "PAN Card",
  aadhaarCard: "Aadhaar Card",
  resume: "Resume / CV",
  offerLetter: "Offer Letter",
  joiningDocuments: "Joining Documents",
  educationalCertificates: "Educational Certificates",
  salarySlips: "Salary Slips",
  experienceLetters: "Experience Letters",
  passport: "Passport Copy",
  visa: "Visa Copy",
  taxDocuments: "Tax Documents",
  insuranceDocuments: "Insurance Documents",
  relievingLetter: "Relieving Letter",
  appraisalLetters: "Appraisal Letters",
  incrementLetters: "Increment Letters",
};

function documentMetaToSubmitRow(
  key: string,
  meta: Record<string, unknown>,
): Record<string, unknown> | null {
  const fileUrl = str(meta.dataUrl ?? meta.file_url ?? meta.fileUrl ?? meta.url).trim();
  const fileName = str(meta.fileName ?? meta.file_name ?? meta.document_name).trim();
  if (!fileUrl && !fileName) return null;
  return {
    document_label: str(meta.document_label) || EMPLOYEE_DOCUMENT_LABELS[key] || key,
    file_name: fileName || undefined,
    file_url: fileUrl || undefined,
  };
}

export function buildEmployeeDocumentsSubmitPayload(
  docs: Partial<Record<string, { fileName?: string; dataUrl?: string }>> | undefined,
): Record<string, unknown> | undefined {
  if (!docs) return undefined;
  const documents: Record<string, unknown> = {};
  Object.entries(docs).forEach(([key, meta]) => {
    if (!meta || typeof meta !== "object") return;
    const row = documentMetaToSubmitRow(key, meta as Record<string, unknown>);
    if (row) documents[key] = row;
  });
  return Object.keys(documents).length ? { documents } : undefined;
}

export function normalizeDocumentsDraftPayload(
  value: unknown,
): Record<string, unknown> | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined;
  const documents: Record<string, unknown> = {};
  Object.entries(value as Record<string, unknown>).forEach(([key, raw]) => {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return;
    const row = documentMetaToSubmitRow(key, raw as Record<string, unknown>);
    if (row) documents[key] = row;
  });
  return Object.keys(documents).length ? { documents } : undefined;
}

export function isPersistedInsuranceId(id: string | undefined): boolean {
  return Boolean(id && UUID_RE.test(id));
}

export function insuranceRowChanged(row: InsuranceEntry, previous: InsuranceEntry): boolean {
  const normalize = (value: unknown) => String(value ?? '').trim();
  return (
    normalize(row.insuranceProviderId) !== normalize(previous.insuranceProviderId) ||
    normalize(row.insuranceProvider) !== normalize(previous.insuranceProvider) ||
    normalize(row.policyTypeId) !== normalize(previous.policyTypeId) ||
    normalize(row.policyType) !== normalize(previous.policyType) ||
    normalize(row.coverageTypeId) !== normalize(previous.coverageTypeId) ||
    normalize(row.coverageType) !== normalize(previous.coverageType) ||
    normalize(row.policyNumber) !== normalize(previous.policyNumber) ||
    normalize(row.coverageAmount) !== normalize(previous.coverageAmount) ||
    normalize(row.validTill) !== normalize(previous.validTill) ||
    normalize((row.dependentsCoveredIds ?? []).join(",")) !==
      normalize((previous.dependentsCoveredIds ?? []).join(",")) ||
    normalize(row.dependentsCovered) !== normalize(previous.dependentsCovered) ||
    normalize(row.documentUrl) !== normalize(previous.documentUrl) ||
    normalize(row.documentDataUrl) !== normalize(previous.documentDataUrl)
  );
}

export function insuranceRowHasInput(row: InsuranceEntry): boolean {
  return Boolean(
    row.insuranceProviderId ||
      row.insuranceProvider?.trim() ||
      row.policyTypeId ||
      row.policyNumber?.trim() ||
      row.coverageTypeId ||
      row.coverageType?.trim() ||
      row.coverageAmount?.trim() ||
      row.validTill ||
      row.dependentsCoveredIds?.length ||
      row.dependentsCovered?.trim() ||
      row.documentUrl ||
      row.documentDataUrl,
  );
}

export function mapInsuranceRowToAdminPayload(row: InsuranceEntry) {
  const payload: Record<string, unknown> = {
    ...(isPersistedInsuranceId(row.id) ? { id: row.id } : {}),
    insurance_provider_id: row.insuranceProviderId ? Number(row.insuranceProviderId) : undefined,
    insurance_provider: row.insuranceProvider?.trim() || undefined,
    policy_type_id: row.policyTypeId ? Number(row.policyTypeId) : undefined,
    policy_type: row.policyType?.trim() || undefined,
    coverage_type_id: row.coverageTypeId ? Number(row.coverageTypeId) : undefined,
    coverage_type: row.coverageType?.trim() || undefined,
    policy_number: row.policyNumber?.trim() || undefined,
    coverage_amount: row.coverageAmount?.trim() || undefined,
    valid_till: row.validTill || undefined,
    dependents_covered_ids: (row.dependentsCoveredIds ?? [])
      .map((id) => Number(id))
      .filter((id) => Number.isFinite(id)),
    dependents_covered: row.dependentsCovered?.trim() || undefined,
    document_file_name: row.documentFileName?.trim() || undefined,
    insurance_document_url: persistedDocumentUrl(row),
    insurance_document_upload: persistedDocumentUrl(row),
  };
  Object.keys(payload).forEach((key) => {
    if (payload[key] === undefined) delete payload[key];
  });
  return payload;
}

export function mapWorkExperienceToEssPayload(
  work: WorkExperienceEntry[],
  options?: { submitForApproval?: boolean },
) {
  return {
    work_experience: work
      .filter(workExperienceRowHasInput)
      .map((w) => mapWorkExperienceRowToAdminPayload(w)),
    submit_for_approval: options?.submitForApproval ?? false,
  };
}

export function isPersistedWorkExperienceId(id: string | undefined): boolean {
  return Boolean(id && UUID_RE.test(id));
}

function workExperienceLetterUrl(row: WorkExperienceEntry): string | undefined {
  const url = row.experienceLetterDataUrl?.trim();
  if (!url) return undefined;
  return url;
}

export function mapWorkExperienceRowToAdminPayload(row: WorkExperienceEntry) {
  const endDate = row.endDate?.trim() || '';
  const departmentLabel = row.departmentLabel?.trim() || undefined;
  const employmentTypeLabel = row.employmentTypeLabel?.trim() || undefined;
  const jobTitle = row.jobTitle?.trim() || undefined;
  const payload: Record<string, unknown> = {
    ...(isPersistedWorkExperienceId(row.id) ? { id: row.id } : {}),
    company_name: row.companyName?.trim() || undefined,
    job_title: jobTitle,
    designation: jobTitle,
    employment_type: row.employmentType?.trim() || undefined,
    employment_type_label: employmentTypeLabel,
    department: row.department?.trim() || undefined,
    department_label: departmentLabel,
    location: row.location?.trim() || undefined,
    start_date: row.startDate || undefined,
    is_current: endDate ? false : true,
    end_date: endDate || undefined,
    responsibilities: row.responsibilities?.trim() || undefined,
    technologies_used: row.technologiesUsed?.trim() || undefined,
    reason_for_leaving: row.reasonForLeaving?.trim() || undefined,
    experience_letter_file_name: row.experienceLetterFileName?.trim() || undefined,
    experience_letter_url: workExperienceLetterUrl(row),
  };
  Object.keys(payload).forEach((key) => {
    if (payload[key] === undefined) delete payload[key];
  });
  return payload;
}

export function workExperienceRowHasInput(row: WorkExperienceEntry): boolean {
  return Boolean(
    row.companyName?.trim() ||
      row.jobTitle?.trim() ||
      row.employmentType?.trim() ||
      row.department?.trim() ||
      row.location?.trim() ||
      row.startDate?.trim() ||
      row.endDate?.trim() ||
      row.responsibilities?.trim() ||
      row.technologiesUsed?.trim() ||
      row.reasonForLeaving?.trim(),
  );
}

export function workExperienceRowChanged(
  row: WorkExperienceEntry,
  baseline?: WorkExperienceEntry,
): boolean {
  if (!baseline) return true;
  return JSON.stringify(mapWorkExperienceRowToAdminPayload(row)) !==
    JSON.stringify(mapWorkExperienceRowToAdminPayload(baseline));
}

/* ─── Bank / statutory ───────────────────────────────────────────────────── */

function isMaskedAccountNumber(value: string): boolean {
  return /X{2,}/i.test(value) || /\*{2,}/.test(value);
}

function isMaskedIdentifier(value: string): boolean {
  return isMaskedAccountNumber(value);
}

type MaskedTailMode = 'digits' | 'chars';

/** Ensure masked API values show last 4 digits or characters (PF uses chars). */
function formatMaskedIdentifierDisplay(
  masked: string,
  last4?: string,
  tailMode: MaskedTailMode = 'digits',
): string {
  const raw = masked.trim();
  const tail =
    tailMode === 'chars'
      ? (last4 ?? '').trim().slice(-4)
      : (last4 ?? '').replace(/\D/g, '').slice(-4);
  if (!raw) return '';
  if (!tail) return raw;

  const suffixLen = tail.length;
  const rawSuffix = raw.slice(-suffixLen);
  if (rawSuffix === tail) return raw;

  const tailLooksVisible =
    tailMode === 'chars'
      ? rawSuffix.includes(tail)
      : rawSuffix.replace(/\D/g, '').endsWith(tail);

  if (/[Xx*]{2,}/i.test(raw) && !tailLooksVisible) {
    if (raw.length >= suffixLen) {
      return raw.slice(0, -suffixLen) + tail;
    }
    return `${'X'.repeat(Math.max(0, raw.length - suffixLen))}${tail}`;
  }

  if (/[Xx*]{2,}/.test(raw) && !/\d/.test(raw.slice(-4)) && tailMode === 'digits') {
    const padLen = Math.max(0, raw.length - tail.length);
    return `${'X'.repeat(padLen)}${tail}`;
  }
  return raw;
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isValidUuid(value: string | undefined | null): boolean {
  return Boolean(value && UUID_REGEX.test(String(value).trim()));
}

/** Reject corrupted numeric IDs (JS float/scientific notation from UUID mishandling). */
export function normalizeTaxRegimeId(value: string | undefined | null): string {
  const raw = String(value ?? '').trim();
  if (!raw || /e\+|e-/i.test(raw)) return '';
  if (/^\d{16,}$/.test(raw.replace(/-/g, ''))) return '';
  return isValidUuid(raw) ? raw : '';
}

function bankAccountsSnapshot(accounts: BankAccount[]): string {
  return JSON.stringify(
    accounts.map((row) => ({
      id: row.id,
      ifsc: row.ifscCode ?? '',
      bankId: row.bankId ?? '',
      bankName: row.bankName ?? '',
      accountTypeId: row.accountTypeId ?? '',
      branchName: row.branchName ?? '',
      paymentTypeId: row.paymentTypeId ?? '',
      accountHolderName: row.accountHolderName ?? '',
      isPrimary: Boolean(row.isPrimary),
      accountNumber: isMaskedAccountNumber(row.accountNumber ?? '')
        ? '__masked__'
        : (row.accountNumber ?? ''),
    })),
  );
}

function statutorySnapshot(employee: Employee): string {
  return JSON.stringify({
    pan: employee.panNumber ?? '',
    aadhaar: employee.aadhaarNumber ?? '',
    taxRegimeId: normalizeTaxRegimeId(employee.taxRegimeId),
    uan: employee.uanNumber ?? '',
    pf: employee.pfNumber ?? '',
    esi: employee.esiNumber ?? '',
    lin: employee.linNumber ?? '',
    isPfCovered: Boolean(employee.isPfCovered),
    isEsiCovered: Boolean(employee.isEsiCovered),
    isLwfCovered: Boolean(employee.isLwfCovered),
    isEarlierMemberOfPensionOnHigherWages: Boolean(
      employee.isEarlierMemberOfPensionOnHigherWages,
    ),
  });
}

function resolvePersistedBankAccountId(
  row: BankAccount,
  originalAccounts: BankAccount[] = [],
): string | undefined {
  if (isValidUuid(row.id)) return row.id;
  const ifsc = (row.ifscCode ?? '').trim().toUpperCase();
  const acct = (row.accountNumber ?? '').replace(/\s/g, '');
  for (const orig of originalAccounts) {
    if (!isValidUuid(orig.id)) continue;
    const origIfsc = (orig.ifscCode ?? '').trim().toUpperCase();
    if (ifsc && origIfsc && ifsc !== origIfsc) continue;
    if (acct && !isMaskedAccountNumber(acct)) {
      const origAcct = (orig.accountNumber ?? '').replace(/\s/g, '');
      if (origAcct && !isMaskedAccountNumber(origAcct) && origAcct !== acct) continue;
    }
    return orig.id;
  }
  return undefined;
}

export function dedupeBankAccountRows(rows: BankAccount[]): BankAccount[] {
  const seen = new Set<string>();
  const out: BankAccount[] = [];
  for (const row of rows) {
    const key = isValidUuid(row.id)
      ? `id:${row.id}`
      : `pair:${(row.ifscCode ?? '').toUpperCase()}:${(row.accountNumber ?? '').replace(/\s/g, '')}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(row);
  }
  return out;
}

function buildAdminBankAccountsPayload(
  accounts: BankAccount[],
  holderName: string,
  originalAccounts: BankAccount[] = [],
): Record<string, unknown>[] {
  return accounts.map((row) => {
    const item: Record<string, unknown> = {
      primary: row.isPrimary === true,
      ifsc: row.ifscCode?.toUpperCase(),
      bank_id: row.bankId || undefined,
      bank: row.bankName || undefined,
      account_type_id: row.accountTypeId || undefined,
      type: row.accountType || undefined,
      account_holder_name: row.accountHolderName || holderName,
      branch_name: row.branchName || undefined,
      payment_type_id: row.paymentTypeId || undefined,
    };
    const resolvedId = resolvePersistedBankAccountId(row, originalAccounts);
    if (resolvedId) {
      item.id = resolvedId;
    }
    if (row.accountNumber?.trim() && !isMaskedAccountNumber(row.accountNumber)) {
      item.account_no = row.accountNumber.replace(/\s/g, '');
    }
    return item;
  });
}

function isValidPan(value: string): boolean {
  return /^[A-Z]{5}[0-9]{4}[A-Z]$/i.test(value.replace(/\s/g, ''));
}

function isValidAadhaar(value: string): boolean {
  const cleaned = value.replace(/[\s-]/g, '');
  return /^\d{12}$/.test(cleaned);
}

function isValidUan(value: string): boolean {
  const cleaned = value.replace(/[\s-]/g, '');
  return /^\d{12}$/.test(cleaned);
}

function normalizePanForPayload(value: string): string | undefined {
  if (!value?.trim() || isMaskedIdentifier(value) || !isValidPan(value)) return undefined;
  return value.replace(/\s/g, '').toUpperCase();
}

function normalizeAadhaarForPayload(value: string): string | undefined {
  if (!value?.trim() || isMaskedIdentifier(value) || !isValidAadhaar(value)) return undefined;
  return value.replace(/[\s-]/g, '');
}

export function buildEssStatutoryDetailsPayload(employee: Employee): Record<string, unknown> {
  const statutory_details: Record<string, unknown> = {};
  const pan = normalizePanForPayload(employee.panNumber ?? '');
  const aadhaar = normalizeAadhaarForPayload(employee.aadhaarNumber ?? '');
  if (pan) statutory_details.pan_number = pan;
  if (aadhaar) statutory_details.aadhaar_number = aadhaar;
  if (employee.uanNumber) statutory_details.uan_number = employee.uanNumber;
  statutory_details.is_pf_covered = Boolean(employee.isPfCovered);
  if (employee.isPfCovered && employee.pfNumber) statutory_details.pf_number = employee.pfNumber;
  statutory_details.is_esi_covered = Boolean(employee.isEsiCovered);
  if (employee.isEsiCovered && employee.esiNumber) statutory_details.esic_number = employee.esiNumber;
  statutory_details.is_lwf_covered = Boolean(employee.isLwfCovered);
  if (employee.isLwfCovered && employee.linNumber) statutory_details.lin_number = employee.linNumber;
  statutory_details.is_higher_pension_wages = Boolean(
    employee.isEarlierMemberOfPensionOnHigherWages,
  );
  const taxRegimeId = normalizeTaxRegimeId(employee.taxRegimeId);
  if (taxRegimeId) statutory_details.tax_regime_id = taxRegimeId;
  if (employee.taxRegime) statutory_details.tax_regime = employee.taxRegime;
  return statutory_details;
}

function normalizeUanForPayload(value: string): string | undefined {
  if (!value?.trim() || isMaskedIdentifier(value) || !isValidUan(value)) return undefined;
  return value.replace(/[\s-]/g, '');
}

function normalizeAccountNumberForEdit(value: string, masked?: boolean): string {
  if (!value || masked || isMaskedAccountNumber(value)) return '';
  return value.replace(/\s/g, '');
}

function mapEssBankAccountRow(row: Record<string, unknown>, index: number): BankAccount {
  const maskedAccount = str(row.account_no_masked ?? row.account_number_masked ?? '');
  const rawAccount = str(row.account_no ?? row.account_number ?? maskedAccount);
  const accountMasked = isMaskedAccountNumber(rawAccount);
  return {
    id: str(row.id || `bank-${index}`),
    accountNumber: normalizeAccountNumberForEdit(rawAccount, accountMasked),
    accountNumberDisplay: maskedAccount || (accountMasked ? rawAccount : ''),
    accountNumberMasked: accountMasked,
    bankName: str(row.bank ?? ''),
    bankId: str(row.bank_id ?? ''),
    ifscCode: str(row.ifsc ?? ''),
    accountType: str(row.type ?? ''),
    accountTypeId: str(row.account_type_id ?? ''),
    accountHolderName: str(row.account_holder_name ?? ''),
    branchName: str(row.branch_name ?? ''),
    paymentType: str(row.payment_type_label ?? row.payment_type ?? ''),
    paymentTypeId: str(row.payment_type_id ?? ''),
    isPrimary: row.primary !== false,
  };
}

export function mapEssBankStatutoryDetails(data: Record<string, unknown>): Partial<Employee> {
  const accounts = Array.isArray(data.bank_accounts) ? data.bank_accounts : [];
  const statutory = (data.statutory_details as Record<string, unknown>) ?? {};
  const aadhaarRaw = str(statutory.aadhaar_number_masked ?? statutory.aadhaar_number ?? '');
  const bankAccounts = dedupeBankAccountRows(
    accounts.map((r, i) => mapEssBankAccountRow(r as Record<string, unknown>, i)),
  );
  const primary = bankAccounts.find((a) => a.isPrimary) ?? bankAccounts[0];

  return {
    bankAccounts: bankAccounts.length ? bankAccounts : undefined,
    bankName: primary?.bankName ?? '',
    accountNumber: primary?.accountNumber ?? '',
    ifscCode: primary?.ifscCode ?? '',
    panNumber: formatMaskedIdentifierDisplay(
      str(statutory.pan_number_masked ?? statutory.pan_number ?? ''),
      str(statutory.pan_number_last4 ?? ''),
      'chars',
    ),
    aadhaarNumber: formatMaskedIdentifierDisplay(
      aadhaarRaw,
      str(statutory.aadhaar_number_last4 ?? ''),
      'digits',
    ),
    uanNumber: str(statutory.uan_number ?? ''),
    uanNumberMasked: str(statutory.uan_number_masked ?? ''),
    pfNumber: str(statutory.pf_number ?? ''),
    pfNumberMasked: str(statutory.pf_number_masked ?? ''),
    esiNumber: str(statutory.esic_number ?? ''),
    esiNumberMasked: str(statutory.esic_number_masked ?? ''),
    taxRegime: str(statutory.tax_regime_name ?? statutory.tax_regime ?? ''),
    taxRegimeId: normalizeTaxRegimeId(str(statutory.tax_regime_id ?? '')),
    isPfCovered: Boolean(statutory.is_pf_covered ?? statutory.pf_number),
    isEsiCovered: Boolean(statutory.is_esi_covered ?? statutory.esic_number),
    isLwfCovered: Boolean(statutory.is_lwf_covered),
    linNumber: str(statutory.lin_number ?? ''),
    isEarlierMemberOfPensionOnHigherWages: Boolean(
      statutory.is_higher_pension_wages ??
        statutory.earlier_member_of_pension_on_higher_wages,
    ),
  };
}

function mapAdminBankAccountRow(bank: Record<string, unknown>, index: number): BankAccount {
  const rawAccount = str(bank.account_number_full ?? bank.account_number ?? bank.masked_account_number ?? '');
  const accountMasked = isMaskedAccountNumber(rawAccount);
  return {
    id: str(bank.id || `bank-${index}`),
    accountNumber: normalizeAccountNumberForEdit(rawAccount, accountMasked),
    accountNumberDisplay: str(bank.masked_account_number ?? bank.account_number ?? (accountMasked ? rawAccount : '')),
    accountNumberMasked: accountMasked,
    bankName: str(bank.bank_name ?? ''),
    bankId: str(bank.bank ?? ''),
    ifscCode: str(bank.ifsc_code ?? ''),
    accountType: str(bank.account_type_label ?? ''),
    accountTypeId: str(bank.account_type ?? ''),
    accountHolderName: str(bank.account_holder_name ?? ''),
    branchName: str(bank.branch_name ?? ''),
    paymentTypeId: str(bank.payment_type_id ?? ''),
    paymentType: str(bank.payment_type_label ?? bank.payment_type_name ?? ''),
    isPrimary: bank.is_primary !== false,
  };
}

export function mapAdminBankStatutoryDetails(data: Record<string, unknown>): Partial<Employee> {
  const listed = Array.isArray(data.bank_accounts) ? data.bank_accounts : [];
  const bank = (data.bank_account as Record<string, unknown> | null) ?? null;
  const docs = (data.statutory_documents as Record<string, unknown>) ?? {};
  const pf = (data.pf_details as Record<string, unknown>) ?? {};
  const esi = (data.esi_details as Record<string, unknown>) ?? {};
  const lwf = (data.lwf_details as Record<string, unknown>) ?? {};

  const bankAccounts: BankAccount[] = dedupeBankAccountRows(
    listed.length
      ? listed.map((row, index) => mapAdminBankAccountRow(row as Record<string, unknown>, index))
      : bank
        ? [mapAdminBankAccountRow(bank, 0)]
        : [],
  );

  const primary = bankAccounts.find((a) => a.isPrimary) ?? bankAccounts[0];

  return {
    bankAccounts: bankAccounts.length ? bankAccounts : undefined,
    bankName: primary?.bankName ?? '',
    accountNumber: primary?.accountNumber ?? '',
    ifscCode: primary?.ifscCode ?? '',
    panNumber: formatMaskedIdentifierDisplay(
      str(docs.pan ?? ''),
      str(docs.pan_last4 ?? ''),
      'chars',
    ),
    aadhaarNumber: formatMaskedIdentifierDisplay(
      str(docs.aadhaar_no ?? ''),
      str(docs.aadhaar_last4 ?? ''),
      'digits',
    ),
    taxRegime: str(docs.tax_regime_name ?? docs.tax_regime_code ?? ''),
    taxRegimeId: normalizeTaxRegimeId(str(docs.tax_regime_id ?? '')),
    uanNumber: str(pf.uan_full ?? '') || formatMaskedIdentifierDisplay(
      str(pf.uan ?? ''),
      str(pf.uan_last4 ?? ''),
    ),
    uanNumberMasked: formatMaskedIdentifierDisplay(str(pf.uan ?? ''), str(pf.uan_last4 ?? '')),
    pfNumber: str(pf.pf_account_no_full ?? '') || formatMaskedIdentifierDisplay(
      str(pf.pf_account_no ?? ''),
      str(pf.pf_account_no_last4 ?? ''),
      'chars',
    ),
    pfNumberMasked: formatMaskedIdentifierDisplay(
      str(pf.pf_account_no ?? ''),
      str(pf.pf_account_no_last4 ?? ''),
      'chars',
    ),
    isPfCovered: Boolean(pf.is_pf_covered),
    esiNumber: str(esi.esic_no_full ?? '') || formatMaskedIdentifierDisplay(
      str(esi.esic_no ?? ''),
      str(esi.esic_no_last4 ?? ''),
    ),
    esiNumberMasked: formatMaskedIdentifierDisplay(str(esi.esic_no ?? ''), str(esi.esic_no_last4 ?? '')),
    isEsiCovered: Boolean(esi.is_esi_covered),
    isLwfCovered: Boolean(lwf.is_lwf_covered),
    linNumber: formatMaskedIdentifierDisplay(
      str(lwf.lin_number ?? ''),
      str(lwf.lin_number_last4 ?? ''),
    ),
    isEarlierMemberOfPensionOnHigherWages: Boolean(
      pf.is_higher_pension_wages ?? pf.earlier_member_of_pension_on_higher_wages,
    ),
  };
}

export function mapEmployeeToEssBankStatutoryPayload(
  employee: Employee,
  holderName: string,
  original?: Employee,
): Record<string, unknown> {
  const accounts = employee.bankAccounts?.length
    ? employee.bankAccounts
    : [
        {
          id: `bank-${employee.id}-0`,
          accountNumber: employee.accountNumber,
          bankName: employee.bankName,
          ifscCode: employee.ifscCode,
          isPrimary: true,
        } as BankAccount,
      ];

  const originalAccounts = original?.bankAccounts ?? [];
  const bank_accounts = dedupeBankAccountRows(accounts).map((row) => {
    const item: Record<string, unknown> = {
      account_no: row.accountNumber,
      ifsc: row.ifscCode?.toUpperCase(),
      bank: row.bankName || row.bankId,
      bank_id: row.bankId || undefined,
      type: row.accountType || 'Savings',
      account_type_id: row.accountTypeId || undefined,
      primary: row.isPrimary !== false,
      account_holder_name: row.accountHolderName || holderName,
      branch_name: row.branchName || undefined,
      payment_type_id: row.paymentTypeId || undefined,
    };
    const resolvedId = resolvePersistedBankAccountId(row, originalAccounts);
    if (resolvedId) {
      item.id = resolvedId;
    }
    return item;
  });

  const statutory_details: Record<string, unknown> = {};
  const pan = normalizePanForPayload(employee.panNumber ?? '');
  const aadhaar = normalizeAadhaarForPayload(employee.aadhaarNumber ?? '');
  if (pan) statutory_details.pan_number = pan;
  if (aadhaar) statutory_details.aadhaar_number = aadhaar;
  if (employee.uanNumber) statutory_details.uan_number = employee.uanNumber;
  statutory_details.is_pf_covered = Boolean(employee.isPfCovered);
  if (employee.isPfCovered && employee.pfNumber) statutory_details.pf_number = employee.pfNumber;
  statutory_details.is_esi_covered = Boolean(employee.isEsiCovered);
  if (employee.isEsiCovered && employee.esiNumber) statutory_details.esic_number = employee.esiNumber;
  statutory_details.is_lwf_covered = Boolean(employee.isLwfCovered);
  if (employee.isLwfCovered && employee.linNumber) statutory_details.lin_number = employee.linNumber;
  statutory_details.is_higher_pension_wages = Boolean(
    employee.isEarlierMemberOfPensionOnHigherWages,
  );
  const taxRegimeId = normalizeTaxRegimeId(employee.taxRegimeId);
  if (taxRegimeId) statutory_details.tax_regime_id = taxRegimeId;

  return { bank_accounts, statutory_details };
}

function normalizePfNumberForPayload(value: string): string | undefined {
  if (!value?.trim() || isMaskedIdentifier(value)) return undefined;
  return value.trim();
}

function normalizeEsiNumberForPayload(value: string): string | undefined {
  if (!value?.trim() || isMaskedIdentifier(value)) return undefined;
  const cleaned = value.replace(/[\s-]/g, '');
  if (!/^\d{17}$/.test(cleaned)) return undefined;
  return cleaned;
}

function normalizeLinForPayload(value: string): string | undefined {
  if (!value?.trim() || isMaskedIdentifier(value)) return undefined;
  return value.trim();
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

function buildAdminBankAccountsPayloadWithRemovals(
  currentAccounts: BankAccount[],
  originalAccounts: BankAccount[],
  holderName: string,
): Record<string, unknown>[] {
  const rows = buildAdminBankAccountsPayload(currentAccounts, holderName, originalAccounts);
  const currentIds = new Set(
    currentAccounts.filter((row) => isValidUuid(row.id)).map((row) => row.id),
  );
  for (const orig of originalAccounts) {
    if (isValidUuid(orig.id) && !currentIds.has(orig.id)) {
      rows.push({ id: orig.id, remove: true });
    }
  }
  return rows;
}

function appendAdminStatutoryPayload(
  payload: Record<string, unknown>,
  employee: Employee,
): void {
  const statutory_documents: Record<string, unknown> = {};
  const pan = normalizePanForPayload(employee.panNumber ?? '');
  const aadhaar = normalizeAadhaarForPayload(employee.aadhaarNumber ?? '');
  if (pan) statutory_documents.pan = pan;
  if (aadhaar) statutory_documents.aadhaar_no = aadhaar;
  const taxRegimeId = normalizeTaxRegimeId(employee.taxRegimeId);
  if (taxRegimeId) statutory_documents.tax_regime = taxRegimeId;
  if (Object.keys(statutory_documents).length) {
    payload.statutory_documents = statutory_documents;
  }

  const pf_details: Record<string, unknown> = {
    is_pf_covered: Boolean(employee.isPfCovered),
    earlier_member_of_pension_on_higher_wages: Boolean(
      employee.isEarlierMemberOfPensionOnHigherWages,
    ),
  };
  const uan = normalizeUanForPayload(employee.uanNumber ?? '');
  const pfNo = normalizePfNumberForPayload(employee.pfNumber ?? '');
  if (uan) pf_details.uan = uan;
  if (employee.isPfCovered && pfNo) pf_details.pf_account_no = pfNo;
  payload.pf_details = pf_details;

  const esi_details: Record<string, unknown> = {
    is_esi_covered: Boolean(employee.isEsiCovered),
  };
  const esic = normalizeEsiNumberForPayload(employee.esiNumber ?? '');
  if (employee.isEsiCovered && esic) esi_details.esic_no = esic;
  payload.esi_details = esi_details;

  const lwf_details: Record<string, unknown> = {
    is_lwf_covered: Boolean(employee.isLwfCovered),
  };
  const lin = normalizeLinForPayload(employee.linNumber ?? '');
  if (employee.isLwfCovered && lin) lwf_details.lin_number = lin;
  payload.lwf_details = lwf_details;
}

export function mapEmployeeToAdminBankStatutoryPayload(
  employee: Employee,
  original?: Employee,
): Record<string, unknown> {
  const payload: Record<string, unknown> = {};
  const baseline = original ?? ({} as Employee);
  const currentAccounts = dedupeBankAccountRows((employee.bankAccounts ?? []).filter(bankRowHasInput));
  const originalAccounts = dedupeBankAccountRows((baseline.bankAccounts ?? []).filter(bankRowHasInput));
  const banksChanged = bankAccountsSnapshot(currentAccounts) !== bankAccountsSnapshot(originalAccounts);
  const removedPersisted = originalAccounts.some(
    (orig) => isValidUuid(orig.id) && !currentAccounts.some((cur) => cur.id === orig.id),
  );

  if (banksChanged || removedPersisted) {
    payload.bank_accounts = buildAdminBankAccountsPayloadWithRemovals(
      currentAccounts,
      originalAccounts,
      employee.name,
    );
  }

  const statutoryChanged = statutorySnapshot(employee) !== statutorySnapshot(baseline);
  const hasStatutoryCoverage =
    Boolean(employee.isPfCovered) ||
    Boolean(employee.isEsiCovered) ||
    Boolean(employee.isLwfCovered) ||
    Boolean(employee.isEarlierMemberOfPensionOnHigherWages);
  if (statutoryChanged || hasStatutoryCoverage || banksChanged || removedPersisted) {
    appendAdminStatutoryPayload(payload, employee);
  }

  return payload;
}

/* ─── Passport & visa ────────────────────────────────────────────────────── */

function passportMasterFieldValue(
  id: unknown,
  label: unknown,
  fallback?: unknown,
): string {
  const labelStr = str(label ?? fallback ?? '').trim();
  if (labelStr && !/^\d+$/.test(labelStr)) return labelStr;
  const idStr = str(id ?? '').trim();
  if (idStr && labelStr) return labelStr;
  if (idStr && (/^\d+$/.test(idStr) || isValidUuid(idStr))) return idStr;
  return labelStr || idStr;
}

function essPassportMasterFields(value?: string): {
  id?: number;
  label?: string;
} {
  const raw = String(value ?? '').trim();
  if (!raw) return {};
  if (/^\d+$/.test(raw)) return { id: Number(raw) };
  return { label: raw };
}

function mapPassportVisaRowToEmployee(row: Record<string, unknown>): Partial<Employee> {
  return {
    passportVisaRecordId: str(row.id ?? ''),
    passportNumber: str(row.passport_number ?? ''),
    passportNumberMasked: str(row.passport_number_masked ?? ''),
    passportHolderName: str(row.passport_holder_name ?? ''),
    passportIssueDate: parseDateToInput(row.issue_date),
    passportExpiry: parseDateToInput(row.expiry_date),
    passportPlaceOfIssue: str(row.issue_place ?? ''),
    passportCountryOfIssue: passportMasterFieldValue(row.issue_country_id, row.issue_country),
    passportCategory: passportMasterFieldValue(row.passport_category_id, row.passport_category),
    passportStatus: passportMasterFieldValue(row.passport_status_id, row.passport_status),
    nationality: passportMasterFieldValue(row.nationality_id, row.nationality),
    visaType: passportMasterFieldValue(row.visa_type_id, row.visa_type),
    visaNumber: str(row.visa_number ?? ''),
    visaNumberMasked: str(row.visa_number_masked ?? ''),
    visaExpiry: parseDateToInput(row.visa_expiry_date),
    visaCountry: passportMasterFieldValue(row.visa_country_id, row.visa_country),
    visaSponsor: str(row.visa_sponsor ?? ''),
    visaIssueDate: parseDateToInput(row.visa_issue_date),
    visaStatus: passportMasterFieldValue(row.visa_status_id, row.visa_status),
  };
}

export function mapAdminPassportVisaDetails(data: Record<string, unknown>): Partial<Employee> {
  const passport = (data.passport_details as Record<string, unknown>) ?? {};
  const visa = (data.visa_details as Record<string, unknown>) ?? {};
  const countryIssue =
    passport.passport_issuing_country ??
    passport.passport_country_of_issue ??
    passport.passport_issuing_country_label;
  return {
    passportNumber: str(passport.passport_no ?? ''),
    passportNumberMasked: str(passport.passport_no_masked ?? passport.passport_number_masked ?? ''),
    passportHolderName: str(passport.holder_name ?? ''),
    passportIssueDate: parseDateToInput(passport.passport_issue_date),
    passportExpiry: parseDateToInput(passport.passport_expiry),
    passportPlaceOfIssue: str(passport.passport_place_of_issue ?? ''),
    passportCountryOfIssue: passportMasterFieldValue(
      countryIssue,
      passport.passport_issuing_country_label,
    ),
    passportCategory: passportMasterFieldValue(
      passport.passport_category_id,
      passport.passport_category,
    ),
    passportStatus: passportMasterFieldValue(
      passport.passport_status_id,
      passport.passport_status_label ?? passport.passport_status,
    ),
    nationality: passportMasterFieldValue(passport.nationality_id, passport.nationality),
    visaType: passportMasterFieldValue(visa.visa_type_id, visa.visa_type ?? visa.visaType),
    visaNumber: str(visa.visa_number ?? visa.visaNumber ?? ''),
    visaNumberMasked: str(visa.visa_number_masked ?? visa.visaNumberMasked ?? ''),
    visaExpiry: parseDateToInput(visa.visa_expiry ?? visa.visaExpiry),
    visaCountry: passportMasterFieldValue(
      visa.visa_country_id,
      visa.visa_country ?? visa.visaCountry,
    ),
    visaSponsor: str(visa.visa_sponsor ?? visa.visaSponsor ?? ''),
    visaIssueDate: parseDateToInput(visa.visa_issue_date ?? visa.visaIssueDate),
    visaStatus: passportMasterFieldValue(
      visa.visa_status_id,
      visa.visa_status ?? visa.visaStatus,
    ),
  };
}

export function mapEssPassportVisaDetails(data: Record<string, unknown>): Partial<Employee> {
  const rows = Array.isArray(data.passport_visa_records) ? data.passport_visa_records : [];
  const first = (rows[0] as Record<string, unknown>) ?? {};
  return mapPassportVisaRowToEmployee(first);
}

export function mapEmployeeToAdminPassportPayload(employee: Employee): Record<string, unknown> {
  const visaType = essPassportMasterFields(employee.visaType);
  const visaStatus = essPassportMasterFields(employee.visaStatus);
  const passportStatus = essPassportMasterFields(employee.passportStatus);
  const passportCategory = essPassportMasterFields(employee.passportCategory);
  return {
    passport_details: {
      holder_name: employee.passportHolderName || employee.name || undefined,
      nationality: employee.nationality || undefined,
      passport_no: employee.passportNumber || undefined,
      passport_issue_date: employee.passportIssueDate || undefined,
      passport_expiry: employee.passportExpiry || undefined,
      passport_place_of_issue: employee.passportPlaceOfIssue || undefined,
      passport_category: passportCategory.label || employee.passportCategory || undefined,
      passport_category_id: passportCategory.id,
      passport_status: passportStatus.label || employee.passportStatus || undefined,
      passport_status_id: passportStatus.id,
      passport_issuing_country: employee.passportCountryOfIssue || undefined,
    },
    visa_details: {
      visa_country: employee.visaCountry || undefined,
      visa_type_id: visaType.id,
      visa_type: visaType.label || employee.visaType || undefined,
      visa_number: employee.visaNumber || undefined,
      visa_sponsor: employee.visaSponsor || undefined,
      visa_status_id: visaStatus.id,
      visa_status: visaStatus.label || employee.visaStatus || undefined,
      visa_issue_date: employee.visaIssueDate || undefined,
      visa_expiry: employee.visaExpiry || undefined,
    },
  };
}

function essPassportCountryValue(value?: string): string | number | undefined {
  if (!value) return undefined;
  if (/^\d+$/.test(value)) return Number(value);
  return value;
}

export function mapEmployeeToEssPassportPayload(
  employee: Employee,
  options?: { submitForApproval?: boolean },
): Record<string, unknown> {
  const recordId = employee.passportVisaRecordId;
  const visaType = essPassportMasterFields(employee.visaType);
  const visaStatus = essPassportMasterFields(employee.visaStatus);
  const row: Record<string, unknown> = {
    passport_number: employee.passportNumber || undefined,
    passport_holder_name: employee.passportHolderName || employee.name || undefined,
    nationality: employee.nationality || undefined,
    issue_date: employee.passportIssueDate || undefined,
    expiry_date: employee.passportExpiry || undefined,
    issue_place: employee.passportPlaceOfIssue || undefined,
    issue_country: essPassportCountryValue(employee.passportCountryOfIssue),
    passport_category: employee.passportCategory || undefined,
    passport_status: employee.passportStatus || undefined,
    has_visa: Boolean(
      employee.visaNumber ||
        employee.visaType ||
        employee.visaExpiry ||
        employee.visaCountry ||
        employee.visaSponsor ||
        employee.visaStatus,
    ),
    visa_type_id: visaType.id,
    visa_type: visaType.label || (visaType.id ? String(visaType.id) : undefined),
    visa_number: employee.visaNumber || undefined,
    visa_expiry_date: employee.visaExpiry || undefined,
    visa_issue_date: employee.visaIssueDate || undefined,
    visa_country: essPassportCountryValue(employee.visaCountry),
    visa_sponsor: employee.visaSponsor || undefined,
    visa_status_id: visaStatus.id,
    visa_status: visaStatus.label || (visaStatus.id ? String(visaStatus.id) : undefined),
  };
  if (recordId && isValidUuid(recordId)) {
    row.id = recordId;
  }
  return {
    passport_visa_records: [row],
    submit_for_approval: options?.submitForApproval ?? false,

  };
}

/* ─── Facilities ─────────────────────────────────────────────────────────── */

export function mapFacilitiesDetails(data: Record<string, unknown>): Partial<Employee> {
  const facilities = (data.facilities as Record<string, unknown> | undefined) ?? data;
  const food = str(
    facilities.food_eligibility ?? facilities.foodEligibility ?? facilities.food ?? '',
  );
  const wfh = str(
    facilities.wfh_eligibility ?? facilities.wfhEligibility ?? '',
  );
  const cab = str(facilities.cab_facility ?? facilities.cabFacility ?? facilities.cab ?? '');
  const pickup = str(
    facilities.pickup_and_drop ?? facilities.pickupDrop ?? '',
  );
  const route = str(facilities.route ?? '');
  return {
    foodEligibility: food,
    wfhEligibility: wfh,
    cabFacility: cab,
    pickupDrop: pickup,
    route,
    facilities: {
      food,
      wfhEligibility: wfh,
      cab,
      pickupDrop: pickup,
      route,
    },
  };
}

export function mapEmployeeToFacilitiesPayload(employee: Employee): Record<string, unknown> {
  return {
    food_eligibility: employee.foodEligibility || employee.facilities?.food || null,
    wfh_eligibility: employee.wfhEligibility || employee.facilities?.wfhEligibility || null,
    cab_facility: employee.cabFacility || employee.facilities?.cab || null,
    pickup_and_drop: employee.pickupDrop || employee.facilities?.pickupDrop || null,
    route: employee.route || employee.facilities?.route || null,
  };
}

const CODE_TO_FRONTEND_ID: Record<string, string> = {
  "PAN": "panCard",
  "AADHAAR": "aadhaarCard",
  "RESUME": "resume",
  "OFFER_LETTER": "offerLetter",
  "JOINING_DOCUMENTS": "joiningDocuments",
  "EDUCATIONAL_CERTIFICATES": "educationalCertificates",
  "SALARY_SLIPS": "salarySlips",
  "EXPERIENCE_LETTERS": "experienceLetters",
  "PASSPORT": "passport",
  "VISA": "visa",
  "TAX_DOCUMENTS": "taxDocuments",
  "INSURANCE_DOCUMENTS": "insuranceDocuments",
  "RELIEVING_LETTER": "relievingLetter",
  "APPRAISAL_LETTERS": "appraisalLetters",
  "INCREMENT_LETTERS": "incrementLetters",
  "FORM_16": "form16",
  "FORM16": "form16",
};

export function mapApiDocumentsToEmployeeDocuments(apiDocs: any[]): Record<string, any> {
  const result: Record<string, any> = {};
  if (!Array.isArray(apiDocs)) return result;

  apiDocs.forEach((doc) => {
    if (!doc) return;
    const fileUrl = doc.fileUrl || doc.file_url;
    if (!fileUrl) return;

    const rawType = doc.documentTypeCode || doc.document_type_code || doc.document_type;
    const typeId = CODE_TO_FRONTEND_ID[String(rawType).toUpperCase()] || String(rawType);
    const side = doc.documentSideCode || doc.document_side_code || doc.document_side;
    
    // Check if slot index is in meta_data
    const meta = doc.meta_data || doc.metaData || {};
    const slotIndex = meta.slot_index ?? meta.slotIndex;

    let key = typeId;
    const sideStr = typeof side === "object" && side ? side.code : String(side || "");
    if (sideStr.toLowerCase().includes("front") || side === 1) {
      key = `${typeId}_front`;
    } else if (sideStr.toLowerCase().includes("back") || side === 2) {
      key = `${typeId}_back`;
    } else if (slotIndex !== undefined && slotIndex !== null) {
      key = `${typeId}_${slotIndex}`;
    }

    result[key] = {
      id: doc.id,
      fileName: doc.fileName || doc.file_name || doc.documentName || doc.document_name,
      dataUrl: fileUrl,
      uploadedAt: doc.created_at || doc.updated_at || new Date().toISOString(),
      sizeBytes: doc.fileSizeBytes || doc.file_size_bytes || 0,
    };
  });
  return result;
}
