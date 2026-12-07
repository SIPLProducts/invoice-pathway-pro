import { getPath } from "./getPath";
import { canWriteGrn } from "./grnActions";

type RecordRow = Record<string, unknown>;
export interface GrnReceiptInput {
  gateId: string;
  dmr: RecordRow | null;
  childKey?: string;
  header: RecordRow;
  rows: RecordRow[];
  request: RecordRow;
  documents: RecordRow[];
  /** Submitted prefixes in actual-row order for automatic requests. */
  itemPrefixes?: string[];
}
export interface GrnReceipt {
  references: string[];
  fields: Record<string, string>;
  items: { material: string; description: string; unit: string; invoiceQty: string; acceptedQty: string; storage: string; remarks: string }[];
}
const read = (row: unknown, ...keys: string[]) => {
  for (const key of keys) {
    const value = getPath(row, key);
    if ((typeof value === "string" || typeof value === "number") && String(value).trim()) return String(value).trim();
  }
  return "";
};
export function receiptDate(value: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})(?:$|T)/.exec(value);
  return match ? `${match[3]}-${match[2]}-${match[1]}` : value;
}
export function canPreviewGrnReceipt(ok: boolean, action: string, documents: RecordRow[]): boolean {
  return ok && canWriteGrn(action) && !action.startsWith("A04") && documents.some((doc) => Boolean(read(doc, "material_doc")));
}
function requestedItemValue(request: RecordRow, item: string, field: string) {
  const values = read(request, field).split(",").map((part) => part.trim().split(":"));
  const matches = values.filter(([key]) => key === item);
  return matches.length === 1 ? matches[0][1] ?? "" : "";
}
/** Build independent printable strings before reset, without inventing SAP identifiers or quantities. */
export function buildGrnReceipt(input: GrnReceiptInput): GrnReceipt {
  const { dmr, header, request, documents, rows } = input;
  const authoritative = documents.length === 1 ? documents[0] : {};
  const rawItems = input.childKey ? getPath(dmr, input.childKey) : [];
  const sources = Array.isArray(rawItems) ? rawItems : [];
  const references = [...new Set(documents.flatMap((doc) => {
    const number = read(doc, "material_doc");
    const year = read(doc, "material_doc_year");
    return number ? [`${number}${year && year !== "0" ? ` / ${year}` : ""}`] : [];
  }))];
  const datePair = (number: string, date: string) => [number, receiptDate(date)].filter(Boolean).join(" / ");
  return {
    references,
    fields: {
      postingDate: receiptDate(read(authoritative, "posting_date") || read(request, "PostingDate")),
      documentDate: receiptDate(read(authoritative, "document_date") || read(request, "DocumentDate") || read(dmr, "invoice_date") || read(header, "docDate")),
      project: read(authoritative, "project_name") || read(dmr, "project_name", "plant_name"),
      vendor: read(authoritative, "vendor_name") || read(dmr, "vendor_name") || read(header, "vendorName"),
      gst: read(dmr, "gst", "gstin", "gst_number", "vendor_gst"),
      vendorAddress: read(dmr, "vendor_address"),
      invoice: read(request, "DeliveryNote") || read(dmr, "invoice_no", "invoice_number", "reference_doc") || read(header, "deliveryNote"),
      po: read(dmr, "po_number") || read(header, "poNumber"),
      gate: datePair(read(dmr, "security_gate_entry_no", "gate_id") || input.gateId, read(dmr, "gate_date")),
      dmr: datePair(read(dmr, "dmr_no", "dmr_number"), read(dmr, "dmr_date")),
      transporter: read(dmr, "transporter_name"), vehicle: read(dmr, "vehicle_no"),
      lr: datePair(read(dmr, "lr_no", "lr_number"), read(dmr, "lr_date")),
      headerText: read(authoritative, "header_text") || read(header, "headerText") || read(dmr, "remarks"),
      gross: read(dmr, "gross_weight"), tare: read(dmr, "tare_weight"), net: read(dmr, "net_weight"),
    },
    items: rows.filter((row) => read(row, "item")).map((row, index) => {
      const item = read(row, "item");
      const matched = sources.filter((source) => read(source, "item_no") === item);
      const source = matched.length === 1 ? matched[0] : {};
      return {
        material: read(source, "material", "materials_code") || read(row, "material"),
        description: read(source, "material_desc", "materials_description") || read(row, "matText"),
        unit: read(source, "unit", "uom") || read(row, "eun"),
        invoiceQty: read(source, "invoice_quantity"),
        acceptedQty: requestedItemValue(request, input.itemPrefixes?.[index] ?? item, "Quantities") || read(source, "accepted_quantity", "goods_receipt_quantity"),
        storage: requestedItemValue(request, input.itemPrefixes?.[index] ?? item, "StorageLocations") || read(source, "storage_location") || read(row, "sloc"),
        remarks: read(source, "remarks") || read(row, "itemText"),
      };
    }),
  };
}