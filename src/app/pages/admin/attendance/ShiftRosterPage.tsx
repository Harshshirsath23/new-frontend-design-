import { useState, useMemo, useEffect } from "react";
import { 
  Download, 
  Plus, 
  RotateCw, 
  CheckCircle, 
  RefreshCw, 
  Home, 
  ChevronRight,
  Info,
  Calendar as CalendarIcon,
  Search,
  Check,
  AlertTriangle,
  Repeat
} from "lucide-react";
import { Button } from "../../../components/ui/button";
import {
  useRosterCalendar,
  usePublishRoster,
  useShiftDefinitions,
  resolveRosterShiftDefinitions,
  useBulkShiftAssignment,
  useCreateRecurringShiftAssignment,
  useCreateShiftAssignment,
  useUnpublishRoster,
  useExportRoster,
  useMatrixCycleBounds,
} from "../../../modules/attendance/hooks";
import { useEmployeeDirectoryList } from "../../../../hooks/useEmployees";
import { AlertCircle, Loader2 } from "lucide-react";
import { cn } from "../../../components/ui/utils";
import { format, startOfMonth, endOfMonth, eachDayOfInterval, isSameDay, isWeekend, addMonths, subMonths, isWithinInterval, parseISO, isBefore, startOfDay } from "date-fns";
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
import { RosterAnalytics } from "../../../components/attendance/roster/RosterAnalytics";
import { RosterGrid } from "../../../components/attendance/roster/RosterGrid";
import { RosterLegend } from "../../../components/attendance/roster/RosterLegend";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "../../../components/ui/dialog";
import { Label } from "../../../components/ui/label";
import { Input } from "../../../components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../../../components/ui/select";
import { Checkbox } from "../../../components/ui/checkbox";
import { Skeleton } from "../../../components/ui/Skeleton";
import { toast } from "sonner";
import { getRosterCellDisplay } from "../../../modules/attendance/mappers";
import { RosterRecord, ShiftDefinition } from "../../../modules/attendance/types";
import type { RosterCalendarApi } from "../../../modules/attendance/apiTypes";

