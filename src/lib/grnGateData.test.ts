import { describe, expect, it } from "vitest";
import { findGrnGate, grnDataFromGate, grnGateReadPath } from "./grnGateData";
import { buildGrnPostPayload } from "./grnPostPayload";
import { GRN_PO_GATE_CONFIG } from "./grnPoSearch";

describe("GRN selected Gate mapping", () => {
  it.each(["OpenQty", "open_qty", "open_quantity", "OpenQuantity"])("maps %s separately from the posting quantity", key => {
    const source = { _Item: [{ ItemNo: "10", Quantity: "2.50", [key]: "12.75", Unit: "KG" }] };
    const mapped = grnDataFromGate(source, "_Item", () => ({}));
    expect(mapped.rows[0]).toMatchObject({ qty: "2.50", openQty: "12.75", eun: "KG" });
    expect(buildGrnPostPayload("2026-12-15", mapped.rows).Quantities).toBe("10:2.50");
    expect(source._Item[0][key]).toBe("12.75");
  });
  it("preserves zero open quantity and leaves missing open quantity blank", () => {
    const mapped = grnDataFromGate({ _Item: [{ Quantity: "3", OpenQty: 0 }, { Quantity: "4" }] }, "_Item", () => ({}));
    expect(mapped.rows.map(row => row.openQty)).toEqual(["0", ""]);
  });
  it("maps the complete header and all item rows without modifying SAP values", () => {
    const gate = { GateId: "TEST_GATE", PoNumber: "410000810", Vendor: "V1", VendorName: "Supplier", Plant: "1000", GateDate: "2026-12-03", _Item: [
      { ItemNo: "10", Material: "M1", Quantity: "2.50", Unit: "EA", StorageLocation: "ST00" },
      { ItemNo: "20", Material: "M2", Quantity: "4", Unit: "KG" },
    ] };
    const original = structuredClone(gate);
    const result = grnDataFromGate(gate, "_Item", () => ({ movementType: "101" }));
    expect(result.header).toMatchObject({ poNumber: "410000810", vendor: "V1", vendorName: "Supplier", docDate: "" });
    expect(result.rows).toHaveLength(2);
    expect(result.rows[0]).toMatchObject({ item: "10", qty: "2.50", sloc: "ST00", plant: "1000" });
    expect(result.rows[1]).toMatchObject({ item: "20", qty: "4" });
    expect(gate).toEqual(original);
    expect(result.header.postDate).toBe("");
    expect(result.header).not.toHaveProperty("action");
  });
  it("uses ReceivedDate only for posting, not invoice or Gate date", () => {
    expect(grnDataFromGate({ ReceivedDate: "2026-12-02", InvoiceDate: "2026-11-28", GateDate: "2026-12-07" }, "_Item", () => ({})).header.postDate).toBe("2026-12-02");
    expect(grnDataFromGate({ received_date: "2026-12-03", GateDate: "2026-12-07" }, "_Item", () => ({})).header.postDate).toBe("2026-12-03");
    expect(grnDataFromGate({ InvoiceDate: "2026-11-28", GateDate: "2026-12-07" }, "_Item", () => ({})).header.postDate).toBe("");
  });
  it("uses invoice date only, even when the Gate date differs", () => {
    expect(grnDataFromGate({ InvoiceDate: "2026-11-28", GateDate: "2026-12-07" }, "_Item", () => ({})).header.docDate).toBe("2026-11-28");
    expect(grnDataFromGate({ InvoiceDate: null, GateDate: "2026-12-07" }, "_Item", () => ({})).header.docDate).toBe("");
  });
  it("maps DeliveryNote from Invoice No only, never ReferenceDoc", () => {
    expect(grnDataFromGate({ InvoiceNo: "INV-2026-0456", ReferenceDoc: "OTHER" }, "_Item", () => ({})).header.deliveryNote).toBe("INV-2026-0456");
    expect(grnDataFromGate({ InvoiceNo: "", ReferenceDoc: "OTHER" }, "_Item", () => ({})).header.deliveryNote).toBe("");
  });
  it("maps receiver, actual quantities and each item's unloading point with header fallback", () => {
    const result = grnDataFromGate({ ReceivedBy: "RAMESH", UnloadingLocation: "GATE1", _Item: [
      { ItemNo: "10", Quantity: "400", StorageLocation: "ST00" },
      { ItemNo: "20", Quantity: "400", StorageLocation: "ST00", UnloadingPoint: "GATE2" },
    ] }, "_Item", () => ({}));
    expect(result.header.receivedBy).toBe("RAMESH");
    expect(result.rows.map(row => [row.item, row.qty, row.sloc, row.unloadingPoint])).toEqual([["10", "400", "ST00", "GATE1"], ["20", "400", "ST00", "GATE2"]]);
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