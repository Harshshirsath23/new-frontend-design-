import { useCallback, useEffect, useMemo, useState } from "react";
import { ShieldCheck, Plus } from "lucide-react";
import { Employee, InsuranceEntry } from "../mockData";
import { useAdminSync } from "../../admin/useAdminSync";
import {
  EditableSectionCard,
  ProfileInfoField,
  ProfileMultiSelectField,
  UploadField,
  EmptyStateCard,
} from "../employee-details";
import { useMasterOptions } from "./useMasterOptions";
import { useEmployeeFormContext } from "../employee-details/EmployeeFormContext";
import { persistedDocumentUrl } from "@/app/utils/employeeApiMappers";

interface Props {
  employee: Employee;
  showAddButton?: boolean;
}

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function hasPolicyContent(policy: InsuranceEntry): boolean {
  return Boolean(
    policy.insuranceProviderId ||
      policy.insuranceProvider?.trim() ||
      policy.policyTypeId ||
      policy.policyType?.trim() ||
      policy.coverageTypeId ||
      policy.coverageType?.trim() ||
      policy.policyNumber?.trim() ||
      policy.coverageAmount?.trim() ||
      policy.validTill ||
      policy.dependentsCoveredIds?.length ||
      policy.dependentsCoveredId ||
      policy.dependentsCovered?.trim() ||
      policy.documentUrl ||
      policy.documentDataUrl,
  );
}

function isPersistedPolicy(policy: InsuranceEntry): boolean {
  return Boolean(policy.id && UUID_RE.test(policy.id));
}

function emptyPolicy(): InsuranceEntry {
  return {
    id: `ins-${Date.now()}`,
    insuranceProviderId: "",
    insuranceProvider: "",
    policyTypeId: "",
    policyType: "",
    coverageTypeId: "",
    policyNumber: "",
    coverageType: "",
    coverageAmount: "",
    validTill: "",
    dependentsCoveredId: "",
    dependentsCoveredIds: [],
    dependentsCovered: "",
  };
}

