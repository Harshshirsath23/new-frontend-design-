/**
 * Employee profile module — backend API (no mock/localStorage).
 *
 * ESS:  /api/employee/my-*
 * Admin: /api/admin/employees/{employeeId}/...
 */

import api, { unwrap } from './client';
import type {
  EducationEntry,
  Employee,
  InsuranceEntry,
  NomineeEntry,
  PositionHistoryEntry,
  WorkExperienceEntry,
} from '../app/components/employees/mockData';
import {
  mapAdminBankStatutoryDetails,
  mapAdminEducationList,
  mapAdminFamilyList,
  mapAdminNomineeList,
  mapAdminProfileToEmployee,
  mapAdminWorkExperienceList,
  mapAdminPositionHistoryList,
  mapPositionHistoryRowToAdminPayload,
  mapWorkExperienceRowToAdminPayload,
  isPersistedWorkExperienceId,
  workExperienceRowChanged,
  workExperienceRowHasInput,
  mapAdminPassportVisaDetails,
  mapEmployeeToAdminBankStatutoryPayload,
  mapEmployeeToAdminPassportPayload,
  mapEmployeeToEssBankStatutoryPayload,
  mapEmployeeToEssPassportPayload,
  mapEssBankStatutoryDetails,
  mapEssPassportVisaDetails,
  mapEssEducationList,
  mapEssFamilyList,
  mapEssInsuranceList,
  mapEssNomineeList,
  mapEssWorkExperienceList,
  normalizeWorkExperienceRows,
  normalizeFamilyRows,
  mapMyProfileToEmployee,
  mapNomineesToEssPayload,
  mapEducationToEssPayload,
  mapFamilyToEssPayload,
  mapFamilyRowToAdminPayload,
  mapEducationRowToAdminPayload,
  familyRowHasInput,
  mapInsuranceToEssPayload,
  mapInsuranceRowToAdminPayload,
  insuranceRowChanged,
  mapWorkExperienceToEssPayload,
  insuranceRowHasInput,
  isPersistedInsuranceId,
  mapFacilitiesDetails,
  mapEmployeeToFacilitiesPayload,
  mapApiDocumentsToEmployeeDocuments,
} from '../app/utils/employeeApiMappers';
import { BankStatutoryApiError, parseBankStatutoryApiError } from '../app/utils/bankStatutoryValidation';
import {
  isPersistedPositionId,
  positionRowChanged,
  positionRowHasInput,
} from '../app/utils/positionHistoryValidation';
import {
  type EmployeeLanguageRow,
  employeeLanguageRowsToPayload,
  getLanguageChoices,
  getLanguageProficiencyChoices,
  syncLanguageRowMasterIds,
  validateLanguageRowsForSubmit,
  getMyLanguageDetails,
  languageDetailsToEmployeeRows,
  languageRowHasInput,
  patchEmployeeLanguageDetails,
  patchMyLanguageDetails,
  postMyLanguageDetails,
} from '../app/api/employeeLanguageDetails';
import {
  employeeMedicalDetailsToPayload,
  getMyMedicalDetails,
  hasMedicalDetails,
  patchMyMedicalDetails,
  postMyMedicalDetails,
  patchEmployeeMedicalDetails,
} from '../app/api/employeeMedicalDetails';
import {
  buildPersonalDetailsSubmitPayloadFromForm,
  fetchPersonalMasterChoices,
  getAdminEmployeePersonalDetails,
  getMyPersonalDetails,
  patchAdminEmployeePersonalDetails,
  patchMyPersonalDetails,
  postMyPersonalDetails,
} from '../app/api/employeePersonalDetails';
import {
  type EmployeeProfileAddress,
  addressDetailsToEmployeePatch,
  employeeAddressToSubmitRow,
  getAdminEmployeeAddressDetails,
  getMyAddressDetails,
  loadAddressChoiceBundle,
  patchAdminEmployeeAddressDetails,
  patchMyAddressDetails,
  postMyAddressDetails,
} from '../app/api/employeeAddressDetails';
import { resolveHrmsApiErrorMessage } from './apiErrorUtils';

export type EmployeePortal = 'admin' | 'employee' | 'manager';
export type ListSectionKey = 'education' | 'family' | 'nominee' | 'insurance' | 'work';

