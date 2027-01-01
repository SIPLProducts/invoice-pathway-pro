/**
 * GateHeader deep insert: explicit writable properties verified against the
 * configured service metadata. Never copy response/audit fields into a write.
 */
type Row = Record<string, unknown>;

const norm = (k: string) => k.toLowerCase().replace(/[\s_\-./]+/g, "");

function pick(row: Row, names: string[]): unknown {
  const present = (v: unknown) => v !== undefined && v !== null && String(v).trim() !== "";
  if (Object.prototype.hasOwnProperty.call(row, names[0])) return present(row[names[0]]) ? row[names[0]] : undefined;
  const direct = Object.keys(row).filter((k) => norm(k) === norm(names[0]));
  if (direct.length) return direct.length === 1 && present(row[direct[0]]) ? row[direct[0]] : undefined;
  const matches = Object.keys(row).filter((k) => present(row[k]) && names.slice(1).some((name) => norm(name) === norm(k)));
  return matches.length === 1 && present(row[matches[0]]) ? row[matches[0]] : undefined;
}

const str = (v: unknown) => (v === undefined ? undefined : String(v).trim());
const num = (v: unknown) => {
  if (v === undefined) return undefined;
  const n = Number(v);
  return Number.isFinite(n) ? n : undefined;
};
const time = (v: unknown) => {
  const s = str(v);
  if (!s) return undefined;
  return /^\d{2}:\d{2}$/.test(s) ? `${s}:00` : s;
};
const date = (v: unknown) => {
  const s = str(v);
  if (!s) return undefined;
  const m = s.match(/^(\d{2})[-/.](\d{2})[-/.](\d{4})$/);
  return m ? `${m[3]}-${m[2]}-${m[1]}` : s.slice(0, 10);
};

function clean(o: Row): Row {
  const out: Row = {};
  for (const [k, v] of Object.entries(o)) if (v !== undefined) out[k] = v;
  return out;
}

export function buildGateCreatePayload(header: Row, items: Row[], childKey = "_Item"): Row {
  const plant = str(pick(header, ["Plant"]));
  const body: Row = clean({
    Plant: plant,
    GateDate: date(pick(header, ["GateDate", "gate_date"])),
    GateTime: time(pick(header, ["GateTime", "gate_time"])),
    Vendor: str(pick(header, ["Vendor"])),
    VendorName: str(pick(header, ["VendorName", "vendor_name"])),
    VendorGstNo: str(pick(header, ["VendorGstNo", "gst", "GstNumber", "Gstin", "VendorGst", "VendorGstin"])),
    VehicleNo: str(pick(header, ["VehicleNo", "vehicle_no"])),
    DriverName: str(pick(header, ["DriverName", "driver_name"])),
    EntryType: "IN",
    Lrno: str(pick(header, ["Lrno", "lr_no", "LrNumber"])),
    VehicleType: str(pick(header, ["VehicleType"])),
    DriverMobile: str(pick(header, ["DriverMobile"])),
    LicenseNo: str(pick(header, ["LicenseNo"])),
    TransportType: str(pick(header, ["TransportType", "mode_of_transport", "ModeOfTransport"])),
    Purpose: str(pick(header, ["Purpose"])),
    DocumentType: str(pick(header, ["DocumentType"])),
    ReferenceDoc: str(pick(header, ["ReferenceDoc"])),
    GrossWeight: num(pick(header, ["GrossWeight"])),
    TareWeight: num(pick(header, ["TareWeight"])),
    NetWeight: num(pick(header, ["NetWeight"])),
    Remarks: str(pick(header, ["Remarks"])),
    PurchaseOrderType: str(pick(header, ["PurchaseOrderType"])),
    InvoiceNo: str(pick(header, ["InvoiceNo", "invoice_no", "InvoiceNumber"])),
    InvoiceDate: date(pick(header, ["InvoiceDate"])),
    TransporterName: str(pick(header, ["TransporterName"])),
    LrDate: date(pick(header, ["LrDate"])),
    VehicleReportDate: date(pick(header, ["VehicleReportDate"])),
    VehicleReportTime: time(pick(header, ["VehicleReportTime"])),
    VehicleReleaseDate: date(pick(header, ["VehicleReleaseDate"])),
    VehicleReleaseTime: time(pick(header, ["VehicleReleaseTime"])),
    EwayBillNo: str(pick(header, ["EwayBillNo", "EWayBillNumber"])),
    EwayBillDate: date(pick(header, ["EwayBillDate"])),
    WeighmentTicketNo: str(pick(header, ["WeighmentTicketNo", "WeighmentTicketNumber"])),
    ReceivedDate: date(pick(header, ["ReceivedDate"])),
    ReceivedBy: str(pick(header, ["ReceivedBy"])),
    UnloadingLocation: str(pick(header, ["UnloadingLocation"])),
    TotalInvoiceValue: num(pick(header, ["TotalInvoiceValue"])),
    SgstAmount: num(pick(header, ["SgstAmount", "sgst"])),
    CgstAmount: num(pick(header, ["CgstAmount", "cgst"])),
    IgstAmount: num(pick(header, ["IgstAmount", "igst"])),
    FreightCharges: num(pick(header, ["FreightCharges", "freight"])),
    OtherCharges: num(pick(header, ["OtherCharges"])),
    TotalAmount: num(pick(header, ["TotalAmount"])),
  });
  body[childKey] = items
    .filter((r) => pick(r, ["Material", "materials_code", "material_code"]) !== undefined || pick(r, ["PoNumber", "po_number"]) !== undefined)
    .map((r) =>
      clean({
        Material: str(pick(r, ["Material", "materials_code", "material_code"])),
        MaterialDesc: str(pick(r, ["MaterialDesc", "materials_description", "material_description"])),
        OpenQty: num(pick(r, ["OpenQty", "open_quantity", "OpenQuantity"])),
        Plant: str(pick(r, ["Plant", "profit_center_plant"])) ?? plant,
        PoItem: str(pick(r, ["PoItem", "po_item"])),
        PoNumber: str(pick(r, ["PoNumber", "po_number"])) ?? str(pick(header, ["po_number", "PoNumber"])),
        Quantity: num(pick(r, ["Quantity", "goods_receipt_quantity", "GrQuantity"])),
        StorageLocation: str(pick(r, ["StorageLocation", "storage_location"])) ?? "",
        Unit: str(pick(r, ["Unit", "uom"])),
        Batch: str(pick(r, ["Batch", "batch_no", "supplier_batch"])),
        DeliveryNo: str(pick(r, ["DeliveryNo"])),
        DeliveryItem: str(pick(r, ["DeliveryItem"])),
        InvoiceNo: str(pick(r, ["InvoiceNo", "InvoiceNumber"])),
        Weight: num(pick(r, ["Weight"])),
        Remarks: str(pick(r, ["Remarks"])),
      }),
    );
  return body;
}

/** True when the API creates into a GateHeader entity (deep insert with _Item). */
export function isGateCreate(endpoint?: string, childKey?: string): boolean {
  return /GateHeader/i.test(endpoint ?? "") && (childKey ?? "_Item") === "_Item";
}
