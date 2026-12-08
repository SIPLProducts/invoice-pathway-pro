import { getPath } from './getPath';
import { buildGrnReceipt, type GrnReceipt } from './grnReceipt';
import { grnDataFromGate } from './grnGateData';
import { canPrintDmr } from './receiptReports';

type Row = Record<string, unknown>;
export interface ReprintPosting { state: string; documents: unknown; request_body: unknown }
const text = (row: unknown, key: string) => String(getPath(row, key) ?? '').trim();
const validDocument = (row: unknown) => Boolean(text(row, 'material_doc') && text(row, 'material_doc') !== '0');
const reference = (row: unknown) => JSON.stringify([text(row, 'material_doc'), text(row, 'material_doc_year')]);

export function canReprintGrn(row: Row): boolean {
  return canPrintDmr(row) || (row.receipt_type === 'DMR' && text(row, 'gate_status').toUpperCase() === 'GR POSTED');
}

/** SAP lookup is authoritative; saved request values are used only for its matching posted document. */
export function buildGrnReprint(dmr: Row, gateId: string, childKey: string | undefined, documents: Row[], postings: ReprintPosting[]): GrnReceipt {
  if (!canReprintGrn(dmr)) throw new Error('Only posted, non-cancelled DMRs can be reprinted.');
  const matching = documents.filter(doc => text(doc, 'gate_id') === gateId && validDocument(doc)
    && (!text(doc, 'cancel_ref_doc') || text(doc, 'cancel_ref_doc') === '0'));
  const refs = new Set(matching.map(reference));
  if (!refs.size) throw new Error('SAP returned no active Material Document for this DMR.');
  if (refs.size !== 1) throw new Error('SAP returned multiple Material Documents for this DMR; review them in All Mat Doc before reprinting.');
  const document = matching[0];
  if (!document) throw new Error('Material Document not available.');
  const saved = postings.filter(posting => posting.state === 'Posted' && Array.isArray(posting.documents)
    && posting.documents.some(doc => reference(doc) === reference(document)));
  if (saved.length > 1) throw new Error('Multiple saved postings match this Material Document. Review posting history before reprinting.');
  const value = saved[0]?.request_body;
  const request: Row = value && typeof value === 'object' && !Array.isArray(value) ? value as Row : {};
  const mapped = grnDataFromGate(dmr, childKey, () => ({}));
  if (!mapped.rows.some(row => row.item)) throw new Error('DMR line items are missing. Refresh ALL DMR before reprinting.');
  // Reuse the existing receipt prefix convention, never renumber the DMR items.
  const locations = text(request, 'StorageLocations');
  const prefixes = locations ? locations.split(',').map(part => part.trim().split(':')[0]) : undefined;
  if (prefixes && prefixes.length !== mapped.rows.length) throw new Error('Posted item count differs from the DMR. Review posting history before reprinting.');
  const actualItems = mapped.rows.map(row => String(row.item));
  const usesActualItems = prefixes?.every(prefix => actualItems.includes(prefix));
  const receipt = buildGrnReceipt({ gateId, dmr, childKey, header: mapped.header, rows: mapped.rows,
    request, documents: [document], itemPrefixes: usesActualItems ? undefined : prefixes });
  return { ...receipt, fields: { ...receipt.fields, dmr: receipt.fields.dmr || gateId } };
}