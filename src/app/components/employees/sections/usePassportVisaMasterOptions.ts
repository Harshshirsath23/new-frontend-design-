import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import api from "../../../../api/client";

export type PassportVisaMasterResource =
  | "passport-categories"
  | "passport-statuses"
  | "visa-types"
  | "visa-statuses";

export type MasterOption = { value: string; label: string };

const EMPLOYEE_CHOICE_PATHS: Record<PassportVisaMasterResource, string> = {
  "passport-categories": "/employee/passport-visa/choices/categories/",
  "passport-statuses": "/employee/passport-visa/choices/passport-statuses/",
  "visa-types": "/employee/passport-visa/choices/visa-types/",
  "visa-statuses": "/employee/passport-visa/choices/visa-statuses/",
};

function extractMasterRows(payload: unknown): Record<string, unknown>[] {
  if (Array.isArray(payload)) return payload as Record<string, unknown>[];
  if (!payload || typeof payload !== "object") return [];
  const obj = payload as Record<string, unknown>;
  if (Array.isArray(obj.results)) return obj.results as Record<string, unknown>[];
  if (obj.data && typeof obj.data === "object") {
    const inner = obj.data as Record<string, unknown>;
    if (Array.isArray(inner.results)) return inner.results as Record<string, unknown>[];
    if (Array.isArray(inner)) return inner as Record<string, unknown>[];
  }
  return [];
}

function mapRowsToOptions(rows: Record<string, unknown>[]): MasterOption[] {
  return rows
    .map((item) => {
      const id = String(item.id ?? "");
      const code = String(item.code ?? "");
      const label = String(item.label ?? item.name ?? item.title ?? code ?? id);
      return { value: id || code || label, label };
    })
    .filter((row) => row.label.trim());
}

/** Load passport/visa masters from the real passport/visa master APIs. */
async function fetchPassportVisaMasterOptions(
  resource: PassportVisaMasterResource,
): Promise<MasterOption[]> {
  const attempts: Array<{ url: string; params?: Record<string, string | number> }> = [
    { url: `/masters/passport-visa/${resource}/dropdown/`, params: { limit: 200 } },
    {
      url: `/masters/passport-visa/${resource}/`,
      params: { is_active: "true", page: 1, page_size: 200 },
    },
    {
      url: EMPLOYEE_CHOICE_PATHS[resource],
      params: { is_active: "true", page: 1, page_size: 200 },
    },
  ];

  for (const { url, params } of attempts) {
    try {
      const res = await api.get(url, { params });
      const options = mapRowsToOptions(extractMasterRows(res.data));
      if (options.length) return options;
    } catch {
      /* try next path */
    }
  }

  return [];
}

export function usePassportVisaMasterOptions(resource: PassportVisaMasterResource) {
  const query = useQuery({
    queryKey: ["passport-visa-master", resource],
    queryFn: () => fetchPassportVisaMasterOptions(resource),
    staleTime: 5 * 60 * 1000,
  });

  const options = useMemo(() => query.data ?? [], [query.data]);

  return { options, isLoading: query.isLoading, isError: query.isError };
}
