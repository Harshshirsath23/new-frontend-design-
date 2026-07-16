import { useEffect, useMemo, useState } from "react";
import { useDispatch } from "react-redux";
import { Briefcase, Plus } from "lucide-react";
import { Employee, PositionHistoryEntry } from "../mockData";
import { useAdminSync } from "../../admin/useAdminSync";
import { deleteAdminPositionHistory } from "../../../../api/employeeModuleApi";
import { cacheEmployeeInRedux } from "../../../services/employeeProfilePersistence";
import { useInvalidateEmployeeProfile } from "../../../../hooks/useEmployeeModuleProfile";
import { addNotification } from "../../../../store/slices/notificationSlice";
import type { AppDispatch } from "../../../../store";
import { isPersistedPositionId } from "../../../utils/positionHistoryValidation";
import {
  EditableFormCard,
  EditableSectionCard,
  ProfileInfoField,
  EmptyStateCard,
  ConfirmationDialog,
} from "../employee-details";
import { useMasterOptions } from "./useMasterOptions";
import { SearchableSelect } from "../../ui/SearchableSelect";
import { useEmployeeDropdown } from "../../../../hooks/useEmployeeDropdown";
import {
  validatePositionHistoryClient,
  type PositionRowFieldErrors,
} from "../../../utils/positionHistoryValidation";

interface Props {
  employee: Employee;
  showAddButton?: boolean;
}

const emptyPosition = (): PositionHistoryEntry => ({
  id: `pos-${Date.now()}`,
  designationId: "",
  departmentId: "",
  title: "",
  department: "",
  from: "",
  to: "",
  reportingTo: "",
  reportingManagerId: "",
  isCurrentPosition: false,
});

function normalizeRows(
  rows: PositionHistoryEntry[],
  employeeId: string,
): PositionHistoryEntry[] {
  return rows.map((row, index) => ({
    ...row,
    id: row.id || `pos-${employeeId}-${index}`,
    designationId: row.designationId ?? "",
    departmentId: row.departmentId ?? "",
    reportingManagerId: row.reportingManagerId ?? "",
    isCurrentPosition: Boolean(row.isCurrentPosition || row.to === "Present"),
    to: row.isCurrentPosition || row.to === "Present" ? "Present" : row.to ?? "",
  }));
}

