import { useCallback, useEffect, useMemo, useState } from "react";
import { Navigate, useNavigate, useParams } from "react-router";
import { ChevronLeft, Plus, Search, Settings2, X } from "lucide-react";
import { toast } from "sonner";
import { MASTER_CATEGORIES, getMasterConfig } from "../../../modules/masters/config";
import {
  customMastersApi,
  type CustomMasterCatalogModule,
  type CustomMasterDefinition,
} from "../../../modules/masters/customMastersApi";
import { Input } from "../../../components/ui/input";
import { MasterTable } from "./MasterTable";
import { CustomMasterValuesTable } from "./CustomMasterValuesTable";
import { cn } from "../../../components/ui/utils";

const CUSTOM_PREFIX = "cm-";

/** Map Masters UI category key → custom master module code */
const CATEGORY_TO_MODULE: Record<string, string> = {
  employee: "employee",
  attendance: "attendance",
  leave: "leave",
  payroll: "payroll",
  organization: "organization",
  recruitment: "recruitment",
  documents: "documents",
};

const GENERAL_SUB = [{ value: "general", label: "General (no specific subsection)" }];

/** Local fallback so Section/Subsection always show even if catalog API fails */
const FALLBACK_CATALOG: CustomMasterCatalogModule[] = [
  {
    value: "employee",
    label: "Employee",
    sections: [
      {
        value: "profile-personal",
        label: "Personal Details",
        subsections: [{ value: "general", label: "General / Basic Info" }],
      },
      {
        value: "profile-address",
        label: "Address Details",
        subsections: [
          { value: "current-address", label: "Current Address" },
          { value: "permanent-address", label: "Permanent Address" },
        ],
      },
      {
        value: "profile-work",
        label: "Work / Employment",
        subsections: [{ value: "general", label: "General / Employment Info" }],
      },
      {
        value: "profile-family",
        label: "Family Details",
        subsections: [{ value: "general", label: "Family Members" }],
      },
      {
        value: "profile-education",
        label: "Education",
        subsections: [{ value: "general", label: "Qualifications" }],
      },
      {
        value: "profile-bank",
        label: "Bank Details",
        subsections: [
          { value: "bank-account", label: "Bank Account" },
          { value: "statutory-documents", label: "Statutory Documents" },
          { value: "statutory-info", label: "Statutory Info (PF / ESI / LWF)" },
        ],
      },
      {
        value: "profile-documents",
        label: "Documents",
        subsections: [
          { value: "document-management", label: "Document Management" },
          { value: "final-document-submission", label: "Final Document Submission" },
        ],
      },
      {
        value: "profile-languages",
        label: "Language Details",
        subsections: [{ value: "general", label: "Language Rows" }],
      },
      {
        value: "profile-medical",
        label: "Emergency & Medical",
        subsections: [
          { value: "emergency-contact", label: "Emergency Contact" },
          { value: "has-any-disease", label: "Has Any Disease?" },
          { value: "surgery-or-operation", label: "Any Surgery or Operation?" },
          { value: "any-allergies", label: "Any Allergies?" },
        ],
      },
    ],
  },
  {
    value: "attendance",
    label: "Attendance",
    sections: [{ value: "general", label: "General", subsections: GENERAL_SUB }],
  },
  {
    value: "leave",
    label: "Leave",
    sections: [{ value: "general", label: "General", subsections: GENERAL_SUB }],
  },
  {
    value: "payroll",
    label: "Payroll",
    sections: [{ value: "general", label: "General", subsections: GENERAL_SUB }],
  },
  {
    value: "organization",
    label: "Organization",
    sections: [{ value: "general", label: "General", subsections: GENERAL_SUB }],
  },
  {
    value: "recruitment",
    label: "Recruitment",
    sections: [{ value: "general", label: "General", subsections: GENERAL_SUB }],
  },
  {
    value: "documents",
    label: "Documents",
    sections: [{ value: "general", label: "General", subsections: GENERAL_SUB }],
  },
];

function isCustomMasterKey(key: string) {
  return key.startsWith(CUSTOM_PREFIX);
}

function customMasterKey(id: string) {
  return `${CUSTOM_PREFIX}${id}`;
}

function customMasterIdFromKey(key: string) {
  return key.slice(CUSTOM_PREFIX.length);
}

function slugifyFieldKey(name: string) {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "");
}

