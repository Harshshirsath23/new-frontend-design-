import type { ComponentType } from "react";

type ProfileFieldProps = {
  label: string;
  value: string;
  editing: boolean;
  readOnly?: boolean;
  options?: Array<{ value: string; label: string }>;
  onChange: (value: string) => void;
};

type CustomMastersApi = {
  definitions: Array<{
    id: string;
    name: string;
    subsection?: string;
    values: Array<{ id: string; label: string }>;
  }>;
  getFieldValue: (definitionId: string, contextKey?: string) => string;
  setFieldValue: (definitionId: string, valueId: string, contextKey?: string) => void;
};

/**
 * Renders custom-master dropdowns for an optional subsection filter.
 * ProfileInfoField requires options as { value, label } objects.
 */
export function CustomMasterFieldsBlock({
  custom,
  Field,
  editing,
  readOnly = false,
  contextKey = "",
  subsection,
  onChanged,
}: {
  custom: CustomMastersApi;
  Field: ComponentType<ProfileFieldProps>;
  editing: boolean;
  readOnly?: boolean;
  contextKey?: string;
  /** When set, only show masters mapped to this subsection */
  subsection?: string;
  /** Fired after a value changes (e.g. auto-save for sections without Edit mode) */
  onChanged?: () => void;
}) {
  const definitions = (custom.definitions || []).filter((def) => {
    if (!subsection) return true;
    return (def.subsection || "general") === subsection;
  });

  if (!definitions.length) return null;

  return (
    <>
      {definitions.map((def) => {
        const selectedId = custom.getFieldValue(def.id, contextKey);
        const selectedLabel =
          def.values.find((v) => v.id === selectedId)?.label || "";
        const options = (def.values || []).map((v) => ({
          value: v.label,
          label: v.label,
        }));

        return (
          <Field
            key={`custom-${def.id}-${contextKey}-${subsection || "all"}`}
            label={def.name}
            value={selectedLabel}
            editing={editing}
            readOnly={readOnly}
            options={options}
            onChange={(label) => {
              const match = def.values.find((v) => v.label === label);
              custom.setFieldValue(def.id, match?.id || "", contextKey);
              onChanged?.();
            }}
          />
        );
      })}
    </>
  );
}
