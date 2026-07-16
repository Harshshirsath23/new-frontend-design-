import { useCallback, useEffect, useRef, useState } from "react";
import {
  customMastersApi,
  type EmployeeCustomFieldUpsert,
  type EmployeeCustomFieldValue,
  type SectionCustomMaster,
} from "../modules/masters/customMastersApi";

/**
 * Loads custom master definitions for a module+section and (optionally)
 * the employee's saved values for those fields.
 */
export function useCustomMastersForSection(options: {
  module: string;
  section: string;
  employeeId?: string | null;
  enabled?: boolean;
}) {
  const { module, section, employeeId, enabled = true } = options;
  const [definitions, setDefinitions] = useState<SectionCustomMaster[]>([]);
  const [savedValues, setSavedValues] = useState<EmployeeCustomFieldValue[]>([]);
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const draftRef = useRef(draft);
  draftRef.current = draft;
  const definitionsRef = useRef(definitions);
  definitionsRef.current = definitions;

  const draftKey = (definitionId: string, contextKey = "") =>
    `${definitionId}::${contextKey || ""}`;

  const reload = useCallback(async () => {
    if (!enabled || !module || !section) return;
    setLoading(true);
    setError(null);
    try {
      const defs = await customMastersApi.getForSection(module, section);
      setDefinitions(defs);

      let saved: EmployeeCustomFieldValue[] = [];
      if (employeeId) {
        saved = await customMastersApi.getEmployeeCustomFields(employeeId, {
          module,
          section,
        });
        setSavedValues(saved);
      } else {
        setSavedValues([]);
      }

      const nextDraft: Record<string, string> = {};
      for (const def of defs) {
        nextDraft[draftKey(def.id, "")] = "";
      }
      for (const row of saved) {
        nextDraft[draftKey(row.definition_id, row.context_key || "")] =
          row.value_id || "";
      }
      setDraft(nextDraft);
    } catch (err: any) {
      setError(err?.message || "Failed to load custom masters");
      setDefinitions([]);
    } finally {
      setLoading(false);
    }
  }, [enabled, module, section, employeeId]);

  useEffect(() => {
    reload();
  }, [reload]);

  const setFieldValue = (definitionId: string, valueId: string, contextKey = "") => {
    setDraft((prev) => {
      const next = {
        ...prev,
        [draftKey(definitionId, contextKey)]: valueId,
      };
      draftRef.current = next;
      return next;
    });
  };

  const getFieldValue = (definitionId: string, contextKey = "") =>
    draft[draftKey(definitionId, contextKey)] || "";

  const buildUpsertPayload = (contextKey = ""): EmployeeCustomFieldUpsert[] =>
    definitionsRef.current.map((def) => ({
      definition_id: def.id,
      value_id: draftRef.current[draftKey(def.id, contextKey)] || null,
      context_key: contextKey,
    }));

  const save = async (contextKeys: string[] = [""]) => {
    if (!employeeId) return [];
    const payload: EmployeeCustomFieldUpsert[] = [];
    for (const ctx of contextKeys) {
      payload.push(...buildUpsertPayload(ctx));
    }
    const saved = await customMastersApi.saveEmployeeCustomFields(employeeId, payload);
    setSavedValues(saved);
    return saved;
  };

  return {
    definitions,
    savedValues,
    loading,
    error,
    draft,
    setFieldValue,
    getFieldValue,
    save,
    reload,
  };
}
