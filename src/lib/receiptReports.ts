import { getPath } from './getPath';
import { receiptTypeLabel } from './receiptWorklist';
import { buildGrnReceipt, type GrnReceipt } from './grnReceipt';
import { grnDataFromGate } from './grnGateData';

export const RECEIPT_REPORTS = ['All receipts', 'GRN pending', 'GRN posted', 'Cancelled'] as const;
export type ReceiptReport = typeof RECEIPT_REPORTS[number];
const status = (row: Record<string, unknown>) => String(getPath(row, 'gate_status') ?? '').trim().replace(/\s+/g, ' ').toUpperCase();
const hasDocument = (row: Record<string, unknown>) => {
  const value = getPath(row, 'material_doc');
  return value != null && String(value).trim() !== '' && String(value).trim() !== '0';
};
export function receiptReportMatches(row: Record<string, unknown>, report: ReceiptReport): boolean {
  const value = status(row);
  if (report === 'GRN posted') return value !== 'CANCELLED' && (value === 'GR POSTED' || hasDocument(row));
  if (report === 'Cancelled') return value === 'CANCELLED';
  if (report === 'GRN pending') return value !== 'CANCELLED' && value !== 'GR POSTED' && value !== 'SES POSTED' && !hasDocument(row);
  return true;
}
export function canPrintDmr(row: Record<string, unknown>): boolean {
  return receiptTypeLabel(row.receipt_type) === 'DMR' && status(row) !== 'CANCELLED' && hasDocument(row);
}
/** Read-only snapshot of SAP data; never prepare or replay a posting request. */
export function postedDmrReceipt(row: Record<string, unknown>, gateId: string, childKey?: string): GrnReceipt {
  if (!canPrintDmr(row)) throw new Error('DMR printing requires a posted material document and a classified DMR.');
  const mapped = grnDataFromGate(row, childKey, () => ({}));
  const receipt = buildGrnReceipt({ gateId, dmr: row, childKey, header: mapped.header, rows: mapped.rows, request: {}, documents: [row] });
  return { ...receipt, fields: { ...receipt.fields, dmr: receipt.fields.dmr || gateId } };
}