import type { SapApi } from "./sapApisStore";
import { getPath } from "./getPath";
import { buildGrnPostPayload, buildGrnSerials, grnText, missingGrnInputs, validGrnQuantity, type GrnInputIssue, type GrnPostHeader } from "./grnPostPayload";

export const GRN_POST_API = "Post Mat Doc Against DMR";
export const GRN_REQUEST_EXAMPLES = {
  single: JSON.stringify({ PostingDate: "2026-11-30", DocumentDate: "2026-11-28", DeliveryNote: "INV-2026-0456", ReceivedBy: "RAMESH", StorageLocations: "10:ST00", UnloadingPoints: "10:GATE1", Quantities: "10:50" }, null, 2),
  multiple: JSON.stringify({ PostingDate: "2026-11-30", DocumentDate: "2026-11-28", DeliveryNote: "INV-2026-0456", ReceivedBy: "RAMESH", StorageLocations: "10:ST00,20:ST00,30:ST00", UnloadingPoints: "10:GATE1,20:GATE1,30:GATE2", Quantities: "10:50,20:30,30:12.5" }, null, 2),
};

export function usesLineCountGrnRequest(api: SapApi | null | undefined): boolean {
  return api?.name === GRN_POST_API && api.requestPayloadSource === "by-line-count";
}

export function usesConfiguredGrnRequest(api: SapApi | null | undefined): boolean {
  return api?.name === GRN_POST_API && (api.requestPayloadSource === "configured" || api.requestPayloadSource === "by-line-count");
}

