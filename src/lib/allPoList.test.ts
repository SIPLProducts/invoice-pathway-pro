import { describe, expect, it } from "vitest";
import { ALL_PO_LIST_CONFIG, filterPoGroups, groupPoItems } from "./allPoList";
import { GRN_PO_GATE_CONFIG } from "./grnPoSearch";

const sample = [
  ...["1000260001", "1000260012", "1000260013", "1000260021"].map((GateId) => ({ GateId, ItemNo: "10", PoNumber: "4500000000" })),
  { GateId: "2005260001", ItemNo: "10", PoNumber: "460000014" },
  { GateId: "2005260011", ItemNo: "10", PoNumber: "470000176" },
  { GateId: "2005260011", ItemNo: "20", PoNumber: "470000176" },
];

describe("All PO List", () => {
  it("uses the supplied eligible GET without changing the existing PO lookup", () => {
    expect(ALL_PO_LIST_CONFIG.endpoint).toBe("/sap/opu/odata4/sap/zsb_gate_entry_o4/srvd_a2x/sap/zsd_gate_entry/0001/GateItem?$filter=_Header/GateStatus ne 'GR POSTED' and _Header/GateStatus ne 'SES POSTED'&$select=GateId,ItemNo,PoNumber,PoItem,Material,MaterialDesc,Quantity,OpenQty,Unit,Plant,StorageLocation,Batch&$orderby=GateId,ItemNo");
    expect(ALL_PO_LIST_CONFIG.method).toBe("GET");
    expect(GRN_PO_GATE_CONFIG.endpoint).toContain("PoNumber eq '{po_number}'");
  });
  it("counts four records across four Gates for PO 4500000000", () => {
    const group = groupPoItems(sample).find((entry) => entry.poNumber === "4500000000");
    expect(group?.rows).toHaveLength(4);
    expect(group?.gateCount).toBe(4);
  });
  it("counts one record and one Gate for PO 460000014", () => {
    const group = groupPoItems(sample).find((entry) => entry.poNumber === "460000014");
    expect(group?.rows).toHaveLength(1);
    expect(group?.gateCount).toBe(1);
  });
  it("counts both item lines of one Gate for PO 470000176", () => {
    const group = groupPoItems(sample).find((entry) => entry.poNumber === "470000176");
    expect(group?.rows).toHaveLength(2);
    expect(group?.gateCount).toBe(1);
  });
  it("deduplicates repeated composite identities without losing other Gates or lines", () => {
    expect(groupPoItems([...sample, sample[0]]).reduce((total, group) => total + group.rows.length, 0)).toBe(7);
  });
  it("preserves blank values, incomplete identities, normalized fields and original SAP values", () => {
    const rows = [{ po_number: "001", gate_id: "010", item_no: "10", Quantity: 0, Batch: "" }, { PoNumber: "", GateId: "", ItemNo: "" }, { PoNumber: "", GateId: "", ItemNo: "" }];
    const before = JSON.stringify(rows);
    const groups = groupPoItems(rows);
    expect(groups.find((g) => g.poNumber === "001")?.rows[0]).toBe(rows[0]);
    expect(groups.find((g) => g.poNumber === "")?.rows).toHaveLength(2);
    expect(groups.find((g) => g.poNumber === "")?.gateCount).toBe(0);
    expect(JSON.stringify(rows)).toBe(before);
  });
  it("search returns all records of matching POs and clearing restores all groups", () => {
    const groups = groupPoItems(sample);
    expect(filterPoGroups(groups, " 470000176 ")[0]?.rows).toHaveLength(2);
    expect(filterPoGroups(groups, "missing")).toEqual([]);
    expect(filterPoGroups(groups, "")).toHaveLength(3);
  });
});