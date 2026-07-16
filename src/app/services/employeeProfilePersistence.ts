/**
 * Employee profile persistence — API only (no mock localStorage).
 */

import type { AppDispatch } from '../../store';
import type { Employee, NomineeEntry } from '../components/employees/mockData';
import {
  BankStatutoryApiError,
  fetchFullEmployeeProfile,
  saveEmployeeListSection,
  type EmployeePortal,
} from '../../api/employeeModuleApi';
import type {
  BankRowFieldErrors,
  BankStatutoryFieldErrors,
} from '../utils/bankStatutoryValidation';
import { parsePositionHistoryApiError } from '../utils/positionHistoryValidation';
import {
  firstValidationMessage,
  getHrmsApiErrorData,
} from '../../api/apiErrorUtils';

const BANK_SECTION_NAMES = new Set([
  'Bank / PF / ESI Details',
  'Bank Details',
  'Statutory Details',
]);

const POSITION_SECTION_NAMES = new Set(['Position History']);

const WORK_EXPERIENCE_SECTION_NAMES = new Set(['Work Experience']);

const EDUCATION_SECTION_NAMES = new Set(['Education Details']);

const FAMILY_SECTION_NAMES = new Set(['Family Details']);

const LANGUAGE_SECTION_NAMES = new Set(['Language Details']);
const INSURANCE_SECTION_NAMES = new Set(['Insurance Details']);

const PASSPORT_SECTION_NAMES = new Set(['Passport & Visa Details']);

const NOMINEE_SECTION_NAMES = new Set(['Nominee Details']);

const FACILITIES_SECTION_NAMES = new Set(['Facilities Details']);
import { updateAdminEmployee } from '../../store/slices/adminSlice';

export function useLocalEmployeeStore(): boolean {
  return false;
}

export async function persistEmployeeProfile(
  _dispatch: AppDispatch,
  portal: EmployeePortal,
  employeeId: string,
  original: Employee,
  updated: Employee,
  sectionName: string,
): Promise<
  | { ok: true; employee: Employee }
  | {
      ok: false;
      message: string;
      fieldErrors?: BankStatutoryFieldErrors;
      bankRowErrors?: Record<number, BankRowFieldErrors>;
      passportFieldErrors?: { passportNumber?: string };
    }
