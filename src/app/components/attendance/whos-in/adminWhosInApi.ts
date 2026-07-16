import { exportWhoIsInFile } from "../../../modules/attendance/api";
import { useWhoIsInEmployees, useWhoIsInSummary } from "../../../modules/attendance/hooks";
import type { WhosInWorkforceApiAdapter } from "./WhosInWorkforcePanel";

export const adminWhosInApi: WhosInWorkforceApiAdapter = {
  useSummary: useWhoIsInSummary,
  useEmployees: useWhoIsInEmployees,
  exportFile: exportWhoIsInFile,
};
