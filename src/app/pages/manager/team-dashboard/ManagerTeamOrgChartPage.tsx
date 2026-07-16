import { UserRound, Users } from "lucide-react";
import { Badge } from "../../../components/ui/badge";
import { useManagerTeamAttendance } from "../../../hooks/useManagerTeamAttendance";
import { useAuth } from "../../../context/AuthContext";
import type { TeamMemberViewModel } from "../../../hooks/useManagerTeamAttendance";

function initialsFor(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

function uniqueOrgLabels(member: TeamMemberViewModel) {
  const seen = new Set<string>();
  return [member.department]
    .map((value) => value.trim())
    .filter((value) => value && value !== "-")
    .filter((value) => {
      const key = value.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

function OrgPersonNode({
  title,
  subtitle,
  avatar,
  tone = "default",
}: {
  title: string;
  subtitle?: string;
  avatar?: string;
  tone?: "default" | "manager";
}) {
  return (
    <div className="inline-flex min-w-56 items-center gap-3 rounded-lg border border-border bg-background px-4 py-3 shadow-sm">
      <div
        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg ${
          tone === "manager" ? "bg-primary text-primary-foreground" : "bg-secondary text-secondary-foreground"
        }`}
      >
        {avatar ? (
          <img src={avatar} alt={title} className="h-full w-full rounded-lg object-cover" />
        ) : (
          initialsFor(title) || <UserRound className="h-5 w-5" />
        )}
      </div>
      <div className="min-w-0 text-left">
        <p className="truncate text-sm font-semibold text-foreground">{title}</p>
        {subtitle ? <p className="truncate text-xs text-muted-foreground">{subtitle}</p> : null}
      </div>
    </div>
  );
}

function TeamMemberChartNode({ member }: { member: TeamMemberViewModel }) {
  const orgLabels = uniqueOrgLabels(member);

  return (
    <div className="relative rounded-lg border border-border bg-background p-4 shadow-sm">
      <div className="flex items-start gap-3">
        <OrgPersonNode title={member.name} subtitle={`${member.displayId} - ${member.designation}`} avatar={member.avatar} />
      </div>
      {orgLabels.length ? (
        <div className={`mt-3 grid gap-2 text-xs text-muted-foreground ${orgLabels.length > 1 ? "sm:grid-cols-2" : ""}`}>
          {orgLabels.map((label) => (
            <span key={label} className="rounded-md bg-secondary px-2 py-1">
              {label}
            </span>
          ))}
        </div>
      ) : null}
    </div>
  );
}

export function ManagerTeamOrgChartPage() {
  const { user } = useAuth();
  const { members: teamMembers, loading: teamLoading, error: teamError } = useManagerTeamAttendance();

  const managerName = user?.name || user?.email || "Manager";
  const managerSubtitle = user?.employeeCode ? `${user.employeeCode} - Manager` : "Manager";

  return (
    <div className="space-y-4 p-4 md:p-6">
      {teamError ? (
        <div className="rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
          Failed to load team chart: {teamError}
        </div>
      ) : null}
      <section className="rounded-lg border border-border bg-card p-4 shadow-sm">
        <div className="mb-5 flex items-center gap-2">
          <Users className="h-4 w-4 text-muted-foreground" />
          <h2 className="text-lg font-semibold text-foreground">Manager team chart</h2>
          <Badge variant="secondary">{teamMembers.length}</Badge>
        </div>
        <div className="overflow-x-auto pb-2">
          <div className="flex min-w-[640px] flex-col items-center">
            <OrgPersonNode title={managerName} subtitle={managerSubtitle} tone="manager" />
            <div className="h-8 w-px bg-border" />
            <div className="h-px w-full max-w-4xl bg-border" />
            {teamLoading ? (
              <p className="mt-6 text-sm text-muted-foreground">Loading your team chart...</p>
            ) : teamMembers.length === 0 ? (
              <p className="mt-6 text-sm text-muted-foreground">No direct reports assigned.</p>
            ) : (
              <div className="grid w-full max-w-5xl gap-4 pt-8 md:grid-cols-2 xl:grid-cols-3">
                {teamMembers.map((member) => (
                  <div key={member.id} className="relative">
                    <div className="absolute left-1/2 top-[-2rem] h-8 w-px -translate-x-1/2 bg-border" />
                    <TeamMemberChartNode member={member} />
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
