import { getPath } from './getPath';
import type { Posting, PostingKind } from './receiptPosting';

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
export const POSTING_RELEASE_WAIT_MS = 120000;
export type PostingRelease = 'none' | 'unreadable' | 'posted' | 'wait' | 'ready';
/** An unconfirmed attempt may be retried only when a complete live SAP read shows no posting and the attempt is no longer running. */
export function postingReleaseState(job: Pick<Posting, 'state' | 'updated_at'> | undefined, sapRow: Record<string, unknown> | null, kind: PostingKind, now = Date.now()): PostingRelease {
  if (!job || !['Uncertain', 'InFlight'].includes(job.state)) return 'none';
  if (!sapRow) return 'unreadable';
  if (sapReceiptPosted(sapRow, kind)) return 'posted';
  const started = Date.parse(job.updated_at);
  return Number.isFinite(started) && now - started >= POSTING_RELEASE_WAIT_MS ? 'ready' : 'wait';
}
