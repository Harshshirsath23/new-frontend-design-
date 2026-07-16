import { useEffect, useMemo, useState } from "react";
import { Building2, Plus } from "lucide-react";
import { Employee, WorkExperienceEntry } from "../mockData";
import { useAdminSync } from "../../admin/useAdminSync";
import { useLocation } from "react-router";
import { usePermission } from "@/hooks/usePermission";
import { PERMISSIONS } from "@/constants/permissions";
import { portalFromPathname } from "@/app/utils/portalUtils";
import {
  EditableFormCard,
  EditableSectionCard,
  ProfileInfoField,
  EmptyStateCard,
  UploadField,
  ConfirmationDialog,
  validateDateOrder,
} from "../employee-details";
import { useMasterOptions } from "./useMasterOptions";
import { mapWorkExperienceRowToAdminPayload } from "@/app/utils/employeeApiMappers";
import { useEmployeeFormContext } from "../employee-details/EmployeeFormContext";

function withCurrentOption(
  options: Array<{ value: string; label: string }>,
  value?: string,
  apiLabel?: string,
) {
  if (!value) return options;
  if (options.some((option) => option.value === value)) return options;
  const label = apiLabel?.trim() || value;
  return [{ value, label }, ...options];
}

function optionLabel(
  options: Array<{ value: string; label: string }>,
  value?: string,
  fallback?: string,
) {
  if (!value?.trim()) return fallback?.trim() || undefined;
  return options.find((option) => option.value === value)?.label || fallback?.trim() || undefined;
}

const emptyWorkExperience = (): WorkExperienceEntry => ({
  id: `we-${Date.now()}`,
  companyName: "",
  jobTitle: "",
  employmentType: "",
  department: "",
  responsibilities: "",
  technologiesUsed: "",
  location: "",
  experienceLetterFileName: "",
  experienceLetterDataUrl: "",
  reasonForLeaving: "",
  startDate: "",
  endDate: "",
});

function sanitizeCompanyNameInput(value: string) {
  return value.replace(/[^A-Za-z\s]/g, "").replace(/\s{2,}/g, " ").slice(0, 100);
}

interface Props {
  employee: Employee;
  showAddButton?: boolean;
}

