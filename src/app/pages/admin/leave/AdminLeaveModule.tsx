import { useCallback, useEffect, useMemo, useRef } from "react";
import { useSearchParams } from "react-router";
import { SubmoduleOutletTransition } from "../../../components/layout/SubmoduleOutletTransition";
import {
  BarChart3,
  CalendarDays,
  FileText,
  ListChecks,
  Network,
  SlidersHorizontal,
  BookOpen,
} from "lucide-react";
import { AdminLeaveRequests } from "./sections/AdminLeaveRequests";
import { AdminHolidayManagement } from "./sections/AdminHolidayManagement";
import { SuperadminLeaveDashboard } from "./sections/SuperadminLeaveDashboard";
import { SuperadminLeaveRequests } from "./sections/SuperadminLeaveRequests";
import { SuperadminAuditLogs } from "./sections/SuperadminAuditLogs";
import { SuperadminReportsAnalytics } from "./sections/SuperadminReportsAnalytics";
import { SuperadminWorkflowSettings } from "./sections/SuperadminWorkflowSettings";
import { AdminLeaveAllocations } from "./sections/AdminLeaveAllocations";
import { usePermission } from "@/hooks/usePermission";
import { PERMISSIONS } from "@/constants/permissions";

type SectionId =
  | "dashboard"
  | "applications"
  | "holidays"
  | "audit"
  | "reports"
  | "workflow"
  | "legacy-requests"
  | "leave-allocations";

const SECTIONS: {
  id: SectionId;
  label: string;
  icon: React.ElementType;
  permissions: string[];
}[] = [
  {
    id: "dashboard",
    label: "Leave Dashboard",
    icon: BarChart3,
    permissions: [PERMISSIONS.LEAVE.VIEW],
  },
  {
    id: "applications",
    label: "Leave Applications",
    icon: ListChecks,
    permissions: [PERMISSIONS.LEAVE.VIEW],
  },
  {
    id: "leave-allocations",
    label: "Leave Allocations",
    icon: BookOpen,
    permissions: [
      PERMISSIONS.LEAVE.MANAGE_BALANCE,
      PERMISSIONS.LEAVE.GRANT_ADVANCE,
      PERMISSIONS.LEAVE.GRANT_MATERNITY,
      PERMISSIONS.LEAVE.APPLY_ON_BEHALF,
    ],
  },
  {
    id: "holidays",
    label: "Holiday Management",
    icon: CalendarDays,
    permissions: [PERMISSIONS.LEAVE.VIEW_HOLIDAY, PERMISSIONS.LEAVE.MANAGE_HOLIDAY],
  },
  {
    id: "audit",
    label: "Audit Logs",
    icon: FileText,
    permissions: [PERMISSIONS.LEAVE.VIEW_AUDIT],
  },
  // {
  //   id: "reports",
  //   label: "Reports & Analytics",
  //   icon: BarChart3,
  //   permissions: [PERMISSIONS.REPORTS.LEAVE],
  // },
  {
    id: "workflow",
    label: "Workflow Settings",
    icon: Network,
    permissions: [PERMISSIONS.LEAVE.MANAGE_WORKFLOW],
  },
  {
    id: "legacy-requests",
    label: "Legacy Requests View",
    icon: SlidersHorizontal,
    permissions: [PERMISSIONS.LEAVE.VIEW],
  },
];

const SECTION_QUERY_KEY = "section";

function isVisibleSectionId(
  value: string | null,
  visibleSections: { id: SectionId }[],
): value is SectionId {
  return !!value && visibleSections.some((section) => section.id === value);
}

export function AdminLeaveModule() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { hasPermission, hasAnyPermission, isSuperAdmin } = usePermission();

  const visibleSections = useMemo(
    () =>
      isSuperAdmin
        ? SECTIONS
        : SECTIONS.filter((section) =>
            section.permissions.length === 1
              ? hasPermission(section.permissions[0])
              : hasAnyPermission(section.permissions)
          ),
    [hasPermission, hasAnyPermission, isSuperAdmin]
  );

  const activeSection = useMemo(() => {
    const requested = searchParams.get(SECTION_QUERY_KEY);
    if (isVisibleSectionId(requested, visibleSections)) {
      return requested;
    }
    return visibleSections[0]?.id ?? "dashboard";
  }, [searchParams, visibleSections]);

  const selectSection = useCallback(
    (sectionId: SectionId) => {
      setSearchParams(
        (current) => {
          const next = new URLSearchParams(current);
          next.set(SECTION_QUERY_KEY, sectionId);
          return next;
        },
        { replace: true },
      );
    },
    [setSearchParams],
  );

  const tabsScrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = tabsScrollRef.current;
    if (!container) return;
    const activeTab = container.querySelector<HTMLElement>('[data-active="true"]');
    activeTab?.scrollIntoView({
      behavior: "smooth",
      inline: "center",
      block: "nearest",
    });
  }, [activeSection]);

  const handleTabsWheel = useCallback((event: React.WheelEvent<HTMLDivElement>) => {
    const container = event.currentTarget;
    if (Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
    container.scrollLeft += event.deltaY;
    event.preventDefault();
  }, []);

  return (
    <div className="flex flex-col h-full min-h-0 min-w-0 overflow-hidden">
      <nav
        className="leave-admin-tabs px-3 sm:px-4 md:px-5 lg:px-6 py-2"
        aria-label="Leave sections"
      >
        <div
          ref={tabsScrollRef}
          className="leave-admin-tabs-scroll"
          onWheel={handleTabsWheel}
        >
          {visibleSections.map((section) => {
            const Icon = section.icon;
            const isActive = activeSection === section.id;
            return (
              <button
                key={section.id}
                type="button"
                data-active={isActive}
                data-section-id={section.id}
                onClick={() => selectSection(section.id)}
                className="admin-submodule-tab flex items-center gap-2 px-3 sm:px-4 py-2 text-xs sm:text-sm font-medium rounded-lg"
              >
                <Icon className="w-4 h-4 shrink-0" />
                {section.label}
              </button>
            );
          })}
        </div>

        <span className="leave-admin-tabs-date hidden sm:inline text-xs font-medium text-muted-foreground bg-secondary border border-border px-3 py-1.5 rounded-lg">
          {new Date().toLocaleDateString("en-IN", {
            weekday: "long",
            day: "2-digit",
            month: "short",
            year: "numeric",
          })}
        </span>
      </nav>

      <div className="flex-1 min-h-0 overflow-hidden bg-background">
        <SubmoduleOutletTransition
          transitionKey={activeSection}
          className="h-full overflow-hidden"
        >
          {activeSection === "dashboard" && <SuperadminLeaveDashboard />}
          {activeSection === "applications" && (
            <SuperadminLeaveRequests title="Leave Applications" />
          )}
          {activeSection === "leave-allocations" && <AdminLeaveAllocations />}
          {activeSection === "holidays" && <AdminHolidayManagement />}
          {activeSection === "audit" && <SuperadminAuditLogs />}
          {activeSection === "reports" && <SuperadminReportsAnalytics />}
          {activeSection === "workflow" && <SuperadminWorkflowSettings />}
          {activeSection === "legacy-requests" && <AdminLeaveRequests />}
        </SubmoduleOutletTransition>
      </div>
    </div>
  );
}