import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  CalendarDays,
  FileText,
  Paperclip,
  ShieldCheck,
  X,
} from "lucide-react";

import { cn } from "../../../../../components/ui/utils";
import { PermissionGate } from "@/components/ui/PermissionGate";
import { PERMISSIONS } from "@/constants/permissions";

import type {
  AdminLeaveRequestRow,
  LeaveAttachment,
  LeaveRequestStatus,
} from "../../../../../modules/adminLeave/types";

import { useAdminLeaveRequestsStore } from "../../../../../modules/adminLeave/store";
import { fetchAdminLeaveApplicationDetail } from "../../../../../modules/adminLeave/api";
import { LeaveDocumentViewButton } from "../../../../../components/leaves/shared/LeaveDocumentViewButton";

type DrawerTab = "overview" | "attachments";

function SectionTitle({
  icon: Icon,
  title,
  sub,
}: {
  icon: React.ElementType;
  title: string;
  sub?: string;
}) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="min-w-0">
        <p className="text-sm font-semibold text-foreground">
          {title}
        </p>

        {sub && (
          <p className="text-xs text-muted-foreground mt-0.5">
            {sub}
          </p>
        )}
      </div>

      <div className="w-10 h-10 rounded-lg bg-secondary border border-border flex items-center justify-center flex-shrink-0">
        <Icon className="w-5 h-5 text-muted-foreground" />
      </div>
    </div>
  );
}

function Pill({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <span className="text-[11px] font-semibold text-muted-foreground bg-secondary border border-border px-2 py-0.5 rounded-md">
      {children}
    </span>
  );
}

function mapDocumentsToAttachments(
  documents?: Array<{
    id: string;
    file_name: string;
    file_url: string;
    file_type?: string | null;
  }>,
): LeaveAttachment[] {
  if (!documents?.length) return [];

  return documents.map((doc) => {
    const ext = (doc.file_type ?? doc.file_name.split(".").pop() ?? "").toLowerCase();
    const type: LeaveAttachment["type"] =
      ext.includes("pdf") ? "pdf" : ["jpg", "jpeg", "png", "gif", "webp", "image"].some((t) => ext.includes(t))
        ? "image"
        : "link";

    return {
      id: doc.id,
      name: doc.file_name,
      url: doc.file_url,
      type,
    };
  });
}

