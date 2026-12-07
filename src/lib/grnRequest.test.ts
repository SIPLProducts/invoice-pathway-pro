import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { SapApi } from "./sapApisStore";
import { countGrnItemLines, GRN_REQUEST_EXAMPLES, grnRequestPreflight, parseGrnRequest, resolveGrnRequest, usesConfiguredGrnRequest, validateGrnRequestConfig } from "./grnRequest";
import { refreshGrnPostConfig } from "./grnPostConfig";

beforeEach(() => { vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(new Date(2026, 11, 7, 13, 17)); });
afterEach(() => vi.useRealTimers());

const api: SapApi = {
  name: "Post Mat Doc Against DMR", description: "", endpoint: "GateHeader('{gate_id}')/postGoodsReceipt",
  method: "POST", auth: "Basic", status: "Active", tag: "Proxy", type: "action",
  autoSync: { enabled: false, frequencyMinutes: 5 }, requestPayloadSource: "configured",
};
describe("exact configured GRN request", () => {
  it("sends the supplied 1-prefix example despite different screen values", () => {
    const body = { PostingDate: "2026-12-01", StorageLocations: "1:ST00", Serials: "1:SN0000101" };
    expect(resolveGrnRequest({ ...api, requestPayloadJson: JSON.stringify(body) }, "2026-12-02", [{ item: "10", sloc: "OTHER", serial: "OTHER" }])).toEqual(body);
  });
  it("preserves 10/20 prefixes, additional properties and types without adding fields", () => {
    const body = { PostingDate: "2026-12-01", StorageLocations: "10:ST00,20:ST01", Serials: "10:SN1,20:SN2", Flag: false, Count: 0, Nested: { value: null }, Lines: [1, 2] };
    expect(resolveGrnRequest({ ...api, requestPayloadJson: JSON.stringify(body) }, "", [])).toEqual(body);
  });
  it.each(["", "{", "null", "[]", '"text"', "1", "true"])("rejects invalid or non-object JSON: %s", (text) => {
    expect(() => parseGrnRequest(text)).toThrow();
  });
  it("keeps screen mode as the fallback and leaves identifiers unchanged", () => {
    const rows = [{ item: "20", sloc: "ST01", serial: "SN2" }];
    expect(resolveGrnRequest({ ...api, requestPayloadSource: undefined }, "2026-12-02", rows)).toEqual({ PostingDate: "2026-12-02", DocumentDate: "", DeliveryNote: "", ReceivedBy: "", StorageLocations: "20:ST01", UnloadingPoints: "20:", Quantities: "20:" });
    expect(rows[0].item).toBe("20");
  });
  it("explicit screen mode ignores a retained configured JSON", () => {
    expect(resolveGrnRequest({ ...api, requestPayloadSource: "screen", requestPayloadJson: "invalid" }, "2026-12-02", []).PostingDate).toBe("2026-12-02");
  });
  it("does not apply configured behavior to cancellation or unrelated APIs", () => {
    expect(usesConfiguredGrnRequest({ ...api, name: "Cancel Mat Doc Against DMR" })).toBe(false);
  });
  it("preserves configured JSON through contract refresh and JSON export/import", () => {
    const saved = { ...api, endpoint: "old", requestPayloadJson: '{"StorageLocations":"1:ST00","Serials":"1:SN0000101","PostingDate":"2026-12-01"}' };
    const refreshed = refreshGrnPostConfig(saved, { ...api, scripts: { csrfFetch: true } });
    const imported: SapApi = JSON.parse(JSON.stringify(refreshed));
    expect(imported.requestPayloadJson).toBe(saved.requestPayloadJson);
    expect(imported.requestPayloadSource).toBe("configured");
    expect(resolveGrnRequest(imported, "", [])).toEqual(JSON.parse(saved.requestPayloadJson));
  });
});

