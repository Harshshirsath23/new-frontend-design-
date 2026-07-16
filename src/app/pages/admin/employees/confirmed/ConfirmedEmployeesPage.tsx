import { useMemo, useState } from "react";
import { useNavigate } from "react-router";
import { Calendar, ChevronDown, Search, UserCheck } from "lucide-react";
import { SearchInput } from "@/app/components/ui/SearchInput";
import { cn } from "@/app/components/ui/utils";
import { CONFIRMED_EMPLOYEES_MOCK } from "./mockData";
import type { ConfirmationTabStatus } from "./types";

const PAYROLL_MONTHS = [
  "Jul 2026",
  "Jun 2026",
  "May 2026",
  "Apr 2026",
  "Mar 2026",
  "Feb 2026",
  "Jan 2026",
];

type Props = {
  /** Base path for list + detail navigation (no trailing slash). */
  basePath: string;
};

export function ConfirmedEmployeesPage({ basePath }: Props) {
  const navigate = useNavigate();
  const [payrollMonth, setPayrollMonth] = useState(PAYROLL_MONTHS[0]);
  const [employeeFilter, setEmployeeFilter] = useState("All");
  const [activeTab, setActiveTab] = useState<ConfirmationTabStatus>("Completed");
  const [search, setSearch] = useState("");

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return CONFIRMED_EMPLOYEES_MOCK.filter((row) => {
      if (row.tabStatus !== activeTab) return false;
      if (!q) return true;
      return (
        row.name.toLowerCase().includes(q) ||
        row.employeeId.toLowerCase().includes(q) ||
        row.designation.toLowerCase().includes(q) ||
        row.department.toLowerCase().includes(q) ||
        row.currentlyWith.toLowerCase().includes(q)
      );
    });
  }, [activeTab, search]);

  return (
    <div className="portal-page space-y-5 p-4 md:p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <h2 className="flex items-center gap-2 text-xl font-bold text-foreground">
            <UserCheck className="h-5 w-5 text-primary" />
            Confirmed Employees
          </h2>
          <p className="text-sm text-muted-foreground">
            Monitor completed confirmations and review employee confirmation records.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="relative inline-flex items-center">
            <Calendar className="pointer-events-none absolute left-3 h-4 w-4 text-muted-foreground" />
            <select
              value={payrollMonth}
              onChange={(e) => setPayrollMonth(e.target.value)}
              className="h-10 appearance-none rounded-lg border border-border bg-card pl-9 pr-9 text-sm font-medium text-foreground outline-none focus:ring-2 focus:ring-primary/20"
              aria-label="Payroll Month"
            >
              {PAYROLL_MONTHS.map((month) => (
                <option key={month} value={month}>
                  Payroll Month: {month}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-3 h-4 w-4 text-muted-foreground" />
          </label>

          <label className="relative inline-flex items-center">
            <select
              value={employeeFilter}
              onChange={(e) => setEmployeeFilter(e.target.value)}
              className="h-10 appearance-none rounded-lg border border-border bg-card px-3 pr-9 text-sm font-medium text-foreground outline-none focus:ring-2 focus:ring-primary/20"
              aria-label="Employee filter"
            >
              <option value="All">All</option>
              <option value="IT">Information Technology</option>
              <option value="HR">Human Resources</option>
            </select>
            <ChevronDown className="pointer-events-none absolute right-3 h-4 w-4 text-muted-foreground" />
          </label>
        </div>
      </div>

      <div className="flex items-center justify-between border-b border-border">
        <div className="flex items-center gap-6">
          {(["Pending", "Completed"] as ConfirmationTabStatus[]).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setActiveTab(tab)}
              className={cn(
                "relative py-3 text-sm font-bold transition-colors",
                activeTab === tab
                  ? "text-primary"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {tab}
              {activeTab === tab && (
                <span className="absolute bottom-0 left-0 right-0 h-0.5 rounded-full bg-primary" />
              )}
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-xl border border-border bg-card p-4 shadow-sm">
        <div className="max-w-md">
          <label className="mb-1.5 block text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
            Search
          </label>
          <SearchInput
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by Employee details"
            containerClassName="h-10"
            className="text-sm"
          />
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-border bg-muted/30">
                {[
                  "Employee Details",
                  "Joining Date",
                  "Recommended On",
                  "Confirmation On",
                  "Currently With",
                  "Submitted On",
                  "Designation",
                  "Department",
                  "Action",
                ].map((col) => (
                  <th
                    key={col}
                    className="whitespace-nowrap px-5 py-3.5 text-xs font-bold uppercase tracking-wider text-muted-foreground"
                  >
                    {col}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-5 py-16 text-center">
                    <div className="mx-auto flex max-w-sm flex-col items-center gap-2">
                      <Search className="h-8 w-8 text-muted-foreground/40" />
                      <p className="text-sm font-semibold text-foreground">No records found</p>
                      <p className="text-xs text-muted-foreground">
                        {activeTab === "Pending"
                          ? "There are no pending confirmation records in the mock data."
                          : "Try adjusting your search keywords."}
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredRows.map((row) => (
                  <tr key={row.id} className="transition-colors hover:bg-secondary/30">
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <div
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-xs font-bold text-white"
                          style={{ backgroundColor: row.avatarColor }}
                        >
                          {row.initials}
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-foreground">{row.name}</p>
                          <p className="font-mono text-[10px] text-muted-foreground">{row.employeeId}</p>
                        </div>
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-5 py-4 text-sm text-muted-foreground">
                      {row.joiningDate}
                    </td>
                    <td className="whitespace-nowrap px-5 py-4 text-sm text-muted-foreground">
                      {row.recommendedOn}
                    </td>
                    <td className="whitespace-nowrap px-5 py-4 text-sm text-muted-foreground">
                      {row.confirmationOn}
                    </td>
                    <td className="whitespace-nowrap px-5 py-4 text-sm font-medium text-foreground">
                      {row.currentlyWith}
                    </td>
                    <td className="whitespace-nowrap px-5 py-4 text-sm text-muted-foreground">
                      {row.submittedOn}
                    </td>
                    <td className="whitespace-nowrap px-5 py-4 text-sm text-foreground">
                      {row.designation}
                    </td>
                    <td className="whitespace-nowrap px-5 py-4 text-sm text-muted-foreground">
                      {row.department}
                    </td>
                    <td className="whitespace-nowrap px-5 py-4">
                      <button
                        type="button"
                        onClick={() => navigate(`${basePath}/${row.id}`)}
                        className="text-sm font-semibold text-primary underline-offset-2 hover:underline"
                      >
                        View Details
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
