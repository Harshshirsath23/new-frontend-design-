import { CheckCircle2, Circle, XCircle } from "lucide-react";
import { cn } from "../../../components/ui/utils";
import type { ApprovalLevelState, ApprovalLevels } from "../../../modules/manager-attendance/approvalLevelUtils";

function LevelIcon({ state }: { state: ApprovalLevelState }) {
  if (state === "approved") {
    return <CheckCircle2 className="h-3.5 w-3.5 text-foreground" aria-hidden />;
  }
  if (state === "rejected") {
    return <XCircle className="h-3.5 w-3.5 text-muted-foreground" aria-hidden />;
  }
  if (state === "pending") {
    return <Circle className="h-3.5 w-3.5 text-muted-foreground" aria-hidden />;
  }
  return <Circle className="h-3.5 w-3.5 text-muted-foreground/30" aria-hidden />;
}

export function ApprovalLevelIndicator({
  levels,
  compact = false,
  className,
}: {
  levels: ApprovalLevels;
  compact?: boolean;
  className?: string;
}) {
  const items = [
    { key: "level1" as const, title: "Level 1", subtitle: "Manager" },
    { key: "level2" as const, title: "Level 2", subtitle: "Admin" },
  ].filter((item) => levels[item.key] !== "hidden");

  if (!items.length) return null;

  return (
    <div
      className={cn("flex gap-1.5", compact ? "flex-row" : "flex-col sm:flex-row", className)}
      role="group"
      aria-label="Approval levels"
    >
      {items.map((item) => {
        const state = levels[item.key];
        return (
          <div
            key={item.key}
            className="flex items-center gap-1.5 rounded-md border border-border bg-muted/30 px-2 py-1"
          >
            <LevelIcon state={state} />
            <div className="min-w-0 leading-tight">
              <p className="text-[10px] font-medium text-foreground">{item.title}</p>
              {!compact && <p className="text-[10px] text-muted-foreground">{item.subtitle}</p>}
            </div>
          </div>
        );
      })}
    </div>
  );
}
