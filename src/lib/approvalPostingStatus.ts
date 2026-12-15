import { getPath } from './getPath';
import type { PostingKind } from './receiptPosting';

/** Presentation only; uncertainty locks and the fresh write preflight remain authoritative. */
export function sapReceiptPosted(row: Record<string, unknown>, kind: PostingKind): boolean {
  const status = String(getPath(row, 'gate_status') ?? '').trim().replace(/\s+/g, ' ').toUpperCase();
  const reference = getPath(row, kind === 'GRN' ? 'material_doc' : 'service_entry_sheet');
  const hasReference = reference != null && String(reference).trim() !== '' && String(reference).trim() !== '0';
  return hasReference || (kind === 'GRN' ? status === 'GR POSTED' || status === 'SES POSTED' : status === 'SES POSTED');
}

export function sapReceiptReferences(row: Record<string, unknown>) {
  const text = (key: string) => String(getPath(row, key) ?? '').trim();
  return { gate_id: text('gate_id'), material_doc: text('material_doc'), material_doc_year: text('material_doc_year'), service_entry_sheet: text('service_entry_sheet') };
}