import React, { useState, useMemo, useEffect, useCallback } from "react";
import {
  Plus, Trash2, Edit3, Star, X, Users, Download, Loader2, RefreshCw,
} from "lucide-react";
import { SearchInput } from "@/app/components/ui/SearchInput";
import { toast } from "sonner";
import {
  listEmployeeFilters,
  createQuickFilter,
  createCustomFilter,
  updateEmployeeFilter,
  deleteEmployeeFilter,
  executeEmployeeFilter,
  toggleFilterFavourite,
  exportEmployeeFilter,
  fetchFilterMetaFields,
  fetchFilterMetaCategoryTypes,
  fetchFilterMetaEmployeeTypes,
  fetchFilterMetaEmployeeStatuses,
  CATEGORY_API_TO_LABEL,
  CATEGORY_LABEL_TO_API,
  EMP_TYPE_API_TO_LABEL,
  EMP_TYPE_LABEL_TO_API,
  EMP_STATUS_API_TO_LABEL,
  EMP_STATUS_LABEL_TO_API,
  toApiCondition,
  toDisplayCondition,
  formatRuleValueForDisplay,
  parseRuleValueForApi,
  type EmployeeFilterRecord,
  type FilterEmployeeResult,
  type FilterFieldMeta,
  type LogicGroupPayload,
  type QuickFilterPayload,
} from "@/api/employeeFilterApi";
import { SETUP_PAGE_CLASS } from "./setupUi";
import { SetupActionButton } from "./SetupActionButton";

// ─── Local UI types ───────────────────────────────────────────────────────────

interface CustomFilterRule {
  id: string;
  field: string;
  operator: string;
  value: string;
}

interface CustomFilterGroup {
  id: string;
  conjunction: "AND" | "OR";
  rows: CustomFilterRule[];
}

interface QuickFilterForm {
  categoryType: string;
  employeeType: string;
  employeeStatus: string;
}

const DEFAULT_QUICK: QuickFilterForm = {
  categoryType: "Department",
  employeeType: "Current",
  employeeStatus: "Confirmed",
};