export function InsuranceDetails({ employee, showAddButton = true }: Props) {
  const { handleToggleEditAccess, saveSectionWithResult } = useAdminSync();
  const formContext = useEmployeeFormContext();
  const draftOnly = !!formContext?.draftOnly && !formContext?.finalSubmitted;
  const insuranceCompanyOptions = useMasterOptions("InsuranceCompany");
  const policyTypeOptions = useMasterOptions("PolicyType");
  const coverTypeOptions = useMasterOptions("CoverType");
  const relationOptions = useMasterOptions("Relation");
  const [isEditing, setIsEditing] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const optionLabel = (options: { value: string; label: string }[], value?: string, fallback = "") =>
    options.find((option) => option.value === value)?.label || fallback;
  const optionValue = (options: { value: string; label: string }[], label?: string) =>
    options.find((option) => option.label.toLowerCase() === (label || "").toLowerCase())?.value || "";
  const resolveDependentsCoveredIds = (row: InsuranceEntry): string[] => {
    if (row.dependentsCoveredIds?.length) {
      return row.dependentsCoveredIds.map((id) => String(id));
    }
    if (row.dependentsCovered && relationOptions.length) {
      return row.dependentsCovered
        .split(",")
        .map((part) => part.trim())
        .map((part) => optionValue(relationOptions, part))
        .filter(Boolean);
    }
    return [];
  };
  const dependentsCoveredLabels = (ids: string[]) =>
    ids.map((id) => optionLabel(relationOptions, id)).filter(Boolean).join(", ");

  const baseline = useMemo(() => employee.insurance || [], [employee.insurance]);
  const enrichInsuranceRow = useCallback(
    (row: InsuranceEntry): InsuranceEntry => ({
      ...row,
      insuranceProviderId:
        row.insuranceProviderId || optionValue(insuranceCompanyOptions, row.insuranceProvider),
      insuranceProvider:
        row.insuranceProvider || optionLabel(insuranceCompanyOptions, row.insuranceProviderId),
      policyTypeId: row.policyTypeId || optionValue(policyTypeOptions, row.policyType),
      policyType: row.policyType || optionLabel(policyTypeOptions, row.policyTypeId),
      coverageTypeId: row.coverageTypeId || optionValue(coverTypeOptions, row.coverageType),
      coverageType: row.coverageType || optionLabel(coverTypeOptions, row.coverageTypeId),
      dependentsCoveredIds: resolveDependentsCoveredIds(row),
      dependentsCovered:
        dependentsCoveredLabels(resolveDependentsCoveredIds(row)) || row.dependentsCovered || "",
    }),
    [insuranceCompanyOptions, policyTypeOptions, coverTypeOptions, relationOptions],
  );
  const visibleBaseline = useMemo(
    () => baseline.map(enrichInsuranceRow),
    [baseline, enrichInsuranceRow],
  );
  const [insurance, setInsurance] = useState<InsuranceEntry[]>(visibleBaseline);

  useEffect(() => {
    if (!isEditing) setInsurance(visibleBaseline);
  }, [visibleBaseline, isEditing]);

  const isEditable = employee.editableSections?.includes("insurance-details");
  const today = new Date().toISOString().slice(0, 10);
  const withResolvedMasterIds = (row: InsuranceEntry): InsuranceEntry => ({
    ...row,
    insuranceProviderId:
      row.insuranceProviderId || optionValue(insuranceCompanyOptions, row.insuranceProvider),
    policyTypeId: row.policyTypeId || optionValue(policyTypeOptions, row.policyType),
    coverageTypeId: row.coverageTypeId || optionValue(coverTypeOptions, row.coverageType),
    dependentsCoveredIds: resolveDependentsCoveredIds(row),
    dependentsCovered:
      dependentsCoveredLabels(resolveDependentsCoveredIds(row)) || row.dependentsCovered || "",
  });

  const startEdit = () => {
    if (!visibleBaseline.length) return;
    setInsurance(visibleBaseline.map(withResolvedMasterIds));
    setFieldErrors({});
    setIsEditing(true);
  };

  const addPolicy = () => {
    setInsurance((rows) => {
      const currentRows = isEditing ? rows : visibleBaseline.map(withResolvedMasterIds);
      if (currentRows.some((row) => !hasPolicyContent(row))) {
        return currentRows;
      }
      return [emptyPolicy(), ...currentRows];
    });
    setFieldErrors({});
    setIsEditing(true);
  };

  const updatePolicy = (idx: number, patch: Partial<InsuranceEntry>) => {
    setInsurance((rows) => rows.map((row, i) => (i === idx ? { ...row, ...patch } : row)));
  };

  const validatePolicies = (rows: InsuranceEntry[]) => {
    const nextErrors: Record<string, string> = {};
    const seenPolicyNumbers = new Map<string, number>();
    rows.forEach((p, idx) => {
      const policyNumber = p.policyNumber?.trim() || "";
      if (!p.insuranceProviderId) nextErrors[`${idx}.insuranceProviderId`] = "Insurance provider is required.";
      if (!p.policyTypeId) nextErrors[`${idx}.policyTypeId`] = "Policy type is required.";
      if (!p.coverageTypeId) nextErrors[`${idx}.coverageTypeId`] = "Coverage type is required.";
      if (!policyNumber) {
        nextErrors[`${idx}.policyNumber`] = "Policy number is required.";
      } else if (!/^[A-Za-z0-9/-]{7,17}$/.test(policyNumber)) {
        nextErrors[`${idx}.policyNumber`] = "Policy number must be 7 to 17 characters.";
      } else {
        const normalizedPolicyNumber = policyNumber.toLowerCase();
        const duplicateIndex = seenPolicyNumbers.get(normalizedPolicyNumber);
        if (duplicateIndex !== undefined) {
          nextErrors[`${idx}.policyNumber`] = "Policy number is already used in this form.";
          nextErrors[`${duplicateIndex}.policyNumber`] = "Policy number is already used in this form.";
        } else {
          seenPolicyNumbers.set(normalizedPolicyNumber, idx);
        }
      }
      const coverageAmount = p.coverageAmount?.trim() || "";
      const amountValue = Number(coverageAmount);
      if (!coverageAmount) {
        nextErrors[`${idx}.coverageAmount`] = "Coverage amount is required.";
      } else if (!/^\d+(\.\d{1,2})?$/.test(coverageAmount)) {
        nextErrors[`${idx}.coverageAmount`] = "Enter a valid amount with up to 2 decimals.";
      } else if (!Number.isFinite(amountValue) || amountValue <= 0) {
        nextErrors[`${idx}.coverageAmount`] = "Coverage amount must be greater than zero.";
      } else if (amountValue > 999999999.99) {
        nextErrors[`${idx}.coverageAmount`] = "Coverage amount is too large.";
      }
      if (!p.validTill) {
        nextErrors[`${idx}.validTill`] = "Valid till date is required.";
      } else if (p.validTill < today) {
        nextErrors[`${idx}.validTill`] = "Valid till date cannot be in the past.";
      }
    });
    setFieldErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const removePolicy = (idx: number) => {
    setInsurance((rows) => rows.filter((_, i) => i !== idx));
    setFieldErrors({});
  };

  const handleSave = async () => {
    const resolvedPolicies = insurance.map(withResolvedMasterIds);
    const savedPolicies = resolvedPolicies.filter(
      (p) =>
        hasPolicyContent(p),
    );
    if (!validatePolicies(savedPolicies)) return;
    if (draftOnly) {
      const saved = formContext?.onDraftSave?.(
        "insurance_details",
        { insurance: savedPolicies },
        {
          insurance_details: savedPolicies.map((policy) => ({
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
            dependents_covered_ids: policy.dependentsCoveredIds?.map((id) => Number(id)).filter((id) => Number.isFinite(id)),
            dependents_covered: policy.dependentsCovered,
            insurance_document_url: persistedDocumentUrl(policy),
          })),
        },
      );
      if (saved === false) return;
      setInsurance(savedPolicies);
      setIsEditing(false);
      return;
    }

    const result = await saveSectionWithResult("Insurance Details", employee, { ...employee, insurance: savedPolicies });
    if (result.ok) {
      setInsurance(result.employee?.insurance ?? savedPolicies);
      setIsEditing(false);
    }
  };

  const handleCancel = () => {
    setInsurance(visibleBaseline);
    setFieldErrors({});
    setIsEditing(false);
  };

  const display = isEditing ? insurance : visibleBaseline;

  const addButton = (
    <button
      type="button"
      onClick={addPolicy}
      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border text-xs font-bold hover:bg-secondary transition-colors"
    >
      <Plus className="w-3.5 h-3.5" />
      Add New
    </button>
  );

  return (
    <div className="space-y-5 pb-24">
      <div>
        <h2 className="text-lg font-bold text-foreground">Insurance Details</h2>
        <p className="text-sm text-muted-foreground mt-1">Manage insurance policies for {employee.name}</p>
      </div>

      <EditableSectionCard
        title="Insurance Details"
        icon={ShieldCheck}
        sectionId="insurance-details"
        canEmployeeEdit={isEditable}
        onToggleEmployeeEdit={(v) => handleToggleEditAccess(employee, "insurance-details", v)}
        requestStatus={employee.editRequestStatus}
        isEditing={isEditing}
        onEdit={startEdit}
        editDisabled={!visibleBaseline.length}
        onCancel={handleCancel}
        onSave={handleSave}
        headerExtra={showAddButton ? addButton : null}
      >
        {!display.length ? (
          <EmptyStateCard icon={ShieldCheck} title="No insurance policies" description="Use Add New to add a policy, or Edit after records exist." />
        ) : (
          <div className="space-y-6">
            {display.map((pol, idx) => (
              <div key={pol.id} className="rounded-2xl border border-border bg-secondary/10 p-6 space-y-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                  <ProfileInfoField
                    label="Insurance Provider"
                    value={isEditing ? pol.insuranceProviderId || "" : pol.insuranceProvider}
                    editing={isEditing}
                    options={insuranceCompanyOptions}
                    error={fieldErrors[`${idx}.insuranceProviderId`]}
                    onChange={(v) => updatePolicy(idx, {
                      insuranceProviderId: v,
                      insuranceProvider: optionLabel(insuranceCompanyOptions, v),
                    })}
                  />
                  <ProfileInfoField
                    label="Policy Type"
                    value={
                      isEditing
                        ? pol.policyTypeId || ""
                        : pol.policyType || optionLabel(policyTypeOptions, pol.policyTypeId) || ""
                    }
                    editing={isEditing}
                    options={policyTypeOptions}
                    error={fieldErrors[`${idx}.policyTypeId`]}
                    onChange={(v) => updatePolicy(idx, {
                      policyTypeId: v,
                      policyType: optionLabel(policyTypeOptions, v),
                    })}
                  />
                  <ProfileInfoField
                    label="Policy Number"
                    value={pol.policyNumber}
                    editing={isEditing}
                    error={fieldErrors[`${idx}.policyNumber`]}
                    onChange={(v) => updatePolicy(idx, { policyNumber: v.replace(/[^A-Za-z0-9/-]/g, "").slice(0, 17) })}
                  />
                  <ProfileInfoField
                    label="Coverage Type"
                    value={isEditing ? pol.coverageTypeId || "" : pol.coverageType}
                    editing={isEditing}
                    options={coverTypeOptions}
                    error={fieldErrors[`${idx}.coverageTypeId`]}
                    onChange={(v) => updatePolicy(idx, {
                      coverageTypeId: v,
                      coverageType: optionLabel(coverTypeOptions, v),
                    })}
                  />
                  <ProfileInfoField
                    label="Coverage Amount"
                    value={pol.coverageAmount}
                    editing={isEditing}
                    type="number"
                    min="0"
                    error={fieldErrors[`${idx}.coverageAmount`]}
                    onChange={(v) => updatePolicy(idx, { coverageAmount: v })}
                  />
                  <ProfileInfoField
                    label="Valid Till"
                    value={pol.validTill}
                    editing={isEditing}
                    onChange={(v) => updatePolicy(idx, { validTill: v })}
                    type="date"
                    min={today}
                    error={fieldErrors[`${idx}.validTill`]}
                  />
                  <ProfileMultiSelectField
                    label="Dependents Covered"
                    values={resolveDependentsCoveredIds(pol)}
                    editing={isEditing}
                    options={relationOptions}
                    loadingOptions={relationOptions.loading}
                    placeholder="Select relations"
                    onChange={(ids) =>
                      updatePolicy(idx, {
                        dependentsCoveredIds: ids,
                        dependentsCovered: dependentsCoveredLabels(ids),
                      })
                    }
                  />
                  <div className="sm:col-span-2">
                    <UploadField
                      label="Insurance Document Upload"
                      fileName={pol.documentFileName}
                      dataUrl={pol.documentDataUrl}
                      editing={isEditing}
                      accept=".pdf,.jpg,.jpeg,.png"
                      onFileChange={(name, data, file) =>
                        setInsurance((rows) =>
                          rows.map((r, i) => (i === idx ? { ...r, documentFileName: name, documentDataUrl: data, documentUrl: "", documentFile: file } : r))
                        )
                      }
                    />
                  </div>
                </div>
                {isEditing ? (
                  <button
                    type="button"
                    className="text-xs font-semibold text-destructive hover:underline"
                    onClick={() => removePolicy(idx)}
                  >
                    Remove policy
                  </button>
                ) : null}
              </div>
            ))}
          </div>
        )}
      </EditableSectionCard>
    </div>
  );
}
