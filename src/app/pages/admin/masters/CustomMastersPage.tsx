import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router";
import {
  ChevronLeft,
  Layers,
  Loader2,
  Plus,
  Trash2,
  Pencil,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  customMastersApi,
  type CustomMasterCatalogModule,
  type CustomMasterDefinition,
  type CustomMasterValue,
} from "../../../modules/masters/customMastersApi";

function slugifyFieldKey(name: string) {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "");
}

export function CustomMastersPage() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [catalog, setCatalog] = useState<CustomMasterCatalogModule[]>([]);
  const [definitions, setDefinitions] = useState<CustomMasterDefinition[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [values, setValues] = useState<CustomMasterValue[]>([]);
  const [valuesLoading, setValuesLoading] = useState(false);

  const [defModalOpen, setDefModalOpen] = useState(false);
  const [editingDef, setEditingDef] = useState<CustomMasterDefinition | null>(null);
  const [defForm, setDefForm] = useState({
    name: "",
    code: "",
    description: "",
    module: "employee",
    section: "profile-address",
    field_key: "",
    sort_order: 0,
    is_active: true,
  });
  const [savingDef, setSavingDef] = useState(false);

  const [valueModalOpen, setValueModalOpen] = useState(false);
  const [editingValue, setEditingValue] = useState<CustomMasterValue | null>(null);
  const [valueForm, setValueForm] = useState({
    code: "",
    label: "",
    sort_order: 0,
    is_active: true,
  });
  const [savingValue, setSavingValue] = useState(false);

  const selected = useMemo(
    () => definitions.find((d) => d.id === selectedId) ?? null,
    [definitions, selectedId],
  );

  const sectionOptions = useMemo(() => {
    const mod = catalog.find((m) => m.value === defForm.module);
    return mod?.sections ?? [];
  }, [catalog, defForm.module]);

  const loadDefinitions = useCallback(async () => {
    setLoading(true);
    try {
      const [cat, defs] = await Promise.all([
        customMastersApi.getCatalog(),
        customMastersApi.listDefinitions({ include_inactive: true }),
      ]);
      setCatalog(cat.modules || []);
      setDefinitions(defs);
      if (defs.length && !selectedId) {
        setSelectedId(defs[0].id);
      }
    } catch (err: any) {
      toast.error(err?.message || "Failed to load custom masters");
    } finally {
      setLoading(false);
    }
  }, [selectedId]);

  const loadValues = useCallback(async (definitionId: string) => {
    setValuesLoading(true);
    try {
      const rows = await customMastersApi.listValues(definitionId, true);
      setValues(rows);
    } catch (err: any) {
      toast.error(err?.message || "Failed to load values");
      setValues([]);
    } finally {
      setValuesLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDefinitions();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (selectedId) loadValues(selectedId);
    else setValues([]);
  }, [selectedId, loadValues]);

  const openCreateDef = () => {
    setEditingDef(null);
    setDefForm({
      name: "",
      code: "",
      description: "",
      module: "employee",
      section: "profile-address",
      field_key: "",
      sort_order: 0,
      is_active: true,
    });
    setDefModalOpen(true);
  };

  const openEditDef = (def: CustomMasterDefinition) => {
    setEditingDef(def);
    setDefForm({
      name: def.name,
      code: def.code,
      description: def.description || "",
      module: def.module,
      section: def.section,
      field_key: def.field_key,
      sort_order: def.sort_order ?? 0,
      is_active: def.is_active,
    });
    setDefModalOpen(true);
  };

  const saveDefinition = async () => {
    if (!defForm.name.trim()) {
      toast.error("Name is required");
      return;
    }
    const fieldKey = defForm.field_key.trim() || slugifyFieldKey(defForm.name);
    const code = defForm.code.trim() || fieldKey.toUpperCase();
    setSavingDef(true);
    try {
      if (editingDef) {
        await customMastersApi.updateDefinition(editingDef.id, {
          ...defForm,
          code,
          field_key: fieldKey,
        });
        toast.success("Custom master updated");
      } else {
        const created = await customMastersApi.createDefinition({
          ...defForm,
          code,
          field_key: fieldKey,
        });
        setSelectedId(created.id);
        toast.success("Custom master created");
      }
      setDefModalOpen(false);
      await loadDefinitions();
    } catch (err: any) {
      toast.error(err?.message || "Failed to save custom master");
    } finally {
      setSavingDef(false);
    }
  };

  const deleteDefinition = async (def: CustomMasterDefinition) => {
    if (!confirm(`Delete custom master "${def.name}"?`)) return;
    try {
      await customMastersApi.deleteDefinition(def.id);
      toast.success("Custom master deleted");
      if (selectedId === def.id) setSelectedId(null);
      await loadDefinitions();
    } catch (err: any) {
      toast.error(err?.message || "Failed to delete");
    }
  };

  const openCreateValue = () => {
    setEditingValue(null);
    setValueForm({ code: "", label: "", sort_order: 0, is_active: true });
    setValueModalOpen(true);
  };

  const openEditValue = (row: CustomMasterValue) => {
    setEditingValue(row);
    setValueForm({
      code: row.code,
      label: row.label,
      sort_order: row.sort_order ?? 0,
      is_active: row.is_active,
    });
    setValueModalOpen(true);
  };

  const saveValue = async () => {
    if (!selectedId) return;
    if (!valueForm.label.trim()) {
      toast.error("Label is required");
      return;
    }
    const code =
      valueForm.code.trim() ||
      valueForm.label.trim().toUpperCase().replace(/\s+/g, "_").slice(0, 50);
    setSavingValue(true);
    try {
      if (editingValue) {
        await customMastersApi.updateValue(editingValue.id, { ...valueForm, code });
        toast.success("Value updated");
      } else {
        await customMastersApi.createValue(selectedId, { ...valueForm, code });
        toast.success("Value added");
      }
      setValueModalOpen(false);
      await loadValues(selectedId);
      await loadDefinitions();
    } catch (err: any) {
      toast.error(err?.message || "Failed to save value");
    } finally {
      setSavingValue(false);
    }
  };

  const deleteValue = async (row: CustomMasterValue) => {
    if (!selectedId || !confirm(`Delete value "${row.label}"?`)) return;
    try {
      await customMastersApi.deleteValue(row.id);
      toast.success("Value deleted");
      await loadValues(selectedId);
      await loadDefinitions();
    } catch (err: any) {
      toast.error(err?.message || "Failed to delete value");
    }
  };

  return (
    <div className="p-6 space-y-4">
      <div className="rounded-xl border border-white/10 bg-[#0f2744] p-4 text-neutral-100 shadow-xl">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate("/superadmin/masters")}
            className="flex items-center justify-center h-7 w-7 rounded-lg bg-white/10 text-neutral-300 hover:bg-white/20 hover:text-white transition-colors"
            aria-label="Back to Masters"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <div className="flex items-center gap-2">
            <Layers className="h-4 w-4" />
            <h1 className="text-lg font-semibold tracking-tight">Custom Masters</h1>
          </div>
        </div>
        <p className="mt-1 text-xs text-neutral-400 pl-10">
          Create masters without new database tables. Choose module and section so the dropdown
          appears only where configured (e.g. Employee → Address).
        </p>
      </div>

      <div className="flex justify-end">
        <button
          type="button"
          onClick={openCreateDef}
          className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-primary text-primary-foreground hover:bg-primary/95"
        >
          <Plus className="w-3.5 h-3.5" /> New Custom Master
        </button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-16 text-muted-foreground gap-2 text-sm">
          <Loader2 className="w-4 h-4 animate-spin" /> Loading…
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-[300px_minmax(0,1fr)]">
          <aside className="flat-card bg-card border border-border rounded-xl p-3 h-fit">
            <p className="mb-2 px-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              Definitions ({definitions.length})
            </p>
            <nav className="space-y-1 max-h-[calc(100vh-280px)] overflow-y-auto">
              {definitions.length === 0 ? (
                <div className="rounded-lg border border-dashed border-border px-3 py-6 text-xs text-muted-foreground text-center">
                  No custom masters yet. Create one to get started.
                </div>
              ) : (
                definitions.map((def) => (
                  <button
                    key={def.id}
                    type="button"
                    onClick={() => setSelectedId(def.id)}
                    className={`w-full text-left rounded-lg px-2.5 py-2 text-xs transition-colors ${
                      selectedId === def.id
                        ? "bg-primary/10 text-foreground border border-primary/30"
                        : "hover:bg-secondary text-muted-foreground border border-transparent"
                    }`}
                  >
                    <div className="font-semibold text-foreground truncate">{def.name}</div>
                    <div className="text-[10px] mt-0.5 truncate">
                      {def.module_label || def.module} · {def.section_label || def.section}
                      {" · "}
                      {def.values_count ?? 0} values
                      {!def.is_active ? " · inactive" : ""}
                    </div>
                  </button>
                ))
              )}
            </nav>
          </aside>

          <div className="flat-card bg-card border border-border rounded-xl p-4 space-y-4">
            {!selected ? (
              <p className="text-sm text-muted-foreground py-10 text-center">
                Select a custom master to manage its values.
              </p>
            ) : (
              <>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-bold text-foreground">{selected.name}</h2>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Code: {selected.code} · Field key: {selected.field_key}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Shows in: {selected.module_label || selected.module} →{" "}
                      {selected.section_label || selected.section}
                    </p>
                    {selected.description ? (
                      <p className="text-xs text-muted-foreground mt-1">{selected.description}</p>
                    ) : null}
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openEditDef(selected)}
                      className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold border border-border rounded-lg hover:bg-secondary"
                    >
                      <Pencil className="w-3 h-3" /> Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteDefinition(selected)}
                      className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold border border-rose-200 text-rose-600 rounded-lg hover:bg-rose-50"
                    >
                      <Trash2 className="w-3 h-3" /> Delete
                    </button>
                    <button
                      type="button"
                      onClick={openCreateValue}
                      className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold bg-primary text-primary-foreground rounded-lg"
                    >
                      <Plus className="w-3 h-3" /> Add Value
                    </button>
                  </div>
                </div>

                {valuesLoading ? (
                  <div className="flex items-center gap-2 text-xs text-muted-foreground py-6">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" /> Loading values…
                  </div>
                ) : (
                  <div className="overflow-x-auto border border-border rounded-lg">
                    <table className="w-full text-xs">
                      <thead className="bg-secondary/50 text-muted-foreground uppercase tracking-wider">
                        <tr>
                          <th className="text-left px-3 py-2 font-semibold">Code</th>
                          <th className="text-left px-3 py-2 font-semibold">Label</th>
                          <th className="text-left px-3 py-2 font-semibold">Order</th>
                          <th className="text-left px-3 py-2 font-semibold">Status</th>
                          <th className="text-right px-3 py-2 font-semibold">Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {values.length === 0 ? (
                          <tr>
                            <td colSpan={5} className="px-3 py-8 text-center text-muted-foreground">
                              No values yet. Add labels that will appear in the dropdown.
                            </td>
                          </tr>
                        ) : (
                          values.map((row) => (
                            <tr key={row.id} className="border-t border-border">
                              <td className="px-3 py-2 font-medium text-foreground">{row.code}</td>
                              <td className="px-3 py-2 text-foreground">{row.label}</td>
                              <td className="px-3 py-2 text-muted-foreground">{row.sort_order}</td>
                              <td className="px-3 py-2">
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                    row.is_active
                                      ? "bg-emerald-500/10 text-emerald-600"
                                      : "bg-slate-500/10 text-slate-500"
                                  }`}
                                >
                                  {row.is_active ? "Active" : "Inactive"}
                                </span>
                              </td>
                              <td className="px-3 py-2 text-right space-x-2">
                                <button
                                  type="button"
                                  onClick={() => openEditValue(row)}
                                  className="text-primary font-semibold hover:underline"
                                >
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  onClick={() => deleteValue(row)}
                                  className="text-rose-500 font-semibold hover:underline"
                                >
                                  Delete
                                </button>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* Definition modal */}
      {defModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="bg-card border border-border w-full max-w-md rounded-2xl shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3 border-b border-border">
              <h3 className="font-bold text-sm text-foreground">
                {editingDef ? "Edit Custom Master" : "New Custom Master"}
              </h3>
              <button type="button" onClick={() => setDefModalOpen(false)}>
                <X className="w-4 h-4 text-muted-foreground" />
              </button>
            </div>
            <div className="p-5 space-y-3 max-h-[70vh] overflow-y-auto">
              <div className="space-y-1">
                <label className="text-[10px] font-bold uppercase text-muted-foreground">Name *</label>
                <input
                  value={defForm.name}
                  onChange={(e) => {
                    const name = e.target.value;
                    setDefForm((f) => ({
                      ...f,
                      name,
                      field_key: f.field_key || slugifyFieldKey(name),
                      code: f.code || slugifyFieldKey(name).toUpperCase(),
                    }));
                  }}
                  className="w-full text-xs border border-border rounded-lg px-3 py-2 bg-secondary outline-none"
                  placeholder="e.g. Residence Type"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold uppercase text-muted-foreground">Code</label>
                  <input
                    value={defForm.code}
                    onChange={(e) => setDefForm((f) => ({ ...f, code: e.target.value }))}
                    className="w-full text-xs border border-border rounded-lg px-3 py-2 bg-secondary outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold uppercase text-muted-foreground">Field Key</label>
                  <input
                    value={defForm.field_key}
                    onChange={(e) => setDefForm((f) => ({ ...f, field_key: e.target.value }))}
                    className="w-full text-xs border border-border rounded-lg px-3 py-2 bg-secondary outline-none"
                  />
                </div>
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-bold uppercase text-muted-foreground">Description</label>
                <textarea
                  value={defForm.description}
                  onChange={(e) => setDefForm((f) => ({ ...f, description: e.target.value }))}
                  className="w-full text-xs border border-border rounded-lg px-3 py-2 bg-secondary outline-none min-h-[60px]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold uppercase text-muted-foreground">Module *</label>
                  <select
                    value={defForm.module}
                    onChange={(e) => {
                      const module = e.target.value;
                      const sections = catalog.find((m) => m.value === module)?.sections ?? [];
                      setDefForm((f) => ({
                        ...f,
                        module,
                        section: sections[0]?.value || "general",
                      }));
                    }}
                    className="w-full text-xs border border-border rounded-lg px-3 py-2 bg-secondary outline-none"
                  >
                    {(catalog.length ? catalog : [{ value: "employee", label: "Employee", sections: [] }]).map(
                      (m) => (
                        <option key={m.value} value={m.value}>
                          {m.label}
                        </option>
                      ),
                    )}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold uppercase text-muted-foreground">Section *</label>
                  <select
                    value={defForm.section}
                    onChange={(e) => setDefForm((f) => ({ ...f, section: e.target.value }))}
                    className="w-full text-xs border border-border rounded-lg px-3 py-2 bg-secondary outline-none"
                  >
                    {sectionOptions.map((s) => (
                      <option key={s.value} value={s.value}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="flex items-center gap-2 pt-1">
                <input
                  id="def-active"
                  type="checkbox"
                  checked={defForm.is_active}
                  onChange={(e) => setDefForm((f) => ({ ...f, is_active: e.target.checked }))}
                />
                <label htmlFor="def-active" className="text-xs text-foreground">
                  Active
                </label>
              </div>
            </div>
            <div className="flex justify-end gap-2 px-5 py-3 border-t border-border bg-secondary/20">
              <button
                type="button"
                onClick={() => setDefModalOpen(false)}
                className="px-3 py-1.5 text-xs font-semibold text-muted-foreground"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={savingDef}
                onClick={saveDefinition}
                className="px-3 py-1.5 text-xs font-bold rounded-lg bg-primary text-primary-foreground disabled:opacity-60"
              >
                {savingDef ? "Saving…" : "Save"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Value modal */}
      {valueModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="bg-card border border-border w-full max-w-sm rounded-2xl shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3 border-b border-border">
              <h3 className="font-bold text-sm text-foreground">
                {editingValue ? "Edit Value" : "Add Value"}
              </h3>
              <button type="button" onClick={() => setValueModalOpen(false)}>
                <X className="w-4 h-4 text-muted-foreground" />
              </button>
            </div>
            <div className="p-5 space-y-3">
              <div className="space-y-1">
                <label className="text-[10px] font-bold uppercase text-muted-foreground">Label *</label>
                <input
                  value={valueForm.label}
                  onChange={(e) => setValueForm((f) => ({ ...f, label: e.target.value }))}
                  className="w-full text-xs border border-border rounded-lg px-3 py-2 bg-secondary outline-none"
                  placeholder="e.g. Owned"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-bold uppercase text-muted-foreground">Code</label>
                <input
                  value={valueForm.code}
                  onChange={(e) => setValueForm((f) => ({ ...f, code: e.target.value }))}
                  className="w-full text-xs border border-border rounded-lg px-3 py-2 bg-secondary outline-none"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-bold uppercase text-muted-foreground">Sort Order</label>
                <input
                  type="number"
                  value={valueForm.sort_order}
                  onChange={(e) =>
                    setValueForm((f) => ({ ...f, sort_order: Number(e.target.value) || 0 }))
                  }
                  className="w-full text-xs border border-border rounded-lg px-3 py-2 bg-secondary outline-none"
                />
              </div>
              <div className="flex items-center gap-2">
                <input
                  id="val-active"
                  type="checkbox"
                  checked={valueForm.is_active}
                  onChange={(e) => setValueForm((f) => ({ ...f, is_active: e.target.checked }))}
                />
                <label htmlFor="val-active" className="text-xs text-foreground">
                  Active
                </label>
              </div>
            </div>
            <div className="flex justify-end gap-2 px-5 py-3 border-t border-border bg-secondary/20">
              <button
                type="button"
                onClick={() => setValueModalOpen(false)}
                className="px-3 py-1.5 text-xs font-semibold text-muted-foreground"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={savingValue}
                onClick={saveValue}
                className="px-3 py-1.5 text-xs font-bold rounded-lg bg-primary text-primary-foreground disabled:opacity-60"
              >
                {savingValue ? "Saving…" : "Save"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
