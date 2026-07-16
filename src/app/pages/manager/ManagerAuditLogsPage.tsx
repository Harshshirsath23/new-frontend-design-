import { ProfileRequestAuditLogsPanel } from "../admin/ProfileRequestAuditLogsPanel";

/**
 * Manager Audit Logs — employee-module activity for direct reports only.
 * Date filter only; Super Admin / HR keep full filters under Profile Requests.
 */
export function ManagerAuditLogsPage() {
  return (
    <div className="portal-page space-y-5">
      <div className="rounded-xl border border-border bg-card p-5">
        <h2 className="text-lg font-bold text-foreground">Audit Logs</h2>
        <p className="mt-0.5 text-sm text-muted-foreground">
          Team activity for your direct reports only. Filter by date range.
        </p>
      </div>
      <ProfileRequestAuditLogsPanel variant="manager" />
    </div>
  );
}
