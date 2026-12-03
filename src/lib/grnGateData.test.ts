import { describe, expect, it } from "vitest";
import { findGrnGate, grnDataFromGate, grnGateReadPath } from "./grnGateData";
import { GRN_PO_GATE_CONFIG } from "./grnPoSearch";

describe("GRN selected Gate mapping", () => {
  it("maps the complete header and all item rows without modifying SAP values", () => {
    const gate = { GateId: "TEST_GATE", PoNumber: "410000810", Vendor: "V1", VendorName: "Supplier", Plant: "1000", GateDate: "2026-12-03", _Item: [
      { ItemNo: "10", Material: "M1", Quantity: "2.50", Unit: "EA", StorageLocation: "ST00" },
      { ItemNo: "20", Material: "M2", Quantity: "4", Unit: "KG" },
    ] };
    const original = structuredClone(gate);
    const result = grnDataFromGate(gate, "_Item", () => ({ movementType: "101" }));
    expect(result.header).toMatchObject({ poNumber: "410000810", vendor: "V1", vendorName: "Supplier", docDate: "2026-12-03" });
    expect(result.rows).toHaveLength(2);
    expect(result.rows[0]).toMatchObject({ item: "10", qty: "2.50", sloc: "ST00", plant: "1000" });
    expect(result.rows[1]).toMatchObject({ item: "20", qty: "4" });
    expect(gate).toEqual(original);
    expect(result.header).not.toHaveProperty("postDate");
    expect(result.header).not.toHaveProperty("action");
  });
  it("resolves configured Gate keys and adds item expansion without removing existing expansion", () => {
    const api = { ...GRN_PO_GATE_CONFIG, endpoint: "/sap/service/Headers?$expand=Partner&$filter=Plant eq '1000'" };
    const url = new URL(grnGateReadPath(api, "Lines"), api.baseUrl);
    expect(url.searchParams.get("$expand")).toBe("Partner,Lines");
    expect(url.searchParams.get("$filter")).toBe("Plant eq '1000'");
    const rows = [{ CustomGate: "TEST_GATE" }];
    expect(findGrnGate(rows, "TEST_GATE", "custom_gate")).toBe(rows[0]);
    expect(findGrnGate(rows, "OTHER", "custom_gate")).toBeUndefined();
  });
});