import { OrganizationChartPageWrapper } from "@/app/pages/admin/employees/OrganizationChartPage";
import { useAuth } from "@/app/context/AuthContext";
import { useAuthStore } from "@/store/authStore";

export function ManagerOrganizationChartPage() {
  const { user } = useAuth();
  const storeEmployeeId = useAuthStore((state) => state.employeeId);
  const managerId = String(storeEmployeeId ?? user?.employeeId ?? "").trim();

  if (!managerId) {
    return (
      <div className="flex h-full items-center justify-center p-8 text-center">
        <div className="rounded-md border border-border bg-card px-5 py-4 shadow-sm">
          <p className="text-sm font-semibold text-foreground">Unable to load organization chart</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Your manager employee record could not be resolved for this session.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full min-h-0 w-full">
      <OrganizationChartPageWrapper mode="manager" managerId={managerId} />
    </div>
  );
}