function uid(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function apiQuickToForm(qf: QuickFilterPayload | null | undefined): QuickFilterForm {
  return {
    categoryType: CATEGORY_API_TO_LABEL[qf?.categoryType ?? ""] ?? "Department",
    employeeType: EMP_TYPE_API_TO_LABEL[qf?.employeeType ?? ""] ?? "Current",
    employeeStatus: EMP_STATUS_API_TO_LABEL[qf?.employeeStatus ?? ""] ?? "Confirmed",
  };
}

function formQuickToApi(form: QuickFilterForm): QuickFilterPayload {
  return {
    categoryType: CATEGORY_LABEL_TO_API[form.categoryType] ?? form.categoryType.toUpperCase(),
    employeeType: EMP_TYPE_LABEL_TO_API[form.employeeType] ?? form.employeeType.toUpperCase(),
    employeeStatus: EMP_STATUS_LABEL_TO_API[form.employeeStatus] ?? form.employeeStatus.toUpperCase(),
  };
}

function apiGroupsToUi(groups: LogicGroupPayload[] | null | undefined): CustomFilterGroup[] {
  if (!groups?.length) {
    return [{ id: uid("g"), conjunction: "AND", rows: [] }];
  }
  return groups.map((g) => ({
    id: uid("g"),
    conjunction: g.operator,
    rows: (g.rules ?? []).map((r) => ({
      id: uid("r"),
      field: r.field,
      operator: toDisplayCondition(r.condition),
      value: formatRuleValueForDisplay(r.field, r.condition, r.value),
    })),
  }));
}

function uiGroupsToApi(groups: CustomFilterGroup[]): LogicGroupPayload[] {
  return groups
    .map((g) => ({
      operator: g.conjunction,
      rules: g.rows
        .filter((r) => r.field && (r.value || r.operator === "IS NULL" || r.operator === "IS NOT NULL"))
        .map((r) => ({
          field: r.field,
          condition: toApiCondition(r.operator),
          value: parseRuleValueForApi(r.field, toApiCondition(r.operator), r.value),
        })),
    }))
    .filter((g) => g.rules.length > 0);
}

function conditionsForField(fields: FilterFieldMeta[], fieldKey: string): string[] {
  const meta = fields.find((f) => f.field === fieldKey);
  const type = meta?.type ?? "STRING";
  const base =
    type === "NUMBER"
      ? ["EQUAL TO", "NOT EQUAL TO", "GREATER THAN", "LESS THAN", "BETWEEN", "IN", "NOT IN"]
      : type === "DATE"
        ? ["EQUAL TO", "LESS THAN", "GREATER THAN", "BETWEEN", "IS NULL", "IS NOT NULL"]
        : ["EQUAL TO", "NOT EQUAL TO", "LIKE", "NOT LIKE", "IN", "NOT IN", "IS NULL", "IS NOT NULL"];
  return base;
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export function EmployeeFilterPage() {
  const [filters, setFilters] = useState<EmployeeFilterRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [selectedFilterId, setSelectedFilterId] = useState<string | null>(null);

  const [matchingEmployees, setMatchingEmployees] = useState<FilterEmployeeResult[]>([]);
  const [totalMatches, setTotalMatches] = useState(0);
  const [executing, setExecuting] = useState(false);

  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [editingFilter, setEditingFilter] = useState<EmployeeFilterRecord | null>(null);
  const [saving, setSaving] = useState(false);

  const [modalTitle, setModalTitle] = useState("");
  const [modalIsShared, setModalIsShared] = useState(false);
  const [modalTab, setModalTab] = useState<"quick" | "custom">("quick");
  const [modalQuickConfig, setModalQuickConfig] = useState<QuickFilterForm>(DEFAULT_QUICK);
  const [modalCustomGroups, setModalCustomGroups] = useState<CustomFilterGroup[]>([]);

  const [fieldMeta, setFieldMeta] = useState<FilterFieldMeta[]>([]);
  const [categoryOptions, setCategoryOptions] = useState<string[]>([]);
  const [employeeTypeOptions, setEmployeeTypeOptions] = useState<string[]>([]);
  const [employeeStatusOptions, setEmployeeStatusOptions] = useState<string[]>([]);

  const loadFilters = useCallback(async (searchTerm?: string) => {
    setLoading(true);
    try {
      const result = await listEmployeeFilters({ search: searchTerm, limit: 100 });
      setFilters(result.data);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load filters");
    } finally {
      setLoading(false);
    }
  }, []);

  const loadMeta = useCallback(async () => {
    try {
      const [fields, categories, empTypes, empStatuses] = await Promise.all([
        fetchFilterMetaFields(),
        fetchFilterMetaCategoryTypes(),
        fetchFilterMetaEmployeeTypes(),
        fetchFilterMetaEmployeeStatuses(),
      ]);
      setFieldMeta(fields);
      setCategoryOptions(
        categories.map((c) => CATEGORY_API_TO_LABEL[c] ?? c),
      );
      setEmployeeTypeOptions(
        empTypes.map((t) => EMP_TYPE_API_TO_LABEL[t] ?? t),
      );
      setEmployeeStatusOptions(
        empStatuses.map((s) => EMP_STATUS_API_TO_LABEL[s] ?? s),
      );
    } catch {
      // Meta is optional — fallbacks below
    }
  }, []);

  useEffect(() => {
    loadFilters();
    loadMeta();
  }, [loadFilters, loadMeta]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadFilters(search.trim() || undefined);
    }, 300);
    return () => clearTimeout(timer);
  }, [search, loadFilters]);

  const selectedFilter = useMemo(
    () => filters.find((f) => f.filterId === selectedFilterId) ?? null,
    [filters, selectedFilterId],
  );

  const runFilterExecution = useCallback(async (filterId: string) => {
    setExecuting(true);
    setMatchingEmployees([]);
    setTotalMatches(0);
    try {
      const result = await executeEmployeeFilter(filterId);
      setMatchingEmployees(result.employees);
      setTotalMatches(result.totalEmployees);
      setFilters((prev) =>
        prev.map((f) =>
          f.filterId === filterId
            ? { ...f, lastMatchedCount: result.totalEmployees }
            : f,
        ),
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to execute filter");
    } finally {
      setExecuting(false);
    }
  }, []);

  const handleSelectFilter = (filterId: string) => {
    setSelectedFilterId(filterId);
    runFilterExecution(filterId);
  };

  const handleOpenCreate = () => {
    setEditingFilter(null);
    setModalTitle("");
    setModalIsShared(false);
    setModalTab("quick");
    setModalQuickConfig(DEFAULT_QUICK);
    setModalCustomGroups([{ id: uid("g"), conjunction: "AND", rows: [] }]);
    setIsEditorOpen(true);
  };

  const handleOpenEdit = (filter: EmployeeFilterRecord) => {
    setEditingFilter(filter);
    setModalTitle(filter.title);
    setModalIsShared(filter.isShared);
    setModalTab(filter.filterType === "CUSTOM" ? "custom" : "quick");
    setModalQuickConfig(apiQuickToForm(filter.quickFilters));
    setModalCustomGroups(apiGroupsToUi(filter.logicGroups));
    setIsEditorOpen(true);
  };

  const handleDelete = async (filterId: string, title: string) => {
    if (!window.confirm(`Are you sure you want to delete filter "${title}"?`)) return;
    try {
      await deleteEmployeeFilter(filterId);
      setFilters((prev) => prev.filter((f) => f.filterId !== filterId));
      if (selectedFilterId === filterId) {
        setSelectedFilterId(null);
        setMatchingEmployees([]);
        setTotalMatches(0);
      }
      toast.success("Filter deleted successfully");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to delete filter");
    }
  };

  const handleToggleFavourite = async (
    e: React.MouseEvent,
    filter: EmployeeFilterRecord,
  ) => {
    e.stopPropagation();
    try {
      const updated = await toggleFilterFavourite(filter.filterId, !filter.isFavourite);
      setFilters((prev) =>
        prev.map((f) => (f.filterId === filter.filterId ? updated : f)),
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update favourite");
    }
  };

  const handleExport = async () => {
    if (!selectedFilterId) return;
    try {
      const blob = await exportEmployeeFilter(selectedFilterId, "excel");
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `employee-filter-${selectedFilter?.title ?? "export"}.xlsx`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success("Export downloaded");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Export failed");
    }
  };

  const handleSaveFilter = async () => {
    if (!modalTitle.trim()) {
      toast.error("Filter Title is required");
      return;
    }

    setSaving(true);
    try {
      if (modalTab === "quick") {
        const payload = {
          title: modalTitle.trim(),
          shared: modalIsShared,
          quickFilters: formQuickToApi(modalQuickConfig),
        };
        if (editingFilter) {
          const updated = await updateEmployeeFilter(editingFilter.filterId, {
            ...payload,
            filterType: "QUICK",
            logicGroups: [],
          });
          setFilters((prev) =>
            prev.map((f) => (f.filterId === updated.filterId ? updated : f)),
          );
        } else {
          const created = await createQuickFilter(payload);
          setFilters((prev) => [created, ...prev]);
        }
      } else {
        const logicGroups = uiGroupsToApi(modalCustomGroups);
        if (!logicGroups.length) {
          toast.error("Add at least one rule in the custom logic builder");
          setSaving(false);
          return;
        }
        const payload = {
          title: modalTitle.trim(),
          shared: modalIsShared,
          logicGroups,
        };
        if (editingFilter) {
          const updated = await updateEmployeeFilter(editingFilter.filterId, {
            ...payload,
            filterType: "CUSTOM",
            quickFilters: {},
          });
          setFilters((prev) =>
            prev.map((f) => (f.filterId === updated.filterId ? updated : f)),
          );
        } else {
          const created = await createCustomFilter(payload);
          setFilters((prev) => [created, ...prev]);
        }
      }
      toast.success(editingFilter ? "Filter updated successfully" : "Filter created successfully");
      setIsEditorOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save filter");
    } finally {
      setSaving(false);
    }
  };

  const handleAddGroup = () => {
    setModalCustomGroups((prev) => [
      ...prev,
      { id: uid("g"), conjunction: "AND", rows: [] },
    ]);
  };

  const handleRemoveGroup = (gid: string) => {
    setModalCustomGroups((prev) =>
      prev.length > 1 ? prev.filter((g) => g.id !== gid) : prev,
    );
  };

  const handleAddRow = (gid: string) => {
    const defaultField = fieldMeta[0]?.field ?? "department";
    const defaultOp = conditionsForField(fieldMeta, defaultField)[0] ?? "EQUAL TO";
    setModalCustomGroups((prev) =>
      prev.map((g) =>
        g.id === gid
          ? {
              ...g,
              rows: [
                ...g.rows,
                { id: uid("r"), field: defaultField, operator: defaultOp, value: "" },
              ],
            }
          : g,
      ),
    );
  };

  const handleRemoveRow = (gid: string, rid: string) => {
    setModalCustomGroups((prev) =>
      prev.map((g) =>
        g.id === gid ? { ...g, rows: g.rows.filter((r) => r.id !== rid) } : g,
      ),
    );
  };

  const handleUpdateRow = (
    gid: string,
    rid: string,
    key: keyof CustomFilterRule,
    val: string,
  ) => {
    setModalCustomGroups((prev) =>
      prev.map((g) => {
        if (g.id !== gid) return g;
        return {
          ...g,
          rows: g.rows.map((r) => {
            if (r.id !== rid) return r;
            const next = { ...r, [key]: val };
            if (key === "field") {
              const ops = conditionsForField(fieldMeta, val);
              if (!ops.includes(next.operator)) {
                next.operator = ops[0] ?? "EQUAL TO";
              }
            }
            return next;
          }),
        };
      }),
    );
  };

  const handleUpdateConjunction = (gid: string, conj: "AND" | "OR") => {
    setModalCustomGroups((prev) =>
      prev.map((g) => (g.id === gid ? { ...g, conjunction: conj } : g)),
    );
  };

  const quickCategories = categoryOptions.length
    ? categoryOptions
    : ["Designation", "Department", "Grade", "Location", "Attendance Scheme"];
  const quickEmpTypes = employeeTypeOptions.length
    ? employeeTypeOptions
    : ["All", "Current", "Resigned"];
  const quickStatuses = employeeStatusOptions.length
    ? employeeStatusOptions
    : ["Probation", "Confirmed", "Contract", "Trainee"];
  const customFields = fieldMeta.length
    ? fieldMeta
    : [
        { field: "department", label: "Department", type: "STRING" as const },
        { field: "designation", label: "Designation", type: "STRING" as const },
        { field: "experience", label: "Years In Service", type: "NUMBER" as const },
        { field: "location", label: "Location", type: "STRING" as const },
        { field: "gender", label: "Gender", type: "STRING" as const },
      ];

  return (
    <div className={SETUP_PAGE_CLASS}>
      <div className="flex justify-end">
        <SetupActionButton onClick={handleOpenCreate}>
          <Plus size={14} strokeWidth={2.5} />
          <span>Add New Filter</span>
        </SetupActionButton>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 space-y-6">
          <div className="bg-card border border-border rounded-[24px] p-6 shadow-sm space-y-4">
            <div className="flex justify-between items-center pb-2 border-b border-border/40">
              <h3 className="text-xs font-black uppercase tracking-widest text-foreground">
                Saved Filters
              </h3>
              <button
                type="button"
                onClick={() => loadFilters(search.trim() || undefined)}
                className="text-muted-foreground hover:text-foreground transition-colors"
                title="Refresh list"
              >
                <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
              </button>
            </div>

            <SearchInput
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search filter name..."
              containerClassName="h-10 rounded-xl"
              className="text-xs font-semibold"
            />

            <div className="space-y-1.5 max-h-[360px] overflow-y-auto pr-1">
              {loading && filters.length === 0 && (
                <div className="flex items-center justify-center py-8 text-muted-foreground gap-2">
                  <Loader2 size={16} className="animate-spin" />
                  <span className="text-xs">Loading filters...</span>
                </div>
              )}
              {!loading && filters.length === 0 && (
                <p className="text-xs text-muted-foreground text-center py-6">
                  No saved filters found.
                </p>
              )}
              {filters.map((item) => {
                const isSelected = selectedFilterId === item.filterId;
                return (
                  <div
                    key={item.filterId}
                    onClick={() => handleSelectFilter(item.filterId)}
                    className={`flex items-center justify-between p-3 rounded-xl cursor-pointer transition-all border ${
                      isSelected
                        ? "bg-primary/5 border-primary/25 shadow-inner"
                        : "bg-card border-border/50 hover:bg-secondary/15 hover:border-border"
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <button
                        type="button"
                        onClick={(e) => handleToggleFavourite(e, item)}
                        className="shrink-0"
                        title={item.isFavourite ? "Remove from favourites" : "Add to favourites"}
                      >
                        <Star
                          size={12}
                          className={
                            item.isFavourite
                              ? "text-amber-500 fill-current"
                              : item.isShared
                                ? "text-amber-400/70"
                                : "text-muted-foreground"
                          }
                        />
                      </button>
                      <span className="text-xs font-black text-foreground uppercase tracking-tight truncate">
                        {item.title}
                      </span>
                    </div>

                    <div
                      className="flex items-center gap-1.5 shrink-0"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {!item.isSystem && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleOpenEdit(item)}
                            className="w-7 h-7 rounded-lg border border-border hover:bg-secondary text-muted-foreground hover:text-foreground transition-all flex items-center justify-center"
                            title="Edit Filter"
                          >
                            <Edit3 size={11} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(item.filterId, item.title)}
                            className="w-7 h-7 rounded-lg border border-border text-red-400 hover:text-red-500 hover:bg-red-50 hover:border-red-100 transition-all flex items-center justify-center"
                            title="Delete Filter"
                          >
                            <Trash2 size={11} />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <div className="lg:col-span-8 space-y-6">
          <div className="bg-card border border-border rounded-[24px] p-6 shadow-sm min-h-[300px] flex flex-col">
            {selectedFilterId ? (
              <div className="space-y-4 flex-1">
                <div className="flex justify-between items-center border-b border-border/60 pb-3 gap-3">
                  <div className="min-w-0">
                    <span className="text-[8px] font-black text-muted-foreground uppercase tracking-widest">
                      Active Execution results
                    </span>
                    <h3 className="text-sm font-black text-foreground uppercase tracking-tight mt-0.5 truncate">
                      {selectedFilter?.title}
                    </h3>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {executing ? (
                      <span className="text-xs font-bold text-muted-foreground flex items-center gap-1.5">
                        <Loader2 size={14} className="animate-spin" />
                        Executing...
                      </span>
                    ) : (
                      <span className="text-xs font-bold text-primary bg-primary/10 px-3 py-1 rounded-full border border-primary/20">
                        {totalMatches} Matching Employees
                      </span>
                    )}
                    <SetupActionButton
                      type="button"
                      onClick={handleExport}
                      disabled={executing || matchingEmployees.length === 0}
                      className="h-8 px-3 text-[9px]"
                    >
                      <Download size={12} />
                      <span>Export</span>
                    </SetupActionButton>
                  </div>
                </div>

                <div className="divide-y divide-border/60 max-h-[380px] overflow-y-auto">
                  {matchingEmployees.map((emp) => (
                    <div
                      key={emp.employeeId}
                      className="py-3 flex justify-between items-center hover:bg-secondary/5 px-2 rounded-lg transition-colors gap-4"
                    >
                      <div className="min-w-0">
                        <span className="text-xs font-bold text-foreground block truncate">
                          {emp.name}
                        </span>
                        <span className="text-[9px] text-muted-foreground font-bold uppercase tracking-widest mt-0.5">
                          {emp.employeeNumber}
                          {emp.department ? ` · ${emp.department}` : ""}
                        </span>
                      </div>
                      <div className="text-right shrink-0">
                        <span className="text-xs font-semibold text-foreground block">
                          {emp.designation ?? "—"}
                        </span>
                        <span className="text-[9px] text-muted-foreground uppercase tracking-widest font-bold">
                          {emp.location ?? emp.status}
                        </span>
                      </div>
                    </div>
                  ))}
                  {!executing && matchingEmployees.length === 0 && (
                    <p className="text-xs text-muted-foreground text-center py-8">
                      No employees match this filter criteria.
                    </p>
                  )}
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-20 text-center text-muted-foreground space-y-3 flex-1">
                <div className="w-12 h-12 rounded-full bg-secondary flex items-center justify-center">
                  <Users className="w-6 h-6 opacity-35" />
                </div>
                <div>
                  <p className="text-xs font-bold text-foreground">Select a Saved Filter</p>
                  <p className="text-[10px] text-muted-foreground max-w-[240px] mx-auto mt-1">
                    Select a filter configuration from the sidebar list to execute query rules
                    and preview matches.
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {isEditorOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm animate-in fade-in duration-300 p-4">
          <div className="bg-card w-full max-w-2xl max-h-[90vh] rounded-[24px] border border-border shadow-2xl flex flex-col overflow-hidden text-foreground">
            <div className="px-6 py-4 border-b border-border bg-secondary/15 flex items-center justify-between shrink-0">
              <div>
                <h4 className="text-xs font-black uppercase tracking-tight">
                  {editingFilter ? "Edit Employee Filter" : "Create Employee Filter"}
                </h4>
                <p className="text-[9px] text-muted-foreground font-bold uppercase tracking-widest mt-0.5">
                  Configure saved logical master templates
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsEditorOpen(false)}
                className="w-8 h-8 rounded-full border border-border flex items-center justify-center hover:bg-secondary"
              >
                <X size={15} />
              </button>
            </div>

            <div className="px-6 py-4 bg-secondary/5 border-b border-border grid grid-cols-1 sm:grid-cols-2 gap-4 shrink-0">
              <div className="space-y-1">
                <label className="text-[9px] font-black text-muted-foreground uppercase tracking-widest">
                  Filter Title *
                </label>
                <input
                  type="text"
                  value={modalTitle}
                  onChange={(e) => setModalTitle(e.target.value.slice(0, 200))}
                  maxLength={200}
                  placeholder="e.g. Bangalore Support Trainees"
                  className="flat-input h-9 w-full text-xs px-3 border border-border bg-card rounded-lg outline-none"
                />
              </div>
              <div className="flex items-center gap-2 pt-5">
                <input
                  type="checkbox"
                  id="modal-shared"
                  checked={modalIsShared}
                  onChange={(e) => setModalIsShared(e.target.checked)}
                  className="rounded border-border focus:ring-0 w-3.5 h-3.5"
                />
                <label
                  htmlFor="modal-shared"
                  className="text-xs font-bold text-foreground cursor-pointer select-none"
                >
                  Shared Filter (Available globally to all admins)
                </label>
              </div>
            </div>

            <div className="flex border-b border-border px-6 pt-2 bg-secondary/5 gap-4 shrink-0">
              <button
                type="button"
                onClick={() => setModalTab("quick")}
                className={`pb-2 text-[10px] font-black uppercase tracking-widest border-b-2 px-1 ${
                  modalTab === "quick"
                    ? "border-foreground text-foreground"
                    : "border-transparent text-muted-foreground"
                }`}
              >
                Quick Filter Configuration
              </button>
              <button
                type="button"
                onClick={() => setModalTab("custom")}
                className={`pb-2 text-[10px] font-black uppercase tracking-widest border-b-2 px-1 ${
                  modalTab === "custom"
                    ? "border-foreground text-foreground"
                    : "border-transparent text-muted-foreground"
                }`}
              >
                Custom Logic Builder
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-6 no-scrollbar">
              {modalTab === "quick" ? (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 animate-in fade-in duration-300">
                  <div className="space-y-1.5">
                    <label className="text-[9px] font-black text-muted-foreground uppercase tracking-widest">
                      Category Type
                    </label>
                    <select
                      value={modalQuickConfig.categoryType}
                      onChange={(e) =>
                        setModalQuickConfig((prev) => ({
                          ...prev,
                          categoryType: e.target.value,
                        }))
                      }
                      className="flat-input h-9 w-full text-xs px-2 border border-border bg-card rounded-lg outline-none cursor-pointer"
                    >
                      {quickCategories.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[9px] font-black text-muted-foreground uppercase tracking-widest">
                      Employee Type
                    </label>
                    <select
                      value={modalQuickConfig.employeeType}
                      onChange={(e) =>
                        setModalQuickConfig((prev) => ({
                          ...prev,
                          employeeType: e.target.value,
                        }))
                      }
                      className="flat-input h-9 w-full text-xs px-2 border border-border bg-card rounded-lg outline-none cursor-pointer"
                    >
                      {quickEmpTypes.map((e) => (
                        <option key={e} value={e}>
                          {e}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[9px] font-black text-muted-foreground uppercase tracking-widest">
                      Employee Status
                    </label>
                    <select
                      value={modalQuickConfig.employeeStatus}
                      onChange={(e) =>
                        setModalQuickConfig((prev) => ({
                          ...prev,
                          employeeStatus: e.target.value,
                        }))
                      }
                      className="flat-input h-9 w-full text-xs px-2 border border-border bg-card rounded-lg outline-none cursor-pointer"
                    >
                      {quickStatuses.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              ) : (
                <div className="space-y-6 animate-in fade-in duration-300">
                  <div className="flex items-center justify-between border-b border-border/40 pb-2">
                    <span className="text-[10px] font-black text-muted-foreground uppercase tracking-widest">
                      Custom Logical Rules
                    </span>
                    <button
                      type="button"
                      onClick={handleAddGroup}
                      className="text-[9px] font-black text-primary uppercase hover:underline"
                    >
                      + Add Logic Group
                    </button>
                  </div>

                  <div className="space-y-4">
                    {modalCustomGroups.map((grp) => (
                      <div
                        key={grp.id}
                        className="p-4 border border-border rounded-xl bg-card space-y-4 relative shadow-sm"
                      >
                        {modalCustomGroups.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveGroup(grp.id)}
                            className="absolute top-4 right-4 text-muted-foreground hover:text-red-500 transition-colors"
                          >
                            <Trash2 size={13} />
                          </button>
                        )}

                        <div className="flex items-center gap-3 flex-wrap">
                          <span className="text-[9px] font-black uppercase text-muted-foreground">
                            Logical operator
                          </span>
                          <select
                            value={grp.conjunction}
                            onChange={(e) =>
                              handleUpdateConjunction(
                                grp.id,
                                e.target.value as "AND" | "OR",
                              )
                            }
                            className="w-20 text-[10px] font-bold py-1 px-2 border border-border rounded-full bg-secondary uppercase outline-none text-center appearance-none"
                          >
                            <option value="AND">AND</option>
                            <option value="OR">OR</option>
                          </select>
                          <button
                            type="button"
                            onClick={() => handleAddRow(grp.id)}
                            className="text-[9px] font-black text-primary uppercase hover:underline"
                          >
                            + Add Rule
                          </button>
                        </div>

                        <div className="space-y-2">
                          {grp.rows.map((row) => {
                            const ops = conditionsForField(fieldMeta, row.field);
                            const hideValue =
                              row.operator === "IS NULL" || row.operator === "IS NOT NULL";
                            return (
                              <div
                                key={row.id}
                                className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center bg-secondary/10 p-2 rounded-lg border border-border/45"
                              >
                                <div className="sm:col-span-4">
                                  <select
                                    value={row.field}
                                    onChange={(e) =>
                                      handleUpdateRow(grp.id, row.id, "field", e.target.value)
                                    }
                                    className="w-full text-xs font-semibold py-1 px-2 border border-border rounded bg-card"
                                  >
                                    {customFields.map((f) => (
                                      <option key={f.field} value={f.field}>
                                        {f.label}
                                      </option>
                                    ))}
                                  </select>
                                </div>
                                <div className="sm:col-span-3">
                                  <select
                                    value={row.operator}
                                    onChange={(e) =>
                                      handleUpdateRow(
                                        grp.id,
                                        row.id,
                                        "operator",
                                        e.target.value,
                                      )
                                    }
                                    className="w-full text-xs font-mono py-1 px-2 border border-border rounded bg-card"
                                  >
                                    {ops.map((op) => (
                                      <option key={op} value={op}>
                                        {op}
                                      </option>
                                    ))}
                                  </select>
                                </div>
                                <div className="sm:col-span-4">
                                  {!hideValue && (
                                    <input
                                      type="text"
                                      value={row.value}
                                      onChange={(e) =>
                                        handleUpdateRow(
                                          grp.id,
                                          row.id,
                                          "value",
                                          e.target.value,
                                        )
                                      }
                                      placeholder={
                                        row.operator === "BETWEEN"
                                          ? "e.g. 3, 5"
                                          : "Rule match value..."
                                      }
                                      className="w-full text-xs font-semibold py-1 px-2 border border-border rounded bg-card outline-none"
                                    />
                                  )}
                                </div>
                                <div className="sm:col-span-1 text-right">
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveRow(grp.id, row.id)}
                                    className="text-muted-foreground hover:text-red-500"
                                  >
                                    <X size={12} />
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                          {grp.rows.length === 0 && (
                            <p className="text-[10px] text-muted-foreground italic">
                              No rules added in this group yet. Click &quot;+ Add Rule&quot; to begin.
                            </p>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="px-6 py-4 border-t border-border bg-secondary/15 flex justify-end gap-2 shrink-0">
              <SetupActionButton
                type="button"
                onClick={() => setIsEditorOpen(false)}
                disabled={saving}
              >
                <span>Cancel</span>
              </SetupActionButton>
              <SetupActionButton
                type="button"
                onClick={handleSaveFilter}
                disabled={saving}
                className="gap-2"
              >
                {saving ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : null}
                <span>{editingFilter ? "Save Changes" : "Create Filter"}</span>
              </SetupActionButton>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