describe("configured GRN JSON by actual line count", () => {
  const legacy = { requestSinglePayloadJson: '{"PostingDate":"2026-12-01","StorageLocations":"1:ST00","Serials":"1:SN0000101"}', requestMultiplePayloadJson: '{"PostingDate":"2026-12-01","StorageLocations":"1:ST00,2:ST00,3:ST00","Serials":"1:SN0000101,2:SN0000201,3:SN0000301"}' };
  const automatic: SapApi = { ...api, requestPayloadSource: "by-line-count", requestSinglePayloadJson: GRN_REQUEST_EXAMPLES.single, requestMultiplePayloadJson: GRN_REQUEST_EXAMPLES.multiple };
  const header = { docDate: "2026-12-05", deliveryNote: "DC/INV-007", receivedBy: "SUNIL" };
  const line = (item: string, qty = "200") => ({ item, sloc: "RM01", unloadingPoint: "DOCK2", qty });

  it("sends the screen and DMR values for Gate 2007260066 instead of the saved sample values", () => {
    const body = resolveGrnRequest(automatic, "2026-12-07", [line("10")], header);
    expect(body).toEqual({ PostingDate: "2026-12-07", DocumentDate: "2026-12-05", DeliveryNote: "DC/INV-007", ReceivedBy: "SUNIL", StorageLocations: "10:RM01", UnloadingPoints: "10:DOCK2", Quantities: "10:200" });
    expect(Object.keys(body)).toEqual(Object.keys(JSON.parse(GRN_REQUEST_EXAMPLES.single)));
  });
  it("maps every actual line, beyond the three sample entries, in SAP order", () => {
    const rows = [line("40", "7.25"), line("10", "1"), line("20", "2"), line("30", "3")];
    const original = structuredClone(rows);
    expect(resolveGrnRequest(automatic, "2026-12-07", rows, header)).toEqual({ PostingDate: "2026-12-07", DocumentDate: "2026-12-05", DeliveryNote: "DC/INV-007", ReceivedBy: "SUNIL",
      StorageLocations: "40:RM01,10:RM01,20:RM01,30:RM01", UnloadingPoints: "40:DOCK2,10:DOCK2,20:DOCK2,30:DOCK2", Quantities: "40:7.25,10:1,20:2,30:3" });
    expect(rows).toEqual(original);
  });
  it.each([
    ["Document Date", "2026-12-07", { ...header, docDate: "" }, line("10")],
    ["Delivery Note", "2026-12-07", { ...header, deliveryNote: " " }, line("10")],
    ["Received By", "2026-12-07", { ...header, receivedBy: "" }, line("10")],
    ["Storage Location", "2026-12-07", header, { ...line("10"), sloc: "" }],
    ["Unloading Point", "2026-12-07", header, { ...line("10"), unloadingPoint: "" }],
    ["Valid positive Quantity", "2026-12-07", header, line("10", "0")],
  ])("blocks a missing %s instead of sending the sample value", (label, date, head, row) => {
    expect(() => resolveGrnRequest(automatic, date, [row], head)).toThrow(label);
    const result = grnRequestPreflight(automatic, date, [row], head);
    expect(result.body).toBeUndefined();
    expect(result.issues.join(" ")).toContain(label);
  });
  it("highlights the missing fields for the selected template", () => {
    const result = grnRequestPreflight(automatic, "", [{}, { item: "10" }], {});
    expect(result.headers).toEqual(["docDate", "deliveryNote", "receivedBy"]);
    expect(result.fields).toEqual([{ row: 1, field: "sloc" }, { row: 1, field: "unloadingPoint" }, { row: 1, field: "qty" }]);
  });
  it("requires only what an older template sends and keeps its numbering and serials", () => {
    const old = { ...automatic, ...legacy };
    const rows = [{ item: "90", sloc: "A1", serial: "SN-A" }, { item: "80", sloc: "B1" }];
    expect(grnRequestPreflight(old, "2026-12-07", rows, {})).toMatchObject({ issues: [], body: { PostingDate: "2026-12-07", StorageLocations: "1:A1,2:B1", Serials: "1:SN-A,2:' ' " } });
  });
  it("ignores placeholder rows when selecting the single payload", () => {
    const rows = [{}, { item: "  " }, line("20"), { item: null }];
    expect(countGrnItemLines(rows)).toBe(1);
    expect(resolveGrnRequest(automatic, "2026-12-07", rows, header).Quantities).toBe("20:200");
  });
  it("blocks posting when only placeholders exist", () => {
    expect(() => resolveGrnRequest(automatic, "", [{ item: "" }, {}])).toThrow("No item lines found");
  });
  it("blocks a missing selected payload instead of falling back", () => {
    expect(() => resolveGrnRequest({ ...automatic, requestMultiplePayloadJson: undefined, requestPayloadJson: '{}' }, "", [{ item: "10" }, { item: "20" }])).toThrow("Multiple line items");
  });
  it("blocks invalid selected JSON", () => {
    expect(() => resolveGrnRequest({ ...automatic, requestSinglePayloadJson: '[]' }, "", [{ item: "10" }])).toThrow("Single line item");
  });
  it("validates both objects when saving automatic settings", () => {
    expect(() => validateGrnRequestConfig(automatic)).not.toThrow();
    expect(() => validateGrnRequestConfig({ ...automatic, requestMultiplePayloadJson: '{' })).toThrow("Multiple line items");
  });
  it("preserves both JSON objects and mode through refresh/export/import", () => {
    const refreshed: SapApi = JSON.parse(JSON.stringify(refreshGrnPostConfig({ ...automatic, endpoint: "old" }, api)));
    expect(refreshed.requestPayloadSource).toBe("by-line-count");
    expect(refreshed.requestSinglePayloadJson).toBe(automatic.requestSinglePayloadJson);
    expect(refreshed.requestMultiplePayloadJson).toBe(automatic.requestMultiplePayloadJson);
  });
  it("preserves additional template properties and their types", () => {
    const body = { StorageLocations: "10:ST00", Flag: false, Count: 0, Nested: { value: null } };
    expect(resolveGrnRequest({ ...automatic, requestSinglePayloadJson: JSON.stringify(body) }, "", [line("10")])).toEqual({ ...body, StorageLocations: "10:RM01" });
  });
});

