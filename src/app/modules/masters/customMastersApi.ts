/**
 * Custom Masters API — admin-defined Definition + Values.
 * Additive; does not replace predefined masters in MASTER_ENDPOINTS.
 */

import api, { unwrap } from "../../../api/client";

export type CustomMasterModule =
  | "employee"
  | "attendance"
  | "leave"
  | "payroll"
  | "organization"
  | "recruitment"
  | "documents";

export type CustomMasterSection =
  | "profile-personal"
  | "profile-address"
  | "profile-work"
  | "profile-family"
  | "profile-education"
  | "profile-bank"
  | "profile-documents"
  | "profile-languages"
  | "profile-medical"
  | "general";

export interface CustomMasterCatalogModule {
  value: CustomMasterModule;
  label: string;
  sections: {
    value: CustomMasterSection;
    label: string;
    subsections: { value: string; label: string }[];
  }[];
}

export interface CustomMasterValue {
  id: string;
  definition?: string;
  code: string;
  label: string;
  sort_order: number;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface CustomMasterDefinition {
  id: string;
  name: string;
  code: string;
  description?: string | null;
  module: CustomMasterModule;
  module_label?: string;
  section: CustomMasterSection;
  section_label?: string;
  subsection?: string;
  subsection_label?: string;
  field_key: string;
  sort_order: number;
  is_active: boolean;
  values_count?: number;
  values?: CustomMasterValue[];
  created_at?: string;
  updated_at?: string;
}

export interface SectionCustomMaster {
  id: string;
  name: string;
  code: string;
  field_key: string;
  description?: string | null;
  sort_order: number;
  subsection?: string;
  values: { id: string; code: string; label: string; sort_order: number }[];
}

export interface EmployeeCustomFieldValue {
  id: string;
  employee: string;
  definition_id: string;
  field_key: string;
  definition_name: string;
  value_id?: string | null;
  value_label?: string | null;
  value_code?: string | null;
  text_value?: string | null;
  context_key: string;
  is_active: boolean;
}

export interface EmployeeCustomFieldUpsert {
  definition_id: string;
  value_id?: string | null;
  text_value?: string | null;
  context_key?: string;
}

function unwrapList<T>(payload: unknown): T[] {
  if (Array.isArray(payload)) return payload as T[];
  if (payload && typeof payload === "object") {
    const obj = payload as Record<string, unknown>;
    if (Array.isArray(obj.results)) return obj.results as T[];
    if (Array.isArray(obj.data)) return obj.data as T[];
    if (obj.data && typeof obj.data === "object") {
      const inner = obj.data as Record<string, unknown>;
      if (Array.isArray(inner.results)) return inner.results as T[];
      if (Array.isArray(inner.data)) return inner.data as T[];
    }
  }
  return [];
}

export const customMastersApi = {
  async getCatalog(): Promise<{ modules: CustomMasterCatalogModule[] }> {
    const response = await api.get("/masters/custom/catalog/");
    const data = unwrap<{ modules?: CustomMasterCatalogModule[] } | CustomMasterCatalogModule[]>(
      response,
    );
    if (Array.isArray(data)) {
      return { modules: data };
    }
    if (data && typeof data === "object" && Array.isArray(data.modules)) {
      return { modules: data.modules };
    }
    // Nested StandardResponse edge cases
    const raw = response?.data as Record<string, unknown> | undefined;
    const inner = (raw?.data ?? raw) as Record<string, unknown> | undefined;
    if (inner && Array.isArray(inner.modules)) {
      return { modules: inner.modules as CustomMasterCatalogModule[] };
    }
    return { modules: [] };
  },

  async listDefinitions(params?: {
    module?: string;
    section?: string;
    include_inactive?: boolean;
    search?: string;
  }): Promise<CustomMasterDefinition[]> {
    const response = await api.get("/masters/custom/definitions/", {
      params: {
        ...params,
        include_inactive: params?.include_inactive ? "true" : undefined,
        page_size: 200,
      },
    });
    const body = response.data;
    if (body?.success && body.data) {
      return unwrapList<CustomMasterDefinition>(body.data);
    }
    return unwrapList<CustomMasterDefinition>(body);
  },

  async getDefinition(id: string): Promise<CustomMasterDefinition> {
    const response = await api.get(`/masters/custom/definitions/${id}/`);
    return unwrap<CustomMasterDefinition>(response);
  },

  async createDefinition(
    payload: Partial<CustomMasterDefinition> & {
      name: string;
      code: string;
      module: string;
      section: string;
      field_key: string;
    },
  ): Promise<CustomMasterDefinition> {
    const response = await api.post("/masters/custom/definitions/", payload);
    return unwrap<CustomMasterDefinition>(response);
  },

  async updateDefinition(
    id: string,
    payload: Partial<CustomMasterDefinition>,
  ): Promise<CustomMasterDefinition> {
    const response = await api.patch(`/masters/custom/definitions/${id}/`, payload);
    return unwrap<CustomMasterDefinition>(response);
  },

  async deleteDefinition(id: string): Promise<void> {
    await api.delete(`/masters/custom/definitions/${id}/`);
  },

  async listValues(definitionId: string, includeInactive = false): Promise<CustomMasterValue[]> {
    const response = await api.get("/masters/custom/values/", {
      params: {
        definition_id: definitionId,
        include_inactive: includeInactive ? "true" : undefined,
        page_size: 200,
      },
    });
    const body = response.data;
    if (body?.success && body.data) {
      return unwrapList<CustomMasterValue>(body.data);
    }
    return unwrapList<CustomMasterValue>(body);
  },

  async createValue(
    definitionId: string,
    payload: { code: string; label: string; sort_order?: number; is_active?: boolean },
  ): Promise<CustomMasterValue> {
    const response = await api.post("/masters/custom/values/", {
      ...payload,
      definition: definitionId,
    });
    return unwrap<CustomMasterValue>(response);
  },

  async updateValue(
    id: string,
    payload: Partial<CustomMasterValue>,
  ): Promise<CustomMasterValue> {
    const response = await api.patch(`/masters/custom/values/${id}/`, payload);
    return unwrap<CustomMasterValue>(response);
  },

  async deleteValue(id: string): Promise<void> {
    await api.delete(`/masters/custom/values/${id}/`);
  },

  async getForSection(module: string, section: string): Promise<SectionCustomMaster[]> {
    const response = await api.get("/masters/custom/for-section/", {
      params: { module, section },
    });
    const data = unwrap<SectionCustomMaster[] | { results?: SectionCustomMaster[] }>(response);
    const list = Array.isArray(data)
      ? data
      : Array.isArray((data as any)?.results)
        ? (data as any).results
        : [];
    // Ensure each definition always has a values array for dropdowns
    return list.map((def: SectionCustomMaster) => ({
      ...def,
      values: Array.isArray(def.values) ? def.values : [],
    }));
  },

  async getEmployeeCustomFields(
    employeeId: string,
    params?: { module?: string; section?: string },
  ): Promise<EmployeeCustomFieldValue[]> {
    const response = await api.get(`/admin/employees/${employeeId}/custom-fields/`, {
      params,
    });
    return unwrap<EmployeeCustomFieldValue[]>(response);
  },

  async saveEmployeeCustomFields(
    employeeId: string,
    values: EmployeeCustomFieldUpsert[],
  ): Promise<EmployeeCustomFieldValue[]> {
    const response = await api.put(`/admin/employees/${employeeId}/custom-fields/`, {
      values,
    });
    return unwrap<EmployeeCustomFieldValue[]>(response);
  },
};

export default customMastersApi;
