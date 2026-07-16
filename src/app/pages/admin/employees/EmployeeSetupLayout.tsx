import { Outlet, useNavigate, useLocation } from "react-router";
import { Layers, UserCog, Filter } from "lucide-react";
import { SubmoduleOutletTransition } from "../../../components/layout/SubmoduleOutletTransition";
import "./setup/setupActionButton.css";

const TABS = [
  { label: "Employee Segment", path: "/admin/application-setup/segment", icon: Layers },
  { label: "Employee Roles", path: "/admin/application-setup/roles", icon: UserCog },
  { label: "Employee Filter", path: "/admin/application-setup/filter", icon: Filter },
];

export function EmployeeSetupLayout() {
  const navigate = useNavigate();
  const location = useLocation();

  return (
    <div className="flex flex-col h-full employee-setup-shell bg-background">
      <nav
        className="employee-submodule-tabs px-4 sm:px-6 py-2 flex items-center gap-1 overflow-x-auto no-scrollbar scroll-smooth"
        aria-label="Application setup sections"
      >
        {TABS.map((tab) => {
          const isActive = location.pathname === tab.path;
          const Icon = tab.icon;
          return (
            <button
              key={tab.label}
              type="button"
              data-active={isActive}
              onClick={() => navigate(tab.path)}
              className="admin-submodule-tab flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg whitespace-nowrap shrink-0"
            >
              <Icon className="w-4 h-4" />
              {tab.label}
            </button>
          );
        })}
      </nav>

      <div className="flex-1 min-h-0 overflow-hidden">
        <SubmoduleOutletTransition
          transitionKey={location.pathname}
          className="h-full overflow-auto"
        >
          <Outlet />
        </SubmoduleOutletTransition>
      </div>
    </div>
  );
}
