import { useEffect, useMemo, useRef, useState } from "react";
import { Settings, ChevronDown, SlidersHorizontal } from "lucide-react";
import { SearchInput } from "@/app/components/ui/SearchInput";
import type { EmployeeResignation } from "../types";

export interface ResignationFilterState {
  search: string;
  department: string;
  status: string;
  designation: string;
  team: string;
  managerStatus: string;
  adminStatus: string;
  resignationDateFrom: string;
  resignationDateTo: string;
  lwdFrom: string;
  lwdTo: string;
}

const DEFAULT_FILTERS: ResignationFilterState = {
  search: "",
  department: "All Departments",
  status: "All Statuses",
  designation: "All Designations",
  team: "All Teams",
  managerStatus: "All Manager Statuses",
  adminStatus: "All Admin Statuses",
  resignationDateFrom: "",
  resignationDateTo: "",
  lwdFrom: "",
  lwdTo: "",
};

const MANAGER_VISIBLE_DEFAULTS = {
  search: true,
  department: true,
  status: true,
  designation: false,
  team: false,
  resignationDateFrom: false,
  resignationDateTo: false,
  lwdFrom: false,
  lwdTo: false,
} as const;

const SUPERADMIN_VISIBLE_DEFAULTS = {
  search: true,
  department: true,
  managerStatus: true,
  adminStatus: true,
  designation: false,
  team: false,
  resignationDateFrom: false,
  resignationDateTo: false,
  lwdFrom: false,
  lwdTo: false,
} as const;

type ManagerVisibleFilters = typeof MANAGER_VISIBLE_DEFAULTS;
type SuperAdminVisibleFilters = typeof SUPERADMIN_VISIBLE_DEFAULTS;

const MANAGER_FILTER_OPTIONS: { key: keyof ManagerVisibleFilters; label: string }[] = [
  { key: "search", label: "Search Employees" },
  { key: "department", label: "Department" },
  { key: "status", label: "Status" },
  { key: "designation", label: "Designation" },
  { key: "team", label: "Team" },
  { key: "resignationDateFrom", label: "Resignation Date From" },
  { key: "resignationDateTo", label: "Resignation Date To" },
  { key: "lwdFrom", label: "LWD From" },
  { key: "lwdTo", label: "LWD To" },
];

const SUPERADMIN_FILTER_OPTIONS: { key: keyof SuperAdminVisibleFilters; label: string }[] = [
  { key: "search", label: "Search Employees" },
  { key: "department", label: "Department" },
  { key: "managerStatus", label: "Manager Status" },
  { key: "adminStatus", label: "Admin Status" },
  { key: "designation", label: "Designation" },
  { key: "team", label: "Team" },
  { key: "resignationDateFrom", label: "Resignation Date From" },
  { key: "resignationDateTo", label: "Resignation Date To" },
  { key: "lwdFrom", label: "LWD From" },
  { key: "lwdTo", label: "LWD To" },
];

function loadVisibleFilters<T extends Record<string, boolean>>(
  storageKey: string,
  defaults: T
): T {
  const saved = localStorage.getItem(storageKey);
  if (!saved) return defaults;
  try {
    return { ...defaults, ...JSON.parse(saved) };
  } catch {
    return defaults;
  }
}

const fieldClass =
  "w-full h-9 text-xs bg-secondary border border-border rounded-lg px-2.5 text-foreground outline-none cursor-pointer focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all";

const labelClass =
  "text-[10px] font-bold text-muted-foreground uppercase tracking-wider";

