import api from "../../../api/client";

export interface ShiftDefinition {
  id: string;
  name: string;
  code: string;
}

export interface AdminHolidayRow {
  id: string;
  holiday_calendar_id: string;
  calendar: {
    id: string;
    code: string;
    name: string;
    calendar_year: number;
    branch_id: string | null;
  };
  holiday_date: string;
  name: string;
  holiday_type: string;
  description?: string;
  is_active: boolean;
  shift_ids?: string[];
  shifts: ShiftDefinition[];
}

export interface EmployeeMyHolidaysResponse {
  holidays: Array<{
    id: string;
    name: string;
    date: string;
    holiday_type: string;
    is_optional: boolean;
    shifts?: ShiftDefinition[];
  }>;
  message: string | null;
}

function unwrap<T>(payload: unknown): T {
  const data = payload as { data?: T };
  return (data?.data ?? payload) as T;
}

export async function getHolidays(params?: {
  year?: number;
  branch_id?: string;
  shift_id?: string;
}) {
  const response = await api.get("/leave/admin/holidays", { params });
  return unwrap<AdminHolidayRow[]>(response.data);
}

export async function getHolidaysForShift(shiftId: string, year?: number) {
  return getHolidays({ shift_id: shiftId, ...(year ? { year } : {}) });
}

export async function createHoliday(data: {
  date: string;
  name: string;
  type: string;
  branch_ids: string[];
  shift_ids?: string[];
  company_id?: string;
}) {
  const response = await api.post("/leave/admin/holidays", data);
  return unwrap<AdminHolidayRow[]>(response.data);
}

export async function updateHoliday(
  id: string,
  data: {
    date?: string;
    name?: string;
    type?: string;
    shift_ids?: string[];
  },
) {
  const response = await api.put(`/leave/admin/holidays/${id}/`, data);
  return unwrap<AdminHolidayRow>(response.data);
}

export async function deleteHoliday(id: string) {
  const response = await api.delete(`/leave/admin/holidays/${id}/`);
  return response.data;
}

export async function getHolidayShifts(holidayId: string) {
  const response = await api.get(`/leave/admin/holidays/${holidayId}/shifts/`);
  return unwrap<ShiftDefinition[]>(response.data);
}

export async function getMyHolidays(params?: { year?: number; upcoming?: boolean }) {
  const response = await api.get("/leave/ess/holidays", {
    params: params?.year ? { year: params.year } : undefined,
  });
  const rows = Array.isArray(response.data)
    ? response.data
    : (response.data?.data ?? response.data?.results ?? []);

  let holidays = (rows as Array<Record<string, unknown>>).map((row) => ({
    id: String(row.id ?? ""),
    name: String(row.name ?? ""),
    date: String(row.date ?? row.holiday_date ?? ""),
    holiday_type: String(row.holiday_type ?? row.type ?? ""),
    is_optional: Boolean(row.is_optional ?? row.holiday_type === "OPTIONAL"),
    shifts: Array.isArray(row.shifts)
      ? (row.shifts as ShiftDefinition[])
      : undefined,
  }));

  if (params?.upcoming) {
    const today = new Date().toISOString().slice(0, 10);
    holidays = holidays.filter((h) => h.date >= today);
  }

  return {
    holidays,
    message: null,
  } satisfies EmployeeMyHolidaysResponse;
}

export async function listShiftDefinitions() {
  const response = await api.get("/leave/admin/shift-definitions/");
  return unwrap<ShiftDefinition[]>(response.data);
}

export async function listMasterBranches() {
  const response = await api.get("/masters/hr-setup/branches/", {
    params: { page_size: 200 },
  });
  const rows = (response.data?.results ?? response.data ?? []) as Array<{
    id: string;
    code: string;
    name: string;
  }>;
  return rows;
}
