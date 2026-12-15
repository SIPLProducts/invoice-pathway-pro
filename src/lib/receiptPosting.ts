import { supabase } from '@/integrations/supabase/client';
import type { Json, Tables } from '@/integrations/supabase/types';
import type { SapApi } from './sapApisStore';
import { receiptDocumentSummary } from './receiptWorklist';
import { getPath } from './getPath';
import { localSapDate } from './sesPostRequest';
import { grnResultDetails } from './grnPostResult';

export type Posting = Tables<'receipt_postings'>;
export type PostingKind = 'GRN' | 'SES';
/** Original posting references and verified reversals have different meanings. */
export function postingStatusDetails(job: Pick<Posting, 'documents' | 'verified_cancellation'>, gateId: string) {
  const records = (value: unknown): Record<string, unknown>[] => Array.isArray(value) ? value.filter((row): row is Record<string, unknown> => !!row && typeof row === 'object' && !Array.isArray(row)) : [];
  return [
    ...grnResultDetails(records(job.documents), gateId),
    ...grnResultDetails(records(job.verified_cancellation), gateId, true).filter(detail => detail.label === 'Cancelled By'),
  ];
}
export function postingKind(api: Pick<SapApi, 'endpoint'>): PostingKind | null {
  if (/postgoodsreceipt/i.test(api.endpoint)) return 'GRN';
  if (/postserviceentrysheet/i.test(api.endpoint)) return 'SES';
  return null;
}
export function postingReferences(documents: Record<string, unknown>[]) {
  return receiptDocumentSummary(documents).documents.filter(row => !!row.material_doc || !!row.service_entry_sheet);
}
export function postingPreflight(kind: PostingKind, row: Record<string, unknown>, body: Record<string, unknown>): string | null {
  const status = String(getPath(row, 'gate_status') ?? '').trim().replace(/\s+/g, ' ').toUpperCase();
  const has = (key: string) => { const value = getPath(row, key); return value != null && String(value).trim() !== '' && String(value) !== '0'; };
  if (kind === 'GRN' && (status === 'GR POSTED' || status === 'SES POSTED' || has('material_doc'))) return 'GRN is already posted in SAP; no duplicate request sent.';
  if (kind === 'SES' && (status === 'SES POSTED' || has('service_entry_sheet'))) return 'SES is already posted in SAP; no duplicate request sent.';
  if (kind === 'SES' && body.PostingDate !== localSapDate()) return 'SES Posting Date is no longer today. Prepare the request again before posting.';
  return null;
}
/** Saved note prefix marking an attempt SAP itself refused; the receipt stays postable. */
export const SAP_REJECTED_NOTE = 'SAP rejected the request; nothing was posted.';
/** Only an answer from SAP that refuses the request proves nothing was created; every other failure stays unconfirmed. */
export function sapDefinitelyRejected(status: number | undefined, data: unknown): boolean {
  if (!status || status < 400 || status >= 500 || status === 408 || status === 429) return false;
  const error = data && typeof data === 'object' && !Array.isArray(data) ? (data as { error?: unknown }).error : null;
  if (!error || typeof error !== 'object') return false;
  const { code, sapBody } = error as { code?: unknown; sapBody?: unknown };
  const sapError = sapBody && typeof sapBody === 'object' && !Array.isArray(sapBody) ? (sapBody as { error?: unknown }).error : null;
  return code === 'sap_error' && !!sapError && typeof sapError === 'object';
}
export function automaticPostingReady(job: Posting, approval: { status: string; round: number } | null): boolean {
  if (job.verified_cancellation && (job.cancelled_approval_round == null || !approval || approval.round <= job.cancelled_approval_round)) return false;
  return job.mode === 'Automatic' && job.state === 'Prepared' && approval?.status === 'Approved' && approval.round === job.approval_round;
}
export async function postingCommand(gate: string, kind: PostingKind, action: 'prepare' | 'claim' | 'finish' | 'fail' | 'release' | 'reconcile', args: {
  api?: SapApi; body?: Record<string, unknown>; token?: string; documents?: Json; note?: string; automatic?: boolean;
} = {}): Promise<Posting> {
  const { data, error } = await supabase.rpc('receipt_posting_command', {
    _gate: gate, _kind: kind, _action: action, _api: args.api?.name, _endpoint: args.api?.endpoint,
    _body: args.body as Json | undefined, _token: args.token, _documents: args.documents, _note: args.note ?? '', _automatic: args.automatic ?? false,
  });
  if (error) throw error;
  if (!data) throw new Error('Posting record unavailable');
  return data;
}
export async function loadReceiptPostings(gate: string): Promise<Posting[]> {
  const { data, error } = await supabase.from('receipt_postings').select('*').eq('gate_id', gate).order('created_at');
  if (error) throw error;
  return data ?? [];
}