export function useResignationFilters(
  records: EmployeeResignation[],
  mode: "manager" | "superadmin"
) {
  const storageKey =
    mode === "manager"
      ? "resignation_team_visible_filters_v1"
      : "resignation_superadmin_visible_filters_v1";

  const [filters, setFilters] = useState<ResignationFilterState>(DEFAULT_FILTERS);
  const [visibleFilters, setVisibleFilters] = useState<
    ManagerVisibleFilters | SuperAdminVisibleFilters
  >(() =>
    mode === "manager"
      ? loadVisibleFilters(storageKey, MANAGER_VISIBLE_DEFAULTS)
      : loadVisibleFilters(storageKey, SUPERADMIN_VISIBLE_DEFAULTS)
  );
  const [isCustomizeOpen, setIsCustomizeOpen] = useState(false);
  const customizeDropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    localStorage.setItem(storageKey, JSON.stringify(visibleFilters));
  }, [visibleFilters, storageKey]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        customizeDropdownRef.current &&
        !customizeDropdownRef.current.contains(event.target as Node)
      ) {
        setIsCustomizeOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const departments = useMemo(
    () => ["All Departments", ...Array.from(new Set(records.map((r) => r.department).filter(Boolean)))],
    [records]
  );
  const designations = useMemo(
    () => ["All Designations", ...Array.from(new Set(records.map((r) => r.designation).filter(Boolean)))],
    [records]
  );
  const teams = useMemo(
    () => [
      "All Teams",
      ...Array.from(new Set(records.map((r) => r.team).filter(Boolean) as string[])),
    ],
    [records]
  );
  const statuses = useMemo(
    () => ["All Statuses", ...Array.from(new Set(records.map((r) => r.resignationStatus)))],
    [records]
  );
  const managerStatuses = useMemo(
    () => ["All Manager Statuses", ...Array.from(new Set(records.map((r) => r.managerStatus)))],
    [records]
  );
  const adminStatuses = useMemo(
    () => ["All Admin Statuses", ...Array.from(new Set(records.map((r) => r.adminStatus)))],
    [records]
  );

  const filtered = useMemo(() => {
    return records.filter((req) => {
      if (filters.search) {
        const s = filters.search.toLowerCase();
        const matches =
          req.employeeName.toLowerCase().includes(s) ||
          req.employeeId.toLowerCase().includes(s) ||
          req.department.toLowerCase().includes(s) ||
          req.reportingManager.toLowerCase().includes(s);
        if (!matches) return false;
      }
      if (filters.department !== "All Departments" && req.department !== filters.department) {
        return false;
      }
      if (mode === "manager") {
        if (filters.status !== "All Statuses" && req.resignationStatus !== filters.status) {
          return false;
        }
      }
      if (mode === "superadmin") {
        if (
          filters.managerStatus !== "All Manager Statuses" &&
          req.managerStatus !== filters.managerStatus
        ) {
          return false;
        }
        if (
          filters.adminStatus !== "All Admin Statuses" &&
          req.adminStatus !== filters.adminStatus
        ) {
          return false;
        }
      }
      if (filters.designation !== "All Designations" && req.designation !== filters.designation) {
        return false;
      }
      if (filters.team !== "All Teams" && req.team !== filters.team) return false;
      if (
        filters.resignationDateFrom &&
        new Date(req.resignationDate) < new Date(filters.resignationDateFrom)
      ) {
        return false;
      }
      if (
        filters.resignationDateTo &&
        new Date(req.resignationDate) > new Date(filters.resignationDateTo)
      ) {
        return false;
      }
      if (filters.lwdFrom && new Date(req.requestedLastWorkingDay) < new Date(filters.lwdFrom)) {
        return false;
      }
      if (filters.lwdTo && new Date(req.requestedLastWorkingDay) > new Date(filters.lwdTo)) {
        return false;
      }
      return true;
    });
  }, [records, filters, mode]);

  const handleToggleFilterVisibility = (key: string) => {
    setVisibleFilters((prev) => ({
      ...prev,
      [key]: !prev[key as keyof typeof prev],
    }));
  };

  const clearAllFilters = () => {
    setFilters(DEFAULT_FILTERS);
  };

  const hasAnyVisibleFilter = Object.values(visibleFilters).some(Boolean);

  return {
    filters,
    setFilters,
    filtered,
    departments,
    designations,
    teams,
    statuses,
    managerStatuses,
    adminStatuses,
    visibleFilters,
    isCustomizeOpen,
    setIsCustomizeOpen,
    customizeDropdownRef,
    handleToggleFilterVisibility,
    clearAllFilters,
    hasAnyVisibleFilter,
    filterOptions: mode === "manager" ? MANAGER_FILTER_OPTIONS : SUPERADMIN_FILTER_OPTIONS,
  };
}

