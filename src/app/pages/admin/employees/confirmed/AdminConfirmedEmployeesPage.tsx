import { ConfirmedEmployeesPage } from "./ConfirmedEmployeesPage";

const ADMIN_BASE = "/admin/employees/confirmed";

export function AdminConfirmedEmployeesPage() {
  return <ConfirmedEmployeesPage basePath={ADMIN_BASE} />;
}
