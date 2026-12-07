import { describe, it, expect } from "vitest";
import { buildGrnPostPayload, buildGrnSerials, missingGrnInputs, validGrnQuantity } from "./grnPostPayload";
const header = { docDate: "2026-11-28", deliveryNote: "INV-2026-0456", receivedBy: "RAMESH" };
const rows = [
  { item: "10", sloc: "ST00", unloadingPoint: "GATE1", qty: "50" },
  { item: "20", sloc: "ST00", unloadingPoint: "GATE1", qty: "30" },
  { item: "30", sloc: "ST00", unloadingPoint: "GATE2", qty: "12.5" },
];
describe("seven-field GRN contract", () => {
  it("matches the user's exact updated payload", () => {
    expect(buildGrnPostPayload("2026-11-30", rows, header)).toEqual({
      PostingDate: "2026-11-30", DocumentDate: "2026-11-28", DeliveryNote: "INV-2026-0456", ReceivedBy: "RAMESH",
      StorageLocations: "10:ST00,20:ST00,30:ST00", UnloadingPoints: "10:GATE1,20:GATE1,30:GATE2", Quantities: "10:50,20:30,30:12.5",
    });
  });
  it("uses one actual item and does not send serials or PO properties", () => {
    expect(buildGrnPostPayload("2026-11-30", [{ ...rows[2], serial: "SN", purchaseOrder: "PO", poItem: "10" }], header)).toEqual({
      PostingDate: "2026-11-30", DocumentDate: "2026-11-28", DeliveryNote: "INV-2026-0456", ReceivedBy: "RAMESH",
      StorageLocations: "30:ST00", UnloadingPoints: "30:GATE2", Quantities: "30:12.5",
    });
  });
  it("aligns out-of-order item prefixes without changing SAP data", () => {
    const actual = [rows[2], rows[0]]; const original = structuredClone(actual);
    expect(buildGrnPostPayload("2026-11-30", actual, header)).toMatchObject({ StorageLocations: "30:ST00,10:ST00", UnloadingPoints: "30:GATE2,10:GATE1", Quantities: "30:12.5,10:50" });
    expect(actual).toEqual(original);
  });
  it.each(["", "0", "0.00", "-1", "NaN", "1e2", "12,5", "Infinity"])("rejects invalid/nonpositive quantity %s", value => expect(validGrnQuantity(value)).toBe(false));
  it.each(["12.5", "0.001", "50", "50.000"])("accepts decimal quantity %s", value => expect(validGrnQuantity(value)).toBe(true));
  it("highlights all missing item fields", () => {
    expect(missingGrnInputs([{}])).toEqual(["item", "sloc", "unloadingPoint", "qty"].map(field => ({ row: 0, field })));
    expect(missingGrnInputs(rows)).toEqual([]);
  });
  it("checks each line and blocks delimiter injection", () => {
    expect(missingGrnInputs([rows[0], { ...rows[1], unloadingPoint: "GATE1,30:BAD", qty: "-2" }])).toEqual([{ row: 1, field: "unloadingPoint" }, { row: 1, field: "qty" }]);
  });
  it("preserves optional serial behavior for legacy custom templates only", () => {
    expect(buildGrnSerials([{ item: "10" }, { item: "20", serial: "SN1,SN2" }])).toBe("10:' ',20:SN1,20:SN2");
    expect(buildGrnSerials([{ item: "10" }])).toBe("10:' ' ");
  });
});
