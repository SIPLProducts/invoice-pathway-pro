import { getPath } from "./getPath";

export function grnResultDocuments(data: unknown): Record<string, unknown>[] {
  if (!data || typeof data !== "object") return [];
  const value = (data as Record<string, unknown>).value;
  const rows = Array.isArray(value) ? value : [data];
  const seen = new Set<string>();
  return rows.filter((row): row is Record<string, unknown> => {
    if (!row || typeof row !== "object") return false;
    const key = JSON.stringify(["gate_id", "material_doc", "material_doc_year", "service_entry_sheet"].map((k) => getPath(row, k)));
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}