/** Reserved dynamic requests must still match the freshly read DMR received date. */
export function grnPostingDateIssue(api: SapApi, body: Record<string, unknown>, dmr?: Record<string, unknown>): string | null {
  const exact = usesConfiguredGrnRequest(api) && !usesLineCountGrnRequest(api);
  if (exact || !Object.prototype.hasOwnProperty.call(body, "PostingDate")) return null;
  if (typeof body.PostingDate !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(body.PostingDate)) return "DMR Received Date is required for Posting Date.";
  if (dmr && body.PostingDate !== String(getPath(dmr, "received_date") ?? "").trim().slice(0, 10)) {
    return "Posting Date does not match the DMR Received Date. Reload the DMR and prepare the request again before posting.";
  }
  return null;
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

type GrnRows = Parameters<typeof buildGrnPostPayload>[1];
const textValue = (value: unknown) => value == null ? "" : String(value).trim();

const has = (template: Record<string, unknown>, key: string) => Object.prototype.hasOwnProperty.call(template, key);

/** Automatic templates decide which fields are sent and their numbering; every value comes from the screen/DMR. */
export function buildAutomaticGrnRequest(template: Record<string, unknown>, rows: GrnRows, date = "", header: GrnPostHeader = {}): Record<string, unknown> {
  const items = rows.filter((row) => textValue(row.item));
  const prefixes = textValue(template.StorageLocations).split(",").filter(Boolean).map((entry) => {
    const colon = entry.indexOf(":");
    if (colon < 1) throw new Error("StorageLocations must contain item:location entries.");
    return entry.slice(0, colon).trim();
  });
  const sequential = prefixes.length > 0 && prefixes.every((key, index) => key === String(index + 1));
  const mapped = items.map((row, index) => ({ ...row, item: sequential ? String(index + 1) : textValue(row.item), sloc: textValue(row.sloc) || textValue(row.storageLocation) }));
  const headerValue = (key: string, label: string, value: string) => {
    if (!has(template, key)) return {};
    if (!value) throw new Error(`${label} is required.`);
    return { [key]: value };
  };
  const itemValues = (key: string, label: string, field: "sloc" | "unloadingPoint" | "qty") => {
    if (!has(template, key)) return {};
    return { [key]: mapped.map((row, index) => {
      const value = textValue(row[field]);
      if (!value || /[:,]/.test(value) || (field === "qty" && !validGrnQuantity(value))) throw new Error(`${label} is required — line ${index + 1}.`);
      return `${row.item}:${value}`;
    }).join(",") };
  };
  return { ...template,
    ...headerValue("PostingDate", "Posting Date", textValue(date).slice(0, 10)),
    ...headerValue("DocumentDate", "Document Date", textValue(header.docDate).slice(0, 10)),
    ...headerValue("DeliveryNote", "Delivery Note", textValue(header.deliveryNote)),
    ...headerValue("ReceivedBy", "Received By", textValue(header.receivedBy)),
    ...itemValues("StorageLocations", "Storage Location", "sloc"),
    ...(has(template, "Serials") ? { Serials: buildGrnSerials(mapped) } : {}),
    ...itemValues("UnloadingPoints", "Unloading Point", "unloadingPoint"),
    ...itemValues("Quantities", "Valid positive Quantity", "qty"),
  };
}

/** Explicit JSON remains exact; automatic posting maps every real row. */
export function resolveGrnRequest(api: SapApi | null | undefined, date: string, rows: Parameters<typeof buildGrnPostPayload>[1], header: GrnPostHeader = {}): Record<string, unknown> {
  if (api && usesLineCountGrnRequest(api)) {
    const count = countGrnItemLines(rows);
    if (!count) throw new Error("No item lines found. Select a Gate ID with items before posting.");
    return buildAutomaticGrnRequest(parseGrnLineRequest(api, count === 1 ? "single" : "multiple"), rows, date, header);
  }
  return usesConfiguredGrnRequest(api) ? parseGrnRequest(api?.requestPayloadJson) : buildGrnPostPayload(date, rows, header);
}

export function grnRequestPreflight(api: SapApi | null | undefined, date: string, rows: GrnRows, header: GrnPostHeader = {}): { body?: Record<string, unknown>; issues: string[]; fields: GrnInputIssue[]; headers: string[] } {
  const automatic = usesLineCountGrnRequest(api);
  const configured = usesConfiguredGrnRequest(api) && !automatic;
  // Automatic mode requires only the values its selected template sends.
  let template: Record<string, unknown> | undefined;
  if (automatic && api) { try { template = parseGrnLineRequest(api, countGrnItemLines(rows) === 1 ? "single" : "multiple"); } catch { template = undefined; } }
  const sent = (key: string) => !automatic || (!!template && has(template, key));
  const itemKeys = { sloc: "StorageLocations", unloadingPoint: "UnloadingPoints", qty: "Quantities" };
  const fields = configured ? [] : missingGrnInputs(rows).filter(issue => automatic ? Boolean(grnText(rows[issue.row].item)) && issue.field !== "item" && sent(itemKeys[issue.field]) : true);
  const headers = configured ? [] : [!date && sent("PostingDate") && "postDate", !grnText(header.docDate) && sent("DocumentDate") && "docDate", !grnText(header.deliveryNote) && sent("DeliveryNote") && "deliveryNote", !grnText(header.receivedBy) && sent("ReceivedBy") && "receivedBy"].filter((key): key is string => Boolean(key));
  const labels: Record<string, string> = { item: "Item No.", sloc: "Storage Location", unloadingPoint: "Unloading Point", qty: "Valid positive Quantity", postDate: "Posting Date", docDate: "Document Date", deliveryNote: "Delivery Note", receivedBy: "Received By" };
  const issues = [...headers.map(key => `${labels[key]} is required.`), ...fields.map(issue => `${labels[issue.field]} — line ${issue.row + 1}.`)];
  if (!countGrnItemLines(rows)) issues.push("Select a DMR No with item lines.");
  if (!configured) {
    const items = (automatic ? rows.filter(row => grnText(row.item)) : rows).map(row => grnText(row.item));
    if (new Set(items).size !== items.length || items.some(item => /[:,]/.test(item))) issues.push("Item numbers must be unique and must not contain commas or colons.");
    if (rows.some(row => /[:,]/.test(grnText(row.sloc) || grnText(row.storageLocation)))) issues.push("Storage locations must not contain commas or colons.");
  }
  if (automatic && issues.length) return { issues, fields, headers };
  try {
    const body = resolveGrnRequest(api, date, rows, header);
    return { body, issues, fields, headers };
  } catch (error) {
    issues.push(error instanceof Error ? error.message : String(error));
    return { issues, fields, headers };
  }
}