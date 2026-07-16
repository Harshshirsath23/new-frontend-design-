import { useEffect, useMemo, useState } from "react";
import { GraduationCap, Plus } from "lucide-react";
import { EducationEntry, Employee } from "../mockData";
import { useAdminSync } from "../../admin/useAdminSync";
import {
  EditableFormCard,
  EditableSectionCard,
  ProfileInfoField,
  EmptyStateCard,
  ConfirmationDialog,
  validateDateOrder,
  validatePercentageCgpa,
  minStrictlyAfterDate,
} from "../employee-details";
import { useMasterOptions } from "./useMasterOptions";
import { useEmployeeFormContext } from "../employee-details/EmployeeFormContext";
import { useCustomMastersForSection } from "../../../hooks/useCustomMastersForSection";
import { CustomMasterFieldsBlock } from "../../CustomMasterFieldsBlock";

interface Props {
  employee: Employee;
  showAddButton?: boolean;
}

type MasterOption = {
  value: string;
  label: string;
  university_id?: string;
  university?: string;
};

const OTHER_OPTION_VALUE = "__other__";

const emptyEdu = (): EducationEntry => ({
  qualification: "",
  qualification_id: undefined,
  specialization: "",
  specialization_id: undefined,
  institutionName: "",
  institution_id: undefined,
  university: "",
  university_id: undefined,
  fromDate: "",
  toDate: "",
  percentageCgpa: "",
  grade: "",
});

const handleSelectOrTextChange = (
  v: string,
  options: MasterOption[] | undefined,
  idKey: string,
  nameKey: string
) => {
  const isOption = options?.some((opt) => opt.value === v) ?? false;
  if (isOption) {
    const selectedOpt = options?.find((opt) => opt.value === v);
    return {
      [idKey]: v,
      [nameKey]: selectedOpt?.label ?? "",
    };
  } else {
    return {
      [idKey]: undefined,
      [nameKey]: v,
    };
  }
};

const optionLabel = (
  value: string | number | undefined,
  options: MasterOption[] | undefined
) => {
  if (value == null || value === "") return "";
  const normalized = String(value);
  return options?.find((opt) => opt.value === normalized)?.label ?? normalized;
};

const optionsWithCurrent = (
  options: MasterOption[],
  id: string | number | undefined,
  label: string | number | undefined,
  includeCurrent = true
) => {
  if (!includeCurrent) return options;
  if (id == null || id === "") return options;
  const value = String(id);
  if (options.some((opt) => opt.value === value)) return options;
  return [{ value, label: String(label || id) }, ...options];
};

const withOtherOption = (options: MasterOption[]) => [
  ...options,
  { value: OTHER_OPTION_VALUE, label: "Other" },
];

interface EducationRowCardProps {
  row: EducationEntry;
  index: number;
  isEditing: boolean;
  updateRow: (index: number, patch: Partial<EducationEntry>) => void;
  setDeleteIndex: (index: number) => void;
  rowErrors?: Record<string, string>;
}

