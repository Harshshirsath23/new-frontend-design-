import { useState, useEffect, useCallback, useRef } from "react";
import {
  format,
  parse,
  startOfMonth,
  isSameMonth,
  eachDayOfInterval,
  startOfWeek,
  endOfWeek,
  endOfMonth,
  parseISO,
  isToday,
  startOfDay,
} from "date-fns";

import {
  ChevronLeft,
  ChevronRight,
  Send,
  ArrowRight,
  Info,
  Lock,
  Clock,
} from "lucide-react";

import { DailyAttendance } from "../../../modules/attendance/types";
import { isDateLocked } from "./utils";
import {
  fetchEmployeeAttendanceList,
  fetchEmployeeRegularizationHistory,
  fetchEmployeePunchDetails,
  type PunchDetailsResponse,
} from "../../../../api/employeeAttendanceClient";
import { mapEmployeeListRecordToDaily } from "../../../modules/employee-attendance/mappers";
import { toast } from "../../../../components/ui/Toast";
import type { RegularizationBulkPayload } from "../../../../api/employeeAttendanceClient";

interface RegularizationTabProps {
  employeeId?: string;
  records: DailyAttendance[];
  initialDate?: string | null;
  readOnly?: boolean;
  disableIndependentFetch?: boolean;
  onSubmitRegularization?: (payload: RegularizationBulkPayload) => Promise<void>;
  /** Called whenever the regularization calendar navigates to a new month */
  onMonthChange?: (date: Date) => void;
}

function formatPunchTime(value: string | null | undefined): string {
  if (!value) return "";
  const match = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (!match) return value;
  let hours = Number(match[1]);
  const mins = match[2];
  const suffix = hours >= 12 ? "PM" : "AM";
  hours = hours % 12 || 12;
  return `${String(hours).padStart(2, "0")}:${mins} ${suffix}`;
}

