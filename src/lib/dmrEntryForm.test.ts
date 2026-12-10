import { describe, expect, it } from "vitest";
import { dmrEntryFields, dmrEntryItems, dmrHeaderDefaults, dmrOcrFields, dmrOcrHeader, isTransportModeField, TRANSPORT_MODES } from "./dmrEntryForm";
import { buildGateCreatePayload } from "./gateCreatePayload";

describe("DMR EntryType initialization", () => {
  it.each(["EntryType", "entry_type"])("defaults blank %s to IN without changing the configured key", key => {
    expect(dmrHeaderDefaults({ [key]: "" }, [{ key, label: "Entry Type", type: "string" }], "DMR")).toEqual({ [key]: "IN" });
  });
  it("preserves explicit defaults, OCR and draft overrides", () => {
    const fields = [{ key: "EntryType", label: "Entry Type", type: "string" as const }];
    expect(dmrHeaderDefaults({ EntryType: "CUSTOM" }, fields, "DMR")).toEqual({ EntryType: "CUSTOM" });
    const initial = dmrHeaderDefaults({ EntryType: "" }, fields, "DMR");
    expect({ ...initial, ...dmrOcrHeader({ EntryType: "OUT" }, [], fields) }).toEqual({ EntryType: "OUT" });
  });
  it("does not add unconfigured fields or change other receipt types", () => {
    expect(dmrHeaderDefaults({}, [], "DMR")).toEqual({});
    expect(dmrHeaderDefaults({ EntryType: "" }, [{ key: "EntryType", label: "Entry Type", type: "string" }], "DSR")).toEqual({ EntryType: "" });
  });
});

describe("transport modes", () => {
  it("provides exactly the requested transport values in order", () => {
    expect(TRANSPORT_MODES).toEqual(["ROAD", "WATER", "AIR", "SEA WATER"]);
  });
  it("recognizes configured transport keys without changing unrelated fields", () => {
    expect(isTransportModeField("mode_of_transport")).toBe(true);
    expect(isTransportModeField("ModeOfTransport")).toBe(true);
    expect(isTransportModeField("transporter_name")).toBe(false);
    expect(dmrEntryFields([{ key: "ModeOfTransport", label: "Transport", type: "string", required: true }], []).headerFields.find((field) => isTransportModeField(field.key))).toMatchObject({ key: "ModeOfTransport", required: true });
  });
});

describe("whole-DMR weights", () => {
  it("keeps Gross Weight and Net Weight once in the header, not on each item", () => {
    const { headerFields } = dmrEntryFields([], []);
    expect(headerFields.filter((field) => field.key === "gross_weight")).toHaveLength(1);
    expect(headerFields.filter((field) => field.key === "net_weight")).toHaveLength(1);
    expect(dmrEntryItems([{ Material: "M1", gross_weight: 100, net_weight: 80 }, { Material: "M2", GrossWeight: 20 }])).toEqual([{ Material: "M1" }, { Material: "M2" }]);
  });
  it("requests OCR weights at document level only", () => {
    const fields = dmrOcrFields([], [{ key: "gross_weight", label: "Gross Weight", type: "number" }]);
    expect(fields.headerFields.find((field) => field.key === "gross_weight")?.type).toBe("number");
    expect(fields.itemFields).toEqual([]);
  });
  it("sends metadata-supported header weights but never invents a GST property", () => {
    expect(buildGateCreatePayload({ gross_weight: 100, net_weight: 80, gst: "GST123" }, [])).toEqual({ EntryType: "IN", GrossWeight: 100, NetWeight: 80, _Item: [] });
  });
});

describe("invoice PO transfer", () => {
  it("transfers a scanned header PO with leading zeros and preserves invoice values", () => {
    expect(dmrOcrHeader({ PoNumber: "00410000750", invoice_no: "INV7", GrossWeight: 123 }, [], [{ key: "gross_weight", label: "Gross Weight", type: "number" }])).toMatchObject({ po_number: "00410000750", invoice_no: "INV7", gross_weight: 123 });
  });
  it("uses the unique item PO when the invoice header has none", () => {
    expect(dmrOcrHeader({}, [{ PoNumber: "00410000750" }, { po_number: "00410000750" }], []).po_number).toBe("00410000750");
  });
  it("does not choose an arbitrary PO from a multi-PO invoice", () => {
    expect(dmrOcrHeader({}, [{ PoNumber: "1" }, { PoNumber: "2" }], []).po_number).toBeUndefined();
  });
  it("does not change the configured SAP property name or required rule", () => {
    const fields = dmrEntryFields([{ key: "Plant", label: "Plant", type: "string", required: true }], []);
    expect(fields.headerFields.find((field) => field.key === "Plant")).toMatchObject({ key: "Plant", required: true });
    expect(fields.headerFields.some((field) => field.key === "plant")).toBe(false);
  });
});