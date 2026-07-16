import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import {
  Background,
  Controls,
  Handle,
  Panel,
  Position,
  ReactFlow,
  ReactFlowProvider,
  useEdgesState,
  useNodesState,
  useReactFlow,
} from "@xyflow/react";
import type { Edge, Node, NodeProps } from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import * as d3 from "d3-hierarchy";
import { toPng } from "html-to-image";
import { jsPDF } from "jspdf";
import {
  ArrowLeftRight,
  ArrowUpDown,
  Calendar,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  Download,
  Filter,
  Info,
  Maximize,
  Minimize,
  MoreVertical,
  RefreshCw,
  Search,
  Trash2,
  User,
  Users,
  X,
} from "lucide-react";
import { useDispatch } from "react-redux";
import type { AppDispatch } from "@/store";
import { addNotification } from "@/store/slices/notificationSlice";
import { useAuthStore } from "@/store/authStore";
import type { Employee } from "../../../components/employees/mockData";
import { cn } from "../../../components/ui/utils";
import {
  useDirectReportees,
  useOrgChartEmployeeSearch,
  useOrgChartMutations,
  useOrgChartTree,
  useOrgChartUnassigned,
} from "@/hooks/useOrgChart";
import { downloadBlob, extractOrgChartApiError, fetchDirectReportees } from "@/app/modules/org-chart/orgChartApi";
import { useMasterList } from "@/app/modules/masters/hooks";
 
type ModalType = "top" | "mass" | "assign" | null;
type ViewMode = "vertical" | "horizontal";
 
type OrgNodeData = Record<string, unknown> & {
  employee: Employee;
  childCount: number;
  isRoot: boolean;
  isCompact: boolean;
  isHighlighted: boolean;
  isExpanded: boolean;
  canDropReportees: boolean;
  canRemoveFromTree: boolean;
  onToggle: (id: string) => void;
  onOpen: (employee: Employee) => void;
  onDropReportee: (reporteeId: string, managerId: string) => void;
  onRemoveFromTree: (employee: Employee) => void;
};
 
type OrgFlowNode = Node<OrgNodeData, "orgNode">;
 
function readDraggedEmployeeId(dataTransfer: DataTransfer): string {
  return (
    dataTransfer.getData("text/plain") ||
    dataTransfer.getData("application/x-employee-id") ||
    dataTransfer.getData("employee/id")
  ).trim();
}

function setDraggedEmployeeId(dataTransfer: DataTransfer, employeeId: string) {
  dataTransfer.setData("text/plain", employeeId);
  dataTransfer.setData("application/x-employee-id", employeeId);
  dataTransfer.effectAllowed = "move";
}

function EmployeeAvatar({ employee, size = "md" }: { employee: Employee; size?: "sm" | "md" }) {
  const sizeClass = size === "sm" ? "h-9 w-9" : "h-11 w-11";
 
  if (employee.avatar) {
    return (
      <img
        src={employee.avatar}
        alt={employee.name}
        draggable={false}
        className={cn(sizeClass, "rounded-full border border-white object-cover shadow-sm")}
      />
    );
  }
 
  return (
    <div
      className={cn(sizeClass, "flex items-center justify-center rounded-full text-xs font-semibold text-white shadow-sm")}
      style={{ backgroundColor: employee.avatarColor }}
    >
      {employee.initials}
    </div>
  );
}
 
function OrgNode({ data }: NodeProps) {
  const node = data as OrgNodeData;
  const accent = node.isRoot ? "bg-foreground" : "bg-muted-foreground";
 
  return (
    <div
      className={cn(
        "org-chart-node pointer-events-auto",
        "group relative flex cursor-pointer items-center gap-3 rounded-md border bg-card py-2 pr-8 shadow-xs transition",
        node.isCompact ? "min-h-[66px] w-[198px] pl-4" : "min-h-[78px] w-[232px] pl-5",
        node.isRoot ? "border-foreground bg-secondary" : "border-border bg-card",
        node.isHighlighted && "ring-2 ring-foreground ring-offset-2",
        "hover:-translate-y-0.5 hover:shadow-md",
      )}
      onClick={() => node.onOpen(node.employee)}
      onDragEnter={
        node.canDropReportees
          ? (event) => {
              event.preventDefault();
              event.stopPropagation();
            }
          : undefined
      }
      onDragOver={
        node.canDropReportees
          ? (event) => {
              event.preventDefault();
              event.stopPropagation();
              event.dataTransfer.dropEffect = "move";
            }
          : undefined
      }
      onDrop={
        node.canDropReportees
          ? (event) => {
              event.preventDefault();
              event.stopPropagation();
              const reporteeId = readDraggedEmployeeId(event.dataTransfer);
              if (reporteeId && !sameEmployeeId(reporteeId, node.employee.id)) {
                node.onDropReportee(reporteeId, node.employee.id);
              }
            }
          : undefined
      }
    >
      <div className={cn("absolute inset-y-0 left-0 w-2 rounded-l-md", accent)} />
      <EmployeeAvatar employee={node.employee} size={node.isCompact ? "sm" : "md"} />
 
      <div className="min-w-0 flex-1 py-0.5">
        <p className="truncate text-[13px] font-semibold text-foreground">{node.employee.name}</p>
        <p
          className="mt-1 break-words text-[11px] font-medium leading-snug text-muted-foreground"
          title={[node.employee.designation, node.employee.department].filter(Boolean).join(" • ")}
        >
          {[node.employee.designation, node.employee.department].filter(Boolean).join(" • ")}
        </p>
        <p className="mt-1 text-[11px] font-medium text-muted-foreground">Emp ID - {node.employee.employeeId}</p>
      </div>
 
      {node.canRemoveFromTree && (
        <button
          type="button"
          onPointerDown={(event) => event.stopPropagation()}
          onClick={(event) => {
            event.stopPropagation();
            node.onRemoveFromTree(node.employee);
          }}
          className="nodrag nopan nowheel absolute right-2 top-2 z-30 flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground/70 hover:bg-rose-50 hover:text-rose-600"
          title="Remove from organization chart"
        >
          <Trash2 className="h-3.5 w-3.5 pointer-events-none" />
        </button>
      )}

      {node.childCount > 0 && (
        <button
          type="button"
          onPointerDown={(event) => event.stopPropagation()}
          onClick={(event) => {
            event.stopPropagation();
            node.onToggle(node.employee.id);
          }}
          className="nodrag nopan nowheel absolute -bottom-8 left-1/2 z-30 flex h-6 min-w-6 -translate-x-1/2 items-center justify-center rounded-md border border-border bg-background px-1.5 text-[11px] font-semibold text-muted-foreground shadow-sm hover:bg-secondary"
          title={node.isExpanded ? "Collapse reportees" : "Expand reportees"}
        >
          {node.isExpanded ? node.childCount : "+"}
        </button>
      )}
 
      <Handle type="target" position={Position.Top} className="opacity-0" />
      <Handle type="source" position={Position.Bottom} className="opacity-0" />
    </div>
  );
}
 
const nodeTypes = { orgNode: OrgNode };

// Stable empty array so that query results that are `undefined` (loading/disabled)
// don't produce a brand-new `[]` on every render. A fresh `[]` each render would
// destabilize downstream memos/callbacks and drive the layout effect into an
// infinite render loop.
const EMPTY_EMPLOYEES: Employee[] = [];

function sameEmployeeId(a?: string | null, b?: string | null): boolean {
  return (a ?? "").toLowerCase() === (b ?? "").toLowerCase();
}

function getDirectReportCount(employees: Employee[], managerId: string) {
  return employees.filter((employee) => sameEmployeeId(employee.reportingManagerId, managerId)).length;
}

function getReporteeIds(employees: Employee[], managerId: string) {
  const direct = employees.filter((employee) => sameEmployeeId(employee.reportingManagerId, managerId));
  return direct.flatMap((employee) => [employee.id, ...getReporteeIds(employees, employee.id)]);
}
 
