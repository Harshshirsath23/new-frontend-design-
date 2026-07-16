import { createBrowserRouter, Navigate, useParams, Outlet } from "react-router";
import { lazy, Suspense } from "react";
 
function LeaveRouteError() {
  return (
    <div className="p-8 mx-auto max-w-3xl text-center rounded-2xl border border-border bg-card shadow-sm">
      <h1 className="text-xl font-semibold text-foreground">Unable to open leave portal</h1>
      <p className="mt-3 text-sm text-muted-foreground">
        There was a problem loading the leave page. Please refresh the page or contact support if this keeps happening.
      </p>
    </div>
  );
}
 
// Auth
import { LoginPage } from "./pages/LoginPage";
import { ForgotPasswordPage } from "./pages/ForgotPasswordPage";
import { ResetPasswordPage } from "./pages/ResetPasswordPage";
import { Skeleton } from "./components/ui/Skeleton";
 
// Admin
import { AdminLayout } from "./pages/admin/AdminLayout";
import { DashboardPage } from "./pages/admin/DashboardPage";
import { AttendanceLayout } from "./pages/admin/attendance/AttendanceLayout";
import { AttendanceDashboard } from "./pages/admin/attendance/AttendanceDashboard";
import { WhosInPage } from "./pages/admin/attendance/WhosInPage";
import { ShiftRosterPage } from "./pages/admin/attendance/ShiftRosterPage";
import { SwipeLogsPage } from "./pages/admin/attendance/SwipeLogsPage";
import { AdminEmployeeCalendarPage } from "./pages/admin/attendance/AdminEmployeeCalendarPage";
import { AdminEmployeeAttendanceDetailPage } from "./pages/admin/attendance/AdminEmployeeAttendanceDetailPage";
const AttendanceMatrixPage = lazy(() => import("./pages/admin/attendance/AttendanceMatrixPage").then(m => ({ default: m.AttendanceMatrixPage })));
const AttendanceRequestsPage = lazy(() => import("./pages/admin/attendance/AttendanceRequestsPage").then(m => ({ default: m.AttendanceRequestsPage })));
const AuditLogsPage = lazy(() => import("./pages/admin/attendance/AuditLogsPage").then(m => ({ default: m.AuditLogsPage })));
import { LeavePage } from "./pages/admin/LeavePage";
import { PayrollPage } from "./pages/admin/PayrollPage";
import { PayrollLayout } from "./pages/admin/payroll/PayrollLayout";
import { DocumentsPage } from "./pages/admin/DocumentsPage";
import { AdminSettingsPage } from "./pages/admin/SettingsPage";
import { ThemeSettingsPage } from "./pages/admin/settings/ThemeSettingsPage";
import { EmployeesShell } from "./pages/admin/employees/EmployeesShell";
import { AddEmployeePage } from "./pages/admin/employees/AddEmployeePage";
import { EmployeeManagementLayout } from "./pages/admin/employees/EmployeeManagementLayout";
import { EmployeeSetupLayout } from "./pages/admin/employees/EmployeeSetupLayout";
import { LettersPoliciesLayout } from "./pages/admin/letters-policies/LettersPoliciesLayout";
import { CommunicationCenterLayout } from "./pages/admin/communication-center/CommunicationCenterLayout";
import { MASTER_CATEGORIES } from "./modules/masters/config";
// import { MainShell } from "./pages/admin/main/MainShell";
// import { AnalyticsHubPage } from "./pages/admin/main/AnalyticsHubPage";
// import { EmployeeDirectoryPage } from "./pages/admin/main/EmployeeDirectoryPage";
// import { EmployeeDirectoryModulePage } from "./pages/admin/main/EmployeeDirectoryModulePage";
 
// Superadmin
import { SuperadminMastersPage } from "./pages/admin/masters/SuperadminMastersPage";
import { OffboardingPage } from "./pages/admin/employees/offboarding/OffboardingPage";
import { AdminConfirmedEmployeesPage } from "./pages/admin/employees/confirmed/AdminConfirmedEmployeesPage";
import { AdminConfirmedEmployeeDetailPage } from "./pages/admin/employees/confirmed/AdminConfirmedEmployeeDetailPage";
 
