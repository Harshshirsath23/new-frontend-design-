import { useState, useMemo, useEffect } from "react";
import { isSameMonth, parseISO } from "date-fns";
import { SummaryCards } from "./SummaryCards";
import { Filters } from "./Filters";
import { CalendarView } from "./CalendarView";
import { ListView } from "./ListView";
import { OnBehalfOfEmployeeTab } from "./OnBehalfOfEmployeeTab";
import { RegularizationTab } from "./RegularizationTab";
import { RegularizationHistoryTab } from "./RegularizationHistoryTab";
import { SwipeDetailsDrawer } from "./SwipeDetailsDrawer";
import { Legend } from "./Legend";
import { AttendanceCharts } from "./AttendanceCharts";
import { calculateMetrics, AttendanceMetrics } from "./utils";
import { AttendanceRequest, DailyAttendance } from "../../../modules/attendance/types";
import { attendanceDataset } from "../../../modules/attendance/store";
import type { PunchDetailsResponse, RegularizationBulkPayload } from "../../../../api/employeeAttendanceClient";

interface MyAttendanceModuleProps {
  employeeId: string;
  title?: string;
  subtitle?: string;
  readOnly?: boolean;
  showTitle?: boolean;
  /** When set, uses API-backed records instead of the local mock dataset. */
  externalRecords?: DailyAttendance[];
  externalRegularizationRequests?: AttendanceRequest[];
  externalMetrics?: AttendanceMetrics;
  externalLoading?: boolean;
  externalError?: string | null;
  onPeriodChange?: (date: Date) => void;
  onFetchPunchDetails?: (date: string) => Promise<PunchDetailsResponse>;
  onSubmitRegularization?: (payload: RegularizationBulkPayload) => Promise<void>;
  onDeleteRegularization?: (id: string) => Promise<void>;
  /** When true, never reads from the local mock attendance dataset. */
  disableMockData?: boolean;
  /** Read-only manager/admin views may inspect history without creating requests. */
  showRegularizationHistory?: boolean;
}

