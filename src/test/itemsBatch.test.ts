import { describe, it, expect } from "vitest";
import { buildItemsBatchBody } from "@/lib/itemsBatch";

const rows = [
  { GateId: "2007260011", ItemNo: "10", Remarks: "old" },
  { GateId: "2007260011", ItemNo: "20", Quantity: 1 },
  { GateId: "2007260011", ItemNo: "30", Remarks: "same" },
];

describe("items batch body", () => {
  it("includes only changed lines, each with only its changed fields", () => {
    const body = buildItemsBatchBody("2007260011", rows, {
      0: { Remarks: "ITEM CHANGED1" },
      1: { Quantity: 2, Batch: "B001" },
      2: {},
    });
    expect(body).toEqual({
      gateId: "2007260011",
      items: [
        { item_no: "10", Remarks: "ITEM CHANGED1" },
        { item_no: "20", Quantity: 2, Batch: "B001" },
      ],
    });
  });
  it("sends no items when nothing changed", () => {
    expect(buildItemsBatchBody("1", rows, {}).items).toEqual([]);
  });
});
