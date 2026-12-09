import { describe, expect, it } from "vitest";
import { duplicateInvoice, invoiceCombination, invoiceField } from "./dmrInvoice";
import type { FieldDef } from "./sapApisStore";

const tuple = { plant: "2007", vendor: "001234", invoice: "INV-007" };
const api = { rowKey: "gate_id", responseHeaderFields: [] };
describe("DMR invoice combination", () => {
  it("blocks the exact plant, vendor and invoice combination in any status", () => {
    expect(duplicateInvoice([{ Plant: "2007", Vendor: "001234", InvoiceNo: "INV-007", GateId: "2007260101", GateStatus: "CANCELLED" }], tuple, api)).toEqual({ duplicate: true, gateId: "2007260101" });
  });
  it("allows the same invoice for a different plant", () => {
    expect(duplicateInvoice([{ Plant: "2008", Vendor: "001234", InvoiceNo: "INV-007" }], tuple, api).duplicate).toBe(false);
  });
  it("allows the same invoice for a different vendor", () => {
    expect(duplicateInvoice([{ Plant: "2007", Vendor: "001235", InvoiceNo: "INV-007" }], tuple, api).duplicate).toBe(false);
  });
  it("trims but preserves leading zeros, case and punctuation", () => {
    expect(invoiceCombination({ Plant: " 2007 ", VendorCode: " 001234 ", InvoiceNumber: " INV-007 " }, [])).toEqual(tuple);
    for (const invoice of ["INV007", "INV-7", "inv-007", "INV-0078"]) expect(duplicateInvoice([{ Plant: "2007", Vendor: "001234", InvoiceNo: invoice }], tuple, api).duplicate).toBe(false);
    expect(duplicateInvoice([{ Plant: "2007", Vendor: "1234", InvoiceNo: "INV-007" }], tuple, api).duplicate).toBe(false);
  });
  it("uses configured paths and safe PascalCase properties", () => {
    const fields: FieldDef[] = [{ key: "plant", label: "Plant", type: "string" }, { key: "supplier", label: "Vendor Code", type: "string" }, { key: "document.Reference", label: "DC/Invoice Number", type: "string" }];
    expect(duplicateInvoice([{ Plant: "2007", Supplier: "001234", Document: { Reference: "INV-007" } }], tuple, { ...api, responseHeaderFields: fields }).duplicate).toBe(true);
  });
  it("blocks missing or ambiguous returned identifiers rather than declaring a clear result", () => {
    expect(() => duplicateInvoice([{ Plant: "2007", Vendor: "001234" }], tuple, api)).toThrow("missing the invoice");
    expect(() => duplicateInvoice([{ Plant: "2007", Vendor: "001234", InvoiceNo: "A", InvoiceNumber: "B" }], tuple, api)).toThrow("ambiguous");
    expect(() => invoiceField([{ key: "invoice_no", type: "string", label: "A" }, { key: "InvoiceNumber", type: "string", label: "B" }], "invoice")).toThrow("ambiguous");
  });
});