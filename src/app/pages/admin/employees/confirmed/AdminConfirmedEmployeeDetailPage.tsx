import { ConfirmedEmployeeDetailPage } from "./ConfirmedEmployeeDetailPage";

const ADMIN_BASE = "/admin/employees/confirmed";

export function AdminConfirmedEmployeeDetailPage() {
  return <ConfirmedEmployeeDetailPage basePath={ADMIN_BASE} />;
}
