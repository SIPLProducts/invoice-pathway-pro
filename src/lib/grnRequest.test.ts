import { describe, expect, it } from "vitest";
import type { SapApi } from "./sapApisStore";
import { countGrnItemLines, GRN_REQUEST_EXAMPLES, grnRequestPreflight, parseGrnRequest, resolveGrnRequest, usesConfiguredGrnRequest, validateGrnRequestConfig } from "./grnRequest";
import { refreshGrnPostConfig } from "./grnPostConfig";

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
  const automatic: SapApi = { ...api, requestPayloadSource: "by-line-count", requestSinglePayloadJson: '{"PostingDate":"2026-12-01","StorageLocations":"1:ST00","Serials":"1:SN0000101"}', requestMultiplePayloadJson: '{"PostingDate":"2026-12-01","StorageLocations":"1:ST00,2:ST00,3:ST00","Serials":"1:SN0000101,2:SN0000201,3:SN0000301"}' };
  it("uses entered single serial and location while preserving posting date", () => {
    expect(resolveGrnRequest(automatic, "2026-12-02", [{ item: "10", sloc: "OTHER", serial: "ENTERED" }])).toEqual({ PostingDate: "2026-12-01", StorageLocations: "1:OTHER", Serials: "1:ENTERED" });
  });
  it("sends four items from a three-entry template using entered or blank serials", () => {
    const rows = [{ item: "10", serial: "SN-A" }, { item: "20" }, { item: "30", serial: "SN-C" }, { item: "40", serial: " " }];
    const original = structuredClone(rows);
    expect(resolveGrnRequest(automatic, "", rows)).toEqual({ PostingDate: "2026-12-01", StorageLocations: "1:ST00,2:ST00,3:ST00,4:ST00", Serials: "1:SN-A,2:' ',3:SN-C,4:' ' " });
    expect(rows).toEqual(original);
  });
  it("sends only two mappings for two actual items", () => {
    expect(resolveGrnRequest(automatic, "", [{ item: "10" }, { item: "20" }])).toEqual({ PostingDate: "2026-12-01", StorageLocations: "1:ST00,2:ST00", Serials: "1:' ',2:' ' " });
  });
  it("ignores placeholder rows when selecting the single payload", () => {
    const rows = [{}, { item: "  " }, { item: "20" }, { item: null }];
    expect(countGrnItemLines(rows)).toBe(1);
    expect(resolveGrnRequest(automatic, "", rows)).toEqual({ PostingDate: "2026-12-01", StorageLocations: "1:ST00", Serials: "1:' ' " });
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
  it("uses original identifiers for SAP-item templates", () => {
    const rows = [{ item: "90" }, { item: "80" }];
    const body = { PostingDate: "2026-12-01", StorageLocations: "10:ST00,20:ST00", Serials: "10:SN1,20:SN2" };
    expect(resolveGrnRequest({ ...automatic, requestMultiplePayloadJson: JSON.stringify(body) }, "", rows)).toEqual({ ...body, StorageLocations: "90:ST00,80:ST00", Serials: "90:' ',80:' ' " });
    expect(rows.map((row) => row.item)).toEqual(["90", "80"]);
  });
  it("preserves both JSON objects and mode through refresh/export/import", () => {
    const refreshed: SapApi = JSON.parse(JSON.stringify(refreshGrnPostConfig({ ...automatic, endpoint: "old" }, api)));
    expect(refreshed.requestPayloadSource).toBe("by-line-count");
    expect(refreshed.requestSinglePayloadJson).toBe(automatic.requestSinglePayloadJson);
    expect(refreshed.requestMultiplePayloadJson).toBe(automatic.requestMultiplePayloadJson);
  });
  it("requires a missing location when no common default exists", () => {
    const api = { ...automatic, requestMultiplePayloadJson: '{"StorageLocations":"1:ST00,2:ST01"}' };
    expect(() => resolveGrnRequest(api, "", [{ item: "10" }, { item: "20" }, { item: "30" }])).toThrow("Storage Location is required — line 3");
    expect(resolveGrnRequest(api, "", [{ item: "10" }, { item: "20" }, { item: "30", sloc: "ST02" }]).StorageLocations).toBe("1:ST00,2:ST01,3:ST02");
  });
  it("preserves additional properties and their types", () => {
    const body = { StorageLocations: "1:ST00", PostingDate: "2026-12-01", Flag: false, Count: 0, Nested: { value: null } };
    expect(resolveGrnRequest({ ...automatic, requestSinglePayloadJson: JSON.stringify(body) }, "", [{ item: "10" }])).toEqual(body);
  });
  it("sends only the single-line screenshot properties even when a serial was entered", () => {
    const body = { PostingDate: "2026-12-30", StorageLocations: "10:ST00" };
    expect(resolveGrnRequest({ ...automatic, requestSinglePayloadJson: JSON.stringify(body) }, "2026-12-03", [{ item: "10", serial: "ENTERED" }])).toEqual(body);
  });
  it("expands the multiple-line screenshot to all four items without adding Serials", () => {
    const body = { PostingDate: "2026-12-01", StorageLocations: "10:ST00,20:ST00,30:ST00" };
    const saved = { ...automatic, requestMultiplePayloadJson: JSON.stringify(body) };
    const refreshed = JSON.parse(JSON.stringify(refreshGrnPostConfig(saved, api))) as SapApi;
    expect(refreshed.requestMultiplePayloadJson).toBe(GRN_REQUEST_EXAMPLES.multiple);
    expect(resolveGrnRequest(refreshed, "2026-12-03", [{ item: "10" }, { item: "20", serial: "ENTERED" }, { item: "30" }, { item: "40", unloadingPoint: "GATE4", qty: "7.25" }])).toEqual({
      PostingDate: "2026-11-30", DocumentDate: "2026-11-28", DeliveryNote: "INV-2026-0456", ReceivedBy: "RAMESH",
      StorageLocations: "10:ST00,20:ST00,30:ST00,40:ST00", UnloadingPoints: "10:GATE1,20:GATE1,30:GATE2,40:GATE4", Quantities: "10:50,20:30,30:12.5,40:7.25",
    });
  });
  it("posts the corrected single and multiple seven-field templates using actual line count", () => {
    const saved = { ...automatic, requestSinglePayloadJson: '{"PostingDate":"2026-12-30","StorageLocations":"10:ST00"}', requestMultiplePayloadJson: '{"PostingDate":"2026-12-01","StorageLocations":"10:ST00,20:ST00,30:ST00"}' };
    const refreshed = refreshGrnPostConfig(saved, api);
    expect(resolveGrnRequest(refreshed, "2026-12-07", [{ item: "10", serial: "IGNORED" }])).toEqual(JSON.parse(GRN_REQUEST_EXAMPLES.single));
    expect(resolveGrnRequest(refreshed, "2026-12-07", [{ item: "10" }, { item: "20" }, { item: "30" }])).toEqual(JSON.parse(GRN_REQUEST_EXAMPLES.multiple));
    expect(resolveGrnRequest(refreshed, "", [{ item: "10", qty: "15.75", unloadingPoint: "ACTUAL", sloc: "ACTUAL" }])).toMatchObject({ Quantities: "10:15.75", UnloadingPoints: "10:ACTUAL", StorageLocations: "10:ACTUAL" });
  });
  it("keeps serial mapping enabled when the selected template explicitly includes an empty Serials field", () => {
    const body = { PostingDate: "2026-12-30", StorageLocations: "10:ST00", Serials: "" };
    expect(resolveGrnRequest({ ...automatic, requestSinglePayloadJson: JSON.stringify(body) }, "", [{ item: "10" }])).toEqual({ ...body, Serials: "10:' ' " });
  });
});