export function MyAttendanceModule({
  employeeId,
  title = "My Attendance",
  subtitle = "Track your work hours, presence, and punctuality insights.",
  readOnly = false,
  showTitle = true,
  externalRecords,
  externalRegularizationRequests,
  externalMetrics,
  externalLoading = false,
  externalError = null,
  onPeriodChange,
  onFetchPunchDetails,
  onSubmitRegularization,
  onDeleteRegularization,
  disableMockData = false,
  showRegularizationHistory = false,
}: MyAttendanceModuleProps) {
  const [view, setView] = useState<"calendar" | "list" | "on-behalf" | "regularization" | "regularization-history">("calendar");
  const [currentDate, setCurrentDate] = useState(() =>
    disableMockData || externalRecords !== undefined ? new Date() : new Date(2026, 4, 1),
  );
  const [searchTerm, setSearchTerm] = useState("");

  const [isSwipeOpen, setIsSwipeOpen] = useState(false);
  const [selectedDateForRegularize, setSelectedDateForRegularize] = useState<string | null>(null);
  const [selectedRecord, setSelectedRecord] = useState<DailyAttendance | null>(null);
  const [historyRefreshTrigger, setHistoryRefreshTrigger] = useState(0);

  const handleSubmitRegularization = async (payload: RegularizationBulkPayload) => {
    if (onSubmitRegularization) {
      await onSubmitRegularization(payload);
      setHistoryRefreshTrigger((prev) => prev + 1);
    }
  };

  const handleDeleteRegularization = async (id: string) => {
    if (onDeleteRegularization) {
      await onDeleteRegularization(id);
      // Trigger history refresh to ensure both views are synchronized
      setHistoryRefreshTrigger((prev) => prev + 1);
    }
  };

  useEffect(() => {
    onPeriodChange?.(currentDate);
  }, [currentDate, onPeriodChange]);

  const usesExternalData = disableMockData || externalRecords !== undefined;

  // Filter records for the current employee and selected month (without search filter)
  const monthRecords = useMemo(() => {
    let records = usesExternalData
      ? (externalRecords ?? [])
      : attendanceDataset.records.filter(r => r.employeeId === employeeId);

    // Filter by month/year unless in regularization/history tab where we might need historical data
    if (view !== "regularization" && view !== "regularization-history") {
      records = records.filter(r => isSameMonth(parseISO(r.date), currentDate));
    }

    return records;
  }, [employeeId, currentDate, view, usesExternalData, externalRecords]);

  // Filter records for the current employee and selected month with search filter
  const employeeRecords = useMemo(() => {
    let records = [...monthRecords];

    // Apply search filter
    if (searchTerm.trim()) {
      const s = searchTerm.toLowerCase();
      records = records.filter(r =>
        r.date.toLowerCase().includes(s) ||
        r.status.toLowerCase().includes(s) ||
        (r.shiftName && r.shiftName.toLowerCase().includes(s)) ||
        (r.workMode && r.workMode.toLowerCase().includes(s)) ||
        (r.exceptionType && r.exceptionType.toLowerCase().includes(s))
      );
    }

    return records;
  }, [monthRecords, searchTerm]);

  const metrics = useMemo(
    () => externalMetrics ?? calculateMetrics(monthRecords),
    [externalMetrics, monthRecords],
  );

  const handleRegularize = (date: string) => {
    setSelectedDateForRegularize(date);
    setView("regularization");
  };

  const handleSwipeDetails = (record: DailyAttendance) => {
    setSelectedRecord(record);
    setIsSwipeOpen(true);
  };

  return (
    <div className="attendance-workspace space-y-7">

      {externalError ? (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
          {externalError}
        </div>
      ) : null}



      {/* Filters & View Switcher */}
      <div className="sticky top-4 z-50 attendance-sticky-tools">
        <Filters
          view={view}
          onViewChange={(newView) => {
            if (
              readOnly &&
              newView !== "calendar" &&
              newView !== "list" &&
              newView !== "on-behalf" &&
              !(showRegularizationHistory && newView === "regularization-history")
            ) return;
            setView(newView);
            if (newView !== "regularization" && newView !== "regularization-history") setSelectedDateForRegularize(null);
          }}
          currentDate={currentDate}
          onDateChange={setCurrentDate}
          searchTerm={searchTerm}
          onSearchChange={setSearchTerm}
          readOnly={readOnly}
          showRegularizationHistory={showRegularizationHistory}
        />
      </div>


      {/* Summary Cards */}
      <SummaryCards metrics={metrics} />


      {/* Main Content Area */}
      <div className="relative">
        {externalLoading && (
          <div className="absolute inset-0 bg-white/40 dark:bg-[#0F172A]/40 backdrop-blur-[1px] z-50 flex items-center justify-center rounded-3xl min-h-[300px]">
            <div className="flex items-center gap-2 px-4 py-2 rounded-full bg-white/90 dark:bg-slate-800/90 shadow-lg border border-black/5 dark:border-white/5">
              <svg className="animate-spin h-4 w-4 text-indigo-600 dark:text-indigo-400" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
              </svg>
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">Loading records...</span>
            </div>
          </div>
        )}
        <div className="transition-opacity duration-100 ease-out">
          {view === "calendar" || view === "list" || view === "on-behalf" || view === "regularization" || view === "regularization-history" ? (
            <div key={view + currentDate.getTime()}>
              {view === "calendar" ? (
                <div className="grid grid-cols-1 lg:grid-cols-[65%_35%] gap-y-5 gap-x-6 items-start">
                  <div className="w-full space-y-4">
                    <CalendarView
                      records={employeeRecords}
                      currentDate={currentDate}
                      searchTerm={searchTerm}
                      onRegularize={readOnly ? () => { } : handleRegularize}
                      onSwipeDetails={handleSwipeDetails}
                    />
                    <Legend />
                  </div>
                  <div className="w-full">
                    <div className="attendance-analytics">
                      <div className="flex items-center gap-3 mb-6">
                        <div className="attendance-section-icon p-2.5 rounded-2xl shadow-sm">
                          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M3 3v18h18" /><path d="m19 9-5 5-4-4-3 3" /></svg>
                        </div>
                        <h2 className="text-2xl font-semibold text-foreground tracking-tight">Performance Analytics</h2>
                      </div>
                      <AttendanceCharts records={monthRecords} />
                    </div>
                  </div>
                </div>
              ) : view === "list" ? (
                <ListView
                  records={employeeRecords}
                  onSwipeDetails={handleSwipeDetails}
                  onRegularize={handleRegularize}
                  readOnly={readOnly}
                />
              ) : view === "on-behalf" ? (
                <OnBehalfOfEmployeeTab defaultEmployeeId={employeeId} />
              ) : view === "regularization" ? (
                <RegularizationTab
                  employeeId={employeeId}
                  records={usesExternalData ? (externalRecords ?? []) : attendanceDataset.records.filter(r => r.employeeId === employeeId)}
                  initialDate={selectedDateForRegularize}
                  readOnly={readOnly}
                  onSubmitRegularization={handleSubmitRegularization}
                  onMonthChange={(date) => onPeriodChange?.(date)}
                />
              ) : (
                <RegularizationHistoryTab
                  requests={
                    usesExternalData
                      ? (externalRegularizationRequests ?? [])
                      : attendanceDataset.requests
                  }
                  employeeId={employeeId}
                  employeeName={title}
                  refreshTrigger={historyRefreshTrigger}
                  onDeleteRequest={handleDeleteRegularization}
                />
              )}
            </div>
          ) : (
            <div className="attendance-empty flex flex-col items-center justify-center py-20">
              <div className="w-24 h-24 rounded-[2rem] flex items-center justify-center mb-4 attendance-empty-icon">
                <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="text-muted-foreground">
                  <rect x="3" y="4" width="18" height="16" rx="2" />
                  <line x1="16" y1="2" x2="16" y2="6" />
                  <line x1="8" y1="2" x2="8" y2="6" />
                </svg>
              </div>
              <h3 className="text-xl font-bold text-foreground">No attendance records found</h3>
              <p className="text-sm text-muted-foreground mt-1 text-center max-w-md">
                We couldn't find any attendance logs for the selected period. Please try adjusting your filters or contact HR if you believe this is an error.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Analytics & Trends Section */}
      {view === "list" && (
        <div className="attendance-analytics pt-8">
          <div className="flex items-center gap-3 mb-6">
            <div className="attendance-section-icon p-2.5 rounded-2xl shadow-sm">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M3 3v18h18" /><path d="m19 9-5 5-4-4-3 3" /></svg>
            </div>
            <h2 className="text-2xl font-semibold text-foreground tracking-tight">Performance Analytics</h2>
          </div>
          <AttendanceCharts records={monthRecords} />
        </div>
      )}


      {/* Modals & Drawers */}
      {/* AI Insights modal removed */}
      <SwipeDetailsDrawer
        isOpen={isSwipeOpen}
        onOpenChange={setIsSwipeOpen}
        record={selectedRecord}
        onFetchPunchDetails={onFetchPunchDetails}
      />
    </div>
  );
}
