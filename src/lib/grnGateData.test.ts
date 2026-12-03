import { describe, expect, it } from "vitest";
import { findGrnGate, grnDataFromGate, grnGateReadPath } from "./grnGateData";
import { GRN_PO_GATE_CONFIG } from "./grnPoSearch";

describe("selected GRN Gate data", () => {
  it("maps PO 460000025 header and every actual item without mutating SAP values", () => {
    const gate = { GateId: "2003260001", PoNumber: "460000025", Vendor: "V001", VendorName: "Supplier",
      Plant: "1000", InvoiceNo: "INV25", GateDate: "2026-12-03", _Item: [
        { ItemNo: "10", PoNumber: "460000025", Material: "M1", Quantity: "2.50", Unit: "EA", StorageLocation: "ST00" },
        { ItemNo: "20", PoNumber: "460000025", Material: "M2", Quantity: "4", Unit: "KG", Plant: "2000" },
      ] };
    const original = structuredClone(gate);
    const result = grnDataFromGate(gate, "_Item", () => ({ movementType: "101" }));
    expect(result.header).toMatchObject({ poNumber: "460000025", vendor: "V001", vendorName: "Supplier", plant: "1000", deliveryNote: "INV25", docDate: "2026-12-03" });
    expect(result.rows).toHaveLength(2);
    expect(result.rows[0]).toMatchObject({ item: "10", qty: "2.50", sloc: "ST00", storageLocation: "ST00", plant: "1000" });
    expect(result.rows[1]).toMatchObject({ item: "20", qty: "4", plant: "2000" });
    expect(gate).toEqual(original);
    expect(result.header).not.toHaveProperty("postDate");
    expect(result.header).not.toHaveProperty("action");
  });
  it("does not invent unknown vendor/date/quantity values", () => {
    const result = grnDataFromGate({ _Item: [{ PoNumber: "460000025", ItemNo: "10" }] }, "_Item", () => ({}));
    expect(result.header).toMatchObject({ poNumber: "460000025", vendor: "", docDate: "", city: "" });
    expect(result.rows[0].qty).toBe("");
  });
  it("uses configured keys and includes item expansion without removing existing expansion", () => {
    const path = grnGateReadPath({ ...GRN_PO_GATE_CONFIG, endpoint: "/sap/service/Headers?$expand=Partner&$filter=Plant eq '1000'" }, "Lines");
    const query = new URL(path, GRN_PO_GATE_CONFIG.baseUrl).searchParams;
    expect(query.get("$expand")).toBe("Partner,Lines");
    expect(query.get("$filter")).toBe("Plant eq '1000'");
    const rows = [{ CustomGate: "2003260001" }, { CustomGate: "2003260002" }];
    expect(findGrnGate(rows, "2003260001", "custom_gate")).toBe(rows[0]);
    expect(findGrnGate(rows, "missing", "CustomGate")).toBeUndefined();
  });
});