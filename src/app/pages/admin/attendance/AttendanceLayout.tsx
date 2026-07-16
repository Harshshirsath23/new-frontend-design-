import { useEffect, useRef } from "react";
import { Outlet, useNavigate, useLocation } from "react-router";
import { SubmoduleOutletTransition } from "../../../components/layout/SubmoduleOutletTransition";
import { cn } from "../../../components/ui/utils";
import { attendanceAdminRoot } from "../../../components/attendance/attendanceFilter/adminAttendanceShell";
import { AttendanceStatusProvider } from "../../../context/AttendanceStatusContext";

const TABS = [
  { label: "Dashboard", path: "/admin/attendance/dashboard" },
  { label: "Who's In?", path: "/admin/attendance/whos-in" },
  { label: "Shift Roster", path: "/admin/attendance/roster" },
  { label: "Swipe Logs", path: "/admin/attendance/swipe-logs" },
  { label: "Attendance Matrix", path: "/admin/attendance/matrix" },
  { label: "Employee Calendar", path: "/admin/attendance/employee-calendar" },
  { label: "Requests", path: "/admin/attendance/requests" },
  { label: "Audit Logs", path: "/admin/attendance/audit-logs" },
];

export function AttendanceLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const contentRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    contentRef.current?.scrollTo({ top: 0, behavior: "smooth" });
  }, [location.pathname]);

  return (
    <AttendanceStatusProvider>
      <div className={cn(attendanceAdminRoot, "min-h-0")}>
        <nav
          className="attendance-admin-tabs px-3 sm:px-4 md:px-5 lg:px-6 py-2 flex items-center gap-1 overflow-x-auto no-scrollbar scroll-smooth"
          aria-label="Attendance sections"
        >
          {TABS.map((tab) => {
            const isActive =
              tab.path === "/admin/attendance/employee-calendar"
                ? location.pathname.startsWith("/admin/attendance/employee-calendar")
                : location.pathname === tab.path;
            return (
              <button
                key={tab.label}
                type="button"
                data-active={isActive}
                onClick={() => navigate(tab.path)}
                className="attendance-admin-tab admin-submodule-tab px-3 sm:px-4 py-2 text-xs sm:text-sm font-medium rounded-lg whitespace-nowrap shrink-0"
              >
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
    </AttendanceStatusProvider>
  );
}
