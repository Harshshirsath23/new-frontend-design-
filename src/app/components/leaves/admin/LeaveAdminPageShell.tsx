import type { ReactNode } from "react";
import { cn } from "../../ui/utils";
import {
  leaveAdminRoot,
  leaveAdminScroll,
} from "./adminLeaveShell";

const leaveAdminInner =
  "attendance-admin-inner w-full max-w-[1600px] mx-auto min-w-0 px-3 sm:px-4 md:px-5 lg:px-6 py-2 sm:py-3 space-y-3";

interface LeaveAdminPageShellProps {
  filterBar?: ReactNode;
  tabs?: ReactNode;
  children: ReactNode;
}

export function LeaveAdminPageShell({
  filterBar,
  tabs,
  children,
}: LeaveAdminPageShellProps) {
  return (
    <div className={cn(leaveAdminRoot, "min-w-0 overflow-x-hidden")}>
      {filterBar}
      {tabs}
      <div className={cn(leaveAdminScroll, "min-w-0")}>
        <div className={cn(leaveAdminInner)}>{children}</div>
      </div>
    </div>
  );
}
