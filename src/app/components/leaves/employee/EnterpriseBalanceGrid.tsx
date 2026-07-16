import type { LeaveBalanceAPI } from "../../../modules/leaves/types";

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

function getErrorMessage(error: unknown) {
  if (error instanceof Error) return error.message;
  return "Unable to load leave balances.";
}

function BalanceSkeleton() {
  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="border-b border-slate-100 px-5 py-3.5">
        <div className="h-3 w-28 animate-pulse rounded bg-slate-100" />
      </div>
      <div className="divide-y divide-slate-100">
        {[0, 1, 2].map((i) => (
          <div key={i} className="flex items-center justify-between px-5 py-3">
            <div className="flex items-center gap-2.5">
              <div className="h-5 w-8 animate-pulse rounded-md bg-slate-100" />
              <div className="h-4 w-24 animate-pulse rounded bg-slate-100" />
            </div>
            <div className="flex items-center gap-3">
              <div className="h-4 w-8 animate-pulse rounded bg-slate-100" />
              <div className="h-4 w-8 animate-pulse rounded bg-slate-100" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function EnterpriseBalanceGrid({
  balances,
  error,
  isLoading = false,
  onRetry,
}: {
  balances: LeaveBalanceAPI[];
  error?: unknown;
  isLoading?: boolean;
  onRetry?: () => void;
}) {
  if (isLoading) return <BalanceSkeleton />;

  if (error) {
    return (
      <div className="overflow-hidden rounded-2xl border border-red-200 bg-white px-5 py-4 shadow-sm" role="alert">
        <p className="text-sm font-semibold text-slate-800">Could not load leave balances</p>
        <p className="mt-1 text-sm text-slate-500">{getErrorMessage(error)}</p>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="mt-3 rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Retry
          </button>
        )}
      </div>
    );
  }

  if (balances.length === 0) {
    return (
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white px-5 py-6 shadow-sm text-center">
        <p className="text-sm text-slate-400">No leave balances found.</p>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="border-b border-slate-100 px-5 py-3.5">
        <p className="text-[11px] font-semibold uppercase tracking-[0.15em] text-slate-400">
          Leave Balances
        </p>
      </div>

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

      <div className="divide-y divide-slate-100">
        {balances.map((b, idx) => {
          const name = b.leave_type_detail?.name ?? b.leave_type ?? "Leave";
          const code = computeLeaveCode(b.leave_type_detail, b.leave_type ?? name);
          const taken = fmtVal(b.taken ?? b.used ?? b.used_days);
          const available = Number(b.balance ?? b.available ?? 0);
          const isZeroBalance = available === 0;

          return (
            <div
              key={b.leave_type_id ?? b.id ?? idx}
              className={`grid grid-cols-[1fr_auto] items-center px-5 py-3 transition-colors hover:bg-slate-50 ${
                isZeroBalance ? "bg-red-50/40 opacity-90" : ""
              }`}
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="shrink-0 rounded-md bg-indigo-50 px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-indigo-600">
                  {code}
                </span>
                <span className="truncate text-sm text-slate-700">{name}</span>
              </div>

              <div className="flex shrink-0 items-center gap-4">
                <p className="w-10 text-right text-sm font-medium tabular-nums text-slate-500">
                  {taken}
                </p>
                <div className="w-px self-stretch bg-slate-100" />
                <p
                  className={`w-14 text-right text-sm font-semibold tabular-nums ${
                    isZeroBalance ? "text-red-500" : "text-indigo-600"
                  }`}
                >
                  {isZeroBalance ? "0" : available}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}