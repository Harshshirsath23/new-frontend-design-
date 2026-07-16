import { createContext, useContext, useMemo, type ReactNode } from "react";
import { useMatrixLegend } from "../modules/attendance/hooks";
import { AttendanceStatusMaster } from "../modules/attendance/apiTypes";
import {
  resolveStatusColor,
  resolveStatusAbbr,
  buildShortcutMap,
  resolveLegacyStatusColor,
  resolveStatusDotClass,
  LEGACY_STATUS_ALIASES,
  createMissingRecordFallback,
  DEFAULT_MATRIX_STATUS_COLOR,
} from "../utils/attendanceStatusUtils";

export type AugmentedAttendanceStatus = AttendanceStatusMaster & {
  abbr: string;
  colorClass: string;
  legacyColorClass: string;
  dotClass: string;
};

interface AttendanceStatusContextValue {
  statuses: AugmentedAttendanceStatus[];
  statusByCode: Record<string, AugmentedAttendanceStatus>;
  statusByAbbr: Record<string, AugmentedAttendanceStatus>;
  shortcuts: Record<string, string>;
  isLoading: boolean;
  resolveColor: (code: string) => string;
  resolveStatus: (code: string) => AugmentedAttendanceStatus;
}

export const AttendanceStatusContext = createContext<AttendanceStatusContextValue | undefined>(undefined);

function registerStatus(
  statusByCode: Record<string, AugmentedAttendanceStatus>,
  statusByAbbr: Record<string, AugmentedAttendanceStatus>,
  augmented: AugmentedAttendanceStatus,
  key: string,
) {
  const normalized = key.trim().toUpperCase();
  if (!normalized) return;
  statusByCode[normalized] = augmented;
  statusByAbbr[normalized] = augmented;
}

export function AttendanceStatusProvider({ children }: { children: ReactNode }) {
  const { data: matrixLegend = [], isLoading } = useMatrixLegend();

  const contextValue = useMemo(() => {
    const statuses: AugmentedAttendanceStatus[] = [];
    const statusByCode: Record<string, AugmentedAttendanceStatus> = {};
    const statusByAbbr: Record<string, AugmentedAttendanceStatus> = {};

    for (const item of matrixLegend) {
      const code = item.code.trim().toUpperCase();
      const abbr = resolveStatusAbbr(item);

      const augmented: AugmentedAttendanceStatus = {
        ...item,
        code,
        abbr,
        colorClass: resolveStatusColor(item),
        legacyColorClass: resolveLegacyStatusColor(item),
        dotClass: resolveStatusDotClass(item),
      };

      statuses.push(augmented);
      registerStatus(statusByCode, statusByAbbr, augmented, code);
      if (abbr !== code) {
        registerStatus(statusByCode, statusByAbbr, augmented, abbr);
      }
    }

    for (const augmented of statuses) {
      const legacyKeys = LEGACY_STATUS_ALIASES[augmented.code] ?? [];
      for (const legacyKey of legacyKeys) {
        registerStatus(statusByCode, statusByAbbr, augmented, legacyKey);
      }
    }

    const missingRecord =
      statusByCode.MR ??
      statusByCode.MISSING_RECORD ??
      createMissingRecordFallback();

    registerStatus(statusByCode, statusByAbbr, missingRecord, "MR");
    registerStatus(statusByCode, statusByAbbr, missingRecord, "MISSING_RECORD");
    registerStatus(statusByCode, statusByAbbr, missingRecord, "NC");

    if (!statuses.some((s) => s.code === missingRecord.code)) {
      statuses.push(missingRecord);
    }

    const shortcuts = buildShortcutMap(statuses);

    const resolveColor = (code: string) => {
      const normalized = code.trim().toUpperCase();
      const status = statusByCode[normalized] || statusByAbbr[normalized];
      return status?.colorClass || DEFAULT_MATRIX_STATUS_COLOR;
    };

    const resolveStatus = (code: string): AugmentedAttendanceStatus => {
      const normalized = (code || "MR").trim().toUpperCase() || "MR";
      return (
        statusByAbbr[normalized] ??
        statusByCode[normalized] ??
        missingRecord
      );
    };

    return {
      statuses,
      statusByCode,
      statusByAbbr,
      shortcuts,
      isLoading,
      resolveColor,
      resolveStatus,
    };
  }, [matrixLegend, isLoading]);

  return (
    <AttendanceStatusContext.Provider value={contextValue}>
      {children}
    </AttendanceStatusContext.Provider>
  );
}

export function useAttendanceStatuses() {
  const context = useContext(AttendanceStatusContext);
  if (context === undefined) {
    throw new Error("useAttendanceStatuses must be used within an AttendanceStatusProvider");
  }
  return context;
}
