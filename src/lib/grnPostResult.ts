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
/** Display only returned SAP identifiers; the selected gate is a fallback. */
export function grnResultDetails(documents: Record<string, unknown>[], gateId: string, cancelled = false) {
  const read = (row: Record<string, unknown>, key: string) => String(getPath(row, key) ?? "").trim();
  const reference = (row: Record<string, unknown>, docKey: string, yearKey: string) => {
    const doc = read(row, docKey);
    const year = read(row, yearKey);
    return doc ? `${doc}${year && year !== "0" ? ` / ${year}` : ""}` : "";
  };
  return (documents.length ? documents : [{}]).flatMap((row, index) => {
    const details = [{ label: "Gate ID", value: read(row, "gate_id") || gateId, newGroup: index > 0 }];
    const material = reference(row, cancelled ? "cancel_ref_doc" : "material_doc", cancelled ? "cancel_ref_year" : "material_doc_year");
    if (material) details.push({ label: "Material Document", value: material, newGroup: false });
    const reversal = cancelled ? reference(row, "material_doc", "material_doc_year") : "";
    if (reversal) details.push({ label: "Cancelled By", value: reversal, newGroup: false });
    const ses = read(row, "service_entry_sheet");
    if (ses) details.push({ label: "Service Entry Sheet", value: ses, newGroup: false });
    return details;
  });
}
