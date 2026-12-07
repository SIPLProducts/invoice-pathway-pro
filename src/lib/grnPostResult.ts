import { getPath } from "./getPath";

/** Keep the returned body readable, without exposing credential properties. */
export function sapResponseText(data: unknown): string {
  return JSON.stringify(data, (key, value) => /password|secret|authorization|cookie|token|api[-_]?key/i.test(key) ? '[redacted]' : value, 2) ?? '';
}

export function sapResponseDetails(result: { error?: string; httpStatus?: number; responseText?: string }, details: { label: string; value: string; newGroup?: boolean }[] = []) {
  return [...details,
    ...(result.error ? [{ label: 'Message', value: result.error }] : []),
    ...(result.httpStatus ? [{ label: 'HTTP status', value: String(result.httpStatus) }] : []),
    ...(result.responseText ? [{ label: 'SAP response', value: result.responseText, newGroup: true }] : []),
  ];
}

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
    const details = [{ label: "DMR No", value: read(row, "gate_id") || gateId, newGroup: index > 0 }];
    const material = reference(row, cancelled ? "cancel_ref_doc" : "material_doc", cancelled ? "cancel_ref_year" : "material_doc_year");
    if (material) details.push({ label: "Material Document", value: material, newGroup: false });
    const reversal = cancelled ? reference(row, "material_doc", "material_doc_year") : "";
    if (reversal) details.push({ label: "Cancelled By", value: reversal, newGroup: false });
    const ses = read(row, "service_entry_sheet");
    if (ses) details.push({ label: "Service Entry Sheet", value: ses, newGroup: false });
    return details;
  });
}