// Management Pages (Lazy Loaded)
const GenerateLetterPage = lazy(() => import("./pages/admin/employees/management/GenerateLetterPage").then(m => ({ default: m.GenerateLetterPage })));
const BulletinBoardPage = lazy(() => import("./pages/admin/employees/management/BulletinBoardPage").then(m => ({ default: m.BulletinBoardPage })));
const MassCommunicationPage = lazy(() => import("./pages/admin/employees/management/MassCommunicationPage").then(m => ({ default: m.MassCommunicationPage })));
const IdentityVerificationPage = lazy(() => import("./pages/admin/employees/management/IdentityVerificationPage").then(m => ({ default: m.IdentityVerificationPage })));
const ContractDetailsPage = lazy(() => import("./pages/admin/employees/management/ContractDetailsPage").then(m => ({ default: m.ContractDetailsPage })));
 
// Setup Pages (Lazy Loaded)
const LetterTemplatePage = lazy(() => import("./pages/admin/employees/setup/LetterTemplatePage").then(m => ({ default: m.LetterTemplatePage })));
const PoliciesFormsPage = lazy(() => import("./pages/admin/employees/setup/PoliciesFormsPage").then(m => ({ default: m.PoliciesFormsPage })));
const EmployeeSegmentPage = lazy(() => import("./pages/admin/employees/setup/EmployeeSegmentPage").then(m => ({ default: m.EmployeeSegmentPage })));
const EmployeeRolesPage = lazy(() => import("./pages/admin/employees/setup/EmployeeRolesPage").then(m => ({ default: m.EmployeeRolesPage })));
const EmployeeFilterPage = lazy(() => import("./pages/admin/employees/setup/EmployeeFilterPage").then(m => ({ default: m.EmployeeFilterPage })));
const FinesDamagesPage = lazy(() => import("./pages/admin/employees/setup/FinesDamagesPage").then(m => ({ default: m.FinesDamagesPage })));
const OrganizationChartPage = lazy(() => import("./pages/admin/employees/OrganizationChartPage").then(m => ({ default: m.OrganizationChartPageWrapper })));
 
// Employee module components
import { EmployeeDirectory } from "./components/employees/EmployeeDirectory";
import { InformationLayout } from "./components/employees/InformationLayout";
 