function EducationRowCard({
  row,
  index,
  isEditing,
  updateRow,
  setDeleteIndex,
  rowErrors,
}: EducationRowCardProps) {
  const [customFields, setCustomFields] = useState({
    qualification: Boolean(row.qualification && !row.qualification_id),
    specialization: Boolean(row.specialization && !row.specialization_id),
    institution: Boolean(row.institutionName && !row.institution_id),
    university: Boolean(row.university && !row.university_id),
  });
  const [masterSearch, setMasterSearch] = useState({
    qualification: "",
    specialization: "",
    institution: "",
    university: "",
  });
  const qualificationOptions = useMasterOptions("Qualification", masterSearch.qualification, isEditing);
  const specializationOptions = useMasterOptions("EducationSpecialization", masterSearch.specialization, isEditing);
  const universityOptions = useMasterOptions("University", masterSearch.university, isEditing);
  const institutionOptions = useMasterOptions(
    "Institution",
    masterSearch.institution,
    isEditing,
    { university_id: row.university_id },
  );
  useEffect(() => {
    if (!isEditing) {
      setCustomFields({
        qualification: Boolean(row.qualification && !row.qualification_id),
        specialization: Boolean(row.specialization && !row.specialization_id),
        institution: Boolean(row.institutionName && !row.institution_id),
        university: Boolean(row.university && !row.university_id),
      });
      return;
    }
    setCustomFields((current) => ({
      qualification: row.qualification_id
        ? false
        : current.qualification || Boolean(row.qualification?.trim()),
      specialization: row.specialization_id
        ? false
        : current.specialization || Boolean(row.specialization?.trim()),
      institution: row.institution_id
        ? false
        : current.institution || Boolean(row.institutionName?.trim()),
      university: row.university_id
        ? false
        : current.university || Boolean(row.university?.trim()),
    }));
  }, [
    isEditing,
    row.qualification,
    row.qualification_id,
    row.specialization,
    row.specialization_id,
    row.institutionName,
    row.institution_id,
    row.university,
    row.university_id,
  ]);

  const rowQualificationOptions = withOtherOption(optionsWithCurrent(
    qualificationOptions,
    row.qualification_id,
    row.qualification,
    !masterSearch.qualification.trim(),
  ));
  const rowSpecializationOptions = withOtherOption(optionsWithCurrent(
    specializationOptions,
    row.specialization_id,
    row.specialization,
    !masterSearch.specialization.trim(),
  ));
  const rowInstitutionOptions = withOtherOption(optionsWithCurrent(
    institutionOptions,
    row.institution_id,
    row.institutionName,
    !masterSearch.institution.trim(),
  ));
  const rowUniversityOptions = withOtherOption(
    optionsWithCurrent(
      universityOptions,
      row.university_id,
      row.university,
      !masterSearch.university.trim(),
    ),
  );
  const masterValue = (
    id: string | number | undefined,
    label: string | number | undefined,
    options: MasterOption[] | undefined
  ) => {
    if (isEditing) return String(id ?? label ?? "");
    return String(label || optionLabel(id, options));
  };

  const setCustomField = (field: keyof typeof customFields, enabled: boolean) => {
    setCustomFields((current) => ({ ...current, [field]: enabled }));
  };

  const updateQualification = (value: string) => {
    if (value === OTHER_OPTION_VALUE) {
      setCustomField("qualification", true);
      updateRow(index, { qualification_id: undefined, qualification: "" });
      return;
    }
    setCustomField("qualification", false);
    updateRow(index, handleSelectOrTextChange(value, rowQualificationOptions, "qualification_id", "qualification"));
  };

  const updateSpecialization = (value: string) => {
    if (value === OTHER_OPTION_VALUE) {
      setCustomField("specialization", true);
      updateRow(index, { specialization_id: undefined, specialization: "" });
      return;
    }
    setCustomField("specialization", false);
    updateRow(index, handleSelectOrTextChange(value, rowSpecializationOptions, "specialization_id", "specialization"));
  };

  const updateUniversity = (value: string) => {
    if (value === OTHER_OPTION_VALUE) {
      setCustomField("university", true);
      updateRow(index, {
        university_id: undefined,
        university: "",
        institution_id: undefined,
        institutionName: "",
      });
      setMasterSearch((s) => ({ ...s, institution: "" }));
      return;
    }
    setCustomField("university", false);
    updateRow(index, {
      ...handleSelectOrTextChange(value, rowUniversityOptions, "university_id", "university"),
      institution_id: undefined,
      institutionName: "",
    });
    setMasterSearch((s) => ({ ...s, institution: "" }));
  };

  const updateInstitution = (value: string) => {
    if (value === OTHER_OPTION_VALUE) {
      setCustomField("institution", true);
      updateRow(index, {
        institution_id: undefined,
        institutionName: "",
      });
      return;
    }
    setCustomField("institution", false);
    const selected = rowInstitutionOptions.find((opt) => opt.value === value);
    const patch = handleSelectOrTextChange(value, rowInstitutionOptions, "institution_id", "institutionName");
    if (selected?.university_id) {
      updateRow(index, {
        ...patch,
        university_id: selected.university_id,
        university: selected.university ?? row.university,
      });
      return;
    }
    updateRow(index, patch);
  };

  return (
    <EditableFormCard
      showDelete={isEditing}
      onDelete={() => setDeleteIndex(index)}
    >
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <ProfileInfoField
          label="Qualification"
          value={customFields.qualification ? OTHER_OPTION_VALUE : masterValue(row.qualification_id, row.qualification, rowQualificationOptions)}
          editing={isEditing}
          onChange={updateQualification}
          options={rowQualificationOptions}
          error={rowErrors?.qualification}
          searchValue={masterSearch.qualification}
          onSearch={(v) => setMasterSearch((s) => ({ ...s, qualification: v }))}
          hasMoreOptions={qualificationOptions.hasMore}
          loadingMoreOptions={qualificationOptions.loadingMore}
          onLoadMoreOptions={qualificationOptions.loadMore}
        />
        {customFields.qualification ? (
          <ProfileInfoField
            label="Custom Qualification"
            value={row.qualification ?? ""}
            editing={isEditing}
            placeholder="Enter qualification"
            error={rowErrors?.qualification}
            onChange={(v) => updateRow(index, { qualification_id: undefined, qualification: v })}
          />
        ) : null}
        <ProfileInfoField
          label="Specialization"
          value={customFields.specialization ? OTHER_OPTION_VALUE : masterValue(row.specialization_id, row.specialization, rowSpecializationOptions)}
          editing={isEditing}
          onChange={updateSpecialization}
          options={rowSpecializationOptions}
          error={rowErrors?.specialization}
          searchValue={masterSearch.specialization}
          onSearch={(v) => setMasterSearch((s) => ({ ...s, specialization: v }))}
          hasMoreOptions={specializationOptions.hasMore}
          loadingMoreOptions={specializationOptions.loadingMore}
          onLoadMoreOptions={specializationOptions.loadMore}
        />
        {customFields.specialization ? (
          <ProfileInfoField
            label="Custom Specialization"
            value={row.specialization ?? ""}
            editing={isEditing}
            placeholder="Enter specialization"
            error={rowErrors?.specialization}
            onChange={(v) => updateRow(index, { specialization_id: undefined, specialization: v })}
          />
        ) : null}
        <ProfileInfoField
          label="University"
          value={customFields.university ? OTHER_OPTION_VALUE : masterValue(row.university_id, row.university, rowUniversityOptions)}
          editing={isEditing}
          onChange={updateUniversity}
          options={rowUniversityOptions}
          error={rowErrors?.university}
          searchValue={masterSearch.university}
          onSearch={(v) => setMasterSearch((s) => ({ ...s, university: v }))}
          hasMoreOptions={universityOptions.hasMore}
          loadingMoreOptions={universityOptions.loadingMore}
          onLoadMoreOptions={universityOptions.loadMore}
        />
        {customFields.university ? (
          <ProfileInfoField
            label="Custom University Name"
            value={row.university ?? ""}
            editing={isEditing}
            placeholder="Enter university name"
            error={rowErrors?.university}
            onChange={(v) => updateRow(index, {
              university_id: undefined,
              university: v,
            })}
          />
        ) : null}
        <ProfileInfoField
          label="Institution Name"
          value={customFields.institution ? OTHER_OPTION_VALUE : masterValue(row.institution_id, row.institutionName, rowInstitutionOptions)}
          editing={isEditing}
          onChange={updateInstitution}
          options={rowInstitutionOptions}
          error={rowErrors?.institutionName}
          searchValue={masterSearch.institution}
          onSearch={(v) => setMasterSearch((s) => ({ ...s, institution: v }))}
          searchPlaceholder={row.university_id ? "Search institutions in selected university..." : "Search institution name..."}
          hasMoreOptions={institutionOptions.hasMore}
          loadingMoreOptions={institutionOptions.loadingMore}
          onLoadMoreOptions={institutionOptions.loadMore}
        />
        {customFields.institution ? (
          <ProfileInfoField
            label="Custom Institution Name"
            value={row.institutionName ?? ""}
            editing={isEditing}
            placeholder="Enter institution name"
            error={rowErrors?.institutionName}
            onChange={(v) => updateRow(index, { institution_id: undefined, institutionName: v })}
          />
        ) : null}
        <ProfileInfoField
          label="From"
          value={row.fromDate || ''}
          editing={isEditing}
          type="date"
          error={rowErrors?.fromDate}
          onChange={(v) => updateRow(index, { fromDate: v })}
        />
        <ProfileInfoField
          label="To"
          value={row.toDate || ''}
          editing={isEditing}
          type="date"
          min={minStrictlyAfterDate(row.fromDate || "")}
          error={rowErrors?.toDate}
          onChange={(v) => updateRow(index, { toDate: v })}
        />
        <ProfileInfoField
          label="Percentage / CGPA"
          value={row.percentageCgpa}
          editing={isEditing}
          error={rowErrors?.percentageCgpa}
          onChange={(v) => updateRow(index, { percentageCgpa: v })}
        />
        <div className="md:col-span-2 max-w-md">
          <ProfileInfoField
            label="Grade"
            value={row.grade}
            editing={isEditing}
            error={rowErrors?.grade}
            onChange={(v) => updateRow(index, { grade: v })}
          />
        </div>
      </div>
    </EditableFormCard>
  );
}

