import { Suspense } from "react";
import { useLocation, useNavigate, useOutlet } from "react-router";
import { SubmoduleOutletTransition } from "../../../components/layout/SubmoduleOutletTransition";
import {
  Users,
  Info,
  UserPlus,
  Briefcase,
  GitGraph,
  LogOut,
  UserCheck,
} from "lucide-react";
import { useEmployee } from "../../../context/EmployeeContext";

export function EmployeesShell() {
  const location = useLocation();
  const outlet = useOutlet();
  const navigate = useNavigate();
  const { selectedEmployeeId, clearSelection } = useEmployee();

  const isInformation = location.pathname.includes("/information");
  const isAddEmployee = location.pathname.includes("/add");
  const isManagement = location.pathname.includes("/management");
  const isOrgChart = location.pathname.includes("/org-chart");
  const isOffboarding = location.pathname.includes("/offboarding");
  const isConfirmed = location.pathname.includes("/confirmed");
  const informationPath = selectedEmployeeId
    ? `/admin/employees/information/${selectedEmployeeId}`
    : location.pathname;

  const activeTab = isInformation
    ? "information"
    : isAddEmployee
      ? "add"
      : isManagement
        ? "management"
        : isOrgChart
          ? "org-chart"
          : isConfirmed
            ? "confirmed"
            : isOffboarding
              ? "offboarding"
              : "directory";

  const tabClass = "admin-submodule-tab flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium whitespace-nowrap shrink-0";

  return (
    <div className="employees-module-shell relative isolate grid min-h-0 flex-1 grid-rows-[auto_minmax(0,1fr)] overflow-hidden">
      <div className="employees-module-tabs relative z-[1000] flex h-14 shrink-0 items-center justify-between px-4 sm:px-6">
        <div className="relative z-[1] flex items-center gap-1 overflow-x-auto no-scrollbar scroll-smooth">
          <button
            type="button"
            data-active={activeTab === "directory"}
            onClick={() => {
              clearSelection();
              navigate("/admin/employees");
            }}
            className={tabClass}
          >
            <Users className="w-4 h-4" />
            Employee List
          </button>

          <button
            type="button"
            data-active={activeTab === "add"}
            onClick={() => navigate("/admin/employees/add")}
            className={tabClass}
          >
            <UserPlus className="w-4 h-4" />
            Add Employee
          </button>

          <button
            type="button"
            data-active={activeTab === "management"}
            onClick={() => navigate("/admin/employees/management/verification")}
            className={tabClass}
          >
            <Briefcase className="w-4 h-4" />
            Management
          </button>

          <button
            type="button"
            data-active={activeTab === "org-chart"}
            onClick={() => navigate("/admin/employees/org-chart")}
            onMouseEnter={() => {
              void import("./OrganizationChartPage");
            }}
            className={tabClass}
          >
            <GitGraph className="w-4 h-4" />
            Org Chart
          </button>

          <button
            type="button"
            data-active={activeTab === "offboarding"}
            onClick={() => navigate("/admin/employees/offboarding")}
            className={tabClass}
          >
            <LogOut className="w-4 h-4" />
            Employee Offboarding
          </button>

          <button
            type="button"
            data-active={activeTab === "confirmed"}
            onClick={() => navigate("/admin/employees/confirmed")}
            className={tabClass}
          >
            <UserCheck className="w-4 h-4" />
            Confirmed Employees
          </button>

          {(selectedEmployeeId || activeTab === "information") && (
            <button
              type="button"
              data-active={activeTab === "information"}
              onClick={() => navigate(informationPath)}
              className={tabClass}
            >
              <Info className="w-4 h-4" />
              Information
            </button>
          )}
        </div>

        <span className="hidden sm:inline text-xs font-medium text-muted-foreground bg-secondary border border-border px-3 py-1.5 rounded-lg shrink-0 ml-2">
          {new Date().toLocaleDateString("en-IN", {
            weekday: "long",
            day: "2-digit",
            month: "short",
            year: "numeric",
          })}
        </span>
      </div>

      <div className="employees-module-content relative z-0 flex min-h-0 flex-1 flex-col overflow-y-auto overflow-x-hidden bg-background">
        <Suspense
          fallback={
            <div className="flex h-full min-h-0 items-center justify-center text-sm font-medium text-muted-foreground">
              Loading...
            </div>
          }
        >
          <SubmoduleOutletTransition
            transitionKey={location.pathname}
            className="employees-module-outlet flex min-h-0 flex-1 flex-col"
          >
            {outlet}
          </SubmoduleOutletTransition>
        </Suspense>
      </div>
    </div>
  );
}
