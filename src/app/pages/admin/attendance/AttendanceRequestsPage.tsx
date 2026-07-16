import { useState, useMemo, useCallback } from 'react';
import { Download, CheckCircle, Eye, AlertCircle, Calendar, RefreshCw, Search } from 'lucide-react';
import { Button } from "../../../components/ui/button";
import { Badge } from "../../../components/ui/badge";
import { Modal } from "@components/ui/Modal";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../../../components/ui/select";
import { cn } from "../../../components/ui/utils";
import { toast } from "sonner";
import {
  useAttendanceRequests,
  useAttendanceRequestWorkflow,
  useApproveAttendanceRequest,
  useRejectAttendanceRequest,
  useAttendanceFilterOptions,
} from "../../../modules/attendance/hooks";
import { Skeleton } from "../../../components/ui/Skeleton";
import {
  AttendanceModuleFilterBar,
  resetAttendanceFilters,
  combineSearch,
  toDepartmentId,
  useAttendanceModuleFilterOptions,
  attendanceAdminRoot,
  attendanceAdminScroll,
  attendanceAdminInner,
  attendanceAdminTableWrap,
  attendanceAdminCard,
} from "../../../components/attendance/attendanceFilter";
import type { UiAttendanceRequest } from "../../../modules/attendance/mappers";
import type { AttendanceCommonFilterValues } from "../../../components/attendance/attendanceFilter";
import { formatDateParam } from "../../../components/attendance/attendanceFilter";

type ApprovalStatus = 'Pending' | 'Approved' | 'Rejected';
type AttendanceRequest = UiAttendanceRequest;

// --- Helper Functions ---

const getFinalStatus = (manager: ApprovalStatus, admin: ApprovalStatus) => {
  if (manager === 'Rejected' || admin === 'Rejected') return 'Rejected';
  if (manager === 'Approved' && admin === 'Pending') return 'Pending Admin Approval';
  if (manager === 'Approved' && admin === 'Approved') return 'Fully Approved';
  if (manager === 'Pending' && admin === 'Pending') return 'Pending';
  return 'Pending';
};

const getStatusColor = (status: string) => {
  switch (status) {
    case 'Pending': return 'warning';
    case 'Pending Admin Approval': return 'info';
    case 'Fully Approved': return 'success';
    case 'Rejected': return 'danger';
    default: return 'neutral';
  }
};

const isRejectedRequest = (req: AttendanceRequest) =>
  req.managerStatus === 'Rejected' || req.adminStatus === 'Rejected';

/** Manager approved — admin (Level 2) can give final approval */
const canApproveLevel2 = (req: AttendanceRequest) =>
  !isRejectedRequest(req) &&
  req.managerStatus === 'Approved' &&
  req.adminStatus === 'Pending';

/** Manager not yet acted — admin may approve on their behalf (Level 1) */
const canApproveLevel1 = (req: AttendanceRequest) =>
  !isRejectedRequest(req) &&
  req.managerStatus === 'Pending' &&
  req.adminStatus === 'Pending';

const canRejectFromList = (req: AttendanceRequest) =>
  canApproveLevel1(req) || canApproveLevel2(req);

const canAdminActOnRequest = canApproveLevel2;

const formatWorkflowStatus = (status?: string) => {
  const s = (status || 'PENDING').toUpperCase();
  if (s === 'APPROVED') return 'Approved';
  if (s === 'REJECTED') return 'Rejected';
  return 'Pending';
};

const workflowBadgeVariant = (status?: string) => {
  const s = (status || '').toUpperCase();
  if (s === 'APPROVED') return 'default';
  if (s === 'REJECTED') return 'destructive';
  return 'secondary';
};

const escapeCsv = (value: string) => {
  const s = String(value ?? '');
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
};

// --- Main Component ---