function filterVisibleEmployees(employees: Employee[], expanded: Set<string>) {
  const byId = new Map(employees.map((employee) => [employee.id, employee]));

  return employees.filter((employee) => {
    let managerId = employee.reportingManagerId;
    while (managerId) {
      const manager = [...byId.values()].find((item) => sameEmployeeId(item.id, managerId));
      if (!manager) break;
      if (![...expanded].some((id) => sameEmployeeId(id, managerId))) return false;
      managerId = manager.reportingManagerId;
    }
    return true;
  });
}

function layoutEmployees(
  allEmployees: Employee[],
  visibleEmployees: Employee[],
  viewMode: ViewMode,
  isCompact: boolean,
  highlightedId: string | null,
  expanded: Set<string>,
  canDropReportees: boolean,
  canRemoveFromTree: boolean,
  handlers: Pick<OrgNodeData, "onToggle" | "onOpen" | "onDropReportee" | "onRemoveFromTree">,
) {
  if (visibleEmployees.length === 0) {
    return { nodes: [] as OrgFlowNode[], edges: [] as Edge[] };
  }

  const virtualRootId = "virtual-root";
  const visibleIds = new Set(visibleEmployees.map((employee) => employee.id.toLowerCase()));
  const rows = [
    { id: virtualRootId, reportingManagerId: undefined as string | undefined },
    ...visibleEmployees.map((employee) => {
      const managerId = employee.reportingManagerId;
      const parentId =
        managerId && visibleIds.has(managerId.toLowerCase()) ? managerId : virtualRootId;
      return {
        ...employee,
        reportingManagerId: parentId === virtualRootId ? virtualRootId : parentId,
      };
    }),
  ];

  let root;
  try {
    root = d3
      .stratify<{ id: string; reportingManagerId?: string }>()
      .id((row) => row.id)
      .parentId((row) => row.reportingManagerId)(rows);
  } catch {
    const fallbackRows = [
      { id: virtualRootId, reportingManagerId: undefined as string | undefined },
      ...visibleEmployees.map((employee) => ({
        ...employee,
        reportingManagerId: virtualRootId,
      })),
    ];
    root = d3
      .stratify<{ id: string; reportingManagerId?: string }>()
      .id((row) => row.id)
      .parentId((row) => row.reportingManagerId)(fallbackRows);
  }
 
  const nodeWidth = isCompact ? 198 : 232;
  const nodeHeight = isCompact ? 66 : 78;
  const tree = d3.tree().nodeSize(
    viewMode === "vertical"
      ? [nodeWidth + 54, nodeHeight + 80]
      : [nodeHeight + 80, nodeWidth + 80],
  );
 
  tree(root);
 
  const nodes: OrgFlowNode[] = [];
  const edges: Edge[] = [];
 
  root.descendants().forEach((item: any) => {
    if (item.data.id === virtualRootId) return;
 
    const employee = item.data as Employee;
    const x = viewMode === "vertical" ? item.x : item.y;
    const y = viewMode === "vertical" ? item.y : item.x;
 
    nodes.push({
      id: employee.id,
      type: "orgNode",
      position: { x, y },
      data: {
        employee,
        childCount: getDirectReportCount(allEmployees, employee.id),
        isRoot: item.parent?.data.id === virtualRootId,
        isCompact,
        isHighlighted: employee.id === highlightedId,
        isExpanded: [...expanded].some((entry) => sameEmployeeId(entry, employee.id)),
        canDropReportees,
        canRemoveFromTree,
        ...handlers,
      },
    });
 
    if (item.parent?.data.id && item.parent.data.id !== virtualRootId) {
      edges.push({
        id: `${item.parent.data.id}-${employee.id}`,
        source: item.parent.data.id,
        target: employee.id,
        type: "step",
        style: { stroke: "#9CA3AF", strokeWidth: 1.2 },
      });
    }
  });
 
  return { nodes, edges };
}
 
