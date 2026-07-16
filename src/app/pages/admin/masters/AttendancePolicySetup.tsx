import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  attendanceCompanyConfigMasterConfig,
  attendanceCycleMasterConfig,
  employeeAttendanceConfigCreateFields,
  employeeAttendanceConfigEditFields,
  employeeAttendanceConfigMasterConfig,
} from "../../../modules/masters/config/attendancePolicyConfig";
import {
  employeeAttendanceConfigCreateValidationSchema,
} from "../../../modules/masters/config/attendancePolicySchema";
import { bulkAssignEmployeeAttendanceConfig, getAttendanceCompanyConfig, saveAttendanceCompanyConfig } from "../../../modules/masters/api";
import type { MasterConfig, MasterRecord } from "../../../modules/masters/types";
import { MasterForm } from "./MasterForm";
import { MasterTable } from "./MasterTable";
import { toast } from "../../../../hooks/useToast";

function AttendanceCompanyConfigCard() {
  const qc = useQueryClient();
  const config = attendanceCompanyConfigMasterConfig as MasterConfig;

  const configQ = useQuery({
    queryKey: ["attendance", "company-config"],
    queryFn: getAttendanceCompanyConfig,
  });

  const saveMut = useMutation({
    mutationFn: saveAttendanceCompanyConfig,
    onSuccess: () => {
      toast.success("Company attendance defaults saved.");
      qc.invalidateQueries({ queryKey: ["attendance", "company-config"] });
      qc.invalidateQueries({ queryKey: ["masters", "options", "AttendancePolicy"] });
      qc.invalidateQueries({ queryKey: ["masters", "options", "AttendanceCycle"] });
      qc.invalidateQueries({ queryKey: ["masters", "options", "AttendanceShiftDefinition"] });
    },
    onError: (err: Error) => {
      toast.error("Failed to save company defaults", err.message);
    },
  });

  const initialData = (configQ.data ?? null) as MasterRecord | null;

  return (
    <div className="flat-card bg-card p-4">
      <div className="mb-3">
        <h2 className="text-base font-semibold text-foreground">{config.label}</h2>
        <p className="text-xs text-muted-foreground">
          Set timezone, fiscal calendar, and default policy, cycle, and shift for the company.
        </p>
      </div>

      {configQ.isLoading ? (
        <p className="text-sm text-muted-foreground">Loading company defaults...</p>
      ) : configQ.isError ? (
        <p className="text-sm text-destructive">Unable to load company attendance defaults.</p>
      ) : (
        <MasterForm
          key={initialData?.id ? String(initialData.id) : "new-company-config"}
          config={config}
          mode={initialData ? "edit" : "create"}
          initialData={initialData}
          isSubmitting={saveMut.isPending}
          onCancel={() => configQ.refetch()}
          onSubmit={(values) => saveMut.mutate(values)}
        />
      )}
    </div>
  );
}

export function AttendancePolicySetup({ config }: { config: MasterConfig }) {
  const cycleConfig = attendanceCycleMasterConfig as MasterConfig;
  const employeeConfig = employeeAttendanceConfigMasterConfig as MasterConfig;

  return (
    <div className="space-y-4">
      <AttendanceCompanyConfigCard />
      <MasterTable config={cycleConfig} embedded />
      <MasterTable config={config} embedded />
      <MasterTable
        embedded
        config={employeeConfig}
        createFormFields={employeeAttendanceConfigCreateFields}
        editFormFields={employeeAttendanceConfigEditFields}
        createValidationSchema={employeeAttendanceConfigCreateValidationSchema}
        addButtonLabel="Assign Employees"
        onCreateSubmit={bulkAssignEmployeeAttendanceConfig}
      />
    </div>
  );
}
