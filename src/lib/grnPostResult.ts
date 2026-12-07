import { getPath } from "./getPath";

/** Keep the returned body readable, without exposing credential properties. */
export function sapResponseText(data: unknown): string {
  return JSON.stringify(data, (key, value) => /password|secret|authorization|cookie|token|api[-_]?key/i.test(key) ? '[redacted]' : value, 2) ?? '';
}

export function sapResponseDetails(result: { error?: string; httpStatus?: number; responseText?: string }, details: { label: string; value: string; newGroup?: boolean }[] = []) {
  const record = (value: unknown): Record<string, unknown> | undefined =>
    value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : undefined;
  const text = (value: unknown): string => typeof value === 'string' ? value.trim() : '';
  const findError = (value: unknown, depth = 0): Record<string, unknown> | undefined => {
    const body = record(value);
    if (!body || depth > 8) return undefined;
    const error = record(body.error);
    // Prefer the original SAP error over the middleware's generic wrapper.
    return findError(error?.sapBody ?? body.sapBody, depth + 1) ?? error;
  };
  let error: Record<string, unknown> | undefined;
  try { error = findError(JSON.parse(result.responseText ?? '')); } catch { /* Use the existing error for non-JSON responses. */ }
  const warning = 'Verify the outcome in SAP before retrying; duplicate protection is active.';
  const fallback = (result.error ?? '').replace(warning, '').trim();
  const message = text(error?.message) || text(record(error?.message)?.value) || fallback;
  const code = text(error?.code);
  if (!message && !code) return details;
  return [...details,
    ...(result.httpStatus ? [{ label: 'HTTP status', value: String(result.httpStatus) }] : []),
    ...(code ? [{ label: 'Error code', value: code }] : []),
    ...(message ? [{ label: 'Error message', value: message }] : []),
    ...(result.error?.includes(warning) ? [{ label: 'Retry safety', value: warning }] : []),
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
