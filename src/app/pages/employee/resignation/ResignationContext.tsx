import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useAuth } from "../../../context/AuthContext";
import { useMyEmployeeModuleProfile } from "../../../../hooks/useEmployeeModuleProfile";
import { resignationApi } from "../../../modules/resignation/resignationApi";
import { getMockUserProfile } from "../../../modules/resignation/mockUserProfiles";
import {
  canViewSuperAdminRequests,
  canViewTeamResignations,
  getManagerFilterIds,
} from "../../../modules/resignation/resignationRoleUtils";
import type {
  EmployeeResignation,
  ResignationActionContext,
  ResignationEmployeeDetails,
  ResignationFormValues,
} from "./types";

interface ResignationContextValue {
  employeeDetails: ResignationEmployeeDetails;
  myResignation: EmployeeResignation | null;
  teamResignations: EmployeeResignation[];
  superAdminRequests: EmployeeResignation[];
  canViewTeam: boolean;
  canViewSuperAdmin: boolean;
  loading: boolean;
  saveDraft: (values: ResignationFormValues) => Promise<void>;
  submitResignation: (values: ResignationFormValues) => Promise<void>;
  approveResignation: (id: string, remarks?: string) => Promise<void>;
  rejectResignation: (id: string, remarks: string) => Promise<void>;
  holdResignation: (id: string, remarks: string) => Promise<void>;
  adminApproveResignation: (id: string, remarks?: string) => Promise<void>;
  adminRejectResignation: (id: string, remarks: string) => Promise<void>;
  adminHoldResignation: (id: string, remarks: string) => Promise<void>;
  adminStartOffboarding: (id: string) => Promise<void>;
  refresh: () => void;
}

const ResignationContext = createContext<ResignationContextValue | null>(null);

function buildEmployeeDetails(
  user: {
    name?: string;
    employeeId?: string;
    employeeCode?: string;
    managerId?: string;
  } | null,
  profile?: {
    employeeId?: string;
    designation?: string;
    department?: string;
    reportingManager?: string;
  }
): ResignationEmployeeDetails & { reportingManagerId?: string } {
  const mock = getMockUserProfile(user?.employeeCode, user?.employeeId);

  return {
    employeeId:
      mock?.employeeId ??
      profile?.employeeId ??
      user?.employeeCode ??
      user?.employeeId ??
      "—",
    employeeName: user?.name ?? mock?.displayName ?? "—",
    department: profile?.department ?? mock?.department ?? "—",
    designation: profile?.designation ?? mock?.designation ?? "—",
    reportingManager:
      mock?.managerName ??
      (profile as { reportingManager?: string })?.reportingManager ??
      (profile as { managerName?: string })?.managerName ??
      "—",
    reportingManagerId: mock?.managerId ?? user?.managerId,
  };
}

function actionContext(user: ReturnType<typeof useAuth>["user"]): ResignationActionContext {
  const role =
    user?.role === "admin" ? "admin" : user?.role === "manager" ? "manager" : "employee";
  return { actorRole: role, actorName: user?.name };
}

