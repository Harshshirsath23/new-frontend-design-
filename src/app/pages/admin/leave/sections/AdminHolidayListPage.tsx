import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  format,
  startOfMonth,
  endOfMonth,
  eachDayOfInterval,
  isSameMonth,
  startOfWeek,
  endOfWeek,
  addMonths,
  subMonths,
} from "date-fns";
import { motion } from "motion/react";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Pencil,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { cn } from "../../../../components/ui/utils";
import {
  createHoliday,
  deleteHoliday,
  getHolidays,
  listMasterBranches,
  listShiftDefinitions,
  updateHoliday,
  type AdminHolidayRow,
} from "../../../../modules/adminLeave/holidayService";

// ─── Constants ───────────────────────────────────────────────────────────────

const HOLIDAY_TYPES = [
  { value: "NATIONAL", label: "National" },
  { value: "RESTRICTED", label: "Restricted" },
  { value: "OPTIONAL", label: "Optional" },
  { value: "COMPANY", label: "Company" },
];

type HolidayFormState = {
  date: string;
  name: string;
  type: string;
  branch_ids: string[];
  shift_ids: string[];
};

const EMPTY_FORM: HolidayFormState = {
  date: "",
  name: "",
  type: "NATIONAL",
  branch_ids: [],
  shift_ids: [],
};

// Maps holiday_type → a colour token used for both the calendar cell tint and the badge
const TYPE_COLOR: Record<
  string,
  { bg: string; border: string; dot: string; text: string; badge: string }
> = {
  NATIONAL: {
    bg: "bg-[#3B82F6]/8 dark:bg-[#3B82F6]/15",
    border: "border-[#3B82F6]/25 dark:border-[#3B82F6]/35",
    dot: "#3B82F6",
    text: "text-[#3B82F6]",
    badge: "bg-blue-500/10 text-blue-600 border-blue-200 dark:border-blue-800",
  },
  RESTRICTED: {
    bg: "bg-[#F97316]/8 dark:bg-[#F97316]/15",
    border: "border-[#F97316]/25 dark:border-[#F97316]/35",
    dot: "#F97316",
    text: "text-[#F97316]",
    badge: "bg-orange-500/10 text-orange-600 border-orange-200 dark:border-orange-800",
  },
  OPTIONAL: {
    bg: "bg-[#8B5CF6]/8 dark:bg-[#8B5CF6]/15",
    border: "border-[#8B5CF6]/25 dark:border-[#8B5CF6]/35",
    dot: "#8B5CF6",
    text: "text-[#8B5CF6]",
    badge:
      "bg-violet-500/10 text-violet-600 border-violet-200 dark:border-violet-800",
  },
  COMPANY: {
    bg: "bg-[#10B981]/8 dark:bg-[#10B981]/15",
    border: "border-[#10B981]/25 dark:border-[#10B981]/35",
    dot: "#10B981",
    text: "text-[#10B981]",
    badge:
      "bg-emerald-500/10 text-emerald-600 border-emerald-200 dark:border-emerald-800",
  },
};

const DEFAULT_COLOR = {
  bg: "bg-white/40 dark:bg-[#0F172A]/40",
  border: "border-[rgba(15,23,42,0.04)] dark:border-[rgba(255,255,255,0.04)]",
  dot: "#9CA3AF",
  text: "text-muted-foreground",
  badge: "bg-secondary text-muted-foreground border-border",
};

function getColor(type?: string) {
  return (type && TYPE_COLOR[type]) ?? DEFAULT_COLOR;
}

// ─── Holiday Calendar ─────────────────────────────────────────────────────────

interface HolidayCalProps {
  holidays: AdminHolidayRow[];
  currentDate: Date;
  onEdit: (h: AdminHolidayRow) => void;
}

