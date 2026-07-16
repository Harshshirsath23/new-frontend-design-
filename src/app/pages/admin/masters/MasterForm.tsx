import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { useQueries } from "@tanstack/react-query";
import { useForm, Controller, useWatch } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "../../../components/ui/button";
import { Checkbox } from "../../../components/ui/checkbox";
import { Input } from "../../../components/ui/input";
import { Label } from "../../../components/ui/label";
import { Switch } from "../../../components/ui/switch";
import { Textarea } from "../../../components/ui/textarea";
import { InlineSearchSelect } from "../../../components/ui/InlineSearchSelect";
import { getMasterListAll } from "../../../modules/masters/api";
import type { MasterConfig, MasterFieldConfig, MasterListQuery, MasterRecord } from "../../../modules/masters/types";
import { toast } from "../../../../hooks/useToast";

type FormValues = Record<string, unknown>;

function MultiSelectOptions({
  options,
  selected,
  disabled,
  onChange,
}: {
  options: Array<{ value: string; label: string }>;
  selected: string[];
  disabled?: boolean;
  onChange: (next: string[]) => void;
}) {
  const [filter, setFilter] = useState("");
  const filtered = useMemo(() => {
    const q = filter.trim().toLowerCase();
    if (!q) return options;
    return options.filter((opt) => opt.label.toLowerCase().includes(q));
  }, [filter, options]);

  return (
    <div className={`space-y-2 ${disabled ? "opacity-50" : ""}`}>
      {options.length > 6 ? (
        <>
          <Input
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Search options…"
            disabled={disabled}
            className="h-8"
          />
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-7 px-2 text-xs"
              disabled={disabled}
              onClick={() => onChange(options.map((opt) => opt.value))}
            >
              Select all
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-7 px-2 text-xs"
              disabled={disabled}
              onClick={() => onChange([])}
            >
              Clear
            </Button>
            <span className="self-center text-xs text-muted-foreground">{selected.length} selected</span>
          </div>
        </>
      ) : null}
      <div className="max-h-52 space-y-2 overflow-y-auto rounded-lg border border-border p-3">
        {filtered.length === 0 ? (
          <p className="text-sm text-muted-foreground">No options match your search.</p>
        ) : (
          filtered.map((opt) => {
            const checked = selected.includes(opt.value);
            return (
              <label key={opt.value} className="flex items-center gap-2 text-sm">
                <Checkbox
                  checked={checked}
                  disabled={disabled}
                  onCheckedChange={(next) => {
                    const nextSelected = next
                      ? [...selected, opt.value]
                      : selected.filter((v) => v !== opt.value);
                    onChange(nextSelected);
                  }}
                />
                <span>{opt.label}</span>
              </label>
            );
          })
        )}
      </div>
    </div>
  );
}

function schemaForFields(fields: MasterFieldConfig[]) {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const field of fields) {
    if (field.readOnly) continue;
    if (field.type === "boolean" || field.type === "checkbox") {
      shape[field.key] = z.boolean().optional();
      continue;
    }
    if (field.type === "multiselect") {
      shape[field.key] = z.array(z.string()).optional();
      continue;
    }
    if (field.type === "number") {
      let base = z.coerce.number();
      if (field.min !== undefined) base = base.min(field.min);
      if (field.max !== undefined) base = base.max(field.max);
      shape[field.key] = z.preprocess(
        (value) => (value === "" || value === null ? undefined : value),
        field.required ? base : base.optional(),
      );
      continue;
    }
    const str = z.string().trim();
    shape[field.key] = field.required
      ? z.preprocess((value) => value ?? "", str.min(1, `${field.label} is required`))
      : z.preprocess(
          (value) => (value === null || value === undefined || value === "" ? undefined : value),
          str.optional(),
        );
  }
  return z.object(shape);
}

function getLabel(rec: MasterRecord, labelKey?: string) {
  if (labelKey && rec[labelKey]) return String(rec[labelKey]);
  return String(rec.label ?? rec.name ?? rec.code ?? rec.id);
}

function isFieldDisabled(field: MasterFieldConfig, values: FormValues) {
  if (field.key === "state_id" && !values.country_id) return true;
  if (field.key === "city_id" && !values.state_id) return true;
  if (!field.disabledWhen) return false;
  const current = values[field.disabledWhen.field];
  if (field.disabledWhen.equals !== undefined) return current === field.disabledWhen.equals;
  if (field.disabledWhen.notEquals !== undefined) return current !== field.disabledWhen.notEquals;
  return false;
}

