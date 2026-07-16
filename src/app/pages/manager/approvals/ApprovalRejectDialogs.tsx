import { useState } from "react";
import { Button } from "../../../components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "../../../components/ui/dialog";
import { BoundedReasonTextarea } from "../../../components/leaves/shared/BoundedReasonTextarea";
import {
  useManagerLeaveApplicationReject,
  useManagerWithdrawalReject,
} from "../../../modules/leaves/useLeaves";
import {
  rejectManagerOvertime,
  rejectManagerRegularization,
  ManagerAttendanceApiError,
} from "../../../../api/managerAttendanceClient";
import type { RequestRow } from "./approvalRowMappers";

const rejectButtonClass =
  "min-w-[5.5rem] bg-red-600 text-white hover:bg-red-700 focus-visible:ring-red-500/30";

const dialogContentClass =
  "flex max-h-[min(90vh,32rem)] max-w-md flex-col overflow-hidden rounded-lg border-border p-0";

function RejectDialogFooter({
  busy,
  onClose,
  onReject,
}: {
  busy: boolean;
  onClose: () => void;
  onReject: () => void;
}) {
  return (
    <DialogFooter className="shrink-0 gap-2 border-t border-border bg-background px-6 py-4 sm:justify-end">
      <Button type="button" variant="outline" disabled={busy} onClick={onClose}>
        Cancel
      </Button>
      <Button
        type="button"
        variant="destructive"
        className={rejectButtonClass}
        disabled={busy}
        onClick={onReject}
      >
        {busy ? "Rejecting…" : "Reject"}
      </Button>
    </DialogFooter>
  );
}

function RejectDialogShell({
  title,
  description,
  remarks,
  onRemarksChange,
  busy,
  onClose,
  onReject,
}: {
  title: string;
  description: string;
  remarks: string;
  onRemarksChange: (value: string) => void;
  busy: boolean;
  onClose: () => void;
  onReject: () => void;
}) {
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className={dialogContentClass}>
        <DialogHeader className="shrink-0 border-b border-border px-6 py-4 pr-12">
          <DialogTitle className="text-base">{title}</DialogTitle>
        </DialogHeader>
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-6 py-4">
          <p className="text-sm text-muted-foreground">{description}</p>
          <BoundedReasonTextarea
            value={remarks}
            onChange={onRemarksChange}
            placeholder="Reason for rejection (optional)"
          />
        </div>
        <RejectDialogFooter busy={busy} onClose={onClose} onReject={onReject} />
      </DialogContent>
    </Dialog>
  );
}

export function ApiAttendanceRejectDialog({
  row,
  onClose,
  onDone,
}: {
  row: RequestRow;
  onClose: () => void;
  onDone: () => void;
}) {
  const [remarks, setRemarks] = useState("");
  const [busy, setBusy] = useState(false);

  const handleReject = async () => {
    setBusy(true);
    try {
      if (row.source === "api-reg" && row.attendanceRegId) {
        await rejectManagerRegularization(row.attendanceRegId, { remarks: remarks.trim() });
      } else if (row.source === "api-ot" && row.attendanceOtId) {
        await rejectManagerOvertime(row.attendanceOtId, { remarks: remarks.trim() });
      }
      onDone();
    } catch (err) {
      const message =
        err instanceof ManagerAttendanceApiError ? err.message : "Failed to reject request.";
      alert(message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <RejectDialogShell
      title="Reject attendance request"
      description={`Rejecting ${row.requestType} for ${row.employeeName}.`}
      remarks={remarks}
      onRemarksChange={setRemarks}
      busy={busy}
      onClose={onClose}
      onReject={() => void handleReject()}
    />
  );
}

export function ApiLeaveRejectDialog({
  row,
  onClose,
  onDone,
}: {
  row: RequestRow;
  onClose: () => void;
  onDone: () => void;
}) {
  const rejectLeave = useManagerLeaveApplicationReject();
  const [remarks, setRemarks] = useState("");
  const [busy, setBusy] = useState(false);

  const handleReject = async () => {
    if (!row._apiLeave) return;
    setBusy(true);
    try {
      await rejectLeave.mutateAsync({
        id: row._apiLeave.id,
        remarks: remarks.trim(),
        request_type: row._apiLeave.request_type,
      });
      onDone();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to reject leave request.";
      alert(message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <RejectDialogShell
      title="Reject leave request"
      description={`Rejecting request for ${row.employeeName}.`}
      remarks={remarks}
      onRemarksChange={setRemarks}
      busy={busy}
      onClose={onClose}
      onReject={() => void handleReject()}
    />
  );
}

export function ApiWithdrawalRejectDialog({
  row,
  onClose,
  onDone,
}: {
  row: RequestRow;
  onClose: () => void;
  onDone: () => void;
}) {
  const rejectWithdrawal = useManagerWithdrawalReject();
  const [remarks, setRemarks] = useState("");
  const [busy, setBusy] = useState(false);

  const handleReject = async () => {
    if (!row._apiWithdrawal) return;
    setBusy(true);
    try {
      await rejectWithdrawal.mutateAsync({ id: row._apiWithdrawal.id, remarks: remarks.trim() });
      onDone();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to reject withdrawal.";
      alert(message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <RejectDialogShell
      title="Reject leave withdrawal"
      description={`Rejecting withdrawal for ${row.employeeName}. The approved leave will remain active.`}
      remarks={remarks}
      onRemarksChange={setRemarks}
      busy={busy}
      onClose={onClose}
      onReject={() => void handleReject()}
    />
  );
}
