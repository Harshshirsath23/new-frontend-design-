import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import {
  useEmployeeDirectoryList,
  type EmployeeDirectoryItem,
} from "@/hooks/useEmployees";

export function employeeDisplayName(employee: EmployeeDirectoryItem): string {
  return (
    employee.full_name?.trim() ||
    `${employee.first_name ?? ""} ${employee.last_name ?? ""}`.trim() ||
    employee.employee_code ||
    employee.id
  );
}

type EmployeePickerProps = {
  value: string;
  onChange: (employeeId: string, employee: EmployeeDirectoryItem | null) => void;
  disabled?: boolean;
  placeholder?: string;
};

export function EmployeePicker({
  value,
  onChange,
  disabled = false,
  placeholder = "Search direct reports by name, employee ID, or email",
}: EmployeePickerProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");

  const { data, isFetching } = useEmployeeDirectoryList({
    search: open ? search.trim() : "",
    status: "active",
    page: 1,
    pageSize: 30,
  });

  const employees = useMemo(() => data?.results ?? [], [data]);

  const selected = useMemo(
    () => employees.find((e) => e.id === value) ?? null,
    [employees, value],
  );

  return (
    <div className="relative space-y-1">
      {value && selected ? (
        <div className="flex items-center justify-between rounded-lg border border-border bg-muted/30 px-3 py-2 text-sm">
          <div>
            <p className="font-medium">{employeeDisplayName(selected)}</p>
            <p className="text-xs text-muted-foreground font-mono">{selected.employee_code}</p>
          </div>
          {!disabled && (
            <button
              type="button"
              className="text-xs text-[#4F2D7F] hover:underline"
              onClick={() => {
                onChange("", null);
                setSearch("");
              }}
            >
              Change
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
            <input
              type="search"
              disabled={disabled}
              value={search}
              placeholder={placeholder}
              onFocus={() => setOpen(true)}
              onChange={(e) => {
                setSearch(e.target.value);
                setOpen(true);
              }}
              onBlur={() => window.setTimeout(() => setOpen(false), 150)}
              className="w-full rounded-2xl border border-border bg-background py-3 pl-12 pr-4 text-sm text-foreground placeholder:text-slate-500 disabled:opacity-50"
            />
          </div>
          {open && !disabled && (
            <div className="absolute z-50 mt-1 max-h-56 w-full overflow-y-auto rounded-lg border border-border bg-background shadow-lg">
              {isFetching ? (
                <p className="px-3 py-2 text-sm text-muted-foreground">Searching...</p>
              ) : employees.length === 0 ? (
                <p className="px-3 py-2 text-sm text-muted-foreground">No employees found</p>
              ) : (
                employees.map((employee) => (
                  <button
                    key={employee.id}
                    type="button"
                    className="w-full px-3 py-2 text-left text-sm hover:bg-muted/60"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      onChange(employee.id, employee);
                      setSearch("");
                      setOpen(false);
                    }}
                  >
                    <span className="block font-medium">{employeeDisplayName(employee)}</span>
                    <span className="block text-xs text-muted-foreground">
                      {[employee.employee_code, employee.department, employee.designation]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                  </button>
                ))
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
