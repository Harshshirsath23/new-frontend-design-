import { Outlet, useNavigate, useLocation } from "react-router";
import { ResignationProvider, useResignationPortal } from "./ResignationContext";
import { resignationBasePath } from "../../../modules/resignation/resignationRoleUtils";

function ResignationTabs() {
  const navigate = useNavigate();
  const location = useLocation();
  const { canViewTeam } = useResignationPortal();
  const basePath = resignationBasePath(location.pathname);

  const tabs = [
    { label: "My Resignation", path: `${basePath}/my` },
    ...(canViewTeam ? [{ label: "Team Resignations", path: `${basePath}/team` }] : []),
  ];

  return (
    <div className="flex flex-col h-full min-h-0">
      <div className="bg-card border-b border-border px-4 sm:px-6 py-3 flex items-center gap-2 overflow-x-auto no-scrollbar flex-shrink-0">
        {tabs.map((tab) => {
          const isActive = location.pathname === tab.path;
          return (
            <button
              key={tab.label}
              type="button"
              onClick={() => navigate(tab.path)}
              className={`px-4 py-2 text-sm font-medium rounded-lg transition-all duration-200 whitespace-nowrap flex-shrink-0 ${
                isActive
                  ? "bg-[#2B1555] text-white shadow-sm"
                  : "text-slate-500 hover:text-[#2B1555] hover:bg-[#2B1555]/10"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      <div className="flex-1 overflow-auto bg-background px-4 sm:px-6 py-4 sm:py-5">
        <Outlet />
      </div>
    </div>
  );
}

export function ResignationPortalLayout() {
  return (
    <ResignationProvider>
      <ResignationTabs />
    </ResignationProvider>
  );
}

/** @deprecated Use ResignationPortalLayout */
export const EmployeeResignationLayout = ResignationPortalLayout;
