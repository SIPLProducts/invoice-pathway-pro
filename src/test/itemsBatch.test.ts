import { describe, it, expect } from "vitest";
import { buildItemsBatchBody } from "@/lib/itemsBatch";

const rows = [
  { GateId: "2007260011", ItemNo: "10", Remarks: "old" },
  { GateId: "2007260011", ItemNo: "20", Quantity: 1, Unit: "EA" },
  { GateId: "2007260011", ItemNo: "30", Remarks: "same" },
];

describe("items batch body", () => {
  it("includes only changed lines and sends the existing Unit with changed Quantity", () => {
    const body = buildItemsBatchBody("2007260011", rows, {
      0: { Remarks: "ITEM CHANGED1" },
      1: { Quantity: 2, Batch: "B001" },
      2: {},
    });
    expect(body).toEqual({
      gateId: "2007260011",
      items: [
        { item_no: "10", Remarks: "ITEM CHANGED1" },
        { item_no: "20", Quantity: 2, Batch: "B001", Unit: "EA" },
      ],
    });
  });
  it("sends no items when nothing changed", () => {
    expect(buildItemsBatchBody("1", rows, {}).items).toEqual([]);
  });
  it("sends zero Quantity with the original Unit", () => {
    expect(buildItemsBatchBody("2007260011", rows, { 1: { Quantity: 0 } }).items)
      .toEqual([{ item_no: "20", Quantity: 0, Unit: "EA" }]);
  });
  it("sends decimal Quantity with the original Unit", () => {
    expect(buildItemsBatchBody("2007260011", rows, { 1: { Quantity: 2.75 } }).items)
      .toEqual([{ item_no: "20", Quantity: 2.75, Unit: "EA" }]);
  });
  it("does not add Quantity or Unit to unrelated edits", () => {
    expect(buildItemsBatchBody("2007260011", rows, { 1: { Remarks: "updated" } }).items)
      .toEqual([{ item_no: "20", Remarks: "updated" }]);
  });
  it("preserves SAP property casing, item identifiers, and source values", () => {
    const row = { gate_id: "0001", item_no: "010", quantity: 1, UNIT: "KG" };
    const patch = { quantity: 3 };
    expect(buildItemsBatchBody("0001", [row], { 0: patch }).items)
      .toEqual([{ item_no: "010", quantity: 3, UNIT: "KG" }]);
    expect(row).toEqual({ gate_id: "0001", item_no: "010", quantity: 1, UNIT: "KG" });
    expect(patch).toEqual({ quantity: 3 });
  });
});