function buildRelationListQuery(field: MasterFieldConfig, values: FormValues): MasterListQuery {
  const query: MasterListQuery = { is_active: "true", ...field.relationQuery };
  if (field.key === "state_id" && values.country_id) {
    query.country = String(values.country_id);
  }
  if (field.key === "city_id" && values.state_id) {
    query.state = String(values.state_id);
  }
  return query;
}

function isRelationQueryEnabled(field: MasterFieldConfig, values: FormValues) {
  if (field.key === "state_id") return Boolean(values.country_id);
  if (field.key === "city_id") return Boolean(values.state_id);
  return true;
}

function isFieldHidden(field: MasterFieldConfig, values: FormValues) {
  if (!field.hiddenWhen) return false;
  const current = values[field.hiddenWhen.field];
  if (field.hiddenWhen.equals !== undefined) return current === field.hiddenWhen.equals;
  if (field.hiddenWhen.notEquals !== undefined) return current !== field.hiddenWhen.notEquals;
  return false;
}

function buildDefaultValues(
  fields: MasterFieldConfig[],
  configDefaults: Record<string, unknown> | undefined,
  initialData: MasterRecord | null | undefined,
  mode: "create" | "edit",
) {
  const out: FormValues = { ...configDefaults };
  for (const field of fields) {
    if (field.readOnly && mode !== "edit") continue;
    const fromRecord = initialData?.[field.key];
    if (fromRecord !== undefined && fromRecord !== null) {
      if (field.type === "multiselect") {
        out[field.key] = Array.isArray(fromRecord) ? fromRecord.map(String) : [];
      } else if (field.type === "boolean" || field.type === "checkbox") {
        out[field.key] = Boolean(fromRecord);
      } else {
        out[field.key] = String(fromRecord);
      }
      continue;
    }
    const rule = initialData?.rule as Record<string, unknown> | undefined;
    if (mode === "edit" && rule && field.readOnly) {
      const fromRule = rule[field.key];
      if (fromRule !== undefined && fromRule !== null) {
        out[field.key] = String(fromRule).toUpperCase();
        continue;
      }
    }
    if (out[field.key] !== undefined) continue;
    if (field.type === "boolean" || field.type === "checkbox") {
      out[field.key] = field.defaultValue ?? field.key === "is_active";
    } else if (field.type === "multiselect") {
      out[field.key] = field.defaultValue ?? [];
    } else if (field.type === "select") {
      out[field.key] = field.defaultValue ?? undefined;
    } else if (field.type === "number") {
      out[field.key] = field.defaultValue ?? "";
    } else {
      out[field.key] = field.defaultValue ?? "";
    }
  }
  return out;
}

