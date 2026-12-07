import { describe, expect, it } from "vitest";
import { GRN_PO_GATE_CONFIG, grnPoSearchPath, uniqueGrnGateIds, singleGrnGate, checkGrnSelection } from "./grnPoSearch";
import type { SapApi } from "./sapApisStore";

const postApi = { ...GRN_PO_GATE_CONFIG, name: "Post Mat Doc Against DMR", method: "POST", endpoint: "/sap/service/0001/GateHeader('{gate_id}')/postGoodsReceipt", requestPayloadSource: "by-line-count", requestSinglePayloadJson: '{"PostingDate":"2026-12-01","StorageLocations":"10:ST00","Serials":"10:SN0000101"}', requestMultiplePayloadJson: '{"PostingDate":"2026-12-01","StorageLocations":"10:ST00,20:ST00,30:ST00","Serials":"10:SN0000101,20:SN0000201,30:SN0000301"}' } as SapApi;
const valid = { gateId: "2007260011", action: "A01 Goods Receipt", postApi, cancelApi: { ...postApi, name: "Cancel" }, date: "2026-12-02", rows: [{ item: "10", qty: "1", sloc: "RM01" }] };
describe("GRN PO Search", () => {
  it("selects exactly one distinct Gate even when several item rows match PO 410000810", () => {
    const rows = ["10", "20"].map((ItemNo) => ({ GateId: "TEST_GATE", PoNumber: "410000810", ItemNo }));
    expect(singleGrnGate(uniqueGrnGateIds(rows))).toBe("TEST_GATE");
  });
  it("does not automatically select from multiple Gates", () => {
    expect(singleGrnGate(["TEST_GATE", "OTHER_GATE"])).toBeUndefined();
  });
  it("does not automatically select when no Gates match", () => {
    expect(singleGrnGate([])).toBeUndefined();
  });
  it("uses PO 410000750 with both posted-status exclusions and the supplied selection/order", () => {
    expect(decodeURIComponent(grnPoSearchPath(GRN_PO_GATE_CONFIG, "410000750"))).toBe(GRN_PO_GATE_CONFIG.endpoint.replace("{po_number}", "410000750"));
    const query = new URL(grnPoSearchPath(GRN_PO_GATE_CONFIG, "410000750"), GRN_PO_GATE_CONFIG.baseUrl).searchParams;
    expect(query.get("$filter")).toBe("PoNumber eq '410000750' and _Header/GateStatus ne 'GR POSTED' and _Header/GateStatus ne 'SES POSTED'");
    expect(query.get("$select")).toBe("GateId,ItemNo,PoNumber,PoItem,Material,MaterialDesc,Quantity,OpenQty,Unit,Plant,StorageLocation,Batch");
    expect(query.get("$orderby")).toBe("GateId,ItemNo");
  });
  it("shows 2007260011 only once for its four item rows without changing quantities", () => {
    const rows = ["10", "20", "30", "40"].map((ItemNo) => ({ GateId: "2007260011", ItemNo, Quantity: 1, OpenQty: 2 }));
    const original = structuredClone(rows);
    expect(uniqueGrnGateIds(rows)).toEqual(["2007260011"]);
    expect(rows).toEqual(original);
  });
  it("keeps distinct Gates, ignores blank identifiers and returns no unrelated Gates for no matches", () => {
    expect(uniqueGrnGateIds([{ GateId: "2007260011" }, { GateId: "2007260012" }, { GateId: " " }, {}])).toEqual(["2007260011", "2007260012"]);
    expect(uniqueGrnGateIds([])).toEqual([]);
  });
  it("respects configured response keys and normalized property reads", () => {
    expect(uniqueGrnGateIds([{ GateId: "2007260011" }], "gate_id")).toEqual(["2007260011"]);
  });
  it("rejects blank PO and unsupported/missing placeholders", () => {
    expect(() => grnPoSearchPath(GRN_PO_GATE_CONFIG, " ")).toThrow("Enter a PO Number");
    expect(() => grnPoSearchPath({ ...GRN_PO_GATE_CONFIG, endpoint: "/sap/service/Items" }, "410000750")).toThrow("{po_number}");
    expect(() => grnPoSearchPath({ ...GRN_PO_GATE_CONFIG, endpoint: "/sap/service/{po_number}/{other}" }, "410000750")).toThrow("unsupported");
  });
  it("escapes PO literals without allowing filter injection", () => {
    expect(decodeURIComponent(grnPoSearchPath(GRN_PO_GATE_CONFIG, "41'&x=1")).includes("PoNumber eq '41''&x=1'")).toBe(true);
    expect(new URL(grnPoSearchPath(GRN_PO_GATE_CONFIG, "41'&x=1"), GRN_PO_GATE_CONFIG.baseUrl).searchParams.has("x")).toBe(false);
  });
  it("rejects inactive or non-GET lookup APIs", () => {
    expect(() => grnPoSearchPath({ ...GRN_PO_GATE_CONFIG, method: "POST" }, "410000750")).toThrow("GET");
    expect(() => grnPoSearchPath({ ...GRN_PO_GATE_CONFIG, status: "Inactive" }, "410000750")).toThrow("Activate");
  });
});
describe("read-only GRN Check", () => {
  it("requires a Gate and action", () => {
    expect(checkGrnSelection({ ...valid, gateId: "", action: "" })).toEqual(["Select a DMR No first.", "Select an Action first."]);
  });
  it("validates the selected single JSON without changing screen quantity or saved JSON", () => {
    const original = structuredClone(valid);
    expect(checkGrnSelection(valid)).toEqual([]);
    expect(valid).toEqual(original);
  });
  it("uses multiple JSON only for multiple nonblank item numbers", () => {
    const api = { ...postApi, requestMultiplePayloadJson: "invalid" };
    expect(checkGrnSelection({ ...valid, postApi: api, rows: [{ item: "10", sloc: "RM01" }, { item: "" }] })).toEqual([]);
    expect(checkGrnSelection({ ...valid, postApi: api, rows: [{ item: "10" }, { item: "20" }] }).join()).toContain("Multiple line items");
  });
  it("detects invalid single JSON and empty item rows", () => {
    expect(checkGrnSelection({ ...valid, postApi: { ...postApi, requestSinglePayloadJson: "invalid" } }).join()).toContain("Single line item");
    expect(checkGrnSelection({ ...valid, rows: [{}] }).join()).toContain("item lines");
  });
  it("validates Cancel API without requiring posting JSON", () => {
    expect(checkGrnSelection({ ...valid, action: "A04 Cancel", postApi: null, rows: [] })).toEqual([]);
    expect(checkGrnSelection({ ...valid, action: "A04 Cancel", cancelApi: null }).join()).toContain("active POST API");
  });
  it("Display never requires a write API", () => {
    expect(checkGrnSelection({ ...valid, action: "A03 Display", postApi: null, cancelApi: null, rows: [] })).toEqual([]);
  });
  it("Check accepts four items with blank serials and rejects unresolved locations", () => {
    const rows = ["10", "20", "30", "40"].map((item) => ({ item, serial: "", sloc: "RM01" }));
    expect(checkGrnSelection({ ...valid, rows })).toEqual([]);
    expect(checkGrnSelection({ ...valid, rows: rows.map((row, index) => index === 2 ? { ...row, sloc: "" } : row) }).join()).toContain("Storage Location — line 3");
  });
});