// Employee portal
import { ManagerLayout } from "./pages/manager/ManagerLayout";
import { ManagerDashboard } from "./pages/manager/ManagerDashboard";
import { ManagerAttendancePage } from "./pages/manager/ManagerAttendancePage";
import { ManagerAttendanceLayout } from "./pages/manager/ManagerAttendanceLayout";
import { ManagerEmployeeCalendarPage } from "./pages/manager/ManagerEmployeeCalendarPage";
import { ManagerEmployeeAttendanceDetailPage } from "./pages/manager/ManagerEmployeeAttendanceDetailPage";
import { ManagerTeamAttendancePage } from "./pages/manager/ManagerTeamAttendancePage";
import { ManagerTeamMemberAttendancePage } from "./pages/manager/ManagerTeamMemberAttendancePage";
import { ManagerTeamDashboardLayout } from "./pages/manager/team-dashboard/ManagerTeamDashboardLayout";
import { ManagerTeamWhosInPage } from "./pages/manager/team-dashboard/ManagerTeamWhosInPage";
import { ManagerConfirmedEmployeesPage } from "./pages/manager/team-dashboard/ManagerConfirmedEmployeesPage";
import { ManagerConfirmedEmployeeDetailPage } from "./pages/manager/team-dashboard/ManagerConfirmedEmployeeDetailPage";
import { ManagerLeavesLayout } from "./pages/manager/leaves/ManagerLeavesLayout";
import { ManagerLeaveApplyPage } from "./pages/manager/leaves/ManagerLeaveApplyPage";
import { ManagerLeaveApplicationsPage } from "./pages/manager/leaves/ManagerLeaveApplicationsPage";
import { ManagerLeaveHolidaysPage } from "./pages/manager/leaves/ManagerLeaveHolidaysPage";
import { ManagerLeaveTeamCalendarPage } from "./pages/manager/leaves/ManagerLeaveTeamCalendarPage";
import { ManagerLeavePolicyPage } from "./pages/manager/leaves/ManagerLeavePolicyPage";
import { ManagerLeaveNotificationsPage } from "./pages/manager/leaves/ManagerLeaveNotificationsPage";
import { ManagerPayslipsPage } from "./pages/manager/ManagerPayslipsPage";
import { ManagerDocumentsPage } from "./pages/manager/ManagerDocumentsPage";
import { ManagerProfilePage } from "./pages/manager/ManagerProfilePage";
import { ManagerOrganizationChartPage } from "./pages/manager/ManagerOrganizationChartPage";
import { ManagerApprovalsLayout } from "./pages/manager/approvals/ManagerApprovalsLayout";
import ManagerApprovalsRequestsPage from "./pages/manager/approvals/ManagerApprovalsRequestsPage";
import { EmployeeLayout } from "./pages/employee/EmployeeLayout";
import { EmployeeDashboard } from "./pages/employee/EmployeeDashboard";
import { EmployeeAttendancePage } from "./pages/employee/EmployeeAttendancePage";
import { EmployeeLeavesLayout } from "./pages/employee/leaves/EmployeeLeavesLayout";
import { EmployeeLeaveApplyPage } from "./pages/employee/leaves/EmployeeLeaveApplyPage";
import { EmployeeLeaveApplicationsPage } from "./pages/employee/leaves/EmployeeLeaveApplicationsPage";
import { EmployeeLeaveHolidaysPage } from "./pages/employee/leaves/EmployeeLeaveHolidaysPage";
import { EmployeeLeaveTeamCalendarPage } from "./pages/employee/leaves/EmployeeLeaveTeamCalendarPage";
import { EmployeeLeavePolicyPage } from "./pages/employee/leaves/EmployeeLeavePolicyPage";
import { EmployeeLeaveNotificationsPage } from "./pages/employee/leaves/EmployeeLeaveNotificationsPage";
import { EmployeePayslipsPage } from "./pages/employee/EmployeePayslipsPage";
import { EmployeeDocumentsPage } from "./pages/employee/EmployeeDocumentsPage";
import { EmployeeCanteenPage } from "./pages/employee/EmployeeCanteenPage";
import { EmployeeProfilePage } from "./pages/employee/EmployeeProfilePage";
import { ResignationPortalLayout } from "./pages/employee/resignation/EmployeeResignationLayout";
import { MyResignationTab } from "./pages/employee/resignation/MyResignationTab";
import { TeamResignationsTab } from "./pages/employee/resignation/TeamResignationsTab";
import { ProfileChangeRequestsPage } from "./pages/admin/ProfileChangeRequestsPage";
import { ManagerAuditLogsPage } from "./pages/manager/ManagerAuditLogsPage";
import { AdminProfilePage } from "./pages/admin/AdminProfilePage";
import { UnauthorizedPage } from "./pages/UnauthorizedPage";
import { NotFoundPage } from "./pages/NotFoundPage";
import { ResignationRouteError } from "./pages/employee/resignation/ResignationRouteError";
import {
  RolesListPage,
  RoleDetailPage,
  PermissionAssignmentPage,
} from "./pages/admin/roles/RolesPages";
import { PermissionsListPage } from "./pages/admin/permissions/PermissionsListPage";
import { ProtectedRoute } from "./components/ProtectedRoute";
import { PERMISSIONS } from "../constants/permissions";
 
/** Redirect legacy bad URLs like /admin/employee/leaves/... to admin dashboard. */
function RedirectMisplacedAdminPortalPath() {
  return <Navigate to="/admin/dashboard" replace />;
}
 