export function WorkExperience({ employee, showAddButton = true }: Props) {
  const { handleToggleEditAccess, saveSectionWithResult } = useAdminSync();
  const { pathname } = useLocation();
  const { hasPermission, isSuperAdmin } = usePermission();
  const formContext = useEmployeeFormContext();
  const draftOnly = !!formContext?.draftOnly && !formContext?.finalSubmitted;
  const employeeTypeOptions = useMasterOptions("EmployeeType");
  const departmentOptions = useMasterOptions("Department");
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [draft, setDraft] = useState<WorkExperienceEntry[]>(employee.workExperience || []);
  const [deleteIndex, setDeleteIndex] = useState<number | null>(null);
  const [dateError, setDateError] = useState<string | null>(null);
  const [rowErrors, setRowErrors] = useState<Record<number, Record<string, string>>>({});

  const baseline = useMemo(() => employee.workExperience || [], [employee.workExperience]);

  useEffect(() => {
    if (!isEditing) setDraft(baseline);
  }, [baseline, isEditing]);

  const updateRow = (index: number, patch: Partial<WorkExperienceEntry>) => {
    setDraft((rows) => rows.map((r, i) => (i === index ? { ...r, ...patch } : r)));
    if (rowErrors[index]) {
      setRowErrors((prev) => {
        const next = { ...prev };
        const nextRow = { ...next[index] };
        Object.keys(patch).forEach((key) => {
          delete nextRow[key];
        });
        if (Object.keys(nextRow).length === 0) {
          delete next[index];
        } else {
          next[index] = nextRow;
        }
        return next;
      });
    }
  };

  const startEdit = () => {
    if (!baseline.length) return;
    setDraft([...baseline]);
    setDateError(null);
    setRowErrors({});
    setIsEditing(true);
  };

  const addRow = () => {
    setDraft((rows) => [...(isEditing ? rows : baseline), emptyWorkExperience()]);
    setDateError(null);
    setRowErrors({});
    setIsEditing(true);
  };

  const confirmDelete = () => {
    if (deleteIndex === null) return;
    setDraft((rows) => rows.filter((_, i) => i !== deleteIndex));
    setDeleteIndex(null);
    setRowErrors({});
  };

  const handleSave = async () => {
    if (isSaving) return;
    const nextErrors: Record<number, Record<string, string>> = {};
    for (let i = 0; i < draft.length; i++) {
      const row = draft[i];
      const hasAnyValue = Boolean(
        row.companyName?.trim() ||
          row.jobTitle?.trim() ||
          row.employmentType?.trim() ||
          row.department?.trim() ||
          row.location?.trim() ||
          row.startDate?.trim() ||
          row.endDate?.trim() ||
          row.responsibilities?.trim(),
      );
      if (!hasAnyValue) continue;

      const errors: Record<string, string> = {};
      if (!row.companyName?.trim()) {
        errors.companyName = "Company name is required.";
      }
      if (!row.jobTitle?.trim()) {
        errors.jobTitle = "Job title is required.";
      }
      if (!row.startDate?.trim()) {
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
        nextErrors[i] = errors;
      }
    }

    if (Object.keys(nextErrors).length > 0) {
      setRowErrors(nextErrors);
      setDateError("Please fix the validation errors in the fields highlighted in red.");
      return;
    }

    setRowErrors({});
    setDateError(null);
    const updated = { ...employee, workExperience: draft };
    if (draftOnly) {
      const saved = formContext?.onDraftSave?.(
        "work_experience_details",
        { workExperience: draft },
        {
          work_experience: draft.map((row) => mapWorkExperienceRowToAdminPayload(row)),
        },
      );
      if (saved === false) return;
      setDraft(draft);
      setIsEditing(false);
      return;
    }
    setIsSaving(true);
    try {
      const res = await saveSectionWithResult("Work Experience", employee, updated);
      if (res.ok) {
        setDraft(res.employee?.workExperience ?? draft);
        setIsEditing(false);
      } else {
        setDateError(res.message ?? "Failed to save work experience.");
      }
    } finally {
      setIsSaving(false);
    }
  };

  const handleCancel = () => {
    setDraft(baseline);
    setDateError(null);
    setRowErrors({});
    setIsEditing(false);
  };

  const portal = portalFromPathname(pathname);
  const isEditable =
    isSuperAdmin ||
    hasPermission(PERMISSIONS.EMPLOYEE.EDIT) ||
    employee.editableSections?.includes("work-experience");
  const displayRows = isEditing ? draft : baseline;

  return (
    <div className="space-y-5 pb-24">
      <div>
        <h2 className="text-lg font-bold text-foreground">Work Experience</h2>
        <p className="text-sm text-muted-foreground mt-1">Prior employment history for {employee.name}</p>
      </div>

      <EditableSectionCard
        title="Work Experience"
        icon={Building2}
        sectionId="work-experience"
        canEmployeeEdit={isEditable}
        onToggleEmployeeEdit={(v) => handleToggleEditAccess(employee, "work-experience", v)}
        requestStatus={employee.editRequestStatus}
        isEditing={isEditing}
        onEdit={startEdit}
        editDisabled={!baseline.length}
        onSave={handleSave}
        onCancel={handleCancel}
        saveDisabled={isSaving}
        headerExtra={showAddButton ? (
          <button
            type="button"
            onClick={addRow}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-bold transition-colors hover:bg-secondary"
          >
            <Plus className="h-3.5 w-3.5" />
            Add New
          </button>
        ) : null}
      >
        {dateError ? <p className="text-sm text-destructive mb-3">{dateError}</p> : null}
        {!displayRows.length ? (
          <EmptyStateCard
            icon={Building2}
            title="No work experience on file"
            description={
              showAddButton
                ? "Use Add New to add prior employment history, or Edit after records exist."
                : "No work experience on file."
            }
          />
        ) : (
          <div className="space-y-4">
            {displayRows.map((row, index) => (
              <EditableFormCard
                key={row.id}
                showDelete={isEditing}
                onDelete={() => setDeleteIndex(index)}
              >
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <ProfileInfoField
                    label="Company Name"
                    value={row.companyName}
                    editing={isEditing}
                    onChange={(v) => updateRow(index, { companyName: v })}
                    maxLength={100}
                    sanitize={sanitizeCompanyNameInput}
                    error={rowErrors[index]?.companyName}
                  />
                  <ProfileInfoField
                    label="Job Title"
                    value={row.jobTitle}
                    editing={isEditing}
                    onChange={(v) => updateRow(index, { jobTitle: v })}
                    error={rowErrors[index]?.jobTitle}
                  />
                  <ProfileInfoField
                    label="Employment Type"
                    value={row.employmentType}
                    editing={isEditing}
                    onChange={(v) =>
                      updateRow(index, {
                        employmentType: v,
                        employmentTypeLabel: optionLabel(employeeTypeOptions, v, row.employmentTypeLabel),
                      })
                    }
                    options={withCurrentOption(
                      employeeTypeOptions,
                      row.employmentType,
                      row.employmentTypeLabel,
                    )}
                  />
                  <ProfileInfoField
                    label="Department"
                    value={row.department}
                    editing={isEditing}
                    onChange={(v) =>
                      updateRow(index, {
                        department: v,
                        departmentLabel: optionLabel(departmentOptions, v, row.departmentLabel),
                      })
                    }
                    options={withCurrentOption(
                      departmentOptions,
                      row.department,
                      row.departmentLabel,
                    )}
                  />
                  <ProfileInfoField
                    label="Start Date"
                    value={row.startDate}
                    editing={isEditing}
                    onChange={(v) => updateRow(index, { startDate: v })}
                    type="date"
                    error={rowErrors[index]?.startDate}
                  />
                  <ProfileInfoField
                    label="End Date"
                    value={row.endDate}
                    editing={isEditing}
                    onChange={(v) => updateRow(index, { endDate: v })}
                    type="date"
                    error={rowErrors[index]?.endDate}
                  />
                  <ProfileInfoField
                    label="Location"
                    value={row.location}
                    editing={isEditing}
                    onChange={(v) => updateRow(index, { location: v })}
                  />
                  <ProfileInfoField
                    label="Reason for Leaving"
                    value={row.reasonForLeaving}
                    editing={isEditing}
                    onChange={(v) => updateRow(index, { reasonForLeaving: v })}
                  />
                  <div className="md:col-span-2">
                    <ProfileInfoField
                      label="Technologies Used"
                      value={row.technologiesUsed}
                      editing={isEditing}
                      onChange={(v) => updateRow(index, { technologiesUsed: v })}
                    />
                  </div>
                  <div className="md:col-span-2">
                    <ProfileInfoField
                      label="Responsibilities"
                      value={row.responsibilities}
                      editing={isEditing}
                      onChange={(v) => updateRow(index, { responsibilities: v })}
                      type="textarea"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <UploadField
                      label="Experience Letter Upload"
                      fileName={row.experienceLetterFileName}
                      dataUrl={row.experienceLetterDataUrl}
                      editing={isEditing}
                      onFileChange={(name, data, file) => updateRow(index, { experienceLetterFileName: name, experienceLetterDataUrl: data, experienceLetterFile: file })}
                    />
                  </div>
                </div>
              </EditableFormCard>
            ))}
          </div>
        )}
      </EditableSectionCard>

      <ConfirmationDialog
        open={deleteIndex !== null}
        onOpenChange={(o) => !o && setDeleteIndex(null)}
        title="Remove work experience?"
        description="This entry will be removed from the employee record. You can save or cancel section edits afterward."
        confirmLabel="Remove"
        destructive
        onConfirm={confirmDelete}
      />
    </div>
  );
}