describe("updated GRN requests and shared preflight", () => {
  const header = { docDate: "2026-11-28", deliveryNote: "INV-2026-0456", receivedBy: "RAMESH" };
  const rows = [{ item: "10", sloc: "ST00", unloadingPoint: "GATE1", qty: "50" }, { item: "20", sloc: "ST00", unloadingPoint: "GATE1", qty: "30" }, { item: "30", sloc: "ST00", unloadingPoint: "GATE2", qty: "12.5" }];
  const screen = { ...api, requestPayloadSource: "screen" as const };
  it("builds the same exact new example in screen and configured modes", () => {
    const expected = JSON.parse(GRN_REQUEST_EXAMPLES.multiple);
    expect(grnRequestPreflight(screen, "2026-11-30", rows, header)).toMatchObject({ body: { ...expected, PostingDate: "2026-12-07" }, issues: [], fields: [], headers: [] });
    expect(resolveGrnRequest({ ...api, requestPayloadJson: GRN_REQUEST_EXAMPLES.multiple }, "OTHER", [], {})).toEqual(expected);
  });
  it("maps all three automatic fields using original out-of-order SAP numbers", () => {
    const automatic = { ...api, requestPayloadSource: "by-line-count" as const, requestMultiplePayloadJson: GRN_REQUEST_EXAMPLES.multiple };
    expect(resolveGrnRequest(automatic, "2026-11-30", [rows[2], rows[0]], header)).toEqual({ ...JSON.parse(GRN_REQUEST_EXAMPLES.multiple), StorageLocations: "30:ST00,10:ST00", UnloadingPoints: "30:GATE2,10:GATE1", Quantities: "30:12.5,10:50" });
  });
  it("uses one common sequential prefix for every automatic per-item field", () => {
    const template = { ...JSON.parse(GRN_REQUEST_EXAMPLES.multiple), StorageLocations: "1:ST00,2:ST00,3:ST00" };
    const automatic = { ...api, requestPayloadSource: "by-line-count" as const, requestMultiplePayloadJson: JSON.stringify(template) };
    expect(resolveGrnRequest(automatic, "2026-11-30", [rows[2], rows[0]], header)).toMatchObject({ StorageLocations: "1:ST00,2:ST00", UnloadingPoints: "1:GATE2,2:GATE1", Quantities: "1:12.5,2:50" });
  });
  it("rejects missing receiver and unloading point before preparing or posting", () => {
    const result = grnRequestPreflight(screen, "2026-11-30", [{ ...rows[0], unloadingPoint: "" }], { ...header, receivedBy: "" });
    expect(result.headers).toEqual(["receivedBy"]);
    expect(result.fields).toEqual([{ row: 0, field: "unloadingPoint" }]);
    expect(result.issues).toEqual(["Received By is required.", "Unloading Point — line 1."]);
  });
  it("rejects duplicate items without altering input", () => {
    expect(grnRequestPreflight(screen, "2026-11-30", [rows[0], rows[0]], header).issues).toContain("Item numbers must be unique and must not contain commas or colons.");
  });
});