export function MasterLayout() {
  const navigate = useNavigate();
  const { category = "", masterName = "" } = useParams();
  const [masterSearch, setMasterSearch] = useState("");
  const [customDefs, setCustomDefs] = useState<CustomMasterDefinition[]>([]);
  const [catalog, setCatalog] = useState<CustomMasterCatalogModule[]>([]);
  const [createOpen, setCreateOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [createForm, setCreateForm] = useState({
    name: "",
    code: "",
    description: "",
    section: "profile-address",
    subsection: "current-address",
    field_key: "",
  });

  const currentCategory = MASTER_CATEGORIES.find((c) => c.key === category);
  const fallbackCategory = MASTER_CATEGORIES[0];
  const fallbackMaster = fallbackCategory?.masters[0];
  const moduleCode = CATEGORY_TO_MODULE[category] || category;
  const supportsCustom = Boolean(CATEGORY_TO_MODULE[category]);

  const isCustomSelected = isCustomMasterKey(masterName);
  const selectedCustomId = isCustomSelected ? customMasterIdFromKey(masterName) : null;
  const selectedCustom = customDefs.find((d) => d.id === selectedCustomId) ?? null;
  const selectedConfig =
    !isCustomSelected && currentCategory
      ? getMasterConfig(category, masterName)
      : null;

  const loadCustom = useCallback(async () => {
    if (!supportsCustom) {
      setCustomDefs([]);
      setCatalog(FALLBACK_CATALOG);
      return;
    }

    // Catalog is static — load separately so defs API errors don't empty Section dropdown
    try {
      const cat = await customMastersApi.getCatalog();
      const modules = cat?.modules?.length ? cat.modules : FALLBACK_CATALOG;
      setCatalog(modules);
    } catch {
      setCatalog(FALLBACK_CATALOG);
    }

    try {
      const defs = await customMastersApi.listDefinitions({
        module: moduleCode,
        include_inactive: true,
      });
      setCustomDefs(defs.filter((d) => d.module === moduleCode));
    } catch {
      // Non-fatal — predefined masters + create form still work
      setCustomDefs([]);
    }
  }, [moduleCode, supportsCustom]);

  useEffect(() => {
    loadCustom();
  }, [loadCustom]);

  const sectionOptions = useMemo(() => {
    const mod =
      catalog.find((m) => m.value === moduleCode) ||
      FALLBACK_CATALOG.find((m) => m.value === moduleCode);
    return mod?.sections ?? FALLBACK_CATALOG.find((m) => m.value === "employee")?.sections ?? [];
  }, [catalog, moduleCode]);

  const subsectionOptions = useMemo(() => {
    const section = sectionOptions.find((s) => s.value === createForm.section);
    const subs = section?.subsections;
    if (subs && subs.length > 0) return subs;
    return GENERAL_SUB;
  }, [sectionOptions, createForm.section]);

  // Keep subsection valid whenever section options / selection change
  useEffect(() => {
    if (!createOpen) return;
    const valid = subsectionOptions.some((s) => s.value === createForm.subsection);
    if (!valid) {
      setCreateForm((f) => ({
        ...f,
        subsection: subsectionOptions[0]?.value || "general",
      }));
    }
  }, [createOpen, createForm.subsection, subsectionOptions]);

  const categoryButtons = useMemo(
    () =>
      MASTER_CATEGORIES.map((c) => (
        <button
          key={c.key}
          type="button"
          className={cn(
            "rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors",
            c.key === category
              ? "border-border bg-secondary text-foreground"
              : "border-transparent text-muted-foreground hover:border-border hover:bg-secondary/60 hover:text-foreground",
          )}
          onClick={() => navigate(`/superadmin/masters/${c.key}/${c.masters[0]?.key}`)}
        >
          {c.label}
        </button>
      )),
    [category, navigate],
  );

  // Invalid predefined route (and not a custom master) → redirect
  if (
    !currentCategory ||
    (!isCustomSelected && !selectedConfig)
  ) {
    if (!fallbackCategory || !fallbackMaster) {
      return <div className="p-6">No masters configured.</div>;
    }
    // Wait briefly if URL looks like custom but defs still loading
    if (isCustomSelected && supportsCustom && customDefs.length === 0) {
      // fall through — may still be loading
    } else if (!isCustomSelected) {
      return (
        <Navigate
          to={`/superadmin/masters/${fallbackCategory.key}/${fallbackMaster.key}`}
          replace
        />
      );
    }
  }

  const normalizedMasterSearch = masterSearch.trim().toLowerCase();
  const filteredPredefined = (currentCategory?.masters ?? []).filter((m) =>
    normalizedMasterSearch
      ? `${m.label} ${m.apiName} ${m.key}`.toLowerCase().includes(normalizedMasterSearch)
      : true,
  );
  const filteredCustom = customDefs.filter((d) =>
    normalizedMasterSearch
      ? `${d.name} ${d.code} ${d.field_key}`.toLowerCase().includes(normalizedMasterSearch)
      : true,
  );

  const openCreate = () => {
    const defaultSection = sectionOptions[0]?.value || "general";
    const defaultSubsection =
      sectionOptions[0]?.subsections?.[0]?.value || "general";
    setCreateForm({
      name: "",
      code: "",
      description: "",
      section: defaultSection,
      subsection: defaultSubsection,
      field_key: "",
    });
    setCreateOpen(true);
  };

  const saveCreate = async () => {
    if (!createForm.name.trim()) {
      toast.error("Name is required");
      return;
    }
    if (!createForm.section) {
      toast.error("Section is required");
      return;
    }
    if (!createForm.subsection) {
      toast.error("Subsection is required");
      return;
    }
    // Always derive from current name — never reuse a stale single-letter key from typing
    const fieldKey = slugifyFieldKey(createForm.name);
    if (!fieldKey) {
      toast.error("Name must contain letters or numbers");
      return;
    }
    const code = createForm.code.trim() || fieldKey.toUpperCase();
    setSaving(true);
    try {
      const created = await customMastersApi.createDefinition({
        name: createForm.name.trim(),
        code,
        description: createForm.description,
        module: moduleCode,
        section: createForm.section,
        subsection: createForm.subsection,
        field_key: fieldKey,
        is_active: true,
        sort_order: 0,
      });
      toast.success("Master created");
      setCreateOpen(false);
      await loadCustom();
      navigate(`/superadmin/masters/${category}/${customMasterKey(created.id)}`);
    } catch (err: any) {
      const msg = String(err?.message || "");
      if (/unique|already exists|field_key/i.test(msg)) {
        toast.error(
          "A custom master already exists for this section/subsection with the same key. Change the name or pick another subsection.",
        );
      } else {
        toast.error(msg || "Failed to create master");
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="p-6 space-y-4">
      <div className="rounded-xl border border-white/10 bg-[#0f2744] p-4 text-neutral-100 shadow-xl">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate("/admin/settings")}
            className="
              flex items-center justify-center h-7 w-7 rounded-lg
              bg-white/10 text-neutral-300
              hover:bg-white/20 hover:text-white
              transition-colors duration-150 flex-shrink-0
            "
            aria-label="Back to Settings"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <div className="flex items-center gap-2">
            <Settings2 className="h-4 w-4" />
            <h1 className="text-lg font-semibold tracking-tight">Masters Management</h1>
          </div>
        </div>
        <p className="mt-1 text-xs text-neutral-400 pl-10">
          Manage departments, designations, locations, leave types and other masters.
        </p>
      </div>

      <div className="flat-card bg-card p-3">
        <div className="flex flex-wrap gap-2">{categoryButtons}</div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[280px_minmax(0,1fr)]">
        <aside className="flat-card bg-card p-3 h-fit lg:sticky lg:top-4">
          <div className="mb-2 flex items-center justify-between gap-2 px-1">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              {currentCategory?.label ?? "Masters"}
            </p>
            {supportsCustom ? (
              <button
                type="button"
                onClick={openCreate}
                className="inline-flex items-center gap-1 rounded-md border border-border bg-secondary px-2 py-1 text-[10px] font-bold text-foreground hover:bg-secondary/80"
              >
                <Plus className="h-3 w-3" />
                Create Master
              </button>
            ) : null}
          </div>
          <div className="relative mb-3">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground dark:text-muted-foreground" />
            <Input
              value={masterSearch}
              onChange={(event) => setMasterSearch(event.target.value)}
              className="h-9 pl-8 text-sm"
              placeholder="Search masters"
            />
          </div>
          <nav className="space-y-1 max-h-[calc(100vh-330px)] overflow-y-auto pr-1">
            {filteredPredefined.map((m) => {
              const active = !isCustomSelected && m.key === masterName;
              return (
                <button
                  key={m.key}
                  type="button"
                  className={cn(
                    "w-full rounded-lg border px-2.5 py-2 text-left text-xs font-medium transition-colors",
                    active
                      ? "border-border bg-secondary text-foreground"
                      : "border-transparent text-muted-foreground hover:border-border hover:bg-secondary/50 hover:text-foreground",
                  )}
                  onClick={() => navigate(`/superadmin/masters/${category}/${m.key}`)}
                >
                  {m.label}
                </button>
              );
            })}

            {filteredCustom.length > 0 ? (
              <>
                <p className="px-1 pt-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Custom Masters
                </p>
                {filteredCustom.map((d) => {
                  const key = customMasterKey(d.id);
                  const active = masterName === key;
                  return (
                    <button
                      key={d.id}
                      type="button"
                      className={cn(
                        "w-full rounded-lg border px-2.5 py-2 text-left text-xs font-medium transition-colors",
                        active
                          ? "border-border bg-secondary text-foreground"
                          : "border-transparent text-muted-foreground hover:border-border hover:bg-secondary/50 hover:text-foreground",
                      )}
                      onClick={() => navigate(`/superadmin/masters/${category}/${key}`)}
                    >
                      <span className="block truncate">{d.name}</span>
                      <span className="mt-0.5 block truncate text-[10px] opacity-70">
                        {d.section_label || d.section}
                        {d.subsection_label ? ` → ${d.subsection_label}` : d.subsection ? ` → ${d.subsection}` : ""}
                        {!d.is_active ? " · inactive" : ""}
                      </span>
                    </button>
                  );
                })}
              </>
            ) : null}

            {filteredPredefined.length === 0 && filteredCustom.length === 0 ? (
              <div className="rounded-lg border border-dashed border-border px-2.5 py-3 text-xs text-muted-foreground">
                No masters found.
              </div>
            ) : null}
          </nav>
        </aside>

        <div className="min-h-[320px]">
          {isCustomSelected ? (
            selectedCustom ? (
              <CustomMasterValuesTable
                definition={selectedCustom}
                onDefinitionUpdated={loadCustom}
              />
            ) : (
              <div className="flat-card bg-card p-8 text-sm text-muted-foreground text-center">
                Loading custom master…
              </div>
            )
          ) : selectedConfig ? (
            <MasterTable config={selectedConfig} />
          ) : (
            <div className="flat-card bg-card p-8 text-sm text-muted-foreground text-center">
              Select a master.
            </div>
          )}
        </div>
      </div>

      {createOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="bg-card border border-border w-full max-w-md rounded-2xl shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3 border-b border-border">
              <h3 className="font-bold text-sm text-foreground">Create Master</h3>
              <button type="button" onClick={() => setCreateOpen(false)}>
                <X className="w-4 h-4 text-muted-foreground" />
              </button>
            </div>
            <div className="p-5 space-y-3">
              <p className="text-[11px] text-muted-foreground">
                Creates a custom master under <strong>{currentCategory?.label}</strong> without a
                new database table. Choose the <strong>section</strong> and{" "}
                <strong>subsection</strong> where its dropdown should appear.
              </p>
              <div className="space-y-1">
                <label className="text-[10px] font-bold uppercase text-muted-foreground">Name *</label>
                <input
                  value={createForm.name}
                  onChange={(e) => {
                    const name = e.target.value;
                    setCreateForm((f) => ({
                      ...f,
                      name,
                      field_key: slugifyFieldKey(name),
                    }));
                  }}
                  className="w-full text-xs border border-border rounded-lg px-3 py-2 bg-secondary outline-none"
                  placeholder="e.g. Residence Type"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-bold uppercase text-muted-foreground">Code</label>
                <input
                  value={createForm.code}
                  onChange={(e) => setCreateForm((f) => ({ ...f, code: e.target.value }))}
                  className="w-full text-xs border border-border rounded-lg px-3 py-2 bg-secondary outline-none"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-bold uppercase text-muted-foreground">Section *</label>
                <select
                  value={createForm.section}
                  onChange={(e) => {
                    const section = e.target.value;
                    const nextSubs =
                      sectionOptions.find((s) => s.value === section)?.subsections ?? [];
                    setCreateForm((f) => ({
                      ...f,
                      section,
                      subsection: nextSubs[0]?.value || "general",
                    }));
                  }}
                  className="w-full text-xs border border-border rounded-lg px-3 py-2 bg-secondary outline-none"
                >
                  {sectionOptions.map((s) => (
                    <option key={s.value} value={s.value}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-bold uppercase text-muted-foreground">
                  Subsection *
                </label>
                <select
                  value={createForm.subsection}
                  onChange={(e) => setCreateForm((f) => ({ ...f, subsection: e.target.value }))}
                  className="w-full text-xs border border-border rounded-lg px-3 py-2 bg-secondary outline-none"
                >
                  {subsectionOptions.map((s) => (
                    <option key={s.value} value={s.value}>
                      {s.label}
                    </option>
                  ))}
                </select>
                <p className="text-[10px] text-muted-foreground">
                  {subsectionOptions.length === 1 && subsectionOptions[0].value === "general"
                    ? "This section has no specific areas — master will show under General."
                    : "Exact place inside the section (updates when you change Section)."}
                </p>
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-bold uppercase text-muted-foreground">Description</label>
                <textarea
                  value={createForm.description}
                  onChange={(e) => setCreateForm((f) => ({ ...f, description: e.target.value }))}
                  className="w-full text-xs border border-border rounded-lg px-3 py-2 bg-secondary outline-none min-h-[60px]"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 px-5 py-3 border-t border-border bg-secondary/20">
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="px-3 py-1.5 text-xs font-semibold text-muted-foreground"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={saveCreate}
                className="px-3 py-1.5 text-xs font-bold rounded-lg bg-primary text-primary-foreground disabled:opacity-60"
              >
                {saving ? "Creating…" : "Create"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