function HolidayCalendarGrid({ holidays, currentDate, onEdit }: HolidayCalProps) {
  const monthStart = startOfMonth(currentDate);
  const monthEnd = endOfMonth(monthStart);
  const calendarDays = eachDayOfInterval({
    start: startOfWeek(monthStart),
    end: endOfWeek(monthEnd),
  });

  // Index holidays by date string for O(1) lookup
  const byDate = useMemo(() => {
    const map: Record<string, AdminHolidayRow[]> = {};
    for (const h of holidays) {
      const key = h.holiday_date;
      if (!map[key]) map[key] = [];
      map[key].push(h);
    }
    return map;
  }, [holidays]);

  return (
    <div className="w-full rounded-[24px] overflow-hidden border border-[rgba(15,23,42,0.06)] dark:border-[rgba(255,255,255,0.06)] bg-white/72 dark:bg-[#0F172A]/72 backdrop-blur-md shadow-sm transition-all duration-300">

      {/* Week Header */}
      <div className="grid grid-cols-7 border-b border-[rgba(15,23,42,0.06)] dark:border-[rgba(255,255,255,0.06)] px-4 py-3">
        {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => (
          <div
            key={day}
            className="text-center text-[11px] font-semibold tracking-[0.18em] uppercase text-slate-500 dark:text-slate-400"
          >
            {day}
          </div>
        ))}
      </div>

      {/* Grid */}
      <div className="grid grid-cols-7 gap-1.5 p-1.5 bg-black/[0.02] dark:bg-white/[0.02]">
        {calendarDays.map((day) => {
          const dateStr = format(day, "yyyy-MM-dd");
          const dayHolidays = byDate[dateStr] ?? [];
          const primary = dayHolidays[0]; // first holiday drives the cell colour
          const isCurrentMonth = isSameMonth(day, monthStart);
          const color = getColor(primary?.holiday_type);

          return (
            <motion.button
              key={dateStr}
              type="button"
              disabled={!isCurrentMonth}
              initial={{ opacity: 0 }}
              animate={{ opacity: isCurrentMonth ? 1 : 0.28 }}
              whileHover={{
                scale: isCurrentMonth && primary ? 1.025 : 1,
                y: isCurrentMonth && primary ? -1.5 : 0,
              }}
              transition={{ duration: 0.2, ease: "easeOut" }}
              onClick={() => {
                if (primary && isCurrentMonth) onEdit(primary);
              }}
              className={cn(
                "relative h-[94px] w-full overflow-hidden rounded-2xl border p-2.5 flex flex-col justify-between text-left transition-all duration-300",
                primary ? `${color.bg} ${color.border}` : "bg-white/40 dark:bg-[#0F172A]/40 border-[rgba(15,23,42,0.04)] dark:border-[rgba(255,255,255,0.04)]",
                !isCurrentMonth && "opacity-25 cursor-default",
                primary && isCurrentMonth && "cursor-pointer"
              )}
            >
              {/* Top row: date number + type dot */}
              <div className="relative z-10 flex items-center justify-between w-full">
                <div className="flex items-center justify-center w-6 h-6 rounded-full text-xs font-bold text-[#0F172A] dark:text-[#F8FAFC]">
                  {format(day, "d")}
                </div>
                {primary && (
                  <span
                    className="w-1.5 h-1.5 rounded-full flex-shrink-0"
                    style={{ backgroundColor: color.dot }}
                  />
                )}
              </div>

              {/* Bottom row: holiday name + overflow badge */}
              <div className="relative z-10 flex flex-col gap-0.5 mt-auto w-full">
                {primary && (
                  <span
                    className={cn(
                      "text-[10px] font-bold tracking-wide uppercase leading-tight truncate",
                      color.text
                    )}
                  >
                    {primary.name}
                  </span>
                )}
                {dayHolidays.length > 1 && (
                  <span className="text-[9px] font-semibold text-muted-foreground">
                    +{dayHolidays.length - 1} more
                  </span>
                )}
              </div>
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}

// ─── Legend ───────────────────────────────────────────────────────────────────

function CalendarLegend() {
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-2 px-1">
      {Object.entries(TYPE_COLOR).map(([type, color]) => (
        <div key={type} className="flex items-center gap-1.5">
          <span
            className="w-2 h-2 rounded-full flex-shrink-0"
            style={{ backgroundColor: color.dot }}
          />
          <span className="text-[11px] font-semibold text-muted-foreground capitalize">
            {type.charAt(0) + type.slice(1).toLowerCase()}
          </span>
        </div>
      ))}
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export function AdminHolidayListPage() {
  const currentYear = new Date().getFullYear();
  const [year, setYear] = useState(currentYear);
  const [calendarDate, setCalendarDate] = useState(new Date(currentYear, 0, 1));
  const queryClient = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<AdminHolidayRow | null>(null);
  const [form, setForm] = useState<HolidayFormState>(EMPTY_FORM);
  const [error, setError] = useState<string | null>(null);

  const holidaysQ = useQuery({
    queryKey: ["admin-holidays", year],
    queryFn: () => getHolidays({ year }),
  });

  const branchesQ = useQuery({
    queryKey: ["admin-holiday-branches"],
    queryFn: listMasterBranches,
  });

  const shiftsQ = useQuery({
    queryKey: ["admin-shift-definitions"],
    queryFn: listShiftDefinitions,
  });

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (editing) {
        return updateHoliday(editing.id, {
          date: form.date,
          name: form.name,
          type: form.type,
          shift_ids: form.shift_ids,
        });
      }
      return createHoliday(form);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-holidays"] });
      setModalOpen(false);
      setEditing(null);
      setForm(EMPTY_FORM);
      setError(null);
    },
    onError: (err: Error) => setError(err.message),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteHoliday(id),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["admin-holidays"] }),
  });

  const holidays = holidaysQ.data ?? [];
  const branches = branchesQ.data ?? [];
  const shifts = shiftsQ.data ?? [];

  // Sync calendarDate year whenever year selector changes
  const handleYearChange = (y: number) => {
    setYear(y);
    setCalendarDate((prev) => new Date(y, prev.getMonth(), 1));
  };

  const openCreate = () => {
    setEditing(null);
    setForm({
      ...EMPTY_FORM,
      branch_ids: branches.length === 1 ? [branches[0].id] : [],
    });
    setError(null);
    setModalOpen(true);
  };

  const openEdit = (holiday: AdminHolidayRow) => {
    setEditing(holiday);
    setForm({
      date: holiday.holiday_date,
      name: holiday.name,
      type: holiday.holiday_type,
      branch_ids: holiday.calendar.branch_id ? [holiday.calendar.branch_id] : [],
      shift_ids: (holiday.shifts ?? []).map((s) => s.id),
    });
    setError(null);
    setModalOpen(true);
  };

  const toggleBranch = (id: string) =>
    setForm((prev) => ({
      ...prev,
      branch_ids: prev.branch_ids.includes(id)
        ? prev.branch_ids.filter((b) => b !== id)
        : [...prev.branch_ids, id],
    }));

  const toggleShift = (id: string) =>
    setForm((prev) => ({
      ...prev,
      shift_ids: prev.shift_ids.includes(id)
        ? prev.shift_ids.filter((s) => s !== id)
        : [...prev.shift_ids, id],
    }));

  if (holidaysQ.error) {
    return (
      <div className="flat-card bg-card p-6 text-center">
        <p className="text-sm text-rose-600 font-semibold">Failed to load holidays</p>
        <p className="text-xs text-muted-foreground mt-1">
          {holidaysQ.error instanceof Error
            ? holidaysQ.error.message
            : "Unknown error"}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">

      {/* ── Top Bar ─────────────────────────────────────────────────────────── */}
      <div className="flat-card bg-card p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <CalendarDays className="w-4 h-4 text-muted-foreground" />
            <h2 className="text-base font-semibold text-foreground">Holidays</h2>
            <div className="flex items-center gap-1.5 ml-2">
              <label className="text-xs font-semibold text-muted-foreground">Year</label>
              <select
                className="rounded-lg border border-border px-2 py-1 text-xs bg-card"
                value={year}
                onChange={(e) => handleYearChange(Number(e.target.value))}
              >
                {[currentYear - 1, currentYear, currentYear + 1].map((y) => (
                  <option key={y} value={y}>{y}</option>
                ))}
              </select>
            </div>
          </div>
          <button
            type="button"
            className="px-3 py-2 rounded-lg text-xs font-semibold bg-foreground text-primary-foreground inline-flex items-center gap-2 self-start sm:self-auto"
            onClick={openCreate}
          >
            <Plus className="w-4 h-4" />
            Add Holiday
          </button>
        </div>
      </div>

      {/* ── Split layout: Calendar left + Table right ────────────────────── */}
      <div className="grid grid-cols-1 xl:grid-cols-[1fr_420px] gap-6 items-start">

        {/* ── Calendar ─────────────────────────────────────────────────────── */}
        <div className="space-y-4">

          {/* Month nav */}
          <div className="flex items-center justify-between px-1">
            <CalendarLegend />
            <div className="flex items-center gap-2 flex-shrink-0 ml-4">
              <button
                type="button"
                onClick={() => setCalendarDate((d) => subMonths(d, 1))}
                className="h-7 w-7 rounded-lg border border-border flex items-center justify-center hover:bg-secondary transition-colors"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <span className="text-sm font-bold text-foreground min-w-[120px] text-center">
                {format(calendarDate, "MMMM yyyy")}
              </span>
              <button
                type="button"
                onClick={() => setCalendarDate((d) => addMonths(d, 1))}
                className="h-7 w-7 rounded-lg border border-border flex items-center justify-center hover:bg-secondary transition-colors"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <HolidayCalendarGrid
            holidays={holidays}
            currentDate={calendarDate}
            onEdit={openEdit}
          />
        </div>

        {/* ── Table ────────────────────────────────────────────────────────── */}
        <div className="flat-card bg-card overflow-hidden">
          <div className="px-4 py-3 border-b border-border/60 flex items-center justify-between">
            <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest">
              All Holidays — {year}
            </p>
            <span className="text-[11px] font-semibold text-muted-foreground bg-secondary rounded-full px-2.5 py-0.5">
              {holidays.length}
            </span>
          </div>

          <div className="overflow-y-auto max-h-[620px]">
            <table className="w-full text-sm">
              <thead className="bg-secondary/60 border-b border-border sticky top-0 z-10">
                <tr>
                  <th className="px-4 py-2.5 text-left text-[10px] font-bold uppercase tracking-widest text-muted-foreground whitespace-nowrap">
                    Date
                  </th>
                  <th className="px-4 py-2.5 text-left text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                    Name
                  </th>
                  <th className="px-4 py-2.5 text-left text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                    Type
                  </th>
                  <th className="px-4 py-2.5 text-right text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody>
                {holidays
                  .slice()
                  .sort((a, b) => a.holiday_date.localeCompare(b.holiday_date))
                  .map((holiday) => {
                    const color = getColor(holiday.holiday_type);
                    return (
                      <tr
                        key={holiday.id}
                        className="border-b border-border/50 hover:bg-secondary/30 transition-colors"
                      >
                        <td className="px-4 py-2.5 text-muted-foreground whitespace-nowrap text-xs font-medium">
                          {holiday.holiday_date}
                        </td>
                        <td className="px-4 py-2.5 font-semibold text-foreground text-xs">
                          {holiday.name}
                        </td>
                        <td className="px-4 py-2.5">
                          <span
                            className={cn(
                              "inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide",
                              color.badge
                            )}
                          >
                            {holiday.holiday_type}
                          </span>
                        </td>
                        <td className="px-4 py-2.5">
                          <div className="flex justify-end gap-1">
                            <button
                              type="button"
                              className="p-1.5 rounded-md hover:bg-secondary transition-colors"
                              onClick={() => openEdit(holiday)}
                            >
                              <Pencil className="w-3.5 h-3.5 text-muted-foreground" />
                            </button>
                            <button
                              type="button"
                              className="p-1.5 rounded-md hover:bg-rose-50 dark:hover:bg-rose-950/40 text-rose-500 transition-colors"
                              onClick={() => {
                                if (window.confirm(`Delete "${holiday.name}"?`)) {
                                  deleteMutation.mutate(holiday.id);
                                }
                              }}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                {!holidays.length && (
                  <tr>
                    <td
                      colSpan={4}
                      className="px-4 py-10 text-center text-xs text-muted-foreground"
                    >
                      No holidays configured for {year}.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* ── Modal ────────────────────────────────────────────────────────────── */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-card border border-border shadow-xl">
            <div className="flex items-center justify-between px-6 py-4 border-b border-border">
              <h3 className="font-semibold">
                {editing ? "Edit Holiday" : "Add Holiday"}
              </h3>
              <button type="button" onClick={() => setModalOpen(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              {error && <p className="text-sm text-rose-600">{error}</p>}
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-muted-foreground">Date</span>
                <input
                  type="date"
                  className="w-full rounded-lg border border-border px-3 py-2 text-sm bg-card"
                  value={form.date}
                  onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))}
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-muted-foreground">Name</span>
                <input
                  type="text"
                  className="w-full rounded-lg border border-border px-3 py-2 text-sm bg-card"
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-muted-foreground">Type</span>
                <select
                  className="w-full rounded-lg border border-border px-3 py-2 text-sm bg-card"
                  value={form.type}
                  onChange={(e) => setForm((f) => ({ ...f, type: e.target.value }))}
                >
                  {HOLIDAY_TYPES.map((t) => (
                    <option key={t.value} value={t.value}>{t.label}</option>
                  ))}
                </select>
              </label>
              {!editing && (
                <div className="space-y-2">
                  <span className="text-xs font-semibold text-muted-foreground">Branches</span>
                  <div className="max-h-36 overflow-y-auto rounded-lg border border-border p-2 space-y-1">
                    {branches.map((branch) => (
                      <label
                        key={branch.id}
                        className="flex items-center gap-2 text-sm cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={form.branch_ids.includes(branch.id)}
                          onChange={() => toggleBranch(branch.id)}
                        />
                        {branch.code} — {branch.name}
                      </label>
                    ))}
                    {!branches.length && (
                      <p className="text-xs text-muted-foreground">No branches found.</p>
                    )}
                  </div>
                </div>
              )}
              <div className="space-y-2">
                <span className="text-xs font-semibold text-muted-foreground">
                  Applicable Shifts
                </span>
                <div className="max-h-36 overflow-y-auto rounded-lg border border-border p-2 space-y-1">
                  {shifts.map((shift) => (
                    <label
                      key={shift.id}
                      className="flex items-center gap-2 text-sm cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={form.shift_ids.includes(shift.id)}
                        onChange={() => toggleShift(shift.id)}
                      />
                      {shift.code} — {shift.name}
                    </label>
                  ))}
                  {!shifts.length && (
                    <p className="text-xs text-muted-foreground">No shifts found.</p>
                  )}
                </div>
              </div>
            </div>
            <div className="px-6 py-4 border-t border-border flex justify-end gap-2">
              <button
                type="button"
                className="px-4 py-2 rounded-lg text-sm border border-border"
                onClick={() => setModalOpen(false)}
              >
                Cancel
              </button>
              <button
                type="button"
                className={cn(
                  "px-4 py-2 rounded-lg text-sm font-semibold bg-foreground text-primary-foreground",
                  saveMutation.isPending && "opacity-60"
                )}
                disabled={
                  saveMutation.isPending ||
                  !form.date ||
                  !form.name ||
                  (!editing && form.branch_ids.length === 0)
                }
                onClick={() => saveMutation.mutate()}
              >
                {saveMutation.isPending
                  ? "Saving…"
                  : editing
                  ? "Update"
                  : "Create"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}