import { describe, expect, it } from "vitest";
import { buildGateCreatePayload } from "./gateCreatePayload";
import { dmrHeaderModel } from "./dmrHeader";

describe("metadata-verified Create DMR mappings", () => {
  it.each(["gst", "GstNumber", "Gstin", "VendorGst", "VendorGstin", "VendorGstNo"])("writes %s to VendorGstNo and preserves decimal tare", key => {
    expect(buildGateCreatePayload({ [key]: "36AABCG1234N1ZS", tare_weight: "12.75", net_weight: 70 }, [])).toEqual({ EntryType: "IN", VendorGstNo: "36AABCG1234N1ZS", TareWeight: 12.75, NetWeight: 70, _Item: [] });
  });
  it("prefers exact VendorGstNo and omits conflicting or blank GST aliases", () => {
    expect(buildGateCreatePayload({ VendorGstNo: "EXACT", gst: "OTHER" }, []).VendorGstNo).toBe("EXACT");
    expect(buildGateCreatePayload({ gst: "A", GstNumber: "B" }, [])).not.toHaveProperty("VendorGstNo");
    expect(buildGateCreatePayload({ VendorGstNo: "", gst: "A" }, [])).not.toHaveProperty("VendorGstNo");
  });
  it.each(["Material", "OUT", "IN", "", "CUSTOM"])("sends IN regardless of stale EntryType %s", value => {
    expect(buildGateCreatePayload({ EntryType: value, entry_type: "Material", Remarks: "Keep note" }, [{ Material: "M1" }])).toMatchObject({ EntryType: "IN", Remarks: "Keep note", _Item: [{ Material: "M1" }] });
  });
  it("sends invoice and transport values under the returned SAP keys", () => {
    expect(buildGateCreatePayload({ invoice_no: "INV-2026-0456", invoice_date: "28-11-2026", mode_of_transport: "ROAD", transporter_name: "ABC", lr_no: "LR-12", lr_date: "2026-11-28" }, [])).toMatchObject({ InvoiceNo: "INV-2026-0456", InvoiceDate: "2026-11-28", TransportType: "ROAD", TransporterName: "ABC", Lrno: "LR-12", LrDate: "2026-11-28" });
  });
  it("keeps vehicle dates and times separate, retaining seconds until edited", () => {
    expect(buildGateCreatePayload({ vehicle_report_date: "2026-12-07", vehicle_report_time: "10:31:47", vehicle_release_date: "2026-12-07", vehicle_release_time: "12:16" }, [])).toMatchObject({ VehicleReportDate: "2026-12-07", VehicleReportTime: "10:31:47", VehicleReleaseDate: "2026-12-07", VehicleReleaseTime: "12:16:00" });
  });
  it("maps E-way, weighment and receiving fields", () => {
    expect(buildGateCreatePayload({ eway_bill_no: "000456", eway_bill_date: "2026-11-28", weighment_ticket_no: "WT-1", received_date: "2026-12-07", received_by: "RAMESH", unloading_location: "GATE1" }, [])).toMatchObject({ EwayBillNo: "000456", EwayBillDate: "2026-11-28", WeighmentTicketNo: "WT-1", ReceivedDate: "2026-12-07", ReceivedBy: "RAMESH", UnloadingLocation: "GATE1" });
  });
  it("preserves zero, decimal weights, taxes, charges and totals", () => {
    expect(buildGateCreatePayload({ gross_weight: "100.125", tare_weight: "0", net_weight: "80.5", sgst: "0", cgst: "12.5", igst: 0, freight: "100", other_charges: "5", TotalInvoiceValue: 125, TotalAmount: 242.5 }, [])).toMatchObject({ GrossWeight: 100.125, TareWeight: 0, NetWeight: 80.5, SgstAmount: 0, CgstAmount: 12.5, IgstAmount: 0, FreightCharges: 100, OtherCharges: 5, TotalInvoiceValue: 125, TotalAmount: 242.5 });
  });
  it("maps supported item fields without changing identifiers or quantities", () => {
    expect(buildGateCreatePayload({ plant: "2007" }, [{ materials_code: "0002", goods_receipt_quantity: "12.5", uom: "BAG", po_number: "0041000839", po_item: "00010", batch_no: "B1", delivery_no: "0007", delivery_item: "00020", invoice_no: "INV-45", weight: "0", remarks: "Checked" }])._Item).toEqual([{ Material: "0002", Plant: "2007", Quantity: 12.5, StorageLocation: "", Unit: "BAG", PoNumber: "0041000839", PoItem: "00010", Batch: "B1", DeliveryNo: "0007", DeliveryItem: "00020", InvoiceNo: "INV-45", Weight: 0, Remarks: "Checked" }]);
  });
  it("never sends generated, audit, approval, unknown or unsupported properties", () => {
    const forbidden = { GateId: "565", ItemNo: "10", CreatedBy: "SYSTEM", CreatedAt: "2026-12-07T06:48:14Z", LastChangedAt: "now", LocalLastChangedAt: "now", GateStatus: "OPEN", SAP__Messages: [], receipt_type: "DMR", approval: "Approved", rate: 50, invoice_quantity: 1 };
    expect(buildGateCreatePayload(forbidden, [{ ...forbidden, Material: "M1" }])).toEqual({ EntryType: "IN", _Item: [{ Material: "M1", StorageLocation: "" }] });
  });
  it("omits blank optional dates and nonfinite numeric values", () => {
    expect(buildGateCreatePayload({ invoice_date: "", received_date: null, sgst: "NaN", freight: Infinity }, [])).toEqual({ EntryType: "IN", _Item: [] });
  });
  it("prefers exact SAP keys and does not guess ambiguous aliases", () => {
    expect(buildGateCreatePayload({ TransportType: "AIR", mode_of_transport: "ROAD" }, []).TransportType).toBe("AIR");
    expect(buildGateCreatePayload({ mode_of_transport: "ROAD", ModeOfTransport: "AIR" }, [])).not.toHaveProperty("TransportType");
    expect(buildGateCreatePayload({}, [{ Material: "M1", batch_no: "B1", supplier_batch: "" }])._Item).toEqual([{ Material: "M1", Batch: "B1", StorageLocation: "" }]);
  });
  it("reads back returned values rather than retaining the submitted form values", () => {
    const payload = buildGateCreatePayload({ invoice_no: "INV-45", mode_of_transport: "ROAD", sgst: 12.5 }, []);
    const response = { ...payload, GateId: "2007260066", SgstAmount: 0 };
    const model = dmrHeaderModel(["invoice_no", "mode_of_transport", "sgst"].map(key => ({ key, label: key, type: "string" })), response);
    expect(model.rows.flat().find(binding => binding.field.key === "invoice_no")?.value).toBe("INV-45");
    expect(model.rows.flat().find(binding => binding.field.key === "mode_of_transport")?.value).toBe("ROAD");
    expect(model.amounts.find(binding => binding.field.key === "sgst")?.value).toBe(0);
  });
});