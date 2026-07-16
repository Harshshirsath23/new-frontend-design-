import { useState, useMemo, useEffect } from "react";
import { format, parseISO } from "date-fns";
import { AttendanceRequest } from "../../../modules/attendance/types";
import { Filter, Calendar, Clock, User, MessageCircle, CheckCircle, XCircle, AlertCircle, Trash2 } from "lucide-react";
import { fetchEmployeeRegularizationHistory } from "../../../../api/employeeAttendanceClient";
import { mapRegularizationHistoryToRequest } from "../../../modules/employee-attendance/mappers";
import { toast } from "../../../../components/ui/Toast";
import { AttendanceHistoryFilterSelect } from "../attendanceFilter/AttendanceHistoryFilterSelect";

interface RegularizationHistoryTabProps {
  requests: AttendanceRequest[];
  employeeId?: string;
  employeeName?: string;
  refreshTrigger?: number;
  onDeleteRequest?: (id: string) => Promise<void>;
}

const MONTHS = [
  { value: "01", label: "January" },
  { value: "02", label: "February" },
  { value: "03", label: "March" },
  { value: "04", label: "April" },
  { value: "05", label: "May" },
  { value: "06", label: "June" },
  { value: "07", label: "July" },
  { value: "08", label: "August" },
  { value: "09", label: "September" },
  { value: "10", label: "October" },
  { value: "11", label: "November" },
  { value: "12", label: "December" },
];

const currentYearNum = new Date().getFullYear();
const YEARS = Array.from({ length: 5 }, (_, i) => String(currentYearNum - 2 + i));

const STATUS_OPTIONS = [
  { value: "all", label: "All Status" },
  { value: "pending", label: "Pending" },
  { value: "rejected", label: "Reject" },
  { value: "approved", label: "Approved" },
];

