import { useEffect, useMemo, useState } from "react";
import { Employee } from "../mockData";
import { Users, User, AlertCircle, ShieldCheck, Edit2, Save, X, Plus, Send } from "lucide-react";
import { useAdminSync } from "../../admin/useAdminSync";
import { useLocation } from "react-router";
import { portalFromPathname } from "@/app/utils/portalUtils";
import { useMasterOptions } from "./useMasterOptions";
import { useEmployeeFormContext } from "../employee-details/EmployeeFormContext";
import { useDispatch } from "react-redux";
import { addNotification } from "../../../../store/slices/notificationSlice";
import type { AppDispatch } from "../../../../store";
import { useCustomMastersForSection } from "../../../hooks/useCustomMastersForSection";
import { CustomMasterFieldsBlock } from "../../CustomMasterFieldsBlock";
import { ProfileInfoField } from "../employee-details";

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

interface Props {
  employee: Employee;
  essMode?: boolean;
  showAddButton?: boolean;
}

function normalizeDobForInput(value?: string): string {
  const raw = value?.trim();
  if (!raw || raw === "—") return "";
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
  const parsed = new Date(raw);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toISOString().slice(0, 10);
  }
  const match = raw.match(/^(\d{2})[-/](\d{2})[-/](\d{4})$/);
  if (match) {
    const [, day, month, year] = match;
    return `${year}-${month}-${day}`;
  }
  return "";
}

function formatDobDisplay(value?: string): string {
  const iso = normalizeDobForInput(value);
  if (!iso) return "—";
  const date = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value?.trim() || "—";
  return date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

function calculateAgeFromDob(dob?: string): number | null {
  const iso = normalizeDobForInput(dob);
  if (!iso) return null;
  const birth = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(birth.getTime())) return null;
  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();
  const monthDiff = today.getMonth() - birth.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birth.getDate())) {
    age -= 1;
  }
  return age >= 0 ? age : null;
}

const todayIso = () => new Date().toISOString().slice(0, 10);

