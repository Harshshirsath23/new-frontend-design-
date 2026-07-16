import { useMemo, useState, useEffect, useCallback } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { ChevronDown, ChevronRight, Users, X } from "lucide-react";
import { Employee, normalizeLegacyEmployee } from "./mockData";
import { resolveMediaUrl } from "@/api/apiBase";
import { useDispatch } from "react-redux";
import { setAdminEmployees } from "@/store/slices/adminSlice";
import {
  useEmployeeDirectoryList,
  useOrganizationDepartments,
  useOrganizationDesignations,
  type MasterOption,
  type EmployeeDirectoryItem,
} from "@hooks/useEmployees";
import { SearchInput } from "../ui/SearchInput";
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "../ui/pagination";
import { useEmployee } from "../../context/EmployeeContext";

/** Load a large page from the API; client filters apply on the full result set. */
const DIRECTORY_FETCH_SIZE = 500;
const EMPLOYEE_PAGE_SIZE = 50;

interface DirectoryFilters {
  department: string;
  team: string;
  designation: string;
  statusFilter: string;
  joiningFrom: string;
  joiningTo: string;
}

const SEARCH_DEBOUNCE_MS = 350;

function useDebouncedValue<T>(value: T, delayMs: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delayMs);
    return () => window.clearTimeout(timer);
  }, [value, delayMs]);
  return debounced;
}