export function RegularizationHistoryTab({
  requests,
  employeeId,
  employeeName = "Me",
  refreshTrigger,
  onDeleteRequest,
}: RegularizationHistoryTabProps) {
  const [statusFilter, setStatusFilter] = useState<"all" | "pending" | "approved" | "rejected">("all");
  const [selectedMonth, setSelectedMonth] = useState(() => format(new Date(), "MM"));
  const [selectedYear, setSelectedYear] = useState(() => format(new Date(), "yyyy"));
  const [localRequests, setLocalRequests] = useState<AttendanceRequest[]>([]);
  const [loading, setLoading] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const formatOptionalDate = (value?: string, dateFormat = "MMM d, yyyy") => {
    if (!value) return "N/A";
    const normalized = value.includes("T") || value.includes(" ") ? value.replace(" ", "T") : value;
    const parsed = parseISO(normalized);
    return Number.isNaN(parsed.getTime()) ? "N/A" : format(parsed, dateFormat);
  };

  useEffect(() => {
    let active = true;
    async function fetchHistory() {
      setLoading(true);
      setFetchError(null);
      try {
        const monthKey = `${selectedYear}-${selectedMonth}`;
        const response = await fetchEmployeeRegularizationHistory({ month: monthKey, employee_id: employeeId });
        if (active) {
          const mapped = response.records.map((record) =>
            mapRegularizationHistoryToRequest(record, employeeId ?? "", employeeName)
          );
          setLocalRequests(mapped);
        }
      } catch (err) {
        if (active) {
          setFetchError(err instanceof Error ? err.message : "Failed to load regularization history");
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }
    void fetchHistory();
    return () => {
      active = false;
    };
  }, [selectedMonth, selectedYear, employeeId, employeeName, refreshTrigger]);

  // Sync external requests to local state when they change
  // This ensures that optimistic updates from the hook are reflected here
  useEffect(() => {
    if (requests && requests.length > 0 && localRequests.length === 0) {
      // If we have external requests but no local requests, use the external ones
      const filteredExternalRequests = requests.filter((r) => {
        const date = r.attendanceDate || r.date;
        if (!date) return false;
        return date.startsWith(`${selectedYear}-${selectedMonth}`);
      });
      if (filteredExternalRequests.length > 0) {
        setLocalRequests(filteredExternalRequests);
      }
    }
  }, [requests, selectedMonth, selectedYear, localRequests.length]);

  // Handle deletion with immediate UI update
  const handleDeleteRequest = async (requestId: string) => {
    if (!onDeleteRequest) return;

    // Optimistically remove from local state immediately
    setLocalRequests(prev => prev.filter(req => req.id !== requestId));
    
    try {
      await onDeleteRequest(requestId);
      // Success - the optimistic update was correct, no need to reload
    } catch (error) {
      // If delete fails, we need to restore the item and refetch to ensure consistency
      try {
        const monthKey = `${selectedYear}-${selectedMonth}`;
        const response = await fetchEmployeeRegularizationHistory({ month: monthKey, employee_id: employeeId });
        const mapped = response.records.map((record) =>
          mapRegularizationHistoryToRequest(record, employeeId ?? "", employeeName)
        );
        setLocalRequests(mapped);
      } catch (refetchError) {
        setFetchError("Failed to refresh data after delete error");
      }
      throw error; // Re-throw the original error
    }
  };

  const displayRequests = useMemo(() => {
    // Use external requests if available (these come from useEmployeeAttendance hook)
    // which now includes optimistic updates from successful deletions
    if (localRequests.length > 0) {
      return localRequests;
    }
    return requests.filter((r) => {
      const date = r.attendanceDate || r.date;
      if (!date) return false;
      return date.startsWith(`${selectedYear}-${selectedMonth}`);
    });
  }, [localRequests, requests, selectedMonth, selectedYear]);

  const filteredRequests = useMemo(() => {
    let filtered = displayRequests;

    // Filter by status
    if (statusFilter !== "all") {
      if (statusFilter === "pending") {
        // When "Pending" is selected, include both "Pending" and "Under Review" statuses
        filtered = filtered.filter((r) => r.status === "Pending" || r.status === "Under Review");
      } else if (statusFilter === "approved") {
        filtered = filtered.filter((r) => r.status === "Approved");
      } else if (statusFilter === "rejected") {
        filtered = filtered.filter((r) => r.status === "Rejected");
      }
    }

    return filtered.sort((a, b) => {
      const dateA = a.lastUpdated ? parseISO(a.lastUpdated.replace(" ", "T")) : new Date();
      const dateB = b.lastUpdated ? parseISO(b.lastUpdated.replace(" ", "T")) : new Date();
      return dateB.getTime() - dateA.getTime();
    });
  }, [displayRequests, statusFilter]);

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "Approved":
        return <CheckCircle className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />;
      case "Rejected":
        return <XCircle className="w-4 h-4 text-rose-600 dark:text-rose-400" />;
      case "Pending":
        return <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400" />;
      case "Under Review":
        return <Clock className="w-4 h-4 text-blue-600 dark:text-blue-400" />;
      default:
        return null;
    }
  };

  const getStatusBadgeClass = (status: string) => {
    switch (status) {
      case "Approved":
        return "bg-emerald-100 text-emerald-700 border-emerald-300 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30";
      case "Rejected":
        return "bg-rose-100 text-rose-700 border-rose-300 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30";
      case "Pending":
        return "bg-amber-100 text-amber-700 border-amber-300 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30";
      case "Under Review":
        return "bg-blue-100 text-blue-700 border-blue-300 dark:bg-blue-500/15 dark:text-blue-300 dark:border-blue-500/30";
      case "Cancelled":
        return "bg-slate-100 text-slate-700 border-slate-300 dark:bg-slate-500/15 dark:text-slate-300 dark:border-slate-500/30";
      default:
        return "bg-slate-100 text-slate-700 border-slate-300 dark:bg-slate-500/15 dark:text-slate-300 dark:border-slate-500/30";
    }
  };

  return (
    <div className="space-y-4">
      {/* Filters */}
      <div className="flex flex-col gap-3 p-3 bg-secondary/30 dark:bg-secondary/30 rounded-lg border border-border dark:border-border">
        {/* Filters Row */}
        <div className="flex flex-col sm:flex-row gap-2">
          <AttendanceHistoryFilterSelect
            icon={Filter}
            value={statusFilter}
            onValueChange={(value) => setStatusFilter(value as typeof statusFilter)}
            options={STATUS_OPTIONS}
            aria-label="Filter by status"
          />

          <AttendanceHistoryFilterSelect
            icon={Calendar}
            value={selectedMonth}
            onValueChange={setSelectedMonth}
            options={MONTHS}
            aria-label="Filter by month"
          />

          <AttendanceHistoryFilterSelect
            icon={Calendar}
            value={selectedYear}
            onValueChange={setSelectedYear}
            options={YEARS.map((year) => ({ value: year, label: year }))}
            className="min-w-[7rem] sm:min-w-[7.5rem]"
            aria-label="Filter by year"
          />
        </div>
      </div>

      {fetchError && (
        <div className="p-3 text-xs bg-rose-500/10 border border-rose-500/20 text-rose-500 rounded-lg">
          {fetchError}
        </div>
      )}

      {/* Results Count */}
      <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground px-1">
        <div>{filteredRequests.length} request{filteredRequests.length !== 1 ? "s" : ""}</div>
        {loading && <span className="text-[10px] text-indigo-500 animate-pulse font-medium">Updating...</span>}
      </div>

      {/* History List */}
      <div className="space-y-2">
        {filteredRequests.length > 0 ? (
          filteredRequests.map((request, index) => (
            <div
              key={request.id}
              className="border border-border dark:border-slate-700 rounded-lg p-3 bg-card dark:bg-slate-800 hover:shadow-sm dark:hover:shadow-sm transition-shadow"
            >
              {/* Header Row */}
              <div className="flex items-start justify-between gap-3 mb-2">
                <div className="flex items-start gap-2 flex-1 min-w-0">
                  <div className="mt-0.5">{getStatusIcon(request.status)}</div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-xs font-semibold text-foreground dark:text-white">
                        {formatOptionalDate(request.attendanceDate)}
                      </p>
                      <span className="text-[10px] px-2 py-0.5 border rounded-full bg-secondary/50 dark:bg-secondary/50 text-foreground dark:text-white border-border dark:border-slate-600">
                        {request.requestedStatus}
                      </span>
                    </div>
                    <p className="text-[11px] text-muted-foreground dark:text-slate-400 mt-1 line-clamp-2">
                      {request.reason}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  {deletingId === request.id ? (
                    <div className="flex items-center gap-1.5 animate-in fade-in zoom-in-95 duration-200">
                      <button
                        onClick={async (e) => {
                          e.stopPropagation();
                          setDeleteLoading(true);
                          try {
                            await handleDeleteRequest(request.id);
                            toast.success("Request Deleted", "Regularization request has been deleted successfully.");
                          } catch (err) {
                            toast.error("Deletion Failed", err instanceof Error ? err.message : "Failed to delete request.");
                          } finally {
                            setDeleteLoading(false);
                            setDeletingId(null);
                          }
                        }}
                        disabled={deleteLoading}
                        className="px-2 py-1 text-[10px] font-semibold text-white bg-rose-600 hover:bg-rose-700 active:scale-95 transition-transform rounded-md shadow-sm cursor-pointer"
                      >
                        {deleteLoading ? "..." : "Delete"}
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setDeletingId(null);
                        }}
                        disabled={deleteLoading}
                        className="px-2 py-1 text-[10px] font-semibold text-slate-700 dark:text-slate-300 bg-secondary hover:bg-secondary/80 active:scale-95 transition-transform rounded-md cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    (request.status === "Pending" || request.status === "Under Review") && onDeleteRequest && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setDeletingId(request.id);
                        }}
                        className="p-1 text-muted-foreground hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-md transition-colors active:scale-90 cursor-pointer"
                        title="Delete Request"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )
                  )}
                  <span className={`text-[10px] px-2 py-1 border rounded-md font-semibold whitespace-nowrap ${getStatusBadgeClass(request.status)}`}>
                    {request.status}
                  </span>
                </div>
              </div>

              {/* Details Row */}
              <div className="flex flex-col gap-2 text-[10px] text-muted-foreground dark:text-slate-400">
                <div className="flex items-center gap-4 flex-wrap">
                  <div className="flex items-center gap-1">
                    <Clock className="w-3 h-3 opacity-60" />
                    <span>Submitted: {formatOptionalDate(request.submittedDate, "MMM d, h:mm a")}</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <Clock className="w-3 h-3 opacity-60" />
                    <span>Updated: {formatOptionalDate(request.lastUpdated, "MMM d, h:mm a")}</span>
                  </div>
                </div>

                {/* Approval Details */}
                {request.status === "Approved" && request.approvedBy && (
                  <div className="flex items-center gap-1 text-emerald-700 dark:text-emerald-300">
                    <User className="w-3 h-3" />
                    <span>Approved by {request.approvedBy} on {formatOptionalDate(request.approvedDate, "MMM d, h:mm a")}</span>
                  </div>
                )}

                {/* Rejection Details */}
                {request.status === "Rejected" && request.rejectedBy && (
                  <div className="space-y-1">
                    <div className="flex items-center gap-1 text-rose-700 dark:text-rose-300">
                      <User className="w-3 h-3" />
                      <span>Rejected by {request.rejectedBy} on {formatOptionalDate(request.rejectionDate, "MMM d, h:mm a")}</span>
                    </div>
                    {request.rejectionReason && (
                      <div className="flex items-start gap-1 text-rose-600 dark:text-rose-400 ml-4">
                        <MessageCircle className="w-3 h-3 mt-0.5 flex-shrink-0" />
                        <span className="line-clamp-2">{request.rejectionReason}</span>
                      </div>
                    )}
                  </div>
                )}

                {/* Under Review / Pending Note */}
                {(request.status === "Under Review" || request.status === "Pending") && (
                  <div className="flex items-center gap-1 text-blue-700 dark:text-blue-300">
                    <Clock className="w-3 h-3" />
                    <span>Awaiting approval</span>
                  </div>
                )}
              </div>
            </div>
          ))
        ) : (
          <div className="text-center py-12">
            <div className="flex justify-center mb-3">
              <div className="p-3 bg-secondary/50 dark:bg-secondary/50 rounded-full">
                <Calendar className="w-5 h-5 text-muted-foreground dark:text-slate-400" />
              </div>
            </div>
            <p className="text-sm font-medium text-foreground dark:text-white">No regularization requests found</p>
            <p className="text-xs text-muted-foreground dark:text-slate-400 mt-1">Your regularization history will appear here</p>
          </div>
        )}
      </div>
    </div>
  );
}
