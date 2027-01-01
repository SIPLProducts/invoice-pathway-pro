import type { FieldDef } from "./sapApisStore";

type Row = Record<string, string | number | boolean>;
const normalize = (key: string) => key.toLowerCase().replace(/[\s_\-./]+/g, "");
export const TRANSPORT_MODES = ["ROAD", "WATER", "AIR", "SEA WATER"] as const;
export const isEntryTypeField = (key: string) => normalize(key) === "entrytype";
export const isRemarksField = (key: string) => normalize(key) === "remarks";

/** Extend only the verified GateHeader contract, never unrelated configured services. */
export function dmrWritableHeaderFields(fields: FieldDef[], gateHeader: boolean): FieldDef[] {
  if (!gateHeader || fields.some((field) => isRemarksField(field.key))) return fields;
  return [...fields, { key: "Remarks", label: "Remarks", type: "string", showInForm: true }];
}

export const isTransportModeField = (key: string) => normalize(key) === "modeoftransport";
const weightKeys = new Set(["grossweight", "tareweight", "netweight"]);
export const isDmrHeaderWeight = (key: string) => weightKeys.has(normalize(key));

/** Hidden create-only contract value, shared by every receipt tab and draft recovery. */
export function dmrHeaderDefaults(row: Row, fields: FieldDef[], _receiptType: string): Row {
  const next = { ...row };
  for (const key of Object.keys(next)) if (isEntryTypeField(key)) next[key] = "IN";
  for (const field of fields) {
    if (isEntryTypeField(field.key)) next[field.key] = "IN";
  }
  return next;
}

const rows: Array<Array<[string, string, FieldDef["type"]?]>> = [
  [["plant", "Plant"]],
  [["po_number", "PO / OBD Number"], ["vendor", "Vendor Code"], ["vendor_name", "Vendor Name"], ["gst", "Vendor GST"]],
  [["gate_id", "Gate No"], ["gate_date", "Gate Date", "date"], ["gate_time", "Gate Time", "time"], ["driver_name", "Driver Name"]],
  [["invoice_no", "DC/Invoice Number"], ["invoice_date", "Invoice Date", "date"], ["mode_of_transport", "Mode of Transport"], ["transporter_name", "Transporter Name"]],
  [["lr_no", "LR Number"], ["lr_date", "LR Date", "date"], ["vehicle_report_date", "Vehicle Report Date", "date"], ["vehicle_report_time", "Vehicle Report Time", "time"], ["vehicle_release_date", "Vehicle Release Date", "date"], ["vehicle_release_time", "Vehicle Release Time", "time"]],
  [["eway_bill_no", "E-Way Bill Number"], ["eway_bill_date", "E-Way Bill Date", "date"], ["weighment_ticket_no", "Weight Ticket Number"], ["gross_weight", "Gross Weight", "number"]],
  [["net_weight", "Net Weight", "number"], ["tare_weight", "Tare Weight", "number"], ["received_date", "Received Date", "date"], ["received_by", "Received By"]],
  [["vehicle_no", "Vehicle Number"], ["unloading_location", "Unloading Location"], ["remarks", "Remarks"]],
];
const aliases: Record<string, string[]> = {
  gateid: ["GateNo", "GateEntryNo"], vendor: ["VendorCode"], gst: ["GstNumber", "Gstin", "VendorGst", "VendorGstin", "VendorGstNo"],
  invoiceno: ["InvoiceNumber"], lrno: ["LrNumber"], ewaybillno: ["EWayBillNumber"], weighmentticketno: ["WeighmentTicketNumber"],
  vehicleno: ["VehicleNumber"],
};

