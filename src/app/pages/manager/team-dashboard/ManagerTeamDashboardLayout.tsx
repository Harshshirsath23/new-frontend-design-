import { useEffect, useRef } from "react";
import { Outlet, useLocation, useNavigate } from "react-router";
import { UserCheck, BadgeCheck } from "lucide-react";
import { SubmoduleOutletTransition } from "../../../components/layout/SubmoduleOutletTransition";
import { cn } from "../../../components/ui/utils";

const TABS = [
  { label: "Who's In", path: "/manager/team-dashboard/whos-in", icon: UserCheck },
  {
    label: "Confirmed Employees",
    path: "/manager/team-dashboard/confirmed-employees",
    icon: BadgeCheck,
  },
] as const;

export function ManagerTeamDashboardLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const contentRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    contentRef.current?.scrollTo({ top: 0, behavior: "smooth" });
  }, [location.pathname]);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <nav
        className="attendance-admin-tabs flex shrink-0 items-center gap-1 overflow-x-auto px-4 py-2 no-scrollbar scroll-smooth md:px-6"
        aria-label="Team dashboard sections"
      >
        {TABS.map((tab) => {
          const isActive =
            location.pathname === tab.path ||
            location.pathname.startsWith(`${tab.path}/`);
          const Icon = tab.icon;
          return (
            <button
              key={tab.path}
              type="button"
              data-active={isActive}
              onClick={() => navigate(tab.path)}
              className={cn(
                "admin-submodule-tab flex shrink-0 items-center gap-2 whitespace-nowrap rounded-lg px-3 py-2 text-xs font-medium sm:px-4 sm:text-sm",
              )}
            >
              <Icon className="h-3.5 w-3.5" />
              {tab.label}
            </button>
          );
        })}
      </nav>

      <div ref={contentRef} className="flex-1 overflow-y-auto">
        <SubmoduleOutletTransition transitionKey={location.pathname}>
          <Outlet />
        </SubmoduleOutletTransition>
      </div>
    </div>
  );
}