> {
  try {
    const sectionPatch = await saveEmployeeListSection(
      portal,
      employeeId,
      sectionName,
      original,
      updated,
    );
    if (
      BANK_SECTION_NAMES.has(sectionName) ||
      POSITION_SECTION_NAMES.has(sectionName) ||
      WORK_EXPERIENCE_SECTION_NAMES.has(sectionName) ||
      EDUCATION_SECTION_NAMES.has(sectionName) ||
      FAMILY_SECTION_NAMES.has(sectionName) ||
      LANGUAGE_SECTION_NAMES.has(sectionName) ||
      PASSPORT_SECTION_NAMES.has(sectionName)  ||
      INSURANCE_SECTION_NAMES.has(sectionName) ||
      PASSPORT_SECTION_NAMES.has(sectionName) ||
      NOMINEE_SECTION_NAMES.has(sectionName) ||
      FACILITIES_SECTION_NAMES.has(sectionName)
    ) {
      const patch = sectionPatch ?? {};
      if (FAMILY_SECTION_NAMES.has(sectionName)) {
        const sentRows = (updated.family ?? []).filter((row) =>
          Boolean(row.name?.trim() || row.relationship?.trim() || row.dob?.trim()),
        );
        const serverRows = Array.isArray(patch.family) ? patch.family : undefined;
        if (sentRows.length > 0 && (!serverRows || serverRows.length === 0)) {
          return {
            ok: false,
            message: 'Family details could not be saved to the server. Please try again.',
          };
        }
        const employee: Employee = {
          ...original,
          ...updated,
          ...patch,
          family: serverRows ?? [],
          id: employeeId,
        };
        return { ok: true, employee };
      }
      if (INSURANCE_SECTION_NAMES.has(sectionName)) {
        const sentRows = (updated.insurance ?? []).filter((row) =>
          Boolean(
            row.insuranceProviderId ||
              row.insuranceProvider?.trim() ||
              row.policyNumber?.trim(),
          ),
        );
        const serverRows = Array.isArray(patch.insurance) ? patch.insurance : undefined;
        if (sentRows.length > 0 && (!serverRows || serverRows.length === 0)) {
          return {
            ok: false,
            message: 'Insurance details could not be saved to the server. Please try again.',
          };
        }
        const employee: Employee = {
          ...original,
          ...updated,
          ...patch,
          insurance: serverRows ?? [],
          id: employeeId,
        };
        return { ok: true, employee };
      }
      if (WORK_EXPERIENCE_SECTION_NAMES.has(sectionName)) {
        const sentRows = (updated.workExperience ?? []).filter((row) =>
          Boolean(
            row.companyName?.trim() ||
              row.jobTitle?.trim() ||
              row.startDate?.trim(),
          ),
        );
        const serverRows = Array.isArray(patch.workExperience) ? patch.workExperience : undefined;
        if (sentRows.length > 0 && (!serverRows || serverRows.length === 0)) {
          return {
            ok: false,
            message: 'Work experience could not be saved to the server. Please try again.',
          };
        }
        const employee: Employee = {
          ...original,
          ...updated,
          ...patch,
          workExperience: serverRows ?? [],
          id: employeeId,
        };
        return { ok: true, employee };
      }
      if (POSITION_SECTION_NAMES.has(sectionName)) {
        const sentRows = (updated.positionHistory ?? []).filter((row) =>
          Boolean(
            row.designationId?.trim() ||
              row.departmentId?.trim() ||
              row.title?.trim() ||
              row.department?.trim() ||
              row.from?.trim(),
          ),
        );
        const serverRows = Array.isArray(patch.positionHistory)
          ? patch.positionHistory
          : undefined;
        if (sentRows.length > 0 && (!serverRows || serverRows.length === 0)) {
          return {
            ok: false,
            message: 'Position history could not be saved to the server. Please try again.',
          };
        }
        const employee: Employee = {
          ...original,
          ...updated,
          ...patch,
          positionHistory: serverRows ?? [],
          id: employeeId,
        };
        return { ok: true, employee };
      }
      if (EDUCATION_SECTION_NAMES.has(sectionName)) {
        const sentRows = (updated.education ?? []).filter((row) =>
          Boolean(
            row.qualification?.trim() ||
              row.institutionName?.trim() ||
              row.university?.trim(),
          ),
        );
        const serverRows = Array.isArray(patch.education) ? patch.education : undefined;
        if (sentRows.length > 0 && (!serverRows || serverRows.length === 0)) {
          return {
            ok: false,
            message: 'Education details could not be saved to the server. Please try again.',
          };
        }
        const employee: Employee = {
          ...original,
          ...updated,
          ...patch,
          education: serverRows ?? [],
          id: employeeId,
        };
        return { ok: true, employee };
      }
      if (LANGUAGE_SECTION_NAMES.has(sectionName)) {
        const sentRows = (updated.languages ?? []).filter((row) => Boolean(row.language?.trim()));
        const serverRows = Array.isArray(patch.languages) ? patch.languages : undefined;
        if (sentRows.length > 0 && (!serverRows || serverRows.length === 0)) {
          return {
            ok: false,
            message: 'Language details could not be saved to the server. Please try again.',
          };
        }
        const employee: Employee = {
          ...original,
          ...updated,
          ...patch,
          languages: serverRows ?? sentRows,
          id: employeeId,
        };
        return { ok: true, employee };
      }
      if (NOMINEE_SECTION_NAMES.has(sectionName)) {
        const sentRows = (updated.nominees ?? []).filter((row) => {
          const nomineeRow = row as Partial<NomineeEntry>;
          return Boolean(
            nomineeRow.nomineeName?.trim() ||
              nomineeRow.relationship?.trim() ||
              nomineeRow.contactNumber?.trim(),
          );
        });
        const serverRows = Array.isArray(patch.nominees) ? patch.nominees : undefined;
        if (sentRows.length > 0 && (!serverRows || serverRows.length === 0)) {
          return {
            ok: false,
            message: 'Nominee details could not be saved to the server. Please try again.',
          };
        }
        const employee: Employee = {
          ...original,
          ...updated,
          ...patch,
          nominees: serverRows ?? sentRows,
          id: employeeId,
        };
        return { ok: true, employee };
      }
      const employee: Employee = {
        ...original,
        ...updated,
        ...patch,
        id: employeeId,
      };
      return { ok: true, employee };
    }
    const fresh = await fetchFullEmployeeProfile(portal, employeeId);
    return { ok: true, employee: fresh };
  } catch (err: unknown) {
    const apiErrorData = getHrmsApiErrorData(err);
    let passportFieldErrors: { passportNumber?: string } | undefined;
    if (
      PASSPORT_SECTION_NAMES.has(sectionName) &&
      apiErrorData &&
      typeof apiErrorData === 'object'
    ) {
      const record = apiErrorData as Record<string, unknown>;
      const passportDetails =
        record.passport_details &&
        typeof record.passport_details === 'object' &&
        !Array.isArray(record.passport_details)
          ? (record.passport_details as Record<string, unknown>)
          : undefined;
      const passportMessage = firstValidationMessage(
        passportDetails?.passport_no ?? record.passport_number,
      );
      if (passportMessage) {
        passportFieldErrors = { passportNumber: passportMessage };
      }
    }

    if (POSITION_SECTION_NAMES.has(sectionName)) {
      return { ok: false, message: parsePositionHistoryApiError(err) };
    }
    if (err instanceof BankStatutoryApiError) {
      return {
        ok: false,
        message: err.message,
        fieldErrors: err.fieldErrors,
        bankRowErrors: err.bankRowErrors,
      };
    }
    
    // Try to extract a useful message from API error responses (axios-like)
    let message = 'Failed to save employee profile.';
    try {
      const e = err as any;
      const data = apiErrorData ?? e?.response?.data ?? e?.response ?? e;
      if (typeof data === 'string' && data.trim()) {
        message = data;
      } else if (data && typeof data === 'object') {
        if (typeof data.detail === 'string') {
          message = data.detail;
        } else if (typeof data.family_details === 'string') {
          message = data.family_details;
        } else if (typeof data.work_experience === 'string') {
          message = data.work_experience;
        } else if (typeof data.education_details === 'string') {
          message = data.education_details;
        } else {
          const parts: string[] = [];
          for (const [key, val] of Object.entries(data)) {
            if (Array.isArray(val)) {
              parts.push(`${key}: ${val.map(String).join(', ')}`);
            } else if (typeof val === 'string') {
              parts.push(`${key}: ${val}`);
            } else if (val && typeof val === 'object') {
              for (const [sub, msg] of Object.entries(val as Record<string, unknown>)) {
                parts.push(
                  `${key}.${sub}: ${Array.isArray(msg) ? (msg as any).map(String).join(', ') : String(msg)}`,
                );
              }
            }
          }
          if (parts.length) message = parts.join('; ');
        }
      } else if (err instanceof Error) {
        message = err.message;
      }
    } catch (ex) {
      if (err instanceof Error) message = err.message;
    }
    return { ok: false, message, passportFieldErrors };
  }
}

/** Keep admin Redux cache in sync after API load/save (in-memory only). */
export function cacheEmployeeInRedux(dispatch: AppDispatch, employee: Employee) {
  dispatch(updateAdminEmployee(employee));
}