export const router = createBrowserRouter([
  {
    path: "/",
    element: <Navigate to="/login" replace />,
  },
  {
    path: "/login",
    Component: LoginPage,
  },
  {
    path: "/forgot-password",
    Component: ForgotPasswordPage,
  },
  {
    path: "/reset-password",
    Component: ResetPasswordPage,
  },
  {
    path: "/unauthorized",
    Component: UnauthorizedPage,
  },
  {
    path: "/admin",
    Component: AdminLayout,
    children: [
      { index: true, element: <Navigate to="/admin/dashboard" replace /> },
      { path: "employee/*", element: <RedirectMisplacedAdminPortalPath /> },
      { path: "manager/*", element: <RedirectMisplacedAdminPortalPath /> },
      { path: "dashboard", Component: DashboardPage },
      {
        path: "attendance",
        element: (
          <ProtectedRoute permission={PERMISSIONS.ATTENDANCE.VIEW}>
            <AttendanceLayout />
          </ProtectedRoute>
        ),
        children: [
          { index: true, element: <Navigate to="dashboard" replace /> },
          { path: "dashboard", Component: AttendanceDashboard },
          { path: "whos-in", Component: WhosInPage },
          { path: "roster", Component: ShiftRosterPage },
          { path: "swipe-logs", Component: SwipeLogsPage },
          { path: "matrix", element: <Suspense fallback={<AttendancePageFallback label="Loading Matrix..." />}><AttendanceMatrixPage /></Suspense> },
          { path: "employee-calendar", Component: AdminEmployeeCalendarPage },
          { path: "employee-calendar/:employeeId", Component: AdminEmployeeAttendanceDetailPage },
          { path: "requests", element: <Suspense fallback={<AttendancePageFallback label="Loading Requests..." />}><AttendanceRequestsPage /></Suspense> },
          { path: "audit-logs", element: <Suspense fallback={<AttendancePageFallback label="Loading Audit Logs..." />}><AuditLogsPage /></Suspense> },
        ]
      },
      { path: "leave", element: (
        <ProtectedRoute permission={PERMISSIONS.LEAVE.VIEW}>
          <LeavePage />
        </ProtectedRoute>
      ) },
      {
        path: "payroll",
        element: (
          <ProtectedRoute permission={PERMISSIONS.PAYROLL.VIEW}>
            <PayrollLayout />
          </ProtectedRoute>
        ),
        children: [
          { index: true, element: <Navigate to="overview" replace /> },
          { path: "overview", Component: PayrollPage },
          { path: "fines-damages", element: <Suspense fallback={<ManagementSkeleton />}><FinesDamagesPage /></Suspense> },
        ]
      },
      {
        path: "letters-policies",
        element: (
          <ProtectedRoute permission={PERMISSIONS.EMPLOYEE.MANAGE_DOCUMENTS}>
            <LettersPoliciesLayout />
          </ProtectedRoute>
        ),
        children: [
          { index: true, element: <Navigate to="generate-letter" replace /> },
          { path: "generate-letter", element: <Suspense fallback={<ManagementSkeleton />}><GenerateLetterPage /></Suspense> },
          { path: "policies", element: <Suspense fallback={<ManagementSkeleton />}><PoliciesFormsPage /></Suspense> },
        ]
      },
      {
        path: "communication-center",
        element: (
          <ProtectedRoute permission={PERMISSIONS.COMMUNICATION.VIEW_BULLETIN}>
            <CommunicationCenterLayout />
          </ProtectedRoute>
        ),
        children: [
          { index: true, element: <Navigate to="bulletin-board" replace /> },
          { path: "bulletin-board", element: <Suspense fallback={<ManagementSkeleton />}><BulletinBoardPage /></Suspense> },
          { path: "communication", element: <Suspense fallback={<ManagementSkeleton />}><MassCommunicationPage /></Suspense> },
        ]
      },
      { path: "documents", element: (
        <ProtectedRoute permission={PERMISSIONS.DOCUMENTS.VIEW}>
          <DocumentsPage />
        </ProtectedRoute>
      ) },
      {
        path: "resignation",
        Component: ResignationPortalLayout,
        children: [
          { index: true, element: <Navigate to="/admin/resignation/my" replace /> },
          { path: "my", Component: MyResignationTab },
          { path: "team", Component: TeamResignationsTab },
          { path: "requests", element: <Navigate to="/admin/resignation/my" replace /> },
        ],
      },
      {
        path: "settings",
        children: [
          {
            index: true,
            element: (
              <ProtectedRoute permission={PERMISSIONS.ADMIN.MANAGE_SETTINGS}>
                <AdminSettingsPage />
              </ProtectedRoute>
            ),
          },
          {
            path: "theme",
            element: (
              <ProtectedRoute permission={PERMISSIONS.ADMIN.MANAGE_SETTINGS}>
                <ThemeSettingsPage />
              </ProtectedRoute>
            ),
          },
        ],
      },
      { path: "roles", element: (
        <ProtectedRoute permission={PERMISSIONS.ADMIN.MANAGE_ROLES}>
          <RolesListPage />
        </ProtectedRoute>
      ) },
      { path: "roles/:roleId", element: (
        <ProtectedRoute permission={PERMISSIONS.ADMIN.MANAGE_ROLES}>
          <RoleDetailPage />
        </ProtectedRoute>
      ) },
      { path: "role-assignments", element: (
        <ProtectedRoute permission={PERMISSIONS.ADMIN.ASSIGN_ROLE}>
          <PermissionAssignmentPage />
        </ProtectedRoute>
      ) },
      { path: "permissions", element: (
        <ProtectedRoute permission={PERMISSIONS.ADMIN.MANAGE_PERMISSIONS}>
          <PermissionsListPage />
        </ProtectedRoute>
      ) },
      { path: "profile", Component: AdminProfilePage },
      { path: "profile-requests", element: (
        <ProtectedRoute
          anyOf={[
            PERMISSIONS.EMPLOYEE.MANAGE_CHANGE_REQUEST,
            PERMISSIONS.EMPLOYEE.VIEW_AUDIT,
            PERMISSIONS.ADMIN.VIEW_AUDIT,
          ]}
        >
          <ProfileChangeRequestsPage />
        </ProtectedRoute>
      ) },
      { path: "audit-logs", element: <Navigate to="/admin/profile-requests?tab=audit" replace /> },
      {
        path: "employees",
        element: (
          <ProtectedRoute permission={PERMISSIONS.EMPLOYEE.VIEW_ALL}>
            <EmployeesShell />
          </ProtectedRoute>
        ),
        children: [
          { index: true, Component: EmployeeDirectory },
          // {
          //   path: "main",
          //   Component: MainShell,
          //   children: [
          //     { index: true, element: <Navigate to="directory" replace /> },
          //     { path: "analytics", Component: AnalyticsHubPage },
          //     { path: "directory", Component: EmployeeDirectoryPage },
          //     { path: "directory-module", Component: EmployeeDirectoryModulePage },
          //   ],
          // },
          { path: "add", Component: AddEmployeePage },
          { path: "import", element: <Navigate to="/admin/letters-policies/generate-letter" replace /> },
          { path: "information/:id", Component: InformationLayout },
          {
            path: "management",
            Component: EmployeeManagementLayout,
            children: [
              { index: true, element: <Navigate to="verification" replace /> },
              { path: "verification", element: <Suspense fallback={<ManagementSkeleton />}><IdentityVerificationPage /></Suspense> },
              { path: "contracts", element: <Suspense fallback={<ManagementSkeleton />}><ContractDetailsPage /></Suspense> },
              { path: "excel-import", element: <Navigate to="/admin/letters-policies/generate-letter" replace /> },
              { path: "photo-upload", element: <Navigate to="/admin/letters-policies/generate-letter" replace /> },
              { path: "data-drive", element: <Navigate to="/admin/letters-policies/generate-letter" replace /> },
            ]
          },
          {
            path: "setup",
            children: [
              { index: true, element: <Navigate to="/admin/application-setup/segment" replace /> },
              { path: "segment", element: <Navigate to="/admin/application-setup/segment" replace /> },
              { path: "roles", element: <Navigate to="/admin/application-setup/roles" replace /> },
              { path: "filter", element: <Navigate to="/admin/application-setup/filter" replace /> },
              { path: "*", element: <Navigate to="/admin/application-setup/segment" replace /> },
            ],
          },
          { path: "reports", element: <div className="p-8 text-center text-muted-foreground font-medium">Employee Reports Module (Coming Soon)</div> },
          {
            path: "org-chart",
            element: (
              <Suspense fallback={<OrgChartSkeleton />}>
                <OrganizationChartPage />
              </Suspense>
            ),
          },
          { path: "offboarding", Component: OffboardingPage },
          { path: "confirmed", Component: AdminConfirmedEmployeesPage },
          { path: "confirmed/:id", Component: AdminConfirmedEmployeeDetailPage },
        ],
      },
      {
        path: "application-setup",
        element: (
          <ProtectedRoute permission={PERMISSIONS.EMPLOYEE.VIEW_ALL}>
            <EmployeeSetupLayout />
          </ProtectedRoute>
        ),
        children: [
          { index: true, element: <Navigate to="segment" replace /> },
          { path: "segment", element: <Suspense fallback={<ManagementSkeleton />}><EmployeeSegmentPage /></Suspense> },
          { path: "roles", element: <Suspense fallback={<ManagementSkeleton />}><EmployeeRolesPage /></Suspense> },
          { path: "filter", element: <Suspense fallback={<ManagementSkeleton />}><EmployeeFilterPage /></Suspense> },
        ],
      },
    ],
  },
  {
    path: "/manager",
    Component: ManagerLayout,
    children: [
      { index: true, element: <Navigate to="/manager/dashboard" replace /> },
      { path: "dashboard", Component: ManagerDashboard },
      { path: "profile", Component: ManagerProfilePage },
      {
        path: "attendance",
        element: (
          <ProtectedRoute permission={PERMISSIONS.ATTENDANCE.VIEW_OWN}>
            <ManagerAttendanceLayout />
          </ProtectedRoute>
        ),
        children: [
          { index: true, Component: ManagerAttendancePage },
          {
            path: "employee-calendar",
            element: (
              <ProtectedRoute permission={PERMISSIONS.ATTENDANCE.VIEW_TEAM}>
                <ManagerEmployeeCalendarPage />
              </ProtectedRoute>
            ),
          },
          {
            path: "employee-calendar/:employeeId",
            element: (
              <ProtectedRoute permission={PERMISSIONS.ATTENDANCE.VIEW_TEAM}>
                <ManagerEmployeeAttendanceDetailPage />
              </ProtectedRoute>
            ),
          },
        ],
      },
      {
        path: "leaves",
        element: (
          <ProtectedRoute anyOf={[PERMISSIONS.LEAVE.VIEW_OWN, PERMISSIONS.LEAVE.VIEW_TEAM]}>
            <ManagerLeavesLayout />
          </ProtectedRoute>
        ),
        children: [
          { index: true, element: <Navigate to="apply" replace /> },
          { path: "dashboard", element: <Navigate to="/manager/leaves/apply" replace /> },
          { path: "dashboard-redirect", element: <Navigate to="/manager/leaves/apply" replace /> },
          { path: "apply", element: (
            <ProtectedRoute permission={PERMISSIONS.LEAVE.APPLY}>
              <ManagerLeaveApplyPage />
            </ProtectedRoute>
          ) },
          { path: "applications", element: (
            <ProtectedRoute permission={PERMISSIONS.LEAVE.VIEW_OWN}>
              <ManagerLeaveApplicationsPage />
            </ProtectedRoute>
          ) },
          { path: "balance", element: <Navigate to="/manager/leaves/apply" replace /> },
          { path: "holidays", element: (
            <ProtectedRoute permission={PERMISSIONS.LEAVE.VIEW_OWN}>
              <ManagerLeaveHolidaysPage />
            </ProtectedRoute>
          ) },
          { path: "team", element: (
            <ProtectedRoute permission={PERMISSIONS.LEAVE.VIEW_TEAM}>
              <ManagerLeaveTeamCalendarPage />
            </ProtectedRoute>
          ) },
          { path: "policy", element: (
            <ProtectedRoute permission={PERMISSIONS.LEAVE.VIEW_OWN}>
              <ManagerLeavePolicyPage />
            </ProtectedRoute>
          ) },
          { path: "notifications", element: (
            <ProtectedRoute permission={PERMISSIONS.LEAVE.VIEW_OWN}>
              <ManagerLeaveNotificationsPage />
            </ProtectedRoute>
          ) },
        ],
      },
      { path: "payslips", Component: ManagerPayslipsPage },
      { path: "documents", Component: ManagerDocumentsPage },
      {
        path: "resignation",
        Component: ResignationPortalLayout,
        children: [
          { index: true, element: <Navigate to="/manager/resignation/my" replace /> },
          { path: "my", Component: MyResignationTab },
          { path: "team", Component: TeamResignationsTab },
        ],
      },
      {
        path: "team-dashboard",
        Component: ManagerTeamDashboardLayout,
        children: [
          { index: true, element: <Navigate to="whos-in" replace /> },
          { path: "org-chart", element: <Navigate to="/manager/org-chart" replace /> },
          { path: "whos-in", Component: ManagerTeamWhosInPage },
          { path: "confirmed-employees", Component: ManagerConfirmedEmployeesPage },
          { path: "confirmed-employees/:id", Component: ManagerConfirmedEmployeeDetailPage },
        ],
      },
      { path: "team-attendance", Component: ManagerTeamAttendancePage },
      { path: "team-attendance/:employeeId", Component: ManagerTeamMemberAttendancePage },
      {
        path: "approvals",
        element: (
          <ProtectedRoute permission={PERMISSIONS.LEAVE.APPROVE}>
            <ManagerApprovalsLayout />
          </ProtectedRoute>
        ),
        children: [
          { index: true, element: <Navigate to="requests" replace /> },
          { path: "requests", Component: ManagerApprovalsRequestsPage },
        ],
      },
      { path: "audit-logs", element: (
        <ProtectedRoute
          anyOf={[
            PERMISSIONS.LEAVE.APPROVE,
            PERMISSIONS.ATTENDANCE.APPROVE_REGULARIZATION,
            PERMISSIONS.ATTENDANCE.APPROVE_OT,
            PERMISSIONS.EMPLOYEE.VIEW_AUDIT,
          ]}
        >
          <ManagerAuditLogsPage />
        </ProtectedRoute>
      ) },
      { path: "reports", element: <div className="p-8 text-center text-muted-foreground font-medium">Reports (Coming Soon)</div> },
      {
        path: "org-chart",
        element: (
          <ProtectedRoute permission={PERMISSIONS.EMPLOYEE.VIEW_ORG_CHART}>
            <ManagerOrganizationChartPage />
          </ProtectedRoute>
        ),
      },
    ],
  },
  {
    path: "/employee",
    Component: EmployeeLayout,
    children: [
      { index: true, element: <Navigate to="/employee/dashboard" replace /> },
      { path: "dashboard", Component: EmployeeDashboard },
      { path: "profile", Component: EmployeeProfilePage },
      { path: "attendance", element: (
        <ProtectedRoute permission={PERMISSIONS.ATTENDANCE.VIEW_OWN}>
          <EmployeeAttendancePage />
        </ProtectedRoute>
      ) },
      {
        path: "leaves",
        element: (
          <ProtectedRoute permission={PERMISSIONS.LEAVE.VIEW_OWN}>
            <EmployeeLeavesLayout />
          </ProtectedRoute>
        ),
        errorElement: <LeaveRouteError />,
        children: [
          { index: true, element: <Navigate to="apply" replace /> },
          { path: "dashboard", element: <Navigate to="/employee/leaves/apply" replace /> },
          { path: "apply", element: (
            <ProtectedRoute permission={PERMISSIONS.LEAVE.APPLY}>
              <EmployeeLeaveApplyPage />
            </ProtectedRoute>
          ) },
          { path: "applications", element: (
            <ProtectedRoute permission={PERMISSIONS.LEAVE.VIEW_OWN}>
              <EmployeeLeaveApplicationsPage />
            </ProtectedRoute>
          ) },
          { path: "balance", element: <Navigate to="/employee/leaves/apply" replace /> },
          { path: "holidays", element: (
            <ProtectedRoute permission={PERMISSIONS.LEAVE.VIEW_OWN}>
              <EmployeeLeaveHolidaysPage />
            </ProtectedRoute>
          ) },
          { path: "team", element: (
            <ProtectedRoute permission={PERMISSIONS.LEAVE.VIEW_TEAM}>
              <EmployeeLeaveTeamCalendarPage />
            </ProtectedRoute>
          ) },
          { path: "policy", element: (
            <ProtectedRoute permission={PERMISSIONS.LEAVE.VIEW_OWN}>
              <EmployeeLeavePolicyPage />
            </ProtectedRoute>
          ) },
          { path: "notifications", element: (
            <ProtectedRoute permission={PERMISSIONS.LEAVE.VIEW_OWN}>
              <EmployeeLeaveNotificationsPage />
            </ProtectedRoute>
          ) },
        ],
      },
      { path: "payslips", element: (
        <ProtectedRoute permission={PERMISSIONS.PAYROLL.VIEW_PAYSLIP}>
          <EmployeePayslipsPage />
        </ProtectedRoute>
      ) },
      { path: "documents", element: (
        <ProtectedRoute permission={PERMISSIONS.DOCUMENTS.VIEW}>
          <EmployeeDocumentsPage />
        </ProtectedRoute>
      ) },
      { path: "canteen", Component: EmployeeCanteenPage },
      {
        path: "resignation",
        Component: ResignationPortalLayout,
        children: [
          { index: true, element: <Navigate to="/employee/resignation/my" replace /> },
          { path: "my", Component: MyResignationTab },
          { path: "team", Component: TeamResignationsTab },
        ],
      },
    ],
  },
  {
    path: "/employees/*",
    element: <Navigate to="/admin/employees" replace />,
  },
  {
    path: "/superadmin",
    Component: AdminLayout,
    children: [
      {
        path: "masters",
        element: (
          <ProtectedRoute permission={PERMISSIONS.ADMIN.MANAGE_MASTERS}>
            <Outlet />
          </ProtectedRoute>
        ),
        children: [
          {
            index: true,
            element: (
              <Navigate
                to={`${MASTER_CATEGORIES[0]?.key}/${MASTER_CATEGORIES[0]?.masters[0]?.key}`}
                replace
              />
            ),
          },
          {
            path: "custom",
            element: <Navigate to="employee" replace />,
          },
          {
            path: ":category",
            element: <SuperadminMastersCategoryRedirect />,
          },
          {
            path: ":category/:masterName",
            Component: SuperadminMastersPage,
          },
        ],
      },
    ],
  },
  {
    path: "*",
    Component: NotFoundPage,
  },
]);
 
