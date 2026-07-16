import { useState, useMemo, useEffect, useCallback, memo, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  Download,
  Upload,
  RefreshCw,
  Home,
  ChevronRight,
  ChevronLeft,
  FileSpreadsheet,
  Printer,
  ChevronDown,
  Search,
  Filter,
  Calendar as CalendarIcon,
  Info,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Clock,
  User,
  Building2,
  Users,
  Briefcase,
  Zap,
  Edit2,
  Lock,
  Unlock,
  Eye,
  FileText,
  SlidersHorizontal,
  Mail,
  Phone,
  Calendar,
  ShieldCheck,
  History,
  TrendingUp,
  X,
  Plus,
  Save,
  Check,
  Trash2,
} from "lucide-react";
import { Button } from "../../../components/ui/button";
import { KebabMenu } from "../../../components/ui/KebabMenu";
import { useEmployee } from "../../../context/EmployeeContext";
import * as XLSX from "xlsx";
import {
  useMatrixGrid,
  useMatrixDepartments,
  useUpdateMatrixDayStatus,
  useImportMatrix,
  useMatrixSummary,
  useExportMatrix,
  useMatrixLockStatus,
  useLockMatrixAttendance,
  useUnlockMatrixAttendance,
  useEmployeeDayDetail,
} from "../../../modules/attendance/hooks";
import { useAttendanceOverride } from "../../../../hooks/useAdminAttendance";
import { useAttendanceStatuses } from "../../../context/AttendanceStatusContext";
import { invalidateAttendanceData } from "../../../modules/attendance/queryInvalidation";
import {
  pollMatrixExportStatus,
  pollMatrixImportStatus,
  downloadMatrixExportFile,
} from "../../../modules/attendance/api";


import { AlertCircle, Loader2 } from "lucide-react";
import { cn } from "../../../components/ui/utils";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "../../../components/ui/dialog";
import { Input } from "../../../components/ui/input";
import { Label } from "../../../components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../../components/ui/select";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "../../../components/ui/popover";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "../../../components/ui/tooltip";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "../../../components/ui/sheet";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuTrigger,
  ContextMenuSeparator,
} from "../../../components/ui/context-menu";
import {
  format,
  startOfMonth,
  endOfMonth,
  eachDayOfInterval,
  isSameDay,
  addMonths,
  subMonths,
  parseISO,
} from "date-fns";
import { motion } from "motion/react";
import {
  AttendanceModuleFilterBar,
  createDefaultAttendanceFilters,
  resetAttendanceFilters,
  getMonthYear,
  toDepartmentId,
  toOptionalId,
  combineSearch,
  useAttendanceModuleFilterOptions,
  attendanceAdminRoot,
  attendanceAdminScroll,
  attendanceAdminInner,
} from "../../../components/attendance/attendanceFilter";
import {
  getMatrixModificationCellClasses,
  getModificationLabel,
  formatMatrixStatusCode,
  formatModifiedOn,
  MATRIX_MODIFICATION_LEGEND,
  type MatrixCellData,
} from "../../../components/attendance/matrix/matrixModification";
import {
  resolveMatrixKeyboardStatus,
  canAppendMatrixKeyboardKey,
  canMatrixKeyboardApplyOnTab,
} from "../../../utils/attendanceStatusUtils";

// --- Types & Constants ---
type MatrixStatusLegendEntry = {
  code: string;
  label: string;
  displayCode: string;
  color: string;
};

function toStatusLabel(value: string) {
  return value.replace(/_/g, " ").replace(/\b\w/g, (ch) => ch.toUpperCase());
}

function buildStatusDisplayCode(code: string, label: string) {
  const normalizedCode = code.trim().toUpperCase();
  const fallback = normalizedCode.replace(/[^A-Z0-9]/g, "");
  if (["P", "A", "L", "H", "HO", "WO", "HD", "MR", "R", "OD", "OT", "WFH"].includes(normalizedCode)) {
    return normalizedCode;
  }
  const words = label
    .split(/\s+/)
    .map((part) => part.replace(/[^A-Za-z0-9]/g, ""))
    .filter(Boolean);
  const abbreviation = words.length > 1
    ? words.map((part) => part[0].toUpperCase()).join("").slice(0, 3)
    : (words[0] ?? fallback).slice(0, 3).toUpperCase();
  return abbreviation || fallback || normalizedCode.slice(0, 3);
}

function isFutureDate(dateKey: string): boolean {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(`${dateKey}T00:00:00`);
  return target > today;
}

function getStatusColorClass(item: any) {
  if (item.is_present_equivalent) {
    return "bg-emerald-50 text-emerald-700 border-emerald-200";
  }
  if (item.counts_as_leave) {
    return "bg-blue-50 text-blue-700 border-blue-200";
  }
  if (item.is_paid === false && !item.is_present_equivalent && !item.counts_as_leave) {
    return "bg-rose-50 text-rose-700 border-rose-200";
  }
  // Fallbacks
  const normalized = `${item.code} ${item.label}`.toUpperCase();
  if (normalized.includes("HOLIDAY")) {
    return "bg-amber-50 text-amber-700 border-amber-200";
  }
  if (normalized.includes("WEEK OFF") || normalized.includes("WEEK_OFF") || normalized.includes("REST")) {
    return "bg-slate-100 text-slate-600 border-slate-200";
  }
  if (normalized.includes("HALF DAY")) {
    return "bg-orange-50 text-orange-700 border-orange-200";
  }
  return "bg-slate-100 text-slate-600 border-slate-200";
}

// --- Sub-components ---

function MatrixModificationDetails({ cellData }: { cellData: MatrixCellData }) {
  if (!cellData.modification_type) return null;
  return (
    <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-2.5 space-y-1.5 text-[10px]">
      <p className="font-black text-slate-500 uppercase tracking-widest">Modification</p>
      <div className="grid grid-cols-2 gap-x-2 gap-y-1">
        <span className="text-slate-400 font-semibold">Original</span>
        <span className="font-bold text-slate-700">{formatMatrixStatusCode(cellData.original_status_code)}</span>
        <span className="text-slate-400 font-semibold">Updated</span>
        <span className="font-bold text-emerald-700">{formatMatrixStatusCode(cellData.updated_status_code ?? cellData.status)}</span>
        <span className="text-slate-400 font-semibold">Type</span>
        <span className="font-bold text-slate-800">{getModificationLabel(cellData.modification_type)}</span>
        <span className="text-slate-400 font-semibold">By</span>
        <span className="font-bold text-blue-700">{cellData.modified_by || "—"}</span>
        <span className="text-slate-400 font-semibold">On</span>
        <span className="font-bold text-slate-600 col-span-1">{formatModifiedOn(cellData.modified_on)}</span>
      </div>
    </div>
  );
}

