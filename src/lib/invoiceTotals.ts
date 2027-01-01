import type { FieldDef } from './sapApisStore';

type Row = Record<string, unknown>;
const norm = (key: string) => key.toLowerCase().replace(/[\s_\-./]+/g, '');
export const invoiceAmount = (value: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value);
export function invoiceNumber(value: unknown): number | undefined {
  if (value === null || value === undefined || typeof value === 'boolean') return undefined;
  const text = String(value).trim().replace(/[₹,\s]/g, '');
  if (!/^\d+(?:\.\d+)?$/.test(text)) return undefined;
  const number = Number(text);
  return Number.isFinite(number) && number >= 0 ? number : undefined;
}
export function invoiceProperty(row: Row, names: string[]): unknown {
  for (const name of names) {
    if (Object.prototype.hasOwnProperty.call(row, name)) return row[name];
    const matches = Object.keys(row).filter(key => norm(key) === norm(name));
    if (matches.length === 1) return row[matches[0]];
    if (matches.length > 1) return undefined;
  }
}
export const capturedInvoiceValue = (row: Row) => invoiceNumber(invoiceProperty(row, ['TotalInvoiceValue']));
const chargeGroups = [['sgst', 'SgstAmount'], ['cgst', 'CgstAmount'], ['igst', 'IgstAmount'], ['freight', 'FreightCharges'], ['other_charges', 'OtherCharges']];
export function invoiceCharges(row: Row): number {
  return chargeGroups.reduce((sum, names) => {
    const raw = invoiceProperty(row, names);
    const text = raw === null || raw === undefined || typeof raw === 'boolean' ? '' : String(raw).trim().replace(/[₹,\s]/g, '');
    const value = /^-?\d+(?:\.\d+)?$/.test(text) ? Number(text) : 0;
    return sum + (Number.isFinite(value) ? value : 0);
  }, 0);
}
export function invoiceFinalAmount(base: number, charges: number): number {
  return Math.round((base + charges + Number.EPSILON) * 100) / 100;
}
export function completeInvoiceLines(items: Row[]): number | undefined {
  if (!items.length) return undefined;
  let sum = 0;
  for (const item of items) {
    const explicit = invoiceNumber(invoiceProperty(item, ['invoice_value', 'InvoiceValue', 'amount']));
    const quantity = invoiceNumber(invoiceProperty(item, ['invoice_quantity', 'Quantity']));
    const rate = invoiceNumber(invoiceProperty(item, ['Rate']));
    const amount = explicit ?? (quantity !== undefined && rate !== undefined ? quantity * rate : undefined);
    if (amount === undefined) return undefined;
    sum += amount;
  }
  return Math.round((sum + Number.EPSILON) * 100) / 100;
}
export function resolveInvoiceTotal(header: Row, ocr: boolean, calculated: number) {
  const captured = invoiceNumber(header.__invoiceTotalCapture);
  const manual = invoiceNumber(header.__invoiceTotalManual);
  const base = ocr ? manual ?? captured : calculated;
  return { base, missing: ocr && base === undefined, captured, manual,
    total: base === undefined ? undefined : invoiceFinalAmount(base, invoiceCharges(header)) };
}
export function configuredInvoiceTotals(header: Row, fields: FieldDef[], base: number, total: number): Row {
  const out = { ...header };
  for (const [name, value] of [['TotalInvoiceValue', base], ['TotalAmount', total]] as const) {
    const field = fields.find(field => norm(field.key) === norm(name) && field.sendToSap !== false);
    if (field) out[field.key] = value;
  }
  return out;
}
/** Narrow recovery for the old taxes-only save path, not every legitimate zero receipt. */
export function missingSavedInvoiceTotal(row: Row, items: Row[]): boolean {
  const base = capturedInvoiceValue(row);
  if (base === undefined) return true;
  const charges = invoiceCharges(row);
  const final = invoiceNumber(invoiceProperty(row, ['TotalAmount']));
  return base === 0 && charges > 0 && final !== undefined && Math.abs(final - charges) < 0.005
    && items.length > 0 && !items.some(item => (invoiceNumber(invoiceProperty(item, ['InvoiceValue', 'amount'])) ?? 0) > 0);
}
