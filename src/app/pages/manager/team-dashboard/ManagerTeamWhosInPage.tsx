import { WhosInWorkforcePanel } from "../../../components/attendance/whos-in/WhosInWorkforcePanel";
import { adminWhosInApi } from "../../../components/attendance/whos-in/adminWhosInApi";

export function ManagerTeamWhosInPage() {
  return (
    <div className="space-y-4 p-4 md:p-6">
      <section className="rounded-lg border border-border bg-card p-4 shadow-sm">
        <WhosInWorkforcePanel api={adminWhosInApi} embedded />
      </section>
    </div>
  );
}