const MatrixCell = memo(({ emp, day, onUpdate, onOpenDrawer, onOpenRemark, isFuture, isFocused, typedKeyIndicator, dynamicStatusCodes }: any) => {
  const { selectEmployee } = useEmployee();
  const dateKey = format(day, "yyyy-MM-dd");
  const cellData: MatrixCellData = emp.attendance?.[dateKey] || { status: "MR" };
  const status = cellData.status || "MR";
  const isLocked = !!cellData.is_locked;

  const { resolveStatus } = useAttendanceStatuses();
  const config = resolveStatus(status);

  const modificationClass = getMatrixModificationCellClasses(cellData.modification_type);
  const cellColorClass = modificationClass || config.colorClass;

  const cellNode = (
    <div
      className={cn(
        "w-full h-full min-h-[32px] rounded-md border flex items-center justify-center text-[10px] font-black transition-all duration-200 group relative overflow-hidden shadow-sm",
        cellColorClass,
        isLocked
          ? "opacity-70 cursor-not-allowed ring-1 ring-slate-300"
          : isFuture
            ? "opacity-60 cursor-not-allowed ring-1 ring-slate-200"
          : "cursor-pointer hover:scale-110 active:scale-95",
        isFocused ? "ring-2 ring-blue-500 ring-offset-1 z-10" : "",
      )}
      title={isFocused && typedKeyIndicator ? `Typed: ${typedKeyIndicator.toUpperCase()}` : ""}
    >
      {isFocused && typedKeyIndicator ? (
        <span className="text-blue-700 animate-pulse">{typedKeyIndicator.toUpperCase()}</span>
      ) : (
        status
      )}
      {isLocked && (
        <Lock className="w-2 h-2 absolute top-0.5 right-0.5 text-slate-500" />
      )}
    </div>
  );

  return (
    <Popover>
      <TooltipProvider delayDuration={200}>
        <Tooltip>
          <TooltipTrigger asChild>
            <PopoverTrigger asChild>{cellNode}</PopoverTrigger>
          </TooltipTrigger>

          {cellData.modification_type && (
            <TooltipContent
              side="top"
              sideOffset={5}
              className="!bg-[#1a1a1a] !border !border-zinc-700 !p-3 !shadow-xl"
            >
              <div style={{ color: "#020202", fontWeight: 700 }}>
                {getModificationLabel(cellData.modification_type)}
              </div>

              <div style={{ color: "#000000", marginTop: 4 }}>
                {formatMatrixStatusCode(cellData.original_status_code)} →{" "}
                {formatMatrixStatusCode(
                  cellData.updated_status_code ?? cellData.status
                )}
              </div>

              <div style={{ color: "#000000", marginTop: 4, fontSize: 12 }}>
                {cellData.modified_by} • {formatModifiedOn(cellData.modified_on)}
              </div>
            </TooltipContent>
          )}
        </Tooltip>
      </TooltipProvider>
      <PopoverContent
        className="w-72 p-3 z-[100]"
        style={{
          background: "#09090b",
          color: "#fff",
          border: "1px solid #3f3f46",
        }}
      >
        <div className="space-y-3">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2">
            <div className="flex flex-col">
              <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                {format(day, "dd MMM yyyy")}
              </span>
              <span className="text-[9px] font-bold text-slate-400 truncate w-32">
                {emp.name}
              </span>
            </div>
            <span
              className={cn(
                "px-2 py-0.5 rounded text-[10px] font-black uppercase",
                cellColorClass,
              )}
            >
              {cellData.modification_type
                ? getModificationLabel(cellData.modification_type)
                : config.label}
            </span>
          </div>

          <MatrixModificationDetails cellData={cellData} />

          <div className="grid grid-cols-4 gap-1.5">
            {isFuture ? (
              <p className="col-span-4 text-[10px] text-slate-500 font-bold text-center py-2">
                Attendance cannot be modified for future dates.
              </p>
            ) : isLocked ? (
              <p className="col-span-4 text-[10px] text-slate-500 font-bold text-center py-2">
                This day is locked and cannot be edited.
              </p>
            ) : (
              useAttendanceStatuses().statuses
                .filter(s => s.is_active && s.code !== "MISSING_RECORD")
                .map((s) => (
                  <button
                    key={s.code}
                    className={cn(
                      "h-8 flex items-center justify-center rounded-lg text-[10px] font-black border transition-all hover:scale-110 active:scale-90",
                      (s.colorClass || "bg-slate-100"),
                      status === s.abbr
                        ? "ring-2 ring-slate-900 ring-offset-1"
                        : "opacity-60 hover:opacity-100",
                    )}
                    disabled={isFuture}
                    onClick={() => onUpdate(emp, dateKey, s.abbr)}
                  >
                    {s.abbr}
                  </button>
                ))
            )}
          </div>

          <div className="pt-2 border-t border-slate-100 grid grid-cols-2 gap-2">
            <Button
              variant="outline"
              size="sm"
              className="h-8 text-[10px] font-black gap-2 rounded-xl"
              disabled={isFuture}
              onClick={() => selectEmployee(emp.id)}
            >
              <User className="w-3 h-3 text-blue-500" /> PROFILE
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="h-8 text-[10px] font-black gap-2 rounded-xl"
              disabled={isFuture}
              onClick={() => typeof onOpenRemark === 'function' && onOpenRemark(emp, dateKey)}
            >
              <Plus className="w-3 h-3 text-emerald-500" /> REMARK
            </Button>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
});

const PersonalAttendanceCalendar = ({ emp, month, dynamicStatusCodes }: any) => {
  const days = useMemo(() => {
    const start = startOfMonth(month);
    const end = endOfMonth(month);
    return eachDayOfInterval({ start, end });
  }, [month]);

  return (
    <div className="grid grid-cols-7 gap-2">
      {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
        <div
          key={d}
          className="text-center text-[9px] font-black text-slate-400 uppercase py-1"
        >
          {d}
        </div>
      ))}
      {Array.from({ length: days[0].getDay() }).map((_, i) => (
        <div key={`empty-${i}`} />
      ))}
      {days.map((day) => {
        const dateKey = format(day, "yyyy-MM-dd");
        const cellData: MatrixCellData = emp.attendance?.[dateKey] || { status: "MR" };
        const { resolveStatus } = useAttendanceStatuses();
        const config = resolveStatus(cellData.status || "MR");
        const modificationClass = getMatrixModificationCellClasses(cellData.modification_type);
        const cellColorClass = modificationClass || config.colorClass;
        return (
         <TooltipProvider key={dateKey} delayDuration={200}>
          <Tooltip>
            <TooltipTrigger asChild>
              <div
                className={cn(
                  "aspect-square rounded-xl border flex flex-col items-center justify-center relative group transition-all hover:scale-105",
                  cellColorClass,
                )}
              >
                <span className="text-[10px] font-black">{format(day, "d")}</span>
              </div>
            </TooltipTrigger>

            {cellData.modification_type && (
              <TooltipContent
                side="top"
                sideOffset={6}
                className="!bg-slate-900 !text-white !border !border-slate-700 !shadow-xl !p-2 !rounded-md"
              >
                <div className="space-y-1">
                  <p className="!text-white !font-bold">
                    {getModificationLabel(cellData.modification_type)}
                  </p>

                  <p className="!text-slate-200">
                    {formatMatrixStatusCode(cellData.original_status_code)}
                    {" → "}
                    {formatMatrixStatusCode(
                      cellData.updated_status_code ?? cellData.status
                    )}
                  </p>
                </div>
              </TooltipContent>
            )}
          </Tooltip>
        </TooltipProvider>
        );
      })}
    </div>
  );
};