export function EducationDetails({ employee, showAddButton = true }: Props) {
  const { handleToggleEditAccess, saveSectionWithResult } = useAdminSync();
  const formContext = useEmployeeFormContext();
  const draftOnly = !!formContext?.draftOnly && !formContext?.finalSubmitted;
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState<EducationEntry[]>(employee.education || []);
  const [deleteIndex, setDeleteIndex] = useState<number | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [rowErrors, setRowErrors] = useState<Record<number, Record<string, string>>>({});

  const educationCustomMasters = useCustomMastersForSection({
    module: "employee",
    section: "profile-education",
    employeeId: employee.id,
    enabled: Boolean(employee.id),
  });

  const baseline = useMemo(() => employee.education || [], [employee.education]);

  useEffect(() => {
    if (!isEditing) setDraft(baseline);
  }, [baseline, isEditing]);

  const updateRow = (index: number, patch: Partial<EducationEntry>) => {
    setDraft((rows) => rows.map((r, i) => (i === index ? { ...r, ...patch } : r)));
    if (rowErrors[index]) {
      setRowErrors((prev) => {
        const next = { ...prev };
        delete next[index];
        return next;
      });
    }
  };

  const startEdit = () => {
    setDraft(baseline.length ? [...baseline] : []);
    setFormError(null);
    setRowErrors({});
    setIsEditing(true);
  };

  const addRow = () => {
    setDraft((rows) => [...(isEditing ? rows : baseline.map(normalizeRowToIds)), emptyEdu()]);
    setFormError(null);
    setRowErrors({});
    setIsEditing(true);
  };

  // Normalize a baseline row to ensure explicit _id fields exist when possible
  const normalizeRowToIds = (r: EducationEntry): EducationEntry => {
    const row = { ...r } as EducationEntry & Record<string, unknown>;
    // If qualification looks like an id (numeric or uuid), copy it to qualification_id
    if (row.qualification && !row.qualification_id) {
      const q = String(row.qualification).trim();
      if (/^\d+$/.test(q) || /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(q)) {
        row.qualification_id = q;
      }
    }
    if (row.specialization && !row.specialization_id) {
      const s = String(row.specialization).trim();
      if (/^\d+$/.test(s) || /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(s)) {
        row.specialization_id = s;
      }
    }
    if (row.university && !row.university_id) {
      const u = String(row.university).trim();
      if (/^\d+$/.test(u) || /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(u)) {
        row.university_id = u;
      }
    }
    return row;
  };

  const confirmDelete = () => {
    if (deleteIndex === null) return;
    setDraft((rows) => rows.filter((_, i) => i !== deleteIndex));
    setDeleteIndex(null);
    setRowErrors({});
  };

  const handleSave = async () => {
    const nextErrors: Record<number, Record<string, string>> = {};
    for (let i = 0; i < draft.length; i++) {
      const row = draft[i];
      const hasAny = Object.values(row).some((v) => String(v).trim() !== "");
      if (!hasAny) continue;

      const errors: Record<string, string> = {};
      if (!row.qualification?.trim() && !row.qualification_id) {
        errors.qualification = "Qualification is required.";
      }
      if (!row.institutionName?.trim() && !row.institution_id) {
        errors.institutionName = "Institution name is required.";
      }

      const dErr = validateDateOrder(row.fromDate || "", row.toDate || "", {
        requireStrictlyAfter: true,
      });
      if (dErr) {
        errors.toDate = dErr;
      }
      const pErr = validatePercentageCgpa(row.percentageCgpa);
      if (pErr) {
        errors.percentageCgpa = pErr;
      }

      if (Object.keys(errors).length > 0) {
        nextErrors[i] = errors;
      }
    }

    if (Object.keys(nextErrors).length > 0) {
      setRowErrors(nextErrors);
      setFormError("Please fix the validation errors in the fields highlighted in red.");
      return;
    }
    setRowErrors({});
    setFormError(null);
    const savedEducation = draft.filter((r) => Object.values(r).some((v) => String(v).trim() !== ""));
    const updated = { ...employee, education: savedEducation };
    if (draftOnly) {
      const saved = formContext?.onDraftSave?.(
        "education_details",
        { education: savedEducation },
        {
          education_details: savedEducation.map((row) => ({
            id:
              (row as EducationEntry & { id?: string }).id &&
              !String((row as EducationEntry & { id?: string }).id).startsWith("edu-")
                ? (row as EducationEntry & { id?: string }).id
                : undefined,
            qualification_id: row.qualification_id,
            qualification: row.qualification,
            specialization_id: row.specialization_id,
            specialization: row.specialization,
            institution_id: row.institution_id,
            institution_name: row.institutionName,
            university_id: row.university_id,
            university: row.university,
            from_date: row.fromDate || null,
            to_date: row.toDate || null,
            percentage_or_cgpa: row.percentageCgpa,
            grade: row.grade,
          })),
        },
      );
      if (saved === false) return;
      setDraft(savedEducation);
      if (educationCustomMasters.definitions.length > 0) {
        try {
          await educationCustomMasters.save([""]);
        } catch {
          /* non-fatal */
        }
      }
      setIsEditing(false);
      return;
    }
    const res = await saveSectionWithResult("Education Details", employee, updated);
    if (res.ok) {
      setDraft(savedEducation);
      if (educationCustomMasters.definitions.length > 0) {
        try {
          await educationCustomMasters.save([""]);
        } catch {
          /* non-fatal */
        }
      }
      setIsEditing(false);
    } else {
      setFormError(res.message ?? 'Failed to save education details.');
    }
  };

  const handleCancel = () => {
    setDraft(baseline);
    setFormError(null);
    setRowErrors({});
    setIsEditing(false);
  };

  const isEditable = employee.editableSections?.includes("education-details");
  const displayRows = isEditing ? draft : baseline;
 

  return (
    <div className="space-y-5 pb-24">
      <div>
        <h2 className="text-lg font-bold text-foreground">Education Details</h2>
        <p className="text-sm text-muted-foreground mt-1">Academic qualifications for {employee.name}</p>
      </div>

      <EditableSectionCard
        title="Education Details"
        icon={GraduationCap}
        sectionId="education-details"
        canEmployeeEdit={isEditable}
        onToggleEmployeeEdit={(v) => handleToggleEditAccess(employee, "education-details", v)}
        requestStatus={employee.editRequestStatus}
        isEditing={isEditing}
        onEdit={startEdit}
        editDisabled={!baseline.length && educationCustomMasters.definitions.length === 0}
        onSave={handleSave}
        onCancel={handleCancel}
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
        {formError ? <p className="text-sm text-destructive mb-3">{formError}</p> : null}
        {!displayRows.length ? (
          <EmptyStateCard
            icon={GraduationCap}
            title="No education records"
            description={
              showAddButton
                ? "Use Add New to add a qualification, or Edit after records exist."
                : "No education records on file. Edit is available when records exist."
            }
          />
        ) : (
          <div className="space-y-4">
            {displayRows.map((row, index) => (
              <EducationRowCard
                key={row.id ? `edu-${row.id}` : `edu-row-${index}`}
                row={row}
                index={index}
                isEditing={isEditing}
                updateRow={updateRow}
                setDeleteIndex={setDeleteIndex}
                rowErrors={rowErrors[index]}
              />
            ))}
          </div>
        )}
        {educationCustomMasters.definitions.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mt-4 pt-4 border-t border-border">
            <CustomMasterFieldsBlock
              custom={educationCustomMasters}
              Field={ProfileInfoField}
              editing={isEditing}
              subsection="general"
            />
          </div>
        ) : null}
      </EditableSectionCard>

      <ConfirmationDialog
        open={deleteIndex !== null}
        onOpenChange={(o) => !o && setDeleteIndex(null)}
        title="Remove education entry?"
        description="This qualification row will be removed. Save the section to persist."
        confirmLabel="Remove"
        destructive
        onConfirm={confirmDelete}
      />
    </div>
  );
}
