import { useEffect, useMemo, useState } from "react";
import { useMasterList } from "../../../modules/masters/hooks";
import { useInfiniteQuery } from "@tanstack/react-query";
import api, { unwrap } from "@api/client";

const EDU_MASTERS = new Set([
  "Qualification",
  "EducationSpecialization",
  "Institution",
  "University",
  "PassingYear",
]);

export type MasterOption = {
  value: string;
  label: string;
  disabled?: boolean;
  university_id?: string;
  university?: string;
  institution_type?: string;
  state?: string;
  district?: string;
};

export type MasterOptionsResult = MasterOption[] & {
  hasMore: boolean;
  loading: boolean;
  loadingMore: boolean;
  loadMore: () => void;
};

const withMeta = (
  options: MasterOption[],
  meta?: Partial<Omit<MasterOptionsResult, keyof MasterOption[]>>
) => {
  return Object.assign(options, {
    hasMore: false,
    loading: false,
    loadingMore: false,
    loadMore: () => undefined,
    ...meta,
  }) as MasterOptionsResult;
};

function cleanMasterLabel(value: unknown) {
  let label = String(value ?? "").trim();
  while (
    label.length >= 2 &&
    ((label.startsWith('"') && label.endsWith('"')) ||
      (label.startsWith("'") && label.endsWith("'")))
  ) {
    label = label.slice(1, -1).trim();
  }
  return label
    .replace(/^[\s"']+/, "")
    .replace(/[\s"']+(\.)?$/, "$1")
    .trim();
}

function useDebouncedValue(value: string, delay = 250) {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timeout = window.setTimeout(() => setDebounced(value), delay);
    return () => window.clearTimeout(timeout);
  }, [delay, value]);

  return debounced;
}

export function useMasterOptions(
  masterName: string,
  search = "",
  enabled = true,
  extraParams: Record<string, string | number | undefined> = {},
): MasterOptionsResult {
  const debouncedSearch = useDebouncedValue(search);
  const stableExtraParams = useMemo(() => {
    return Object.fromEntries(
      Object.entries(extraParams).filter(([, value]) => value !== undefined && value !== ""),
    );
  }, [JSON.stringify(extraParams)]);
  const query = useMemo(
    () => ({
      is_active: "true" as const,
      page_size: 50,
      ...(debouncedSearch.trim() ? { q: debouncedSearch.trim() } : {}),
      ...stableExtraParams,
    }),
    [debouncedSearch, stableExtraParams],
  );

  // For education-related masters, call the employee education choices endpoints
  if (EDU_MASTERS.has(masterName)) {
    const endpointMap: Record<string, string> = {
      Qualification: "/employee/education/choices/qualifications/",
      EducationSpecialization: "/employee/education/choices/specializations/",
      Institution: "/employee/education/choices/institutions/",
      University: "/employee/education/choices/universities/",
      PassingYear: "/employee/education/choices/passing-years/",
    };

    const url = endpointMap[masterName] ?? "/employee/education/choices/qualifications/";
    const res = useInfiniteQuery({
      queryKey: ["edu-choices", masterName, debouncedSearch, stableExtraParams],
      queryFn: async ({ pageParam }) => {
        const r = await api.get(url, { params: { ...query, page: pageParam } });
        return unwrap<Record<string, unknown>>(r) as unknown as {
          results?: unknown[];
          has_next?: boolean;
          page?: number;
        };
      },
      initialPageParam: 1,
      getNextPageParam: (lastPage) =>
        lastPage.has_next ? Number(lastPage.page ?? 1) + 1 : undefined,
      enabled,
      staleTime: 120_000,
    });

    return useMemo(
      () => {
        const options = (res.data?.pages ?? []).flatMap((page) => page.results ?? []).map((item: any) => {
          const id = String(item.id ?? "");
          const label = cleanMasterLabel(item.label ?? item.name ?? item.title ?? item.code ?? id);
          return {
            value: id,
            label,
            university_id: item.university_id != null ? String(item.university_id) : undefined,
            university: item.university != null ? String(item.university) : undefined,
            institution_type: item.institution_type != null ? String(item.institution_type) : undefined,
            state: item.state != null ? String(item.state) : undefined,
            district: item.district != null ? String(item.district) : undefined,
          };
        });
        return withMeta(options, {
          hasMore: Boolean(res.hasNextPage),
          loading: res.isLoading,
          loadingMore: res.isFetchingNextPage,
          loadMore: () => {
            if (res.hasNextPage && !res.isFetchingNextPage) void res.fetchNextPage();
          },
        });
      },
      [res.data?.pages, res.hasNextPage, res.isFetchingNextPage, res.isLoading, res.fetchNextPage],
    );
  }

  const { data } = useMasterList(masterName, query);

  return useMemo(
    () => withMeta(
      (data?.results ?? []).map((item) => {
        const id = String(item.id ?? "");
        const label = cleanMasterLabel(item.label ?? item.name ?? item.title ?? item.code ?? id);
        return { value: id, label };
      }),
    ),
    [data?.results],
  );
}