function sanitizeFamilyText(label: string, value: string) {
  const lower = label.toLowerCase();
  if (lower.includes("phone") || lower.includes("contact")) {
    return value.replace(/\D/g, "").slice(0, 10);
  }
  if (lower.includes("name")) {
    return value.replace(/[^A-Za-z\s.'-]/g, "").replace(/\s{2,}/g, " ").slice(0, 50);
  }
  if (lower.includes("relationship") || lower.includes("occupation")) {
    return value.replace(/[^A-Za-z\s.'-]/g, "").replace(/\s{2,}/g, " ").slice(0, 80);
  }
  return value.replace(/[^A-Za-z0-9\s.,'()&/-]/g, "").replace(/\s{2,}/g, " ").slice(0, 120);
}

function lowerInputMaxLength(label: string) {
  const lower = label.toLowerCase();
  if (lower.includes("phone") || lower.includes("contact")) return 10;
  if (lower.includes("name")) return 50;
  if (lower.includes("relationship") || lower.includes("occupation")) return 80;
  return 120;
}

const RELATIONSHIP_SHADES: Record<string, string> = {
  Spouse: "bg-rose-500/10 text-rose-600 border-rose-500/20",
  Father: "bg-blue-500/10 text-blue-600 border-blue-500/20",
  Mother: "bg-purple-500/10 text-purple-600 border-purple-500/20",
  Son: "bg-emerald-500/10 text-emerald-600 border-emerald-500/20",
  Daughter: "bg-pink-500/10 text-pink-600 border-pink-500/20",
};

function StatusBadge({ icon: Icon, label, active }: { icon: any, label: string, active: boolean }) {
  if (!active) return null;
  return (
    <div className="flex items-center gap-1.5 px-2 py-1 rounded-full bg-foreground/5 border border-border text-[10px] font-bold text-foreground/70 uppercase tracking-tight">
      <Icon size={11} className="text-emerald-500" />
      {label}
    </div>
  );
}

function EditableField({
  label,
  value,
  displayValue,
  onChange,
  isEditing,
  options,
  inputType = "text",
  max,
  readOnly = false,
  error,
}: {
  label: string;
  value: string;
  displayValue?: string;
  onChange?: (v: string) => void;
  isEditing: boolean;
  options?: Array<{ value: string; label: string }>;
  inputType?: "text" | "date";
  max?: string;
  readOnly?: boolean;
  error?: string | null;
}) {
  const selectOptions = options
    ? options.some((option) => option.value === value) || !value
      ? options
      : [{ value, label: value }, ...options]
    : undefined;

  const resolvedDisplay = (() => {
    if (!value) return "—";
    if (selectOptions?.length) {
      const match = selectOptions.find((option) => option.value === value);
      if (match) return match.label;
    }
    if (options?.length) {
      const match = options.find((option) => option.value === value);
      if (match) return match.label;
    }
    return value;
  })();

  const inputClass = `text-xs font-bold text-foreground bg-secondary/50 border rounded-md px-2 py-1 focus:outline-none focus:ring-2 focus:ring-primary/30 w-full ${
    error ? "border-danger focus:ring-danger/30 hrms-field-error-input" : "border-border"
  }`;

  return (
    <div className="flex flex-col gap-1 w-full">
      <span className="text-[10px] font-black text-muted-foreground uppercase tracking-widest">{label}</span>
      {isEditing && selectOptions?.length ? (
        <>
          <select
            value={value}
            onChange={(e) => onChange?.(e.target.value)}
            title={label}
            className={inputClass}
          >
            <option value="">Select {label}</option>
            {selectOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          {error ? <p className="hrms-field-error text-xs">{error}</p> : null}
        </>
      ) : isEditing && !readOnly ? (
        <>
          <input
            type={inputType}
            value={value}
            max={inputType === "date" ? max : undefined}
            onChange={(e) => onChange?.(inputType === "date" ? e.target.value : sanitizeFamilyText(label, e.target.value))}
            maxLength={inputType === "date" ? undefined : lowerInputMaxLength(label)}
            placeholder={inputType === "date" ? undefined : label}
            className={inputClass}
          />
          {error ? <p className="hrms-field-error text-xs">{error}</p> : null}
        </>
      ) : (
        <span className="text-xs font-bold text-foreground truncate">{displayValue ?? resolvedDisplay}</span>
      )}
    </div>
  );
}

export function FamilyDetails({ employee, showAddButton = true }: Props) {
  const dispatch = useDispatch<AppDispatch>();
  const relationOptions = useMasterOptions("Relation");
  const genderOptions = useMasterOptions("Gender");
  const bloodGroupOptions = useMasterOptions("BloodGroup");
  const formContext = useEmployeeFormContext();
  const draftOnly = !!formContext?.draftOnly && !formContext?.finalSubmitted;
  const essReadOnly = !!formContext?.essReadOnly || !!formContext?.finalSubmitted;
  const occupationOptions = useMasterOptions("Occupation");
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [editedFamily, setEditedFamily] = useState(employee.family || []);
  const [rowErrors, setRowErrors] = useState<Record<number, Record<string, string>>>({});
  const { pathname } = useLocation();
  const { saveSectionWithResult } = useAdminSync();
  const portal = portalFromPathname(pathname);

  const familyCustomMasters = useCustomMastersForSection({
    module: "employee",
    section: "profile-family",
    employeeId: employee.id,
    enabled: Boolean(employee.id),
  });
  const baseline = useMemo(() => employee.family || [], [employee.family]);

  useEffect(() => {
    if (!isEditing) {
      setEditedFamily(baseline);
    }
  }, [baseline, isEditing]);

  const updateMember = (idx: number, field: string, value: any) => {
    setEditedFamily(prev => prev.map((m, i) => i === idx ? { ...m, [field]: value } : m));
    if (rowErrors[idx]?.[field]) {
      setRowErrors((prev) => {
        const next = { ...prev };
        if (next[idx]) {
          next[idx] = { ...next[idx], [field]: "" };
        }
        return next;
      });
    }
  };

  const startEdit = () => {
    if (!baseline.length) return;
    setEditedFamily([...baseline]);
    setRowErrors({});
    setIsEditing(true);
  };

  const addFamilyMember = () => {
    setEditedFamily((prev) => [
      ...(isEditing ? prev : baseline),
      {
        name: "",
        relationship: "",
        relationId: "",
        dob: "",
        gender: "",
        genderId: "",
        bloodGroup: "",
        bloodGroupId: "",
        phone: "",
        occupation: "",
        occupationId: "",
        isDependent: false,
        isEmergencyContact: false,
      },
    ]);
    setRowErrors({});
    setIsEditing(true);
  };

  const handleSave = async () => {
    const nextErrors: Record<number, Record<string, string>> = {};
    for (let i = 0; i < editedFamily.length; i++) {
      const m = editedFamily[i];
      const errors: Record<string, string> = {};
      const name = (m.name && String(m.name).trim()) || "";
      if (!name) {
        errors.name = "Family member name is required.";
      } else if (name.length < 3) {
        errors.name = "Name must be at least 3 characters.";
      }
      if (!m.relationship?.trim()) {
        errors.relationship = "Relationship is required.";
      }
      if (m.dob) {
        const time = new Date(m.dob).getTime();
        if (Number.isNaN(time)) {
          errors.dob = "Enter a valid date of birth.";
        } else {
          const today = new Date();
          today.setHours(23, 59, 59, 999);
          if (time > today.getTime()) {
            errors.dob = "Date of birth cannot be in the future.";
          }
        }
      }
      const raw = String(m.phone || '').trim();
      const cleaned = raw ? String(raw).replace(/\D/g, '').slice(0, 10) : '';

      if (m.isEmergencyContact) {
        if (!cleaned || cleaned.length !== 10) {
          errors.phone = "Emergency contact must contain exactly 10 digits.";
        }
      } else if (raw && (!cleaned || cleaned.length !== 10)) {
        errors.phone = "Phone must contain exactly 10 digits.";
      }

      if (Object.keys(errors).length > 0) {
        nextErrors[i] = errors;
      }
    }

    if (Object.keys(nextErrors).length > 0) {
      setRowErrors(nextErrors);
      dispatch(addNotification({ type: "warning", message: "Please fix the validation errors in the fields highlighted in red." }));
      return;
    }
    setRowErrors({});

    // Normalize stored phone to cleaned digits-only value for all members
    const normalizedFamily = editedFamily.map((m) => {
      const cleaned = String(m.phone || '').replace(/\D/g, '').slice(0, 10);
      return { ...m, phone: cleaned || m.phone };
    });

    const updatedEmployee = { ...employee, family: normalizedFamily };
    if (draftOnly) {
      const familyPayload = {
        family_details: normalizedFamily.map((member) => ({
          name: member.name,
          relationship: member.relationship,
          date_of_birth: member.dob || null,
          gender: member.gender,
          blood_group: member.bloodGroup,
          phone: member.phone,
          occupation: member.occupation,
          is_dependent: member.isDependent,
          is_emergency_contact: member.isEmergencyContact,
        })),
      };
      const saved = formContext?.onDraftSave?.("family_details", { family: normalizedFamily }, familyPayload);
      if (saved === false) return;
      setEditedFamily(normalizedFamily);
      if (familyCustomMasters.definitions.length > 0) {
        try {
          await familyCustomMasters.save([""]);
        } catch {
          /* non-fatal */
        }
      }
      setIsEditing(false);
      dispatch(addNotification({ type: "success", message: "Family details draft saved." }));
      return;
    }

    setIsSaving(true);
    try {
      const result = await saveSectionWithResult('Family Details', employee, updatedEmployee);
      if (result.ok) {
        setEditedFamily(normalizedFamily);
        if (familyCustomMasters.definitions.length > 0) {
          try {
            await familyCustomMasters.save([""]);
          } catch {
            /* non-fatal */
          }
        }
        setIsEditing(false);
      } else {
        dispatch(addNotification({
          type: "error",
          message: result.message ?? "Failed to save family details.",
        }));
      }
    } finally {
      setIsSaving(false);
    }
  };

  const isEditable =
    !essReadOnly && (portal === "admin" || employee.editableSections?.includes("family-details"));
  const getStatusLabel = () => {
    if (employee.editRequestStatus === 'Pending') return { l: 'Pending Employee Update', c: 'bg-amber-500/10 text-amber-600 border-amber-200' };
    if (employee.editRequestStatus === 'Updated') return { l: 'Updated by Employee', c: 'bg-emerald-500/10 text-emerald-600 border-emerald-200' };
    if (isEditable) return { l: 'Editable by Employee', c: 'bg-indigo-500/10 text-indigo-600 border-indigo-200' };
    return { l: '', c: '' };
  };

  const status = getStatusLabel();
  const displayFamily = isEditing ? editedFamily : baseline;
  const canEdit = baseline.length > 0 || familyCustomMasters.definitions.length > 0;

  return (
    <div className="flex flex-col gap-8 animate-in fade-in slide-in-from-bottom-4 duration-700 pb-24">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div>
            <h2 className="text-xl font-black text-foreground flex items-center gap-2.5">
              <Users size={20} className="text-indigo-500" />
              Family & Dependents
            </h2>
            <p className="text-xs font-bold text-muted-foreground mt-1 uppercase tracking-widest">
              {displayFamily.length} Registered Members
            </p>
          </div>
          {status.l ? (
            <span className={`text-[9px] font-black uppercase tracking-widest px-2 py-0.5 rounded border transition-all ${status.c}`}>
              {status.l}
            </span>
          ) : null}
        </div>

        <div className="flex items-center gap-6">
          <div className="flex items-center gap-2">
            {isEditing ? (
              <>
                <button
                  onClick={handleSave}
                  disabled={isSaving}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-primary text-white rounded-lg text-xs font-bold transition-all hover:bg-primary/90 disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  <Save size={12} /> {isSaving ? "Saving..." : draftOnly ? "Save Draft" : "Save Changes"}
                </button>
                <button onClick={() => { setEditedFamily(baseline); setIsEditing(false); setRowErrors({}); }}
                  className="flex items-center gap-1.5 px-3 py-1.5 border border-border rounded-lg text-xs font-bold transition-all hover:bg-secondary">
                  <X size={12} /> Cancel
                </button>
              </>
            ) : essReadOnly ? (
              <button
                type="button"
                onClick={() => window.dispatchEvent(new CustomEvent("ess:request_change", { detail: { sectionId: "family-details" } }))}
                className="flex items-center gap-1.5 px-3 py-1.5 border border-border rounded-lg text-xs font-bold transition-all hover:bg-secondary"
              >
                <Send size={12} /> Request Change
              </button>
            ) : (
              <>
                {showAddButton ? (
                  <button onClick={addFamilyMember} className="flex items-center gap-1.5 px-3 py-1.5 border border-border rounded-lg text-xs font-bold transition-all hover:bg-secondary">
                    <Plus size={12} /> Add New
                  </button>
                ) : null}
                <button
                  onClick={startEdit}
                  disabled={!canEdit}
                  title={!canEdit ? (showAddButton ? "Add a family member first using Add New" : "No family members on file to edit") : undefined}
                  className={`flex items-center gap-1.5 px-3 py-1.5 border border-border rounded-lg text-xs font-bold transition-all ${canEdit ? "hover:bg-secondary" : "opacity-50 cursor-not-allowed"}`}
                >
                  <Edit2 size={12} /> Edit
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4">
        {displayFamily.map((member, index) => {
          const memberLabels = member as typeof member & {
            relationshipLabel?: string;
            genderLabel?: string;
            bloodGroupLabel?: string;
            occupationLabel?: string;
          };
          const relationshipLabel =
            memberLabels.relationshipLabel ||
            relationOptions.find((o) => o.value === member.relationship)?.label ||
            member.relationship;
          const badgeStyle =
            RELATIONSHIP_SHADES[relationshipLabel] ||
            "bg-secondary text-muted-foreground border-border";
          const dobIso = normalizeDobForInput(member.dob);
          const ageYears = calculateAgeFromDob(member.dob);
          const ageDisplay = ageYears !== null ? `${ageYears} Years` : "—";

          return (
            <div key={index} className="group relative bg-card border border-border rounded-3xl p-6 transition-all duration-300 hover:shadow-2xl hover:shadow-foreground/5 hover:-translate-y-1 overflow-hidden">
              <div className={`absolute top-0 left-0 w-1.5 h-full ${badgeStyle.split(' ')[0]}`} />
              
              <div className="flex flex-col sm:flex-row gap-6">
                <div className="flex flex-col items-center gap-3">
                  <div className="w-16 h-16 rounded-2xl bg-secondary flex items-center justify-center border border-border shadow-inner group-hover:scale-105 transition-transform duration-300">
                    <User size={28} className="text-muted-foreground/40" />
                  </div>
                  <span className={`text-[10px] font-black px-3 py-1 rounded-full border uppercase tracking-widest ${badgeStyle}`}>
                    {relationshipLabel || "—"}
                  </span>
                </div>

                <div className="flex-1">
                  <div className="flex items-start justify-between mb-6">
                    <div className="flex-1">
                      <span className="text-[10px] font-black text-muted-foreground uppercase tracking-widest">Name</span>
                      {isEditing ? (
                        <>
                          <input type="text" value={member.name} onChange={e => updateMember(index, 'name', sanitizeFamilyText("Name", e.target.value))}
                            maxLength={50}
                            placeholder="Enter family member name"
                            className={`w-full text-base font-black text-foreground bg-secondary/50 border rounded-md px-2 py-1 focus:outline-none focus:ring-2 focus:ring-primary/30 mb-2 ${rowErrors[index]?.name ? "border-danger focus:ring-danger/30 hrms-field-error-input" : "border-border"}`} />
                          {rowErrors[index]?.name ? <p className="hrms-field-error text-xs mb-2">{rowErrors[index].name}</p> : null}
                        </>
                      ) : (
                        <h4 className="text-base font-black text-foreground">{member.name || "—"}</h4>
                      )}
                      <div className="flex flex-wrap gap-2 mt-2">
                        <StatusBadge icon={ShieldCheck} label="Dependent" active={member.isDependent} />
                        <StatusBadge icon={AlertCircle} label="Emergency Contact" active={member.isEmergencyContact} />
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-y-6 gap-x-8">
                    <EditableField
                      label="Date of Birth"
                      isEditing={isEditing}
                      inputType="date"
                      max={todayIso()}
                      value={isEditing ? dobIso : formatDobDisplay(member.dob)}
                      onChange={(v) => updateMember(index, "dob", v)}
                      error={rowErrors[index]?.dob}
                    />
                    <EditableField
                      label="Relationship"
                      isEditing={isEditing}
                      value={member.relationship}
                      onChange={(v) => updateMember(index, "relationship", v)}
                      options={withCurrentOption(
                        relationOptions,
                        member.relationship,
                        memberLabels.relationshipLabel,
                      )}
                      error={rowErrors[index]?.relationship}
                    />
                    <EditableField
                      label="Gender"
                      isEditing={isEditing}
                      value={member.gender}
                      onChange={(v) => updateMember(index, "gender", v)}
                      options={withCurrentOption(genderOptions, member.gender, memberLabels.genderLabel)}
                      error={rowErrors[index]?.gender}
                    />
                    <EditableField label="Age" isEditing={isEditing} readOnly value={ageDisplay} />
                    <EditableField
                      label="Blood Group"
                      isEditing={isEditing}
                      value={member.bloodGroup}
                      onChange={(v) => updateMember(index, "bloodGroup", v)}
                      options={withCurrentOption(
                        bloodGroupOptions,
                        member.bloodGroup,
                        memberLabels.bloodGroupLabel,
                      )}
                      error={rowErrors[index]?.bloodGroup}
                    />
                    <EditableField
                      label="Phone"
                      isEditing={isEditing}
                      value={member.phone}
                      onChange={(v) => {
                        const cleaned = String(v || '').replace(/\D/g, '').slice(0, 10);
                        updateMember(index, 'phone', cleaned);
                      }}
                      error={rowErrors[index]?.phone}
                    />
                    <EditableField
                      label="Occupation"
                      isEditing={isEditing}
                      value={member.occupation}
                      onChange={(v) => updateMember(index, "occupation", v)}
                      options={withCurrentOption(
                        occupationOptions,
                        member.occupation,
                        memberLabels.occupationLabel,
                      )}
                      error={rowErrors[index]?.occupation}
                    />
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {displayFamily.length === 0 && (
        <div className="flex flex-col items-center justify-center p-16 border-2 border-dashed border-border rounded-[2rem] bg-secondary/5 text-center animate-in zoom-in-95 duration-500">
          <div className="w-16 h-16 rounded-2xl bg-secondary flex items-center justify-center mb-4">
            <Users size={32} className="text-muted-foreground/30" />
          </div>
          <p className="text-sm font-bold text-muted-foreground">No family details added yet.</p>
          <p className="text-xs text-muted-foreground/60 mt-1 uppercase tracking-widest">
            {showAddButton ? "Use Add New to add a family member" : "No family members on file"}
          </p>
        </div>
      )}

      {familyCustomMasters.definitions.length > 0 ? (
        <div className="rounded-xl border border-border bg-card p-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <CustomMasterFieldsBlock
              custom={familyCustomMasters}
              Field={ProfileInfoField}
              editing={isEditing}
              subsection="general"
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}
