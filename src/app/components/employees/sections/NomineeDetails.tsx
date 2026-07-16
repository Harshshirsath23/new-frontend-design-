import { useEffect, useMemo, useState } from "react";
import { Users, Plus } from "lucide-react";
import type { Employee, NomineeEntry } from "../mockData";
import { useAdminSync } from "../../admin/useAdminSync";
import {
  EditableSectionCard,
  ProfileInfoField,
  UploadField,
  EmptyStateCard,
} from "../employee-details";
import { useMasterOptions } from "./useMasterOptions";
import { validateEmail, validateMobile } from "../employee-details/employeeValidation";
import { useEmployeeFormContext } from "../employee-details/EmployeeFormContext";
import { mapNomineesToEssPayload } from "@/app/utils/employeeApiMappers";

interface Props {
  employee: Employee;
  showAddButton?: boolean;
}

const NOMINEE_TYPES = [
  { value: 'EPF', label: 'EPF' },
  { value: 'EPS', label: 'EPS' },
  { value: 'Gratuity', label: 'Gratuity' },
  { value: 'Custom', label: 'Custom' },
];

const NOMINEE_UPLOAD_ACCEPT = "application/pdf,image/jpeg,image/png,image/webp";
const MAX_NOMINEE_UPLOAD_BYTES = 5 * 1024 * 1024;
type FamilyMember = Employee["family"][number] & {
  relationshipLabel?: string;
  genderLabel?: string;
  occupationLabel?: string;
};

function emptyNominee(): NomineeEntry {
  return {
    id: `nom-${Date.now()}`,
    nomineeName: "",
    nomineeEmail: "",
    relationship: "",
    dateOfBirth: "",
    contactNumber: "",
    address: "",
    nomineeType: 'EPF',
    epfPercentage: "",
    epsPercentage: "",
    gratuityPercentage: "",
    customPercentage: "",
    isMinor: false,
    guardian: {},
    idProofFileName: "",
    idProofDataUrl: "",
  };
}

function validatePastDate(value: string, label: string, required = false): string | null {
  if (!value?.trim()) return required ? `${label} is required` : null;
  const time = new Date(value).getTime();
  if (Number.isNaN(time)) return `Enter a valid ${label.toLowerCase()}`;
  const today = new Date();
  today.setHours(23, 59, 59, 999);
  if (time > today.getTime()) return `${label} cannot be in the future`;
  return null;
}

function validateProofFile(file?: File): string | null {
  if (!file) return null;
  const allowed = NOMINEE_UPLOAD_ACCEPT.split(",");
  if (!allowed.includes(file.type)) return "Only PDF, JPG, PNG, or WEBP files are allowed";
  if (file.size > MAX_NOMINEE_UPLOAD_BYTES) return "File size must be 5 MB or less";
  return null;
}

function mobileInputValue(value: string): string {
  return value.replace(/\D/g, "").slice(0, 10);
}

function normalizedName(value?: string) {
  return String(value || "").trim().replace(/\s+/g, " ").toLowerCase();
}

function familyMemberName(member: FamilyMember) {
  return String(member.name || "").trim();
}

function familyMemberOptionValue(member: FamilyMember, index: number) {
  return member.id ? `family:${member.id}` : `family:${index}:${normalizedName(member.name)}`;
}

function familyMemberRelation(member: FamilyMember) {
  const relationId = member.relationId ?? member.relationshipLabel ?? member.relationship;
  return relationId == null ? "" : String(relationId);
}

function nomineeHasGuardianDetails(nominee: NomineeEntry) {
  const guardian = nominee.guardian;
  return Boolean(
    guardian?.guardianName?.trim() ||
      guardian?.relationshipWithMinor?.trim() ||
      guardian?.contactNumber?.trim() ||
      guardian?.address?.trim() ||
      guardian?.dateOfBirth?.trim() ||
      guardian?.idProofDataUrl?.trim(),
  );
}

function shouldShowGuardianDetails(nominee: NomineeEntry) {
  return Boolean(nominee.isMinor) || nomineeHasGuardianDetails(nominee);
}

