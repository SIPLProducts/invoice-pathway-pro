import { describe, expect, it } from "vitest";
import type { SapApi } from "./sapApisStore";
import { countGrnItemLines, GRN_REQUEST_EXAMPLES, parseGrnRequest, resolveGrnRequest, usesConfiguredGrnRequest, validateGrnRequestConfig } from "./grnRequest";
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
    expect(resolveGrnRequest({ ...api, requestPayloadSource: undefined }, "2026-12-02", rows)).toEqual({ PostingDate: "2026-12-02", StorageLocations: "20:ST01", Serials: "20:SN2" });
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
  const automatic: SapApi = { ...api, requestPayloadSource: "by-line-count", requestSinglePayloadJson: GRN_REQUEST_EXAMPLES.single, requestMultiplePayloadJson: GRN_REQUEST_EXAMPLES.multiple };
  it("sends the supplied single-item JSON exactly for one line", () => {
    expect(resolveGrnRequest(automatic, "2026-12-02", [{ item: "10", sloc: "OTHER", serial: "OTHER" }])).toEqual({ PostingDate: "2026-12-01", StorageLocations: "1:ST00", Serials: "1:SN0000101" });
  });
  it("sends the supplied three-item JSON exactly for three lines", () => {
    expect(resolveGrnRequest(automatic, "", [{ item: "10" }, { item: "20" }, { item: "30" }])).toEqual({ PostingDate: "2026-12-01", StorageLocations: "1:ST00,2:ST00,3:ST00", Serials: "1:SN0000101,2:SN0000201,3:SN0000301" });
  });
  it("selects multiple JSON for two lines without rewriting saved entries", () => {
    expect(resolveGrnRequest(automatic, "", [{ item: "10" }, { item: "20" }])).toEqual(JSON.parse(GRN_REQUEST_EXAMPLES.multiple));
  });
  it("ignores placeholder rows when selecting the single payload", () => {
    const rows = [{}, { item: "  " }, { item: "20" }, { item: null }];
    expect(countGrnItemLines(rows)).toBe(1);
    expect(resolveGrnRequest(automatic, "", rows)).toEqual(JSON.parse(GRN_REQUEST_EXAMPLES.single));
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
  it("preserves saved 10/20 prefixes and original identifiers", () => {
    const rows = [{ item: "90" }, { item: "80" }];
    const body = { PostingDate: "2026-12-01", StorageLocations: "10:ST00,20:ST00", Serials: "10:SN1,20:SN2" };
    expect(resolveGrnRequest({ ...automatic, requestMultiplePayloadJson: JSON.stringify(body) }, "", rows)).toEqual(body);
    expect(rows.map((row) => row.item)).toEqual(["90", "80"]);
  });
  it("preserves both JSON objects and mode through refresh/export/import", () => {
    const refreshed: SapApi = JSON.parse(JSON.stringify(refreshGrnPostConfig({ ...automatic, endpoint: "old" }, api)));
    expect(refreshed.requestPayloadSource).toBe("by-line-count");
    expect(refreshed.requestSinglePayloadJson).toBe(GRN_REQUEST_EXAMPLES.single);
    expect(refreshed.requestMultiplePayloadJson).toBe(GRN_REQUEST_EXAMPLES.multiple);
  });
});