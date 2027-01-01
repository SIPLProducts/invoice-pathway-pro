import type { FieldDef, SapApi } from "./sapApisStore";
import { GATE_AMOUNT_KEYS } from "./sapApisStore";
import { dmrEntryFields, isEntryTypeField } from "./dmrEntryForm";
import { getPath } from "./getPath";

type Row = Record<string, unknown>;
const norm = (key: string) => key.replace(/[\s_\-./]+/g, "").toLowerCase();
const aliases: Record<string, string[]> = {
  gateid: ["GateNo", "GateEntryNo"],
  vendor: ["VendorCode"],
  gst: ["GstNumber", "Gstin", "VendorGst", "VendorGstin", "VendorGstNo"],
  gstnumber: ["Gst", "Gstin", "VendorGst", "VendorGstin", "VendorGstNo"],
  gstin: ["Gst", "GstNumber", "VendorGst", "VendorGstin", "VendorGstNo"],
  vendorgst: ["Gst", "GstNumber", "Gstin", "VendorGstin", "VendorGstNo"],
  vendorgstin: ["Gst", "GstNumber", "Gstin", "VendorGst", "VendorGstNo"],
  vendorgstno: ["Gst", "GstNumber", "Gstin", "VendorGst", "VendorGstin"],
  invoiceno: ["InvoiceNumber"],
  vehicleno: ["VehicleNumber"],
  modeoftransport: ["TransportType"],
  lrno: ["LrNumber"],
  ewaybillno: ["EWayBillNumber"],
  weighmentticketno: ["WeighmentTicketNumber"],
  sgst: ["SgstAmount"],
  cgst: ["CgstAmount"],
  igst: ["IgstAmount"],
  freight: ["FreightCharges"],
  ponumber: ["PurchaseOrder"],
};

/** An ambiguous preferred match must not fall through to another alias. */
export function dmrHeaderKey(row: Row, key: string): string | undefined {
  if (Object.prototype.hasOwnProperty.call(row, key)) return key;
  const normalized = Object.keys(row).filter((candidate) => norm(candidate) === norm(key));
  if (normalized.length) return normalized.length === 1 ? normalized[0] : undefined;
  const aliasNames = aliases[norm(key)] ?? [];
  const matches = Object.keys(row).filter((candidate) => aliasNames.some((alias) => norm(alias) === norm(candidate)));
  return matches.length === 1 ? matches[0] : undefined;
}

export { dmrCreateApi } from "./dmrCreateApi";

export interface DmrHeaderBinding {
  field: FieldDef;
  sourceKey?: string;
  value: unknown;
}

export function dmrHeaderModel(configured: FieldDef[], row: Row, updateFields: FieldDef[] = [], keyField = "gate_id", childKey = "_Item") {
  const layout = dmrEntryFields(configured, GATE_AMOUNT_KEYS, true);
  const used = new Set<string>();
  const bind = (field: FieldDef): DmrHeaderBinding => {
    const sourceKey = dmrHeaderKey(row, field.key);
    if (sourceKey) used.add(sourceKey);
    let value = sourceKey ? row[sourceKey] : undefined;
    if (!sourceKey && norm(field.key) === "ponumber") {
      const children = getPath(row, childKey);
      if (Array.isArray(children)) {
        const values = children.map((item) => {
          if (!item || typeof item !== "object") return undefined;
          const itemRow = item as Row;
          const key = dmrHeaderKey(itemRow, "po_number");
          return key ? itemRow[key] : undefined;
        });
        const unique = [...new Set(values.filter((part) => part !== undefined && part !== null && String(part).trim() !== "").map(String))];
        if (unique.length === 1 && values.every((part) => part !== undefined && part !== null && String(part).trim() !== "")) value = unique[0];
      }
    }
    return { field: norm(field.key) === "gateid" ? { ...field, label: "DR ID" } : field, sourceKey, value };
  };
  const rows = layout.rows.map((fields) => fields.map(bind));
  const extras = layout.extras.filter((field) => !isEntryTypeField(field.key)).map(bind);
  const amounts = layout.headerFields.filter((field) => GATE_AMOUNT_KEYS.some((key) => key === field.key)).map(bind);
  const absentTotalKey = (key: string) => !Object.keys(row).some(candidate => norm(candidate) === norm(key))
    ? updateFields.find(field => norm(field.key) === norm(key) && field.sendToSap !== false)?.key : undefined;
  const totalKey = dmrHeaderKey(row, "TotalInvoiceValue") ?? absentTotalKey("TotalInvoiceValue");
  if (totalKey) used.add(totalKey);
  const totalAmountKey = dmrHeaderKey(row, "TotalAmount") ?? absentTotalKey("TotalAmount");
  if (totalAmountKey) used.add(totalAmountKey);
  const readonly = new Set(["gateid", norm(keyField), "createdat", "createdby", "lastchangedat", "lastchangedby", "locallastchangedat", "gatestatus"]);
  const editableFields: FieldDef[] = [];
  for (const field of updateFields) {
    if (isEntryTypeField(field.key) || field.sendToSap === false || field.showInForm === false) continue;
    const sourceKey = dmrHeaderKey(row, field.key) ?? (["totalinvoicevalue", "totalamount"].includes(norm(field.key)) ? absentTotalKey(field.key) : undefined);
    if (!sourceKey || readonly.has(norm(field.key)) || readonly.has(norm(sourceKey))) continue;
    if (editableFields.some((candidate) => candidate.key === sourceKey)) continue;
    const live = row[sourceKey];
    if (live !== null && typeof live === "object") continue;
    editableFields.push({ ...field, key: sourceKey, type: typeof live === "number" ? "number" : typeof live === "boolean" ? "boolean" : field.type });
  }
  const additional = Object.entries(row)
    .filter(([key, value]) => !isEntryTypeField(key) && !used.has(key) && !key.startsWith("@") && key !== "SAP__Messages" && (value === null || typeof value !== "object"))
    .map(([key, value]) => ({ field: { key, label: key, type: "string" as const }, sourceKey: key, value }));
  return { rows, extras, amounts, additional, totalKey, totalAmountKey, total: totalKey ? row[totalKey] : undefined, totalAmount: totalAmountKey ? row[totalAmountKey] : undefined, editableFields };
}

export type DmrHeaderModel = ReturnType<typeof dmrHeaderModel>;