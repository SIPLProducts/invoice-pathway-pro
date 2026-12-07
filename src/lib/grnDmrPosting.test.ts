import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { grnRequestPreflight, GRN_REQUEST_EXAMPLES } from "./grnRequest";
import { grnDataFromGate } from "./grnGateData";
import type { SapApi } from "./sapApisStore";

const api = { name: "Post Mat Doc Against DMR", requestPayloadSource: "by-line-count", requestSinglePayloadJson: GRN_REQUEST_EXAMPLES.single, requestMultiplePayloadJson: GRN_REQUEST_EXAMPLES.multiple } as SapApi;
beforeEach(() => { vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(new Date(2026, 11, 7, 13, 17)); });
afterEach(() => vi.useRealTimers());
describe("DMR-only GRN values and received posting date", () => {
  const gate = { ReceivedDate: "2026-12-02", InvoiceDate: "2026-11-28", InvoiceNo: "INV-2026-0456", ReceivedBy: "RAMESH", UnloadingLocation: "GATE1", _Item: [
    { ItemNo: "10", Quantity: "400", StorageLocation: "ST00" },
    { ItemNo: "20", Quantity: "400", StorageLocation: "ST00" },
  ] };
  it.each([1, 2])("maps all seven fields for %s actual DMR items", count => {
    const data = grnDataFromGate({ ...gate, _Item: gate._Item.slice(0, count) }, "_Item", () => ({}));
    expect(grnRequestPreflight(api, data.header.postDate, data.rows, data.header)).toMatchObject({ issues: [], body: {
      PostingDate: "2026-12-02", DocumentDate: "2026-11-28", DeliveryNote: "INV-2026-0456", ReceivedBy: "RAMESH",
      StorageLocations: count === 1 ? "10:ST00" : "10:ST00,20:ST00", UnloadingPoints: count === 1 ? "10:GATE1" : "10:GATE1,20:GATE1", Quantities: count === 1 ? "10:400" : "10:400,20:400",
    } });
  });
  it("keeps the DMR received date after midnight", () => {
    const data = grnDataFromGate(gate, "_Item", () => ({}));
    expect(grnRequestPreflight(api, data.header.postDate, data.rows, data.header).body?.PostingDate).toBe("2026-12-02");
    vi.setSystemTime(new Date(2026, 11, 8, 0, 1));
    expect(grnRequestPreflight(api, data.header.postDate, data.rows, data.header).body?.PostingDate).toBe("2026-12-02");
  });
  it("blocks missing ReceivedDate without substituting Gate date or today", () => {
    const data = grnDataFromGate({ ...gate, ReceivedDate: "", GateDate: "2026-12-07" }, "_Item", () => ({}));
    const result = grnRequestPreflight(api, data.header.postDate, data.rows, data.header);
    expect(result.headers).toContain("postDate");
    expect(result.body).toBeUndefined();
  });
  it("uses different DMR values and preserves decimal quantity and item identifiers", () => {
    const data = grnDataFromGate({ ReceivedDate: "2026-12-03", InvoiceDate: "2026-12-06", InvoiceNo: "OTHER-9", ReceivedBy: "SUNIL", _Item: [{ ItemNo: "0030", Quantity: "12.50", StorageLocation: "RM02", UnloadingPoint: "DOCK2" }] }, "_Item", () => ({}));
    expect(grnRequestPreflight(api, data.header.postDate, data.rows, data.header).body).toEqual({ PostingDate: "2026-12-03", DocumentDate: "2026-12-06", DeliveryNote: "OTHER-9", ReceivedBy: "SUNIL", StorageLocations: "0030:RM02", UnloadingPoints: "0030:DOCK2", Quantities: "0030:12.50" });
  });
});