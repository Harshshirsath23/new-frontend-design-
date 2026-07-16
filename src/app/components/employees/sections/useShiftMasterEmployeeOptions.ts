import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { listAddEmployeeShiftDefinitions } from "@/api/addEmployeeApi";
import type { MasterOptionsResult } from "./useMasterOptions";

/** Shift options from mst_shift_definition for employee admin forms. */
export function useShiftDefinitionOptions(enabled = true): MasterOptionsResult {
  const { data = [], isLoading, isFetching } = useQuery({
    queryKey: ["shift-definition-options"],
    queryFn: () => listAddEmployeeShiftDefinitions(),
    staleTime: 60_000,
    enabled,
  });

  return useMemo(() => {
    const options = data.map((row) => ({
      value: String(row.id),
      label: String(row.label || row.name || row.code),
    }));

    return Object.assign(options, {
      hasMore: false,
      loading: isLoading || isFetching,
      loadingMore: false,
      loadMore: () => undefined,
    }) as MasterOptionsResult;
  }, [data, isFetching, isLoading]);
}

// Backward-compatible alias.
export const useShiftMasterEmployeeOptions = useShiftDefinitionOptions;
