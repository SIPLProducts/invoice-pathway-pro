import { describe, expect, it } from "vitest";
import { dmrEntryFields, dmrWritableHeaderFields, dmrEntryItems, dmrHeaderDefaults, dmrOcrFields, dmrOcrHeader, isTransportModeField, TRANSPORT_MODES } from "./dmrEntryForm";
import { buildGateCreatePayload } from "./gateCreatePayload";

describe("DMR EntryType initialization", () => {
  it.each(["EntryType", "entry_type"])("defaults blank %s to IN without changing the configured key", key => {
    expect(dmrHeaderDefaults({ [key]: "" }, [{ key, label: "Entry Type", type: "string" }], "DMR")).toEqual({ [key]: "IN" });
  });
  it("keeps IN instead of configured, OCR or draft categories", () => {
    const fields = [{ key: "EntryType", label: "Entry Type", type: "string" as const }];
    expect(dmrHeaderDefaults({ EntryType: "Material" }, fields, "DMR")).toEqual({ EntryType: "IN" });
    const initial = dmrHeaderDefaults({ EntryType: "" }, fields, "DMR");
    expect({ ...initial, ...dmrOcrHeader({ EntryType: "Material", entry_type: "OUT", ENTRY_TYPE: "Material" }, [], fields) }).toEqual({ EntryType: "IN" });
  });
  it.each(["DMR", "DSR", "DER"])("normalizes hidden %s draft keys without changing other values", type => {
    expect(dmrHeaderDefaults({ entry_type: "Material", Remarks: "Keep note" }, [{ key: "EntryType", label: "Type", type: "string" }], type)).toEqual({ entry_type: "IN", EntryType: "IN", Remarks: "Keep note" });
  });
  it("never requests EntryType from OCR in headers or items", () => {
    const fields = ["EntryType", "entry_type", "ENTRY-TYPE"].map(key => ({ key, label: key, type: "string" as const }));
    const request = dmrOcrFields(fields, [...fields, { key: "Material", label: "Material", type: "string" }]);
    expect(request.headerFields.map(field => field.key)).not.toEqual(expect.arrayContaining(["EntryType"]));
    for (const field of fields) expect(request.headerFields.map(value => value.key)).not.toContain(field.key);
    expect(request.itemFields.map(field => field.key)).toEqual(["Material"]);
  });
  it("does not add unconfigured fields and initializes every receipt type", () => {
    expect(dmrHeaderDefaults({}, [], "DMR")).toEqual({});
    for (const type of ["DMR", "DSR", "DER"]) {
      expect(dmrHeaderDefaults({ EntryType: "" }, [{ key: "EntryType", label: "Entry Type", type: "string" }], type)).toEqual({ EntryType: "IN" });
    }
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
  it.each(["DSR", "DER"] as const)("hides Tare Weight from %s rows, extras and validation fields", type => {
    const fields = ["TareWeight", "tare_weight", "TARE-WEIGHT"].map(key => ({ key, label: "Tare Weight", type: "number" as const, required: true }));
    const layout = dmrEntryFields(fields, [], true, type);
    for (const list of [layout.rows.flat(), layout.extras, layout.headerFields]) {
      expect(list.some(field => field.label === "Tare Weight")).toBe(false);
      for (const field of fields) expect(list.map(value => value.key)).not.toContain(field.key);
    }
    expect(layout.rows.find(row => row.some(field => field.key === "net_weight"))?.map(field => field.label)).toEqual(["Net Weight", "Received Date", "Received By"]);
    expect(fields.every(field => field.required)).toBe(true);
  });
  it("keeps DMR Tare Weight and its configured required rule unchanged", () => {
    const field = { key: "TareWeight", label: "Tare Weight", type: "number" as const, required: true };
    expect(dmrEntryFields([field], [], true, "DMR").headerFields.find(value => value.key === field.key)).toEqual(field);
    expect(dmrEntryFields([], [], true, "DMR").rows.flat().filter(value => value.label === "Tare Weight")).toHaveLength(1);
  });
  it("groups one optional Tare Weight beside Net Weight and removes item aliases", () => {
    const fields = [{ key: "TareWeight", label: "Tare", type: "number" as const }];
    const layout = dmrEntryFields(fields, []);
    expect(layout.rows.find(row => row.some(field => field.key === "net_weight"))?.map(field => field.label)).toEqual(["Net Weight", "Tare Weight", "Received Date", "Received By"]);
    expect(layout.headerFields.filter(field => field.label === "Tare Weight")).toEqual([{ ...fields[0], label: "Tare Weight" }]);
    expect(dmrEntryItems([{ Material: "M1", tare_weight: 7.25 }, { Material: "M2", TareWeight: 0 }])).toEqual([{ Material: "M1" }, { Material: "M2" }]);
    const ocr = dmrOcrFields(fields, fields);
    expect(ocr.headerFields.filter(field => field.label === "Tare Weight")).toHaveLength(1);
    expect(ocr.itemFields).toEqual([]);
  });
  it.each(["DMR", "DSR", "DER"])("retains %s OCR/draft tare and GST values without calculating Net Weight", type => {
    const fields = dmrEntryFields([], []).headerFields;
    const captured = dmrOcrHeader({ TareWeight: 12.75, VendorGstNo: "36AABCG1234N1ZS", NetWeight: 70 }, [], fields);
    expect(dmrHeaderDefaults(captured, fields, type)).toMatchObject({ tare_weight: 12.75, gst: "36AABCG1234N1ZS", net_weight: 70 });
  });
  it("does not give unrelated services writable fallback weight or GST fields", () => {
    const configured = dmrWritableHeaderFields([], false);
    const layout = dmrEntryFields(configured, []);
    expect(layout.headerFields.find(field => field.key === "tare_weight")).toMatchObject({ sendToSap: false });
    expect(layout.headerFields.find(field => field.key === "gst")).toMatchObject({ sendToSap: false });
  });
  it("does not guess ambiguous OCR GST aliases or replace an exact captured value", () => {
    const fields = [{ key: "gst", label: "GST", type: "string" as const }];
    expect(dmrOcrHeader({ VendorGstNo: "A", GstNumber: "B" }, [], fields).gst).toBeUndefined();
    expect(dmrOcrHeader({ gst: "C", VendorGstNo: "A" }, [], fields).gst).toBe("C");
  });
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
  it("sends header weights and Vendor GST under the requested SAP property", () => {
    expect(buildGateCreatePayload({ gross_weight: 100, net_weight: 80, gst: "GST123" }, [])).toEqual({ EntryType: "IN", GrossWeight: 100, NetWeight: 80, VendorGstNo: "GST123", _Item: [] });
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

describe("DMR hidden contract fields and Remarks", () => {
  it("keeps hidden EntryType initialized without an invisible required rule", () => {
    const fields = dmrEntryFields([{ key: "EntryType", label: "EntryType", type: "string", required: true }], [], true).headerFields;
    expect(fields.find(field => field.key === "EntryType")?.required).toBe(false);
    expect(buildGateCreatePayload(dmrHeaderDefaults({ EntryType: "" }, fields, "DMR"), []).EntryType).toBe("IN");
  });
  it.each(["Remarks", "remarks"])("maps %s header Remarks separately from item Remarks", key => {
    const fields = dmrWritableHeaderFields([{ key, label: "Remarks", type: "string" }], true);
    expect(fields.filter(field => field.key.toLowerCase() === "remarks")).toHaveLength(1);
    const layout = dmrEntryFields(fields, []);
    expect(layout.rows.flat().find(field => field.label === "Remarks")?.key).toBe(key);
    expect(buildGateCreatePayload({ [key]: "Header note\nBay 2" }, [{ Material: "M1", Remarks: "Line note" }])).toMatchObject({ Remarks: "Header note\nBay 2", _Item: [{ Remarks: "Line note" }] });
  });
  it("extends only the verified GateHeader contract", () => {
    expect(dmrWritableHeaderFields([], true)).toEqual([{ key: "Remarks", label: "Remarks", type: "string", showInForm: true }]);
    expect(dmrWritableHeaderFields([], false)).toEqual([]);
  });
});