export function dmrEntryFields(configured: FieldDef[], amountKeys: readonly string[], hideEntryType = false, receiptType?: "DMR" | "DSR" | "DER") {
  const includeField = (key: string) => !(["DSR", "DER"].includes(receiptType ?? "") && normalize(key) === "tareweight");
  const available = configured.filter((field) => field.key && includeField(field.key) && (field.showInForm !== false || (hideEntryType && isEntryTypeField(field.key))));
  const used = new Set<string>();
  const grouped = rows.map((row) => row.filter(([key]) => {
    if (!includeField(key)) return false;
    if (key === "vehicle_no") return available.some(field => ["vehicleno", "vehiclenumber"].includes(normalize(field.key)));
    return key !== "remarks" || hideEntryType || available.some((field) => isRemarksField(field.key));
  })).filter((row) => row.length > 0).map((row) => row.map(([key, label, type = "string"]) => {
    // The lookup uses its own independent PO/OBD values.
    if (key === "po_number") return { key, label, type, sendToSap: false };
    const exact = available.find((field) => field.key === key);
    const matches = available.filter((field) => [key, ...(aliases[normalize(key)] ?? [])].some((name) => normalize(field.key) === normalize(name)));
    const match = exact ?? (matches.length === 1 ? matches[0] : undefined);
    if (match) used.add(match.key);
    return match ? { ...match, label } : { key, label, type, showInForm: true, sendToSap: false };
  }));
  const extras = available.filter((field) => !used.has(field.key) && !["totalinvoicevalue", "totalamount"].includes(normalize(field.key)) && !amountKeys.includes(field.key) && !["ponumber", "obdnumber"].includes(normalize(field.key)))
    .map((field) => hideEntryType && isEntryTypeField(field.key) ? { ...field, required: false, showInForm: false } : field);
  return { rows: grouped, extras, headerFields: [...grouped.flat(), ...extras, ...available.filter((field) => amountKeys.includes(field.key))] };
}

/** Invoice PO numbers are identifiers, never converted to numeric values. */
export function dmrOcrHeader(header: Row, items: Row[], fields: FieldDef[]): Row {
  // Invoice categories such as "Material" are not SAP EntryType codes.
  const out: Row = Object.fromEntries(Object.entries(header).filter(([key]) => !isEntryTypeField(key)));
  for (const field of fields) {
    if (isEntryTypeField(field.key)) continue;
    if (Object.prototype.hasOwnProperty.call(header, field.key)) continue;
    const normalized = Object.keys(header).filter((key) => normalize(key) === normalize(field.key));
    const matches = normalized.length ? normalized : Object.keys(header).filter((key) => (aliases[normalize(field.key)] ?? []).some(name => normalize(key) === normalize(name)));
    if (matches.length === 1) out[field.key] = header[matches[0]];
  }
  const values = Object.entries(header).filter(([key]) => normalize(key) === "ponumber").map(([, value]) => String(value).trim()).filter(Boolean);
  const itemValues = items.flatMap((item) => Object.entries(item).filter(([key]) => normalize(key) === "ponumber").map(([, value]) => String(value).trim()).filter(Boolean));
  const candidates = [...new Set(values.length ? values : itemValues)];
  if (candidates.length === 1) out.po_number = candidates[0];
  return out;
}

export function dmrEntryItems(items: Row[]): Row[] {
  return items.map((row) => Object.fromEntries(Object.entries(row).filter(([key]) => !isDmrHeaderWeight(key))));
}

/** Capture requests the same header-level fields as manual entry. */
export function dmrOcrFields(header: FieldDef[], items: FieldDef[]) {
  const grouped = dmrEntryFields(header, []).headerFields;
  if (!grouped.some(field => normalize(field.key) === "totalinvoicevalue")) grouped.push({ key: "TotalInvoiceValue", label: "Invoice base/taxable value BEFORE taxes and charges (not final payable total)", type: "number" });
  if (!grouped.some(field => normalize(field.key) === "totalamount")) grouped.push({ key: "TotalAmount", label: "Final payable invoice total INCLUDING taxes and charges", type: "number" });
  return { headerFields: grouped.filter((field) => !isEntryTypeField(field.key)), itemFields: items.filter((field) => !isDmrHeaderWeight(field.key) && !isEntryTypeField(field.key)) };
}