export function ShiftRosterPage() {
  const [filters, setFilters] = useState(() => resetAttendanceFilters("month"));
  const filterOptions = useAttendanceModuleFilterOptions(filters);
  const selectedDate = filters.dateFrom ?? new Date();
  const { month, year } = getMonthYear(filters);
  const deptId = toDepartmentId(filters.department);
  const teamId = toOptionalId(filters.team);
  const { data: rosterQuery, isLoading: rosterLoading, isError: rosterError, error: rosterErr, refetch: refetchRoster } =
    useRosterCalendar(month, year, deptId, teamId);
  
  // Fetch all active employees for the bulk assign dropdown
  const { data: employeeDirectoryData } = useEmployeeDirectoryList({
    status: 'ACTIVE',
    page: 1,
    pageSize: 1000, // Fetch up to 1000 employees to ensure we get all active employees
  });
  const allEmployees = employeeDirectoryData?.results ?? [];
  const rosterMeta = rosterQuery?.meta as RosterCalendarApi | undefined;
  const { data: fallbackShiftDefinitions = [] } = useShiftDefinitions(month, year, {
    enabled: !rosterMeta?.shift_options?.length,
  });
  const shiftDefinitions = useMemo(
    () => resolveRosterShiftDefinitions(rosterMeta, fallbackShiftDefinitions, rosterQuery?.masters),
    [rosterMeta, fallbackShiftDefinitions, rosterQuery?.masters],
  );

  /** Legend options for cell picker (includes Week Off), same list as roster legend. */
  const rosterPickerShifts = useMemo((): ShiftDefinition[] => {
    const hasOff = shiftDefinitions.some(
      (s) => s.code === "OFF" || s.name.toLowerCase().includes("week off"),
    );
    if (hasOff) return shiftDefinitions;
    const weekOff: ShiftDefinition = {
      id: "__week_off__",
      code: "OFF",
      name: "Week Off",
      startTime: "00:00",
      endTime: "00:00",
      color: "bg-slate-200",
      type: "General",
    };
    return [...shiftDefinitions, weekOff];
  }, [shiftDefinitions]);
  const { data: cycleBounds } = useMatrixCycleBounds(year, month);
  const publishRosterMutation = usePublishRoster();
  const unpublishRosterMutation = useUnpublishRoster();
  const bulkAssignMutation = useBulkShiftAssignment();
  const createRecurringMutation = useCreateRecurringShiftAssignment();
  const createShiftAssignment = useCreateShiftAssignment();
  const exportRosterMutation = useExportRoster();
  const [rosterData, setRosterData] = useState<RosterRecord[]>([]);

  const cycleId = rosterMeta?.cycle_id ?? cycleBounds?.cycle_id ?? undefined;

  const monthStart = startOfMonth(selectedDate);
  const monthEnd = endOfMonth(selectedDate);
  const days = eachDayOfInterval({ start: monthStart, end: monthEnd });

  /** Per-month publish window — each calendar month is published/unpublished independently. */
  const publishPeriod = useMemo(() => {
    const cycleStart = rosterMeta?.cycle_start ? parseISO(rosterMeta.cycle_start) : monthStart;
    const cycleEnd = rosterMeta?.cycle_end ? parseISO(rosterMeta.cycle_end) : monthEnd;
    return {
      publish_month: month,
      publish_year: year,
      start_date: format(cycleStart, "yyyy-MM-dd"),
      end_date: format(cycleEnd, "yyyy-MM-dd"),
      label: format(selectedDate, "MMMM yyyy"),
    };
  }, [rosterMeta?.cycle_start, rosterMeta?.cycle_end, month, year, monthStart, monthEnd, selectedDate]);

  useEffect(() => {
    setPublishStatus({ isPublished: false, canEdit: false, isLocked: true });
  }, [month, year]);

  useEffect(() => {
    if (rosterQuery?.records) {
      const apiRecords = rosterQuery.records;
      const apiEmpIds = new Set(apiRecords.map((r) => r.employeeId));

      const merged = [...apiRecords];
      
      const mStart = startOfMonth(selectedDate);
      const mEnd = endOfMonth(selectedDate);
      const mDays = eachDayOfInterval({ start: mStart, end: mEnd });
      
      const emptyShifts: { [date: string]: string } = {};
      mDays.forEach((day) => {
        emptyShifts[format(day, "yyyy-MM-dd")] = "Unassigned";
      });

      allEmployees.forEach((emp) => {
        if (!apiEmpIds.has(emp.id)) {
          merged.push({
            id: `temp-${emp.id}`,
            employeeId: emp.id,
            employeeName: emp.full_name || "Unknown",
            employeeCode: emp.employee_code || "N/A",
            department: emp.department || "—",
            designation: emp.designation || "—",
            team: emp.team || "—",
            avatar: emp.profile_photo || undefined,
            workingDays: 0,
            weekOffs: 0,
            shifts: { ...emptyShifts },
          });
        }
      });
      
      setRosterData(merged);
    }
    
    if (rosterQuery?.meta) {
      const meta = rosterQuery.meta;
      setPublishStatus({
        isPublished: !!meta.is_published,
        canEdit: meta.can_edit ?? !meta.is_published,
        isLocked: !!meta.is_locked,
        timestamp: meta.published_at ?? undefined,
        publishedBy: meta.published_by ?? "Admin",
      });
    }
  }, [rosterQuery, allEmployees, selectedDate]);
  // UI States
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const [isBulkAssigning, setIsBulkAssigning] = useState(false);

  // Modal States
  const [showGenerateModal, setShowGenerateModal] = useState(false);
  const [showBulkAssignModal, setShowBulkAssignModal] = useState(false);
  const [showRecurringConfirmModal, setShowRecurringConfirmModal] = useState(false);
  const [showPublishModal, setShowPublishModal] = useState(false);

  // Bulk Assign Form State
  const [bulkAssignForm, setBulkAssignForm] = useState({
    employeeIds: [] as string[],
    startDate: format(new Date(), "yyyy-MM-dd"),
    endDate: "" as string,
    shiftCode: "GEN",
    note: ""
  });

  // Bulk Assign Employee Search State
  const [bulkEmpSearch, setBulkEmpSearch] = useState("");
  const [bulkEmpDropdownOpen, setBulkEmpDropdownOpen] = useState(false);

  // Publish Status
  const [publishStatus, setPublishStatus] = useState<{
    isPublished: boolean;
    canEdit: boolean;
    isLocked: boolean;
    timestamp?: string;
    publishedBy?: string;
  }>({ isPublished: false, canEdit: false, isLocked: true });

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await refetchRoster();
    setTimeout(() => {
      setIsRefreshing(false);
      toast.success("Roster data refreshed");
    }, 800);
  };

  const handleExport = async () => {
    setIsExporting(true);
    try {
      const blob = await exportRosterMutation.mutateAsync({
        month,
        year,
        format: 'csv',
        department_id: deptId,
        team_id: teamId,
      });
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = `Shift_Roster_${format(selectedDate, 'MMMM_yyyy')}.csv`;
      link.click();
      URL.revokeObjectURL(link.href);
      toast.success('Export successful! Download started.');
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Export failed');
    } finally {
      setIsExporting(false);
    }
  };

  // GENERATE ROSTER FUNCTIONALITY
  const handleGenerateRoster = () => {
    setIsGenerating(true);
    setTimeout(() => {
      const newRoster = rosterData.map(record => {
        const newShifts = { ...record.shifts };
        let working = 0;
        let off = 0;

        days.forEach(day => {
          const dateStr = format(day, "yyyy-MM-dd");
          if (isWeekend(day)) {
            newShifts[dateStr] = "OFF";
            off++;
          } else {
            // Simple logic: Rotate shifts if rotational
            const rand = Math.random();
            if (rand > 0.8) newShifts[dateStr] = "NS";
            else if (rand > 0.7) newShifts[dateStr] = "FS";
            else {
              newShifts[dateStr] = "GEN";
              working++;
            }
          }
        });

        return { ...record, shifts: newShifts, workingDays: working, weekOffs: off };
      });

      setRosterData(newRoster);
      setIsGenerating(false);
      setShowGenerateModal(false);
      toast.success(`Roster generated for ${format(selectedDate, "MMMM yyyy")}`);
    }, 2000);
  };

  const isRecurringMode = !bulkAssignForm.endDate;

  const executeBulkAssign = async () => {
    const { employeeIds, startDate, endDate, shiftCode } = bulkAssignForm;
    const shiftDef = shiftDefinitions.find((s) => s.code === shiftCode);
    
    setIsBulkAssigning(true);
    try {
      if (!endDate) {
        // Recurring assignment - use all selected employee IDs from allEmployees
        await createRecurringMutation.mutateAsync({
          shift_id: shiftDef!.id,
          employee_ids: employeeIds,
          start_date: startDate,
          is_week_off: shiftCode === "OFF",
        });
        await refetchRoster();
        toast.success(
          `Monthly recurring assignment created for ${employeeIds.length} employees (current month + next 2 months)`,
        );
      } else if (cycleId) {
        // Cycle-based assignment - use all selected employee IDs from allEmployees
        const todayStr = format(new Date(), "yyyy-MM-dd");
        const effectiveFrom =
          isBefore(startOfDay(parseISO(startDate)), startOfDay(new Date()))
            ? todayStr
            : startDate;
        const result = await bulkAssignMutation.mutateAsync({
          assignment_type: "date_range",
          cycle_id: cycleId,
          date_from: effectiveFrom,
          date_to: endDate,
          assignments: employeeIds.map((empId) => ({
            employee_id: empId,
            shift_id: shiftDef!.id,
            is_week_off: shiftCode === "OFF",
          })),
        }) as {
          summary?: { successful_count?: number; failed_count?: number };
        };
        await refetchRoster();
        const failed = result?.summary?.failed_count ?? 0;
        const success = result?.summary?.successful_count ?? 0;
        if (failed > 0 && success === 0) {
          toast.error(`Bulk assignment failed for all ${employeeIds.length} employees`);
        } else if (failed > 0) {
          toast.warning(`Bulk assignment partially applied (${success} ok, ${failed} failed)`);
        } else {
          toast.success(`Bulk assignment applied for ${employeeIds.length} employees`);
        }
      } else {
        // Local assignment - only apply to employees in the current roster
        const targets = rosterData.filter((r) => employeeIds.includes(r.employeeId));
        const start = parseISO(startDate);
        const end = parseISO(endDate);
        const newRoster = rosterData.map((record) => {
          if (employeeIds.includes(record.employeeId)) {
            const newShifts = { ...record.shifts };
            days.forEach((day) => {
              if (isWithinInterval(day, { start, end })) {
                newShifts[format(day, "yyyy-MM-dd")] =
                  shiftCode === "OFF" ? "OFF" : (shiftDef?.name ?? shiftCode);
              }
            });
            let working = 0;
            let off = 0;
            Object.values(newShifts).forEach((s) => {
              if (s === "OFF") off++;
              else if (s !== "HL") working++;
            });
            return { ...record, shifts: newShifts, workingDays: working, weekOffs: off };
          }
          return record;
        });
        setRosterData(newRoster);
        toast.success(`Bulk assignment applied locally for ${targets.length} employees`);
      }
      setShowBulkAssignModal(false);
      setShowRecurringConfirmModal(false);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Bulk assignment failed");
    } finally {
      setIsBulkAssigning(false);
    }
  };

  // BULK ASSIGN FUNCTIONALITY
  const handleBulkAssign = async () => {
    if (!publishStatus.canEdit) {
      toast.error(
        publishStatus.isPublished
          ? `Unpublish ${publishPeriod.label} before bulk assigning shifts.`
          : `Click Edit Roster to unlock ${publishPeriod.label} before bulk assign.`,
      );
      return;
    }
    const { employeeIds, startDate, endDate, shiftCode } = bulkAssignForm;
    if (!startDate) {
      toast.error("Start Date is required");
      return;
    }
    const shiftDef = shiftDefinitions.find((s) => s.code === shiftCode);
    if (!shiftDef?.id || shiftDef.id.startsWith("__")) {
      toast.error("Select a valid shift from the roster");
      return;
    }
    if (employeeIds.length === 0) {
      toast.error("Please select at least one employee");
      return;
    }
    // For API-based assignment (cycleId is set), we can assign to any selected employee
    // For local assignment (no cycleId), we filter to only those in the roster
    const targets = cycleId 
      ? employeeIds 
      : rosterData.filter((r) => employeeIds.includes(r.employeeId)).map((r) => r.employeeId);
    
    if (targets.length === 0) {
      toast.error(cycleId 
        ? "Selected employees not found"
        : "Selected employees not found in the roster");
      return;
    }
    if (endDate && isBefore(startOfDay(parseISO(endDate)), startOfDay(parseISO(startDate)))) {
      toast.error("End Date must be on or after Start Date.");
      return;
    }
    const today = startOfDay(new Date());
    if (endDate && isBefore(startOfDay(parseISO(endDate)), today)) {
      toast.error("End Date cannot be in the past.");
      return;
    }
    if (endDate && isBefore(startOfDay(parseISO(startDate)), today)) {
      toast.warning("Start Date is in the past — bulk assign will only apply from today onward.");
    }
    if (!endDate && isBefore(startOfDay(parseISO(startDate)), startOfDay(new Date()))) {
      toast.error("Start date cannot be in the past for recurring assignments.");
      return;
    }

    if (!endDate) {
      setShowRecurringConfirmModal(true);
      return;
    }

    await executeBulkAssign();
  };

  // PUBLISH SCHEDULE FUNCTIONALITY
  const handlePublish = async () => {
    setIsPublishing(true);
    try {
      await publishRosterMutation.mutateAsync({
        publish_month: publishPeriod.publish_month,
        publish_year: publishPeriod.publish_year,
        start_date: publishPeriod.start_date,
        end_date: publishPeriod.end_date,
      });
      setPublishStatus({
        isPublished: true,
        canEdit: false,
        isLocked: true,
        timestamp: new Date().toISOString(),
        publishedBy: rosterMeta?.published_by ?? "Admin",
      });
      setShowPublishModal(false);
      toast.success(`${publishPeriod.label} roster published successfully!`);
      refetchRoster();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Publish failed");
    } finally {
      setIsPublishing(false);
    }
  };

  const handleUnpublish = async () => {
    try {
      await unpublishRosterMutation.mutateAsync({
        publish_month: publishPeriod.publish_month,
        publish_year: publishPeriod.publish_year,
        start_date: publishPeriod.start_date,
        end_date: publishPeriod.end_date,
      });
      setPublishStatus({ isPublished: false, canEdit: true, isLocked: false });
      await refetchRoster();
      toast.success(
        publishStatus.isPublished
          ? `${publishPeriod.label} unpublished — you can edit this month now.`
          : `${publishPeriod.label} unlocked for editing.`,
      );
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Unlock failed");
    }
  };

  const handleUpdateShift = async (employeeId: string, date: string, shiftCode: string) => {
    if (!publishStatus.canEdit) {
      toast.error(
        publishStatus.isPublished
          ? `Unpublish ${publishPeriod.label} before editing shifts.`
          : `Click Edit Roster to unlock ${publishPeriod.label} for changes.`,
      );
      return;
    }
    if (isBefore(startOfDay(parseISO(date)), startOfDay(new Date()))) {
      toast.error("Past shift assignments cannot be modified.");
      return;
    }

    const isWeekOff = shiftCode === "OFF";
    const shiftDef = isWeekOff
      ? shiftDefinitions.find((s) => s.code !== "OFF") ?? shiftDefinitions[0]
      : shiftDefinitions.find((s) => s.code === shiftCode);

    if (!shiftDef?.id || shiftDef.id.startsWith("__")) {
      toast.error("Select a valid shift");
      return;
    }
    if (!cycleId) {
      toast.error("Attendance cycle not configured for this month");
      return;
    }

    const displayName = isWeekOff
      ? "OFF"
      : (rosterPickerShifts.find((s) => s.code === shiftCode)?.name ?? shiftCode);

    try {
      await createShiftAssignment.mutateAsync({
        employee_id: employeeId,
        shift_id: shiftDef.id,
        roster_date: date,
        cycle_id: cycleId,
        is_week_off: isWeekOff,
        ...(isWeekOff ? { override_reason: "Roster week off assignment" } : {}),
      });
      const { data: refreshed } = await refetchRoster();
      if (refreshed?.records) {
        setRosterData(refreshed.records);
      }
      toast.success(`Updated to ${displayName}`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to update shift");
    }
  };

  const filteredRoster = useMemo(() => {
    let result = rosterData;

    // Apply search filter
    const q = combineSearch(filters)?.toLowerCase();
    if (q) {
      result = result.filter(
        (record) =>
          record.employeeName.toLowerCase().includes(q) ||
          record.employeeCode.toLowerCase().includes(q),
      );
    }

    // Apply shift filter
    if (filters.shift && filters.shift !== "all") {
      const selectedShiftDef = shiftDefinitions.find((s) => s.id === filters.shift);
      if (selectedShiftDef) {
        result = result.filter(
          (record) => record.recurringAssignment?.shiftCode === selectedShiftDef.code,
        );
      }
    }

    return result;
  }, [filters, rosterData, shiftDefinitions]);

  /** Employees shown inside the Bulk Assign employee search dropdown.
   * Uses all active employees from the employee API instead of just roster data.
   * This ensures all eligible employees are available for bulk assign, including newly created ones.
   */
  const bulkEmpOptions = useMemo(() => {
    const q = bulkEmpSearch.trim().toLowerCase();
    // Convert EmployeeListItem to the format needed for display
    const employeeOptions = allEmployees
      .filter((emp) => emp.status === "ACTIVE") // Only show active employees
      .map((emp) => ({
        employeeId: emp.id,
        employeeName: emp.full_name,
        employeeCode: emp.employee_code,
      }));
    
    if (!q) return employeeOptions;
    
    return employeeOptions.filter(
      (r) =>
        r.employeeName.toLowerCase().includes(q) ||
        r.employeeCode.toLowerCase().includes(q),
    );
  }, [allEmployees, bulkEmpSearch]);

  const analyticsData = useMemo(() => {
    const totalEmployees = filteredRoster.length;
    let assignedShifts = 0;
    let totalShiftCounts = 0;
    const recurringIds = new Set<string>();

    filteredRoster.forEach((record) => {
      let hasAssignedShift = false;

      Object.entries(record.shifts).forEach(([date, cellValue]) => {
        const normalizedValue = (cellValue ?? "").trim();
        if (!normalizedValue || normalizedValue === "Unassigned") return;

        const display = getRosterCellDisplay(normalizedValue, parseISO(date), shiftDefinitions);
        if (display.kind === "shift" || display.kind === "half_day") {
          totalShiftCounts += 1;
          hasAssignedShift = true;
        }
      });

      if (hasAssignedShift) assignedShifts += 1;

      if (record.recurringAssignment?.isRecurring && record.recurringAssignment.id) {
        recurringIds.add(record.recurringAssignment.id);
      }
    });

    return {
      totalEmployees,
      assignedShifts,
      totalShiftCounts,
      recurringShiftPatterns: recurringIds.size,
    };
  }, [filteredRoster, shiftDefinitions]);

  return (
    <div className={attendanceAdminRoot}>
      {rosterError && (
        <div className="mx-6 mt-4 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          {rosterErr instanceof Error ? rosterErr.message : "Failed to load shift roster."}
        </div>
      )}
      {rosterLoading && (
        <div className="mx-6 mt-4 grid grid-cols-2 lg:grid-cols-4 gap-3">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div key={idx} className="rounded-xl border border-border bg-card px-3 py-2 shadow-sm flex items-center gap-2.5">
              <Skeleton className="h-7 w-7 rounded-lg shrink-0" />
              <div className="space-y-1.5 flex-1">
                <Skeleton className="h-4 w-10 rounded" />
                <Skeleton className="h-2.5 w-20 rounded" />
              </div>
            </div>
          ))}
        </div>
      )}
      <AttendanceModuleFilterBar
        filters={filters}
        setFilters={setFilters}
        options={filterOptions}
        config={{ dateMode: "month", showEmployeeId: true, showShift: true }}
        onReset={() => setFilters(resetAttendanceFilters("month"))}
        pageFiltersSlot={
          publishStatus.isPublished ? (
            <div className="px-1.5 py-0.5 rounded text-[9px] bg-emerald-50 text-emerald-600 border border-emerald-100 font-bold uppercase flex items-center gap-1">
              <Check className="w-2.5 h-2.5" /> {publishPeriod.label} · Published
            </div>
          ) : publishStatus.canEdit ? (
            <div className="px-1.5 py-0.5 rounded text-[9px] bg-amber-50 text-amber-600 border border-amber-100 font-bold uppercase">
              {publishPeriod.label} · Editing
            </div>
          ) : (
            <div className="px-1.5 py-0.5 rounded text-[9px] bg-slate-100 text-slate-600 border border-slate-200 font-bold uppercase">
              {publishPeriod.label} · Locked
            </div>
          )
        }
        actionsSlot={
          <>
            <Button variant="outline" size="sm" className="h-8 gap-1.5 text-[10px] font-bold px-3" onClick={handleExport} disabled={isExporting}>
              <Download className="w-3 h-3 text-blue-500" /> {isExporting ? "EXPORTING..." : "EXPORT"}
            </Button>
            <Button variant="outline" size="sm" className="h-8 gap-1.5 text-[10px] font-bold px-3" onClick={() => setShowGenerateModal(true)}>
              <RotateCw className="w-3 h-3 text-indigo-500" /> GENERATE
            </Button>
            <Button variant="outline" size="sm" className="h-8 gap-1.5 text-[10px] font-bold px-3" onClick={() => setShowBulkAssignModal(true)} disabled={!publishStatus.canEdit}>
              <Plus className="w-3 h-3 text-emerald-500" /> BULK
            </Button>
            {!publishStatus.isPublished && !publishStatus.canEdit && (
              <Button variant="outline" size="sm" className="h-8 gap-1.5 text-[10px] font-bold px-3 border-amber-200 text-amber-700 hover:bg-amber-50" onClick={handleUnpublish}>
                EDIT ROSTER
              </Button>
            )}
            <Button className="h-8 gap-1.5 text-[10px] font-bold px-3 bg-emerald-600 hover:bg-emerald-700 text-white" onClick={() => setShowPublishModal(true)} disabled={publishStatus.isPublished || !publishStatus.canEdit}>
              <CheckCircle className="w-3 h-3" /> {publishStatus.isPublished ? "PUBLISHED" : "PUBLISH"}
            </Button>
            <Button variant="outline" size="icon" className="h-8 w-8" onClick={handleRefresh}>
              <RefreshCw className={cn("w-3 h-3", isRefreshing && "animate-spin text-emerald-500")} />
            </Button>
          </>
        }
      />

      <div className={attendanceAdminScroll}>
        <div className={attendanceAdminInner}>
          {/* Analytics Section */}
          <RosterAnalytics data={analyticsData} />

          {/* Conflict Warning or Status Info */}
          {publishStatus.isPublished ? (
            <div className="bg-emerald-50 dark:bg-emerald-500/5 border border-emerald-200/50 dark:border-emerald-500/20 p-2.5 rounded-xl flex items-center gap-3">
              <div className="w-7 h-7 rounded-lg bg-emerald-500/10 flex items-center justify-center">
                <Check className="w-3.5 h-3.5 text-emerald-600" />
              </div>
              <div className="flex-1">
                <p className="text-[10px] font-bold text-emerald-800 dark:text-emerald-400 uppercase tracking-wider">{publishPeriod.label} — Published</p>
                <p className="text-[10px] text-emerald-700 dark:text-emerald-500 font-medium">
                  Employees can see this month. Click Unpublish to unlock editing and bulk assign.
                </p>
              </div>
              <Button
                variant="ghost"
                size="sm"
                className="h-7 text-[10px] font-bold text-emerald-600 hover:bg-emerald-500/10"
                onClick={handleUnpublish}
              >
                UNPUBLISH
              </Button>
            </div>
          ) : publishStatus.canEdit ? (
            <div className="bg-amber-50 dark:bg-amber-500/5 border border-amber-200/50 dark:border-amber-500/20 p-2.5 rounded-xl flex items-center gap-3">
              <div className="w-7 h-7 rounded-lg bg-amber-500/10 flex items-center justify-center">
                <Info className="w-3.5 h-3.5 text-amber-600" />
              </div>
              <div className="flex-1">
                <p className="text-[10px] font-bold text-amber-800 dark:text-amber-400 uppercase tracking-wider">{publishPeriod.label} — Editing</p>
                <p className="text-[10px] text-amber-700 dark:text-amber-500 font-medium">
                  You can edit today and future shifts, and use bulk assign. Past dates stay locked. Click Publish when ready.
                </p>
              </div>
            </div>
          ) : (
            <div className="bg-slate-50 dark:bg-slate-500/5 border border-slate-200/50 dark:border-slate-700/20 p-2.5 rounded-xl flex items-center gap-3">
              <div className="w-7 h-7 rounded-lg bg-slate-500/10 flex items-center justify-center">
                <AlertTriangle className="w-3.5 h-3.5 text-slate-600" />
              </div>
              <div className="flex-1">
                <p className="text-[10px] font-bold text-slate-800 dark:text-slate-300 uppercase tracking-wider">{publishPeriod.label} — Locked</p>
                <p className="text-[10px] text-slate-600 dark:text-slate-400 font-medium">
                  Shifts are view-only. Click Edit Roster to unlock this month for changes and bulk assign.
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                className="h-7 text-[10px] font-bold"
                onClick={handleUnpublish}
              >
                EDIT ROSTER
              </Button>
            </div>
          )}

          {/* Main Roster Grid */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-sm overflow-hidden flex flex-col">
            <RosterGrid 
              roster={filteredRoster} 
              days={days} 
              shiftDefinitions={rosterPickerShifts} 
              isPublished={publishStatus.isPublished}
              canEdit={publishStatus.canEdit}
              onUpdateShift={handleUpdateShift}
            />
          </div>

          {/* Legend Section */}
          <RosterLegend shiftDefinitions={shiftDefinitions} />
        </div>
      </div>

      {/* GENERATE ROSTER MODAL */}
      <Dialog open={showGenerateModal} onOpenChange={setShowGenerateModal}>
        <DialogContent className="sm:max-w-[450px] rounded-2xl border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold flex items-center gap-2">
              <RotateCw className="w-4 h-4 text-indigo-500" /> Generate Shift Roster
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              Auto-generate shifts for the selected criteria using organizational rotation rules.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-3 py-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Month</Label>
                <Select defaultValue="5">
                  <SelectTrigger className="h-8 rounded-lg text-xs">
                    <SelectValue placeholder="Select Month" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="5" className="text-xs">May</SelectItem>
                    <SelectItem value="6" className="text-xs">June</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Year</Label>
                <Select defaultValue="2026">
                  <SelectTrigger className="h-8 rounded-lg text-xs">
                    <SelectValue placeholder="Select Year" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="2026" className="text-xs">2026</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Rotation Type</Label>
              <Select defaultValue="weekly">
                <SelectTrigger className="h-8 rounded-lg text-xs">
                  <SelectValue placeholder="Select Rotation" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="weekly" className="text-xs">Weekly Rotation</SelectItem>
                  <SelectItem value="monthly" className="text-xs">Monthly Rotation</SelectItem>
                  <SelectItem value="cyclic" className="text-xs">Cyclic (Custom)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Shift Pattern</Label>
              <Select defaultValue="gen-off">
                <SelectTrigger className="h-8 rounded-lg text-xs">
                  <SelectValue placeholder="Select Pattern" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="gen-off" className="text-xs">5 Days GEN + 2 OFF</SelectItem>
                  <SelectItem value="rotational" className="text-xs">FS -&gt; SS -&gt; NS Rotation</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setShowGenerateModal(false)} className="rounded-lg h-8 font-bold text-xs">CANCEL</Button>
            <Button 
              className="bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg h-8 px-6 font-bold text-xs"
              onClick={handleGenerateRoster}
              disabled={isGenerating}
            >
              {isGenerating ? "GENERATING..." : "GENERATE ROSTER"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* BULK ASSIGN MODAL */}
      <Dialog
        open={showBulkAssignModal}
        onOpenChange={(open) => {
          setShowBulkAssignModal(open);
          if (!open) {
            setBulkEmpSearch("");
            setBulkEmpDropdownOpen(false);
          }
        }}
      >
        <DialogContent className="sm:max-w-[500px] rounded-2xl border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold flex items-center gap-2">
              <Plus className="w-4 h-4 text-emerald-500" /> Bulk Assign Shifts
            </DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-3">
            <div className="space-y-1.5">
              {/* Label row */}
              <div className="flex items-center justify-between px-1">
                <Label className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">
                  Selected Employees
                  {bulkAssignForm.employeeIds.length > 0 && (
                    <span className="ml-1.5 px-1.5 py-0.5 bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 rounded-full text-[9px] font-bold">
                      {bulkAssignForm.employeeIds.length}
                    </span>
                  )}
                </Label>
                {bulkAssignForm.employeeIds.length > 0 && (
                  <button
                    type="button"
                    className="text-[9px] text-red-400 hover:text-red-600 font-semibold transition-colors"
                    onClick={() => setBulkAssignForm({ ...bulkAssignForm, employeeIds: [] })}
                  >
                    Clear all
                  </button>
                )}
              </div>

              {/* Selected employee chips */}
              {bulkAssignForm.employeeIds.length > 0 && (
                <div className="flex flex-wrap gap-1.5 p-2 bg-slate-50 dark:bg-slate-800/50 rounded-lg border border-slate-100 dark:border-slate-700 max-h-[72px] overflow-y-auto">
                  {bulkAssignForm.employeeIds.map((id) => {
                    const emp = allEmployees.find((r) => r.id === id);
                    return (
                      <span
                        key={id}
                        className="inline-flex items-center gap-1 px-2 py-0.5 bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/30 rounded-full text-[10px] font-medium max-w-[140px]"
                      >
                        <span className="truncate">{emp?.full_name ?? id}</span>
                        <button
                          type="button"
                          onClick={() =>
                            setBulkAssignForm({
                              ...bulkAssignForm,
                              employeeIds: bulkAssignForm.employeeIds.filter((eid) => eid !== id),
                            })
                          }
                          className="flex-shrink-0 text-emerald-400 hover:text-emerald-700 dark:hover:text-emerald-200 leading-none transition-colors"
                          aria-label={`Remove ${emp?.full_name ?? id}`}
                        >
                          x
                        </button>
                      </span>
                    );
                  })}
                </div>
              )}

              {/* Search input + dropdown */}
              <div className="relative">
                <div className="relative">
                  <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3 h-3 text-slate-400 pointer-events-none" />
                  <Input
                    id="bulk-emp-search"
                    className="h-8 rounded-lg text-xs pl-7 pr-3 bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700"
                    placeholder="Search by name or employee ID..."
                    value={bulkEmpSearch}
                    onChange={(e) => {
                      setBulkEmpSearch(e.target.value);
                      setBulkEmpDropdownOpen(true);
                    }}
                    onFocus={() => setBulkEmpDropdownOpen(true)}
                    onBlur={() => setTimeout(() => setBulkEmpDropdownOpen(false), 180)}
                    autoComplete="off"
                  />
                </div>

                {bulkEmpDropdownOpen && (
                  <div className="absolute z-50 w-full mt-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg shadow-xl overflow-hidden">
                    {/* Employee list */}
                    <div className="max-h-[150px] overflow-y-auto">
                      {bulkEmpOptions.length === 0 ? (
                        <div className="px-3 py-3 text-[10px] text-slate-400 text-center">No employees found</div>
                      ) : (
                        bulkEmpOptions.map((emp) => {
                          const isSelected = bulkAssignForm.employeeIds.includes(emp.employeeId);
                          return (
                            <button
                              key={emp.employeeId}
                              type="button"
                              className={cn(
                                "w-full flex items-center gap-2.5 px-3 py-2 text-left hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors",
                                isSelected && "bg-emerald-50/60 dark:bg-emerald-500/5"
                              )}
                              onMouseDown={(e) => e.preventDefault()}
                              onClick={() => {
                                const newIds = isSelected
                                  ? bulkAssignForm.employeeIds.filter((id) => id !== emp.employeeId)
                                  : [...bulkAssignForm.employeeIds, emp.employeeId];
                                setBulkAssignForm({ ...bulkAssignForm, employeeIds: newIds });
                              }}
                            >
                              {/* Custom checkbox */}
                              <div
                                className={cn(
                                  "w-3.5 h-3.5 rounded border flex-shrink-0 flex items-center justify-center transition-colors",
                                  isSelected
                                    ? "bg-emerald-500 border-emerald-500"
                                    : "border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800"
                                )}
                              >
                                {isSelected && <Check className="w-2.5 h-2.5 text-white" strokeWidth={3} />}
                              </div>
                              {/* Employee info */}
                              <div className="flex-1 min-w-0">
                                <p className="text-[11px] font-medium text-slate-700 dark:text-slate-200 truncate leading-none mb-0.5">
                                  {emp.employeeName}
                                </p>
                                <p className="text-[9px] text-slate-400 font-mono leading-none">
                                  {emp.employeeCode}
                                </p>
                              </div>
                            </button>
                          );
                        })
                      )}
                    </div>
                    {/* Footer: count + select all */}
                    {bulkEmpOptions.length > 0 && (
                      <div className="border-t border-slate-100 dark:border-slate-800 px-3 py-1.5 flex items-center justify-between bg-slate-50/80 dark:bg-slate-900">
                        <span className="text-[9px] text-slate-400">
                          {bulkEmpOptions.length} employee{bulkEmpOptions.length !== 1 ? "s" : ""}
                        </span>
                        <button
                          type="button"
                          className="text-[9px] text-emerald-600 hover:text-emerald-700 font-bold transition-colors"
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => {
                            const allIds = bulkEmpOptions.map((r) => r.employeeId);
                            const currentIds = new Set(bulkAssignForm.employeeIds);
                            const allSelected = allIds.every((id) => currentIds.has(id));
                            const newIds = allSelected
                              ? bulkAssignForm.employeeIds.filter((id) => !allIds.includes(id))
                              : [...new Set([...bulkAssignForm.employeeIds, ...allIds])];
                            setBulkAssignForm({ ...bulkAssignForm, employeeIds: newIds });
                          }}
                        >
                          {bulkEmpOptions.every((r) => bulkAssignForm.employeeIds.includes(r.employeeId))
                            ? "Deselect All"
                            : "Select All"}
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-[9px] font-bold text-slate-400 uppercase tracking-widest px-1">Start Date</Label>
                <Input 
                  type="date" 
                  className="rounded-lg h-8 text-xs" 
                  value={bulkAssignForm.startDate}
                  required
                  onChange={(e) => setBulkAssignForm({...bulkAssignForm, startDate: e.target.value})}
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-[9px] font-bold text-slate-400 uppercase tracking-widest px-1">End Date (Optional)</Label>
                <Input 
                  type="date" 
                  className="rounded-lg h-8 text-xs" 
                  value={bulkAssignForm.endDate}
                  placeholder="Optional"
                  onChange={(e) => setBulkAssignForm({...bulkAssignForm, endDate: e.target.value})}
                />
                <p className="text-[10px] text-slate-500 px-1">
                  Leave End Date blank to automatically assign this shift every month.
                </p>
                {isRecurringMode && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-violet-100 text-violet-700 dark:bg-violet-500/20 dark:text-violet-300">
                    <Repeat className="w-3 h-3" /> Monthly Recurring Assignment
                  </span>
                )}
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-[9px] font-bold text-slate-400 uppercase tracking-widest px-1">Shift to Assign</Label>
              <Select value={bulkAssignForm.shiftCode} onValueChange={(v) => setBulkAssignForm({...bulkAssignForm, shiftCode: v})}>
                <SelectTrigger className="h-8 rounded-lg text-xs bg-slate-50 dark:bg-slate-800/50">
                  <SelectValue placeholder="Select Shift" />
                </SelectTrigger>
                <SelectContent>
                  {shiftDefinitions.map(s => (
                    <SelectItem key={s.id} value={s.code} className="text-xs">{s.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="ghost" onClick={() => setShowBulkAssignModal(false)} className="rounded-lg h-8 font-bold text-xs">CANCEL</Button>
            <Button 
              className="bg-emerald-600 hover:bg-emerald-700 text-white h-8 rounded-lg px-8 font-bold text-xs"
              onClick={handleBulkAssign}
              disabled={isBulkAssigning}
            >
              {isBulkAssigning ? "ASSIGNING..." : "APPLY SHIFTS"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* RECURRING ASSIGNMENT CONFIRMATION */}
      <Dialog open={showRecurringConfirmModal} onOpenChange={setShowRecurringConfirmModal}>
        <DialogContent className="sm:max-w-[420px] rounded-2xl border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold flex items-center gap-2">
              <Repeat className="w-4 h-4 text-violet-500" /> Enable Monthly Recurring Assignment?
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500 pt-1">
              This shift will be automatically assigned every month and the system will maintain future rosters automatically until the assignment is stopped.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 pt-2">
            <Button variant="ghost" onClick={() => setShowRecurringConfirmModal(false)} className="rounded-lg h-8 font-bold text-xs">
              CANCEL
            </Button>
            <Button
              className="bg-violet-600 hover:bg-violet-700 text-white h-8 rounded-lg px-6 font-bold text-xs"
              onClick={executeBulkAssign}
              disabled={isBulkAssigning}
            >
              {isBulkAssigning ? "CREATING..." : "YES, ENABLE RECURRING"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* PUBLISH CONFIRMATION MODAL */}
      <Dialog open={showPublishModal} onOpenChange={setShowPublishModal}>
        <DialogContent className="sm:max-w-[400px] rounded-2xl border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl">
          <div className="flex flex-col items-center text-center p-3 space-y-3">
            <div className="w-12 h-12 rounded-full bg-emerald-100 dark:bg-emerald-500/10 flex items-center justify-center">
              <CheckCircle className="w-6 h-6 text-emerald-600" />
            </div>
            <div className="space-y-1.5">
              <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">Publish {publishPeriod.label}?</h3>
              <p className="text-xs text-slate-500">
                This will make the {publishPeriod.label} roster visible to employees. You can unpublish later to edit this month again and re-publish to save changes.
              </p>
            </div>
            <div className="w-full flex flex-col gap-2 pt-3">
              <Button 
                className="w-full bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg h-9 font-bold shadow-lg shadow-emerald-500/20 text-xs"
                onClick={handlePublish}
                disabled={isPublishing}
              >
                {isPublishing ? "PUBLISHING..." : "YES, PUBLISH SCHEDULE"}
              </Button>
              <Button 
                variant="ghost" 
                className="w-full h-9 rounded-lg text-slate-500 font-bold text-xs"
                onClick={() => setShowPublishModal(false)}
              >
                BACK TO DRAFT
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}