export function AdminLeaveRequestDrawer({
  row,
  open,
  onOpenChange,
}: {
  row: AdminLeaveRequestRow | null;
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  const { runAction } = useAdminLeaveRequestsStore();

  const [tab, setTab] = useState<DrawerTab>("overview");
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState(false);

  const detailQuery = useQuery({
    queryKey: ["admin-leave-application-detail", row?.id],
    enabled: open && !!row?.id,
    queryFn: () => fetchAdminLeaveApplicationDetail(row!.id),
    staleTime: 60_000,
  });

  const attachments = useMemo(() => {
    const fromDetail = mapDocumentsToAttachments(detailQuery.data?.documents);
    if (fromDetail.length) return fromDetail;
    return row?.attachments ?? [];
  }, [detailQuery.data?.documents, row?.attachments]);

  const [form, setForm] = useState({
    from_date: "",
    to_date: "",
    from_session: "first_half",
    to_session: "second_half",
    total_days: "",
    duration: "",
    reason: "",
    applied_on: "",
    backup_employee: "",
    current_approver: "",
    workflow_level: 1,
    payroll_lock: "",
    workflow_stage: "",
    status: "PENDING" as LeaveRequestStatus,
  });

  useEffect(() => {
    if (!row) return;

    setForm({
      from_date: row.from_date,
      to_date: row.to_date,
      from_session: row.from_session ?? "first_half",
      to_session: row.to_session ?? "second_half",
      total_days: String(row.total_days),
      duration: row.duration,
      reason: row.reason,
      applied_on: row.applied_on,
      backup_employee: row.backup_employee ?? "",
      current_approver: row.current_approver ?? "",
      workflow_level: row.workflow_level,
      payroll_lock: row.payroll_lock,
      workflow_stage: row.workflow_stage ?? "",
      status: row.status,
    });
  }, [row]);

  useEffect(() => {
    if (!open) {
      setTab("overview");
    }
  }, [open]);

  const header = useMemo(() => {
    if (!row) return null;

    return {
      title: `${row.employee.employee_name} · ${row.leave_type.name}`,
      sub: `${row.employee.employee_code} · ${row.employee.department}`,
    };
  }, [row]);

  const handleSave = () => {
    console.log("Updated Form", form);
  };

  const handleQuickAction = async (
    action: "APPROVE" | "REJECT" | "REQUEST_INFO"
  ) => {
    if (!row) return;

    if (action === "REQUEST_INFO") {
      console.log("Request Info for", row.id);
      return;
    }

    setActionError(null);
    setActionLoading(true);

    try {
      if (action === "REJECT") {
        const reason = window.prompt("Rejection reason (required):", "")?.trim();
        if (!reason) {
          setActionError("Rejection reason is required.");
          return;
        }
        await runAction(
          row.id,
          action,
          { name: "Superadmin", role: "superadmin" },
          reason,
        );
      } else {
        await runAction(
          row.id,
          action,
          { name: "Superadmin", role: "superadmin" },
          `Quick action: ${action} from superadmin modal`,
        );
      }
      onOpenChange(false);
    } catch (error) {
      setActionError(error instanceof Error ? error.message : "Action failed.");
    } finally {
      setActionLoading(false);
    }
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50"
      onClick={() => onOpenChange(false)}
    >
      <div
        className="relative bg-background border border-border rounded-xl shadow-xl flex flex-col w-[92vw] max-w-3xl max-h-[90vh] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="border-b border-border bg-card px-5 pt-5 pb-0 flex-shrink-0">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="text-base font-semibold text-foreground leading-snug">
                {header?.title ?? "Leave Request"}
              </h2>

              <p className="text-xs text-muted-foreground mt-1">
                {header?.sub ?? "—"}
              </p>

              {row && (
                <div className="mt-3 flex flex-wrap gap-2">
                  <Pill>Status: {form.status}</Pill>
                  <Pill>Workflow: L{form.workflow_level}</Pill>
                  <Pill>Payroll: {form.payroll_lock}</Pill>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => onOpenChange(false)}
              className="w-9 h-9 flex items-center justify-center rounded-lg border border-border text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors flex-shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="mt-4 flex gap-1 p-1 bg-secondary rounded-lg overflow-x-auto">
            {[
              { id: "overview", label: "Overview" },
              { id: "attachments", label: "Attachments" },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id as DrawerTab)}
                className={cn(
                  "px-3 py-1.5 rounded-md text-xs font-semibold transition-all duration-150 whitespace-nowrap",
                  tab === t.id
                    ? "bg-card text-foreground shadow-sm border border-border"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <div className="p-5 space-y-5 overflow-y-auto flex-1">
          {!row ? (
            <div className="flat-card bg-card p-8">
              <p className="text-sm font-semibold text-foreground">
                No request selected
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                Select a row to see details.
              </p>
            </div>
          ) : (
            <>
              {tab === "overview" && (
                <div className="space-y-4">
                  <div className="flat-card bg-card p-5">
                    <SectionTitle
                      icon={CalendarDays}
                      title="Editable Request Summary"
                      sub="Admin can edit leave request details"
                    />

                    <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <label className="space-y-1.5">
                        <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
                          From Date
                        </span>
                        <input
                          type="date"
                          value={form.from_date}
                          onChange={(e) => setForm((prev) => ({ ...prev, from_date: e.target.value }))}
                          className="flat-input h-10 w-full"
                        />
                      </label>

                      <label className="space-y-1.5">
                        <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
                          To Date
                        </span>
                        <input
                          type="date"
                          value={form.to_date}
                          onChange={(e) => setForm((prev) => ({ ...prev, to_date: e.target.value }))}
                          className="flat-input h-10 w-full"
                        />
                      </label>

                      <label className="space-y-1.5">
                        <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
                          From Session
                        </span>
                        <select
                          value={form.from_session}
                          onChange={(e) => setForm((prev) => ({ ...prev, from_session: e.target.value }))}
                          className="flat-input h-10 w-full"
                        >
                          <option value="first_half">First Half</option>
                          <option value="second_half">Second Half</option>
                        </select>
                      </label>

                      <label className="space-y-1.5">
                        <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
                          To Session
                        </span>
                        <select
                          value={form.to_session}
                          onChange={(e) => setForm((prev) => ({ ...prev, to_session: e.target.value }))}
                          className="flat-input h-10 w-full"
                        >
                          <option value="first_half">First Half</option>
                          <option value="second_half">Second Half</option>
                        </select>
                      </label>

                      <label className="space-y-1.5 sm:col-span-2">
                        <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
                          Reason
                        </span>
                        <textarea
                          value={form.reason}
                          onChange={(e) => setForm((prev) => ({ ...prev, reason: e.target.value }))}
                          rows={3}
                          className="flat-input w-full resize-none"
                        />
                      </label>
                    </div>
                  </div>

                  <div className="flat-card bg-card p-5">
                    <SectionTitle
                      icon={ShieldCheck}
                      title="Quick Actions"
                      sub="Admin workflow controls"
                    />
                    <div className="mt-4 flex flex-wrap gap-2">
                      {actionError && (
                        <p className="w-full text-xs text-destructive">{actionError}</p>
                      )}
                      <PermissionGate permission={PERMISSIONS.LEAVE.APPROVE}>
                        <button
                          type="button"
                          disabled={actionLoading}
                          onClick={() => void handleQuickAction("APPROVE")}
                          className="px-3 py-2 rounded-lg text-xs font-semibold bg-foreground text-primary-foreground disabled:opacity-50"
                        >
                          Approve
                        </button>
                      </PermissionGate>
                      <PermissionGate permission={PERMISSIONS.LEAVE.REJECT}>
                        <button
                          type="button"
                          disabled={actionLoading}
                          onClick={() => void handleQuickAction("REJECT")}
                          className="px-3 py-2 rounded-lg text-xs font-semibold bg-secondary border border-border disabled:opacity-50"
                        >
                          Reject
                        </button>
                      </PermissionGate>
                      <button
                        type="button"
                        onClick={() => handleQuickAction("REQUEST_INFO")}
                        className="px-3 py-2 rounded-lg text-xs font-semibold bg-secondary border border-border"
                      >
                        Request Info
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {tab === "attachments" && (
                <div className="flat-card bg-card p-5">
                  <SectionTitle
                    icon={Paperclip}
                    title="Attachments"
                    sub="Documents uploaded by the employee when applying for leave"
                  />

                  {detailQuery.isLoading && (
                    <p className="mt-4 text-sm text-muted-foreground">Loading attachments…</p>
                  )}

                  {detailQuery.isError && !attachments.length && (
                    <p className="mt-4 text-sm text-muted-foreground">
                      Unable to load attachments. Please try again.
                    </p>
                  )}

                  {!detailQuery.isLoading && attachments.length === 0 && (
                    <p className="mt-4 text-sm text-muted-foreground">
                      No documents were attached to this leave application.
                    </p>
                  )}

                  <div className="mt-4 space-y-2">
                    {attachments.map((a) => (
                      <div
                        key={a.id}
                        className="flex items-center justify-between p-4 rounded-xl border border-border bg-background"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-9 h-9 rounded-lg bg-secondary border border-border flex items-center justify-center flex-shrink-0">
                            <FileText className="w-4 h-4 text-muted-foreground" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-foreground truncate">{a.name}</p>
                            <p className="text-xs text-muted-foreground mt-0.5">{a.type.toUpperCase()}</p>
                          </div>
                        </div>
                        {a.url ? (
                          <LeaveDocumentViewButton
                            fileUrl={a.url}
                            fileName={a.name}
                            variant="button"
                          />
                        ) : null}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {row && tab === "overview" && (
          <div className="flex-shrink-0 border-t border-border bg-card px-5 py-4 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              className="px-4 py-2 rounded-lg border border-border text-sm font-semibold"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="px-4 py-2 rounded-lg bg-foreground text-primary-foreground text-sm font-semibold"
            >
              Save Changes
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