describe("updated GRN requests and shared preflight", () => {
  const header = { docDate: "2026-11-28", deliveryNote: "INV-2026-0456", receivedBy: "RAMESH" };
  const rows = [{ item: "10", sloc: "ST00", unloadingPoint: "GATE1", qty: "50" }, { item: "20", sloc: "ST00", unloadingPoint: "GATE1", qty: "30" }, { item: "30", sloc: "ST00", unloadingPoint: "GATE2", qty: "12.5" }];
  const screen = { ...api, requestPayloadSource: "screen" as const };
  it("builds the same exact new example in screen and configured modes", () => {
    const expected = JSON.parse(GRN_REQUEST_EXAMPLES.multiple);
    expect(grnRequestPreflight(screen, "2026-11-30", rows, header)).toMatchObject({ body: expected, issues: [], fields: [], headers: [] });
    expect(resolveGrnRequest({ ...api, requestPayloadJson: GRN_REQUEST_EXAMPLES.multiple }, "OTHER", [], {})).toEqual(expected);
  });
  it("maps all three automatic fields using original out-of-order SAP numbers", () => {
    const automatic = { ...api, requestPayloadSource: "by-line-count" as const, requestMultiplePayloadJson: GRN_REQUEST_EXAMPLES.multiple };
    expect(resolveGrnRequest(automatic, "", [rows[2], rows[0]])).toEqual({ ...JSON.parse(GRN_REQUEST_EXAMPLES.multiple), StorageLocations: "30:ST00,10:ST00", UnloadingPoints: "30:GATE2,10:GATE1", Quantities: "30:12.5,10:50" });
  });
  it("uses one common sequential prefix for every automatic per-item field", () => {
    const template = { ...JSON.parse(GRN_REQUEST_EXAMPLES.multiple), StorageLocations: "1:ST00,2:ST00,3:ST00" };
    const automatic = { ...api, requestPayloadSource: "by-line-count" as const, requestMultiplePayloadJson: JSON.stringify(template) };
    expect(resolveGrnRequest(automatic, "", [rows[2], rows[0]])).toMatchObject({ StorageLocations: "1:ST00,2:ST00", UnloadingPoints: "1:GATE2,2:GATE1", Quantities: "1:12.5,2:50" });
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