export async function uploadEmployeeDocument(
  portal: EmployeePortal,
  employeeId: string,
  file: File,
  documentName?: string,
): Promise<string> {
  const formData = new FormData();
  formData.append('document', file);
  if (documentName) {
    formData.append('document_name', documentName);
  }

  try {
    if (portal === 'admin') {
      const res = await api.post(`/admin/employees/${employeeId}/documents/`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      const data = unwrap<any>(res);
      return data.file_url || data.document_url || '';
    } else {
      const res = await api.post('/employee/upload/document/', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      const data = unwrap<any>(res);
      return data.document_url || data.file_url || '';
    }
  } catch (error: any) {
    throw new Error(resolveHrmsApiErrorMessage(error, 'Failed to upload document'));
  }
}

const isUuid = (id: string) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id);

/* ─── Load profile shell ─────────────────────────────────────────────────── */

export async function fetchMyProfileShell(): Promise<Employee> {
  const data = await unwrap<Record<string, unknown>>(await api.get('/employee/my-profile/'));
  return mapMyProfileToEmployee(data);
}

export async function fetchAdminProfileShell(employeeId: string): Promise<Employee> {
  const data = await unwrap<Record<string, unknown>>(
    await api.get(`/admin/employees/${employeeId}/profile/`),
  );
  return mapAdminProfileToEmployee(employeeId, data);
}

/* ─── Load list sections ─────────────────────────────────────────────────── */

export async function fetchListSection(
  portal: EmployeePortal,
  employeeId: string,
  section: ListSectionKey,
): Promise<Partial<Employee>> {
  const ess = portal !== 'admin';

  switch (section) {
    case 'education': {
      if (ess) {
        const res = await unwrap<{ education_details?: unknown[] }>(
          await api.get('/employee/my-education-details/'),
        );
        return { education: mapEssEducationList(res.education_details ?? res) };
      }
      const res = await unwrap<{ education_details?: unknown[] } | unknown[]>(
        await api.get(`/admin/employees/${employeeId}/education-details/`),
      );
      const rows = Array.isArray(res) ? res : res.education_details ?? [];
      return { education: mapEssEducationList(rows) };
    }
    case 'family': {
      return fetchFamilySection(portal, employeeId);
    }
    case 'nominee': {
      if (ess) {
        const res = await unwrap<{ nominee_details?: unknown[] }>(
          await api.get('/employee/my-nominee/'),
        );
        return { nominees: mapEssNomineeList(res.nominee_details ?? []) };
      }
      let rows: unknown[];
      try {
        rows = await unwrap<unknown[]>(
          await api.get(`/admin/employees/${employeeId}/nominee-details`),
        );
      } catch {
        rows = await unwrap<unknown[]>(
          await api.get(`/employees/${employeeId}/nominee-details`),
        );
      }
      return { nominees: mapAdminNomineeList(rows) };
    }
    case 'insurance': {
      if (ess) {
        const res = await unwrap<{ insurance_details?: unknown }>(
          await api.get('/employee/my-insurance-details/'),
        );
        return { insurance: mapEssInsuranceList(res.insurance_details ?? res) };
      }
      const res = await unwrap<{ insurance_details?: unknown[] } | unknown[]>(
        await api.get(`/admin/employees/${employeeId}/insurance-details/`),
      );
      const rows = Array.isArray(res) ? res : res.insurance_details ?? [];
      return { insurance: mapEssInsuranceList(rows) };
    }
    case 'work': {
      return fetchWorkExperienceSection(portal, employeeId);
    }
    default:
      return {};
  }
}

export async function fetchBankStatutorySection(
  portal: EmployeePortal,
  employeeId: string,
): Promise<Partial<Employee>> {
  if (portal !== 'admin') {
    const data = await unwrap<Record<string, unknown>>(
      await api.get('/employee/my-bank-statutory-details/'),
    );
    return mapEssBankStatutoryDetails(data);
  }
  const data = await unwrap<Record<string, unknown>>(
    await api.get(`/employees/${employeeId}/bank-statutory/`),
  );
  return mapAdminBankStatutoryDetails(data);
}

export type BankMasterMatch = { id: string; name: string; code: string; branch?: string };

function extractMasterRows(payload: unknown): Record<string, unknown>[] {
  if (Array.isArray(payload)) return payload as Record<string, unknown>[];
  if (payload && typeof payload === 'object') {
    const obj = payload as Record<string, unknown>;
    if (Array.isArray(obj.results)) return obj.results as Record<string, unknown>[];
    if (obj.data && typeof obj.data === 'object') {
      const nested = obj.data as Record<string, unknown>;
      if (Array.isArray(nested.results)) return nested.results as Record<string, unknown>[];
    }
  }
  return [];
}

function mapBankMasterRow(row: Record<string, unknown>): BankMasterMatch | null {
  const id = String(row.id ?? '').trim();
  const name = String(row.name ?? row.label ?? '').trim();
  if (!id && !name) return null;
  const branchRaw = row.branch ?? row.BRANCH;
  const branch =
    branchRaw && String(branchRaw).trim() && String(branchRaw).toUpperCase() !== 'NAN'
      ? String(branchRaw).trim()
      : undefined;
  return {
    id,
    name,
    code: String(row.code ?? ''),
    branch,
  };
}

/** Resolve bank from IFSC via masters API (exact IFSC in ``code``, then 4-char prefix). */
export async function lookupBankByIfsc(ifsc: string): Promise<BankMasterMatch | null> {
  const normalized = ifsc.trim().toUpperCase();
  if (normalized.length < 11) return null;

  const fetchByIfsc = async () => {
    const res = await api.get('/masters/Bank/', {
      params: {
        ifsc: normalized,
        is_active: true,
        page: 1,
        page_size: 5,
      },
    });
    return extractMasterRows(res.data);
  };

  const fetchByPrefix = async () => {
    const res = await api.get('/masters/Bank/', {
      params: {
        ifsc_prefix: normalized.slice(0, 4),
        is_active: true,
        page: 1,
        page_size: 1,
      },
    });
    return extractMasterRows(res.data);
  };

  try {
    let rows = await fetchByIfsc();
    if (!rows.length) {
      rows = await fetchByPrefix();
    }
    const match = rows[0] ? mapBankMasterRow(rows[0]) : null;
    return match;
  } catch {
    try {
      const res = await api.get('/masters/organization/banks/', {
        params: { ifsc: normalized, page_size: 5 },
      });
      const rows = extractMasterRows(res.data);
      if (rows[0]) return mapBankMasterRow(rows[0]);
    } catch {
      /* fallback failed */
    }
    return null;
  }
}

export async function fetchPassportVisaSection(
  portal: EmployeePortal,
  employeeId: string,
): Promise<Partial<Employee>> {
  if (portal !== 'admin') {
    const data = await unwrap<Record<string, unknown>>(
      await api.get('/employee/my-passport-details/'),
    );
    return mapEssPassportVisaDetails(data);
  }
  const data = await unwrap<Record<string, unknown>>(
    await api.get(`/employees/${employeeId}/passport-visa/`),
  );
  return mapAdminPassportVisaDetails(data);
}

export async function fetchFacilitiesSection(
  portal: EmployeePortal,
  employeeId: string,
): Promise<Partial<Employee>> {
  if (portal !== 'admin') {
    const data = await unwrap<Record<string, unknown>>(
      await api.get('/employee/my-facilities/'),
    );
    return mapFacilitiesDetails(data);
  }
  const data = await unwrap<Record<string, unknown>>(
    await api.get(`/employees/${employeeId}/facilities-details/`),
  );
  return mapFacilitiesDetails(data);
}

export async function saveFacilitiesSection(
  portal: EmployeePortal,
  employeeId: string,
  updated: Employee,
): Promise<Partial<Employee>> {
  if (portal !== 'admin') {
    throw new Error('Facilities can only be updated by HR on the admin employee page.');
  }
  const data = await unwrap<Record<string, unknown>>(
    await api.patch(
      `/employees/${employeeId}/facilities-details/`,
      mapEmployeeToFacilitiesPayload(updated),
    ),
  );
  return mapFacilitiesDetails(data);
}

export async function savePassportVisaSection(
  portal: EmployeePortal,
  employeeId: string,
  updated: Employee,
  remarks = '',
): Promise<Partial<Employee> | void> {
  if (portal !== 'admin') {
    const body = mapEmployeeToEssPassportPayload(updated, {
      submitForApproval: true,
    });
    if (remarks) (body as Record<string, unknown>).employee_remarks = remarks;
    const response = await api.patch('/employee/my-passport-details/', body);
    const data = unwrap<Record<string, unknown>>(response);
    if (data.request) {
      return;
    }
    if (Array.isArray(data.passport_visa_records)) {
      return mapEssPassportVisaDetails(data);
    }
    const refreshed = await unwrap<Record<string, unknown>>(
      await api.get('/employee/my-passport-details/'),
    );
    return mapEssPassportVisaDetails(refreshed);
  }
  const data = await unwrap<Record<string, unknown>>(
    await api.patch(
      `/employees/${employeeId}/passport-visa/`,
      mapEmployeeToAdminPassportPayload(updated),
    ),
  );
  return mapAdminPassportVisaDetails(data);
}

/** Load profile + all list sections for the employee module UI. */
export async function fetchFullEmployeeProfile(
  portal: EmployeePortal,
  employeeId: string,
): Promise<Employee> {
  const shell =
    portal === 'admin'
      ? await fetchAdminProfileShell(employeeId)
      : await fetchMyProfileShell();

  const id = shell.id || employeeId;
  const sections: ListSectionKey[] = ['education', 'family', 'nominee', 'insurance', 'work'];
  let merged: Employee = { ...shell, id };

  for (const section of sections) {
    try {
      const patch = await fetchListSection(portal, id, section);
      if (section === 'work') {
        const incoming = patch.workExperience ?? [];
        const existing = merged.workExperience ?? [];
        if (!incoming.length && existing.length) {
          continue;
        }
      }
      if (section === 'family') {
        const incoming = patch.family ?? [];
        const existing = merged.family ?? [];
        if (!incoming.length && existing.length) {
          continue;
        }
      }
      merged = { ...merged, ...patch };
    } catch {
      /* section may be empty or forbidden — keep shell (profile includes work_experience) */
    }
  }
  try {
    const addressDetails = portal === 'admin'
      ? await getAdminEmployeeAddressDetails(id)
      : await getMyAddressDetails();
    merged = { ...merged, ...addressDetailsToEmployeePatch(merged, addressDetails) };
  } catch {
    /* address section may be empty */
  }

  try {
    const bankPatch = await fetchBankStatutorySection(portal, id);
    merged = { ...merged, ...bankPatch };
  } catch {
    /* bank section may be empty */
  }

  try {
    const passportPatch = await fetchPassportVisaSection(portal, id);
    merged = { ...merged, ...passportPatch };
  } catch {
    /* passport section may be empty */
  }

  try {
    const facilitiesPatch = await fetchFacilitiesSection(portal, id);
    merged = { ...merged, ...facilitiesPatch };
  } catch {
    /* facilities section may be empty */
  }

  if (portal === 'admin') {
    try {
      const positionPatch = await fetchPositionHistorySection(portal, id);
      merged = { ...merged, ...positionPatch };
    } catch {
      /* position history may be empty */
    }
  }

  return merged;
}

export async function deleteAdminPositionHistory(
  employeeId: string,
  positionId: string,
): Promise<Partial<Employee>> {
  await api.delete(`/employees/${employeeId}/position-history/${positionId}/`);
  return fetchPositionHistorySection('admin', employeeId);
}

export async function fetchPositionHistorySection(
  portal: EmployeePortal,
  employeeId: string,
): Promise<Partial<Employee>> {
  if (portal !== 'admin') {
    return { positionHistory: [] };
  }
  const rows = await unwrap<unknown[]>(
    await api.get(`/employees/${employeeId}/position-history/`),
  );
  return { positionHistory: mapAdminPositionHistoryList(rows) };
}

export async function savePositionHistorySection(
  portal: EmployeePortal,
  employeeId: string,
  updated: PositionHistoryEntry[],
  original: PositionHistoryEntry[],
): Promise<Partial<Employee>> {
  if (portal !== 'admin') {
    throw new Error('Position history can only be edited by HR on the admin employee page.');
  }

  const baseline = original.filter((row) => isPersistedPositionId(row.id));
  const baselineById = new Map(baseline.map((row) => [row.id, row]));
  const nextPersistedIds = new Set(
    updated.filter((row) => isPersistedPositionId(row.id)).map((row) => row.id),
  );

  for (const row of baseline) {
    if (!nextPersistedIds.has(row.id)) {
      await api.delete(`/employees/${employeeId}/position-history/${row.id}/`);
    }
  }

  for (const row of updated.filter(positionRowHasInput)) {
    const payload = mapPositionHistoryRowToAdminPayload(row);
    if (isPersistedPositionId(row.id)) {
      const previous = baselineById.get(row.id);
      if (previous && !positionRowChanged(row, previous)) continue;
      await api.patch(`/employees/${employeeId}/position-history/${row.id}/`, payload);
    } else {
      await api.post(`/employees/${employeeId}/position-history/`, payload);
    }
  }

  return fetchPositionHistorySection(portal, employeeId);
}

/* ─── Save list sections ─────────────────────────────────────────────────── */

export async function saveNomineeSection(
  portal: EmployeePortal,
  employeeId: string,
  nominees: NomineeEntry[],
  remarks = '',
): Promise<Partial<Employee> | void> {
  const activeNominees = nominees.filter((n) => !n.remove && !n.delete);

  if (portal !== 'admin') {
    const payload = mapNomineesToEssPayload(nominees);
    // If any nominee row contains a File object, submit as multipart FormData
    const hasFiles = nominees.some((n: any) => Boolean(n.idProofFile) || Boolean(n.guardian?.idProofFile));
    if (!hasFiles) {
      await api.patch('/employee/my-nominee/', { nominee_details: payload, remarks });
    } else {
      const form = new FormData();
      form.append('nominee_details', JSON.stringify(payload));
      if (remarks) form.append('remarks', remarks);
      nominees.forEach((n: any, i: number) => {
        if (n.idProofFile) form.append(`nominee_details[${i}][identity_proof_file]`, n.idProofFile);
        if (n.guardian?.idProofFile) form.append(`nominee_details[${i}][guardian_identity_proof_file]`, n.guardian.idProofFile);
      });
      await api.patch('/employee/my-nominee/', form);
    }
    return { nominees: activeNominees };
  }

  // Upload files first if any exist
  for (const n of nominees) {
    if (n.idProofFile) {
      n.idProofDataUrl = await uploadEmployeeDocument('admin', employeeId, n.idProofFile);
      delete n.idProofFile; // prevent re-upload if it fails later
    }
    if (n.guardian?.idProofFile) {
      n.guardian.idProofDataUrl = await uploadEmployeeDocument('admin', employeeId, n.guardian.idProofFile);
      delete n.guardian.idProofFile;
    }
  }

  const existing = nominees.filter((n) => isUuid(n.id) && !n.remove && !n.delete);
  const created = nominees.filter((n) => !isUuid(n.id) && !n.remove && !n.delete);
  const removed = nominees.filter((n) => isUuid(n.id) && (n.remove || n.delete));
  const adminNomineePayload = (n: NomineeEntry): Record<string, unknown> => ({
    first_name: n.nomineeName?.split(' ')[0] ?? '',
    last_name: n.nomineeName?.split(' ').slice(1).join(' ') || null,
    nominee_email: n.nomineeEmail || null,
    relation: Number.isFinite(Number(n.relationship)) ? Number(n.relationship) : null,
    date_of_birth: n.dateOfBirth || null,
    mobile_no: n.contactNumber || null,
    address: n.address || null,
    nominee_percentage: n.epfPercentage || n.epsPercentage || n.gratuityPercentage || n.customPercentage || null,
    is_minor_nominee: Boolean(n.isMinor),
    guardian_name: n.isMinor ? n.guardian?.guardianName || null : null,
    guardian_relation: n.isMinor ? n.guardian?.relationshipWithMinor || null : null,
    guardian_mobile_no: n.isMinor ? n.guardian?.contactNumber || null : null,
    guardian_address: n.isMinor ? n.guardian?.address || null : null,
    guardian_date_of_birth: n.isMinor ? n.guardian?.dateOfBirth || null : null,
    guardian_identity_proof_url: n.isMinor ? n.guardian?.idProofDataUrl || null : null,
    guardian_identity_proof_name: n.isMinor ? n.guardian?.idProofFileName || null : null,
    guardian_identity_proof_size_bytes: n.isMinor ? n.guardian?.idProofSizeBytes ?? null : null,
    guardian_identity_proof_mime_type: n.isMinor ? n.guardian?.idProofMimeType || null : null,
    identity_proof_url: n.idProofDataUrl || null,
    identity_proof_name: n.idProofFileName || null,
    identity_proof_size_bytes: n.idProofSizeBytes ?? null,
    identity_proof_mime_type: n.idProofMimeType || null,
  });
  const patchAdminNominee = async (nomineeId: string, payload: Record<string, unknown>) => {
    try {
      return await api.patch(`/admin/employees/${employeeId}/nominee-details/${nomineeId}`, payload);
    } catch {
      return api.patch(`/employees/${employeeId}/nominee-details/${nomineeId}`, payload);
    }
  };
  const createAdminNominee = async (payload: Record<string, unknown>) => {
    try {
      return await api.post(`/admin/employees/${employeeId}/nominee-details`, payload);
    } catch {
      return api.post(`/employees/${employeeId}/nominee-details`, payload);
    }
  };
  await Promise.all(
    existing.map((n) =>
      patchAdminNominee(n.id, adminNomineePayload(n)),
    ),
  );
  await Promise.all(
    removed.map((n) =>
      patchAdminNominee(n.id, {
        remove: true,
        delete: true,
        is_active: false,
      }),
    ),
  );
  await Promise.all(created.map((n) => createAdminNominee(adminNomineePayload(n))));
  return fetchListSection(portal, employeeId, 'nominee');
}

export async function saveEducationSection(
  portal: EmployeePortal,
  employeeId: string,
  education: EducationEntry[],
  remarks = '',
  originalEducation: EducationEntry[] = [],
): Promise<Partial<Employee> | void> {
  if (portal !== 'admin') {
    await api.patch('/employee/my-education-details/', {
      education_details: mapEducationToEssPayload(education),
      remarks,
    });
    return;
  }

  const currentIds = new Set(
    education
      .map((row) => (row as EducationEntry & { id?: string }).id)
      .filter((id) => id && isUuid(String(id))),
  );
  const removedRows = originalEducation
    .filter((row) => {
      const id = (row as EducationEntry & { id?: string }).id;
      return id && isUuid(String(id)) && !currentIds.has(id);
    })
    .map((row) => ({
      id: (row as EducationEntry & { id?: string }).id,
      remove: true,
    }));

  await api.patch(`/admin/employees/${employeeId}/education-details/`, {
    education_details: [...mapEducationToEssPayload(education), ...removedRows],
    remarks,
  });

  return fetchListSection(portal, employeeId, 'education');
}

async function fetchAdminFamilyRaw(employeeId: string): Promise<unknown> {
  const paths = [
    `/admin/employees/${employeeId}/family-details/`,
    `/employees/${employeeId}/family-details/`,
  ];
  let lastError: unknown;
  for (const path of paths) {
    try {
      return await unwrap<unknown>(await api.get(path));
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError ?? new Error('Unable to load family details.');
}

export async function fetchFamilySection(
  portal: EmployeePortal,
  employeeId: string,
): Promise<Partial<Employee>> {
  if (portal !== 'admin') {
    const res = await unwrap<Record<string, unknown>>(
      await api.get('/employee/my-family-details/'),
    );
    return { family: mapEssFamilyList(normalizeFamilyRows(res)) };
  }
  const raw = await fetchAdminFamilyRaw(employeeId);
  return { family: mapAdminFamilyList(normalizeFamilyRows(raw)) };
}

export async function saveFamilySection(
  portal: EmployeePortal,
  employeeId: string,
  family: Employee['family'],
  remarks = '',
): Promise<Partial<Employee> | void> {
  const rows = family.filter(familyRowHasInput);

  if (portal !== 'admin') {
    if (!rows.length) {
      return { family: [] };
    }
    const body = {
      family_details: mapFamilyToEssPayload(rows),
      submit_for_approval: true,
      ...(remarks ? { remarks } : {}),
    };
    const response = await api.patch('/employee/my-family-details/', body);
    const data = unwrap<Record<string, unknown>>(response);
    if (data.request) {
      return;
    }
    const saved = normalizeFamilyRows(data);
    const patch =
      saved.length > 0
        ? { family: mapEssFamilyList(saved) }
        : await fetchFamilySection(portal, employeeId);
    if (!patch.family?.length) {
      throw new Error('Family details could not be saved. Please try again.');
    }
    return patch;
  }

  const adminPaths = [
    (suffix: string) => `/admin/employees/${employeeId}/family-details${suffix}`,
    (suffix: string) => `/employees/${employeeId}/family-details${suffix}`,
  ];

  async function adminFamilyRequest(method: 'post' | 'patch', suffix: string, payload: Record<string, unknown>) {
    let lastError: unknown;
    for (const buildPath of adminPaths) {
      try {
        const path = buildPath(suffix);
        if (method === 'post') {
          return await api.post(path, payload);
        }
        return await api.patch(path, payload);
      } catch (err) {
        lastError = err;
      }
    }
    throw lastError ?? new Error('Unable to save family details.');
  }

  for (const member of rows) {
    const memberId = String((member as { id?: string }).id ?? '');
    const payload = mapFamilyRowToAdminPayload(member);
    if (memberId && isUuid(memberId)) {
      await adminFamilyRequest('patch', `/${memberId}/`, payload);
    } else {
      await adminFamilyRequest('post', '/', payload);
    }
  }

  return fetchFamilySection(portal, employeeId);
}

export async function saveInsuranceSection(
  portal: EmployeePortal,
  employeeId: string,
  insurance: InsuranceEntry[],
  original: InsuranceEntry[] = [],
  remarks = '',
): Promise<Partial<Employee> | void> {
  // Upload files first if any exist
  for (const pol of insurance) {
    if (pol.documentFile) {
      pol.documentDataUrl = await uploadEmployeeDocument(portal, employeeId, pol.documentFile);
      delete pol.documentFile; // prevent re-upload
    }
  }

  if (portal !== 'admin') {
    await api.patch('/employee/my-insurance-details/', {
      insurance_details: mapInsuranceToEssPayload(insurance),
      remarks,
    });
    return;
  }

  const baseline = original.filter((row) => isPersistedInsuranceId(row.id));
  const baselineById = new Map(baseline.map((row) => [row.id, row]));
  const nextPersistedIds = new Set(
    insurance.filter((row) => isPersistedInsuranceId(row.id)).map((row) => row.id),
  );

  for (const row of baseline) {
    if (!nextPersistedIds.has(row.id)) {
      await api.delete(`/admin/employees/${employeeId}/insurance-details/${row.id}/`);
    }
  }

  for (const pol of insurance.filter(insuranceRowHasInput)) {
    const payload = mapInsuranceRowToAdminPayload(pol);
    if (isPersistedInsuranceId(pol.id)) {
      const previous = baselineById.get(pol.id);
      if (previous && !insuranceRowChanged(pol, previous)) continue;
      await api.patch(`/admin/employees/${employeeId}/insurance-details/${pol.id}/`, payload);
    } else {
      await api.post(`/admin/employees/${employeeId}/insurance-details/`, payload);
    }
  }

  const res = await unwrap<{ insurance_details?: unknown[] }>(
    await api.get(`/admin/employees/${employeeId}/insurance-details/`),
  );
  return { insurance: mapEssInsuranceList(res.insurance_details ?? []) };
}

async function fetchAdminWorkExperienceRaw(employeeId: string): Promise<unknown> {
  const paths = [
    `/admin/employees/${employeeId}/work-experience/`,
    `/employees/${employeeId}/work-experience/`,
  ];
  let lastError: unknown;
  for (const path of paths) {
    try {
      return await unwrap<unknown>(await api.get(path));
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError ?? new Error('Unable to load work experience.');
}

export async function fetchWorkExperienceSection(
  portal: EmployeePortal,
  employeeId: string,
): Promise<Partial<Employee>> {
  if (portal !== 'admin') {
    try {
      const details = await unwrap<Record<string, unknown>>(
        await api.get('/employee/my-work-experience-details/'),
      );
      return {
        workExperience: mapEssWorkExperienceList(normalizeWorkExperienceRows(details)),
      };
    } catch (err: unknown) {
      const status = (err as { response?: { status?: number } })?.response?.status;
      if (status !== 404) throw err;
      const res = await unwrap<unknown>(await api.get('/employee/my-experience/'));
      return {
        workExperience: mapEssWorkExperienceList(normalizeWorkExperienceRows(res)),
      };
    }
  }
  const raw = await fetchAdminWorkExperienceRaw(employeeId);
  return { workExperience: mapAdminWorkExperienceList(normalizeWorkExperienceRows(raw)) };
}



export async function saveWorkExperienceSection(
  portal: EmployeePortal,
  employeeId: string,
  updated: WorkExperienceEntry[],
  original: WorkExperienceEntry[],
  remarks = '',
): Promise<Partial<Employee> | void> {
  // Upload files first if any exist
  for (const row of updated) {
    if (row.experienceLetterFile) {
      row.experienceLetterDataUrl = await uploadEmployeeDocument(portal, employeeId, row.experienceLetterFile);
      delete row.experienceLetterFile; // prevent re-upload
    }
  }

  if (portal !== 'admin') {
    const rows = updated.filter(workExperienceRowHasInput);
    if (!rows.length) {
      return { workExperience: [] };
    }
    const body = mapWorkExperienceToEssPayload(rows, {
      submitForApproval: true,
    });
    if (remarks) (body as Record<string, unknown>).employee_remarks = remarks;
    const response = await api.patch('/employee/my-work-experience-details/', body);
    const data = unwrap<Record<string, unknown>>(response);
    if (data.request) {
      return;
    }
    const saved = normalizeWorkExperienceRows(data);
    const patch =
      saved.length > 0
        ? { workExperience: mapEssWorkExperienceList(saved) }
        : await fetchWorkExperienceSection(portal, employeeId);
    if (!patch.workExperience?.length) {
      throw new Error('Work experience could not be saved. Please try again.');
    }
    return patch;
  }

  const baseline = original.filter((row) => isPersistedWorkExperienceId(row.id));
  const baselineById = new Map(baseline.map((row) => [row.id, row]));
  const nextPersistedIds = new Set(
    updated.filter((row) => isPersistedWorkExperienceId(row.id)).map((row) => row.id),
  );

  const adminBase = `/admin/employees/${employeeId}/work-experience`;
  const legacyBase = `/employees/${employeeId}/work-experience`;

  for (const row of baseline) {
    if (!nextPersistedIds.has(row.id)) {
      try {
        await api.delete(`${adminBase}/${row.id}/`);
      } catch {
        await api.delete(`${legacyBase}/${row.id}/`);
      }
    }
  }

  for (const row of updated.filter(workExperienceRowHasInput)) {
    const payload = mapWorkExperienceRowToAdminPayload(row);
    if (isPersistedWorkExperienceId(row.id)) {
      const previous = baselineById.get(row.id);
      if (previous && !workExperienceRowChanged(row, previous)) continue;
      try {
        await api.patch(`${adminBase}/${row.id}/`, payload);
      } catch {
        await api.patch(`${legacyBase}/${row.id}/`, payload);
      }
    } else {
      try {
        await api.post(`${adminBase}/`, payload);
      } catch {
        await api.post(`${legacyBase}/`, payload);
      }
    }
  }

  return fetchWorkExperienceSection(portal, employeeId);
}

export { BankStatutoryApiError, parseBankStatutoryApiError } from '../app/utils/bankStatutoryValidation';

export async function deleteAdminBankAccount(
  employeeId: string,
  accountId: string,
): Promise<Partial<Employee>> {
  try {
    const data = await unwrap<Record<string, unknown>>(
      await api.delete(`/employees/${employeeId}/bank-statutory/bank-account/${accountId}/`),
    );
    return mapAdminBankStatutoryDetails(data);
  } catch {
    // Fallback: PATCH with remove flag (same path as save-section bulk update)
    const data = await unwrap<Record<string, unknown>>(
      await api.patch(`/employees/${employeeId}/bank-statutory/`, {
        bank_accounts: [{ id: accountId, remove: true }],
      }),
    );
    return mapAdminBankStatutoryDetails(data);
  }
}

export async function saveBankStatutorySection(
  portal: EmployeePortal,
  employeeId: string,
  updated: Employee,
  original?: Employee,
  remarks = '',
): Promise<Partial<Employee> | void> {
  const accounts = (updated.bankAccounts ?? []).filter(
    (a) =>
      Boolean(a.accountNumber?.trim()) ||
      Boolean(a.ifscCode?.trim()) ||
      Boolean(a.bankId || a.bankName?.trim()) ||
      Boolean(a.accountNumberMasked),
  );
  const bankTouched =
    JSON.stringify(accounts) !==
    JSON.stringify(
      (original?.bankAccounts ?? []).filter(
        (a) =>
          Boolean(a.accountNumber?.trim()) ||
          Boolean(a.ifscCode?.trim()) ||
          Boolean(a.bankId || a.bankName?.trim()) ||
          Boolean(a.accountNumberMasked),
      ),
    );

  if (portal !== 'admin') {
    await submitEssBankStatutorySection(updated, original, remarks);
    return;
  }

  const body = mapEmployeeToAdminBankStatutoryPayload(updated, original);
  if (!Object.keys(body).length) {
    return {};
  }
  if (bankTouched) {
    for (let i = 0; i < accounts.length; i += 1) {
      const row = accounts[i];
      const label = accounts.length > 1 ? `Bank account ${i + 1}` : 'Bank account';
      if (!row.accountTypeId && !row.accountType) {
        throw new Error(`${label}: account type is required.`);
      }
      if (!row.accountNumber?.trim() && !row.accountNumberMasked) {
        throw new Error(`${label}: account number is required.`);
      }
      if (row.ifscCode && row.ifscCode.length !== 11) {
        throw new Error(`${label}: IFSC code must be 11 characters (e.g. HDFC0001234).`);
      }
      if (!row.bankId && !row.bankName?.trim()) {
        throw new Error(`${label}: enter a valid IFSC to load the bank name.`);
      }
    }
  }
  try {
    const data = await unwrap<Record<string, unknown>>(
      await api.patch(`/employees/${employeeId}/bank-statutory/`, body),
    );
    return mapAdminBankStatutoryDetails(data);
  } catch (err) {
    throw parseBankStatutoryApiError(err);
  }
}

export async function submitEssBankStatutorySection(
  updated: Employee,
  original?: Employee,
  remarks = '',
): Promise<void> {
  const body = mapEmployeeToEssBankStatutoryPayload(updated, updated.name, original);
  if (remarks) (body as Record<string, unknown>).employee_remarks = remarks;
  if (
    !(body.bank_accounts as unknown[])?.length &&
    !Object.keys((body.statutory_details as object) ?? {}).length
  ) {
    throw new BankStatutoryApiError('Add bank or statutory details before saving.');
  }
  try {
    const originalHasBank = Boolean(
      original?.bankAccounts?.some(
        (a) =>
          Boolean(a.accountNumber?.trim()) ||
          Boolean(a.ifscCode?.trim()) ||
          Boolean(a.bankId || a.bankName?.trim()) ||
          Boolean(a.accountNumberMasked),
      ),
    );
    const originalHasStatutory = Boolean(
      original?.panNumber?.trim() ||
        original?.aadhaarNumber?.trim() ||
        original?.uanNumber?.trim() ||
        original?.pfNumber?.trim() ||
        original?.esiNumber?.trim() ||
        original?.taxRegimeId?.trim() ||
        original?.taxRegime?.trim() ||
        original?.linNumber?.trim() ||
        original?.isPfCovered ||
        original?.isEsiCovered ||
        original?.isLwfCovered ||
        original?.isEarlierMemberOfPensionOnHigherWages,
    );
    if (originalHasBank || originalHasStatutory) {
      await api.patch('/employee/my-bank-statutory-details/', body);
    } else {
      await api.post('/employee/my-bank-statutory-details/', body);
    }
  } catch (err) {
    throw parseBankStatutoryApiError(err);
  }
}

function addressBlockHasInput(address: Record<string, unknown> | undefined): boolean {
  if (!address) return false;
  return Boolean(
    (typeof address.addressLine1 === 'string' && address.addressLine1.trim()) ||
      (typeof address.address_line1 === 'string' && address.address_line1.trim()) ||
      (typeof address.landmark === 'string' && address.landmark.trim()) ||
      (typeof address.city === 'string' && address.city.trim()) ||
      (typeof address.state === 'string' && address.state.trim()) ||
      (typeof address.country === 'string' && address.country.trim()),
  );
}

export async function savePersonalSection(
  portal: EmployeePortal,
  employeeId: string,
  formValue: Record<string, unknown>,
  remarks = '',
): Promise<void> {
  const [source, masters] = await Promise.all([
    portal !== 'admin'
      ? getMyPersonalDetails().catch(() => null)
      : getAdminEmployeePersonalDetails(employeeId).catch(() => null),
    fetchPersonalMasterChoices(),
  ]);
  const payload = buildPersonalDetailsSubmitPayloadFromForm(formValue, source, masters);
  if (!Object.keys(payload).length) return;
  if (remarks) payload.remarks = remarks;

  if (portal !== 'admin') {
    const submit = source ? patchMyPersonalDetails : postMyPersonalDetails;
    const response = await submit(payload);
    if ((response as { request?: unknown }).request) {
      return;
    }
    return;
  }

  await patchAdminEmployeePersonalDetails(employeeId, payload);
}

export async function saveAddressSection(
  portal: EmployeePortal,
  employeeId: string,
  formValue: Record<string, unknown>,
  remarks = '',
): Promise<void> {
  const current = formValue.currentAddress as EmployeeProfileAddress | undefined;
  const permanent = formValue.permanentAddress as EmployeeProfileAddress | undefined;
  const hasCurrent = addressBlockHasInput(current as Record<string, unknown> | undefined);
  const hasPermanent = addressBlockHasInput(permanent as Record<string, unknown> | undefined);
  if (!hasCurrent && !hasPermanent) return;

  const [choices, existing] = await Promise.all([
    loadAddressChoiceBundle([current, permanent]),
    portal !== 'admin' ? getMyAddressDetails().catch(() => null) : Promise.resolve(null),
  ]);
  const sameAsPermanent = Boolean(
    (current as EmployeeProfileAddress | undefined)?.isSameAsPermanent,
  );

  const payload: {
    current_address?: ReturnType<typeof employeeAddressToSubmitRow>;
    permanent_address?: ReturnType<typeof employeeAddressToSubmitRow>;
    remarks?: string;
  } = {};

  if (hasCurrent) {
    payload.current_address = employeeAddressToSubmitRow(
      current,
      'CURRENT',
      choices,
      sameAsPermanent,
    );
  }
  if (hasPermanent) {
    payload.permanent_address = employeeAddressToSubmitRow(
      permanent,
      'PERMANENT',
      choices,
      false,
    );
  }
  if (remarks) payload.remarks = remarks;

  if (portal !== 'admin') {
    const submit = existing?.current_address || existing?.permanent_address
      ? patchMyAddressDetails
      : postMyAddressDetails;
    const response = await submit(payload);
    if ((response as { request?: unknown }).request) {
      return;
    }
    return;
  }

  await patchAdminEmployeeAddressDetails(employeeId, payload);
}

export async function saveLanguageSection(
  portal: EmployeePortal,
  employeeId: string,
  languages: Employee['languages'],
  hasExisting: boolean,
  remarks = '',
): Promise<Partial<Employee> | void> {
  const rows = (languages ?? []).filter(languageRowHasInput) as EmployeeLanguageRow[];
  if (!rows.length) {
    return { languages: [] };
  }

  const [languageMaster, proficiencyMaster] = await Promise.all([
    getLanguageChoices(),
    getLanguageProficiencyChoices(),
  ]);
  validateLanguageRowsForSubmit(rows, {
    languages: languageMaster,
    proficiencies: proficiencyMaster,
  });
  const syncedRows = rows.map((row) =>
    syncLanguageRowMasterIds(row, {
      languages: languageMaster,
      proficiencies: proficiencyMaster,
    }),
  );

  const payload = employeeLanguageRowsToPayload(syncedRows, {
    languages: languageMaster,
    proficiencies: proficiencyMaster,
  });
  if (remarks) payload.remarks = remarks;

  if (portal !== 'admin') {
    const submit = hasExisting ? patchMyLanguageDetails : postMyLanguageDetails;
    const response = await submit(payload);
    if ((response as { request?: unknown }).request) {
      return;
    }
    const saved = await getMyLanguageDetails();
    return { languages: languageDetailsToEmployeeRows(saved) };
  }

  const saved = await patchEmployeeLanguageDetails(employeeId, payload);
  return { languages: languageDetailsToEmployeeRows(saved) };
}

export async function saveMedicalSection(
  portal: EmployeePortal,
  employeeId: string,
  emergency: {
    ec?: Employee['emergencyContact'];
    med?: Employee['medicalInfo'];
  },
  remarks = '',
): Promise<void> {
  const payload = employeeMedicalDetailsToPayload(emergency);
  if (remarks) payload.remarks = remarks;

  if (portal !== 'admin') {
    let hasExisting = false;
    try {
      const current = await getMyMedicalDetails();
      hasExisting = hasMedicalDetails(current);
    } catch {
      hasExisting = false;
    }
    const submit = hasExisting ? patchMyMedicalDetails : postMyMedicalDetails;
    const response = await submit(payload);
    if ((response as { request?: unknown }).request) {
      return;
    }
    return;
  }

  await patchEmployeeMedicalDetails(employeeId, payload);
}

export async function saveEmployeeListSection(
  portal: EmployeePortal,
  employeeId: string,
  sectionName: string,
  original: Employee,
  updated: Employee,
): Promise<Partial<Employee> | void> {
  switch (sectionName) {
    case 'Education Details':
      return saveEducationSection(
        portal,
        employeeId,
        updated.education ?? [],
        '',
        original.education ?? [],
      );
    case 'Family Details':
      return saveFamilySection(portal, employeeId, updated.family ?? [], '');
    case 'Nominee Details':
      return saveNomineeSection(portal, employeeId, updated.nominees ?? [], '');
    case 'Insurance Details':
      return saveInsuranceSection(
        portal,
        employeeId,
        updated.insurance ?? [],
        original.insurance ?? [],
        '',
      );
    case 'Work Experience':
      return saveWorkExperienceSection(portal, employeeId, updated.workExperience ?? [], original.workExperience ?? []);
    case 'Position History':
      return savePositionHistorySection(
        portal,
        employeeId,
        updated.positionHistory ?? [],
        original.positionHistory ?? [],
      );
    case 'Language Details':
      return saveLanguageSection(
        portal,
        employeeId,
        updated.languages ?? [],
        Boolean(original.languages?.length),
      );
    case 'Bank / PF / ESI Details':
    case 'Bank Details':
    case 'Statutory Details':
      return saveBankStatutorySection(portal, employeeId, updated, original);
    case 'Passport & Visa Details':
      return savePassportVisaSection(portal, employeeId, updated);
    case 'Facilities Details':
      return saveFacilitiesSection(portal, employeeId, updated);
    case 'Employee Documents':
      return saveEmployeeDocumentsSection(portal, employeeId, updated.employeeDocuments ?? {}, original.employeeDocuments ?? {});
    default:
      if (JSON.stringify(original) !== JSON.stringify(updated)) {
        throw new Error(`Direct save for "${sectionName}" is not wired to the API yet.`);
      }
  }
}

export async function fetchEmployeeDocuments(
  portal: EmployeePortal,
  employeeId: string,
): Promise<Partial<Employee>> {
  const ess = portal !== 'admin';
  const res = await unwrap<{ documentGroups?: any[] } | any[]>(
    await api.get(
      ess
        ? '/employee/my-documents/'
        : `/admin/employees/${employeeId}/documents/`,
    ),
  );

  const apiDocs: any[] = [];
  if (Array.isArray(res)) {
    apiDocs.push(...res);
  } else if (res && Array.isArray(res.documentGroups)) {
    res.documentGroups.forEach((group: any) => {
      if (Array.isArray(group.documents)) {
        apiDocs.push(...group.documents);
      }
    });
  }
  return { employeeDocuments: mapApiDocumentsToEmployeeDocuments(apiDocs) };
}

function getDocumentDetailsFromKey(key: string): { typeCode: string; sideCode?: string; slotIndex?: number; displayName: string } {
  const FRONTEND_ID_TO_CODE: Record<string, string> = {
    "panCard": "PAN",
    "aadhaarCard": "AADHAAR",
    "resume": "RESUME",
    "offerLetter": "OFFER_LETTER",
    "joiningDocuments": "JOINING_DOCUMENTS",
    "educationalCertificates": "EDUCATIONAL_CERTIFICATES",
    "salarySlips": "SALARY_SLIPS",
    "experienceLetters": "EXPERIENCE_LETTERS",
    "passport": "PASSPORT",
    "visa": "VISA",
    "taxDocuments": "TAX_DOCUMENTS",
    "insuranceDocuments": "INSURANCE_DOCUMENTS",
    "relievingLetter": "RELIEVING_LETTER",
    "appraisalLetters": "APPRAISAL_LETTERS",
    "incrementLetters": "INCREMENT_LETTERS",
    "form16": "FORM_16",
  };

  const LABELS: Record<string, string> = {
    panCard: "PAN Card",
    aadhaarCard: "Aadhaar Card",
    resume: "Resume",
    offerLetter: "Offer Letter",
    joiningDocuments: "Joining Documents",
    educationalCertificates: "Educational Certificates",
    salarySlips: "Salary Slips",
    experienceLetters: "Experience Letters",
    passport: "Passport",
    visa: "Visa",
    taxDocuments: "Tax Documents",
    insuranceDocuments: "Insurance Documents",
    relievingLetter: "Relieving Letter",
    appraisalLetters: "Appraisal Letters",
    incrementLetters: "Increment Letters",
    form16: "Form 16",
  };

  const parts = key.split("_");
  const frontendId = parts[0];
  const typeCode = FRONTEND_ID_TO_CODE[frontendId] || frontendId.toUpperCase();
  const displayName = LABELS[frontendId] || frontendId;

  if (parts.length > 1) {
    const suffix = parts[1];
    if (suffix === "front" || suffix === "back") {
      return { typeCode, sideCode: suffix, displayName };
    }
    const idx = parseInt(suffix, 10);
    if (!isNaN(idx)) {
      return { typeCode, slotIndex: idx, displayName };
    }
  }
  return { typeCode, displayName };
}

function dataURLtoFile(dataurl: string, filename: string): File {
  const arr = dataurl.split(',');
  const mime = arr[0].match(/:(.*?);/)?.[1] || '';
  const bstr = atob(arr[1]);
  let n = bstr.length;
  const u8arr = new Uint8Array(n);
  while (n--) {
    u8arr[n] = bstr.charCodeAt(n);
  }
  return new File([u8arr], filename, { type: mime });
}

export async function saveEmployeeDocumentsSection(
  portal: EmployeePortal,
  employeeId: string,
  updated: Record<string, any>,
  original: Record<string, any>,
): Promise<Partial<Employee>> {
  const ess = portal !== 'admin';

  // Find all keys in both
  const allKeys = Array.from(new Set([...Object.keys(original), ...Object.keys(updated)]));

  for (const key of allKeys) {
    const origVal = original[key];
    const newVal = updated[key];

    // Check if deleted
    if (origVal && origVal.id && (!newVal || !newVal.dataUrl)) {
      const deleteUrl = ess
        ? `/employee/my-documents/?id=${origVal.id}`
        : `/admin/employees/${employeeId}/documents/${origVal.id}/`;
      await api.delete(deleteUrl);
      continue;
    }

    // Check if new/updated file
    if (newVal && newVal.dataUrl && newVal.dataUrl.startsWith("data:") && newVal.fileName) {
      const { sideCode, slotIndex, displayName } = getDocumentDetailsFromKey(key);

      const form = new FormData();
      form.append("document_name", displayName);

      const fileObj = dataURLtoFile(newVal.dataUrl, newVal.fileName);
      form.append("document", fileObj);

      if (sideCode === "front") form.append("document_side", "1");
      if (sideCode === "back") form.append("document_side", "2");
      if (slotIndex !== undefined) {
        form.append("meta_data", JSON.stringify({ slot_index: slotIndex }));
      }

      if (origVal && origVal.id) {
        // Update
        const patchUrl = ess
          ? `/employee/my-documents/`
          : `/admin/employees/${employeeId}/documents/${origVal.id}/`;
        if (ess) {
          form.append("id", origVal.id);
        }
        await api.patch(patchUrl, form);
      } else {
        // Create
        const postUrl = ess
          ? `/employee/my-documents/`
          : `/admin/employees/${employeeId}/documents/`;
        await api.post(postUrl, form);
      }
    }
  }

  // Refetch and return current server list
  const refreshed = await fetchEmployeeDocuments(portal, employeeId);
  return refreshed;
}