export function RegularizationTab({
  employeeId,
  records,
  initialDate,
  readOnly = false,
  disableIndependentFetch = false,
  onSubmitRegularization,
  onMonthChange,
}: RegularizationTabProps) {
  const [currentNavDate, setCurrentNavDate] = useState(new Date());

  // Attendance records fetched independently by this calendar for whatever
  // month is currently displayed. Completely decoupled from the main calendar.
  const [localRecords, setLocalRecords] = useState<DailyAttendance[]>([]);
  const [loadingRecords, setLoadingRecords] = useState(false);

  // Incrementing this counter triggers a re-fetch of the current month
  // (used after a successful regularization submission).
  const [fetchTrigger, setFetchTrigger] = useState(0);

  const [selectedDates, setSelectedDates] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitSuccess, setSubmitSuccess] = useState(false);

  const [perDateComments, setPerDateComments] = useState<
    Record<string, string>
  >({});

  // Per-date data management for independent handling of each selected date
  const [perDateData, setPerDateData] = useState<
    Record<string, {
      requestType: string;
      requestStatus: string;
      correctedInTime: string;
      correctedOutTime: string;
      punchDetails: PunchDetailsResponse | null;
      loadingPunchDetails: boolean;
    }>
  >({});

  // Track which dates are already fetching punch details to prevent duplicate calls
  const fetchingPunchDetailsRef = useRef<Set<string>>(new Set());
  
  // Track which dates have already successfully fetched or failed to fetch punch details
  const fetchedPunchDetailsRef = useRef<Set<string>>(new Set());

  const [requestType, setRequestType] = useState("");
  const [requestStatus, setRequestStatus] = useState("Present");
  const [correctedInTime, setCorrectedInTime] = useState("");
  const [correctedOutTime, setCorrectedOutTime] = useState("");

  // ─── Independent API fetch for each navigated month ─────────────────────────
  // This effect is the ONLY data source for the regularization calendar.
  // It has NO dependency on records/externalRecords from the parent — the two
  // calendars are completely independent.
  useEffect(() => {
    if (disableIndependentFetch) return;

    // Use === undefined so an empty-string employeeId still triggers the fetch;
    // the employee self-service endpoint is auth-token based and works with "".
    if (employeeId === undefined) return;

    // AbortController cancels the in-flight request whenever the month changes
    // or the component unmounts, preventing stale data from a previous month
    // appearing on the newly-navigated month.
    const controller = new AbortController();
    const monthKey = format(currentNavDate, "yyyy-MM");

    setLoadingRecords(true);
    setLocalRecords([]); // clear immediately so no previous month's rows bleed through

    Promise.all([
      fetchEmployeeAttendanceList({
        month: monthKey,
        per_page: 50,
        sort: "date_desc",
        employee_id: employeeId,
      }),
      fetchEmployeeRegularizationHistory({
        month: monthKey,
        employee_id: employeeId,
      }),
    ])
      .then(([listData, historyData]) => {
        if (controller.signal.aborted) return; // discard stale response

        const pendingDates = new Set(
          historyData.records
            .filter((r) => {
              const s = r.status.toUpperCase();
              // Only mark as pending if status is truly pending (not approved or rejected)
              return s !== 'REJECTED' && s !== 'CANCELLED' && s !== 'APPROVED';
            })
            .map((r) => r.date)
        );

        const mapped = listData.records.map((record) => {
          const daily = mapEmployeeListRecordToDaily(record, {
            employeeId: employeeId!,
            employeeName: "Me",
          });
          return {
            ...daily,
            approvalPending: pendingDates.has(daily.date),
          };
        });
        setLocalRecords(mapped);
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        console.error("Failed to load regularization calendar records:", err);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadingRecords(false);
      });

    return () => {
      controller.abort();
    };
  }, [currentNavDate, employeeId, fetchTrigger]);
  // ────────────────────────────────────────────────────────────────────────────

  useEffect(() => {
    if (initialDate) {
      const date = parse(initialDate, "yyyy-MM-dd", new Date());
      const isFuture = startOfDay(date) > startOfDay(new Date());
      if (isFuture) return;

      const dateKey = format(date, "yyyy-MM-dd");
      setSelectedDates([dateKey]);
      setCurrentNavDate(startOfMonth(date));
    }
  }, [initialDate]);



  const monthStart = startOfMonth(currentNavDate);

  const calendarDays = eachDayOfInterval({
    start: startOfWeek(monthStart),
    end: endOfWeek(endOfMonth(monthStart)),
  });

  // Primary: locally-fetched records for the currently-viewed month.
  // The local fetch is always independent of the main calendar — it re-runs
  // for every month the user navigates to and stale data is cleared before each
  // fetch (see the AbortController useEffect above).
  //
  // Fallback: prop records (the main calendar's current-month data) filtered to
  // the nav month. This only shows meaningful data when the user is viewing the
  // same month the main calendar has already loaded, giving instant display
  // before the independent API call resolves. For any other month the filter
  // returns empty — the loading overlay covers that gap.
  const displayRecords = localRecords.length > 0
    ? localRecords
    : records.filter((r) => isSameMonth(parseISO(r.date), currentNavDate));

  // Helper function to fetch punch details with proper tracking
  const fetchPunchDetailsForDate = useCallback(async (dateStr: string) => {
    if (disableIndependentFetch) return;

    // Prevent duplicate calls for the same date
    if (fetchingPunchDetailsRef.current.has(dateStr) || fetchedPunchDetailsRef.current.has(dateStr)) {
      return;
    }

    // Mark as fetching
    fetchingPunchDetailsRef.current.add(dateStr);

    setPerDateData((prev) => ({
      ...prev,
      [dateStr]: {
        ...prev[dateStr],
        loadingPunchDetails: true,
      },
    }));

    try {
      const details = await fetchEmployeePunchDetails(dateStr);
      setPerDateData((prevData) => ({
        ...prevData,
        [dateStr]: {
          ...prevData[dateStr],
          punchDetails: details,
          loadingPunchDetails: false,
        },
      }));
      // Mark as successfully fetched
      fetchedPunchDetailsRef.current.add(dateStr);
    } catch (err) {
      console.error(`Failed to fetch punch details for ${dateStr}:`, err);
      setPerDateData((prevData) => ({
        ...prevData,
        [dateStr]: {
          ...prevData[dateStr],
          punchDetails: null,
          loadingPunchDetails: false,
        },
      }));
      // Mark as fetched (even if failed) to prevent infinite retries
      fetchedPunchDetailsRef.current.add(dateStr);
    } finally {
      // Remove from fetching set
      fetchingPunchDetailsRef.current.delete(dateStr);
    }
  }, [disableIndependentFetch]);

  // Effect to handle per-date comments initialization (separated from punch details fetching)
  useEffect(() => {
    setPerDateComments((prev) => {
      const next: Record<string, string> = {};
      selectedDates.forEach((d) => {
        next[d] = prev[d] || "";
      });
      return next;
    });
  }, [selectedDates]);

  // Effect to initialize per-date data (separated from punch details fetching)
  useEffect(() => {
    setPerDateData((prev) => {
      const next = { ...prev };
      
      selectedDates.forEach((dateStr) => {
        if (!next[dateStr]) {
          // Find record data for initialization
          const record = displayRecords.find((r) => r.date === dateStr) 
            || records.find((r) => r.date === dateStr);
          
          next[dateStr] = {
            requestType: requestType || "",
            requestStatus: requestStatus || "Present",
            correctedInTime: record?.firstIn && record.firstIn !== "--" && record.firstIn !== "" ? record.firstIn : "09:00",
            correctedOutTime: record?.lastOut && record.lastOut !== "--" && record.lastOut !== "" ? record.lastOut : "18:00",
            punchDetails: null,
            loadingPunchDetails: false,
          };
        }
      });
      
      // Remove data for deselected dates
      Object.keys(next).forEach((dateStr) => {
        if (!selectedDates.includes(dateStr)) {
          delete next[dateStr];
          // Also remove from tracking sets
          fetchingPunchDetailsRef.current.delete(dateStr);
          fetchedPunchDetailsRef.current.delete(dateStr);
        }
      });
      
      return next;
    });
  }, [selectedDates, requestType, requestStatus]); // Removed displayRecords and records to prevent loops

  // Effect to fetch punch details only when needed (separated and controlled)
  useEffect(() => {
    selectedDates.forEach((dateStr) => {
      // Only fetch if we don't already have data and not currently fetching
      if (!fetchedPunchDetailsRef.current.has(dateStr) && !fetchingPunchDetailsRef.current.has(dateStr)) {
        fetchPunchDetailsForDate(dateStr);
      }
    });
  }, [selectedDates, fetchPunchDetailsForDate]);

  // Effect for legacy support - update global values for backward compatibility
  useEffect(() => {
    if (selectedDates.length > 0) {
      const firstDate = selectedDates[0];
      const record = displayRecords.find((r) => r.date === firstDate) 
        || records.find((r) => r.date === firstDate);
      if (record) {
        setCorrectedInTime(record.firstIn && record.firstIn !== "--" && record.firstIn !== "" ? record.firstIn : "09:00");
        setCorrectedOutTime(record.lastOut && record.lastOut !== "--" && record.lastOut !== "" ? record.lastOut : "18:00");
      } else {
        setCorrectedInTime("09:00");
        setCorrectedOutTime("18:00");
      }
    } else {
      setCorrectedInTime("");
      setCorrectedOutTime("");
    }
  }, [selectedDates]); // Only depend on selectedDates, not displayRecords/records

  // Cleanup effect for component unmount
  useEffect(() => {
    return () => {
      // Clear all tracking references on unmount
      fetchingPunchDetailsRef.current.clear();
      fetchedPunchDetailsRef.current.clear();
    };
  }, []);

  const getDisplayStatus = (record: DailyAttendance) => {
    if (record.approvalPending) {
      return "Pending Approval";
    }
    if (record.status === "Week Off" || record.status === "Holiday" || record.status === "Leave") {
      return record.status;
    }
    if (record.status === "No Data") {
      return "No Data";
    }
    if (record.status === "Absent") {
      return "Absent";
    }
    if (record.status === "Half Day") {
      return "Half Day";
    }
    if (!record.firstIn || !record.lastOut) {
      return "Missing Punch";
    }
    if (record.isLate) {
      return "Late Login";
    }
    return record.status;
  };

  const isLocked = selectedDates.some((date) =>
    isDateLocked(parse(date, "yyyy-MM-dd", new Date()))
  );

  const toggleSelectedDate = (
    day: Date,
    isCurrentMonthDay: boolean,
    isFutureOrToday: boolean,
    alreadyPending: boolean,
    alreadyApproved: boolean,
  ) => {
    const isFutureCheck = startOfDay(day) >= startOfDay(new Date()); // block today AND future
    if (!isCurrentMonthDay || isFutureCheck || isFutureOrToday) return;

    if (alreadyApproved) {
      toast.info(
        "Already regularized",
        `Attendance for ${format(day, "dd MMM yyyy")} has already been regularized and approved. A new request cannot be submitted.`
      );
      return;
    }

    // If a regularization request is already pending for this date, warn and bail
    if (alreadyPending) {
      toast.warning(
        "Regularization already exists",
        `A request for ${format(day, "dd MMM yyyy")} is already pending approval.`
      );
      return;
    }

    const dateKey = format(day, "yyyy-MM-dd");

    setSelectedDates((prev) =>
      prev.includes(dateKey)
        ? prev.filter((d) => d !== dateKey)
        : [...prev, dateKey].sort()
    );
  };

  const needsRegularization = (record?: DailyAttendance) => {
    if (!record) return false;
    if (record.status === "No Data") return false;

    return (
      record.isLate ||
      record.earlyExitMins > 0 ||
      record.status === "Half Day" ||
      record.status === "Absent" ||
      !record.firstIn ||
      !record.lastOut
    );
  };

  // Helper function to update per-date data
  const updatePerDateData = (dateStr: string, updates: Partial<typeof perDateData[string]>) => {
    setPerDateData((prev) => ({
      ...prev,
      [dateStr]: {
        ...prev[dateStr],
        ...updates,
      },
    }));
  };

  // Get the common request type across all selected dates
  const getCommonRequestType = (): string => {
    const types = Object.values(perDateData).map(data => data.requestType).filter(Boolean);
    return types.length > 0 && types.every(type => type === types[0]) ? types[0] : requestType;
  };

  // Get the common request status across all selected dates  
  const getCommonRequestStatus = (): string => {
    const statuses = Object.values(perDateData).map(data => data.requestStatus).filter(Boolean);
    return statuses.length > 0 && statuses.every(status => status === statuses[0]) ? statuses[0] : requestStatus;
  };

  const selectedCount = selectedDates.length;
  const firstSelectedDate = selectedDates[0];
  
  // Get selected record from displayRecords (primary source - API data)
  const selectedRecord = displayRecords.find((r) => r.date === firstSelectedDate);
  
  // As a fallback, if displayRecords is empty, try to find from the parent records prop
  const selectedRecordFallback = !selectedRecord && records.length > 0 
    ? records.find((r) => r.date === firstSelectedDate)
    : selectedRecord;
  
  // Use the best available selected record for display
  const displaySelectedRecord = selectedRecord || selectedRecordFallback;

  const hasApprovedSelection = selectedDates.some((date) => {
    const record = displayRecords.find((r) => r.date === date) || records.find((r) => r.date === date);
    return record?.isFullyRegularized;
  });

  const handleSubmit = async () => {
    if (!onSubmitRegularization || readOnly || isLocked || selectedCount === 0 || hasApprovedSelection) return;

    const today = new Date();
    const hasFuture = selectedDates.some(dateStr => {
      const d = parse(dateStr, "yyyy-MM-dd", new Date());
      return startOfDay(d) > startOfDay(today);
    });
    if (hasFuture) {
      setSubmitError("Cannot submit regularization requests for future dates.");
      const id = toast.error("Cannot submit regularization requests for future dates.");
      setTimeout(() => {
        toast.dismiss(id);
      }, 2500);
      return;
    }

    // Get the common request type and status for validation
    const commonRequestType = getCommonRequestType();
    const commonRequestStatus = getCommonRequestStatus();

    // For multi-date requests, use common values or fallback to global
    const finalRequestType = commonRequestType || requestType;
    const finalRequestStatus = commonRequestStatus || requestStatus;

    // Validate common request type is set
    if (!finalRequestType.trim()) {
      setSubmitError("Please select a request type.");
      const id = toast.error("Please select a request type.");
      setTimeout(() => {
        toast.dismiss(id);
      }, 2500);
      return;
    }

    // For Missing Punch requests, validate that all dates have corrected times
    if (finalRequestType && finalRequestType.toLowerCase().includes('missing punch')) {
      const hasInvalidTimes = selectedDates.some(dateStr => {
        const dateData = perDateData[dateStr];
        return !dateData?.correctedInTime?.trim() || !dateData?.correctedOutTime?.trim();
      });
      
      if (hasInvalidTimes) {
        setSubmitError("Please fill corrected In Time and Out Time for all selected dates. These are required for Missing Punch requests.");
        const id = toast.error("Please fill corrected In Time and Out Time for all selected dates. These are required for Missing Punch requests.");
        setTimeout(() => {
          toast.dismiss(id);
        }, 2500);
        return;
      }
    }

    // Validate that all dates have reasons
    const hasEmptyReason = selectedDates.some((date) => !(perDateComments[date] || "").trim());
    if (hasEmptyReason) {
      setSubmitError("Please fill all fields. A reason is required for each selected date.");
      const id = toast.error("Please fill all fields. A reason is required for each selected date.");
      setTimeout(() => {
        toast.dismiss(id);
      }, 2500);
      return;
    }

    // Validate reason length
    const missingReason = selectedDates.some((date) => (perDateComments[date] || "").trim().length < 10);
    if (missingReason) {
      setSubmitError("Each selected date requires a reason of at least 10 characters.");
      const id = toast.error("Each selected date requires a reason of at least 10 characters.");
      setTimeout(() => {
        toast.dismiss(id);
      }, 2500);
      return;
    }

    setSubmitting(true);
    setSubmitError(null);
    setSubmitSuccess(false);
    try {
      // For single date, use the specific date's corrected times
      // For multi-date, the API expects common corrected times for all dates
      const firstDateData = perDateData[selectedDates[0]];
      
      await onSubmitRegularization({
        dates: selectedDates.map((date) => ({
          date,
          reason: perDateComments[date].trim(),
        })),
        request_type: finalRequestType,
        requested_status: finalRequestStatus,
        corrected_in_time: firstDateData?.correctedInTime || correctedInTime || null,
        corrected_out_time: firstDateData?.correctedOutTime || correctedOutTime || null,
      });
      
      setSubmitSuccess(true);
      const id = toast.success(
        "Request submitted!",
        `Your regularization request for ${selectedCount} date${selectedCount > 1 ? "s" : ""} has been sent for approval.`
      );
      setTimeout(() => {
        toast.dismiss(id);
      }, 4000);
      
      // Clear all data
      setSelectedDates([]);
      setPerDateComments({});
      setPerDateData({});
      setCorrectedInTime("");
      setCorrectedOutTime("");
      
      // Clear tracking references
      fetchingPunchDetailsRef.current.clear();
      fetchedPunchDetailsRef.current.clear();
      
      // Trigger a fresh fetch of the current month
      setFetchTrigger((t) => t + 1);
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : "Failed to submit regularization request.";
      setSubmitError(errMsg);
      const id = toast.error(errMsg);
      setTimeout(() => {
        toast.dismiss(id);
      }, 2500);
    } finally {
      setSubmitting(false);
    }
  };

  return (
  <div className="min-h-screen">
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">

      {/* CALENDAR */}
      <div className="lg:col-span-6 space-y-6">

        <div className="attendance-regularization-panel p-4 rounded-24px] border border-white/10 bg-white/60 dark:bg-[#111827]/60 backdrop-blur-2xl shadow-[0_10px_40px_rgba(0,0,0,0.08)] dark:shadow-[0_10px_40px_rgba(0,0,0,0.4)]">

          {/* HEADER */}
          <div className="flex items-center justify-between mb-8">

            <h3 className="text-[22px] font-bold text-slate-900 dark:text-white">
              {format(currentNavDate, "MMMM yyyy")}
            </h3>

            <div className="flex items-center gap-2">

              <button
                onClick={() => {
                  const next = new Date(
                    currentNavDate.getFullYear(),
                    currentNavDate.getMonth() - 1,
                    1
                  );
                  setCurrentNavDate(next);
                  onMonthChange?.(next);
                }}
                className="w-10 h-10 rounded-2xl border border-black/5 dark:border-white/10 bg-white/70 dark:bg-white/5 flex items-center justify-center hover:scale-105 transition-all"
              >
                <ChevronLeft size={18} />
              </button>

              <button
                onClick={() => {
                  const next = new Date(
                    currentNavDate.getFullYear(),
                    currentNavDate.getMonth() + 1,
                    1
                  );
                  setCurrentNavDate(next);
                  onMonthChange?.(next);
                }}
                className="w-10 h-10 rounded-2xl border border-black/5 dark:border-white/10 bg-white/70 dark:bg-white/5 flex items-center justify-center hover:scale-105 transition-all"
              >
                <ChevronRight size={18} />
              </button>

            </div>
          </div>

          {/* WEEK + GRID wrapped in a relative container for the loading overlay */}
          <div className="relative">

            {/* LOADING OVERLAY — shown while the API fetches data for the navigated month */}
            {loadingRecords && (
              <div className="absolute inset-0 z-10 flex items-center justify-center rounded-[24px] bg-white/50 dark:bg-[#111827]/50 backdrop-blur-[2px]">
                <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/90 dark:bg-slate-800/90 shadow border border-black/5 dark:border-white/5">
                  <svg className="animate-spin h-3.5 w-3.5 text-slate-500" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                  </svg>
                  <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">Loading…</span>
                </div>
              </div>
            )}

            {/* WEEK */}
            <div className="grid grid-cols-7 mb-3">
              {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map(
                (day) => (
                  <div
                    key={day}
                    className="text-center text-[11px] font-semibold text-slate-500 dark:text-slate-400 py-2"
                  >
                    {day}
                  </div>
                )
              )}
            </div>

            {/* GRID */}
            <div className="grid grid-cols-7 gap-1">

              {calendarDays.map((day, i) => {

                const dateKey = format(day, "yyyy-MM-dd");

                const isSel = selectedDates.includes(dateKey);

                const isCurrentMonthDay = isSameMonth(
                  day,
                  monthStart
                );

                const isTodayDate = isToday(day);

                // Block today AND future — regularization only for past days
                const isFutureOrToday = startOfDay(day) >= startOfDay(new Date());
                const isFuture = startOfDay(day) > startOfDay(new Date());

                const locked = isDateLocked(day);

                const dayRecord = displayRecords.find(
                  (record) => record.date === dateKey
                );

                const regularize =
                  needsRegularization(dayRecord);

                return (
                  <button
                    key={i}
                    disabled={!isCurrentMonthDay || isFutureOrToday || loadingRecords || dayRecord?.isFullyRegularized}
                    onClick={() =>
                      toggleSelectedDate(
                        day,
                        isCurrentMonthDay,
                        isFutureOrToday,
                        dayRecord?.approvalPending ?? false,
                        dayRecord?.isFullyRegularized ?? false,
                      )
                    }
                    className={`
                      relative
                      h-[68px]
                      rounded-[24px]
                      transition-transform
                      overflow-hidden
                      border

                      ${
                        !isCurrentMonthDay
                          ? "opacity-25"
                          : isFutureOrToday
                          ? "opacity-40 cursor-not-allowed"
                          : "opacity-100"
                      }

                      ${
                        isSel
                          ? "border-slate-500 border-2 bg-white/70 dark:bg-[#182033]/70"
                          : "border-black/[0.06] dark:border-white/[0.06] bg-white/70 dark:bg-[#182033]/70"
                      }

                      backdrop-blur-xl
                    `}
                  >

                    {/* TODAY BADGE */}
                    {isTodayDate && (
                      <span className="absolute top-2 right-2 text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-slate-200 dark:bg-slate-700 text-slate-500 dark:text-slate-400 leading-none">
                        Today
                      </span>
                    )}

                    {/* DATE */}
                    <div className="absolute top-3 left-3">
                      <span
                        className={`
                          text-[15px]
                          font-semibold

                          ${
                            isTodayDate
                              ? "text-slate-400 dark:text-slate-500"
                              : isSel
                              ? "text-slate-600 dark:text-slate-400 font-semibold"
                              : "text-slate-900 dark:text-white"
                          }
                        `}
                      >
                        {format(day, "d")}
                      </span>
                    </div>

                    {/* STATUS */}
                    {dayRecord && (
                      <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between">

                        <span className="text-[10px] font-medium text-slate-600 dark:text-slate-300 truncate">
                          {getDisplayStatus(dayRecord)}
                        </span>

                        {regularize && (
                          <span
                            className="
                              w-2 h-2
                              rounded-full
                              bg-yellow-400
                              shadow-[0_0_10px_rgba(250,204,21,0.45)]
                            "
                          />
                        )}

                      </div>
                    )}

                    {/* LOCK */}
                    {locked && (
                      <Lock
                        size={12}
                        className="absolute top-3 right-3 text-rose-500"
                      />
                    )}

                    {dayRecord?.isFullyRegularized && (
                      <span className="absolute bottom-3 right-3 rounded-full bg-amber-100 text-amber-800 text-[10px] font-semibold uppercase px-2 py-1">
                        Regularized
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

          </div>
        </div>
      </div>

      {/* RIGHT PANEL */}
      <div className="lg:col-span-6">
        <div className="max-h-[85vh] overflow-y-auto pr-2">
          <div className="attendance-regularization-panel p-5 rounded-[24px] border border-white/10 bg-white/60 dark:bg-[#111827]/60 backdrop-blur-2xl">

            {selectedCount === 0 ? (

              <div className="h-full flex flex-col items-center justify-center text-center opacity-40 py-16">

                <div className="w-20 h-20 rounded-full bg-black/5 dark:bg-white/5 flex items-center justify-center mb-5">
                  <ArrowRight
                    size={38}
                    className="text-slate-400"
                  />
                </div>

                <h3 className="text-xl font-bold text-slate-900 dark:text-white">
                  Select dates
                </h3>

                <p className="text-sm text-slate-500 dark:text-slate-400 mt-2">
                  Click dates that need regularization
                </p>

              </div>

            ) : (

              <form className="space-y-6 pb-24">

                <div>

                  <h3 className="text-xl font-bold text-slate-900 dark:text-white">
                    Submit Regularization
                  </h3>

                  <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                    {selectedCount} selected date{selectedCount > 1 ? "s" : ""}
                  </p>
              
                </div>
              {hasApprovedSelection ? (
                <div className="rounded-3xl border border-amber-200/80 bg-amber-50/80 p-6 text-sm text-amber-900 dark:border-amber-800/70 dark:bg-amber-900/10 dark:text-amber-200">
                  <div className="flex items-center gap-3 mb-3">
                    <Lock size={18} className="text-amber-600" />
                    <h4 className="text-base font-semibold">Regularization already approved</h4>
                  </div>
                  <p>
                    This attendance date has already been regularized and approved. A new request cannot be submitted.
                  </p>
                </div>
              ) : (
                <>
                  {/* Regularization Type/Reason Input */}
                  <div className="space-y-3">
                    <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wide">
                      Regularization Reason
                    </label>
                    <input
                      type="text"
                      disabled={isLocked}
                      value={requestType}
                      onChange={(e) => {
                        const newType = e.target.value;
                        setRequestType(newType);
                        // Update all selected dates with the new request type
                        selectedDates.forEach(dateStr => {
                          updatePerDateData(dateStr, { requestType: newType });
                        });
                      }}
                  className="w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-white/70 dark:bg-slate-800/50 px-4 py-3 text-sm text-slate-900 dark:text-white outline-none focus:border-slate-400 dark:focus:border-slate-500 transition-colors"
                  placeholder="Enter regularization type/reason (e.g., Missing Punch, Late Login, Early Exit, Device Issue)"
                />
                <p className="text-[10px] text-slate-500 dark:text-slate-400">
                  This reason will be applied to all {selectedCount} selected date{selectedCount > 1 ? "s" : ""}
                </p>
              </div>

              {/* Individual Date Sections - Each date in its own card */}
              <div className="space-y-6">
                <div className="flex items-center justify-between">
                  <label className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    Selected Dates ({selectedCount})
                  </label>
                  <span className="text-[10px] px-2 py-1 rounded-full bg-slate-100 dark:bg-slate-800/30 text-slate-600 dark:text-slate-400 font-medium">
                    Multi-date Request
                  </span>
                </div>

                {selectedDates.map((date, index) => {
                  const dateData = perDateData[date];
                  const dateRecord = displayRecords.find((r) => r.date === date) 
                    || records.find((r) => r.date === date);
                  
                  // Format actual times from punch details or fallback to record data
                  const actualInTime = dateData?.punchDetails?.punch_in?.time || 
                                     (dateRecord?.firstIn && dateRecord.firstIn !== "" && dateRecord.firstIn !== "--" ? dateRecord.firstIn : null);
                  const actualOutTime = dateData?.punchDetails?.punch_out?.time || 
                                      (dateRecord?.lastOut && dateRecord.lastOut !== "" && dateRecord.lastOut !== "--" ? dateRecord.lastOut : null);

                  return (
                    <div
                      key={date}
                      className="p-6 rounded-[24px] bg-gradient-to-br from-white/70 to-white/40 dark:from-slate-800/70 dark:to-slate-800/40 border border-black/[0.08] dark:border-white/[0.08] shadow-lg backdrop-blur-xl space-y-5"
                    >
                      {/* Date Header with Remove Button */}
                      <div className="flex items-center justify-between pb-4 border-b border-black/[0.08] dark:border-white/[0.08]">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800/30 flex items-center justify-center">
                            <span className="text-sm font-bold text-slate-600 dark:text-slate-400">
                              {index + 1}
                            </span>
                          </div>
                          <div>
                            <h4 className="text-lg font-bold text-slate-900 dark:text-white">
                              {format(parseISO(date), "EEEE, dd MMM yyyy")}
                            </h4>
                            <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                              {date}
                            </span>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-[11px] px-3 py-1.5 rounded-full bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-300 font-semibold border border-slate-200 dark:border-slate-600">
                            {getDisplayStatus(dateRecord || {} as DailyAttendance)}
                          </span>
                          <button
                            onClick={() => {
                              setSelectedDates(prev => prev.filter(d => d !== date));
                            }}
                            className="w-8 h-8 rounded-full bg-red-50 dark:bg-red-900/20 hover:bg-red-100 dark:hover:bg-red-900/30 flex items-center justify-center text-red-500 hover:text-red-600 transition-all"
                            title="Remove this date"
                          >
                            ×
                          </button>
                        </div>
                      </div>

                      {/* Combined Attendance Record & Time Edit Section */}
                      <div className="p-6 rounded-2xl border border-slate-200/50 dark:border-slate-700/30 bg-slate-50/30 dark:bg-slate-800/10">
                        <div className="flex items-center gap-2 mb-6">
                          <div className="w-5 h-5 rounded-full bg-slate-100 dark:bg-slate-800/50 flex items-center justify-center">
                            <Info size={12} className="text-slate-600 dark:text-slate-400" />
                          </div>
                          <h5 className="text-sm font-bold text-slate-800 dark:text-slate-200">
                            Attendance Record & Time Edit
                          </h5>
                        </div>
                        
                        {/* Attendance Records - Read-only section */}
                        <div className="mb-6">
                          <h6 className="text-[11px] font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wide mb-3">
                            Current Attendance Record (Read-Only)
                          </h6>
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                            <div className="space-y-1.5">
                              <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400 block uppercase tracking-wide">
                                Shift Schedule
                              </span>
                              <div className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                                {dateRecord?.shiftName || "—"}
                              </div>
                              {dateRecord?.shiftName && (
                                <div className="text-[10px] text-slate-600 dark:text-slate-400">
                                  {dateData?.punchDetails?.shift_start && dateData?.punchDetails?.shift_end ? 
                                    `${formatPunchTime(dateData.punchDetails.shift_start)} - ${formatPunchTime(dateData.punchDetails.shift_end)}` : 
                                    "Schedule not available"}
                                </div>
                              )}
                            </div>
                            
                            <div className="space-y-1.5">
                              <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400 block uppercase tracking-wide">
                                Actual In Time
                              </span>
                              <div className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                                {dateData?.loadingPunchDetails ? (
                                  <span className="text-xs text-slate-500 animate-pulse">Loading…</span>
                                ) : (
                                  actualInTime ? formatPunchTime(actualInTime) : "No Punch"
                                )}
                              </div>
                            </div>
                            
                            <div className="space-y-1.5">
                              <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400 block uppercase tracking-wide">
                                Actual Out Time
                              </span>
                              <div className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                                {dateData?.loadingPunchDetails ? (
                                  <span className="text-xs text-slate-500 animate-pulse">Loading…</span>
                                ) : (
                                  actualOutTime ? formatPunchTime(actualOutTime) : "No Punch"
                                )}
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* Time Edit - Editable section */}
                        <div className="border-t border-slate-200/60 dark:border-slate-700/40 pt-6">
                          <h6 className="text-[11px] font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wide mb-4">
                            Request New Times (Editable)
                          </h6>
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                            <div className="space-y-2">
                              <label className="text-[10px] font-medium text-slate-700 dark:text-slate-300 uppercase tracking-wide">
                                Requested In Time
                              </label>
                              <input
                                type="time"
                                disabled={isLocked}
                                value={dateData?.correctedInTime || ""}
                                onChange={(e) => updatePerDateData(date, { correctedInTime: e.target.value })}
                                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/50 px-3 py-2.5 text-sm text-slate-900 dark:text-slate-100 outline-none focus:border-slate-400 dark:focus:border-slate-500 transition-colors"
                                placeholder="Select time"
                              />
                              <p className="text-[9px] text-slate-500 dark:text-slate-400">
                                Current: {actualInTime ? formatPunchTime(actualInTime) : "No punch"}
                              </p>
                            </div>
                            
                            <div className="space-y-2">
                              <label className="text-[10px] font-medium text-slate-700 dark:text-slate-300 uppercase tracking-wide">
                                Requested Out Time
                              </label>
                              <input
                                type="time"
                                disabled={isLocked}
                                value={dateData?.correctedOutTime || ""}
                                onChange={(e) => updatePerDateData(date, { correctedOutTime: e.target.value })}
                                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/50 px-3 py-2.5 text-sm text-slate-900 dark:text-slate-100 outline-none focus:border-slate-400 dark:focus:border-slate-500 transition-colors"
                                placeholder="Select time"
                              />
                              <p className="text-[9px] text-slate-500 dark:text-slate-400">
                                Current: {actualOutTime ? formatPunchTime(actualOutTime) : "No punch"}
                              </p>
                            </div>
                            
                            <div className="space-y-2">
                              <label className="text-[10px] font-medium text-slate-700 dark:text-slate-300 uppercase tracking-wide">
                                Working Hours
                              </label>
                              <div className="w-full rounded-xl border border-slate-200/50 dark:border-slate-700/50 bg-slate-100/30 dark:bg-slate-800/20 px-3 py-2.5 text-sm font-semibold text-slate-800 dark:text-slate-100">
                                {(() => {
                                  if (dateData?.correctedInTime && dateData?.correctedOutTime) {
                                    try {
                                      const inTime = new Date(`2000-01-01T${dateData.correctedInTime}:00`);
                                      const outTime = new Date(`2000-01-01T${dateData.correctedOutTime}:00`);
                                      const diffMs = outTime.getTime() - inTime.getTime();
                                      
                                      if (diffMs <= 0) {
                                        return "0 hrs";
                                      }
                                      
                                      const diffHours = Math.round((diffMs / (1000 * 60 * 60)) * 10) / 10;
                                      
                                      if (isNaN(diffHours) || diffHours < 0) {
                                        return "0 hrs";
                                      }
                                      
                                      return `${diffHours} hrs`;
                                    } catch {
                                      return "0 hrs";
                                    }
                                  }
                                  return "—";
                                })()}
                              </div>
                              <p className="text-[9px] text-slate-500 dark:text-slate-400">
                                Calculated duration
                              </p>
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Individual Reason for this date */}
                      <div className="space-y-3">
                        <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wide">
                          Reason for {format(parseISO(date), "dd MMM yyyy")} Regularization
                        </label>
                        <textarea
                          rows={3}
                          disabled={isLocked}
                          value={perDateComments[date] || ""}
                          onChange={(e) =>
                            setPerDateComments((prev) => ({
                              ...prev,
                              [date]: e.target.value,
                            }))
                          }
                          placeholder={`Enter detailed reason for regularizing ${format(parseISO(date), "dd MMM yyyy")} (minimum 10 characters)...`}
                          className="w-full rounded-2xl border border-black/[0.08] dark:border-white/[0.08] bg-white/70 dark:bg-slate-800/50 px-4 py-3 text-sm text-slate-900 dark:text-white outline-none focus:border-indigo-400 dark:focus:border-indigo-500 transition-colors resize-none placeholder:text-slate-400"
                        />
                        <div className="flex justify-between items-center">
                          <span className={`text-[10px] font-medium ${
                            (perDateComments[date] || "").length >= 10 
                              ? "text-green-600 dark:text-green-400" 
                              : "text-amber-600 dark:text-amber-400"
                          }`}>
                            {(perDateComments[date] || "").length}/10 characters minimum
                          </span>
                          {(perDateComments[date] || "").length >= 10 && (
                            <span className="text-[10px] text-green-600 dark:text-green-400 font-medium">
                              ✓ Valid
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Date-specific validation warnings */}
                      {requestType && requestType.toLowerCase().includes('missing punch') && (!dateData?.correctedInTime || !dateData?.correctedOutTime) && (
                        <div className="p-3 rounded-xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800">
                          <p className="text-[11px] text-red-600 dark:text-red-400 font-medium">
                             Missing Punch requests require both In and Out times to be specified.
                          </p>
                        </div>
                      )}
                    </div>
                  );
                })}

              </div>
            </>) }

              {/* Submit Button */}
              {/* Floating Submit Button */}
              {selectedCount > 0 && (
                <button
                  type="button"
                  disabled={
                    isLocked ||
                    submitting ||
                    readOnly ||
                    !onSubmitRegularization ||
                    hasApprovedSelection
                  }
                  onClick={() => void handleSubmit()}
                  className="
                    fixed
                    bottom-6
                    right-6
                    z-[9999]

                    w-16
                    h-16

                    rounded-full

                    bg-gradient-to-r
                    from-slate-800
                    to-slate-900

                    hover:scale-110
                    active:scale-95

                    text-white

                    shadow-[0_10px_40px_rgba(0,0,0,0.35)]

                    flex
                    items-center
                    justify-center

                    transition-all
                    duration-300

                    disabled:opacity-50
                    disabled:cursor-not-allowed
                  "
                  title={
                    submitting
                      ? "Submitting..."
                      : `Submit ${selectedCount} Request${selectedCount > 1 ? "s" : ""}`
                  }
                >
                  {submitting ? (
                    <Clock className="animate-spin" size={24} />
                  ) : (
                    <Send size={24} />
                  )}
                </button>
              )}
              {submitError && (
                <div className="p-4 rounded-2xl bg-red-50/80 dark:bg-red-900/20 border border-red-200 dark:border-red-800 flex items-start gap-3">
                  <Info size={16} className="text-red-500 flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-semibold text-red-700 dark:text-red-300 mb-1">
                      Request Failed
                    </p>
                    <p className="text-xs text-red-600 dark:text-red-400">
                      {submitError}
                    </p>
                  </div>
                </div>
              )}

              {submitSuccess && (
                <div className="p-4 rounded-2xl bg-green-50/80 dark:bg-green-900/20 border border-green-200 dark:border-green-800 flex items-start gap-3">
                  <div className="w-5 h-5 rounded-full bg-green-500 flex items-center justify-center flex-shrink-0 mt-0.5">
                    <svg className="w-3 h-3 text-white" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                    </svg>
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-green-700 dark:text-green-300 mb-1">
                      Request Submitted Successfully!
                    </p>
                    <p className="text-xs text-green-600 dark:text-green-400">
                      Your regularization request for {selectedCount} date{selectedCount > 1 ? "s" : ""} has been sent for approval. You will receive updates on the status.
                    </p>
                  </div>
                </div>
              )}

              {isLocked && (
                <div className="p-4 rounded-2xl bg-amber-50/80 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 flex items-start gap-3">
                  <Lock size={16} className="text-amber-500 flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-semibold text-amber-700 dark:text-amber-300 mb-1">
                      Dates Locked
                    </p>
                    <p className="text-xs text-amber-600 dark:text-amber-400">
                      One or more selected dates are locked and cannot be regularized. Please contact HR for assistance.
                    </p>
                  </div>
                </div>
              )}

              {hasApprovedSelection && !isLocked && (
                <div className="p-4 rounded-2xl bg-amber-50/80 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 flex items-start gap-3">
                  <Lock size={16} className="text-amber-500 flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-semibold text-amber-700 dark:text-amber-300 mb-1">
                      Already Regularized
                    </p>
                    <p className="text-xs text-amber-600 dark:text-amber-400">
                      This attendance date has already been regularized and approved. A new request cannot be submitted.
                    </p>
                  </div>
                </div>
              )}

            </form>
          )}
        </div>
      </div>
    </div>
  </div>  
  </div>
  );
}