export type AttendanceDateMode = "single" | "range" | "month";

export type AttendanceCommonFilterValues = {
  search: string;
  employeeId: string;
  department: string;
  location: string;
  shift: string;
  dateFrom: Date | null;
  dateTo: Date | null;
  attendanceStatus: string;
  team: string;
  manager: string;
  swipeType?: string;
};

export type AttendanceFilterOptions = {
  departments: Array<{ id: string; name: string }>;
  locations: Array<{ id: string; name: string }>;
  shifts: Array<{ id: string; code: string; name: string }>;
  teams: Array<{ id: string; name: string }>;
};

export type AttendanceFilterBarConfig = {
  dateMode?: AttendanceDateMode;
  /** When dateMode is month, show month/year in the More popover instead of the main bar */
  monthYearInAdvanced?: boolean;
  showEmployeeId?: boolean;
  showLocation?: boolean;
  showShift?: boolean;
  showAttendanceStatus?: boolean;
  showManager?: boolean;
  showAdvanced?: boolean;
  showSwipeType?: boolean;
};

export const DEFAULT_FILTER_CONFIG: AttendanceFilterBarConfig = {
  dateMode: "single",
  showEmployeeId: false,
  showLocation: false,
  showShift: false,
  showAttendanceStatus: false,
  showManager: false,
  showAdvanced: true,
};
