import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, FileUp, Paperclip, X, AlertCircle, AlertTriangle, Info } from "lucide-react";
import type {
  LeaveBalanceAPI,
  OutDutySummaryAPI,
  ShortLeaveSummaryAPI,
} from "../../../modules/leaves/types";
import {
  useApplyLeave,
  useApplyOutDuty,
  useApplyShortLeave,
  useLeavePreview,
  useLeaveTypes,
  useMyLeaveApplications,
  useOutDutySummary,
  useShortLeaveInstances,
  useShortLeaveSummary,
} from "../../../../hooks/useLeave";

import { Button } from "../../ui/button";
// import { LeaveTypePill } from "./LeaveTypePill";

// ─── Design tokens ────────────────────────────────────────────────────────────

const input =
  "h-11 w-full rounded-lg border border-slate-200 bg-white px-3.5 text-sm text-slate-900 shadow-sm outline-none transition-all placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 hover:border-slate-300";

const selectBase =
  "h-11 w-full appearance-none rounded-lg border border-slate-200 bg-white px-3.5 pr-9 text-sm text-slate-900 shadow-sm outline-none transition-all focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 hover:border-slate-300";

const label =
  "mb-1.5 block text-[11px] font-semibold uppercase tracking-widest text-slate-400";

const fieldset = "space-y-1.5";

const alertBase =
  "flex items-start gap-2.5 rounded-lg border px-3.5 py-3 text-sm leading-snug";

const alerts = {
  warning: `${alertBase} border-amber-200 bg-amber-50 text-amber-800`,
  error:   `${alertBase} border-red-200   bg-red-50   text-red-700`,
  info:    `${alertBase} border-slate-200  bg-slate-50  text-slate-600`,
};

