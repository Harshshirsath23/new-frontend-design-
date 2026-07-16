import { ProfileRequestAuditLogsPanel } from "./ProfileRequestAuditLogsPanel";

/**
 * Standalone Profile Request Audit Logs page for Super Admin / HR Admin.
 */
export function ProfileRequestAuditLogsPage() {
  return (
    <div className="portal-page admin-dashboard space-y-5">
      <div className="rounded-xl border border-border bg-card p-5">
        <h2 className="text-lg font-bold text-foreground">Audit Logs</h2>
        <p className="mt-0.5 text-sm text-muted-foreground">
          Organization-wide profile request activity — created, reviewed, approved, and rejected events.
        </p>
      </div>
      <ProfileRequestAuditLogsPanel />
    </div>
  );
}