function SuperadminMastersCategoryRedirect() {
  const { category: categoryParam } = useParams();
  const category = MASTER_CATEGORIES.find((item) => item.key === categoryParam);
  const master = category?.masters[0] ?? MASTER_CATEGORIES[0]?.masters[0];
  const categoryKey = category?.key ?? MASTER_CATEGORIES[0]?.key;
 
  if (!categoryKey || !master) return <div className="p-6">No masters configured.</div>;
  return <Navigate to={`/superadmin/masters/${categoryKey}/${master.key}`} replace />;
}
 
function ManagementSkeleton() {
  return (
    <div className="p-8 space-y-6 animate-pulse">
      <div className="h-20 bg-secondary rounded-2xl w-full" />
      <div className="grid grid-cols-3 gap-6">
        <div className="h-64 bg-secondary rounded-2xl" />
        <div className="h-64 bg-secondary rounded-2xl col-span-2" />
      </div>
    </div>
  );
}
 
function AttendancePageFallback({ label = "Loading…" }: { label?: string }) {
  return (
    <div className="p-8 space-y-6">
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 3 }).map((_, index) => (
          <div key={index} className="rounded-[28px] border border-border bg-card p-6 shadow-sm">
            <Skeleton className="h-4 w-32 rounded-full" />
            <div className="mt-5 space-y-3">
              <Skeleton className="h-4 w-full rounded-full" />
              <Skeleton className="h-4 w-full rounded-full" />
              <Skeleton className="h-4 w-3/4 rounded-full" />
            </div>
          </div>
        ))}
      </div>
      <div className="text-sm font-medium text-muted-foreground">{label}</div>
    </div>
  );
}

function OrgChartSkeleton() {
  return (
    <div className="flex h-full min-h-0 flex-col bg-background">
      <div className="h-[86px] shrink-0 animate-pulse border-b border-border bg-card" />
      <div className="flex min-h-0 flex-1 animate-pulse gap-4 p-6">
        <div className="min-w-0 flex-1 rounded-lg bg-secondary" />
        <div className="w-[254px] shrink-0 rounded-lg bg-secondary" />
      </div>
    </div>
  );
}
 
 