interface ResignationFiltersBarProps {
  mode: "manager" | "superadmin";
  filters: ResignationFilterState;
  setFilters: React.Dispatch<React.SetStateAction<ResignationFilterState>>;
  visibleFilters: ManagerVisibleFilters | SuperAdminVisibleFilters;
  isCustomizeOpen: boolean;
  setIsCustomizeOpen: (v: boolean) => void;
  customizeDropdownRef: React.RefObject<HTMLDivElement | null>;
  handleToggleFilterVisibility: (key: string) => void;
  clearAllFilters: () => void;
  hasAnyVisibleFilter: boolean;
  filterOptions: { key: string; label: string }[];
  departments: string[];
  designations: string[];
  teams: string[];
  statuses: string[];
  managerStatuses: string[];
  adminStatuses: string[];
}

export function ResignationFiltersBar({
  mode,
  filters,
  setFilters,
  visibleFilters,
  isCustomizeOpen,
  setIsCustomizeOpen,
  customizeDropdownRef,
  handleToggleFilterVisibility,
  clearAllFilters,
  hasAnyVisibleFilter,
  filterOptions,
  departments,
  designations,
  teams,
  statuses,
  managerStatuses,
  adminStatuses,
}: ResignationFiltersBarProps) {
  const vf = visibleFilters as Record<string, boolean>;

  const showPrimaryRow =
    vf.search ||
    vf.department ||
    (mode === "manager" && vf.status) ||
    (mode === "superadmin" && (vf.managerStatus || vf.adminStatus));

  const showAdvancedRow =
    vf.designation ||
    vf.team ||
    vf.resignationDateFrom ||
    vf.resignationDateTo ||
    vf.lwdFrom ||
    vf.lwdTo;

  return (
    <div className="bg-card border border-border p-5 rounded-xl shadow-sm space-y-5 relative z-20">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <span className="text-xs font-bold text-foreground flex items-center gap-2">
          <SlidersHorizontal className="w-4 h-4 text-primary" />
          Filters &amp; Query options
        </span>
        <div className="flex items-center gap-3">
          <div className="relative" ref={customizeDropdownRef}>
            <button
              type="button"
              onClick={() => setIsCustomizeOpen(!isCustomizeOpen)}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-secondary hover:bg-secondary/80 text-foreground border border-border text-xs font-semibold rounded-lg transition-colors outline-none cursor-pointer"
            >
              <Settings className="w-3.5 h-3.5 text-muted-foreground" />
              Customize Filters
              <ChevronDown
                className={`w-3.5 h-3.5 text-muted-foreground transition-transform duration-200 ${
                  isCustomizeOpen ? "rotate-180" : ""
                }`}
              />
            </button>
            {isCustomizeOpen && (
              <div className="absolute right-0 mt-2 w-64 bg-card border border-border rounded-xl shadow-xl z-50 p-4 animate-in fade-in slide-in-from-top-1 duration-150">
                <div className="flex items-center justify-between mb-3 pb-2 border-b border-border">
                  <h4 className="text-xs font-bold text-foreground">Filter Options</h4>
                  <span className="text-[10px] text-muted-foreground font-semibold">
                    Toggle to show/hide
                  </span>
                </div>
                <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                  {filterOptions.map((opt) => (
                    <label
                      key={opt.key}
                      className="flex items-center justify-between cursor-pointer group text-xs text-foreground select-none"
                    >
                      <span className="group-hover:text-primary transition-colors">
                        {opt.label}
                      </span>
                      <input
                        type="checkbox"
                        checked={Boolean(vf[opt.key])}
                        onChange={() => handleToggleFilterVisibility(opt.key)}
                        className="w-4 h-4 rounded border-border text-primary focus:ring-primary bg-secondary cursor-pointer accent-[#2B1555]"
                      />
                    </label>
                  ))}
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={clearAllFilters}
            className="text-xs font-bold text-rose-500 hover:text-rose-600 dark:text-rose-400 dark:hover:text-rose-300 transition-colors outline-none"
          >
            Clear all filters
          </button>
        </div>
      </div>

      {!hasAnyVisibleFilter && (
        <p className="text-xs text-muted-foreground text-center py-4 border border-dashed border-border rounded-lg">
          No filters visible. Use <strong className="text-foreground">Customize Filters</strong> to
          show filter fields.
        </p>
      )}

      {showPrimaryRow && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {vf.search && (
            <div className="space-y-1.5 lg:col-span-2">
              <label className={labelClass}>Search Employees</label>
              <SearchInput
                placeholder="Search employee ID, name, department..."
                value={filters.search}
                onChange={(e) => setFilters((p) => ({ ...p, search: e.target.value }))}
                containerClassName="h-9 w-full"
                className="text-xs"
              />
            </div>
          )}

          {vf.department && (
            <div className="space-y-1.5">
              <label className={labelClass}>Department</label>
              <select
                value={filters.department}
                onChange={(e) => setFilters((p) => ({ ...p, department: e.target.value }))}
                className={fieldClass}
              >
                {departments.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
          )}

          {mode === "manager" && vf.status && (
            <div className="space-y-1.5">
              <label className={labelClass}>Status</label>
              <select
                value={filters.status}
                onChange={(e) => setFilters((p) => ({ ...p, status: e.target.value }))}
                className={fieldClass}
              >
                {statuses.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          )}

          {mode === "superadmin" && vf.managerStatus && (
            <div className="space-y-1.5">
              <label className={labelClass}>Manager Status</label>
              <select
                value={filters.managerStatus}
                onChange={(e) => setFilters((p) => ({ ...p, managerStatus: e.target.value }))}
                className={fieldClass}
              >
                {managerStatuses.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          )}

          {mode === "superadmin" && vf.adminStatus && (
            <div className="space-y-1.5">
              <label className={labelClass}>Admin Status</label>
              <select
                value={filters.adminStatus}
                onChange={(e) => setFilters((p) => ({ ...p, adminStatus: e.target.value }))}
                className={fieldClass}
              >
                {adminStatuses.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      )}

      {showAdvancedRow && (
        <div className="pt-4 border-t border-border/60 space-y-3">
          <div className="flex items-center gap-1.5">
            <SlidersHorizontal className="w-3.5 h-3.5 text-primary" />
            <span className="text-[10px] font-bold text-foreground uppercase tracking-wider">
              More Filters
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {vf.designation && (
              <div className="space-y-1.5">
                <label className={labelClass}>Designation</label>
                <select
                  value={filters.designation}
                  onChange={(e) => setFilters((p) => ({ ...p, designation: e.target.value }))}
                  className={fieldClass}
                >
                  {designations.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {vf.team && (
              <div className="space-y-1.5">
                <label className={labelClass}>Team</label>
                <select
                  value={filters.team}
                  onChange={(e) => setFilters((p) => ({ ...p, team: e.target.value }))}
                  className={fieldClass}
                >
                  {teams.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {vf.resignationDateFrom && (
              <div className="space-y-1.5">
                <label className={labelClass}>Resignation Date From</label>
                <input
                  type="date"
                  value={filters.resignationDateFrom}
                  onChange={(e) =>
                    setFilters((p) => ({ ...p, resignationDateFrom: e.target.value }))
                  }
                  className={fieldClass}
                />
              </div>
            )}

            {vf.resignationDateTo && (
              <div className="space-y-1.5">
                <label className={labelClass}>Resignation Date To</label>
                <input
                  type="date"
                  value={filters.resignationDateTo}
                  onChange={(e) =>
                    setFilters((p) => ({ ...p, resignationDateTo: e.target.value }))
                  }
                  className={fieldClass}
                />
              </div>
            )}

            {vf.lwdFrom && (
              <div className="space-y-1.5">
                <label className={labelClass}>LWD From</label>
                <input
                  type="date"
                  value={filters.lwdFrom}
                  onChange={(e) => setFilters((p) => ({ ...p, lwdFrom: e.target.value }))}
                  className={fieldClass}
                />
              </div>
            )}

            {vf.lwdTo && (
              <div className="space-y-1.5">
                <label className={labelClass}>LWD To</label>
                <input
                  type="date"
                  value={filters.lwdTo}
                  onChange={(e) => setFilters((p) => ({ ...p, lwdTo: e.target.value }))}
                  className={fieldClass}
                />
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
