import { describe, it, expect } from "vitest";
import { buildGrnPostPayload, missingPoFields, missingSerialRows, missingGrnInputs } from "./grnPostPayload";

describe("buildGrnPostPayload", () => {
  it("matches the single-item Gate-ID sample without PoItem", () => {
    expect(buildGrnPostPayload("2026-11-01", [{ item: "10", sloc: "ST00", serial: "SN0000101" }], { poNumber: "410000777", poItem: "10" }))
      .toEqual({ PoNumber: "410000777", PostingDate: "2026-11-01", StorageLocations: "10:ST00", Serials: "10:SN0000101" });
  });
  it("matches all per-item locations and multiple serials, omitting PO fields", () => {
    expect(buildGrnPostPayload("2026-11-01", [
      { item: "10", sloc: "ST00", serial: "SN0000101, SN0000102" },
      { item: "20", sloc: "ST01", serial: "SN0000201,SN0000202" },
    ], { poNumber: "410000777", poItem: "10" })).toEqual({
      PostingDate: "2026-11-01", StorageLocations: "10:ST00,20:ST01",
      Serials: "10:SN0000101,10:SN0000102,20:SN0000201,20:SN0000202",
    });
  });
  it("keeps PoNumber for a single line even with multiple serials and prefers the line PO", () => {
    const b = buildGrnPostPayload("2026-11-01", [{ item: "10", purchaseOrder: "410000777", serial: "SN0000101,SN0000102" }], { poNumber: "OTHER" });
    expect(b.PoNumber).toBe("410000777");
    expect(b.Serials).toBe("10:SN0000101,10:SN0000102");
  });
  it("flags missing PO fields", () => {
    expect(missingPoFields(buildGrnPostPayload("2026-11-26", [{ item: "10" }]))).toEqual(["PO Number"]);
    expect(missingPoFields(buildGrnPostPayload("2026-11-26", [{ item: "10" }, { item: "20" }]))).toEqual([]);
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
  it("identifies each missing input for highlighting", () => {
    expect(missingGrnInputs([{}])).toEqual([
      { row: 0, field: "item" }, { row: 0, field: "sloc" }, { row: 0, field: "serial" }, { row: 0, field: "purchaseOrder" },
    ]);
  });
  it("validates every line and does not require PO for multiple lines", () => {
    expect(missingGrnInputs([{ item: "10", sloc: "ST00", serial: "SN0000101" }, { item: "20", serial: "SN0000201" }])).toEqual([{ row: 1, field: "sloc" }]);
  });
  it("accepts the single-item header PO fallback", () => {
    expect(missingGrnInputs([{ item: "10", storageLocation: "ST00", serial: "SN0000101" }], "410000777")).toEqual([]);
  });
});
