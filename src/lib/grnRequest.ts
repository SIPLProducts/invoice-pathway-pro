import type { SapApi } from "./sapApisStore";
import { buildGrnPostPayload } from "./grnPostPayload";

export const GRN_POST_API = "Post Mat Doc Against DMR";

export function usesConfiguredGrnRequest(api: SapApi | null | undefined): boolean {
  return api?.name === GRN_POST_API && api.requestPayloadSource === "configured";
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

/** Preserve configured values; only screen mode derives values from GRN rows. */
export function resolveGrnRequest(api: SapApi | null | undefined, date: string, rows: Parameters<typeof buildGrnPostPayload>[1]): Record<string, unknown> {
  return usesConfiguredGrnRequest(api) ? parseGrnRequest(api?.requestPayloadJson) : buildGrnPostPayload(date, rows);
}