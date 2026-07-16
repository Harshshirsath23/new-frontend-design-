import { format } from "date-fns";
import type { AttendanceCommonFilterValues } from "./types";

export function createDefaultAttendanceFilters(): AttendanceCommonFilterValues {
  const today = new Date();
  return {
    search: "",
    employeeId: "",
    department: "all",
    location: "all",
    shift: "all",
    dateFrom: today,
    dateTo: today,
    attendanceStatus: "all",
    team: "all",
    manager: "all",
  };
}

export function resetAttendanceFilters(
  dateMode: "single" | "range" | "month" = "single",
): AttendanceCommonFilterValues {
  const base = createDefaultAttendanceFilters();
  if (dateMode === "month") {
    const now = new Date();
    base.dateFrom = new Date(now.getFullYear(), now.getMonth(), 1);
    base.dateTo = new Date(now.getFullYear(), now.getMonth() + 1, 0);
  }
  return base;
}

export function toDepartmentId(department: string): string | undefined {
  return department !== "all" ? department : undefined;
}

export function toOptionalId(value: string): string | undefined {
  return value !== "all" ? value : undefined;
}

export function formatDateParam(date: Date | null | undefined): string | undefined {
  return date ? format(date, "yyyy-MM-dd") : undefined;
}

export function combineSearch(filters: AttendanceCommonFilterValues): string | undefined {
  const parts = [filters.search, filters.employeeId].map((s) => s.trim()).filter(Boolean);
  return parts.length ? parts.join(" ") : undefined;
}

export function getMonthYear(filters: AttendanceCommonFilterValues) {
  const d = filters.dateFrom ?? new Date();
  return { month: d.getMonth() + 1, year: d.getFullYear() };
}
