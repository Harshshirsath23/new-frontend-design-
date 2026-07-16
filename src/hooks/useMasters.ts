import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createMaster, deleteMaster, getMasterList, patchMaster } from '@/app/modules/masters/api';

export interface MasterItem {
  id: number | string;
  name: string;
  code?: string;
  is_active: boolean;
  [key: string]: unknown;
}

const LEGACY_MASTER_NAMES: Record<string, string> = {
  departments: 'Department',
  designations: 'Designation',
  'employment-types': 'EmployeeType',
  'company-locations': 'OfficeLocation',
  'leave-types': 'LeaveType',
  'shift-types': 'ShiftType',
  'employee-statuses': 'EmployeeStatus',
  'employee-categories': 'EmployeeCategory',
  branches: 'Branch',
  'cost-centers': 'CostCenter',
  shifts: 'Shift',
  'pay-components': 'PayComponent',
  'salary-structures': 'SalaryStructure',
};

function normalizeItem(item: MasterItem): MasterItem {
  const id = item.leave_type_id ?? item.id;
  const name = item.name ?? item.label ?? item.title ?? item.code ?? id;
  return {
    ...item,
    id,
    name: String(name),
    is_active: item.is_active ?? true,
  };
}

function masterNameFor(key: string) {
  const name = LEGACY_MASTER_NAMES[key];
  if (!name) throw new Error(`No API endpoint configured for ${key}.`);
  return name;
}

function makeMasterHooks(key: string) {
  const masterApiName = masterNameFor(key);

  return {
    useList: () =>
      useQuery({
        queryKey: ['masters', masterApiName],
        queryFn: async () => {
          const data = await getMasterList(masterApiName, { page: 1 });
          return data.results.map((item) => normalizeItem(item as MasterItem));
        },
        staleTime: 120_000,
      }),
    useCreate: () => {
      const qc = useQueryClient();
      return useMutation({
        mutationFn: async (data: Partial<MasterItem>) =>
          normalizeItem(await createMaster(masterApiName, data)),
        onSuccess: () => qc.invalidateQueries({ queryKey: ['masters', masterApiName] }),
      });
    },
    useUpdate: () => {
      const qc = useQueryClient();
      return useMutation({
        mutationFn: async ({ id, ...data }: Partial<MasterItem> & { id: number | string }) =>
          normalizeItem(await patchMaster(masterApiName, id, data)),
        onSuccess: () => qc.invalidateQueries({ queryKey: ['masters', masterApiName] }),
      });
    },
    useDelete: () => {
      const qc = useQueryClient();
      return useMutation({
        mutationFn: (id: number | string) => deleteMaster(masterApiName, id),
        onSuccess: () => qc.invalidateQueries({ queryKey: ['masters', masterApiName] }),
      });
    },
  };
}

export const useDepartments = makeMasterHooks('departments');
export const useDesignations = makeMasterHooks('designations');
export const useEmploymentTypes = makeMasterHooks('employment-types');
export const useCompanyLocations = makeMasterHooks('company-locations');
export const useLeaveTypesMaster = makeMasterHooks('leave-types');
export const useShiftTypes = makeMasterHooks('shift-types');
export const useEmployeeStatuses = makeMasterHooks('employee-statuses');
export const useEmployeeCategories = makeMasterHooks('employee-categories');
export const useBranches = makeMasterHooks('branches');
export const useCostCenters = makeMasterHooks('cost-centers');
export const useShifts = makeMasterHooks('shifts');
export const usePayComponents = makeMasterHooks('pay-components');
export const useSalaryStructures = makeMasterHooks('salary-structures');
