import { useCallback, useEffect, useMemo, useState } from "react";
import { Edit3, Loader2, Plus, Search, ToggleLeft, ToggleRight, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "../../../components/ui/badge";
import { Button } from "../../../components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "../../../components/ui/dialog";
import { Input } from "../../../components/ui/input";
import { Label } from "../../../components/ui/label";
import { Switch } from "../../../components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../../../components/ui/table";
import {
  customMastersApi,
  type CustomMasterDefinition,
  type CustomMasterValue,
} from "../../../modules/masters/customMastersApi";

/**
 * Values table for a custom master — same UX as predefined masters:
 * Code | Label / Name | Active | Actions (Edit / Deactivate / Delete)
 */
export function CustomMasterValuesTable({
  definition,
  onDefinitionUpdated,
}: {
  definition: CustomMasterDefinition;
  onDefinitionUpdated?: () => void;
}) {
  const [search, setSearch] = useState("");
  const [activeOnly, setActiveOnly] = useState(false);
  const [rows, setRows] = useState<CustomMasterValue[]>([]);
  const [loading, setLoading] = useState(true);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState<CustomMasterValue | null>(null);
  const [form, setForm] = useState({ code: "", label: "", is_active: true });
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await customMastersApi.listValues(definition.id, true);
      setRows(data);
    } catch (err: any) {
      toast.error(err?.message || "Failed to load values");
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [definition.id]);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (activeOnly && !r.is_active) return false;
      if (!q) return true;
      return `${r.code} ${r.label}`.toLowerCase().includes(q);
    });
  }, [rows, search, activeOnly]);

  const openCreate = () => {
    setEditing(null);
    setForm({ code: "", label: "", is_active: true });
    setEditorOpen(true);
  };

  const openEdit = (row: CustomMasterValue) => {
    setEditing(row);
    setForm({
      code: row.code,
      label: row.label,
      is_active: row.is_active,
    });
    setEditorOpen(true);
  };

  const save = async () => {
    if (!form.label.trim()) {
      toast.error("Label is required");
      return;
    }
    const code =
      form.code.trim() ||
      form.label.trim().toUpperCase().replace(/\s+/g, "_").slice(0, 50);
    setSaving(true);
    try {
      if (editing) {
        await customMastersApi.updateValue(editing.id, { ...form, code });
        toast.success("Value updated");
      } else {
        await customMastersApi.createValue(definition.id, { ...form, code });
        toast.success("Value created");
      }
      setEditorOpen(false);
      await load();
      onDefinitionUpdated?.();
    } catch (err: any) {
      toast.error(err?.message || "Failed to save value");
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (row: CustomMasterValue) => {
    try {
      await customMastersApi.updateValue(row.id, { is_active: !row.is_active });
      toast.success(row.is_active ? "Deactivated" : "Activated");
      await load();
    } catch (err: any) {
      toast.error(err?.message || "Failed to update status");
    }
  };

  const remove = async (row: CustomMasterValue) => {
    if (!confirm(`Delete value "${row.label}"?`)) return;
    try {
      await customMastersApi.deleteValue(row.id);
      toast.success("Value deleted");
      await load();
      onDefinitionUpdated?.();
    } catch (err: any) {
      toast.error(err?.message || "Failed to delete");
    }
  };

  return (
    <div className="space-y-4">
      <div className="flat-card bg-card p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-foreground">{definition.name}</h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              Custom master · {definition.module_label || definition.module} →{" "}
              {definition.section_label || definition.section}
              {definition.description ? ` · ${definition.description}` : ""}
            </p>
          </div>
          <Button size="sm" className="h-8 gap-1.5" onClick={openCreate}>
            <Plus className="h-3.5 w-3.5" />
            Add Value
          </Button>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-9 pl-8 text-sm"
              placeholder="Search values"
            />
          </div>
          <label className="flex items-center gap-2 text-xs text-muted-foreground">
            <Switch checked={activeOnly} onCheckedChange={setActiveOnly} />
            Active only
          </label>
        </div>
      </div>

      <div className="flat-card overflow-hidden bg-card rounded-xl border border-border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>CODE</TableHead>
              <TableHead>LABEL / NAME</TableHead>
              <TableHead>ACTIVE</TableHead>
              <TableHead className="text-right">ACTIONS</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={4}>
                  <div className="flex items-center gap-2 py-6 text-muted-foreground text-sm">
                    <Loader2 className="h-4 w-4 animate-spin" /> Loading…
                  </div>
                </TableCell>
              </TableRow>
            ) : filtered.length === 0 ? (
              <TableRow>
                <TableCell colSpan={4} className="py-8 text-center text-muted-foreground text-sm">
                  No values found. Click Add Value to create codes and labels.
                </TableCell>
              </TableRow>
            ) : (
              filtered.map((row) => (
                <TableRow key={row.id}>
                  <TableCell className="font-medium">{row.code}</TableCell>
                  <TableCell>{row.label}</TableCell>
                  <TableCell>
                    <Badge variant={row.is_active ? "secondary" : "outline"}>
                      {row.is_active ? "Active" : "Inactive"}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-1.5">
                      <Button size="sm" variant="outline" className="h-8 gap-1.5" onClick={() => openEdit(row)}>
                        <Edit3 className="h-3.5 w-3.5" />
                        Edit
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-8 gap-1.5"
                        onClick={() => toggleActive(row)}
                      >
                        {row.is_active ? (
                          <ToggleLeft className="h-3.5 w-3.5" />
                        ) : (
                          <ToggleRight className="h-3.5 w-3.5" />
                        )}
                        {row.is_active ? "Deactivate" : "Activate"}
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-8 gap-1.5"
                        onClick={() => remove(row)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Delete
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
        {!loading && filtered.length > 0 ? (
          <div className="border-t border-border px-4 py-3">
            <p className="text-xs font-medium text-muted-foreground">
              Showing 1–{filtered.length} of {filtered.length}
            </p>
          </div>
        ) : null}
      </div>

      <Dialog open={editorOpen} onOpenChange={setEditorOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit Value" : "Add Value"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div className="space-y-1.5">
              <Label className="text-xs">Label / Name *</Label>
              <Input
                value={form.label}
                onChange={(e) => setForm((f) => ({ ...f, label: e.target.value }))}
                placeholder="e.g. Female"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Code</Label>
              <Input
                value={form.code}
                onChange={(e) => setForm((f) => ({ ...f, code: e.target.value }))}
                placeholder="e.g. F (auto from label if blank)"
              />
            </div>
            <div className="flex items-center gap-2">
              <Switch
                checked={form.is_active}
                onCheckedChange={(v) => setForm((f) => ({ ...f, is_active: v }))}
              />
              <Label className="text-xs">Active</Label>
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setEditorOpen(false)}>
              Cancel
            </Button>
            <Button disabled={saving} onClick={save}>
              {saving ? "Saving…" : "Save"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
