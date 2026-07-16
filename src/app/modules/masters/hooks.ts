import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { actionMaster, createMaster, deleteMaster, getActiveMasterRecords, getMasterList, patchMaster } from "./api";
import type { MasterListQuery, MasterRecord, PaginatedMasterResponse } from "./types";
import { toast } from "../../../hooks/useToast";

/** Masters that use dedicated activate/deactivate sub-actions instead of PATCH is_active */
const ACTION_TOGGLE_MASTERS = new Set(["ShiftMaster"]);

const PASSPORT_VISA_MASTER_MAPPING: Record<string, string> = {
  PassportCategory: "passport-categories",
  PassportStatus: "passport-statuses",
  VisaType: "visa-types",
  VisaStatus: "visa-statuses",
};

function invalidateMasterCaches(qc: any, masterApiName: string) {
  qc.invalidateQueries({ queryKey: ["masters", masterApiName] });
  invalidateRelatedMasterCaches(qc, masterApiName);
}

function invalidateRelatedMasterCaches(qc: any, masterApiName: string) {
  qc.invalidateQueries({ queryKey: ["masters", "options", masterApiName] });
  qc.invalidateQueries({ queryKey: ["masters", masterApiName, "active"] });
  if (masterApiName === "ShiftMaster") {
    qc.invalidateQueries({ queryKey: ["shift-definition-options"] });
    qc.invalidateQueries({ queryKey: ["shift-master-options"] });
  }
  if (PASSPORT_VISA_MASTER_MAPPING[masterApiName]) {
    qc.invalidateQueries({ queryKey: ["passport-visa-master", PASSPORT_VISA_MASTER_MAPPING[masterApiName]] });
  }
}

function removeMasterFromCachedLists(
  qc: ReturnType<typeof useQueryClient>,
  masterApiName: string,
  id: string | number,
) {
  qc.setQueriesData<PaginatedMasterResponse<MasterRecord>>(
    { queryKey: ["masters", masterApiName] },
    (current) => {
      if (!current?.results) return current;
      const nextResults = current.results.filter((record) => String(record.id) !== String(id));
      if (nextResults.length === current.results.length) return current;
      return {
        ...current,
        count: Math.max(0, Number(current.count ?? current.results.length) - 1),
        results: nextResults,
      };
    },
  );
}

function queryKey(masterApiName: string, query: MasterListQuery) {
  return ["masters", masterApiName, query] as const;
}

export function useMasterList(masterApiName: string, query: MasterListQuery, enabled = true) {
  return useQuery({
    queryKey: queryKey(masterApiName, query),
    queryFn: () => getMasterList(masterApiName, query),
    enabled,
  });
}

export function useActiveMasterRecords(masterApiName: string, enabled = true) {
  return useQuery({
    queryKey: ["masters", masterApiName, "active"] as const,
    queryFn: () => getActiveMasterRecords(masterApiName),
    enabled,
    staleTime: 5 * 60 * 1000,
  });
}

export function useMasterCreate(masterApiName: string, _query: MasterListQuery) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: Record<string, unknown>) => createMaster(masterApiName, payload),
    onSuccess: () => {
      toast.success(`${masterApiName} created successfully.`);
      invalidateMasterCaches(qc, masterApiName);
    },
    onError: (err: any) => {
      toast.error(`Failed to create ${masterApiName}`, err.message);
    },
  });
}

export function useMasterUpdate(masterApiName: string, _query: MasterListQuery) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string | number; payload: Record<string, unknown> }) =>
      patchMaster(masterApiName, id, payload),
    onSuccess: () => {
      toast.success(`${masterApiName} updated successfully.`);
      invalidateMasterCaches(qc, masterApiName);
    },
    onError: (err: any) => {
      toast.error(`Failed to update ${masterApiName}`, err.message);
    },
  });
}

export function useMasterToggleActive(masterApiName: string, _query: MasterListQuery) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, is_active }: { id: string | number; is_active: boolean }) => {
      if (ACTION_TOGGLE_MASTERS.has(masterApiName)) {
        // Use dedicated activate/deactivate endpoints
        return actionMaster(masterApiName, id, is_active ? "activate" : "deactivate");
      }
      return patchMaster(masterApiName, id, { is_active });
    },
    onSuccess: (data) => {
      const statusStr = data.is_active ? "activated" : "deactivated";
      toast.success(`${masterApiName} ${statusStr} successfully.`);
      invalidateMasterCaches(qc, masterApiName);
    },
    onError: (err: any) => {
      toast.error(`Failed to toggle ${masterApiName} status`, err.message);
    },
  });
}

export function useMasterDelete(masterApiName: string, _query: MasterListQuery) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string | number) => deleteMaster(masterApiName, id),
    onSuccess: (_data, id) => {
      removeMasterFromCachedLists(qc, masterApiName, id);
      toast.success(`${masterApiName} deleted successfully.`);
      invalidateRelatedMasterCaches(qc, masterApiName);
    },
    onError: (err: any) => {
      toast.error(`Failed to delete ${masterApiName}`, err.message);
    },
  });
}


