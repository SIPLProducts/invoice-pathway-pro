import type { SapApi } from "./sapApisStore";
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

/** Automatic templates set numbering/default locations and opt into serial mapping by including Serials. */
export function buildAutomaticGrnRequest(template: Record<string, unknown>, rows: GrnRows): Record<string, unknown> {
  const items = rows.filter((row) => textValue(row.item));
  const locations = textValue(template.StorageLocations).split(",").filter(Boolean).map((entry) => {
    const colon = entry.indexOf(":");
    if (colon < 1) throw new Error("StorageLocations must contain item:location entries.");
    return [entry.slice(0, colon).trim(), entry.slice(colon + 1).trim()] as const;
  });
  const sequential = locations.length > 0 && locations.every(([key], index) => key === String(index + 1));
  const defaults = [...new Set(locations.map(([, location]) => location).filter(Boolean))];
  const mapped = items.map((row, index) => {
    const item = sequential ? String(index + 1) : textValue(row.item);
    const matches = locations.filter(([key]) => key === item);
    const fallback = matches.length === 1 ? matches[0]?.[1] : "";
    const sloc = textValue(row.sloc) || textValue(row.storageLocation) || fallback || (defaults.length === 1 ? defaults[0] : "");
    if (!sloc) throw new Error(`Storage Location is required — line ${index + 1}.`);
    return { ...row, item, sloc };
  });
  const body = buildGrnPostPayload(textValue(template.PostingDate), mapped);
  const mapField = (key: "UnloadingPoints" | "Quantities", field: "unloadingPoint" | "qty") => {
    const entries = textValue(template[key]).split(",").filter(Boolean).map(entry => {
      const colon = entry.indexOf(":");
      if (colon < 1) throw new Error(`${key} must contain item:value entries.`);
      return [entry.slice(0, colon).trim(), entry.slice(colon + 1).trim()];
    });
    return mapped.map((row, index) => {
      const matches = entries.filter(([prefix]) => prefix === row.item);
      const value = textValue(row[field]) || (matches.length === 1 ? matches[0]?.[1] : "") || "";
      if (!value || (field === "qty" ? !validGrnQuantity(value) : /[:,]/.test(value))) throw new Error(`${field === "qty" ? "Valid positive Quantity" : "Unloading Point"} is required — line ${index + 1}.`);
      return `${row.item}:${value}`;
    }).join(",");
  };
  return { ...template, StorageLocations: body.StorageLocations,
    ...(Object.prototype.hasOwnProperty.call(template, "Serials") ? { Serials: buildGrnSerials(mapped) } : {}),
    ...(Object.prototype.hasOwnProperty.call(template, "UnloadingPoints") ? { UnloadingPoints: mapField("UnloadingPoints", "unloadingPoint") } : {}),
    ...(Object.prototype.hasOwnProperty.call(template, "Quantities") ? { Quantities: mapField("Quantities", "qty") } : {}),
  };
}

/** Explicit JSON remains exact; automatic posting maps every real row. */
export function resolveGrnRequest(api: SapApi | null | undefined, date: string, rows: Parameters<typeof buildGrnPostPayload>[1], header: GrnPostHeader = {}): Record<string, unknown> {
  if (api && usesLineCountGrnRequest(api)) {
    const count = countGrnItemLines(rows);
    if (!count) throw new Error("No item lines found. Select a Gate ID with items before posting.");
    return buildAutomaticGrnRequest(parseGrnLineRequest(api, count === 1 ? "single" : "multiple"), rows);
  }
  return usesConfiguredGrnRequest(api) ? parseGrnRequest(api?.requestPayloadJson) : buildGrnPostPayload(date, rows, header);
}

export function grnRequestPreflight(api: SapApi | null | undefined, date: string, rows: GrnRows, header: GrnPostHeader = {}): { body?: Record<string, unknown>; issues: string[]; fields: GrnInputIssue[]; headers: string[] } {
  const configured = usesConfiguredGrnRequest(api);
  const fields = configured ? [] : missingGrnInputs(rows);
  const headers = configured ? [] : [!date && "postDate", !grnText(header.docDate) && "docDate", !grnText(header.deliveryNote) && "deliveryNote", !grnText(header.receivedBy) && "receivedBy"].filter((key): key is string => Boolean(key));
  const labels: Record<string, string> = { item: "Item No.", sloc: "Storage Location", unloadingPoint: "Unloading Point", qty: "Valid positive Quantity", postDate: "Posting Date", docDate: "Document Date", deliveryNote: "Delivery Note", receivedBy: "Received By" };
  const issues = [...headers.map(key => `${labels[key]} is required.`), ...fields.map(issue => `${labels[issue.field]} — line ${issue.row + 1}.`)];
  if (!countGrnItemLines(rows)) issues.push("Select a DMR No with item lines.");
  if (!configured) {
    const items = rows.map(row => grnText(row.item));
    if (new Set(items).size !== items.length || items.some(item => /[:,]/.test(item))) issues.push("Item numbers must be unique and must not contain commas or colons.");
    if (rows.some(row => /[:,]/.test(grnText(row.sloc) || grnText(row.storageLocation)))) issues.push("Storage locations must not contain commas or colons.");
  }
  try {
    const body = resolveGrnRequest(api, date, rows, header);
    return { body, issues, fields, headers };
  } catch (error) {
    issues.push(error instanceof Error ? error.message : String(error));
    return { issues, fields, headers };
  }
}