const REASON_PATTERN = /^[a-zA-Z0-9\s.,!?'"\-()]+$/;
const REASON_MIN = 10;
const REASON_MAX = 500;
const FULL_DAY_CUTOFF_HOUR = 14;
const MAX_LEAVE_ADVANCE_DAYS = 30;
const SHORT_LEAVE_NAME = "short leave";
const SHORT_LEAVE_CODE = "sh";
const OUT_DUTY_NAME = "out duty";
const OUT_DUTY_CODE = "od";

function leaveTypeKey(lt: { leave_type_id?: string; id?: string }) {
  return String(lt.leave_type_id ?? lt.id ?? "");
}

function isShortLeaveType(
  lt: { name?: string | null; code?: string | null } | null | undefined,
) {
  const name = (lt?.name ?? "").trim().toLowerCase();
  const code = (lt?.code ?? "").trim().toLowerCase();
  return name === SHORT_LEAVE_NAME || code === SHORT_LEAVE_CODE;
}

function isOutDutyType(
  lt: { name?: string | null; code?: string | null } | null | undefined,
) {
  const name = (lt?.name ?? "").trim().toLowerCase();
  const code = (lt?.code ?? "").trim().toLowerCase();
  return name === OUT_DUTY_NAME || code === OUT_DUTY_CODE;
}

function isShortLeaveBalanceRow(b: LeaveBalanceAPI) {
  const name = (b.leave_type_detail?.name ?? b.leave_type ?? "").trim().toLowerCase();
  const code = (b.leave_type_detail?.code ?? "").trim().toLowerCase();
  return name === SHORT_LEAVE_NAME || code === SHORT_LEAVE_CODE;
}

function isOutDutyBalanceRow(b: LeaveBalanceAPI) {
  const name = (b.leave_type_detail?.name ?? b.leave_type ?? "").trim().toLowerCase();
  const code = (b.leave_type_detail?.code ?? "").trim().toLowerCase();
  return name === OUT_DUTY_NAME || code === OUT_DUTY_CODE;
}

function parseLocalDate(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
}

function toLocalIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function addDays(d: Date, days: number): Date {
  const next = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  next.setDate(next.getDate() + days);
  return next;
}

function isSameDay(a: Date, b: Date) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function computeLeaveCode(
  detail?: { code?: string | null; name?: string | null },
  rawName?: string | null,
) {
  const c = detail?.code?.trim();
  if (c) return c.toUpperCase();
  const n = detail?.name?.trim() || rawName?.trim();
  if (n) return n.split(" ").map((s) => s[0]).join("").slice(0, 2).toUpperCase();
  return "L";
}

function fmtVal(value: unknown) {
  if (value === null || value === undefined || value === "") return "0";
  return String(value);
}

// ─── SelectWrapper ─────────────────────────────────────────────────────────────
function SelectWrapper({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative">
      {children}
      <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
    </div>
  );
}

// ─── SectionLabel ──────────────────────────────────────────────────────────────
function SectionLabel({ children, required }: { children: React.ReactNode; required?: boolean }) {
  return (
    <label className={label}>
      {children}
      {required && <span className="ml-1 text-red-400">*</span>}
    </label>
  );
}

// ─── CompactBalanceTable ───────────────────────────────────────────────────────
function CompactBalanceTable({
  balances,
  shortLeaveTypeId,
  shortLeaveSummary,
  outDutyTypeId,
  outDutySummary,
}: {
  balances: LeaveBalanceAPI[];
  shortLeaveTypeId?: string | null;
  shortLeaveSummary?: ShortLeaveSummaryAPI | null;
  outDutyTypeId?: string | null;
  outDutySummary?: OutDutySummaryAPI | null;
}) {
  if (balances.length === 0) return null;

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      {/* Header */}
      <div className="border-b border-slate-100 px-5 py-3.5">
        <p className="text-[11px] font-semibold uppercase tracking-[0.15em] text-slate-400">
          Leave Balances
        </p>
      </div>

      {/* Column headings */}
      <div className="grid grid-cols-[1fr_auto] border-b border-slate-100 bg-slate-50 px-5 py-2">
        <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
          Type
        </span>
        <div className="flex items-center gap-4">
          <span className="w-10 text-right text-[10px] font-semibold uppercase tracking-wide text-slate-400">
            Taken
          </span>
          <div className="w-px self-stretch bg-slate-200" />
          <span className="w-14 text-right text-[10px] font-semibold uppercase tracking-wide text-slate-400">
            Available
          </span>
        </div>
      </div>

      {/* Rows */}
      <div className="divide-y divide-slate-100">
        {balances.map((b, idx) => {
          const name      = b.leave_type_detail?.name ?? b.leave_type ?? "Leave";
          const code      = computeLeaveCode(b.leave_type_detail, b.leave_type ?? name);
          const isShortLeaveRow =
            Boolean(shortLeaveTypeId) &&
            (String(b.leave_type_id) === String(shortLeaveTypeId) || isShortLeaveBalanceRow(b));
          const isOutDutyRow =
            Boolean(outDutyTypeId) &&
            (String(b.leave_type_id) === String(outDutyTypeId) || isOutDutyBalanceRow(b));
          const taken =
            isShortLeaveRow && shortLeaveSummary
              ? fmtVal(shortLeaveSummary.used)
              : isOutDutyRow && outDutySummary
                ? fmtVal(outDutySummary.approved + outDutySummary.pending)
                : fmtVal(b.taken ?? b.used ?? b.used_days);
          const available =
            isShortLeaveRow && shortLeaveSummary
              ? fmtVal(shortLeaveSummary.remaining)
              : isOutDutyRow && outDutySummary
                ? outDutySummary.remaining == null
                  ? "—"
                  : fmtVal(outDutySummary.remaining)
                : fmtVal(b.balance ?? b.available);

          return (
            <div
              key={b.leave_type_id ?? b.id ?? idx}
              className="grid grid-cols-[1fr_auto] items-center px-5 py-3 transition-colors hover:bg-slate-50"
            >
              {/* Left: code pill + name */}
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="shrink-0 rounded-md bg-indigo-50 px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-indigo-600">
                  {code}
                </span>
                <span className="truncate text-sm text-slate-700">{name}</span>
              </div>

              {/* Right: taken | available */}
              <div className="flex shrink-0 items-center gap-4">
                <p className="w-10 text-right text-sm font-medium tabular-nums text-slate-500">
                  {taken}
                </p>
                <div className="w-px self-stretch bg-slate-100" />
                <p className="w-14 text-right text-sm font-semibold tabular-nums text-indigo-600">
                  {available}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ─── Main component ────────────────────────────────────────────────────────────
export function ApplyLeaveFormEnterprise({
  employee: _employee,
  balances,
  prefillLeaveType,
  onSuccess,
}: {
  employee: { employee_code: string; employee_name: string };
  balances: LeaveBalanceAPI[];
  prefillLeaveType?: string;
  onSuccess: () => void;
}) {
  const {
    data: leaveTypes = [],
    isError: leaveTypesError,
    error: leaveTypesErrorDetail,
  } = useLeaveTypes();
  const {
    data: existingApplications = [],
    isError: applicationsError,
    error: applicationsErrorDetail,
  } = useMyLeaveApplications();
  const applyLeave = useApplyLeave();
  const applyShortLeave = useApplyShortLeave();
  const applyOutDuty = useApplyOutDuty();

  const shortLeaveType = useMemo(
    () => leaveTypes.find((lt) => isShortLeaveType(lt)) ?? null,
    [leaveTypes],
  );
  const shortLeaveTypeId = shortLeaveType ? leaveTypeKey(shortLeaveType) : "";

  const outDutyType = useMemo(
    () => leaveTypes.find((lt) => isOutDutyType(lt)) ?? null,
    [leaveTypes],
  );
  const outDutyTypeId = outDutyType ? leaveTypeKey(outDutyType) : "";

  const {
    data: shortLeaveInstances = [],
    isFetched: shortLeaveInstancesFetched,
  } = useShortLeaveInstances(shortLeaveTypeId || null, {
    enabled: Boolean(shortLeaveTypeId),
  });

  const shortLeaveEligible =
    Boolean(shortLeaveTypeId) &&
    shortLeaveInstancesFetched &&
    shortLeaveInstances.length > 0;

  const { data: shortLeaveSummary } = useShortLeaveSummary(
    shortLeaveTypeId || null,
    { enabled: shortLeaveEligible },
  );

  const { data: outDutySummary, isSuccess: outDutySummaryOk } = useOutDutySummary(
    outDutyTypeId || null,
    { enabled: Boolean(outDutyTypeId) },
  );
  const outDutyEligible = Boolean(outDutyTypeId) && outDutySummaryOk;

  const [leaveTypeId, setLeaveTypeId]               = useState("");
  const [fromDate, setFromDate]                     = useState("");
  const [toDate, setToDate]                         = useState("");
  const [fromSession, setFromSession]               = useState<"first_half" | "second_half">("first_half");
  const [toSession, setToSession]                   = useState<"first_half" | "second_half">("second_half");
  const [reason, setReason]                         = useState("");
  const [reasonError, setReasonError]               = useState<string | null>(null);
  const [contactDuringLeave, setContactDuringLeave] = useState("");
  const [contactError, setContactError]             = useState<string | null>(null);
  const [attachment, setAttachment]                 = useState<File | null>(null);
  const [attachmentError, setAttachmentError]       = useState<string | null>(null);
  const [instanceId, setInstanceId]                 = useState("");
  const [leaveDate, setLeaveDate]                   = useState("");
  const [startTime, setStartTime]                   = useState("");
  const [endTime, setEndTime]                       = useState("");
  const [fromLocation, setFromLocation]             = useState("");
  const [toLocation, setToLocation]                 = useState("");

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const dropdownLeaveTypes = useMemo(() => {
    return leaveTypes.filter((lt) => {
      if (isShortLeaveType(lt)) return shortLeaveEligible;
      if (isOutDutyType(lt)) return outDutyEligible;
      return true;
    });
  }, [leaveTypes, shortLeaveEligible, outDutyEligible]);

  const displayBalances = useMemo(() => {
    let rows = !shortLeaveEligible
      ? balances.filter((b) => !isShortLeaveBalanceRow(b))
      : balances;

    if (shortLeaveEligible && shortLeaveSummary && shortLeaveType) {
      const mapped = rows.map((b) => {
        if (!isShortLeaveBalanceRow(b) && String(b.leave_type_id) !== String(shortLeaveTypeId)) {
          return b;
        }
        return {
          ...b,
          taken: shortLeaveSummary.used,
          used: shortLeaveSummary.used,
          balance: shortLeaveSummary.remaining,
          available: shortLeaveSummary.remaining,
        };
      });
      const hasShortLeaveRow = mapped.some(
        (b) =>
          isShortLeaveBalanceRow(b) || String(b.leave_type_id) === String(shortLeaveTypeId),
      );
      rows = hasShortLeaveRow
        ? mapped
        : [
            ...mapped,
            {
              leave_type_id: shortLeaveTypeId,
              leave_type: shortLeaveType.name,
              opening: shortLeaveSummary.cap,
              accrued: 0,
              taken: shortLeaveSummary.used,
              used: shortLeaveSummary.used,
              balance: shortLeaveSummary.remaining,
              available: shortLeaveSummary.remaining,
              year: new Date().getFullYear(),
              leave_type_detail: {
                id: shortLeaveTypeId,
                name: shortLeaveType.name ?? "Short Leave",
                code: shortLeaveType.code ?? "SH",
                max_days: 0,
                carry_forward: false,
              },
            } satisfies LeaveBalanceAPI,
          ];
    }

    if (!outDutyEligible) {
      if (!outDutyTypeId) {
        rows = rows.filter((b) => !isOutDutyBalanceRow(b));
      }
    } else if (outDutySummary && outDutyType) {
      const taken = outDutySummary.approved + outDutySummary.pending;
      const mapped = rows.map((b) => {
        if (!isOutDutyBalanceRow(b) && String(b.leave_type_id) !== String(outDutyTypeId)) {
          return b;
        }
        return {
          ...b,
          taken,
          used: taken,
          balance: outDutySummary.remaining ?? b.balance,
          available: outDutySummary.remaining ?? b.available,
        };
      });
      const hasOutDutyRow = mapped.some(
        (b) =>
          isOutDutyBalanceRow(b) || String(b.leave_type_id) === String(outDutyTypeId),
      );
      rows = hasOutDutyRow
        ? mapped
        : [
            ...mapped,
            {
              leave_type_id: outDutyTypeId,
              leave_type: outDutyType.name,
              opening: outDutySummary.cap ?? 0,
              accrued: 0,
              taken,
              used: taken,
              balance: outDutySummary.remaining ?? 0,
              available: outDutySummary.remaining ?? 0,
              year: new Date().getFullYear(),
              leave_type_detail: {
                id: outDutyTypeId,
                name: outDutyType.name ?? "Out Duty",
                code: outDutyType.code ?? "OD",
                max_days: 0,
                carry_forward: false,
              },
            } satisfies LeaveBalanceAPI,
          ];
    }

    return rows;
  }, [
    balances,
    shortLeaveEligible,
    shortLeaveSummary,
    shortLeaveTypeId,
    shortLeaveType,
    outDutyEligible,
    outDutySummary,
    outDutyTypeId,
    outDutyType,
  ]);

  useEffect(() => {
    if (!prefillLeaveType) return;
    const match = dropdownLeaveTypes.find(
      (lt) => leaveTypeKey(lt) === prefillLeaveType || lt.code === prefillLeaveType,
    );
    if (match) {
      setLeaveTypeId(leaveTypeKey(match));
    }
  }, [prefillLeaveType, dropdownLeaveTypes]);

  useEffect(() => {
    if (leaveTypeId && isShortLeaveType(shortLeaveType) && leaveTypeId === shortLeaveTypeId) {
      return;
    }
    if (
      leaveTypeId &&
      shortLeaveTypeId &&
      leaveTypeId === shortLeaveTypeId &&
      !shortLeaveEligible
    ) {
      setLeaveTypeId("");
    }
  }, [leaveTypeId, shortLeaveEligible, shortLeaveType, shortLeaveTypeId]);

  useEffect(() => {
    if (
      leaveTypeId &&
      outDutyTypeId &&
      leaveTypeId === outDutyTypeId &&
      !outDutyEligible
    ) {
      setLeaveTypeId("");
    }
  }, [leaveTypeId, outDutyEligible, outDutyTypeId]);

  const selectedType = useMemo(
    () => leaveTypes.find((lt) => leaveTypeKey(lt) === leaveTypeId) ?? null,
    [leaveTypeId, leaveTypes],
  );
  const isShortLeaveSelected =
    Boolean(leaveTypeId) && leaveTypeId === shortLeaveTypeId && shortLeaveEligible;
  const isOutDutySelected =
    Boolean(leaveTypeId) && leaveTypeId === outDutyTypeId && outDutyEligible;

  const selectedInstance = useMemo(
    () => shortLeaveInstances.find((inst) => String(inst.id) === String(instanceId)) ?? null,
    [shortLeaveInstances, instanceId],
  );

  const previewParams = useMemo(() => {
    if (isShortLeaveSelected || isOutDutySelected) return null;
    if (!leaveTypeId || !fromDate || !toDate) return null;
    const from = parseLocalDate(fromDate);
    const to = parseLocalDate(toDate);
    if (to < from) return null;
    return {
      leave_type_id: leaveTypeId,
      from_date: fromDate,
      to_date: toDate,
      from_session: fromSession,
      to_session: toSession,
    };
  }, [isShortLeaveSelected, isOutDutySelected, leaveTypeId, fromDate, toDate, fromSession, toSession]);

  const {
    data: leavePreview,
    isFetching: previewFetching,
    isError: previewError,
    error: previewErrorDetail,
  } = useLeavePreview(previewParams);

  const totalDays = previewParams ? Number(leavePreview?.total_days ?? 0) : 0;
  const previewPending = Boolean(previewParams) && previewFetching && leavePreview === undefined;

  const hasDateOverlap = useMemo(() => {
    if (isShortLeaveSelected) return false;
    if (!fromDate || !toDate) return false;
    const from = parseLocalDate(fromDate);
    const to = parseLocalDate(toDate);
    return existingApplications.some((app) => {
      const status = (app.status ?? app.status ?? "").toString().toLowerCase();
      if (!["pending", "approved"].includes(status)) return false;
      const appFrom = parseLocalDate(app.from_date);
      const appTo = parseLocalDate(app.to_date);
      return appFrom <= to && appTo >= from;
    });
  }, [existingApplications, fromDate, toDate, isShortLeaveSelected]);

  const isPastFullDayCutoff = useMemo(() => {
    if (isShortLeaveSelected || isOutDutySelected) return false;
    if (!fromDate || !toDate) return false;
    const now = new Date();
    const from = parseLocalDate(fromDate);
    const to = parseLocalDate(toDate);
    const isSameDayFullDay =
      isSameDay(from, to) && fromSession === "first_half" && toSession === "second_half";
    return isSameDay(from, now) && isSameDayFullDay && now.getHours() >= FULL_DAY_CUTOFF_HOUR;
  }, [fromDate, toDate, fromSession, toSession, isShortLeaveSelected, isOutDutySelected]);

  const maxAdvanceFromDate = useMemo(
    () => toLocalIsoDate(addDays(new Date(), MAX_LEAVE_ADVANCE_DAYS)),
    [],
  );

  const isBeyondAdvanceWindow = useMemo(() => {
    if (!fromDate) return false;
    return parseLocalDate(fromDate) > parseLocalDate(maxAdvanceFromDate);
  }, [fromDate, maxAdvanceFromDate]);

  const handleContactChange = (value: string) => {
    // Strip any non-numeric characters before storing
    const numeric = value.replace(/\D/g, "").slice(0, 10);
    setContactDuringLeave(numeric);
    if (numeric.length === 0) {
      setContactError(null);
    } else if (numeric.length < 10) {
      setContactError("Contact number must be exactly 10 digits.");
    } else {
      setContactError(null);
    }
  };

  const handleAttachmentFile = (f: File | null) => {
    if (!f) { setAttachment(null); setAttachmentError(null); return; }
    const acceptedExts = [".pdf",".xls",".xlsx",".doc",".docx",".txt",".ppt",".pptx",".gif",".jpg",".jpeg",".png"];
    if (!acceptedExts.some((ext) => f.name.toLowerCase().endsWith(ext))) {
      setAttachmentError("Unsupported file type. Upload PDF, XLS, XLSX, DOC, DOCX, TXT, PPT, PPTX, GIF, JPG, JPEG, PNG.");
      setAttachment(null);
      return;
    }
    setAttachmentError(null);
    setAttachment(f);
  };

  const selectedBalance = useMemo(
    () => displayBalances.find((b) => b.leave_type_id === leaveTypeId) ?? null,
    [leaveTypeId, displayBalances],
  );

  const availableDays = isShortLeaveSelected
    ? Number(shortLeaveSummary?.remaining ?? 0)
    : isOutDutySelected
      ? null
      : Number(selectedBalance?.available ?? selectedBalance?.balance ?? 0);
  const exceedsBalance = isOutDutySelected
    ? false
    : isShortLeaveSelected
      ? Number(availableDays ?? 0) <= 0
      : selectedBalance
        ? totalDays > Number(availableDays ?? 0)
        : false;
  const remainingAfterApproval = isOutDutySelected
    ? null
    : isShortLeaveSelected
      ? Math.max(0, Number(availableDays ?? 0) - 1)
      : Math.max(0, Number(availableDays ?? 0) - totalDays);

  const contactValid = contactDuringLeave === "" || contactDuringLeave.length === 10;

  const validateReason = (value: string) => {
    const trimmed = value.trim();
    if (!trimmed) return "Reason is required";
    if (trimmed.length < REASON_MIN) return "Reason must be at least 10 characters";
    if (trimmed.length > REASON_MAX) return "Reason cannot exceed 500 characters";
    if (!REASON_PATTERN.test(trimmed)) return "Reason contains invalid characters";
    return null;
  };

  const reasonValid = validateReason(reason) === null;

  const shortLeaveTimesValid =
    Boolean(startTime) &&
    Boolean(endTime) &&
    startTime < endTime;

  const outDutyDatesValid = Boolean(fromDate);

  const canSubmitShortLeave =
    isShortLeaveSelected &&
    !!instanceId &&
    !!leaveDate &&
    shortLeaveTimesValid &&
    reasonValid &&
    !exceedsBalance &&
    !leaveTypesError &&
    !applicationsError;

  const canSubmitOutDuty =
    isOutDutySelected &&
    outDutyDatesValid &&
    reasonValid &&
    !leaveTypesError &&
    !applicationsError;

  const canSubmitDayLeave =
    !isShortLeaveSelected &&
    !isOutDutySelected &&
    !!leaveTypeId &&
    !!fromDate &&
    !!toDate &&
    reasonValid &&
    totalDays > 0 &&
    !previewPending &&
    !previewError &&
    !exceedsBalance &&
    contactValid &&
    !hasDateOverlap &&
    !isPastFullDayCutoff &&
    !isBeyondAdvanceWindow &&
    !leaveTypesError &&
    !applicationsError;

  const canSubmit = isShortLeaveSelected
    ? canSubmitShortLeave
    : isOutDutySelected
      ? canSubmitOutDuty
      : canSubmitDayLeave;
  const isSubmitting =
    applyLeave.isPending || applyShortLeave.isPending || applyOutDuty.isPending;
  const submitError = isShortLeaveSelected
    ? applyShortLeave.error
    : isOutDutySelected
      ? applyOutDuty.error
      : applyLeave.error;
  const submitIsError = isShortLeaveSelected
    ? applyShortLeave.isError
    : isOutDutySelected
      ? applyOutDuty.isError
      : applyLeave.isError;

  const resetForm = () => {
    setLeaveTypeId(""); setFromDate(""); setToDate("");
    setFromSession("first_half"); setToSession("second_half");
    setReason(""); setContactDuringLeave(""); setContactError(null);
    setAttachment(null); setAttachmentError(null);
    setInstanceId(""); setLeaveDate(""); setStartTime(""); setEndTime("");
    setFromLocation(""); setToLocation("");
    setReasonError(null);
  };

  const handleLeaveTypeChange = (nextId: string) => {
    setLeaveTypeId(nextId);
    setInstanceId("");
    setLeaveDate("");
    setStartTime("");
    setEndTime("");
    setFromLocation("");
    setToLocation("");
    setFromDate("");
    setToDate("");
    setFromSession("first_half");
    setToSession("second_half");
    setAttachment(null);
    setAttachmentError(null);
    setContactDuringLeave("");
    setContactError(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    const reasonValidation = validateReason(reason);
    if (reasonValidation) {
      setReasonError(reasonValidation);
      return;
    }

    if (isShortLeaveSelected) {
      applyShortLeave.mutate(
        {
          leave_type_id: leaveTypeId,
          instance_id: instanceId,
          leave_date: leaveDate,
          start_time: startTime.length === 5 ? `${startTime}:00` : startTime,
          end_time: endTime.length === 5 ? `${endTime}:00` : endTime,
          time_slot: selectedInstance?.default_time_slot ?? undefined,
          reason: reason.trim(),
        },
        { onSuccess: () => { resetForm(); onSuccess(); } },
      );
      return;
    }

    if (isOutDutySelected) {
      applyOutDuty.mutate(
        {
          leave_type_id: leaveTypeId,
          from_date: fromDate,
          to_date: fromDate,
          reason: reason.trim(),
          ...(fromLocation.trim() ? { from_location: fromLocation.trim() } : {}),
          ...(toLocation.trim() ? { to_location: toLocation.trim() } : {}),
        },
        { onSuccess: () => { resetForm(); onSuccess(); } },
      );
      return;
    }

    applyLeave.mutate(
      {
        leave_type_id: leaveTypeId,
        from_date: fromDate,
        to_date: toDate,
        from_session: fromSession,
        to_session: toSession,
        contact_during_leave: contactDuringLeave.trim(),
        reason: reason.trim(),
        attachment: attachment,
      },
      { onSuccess: () => { resetForm(); onSuccess(); } },
    );
  };

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">

      {/* ── Main Form ──────────────────────────────────────────────────────── */}
      <div className="xl:col-span-2">
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">

          <form onSubmit={handleSubmit} className="divide-y divide-slate-100">

            {/* ── Fields ─────────────────────────────────────────────────── */}
            <div className="space-y-5 px-6 py-6">

              {(leaveTypesError || applicationsError) && (
                <div className={alerts.error}>
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>
                    {leaveTypesError
                      ? (leaveTypesErrorDetail as Error)?.message || "Failed to load leave types."
                      : (applicationsErrorDetail as Error)?.message || "Failed to load existing leave applications."}
                  </span>
                </div>
              )}

              {/* Leave Type */}
              <div className={fieldset}>
                <SectionLabel required>Leave Type</SectionLabel>
                <SelectWrapper>
                  <select
                    value={leaveTypeId}
                    onChange={(e) => handleLeaveTypeChange(e.target.value)}
                    className={selectBase}
                    required
                  >
                    <option value="">Select leave type…</option>
                    {dropdownLeaveTypes.map((lt) => (
                      <option key={leaveTypeKey(lt)} value={leaveTypeKey(lt)}>
                        {lt.name} ({lt.code})
                      </option>
                    ))}
                  </select>
                </SelectWrapper>
              </div>

              {isShortLeaveSelected ? (
                <>
                  <div className={fieldset}>
                    <SectionLabel required>Short Leave Type</SectionLabel>
                    <SelectWrapper>
                      <select
                        value={instanceId}
                        onChange={(e) => setInstanceId(e.target.value)}
                        className={selectBase}
                        required
                      >
                        <option value="">Select short leave type…</option>
                        {shortLeaveInstances.map((inst) => (
                          <option key={inst.id} value={inst.id}>
                            {inst.name} ({inst.code})
                          </option>
                        ))}
                      </select>
                    </SelectWrapper>
                  </div>

                  <div className={fieldset}>
                    <SectionLabel required>Date</SectionLabel>
                    <input
                      type="date"
                      value={leaveDate}
                      onChange={(e) => setLeaveDate(e.target.value)}
                      className={input}
                      required
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className={fieldset}>
                      <SectionLabel required>Start Time</SectionLabel>
                      <input
                        type="time"
                        value={startTime}
                        onChange={(e) => setStartTime(e.target.value)}
                        className={input}
                        required
                      />
                    </div>
                    <div className={fieldset}>
                      <SectionLabel required>End Time</SectionLabel>
                      <input
                        type="time"
                        value={endTime}
                        min={startTime || undefined}
                        onChange={(e) => setEndTime(e.target.value)}
                        className={input}
                        required
                      />
                    </div>
                  </div>

                  {startTime && endTime && !shortLeaveTimesValid && (
                    <div className={alerts.error}>
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                      <span>End time must be after start time.</span>
                    </div>
                  )}

                  <div className={fieldset}>
                    <SectionLabel required>Reason</SectionLabel>
                    <textarea
                      value={reason}
                      onChange={(e) => {
                        setReason(e.target.value);
                        setReasonError(validateReason(e.target.value));
                      }}
                      rows={4}
                      maxLength={REASON_MAX}
                      placeholder="Briefly describe the reason for your short leave…"
                      className={`w-full resize-none rounded-lg border bg-white px-3.5 py-3 text-sm text-slate-900 shadow-sm outline-none transition-all placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 hover:border-slate-300 ${
                        reasonError ? "border-red-400" : "border-slate-200"
                      }`}
                      required
                    />
                    <div className="mt-1 flex items-center justify-between text-xs">
                      {reasonError ? (
                        <p className="flex items-center gap-1.5 text-red-600">
                          <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                          {reasonError}
                        </p>
                      ) : (
                        <span />
                      )}
                      <span className="text-slate-400">{reason.length}/{REASON_MAX}</span>
                    </div>
                  </div>
                </>
              ) : isOutDutySelected ? (
                <>
                  <div className={fieldset}>
                    <SectionLabel required>Date</SectionLabel>
                    <input
                      type="date"
                      value={fromDate}
                      onChange={(e) => setFromDate(e.target.value)}
                      className={input}
                      required
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className={fieldset}>
                      <SectionLabel>From Location</SectionLabel>
                      <input
                        type="text"
                        value={fromLocation}
                        onChange={(e) => setFromLocation(e.target.value)}
                        placeholder="e.g. Office / City"
                        className={input}
                      />
                    </div>
                    <div className={fieldset}>
                      <SectionLabel>To Location</SectionLabel>
                      <input
                        type="text"
                        value={toLocation}
                        onChange={(e) => setToLocation(e.target.value)}
                        placeholder="e.g. Client site / City"
                        className={input}
                      />
                    </div>
                  </div>

                  <div className={fieldset}>
                    <SectionLabel required>Reason</SectionLabel>
                    <textarea
                      value={reason}
                      onChange={(e) => {
                        setReason(e.target.value);
                        setReasonError(validateReason(e.target.value));
                      }}
                      rows={4}
                      maxLength={REASON_MAX}
                      placeholder="Briefly describe the reason for your out duty…"
                      className={`w-full resize-none rounded-lg border bg-white px-3.5 py-3 text-sm text-slate-900 shadow-sm outline-none transition-all placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 hover:border-slate-300 ${
                        reasonError ? "border-red-400" : "border-slate-200"
                      }`}
                      required
                    />
                    <div className="mt-1 flex items-center justify-between text-xs">
                      {reasonError ? (
                        <p className="flex items-center gap-1.5 text-red-600">
                          <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                          {reasonError}
                        </p>
                      ) : (
                        <span />
                      )}
                      <span className="text-slate-400">{reason.length}/{REASON_MAX}</span>
                    </div>
                  </div>
                </>
              ) : (
                <>
              {/* Dates + Sessions */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {/* From */}
                <div className="space-y-2">
                  <div className={fieldset}>
                    <SectionLabel required>From Date</SectionLabel>
                    <input
                      type="date"
                      value={fromDate}
                      max={maxAdvanceFromDate}
                      onChange={(e) => setFromDate(e.target.value)}
                      className={input}
                      required
                    />
                  </div>
                  <div className={fieldset}>
                    <SectionLabel>From Session</SectionLabel>
                    <SelectWrapper>
                      <select
                        value={fromSession}
                        onChange={(e) => setFromSession(e.target.value as "first_half" | "second_half")}
                        className={selectBase}
                      >
                        <option value="first_half">First Half</option>
                        <option value="second_half">Second Half</option>
                      </select>
                    </SelectWrapper>
                  </div>
                </div>

                {/* To */}
                <div className="space-y-2">
                  <div className={fieldset}>
                    <SectionLabel required>To Date</SectionLabel>
                    <input
                      type="date"
                      value={toDate}
                      min={fromDate || undefined}
                      onChange={(e) => setToDate(e.target.value)}
                      className={input}
                      required
                    />
                  </div>
                  <div className={fieldset}>
                    <SectionLabel>To Session</SectionLabel>
                    <SelectWrapper>
                      <select
                        value={toSession}
                        onChange={(e) => setToSession(e.target.value as "first_half" | "second_half")}
                        className={selectBase}
                      >
                        <option value="first_half">First Half</option>
                        <option value="second_half">Second Half</option>
                      </select>
                    </SelectWrapper>
                  </div>
                </div>
              </div>

              {/* Contact During Leave */}
              <div className={fieldset}>
                <SectionLabel>Contact During Leave</SectionLabel>
                <input
                  type="text"
                  value={contactDuringLeave}
                  onChange={(e) => handleContactChange(e.target.value)}
                  placeholder="10-digit phone number"
                  maxLength={10}
                  inputMode="numeric"
                  className={`${input} ${contactError ? "border-red-400 focus:border-red-500 focus:ring-red-500/20" : ""}`}
                />
                {contactError && (
                  <p className="mt-1.5 flex items-center gap-1.5 text-xs text-red-600">
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                    {contactError}
                  </p>
                )}
              </div>

              {/* Reason */}
              <div className={fieldset}>
                <SectionLabel required>Reason</SectionLabel>
                <textarea
                  value={reason}
                  onChange={(e) => {
                    setReason(e.target.value);
                    setReasonError(validateReason(e.target.value));
                  }}
                  rows={4}
                  maxLength={REASON_MAX}
                  placeholder="Briefly describe the reason for your leave…"
                  className={`w-full resize-none rounded-lg border bg-white px-3.5 py-3 text-sm text-slate-900 shadow-sm outline-none transition-all placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 hover:border-slate-300 ${
                    reasonError ? "border-red-400" : "border-slate-200"
                  }`}
                  required
                />
                <div className="mt-1 flex items-center justify-between text-xs">
                  {reasonError ? (
                    <p className="flex items-center gap-1.5 text-red-600">
                      <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                      {reasonError}
                    </p>
                  ) : (
                    <span />
                  )}
                  <span className="text-slate-400">{reason.length}/{REASON_MAX}</span>
                </div>
              </div>

              {previewError && (
                <div className={alerts.error}>
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>
                    {(previewErrorDetail as Error)?.message || "Failed to calculate leave days."}
                  </span>
                </div>
              )}

              {hasDateOverlap && (
                <div className={alerts.error}>
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>A leave application already exists for the selected dates.</span>
                </div>
              )}

              {isPastFullDayCutoff && (
                <div className={alerts.warning}>
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>
                    Full-day leave cannot be applied for today after {FULL_DAY_CUTOFF_HOUR}:00.
                    Please select a half-day session.
                  </span>
                </div>
              )}

              {isBeyondAdvanceWindow && (
                <div className={alerts.error}>
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>
                    Leave can only be applied up to {MAX_LEAVE_ADVANCE_DAYS} days in advance.
                    Please choose a from date on or before {maxAdvanceFromDate}.
                  </span>
                </div>
              )}

              {/* Attachment */}
              <div className={fieldset}>
                <SectionLabel>Attachment</SectionLabel>
                <div className="flex items-center gap-3">
                  <input
                    ref={fileInputRef}
                    type="file"
                    className="hidden"
                    accept=".pdf,.xls,.xlsx,.doc,.docx,.txt,.ppt,.pptx,.gif,.jpg,.jpeg,.png"
                    onChange={(e) => handleAttachmentFile(e.target.files?.[0] ?? null)}
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex h-9 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-600 shadow-sm transition-all hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  >
                    <Paperclip className="h-3.5 w-3.5" />
                    {attachment ? "Change file" : "Attach file"}
                  </button>
                  {attachment && (
                    <div className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm text-slate-600">
                      <FileUp className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                      <span className="max-w-[180px] truncate">{attachment.name}</span>
                      <button
                        type="button"
                        onClick={() => { setAttachment(null); setAttachmentError(null); }}
                        className="ml-1 text-slate-400 hover:text-slate-700"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>
                {attachmentError && (
                  <p className="mt-1.5 flex items-center gap-1.5 text-xs text-red-600">
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                    {attachmentError}
                  </p>
                )}
              </div>
                </>
              )}

              {/* Leave type pill */}
              {/* {selectedType && <LeaveTypePill code={selectedType.code} />} */}
            </div>

            {/* ── Alerts ─────────────────────────────────────────────────── */}
            {submitIsError && (
              <div className="px-6 py-4">
                <div className={alerts.error}>
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>
                    {(submitError as Error)?.message || "Failed to submit leave application."}
                  </span>
                </div>
              </div>
            )}

            {/* ── Footer ─────────────────────────────────────────────────── */}
            <div className="flex items-center justify-end gap-3 px-6 py-4">
              <Button
                type="button"
                variant="outline"
                className="h-10 rounded-lg border-slate-200 px-5 text-sm font-medium text-slate-700 shadow-sm hover:bg-slate-50"
                onClick={resetForm}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={isSubmitting || !canSubmit}
                className="h-10 rounded-lg bg-indigo-600 px-5 text-sm font-medium text-white shadow-sm hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isSubmitting ? "Submitting…" : "Submit Application"}
              </Button>
            </div>
          </form>
        </div>
      </div>

      {/* ── Sidebar ────────────────────────────────────────────────────────── */}
      <div className="space-y-4 xl:col-span-1">

        {/* ── Balance card ───────────────────────────────────────────────── */}
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          {/* Gradient header */}
          <div className="bg-[radial-gradient(ellipse_at_top_left,_#2B1555_0%,_#2B1555_60%,_#6d28d9_100%)] px-5 py-5">
            <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-white/80">
              Leave Balance
            </p>
            <h3 className="mt-1.5 text-base font-semibold leading-tight text-white">
              {leaveTypeId
                ? selectedBalance?.leave_type_detail?.name ??
                  selectedBalance?.leave_type ??
                  leaveTypes.find((lt) => (lt.leave_type_id ?? lt.id) === leaveTypeId)?.name ??
                  "Leave type"
                : "Select a leave type"}
            </h3>
          </div>

          {/* Body */}
          <div className="p-5">
            {leaveTypeId ? (
              <div className="space-y-3">

                {/* Stats row */}
                <div className="grid grid-cols-2 divide-x divide-slate-100 overflow-hidden rounded-xl border border-slate-100 bg-slate-50">
                  <div className="px-4 py-3.5">
                    <p className="text-[11px] text-slate-400 uppercase tracking-wide">Used</p>
                    <p className="mt-0.5 text-lg font-semibold text-slate-800">
                      {isShortLeaveSelected
                        ? Number(shortLeaveSummary?.used ?? 0)
                        : isOutDutySelected
                          ? Number((outDutySummary?.approved ?? 0) + (outDutySummary?.pending ?? 0))
                          : Number(selectedBalance?.used ?? selectedBalance?.taken ?? 0)}
                      <span className="ml-1 text-xs font-normal text-slate-400">
                        {isShortLeaveSelected
                          ? "instances"
                          : isOutDutySelected
                            ? "requests"
                            : "days"}
                      </span>
                    </p>
                  </div>
                  <div className="px-4 py-3.5">
                    <p className="text-[11px] text-slate-400 uppercase tracking-wide">Available</p>
                    <p className="mt-0.5 text-lg font-semibold text-indigo-600">
                      {isOutDutySelected ? "—" : availableDays}
                      <span className="ml-1 text-xs font-normal text-slate-400">
                        {isShortLeaveSelected
                          ? "instances"
                          : isOutDutySelected
                            ? "unlimited"
                            : "days"}
                      </span>
                    </p>
                  </div>
                </div>

                {/* After this request */}
                {!isOutDutySelected && (
                  <div className="flex items-center justify-between rounded-xl border border-slate-100 bg-white px-4 py-3">
                    <span className="text-xs font-medium text-slate-500">After this request</span>
                    <span className="text-sm font-semibold text-slate-800">
                      {isShortLeaveSelected
                        ? remainingAfterApproval
                        : Math.max(0, Number(availableDays ?? 0) - totalDays)}{" "}
                      <span className="font-normal text-slate-400">
                        {isShortLeaveSelected ? "instances" : "days"}
                      </span>
                    </span>
                  </div>
                )}

                {/* Contextual alerts */}
                {isShortLeaveSelected && shortLeaveSummary && (
                  <div className={alerts.info}>
                    <Info className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                    <span>
                      Monthly short leave pool:{" "}
                      <span className="font-semibold">{shortLeaveSummary.remaining}</span> of{" "}
                      <span className="font-semibold">{shortLeaveSummary.cap}</span> remaining
                      {shortLeaveSummary.pending > 0
                        ? ` (${shortLeaveSummary.pending} pending)`
                        : ""}
                      .
                    </span>
                  </div>
                )}

                {isOutDutySelected && outDutySummary && (
                  <div className={alerts.info}>
                    <Info className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                    <span>
                      Out Duty has no monthly quota. Multiple requests on the same dates are allowed
                      {outDutySummary.pending > 0
                        ? ` (${outDutySummary.pending} pending this month)`
                        : ""}
                      .
                    </span>
                  </div>
                )}

                {!isShortLeaveSelected && !isOutDutySelected && previewPending && (
                  <div className={alerts.info}>
                    <Info className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                    <span>Calculating leave days…</span>
                  </div>
                )}

                {!isShortLeaveSelected && !isOutDutySelected && totalDays > 0 && !exceedsBalance && !previewPending && (
                  <div className={alerts.info}>
                    <Info className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                    <span>
                      Applying for{" "}
                      <span className="font-semibold">{totalDays}</span>{" "}
                      {totalDays === 1 ? "day" : "days"}
                    </span>
                  </div>
                )}

                {!isShortLeaveSelected && !isOutDutySelected && previewParams && totalDays === 0 && !previewPending && !previewError && (
                  <div className={alerts.info}>
                    <Info className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                    <span>
                      No chargeable leave days in this range (weekends/holidays excluded).
                    </span>
                  </div>
                )}

                {!isOutDutySelected && availableDays === 0 && (
                  <div className={alerts.error}>
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>
                      {isShortLeaveSelected
                        ? "No short leave instances remaining this month."
                        : "No balance available for this leave type."}
                    </span>
                  </div>
                )}

                {!isShortLeaveSelected && !isOutDutySelected && exceedsBalance && (
                  <div className={alerts.error}>
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>
                      Insufficient balance. Only{" "}
                      <span className="font-semibold">{availableDays}</span>{" "}
                      {availableDays === 1 ? "day" : "days"} available.
                    </span>
                  </div>
                )}

                {!isShortLeaveSelected && !isOutDutySelected && !exceedsBalance && remainingAfterApproval != null && remainingAfterApproval <= 1 && remainingAfterApproval >= 0 && totalDays > 0 && (
                  <div className={alerts.warning}>
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
                    <span>
                      Only{" "}
                      <span className="font-semibold">{remainingAfterApproval}</span>{" "}
                      {remainingAfterApproval === 1 ? "day" : "days"} remaining after this request.
                    </span>
                  </div>
                )}
              </div>
            ) : (
              <p className="py-2 text-sm text-slate-400">
                Select a leave type to see your balance.
              </p>
            )}
          </div>
        </div>

        {/* ── Compact balance table ───────────────────────────────────────── */}
        <CompactBalanceTable
          balances={displayBalances}
          shortLeaveTypeId={shortLeaveEligible ? shortLeaveTypeId : null}
          shortLeaveSummary={shortLeaveEligible ? shortLeaveSummary : null}
          outDutyTypeId={outDutyEligible ? outDutyTypeId : null}
          outDutySummary={outDutyEligible ? outDutySummary : null}
        />

      </div>
    </div>
  );
}