export function AttendanceMatrixPage() {
  const queryClient = useQueryClient();
  const { selectEmployee } = useEmployee();
  const [filters, setFilters] = useState(() => resetAttendanceFilters("month"));
  const filterOptions = useAttendanceModuleFilterOptions(filters);
  const selectedMonth = filters.dateFrom ?? new Date();
  const { month: matrixMonth, year: matrixYear } = getMonthYear(filters);
  const deptFilter = toDepartmentId(filters.department);
  const teamFilter = toOptionalId(filters.team);
  const searchQuery = combineSearch(filters);

  const [page, setPage] = useState(1);
  const {
    data: matrixSummary,
    isLoading: matrixSummaryLoading,
    isError: matrixSummaryError,
    error: matrixSummaryErr,
    refetch: refetchMatrixSummary,
  } = useMatrixSummary(matrixYear, matrixMonth, deptFilter, searchQuery, teamFilter);
  const {
    data: matrixGridData,
    isLoading: matrixLoading,
    isFetching: matrixFetching,
    isError: matrixError,
    error: matrixErr,
    refetch: refetchMatrix,
  } = useMatrixGrid(
    matrixYear,
    matrixMonth,
    page,
    deptFilter,
    searchQuery,
    teamFilter,
  );
  const matrixRows = matrixGridData?.rows ?? [];
  const matrixMeta = matrixGridData?.meta;
  /** First paint only — avoid blank zero-cards + empty grid underneath skeletons. */
  const isInitialMatrixLoad = matrixLoading && !matrixGridData;
  const { data: matrixDepartments = [] } = useMatrixDepartments();
  const { statuses, statusByCode, statusByAbbr, isLoading: statusesLoading } = useAttendanceStatuses();
  const statusKeyMap = useMemo(() => {
    const map: Record<string, string> = {};
    statuses.forEach((status: any) => {
      if (status.abbr) {
        map[status.abbr.toLowerCase()] = status.abbr;
      }
      if (status.code) {
        map[status.code.toLowerCase()] = status.abbr;
      }
    });
    return map;
  }, [statuses]);
  const updateDayStatus = useUpdateMatrixDayStatus();
  const importMatrix = useImportMatrix();
  const exportMatrix = useExportMatrix();
  const { data: matrixLockStatus } = useMatrixLockStatus(
    matrixYear,
    matrixMonth,
  );
  const lockMatrix = useLockMatrixAttendance();
  const unlockMatrix = useUnlockMatrixAttendance();
  const [data, setData] = useState<typeof matrixRows>([]);
  const attendanceOverride = useAttendanceOverride();

  const [remarkTarget, setRemarkTarget] = useState<{ employeeId: string; date: string } | null>(null);
  const [showRemarkModal, setShowRemarkModal] = useState(false);
  const [remarkText, setRemarkText] = useState<string>("");
  const remarkDate = remarkTarget ? new Date(`${remarkTarget.date}T00:00:00`) : undefined;
  const { data: remarkDetail, isLoading: remarkLoading } = useEmployeeDayDetail(remarkTarget?.employeeId, remarkDate);

  useEffect(() => {
    setPage(1);
  }, [matrixYear, matrixMonth, deptFilter, teamFilter, searchQuery]);

  useEffect(() => {
    setData(matrixRows);
  }, [matrixRows]);

  // Grid Configuration State
  const [gridConfig, setGridConfig] = useState({
    density: "default",
    stickyEmployee: true,
    showSummaries: true,
  });

  const [selectedEmployee, setSelectedEmployee] = useState<any>(null);
  const [showDrawer, setShowDrawer] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [importPreview, setImportPreview] = useState<any[] | null>(null);
  const [importFile, setImportFile] = useState<File | null>(null);

  const cellRefs = useRef(new Map() as Map<string, HTMLTableCellElement>);
  const matrixScrollRef = useRef<HTMLDivElement>(null);
  const matrixRootRef = useRef<HTMLDivElement>(null);

  const MATRIX_EMPLOYEE_COL_WIDTH = 220;
  const MATRIX_SUMMARY_COL_WIDTH = 120;
  const MATRIX_HEADER_HEIGHT = 48;

  // Keyboard navigation state
  const [focusedCell, setFocusedCell] = useState<{ empIdx: number; dayIdx: number } | null>(null);
  const [typedKey, setTypedKey] = useState<string>("");

  // --- Dynamic Status Code Maps (driven from context) ---
  const dynamicStatusCodes = useMemo(() => {
    const map: Record<string, any> = {};
    for (const item of statuses) {
      map[item.abbr] = item;
      map[item.code] = item;
    }
    return map;
  }, [statuses]);

  const STATUS_UI_TO_CODE = useMemo(() => {
    const map: Record<string, string> = {};
    for (const item of statuses) {
      map[item.abbr] = item.code;
      if (item.label) map[item.label] = item.code;
      map[item.code] = item.code;
    }
    return map;
  }, [statuses]);

  const legendEntries = useMemo(() => {
    const uniqueCodes = new Set<string>();
    const result: { code: string; label: string; color: string; display_order: number }[] = [];
    for (const s of statuses) {
      if (!uniqueCodes.has(s.code) && s.code !== "MISSING_RECORD" && s.is_active !== false) {
        uniqueCodes.add(s.code);
        result.push({
          code: s.code,
          label: s.label,
          color: s.colorClass,
          display_order: s.display_order ?? 999
        });
      }
    }
    return result.sort((a, b) => a.display_order - b.display_order);
  }, [statuses]);

  const matrixDateMeta = useMemo(() => {
    const apiDates = matrixMeta?.dates;
    if (!apiDates?.length) return null;
    return Object.fromEntries(apiDates.map((d) => [d.date, d]));
  }, [matrixMeta?.dates]);

  const matrixDays = useMemo(() => {
    const apiDates = matrixMeta?.dates;
    if (apiDates?.length) {
      return apiDates.map((d) => new Date(`${d.date}T00:00:00`));
    }
    try {
      const start = startOfMonth(selectedMonth);
      const end = endOfMonth(selectedMonth);
      return eachDayOfInterval({ start, end });
    } catch {
      return [];
    }
  }, [matrixMeta?.dates, selectedMonth]);

  // --- Filtering Logic (department and search handled server-side) ---
  const filteredData = useMemo(() => {
    const list = data || [];
    const statusFilter = filters.attendanceStatus;
    if (!statusFilter || statusFilter === "all") {
      return list;
    }
    return list.filter((emp) => {
      const attendance = emp.attendance ?? {};
      return Object.keys(attendance).some((dateKey) => {
        const cell = attendance[dateKey];
        const abbr = cell?.status;
        if (!abbr) return false;
        
        const norm = abbr.trim().toUpperCase();
        if (norm === "MR" || norm === "NC") return false;

        const def = statusByAbbr[norm] || statusByCode[norm];

        switch (statusFilter) {
          case "present":
            if (def?.is_present_equivalent) return true;
            return norm === "P" || norm === "HD" || norm === "WFH" || norm === "OD" || norm === "OT";
          case "absent":
            if (def?.is_paid === false) return true;
            return norm === "A";
          case "leave":
            if (def?.counts_as_leave) return true;
            return norm.startsWith("L") || norm === "CL" || norm === "SL" || norm === "ML" || norm === "EL" || norm === "PL";
          case "holiday":
            return (
              norm === "H" ||
              norm === "HO" ||
              norm === "HL" ||
              norm === "HOLIDAY" ||
              norm.includes("HOLIDAY") ||
              !!def && ((def.code ?? "").toUpperCase().includes("HOLIDAY") || (def.label ?? "").toUpperCase().includes("HOLIDAY"))
            );
          case "week_off":
            return (
              norm === "WO" ||
              norm === "WEEK_OFF" ||
              norm === "WEEKOFF" ||
              !!def && ((def.code ?? "").toUpperCase().includes("WEEK_OFF") || (def.label ?? "").toUpperCase().includes("WEEK OFF"))
            );
          case "half_day":
            return norm === "HD" || norm === "HALF_DAY";
          default:
            return false;
        }
      });
    });
  }, [data, filters.attendanceStatus, statusByAbbr, statusByCode]);

  // --- Dynamic Card Stats — computed from the live matrix grid data ---
  // Stays in sync with the grid for every filter change, attendance override,
  // regularisation, import, or export. Re-runs any time data or statuses change.
  const dynamicCardStats = useMemo(() => {
    // ── Step 1: collect holiday date-keys from the server's date metadata ──
    const serverHolidayKeys = new Set<string>(
      matrixMeta?.dates?.filter((d) => d.is_holiday).map((d) => d.date) ?? []
    );
    const serverWeekendKeys = new Set<string>(
      matrixMeta?.dates?.filter((d) => d.is_weekend).map((d) => d.date) ?? []
    );

    // ── Step 2: helpers to classify a status abbreviation ─────────────────
    // Master codes use HOLIDAY / WEEK_OFF; legacy imports use H / HO / HL / WO
    const isHolidayAbbr = (abbr: string) =>
      abbr === "H" ||
      abbr === "HO" ||
      abbr === "HL" ||
      abbr === "HOLIDAY" ||
      abbr.includes("HOLIDAY");

    const isWeekOffAbbr = (abbr: string) =>
      abbr === "WO" || abbr === "WEEK_OFF" || abbr === "WEEKOFF";

    // Classify via the status master flags; fall back to abbreviation patterns
    const classifyCell = (abbr: string): "present" | "absent" | "leave" | "holiday" | "weekoff" | "skip" => {
      if (abbr === "MR" || abbr === "NC" || abbr === "MISSING_RECORD" || abbr === "NOT_CONFIGURED") {
        return "skip";
      }
      if (isHolidayAbbr(abbr)) return "holiday";
      if (isWeekOffAbbr(abbr)) return "weekoff";

      const def = statusByAbbr[abbr] || statusByCode[abbr];
      if (def) {
        const defCode = (def.code ?? "").toUpperCase();
        const defLabel = (def.label ?? "").toUpperCase();
        if (isHolidayAbbr(defCode) || defLabel.includes("HOLIDAY")) return "holiday";
        if (isWeekOffAbbr(defCode) || defLabel.includes("WEEK OFF") || defLabel.includes("WEEK_OFF")) {
          return "weekoff";
        }
        if (def.is_present_equivalent) return "present";
        if (def.counts_as_leave) return "leave";
        if (def.is_paid === false) return "absent";
      }

      // ── Abbreviation-based fallbacks (covers backend data without flags) ──
      if (
        abbr === "P" ||
        abbr === "PRESENT" ||
        abbr === "HD" ||
        abbr === "HALF_DAY" ||
        abbr === "WFH" ||
        abbr === "OD" ||
        abbr === "OT" ||
        abbr === "WORK_FROM_HOME"
      ) {
        return "present";
      }
      if (abbr === "A" || abbr === "ABSENT") return "absent";
      if (
        abbr === "LEAVE" ||
        abbr.startsWith("L") ||
        abbr === "CL" ||
        abbr === "SL" ||
        abbr === "ML" ||
        abbr === "EL" ||
        abbr === "PL"
      ) {
        return "leave";
      }

      return "skip";
    };

    // ── Step 3: iterate every visible cell ────────────────────────────────
    let totalPresent = 0;
    let totalAbsent = 0;
    let onLeave = 0;
    // Unique holiday calendar days found in meta or marked on employee cells
    const cellHolidayKeys = new Set<string>();

    for (const emp of filteredData) {
      const attendance = emp.attendance ?? {};
      for (const dateKey of Object.keys(attendance)) {
        const cell = attendance[dateKey];
        const abbr = (cell?.status ?? "MR").trim().toUpperCase();

        const category = classifyCell(abbr);

        if (category === "holiday") {
          cellHolidayKeys.add(dateKey);
          continue;
        }

        // Skip weekends and server-designated holidays from P / A / L counts
        if (
          category === "weekoff" ||
          serverWeekendKeys.has(dateKey) ||
          serverHolidayKeys.has(dateKey)
        ) {
          continue;
        }

        if (category === "present") totalPresent += 1;
        else if (category === "absent") totalAbsent += 1;
        else if (category === "leave") onLeave += 1;
      }
    }

    const holidayKeys = new Set([...serverHolidayKeys, ...cellHolidayKeys]);
    // Prefer live grid holiday days; fall back to summary remaining count
    const totalHolidays =
      holidayKeys.size > 0
        ? holidayKeys.size
        : (matrixSummary?.holidays_remaining ?? 0);

    return {
      totalPresent,
      totalAbsent,
      onLeave,
      holidays: totalHolidays,
      avgHours: matrixSummary?.avg_hours ?? 0,
      avgHoursGoal: matrixSummary?.avg_hours_goal ?? 8,
      punctualityPercent: matrixSummary?.punctuality_percent ?? 0,
      punctualityChange: matrixSummary?.punctuality_change ?? 0,
    };
  }, [filteredData, matrixDateMeta, matrixMeta?.dates, statusByAbbr, statusByCode, matrixSummary]);

  const holidayCardSub = useMemo(() => {
    if (matrixSummary?.next_holiday_name) {
      const dateLabel = matrixSummary.next_holiday_date
        ? (() => {
            try {
              return format(parseISO(matrixSummary.next_holiday_date), "dd MMM");
            } catch {
              return matrixSummary.next_holiday_date;
            }
          })()
        : "";
      return dateLabel
        ? `Next: ${matrixSummary.next_holiday_name} (${dateLabel})`
        : `Next: ${matrixSummary.next_holiday_name}`;
    }
    return dynamicCardStats.holidays > 0 ? "This month" : "None this month";
  }, [matrixSummary?.next_holiday_name, matrixSummary?.next_holiday_date, dynamicCardStats.holidays]);

  const totalMatrixRecords = matrixMeta?.total_records ?? filteredData.length;
  const matrixPageSize = matrixMeta?.page_size ?? 50;
  const totalMatrixPages = Math.max(1, Math.ceil(totalMatrixRecords / matrixPageSize));

  // --- Attendance Logic ---

  const handleUpdateAttendance = useCallback(
    async (
      emp: {
        attendance: any; id: string; name: string; employeeUuid?: string
      },
      dateKey: string,
      newStatus?: string,
    ) => {
      if (!newStatus) {
        toast.info("Select a status from right-click menu");
        return;
      }
      const existing = emp.attendance?.[dateKey];
      if (isFutureDate(dateKey)) {
        toast.warning("Attendance cannot be modified for future dates.");
        return;
      }
      if (existing?.is_locked) {
        toast.error("Attendance for this date is locked.");
        return;
      }
      const code = STATUS_UI_TO_CODE[newStatus] ?? newStatus;
      try {
        await updateDayStatus.mutateAsync({
          employeeId: emp.employeeUuid ?? emp.id,
          date: dateKey,
          status_code: code,
        });
        setData((prev) =>
          prev.map((item) => {
            if (item.id === emp.id) {
              const updated = { ...item, attendance: { ...item.attendance } };
              const oldStatus = updated.attendance[dateKey]?.status || "MR";
              updated.attendance[dateKey] = {
                ...updated.attendance[dateKey],
                status: newStatus,
                modification_type: "MATRIX_OVERRIDE",
                original_status_code: oldStatus,
                updated_status_code: newStatus,
                modified_by: "Admin",
                modified_on: new Date().toISOString(),
                history: [
                  ...(updated.attendance[dateKey]?.history || []),
                  {
                    time: format(new Date(), "yyyy-MM-dd HH:mm"),
                    user: "Admin",
                    action: "Manual Update",
                    from: oldStatus,
                    to: newStatus,
                  },
                ],
              };
              return updated;
            }
            return item;
          }),
        );
        toast.success(`Updated ${emp.name} to ${newStatus}`);
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "Failed to update status");
      }
    },
    [updateDayStatus, refetchMatrix],
  );

  const openDrawer = useCallback((emp: any) => {
    setSelectedEmployee(emp);
    setShowDrawer(true);
  }, []);

  const openRemark = useCallback((emp: any, dateKey: string) => {
    if (isFutureDate(dateKey)) {
      toast.warning("Remarks cannot be added for future dates.");
      return;
    }
    const employeeId = emp.employeeUuid ?? emp.id;
    setRemarkTarget({ employeeId, date: dateKey });
    setShowRemarkModal(true);
  }, []);

  useEffect(() => {
    if (!remarkDetail) return;
    // Try to pick existing remark fields from day detail
    const r = (remarkDetail as any).admin_edit_reason ?? (remarkDetail as any).remarks ?? '';
    setRemarkText(String(r ?? ''));
  }, [remarkDetail]);

  const applyTypedStatus = useCallback(
    (empIdx: number, dayIdx: number, buffer: string) => {
      const abbr = resolveMatrixKeyboardStatus(buffer, statuses);
      if (!abbr || !filteredData[empIdx]) return false;
      const emp = filteredData[empIdx];
      const day = matrixDays[dayIdx];
      const dateKey = format(day, "yyyy-MM-dd");
      handleUpdateAttendance(emp, dateKey, abbr);
      return true;
    },
    [statuses, filteredData, matrixDays, handleUpdateAttendance],
  );

  const moveToNextCell = useCallback(
    (empIdx: number, dayIdx: number) => {
      const maxEmpIdx = filteredData.length - 1;
      const maxDayIdx = matrixDays.length - 1;
      if (dayIdx < maxDayIdx) {
        setFocusedCell({ empIdx, dayIdx: dayIdx + 1 });
      } else if (empIdx < maxEmpIdx) {
        setFocusedCell({ empIdx: empIdx + 1, dayIdx: 0 });
      }
    },
    [filteredData.length, matrixDays.length],
  );

  // --- Keyboard Navigation Handler ---
  const handleKeyboardInput = useCallback(
    (e: KeyboardEvent) => {
      // Matrix shortcuts are intentionally scoped to the grid, not page filters/search.
      const target = e.target as HTMLElement;
      if (
        target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.tagName === "SELECT" ||
        target.isContentEditable
      ) {
        return;
      }

      const activeElement = document.activeElement;
      const matrixRoot = matrixRootRef.current;
      if (
        !matrixRoot ||
        !activeElement ||
        (activeElement !== matrixRoot && !matrixRoot.contains(activeElement))
      ) {
        return;
      }

      let cell = focusedCell;
      if (!cell) {
        if (filteredData.length > 0 && matrixDays.length > 0) {
          cell = { empIdx: 0, dayIdx: 0 };
          setFocusedCell(cell);
        } else {
          return;
        }
      }

      const { empIdx, dayIdx } = cell;
      const maxEmpIdx = filteredData.length - 1;
      const maxDayIdx = matrixDays.length - 1;

      // Arrow key navigation — clears in-progress abbreviation
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setTypedKey("");
        if (empIdx < maxEmpIdx) {
          setFocusedCell({ empIdx: empIdx + 1, dayIdx });
        }
        return;
      }
      if (e.key === "ArrowUp") {
        e.preventDefault();
        setTypedKey("");
        if (empIdx > 0) {
          setFocusedCell({ empIdx: empIdx - 1, dayIdx });
        }
        return;
      }
      if (e.key === "ArrowRight") {
        e.preventDefault();
        setTypedKey("");
        if (dayIdx < maxDayIdx) {
          setFocusedCell({ empIdx, dayIdx: dayIdx + 1 });
        } else if (empIdx < maxEmpIdx) {
          setFocusedCell({ empIdx: empIdx + 1, dayIdx: 0 });
        }
        return;
      }
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        setTypedKey("");
        if (dayIdx > 0) {
          setFocusedCell({ empIdx, dayIdx: dayIdx - 1 });
        } else if (empIdx > 0) {
          setFocusedCell({ empIdx: empIdx - 1, dayIdx: maxDayIdx });
        }
        return;
      }

      // Tab — apply unambiguous codes (e.g. p → Present), otherwise move and keep buffer (l → lop)
      if (e.key === "Tab") {
        e.preventDefault();
        if (typedKey && filteredData[empIdx]) {
          // Apply the pending status entry
          const statusCode = statusKeyMap[typedKey.toLowerCase()];
          if (statusCode) {
            const emp = filteredData[empIdx];
            const day = matrixDays[dayIdx];
            const dateKey = format(day, "yyyy-MM-dd");
            if (isFutureDate(dateKey)) {
              toast.warning("Attendance cannot be modified for future dates.");
            } else {
              handleUpdateAttendance(emp, dateKey, statusCode);
            }
            setTypedKey("");
          }
        }
        // Move to next cell
        if (dayIdx < maxDayIdx) {
          setFocusedCell({ empIdx, dayIdx: dayIdx + 1 });
        } else if (empIdx < maxEmpIdx) {
          setFocusedCell({ empIdx: empIdx + 1, dayIdx: 0 });
        }
        return;
      }

      // Enter — apply exact abbreviation match
      if (e.key === "Enter") {
        e.preventDefault();
        if (typedKey && filteredData[empIdx]) {
          const statusCode = statusKeyMap[typedKey.toLowerCase()];
          if (statusCode) {
            const emp = filteredData[empIdx];
            const day = matrixDays[dayIdx];
            const dateKey = format(day, "yyyy-MM-dd");
            if (isFutureDate(dateKey)) {
              toast.warning("Attendance cannot be modified for future dates.");
            } else {
              handleUpdateAttendance(emp, dateKey, statusCode);
            }
            setTypedKey("");
          } else {
            toast.error(`Unknown status code: ${typedKey.toUpperCase()}`);
          }
        }
        return;
      }

      // Escape — cancel entry
      if (e.key === "Escape") {
        setTypedKey("");
        setFocusedCell(null);
        return;
      }

      // Backspace — remove last typed character
      if (e.key === "Backspace") {
        e.preventDefault();
        setTypedKey((prev) => prev.slice(0, -1));
        return;
      }

      // Status abbreviation entry — accumulate matching prefix (p, l, lop, etc.)
      const key = e.key.toLowerCase();
      if (/^[a-z0-9]$/.test(key)) {
        const nextBuffer = typedKey + key;
        if (canAppendMatrixKeyboardKey(typedKey, key, statuses)) {
          e.preventDefault();
          setTypedKey(nextBuffer);
        }
      }
    },
    [
      focusedCell,
      filteredData,
      matrixDays,
      typedKey,
      statuses,
      applyTypedStatus,
      moveToNextCell,
    ],
  );

  // Attach keyboard listener to window
  useEffect(() => {
    window.addEventListener("keydown", handleKeyboardInput);
    return () => {
      window.removeEventListener("keydown", handleKeyboardInput);
    };
  }, [handleKeyboardInput]);

  useEffect(() => {
    if (!focusedCell) return;
    const cellKey = `${focusedCell.empIdx}-${focusedCell.dayIdx}`;
    const cell = cellRefs.current.get(cellKey);
    const container = matrixScrollRef.current;
    if (!cell || !container) return;

    const stickyLeft = gridConfig.stickyEmployee ? MATRIX_EMPLOYEE_COL_WIDTH : 0;
    const stickyRight = gridConfig.showSummaries ? MATRIX_SUMMARY_COL_WIDTH : 0;
    const cellRect = cell.getBoundingClientRect();
    const containerRect = container.getBoundingClientRect();

    if (cellRect.left < containerRect.left + stickyLeft + 4) {
      container.scrollLeft += cellRect.left - (containerRect.left + stickyLeft + 4);
    } else if (cellRect.right > containerRect.right - stickyRight - 4) {
      container.scrollLeft += cellRect.right - (containerRect.right - stickyRight - 4);
    }

    if (cellRect.top < containerRect.top + MATRIX_HEADER_HEIGHT + 4) {
      container.scrollTop += cellRect.top - (containerRect.top + MATRIX_HEADER_HEIGHT + 4);
    } else if (cellRect.bottom > containerRect.bottom - 4) {
      container.scrollTop += cellRect.bottom - (containerRect.bottom - 4);
    }
  }, [focusedCell, gridConfig.stickyEmployee, gridConfig.showSummaries]);

  // --- Excel Import/Export Logic ---
  const handleExport = async () => {
    const toastId = toast.loading("Exporting Attendance Matrix...");
    try {
      const job = await exportMatrix.mutateAsync({
        year: matrixYear,
        month: matrixMonth,
        format: "XLSX",
        department_id: deptFilter,
        team_id: teamFilter,
        search: searchQuery || undefined,
      });
      const result = await pollMatrixExportStatus(job.job_id);
      if (!result.download_url) {
        throw new Error("Export completed without a download URL.");
      }
      await downloadMatrixExportFile(
        result.download_url,
        `Attendance_Matrix_${format(selectedMonth, "MMM_yyyy")}.xlsx`,
      );
      toast.dismiss(toastId);
      toast.success("Excel exported successfully");
    } catch (e) {
      toast.dismiss(toastId);
      toast.error(e instanceof Error ? e.message : "Export failed");
    }
  };

  const handleLockToggle = async () => {
    const isLocked = matrixLockStatus?.is_locked;
    const actionLabel = isLocked ? "unlock" : "lock";
    if (
      !confirm(
        `Are you sure you want to ${actionLabel} attendance for ${format(selectedMonth, "MMMM yyyy")}?`,
      )
    ) {
      return;
    }
    const toastId = toast.loading(
      isLocked ? "Unlocking attendance…" : "Locking attendance…",
    );
    try {
      if (isLocked) {
        await unlockMatrix.mutateAsync({ year: matrixYear, month: matrixMonth });
        toast.success("Attendance unlocked for this period");
      } else {
        await lockMatrix.mutateAsync({ year: matrixYear, month: matrixMonth });
        toast.success("Attendance locked for this period");
      }
      await refetchMatrix();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : `Failed to ${actionLabel} attendance`);
    } finally {
      toast.dismiss(toastId);
    }
  };

  const handleFileUpload = async (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setIsImporting(true);
    const toastId = toast.loading("Processing Excel file...");

    try {
      const reader = new FileReader();
      reader.onload = (e) => {
        const raw = e.target?.result;
        const workbook = XLSX.read(raw, { type: "array" });
        const sheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[sheetName];
        const json: any[] = XLSX.utils.sheet_to_json(worksheet);

        setImportFile(file);
        setImportPreview(json);
        setShowImportModal(false);
        setIsImporting(false);
        toast.dismiss(toastId);
        toast.info(
          `Parsed ${json.length} rows. Confirm to upload to the server.`,
        );
      };
      reader.readAsArrayBuffer(file);
    } catch {
      setIsImporting(false);
      toast.dismiss(toastId);
      toast.error("Failed to parse Excel file");
    }
  };

  const confirmImport = async () => {
    if (!importFile) {
      toast.error("No file selected for import");
      return;
    }
    const toastId = toast.loading("Uploading attendance matrix…");
    try {
      const formData = new FormData();
      formData.append("file", importFile);
      formData.append("year", String(matrixYear));
      formData.append("month", String(matrixMonth));
      const job = await importMatrix.mutateAsync(formData);
      const result = await pollMatrixImportStatus(job.job_id);
      toast.dismiss(toastId);
      const failed = (result as { failed?: number }).failed ?? 0;
      const rosterSynced = (result as { roster_synced?: number }).roster_synced ?? 0;
      if (result.status === "PARTIAL_SUCCESS" || failed > 0) {
        toast.warning(
          `Import finished — ${result.processed ?? 0} saved, ${failed} failed, ${result.skipped ?? 0} skipped. Review Shift Roster and Publish so employees see shift timings.`,
        );
      } else {
        toast.success(
          `Import complete — ${result.processed ?? 0} records saved${rosterSynced ? `, ${rosterSynced} roster day(s) updated as draft` : ""}. Publish Shift Roster for employees to see shift timings.`,
        );
      }
      setImportPreview(null);
      setImportFile(null);
      invalidateAttendanceData(queryClient);
      await Promise.all([refetchMatrix(), refetchMatrixSummary()]);
    } catch (e) {
      toast.dismiss(toastId);
      toast.error(e instanceof Error ? e.message : "Import failed");
    }
  };

  return (
    <div className={cn(attendanceAdminRoot, "relative")}>
      {matrixError && (
        <div className="mx-6 mt-4 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          {matrixErr instanceof Error
            ? matrixErr.message
            : "Failed to load attendance matrix."}
        </div>
      )}
      <AttendanceModuleFilterBar
        filters={filters}
        setFilters={setFilters}
        options={filterOptions}
        config={{ dateMode: "month", showEmployeeId: true, showAttendanceStatus: true }}
        onReset={() => setFilters(resetAttendanceFilters("month"))}
        actionsSlot={
          <>
            <Button variant="outline" size="sm" className="admin-visible-action-btn h-8 gap-1.5 text-[10px] font-bold px-3" onClick={handleExport}>
              <Download className="w-3.5 h-3.5" />
              <span className="admin-visible-action-btn-label">EXPORT</span>
            </Button>
            <Button variant="outline" size="sm" className="admin-visible-action-btn h-8 gap-1.5 text-[10px] font-bold px-3" onClick={() => setShowImportModal(true)}>
              <Upload className="w-3.5 h-3.5" />
              <span className="admin-visible-action-btn-label">IMPORT</span>
            </Button>
            <Button
              variant="outline"
              size="icon"
              className="admin-visible-action-btn h-8 w-8"
              onClick={async () => {
                setIsRefreshing(true);
                await Promise.all([refetchMatrix(), refetchMatrixSummary()]);
                setIsRefreshing(false);
              }}
            >
              <RefreshCw className={cn("w-3.5 h-3.5", (isRefreshing || matrixFetching) && "animate-spin")} />
            </Button>
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                 <Button
                  variant="outline"
                  size="icon"
                  className="h-8 w-8"
                  style={{
                    backgroundColor: matrixLockStatus?.is_locked ? "#fef3c7" : "#ffffff",
                    borderColor: matrixLockStatus?.is_locked ? "#fde68a" : "#d1d5db",
                    color: "#000000",
                  }}
                  onClick={handleLockToggle}
                  disabled={lockMatrix.isPending || unlockMatrix.isPending}
                >
                  {matrixLockStatus?.is_locked ? (
                    <Unlock
                      className="w-3.5 h-3.5"
                      style={{ color: "#000000", stroke: "#000000" }}
                    />
                  ) : (
                    <Lock
                      className="w-3.5 h-3.5"
                      style={{ color: "#000000", stroke: "#000000" }}
                    />
                  )}
                </Button>
                </TooltipTrigger>
                <TooltipContent
                  side="bottom"
                  className="!bg-white !text-black !border !border-slate-300 !shadow-lg"
                >
                  <span className="!text-black">
                    {matrixLockStatus?.is_locked ? "Unlock Attendance" : "Lock Attendance"}
                  </span>
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          </>
        }
      />

      <div className={cn(attendanceAdminScroll, "bg-secondary/30")}>
        <div className={cn(attendanceAdminInner, "space-y-4")}>
          {isInitialMatrixLoad ? (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="flex flex-col items-center justify-center gap-3 py-24"
            >
              <div className="relative flex h-12 w-12 items-center justify-center">
                <span className="absolute inset-0 rounded-full border-2 border-emerald-500/20" />
                <Loader2 className="h-7 w-7 animate-spin text-emerald-600" />
              </div>
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-muted-foreground">
                Loading attendance matrix
              </p>
            </motion.div>
          ) : (
            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.22, ease: "easeOut" }}
              className="space-y-4"
            >
          {/* Statistics Widgets */}
          <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
            <StatCard
              title="Total Present"
              value={dynamicCardStats.totalPresent.toString()}
              sub={`${matrixSummary?.present_change_today ?? 0} Today`}
              color="emerald"
              icon={<CheckCircle2 />}
            />
            <StatCard
              title="Total Absent"
              value={dynamicCardStats.totalAbsent.toString()}
              sub={`${matrixSummary?.absent_change_today ?? 0} Change`}
              color="red"
              icon={<XCircle />}
            />
            <StatCard
              title="On Leave"
              value={dynamicCardStats.onLeave.toString()}
              sub={`${matrixSummary?.leave_pending_count ?? 0} Pending`}
              color="orange"
              icon={<Calendar />}
            />
            <StatCard
              title="Holidays"
              value={dynamicCardStats.holidays.toString()}
              sub={holidayCardSub}
              color="purple"
              icon={<Zap />}
            />
            {/* <StatCard
              title="Avg Hours"
              value={`${dynamicCardStats.avgHours}h`}
              sub={`Goal: ${dynamicCardStats.avgHoursGoal}h`}
              color="blue"
              icon={<Clock />}
            />
            <StatCard
              title="Punctuality"
              value={`${dynamicCardStats.punctualityPercent}%`}
              sub={`${dynamicCardStats.punctualityChange}% Gain`}
              color="cyan"
              icon={<TrendingUp />}
            /> */}
          </div>

          {/* Main Matrix Grid Container */}
          <div
          ref={matrixRootRef}
          tabIndex={-1}
          className="bg-card border border-border rounded-2xl shadow-2xl overflow-hidden flex flex-col min-h-0 relative group/matrix ring-1 ring-border/50 focus:outline-none"
        >
            <div
            ref={matrixScrollRef}
            className="attendance-matrix-scroll matrix-scroll-container flex-1 min-h-0 relative"
          >
              <table className="text-left">
              <colgroup>
                <col style={{ width: MATRIX_EMPLOYEE_COL_WIDTH }} />
                {matrixDays.map((_, idx) => (
                  <col key={idx} style={{ width: 36 }} />
                ))}
                {gridConfig.showSummaries && (
                  <col style={{ width: MATRIX_SUMMARY_COL_WIDTH }} />
                )}
              </colgroup>
                <thead className="sticky top-0 z-[30]">
                  <tr className="bg-secondary/90 backdrop-blur-xl border-b border-border">
                    <th
                      className={cn(
                        "w-[220px] min-w-[220px] max-w-[220px] px-4 py-3 border-r border-b border-border bg-secondary/90 backdrop-blur-xl transition-all duration-300",
                        gridConfig.stickyEmployee
                          ? "sticky left-0 z-[45] shadow-[4px_0_12px_rgba(0,0,0,0.04)]"
                          : "relative z-[35]",
                      )}
                    >
                      <div className="flex flex-col">
                        <span className="text-[10px] font-black text-muted-foreground uppercase tracking-[0.1em]">
                          Employee Details
                        </span>
                        <span className="text-[9px] font-bold text-emerald-500 uppercase mt-0.5">
                          Found {totalMatrixRecords} records
                          {totalMatrixPages > 1 ? ` · Page ${page} of ${totalMatrixPages}` : ""}
                        </span>
                      </div>
                    </th>
                    {matrixDays.map((day, idx) => {
                      const dateKey = format(day, "yyyy-MM-dd");
                      const dayMeta = matrixDateMeta?.[dateKey];
                      const isWeekend =
                        dayMeta?.is_weekend ?? (day.getDay() === 0 || day.getDay() === 6);
                      const future = isFutureDate(dateKey);
                      return (
                        <th
                          key={idx}
                          className="w-[36px] min-w-[36px] max-w-[36px] text-center py-2 border-r border-b border-border bg-secondary/90 backdrop-blur-xl"
                        >
                          <div className="flex flex-col items-center">
                            <span
                              className={cn(
                                "text-[11px] font-black leading-tight",
                                isWeekend
                                  ? "text-red-400"
                                  : "text-foreground",
                                future && "text-muted-foreground opacity-60",
                              )}
                            >
                              {format(day, "dd")}
                            </span>
                            <span className="text-[7px] font-black text-muted-foreground uppercase tracking-tighter">
                              {dayMeta?.day_label ?? format(day, "EE")}
                            </span>
                          </div>
                        </th>
                      );
                    })}
                    {gridConfig.showSummaries && (
                      <th className="sticky right-0 z-[40] bg-secondary/90 backdrop-blur-xl w-[120px] min-w-[120px] max-w-[120px] px-3 py-2 text-center border-l border-b border-border shadow-[-4px_0_12px_rgba(0,0,0,0.04)]">
                        <div className="grid grid-cols-3 gap-2 items-center">
                          <span className="text-[9px] font-black text-muted-foreground uppercase tracking-widest text-center">P</span>
                          <span className="text-[9px] font-black text-muted-foreground uppercase tracking-widest text-center">A</span>
                          <span className="text-[9px] font-black text-muted-foreground uppercase tracking-widest text-center">L</span>
                        </div>
                      </th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredData.map((emp, empIdx) => (
                    <tr
                      key={emp.id}
                      className={cn(
                        "group transition-all duration-200 border-b border-border hover:bg-secondary/50",
                        gridConfig.density === "compact"
                          ? "h-10"
                          : gridConfig.density === "relaxed"
                            ? "h-16"
                            : "h-12",
                      )}
                    >
                      <td
                        className={cn(
                          "bg-card group-hover:bg-secondary/80 border-r border-border px-3 cursor-pointer transition-all duration-300 w-[220px] min-w-[220px] max-w-[220px]",
                          gridConfig.stickyEmployee
                            ? "sticky left-0 z-[30] shadow-[4px_0_12px_rgba(0,0,0,0.04)]"
                            : "relative z-[20] shadow-none",
                          gridConfig.density === "relaxed"
                            ? "py-3"
                            : gridConfig.density === "compact"
                              ? "py-1"
                              : "py-2",
                        )}
                        onClick={() => selectEmployee(emp.id)}
                      >
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center text-xs font-black shadow-inner flex-shrink-0 border border-emerald-200">
                            {emp.name?.[0]}
                          </div>
                          <div className="flex flex-col">
                            <span
                              className="text-[11px] font-bold text-foreground leading-tight group-hover:text-emerald-600 transition-colors"
                              style={{ wordBreak: "break-word" }}
                            >
                              {emp.name}
                            </span>
                            <span className="text-[9px] font-semibold text-muted-foreground mt-0.5">
                              {emp.id} • {emp.department}
                            </span>
                          </div>
                        </div>
                      </td>
                      {matrixDays.map((day, dIdx) => (
                        <td
                          key={dIdx}
                          ref={(el) => {
                            const key = `${empIdx}-${dIdx}`;
                            if (el) {
                              cellRefs.current.set(key, el);
                            } else {
                              cellRefs.current.delete(key);
                            }
                          }}
                          className={cn(
                            "p-1 w-[36px] min-w-[36px] max-w-[36px] border-r border-border transition-all duration-200",
                            focusedCell?.empIdx === empIdx && focusedCell?.dayIdx === dIdx
                              ? "ring-2 ring-blue-500 bg-blue-50/30"
                              : "",
                          )}
                          onClick={() => {
                          matrixRootRef.current?.focus({ preventScroll: true });
                          setFocusedCell({ empIdx, dayIdx: dIdx });
                          setTypedKey("");
                        }}
                      >
                          {(() => {
                            const dateKey = format(day, "yyyy-MM-dd");
                            const future = isFutureDate(dateKey);
                            return (
                          <MatrixCell
                            emp={emp}
                            day={day}
                            onUpdate={handleUpdateAttendance}
                            onOpenDrawer={openDrawer}
                            onOpenRemark={openRemark}
                            isFuture={future}
                            isFocused={focusedCell?.empIdx === empIdx && focusedCell?.dayIdx === dIdx}
                            typedKeyIndicator={focusedCell?.empIdx === empIdx && focusedCell?.dayIdx === dIdx ? typedKey : ""}
                            dynamicStatusCodes={dynamicStatusCodes}
                          />
                            );
                          })()}
                        </td>
                      ))}
                      {gridConfig.showSummaries && (
                        <td className="sticky right-0 z-[25] bg-card group-hover:bg-secondary/80 w-[120px] min-w-[120px] max-w-[120px] border-l border-border px-3 py-2 shadow-[-4px_0_12px_rgba(0,0,0,0.04)]">
                          <div className="grid grid-cols-3 gap-2 items-center text-center">
                            <div className="flex flex-col items-center">
                              <span className="inline-block w-8 text-[10px] font-black text-emerald-600">
                                {emp.summary?.P || 0}
                              </span>
                              <div className="w-3 h-0.5 bg-emerald-100 rounded-full" />
                            </div>
                            <div className="flex flex-col items-center">
                              <span className="inline-block w-8 text-[10px] font-black text-red-600">
                                {emp.summary?.A || 0}
                              </span>
                              <div className="w-3 h-0.5 bg-red-100 rounded-full" />
                            </div>
                            <div className="flex flex-col items-center">
                              <span className="inline-block w-8 text-[10px] font-black text-orange-600">
                                {emp.summary?.L || 0}
                              </span>
                              <div className="w-3 h-0.5 bg-orange-100 rounded-full" />
                            </div>
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {totalMatrixPages > 1 && (
              <div className="flex items-center justify-center gap-3 border-t border-border bg-card px-4 py-2">
                <Button
                  variant="outline"
                  size="sm"
                  className="h-7 gap-1 text-[10px] font-bold"
                  disabled={page <= 1 || matrixLoading}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  <ChevronLeft className="h-3 w-3" /> Previous
                </Button>
                <span className="text-[10px] font-bold text-muted-foreground">
                  Page {page} of {totalMatrixPages}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-7 gap-1 text-[10px] font-bold"
                  disabled={page >= totalMatrixPages || matrixLoading}
                  onClick={() => setPage((p) => Math.min(totalMatrixPages, p + 1))}
                >
                  Next <ChevronRight className="h-3 w-3" />
                </Button>
              </div>
            )}

          {/* Grid Legend — independent horizontal scroll only */}
          <div className="shrink-0 flex border-t border-border bg-secondary/90 backdrop-blur-xl">
            <div className="w-[220px] min-w-[220px] max-w-[220px] shrink-0 px-4 py-4 border-r border-border flex items-center">
              <span className="text-[10px] font-black text-muted-foreground uppercase tracking-widest flex items-center gap-2">
                <ShieldCheck className="w-3 h-3" /> Grid Legend:
              </span>
            </div>
            <div className="attendance-matrix-legend-scroll flex-1 min-w-0">
              <div className="flex items-center gap-4 px-3 py-4 min-w-max flex-nowrap">
                {legendEntries.map((entry) => (
                  <div key={entry.code} className="flex items-center gap-2 shrink-0">
                    <div
                      className={cn(
                        "w-6 h-6 rounded-lg border flex items-center justify-center text-[9px] font-black shadow-sm",
                        entry.color,
                      )}
                    >
                      {entry.code}
                    </div>
                    <span className="text-[10px] font-bold text-slate-500 whitespace-nowrap">
                      {entry.label}
                    </span>
                  </div>
                ))}
                <span className="w-px h-6 bg-border shrink-0" />
                <span className="text-[10px] font-black text-muted-foreground uppercase tracking-widest shrink-0">
                  Modifications:
                </span>
                {MATRIX_MODIFICATION_LEGEND.map((entry) => (
                  <span
                    key={entry.type}
                    className={cn(
                      "inline-flex items-center rounded-full border px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.18em] shadow-sm whitespace-nowrap shrink-0",
                      entry.previewClass,
                    )}
                    title={entry.description}
                  >
                    {entry.label}
                  </span>
                ))}
              </div>
            </div>
            {gridConfig.showSummaries && (
              <div className="w-[120px] min-w-[120px] max-w-[120px] shrink-0 border-l border-border" aria-hidden="true" />
            )}
          </div>

        </div>
            </motion.div>
          )}
        </div>
      </div>

      {/* --- Drawers & Modals --- */}

      {/* 1. Employee Details Drawer */}
      <Sheet open={showDrawer} onOpenChange={setShowDrawer}>
        <SheetContent className="sm:max-w-[550px] p-0 border-l-0 overflow-y-auto no-scrollbar shadow-2xl">
          <SheetHeader className="p-0">
            <div className="bg-slate-900 p-10 relative overflow-hidden">
              <div className="absolute top-0 right-0 p-4 z-10">
                <Button
                  variant="ghost"
                  size="icon"
                  className="text-white/30 hover:text-white"
                  onClick={() => setShowDrawer(false)}
                >
                  <X className="w-6 h-6" />
                </Button>
              </div>
              <div className="relative z-10 flex flex-col items-center text-center space-y-5">
                <div className="w-28 h-28 rounded-[40px] bg-emerald-500 border-4 border-white/10 p-1 shadow-2xl">
                  <div className="w-full h-full rounded-[34px] bg-white flex items-center justify-center text-3xl font-black text-emerald-600">
                    {selectedEmployee?.name?.[0]}
                  </div>
                </div>
                <div>
                  <h3 className="text-2xl font-bold text-white tracking-tight">
                    {selectedEmployee?.name}
                  </h3>
                  <p className="text-[11px] font-black text-emerald-400 uppercase tracking-widest mt-1 opacity-80">
                    {selectedEmployee?.id} • {selectedEmployee?.designation}
                  </p>
                </div>
                <div className="flex items-center gap-6 pt-2">
                  <div className="flex flex-col items-center px-4 border-r border-white/10">
                    <span className="text-xl font-black text-white">92%</span>
                    <span className="text-[9px] font-bold text-white/40 uppercase tracking-widest">
                      On Time
                    </span>
                  </div>
                  <div className="flex flex-col items-center px-4">
                    <span className="text-xl font-black text-white">22</span>
                    <span className="text-[9px] font-bold text-white/40 uppercase tracking-widest">
                      Present
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </SheetHeader>

          <div className="p-8 space-y-10">
            <div className="grid grid-cols-2 gap-8">
              <div className="space-y-1.5">
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                  Department
                </p>
                <p className="text-sm font-bold text-slate-800 flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-blue-500" />{" "}
                  {selectedEmployee?.department}
                </p>
              </div>
              <div className="space-y-1.5">
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                  Employment
                </p>
                <p className="text-sm font-bold text-slate-800 flex items-center gap-2">
                  <Briefcase className="w-4 h-4 text-purple-500" /> Full Time
                  Regular
                </p>
              </div>
            </div>

            <div className="space-y-5">
              <h4 className="text-[11px] font-black text-slate-900 uppercase tracking-[0.2em] flex items-center gap-3">
                <Calendar className="w-4 h-4 text-emerald-500" /> Monthly
                Attendance Map
              </h4>
              <div className="bg-slate-50 p-6 rounded-[32px] border border-slate-100 shadow-inner">
                <PersonalAttendanceCalendar
                  emp={selectedEmployee}
                  month={selectedMonth}
                  dynamicStatusCodes={dynamicStatusCodes}
                />
              </div>
            </div>

            <div className="space-y-5">
              <h4 className="text-[11px] font-black text-slate-900 uppercase tracking-[0.2em] flex items-center gap-3">
                <History className="w-4 h-4 text-blue-500" /> Change Logs
              </h4>
              <div className="space-y-4">
                {selectedEmployee?.attendance?.[
                  format(new Date(2026, 4, 11), "yyyy-MM-dd")
                ]?.history?.map((log: any, i: number) => (
                  <div key={i} className="flex gap-4 group">
                    <div className="flex flex-col items-center">
                      <div className="w-2 h-2 rounded-full bg-blue-500 mt-2" />
                      <div className="w-px flex-1 bg-slate-100 mt-2" />
                    </div>
                    <div className="flex-1 space-y-1 bg-slate-50/50 p-3 rounded-2xl border border-transparent hover:border-slate-100 transition-all">
                      <div className="flex items-center justify-between">
                        <p className="text-[11px] font-black text-slate-800">
                          {log.action}
                        </p>
                        <span className="text-[10px] font-bold text-slate-400">
                          {log.time}
                        </span>
                      </div>
                      <p className="text-[10px] text-slate-500 leading-relaxed font-medium">
                        From{" "}
                        <span className="font-black text-slate-400">
                          {log.from}
                        </span>{" "}
                        to{" "}
                        <span className="font-black text-emerald-600">
                          {log.to}
                        </span>{" "}
                        by{" "}
                        <span className="text-blue-600 font-bold">
                          {log.user}
                        </span>
                      </p>
                    </div>
                  </div>
                )) || (
                    <p className="text-[11px] text-slate-400 italic text-center py-4">
                      No recent history for this month
                    </p>
                  )}
              </div>
            </div>
          </div>
        </SheetContent>
      </Sheet>

      {/* 2. Excel Import Modal */}
      <Dialog open={showImportModal} onOpenChange={setShowImportModal}>
        <DialogContent className="sm:max-w-[500px] rounded-[40px] p-0 overflow-hidden border-0 shadow-2xl">
          <div className="bg-blue-600 p-8 text-center space-y-2 relative overflow-hidden">
            <div className="absolute top-0 left-0 w-full h-full opacity-10">
              <div className="grid grid-cols-8 gap-4 p-4">
                {Array.from({ length: 32 }).map((_, i) => (
                  <div
                    key={i}
                    className="aspect-square bg-white rounded-lg rotate-12"
                  />
                ))}
              </div>
            </div>
            <Upload className="w-12 h-12 text-white mx-auto relative z-10" />
            <h3 className="text-xl font-bold text-white relative z-10">
              Import Attendance Data
            </h3>
            <p className="text-[11px] text-blue-100 font-medium opacity-80 relative z-10 uppercase tracking-widest">
              Upload XLSX or XLS formatted template
            </p>
          </div>
          <div className="portal-page admin-dashboard">
            <div
              className="py-12 border-2 border-dashed border-slate-200 rounded-[32px] flex flex-col items-center justify-center space-y-4 bg-slate-50/50 hover:bg-slate-50 hover:border-blue-500 transition-all cursor-pointer group"
              onClick={() => document.getElementById("excel-upload")?.click()}
            >
              <input
                type="file"
                id="excel-upload"
                className="hidden"
                accept=".xlsx, .xls"
                onChange={handleFileUpload}
              />
              <div className="w-16 h-16 rounded-3xl bg-blue-50 text-blue-600 flex items-center justify-center group-hover:scale-110 transition-transform shadow-sm">
                <FileSpreadsheet className="w-8 h-8" />
              </div>
              <div className="text-center space-y-1">
                <p className="text-sm font-bold text-slate-900">
                  Drop your file here or browse
                </p>
                <p className="text-[10px] text-slate-400 font-black uppercase tracking-tighter">
                  Support XLSX, XLS (MAX. 5MB)
                </p>
              </div>
            </div>
            <div className="flex gap-3">
              <Button
                variant="ghost"
                className="flex-1 h-12 rounded-2xl font-bold text-slate-500"
                onClick={() => setShowImportModal(false)}
              >
                CANCEL
              </Button>
              <Button
                className="flex-1 h-12 bg-blue-600 hover:bg-blue-700 text-white rounded-2xl font-black shadow-lg"
                onClick={() => document.getElementById("excel-upload")?.click()}
              >
                {isImporting ? "PROCESSING..." : "SELECT FILE"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* 3. Final Confirmation Dialog */}
      <Dialog
        open={!!importPreview}
        onOpenChange={(open) => !open && setImportPreview(null)}
      >
        <DialogContent className="sm:max-w-[450px] rounded-[40px] p-8 border-0 shadow-2xl">
          <div className="space-y-6">
            <div className="flex flex-col items-center text-center space-y-3">
              <div className="w-16 h-16 rounded-3xl bg-emerald-50 text-emerald-600 flex items-center justify-center shadow-inner">
                <ShieldCheck className="w-8 h-8" />
              </div>
              <h3 className="text-xl font-bold text-slate-900">
                Review & Confirm Changes
              </h3>
              <p className="text-[11px] text-slate-500 font-medium px-4">
                We parsed the Excel file and found matches for{" "}
                <span className="text-emerald-600 font-black">
                  {importPreview?.length} employees
                </span>
                . Are you sure you want to proceed with the update?
              </p>
            </div>

            <div className="bg-slate-50 rounded-3xl p-5 border border-slate-100 space-y-3">
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-2">
                <Info className="w-3.5 h-3.5" /> SUMMARY OF UPDATES
              </p>
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-white p-3 rounded-2xl border border-slate-100">
                  <p className="text-[9px] font-bold text-slate-400 uppercase">
                    Matched Records
                  </p>
                  <p className="text-lg font-black text-emerald-600">
                    {importPreview?.length}
                  </p>
                </div>
                <div className="bg-white p-3 rounded-2xl border border-slate-100">
                  <p className="text-[9px] font-bold text-slate-400 uppercase">
                    Target Period
                  </p>
                  <p className="text-lg font-black text-blue-600">
                    {format(selectedMonth, "MMM yyyy")}
                  </p>
                </div>
              </div>
              <div className="pt-2">
                <p className="text-[10px] text-slate-400 leading-tight">
                  * This action will override existing attendance records for
                  matched dates and create history logs for each change.
                </p>
              </div>
            </div>

            <div className="flex gap-3">
              <Button
                variant="ghost"
                className="flex-1 h-12 rounded-2xl font-bold text-slate-500"
                onClick={() => setImportPreview(null)}
              >
                ABORT
              </Button>
              <Button
                className="flex-1 h-12 bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl font-black shadow-xl"
                onClick={confirmImport}
              >
                YES, CONFIRM UPDATE
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* 4. Remark Dialog */}
      <Dialog open={showRemarkModal} onOpenChange={(open) => { if (!open) { setShowRemarkModal(false); setRemarkTarget(null); } }}>
        <DialogContent className="sm:max-w-[450px] rounded-[20px] p-6 border-0 shadow-2xl">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold">Add / Edit Remark</DialogTitle>
            <DialogDescription className="text-sm text-muted-foreground">Attach a remark to this attendance record.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <p className="text-[11px] text-slate-500">{remarkTarget ? `${remarkTarget.employeeId} • ${remarkTarget.date}` : ''}</p>
            <textarea
              value={remarkText}
              onChange={(e) => setRemarkText(e.target.value)}
              className="w-full min-h-[120px] p-3 border border-border rounded-lg text-sm"
              placeholder="Enter remark..."
            />
            <div className="flex gap-3 mt-2">
              <Button
                variant="ghost"
                className="flex-1 h-11"
                onClick={() => { setShowRemarkModal(false); setRemarkTarget(null); }}
                type="button"
              >
                CANCEL
              </Button>
              <Button
                variant="secondary"
                className="flex-1 h-11 rounded-2xl font-black bg-emerald-100 text-black hover:bg-emerald-200 shadow-xl"
                onClick={async () => {
                  if (!remarkTarget) return;
                  try {
                    await attendanceOverride.mutateAsync({ recordId: `${remarkTarget.employeeId}-${remarkTarget.date}`, payload: { reason: remarkText } });
                    toast.success('Remark saved');
                    setShowRemarkModal(false);
                    setRemarkTarget(null);
                    setRemarkText('');
                    await Promise.all([refetchMatrix(), refetchMatrixSummary()]);
                  } catch (e) {
                    toast.error(e instanceof Error ? e.message : 'Failed to save remark');
                  }
                }}
                type="button"
              >
                {attendanceOverride.isPending ? 'SAVING...' : 'SAVE'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function StatCard({ title, value, sub, icon, color }: any) {
  const colors: any = {
    emerald: "bg-emerald-50 text-emerald-600 border-emerald-100",
    red: "bg-red-50 text-red-600 border-red-100",
    orange: "bg-orange-50 text-orange-600 border-orange-100",
    purple: "bg-purple-50 text-purple-600 border-purple-100",
    blue: "bg-blue-50 text-blue-600 border-blue-100",
    cyan: "bg-cyan-50 text-cyan-600 border-cyan-100",
  };
  return (
    <motion.div
      whileHover={{ y: -2 }}
      className="bg-card border border-border p-3.5 rounded-[20px] shadow-sm space-y-3 transition-all cursor-default relative overflow-hidden group"
    >
      <div className="absolute top-0 right-0 w-16 h-16 bg-secondary rounded-bl-full -translate-y-8 translate-x-8 group-hover:scale-150 transition-transform duration-500" />
      <div className="flex items-center justify-between relative z-10">
        <div className={cn("p-2 rounded-xl border", colors[color])}>
          {icon && typeof icon === "object"
            ? { ...icon, props: { ...icon.props, className: "w-4 h-4" } }
            : icon}
        </div>
        <span className="text-xl font-black text-foreground">{value}</span>
      </div>
      <div className="relative z-10 space-y-0.5">
        <p className="text-[9px] font-black text-muted-foreground uppercase tracking-widest">
          {title}
        </p>
        <p
          className={cn(
            "text-[9px] font-bold",
            color === "red" ? "text-red-400" : "text-emerald-500",
          )}
        >
          {sub}
        </p>
      </div>
    </motion.div>
  );
}
