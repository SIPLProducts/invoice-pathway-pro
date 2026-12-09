import type { FieldDef, SapApi } from "./sapApisStore";
import { getPath } from "./getPath";

const normalize = (value: string) => value.toLowerCase().replace(/[\s_\-./]+/g, "");
const aliases = {
  plant: ["plant"],
  vendor: ["vendor", "vendor_code", "VendorCode"],
  invoice: ["invoice_no", "InvoiceNo", "InvoiceNumber", "invoice_number"],
} as const;
type Part = keyof typeof aliases;
export type InvoiceCombination = { plant: string; vendor: string; invoice: string };
export const DUPLICATE_INVOICE = "Invalid invoice number: already exists for this plant and vendor.";

export function invoiceField(fields: FieldDef[], part: Part): FieldDef | undefined {
  const matches = fields.filter((field) => aliases[part].some((alias) => normalize(field.key) === normalize(alias)) ||
    (part === "invoice" && ["dcinvoicenumber", "invoicenumber", "invoiceno"].includes(normalize(field.label))) ||
    (part === "vendor" && normalize(field.label) === "vendorcode"));
  if (matches.length > 1) throw new Error(`The DMR ${part} field is ambiguous in SAP API Settings.`);
  return matches[0];
}

export function invoiceValue(row: Record<string, unknown>, fields: FieldDef[], part: Part, strict = false): string {
  const field = invoiceField(fields, part);
  let value: unknown;
  if (field) value = getPath(row, field.key);
  else {
    const matches = Object.keys(row).filter((key) => aliases[part].some((alias) => normalize(key) === normalize(alias)));
    if (matches.length > 1) throw new Error(`The returned DMR ${part} field is ambiguous.`);
    value = matches.length === 1 ? row[matches[0]] : undefined;
  }
  if (value === undefined && strict) throw new Error(`SAP DMR data is missing the ${part} field; invoice uniqueness could not be checked.`);
  if (value === undefined || value === null) return "";
  if (typeof value !== "string" && typeof value !== "number") throw new Error(`SAP DMR ${part} must be an identifier.`);
  return String(value).trim();
}

export function invoiceCombination(header: Record<string, unknown>, fields: FieldDef[]): InvoiceCombination {
  return { plant: invoiceValue(header, fields, "plant"), vendor: invoiceValue(header, fields, "vendor"), invoice: invoiceValue(header, fields, "invoice") };
}

export function duplicateInvoice(rows: Record<string, unknown>[], combination: InvoiceCombination, api: Pick<SapApi, "responseHeaderFields" | "rowKey">): { duplicate: boolean; gateId: string } {
  let duplicate = false;
  let gateId = "";
  for (const row of rows) {
    const plant = invoiceValue(row, api.responseHeaderFields ?? [], "plant", true);
    const vendor = invoiceValue(row, api.responseHeaderFields ?? [], "vendor", true);
    const invoice = invoiceValue(row, api.responseHeaderFields ?? [], "invoice", true);
    if (plant === combination.plant && vendor === combination.vendor && invoice === combination.invoice) {
      duplicate = true;
      gateId ||= String(getPath(row, api.rowKey || "gate_id") ?? "").trim();
    }
  }
  return { duplicate, gateId };
}