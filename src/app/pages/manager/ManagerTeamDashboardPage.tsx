import { Navigate } from "react-router";

/** Legacy entry — team dashboard now uses tabbed sub-routes. */
export function ManagerTeamDashboardPage() {
  return <Navigate to="/manager/team-dashboard/org-chart" replace />;
}