export function MasterForm({
  config,
  mode,
  initialData,
  onSubmit,
  onCancel,
  isSubmitting,
}: {
  config: MasterConfig;
  mode: "create" | "edit";
  initialData?: MasterRecord | null;
  onSubmit: (values: FormValues) => void;
  onCancel: () => void;
  isSubmitting?: boolean;
}) {
  const fields = useMemo(
    () => (config.formFields ?? []).filter((field) => !field.readOnly || mode === "edit"),
    [config.formFields, mode],
  );

  const schema = useMemo(
    () => config.validationSchema ?? schemaForFields(fields),
    [config.validationSchema, fields],
  );

  const defaults = useMemo(
    () => buildDefaultValues(config.formFields ?? [], config.defaultValues, initialData, mode),
    [config.formFields, config.defaultValues, initialData, mode],
  );

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: defaults,
  });

  const watchedValues = useWatch({ control: form.control }) as FormValues;
  const previousCountryId = useRef<unknown>(watchedValues?.country_id);
  const previousStateId = useRef<unknown>(watchedValues?.state_id);

  useEffect(() => {
    form.reset(defaults);
  }, [defaults, form, mode, initialData?.id]);

  useEffect(() => {
    if (
      previousCountryId.current !== undefined &&
      previousCountryId.current !== watchedValues?.country_id
    ) {
      if (fields.some((field) => field.key === "state_id")) {
        form.setValue("state_id", "", { shouldValidate: false });
      }
      if (fields.some((field) => field.key === "city_id")) {
        form.setValue("city_id", "", { shouldValidate: false });
      }
    }
    if (
      previousStateId.current !== undefined &&
      previousStateId.current !== watchedValues?.state_id
    ) {
      if (fields.some((field) => field.key === "city_id")) {
        form.setValue("city_id", "", { shouldValidate: false });
      }
    }
    previousCountryId.current = watchedValues?.country_id;
    previousStateId.current = watchedValues?.state_id;
  }, [fields, form, watchedValues?.country_id, watchedValues?.state_id]);

  useEffect(() => {
    if (!config.formBehaviors?.length) return;
    for (const rule of config.formBehaviors) {
      if (watchedValues?.[rule.when.field] !== rule.when.equals || !rule.set) continue;
      Object.entries(rule.set).forEach(([key, value]) => {
        if (form.getValues(key) !== value) {
          form.setValue(key, value, { shouldValidate: true });
        }
      });
    }
  }, [config.formBehaviors, form, watchedValues]);

  const relationFields = fields.filter((f) => f.relationMaster && f.type !== "multiselect");
  const multiselectRelationFields = fields.filter((f) => f.relationMaster && f.type === "multiselect");

  const relationQueries = useQueries({
    queries: [...relationFields, ...multiselectRelationFields].map((f) => {
      const listQuery = buildRelationListQuery(f, watchedValues ?? {});
      return {
        queryKey: ["masters", "options", f.relationMaster, f.relationQuery, listQuery],
        queryFn: () => getMasterListAll(String(f.relationMaster), listQuery),
        enabled: isRelationQueryEnabled(f, watchedValues ?? {}),
      };
    }),
  });

  const relationOptionsByKey = useMemo(() => {
    const allRelationFields = [...relationFields, ...multiselectRelationFields];
    const map: Record<string, MasterRecord[]> = {};
    allRelationFields.forEach((f, i) => {
      map[f.key] = relationQueries[i]?.data?.results ?? [];
    });
    return map;
  }, [relationFields, multiselectRelationFields, relationQueries]);

  useEffect(() => {
    for (const field of fields) {
      if (!field.relationValueKey || !field.derivedFromField) continue;
      const sourceId = watchedValues?.[field.derivedFromField];
      if (!sourceId) {
        form.setValue(field.key, "", { shouldValidate: false });
        continue;
      }
      const options = relationOptionsByKey[field.derivedFromField] ?? [];
      const selected = options.find((r) => String(r.id) === String(sourceId));
      if (!selected) continue;
      const raw = selected[field.relationValueKey];
      if (raw !== undefined && raw !== null) {
        const next = String(raw).toUpperCase();
        if (form.getValues(field.key) !== next) {
          form.setValue(field.key, next, { shouldValidate: false });
        }
      }
    }
  }, [fields, form, relationOptionsByKey, watchedValues]);

  const sections = useMemo(() => {
    const grouped = new Map<string, MasterFieldConfig[]>();
    for (const field of fields) {
      if (isFieldHidden(field, watchedValues ?? {})) continue;
      const section = field.section ?? "";
      if (!grouped.has(section)) grouped.set(section, []);
      grouped.get(section)!.push(field);
    }
    return Array.from(grouped.entries());
  }, [fields, watchedValues]);

  const renderField = (field: MasterFieldConfig) => {
    const err = form.formState.errors[field.key]?.message;
    const disabled = isFieldDisabled(field, watchedValues ?? {});

    return (
      <div key={field.key} className={field.type === "textarea" ? "sm:col-span-2 space-y-1.5" : "space-y-1.5"}>
        <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          {field.label}{field.required ? " *" : ""}
        </Label>

        {field.type === "checkbox" ? (
          <Controller
            control={form.control}
            name={field.key}
            render={({ field: ctrl }) => (
              <label className="flex h-9 items-center gap-2 rounded-lg border border-border px-3 cursor-pointer">
                <Checkbox
                  checked={Boolean(ctrl.value)}
                  onCheckedChange={(next) => ctrl.onChange(Boolean(next))}
                  disabled={disabled}
                />
                <span className="text-sm text-foreground">
                  {ctrl.value ? "Yes" : "No"}
                </span>
              </label>
            )}
          />
        ) : field.type === "boolean" ? (
          <Controller
            control={form.control}
            name={field.key}
            render={({ field: ctrl }) => (
              <div className="flex h-9 items-center justify-between rounded-lg border border-border px-3">
                <span className="text-sm text-foreground">{ctrl.value ? "Enabled" : "Disabled"}</span>
                <Switch checked={Boolean(ctrl.value)} onCheckedChange={ctrl.onChange} disabled={disabled} />
              </div>
            )}
          />
        ) : field.type === "textarea" ? (
          <Controller
            control={form.control}
            name={field.key}
            render={({ field: ctrl }) => (
              <Textarea
                value={String(ctrl.value ?? "")}
                onChange={ctrl.onChange}
                onBlur={ctrl.onBlur}
                name={ctrl.name}
                placeholder={field.placeholder}
                disabled={disabled}
              />
            )}
          />
        ) : field.type === "date" || field.type === "time" ? (
          <Controller
            control={form.control}
            name={field.key}
            render={({ field: ctrl }) => (
              <Input
                type={field.type}
                value={String(ctrl.value ?? "")}
                onChange={ctrl.onChange}
                onBlur={ctrl.onBlur}
                name={ctrl.name}
                disabled={disabled || field.readOnly}
              />
            )}
          />
        ) : field.type === "multiselect" ? (
          <Controller
            control={form.control}
            name={field.key}
            render={({ field: ctrl }) => {
              const selected = Array.isArray(ctrl.value) ? (ctrl.value as string[]) : [];
              const options =
                field.options ??
                relationOptionsByKey[field.key]?.map((r) => ({
                  value: String(r.id),
                  label: getLabel(r, field.relationLabelKey),
                })) ??
                [];

              return (
                <MultiSelectOptions
                  options={options}
                  selected={selected}
                  disabled={disabled}
                  onChange={ctrl.onChange}
                />
              );
            }}
          />
        ) : field.type === "select" ? (
          <Controller
            control={form.control}
            name={field.key}
            render={({ field: ctrl }) => {
              const options =
                field.options ??
                relationOptionsByKey[field.key]?.map((r) => ({
                  value: String(r.id),
                  label: getLabel(r, field.relationLabelKey),
                })) ??
                [];

              return (
                <InlineSearchSelect
                  value={ctrl.value ? String(ctrl.value) : ""}
                  onChange={ctrl.onChange}
                  options={options}
                  placeholder={`Select ${field.label}`}
                  disabled={disabled || field.readOnly}
                  searchable={Boolean(field.relationMaster) || options.length > 5}
                  buttonClassName="h-10"
                />
              );
            }}
          />
        ) : field.type === "color" ? (
          <Controller
            control={form.control}
            name={field.key}
            render={({ field: ctrl }) => (
              <Input
                type="color"
                value={String(ctrl.value ?? "#000000")}
                onChange={ctrl.onChange}
                onBlur={ctrl.onBlur}
                name={ctrl.name}
                disabled={disabled || field.readOnly}
              />
            )}
          />
        ) : (
          <Controller
            control={form.control}
            name={field.key}
            render={({ field: ctrl }) => (
              <Input
                type={field.type === "number" ? "number" : "text"}
                value={String(ctrl.value ?? "")}
                onChange={(event) => {
                  const nextValue = field.key === "code" ? event.target.value.toUpperCase() : event.target.value;
                  ctrl.onChange(nextValue);
                }}
                onBlur={ctrl.onBlur}
                name={ctrl.name}
                placeholder={field.placeholder}
                readOnly={field.readOnly}
                disabled={disabled}
              />
            )}
          />
        )}

        {err && <p className="text-xs text-destructive">{String(err)}</p>}
      </div>
    );
  };

  return (
    <form
      onSubmit={form.handleSubmit(
        (vals) => onSubmit(vals),
        (errors) => {
          const first = Object.values(errors)[0];
          const message =
            (first?.message as string | undefined) ??
            "Please fix the highlighted fields before saving.";
          toast.error("Could not save", message);
        },
      )}
      className="flex min-h-0 flex-1 flex-col"
    >
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto pb-2 pr-1">
        {sections.map(([section, sectionFields]) => (
          <Fragment key={section || "default"}>
            {section ? (
              <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">{section}</p>
            ) : null}
            <div className="grid gap-3 sm:grid-cols-2">{sectionFields.map(renderField)}</div>
          </Fragment>
        ))}
      </div>

      <div className="mt-3 flex shrink-0 items-center justify-end gap-2 border-t border-border bg-background pt-3">
        <Button type="button" variant="outline" onClick={onCancel}>Cancel</Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Saving..." : mode === "create" ? "Create" : "Update"}
        </Button>
      </div>
    </form>
  );
}