function StatusBadge({ status }: { status: Employee["status"] }) {
  const styles = {
    Active: "bg-emerald-50 text-emerald-700 border-emerald-200",
    Inactive: "bg-secondary text-muted-foreground border-border",
    "On Leave": "bg-amber-50 text-amber-700 border-amber-200",
  };
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${styles[status]}`}
    >
      {status}
    </span>
  );
}

function EmployeeAvatar({ employee }: { employee: Employee }) {
  const [loadFailed, setLoadFailed] = useState(false);

  if (employee.avatar && !loadFailed) {
    return (
      <img
        src={employee.avatar}
        alt={employee.name}
        onError={() => setLoadFailed(true)}
        className="h-10 w-10 shrink-0 rounded-full border-2 border-background object-cover shadow-sm ring-1 ring-border/60"
      />
    );
  }
  return (
    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground shadow-sm ring-2 ring-background ring-offset-1 ring-offset-card">
      {employee.initials}
    </div>
  );
}

function SelectFilter({
  value,
  onChange,
  options,
  placeholder,
}: {
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
  placeholder: string;
}) {
  const isActive = value !== "";

  return (
    <div className="relative min-w-0 group">
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`flat-input h-9 w-full min-w-0 appearance-none pl-3 pr-8 text-sm cursor-pointer font-medium transition-colors ${
          isActive
            ? "bg-secondary border border-foreground/30 text-foreground"
            : "hover:border-border/80 focus:border-foreground/50"
        } hover:bg-secondary/50 focus:outline-none`}
      >
        <option value="">
          {placeholder.startsWith("All")
            ? placeholder
            : `All ${placeholder.split(" ").slice(1).join(" ") || "Options"}`}
        </option>
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
      <ChevronDown
        className={`pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 ${
          isActive ? "text-foreground" : "text-muted-foreground"
        }`}
      />
    </div>
  );
}

function optionLabel(item: MasterOption) {
  return item.name ?? item.title ?? item.label ?? item.code ?? String(item.id);
}

function masterOptions(items: MasterOption[]) {
  return items.map((item) => ({ value: String(item.id), label: optionLabel(item) }));
}

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return (parts[0]?.[0] ?? "E") + (parts[1]?.[0] ?? "");
}

function employeeStatus(status: string): Employee["status"] {
  const normalized = status.toUpperCase();
  if (normalized === "ACTIVE") return "Active";
  if (normalized === "ON_NOTICE") return "On Leave";
  return "Inactive";
}

function normalizeText(value: string) {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

function normalizeDateValue(value: string | null | undefined) {
  const raw = value?.trim();
  if (!raw) return "";
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
  const match = raw.match(/^(\d{2})[-/](\d{2})[-/](\d{4})$/);
  if (!match) return "";
  const [, day, month, year] = match;
  return `${year}-${month}-${day}`;
}

function isWithinDateRange(value: string, from: string, to: string) {
  const date = normalizeDateValue(value);
  const normalizedFrom = normalizeDateValue(from);
  const normalizedTo = normalizeDateValue(to);
  const start = normalizedFrom || normalizedTo;
  const end = normalizedTo || normalizedFrom;
  if (!date) return false;
  if (start && date < start) return false;
  if (end && date > end) return false;
  return true;
}

function formatJoiningDate(value: string) {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

function toDirectoryEmployee(item: EmployeeDirectoryItem): Employee {
  return normalizeLegacyEmployee({
    id: String(item.id),
    name: item.full_name || [item.first_name, item.middle_name, item.last_name].filter(Boolean).join(" "),
    firstName: item.first_name,
    middleName: item.middle_name,
    lastName: item.last_name,
    employeeId: item.employee_code,
    designation: item.designation || "",
    designationId: item.designation_id || "",
    department: item.department || "",
    departmentId: item.department_id || "",
    team: item.team || "",
    teamId: item.team_id || "",
    email: item.work_email || "",
    phone: item.phone || "",
    joiningDate: item.date_of_joining || "",
    location: item.location || "",
    status: employeeStatus(item.status || item.status_display || ""),
    avatar: item.profile_photo ? resolveMediaUrl(item.profile_photo) : undefined,
    initials: initials(item.full_name || item.employee_code),
    avatarColor: "var(--primary)",
    dateOfBirth: "",
    gender: "",
    maritalStatus: "",
    bloodGroup: "",
    nationality: "",
    bankName: "",
    accountNumber: "",
    ifscCode: "",
    pfNumber: "",
    esiNumber: "",
    family: [],
    passportNumber: "",
    passportExpiry: "",
    visaType: "",
    visaExpiry: "",
    visaCountry: "",
    positionHistory: [],
    basicSalary: 0,
    hra: 0,
    conveyance: 0,
    medicalAllowance: 0,
    specialAllowance: 0,
    grossSalary: 0,
    pf: 0,
    tds: 0,
    netSalary: 0,
  });
}

const TABLE_COLS = [
  { key: "index", label: "#", width: "52px" },
  { key: "employee", label: "Employee", width: "300px" },
  { key: "department", label: "Department", width: "220px" },
  { key: "designation", label: "Designation", width: "210px" },
  { key: "email", label: "Email", width: "270px" },
  { key: "phone", label: "Mobile", width: "145px" },
  { key: "joined", label: "Joined", width: "145px" },
  { key: "status", label: "Status", width: "120px" },
  { key: "action", label: "", width: "48px" },
] as const;

function visiblePageNumbers(currentPage: number, pageCount: number) {
  const maxVisible = 5;
  if (pageCount <= maxVisible) return Array.from({ length: pageCount }, (_, i) => i + 1);
  const start = Math.max(1, Math.min(currentPage - 2, pageCount - maxVisible + 1));
  return Array.from({ length: maxVisible }, (_, i) => start + i);
}

export function EmployeeDirectory() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { selectEmployee } = useEmployee();
  const dispatch = useDispatch();

  const initialSearch = searchParams.get("search") || "";
  const [searchInput, setSearchInput] = useState(initialSearch);
  const debouncedSearch = useDebouncedValue(searchInput.trim(), SEARCH_DEBOUNCE_MS);
  const [filters, setFilters] = useState<DirectoryFilters>({
    department: searchParams.get("department") || "",
    team: searchParams.get("team") || "",
    designation: searchParams.get("designation") || "",
    statusFilter: searchParams.get("status") || "active",
    joiningFrom: normalizeDateValue(searchParams.get("joiningFrom")) || "",
    joiningTo: normalizeDateValue(searchParams.get("joiningTo")) || "",
  });
  const [page, setPage] = useState(() => {
    const value = Number(searchParams.get("page") || 1);
    return Number.isFinite(value) && value > 0 ? Math.floor(value) : 1;
  });

  const { data: directoryData, isLoading, isFetching, isError } = useEmployeeDirectoryList({
    search: debouncedSearch,
    departmentId: filters.department,
    teamId: filters.team,
    designationId: filters.designation,
    status: filters.statusFilter,
    joiningFrom: filters.joiningFrom,
    joiningTo: filters.joiningTo,
    page: 1,
    pageSize: DIRECTORY_FETCH_SIZE,
  });

  const { data: departments = [] } = useOrganizationDepartments();
  const { data: designations = [] } = useOrganizationDesignations();

  const mappedEmployees = useMemo(() => {
    const raw = directoryData as unknown;
    let rows: EmployeeDirectoryItem[] = [];
    if (Array.isArray(raw)) {
      rows = raw as EmployeeDirectoryItem[];
    } else if (raw && typeof raw === "object") {
      const candidate = (raw as { results?: unknown }).results;
      if (Array.isArray(candidate)) rows = candidate as EmployeeDirectoryItem[];
    }
    return rows.map(toDirectoryEmployee);
  }, [directoryData]);

  const totalFromApi =
    directoryData && typeof directoryData === "object" && "count" in directoryData
      ? Number((directoryData as { count?: number }).count) || mappedEmployees.length
      : mappedEmployees.length;

  useEffect(() => {
    if (mappedEmployees.length) {
      dispatch(setAdminEmployees(mappedEmployees));
    }
  }, [dispatch, mappedEmployees]);

  useEffect(() => {
    const params = new URLSearchParams();
    if (debouncedSearch) params.set("search", debouncedSearch);
    if (filters.department) params.set("department", filters.department);
    if (filters.team) params.set("team", filters.team);
    if (filters.designation) params.set("designation", filters.designation);
    if (filters.statusFilter && filters.statusFilter !== "active") params.set("status", filters.statusFilter);
    if (filters.joiningFrom) params.set("joiningFrom", filters.joiningFrom);
    if (filters.joiningTo) params.set("joiningTo", filters.joiningTo);
    if (page > 1) params.set("page", String(page));
    if (params.toString() !== searchParams.toString()) {
      setSearchParams(params, { replace: true });
    }
  }, [debouncedSearch, filters, page, searchParams, setSearchParams]);

  const updateFilter = (key: keyof DirectoryFilters, value: string) => {
    setPage(1);
    setFilters((prev) => {
      const next = { ...prev, [key]: normalizeDateValue(value) || value };
      if (key === "joiningFrom" && next.joiningTo && next.joiningFrom > next.joiningTo) {
        next.joiningTo = "";
      }
      if (key === "joiningTo" && next.joiningFrom && next.joiningTo < next.joiningFrom) {
        next.joiningFrom = "";
      }
      return next;
    });
  };

  const handleSearchChange = useCallback((value: string) => {
    setSearchInput(value);
    setPage(1);
  }, []);

  const filtered = useMemo(
    () =>
      mappedEmployees.filter((emp) => {
        const s = normalizeText(debouncedSearch);

        if (filters.statusFilter === "inactive_resigned") {
          if (!(emp.status === "Inactive" || (emp as Employee & { status?: string }).status === "Resigned")) {
            return false;
          }
        } else if (emp.status !== "Active") {
          return false;
        }

        if (s) {
          const searchable = normalizeText(
            [emp.name, emp.employeeId, emp.email, emp.designation, emp.department, emp.team].join(" "),
          );
          if (!searchable.includes(s)) return false;
        }
        if (filters.department && (emp as Employee & { departmentId?: string }).departmentId !== filters.department) {
          return false;
        }
        if (filters.team && (emp as Employee & { teamId?: string }).teamId !== filters.team) {
          return false;
        }
        if (filters.designation && (emp as Employee & { designationId?: string }).designationId !== filters.designation) {
          return false;
        }
        if (
          (filters.joiningFrom || filters.joiningTo) &&
          !isWithinDateRange(emp.joiningDate, filters.joiningFrom, filters.joiningTo)
        ) {
          return false;
        }
        return true;
      }),
    [mappedEmployees, debouncedSearch, filters],
  );

  const clearFilters = () => {
    setPage(1);
    setSearchInput("");
    setFilters({
      department: "",
      team: "",
      designation: "",
      statusFilter: "active",
      joiningFrom: "",
      joiningTo: "",
    });
  };

  const hasActiveFilters = Boolean(
    debouncedSearch ||
      filters.department ||
      filters.team ||
      filters.designation ||
      filters.statusFilter !== "active" ||
      filters.joiningFrom ||
      filters.joiningTo,
  );

  const openInformation = (emp: Employee) => {
    selectEmployee(emp.id);
    navigate(`/admin/employees/information/${emp.id}`);
  };

  const pageCount = Math.max(1, Math.ceil(filtered.length / EMPLOYEE_PAGE_SIZE));
  const clampedPage = Math.min(page, pageCount);
  const pagedEmployees = filtered.slice(
    (clampedPage - 1) * EMPLOYEE_PAGE_SIZE,
    clampedPage * EMPLOYEE_PAGE_SIZE,
  );
  const pageStart = filtered.length === 0 ? 0 : (clampedPage - 1) * EMPLOYEE_PAGE_SIZE + 1;
  const pageEnd = Math.min(clampedPage * EMPLOYEE_PAGE_SIZE, filtered.length);

  useEffect(() => {
    if (!isLoading && page !== clampedPage) setPage(clampedPage);
  }, [clampedPage, page, isLoading]);

  const resultLabel = isLoading
    ? "Loading employees..."
    : isFetching && debouncedSearch
      ? "Searching..."
      : filtered.length === 0
        ? "0 employees"
        : `Showing ${pageStart}-${pageEnd} of ${filtered.length} employees`;

  const truncatedFetch = !isLoading && totalFromApi > mappedEmployees.length;

  return (
    <div className="portal-page admin-dashboard flex h-full min-h-0 flex-col">
      <section className="shrink-0">
        <p className="dashboard-section-label">Employee Directory</p>
        <div className="dashboard-widget space-y-3">
          <div className="grid w-full grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,0.95fr)_minmax(0,0.95fr)_minmax(0,0.9fr)_minmax(0,0.7fr)_minmax(0,0.7fr)_auto] lg:items-center">
            <SearchInput
              placeholder="Search employees..."
              value={searchInput}
              onChange={(e) => handleSearchChange(e.target.value)}
              onClear={() => handleSearchChange("")}
              containerClassName="h-9 min-w-0 sm:col-span-2 lg:col-span-1"
              className="h-9 text-sm"
              autoComplete="off"
              spellCheck={false}
              aria-busy={isFetching && Boolean(debouncedSearch)}
            />

            <SelectFilter
              value={filters.department}
              onChange={(v) => updateFilter("department", v)}
              options={masterOptions(departments)}
              placeholder="All Departments"
            />
            <SelectFilter
              value={filters.designation}
              onChange={(v) => updateFilter("designation", v)}
              options={masterOptions(designations)}
              placeholder="All Designations"
            />

            <div className="relative min-w-0 shrink-0 group">
              <select
                value={filters.statusFilter}
                onChange={(e) => updateFilter("statusFilter", e.target.value)}
                className={`flat-input h-9 w-full min-w-0 appearance-none pl-3 pr-8 text-sm cursor-pointer font-medium transition-colors ${
                  filters.statusFilter !== "active"
                    ? "border border-foreground/30 bg-secondary text-foreground"
                    : "hover:border-border/80 focus:border-foreground/50"
                }`}
              >
                <option value="active">Active Employees</option>
                <option value="inactive_resigned">Inactive / Resigned</option>
              </select>
              <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            </div>

            <input
              type="date"
              value={filters.joiningFrom}
              onChange={(e) => updateFilter("joiningFrom", e.target.value)}
              className="flat-input h-9 w-full min-w-0 px-2 text-xs"
              title="Joining from"
            />
            <input
              type="date"
              value={filters.joiningTo}
              onChange={(e) => updateFilter("joiningTo", e.target.value)}
              className="flat-input h-9 w-full min-w-0 px-2 text-xs"
              title="Joining to"
            />

            {hasActiveFilters ? (
              <button
                type="button"
                onClick={clearFilters}
                className="flex h-9 shrink-0 items-center gap-1.5 rounded-md border border-border bg-card px-2.5 text-xs font-medium text-muted-foreground hover:bg-secondary hover:text-foreground"
                title="Clear all filters"
              >
                <X className="h-3.5 w-3.5" />
                Clear
              </button>
            ) : (
              <div className="hidden lg:block" />
            )}
          </div>
        </div>
      </section>

      <section className="flex min-h-0 flex-1 flex-col overflow-hidden">
        <div className="mb-2 flex shrink-0 items-center justify-between gap-2">
          <p className="dashboard-section-label mb-0">{resultLabel}</p>
          {hasActiveFilters ? (
            <span className="rounded bg-primary/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-primary">
              Filters active
            </span>
          ) : null}
        </div>

        {truncatedFetch ? (
          <p className="mb-2 text-xs text-amber-700">
            Showing first {mappedEmployees.length} of {totalFromApi} records from the server. Refine filters to narrow results.
          </p>
        ) : null}

        {isLoading ? (
          <div className="admin-loading-state dashboard-widget">Loading employees...</div>
        ) : isError ? (
          <div className="flex h-48 flex-col items-center justify-center rounded-lg border border-dashed border-border bg-secondary/20">
            <Users className="mb-3 h-8 w-8 text-muted-foreground/60" />
            <p className="text-sm font-medium text-muted-foreground">Could not load employees</p>
            <p className="mt-1 max-w-md text-center text-xs text-muted-foreground">
              Check that the API is running and reachable.
            </p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex h-48 flex-col items-center justify-center rounded-lg border border-dashed border-border bg-secondary/20">
            <Users className="mb-3 h-8 w-8 text-muted-foreground/60" />
            <p className="text-sm font-medium text-muted-foreground">No employees found</p>
            {hasActiveFilters ? (
              <button
                type="button"
                onClick={clearFilters}
                className="mt-3 text-xs font-medium text-primary hover:underline"
              >
                Clear filters
              </button>
            ) : null}
          </div>
        ) : (
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-lg border border-border bg-card shadow-sm">
            <div className="employees-directory-table-scroll min-h-0 flex-1 overflow-y-auto overflow-x-auto">
              <table className="w-full min-w-[1510px] table-fixed border-collapse text-left">
                <colgroup>
                  {TABLE_COLS.map((col) => (
                    <col key={col.key} style={{ width: col.width }} />
                  ))}
                </colgroup>
                <thead className="sticky top-0 z-10">
                  <tr className="border-b border-border bg-muted shadow-[0_1px_0_0_hsl(var(--border))]">
                    {TABLE_COLS.map((col) => (
                      <th
                        key={col.key}
                        className="border-r border-border/60 px-4 py-3 text-left text-[11px] font-bold uppercase tracking-wider text-foreground last:border-r-0"
                      >
                        {col.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {pagedEmployees.map((emp, index) => {
                    const rowNumber = pageStart + index;
                    return (
                      <tr
                        key={emp.id}
                        onClick={() => openInformation(emp)}
                        className={`group h-[58px] cursor-pointer border-b border-border/50 transition-colors duration-150 last:border-b-0 hover:bg-primary/[0.055] hover:shadow-[inset_3px_0_0_0_hsl(var(--primary))] ${
                          index % 2 === 0 ? "bg-card" : "bg-muted/25"
                        }`}
                      >
                        <td className="border-r border-border/35 px-4 py-2.5 align-middle">
                          <span className="text-xs font-semibold tabular-nums text-muted-foreground">
                            {rowNumber}
                          </span>
                        </td>
                        <td className="border-r border-border/35 px-4 py-2.5 align-middle">
                          <div className="flex min-w-0 items-center gap-3">
                            <EmployeeAvatar employee={emp} />
                            <div className="min-w-0">
                              <p
                                className="truncate text-sm font-bold text-foreground transition-colors group-hover:text-primary"
                                title={emp.name}
                              >
                                {emp.name}
                              </p>
                              <p className="truncate font-mono text-[11px] tracking-tight text-muted-foreground">
                                {emp.employeeId}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="border-r border-border/35 px-4 py-2.5 align-middle">
                          <p className="truncate text-sm text-foreground" title={emp.department}>
                            {emp.department || "-"}
                          </p>
                          {emp.team ? (
                            <p className="truncate text-xs text-muted-foreground" title={emp.team}>
                              {emp.team}
                            </p>
                          ) : null}
                        </td>
                        <td className="border-r border-border/35 px-4 py-2.5 align-middle">
                          <p className="truncate text-sm text-foreground" title={emp.designation}>
                            {emp.designation || "-"}
                          </p>
                        </td>
                        <td className="border-r border-border/35 px-4 py-2.5 align-middle">
                          <p className="truncate text-sm text-muted-foreground" title={emp.email}>
                            {emp.email || "-"}
                          </p>
                        </td>
                        <td className="border-r border-border/35 px-4 py-2.5 align-middle">
                          <p className="truncate text-sm tabular-nums text-muted-foreground">
                            {emp.phone || "-"}
                          </p>
                        </td>
                        <td className="border-r border-border/35 px-4 py-2.5 align-middle">
                          <p className="text-sm tabular-nums text-muted-foreground whitespace-nowrap">
                            {formatJoiningDate(emp.joiningDate)}
                          </p>
                        </td>
                        <td className="border-r border-border/35 px-4 py-2.5 align-middle">
                          <StatusBadge status={emp.status} />
                        </td>
                        <td className="px-3 py-2.5 align-middle text-right">
                          <ChevronRight
                            className="ml-auto h-4 w-4 text-muted-foreground/35 transition-all group-hover:translate-x-0.5 group-hover:text-primary"
                            aria-hidden
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {!isLoading && !isError && filtered.length > 0 ? (
          <div className="mt-3 flex shrink-0 flex-col gap-3 border-t border-border pt-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs font-medium text-muted-foreground">
              Page {clampedPage} of {pageCount} - {EMPLOYEE_PAGE_SIZE} records
            </p>
            <Pagination className="mx-0 justify-end">
              <PaginationContent>
                <PaginationItem>
                  <PaginationPrevious
                    href="#"
                    aria-disabled={clampedPage === 1}
                    className={clampedPage === 1 ? "pointer-events-none opacity-45" : ""}
                    onClick={(e) => {
                      e.preventDefault();
                      setPage((current) => Math.max(1, current - 1));
                    }}
                  />
                </PaginationItem>
                {visiblePageNumbers(clampedPage, pageCount).map((pageNumber) => (
                  <PaginationItem key={pageNumber}>
                    <PaginationLink
                      href="#"
                      isActive={pageNumber === clampedPage}
                      onClick={(e) => {
                        e.preventDefault();
                        setPage(pageNumber);
                      }}
                    >
                      {pageNumber}
                    </PaginationLink>
                  </PaginationItem>
                ))}
                <PaginationItem>
                  <PaginationNext
                    href="#"
                    aria-disabled={clampedPage === pageCount}
                    className={clampedPage === pageCount ? "pointer-events-none opacity-45" : ""}
                    onClick={(e) => {
                      e.preventDefault();
                      setPage((current) => Math.min(pageCount, current + 1));
                    }}
                  />
                </PaginationItem>
              </PaginationContent>
            </Pagination>
          </div>
        ) : null}
      </section>
    </div>
  );
}
