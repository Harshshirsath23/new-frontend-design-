import { useNavigate, useSearchParams } from "react-router";
import { AlertCircle } from "lucide-react";
import { ApplyLeaveFormEnterprise } from "../../../components/leaves/employee/ApplyLeaveFormEnterprise";
// import { EnterpriseBalanceGrid } from "../../../components/leaves/employee/EnterpriseBalanceGrid";
import type { LeavePortalDataContextValue } from "../LeavePortalDataContext";

export function LeaveApplyPage({
  basePath,
  useLeaveData,
}: {
  basePath: string;
  useLeaveData: () => Pick<
    LeavePortalDataContextValue,
    | "employeeCode"
    | "employeeName"
    | "balances"
    | "balancesLoading"
    | "balancesError"
    | "refreshBalances"
    | "refreshAll"
  >;
}) {
  const navigate = useNavigate();
  const {
    employeeCode,
    employeeName,
    balances,
    balancesLoading,
    balancesError,
    refreshBalances,
    refreshAll,
  } = useLeaveData();
  const [params] = useSearchParams();
  const prefill = params.get("type") ?? undefined;

  return (
    <div className="space-y-2">
      {balancesError && (
        <div className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{balancesError.message || "Failed to load leave balances."}</span>
        </div>
      )}
    <ApplyLeaveFormEnterprise
      employee={{ employee_code: employeeCode, employee_name: employeeName }}
      balances={balances}
      prefillLeaveType={prefill}
      onSuccess={() => {
        refreshAll();
        navigate(`${basePath}/applications`);
      }}
    />
  </div>
  );
}
