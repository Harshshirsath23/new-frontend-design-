import { ConfirmedEmployeesPage } from "../../admin/employees/confirmed/ConfirmedEmployeesPage";

const MANAGER_BASE = "/manager/team-dashboard/confirmed-employees";

export function ManagerConfirmedEmployeesPage() {
  return <ConfirmedEmployeesPage basePath={MANAGER_BASE} />;
}
