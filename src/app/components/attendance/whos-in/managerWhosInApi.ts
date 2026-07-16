import {
  exportManagerWhoIsInFile,
  useManagerWhoIsInEmployees,
  useManagerWhoIsInSummary,
} from "../../../hooks/useManagerWhosIn";
import type { WhosInWorkforceApiAdapter } from "./WhosInWorkforcePanel";

export const managerWhosInApi: WhosInWorkforceApiAdapter = {
  useSummary: useManagerWhoIsInSummary,
  useEmployees: useManagerWhoIsInEmployees,
  exportFile: exportManagerWhoIsInFile,
};
