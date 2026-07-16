import { useCallback, useEffect, useState } from "react";
import type { ResignationRequest } from "../../pages/admin/employees/offboarding/OffboardingPage";
import {
  loadOffboardingResignationRequests,
  markOffboardingStartedForResignation,
  syncOffboardingResignationRequests,
} from "./resignationOffboardingAdapter";

export function useOffboardingResignationRequests(actorName?: string) {
  const [resignationRequests, setResignationRequests] = useState<ResignationRequest[]>([]);

  const reload = useCallback(() => {
    setResignationRequests(loadOffboardingResignationRequests());
  }, []);

  useEffect(() => {
    reload();
    const handler = () => reload();
    window.addEventListener("resignation-data-changed", handler);
    window.addEventListener("storage", handler);
    return () => {
      window.removeEventListener("resignation-data-changed", handler);
      window.removeEventListener("storage", handler);
    };
  }, [reload]);

  const saveResignationRequests = useCallback(
    (requests: ResignationRequest[]) => {
      syncOffboardingResignationRequests(requests, { name: actorName });
      reload();
    },
    [actorName, reload]
  );

  const markStartedByEmployeeId = useCallback(
    (employeeId: string) => {
      markOffboardingStartedForResignation(employeeId, { name: actorName });
      reload();
    },
    [actorName, reload]
  );

  return {
    resignationRequests,
    saveResignationRequests,
    markStartedByEmployeeId,
    reload,
  };
}