function SearchSelect({
  employees,
  value,
  onChange,
  placeholder = "Search by Emp No / Name",
}: {
  employees: Employee[];
  value: string;
  onChange: (id: string) => void;
  placeholder?: string;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const selected = employees.find((employee) => employee.id === value);
  const filtered = useMemo(() => {
    const text = search.trim().toLowerCase();
    if (!text) return employees;
    return employees.filter(
      (employee) =>
        employee.name.toLowerCase().includes(text) ||
        employee.employeeId.toLowerCase().includes(text) ||
        employee.designation.toLowerCase().includes(text),
    );
  }, [employees, search]);

  // Some browsers keep an input's horizontal scroll position after its `value`
  // changes programmatically while unfocused. Without resetting it, selecting an
  // employee with a long name can leave the field scrolled so the start of the
  // text is hidden underneath the avatar icon, making it look like they overlap.
  useEffect(() => {
    if (!open && inputRef.current) inputRef.current.scrollLeft = 0;
  }, [open, value]);

  return (
    <div
      className="relative"
      onBlur={(event) => {
        const nextFocus = event.relatedTarget;
        if (!(nextFocus instanceof HTMLElement) || !event.currentTarget.contains(nextFocus)) setOpen(false);
      }}
    >
      <div className="flex h-12 w-full items-center gap-2 rounded-full border border-border bg-background pl-2 pr-4 transition focus-within:border-foreground focus-within:ring-2 focus-within:ring-foreground/10">
        <User className="h-8 w-8 shrink-0 rounded-full bg-secondary p-2 text-muted-foreground" />
        <input
          ref={inputRef}
          value={open ? search : selected ? `${selected.name} (${selected.employeeId})` : ""}
          onChange={(event) => {
            setSearch(event.target.value);
            setOpen(true);
          }}
          onFocus={() => {
            setSearch("");
            setOpen(true);
          }}
          readOnly={!open}
          placeholder={placeholder}
          className="min-w-0 flex-1 cursor-pointer appearance-none truncate bg-transparent text-sm font-medium text-muted-foreground outline-none"
        />
        <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
      </div>

      {open && (
        <div className="absolute left-0 right-0 top-[54px] z-50 overflow-hidden rounded-md border border-border bg-card shadow-lg">
          <div className="border-b border-border bg-secondary px-4 py-2 text-xs font-semibold text-muted-foreground">
            {placeholder}
          </div>
          <div className="max-h-56 overflow-y-auto p-1">
            {filtered.map((employee) => (
              <button
                key={employee.id}
                type="button"
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => {
                  onChange(employee.id);
                  setSearch("");
                  setOpen(false);
                }}
                className={cn(
                  "flex w-full items-center gap-3 rounded px-3 py-2 text-left hover:bg-secondary",
                  value === employee.id && "bg-secondary",
                )}
              >
                <EmployeeAvatar employee={employee} size="sm" />
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold text-foreground">{employee.name}</span>
                  <span className="block truncate text-xs text-muted-foreground">Emp ID - {employee.employeeId}</span>
                </span>
              </button>
            ))}
            {!filtered.length && (
              <div className="px-4 py-6 text-center text-sm font-medium text-muted-foreground">
                No employees found.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
 
function MultiSearchSelect({
  employees,
  value,
  onChange,
  placeholder = "Search by Emp No / Name",
}: {
  employees: Employee[];
  value: string[];
  onChange: (ids: string[]) => void;
  placeholder?: string;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const selectedEmployees = useMemo(
    () => value.map((id) => employees.find((employee) => employee.id === id)).filter((item): item is Employee => Boolean(item)),
    [employees, value],
  );
  const filtered = useMemo(() => {
    const text = search.trim().toLowerCase();
    if (!text) return employees;
    return employees.filter(
      (employee) =>
        employee.name.toLowerCase().includes(text) ||
        employee.employeeId.toLowerCase().includes(text) ||
        employee.designation.toLowerCase().includes(text),
    );
  }, [employees, search]);

  const toggleEmployee = (id: string) => {
    onChange(value.includes(id) ? value.filter((existing) => existing !== id) : [...value, id]);
  };

  return (
    <div
      className="relative"
      onBlur={(event) => {
        const nextFocus = event.relatedTarget;
        if (!(nextFocus instanceof HTMLElement) || !event.currentTarget.contains(nextFocus)) setOpen(false);
      }}
    >
      {/* Icon and text are kept on separate flex items (instead of overlaying an
          absolutely-positioned icon on top of the text field) so growing/wrapping
          content can never render underneath and overlap the icon. */}
      <div
        className="flex min-h-12 w-full flex-wrap items-center gap-1.5 rounded-2xl border border-border bg-background px-3 py-1.5 text-sm font-medium text-muted-foreground transition focus-within:border-foreground focus-within:ring-2 focus-within:ring-foreground/10"
        onClick={() => setOpen(true)}
      >
        {selectedEmployees.map((employee) => (
          <span
            key={employee.id}
            className="flex max-w-full items-center gap-1 rounded-full bg-secondary py-1 pl-2 pr-1.5 text-xs font-semibold text-foreground"
          >
            <span className="truncate">{employee.name}</span>
            <button
              type="button"
              onMouseDown={(event) => event.preventDefault()}
              onClick={(event) => {
                event.stopPropagation();
                toggleEmployee(employee.id);
              }}
              className="shrink-0 rounded-full p-0.5 text-muted-foreground hover:bg-border hover:text-foreground"
            >
              <X className="h-3 w-3" />
            </button>
          </span>
        ))}
        <div className="flex min-w-[140px] flex-1 items-center gap-2">
          <input
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setOpen(true);
            }}
            onFocus={() => setOpen(true)}
            placeholder={selectedEmployees.length ? "" : placeholder}
            className="w-full min-w-0 appearance-none bg-transparent text-sm font-medium text-foreground outline-none placeholder:text-muted-foreground"
          />
          <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
        </div>
      </div>

      {open && (
        <div className="absolute left-0 right-0 top-[calc(100%+6px)] z-50 overflow-hidden rounded-md border border-border bg-card shadow-lg">
          <div className="border-b border-border bg-secondary px-4 py-2 text-xs font-semibold text-muted-foreground">
            {placeholder}
          </div>
          <div className="max-h-56 overflow-y-auto p-1">
            {filtered.map((employee) => {
              const checked = value.includes(employee.id);
              return (
                <button
                  key={employee.id}
                  type="button"
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => toggleEmployee(employee.id)}
                  className={cn(
                    "flex w-full items-center gap-3 rounded px-3 py-2 text-left hover:bg-secondary",
                    checked && "bg-secondary",
                  )}
                >
                  <EmployeeAvatar employee={employee} size="sm" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-foreground">{employee.name}</span>
                    <span className="block truncate text-xs text-muted-foreground">Emp ID - {employee.employeeId}</span>
                  </span>
                  {checked && <Check className="h-4 w-4 shrink-0 text-foreground" />}
                </button>
              );
            })}
            {!filtered.length && (
              <div className="px-4 py-6 text-center text-sm font-medium text-muted-foreground">
                No employees found.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function OptionSearchSelect({
  options,
  value,
  onChange,
  icon,
  prefix,
  className,
}: {
  options: string[];
  value: string;
  onChange: (value: string) => void;
  icon?: ReactNode;
  prefix?: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const filtered = useMemo(() => {
    const text = search.trim().toLowerCase();
    if (!text) return options;
    return options.filter((option) => option.toLowerCase().includes(text));
  }, [options, search]);
 
  return (
    <div
      className={cn(
        "relative flex h-10 w-[280px] max-w-full items-center gap-2 rounded-md border border-border bg-background px-3 text-sm font-medium text-foreground",
        open && "border-foreground ring-2 ring-foreground/10",
        className,
      )}
      onBlur={(event) => {
        const nextFocus = event.relatedTarget;
        if (!(nextFocus instanceof HTMLElement) || !event.currentTarget.contains(nextFocus)) setOpen(false);
      }}
    >
      {icon && <span className="flex h-5 w-5 shrink-0 items-center justify-center text-muted-foreground">{icon}</span>}
      {prefix && !open && <span className="mr-1 shrink-0 text-muted-foreground">{prefix}</span>}
      <input
        value={open ? search : value}
        onChange={(event) => {
          setSearch(event.target.value);
          setOpen(true);
        }}
        onFocus={() => {
          setSearch("");
          setOpen(true);
        }}
        className="min-w-0 flex-1 truncate bg-transparent pr-6 outline-none placeholder:text-muted-foreground"
        placeholder="Search"
      />
      <ChevronDown className="pointer-events-none absolute right-3 h-4 w-4 text-muted-foreground" />
 
      {open && (
        <div className="absolute left-0 top-11 z-50 w-full min-w-[280px] overflow-hidden rounded-md border border-border bg-card shadow-lg">
          <div className="border-b border-border bg-secondary px-3 py-2 text-xs font-semibold text-muted-foreground">
            Search
          </div>
          <div className="max-h-56 overflow-y-auto p-1">
            {filtered.map((option) => (
              <button
                key={option}
                type="button"
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => {
                  onChange(option);
                  setSearch("");
                  setOpen(false);
                }}
                className={cn(
                  "block w-full rounded px-3 py-2 text-left text-sm hover:bg-secondary",
                  value === option && "bg-secondary font-semibold",
                )}
              >
                {option}
              </button>
            ))}
            {!filtered.length && (
              <div className="px-3 py-4 text-center text-sm font-medium text-muted-foreground">
                No options found.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
 
function PayrollMonthSelect({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [startYear, setStartYear] = useState(2024);
  const months = useMemo(() => {
    const names = ["Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec", "Jan", "Feb", "Mar"];
    return names.map((month, index) => {
      const year = index < 9 ? startYear : startYear + 1;
      return `${month}'${String(year).slice(-2)}`;
    });
  }, [startYear]);
 
  return (
    <div
      className="relative"
      onBlur={(event) => {
        const nextFocus = event.relatedTarget;
        if (!(nextFocus instanceof HTMLElement) || !event.currentTarget.contains(nextFocus)) setOpen(false);
      }}
    >
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className={cn(
          "flex h-10 w-[256px] items-center gap-2 rounded-md border border-border px-4 text-sm font-medium",
          open ? "border-foreground ring-2 ring-foreground/10" : "text-muted-foreground hover:bg-secondary",
        )}
      >
        <Calendar className="h-4 w-4 text-muted-foreground" />
        <span className="text-muted-foreground">Payroll Month:</span>
        <span className="font-semibold text-foreground">{value}</span>
        <ChevronDown className={cn("ml-auto h-4 w-4 text-muted-foreground transition-transform", open && "rotate-180")} />
      </button>
 
      {open && (
        <div className="absolute right-0 top-12 z-50 w-[278px] rounded-md border border-border bg-card p-3 shadow-lg">
          <div className="mb-3 flex items-center justify-between">
            <button
              type="button"
              className="flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground hover:bg-secondary"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => setStartYear((year) => year - 1)}
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <p className="text-lg font-medium text-foreground">
              {startYear} - {startYear + 1}
            </p>
            <button
              type="button"
              className="flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground hover:bg-secondary"
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => setStartYear((year) => year + 1)}
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
 
          <div className="grid grid-cols-3 gap-2">
            {months.map((month) => (
              <button
                key={month}
                type="button"
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => {
                  onChange(month);
                  setOpen(false);
                }}
                className={cn(
                  "h-10 rounded-md text-sm font-medium text-muted-foreground hover:bg-secondary hover:text-foreground",
                  value === month && "bg-secondary text-foreground",
                )}
              >
                {month}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
 
function OrgModal({
  type,
  employees,
  unassigned,
  reportees,
  reporteesLoading,
  selectedReporteeIds,
  onToggleReportee,
  onToggleAllReportees,
  values,
  onChange,
  onClose,
  onSave,
  isSaving = false,
}: {
  type: ModalType;
  employees: Employee[];
  unassigned: Employee[];
  reportees: Employee[];
  reporteesLoading?: boolean;
  selectedReporteeIds: Set<string>;
  onToggleReportee: (id: string) => void;
  onToggleAllReportees: (selectAll: boolean) => void;
  values: { managerId: string; reporteeIds: string[]; transferFromId: string; transferToId: string };
  onChange: (next: Partial<{ managerId: string; reporteeIds: string[]; transferFromId: string; transferToId: string }>) => void;
  onClose: () => void;
  onSave: () => void;
  isSaving?: boolean;
}) {
  if (!type) return null;

  const title = type === "top" ? "Set Top Level Manager" : type === "mass" ? "Mass Transfer" : "Assign Manager";
  const saveDisabled =
    isSaving ||
    (type === "mass" &&
      (!values.transferFromId || !values.transferToId || selectedReporteeIds.size === 0 || reporteesLoading)) ||
    (type === "assign" && (values.reporteeIds.length === 0 || !values.managerId));
 
  return (
    <div
      className="absolute inset-0 z-40 flex items-start justify-center bg-black/10 pt-20"
      role="presentation"
      onClick={onClose}
    >
      <div
        className={cn(
          "rounded-lg border border-border bg-card shadow-2xl",
          type === "mass" ? "w-[480px]" : "w-[420px]"
        )}
        role="dialog"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex h-12 items-center justify-between border-b border-border px-4">
          <h3 className="text-base font-semibold text-foreground">{title}</h3>
          <button className="rounded-full p-1 text-muted-foreground hover:bg-secondary" onClick={onClose}>
            <X className="h-5 w-5" />
          </button>
        </div>
 
        <div className="space-y-6 p-4">
          {type === "top" && (
            <div className="space-y-3">
              <p className="text-xs font-semibold text-muted-foreground">Select Manager</p>
              <SearchSelect employees={employees} value={values.managerId} onChange={(managerId) => onChange({ managerId })} />
            </div>
          )}
 
          {type === "assign" && (
            <>
              <div className="space-y-3">
                <p className="text-xs font-semibold text-muted-foreground">
                  Select Reportee{values.reporteeIds.length > 0 && ` (${values.reporteeIds.length})`}
                </p>
                <MultiSearchSelect
                  employees={unassigned.length ? unassigned : employees}
                  value={values.reporteeIds}
                  onChange={(reporteeIds) => onChange({ reporteeIds })}
                />
              </div>
              <div className="space-y-3">
                <p className="text-xs font-semibold text-muted-foreground">Select Manager</p>
                <SearchSelect
                  employees={employees.filter(
                    (employee) =>
                      !values.reporteeIds.includes(employee.id) &&
                      !values.reporteeIds.some((reporteeId) =>
                        getReporteeIds(employees, reporteeId).includes(employee.id),
                      ),
                  )}
                  value={values.managerId}
                  onChange={(managerId) => onChange({ managerId })}
                />
              </div>
            </>
          )}
 
          {type === "mass" && (
            <>
              <div className="space-y-3">
                <p className="text-xs font-semibold text-muted-foreground">Transfer From</p>
                <SearchSelect
                  employees={employees}
                  value={values.transferFromId}
                  onChange={(transferFromId) => onChange({ transferFromId, transferToId: "" })}
                />
              </div>
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-medium text-muted-foreground">
                    All Reportees {reportees.length > 0 && `(${selectedReporteeIds.size}/${reportees.length})`}
                  </p>
                  {reportees.length > 0 && (
                    <button
                      type="button"
                      className="text-xs font-semibold text-foreground hover:underline"
                      onClick={() =>
                        onToggleAllReportees(selectedReporteeIds.size !== reportees.length)
                      }
                    >
                      {selectedReporteeIds.size === reportees.length ? "Deselect all" : "Select all"}
                    </button>
                  )}
                </div>
                <div className="flex h-[292px] flex-col rounded-sm border border-border bg-background text-center">
                  {reporteesLoading ? (
                    <div className="flex flex-1 flex-col items-center justify-center gap-2 text-muted-foreground">
                      <RefreshCw className="h-6 w-6 animate-spin" />
                      <p className="text-sm font-medium">Loading reportees…</p>
                    </div>
                  ) : reportees.length ? (
                    <div className="w-full divide-y divide-border overflow-auto text-left">
                      {reportees.map((employee) => {
                        const checked = selectedReporteeIds.has(employee.id);
                        return (
                          <label
                            key={employee.id}
                            className="flex cursor-pointer items-center gap-3 px-4 py-3 hover:bg-secondary/50"
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => onToggleReportee(employee.id)}
                              className="h-4 w-4 rounded border-border"
                            />
                            <EmployeeAvatar employee={employee} size="sm" />
                            <div className="min-w-0 flex-1 text-left">
                              <p className="text-sm font-semibold text-foreground">{employee.name}</p>
                              <p className="text-xs text-muted-foreground">{employee.employeeId}</p>
                            </div>
                          </label>
                        );
                      })}
                    </div>
                  ) : values.transferFromId ? (
                    <div className="flex flex-1 flex-col items-center justify-center px-4">
                      <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-xl border border-dashed border-border bg-secondary">
                        <CircleAlert className="h-8 w-8 text-muted-foreground" />
                      </div>
                      <p className="text-sm font-semibold text-foreground">No direct reportees</p>
                      <p className="mt-2 max-w-[320px] text-xs font-medium leading-5 text-muted-foreground">
                        This manager has no employees reporting directly to them.
                      </p>
                    </div>
                  ) : (
                    <div className="flex flex-1 flex-col items-center justify-center px-4">
                      <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-xl border border-dashed border-border bg-secondary">
                        <CircleAlert className="h-8 w-8 text-muted-foreground" />
                      </div>
                      <p className="text-sm font-semibold text-foreground">Nothing to show!</p>
                      <p className="mt-2 max-w-[320px] text-xs font-medium leading-5 text-muted-foreground">
                        All reportee(s) will show up here once you select the manager.
                      </p>
                    </div>
                  )}
                </div>
              </div>
              <div className="space-y-3">
                <p className="text-xs font-semibold text-muted-foreground">Transfer To</p>
                <SearchSelect
                  employees={employees.filter(
                    (employee) =>
                      employee.id !== values.transferFromId &&
                      !getReporteeIds(employees, values.transferFromId).includes(employee.id),
                  )}
                  value={values.transferToId}
                  onChange={(transferToId) => onChange({ transferToId })}
                />
              </div>
            </>
          )}
        </div>
 
        <div className="flex justify-end gap-4 px-4 pb-6">
          <button className="h-8 rounded-md border border-border px-5 text-sm font-medium text-foreground hover:bg-secondary" onClick={onClose}>
            Cancel
          </button>
          <button
            className="h-8 rounded-md bg-foreground px-5 text-sm font-semibold text-primary-foreground hover:bg-foreground/90 disabled:opacity-60"
            onClick={() => void onSave()}
            disabled={saveDisabled}
          >
            {isSaving ? "Saving…" : "Save"}
          </button>
        </div>
      </div>
    </div>
  );
}
 
type OrganizationChartPageProps = {
  mode?: "admin" | "manager";
  managerId?: string | null;
};

export function OrganizationChartPage({ mode = "admin", managerId }: OrganizationChartPageProps = {}) {
  const isEditable = mode === "admin";
  const isManagerView = mode === "manager";
  const canRemoveFromTree = isEditable || isManagerView;
  const dispatch = useDispatch<AppDispatch>();
  const refreshPermissions = useAuthStore((state) => state.refreshPermissions);
  const { fitView, zoomIn, zoomOut, setCenter } = useReactFlow();
  const [nodes, setNodes, onNodesChange] = useNodesState<OrgFlowNode>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>([]);
  const [query, setQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [department, setDepartment] = useState("All");
  const [payrollMonth, setPayrollMonth] = useState("Apr'25");
  const [unassignedQuery, setUnassignedQuery] = useState("");
  const [viewMode, setViewMode] = useState<ViewMode>("vertical");
  const [isCompact, setIsCompact] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [modal, setModal] = useState<ModalType>(null);
  const [pendingRemoveEmployee, setPendingRemoveEmployee] = useState<Employee | null>(null);
  const [highlightedId, setHighlightedId] = useState<string | null>(null);
  const [form, setForm] = useState<{
    managerId: string;
    reporteeIds: string[];
    transferFromId: string;
    transferToId: string;
  }>({
    managerId: "",
    reporteeIds: [],
    transferFromId: "",
    transferToId: "",
  });
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set());
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [selectedReporteeIds, setSelectedReporteeIds] = useState<Set<string>>(new Set());
  const [isRemoving, setIsRemoving] = useState(false);
  const expandedInitialized = useRef(false);

  const {
    data: treeData,
    isLoading: treeLoading,
    isError: treeError,
    refetch: refetchTree,
  } = useOrgChartTree(department, managerId ?? undefined);

  const {
    data: unassignedData,
    isLoading: unassignedLoading,
    refetch: refetchUnassigned,
  } = useOrgChartUnassigned(unassignedQuery, isEditable);
  const unassigned = unassignedData ?? EMPTY_EMPLOYEES;

  const { data: modalEmployeesData } = useOrgChartEmployeeSearch(
    undefined,
    department,
    isEditable && modal !== null,
  );
  const modalEmployees = modalEmployeesData ?? EMPTY_EMPLOYEES;

  const { data: transferReporteesData, isLoading: reporteesLoading } = useDirectReportees(
    form.transferFromId,
    isEditable && modal === "mass",
  );
  const transferReportees = transferReporteesData ?? EMPTY_EMPLOYEES;

  const { data: departmentMasterData } = useMasterList(
    "Department",
    { is_active: "true", page_size: 1000 },
    true,
  );
  const departmentMasterRecords = departmentMasterData?.results;

  useEffect(() => {
    if (modal !== "mass" || !form.transferFromId) {
      // Avoid creating a fresh empty Set on every render (would loop re-renders).
      setSelectedReporteeIds((prev) => (prev.size ? new Set() : prev));
      return;
    }
    setSelectedReporteeIds(new Set(transferReportees.map((employee) => employee.id)));
  }, [modal, form.transferFromId, transferReportees]);

  const {
    assignManagerMutation,
    setTopLevelMutation,
    massTransferMutation,
    removeManagerReporteeMutation,
    exportMutation,
    invalidate,
  } = useOrgChartMutations();

  // React Query returns a new mutation object reference on every render, but the
  // `mutateAsync` function itself is stable. Depending on the stable function (not
  // the object) keeps callbacks/effects from re-running every render, which was
  // causing an infinite render loop in the layout effect below.
  const assignManager = assignManagerMutation.mutateAsync;

  const employees = treeData?.employees ?? EMPTY_EMPLOYEES;
  const isSaving =
    assignManagerMutation.isPending ||
    setTopLevelMutation.isPending ||
    massTransferMutation.isPending;

  useEffect(() => {
    if (!employees.length) return;
    setExpanded((prev) => {
      if (!expandedInitialized.current) {
        expandedInitialized.current = true;
        // Expand only the top-level managers by default. Expanding the whole tree
        // up-front renders every node at once, which freezes the canvas (and the
        // surrounding tabs) for large organizations. Deeper levels expand on demand.
        const inTree = new Set(employees.map((employee) => employee.id.toLowerCase()));
        const roots = employees.filter((employee) => {
          const managerId = employee.reportingManagerId;
          return !managerId || !inTree.has(managerId.toLowerCase());
        });
        return new Set(roots.map((employee) => employee.id));
      }
      // On subsequent data updates, keep the user's expanded state and only drop
      // employees that no longer exist (don't force-expand newly added nodes).
      const next = new Set(prev);
      for (const id of [...next]) {
        if (!employees.some((employee) => sameEmployeeId(employee.id, id))) {
          next.delete(id);
        }
      }
      return next;
    });
  }, [employees]);

  useEffect(() => {
    expandedInitialized.current = false;
  }, [department]);
 
  const chartEmployees = useMemo(() => employees, [employees]);
  const allEmployees = useMemo(() => {
    const byId = new Map<string, Employee>();
    [...employees, ...unassigned, ...modalEmployees].forEach((employee) => {
      byId.set(employee.id, employee);
    });
    return Array.from(byId.values());
  }, [employees, unassigned, modalEmployees]);

  // Sourced from the Department master list (same data as the Add Employee form)
  // so every configured department is selectable, not just ones with employees
  // currently loaded into the chart/unassigned lists.
  const departments = useMemo(() => {
    const values = new Set<string>();
    (departmentMasterRecords ?? []).forEach((record) => {
      const name = (record.label ?? record.name ?? "").toString().trim();
      if (name) values.add(name);
    });
    if (!values.size) {
      chartEmployees.forEach((employee) => {
        const name = employee.department.trim();
        if (name) values.add(name);
      });
    }
    return ["All", ...Array.from(values).sort((a, b) => a.localeCompare(b))];
  }, [chartEmployees, departmentMasterRecords]);
 
  const filteredUnassigned = useMemo(() => {
    const text = unassignedQuery.trim().toLowerCase();
    if (!text) return unassigned;
    return unassigned.filter(
      (employee) =>
        employee.name.toLowerCase().includes(text) ||
        employee.employeeId.toLowerCase().includes(text) ||
        employee.designation.toLowerCase().includes(text) ||
        employee.department.toLowerCase().includes(text),
    );
  }, [unassigned, unassignedQuery]);
 
  const searchedEmployee = useMemo(() => {
    const text = query.trim().toLowerCase();
    if (!text) return null;
    return chartEmployees.find(
      (employee) =>
        employee.name.toLowerCase().includes(text) ||
        employee.employeeId.toLowerCase().includes(text) ||
        employee.designation.toLowerCase().includes(text),
    );
  }, [chartEmployees, query]);
 
  const searchResults = useMemo(() => {
    const text = query.trim().toLowerCase();
    if (!text) return [];
    return chartEmployees
      .filter(
        (employee) =>
          employee.name.toLowerCase().includes(text) ||
          employee.employeeId.toLowerCase().includes(text) ||
          employee.designation.toLowerCase().includes(text) ||
          employee.department.toLowerCase().includes(text),
      )
      .slice(0, 8);
  }, [chartEmployees, query]);
 
  const filteredEmployees = useMemo(() => {
    const text = query.trim().toLowerCase();
    if (!text) return chartEmployees;

    const matchedIds = new Set<string>();

    chartEmployees.forEach((employee) => {
      const matchesSearch =
        employee.name.toLowerCase().includes(text) ||
        employee.employeeId.toLowerCase().includes(text) ||
        employee.designation.toLowerCase().includes(text);

      if (matchesSearch) {
        matchedIds.add(employee.id);
        getReporteeIds(chartEmployees, employee.id).forEach((id) => matchedIds.add(id));
      }
    });

    if (!matchedIds.size) return [];

    for (const id of Array.from(matchedIds)) {
      let current = chartEmployees.find((employee) => employee.id === id)?.reportingManagerId;
      while (current) {
        matchedIds.add(current);
        current = chartEmployees.find((employee) => employee.id === current)?.reportingManagerId;
      }
    }

    return chartEmployees.filter((employee) => matchedIds.has(employee.id));
  }, [chartEmployees, query]);
 
  const visibleEmployees = useMemo(() => filterVisibleEmployees(filteredEmployees, expanded), [expanded, filteredEmployees]);

  const toggleReporteeSelection = useCallback((id: string) => {
    setSelectedReporteeIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const toggleAllReportees = useCallback(
    (selectAll: boolean) => {
      if (selectAll) {
        setSelectedReporteeIds(new Set(transferReportees.map((employee) => employee.id)));
      } else {
        setSelectedReporteeIds(new Set());
      }
    },
    [transferReportees],
  );
 
  const updateManager = useCallback(
    async (reporteeId: string, managerId?: string, options?: { silent?: boolean }) => {
      if (
        managerId &&
        (sameEmployeeId(reporteeId, managerId) ||
          getReporteeIds(allEmployees, reporteeId).some((id) => sameEmployeeId(id, managerId)))
      ) {
        if (!options?.silent) {
          dispatch(addNotification({ type: "warning", message: "Invalid manager assignment (cycle detected)." }));
        }
        return false;
      }

      try {
        await assignManager({
          employeeId: reporteeId,
          managerId: managerId ?? null,
        });
        if (managerId) {
          await refreshPermissions().catch(() => undefined);
        }
        setExpanded((prev) => {
          const next = new Set(prev);
          next.add(reporteeId);
          if (managerId) next.add(managerId);
          return next;
        });
        if (!options?.silent) {
          dispatch(addNotification({ type: "success", message: "Reporting manager updated." }));
        }
        return true;
      } catch (error) {
        if (!options?.silent) {
          dispatch(
            addNotification({
              type: "error",
              message: extractOrgChartApiError(error, "Failed to update reporting manager."),
            }),
          );
        }
        return false;
      }
    },
    [allEmployees, assignManager, dispatch, refreshPermissions],
  );
 
  const handleDropReportee = useCallback(
    (reporteeId: string, managerId: string) => {
      void updateManager(reporteeId, managerId);
    },
    [updateManager],
  );
 
  const handleRemoveRequest = useCallback((employee: Employee) => {
    setPendingRemoveEmployee(employee);
  }, []);

  const removeFromTree = useCallback(
    async (employee: Employee) => {
      setIsRemoving(true);
      try {
        if (isManagerView) {
          await removeManagerReporteeMutation.mutateAsync(employee.id);
          await refetchTree();
          setHighlightedId((current) => (sameEmployeeId(current, employee.id) ? null : current));
          setPendingRemoveEmployee(null);
          dispatch(addNotification({ type: "success", message: "Employee removed from your org chart." }));
          return;
        }

        const directReporteesFromApi = await fetchDirectReportees(employee.id);
        const directReportees =
          directReporteesFromApi.length > 0
            ? directReporteesFromApi
            : allEmployees.filter((item) => sameEmployeeId(item.reportingManagerId, employee.id));

        await assignManager({ employeeId: employee.id, managerId: null });
        for (const reportee of directReportees) {
          await assignManager({ employeeId: reportee.id, managerId: null });
        }
        await Promise.all([refetchTree(), refetchUnassigned()]);
        setHighlightedId((current) => (sameEmployeeId(current, employee.id) ? null : current));
        setPendingRemoveEmployee(null);
        dispatch(addNotification({ type: "success", message: "Employee removed from org chart." }));
      } catch (error) {
        dispatch(
          addNotification({
            type: "error",
            message: extractOrgChartApiError(error, "Failed to remove employee from org chart."),
          }),
        );
      } finally {
        setIsRemoving(false);
      }
    },
    [allEmployees, assignManager, dispatch, isManagerView, refetchTree, refetchUnassigned, removeManagerReporteeMutation],
  );

  const toggleNode = useCallback((id: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      const isExpanded = [...next].some((entry) => sameEmployeeId(entry, id));
      if (isExpanded) {
        for (const entry of [...next]) {
          if (sameEmployeeId(entry, id)) next.delete(entry);
        }
      } else {
        next.add(id);
      }
      return next;
    });
  }, []);
 
  const openEmployee = useCallback((employee: Employee) => {
    setHighlightedId(employee.id);
  }, []);
 
  const revealEmployee = useCallback(
    (employee: Employee) => {
      setDepartment("All");
      setQuery(employee.name);
      setHighlightedId(employee.id);
      setSearchOpen(false);
 
      setExpanded((prev) => {
        const next = new Set(prev);
        next.add(employee.id);
        let managerId = employee.reportingManagerId;
        while (managerId) {
          next.add(managerId);
          managerId = chartEmployees.find((item) => item.id === managerId)?.reportingManagerId;
        }
        return next;
      });
    },
    [chartEmployees],
  );
 
  // Keep the latest handlers in a ref so the layout effect below never has to list
  // them as dependencies. If the effect depended on callback identities, any unstable
  // callback (e.g. one closing over a React Query mutation object that changes every
  // render) would make the effect re-run on every render -> setNodes -> re-render ->
  // infinite loop, which freezes the whole page (and blocks tab navigation).
  const handlersRef = useRef({ toggleNode, openEmployee, handleDropReportee, handleRemoveRequest });
  handlersRef.current = { toggleNode, openEmployee, handleDropReportee, handleRemoveRequest };

  const layoutHandlers = useMemo(
    () => ({
      onToggle: (id: string) => handlersRef.current.toggleNode(id),
      onOpen: (employee: Employee) => handlersRef.current.openEmployee(employee),
      onDropReportee: (reporteeId: string, managerId: string) =>
        handlersRef.current.handleDropReportee(reporteeId, managerId),
      onRemoveFromTree: (employee: Employee) => handlersRef.current.handleRemoveRequest(employee),
    }),
    [],
  );

  useEffect(() => {
    try {
      const layout = layoutEmployees(
        chartEmployees,
        visibleEmployees,
        viewMode,
        isCompact,
        highlightedId,
        expanded,
        isEditable,
        canRemoveFromTree,
        layoutHandlers,
      );
      setNodes(layout.nodes);
      setEdges(layout.edges);
    } catch (error) {
      console.error("Org chart layout failed", error);
      setNodes([]);
      setEdges([]);
    }
  }, [chartEmployees, visibleEmployees, viewMode, isCompact, highlightedId, expanded, isEditable, canRemoveFromTree, layoutHandlers, setNodes, setEdges]);
 
  useEffect(() => {
    if (!searchedEmployee) return;
    setHighlightedId(searchedEmployee.id);
    const node = nodes.find((item) => item.id === searchedEmployee.id);
    if (node) setCenter(node.position.x + 100, node.position.y + 40, { zoom: 1, duration: 600 });
  }, [nodes, searchedEmployee, setCenter]);

  const captureChartImage = async () => {
    const flowElement = document.querySelector(".org-chart-canvas .react-flow__viewport") as HTMLElement | null;
    if (!flowElement || nodes.length === 0) return null;

    const exportPadding = 140;
    const fallbackNodeWidth = isCompact ? 198 : 232;
    const fallbackNodeHeight = isCompact ? 66 : 78;
    const bounds = nodes.reduce(
      (acc, node) => {
        const width = node.width ?? node.measured?.width ?? fallbackNodeWidth;
        const height = node.height ?? node.measured?.height ?? fallbackNodeHeight;
        return {
          minX: Math.min(acc.minX, node.position.x),
          minY: Math.min(acc.minY, node.position.y),
          maxX: Math.max(acc.maxX, node.position.x + width),
          maxY: Math.max(acc.maxY, node.position.y + height),
        };
      },
      { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity },
    );
    const chartWidth = Math.max(1, bounds.maxX - bounds.minX);
    const chartHeight = Math.max(1, bounds.maxY - bounds.minY);
    const maxExportWidth = 6000;
    const maxExportHeight = 4200;
    const exportWidth = Math.ceil(Math.min(maxExportWidth, Math.max(1200, chartWidth + exportPadding * 2)));
    const exportHeight = Math.ceil(Math.min(maxExportHeight, Math.max(760, chartHeight + exportPadding * 2)));
    const zoom = Math.min(
      1,
      (exportWidth - exportPadding * 2) / chartWidth,
      (exportHeight - exportPadding * 2) / chartHeight,
    );
    const x = (exportWidth - chartWidth * zoom) / 2 - bounds.minX * zoom;
    const y = (exportHeight - chartHeight * zoom) / 2 - bounds.minY * zoom;

    return toPng(flowElement, {
      backgroundColor: "#ffffff",
      pixelRatio: 2,
      width: exportWidth,
      height: exportHeight,
      style: {
        width: `${exportWidth}px`,
        height: `${exportHeight}px`,
        transform: `translate(${x}px, ${y}px) scale(${zoom})`,
      },
    });
  };
 
  const exportChart = async (type: "png" | "pdf") => {
    let image_base64: string | undefined;
    let dataUrl: string | null = null;

    try {
      dataUrl = await captureChartImage();
      image_base64 = dataUrl?.replace(/^data:image\/png;base64,/, "");
    } catch {
      dataUrl = null;
    }

    try {
      const { blob, filename } = await exportMutation.mutateAsync({
        format: type,
        department: department !== "All" ? department : undefined,
        manager_id: managerId ?? undefined,
        image_base64,
      });
      downloadBlob(blob, filename);
      setExportOpen(false);
      return;
    } catch {
      /* client-side fallback */
    }

    if (!dataUrl) {
      dataUrl = await captureChartImage();
    }
    if (!dataUrl) return;

    const fileName = `organization-chart-${new Date().toISOString().slice(0, 10)}`;

    if (type === "png") {
      const link = document.createElement("a");
      link.download = `${fileName}.png`;
      link.href = dataUrl;
      link.click();
      setExportOpen(false);
      return;
    }

    const pdf = new jsPDF({ orientation: "landscape", unit: "px", format: [1200, 760] });
    pdf.addImage(dataUrl, "PNG", 24, 24, 1152, 712);
    pdf.save(`${fileName}.pdf`);
    setExportOpen(false);
  };

  const saveModal = async () => {
    try {
      if (modal === "top" && form.managerId) {
        await setTopLevelMutation.mutateAsync(form.managerId);
        await refreshPermissions().catch(() => undefined);
        dispatch(addNotification({ type: "success", message: "Top level manager updated." }));
      } else if (modal === "assign") {
        if (form.reporteeIds.length === 0 || !form.managerId) {
          dispatch(addNotification({ type: "warning", message: "Select at least one reportee and a manager." }));
          return;
        }
        const results = await Promise.all(
          form.reporteeIds.map((reporteeId) => updateManager(reporteeId, form.managerId, { silent: true })),
        );
        const successCount = results.filter(Boolean).length;
        if (successCount === 0) {
          dispatch(addNotification({ type: "error", message: "Failed to update reporting manager." }));
          return;
        }
        dispatch(
          addNotification({
            type: successCount === results.length ? "success" : "warning",
            message:
              successCount === results.length
                ? successCount === 1
                  ? "Reporting manager updated."
                  : `${successCount} reportees assigned successfully.`
                : `${successCount} of ${results.length} reportees assigned. Some updates failed.`,
          }),
        );
      } else if (modal === "mass") {
        if (!form.transferFromId || !form.transferToId || selectedReporteeIds.size === 0) {
          dispatch(addNotification({ type: "warning", message: "Select managers and at least one reportee." }));
          return;
        }
        await massTransferMutation.mutateAsync({
          from_manager_id: form.transferFromId,
          to_manager_id: form.transferToId,
          employee_ids: Array.from(selectedReporteeIds),
        });
        await refreshPermissions().catch(() => undefined);
        dispatch(addNotification({ type: "success", message: "Reportees transferred successfully." }));
      } else {
        return;
      }

      setModal(null);
      setForm({ managerId: "", reporteeIds: [], transferFromId: "", transferToId: "" });
      setSelectedReporteeIds(new Set());
    } catch (error) {
      dispatch(
        addNotification({
          type: "error",
          message: extractOrgChartApiError(error, "Failed to save org chart changes."),
        }),
      );
    }
  };
 
  useEffect(() => {
    return () => {
      setSearchOpen(false);
      setExportOpen(false);
      setModal(null);
      setPendingRemoveEmployee(null);
      setNodes([]);
      setEdges([]);
    };
  }, [setNodes, setEdges]);

  return (
    <div className="relative flex h-full min-h-0 w-full overflow-hidden bg-background">
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {isEditable && <div className="flex h-[86px] shrink-0 items-center justify-between border-b border-border bg-card px-7">
          <div className="flex items-center gap-2 text-sm font-medium">
            <span className="text-muted-foreground">Home</span>
            <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />
            <span className="text-muted-foreground">{isManagerView ? "Manager" : "Employee"}</span>
            <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />
            <span className="font-semibold text-foreground">Organization Chart</span>
          </div>
        </div>}
 
        {isEditable && <div className="flex h-[112px] shrink-0 items-center justify-between border-b border-border bg-card px-8">
          <div
            className="relative w-64"
            onBlur={(event) => {
              const nextFocus = event.relatedTarget;
              if (!(nextFocus instanceof HTMLElement) || !event.currentTarget.contains(nextFocus)) {
                setSearchOpen(false);
              }
            }}
          >
            <Search className="absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setSearchOpen(true);
              }}
              onFocus={() => setSearchOpen(true)}
              placeholder="Search"
              className="h-9 w-full rounded-full border border-border bg-background px-4 pr-10 text-sm outline-none focus:border-foreground focus:ring-2 focus:ring-foreground/10"
            />
 
            {searchOpen && query.trim() && (
              <div className="absolute left-0 top-11 z-40 w-[300px] overflow-hidden rounded-md border border-border bg-card shadow-lg">
                <div className="max-h-72 overflow-y-auto p-1">
                  {searchResults.map((employee) => (
                    <button
                      key={employee.id}
                      type="button"
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => revealEmployee(employee)}
                      className="flex w-full items-center gap-3 rounded px-3 py-2.5 text-left hover:bg-secondary"
                    >
                      <EmployeeAvatar employee={employee} size="sm" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold text-foreground">{employee.name}</span>
                        <span className="block truncate text-xs text-muted-foreground">
                          {employee.employeeId} - {employee.designation}
                        </span>
                      </span>
                    </button>
                  ))}
                  {!searchResults.length && (
                    <div className="px-4 py-6 text-center text-sm font-medium text-muted-foreground">
                      No employees found in the tree.
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
 
          <div className="flex flex-col items-end gap-8">
            {isEditable && (
              <div className="flex items-center gap-4">
                <button className="h-8 rounded-md border border-border px-4 text-sm font-medium text-foreground hover:bg-secondary" onClick={() => setModal("top")}>
                  Assign Top Level Manager
                </button>
                <button className="h-8 rounded-md border border-border px-4 text-sm font-medium text-foreground hover:bg-secondary" onClick={() => setModal("mass")}>
                  Mass Transfer
                </button>
                <button className="h-8 rounded-md bg-foreground px-4 text-sm font-semibold text-primary-foreground hover:bg-foreground/90" onClick={() => setModal("assign")}>
                  Assign Manager
                </button>
              </div>
            )}
 
            <div className="flex items-center gap-3">
              <OptionSearchSelect
                options={departments}
                value={department}
                onChange={setDepartment}
                icon={<Users className="mr-2 h-4 w-4 text-muted-foreground" />}
              />
              <div className="flex rounded-md border border-border">
                <button
                  className={cn("flex h-9 w-9 items-center justify-center hover:bg-secondary", viewMode === "vertical" && "bg-foreground text-primary-foreground hover:bg-foreground/90")}
                  onClick={() => setViewMode("vertical")}
                  title="Vertical layout"
                >
                  <ArrowUpDown className="h-5 w-5" />
                </button>
                <button
                  className={cn("flex h-9 w-9 items-center justify-center hover:bg-secondary", viewMode === "horizontal" && "bg-foreground text-primary-foreground hover:bg-foreground/90")}
                  onClick={() => setViewMode("horizontal")}
                  title="Horizontal layout"
                >
                  <ArrowLeftRight className="h-5 w-5" />
                </button>
              </div>
              {isEditable && (
                <div className="relative">
                  <button
                    className="flex h-9 items-center gap-3 rounded-md bg-foreground px-4 text-sm font-semibold text-primary-foreground hover:bg-foreground/90"
                    onClick={() => setExportOpen((prev) => !prev)}
                  >
                    <Download className="h-4 w-4" />
                    Export
                    <ChevronDown className="h-4 w-4" />
                  </button>
                  {exportOpen && (
                    <div className="absolute right-0 top-11 z-20 w-32 rounded-md border border-border bg-card p-1 shadow-lg">
                      <button className="w-full rounded px-3 py-2 text-left text-sm hover:bg-secondary" onClick={() => exportChart("png")}>PNG</button>
                      <button className="w-full rounded px-3 py-2 text-left text-sm hover:bg-secondary" onClick={() => exportChart("pdf")}>PDF</button>
                    </div>
                  )}
                </div>
              )}
              <button className="flex h-9 w-9 items-center justify-center rounded-md border border-border text-muted-foreground" onClick={() => setIsCompact((prev) => !prev)} title="Compact view">
                <Filter className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>}
 
        <div className="org-chart-canvas relative isolate min-h-0 flex-1 overflow-hidden">
          {(treeLoading || (isEditable && unassignedLoading)) && (
            <div className="absolute inset-0 z-10 flex items-center justify-center bg-background/70">
              <div className="flex items-center gap-2 rounded-md border border-border bg-card px-4 py-3 text-sm text-muted-foreground shadow-sm">
                <RefreshCw className="h-4 w-4 animate-spin" />
                Loading organization chart…
              </div>
            </div>
          )}
          {treeError && (
            <div className="absolute inset-0 z-10 flex items-center justify-center bg-background/70">
              <div className="rounded-md border border-border bg-card px-5 py-4 text-center shadow-sm">
                <p className="text-sm font-semibold text-foreground">Unable to load org chart</p>
                <p className="mt-1 text-xs text-muted-foreground">Check your connection and try again.</p>
                <button
                  type="button"
                  onClick={() => refetchTree()}
                  className="mt-3 h-8 rounded-md bg-foreground px-4 text-xs font-semibold text-primary-foreground"
                >
                  Retry
                </button>
              </div>
            </div>
          )}
          <ReactFlow
            nodes={nodes}
            edges={edges}
            nodeTypes={nodeTypes}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onDragOver={
              isEditable
                ? (event) => {
                    event.preventDefault();
                    event.dataTransfer.dropEffect = "move";
                  }
                : undefined
            }
            nodesDraggable={false}
            nodesConnectable={false}
            elementsSelectable={false}
            nodesFocusable={false}
            edgesFocusable={false}
            selectNodesOnDrag={false}
            selectionOnDrag={false}
            selectionKeyCode={null}
            panOnDrag
            zoomOnScroll
            preventScrolling
            proOptions={{ hideAttribution: true }}
            fitView
            minZoom={0.2}
            maxZoom={1.8}
            className="h-full w-full bg-background"
            style={{ width: "100%", height: "100%" }}
          >
            <Background color="#E5E7EB" gap={28} size={1} />
            <Controls position="bottom-right" showInteractive={false} />
            <Panel position="bottom-right" className="mb-24 mr-2 flex flex-col overflow-hidden rounded-md border border-border bg-card shadow-sm">
              <button className="flex h-9 w-9 items-center justify-center border-b border-border hover:bg-secondary" onClick={() => fitView()} title="Fit view">
                <Maximize className="h-4 w-4" />
              </button>
              <button className="flex h-9 w-9 items-center justify-center border-b border-border hover:bg-secondary" onClick={() => zoomIn()} title="Zoom in">
                <span className="text-2xl leading-none">+</span>
              </button>
              <button className="flex h-9 w-9 items-center justify-center hover:bg-secondary" onClick={() => zoomOut()} title="Zoom out">
                <Minimize className="h-4 w-4" />
              </button>
            </Panel>
          </ReactFlow>
        </div>
      </div>
 
      {isEditable && sidebarOpen ? (
      <aside className="flex w-[254px] shrink-0 flex-col border-l border-border bg-card">
        <div className="flex h-16 items-center gap-3 border-b border-border px-4">
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="flex h-8 w-8 items-center justify-center rounded-full border border-border text-muted-foreground hover:bg-secondary hover:text-foreground"
            title="Minimize unassigned panel"
          >
            <ChevronRight className="h-5 w-5 rotate-180" />
          </button>
          <h2 className="text-sm font-semibold text-foreground">
            Unassigned ({unassignedQuery.trim() ? filteredUnassigned.length : unassigned.length})
          </h2>
        </div>

        <div className="flex min-h-0 flex-1 flex-col space-y-4 overflow-y-auto p-3">
          <div className="flex gap-2 rounded-md border border-border bg-secondary px-2.5 py-2 text-xs font-medium leading-5 text-foreground">
            <Info className="mt-0.5 h-4 w-4 shrink-0" />
            <span>Assign manager using drag and drop</span>
          </div>
 
          <div className="relative">
            <Search className="absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              value={unassignedQuery}
              onChange={(event) => setUnassignedQuery(event.target.value)}
              className="h-8 w-full rounded-full border border-border bg-background px-4 pr-9 text-sm outline-none focus:border-foreground focus:ring-2 focus:ring-foreground/10"
              placeholder="Search"
            />
          </div>
 
          <div className="space-y-3">
            {filteredUnassigned.map((employee) => (
              <div
                key={employee.id}
                draggable
                onDragStart={(event) => {
                  setDraggedEmployeeId(event.dataTransfer, employee.id);
                }}
                className="flex cursor-grab select-none items-center gap-3 rounded-md border border-dashed border-border bg-background p-3 active:cursor-grabbing hover:bg-secondary"
              >
                <EmployeeAvatar employee={employee} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-foreground">{employee.name}</p>
                  <p className="mt-1 text-xs text-muted-foreground">Emp ID - {employee.employeeId}</p>
                </div>
                <MoreVertical className="h-4 w-4 text-muted-foreground" />
              </div>
            ))}
            {!filteredUnassigned.length && (
              <div className="rounded-md border border-dashed border-border p-4 text-center text-xs font-medium text-muted-foreground">
                {unassigned.length ? "No unassigned employees match your search." : "Every employee is assigned in the chart."}
              </div>
            )}
          </div>
        </div>
      </aside>
      ) : isEditable ? (
        <aside className="flex w-12 shrink-0 flex-col items-center border-l border-border bg-card py-4">
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            className="flex h-8 w-8 items-center justify-center rounded-full border border-border text-muted-foreground hover:bg-secondary hover:text-foreground"
            title="Show unassigned panel"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
          <span
            className="mt-3 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground [writing-mode:vertical-rl] rotate-180"
            title={`Unassigned (${unassigned.length})`}
          >
            Unassigned ({unassigned.length})
          </span>
        </aside>
      ) : null}
 
      {isEditable && (
        <OrgModal
          type={modal}
          employees={modalEmployees.length ? modalEmployees : allEmployees}
          unassigned={unassigned}
          reportees={transferReportees}
          reporteesLoading={reporteesLoading}
          selectedReporteeIds={selectedReporteeIds}
          onToggleReportee={toggleReporteeSelection}
          onToggleAllReportees={toggleAllReportees}
          values={form}
          onChange={(next) => setForm((prev) => ({ ...prev, ...next }))}
          onClose={() => {
            setModal(null);
            setSelectedReporteeIds(new Set());
          }}
          onSave={() => void saveModal()}
          isSaving={isSaving}
        />
      )}
 
      {pendingRemoveEmployee && (
        <div
          className="absolute inset-0 z-40 flex items-center justify-center bg-black/20 px-4"
          role="presentation"
          onClick={() => setPendingRemoveEmployee(null)}
        >
          <div
            className="w-full max-w-[420px] rounded-lg border border-border bg-card shadow-2xl"
            role="dialog"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex h-12 items-center justify-between border-b border-border px-4">
              <h3 className="text-base font-semibold text-foreground">Remove Employee</h3>
              <button
                className="rounded-full p-1 text-muted-foreground hover:bg-secondary"
                onClick={() => setPendingRemoveEmployee(null)}
              >
                <X className="h-5 w-5" />
              </button>
            </div>
 
            <div className="space-y-4 p-5">
              <div className="flex items-center gap-3 rounded-md border border-border bg-secondary p-3">
                <EmployeeAvatar employee={pendingRemoveEmployee} size="sm" />
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-foreground">{pendingRemoveEmployee.name}</p>
                  <p className="text-xs text-muted-foreground">Emp ID - {pendingRemoveEmployee.employeeId}</p>
                </div>
              </div>
 
              <p className="text-sm font-medium leading-6 text-muted-foreground">
                {isManagerView
                  ? "Are you sure you want to remove this employee from your organization chart?"
                  : "Are you sure you want to remove this employee from the organization chart? The employee will move back to the unassigned drag-and-drop section."}
              </p>
            </div>
 
            <div className="flex justify-end gap-3 px-5 pb-5">
              <button
                className="h-9 rounded-md border border-border px-5 text-sm font-medium text-foreground hover:bg-secondary"
                onClick={() => setPendingRemoveEmployee(null)}
              >
                Cancel
              </button>
              <button
                className="h-9 rounded-md bg-foreground px-5 text-sm font-semibold text-primary-foreground hover:bg-foreground/90 disabled:opacity-60"
                disabled={isRemoving}
                onClick={() => {
                  void removeFromTree(pendingRemoveEmployee);
                }}
              >
                {isRemoving ? "Removing…" : "Remove"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
 
export function OrganizationChartPageWrapper(props: OrganizationChartPageProps = {}) {
  return (
    <ReactFlowProvider>
      <OrganizationChartPage {...props} />
    </ReactFlowProvider>
  );
}