export function PositionHistory({ employee, showAddButton = true }: Props) {
  const dispatch = useDispatch<AppDispatch>();
  const invalidateProfile = useInvalidateEmployeeProfile();
  const { handleAdminSave, handleToggleEditAccess } = useAdminSync();
  const designationOptions = useMasterOptions("Designation");
  const departmentOptions = useMasterOptions("Department");
  const { data: managerOptions = [], isLoading: managersLoading } = useEmployeeDropdown(
    employee.id,
  );

  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [rows, setRows] = useState<PositionHistoryEntry[]>(() =>
    normalizeRows(employee.positionHistory || [], employee.id),
  );
  const [rowErrors, setRowErrors] = useState<Record<number, PositionRowFieldErrors>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [delIdx, setDelIdx] = useState<number | null>(null);

  const baseline = useMemo(
    () => normalizeRows(employee.positionHistory || [], employee.id),
    [employee.positionHistory, employee.id],
  );

  useEffect(() => {
    if (!isEditing) {
      setRows(baseline);
      setRowErrors({});
      setFormError(null);
    }
  }, [baseline, isEditing]);

  const update = (index: number, patch: Partial<PositionHistoryEntry>) =>
    setRows((list) => list.map((row, idx) => (idx === index ? { ...row, ...patch } : row)));

  const handleSave = async () => {
    if (isSaving) return;

    const validation = validatePositionHistoryClient(rows, employee.id);
    if (validation.message || Object.keys(validation.rowErrors).length) {
      setRowErrors(validation.rowErrors);
      setFormError(validation.message ?? "Please correct the highlighted fields.");
      return;
    }

    setRowErrors({});
    setFormError(null);
    setIsSaving(true);
    try {
      const ok = await handleAdminSave("Position History", employee, {
        ...employee,
        positionHistory: rows,
      });
      if (ok) setIsEditing(false);
    } finally {
      setIsSaving(false);
    }
  };

  const addRow = () => {
    setRows((list) => [...list, emptyPosition()]);
    setIsEditing(true);
  };

  const startAdding = () => {
    if (!isEditing) {
      setRows([...baseline, emptyPosition()]);
      setIsEditing(true);
    } else {
      addRow();
    }
  };

  const startEdit = () => {
    setRows([...baseline]);
    setRowErrors({});
    setFormError(null);
    setIsEditing(true);
  };

  const handleCancel = () => {
    setRows(baseline);
    setRowErrors({});
    setFormError(null);
    setIsEditing(false);
  };

  const confirmDelete = async () => {
    if (delIdx === null) return;
    const index = delIdx;
    const row = rows[index];
    setDelIdx(null);

    const dropFromState = () => {
      setRows((list) => list.filter((_, i) => i !== index));
    };

    if (isPersistedPositionId(row.id)) {
      setIsSaving(true);
      try {
        const patch = await deleteAdminPositionHistory(employee.id, row.id);
        const merged: Employee = { ...employee, ...patch, id: employee.id };
        cacheEmployeeInRedux(dispatch, merged);
        invalidateProfile("admin", employee.id, merged);
        dropFromState();
        dispatch(
          addNotification({
            type: "success",
            message: "Position removed successfully.",
          }),
        );
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "Could not remove position history.";
        dispatch(addNotification({ type: "error", message }));
      } finally {
        setIsSaving(false);
      }
      return;
    }

    dropFromState();
  };

  const displayRows = isEditing ? rows : baseline;
  const managerPlaceholder = managersLoading ? "Loading managers…" : "Search Manager...";

  return (
    <div className="space-y-5 pb-24">
      <div>
        <h2 className="text-lg font-bold text-foreground">Position History</h2>
        <p className="text-sm text-muted-foreground mt-1">
          Career progression within the organization
        </p>
      </div>

      <EditableSectionCard
        title="Position History"
        icon={Briefcase}
        sectionId="position-history"
        canEmployeeEdit={employee.editableSections?.includes("position-history")}
        onToggleEmployeeEdit={(v) => handleToggleEditAccess(employee, "position-history", v)}
        requestStatus={employee.editRequestStatus}
        isEditing={isEditing}
        onEdit={baseline.length ? startEdit : undefined}
        onCancel={handleCancel}
        onSave={handleSave}
        saveDisabled={isSaving}
        editLabel={baseline.length ? "Edit" : "Add New"}
        headerExtra={
          showAddButton ? (
            <button
              type="button"
              onClick={startAdding}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border text-xs font-bold hover:bg-secondary transition-colors"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Position
            </button>
          ) : null
        }
      >
        {formError ? <p className="hrms-field-error text-sm mb-3">{formError}</p> : null}

        {!displayRows.length ? (
          <EmptyStateCard
            icon={Briefcase}
            title="No position history on file"
            description={
              showAddButton
                ? "Use Add Position to record internal role changes."
                : "No position history recorded yet."
            }
          />
        ) : (
          <div className="space-y-4">
            {displayRows.map((pos, index) => {
              const errors = rowErrors[index];
              const managerLabel =
                managerOptions.find((o) => o.value === pos.reportingManagerId)?.label ??
                pos.reportingTo;

              return (
                <EditableFormCard
                  key={pos.id}
                  showDelete={isEditing}
                  onDelete={() => setDelIdx(index)}
                >
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <ProfileInfoField
                      label="Designation"
                      value={
                        isEditing
                          ? pos.designationId || ""
                          : pos.title ||
                            designationOptions.find((o) => o.value === pos.designationId)?.label ||
                            ""
                      }
                      editing={isEditing}
                      onChange={(v) =>
                        update(index, {
                          designationId: v,
                          title:
                            designationOptions.find((o) => o.value === v)?.label ?? "",
                        })
                      }
                      options={designationOptions}
                      error={errors?.designationId}
                    />
                    <ProfileInfoField
                      label="Department"
                      value={
                        isEditing
                          ? pos.departmentId || ""
                          : pos.department ||
                            departmentOptions.find((o) => o.value === pos.departmentId)?.label ||
                            ""
                      }
                      editing={isEditing}
                      onChange={(v) =>
                        update(index, {
                          departmentId: v,
                          department:
                            departmentOptions.find((o) => o.value === v)?.label ?? "",
                        })
                      }
                      options={departmentOptions}
                      error={errors?.departmentId}
                    />
                    <ProfileInfoField
                      label="From Date"
                      value={pos.from}
                      editing={isEditing}
                      onChange={(v) => update(index, { from: v })}
                      type="date"
                      error={errors?.from}
                    />
                    <ProfileInfoField
                      label="To Date"
                      value={pos.isCurrentPosition || pos.to === "Present" ? "" : pos.to}
                      editing={isEditing && !pos.isCurrentPosition}
                      readOnly={Boolean(pos.isCurrentPosition)}
                      onChange={(v) => update(index, { to: v, isCurrentPosition: false })}
                      type="date"
                      error={errors?.to}
                    />
                    <div className="md:col-span-2 space-y-1.5">
                      <span className="block text-[11px] font-semibold text-muted-foreground tracking-wide">
                        Reporting Manager
                      </span>
                      {isEditing ? (
                        <>
                          <SearchableSelect
                            value={pos.reportingManagerId || ""}
                            onChange={(v) => {
                              const label =
                                managerOptions.find((o) => o.value === v)?.label ?? "";
                              update(index, {
                                reportingManagerId: v,
                                reportingTo: label.split(" (")[0] ?? label,
                              });
                            }}
                            options={managerOptions}
                            placeholder={managerPlaceholder}
                            searchable
                          />
                          {errors?.reportingManagerId ? (
                            <p className="hrms-field-error text-xs">
                              {errors.reportingManagerId}
                            </p>
                          ) : null}
                        </>
                      ) : (
                        <div className="w-full rounded-lg border border-border bg-secondary/30 px-3 py-2 text-sm font-semibold text-foreground min-h-10 flex items-center shadow-sm">
                          {managerLabel || "—"}
                        </div>
                      )}
                    </div>
                    <label className="md:col-span-2 flex items-center gap-2 text-sm font-medium cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(pos.isCurrentPosition || pos.to === "Present")}
                        disabled={!isEditing}
                        onChange={() => {
                          if (!isEditing) return;
                          const isCur = pos.isCurrentPosition || pos.to === "Present";
                          if (isCur) {
                            update(index, { isCurrentPosition: false, to: "" });
                          } else {
                            setRows((list) =>
                              list.map((row, i) => ({
                                ...row,
                                isCurrentPosition: i === index,
                                to: i === index ? "Present" : row.to === "Present" ? "" : row.to,
                              })),
                            );
                          }
                        }}
                        className="h-4 w-4 rounded border-border text-primary-600"
                      />
                      Current position
                    </label>
                  </div>
                </EditableFormCard>
              );
            })}
          </div>
        )}
      </EditableSectionCard>

      <ConfirmationDialog
        open={delIdx !== null}
        onOpenChange={(open) => {
          if (!open) setDelIdx(null);
        }}
        title="Remove position?"
        description="This position will be permanently deleted from the database."
        confirmLabel="Remove"
        onConfirm={confirmDelete}
        destructive
      />
    </div>
  );
}