function validateNominees(nominees: NomineeEntry[]): {
  rowErrors: Record<number, Record<string, string>>;
  formError: string | null;
} {
  const rowErrors: Record<number, Record<string, string>> = {};
  const totals: Record<string, number> = { EPF: 0, EPS: 0, Gratuity: 0, Custom: 0 };
  const counts: Record<string, number> = { EPF: 0, EPS: 0, Gratuity: 0, Custom: 0 };

  nominees.forEach((n, idx) => {
    const row: Record<string, string> = {};
    if (!n.nomineeName || !n.nomineeName.trim()) row.nomineeName = "Nominee name is required";
    if (!n.relationship || !n.relationship.trim()) row.relationship = "Relationship is required";
    if (n.nomineeEmail && validateEmail(n.nomineeEmail)) row.nomineeEmail = validateEmail(n.nomineeEmail) || undefined as any;
    const dobErr = validatePastDate(n.dateOfBirth || "", "Date of birth", true);
    if (dobErr) row.dateOfBirth = dobErr;
    if (!n.contactNumber || !n.contactNumber.trim()) {
      row.contactNumber = "Contact number is required";
    }
    const mErr = validateMobile(n.contactNumber || "");
    if (mErr) row.contactNumber = mErr;

    // Percentage checks per chosen nomineeType
    const type = n.nomineeType || 'EPF';
    counts[type] = (counts[type] || 0) + 1;
    const parsePct = (v?: string) => {
      if (!v) return 0;
      const num = Number(v);
      return Number.isNaN(num) ? NaN : num;
    };

    const pctFields = {
      EPF: parsePct(n.epfPercentage),
      EPS: parsePct(n.epsPercentage),
      Gratuity: parsePct(n.gratuityPercentage),
      Custom: parsePct(n.customPercentage),
    } as Record<string, number>;

    const chosenPct = pctFields[type];
    if (Number.isNaN(chosenPct) || chosenPct < 0 || chosenPct > 100) {
      row[`${type}Percentage`] = "Enter a value between 0 and 100";
    } else {
      totals[type] += chosenPct;
    }

    // Minor nominee guardian validation
    if (n.isMinor) {
      const g = n.guardian || {};
      if (!g.guardianName || !g.guardianName.trim()) row.guardianName = "Guardian name required for minor";
      if (!g.relationshipWithMinor || !g.relationshipWithMinor.trim()) row.guardianRelationship = "Relationship with minor required";
      const gMobileErr = validateMobile(g.contactNumber || "");
      const gDobErr = validatePastDate(g.dateOfBirth || "", "Guardian DOB");
      if (gMobileErr) row.guardianContactNumber = gMobileErr;
      if (gDobErr) row.guardianDateOfBirth = gDobErr;
      if (!g.address || !g.address.trim()) row.guardianAddress = "Guardian address required";
    }

    if (Object.keys(row).length) rowErrors[idx] = row;
  });

  // Form-level validation: max 3 nominees per type, and no type exceeds 100%
  const overCount = Object.entries(counts).find(([, v]) => v > 3);
  const overType = Object.entries(totals).find(([, v]) => v > 100);
  const formError = overCount
    ? `Maximum 3 nominees are allowed for ${overCount[0]}`
    : overType
    ? `${overType[0]} allocation exceeds 100% (currently ${overType[1]}%)`
    : null;

  return { rowErrors, formError };
}