export function ResignationProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const { data: profile } = useMyEmployeeModuleProfile();
  const [version, setVersion] = useState(0);
  const [loading, setLoading] = useState(false);
  const [myResignation, setMyResignation] = useState<EmployeeResignation | null>(null);
  const [teamResignations, setTeamResignations] = useState<EmployeeResignation[]>([]);
  const [superAdminRequests, setSuperAdminRequests] = useState<EmployeeResignation[]>([]);

  const employeeDetails = useMemo(
    () => buildEmployeeDetails(user, profile as Parameters<typeof buildEmployeeDetails>[1]),
    [user, profile]
  );

  const canViewTeam = canViewTeamResignations(user);
  const canViewSuperAdmin = canViewSuperAdminRequests(user);

  const refresh = useCallback(() => setVersion((v) => v + 1), []);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const mine = await resignationApi.getMine(employeeDetails.employeeId);
      setMyResignation(mine);

      if (canViewTeam) {
        const team = await resignationApi.listTeam(
          getManagerFilterIds(user),
          user?.name ?? employeeDetails.employeeName
        );
        setTeamResignations(team);
      } else {
        setTeamResignations([]);
      }

      if (canViewSuperAdmin) {
        const adminList = await resignationApi.listSuperAdminRequests();
        setSuperAdminRequests(adminList);
      } else {
        setSuperAdminRequests([]);
      }
    } finally {
      setLoading(false);
    }
  }, [employeeDetails.employeeId, employeeDetails.employeeName, canViewTeam, canViewSuperAdmin, user]);

  useEffect(() => {
    void loadData();
  }, [loadData, version]);

  useEffect(() => {
    const handler = () => refresh();
    window.addEventListener("resignation-data-changed", handler);
    return () => window.removeEventListener("resignation-data-changed", handler);
  }, [refresh]);

  const recordDetails = useCallback(
    () => ({
      employeeId: employeeDetails.employeeId,
      employeeName: employeeDetails.employeeName,
      department: employeeDetails.department,
      designation: employeeDetails.designation,
      reportingManager: employeeDetails.reportingManager,
      reportingManagerId: employeeDetails.reportingManagerId,
    }),
    [employeeDetails]
  );

  const saveDraft = useCallback(
    async (values: ResignationFormValues) => {
      await resignationApi.saveDraft(recordDetails(), values, actionContext(user));
      refresh();
    },
    [recordDetails, user, refresh]
  );

  const submitResignation = useCallback(
    async (values: ResignationFormValues) => {
      await resignationApi.submit(recordDetails(), values, actionContext(user));
      refresh();
    },
    [recordDetails, user, refresh]
  );

  const approveResignation = useCallback(
    async (id: string, remarks?: string) => {
      resignationApi.managerApprove(id, remarks, actionContext(user));
      refresh();
    },
    [user, refresh]
  );

  const rejectResignation = useCallback(
    async (id: string, remarks: string) => {
      resignationApi.managerReject(id, remarks, actionContext(user));
      refresh();
    },
    [user, refresh]
  );

  const holdResignation = useCallback(
    async (id: string, remarks: string) => {
      resignationApi.managerHold(id, remarks, actionContext(user));
      refresh();
    },
    [user, refresh]
  );

  const adminApprove = useCallback(
    async (id: string, remarks?: string) => {
      resignationApi.adminApprove(id, remarks, actionContext(user));
      refresh();
    },
    [user, refresh]
  );

  const adminReject = useCallback(
    async (id: string, remarks: string) => {
      resignationApi.adminReject(id, remarks, actionContext(user));
      refresh();
    },
    [user, refresh]
  );

  const adminHold = useCallback(
    async (id: string, remarks: string) => {
      resignationApi.adminHold(id, remarks, actionContext(user));
      refresh();
    },
    [user, refresh]
  );

  const adminStartOffboardingAction = useCallback(
    async (id: string) => {
      resignationApi.adminStartOffboarding(id, actionContext(user));
      refresh();
    },
    [user, refresh]
  );

  const value = useMemo(
    () => ({
      employeeDetails,
      myResignation,
      teamResignations,
      superAdminRequests,
      canViewTeam,
      canViewSuperAdmin,
      loading,
      saveDraft,
      submitResignation,
      approveResignation,
      rejectResignation,
      holdResignation,
      adminApproveResignation: adminApprove,
      adminRejectResignation: adminReject,
      adminHoldResignation: adminHold,
      adminStartOffboarding: adminStartOffboardingAction,
      refresh,
    }),
    [
      employeeDetails,
      myResignation,
      teamResignations,
      superAdminRequests,
      canViewTeam,
      canViewSuperAdmin,
      loading,
      saveDraft,
      submitResignation,
      approveResignation,
      rejectResignation,
      holdResignation,
      adminApprove,
      adminReject,
      adminHold,
      adminStartOffboardingAction,
      refresh,
    ]
  );

  return (
    <ResignationContext.Provider value={value}>{children}</ResignationContext.Provider>
  );
}

export function useResignationPortal() {
  const ctx = useContext(ResignationContext);
  if (!ctx) throw new Error("useResignationPortal must be used within ResignationProvider");
  return ctx;
}