export function AttendanceRequestsPage() {
  const [filters, setFilters] = useState<AttendanceCommonFilterValues>(() => ({
    ...resetAttendanceFilters("single"),
    dateFrom: null,
    dateTo: null,
  }));
  const filterOptions = useAttendanceModuleFilterOptions(filters);
  const [requestExtras, setRequestExtras] = useState<{ type: string; status: 'all' | 'l1_approval' | 'l2_approval' | 'fully_approved' }>(() => ({ type: 'all', status: 'all' }));
  const [activeTab, setActiveTab] = useState<'pending' | 'approved' | 'rejected'>('pending');

  const [selectedRequests, setSelectedRequests] = useState<Set<string>>(new Set());
  const [selectedRequestDetails, setSelectedRequestDetails] = useState<AttendanceRequest | null>(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  const { data: filterOpts } = useAttendanceFilterOptions();

  const requestQueryParams = useMemo(() => {
    const params: {
      search?: string;
      request_type?: string;
      department?: string;
      status?: string;
      final_status?: string;
      date_from?: string;
      date_to?: string;
    } = {
      search: combineSearch(filters),
      request_type: requestExtras.type !== "all" ? requestExtras.type : undefined,
      department: toDepartmentId(filters.department),
      date_from: filters.dateFrom && filters.dateTo ? formatDateParam(filters.dateFrom) : undefined,
      date_to: filters.dateFrom && filters.dateTo ? formatDateParam(filters.dateTo) : undefined,
    };

    if (requestExtras.status === "l2_approval") {
      params.final_status = "pending_admin_approval";
    } else if (requestExtras.status === "fully_approved") {
      params.status = "fully_approved";
    } else if (requestExtras.status === "l1_approval") {
      params.status = "pending";
    }

    return params;
  }, [filters, requestExtras]);

  const { data: requests = [], isLoading, isFetching, isError, error, refetch } =
    useAttendanceRequests(requestQueryParams);
  const workflowRequestId = selectedRequestDetails?.rawId ?? selectedRequestDetails?.id ?? null;
  const { data: workflow, refetch: refetchWorkflow } = useAttendanceRequestWorkflow(
    workflowRequestId,
    isDrawerOpen,
  );
  const approveMutation = useApproveAttendanceRequest();
  const rejectMutation = useRejectAttendanceRequest();
  const isRequestMutating = approveMutation.isPending || rejectMutation.isPending;

  const handleBulkAction = async (action: 'Approve' | 'Reject') => {
    const selectedIds = Array.from(selectedRequests).map(
      (displayId) => requests.find((r) => r.id === displayId)?.rawId ?? displayId,
    );
    if (!selectedIds.length) return;

    try {
      const mutateFn = action === 'Approve' ? approveMutation.mutateAsync : rejectMutation.mutateAsync;
      await Promise.all(
        selectedIds.map((id) =>
          mutateFn({
            id,
            comment: `${action}d by admin (Level 2)`,
            stage: 'admin',
          }),
        ),
      );
      toast.success(`${selectedIds.length} request(s) ${action.toLowerCase()}d successfully`);
      setSelectedRequests(new Set());
      refetch();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : `Failed to ${action.toLowerCase()} selected requests`);
    }
  };

  const filteredRequests = requests.filter(req => {
    const finalStatus = getFinalStatus(req.managerStatus, req.adminStatus);

    // Exact status-dropdown match (no L1/L2/Fully Approved overlap)
    if (requestExtras.status === 'l1_approval' && finalStatus !== 'Pending') {
      return false;
    }
    if (requestExtras.status === 'l2_approval' && finalStatus !== 'Pending Admin Approval') {
      return false;
    }
    if (requestExtras.status === 'fully_approved' && finalStatus !== 'Fully Approved') {
      return false;
    }

    if (activeTab === 'pending') {
      return finalStatus === 'Pending' || finalStatus === 'Pending Admin Approval';
    }
    if (activeTab === 'approved') {
      return finalStatus === 'Fully Approved';
    }
    return finalStatus === 'Rejected';
  });

  const tabCounts = useMemo(() => {
    let pending = 0;
    let approved = 0;
    let rejected = 0;
    for (const req of requests) {
      const finalStatus = getFinalStatus(req.managerStatus, req.adminStatus);
      if (finalStatus === 'Pending' || finalStatus === 'Pending Admin Approval') pending += 1;
      if (finalStatus === 'Fully Approved') approved += 1;
      if (finalStatus === 'Rejected') rejected += 1;
    }
    return { pending, approved, rejected };
  }, [requests]);

  const handleExport = useCallback(() => {
    if (filteredRequests.length === 0) {
      toast.error('No requests to export for the current filters.');
      return;
    }

    const headers = [
      'Request ID',
      'Employee Name',
      'Employee ID',
      'Department',
      'Designation',
      'Request Type',
      'Attendance Date',
      'Submitted On',
      'Manager Status',
      'Admin Status',
      'Final Status',
      'Punch In',
      'Punch Out',
      'Reason',
    ];

    const rows = filteredRequests.map((req) => {
      const finalStatus = getFinalStatus(req.managerStatus, req.adminStatus);
      return [
        req.id,
        req.employeeName,
        req.employeeId,
        req.department,
        req.designation,
        req.requestType,
        req.attendanceDate,
        req.submittedOn,
        req.managerStatus,
        req.adminStatus,
        finalStatus,
        req.punchIn ?? '',
        req.punchOut ?? '',
        req.reason,
      ]
        .map(escapeCsv)
        .join(',');
    });

    const csv = [headers.join(','), ...rows].join('\n');
    const dateLabel = formatDateParam(filters.dateFrom) ?? 'all';
    const tabLabel = activeTab === 'pending' ? 'pending' : activeTab === 'approved' ? 'approved' : 'rejected';
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `Attendance_Requests_${tabLabel}_${dateLabel}.csv`;
    link.click();
    URL.revokeObjectURL(link.href);
    toast.success(`Exported ${filteredRequests.length} request(s)`);
  }, [filteredRequests, filters.dateFrom, activeTab]);

  // Handlers
  const toggleSelection = (id: string) => {
    const newSel = new Set(selectedRequests);
    if (newSel.has(id)) newSel.delete(id);
    else newSel.add(id);
    setSelectedRequests(newSel);
  };

  const selectAllValid = () => {
    const validIds = filteredRequests.filter(canAdminActOnRequest).map(r => r.id);
    if (selectedRequests.size === validIds.length && validIds.length > 0) {
      setSelectedRequests(new Set());
    } else {
      setSelectedRequests(new Set(validIds));
    }
  };

  const openDetails = (req: AttendanceRequest) => {
    setSelectedRequestDetails(req);
    setIsDrawerOpen(true);
  };

  const handleAction = async (
    req: AttendanceRequest,
    action: 'Approve' | 'Reject',
    stage?: 'manager' | 'admin',
  ) => {
    try {
      const requestId = req.rawId || req.id;
      const mutatePayload = {
        id: requestId,
        comment: stage === 'manager'
          ? `${action}d on behalf of manager`
          : `${action}d by admin`,
        stage,
      };

      if (action === 'Approve') {
        await approveMutation.mutateAsync(mutatePayload);
        toast.success(
          stage === 'manager'
            ? `Manager approval recorded for ${req.id}`
            : `Admin approval recorded for ${req.id}`,
        );

        setSelectedRequestDetails(prev => {
          if (!prev) return null;
          if (stage === 'manager') {
            return { ...prev, managerStatus: 'Approved' };
          }
          return {
            ...prev,
            adminStatus: 'Approved',
          };
        });
      } else {
        await rejectMutation.mutateAsync(mutatePayload);
        toast.success(`Request ${req.id} rejected`);
        setSelectedRequestDetails(prev => prev ? {
          ...prev,
          adminStatus: stage === 'admin' ? 'Rejected' : prev.adminStatus,
          managerStatus: stage === 'manager' ? 'Rejected' : prev.managerStatus,
        } : null);
      }

      refetch();
      refetchWorkflow();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : `Failed to ${action.toLowerCase()} request`);
    }
  };

  return (
    <div className={attendanceAdminRoot}>
      <AttendanceModuleFilterBar
        filters={filters}
        setFilters={setFilters}
        options={filterOptions}
        config={{ dateMode: "month", showEmployeeId: true, monthYearInAdvanced: false }}
        onReset={() => {
          setFilters({
            ...resetAttendanceFilters("single"),
            dateFrom: null,
            dateTo: null,
          });
          setRequestExtras({ type: "all", status: "all" });
          setActiveTab('pending');
        }}
        pageFiltersSlot={
          <>
            <Select value={requestExtras.type} onValueChange={(v) => setRequestExtras((p) => ({ ...p, type: v }))}>
              <SelectTrigger className="h-8 w-full min-w-[120px] sm:w-[140px] text-[11px] font-bold bg-slate-100/50 border-transparent">
                <SelectValue placeholder="Request Type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Types</SelectItem>
                {(filterOpts?.requestTypes ?? []).map((t) => (
                  <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select
              value={requestExtras.status}
              onValueChange={(v: 'all' | 'l1_approval' | 'l2_approval' | 'fully_approved') => {
                setRequestExtras((p) => ({ ...p, status: v }));
                // Keep Status filter and Pending/Approved tabs in sync
                if (v === 'fully_approved') {
                  setActiveTab('approved');
                } else if (v === 'l1_approval' || v === 'l2_approval') {
                  setActiveTab('pending');
                }
              }}
            >
              <SelectTrigger className="h-8 w-full min-w-[120px] sm:w-[150px] text-[11px] font-bold bg-slate-100/50 border-transparent">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Statuses</SelectItem>
                <SelectItem value="l1_approval">L1 Approval</SelectItem>
                <SelectItem value="l2_approval">L2 Approval</SelectItem>
                <SelectItem value="fully_approved">Fully Approved</SelectItem>
              </SelectContent>
            </Select>
          </>
        }
        actionsSlot={
          <>
            <Button
              variant="outline"
              size="sm"
              className="h-8 text-xs gap-1.5"
              onClick={handleExport}
              disabled={isLoading || filteredRequests.length === 0}
            >
              <Download className="w-3.5 h-3.5" /> Export
            </Button>
            <Button variant="outline" size="icon" className="h-8 w-8" onClick={() => refetch()}>
              <RefreshCw className={cn("w-3.5 h-3.5", isFetching && "animate-spin")} />
            </Button>
          </>
        }
      />

      {/* Tabs */}
      <div className="flex gap-0 px-3 sm:px-4 md:px-5 lg:px-6 pt-3 border-b border-border bg-card shrink-0 max-w-[1600px] w-full mx-auto">
        <button
          onClick={() => {
            setActiveTab('pending');
            if (requestExtras.status === 'fully_approved') {
              setRequestExtras((p) => ({ ...p, status: 'all' }));
            }
          }}
          className={cn(
            "attendance-admin-tab px-3 sm:px-4 py-2.5 text-xs sm:text-sm font-medium border-b-2 transition-colors",
            activeTab === 'pending'
              ? 'border-primary text-primary'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          )}
          data-active={activeTab === 'pending'}
        >
          Pending ({tabCounts.pending})
        </button>
        <button
          onClick={() => {
            setActiveTab('approved');
            if (requestExtras.status === 'l1_approval' || requestExtras.status === 'l2_approval') {
              setRequestExtras((p) => ({ ...p, status: 'all' }));
            }
          }}
          className={cn(
            "attendance-admin-tab px-3 sm:px-4 py-2.5 text-xs sm:text-sm font-medium border-b-2 transition-colors",
            activeTab === 'approved'
              ? 'border-primary text-primary'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          )}
          data-active={activeTab === 'approved'}
        >
          Approved ({tabCounts.approved})
        </button>
        <button
          onClick={() => {
            setActiveTab('rejected');
            if (requestExtras.status !== 'all') {
              setRequestExtras((p) => ({ ...p, status: 'all' }));
            }
          }}
          className={cn(
            "attendance-admin-tab px-3 sm:px-4 py-2.5 text-xs sm:text-sm font-medium border-b-2 transition-colors",
            activeTab === 'rejected'
              ? 'border-primary text-primary'
              : 'border-transparent text-muted-foreground hover:text-foreground'
          )}
          data-active={activeTab === 'rejected'}
        >
          Rejected ({tabCounts.rejected})
        </button>
      </div>

      <div className={attendanceAdminScroll}>
        <div className={attendanceAdminInner}>
          {isError && (
            <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              <AlertCircle className="h-4 w-4" />
              {error instanceof Error ? error.message : 'Failed to load attendance requests.'}
            </div>
          )}
          {(isLoading || isFetching) && requests.length === 0 && (
            <div className="space-y-4 rounded-3xl border border-border bg-card p-5">
              <div className="grid gap-3 md:grid-cols-3">
                {Array.from({ length: 3 }).map((_, index) => (
                  <div key={index} className="space-y-3 rounded-3xl border border-border bg-background p-4">
                    <Skeleton className="h-4 w-24 rounded-full" />
                    <div className="space-y-2">
                      <Skeleton className="h-3 w-full rounded-full" />
                      <Skeleton className="h-3 w-4/5 rounded-full" />
                      <Skeleton className="h-3 w-1/2 rounded-full" />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Bulk Actions */}
          {selectedRequests.size > 0 && (
            <div className="bg-primary/5 border border-primary/20 rounded-xl p-3 flex items-center justify-between animate-in slide-in-from-top-2">
              <span className="text-sm font-medium text-primary ml-2">{selectedRequests.size} requests selected</span>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  className="text-emerald-600 border-emerald-200 hover:bg-emerald-50"
                  onClick={() => handleBulkAction('Approve')}
                  disabled={isRequestMutating}
                >
                  Approve Selected
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="text-red-600 border-red-200 hover:bg-red-50"
                  onClick={() => handleBulkAction('Reject')}
                  disabled={isRequestMutating}
                >
                  Reject Selected
                </Button>
              </div>
            </div>
          )}

          {/* Table Area */}
          <div className={cn(attendanceAdminCard, "overflow-hidden")}>
            <div className={attendanceAdminTableWrap}>
              <table className="w-full text-xs text-left">
                <thead className="text-[10px] font-bold text-muted-foreground uppercase bg-secondary/50 border-b border-border tracking-wider">
                  <tr>
                    <th className="px-3 py-2 w-10">
                      <input
                        type="checkbox"
                        className="rounded border-input"
                        checked={filteredRequests.length > 0 && selectedRequests.size === filteredRequests.filter(r => r.managerStatus === 'Approved' && r.adminStatus === 'Pending').length}
                        onChange={selectAllValid}
                      />
                    </th>
                    <th className="px-3 py-2">Request ID</th>
                    <th className="px-3 py-2">Employee</th>
                    <th className="px-3 py-2">Type & Date</th>
                    <th className="px-3 py-2">Final Status</th>
                    <th className="px-3 py-2 text-right">Actions</th>

                  </tr>
                </thead>
                <tbody>
                  {filteredRequests.length === 0 && (isLoading || isFetching) ? (
                    <tr>
                      <td colSpan={7} className="p-0">
                        <div className="space-y-3 p-4">
                          {Array.from({ length: 5 }).map((_, idx) => (
                            <div key={idx} className="grid grid-cols-[40px_1fr_1fr_1fr_1fr_120px] gap-3 items-center rounded-2xl border border-border bg-background p-3">
                              <Skeleton className="h-8 w-10 rounded-xl" />
                              <Skeleton className="h-4 w-full rounded-full" />
                              <Skeleton className="h-4 w-full rounded-full" />
                              <Skeleton className="h-4 w-full rounded-full" />
                              <Skeleton className="h-4 w-full rounded-full" />
                              <Skeleton className="h-8 w-full rounded-full" />
                            </div>
                          ))}
                        </div>
                      </td>
                    </tr>
                  ) : filteredRequests.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-3 py-8 text-center text-muted-foreground">
                        <div className="flex flex-col items-center gap-2">
                          <Search className="w-8 h-8 opacity-20" />
                          <p>No attendance requests found.</p>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    filteredRequests.map(req => {
                      const finalStatus = getFinalStatus(req.managerStatus, req.adminStatus);
                      const canSelectL2 = canApproveLevel2(req);
                      const showL1 = canApproveLevel1(req);
                      const showL2 = canApproveLevel2(req);
                      const showReject = canRejectFromList(req);

                      return (
                        <tr key={req.id} className="border-b border-border hover:bg-secondary/20 transition-colors">
                          <td className="px-3 py-2">
                            <input
                              type="checkbox"
                              className="rounded border-input disabled:opacity-50"
                              disabled={!canSelectL2}
                              checked={selectedRequests.has(req.id)}
                              onChange={() => toggleSelection(req.id)}
                            />
                          </td>
                          <td className="px-3 py-2 font-medium text-foreground">{req.id}</td>
                          <td className="px-3 py-2">
                            <div className="flex flex-col">
                              <span className="font-medium text-foreground">{req.employeeName}</span>
                              <span className="text-[10px] text-muted-foreground">{req.employeeId} • {req.department}</span>
                            </div>
                          </td>
                          <td className="px-3 py-2">
                            <div className="flex flex-col">
                              <span className="text-foreground">{req.requestType}</span>
                              <span className="text-[10px] text-muted-foreground inline-flex items-center gap-1 mt-0.5">
                                <Calendar className="w-3 h-3" /> {req.attendanceDate}
                              </span>
                            </div>
                          </td>
                          <td className="px-3 py-2">
                            <Badge variant={getStatusColor(finalStatus) as any}>
                              {finalStatus}
                            </Badge>
                          </td>

                          <td className="px-3 py-2 text-right">
                            <div className="flex justify-end items-center gap-1.5">
                              <Button variant="ghost" size="sm" className="h-7 w-7" aria-label="View request details" onClick={() => openDetails(req)}>
                                <Eye className="w-3.5 h-3.5" />
                              </Button>
                              {showL1 && (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  className="h-7 text-[10px] text-blue-600 border-blue-200 hover:bg-blue-50 disabled:opacity-50"
                                  disabled={isRequestMutating}
                                  onClick={() => handleAction(req, 'Approve', 'manager')}
                                >
                                  L1 Approve
                                </Button>
                              )}
                              {showL2 && (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  className="h-7 text-[10px] text-emerald-600 border-emerald-200 hover:bg-emerald-50 disabled:opacity-50"
                                  disabled={isRequestMutating}
                                  onClick={() => handleAction(req, 'Approve', 'admin')}
                                >
                                  Approve (L2)
                                </Button>
                              )}
                              {showReject && (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  className="h-7 text-[10px] text-red-600 border-red-200 hover:bg-red-50 disabled:opacity-50"
                                  disabled={isRequestMutating}
                                  onClick={() => handleAction(
                                    req,
                                    'Reject',
                                    showL1 ? 'manager' : 'admin',
                                  )}
                                >
                                  Reject
                                </Button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Details Modal */}
          <Modal
            open={isDrawerOpen}
            onOpenChange={setIsDrawerOpen}
            title="Request Details"
            className="w-[90vw] md:w-[85vw] max-w-5xl"
            footer={
              (workflow?.can_approve_manager || workflow?.can_approve_admin || workflow?.can_reject) ? (
                <div className="flex w-full gap-3">
                  {workflow?.can_approve_manager && (
                    <Button
                      className="flex-1 bg-blue-600 hover:bg-blue-700 text-white py-2"
                      disabled={isRequestMutating}
                      onClick={() => handleAction(selectedRequestDetails!, 'Approve', 'manager')}
                    >
                      Approve on behalf of Manager (Level 1)
                    </Button>
                  )}
                  {workflow?.can_approve_admin && (
                    <Button
                      className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white py-2"
                      disabled={isRequestMutating}
                      onClick={() => handleAction(selectedRequestDetails!, 'Approve', 'admin')}
                    >
                      Approve as Admin (Level 2)
                    </Button>
                  )}
                  {workflow?.can_reject && (
                    <Button
                      variant="outline"
                      className="flex-1 border-red-200 text-red-600 hover:bg-red-50 py-2"
                      disabled={isRequestMutating}
                      onClick={() => handleAction(
                        selectedRequestDetails!,
                        'Reject',
                        workflow?.can_approve_manager ? 'manager' : 'admin',
                      )}
                    >
                      Reject Request
                    </Button>
                  )}
                </div>
              ) : undefined
            }
          >
            {selectedRequestDetails && (
              <div className="space-y-6">

                {/* Employee Info */}
                <div className="bg-secondary/30 rounded-xl p-4 border border-border">
                  <h3 className="text-sm font-semibold text-foreground mb-3 uppercase tracking-wider">Employee Details</h3>
                  <div className="grid grid-cols-2 gap-y-3 text-sm">
                    <div>
                      <div className="text-muted-foreground text-xs mb-0.5">Name</div>
                      <div className="font-medium text-foreground">{selectedRequestDetails.employeeName}</div>
                    </div>
                    <div>
                      <div className="text-muted-foreground text-xs mb-0.5">Employee ID</div>
                      <div className="font-medium text-foreground">{selectedRequestDetails.employeeId}</div>
                    </div>
                    <div>
                      <div className="text-muted-foreground text-xs mb-0.5">Department</div>
                      <div className="font-medium text-foreground">{selectedRequestDetails.department}</div>
                    </div>
                    <div>
                      <div className="text-muted-foreground text-xs mb-0.5">Designation</div>
                      <div className="font-medium text-foreground">{selectedRequestDetails.designation}</div>
                    </div>
                  </div>
                </div>

                {/* Attendance Details */}
                <div className="bg-secondary/30 rounded-xl p-4 border border-border">
                  <h3 className="text-sm font-semibold text-foreground mb-3 uppercase tracking-wider">Attendance Details</h3>
                  <div className="grid grid-cols-2 gap-y-3 text-sm">
                    <div>
                      <div className="text-muted-foreground text-xs mb-0.5">Date</div>
                      <div className="font-medium text-foreground flex items-center gap-1"><Calendar className="w-3 h-3" /> {selectedRequestDetails.attendanceDate}</div>
                    </div>
                    <div>
                      <div className="text-muted-foreground text-xs mb-0.5">Shortfall</div>
                      <div className="font-medium text-foreground">{(selectedRequestDetails as any).shortfall || '--'}</div>
                    </div>

                    <div>
                      <div className="text-muted-foreground text-xs mb-0.5">Punch In</div>
                      <div className="font-medium text-foreground">{selectedRequestDetails.punchIn || '--'}</div>
                    </div>
                    <div>
                      <div className="text-muted-foreground text-xs mb-0.5">Punch Out</div>
                      <div className="font-medium text-foreground">{selectedRequestDetails.punchOut || '--'}</div>
                    </div>
                    <div>
                      <div className="text-muted-foreground text-xs mb-0.5">Actual IN</div>
                      <div className="font-medium text-foreground">
                        {(selectedRequestDetails as any).actualIn || selectedRequestDetails.punchIn || '--'}
                      </div>
                    </div>
                    <div>
                      <div className="text-muted-foreground text-xs mb-0.5">Actual OUT</div>
                      <div className="font-medium text-foreground">
                        {(selectedRequestDetails as any).actualOut || selectedRequestDetails.punchOut || '--'}
                      </div>
                    </div>

                  </div>
                </div>

                {/* Request Details */}
                <div className="space-y-3">
                  <h3 className="text-sm font-semibold text-foreground border-b border-border pb-2 uppercase tracking-wider">Request Information</h3>
                  <div>
                    <div className="text-xs text-muted-foreground mb-1">Request Type</div>
                    <div className="text-sm font-medium text-foreground bg-secondary/50 px-3 py-2 rounded-lg border border-border/50">{selectedRequestDetails.requestType}</div>
                  </div>
                  <div>
                    <div className="text-xs text-muted-foreground mb-1">Reason / Justification</div>
                    <p className="text-sm text-foreground bg-secondary/50 px-3 py-2 rounded-lg border border-border/50 leading-relaxed">
                      {selectedRequestDetails.reason}
                    </p>
                  </div>
                  <div>
                    <div className="text-xs text-muted-foreground mb-1">Request By</div>
                    <div className="text-sm font-medium text-foreground bg-secondary/50 px-3 py-2 rounded-lg border border-border/50">
                      {(selectedRequestDetails as any).requestCreatorName
                        ? (selectedRequestDetails as any).requestCreatorName
                        : (selectedRequestDetails as any).requestSource === 'EMPLOYEE' ? 'Employee' :
                          (selectedRequestDetails as any).requestSource === 'MANAGER' ? 'Manager' :
                          (selectedRequestDetails as any).requestSource === 'MANAGER_ON_BEHALF' ? 'Manager (On Behalf of Employee)' :
                          ((selectedRequestDetails as any).requestSource || 'Employee')}
                    </div>
                  </div>

                </div>

                {/* Approval Workflow Section */}
                <div className="bg-blue-50 dark:bg-blue-500/10 rounded-xl p-4 border border-blue-200 dark:border-blue-500/30 space-y-4">
                  <h3 className="text-sm font-semibold text-blue-900 dark:text-blue-300 uppercase tracking-wider">
                    Approval Workflow
                  </h3>

                  {(workflow?.steps ?? []).map((step) => (
                    <div
                      key={step.key}
                      className="pb-4 border-b border-blue-200 dark:border-blue-500/20 last:border-b-0 last:pb-0"
                    >
                      <div className="flex items-start justify-between mb-2">
                        <div className="flex items-center gap-2">
                          <CheckCircle className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                          <span className="text-sm font-medium text-blue-900 dark:text-blue-300">{step.label}</span>
                        </div>
                        <Badge variant={workflowBadgeVariant(step.status) as any}>
                          {formatWorkflowStatus(step.status)}
                        </Badge>
                      </div>
                      <p className="text-xs text-blue-700/80 dark:text-blue-400 ml-6">{step.description}</p>
                      {step.key === 'manager' && workflow?.manager_approved_by_name && step.status === 'APPROVED' && (
                        <p className="text-xs text-blue-700 dark:text-blue-400 ml-6 mt-1">
                          Approved by {workflow.manager_approved_by_name}
                          {workflow.manager_comments ? ` — ${workflow.manager_comments}` : ''}
                        </p>
                      )}
                      {step.key === 'admin' && workflow?.admin_approved_by_name && step.status === 'APPROVED' && (
                        <p className="text-xs text-blue-700 dark:text-blue-400 ml-6 mt-1">
                          Approved by {workflow.admin_approved_by_name}
                          {workflow.admin_comments ? ` — ${workflow.admin_comments}` : ''}
                        </p>
                      )}
                    </div>
                  ))}

                  {workflow?.timeline && workflow.timeline.length > 0 && (
                    <div className="space-y-2">
                      <h4 className="text-xs font-semibold uppercase tracking-wide text-blue-800 dark:text-blue-300">
                        Timeline
                      </h4>
                      {workflow.timeline.map((item, idx) => (
                        <div key={idx} className="text-xs text-blue-800 dark:text-blue-300 ml-2 border-l-2 border-blue-300 pl-3 py-1">
                          <div className="font-medium">
                            Step {item.step_order ?? idx + 1} · {item.approver_type ?? 'Approver'}
                          </div>
                          <div>
                            {formatWorkflowStatus(item.status)}
                            {item.approver_name ? ` by ${item.approver_name}` : ''}
                          </div>
                          {item.remarks ? <div className="text-blue-700/80">{item.remarks}</div> : null}
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="flex items-start justify-between pt-1">
                    <span className="text-sm font-semibold text-blue-900 dark:text-blue-300">Final Status</span>
                    <Badge variant={
                      getFinalStatus(selectedRequestDetails.managerStatus, selectedRequestDetails.adminStatus) === 'Fully Approved' ? 'default' :
                        getFinalStatus(selectedRequestDetails.managerStatus, selectedRequestDetails.adminStatus) === 'Rejected' ? 'destructive' :
                          'secondary'
                    }>
                      {getFinalStatus(selectedRequestDetails.managerStatus, selectedRequestDetails.adminStatus)}
                    </Badge>
                  </div>
                </div>

              </div>
            )}
          </Modal>

        </div>
      </div>
    </div>
  );
}

