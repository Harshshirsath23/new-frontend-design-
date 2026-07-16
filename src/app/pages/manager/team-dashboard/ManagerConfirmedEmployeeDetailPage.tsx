import { ConfirmedEmployeeDetailPage } from "../../admin/employees/confirmed/ConfirmedEmployeeDetailPage";

const MANAGER_BASE = "/manager/team-dashboard/confirmed-employees";

export function ManagerConfirmedEmployeeDetailPage() {
  return <ConfirmedEmployeeDetailPage basePath={MANAGER_BASE} />;
}
