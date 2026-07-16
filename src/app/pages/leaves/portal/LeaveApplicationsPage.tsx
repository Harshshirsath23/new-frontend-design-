import { useMemo } from "react";
import { ApplicationsHistoryTable } from "../../../components/leaves/employee/ApplicationsHistoryTable";
import type { LeavePortalDataContextValue } from "../LeavePortalDataContext";

export function LeaveApplicationsPage({
  useLeaveData,
}: {
  useLeaveData: () => Pick<
    LeavePortalDataContextValue,
    "role" | "applications" | "leaveTypes"
  >;
}) {
  const { applications, leaveTypes } = useLeaveData();

  const leaveTypeOptions = useMemo(() => {
    const byId = new Map<string, { id: string; name: string; code: string }>();

    for (const lt of leaveTypes) {
      const id = String(
        (lt as { leave_type_id?: string }).leave_type_id ?? lt.id ?? "",
      ).trim();
      if (!id) continue;
      byId.set(id, {
        id,
        name: lt.name,
        code: lt.code,
      });
    }

    // Include types present on applications (e.g. Out Duty) without exposing them on Apply Leave.
    for (const app of applications) {
      const id = String(app.leave_type_id ?? "").trim();
      if (!id || byId.has(id)) continue;
      byId.set(id, {
        id,
        name: String(app.leave_type_detail?.name ?? app.leave_type_name ?? app.leave_type ?? "Leave"),
        code: String(app.leave_type_code ?? app.leave_type_detail?.code ?? ""),
      });
    }

    return Array.from(byId.values()).sort((a, b) =>
      a.name.localeCompare(b.name, undefined, { sensitivity: "base" }),
    );
  }, [applications, leaveTypes]);

  return (
    <div className="space-y-2">
      <header className="mb-0">
        {/* <h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">My applications</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Filterable ledger with export — optimized for dense enterprise review.
        </p> */}
      </header>
      <ApplicationsHistoryTable applications={applications} leaveTypeOptions={leaveTypeOptions} />
    </div>
  );
}