export function NomineeDetails({ employee, showAddButton = true }: Props) {
  const { handleAdminSave, handleToggleEditAccess } = useAdminSync();
  const formContext = useEmployeeFormContext();
  const draftOnly = !!formContext?.draftOnly && !formContext?.finalSubmitted;
  const relationOptions = useMasterOptions("Relation");
  const relationshipOptions = relationOptions.length
    ? relationOptions
    : [{ value: "", label: "Loading relationships...", disabled: true }];
  const familyMemberOptions = useMemo(
    () =>
      (employee.family || [])
        .map((member, index) => {
          const typedMember = member as FamilyMember;
          const name = familyMemberName(typedMember);
          if (!name) return null;
          const relationLabel = typedMember.relationshipLabel || typedMember.relationship;
          return {
            value: familyMemberOptionValue(typedMember, index),
            label: relationLabel ? `${name} (${relationLabel})` : name,
            member: typedMember,
          };
        })
        .filter(Boolean) as Array<{ value: string; label: string; member: FamilyMember }>,
    [employee.family],
  );
  const nomineeNameOptionsFor = (nominee: NomineeEntry) => {
    const options = familyMemberOptions.length
      ? familyMemberOptions.map(({ value, label }) => ({ value, label }))
      : [{ value: "__no_family_members__", label: "No family members available", disabled: true }];
    const selectedValue = selectedFamilyValue(nominee);
    if (selectedValue.startsWith("manual:")) {
      return [
        {
          value: selectedValue,
          label: `${nominee.nomineeName.trim()} (not in family details)`,
          disabled: true,
        },
        ...options,
      ];
    }
    return options;
  };
  const [isEditing, setIsEditing] = useState(false);
  const baseline = useMemo(
    () => (employee.nominees || []).filter((n) => !n.remove && !n.delete),
    [employee.nominees],
  );
  const [nominees, setNominees] = useState<NomineeEntry[]>(baseline);
  const [removedNominees, setRemovedNominees] = useState<NomineeEntry[]>([]);
  const [rowErrors, setRowErrors] = useState<Record<number, Record<string, string>>>({});
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!isEditing) {
      setNominees(baseline);
      setRemovedNominees([]);
    }
  }, [baseline]);

  const isEditable = employee.editableSections?.includes("nominee-details");
  const relationValue = (value: string) =>
    relationOptions.find((option) => option.value === value || option.label.toLowerCase() === value.toLowerCase())?.value || value;
  const relationLabel = (value: string) =>
    relationOptions.find((option) => option.value === value || option.label.toLowerCase() === value.toLowerCase())?.label || value;
  const resolveRelationId = (value: string) => {
    const selected = relationValue(value);
    return selected && Number.isFinite(Number(selected)) ? selected : "";
  };
  const selectedFamilyValue = (nominee: NomineeEntry) => {
    // Prefer an explicit selection recorded on the nominee (selectedFamily) so the select stays consistent
    const explicit = (nominee as any).selectedFamily;
    if (explicit) return explicit;

    const nameKey = normalizedName(nominee.nomineeName);
    const match = familyMemberOptions.find((option) => normalizedName(familyMemberName(option.member)) === nameKey);
    if (match) return match.value;
    return nominee.nomineeName?.trim() ? `manual:${nominee.nomineeName.trim()}` : "";
  };
  const applyFamilyMemberToNominee = (idx: number, value: string) => {
    const selected = familyMemberOptions.find((option) => option.value === value);
    if (!selected) return;
    const member = selected.member;
    const relationship = relationValue(familyMemberRelation(member));
    updateNominee(idx, {
      nomineeName: familyMemberName(member),
      relationship: relationship || familyMemberRelation(member),
      // show the readable relationship immediately from family data (don't wait for master options to load)
      relationshipLabel: familyMemberRelation(member),
      dateOfBirth: member.dob || "",
      contactNumber: mobileInputValue(member.phone || ""),
      // keep the raw select value so the UI shows the chosen family option
      selectedFamily: value,
    });
  };

  const startEdit = () => {
    if (!baseline.length) return;
    setNominees([...baseline]);
    setRemovedNominees([]);
    setRowErrors({});
    setFormError(null);
    setIsEditing(true);
  };

  const handleSave = async () => {
    const activeRowsToSave = nominees
      .filter((n) =>
        (n.nomineeName && n.nomineeName.trim()) ||
        (n.relationship && n.relationship.trim()) ||
        (n.contactNumber && n.contactNumber.trim()),
      )
      .map((n) => ({ ...n }));
    const removedRowsForSubmit = removedNominees.map((n) => ({
      ...n,
      remove: true,
      delete: true,
    }));
    const { rowErrors: nextRowErrors, formError: nextFormError } = validateNominees(activeRowsToSave);
    const rowsForSubmit = activeRowsToSave.map((n, idx) => {
      const relationId = resolveRelationId(n.relationship);
      if (!relationId) {
        nextRowErrors[idx] = {
          ...(nextRowErrors[idx] || {}),
          relationship: relationOptions.length
            ? "Select a valid relationship"
            : "Relationship options are still loading. Try again.",
        };
      }
      return { ...n, relationship: relationId || n.relationship };
    });
    const rowsToSave = [...rowsForSubmit, ...removedRowsForSubmit];
    if (!activeRowsToSave.length && !removedRowsForSubmit.length) {
      setRowErrors({});
      setFormError("Add at least one nominee before saving.");
      return;
    }
    if (Object.keys(nextRowErrors).length || nextFormError) {
      setRowErrors(nextRowErrors);
      setFormError(nextFormError);
      return;
    }
    if (draftOnly) {
      // Normalize percentage fields to ensure the chosen type's percentage is preserved
      const normalized = rowsToSave.map((row) => {
        const type = row.nomineeType || "EPF";
        return {
          ...row,
          epfPercentage: type === "EPF" ? String(row.epfPercentage ?? "") : String(row.epfPercentage ?? ""),
          epsPercentage: type === "EPS" ? String(row.epsPercentage ?? "") : String(row.epsPercentage ?? ""),
          gratuityPercentage: type === "Gratuity" ? String(row.gratuityPercentage ?? "") : String(row.gratuityPercentage ?? ""),
          customPercentage: type === "Custom" ? String(row.customPercentage ?? "") : String(row.customPercentage ?? ""),
        } as NomineeEntry;
      });

      // debug: show what we're saving to draft
      // eslint-disable-next-line no-console
      console.log("NomineeDetails: saving draft nominees", normalized);

      const saved = formContext?.onDraftSave?.(
        "nominee_details",
        { nominees: normalized },
        {
          nominee_details: mapNomineesToEssPayload(normalized),
        },
      );
      if (saved === false) return;
      setNominees(normalized);
      setRowErrors({});
      setFormError(null);
      setIsEditing(false);
      return;
    }

    const ok = await handleAdminSave("Nominee Details", employee, { ...employee, nominees: rowsToSave });
    if (ok) {
      setNominees(activeRowsToSave);
      setRemovedNominees([]);
      setRowErrors({});
      setFormError(null);
      setIsEditing(false);
    }
  };

  const handleCancel = () => {
    setNominees(baseline);
    setRemovedNominees([]);
    setRowErrors({});
    setFormError(null);
    setIsEditing(false);
  };

  const updateNominee = (idx: number, patch: Partial<NomineeEntry>) => {
    setNominees((rows) => rows.map((r, i) => (i === idx ? { ...r, ...patch } : r)));
    if (rowErrors[idx]) {
      setRowErrors((prev) => {
        const next = { ...prev };
        delete next[idx];
        return next;
      });
    }
    if (formError) setFormError(null);
  };

  const addNominee = () => {
    setNominees((rows) => [...(isEditing ? rows : baseline), emptyNominee()]);
    setRowErrors({});
    setFormError(null);
    setIsEditing(true);
  };

  const removeNominee = (idx: number) => {
    setNominees((rows) => {
      const row = rows[idx];
      if (row && /^[0-9a-f-]{36}$/i.test(row.id)) {
        setRemovedNominees((removed) => [
          ...removed.filter((item) => item.id !== row.id),
          { ...row, remove: true, delete: true },
        ]);
      }
      return rows.filter((_, i) => i !== idx);
    });
    setRowErrors({});
    setFormError(null);
  };

  const displayNominees = nominees;

  const computeTotals = (rows: NomineeEntry[]) => {
    const totals: Record<string, number> = { EPF: 0, EPS: 0, Gratuity: 0, Custom: 0 };
    rows.forEach((r) => {
      const add = (v?: string) => (v ? Number(v) || 0 : 0);
      totals.EPF += add(r.epfPercentage);
      totals.EPS += add(r.epsPercentage);
      totals.Gratuity += add(r.gratuityPercentage);
      totals.Custom += add(r.customPercentage);
    });
    return totals;
  };

  return (
    <div className="space-y-5 pb-24">
      <div>
        <h2 className="text-lg font-bold text-foreground">Nominee Details</h2>
        <p className="text-sm text-muted-foreground mt-1">Manage nominees for {employee.name}</p>
      </div>

      <EditableSectionCard
        title="Nominee Details"
        icon={Users}
        sectionId="nominee-details"
        canEmployeeEdit={isEditable}
        onToggleEmployeeEdit={(v) => handleToggleEditAccess(employee, "nominee-details", v)}
        requestStatus={employee.editRequestStatus}
        isEditing={isEditing}
        onEdit={startEdit}
        editDisabled={!baseline.length}
        onCancel={handleCancel}
        onSave={handleSave}
        headerExtra={showAddButton ? (
          <button
            type="button"
            onClick={addNominee}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-bold transition-colors hover:bg-secondary"
          >
            <Plus className="h-3.5 w-3.5" />
            Add New
          </button>
        ) : null}
      >
        {formError ? (
          <p className="mb-4 text-sm text-destructive font-medium">{formError}</p>
        ) : null}
        {!displayNominees.length ? (
          <EmptyStateCard
            icon={Users}
            title="No nominees on file"
            description={
              showAddButton
                ? "Use Add New to add a nominee, or Edit after records exist."
                : "No nominees on file. Edit is available when records exist."
            }
          />
        ) : (
          <div className="space-y-6">
            {displayNominees.map((n, idx) => {
              const totals = computeTotals(nominees);
              const remainingFor = (type: string) => Math.max(
                0,
                100 - (totals[type] - (type === 'EPF' ? Number(n.epfPercentage || 0) : type === 'EPS' ? Number(n.epsPercentage || 0) : type === 'Gratuity' ? Number(n.gratuityPercentage || 0) : Number(n.customPercentage || 0)))
              );

              const handlePctChange = (field: 'epfPercentage' | 'epsPercentage' | 'gratuityPercentage' | 'customPercentage', value: string) => {
                const num = Number(value);
                if (value.trim() === "") {
                  updateNominee(idx, { [field]: value } as any);
                  setRowErrors((prev) => {
                    const next = { ...prev };
                    if (next[idx]) delete next[idx][field];
                    return next;
                  });
                  return;
                }
                if (Number.isNaN(num) || num < 0) {
                  setRowErrors((prev) => ({ ...prev, [idx]: { ...(prev[idx] || {}), [field]: 'Enter a valid number' } }));
                  return;
                }
                const type = field === 'epfPercentage' ? 'EPF' : field === 'epsPercentage' ? 'EPS' : field === 'gratuityPercentage' ? 'Gratuity' : 'Custom';
                const remaining = remainingFor(type);
                if (num > remaining) {
                  // Cap the value to remaining and show a validation note
                  const capped = remaining;
                  updateNominee(idx, { [field]: String(capped) } as any);
                  setRowErrors((prev) => ({ ...prev, [idx]: { ...(prev[idx] || {}), [field]: `Value capped to available ${remaining}%` } }));
                  return;
                }
                // valid
                updateNominee(idx, { [field]: String(num) } as any);
                setRowErrors((prev) => {
                  const next = { ...prev };
                  if (next[idx]) delete next[idx][field];
                  return next;
                });
              };

              return (
                <div key={`${n.id || 'nominee'}-${idx}`} className="rounded-2xl border border-border bg-secondary/10 p-6 space-y-6">
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                    <ProfileInfoField
                      label="Nominee Name"
                      value={isEditing ? selectedFamilyValue(n) : n.nomineeName}
                      editing={isEditing}
                      options={isEditing ? nomineeNameOptionsFor(n) : undefined}
                      placeholder="Select nominee from family"
                      error={rowErrors[idx]?.nomineeName}
                      onChange={(v) => {
                        const str = String(v || "");
                        if (str.startsWith("manual:")) {
                          const manualName = str.replace(/^manual:/, "").trim();
                          updateNominee(idx, { nomineeName: manualName, selectedFamily: str });
                          return;
                        }
                        applyFamilyMemberToNominee(idx, str);
                      }}
                    />

                    <ProfileInfoField
                      label="Nominee Email"
                      value={n.nomineeEmail || ''}
                      editing={isEditing}
                      type="email"
                      error={rowErrors[idx]?.nomineeEmail}
                      onChange={(v) => updateNominee(idx, { nomineeEmail: v })}
                    />

                    <ProfileInfoField
                      label="Relationship"
                      value={n.relationshipLabel || n.relationship}
                      editing={isEditing}
                      options={relationshipOptions}
                      error={rowErrors[idx]?.relationship}
                      onChange={(v) => updateNominee(idx, { relationship: v, relationshipLabel: relationLabel(v) })}
                    />

                    <ProfileInfoField
                      label="Date Of Birth"
                      value={n.dateOfBirth}
                      editing={isEditing}
                      type="date"
                      error={rowErrors[idx]?.dateOfBirth}
                      onChange={(v) => updateNominee(idx, { dateOfBirth: v })}
                    />

                    <ProfileInfoField
                      label="Contact Number"
                      value={n.contactNumber}
                      editing={isEditing}
                      type="tel"
                      error={rowErrors[idx]?.contactNumber}
                      onChange={(v) => {
                        const cleaned = String(v || '').replace(/\D/g, '').slice(0, 10);
                        updateNominee(idx, { contactNumber: cleaned });
                        if (rowErrors[idx]?.contactNumber) {
                          setRowErrors((prev) => {
                            const next = { ...prev } as any;
                            if (next[idx]) delete next[idx].contactNumber;
                            return next;
                          });
                        }
                      }}
                    />

                    <div className="sm:col-span-2">
                      <ProfileInfoField
                        label="Address"
                        value={n.address}
                        editing={isEditing}
                        type="textarea"
                        onChange={(v) => updateNominee(idx, { address: v })}
                      />
                    </div>

                    <ProfileInfoField
                      label="Nominee Type"
                      value={n.nomineeType || 'EPF'}
                      editing={isEditing}
                      options={NOMINEE_TYPES.map(t => {
                        const currentPct = t.value === 'EPF' ? Number(n.epfPercentage || 0) : t.value === 'EPS' ? Number(n.epsPercentage || 0) : t.value === 'Gratuity' ? Number(n.gratuityPercentage || 0) : Number(n.customPercentage || 0);
                        return { value: t.value, label: t.label, disabled: totals[t.value] >= 100 && currentPct <= 0 };
                      })}
                      onChange={(v) => {
                        const rem = remainingFor(v);
                        const currentPct = v === 'EPF' ? Number(n.epfPercentage || 0) : v === 'EPS' ? Number(n.epsPercentage || 0) : v === 'Gratuity' ? Number(n.gratuityPercentage || 0) : Number(n.customPercentage || 0);
                        if (rem <= 0 && currentPct <= 0) {
                          setRowErrors((prev) => ({ ...prev, [idx]: { ...(prev[idx] || {}), nomineeType: 'No allocation available for selected type' } }));
                          return;
                        }
                        updateNominee(idx, { nomineeType: v });
                      }}
                    />

                    {/* Percentage inputs: show only the field relevant to nomineeType */}
                    { (n.nomineeType || 'EPF') === 'EPF' && (
                      <ProfileInfoField
                        label="EPF (%)"
                        value={n.epfPercentage || ''}
                        editing={isEditing}
                        type="number"
                        error={rowErrors[idx]?.EPFPercentage || rowErrors[idx]?.epfPercentage}
                        onChange={(v) => handlePctChange('epfPercentage', v)}
                      />
                    )}
                    { (n.nomineeType || 'EPF') === 'EPS' && (
                      <ProfileInfoField
                        label="EPS (%)"
                        value={n.epsPercentage || ''}
                        editing={isEditing}
                        type="number"
                        error={rowErrors[idx]?.EPSPercentage || rowErrors[idx]?.epsPercentage}
                        onChange={(v) => handlePctChange('epsPercentage', v)}
                      />
                    )}
                    { (n.nomineeType || 'EPF') === 'Gratuity' && (
                      <ProfileInfoField
                        label="Gratuity (%)"
                        value={n.gratuityPercentage || ''}
                        editing={isEditing}
                        type="number"
                        error={rowErrors[idx]?.GratuityPercentage || rowErrors[idx]?.gratuityPercentage}
                        onChange={(v) => handlePctChange('gratuityPercentage', v)}
                      />
                    )}
                    { (n.nomineeType || 'EPF') === 'Custom' && (
                      <ProfileInfoField
                        label="Custom (%)"
                        value={n.customPercentage || ''}
                        editing={isEditing}
                        type="number"
                        error={rowErrors[idx]?.CustomPercentage || rowErrors[idx]?.customPercentage}
                        onChange={(v) => handlePctChange('customPercentage', v)}
                      />
                    )}

                    <div className="sm:col-span-2">
                      <UploadField
                        label="ID Proof Upload"
                        fileName={n.idProofFileName}
                        dataUrl={n.idProofDataUrl}
                        editing={isEditing}
                        accept={NOMINEE_UPLOAD_ACCEPT}
                        onFileChange={(name, data, file) => {
                          const fileError = validateProofFile(file);
                          if (fileError) {
                            setRowErrors((prev) => ({
                              ...prev,
                              [idx]: { ...(prev[idx] || {}), idProof: fileError },
                            }));
                            return;
                          }
                          updateNominee(idx, {
                            idProofFileName: name,
                            idProofDataUrl: data,
                            idProofSizeBytes: file?.size,
                            idProofMimeType: file?.type,
                            idProofFile: file,
                          });
                        }}
                      />
                      {rowErrors[idx]?.idProof ? (
                        <p className="mt-1 text-xs font-medium text-destructive">{rowErrors[idx].idProof}</p>
                      ) : null}
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <label className="flex items-center gap-2">
                      <input type="checkbox" checked={!!n.isMinor} onChange={(e) => updateNominee(idx, { isMinor: !!e.target.checked })} />
                      <span className="text-sm font-medium">Is Minor Nominee?</span>
                    </label>
                  </div>

                  {shouldShowGuardianDetails(n) ? (
                    <div className="pt-4 border-t border-border space-y-4">
                      <h4 className="text-sm font-bold">
                        Guardian Details for {n.nomineeName || "this nominee"}
                      </h4>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <ProfileInfoField
                          label="Guardian Name"
                          value={n.guardian?.guardianName || ''}
                          editing={isEditing}
                          error={rowErrors[idx]?.guardianName}
                          onChange={(v) => updateNominee(idx, { guardian: { ...(n.guardian || {}), guardianName: v } })}
                        />
                        <ProfileInfoField
                          label="Relationship With Minor"
                          value={n.guardian?.relationshipWithMinor || ''}
                          editing={isEditing}
                          error={rowErrors[idx]?.guardianRelationship}
                          onChange={(v) => updateNominee(idx, { guardian: { ...(n.guardian || {}), relationshipWithMinor: v } })}
                        />
                        <ProfileInfoField
                          label="Contact Number"
                          value={n.guardian?.contactNumber || ''}
                          editing={isEditing}
                          type="tel"
                          error={rowErrors[idx]?.guardianContactNumber}
                          onChange={(v) => {
                            const cleaned = String(v || '').replace(/\D/g, '').slice(0, 10);
                            updateNominee(idx, { guardian: { ...(n.guardian || {}), contactNumber: cleaned } });
                            if (rowErrors[idx]?.guardianContactNumber) {
                              setRowErrors((prev) => {
                                const next = { ...prev } as any;
                                if (next[idx]) delete next[idx].guardianContactNumber;
                                return next;
                              });
                            }
                          }}
                        />
                        <ProfileInfoField
                          label="Guardian DOB"
                          value={n.guardian?.dateOfBirth || ''}
                          editing={isEditing}
                          type="date"
                          error={rowErrors[idx]?.guardianDateOfBirth}
                          onChange={(v) => updateNominee(idx, { guardian: { ...(n.guardian || {}), dateOfBirth: v } })}
                        />
                        <div className="sm:col-span-2">
                          <ProfileInfoField
                            label="Guardian Address"
                            value={n.guardian?.address || ''}
                            editing={isEditing}
                            type="textarea"
                            error={rowErrors[idx]?.guardianAddress}
                            onChange={(v) => updateNominee(idx, { guardian: { ...(n.guardian || {}), address: v } })}
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <UploadField
                            label="Guardian ID Proof Upload"
                            fileName={n.guardian?.idProofFileName}
                            dataUrl={n.guardian?.idProofDataUrl}
                            editing={isEditing}
                            accept={NOMINEE_UPLOAD_ACCEPT}
                            onFileChange={(name, data, file) => {
                              const fileError = validateProofFile(file);
                              if (fileError) {
                                setRowErrors((prev) => ({
                                  ...prev,
                                  [idx]: { ...(prev[idx] || {}), guardianIdProof: fileError },
                                }));
                                return;
                              }
                              updateNominee(idx, {
                                guardian: {
                                  ...(n.guardian || {}),
                                  idProofFileName: name,
                                  idProofDataUrl: data,
                                  idProofSizeBytes: file?.size,
                                  idProofMimeType: file?.type,
                                  idProofFile: file,
                                },
                              });
                            }}
                          />
                          {rowErrors[idx]?.guardianIdProof ? (
                            <p className="mt-1 text-xs font-medium text-destructive">{rowErrors[idx].guardianIdProof}</p>
                          ) : null}
                        </div>
                      </div>
                    </div>
                  ) : null}

                  {isEditing && displayNominees.length > 1 ? (
                    <button
                      type="button"
                      className="text-xs font-semibold text-destructive hover:underline"
                      onClick={() => removeNominee(idx)}
                    >
                      Remove nominee
                    </button>
                  ) : null}
                </div>
              );
            })}
          </div>
        )}
      </EditableSectionCard>
    </div>
  );
}
