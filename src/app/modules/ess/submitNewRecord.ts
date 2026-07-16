import type { Employee } from "../../components/employees/mockData";
import type { EmployeePortal } from "../../../api/employeeModuleApi";
import {
  mapEducationToEssPayload,
  mapEmployeeToEssBankStatutoryPayload,
  mapFamilyToEssPayload,
  mapInsuranceToEssPayload,
  mapNomineesToEssPayload,
  mapWorkExperienceToEssPayload,
} from "../../utils/employeeApiMappers";
import { submitProfileChangeRequest } from "./profileWorkflowApi";
import { validateAddNewRecordDraft } from "./requestValidation";
import type { SectionKey } from "./types";

const ADD_NEW_RECORD_SECTION_KEYS = new Set<SectionKey>([
  "previousEmployment",
  "educationDetails",
  "familyDetails",
  "nomineeDetails",
  "insuranceDetails",
  "bankAndStatutoryDetails",
]);

function hasText(value: unknown): boolean {
  return typeof value === "string" && value.trim().length > 0;
}

function recordHasInput(row: Record<string, unknown>): boolean {
  return Object.entries(row).some(([key, value]) => {
    if (key === "id" || key === "guardian") return false;
    if (typeof value === "boolean") return value;
    return hasText(value);
  });
}

function getNewListRows<T extends Record<string, unknown>>(baseline: T[], additions: T[]): T[] {
  const baselineIds = new Set(
    baseline
      .map((row) => row.id)
      .filter((id) => id != null && String(id).trim())
      .map((id) => String(id)),
  );

  return additions.filter((row) => {
    if (!recordHasInput(row)) return false;
    const rowId = row.id == null ? "" : String(row.id);
    if (!rowId) return true;
    if (rowId.startsWith("edu-") || rowId.startsWith("fam-") || rowId.startsWith("nom-") || rowId.startsWith("ins-") || rowId.startsWith("we-")) {
      return true;
    }
    return !baselineIds.has(rowId);
  });
}

async function submitAdminApprovalRequest(
  module: string,
  description: string,
  requestData: Record<string, unknown>,
  action: "CREATE" | "UPDATE" | "DELETE" = "CREATE",
): Promise<void> {
  const response = await submitProfileChangeRequest({
    module,
    description,
    request_data: requestData,
    action,
  });
  if (!response.ok) {
    throw new Error(response.detail ?? "We could not submit this request. Please review the details and try again.");
  }
}

/** Submit one saved new-record draft to the backend approval API. */
export async function submitNewRecordDraft(
  _portal: EmployeePortal,
  employee: Employee,
  section: SectionKey,
  formValue: unknown,
  supportingDoc?: { fileName: string; dataUrl: string; uploadedAt: string },
): Promise<void> {
  if (!ADD_NEW_RECORD_SECTION_KEYS.has(section)) {
    throw new Error("This section supports update requests only. Use Update Specific Details.");
  }
  const validationError = validateAddNewRecordDraft(section, employee, formValue, supportingDoc);
  if (validationError) {
    throw new Error(validationError);
  }

  switch (section) {
    case "previousEmployment": {
      const baseline = employee.workExperience ?? [];
      const rows = getNewListRows(
        baseline as unknown as Record<string, unknown>[],
        (Array.isArray(formValue) ? formValue : []) as Record<string, unknown>[],
      ) as unknown as Employee["workExperience"];
      if (!rows.length) {
        throw new Error("Add at least one work experience record before submitting.");
      }
      const payload = mapWorkExperienceToEssPayload(rows);
      delete (payload as Record<string, unknown>).submit_for_approval;
      await submitAdminApprovalRequest(
        "EXPERIENCE",
        "Work experience new record request",
        payload as Record<string, unknown>,
      );
      return;
    }
    case "educationDetails": {
      const baseline = employee.education ?? [];
      const rows = (getNewListRows(
        baseline as unknown as Record<string, unknown>[],
        (Array.isArray(formValue) ? formValue : []) as Record<string, unknown>[],
      ) as unknown as Employee["education"]) ?? [];
      if (!rows.length) {
        throw new Error("Add at least one education record before submitting.");
      }
      await submitAdminApprovalRequest(
        "EDUCATION",
        "Education details new record request",
        { education_details: mapEducationToEssPayload(rows) },
      );
      return;
    }
    case "familyDetails": {
      const baseline = employee.family ?? [];
      const rows = getNewListRows(
        baseline as unknown as Record<string, unknown>[],
        (Array.isArray(formValue) ? formValue : []) as Record<string, unknown>[],
      ) as unknown as Employee["family"];
      if (!rows.length) {
        throw new Error("Add at least one family member before submitting.");
      }
      await submitAdminApprovalRequest(
        "FAMILY",
        "Family details new record request",
        { family_details: mapFamilyToEssPayload(rows) },
      );
      return;
    }
    case "nomineeDetails": {
      const baseline = employee.nominees ?? [];
      const rows = (getNewListRows(
        baseline as unknown as Record<string, unknown>[],
        (Array.isArray(formValue) ? formValue : []) as Record<string, unknown>[],
      ) as unknown as Employee["nominees"]) ?? [];
      if (!rows.length) {
        throw new Error("Add at least one nominee before submitting.");
      }
      await submitAdminApprovalRequest(
        "NOMINEE",
        "Nominee details new record request",
        { nominee_details: mapNomineesToEssPayload(rows) },
      );
      return;
    }
    case "insuranceDetails": {
      const baseline = employee.insurance ?? [];
      const rows = (getNewListRows(
        baseline as unknown as Record<string, unknown>[],
        (Array.isArray(formValue) ? formValue : []) as Record<string, unknown>[],
      ) as unknown as Employee["insurance"]) ?? [];
      if (!rows.length) {
        throw new Error("Add at least one insurance record before submitting.");
      }
      await submitAdminApprovalRequest(
        "INSURANCE",
        "Insurance details new record request",
        { insurance_details: mapInsuranceToEssPayload(rows) },
      );
      return;
    }
    case "bankAndStatutoryDetails": {
      const value = formValue as { bankAccounts?: Record<string, unknown>[] };
      const newBanks = (value?.bankAccounts ?? []).filter(recordHasInput);
      if (!newBanks.length) {
        throw new Error("Add at least one bank account before submitting.");
      }
      if (!supportingDoc) {
        throw new Error("Upload a supporting document for bank details before submitting.");
      }
      const mergedEmployee = {
        ...employee,
        bankAccounts: [...(employee.bankAccounts ?? []), ...newBanks],
      } as Employee;
      await submitAdminApprovalRequest(
        "BANK",
        "Bank / PF / ESI details new record request",
        {
          ...mapEmployeeToEssBankStatutoryPayload(mergedEmployee, employee.name),
          supporting_document: supportingDoc,
        },
        "UPDATE",
      );
      return;
    }
    default:
      throw new Error(`Section "${section}" cannot be submitted.`);
  }
}
