import { getPath } from './getPath';
import { dmrRowStatusTone } from './dmrRowStatus';
import type { ReceiptType } from './receiptEntry';
export type WorklistType = ReceiptType | 'Unknown';
export function receiptTypeLabel(value: unknown): WorklistType {
  return value === 'DMR' || value === 'DSR' || value === 'DER' ? value : 'Unknown';
}
export function receiptEditable(row: Record<string, unknown>): boolean {
  const tone = dmrRowStatusTone(row);
  return tone !== 'receipt' && tone !== 'service' && tone !== 'cancelled';
}
export function receiptMatches(row: Record<string, unknown>, type: string, status: string): boolean {
  const actual = String(getPath(row, 'gate_status') ?? '').trim().replace(/\s+/g, ' ').toUpperCase();
  return (type === 'All' || receiptTypeLabel(row.receipt_type) === type) &&
    (status === 'All' || (status === 'Open' ? actual === 'OPEN' : actual === status.toUpperCase()));
}
export const receiptEventLabels = { created: 'Receipt created', receipt_registered: 'Existing SAP receipt registered in app', header_updated: 'Header updated', items_updated: 'Items updated', grn_posted: 'GRN posted', grn_cancelled: 'GRN cancelled', ses_posted: 'SES posted' };
export type ReceiptEvent = keyof typeof receiptEventLabels;
/** Store only document identifiers, never returned payloads or credentials. */
export function receiptDocumentSummary(documents: Record<string, unknown>[]) {
  return { documents: documents.map(row => Object.fromEntries(['material_doc','material_doc_year','service_entry_sheet','cancel_ref_doc','cancel_ref_year'].flatMap(key => {
    const value = getPath(row, key);
    return value == null || value === '' ? [] : [[key, String(value)]];
  }))) };
}
