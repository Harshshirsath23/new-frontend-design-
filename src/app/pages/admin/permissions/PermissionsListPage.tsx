import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronDown, ChevronRight, Copy, Shield } from "lucide-react";
import { fetchPermissions } from "@/api/securityApi";

const MODULE_BORDER: Record<string, string> = {
  LEAVE: "border-l-purple-500",
  EMPLOYEE: "border-l-blue-500",
  ATTENDANCE: "border-l-teal-500",
  PAYROLL: "border-l-green-500",
  DOCUMENTS: "border-l-orange-500",
  ADMIN: "border-l-red-500",
  COMMUNICATION: "border-l-indigo-500",
};

export function PermissionsListPage() {
  const [search, setSearch] = useState("");
  const [expandedModules, setExpandedModules] = useState<Set<string>>(new Set());
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const { data: permissions = [], isLoading } = useQuery({
    queryKey: ["permissions"],
    queryFn: () => fetchPermissions(),
  });

  const grouped = useMemo(() => {
    const filtered = permissions.filter((perm) => {
      const q = search.trim().toLowerCase();
      if (!q) return true;
      const label = (perm.label || perm.description || "").toLowerCase();
      return (
        perm.permission_code.toLowerCase().includes(q) ||
        label.includes(q) ||
        perm.module.toLowerCase().includes(q)
      );
    });

    return filtered.reduce<Record<string, typeof permissions>>((acc, perm) => {
      const module = perm.module || "OTHER";
      acc[module] = acc[module] || [];
      acc[module].push(perm);
      return acc;
    }, {});
  }, [permissions, search]);

  const copyCode = async (code: string) => {
    await navigator.clipboard.writeText(code);
    setCopiedCode(code);
    window.setTimeout(() => setCopiedCode(null), 1500);
  };

  const toggleModule = (module: string) => {
    setExpandedModules((prev) => {
      const next = new Set(prev);
      if (next.has(module)) next.delete(module);
      else next.add(module);
      return next;
    });
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center gap-3">
        <Shield className="h-7 w-7 text-[#4F2D7F]" />
        <div>
          <h1 className="text-2xl font-semibold text-foreground">Permission Reference</h1>
          <p className="text-sm text-muted-foreground mt-1">
            All system permissions grouped by module. Click a code to copy.
          </p>
        </div>
      </div>

      <input
        type="search"
        placeholder="Filter permissions..."
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className="w-full max-w-lg rounded-lg border border-border bg-background px-3 py-2 text-sm"
      />

      {isLoading ? (
        <p className="text-sm text-muted-foreground">Loading permissions...</p>
      ) : (
        <div className="space-y-3">
          {Object.entries(grouped)
            .sort(([a], [b]) => a.localeCompare(b))
            .map(([module, items]) => {
              const expanded = expandedModules.has(module) || Boolean(search.trim());
              const border = MODULE_BORDER[module] ?? "border-l-gray-400";
              return (
                <div
                  key={module}
                  className={`rounded-xl border border-border border-l-4 ${border} overflow-hidden bg-card`}
                >
                  <button
                    type="button"
                    className="w-full flex items-center justify-between px-4 py-3 bg-muted/30 hover:bg-muted/50"
                    onClick={() => toggleModule(module)}
                  >
                    <span className="font-semibold text-sm">{module}</span>
                    <span className="flex items-center gap-2 text-xs text-muted-foreground">
                      {items.length} permissions
                      {expanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                    </span>
                  </button>
                  {expanded && (
                    <table className="w-full text-sm">
                      <thead className="text-left text-muted-foreground">
                        <tr className="border-t border-border">
                          <th className="px-4 py-2 font-medium">Code</th>
                          <th className="px-4 py-2 font-medium">Label</th>
                          <th className="px-4 py-2 font-medium">Description</th>
                        </tr>
                      </thead>
                      <tbody>
                        {items.map((perm) => (
                          <tr key={perm.id} className="border-t border-border">
                            <td className="px-4 py-2">
                              <button
                                type="button"
                                onClick={() => void copyCode(perm.permission_code)}
                                className="inline-flex items-center gap-1 font-mono text-xs text-[#4F2D7F] hover:underline"
                              >
                                {perm.permission_code}
                                <Copy className="h-3 w-3" />
                              </button>
                              {copiedCode === perm.permission_code && (
                                <span className="ml-2 text-xs text-emerald-600">Copied!</span>
                              )}
                            </td>
                            <td className="px-4 py-2">{perm.label || "—"}</td>
                            <td className="px-4 py-2 text-muted-foreground">
                              {perm.description || "—"}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              );
            })}
        </div>
      )}
    </div>
  );
}
