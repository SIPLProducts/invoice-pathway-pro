import { describe, expect, it } from "vitest";
import { dmrHeaderKey, dmrHeaderModel } from "./dmrHeader";
import { buildChangedPayload } from "./changedPayload";
import { sanitizeRow } from "@/hooks/useSapUpdate";
import type { FieldDef } from "./sapApisStore";

const field = (key: string, type: FieldDef["type"] = "string"): FieldDef => ({ key, label: key, type });
const configured = [field("Plant"), field("gate_id"), field("invoice_no"), field("mode_of_transport"), field("sgst", "number"), field("cgst", "number"), field("igst", "number"), field("freight", "number"), field("other_charges", "number")];
const row = { GateId: "001000260001", Plant: "1000", InvoiceNo: "INV-007", TransportType: "SEA WATER", SgstAmount: 0, CgstAmount: 12, IgstAmount: 0, FreightCharges: 100, OtherCharges: 5, TotalInvoiceValue: 125, _Item: [{ PoNumber: "00410000810" }] };

describe("saved DMR headers", () => {
  it.each(["gst", "GstNumber", "VendorGstin", "VendorGstNo"])("binds saved VendorGstNo to %s and TareWeight beside Net Weight", key => {
    const fields = [field(key), field("tare_weight", "number")];
    const live = { TareWeight: 0, NetWeight: 70, VendorGstNo: "36AABCG1234N1ZS" };
    const model = dmrHeaderModel(fields, live, fields);
    expect(model.rows.flat().find(binding => binding.field.label === "Vendor GST")).toMatchObject({ value: "36AABCG1234N1ZS", sourceKey: "VendorGstNo" });
    expect(model.rows.flat().find(binding => binding.field.label === "Tare Weight")).toMatchObject({ value: 0, sourceKey: "TareWeight" });
    expect(model.additional).toEqual([]);
    expect(model.editableFields.map(field => field.key)).toEqual(["VendorGstNo", "TareWeight"]);
  });
  it("does not invent update permissions for saved tare/GST fields", () => {
    expect(dmrHeaderModel([], { TareWeight: 12.75, VendorGstNo: "GST" }, []).editableFields).toEqual([]);
    expect(dmrHeaderKey({ VendorGstNo: "A", GstNumber: "B" }, "gst")).toBeUndefined();
  });
  it.each([
    ["mode_of_transport", "TransportType"], ["sgst", "SgstAmount"], ["cgst", "CgstAmount"],
    ["igst", "IgstAmount"], ["freight", "FreightCharges"], ["other_charges", "OtherCharges"],
  ])("resolves %s to the returned property %s", (key, actual) => {
    expect(dmrHeaderKey(row, key)).toBe(actual);
  });
  it("prefers exact keys and preserves a zero instead of an alias value", () => {
    const exact = { sgst: 0, SgstAmount: 17 };
    expect(dmrHeaderKey(exact, "sgst")).toBe("sgst");
    expect(dmrHeaderModel(configured, exact).amounts.find((part) => part.field.key === "sgst")?.value).toBe(0);
  });
  it("does not guess ambiguous preferred or alias matches", () => {
    expect(dmrHeaderKey({ SGST: 1, SgSt: 2, SgstAmount: 3 }, "sgst")).toBeUndefined();
    expect(dmrHeaderKey({ TransportType: "ROAD", transport_type: "AIR" }, "mode_of_transport")).toBeUndefined();
  });
  it("retains configured keys, saved invoice values and leading-zero identifiers", () => {
    const model = dmrHeaderModel(configured, row, [], "gate_id", "_item");
    const bindings = model.rows.flat();
    expect(bindings.find((part) => part.field.key === "gate_id")).toMatchObject({ sourceKey: "GateId", value: "001000260001" });
    expect(bindings.find((part) => part.field.key === "invoice_no")?.value).toBe("INV-007");
    expect(bindings.find((part) => part.field.key === "po_number")?.value).toBe("00410000810");
    expect(model.total).toBe(125);
    expect(model.amounts.find((part) => part.field.key === "sgst")?.value).toBe(0);
  });
  it("does not invent missing SAP values or choose a PO from differing items", () => {
    const model = dmrHeaderModel(configured, { _Item: [{ PoNumber: "001" }, { PoNumber: "002" }] });
    expect(model.rows.flat().find((part) => part.field.key === "po_number")?.value).toBeUndefined();
    expect(model.rows.flat().find((part) => part.field.key === "invoice_no")?.value).toBeUndefined();
    expect(model.total).toBeUndefined();
    expect(model.totalAmount).toBeUndefined();
  });
  it.each(["TotalAmount", "total_amount"])("reads saved %s exactly, including zero, without replacing it with a calculation", (key) => {
    const model = dmrHeaderModel(configured, { ...row, [key]: "0" });
    expect(model.totalAmount).toBe("0");
    expect(model.additional.some(binding => binding.sourceKey === key)).toBe(false);
  });
  it("does not guess ambiguous total amount fields", () => {
    expect(dmrHeaderModel(configured, { TOTAL_AMOUNT: 17, totalamount: 19 }).totalAmount).toBeUndefined();
  });
  it("allows only existing configured update fields, excluding keys and missing properties", () => {
    const model = dmrHeaderModel(configured, row, [field("gate_id"), field("sgst", "number"), field("invoice_date"), { ...field("mode_of_transport"), sendToSap: false }]);
    expect(model.editableFields.map((part) => part.key)).toEqual(["SgstAmount"]);
  });
  it("sends only the changed approved field using its actual SAP key through the existing sanitizer", () => {
    const model = dmrHeaderModel(configured, row, [field("gate_id"), field("sgst", "number"), field("invoice_no")]);
    const initial = { SgstAmount: "0", InvoiceNo: "INV-007" };
    const body = buildChangedPayload(model.editableFields, initial, { ...initial, SgstAmount: "15.25", GateId: "999", TransportType: "AIR" }, row, { keyFields: ["gate_id"] });
    expect(body).toEqual({ SgstAmount: 15.25 });
    expect(sanitizeRow(body, model.editableFields, row)).toEqual({ SgstAmount: 15.25 });
  });
});

it("updates header Remarks under the returned key without changing EntryType", () => {
  const live = { GateId: "2007260101", EntryType: "OUT", Remarks: "Original note" };
  const fields = [field("entry_type"), field("remarks")];
  const model = dmrHeaderModel(fields, live, fields);
  const initial = { Remarks: "Original note" };
  expect(buildChangedPayload(model.editableFields, initial, { Remarks: "Updated note\nBay 2", EntryType: "IN" }, live)).toEqual({ Remarks: "Updated note\nBay 2" });
  expect(live.EntryType).toBe("OUT");
  expect(model.rows.flat().find(binding => binding.field.label === "Remarks")?.value).toBe("Original note");
});
