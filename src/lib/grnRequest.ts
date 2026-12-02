import type { SapApi } from "./sapApisStore";
import { buildGrnPostPayload } from "./grnPostPayload";

export const GRN_POST_API = "Post Mat Doc Against DMR";
export const GRN_REQUEST_EXAMPLES = {
  single: JSON.stringify({ PostingDate: "2026-12-01", StorageLocations: "1:ST00", Serials: "1:SN0000101" }, null, 2),
  multiple: JSON.stringify({ PostingDate: "2026-12-01", StorageLocations: "1:ST00,2:ST00,3:ST00", Serials: "1:SN0000101,2:SN0000201,3:SN0000301" }, null, 2),
};

export function usesLineCountGrnRequest(api: SapApi | null | undefined): boolean {
  return api?.name === GRN_POST_API && api.requestPayloadSource === "by-line-count";
}

export function usesConfiguredGrnRequest(api: SapApi | null | undefined): boolean {
  return api?.name === GRN_POST_API && (api.requestPayloadSource === "configured" || api.requestPayloadSource === "by-line-count");
}

export function countGrnItemLines(rows: Parameters<typeof buildGrnPostPayload>[1]): number {
  return rows.filter((row) => row.item != null && String(row.item).trim() !== "").length;
}

export function parseGrnRequest(text: string | undefined): Record<string, unknown> {
  if (!text?.trim()) throw new Error("Enter a configured request JSON object before posting.");
  let value: unknown;
  try { value = JSON.parse(text); } catch { throw new Error("Configured request is not valid JSON."); }
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("Configured request must be a JSON object, not an array or a single value.");
  }
  return value as Record<string, unknown>;
}

export function parseGrnLineRequest(api: SapApi, kind: "single" | "multiple"): Record<string, unknown> {
  try { return parseGrnRequest(kind === "single" ? api.requestSinglePayloadJson : api.requestMultiplePayloadJson); }
  catch (e) { throw new Error(`${kind === "single" ? "Single line item" : "Multiple line items"}: ${e instanceof Error ? e.message : String(e)}`); }
}

export function validateGrnRequestConfig(api: SapApi): void {
  if (usesLineCountGrnRequest(api)) {
    parseGrnLineRequest(api, "single");
    parseGrnLineRequest(api, "multiple");
  } else if (usesConfiguredGrnRequest(api)) parseGrnRequest(api.requestPayloadJson);
}

/** Preserve configured values; only screen mode derives values from GRN rows. */
export function resolveGrnRequest(api: SapApi | null | undefined, date: string, rows: Parameters<typeof buildGrnPostPayload>[1]): Record<string, unknown> {
  if (api && usesLineCountGrnRequest(api)) {
    const count = countGrnItemLines(rows);
    if (!count) throw new Error("No item lines found. Select a Gate ID with items before posting.");
    return parseGrnLineRequest(api, count === 1 ? "single" : "multiple");
  }
  return usesConfiguredGrnRequest(api) ? parseGrnRequest(api?.requestPayloadJson) : buildGrnPostPayload(date, rows);
}