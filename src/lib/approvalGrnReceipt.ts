import { getPath } from './getPath';
import { grnDataFromGate } from './grnGateData';
import { buildGrnReceipt, type GrnReceipt } from './grnReceipt';
import type { GrnPostResult } from './sapPostingTransport';

/** Only a newly completed automatic GRN may open a receipt; status reads never do. */
export function approvalGrnReceipt(gateId: string, kind: string, automatic: boolean, request: Record<string, unknown>, result: GrnPostResult): GrnReceipt | null {
  const documents = result.documents ?? [];
  if (!automatic || kind !== 'GRN' || !result.ok || result.prepared) return null;
  if (!documents.some(doc => {
    const number = String(getPath(doc, 'material_doc') ?? '').trim();
    return number !== '' && number !== '0';
  })) throw new Error('SAP did not return a Material Document number. Verify the posting outcome before printing.');
  const source = result.receiptSource;
  if (!source) throw new Error('The DMR details for this successful posting are unavailable.');
  const mapped = grnDataFromGate(source.dmr, source.childKey, () => ({}));
  const rows = mapped.rows.filter(row => String(row.item ?? '').trim());
  if (!rows.length) throw new Error('The DMR line items for this successful posting are unavailable.');
  const locations = String(getPath(request, 'StorageLocations') ?? '').trim();
  const prefixes = locations ? locations.split(',').map(part => part.trim().split(':')[0]) : undefined;
  if (prefixes && (prefixes.length !== rows.length || new Set(prefixes).size !== prefixes.length || prefixes.some(prefix => !prefix))) {
    throw new Error('The submitted item numbering does not match the DMR line items.');
  }
  const actualItems = rows.map(row => String(row.item));
  const usesActualItems = prefixes?.every(prefix => actualItems.includes(prefix));
  const receipt = buildGrnReceipt({ gateId, dmr: source.dmr, childKey: source.childKey,
    header: mapped.header, rows, request, documents, itemPrefixes: usesActualItems ? undefined : prefixes });
  return { ...receipt, fields: { ...receipt.fields, dmr: receipt.fields.dmr || gateId } };
}