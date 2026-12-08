import { getPath } from './getPath';
import { buildGrnReceipt, type GrnReceipt } from './grnReceipt';
import { grnDataFromGate } from './grnGateData';

type Row = Record<string, unknown>;
export interface ReprintPosting { state: string; documents: unknown; request_body: unknown; updated_at?: string }
const text = (row: unknown, key: string) => String(getPath(row, key) ?? '').trim();
const meaningful = (value: string) => !!value && !/^0+$/.test(value);
const validDocument = (row: unknown) => meaningful(text(row, 'material_doc')) && meaningful(text(row, 'material_doc_year'));
const reference = (row: unknown) => JSON.stringify([text(row, 'material_doc'), text(row, 'material_doc_year')]);

export function canReprintGrn(row: Row): boolean {
  const status = text(row, 'gate_status').replace(/\s+/g, ' ').toUpperCase();
  return row.receipt_type === 'DMR' && (status === 'GR POSTED' || status === 'SES POSTED');
}

/** Resolve the latest saved successful reference against complete, current SAP evidence. */
export function selectGrnReprintDocument(gateId: string, documents: Row[], postings: ReprintPosting[]) {
  const groups = new Map<string, { document: Row; cancellation: string | null }>();
  for (const document of documents.filter(doc => text(doc, 'gate_id') === gateId)) {
    const cancelDoc = text(document, 'cancel_ref_doc');
    const cancelYear = text(document, 'cancel_ref_year');
    if (!validDocument(document)) {
      if (meaningful(text(document, 'material_doc')) || meaningful(cancelDoc)) throw new Error('SAP document or year is incomplete. Review All Mat Doc before reprinting.');
      continue;
    }
    if (meaningful(cancelDoc) !== meaningful(cancelYear)) throw new Error('SAP cancellation reference is incomplete. Review All Mat Doc before reprinting.');
    const cancellation = meaningful(cancelDoc) ? JSON.stringify([cancelDoc, cancelYear]) : null;
    const ref = reference(document);
    const previous = groups.get(ref);
    if (previous && previous.cancellation !== cancellation) throw new Error('SAP returned conflicting cancellation details for this document. Review All Mat Doc before reprinting.');
    groups.set(ref, previous ?? { document, cancellation });
  }
  const reversed = new Set<string>();
  const reversalsByOriginal = new Map<string, string>();
  for (const [ref, group] of groups) {
    if (!group.cancellation) continue;
    const previous = reversalsByOriginal.get(group.cancellation);
    if (previous && previous !== ref) throw new Error('SAP returned multiple reversal documents for one GRN. Review All Mat Doc before reprinting.');
    if (ref === group.cancellation || groups.get(group.cancellation)?.cancellation) throw new Error('SAP reversal-of-reversal evidence requires review in All Mat Doc before reprinting.');
    reversalsByOriginal.set(group.cancellation, ref);
    reversed.add(group.cancellation);
  }
  const active = new Map([...groups].filter(([ref, group]) => !group.cancellation && !reversed.has(ref)));
  const saved = postings.filter(posting => posting.state === 'Posted');
  let latest: ReprintPosting | undefined;
  if (saved.length === 1) latest = saved[0];
  else if (saved.length > 1) {
    const dated = saved.map(posting => ({ posting, time: Date.parse(posting.updated_at ?? '') }));
    if (dated.some(row => !Number.isFinite(row.time))) throw new Error('The latest successful posting cannot be identified. Review posting history before reprinting.');
    dated.sort((a, b) => b.time - a.time);
    if (dated[0]?.time === dated[1]?.time) throw new Error('Multiple saved postings have the same latest timestamp. Review posting history before reprinting.');
    latest = dated[0]?.posting;
  }
  if (latest) {
    const refs = new Set(Array.isArray(latest.documents) ? latest.documents.filter(validDocument).map(reference) : []);
    if (refs.size !== 1 || !Array.isArray(latest.documents) || latest.documents.some(doc => !validDocument(doc))) throw new Error('The latest successful posting has no single complete Material Document reference. Review posting history before reprinting.');
    const ref = Array.from(refs)[0];
    const match = ref ? active.get(ref) : undefined;
    if (!match) throw new Error('The latest posted Material Document is missing, cancelled or unconfirmed in SAP. Refresh All DMR and review All Mat Doc; no older document will be printed instead.');
    return { document: match.document, posting: latest };
  }
  if (!active.size) throw new Error('SAP returned no active Material Document for this DMR.');
  if (active.size !== 1) throw new Error('SAP returned multiple active Material Documents and no saved latest posting identifies the target. Review All Mat Doc before reprinting.');
  const match = Array.from(active.values())[0];
  if (!match) throw new Error('Material Document not available.');
  return { document: match.document, posting: undefined };
}

/** SAP lookup is authoritative; saved request values are used only for its matching posted document. */
export function buildGrnReprint(dmr: Row, gateId: string, childKey: string | undefined, documents: Row[], postings: ReprintPosting[]): GrnReceipt {
  if (!canReprintGrn(dmr)) throw new Error('Only posted, non-cancelled DMRs can be reprinted.');
  const { document, posting } = selectGrnReprintDocument(gateId, documents, postings);
  const value = posting?.request_body;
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