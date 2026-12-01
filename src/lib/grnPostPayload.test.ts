import { describe, it, expect } from "vitest";
import { buildGrnPostPayload, missingSerialRows, missingGrnInputs } from "./grnPostPayload";

describe("buildGrnPostPayload", () => {
  it("matches the revised single-item example exactly", () => {
    expect(buildGrnPostPayload("2026-11-01", [{ item: "10", sloc: "ST00", serial: "SN0000101" }]))
      .toEqual({ PostingDate: "2026-11-01", StorageLocations: "10:ST00", Serials: "10:SN0000101" });
  });
  it("matches the revised three-item example exactly", () => {
    expect(buildGrnPostPayload("2026-12-01", [
      { item: "10", sloc: "ST00", serial: "SN0000101" },
      { item: "20", sloc: "ST00", serial: "SN0000201" },
      { item: "30", sloc: "ST00", serial: "SN0000301" },
    ])).toEqual({ PostingDate: "2026-12-01", StorageLocations: "10:ST00,20:ST00,30:ST00",
      Serials: "10:SN0000101,20:SN0000201,30:SN0000301" });
  });
  it("omits all PO fields even when the single row has PO data", () => {
    const body = buildGrnPostPayload("2026-11-01", [{ item: "10", purchaseOrder: "410000777", poItem: "10", sloc: "ST00", serial: "SN0000101,SN0000102" }]);
    expect(Object.keys(body)).toEqual(["PostingDate", "StorageLocations", "Serials"]);
    expect(body.Serials).toBe("10:SN0000101,10:SN0000102");
  });
  it("uses submitted order for nonconsecutive SAP items without mutating identifiers", () => {
    const rows = [{ item: "90", storageLocation: "ST01", serial: "SN9" }, { item: "10", sloc: "ST02", serial: "SN1" }];
    expect(buildGrnPostPayload("2026-11-01", rows)).toEqual({ PostingDate: "2026-11-01", StorageLocations: "90:ST01,10:ST02", Serials: "90:SN9,10:SN1" });
    expect(rows.map((r) => r.item)).toEqual(["90", "10"]);
  });
});

describe("missingSerialRows", () => {
  it("flags lines without a serial", () => {
    expect(missingSerialRows([{ item: "10", serial: "SN1" }, { item: "20", serial: " " }])).toEqual([1]);
  });
  it("treats separators without serial values as missing", () => {
    expect(missingSerialRows([{ item: "10", serial: " , , " }])).toEqual([0]);
  });
});

describe("missingGrnInputs", () => {
  it("identifies missing item, location and serial inputs", () => {
    expect(missingGrnInputs([{}])).toEqual([{ row: 0, field: "item" }, { row: 0, field: "sloc" }, { row: 0, field: "serial" }]);
  });
  it("validates storage for every line", () => {
    expect(missingGrnInputs([{ item: "10", sloc: "ST00", serial: "SN0000101" }, { item: "20", serial: "SN0000201" }])).toEqual([{ row: 1, field: "sloc" }]);
  });
  it("accepts a single item without a PO number", () => {
    expect(missingGrnInputs([{ item: "10", storageLocation: "ST00", serial: "SN0000101" }])).toEqual([]);
  });
});
