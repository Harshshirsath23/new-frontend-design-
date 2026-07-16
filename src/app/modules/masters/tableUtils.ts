import type { MasterRecord, MasterTableColumnConfig } from "./types";

export function normalizeTableColumns(
  columns?: Array<string | MasterTableColumnConfig>,
): MasterTableColumnConfig[] {
  if (!columns?.length) {
    return [
      { key: "code", label: "Code", sortable: true, render: "code" },
      { key: "label", label: "Label / Name", sortable: true, render: "label", altKeys: ["name"] },
      { key: "is_active", label: "Active", render: "status" },
    ];
  }

  return columns.map((col) => (typeof col === "string" ? { key: col, label: col.replaceAll("_", " ") } : col));
}

function formatScalarCellValue(value: unknown): string | null {
  if (value === undefined || value === null || value === "") return null;
  if (Array.isArray(value)) return value.map(String).join(", ");
  if (typeof value === "object") {
    const obj = value as Record<string, unknown>;
    for (const nestedKey of ["display_label", "label", "name", "title", "code"]) {
      const nested = obj[nestedKey];
      if (nested !== undefined && nested !== null && nested !== "") {
        return String(nested);
      }
    }
    return null;
  }
  return String(value);
}

export function getCellValue(record: MasterRecord, column: MasterTableColumnConfig): string {
  const keys = [column.key, ...(column.altKeys ?? [])];
  for (const key of keys) {
    const formatted = formatScalarCellValue(record[key]);
    if (formatted !== null) return formatted;
  }
  return "-";
}

export function formatDateTime(value: unknown) {
  if (!value) return "-";
  const date = new Date(String(value));
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleString();
}

export function sortRecords(records: MasterRecord[], column: MasterTableColumnConfig, direction: "asc" | "desc") {
  const factor = direction === "asc" ? 1 : -1;
  return [...records].sort((a, b) => {
    const av = getCellValue(a, column).toLowerCase();
    const bv = getCellValue(b, column).toLowerCase();
    if (av < bv) return -1 * factor;
    if (av > bv) return 1 * factor;
    return 0;
  });
}
