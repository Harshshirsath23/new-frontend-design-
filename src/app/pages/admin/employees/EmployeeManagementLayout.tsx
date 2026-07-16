import { Outlet, useNavigate, useLocation } from "react-router";
import { ShieldCheck, Handshake } from "lucide-react";
import { SubmoduleOutletTransition } from "../../../components/layout/SubmoduleOutletTransition";

const TABS = [
  { label: "Identity Verification", path: "/admin/employees/management/verification", icon: ShieldCheck },
  { label: "Contract Details", path: "/admin/employees/management/contracts", icon: Handshake },
];

export function EmployeeManagementLayout() {
  const navigate = useNavigate();
  const location = useLocation();

  return (
    <div className="flex flex-col h-full bg-background/50">
      <nav
        className="employee-submodule-tabs px-4 sm:px-6 py-2 flex items-center gap-1 overflow-x-auto no-scrollbar scroll-smooth"
        aria-label="Employee management sections"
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
